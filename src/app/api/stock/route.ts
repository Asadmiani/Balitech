import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { computeInventoryStatus } from "@/schemas/inventory";

const stockTxnSchema = z.object({
  inventoryItemId: z.string().uuid(),
  type: z.enum(["RECEIVE", "ISSUE", "RETURN", "TRANSFER", "ADJUSTMENT", "DAMAGED", "LOST"]),
  quantity: z.coerce.number().int().min(1),
  unitCost: z.coerce.number().min(0).optional().nullable(),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export async function GET() {
  const auth = await requireApiPermission("stock:view");
  if (auth.errorResponse) return auth.errorResponse;

  const [transactions, items] = await Promise.all([
    prisma.stockTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        inventoryItem: { select: { id: true, itemCode: true, name: true, brand: true } },
        performedBy: { select: { fullName: true } },
      },
    }),
    prisma.inventoryItem.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: { totalQty: true, availableQty: true, purchasePrice: true },
    }),
  ]);

  const totalValuation = items.reduce(
    (sum, i) => sum + i.totalQty * Number(i.purchasePrice || 0),
    0
  );

  return NextResponse.json({ transactions, totalValuation });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = stockTxnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const perm = parsed.data.type === "RECEIVE" ? "stock:receive" : "stock:issue";
  const auth = await requireApiPermission(perm);
  if (auth.errorResponse) return auth.errorResponse;

  const { inventoryItemId, type, quantity, unitCost, referenceNumber, notes } = parsed.data;

  try {
    const txn = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({ where: { id: inventoryItemId } });
      if (!item) throw new Error("Inventory item not found");

      let nextTotal = item.totalQty;
      let nextAvailable = item.availableQty;
      let nextFaulty = item.faultyQty;

      if (type === "RECEIVE") {
        nextTotal += quantity;
        nextAvailable += quantity;
      } else if (type === "RETURN") {
        nextAvailable += quantity;
      } else if (type === "ISSUE") {
        if (item.availableQty < quantity) {
          throw new Error(`Insufficient available stock (${item.availableQty} available)`);
        }
        nextAvailable -= quantity;
      } else if (type === "DAMAGED" || type === "LOST") {
        if (item.availableQty < quantity) {
          throw new Error(`Insufficient available stock (${item.availableQty} available)`);
        }
        nextAvailable -= quantity;
        if (type === "DAMAGED") {
          nextFaulty += quantity;
        } else {
          nextTotal = Math.max(0, nextTotal - quantity);
        }
      } else if (type === "ADJUSTMENT") {
        nextTotal += quantity;
        nextAvailable += quantity;
      }

      if (nextTotal < 0 || nextAvailable < 0) {
        throw new Error("Stock quantities cannot be negative");
      }

      const nextStatus = computeInventoryStatus(nextAvailable, item.minStockLevel);
      await tx.inventoryItem.update({
        where: { id: item.id },
        data: {
          totalQty: nextTotal,
          availableQty: nextAvailable,
          faultyQty: nextFaulty,
          status: nextStatus,
        },
      });

      const count = await tx.stockTransaction.count();
      const created = await tx.stockTransaction.create({
        data: {
          transactionCode: formatBusinessCode("BAL-TXN", count + 1),
          inventoryItemId: item.id,
          type,
          quantity,
          previousQty: item.availableQty,
          newQty: nextAvailable,
          unitCost: unitCost ?? null,
          referenceNumber: referenceNumber ?? null,
          notes: notes ?? null,
          performedById: auth.ctx.userId,
        },
      });

      if (nextAvailable <= item.minStockLevel) {
        await tx.notification.create({
          data: {
            type: nextAvailable === 0 ? "OUT_OF_STOCK" : "LOW_STOCK",
            title: nextAvailable === 0 ? `Out of Stock: ${item.name}` : `Low Stock: ${item.name}`,
            message: `${item.itemCode} now has ${nextAvailable} unit(s) available.`,
            linkUrl: nextAvailable === 0 ? "/out-of-stock" : "/inventory",
          },
        });
      }

      return created;
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: `STOCK_${type}`,
      entity: "StockTransaction",
      entityId: txn.id,
      ipAddress,
      userAgent,
      newValues: { transactionCode: txn.transactionCode, quantity, type },
    });

    return NextResponse.json({ transaction: txn }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Stock transaction failed" },
      { status: 400 }
    );
  }
}
