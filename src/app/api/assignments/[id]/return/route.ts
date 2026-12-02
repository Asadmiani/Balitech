import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { computeInventoryStatus } from "@/schemas/inventory";

const returnSchema = z.object({
  condition: z.enum(["NEW", "GOOD", "FAIR", "FAULTY", "DAMAGED"]),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("assignments:return");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const body = await req.json();
  const parsed = returnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid return payload" }, { status: 400 });
  }

  const { condition, notes } = parsed.data;
  const isFaultyReturn = condition === "FAULTY" || condition === "DAMAGED";

  try {
    const result = await prisma.$transaction(async (tx) => {
      const assignment = await tx.assetAssignment.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!assignment) {
        throw new Error("Assignment not found");
      }
      if (assignment.status === "RETURNED") {
        throw new Error("Assignment has already been returned");
      }

      for (const item of assignment.items) {
        if (item.assetId) {
          const existingAsset = await tx.asset.findUnique({ where: { id: item.assetId } });
          const prevStation = existingAsset?.stationNumber ?? null;
          await tx.asset.update({
            where: { id: item.assetId },
            data: {
              status: isFaultyReturn ? "FAULTY" : "BACKUP",
              condition,
              previousStationNumber: prevStation ?? existingAsset?.previousStationNumber ?? null,
              stationNumber: null,
              assignedToName: null,
              departmentName: null,
              seatNumber: null,
            },
          });
          if (prevStation) {
            const otherAtStation = await tx.asset.count({
              where: { stationNumber: prevStation, status: "IN_USE", id: { not: item.assetId } },
            });
            if (otherAtStation === 0) {
              await tx.stationAlert.upsert({
                where: { stationNumber: prevStation },
                update: {
                  previousAssetId: item.assetId,
                  previousAssetCode: existingAsset?.assetCode ?? null,
                  reason: isFaultyReturn ? "Returned faulty" : "Returned to backup",
                  isResolved: false,
                  resolvedAt: null,
                },
                create: {
                  stationNumber: prevStation,
                  previousAssetId: item.assetId,
                  previousAssetCode: existingAsset?.assetCode ?? null,
                  reason: isFaultyReturn ? "Returned faulty" : "Returned to backup",
                  isResolved: false,
                },
              });
            }
          }
        }
        if (item.inventoryItemId) {
          const inv = await tx.inventoryItem.findUnique({ where: { id: item.inventoryItemId } });
          if (inv) {
            const unreturned = Math.max(0, item.quantity - item.returnedQty);
            if (unreturned > 0) {
              const nextAssigned = Math.max(0, inv.assignedQty - unreturned);
              const nextAvailable = isFaultyReturn ? inv.availableQty : inv.availableQty + unreturned;
              const nextFaulty = isFaultyReturn ? inv.faultyQty + unreturned : inv.faultyQty;
              await tx.inventoryItem.update({
                where: { id: inv.id },
                data: {
                  assignedQty: nextAssigned,
                  availableQty: nextAvailable,
                  faultyQty: nextFaulty,
                  status: computeInventoryStatus(nextAvailable, inv.minStockLevel),
                },
              });

              const txnCount = await tx.stockTransaction.count();
              await tx.stockTransaction.create({
                data: {
                  transactionCode: formatBusinessCode("BAL-TXN", txnCount + 1),
                  inventoryItemId: inv.id,
                  type: isFaultyReturn ? "DAMAGED" : "RETURN",
                  quantity: unreturned,
                  previousQty: inv.availableQty,
                  newQty: nextAvailable,
                  referenceNumber: assignment.assignmentCode,
                  notes: notes || `Returned in ${condition} condition`,
                  performedById: auth.ctx.userId,
                },
              });
            }
          }
        }

        await tx.assetAssignmentItem.update({
          where: { id: item.id },
          data: {
            returnedQty: item.quantity,
            returnedAt: new Date(),
            returnCondition: condition,
          },
        });
      }

      const retCount = await tx.assetReturn.count();
      const assetReturn = await tx.assetReturn.create({
        data: {
          returnCode: formatBusinessCode("BAL-RET", retCount + 1),
          assignmentId: assignment.id,
          returnedByName: assignment.assignedToName,
          receivedById: auth.ctx.userId,
          condition,
          notes: notes ?? null,
        },
      });

      await tx.assetAssignment.update({
        where: { id: assignment.id },
        data: { status: "RETURNED" },
      });

      await tx.notification.create({
        data: {
          type: "ASSET_RETURN",
          title: `Equipment Returned: ${assignment.assignmentCode}`,
          message: `Returned by ${assignment.assignedToName} in ${condition} condition.`,
          linkUrl: `/assignments`,
        },
      });

      return assetReturn;
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "ASSET_RETURNED",
      entity: "AssetReturn",
      entityId: result.id,
      ipAddress,
      userAgent,
      newValues: { returnCode: result.returnCode, condition },
    });

    return NextResponse.json({ assetReturn: result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Return failed" },
      { status: 400 }
    );
  }
}
