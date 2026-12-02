import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { computeInventoryStatus } from "@/schemas/inventory";

const receivePoSchema = z.object({
  invoiceNumber: z.string().trim().max(100).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("procurement:receive");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = receivePoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  try {
    const order = await prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!po) throw new Error("Purchase order not found");
      if (po.status === "RECEIVED") throw new Error("Purchase order already received");

      for (const poItem of po.items) {
        const remaining = poItem.quantityOrdered - poItem.quantityReceived;
        if (remaining <= 0) continue;

        await tx.purchaseOrderItem.update({
          where: { id: poItem.id },
          data: { quantityReceived: poItem.quantityOrdered },
        });

        if (poItem.inventoryItemId) {
          const inv = await tx.inventoryItem.findUnique({
            where: { id: poItem.inventoryItemId },
          });
          if (inv) {
            const nextTotal = inv.totalQty + remaining;
            const nextAvailable = inv.availableQty + remaining;
            await tx.inventoryItem.update({
              where: { id: inv.id },
              data: {
                totalQty: nextTotal,
                availableQty: nextAvailable,
                status: computeInventoryStatus(nextAvailable, inv.minStockLevel),
              },
            });

            const txnCount = await tx.stockTransaction.count();
            await tx.stockTransaction.create({
              data: {
                transactionCode: formatBusinessCode("BAL-TXN", txnCount + 1),
                inventoryItemId: inv.id,
                type: "RECEIVE",
                quantity: remaining,
                previousQty: inv.availableQty,
                newQty: nextAvailable,
                unitCost: poItem.unitPrice,
                referenceNumber: po.poCode,
                notes: `Goods received against ${po.poCode}`,
                performedById: auth.ctx.userId,
              },
            });
          }
        }
      }

      return tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "RECEIVED",
          receivedDate: new Date(),
          invoiceNumber: parsed.data.invoiceNumber ?? po.invoiceNumber,
        },
      });
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "GOODS_RECEIVED",
      entity: "PurchaseOrder",
      entityId: id,
      ipAddress,
      userAgent,
      newValues: { poCode: order.poCode },
    });

    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Goods receiving failed" },
      { status: 400 }
    );
  }
}
