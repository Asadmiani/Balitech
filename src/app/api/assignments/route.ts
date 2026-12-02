import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { computeInventoryStatus } from "@/schemas/inventory";

const createAssignmentSchema = z.object({
  assignedToName: z.string().trim().min(1, "Assignee name is required").max(150),
  departmentName: z.string().trim().max(100).optional().nullable(),
  seatNumber: z.string().trim().max(50).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  assetIds: z.array(z.string().uuid()).optional().default([]),
  bulkItems: z
    .array(
      z.object({
        inventoryItemId: z.string().uuid(),
        quantity: z.number().int().min(1),
      })
    )
    .optional()
    .default([]),
});

export async function GET() {
  const auth = await requireApiPermission("assignments:view");
  if (auth.errorResponse) return auth.errorResponse;

  const assignments = await prisma.assetAssignment.findMany({
    orderBy: { assignmentDate: "desc" },
    take: 100,
    include: {
      assignedBy: { select: { id: true, fullName: true } },
      items: {
        include: {
          asset: { select: { id: true, assetCode: true, name: true, serialNumber: true } },
          inventoryItem: { select: { id: true, itemCode: true, name: true } },
        },
      },
    },
  });

  return NextResponse.json({ assignments });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("assignments:create");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = createAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { assignedToName, departmentName, seatNumber, notes, assetIds, bulkItems } = parsed.data;
  if (assetIds.length === 0 && bulkItems.length === 0) {
    return NextResponse.json(
      { error: "At least one asset or bulk inventory item must be selected" },
      { status: 400 }
    );
  }

  try {
    const assignment = await prisma.$transaction(async (tx) => {
      // 1. Verify individual assets are BACKUP (ready to deploy)
      for (const assetId of assetIds) {
        const asset = await tx.asset.findUnique({ where: { id: assetId } });
        if (!asset) {
          throw new Error(`Asset ${assetId} not found`);
        }
        if (asset.status !== "BACKUP") {
          throw new Error(`Asset ${asset.assetCode} is currently ${asset.status} and cannot be assigned`);
        }
        const targetStation = seatNumber?.trim() || assignedToName;
        await tx.asset.update({
          where: { id: assetId },
          data: {
            status: "IN_USE",
            stationNumber: targetStation,
            assignedToName,
            departmentName: departmentName ?? null,
            seatNumber: seatNumber ?? null,
          },
        });
        if (targetStation) {
          await tx.stationAlert.updateMany({
            where: { stationNumber: targetStation, isResolved: false },
            data: { isResolved: true, resolvedAt: new Date() },
          });
        }
      }

      // 2. Verify and decrement bulk inventory items atomically
      for (const bulk of bulkItems) {
        const item = await tx.inventoryItem.findUnique({ where: { id: bulk.inventoryItemId } });
        if (!item) {
          throw new Error(`Inventory item ${bulk.inventoryItemId} not found`);
        }
        if (item.availableQty < bulk.quantity) {
          throw new Error(
            `Insufficient available stock for ${item.name} (${item.availableQty} available, ${bulk.quantity} requested)`
          );
        }

        const nextAvailable = item.availableQty - bulk.quantity;
        const nextAssigned = item.assignedQty + bulk.quantity;
        const nextStatus = computeInventoryStatus(nextAvailable, item.minStockLevel);

        await tx.inventoryItem.update({
          where: { id: item.id },
          data: {
            availableQty: nextAvailable,
            assignedQty: nextAssigned,
            status: nextStatus,
          },
        });

        const txnCount = await tx.stockTransaction.count();
        await tx.stockTransaction.create({
          data: {
            transactionCode: formatBusinessCode("BAL-TXN", txnCount + 1),
            inventoryItemId: item.id,
            type: "ISSUE",
            quantity: bulk.quantity,
            previousQty: item.availableQty,
            newQty: nextAvailable,
            notes: `Assigned to ${assignedToName}`,
            performedById: auth.ctx.userId,
          },
        });
      }

      const asnCount = await tx.assetAssignment.count();
      const created = await tx.assetAssignment.create({
        data: {
          assignmentCode: formatBusinessCode("BAL-ASN", asnCount + 1),
          assignedToName,
          departmentName: departmentName ?? null,
          seatNumber: seatNumber ?? null,
          assignedById: auth.ctx.userId,
          notes: notes ?? null,
          items: {
            create: [
              ...assetIds.map((assetId) => ({ assetId, quantity: 1 })),
              ...bulkItems.map((b) => ({
                inventoryItemId: b.inventoryItemId,
                quantity: b.quantity,
              })),
            ],
          },
        },
        include: {
          items: { include: { asset: true, inventoryItem: true } },
        },
      });

      await tx.notification.create({
        data: {
          type: "ASSET_ASSIGNMENT",
          title: `Equipment Assigned: ${created.assignmentCode}`,
          message: `Assigned ${assetIds.length + bulkItems.length} item(s) to ${assignedToName}.`,
          linkUrl: `/assignments`,
        },
      });

      return created;
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "ASSET_ASSIGNED",
      entity: "AssetAssignment",
      entityId: assignment.id,
      ipAddress,
      userAgent,
      newValues: {
        assignmentCode: assignment.assignmentCode,
        assignedToName,
        departmentName: departmentName ?? null,
        assetIds,
        bulkItems,
      },
    });

    return NextResponse.json({ assignment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Assignment failed" },
      { status: 400 }
    );
  }
}
