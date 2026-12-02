import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { computeInventoryStatus } from "@/schemas/inventory";

const unassignSchema = z.object({
  assetId: z.string().uuid(),
  returnDate: z.string().optional(),
  reason: z.string().trim().min(2, "Reason is required").max(500),
  returnedByName: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

/**
 * POST /api/in-use/unassign
 * Unassigns an operational asset from its station and returns it to BACKUP.
 * Faulty assets are rejected (must use Move to Faulty workflow).
 * Does NOT automatically deactivate the station.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("assets:update");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = unassignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const retDate = data.returnDate ? new Date(data.returnDate) : new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const [asset, activeAlloc] = await Promise.all([
        tx.asset.findUnique({ where: { id: data.assetId } }),
        tx.stationAllocation.findFirst({
          where: { assetId: data.assetId, allocationStatus: "ACTIVE" },
          include: { station: true },
        }),
      ]);

      if (!asset) throw new Error("ASSET_NOT_FOUND");
      if (asset.status === "FAULTY" || asset.condition === "FAULTY") {
        throw new Error("ASSET_FAULTY");
      }

      if (activeAlloc) {
        await tx.stationAllocation.update({
          where: { id: activeAlloc.id },
          data: { allocationStatus: "RETURNED", returnDate: retDate },
        });
      }

      const prevCode = activeAlloc?.station.stationCode ?? asset.stationNumber;
      const prevEmp = activeAlloc?.employeeName ?? asset.assignedToName;

      const updatedAsset = await tx.asset.update({
        where: { id: asset.id },
        data: {
          status: "BACKUP",
          previousStationNumber: prevCode ?? asset.previousStationNumber,
          stationNumber: null,
          assignedToName: null,
          departmentName: null,
          seatNumber: null,
        },
      });

      // Return 1 unit to linked inventory if transitioning from IN_USE -> BACKUP
      if (asset.status === "IN_USE" && asset.inventoryItemId) {
        const inv = await tx.inventoryItem.findUnique({ where: { id: asset.inventoryItemId } });
        if (inv) {
          const nextAvailable = inv.availableQty + 1;
          const nextAssigned = Math.max(0, inv.assignedQty - 1);
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: {
              availableQty: nextAvailable,
              assignedQty: nextAssigned,
              status: computeInventoryStatus(nextAvailable, inv.minStockLevel),
            },
          });
        }
      }

      await tx.assetLocationHistory.create({
        data: {
          assetId: asset.id,
          previousStationId: activeAlloc?.stationId ?? null,
          newStationId: null,
          previousEmployee: prevEmp,
          newEmployee: null,
          movementType: "RETURNED",
          movementReason: data.reason,
          performedById: auth.ctx.userId,
          movementDate: retDate,
          notes: data.returnedByName
            ? `Returned by ${data.returnedByName}${data.notes ? ` — ${data.notes}` : ""}`
            : data.notes ?? null,
        },
      });

      return { asset: updatedAsset, prevCode };
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "ASSET_STATION_UNASSIGNED",
      entity: "Asset",
      entityId: data.assetId,
      ipAddress,
      userAgent,
      previousValues: { stationCode: result.prevCode, status: "IN_USE" },
      newValues: { status: "BACKUP", reason: data.reason },
    });

    return NextResponse.json({ asset: result.asset });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "ASSET_NOT_FOUND") return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    if (msg === "ASSET_FAULTY") {
      return NextResponse.json(
        { error: "Faulty equipment cannot be returned to available inventory. Use Move to Faulty / Repairs." },
        { status: 409 }
      );
    }
    throw err;
  }
}
