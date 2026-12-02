import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const transferSchema = z.object({
  assetId: z.string().uuid(),
  destinationStationId: z.string().uuid(),
  transferDate: z.string().optional(),
  transferReason: z.string().trim().min(2, "Transfer reason is required").max(500),
  notes: z.string().trim().max(1000).optional().nullable(),
});

/**
 * POST /api/in-use/transfer
 * Atomically transfers an allocated asset from its current station to a destination station.
 * Preserves location history and does NOT alter total inventory quantities.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("assets:update");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = transferSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const moveDate = data.transferDate ? new Date(data.transferDate) : new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const [asset, destStation, currentAlloc] = await Promise.all([
        tx.asset.findUnique({ where: { id: data.assetId } }),
        tx.station.findUnique({ where: { id: data.destinationStationId } }),
        tx.stationAllocation.findFirst({
          where: { assetId: data.assetId, allocationStatus: "ACTIVE" },
          include: { station: true },
        }),
      ]);

      if (!asset) throw new Error("ASSET_NOT_FOUND");
      if (!destStation) throw new Error("DEST_NOT_FOUND");
      if (destStation.status === "INACTIVE") throw new Error("DEST_INACTIVE");
      if (currentAlloc && currentAlloc.stationId === destStation.id) {
        throw new Error("SAME_STATION");
      }

      // 1. Mark previous active allocation as TRANSFERRED
      if (currentAlloc) {
        await tx.stationAllocation.update({
          where: { id: currentAlloc.id },
          data: { allocationStatus: "TRANSFERRED", returnDate: moveDate },
        });
      }

      // 2. Create new ACTIVE allocation at destination station
      const newAlloc = await tx.stationAllocation.create({
        data: {
          assetId: asset.id,
          stationId: destStation.id,
          employeeName: destStation.employeeName,
          employeeCode: destStation.employeeId,
          agentExtension: destStation.agentExtension,
          campaign: destStation.campaign,
          allocationDate: moveDate,
          allocationStatus: "ACTIVE",
          assignedById: auth.ctx.userId,
          notes: data.notes ?? data.transferReason,
        },
      });

      // 3. Update Asset location fields
      const updatedAsset = await tx.asset.update({
        where: { id: asset.id },
        data: {
          status: "IN_USE",
          previousStationNumber: currentAlloc?.station.stationCode ?? asset.stationNumber,
          stationNumber: destStation.stationCode,
          assignedToName: destStation.employeeName,
          departmentName: destStation.department,
          seatNumber: destStation.deskNumber || destStation.stationCode,
        },
      });

      // 4. Mark destination station OCCUPIED if AVAILABLE and resolve any alert
      if (destStation.status === "AVAILABLE") {
        await tx.station.update({
          where: { id: destStation.id },
          data: { status: "OCCUPIED" },
        });
      }
      await tx.stationAlert.updateMany({
        where: { stationNumber: destStation.stationCode, isResolved: false },
        data: { isResolved: true, resolvedAt: new Date() },
      });

      // 5. Append immutable AssetLocationHistory
      await tx.assetLocationHistory.create({
        data: {
          assetId: asset.id,
          previousStationId: currentAlloc?.stationId ?? null,
          newStationId: destStation.id,
          previousEmployee: currentAlloc?.employeeName ?? asset.assignedToName,
          newEmployee: destStation.employeeName,
          movementType: "TRANSFERRED",
          movementReason: data.transferReason,
          performedById: auth.ctx.userId,
          movementDate: moveDate,
          notes: data.notes ?? null,
        },
      });

      return {
        allocation: newAlloc,
        asset: updatedAsset,
        fromCode: currentAlloc?.station.stationCode ?? asset.stationNumber,
        toCode: destStation.stationCode,
      };
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "ASSET_STATION_TRANSFERRED",
      entity: "Asset",
      entityId: data.assetId,
      ipAddress,
      userAgent,
      previousValues: { stationCode: result.fromCode },
      newValues: {
        stationCode: result.toCode,
        reason: data.transferReason,
      },
    });

    return NextResponse.json({ allocation: result.allocation, asset: result.asset });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "ASSET_NOT_FOUND") return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    if (msg === "DEST_NOT_FOUND") return NextResponse.json({ error: "Destination station not found" }, { status: 404 });
    if (msg === "DEST_INACTIVE") return NextResponse.json({ error: "Destination station is inactive" }, { status: 409 });
    if (msg === "SAME_STATION") return NextResponse.json({ error: "Asset is already at that station" }, { status: 409 });
    throw err;
  }
}
