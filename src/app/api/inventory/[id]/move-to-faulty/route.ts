import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { formatBusinessCode } from "@/lib/code-generator";
import { computeInventoryStatus } from "@/schemas/inventory";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const bulkMoveFaultySchema = z.object({
  faultyQty:          z.number().int().min(1, "Quantity must be at least 1"),
  problemDescription: z.string().trim().min(5, "Fault description is required").max(1000),
  faultCategory:      z.string().trim().min(1, "Fault category is required").max(100),
  priority:           z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  reportedDate:       z.string().optional(),
  notes:              z.string().trim().max(2000).optional().nullable(),
});

/**
 * POST /api/inventory/[id]/move-to-faulty
 * Moves a specified quantity of bulk inventory from Available to Faulty atomically.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("inventory:update");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid inventory item ID" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = bulkMoveFaultySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({ where: { id } });
      if (!item) {
        throw new Error("NOT_FOUND");
      }
      if (item.status === "ARCHIVED") {
        throw new Error("ARCHIVED");
      }
      if (data.faultyQty > item.availableQty) {
        throw new Error(`INSUFFICIENT_AVAILABLE:${item.availableQty}`);
      }

      const nextAvailable = item.availableQty - data.faultyQty;
      const nextFaulty = item.faultyQty + data.faultyQty;
      const nextStatus = computeInventoryStatus(nextAvailable, item.minStockLevel);

      const saved = await tx.inventoryItem.update({
        where: { id },
        data: {
          availableQty: nextAvailable,
          faultyQty: nextFaulty,
          status: nextStatus,
        },
        include: { category: true },
      });

      const txnCount = await tx.stockTransaction.count();
      await tx.stockTransaction.create({
        data: {
          transactionCode: formatBusinessCode("BAL-TXN", txnCount + 1),
          inventoryItemId: id,
          type: "DAMAGED",
          quantity: data.faultyQty,
          previousQty: item.availableQty,
          newQty: nextAvailable,
          referenceNumber: item.itemCode,
          notes: `[${data.faultCategory}] ${data.problemDescription}${data.notes ? ` | ${data.notes}` : ""}`,
          performedById: auth.ctx.userId,
        },
      });

      await tx.notification.create({
        data: {
          type: "FAULTY_EQUIPMENT",
          title: `Faulty Inventory: ${item.itemCode}`,
          message: `${data.faultyQty} unit(s) of ${item.name} moved to faulty (${data.faultCategory}).`,
          linkUrl: "/repairs?tab=faulty",
        },
      });

      return { previous: item, saved };
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "INVENTORY_MOVED_TO_FAULTY",
      entity: "InventoryItem",
      entityId: id,
      ipAddress,
      userAgent,
      previousValues: {
        availableQty: updated.previous.availableQty,
        faultyQty: updated.previous.faultyQty,
        status: updated.previous.status,
      },
      newValues: {
        availableQty: updated.saved.availableQty,
        faultyQty: updated.saved.faultyQty,
        status: updated.saved.status,
        movedQty: data.faultyQty,
        faultCategory: data.faultCategory,
        reason: data.problemDescription,
      },
    });

    return NextResponse.json({ item: updated.saved }, { status: 200 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }
    if (msg === "ARCHIVED") {
      return NextResponse.json({ error: "Cannot mark an archived item as faulty" }, { status: 400 });
    }
    if (msg.startsWith("INSUFFICIENT_AVAILABLE:")) {
      const avail = msg.split(":")[1];
      return NextResponse.json(
        { error: `Cannot move ${data.faultyQty} units to faulty. Only ${avail} available.` },
        { status: 409 }
      );
    }
    throw err;
  }
}
