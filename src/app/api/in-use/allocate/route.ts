import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { computeInventoryStatus } from "@/schemas/inventory";

const allocateSchema = z.object({
  assetId: z.string().uuid(),
  stationId: z.string().uuid(),
  employeeName: z.string().trim().max(120).optional().nullable(),
  employeeCode: z.string().trim().max(60).optional().nullable(),
  agentExtension: z.string().trim().max(30).optional().nullable(),
  campaign: z.string().trim().max(120).optional().nullable(),
  allocationDate: z.string().optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

/**
 * POST /api/in-use/allocate
 * Allocates an eligible (BACKUP) asset to a Station atomically.
 * Prevents duplicate active allocations and updates inventory accounting safely.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("assets:update");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = allocateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const allocDate = data.allocationDate ? new Date(data.allocationDate) : new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const [asset, station, existingActive] = await Promise.all([
        tx.asset.findUnique({ where: { id: data.assetId } }),
        tx.station.findUnique({ where: { id: data.stationId } }),
        tx.stationAllocation.findFirst({
          where: { assetId: data.assetId, allocationStatus: "ACTIVE" },
        }),
      ]);

      if (!asset) throw new Error("ASSET_NOT_FOUND");
      if (!station) throw new Error("STATION_NOT_FOUND");
      if (station.status === "INACTIVE") throw new Error("STATION_INACTIVE");
      if (existingActive) throw new Error("ALREADY_ALLOCATED");
      if (asset.status === "FAULTY") throw new Error("ASSET_FAULTY");
      if (asset.status === "IN_USE" && asset.stationNumber) throw new Error("ALREADY_IN_USE");

      const finalEmployee = data.employeeName?.trim() || station.employeeName || null;
      const finalCampaign = data.campaign?.trim() || station.campaign || null;
      const finalExt = data.agentExtension?.trim() || station.agentExtension || null;
      const finalEmpCode = data.employeeCode?.trim() || station.employeeId || null;

      // 1. Create active StationAllocation
      const allocation = await tx.stationAllocation.create({
        data: {
          assetId: asset.id,
          stationId: station.id,
          employeeName: finalEmployee,
          employeeCode: finalEmpCode,
          agentExtension: finalExt,
          campaign: finalCampaign,
          allocationDate: allocDate,
          allocationStatus: "ACTIVE",
          assignedById: auth.ctx.userId,
          notes: data.notes ?? null,
        },
      });

      // 2. Update Asset to IN_USE with station details
      const updatedAsset = await tx.asset.update({
        where: { id: asset.id },
        data: {
          status: "IN_USE",
          stationNumber: station.stationCode,
          assignedToName: finalEmployee,
          departmentName: station.department,
          seatNumber: station.deskNumber || station.stationCode,
        },
      });

      // 3. Update Station status to OCCUPIED if employee assigned or was AVAILABLE
      if (station.status === "AVAILABLE" || finalEmployee) {
        await tx.station.update({
          where: { id: station.id },
          data: {
            status: "OCCUPIED",
            ...(finalEmployee && !station.employeeName ? { employeeName: finalEmployee } : {}),
            ...(finalEmpCode && !station.employeeId ? { employeeId: finalEmpCode } : {}),
            ...(finalExt && !station.agentExtension ? { agentExtension: finalExt } : {}),
            ...(finalCampaign && !station.campaign ? { campaign: finalCampaign } : {}),
          },
        });
      }

      // 4. Resolve any empty StationAlert for this stationCode
      await tx.stationAlert.updateMany({
        where: { stationNumber: station.stationCode, isResolved: false },
        data: { isResolved: true, resolvedAt: new Date() },
      });

      // 5. Update linked InventoryItem counts if transitioning from BACKUP (not already IN_USE)
      if (asset.status === "BACKUP" && asset.inventoryItemId) {
        const inv = await tx.inventoryItem.findUnique({ where: { id: asset.inventoryItemId } });
        if (inv && inv.availableQty > 0) {
          const nextAvailable = inv.availableQty - 1;
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: {
              availableQty: nextAvailable,
              assignedQty: inv.assignedQty + 1,
              status: computeInventoryStatus(nextAvailable, inv.minStockLevel),
            },
          });
        }
      }

      // 6. Append immutable AssetLocationHistory
      await tx.assetLocationHistory.create({
        data: {
          assetId: asset.id,
          previousStationId: null,
          newStationId: station.id,
          previousEmployee: null,
          newEmployee: finalEmployee,
          movementType: "ALLOCATED",
          movementReason: data.notes || `Allocated to ${station.stationName}`,
          performedById: auth.ctx.userId,
          movementDate: allocDate,
          notes: data.notes ?? null,
        },
      });

      return { allocation, asset: updatedAsset, station };
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "ASSET_STATION_ALLOCATED",
      entity: "StationAllocation",
      entityId: result.allocation.id,
      ipAddress,
      userAgent,
      newValues: {
        assetCode: result.asset.assetCode,
        stationCode: result.station.stationCode,
        stationName: result.station.stationName,
        employeeName: result.allocation.employeeName,
      },
    });

    return NextResponse.json({ allocation: result.allocation, asset: result.asset }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "ASSET_NOT_FOUND") return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    if (msg === "STATION_NOT_FOUND") return NextResponse.json({ error: "Station not found" }, { status: 404 });
    if (msg === "STATION_INACTIVE") return NextResponse.json({ error: "Cannot allocate to an inactive station" }, { status: 409 });
    if (msg === "ALREADY_ALLOCATED" || msg === "ALREADY_IN_USE") {
      return NextResponse.json({ error: "Asset is already allocated to a station. Transfer or unassign it first." }, { status: 409 });
    }
    if (msg === "ASSET_FAULTY") return NextResponse.json({ error: "Faulty assets cannot be allocated until repaired." }, { status: 409 });
    throw err;
  }
}
