import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { formatBusinessCode } from "@/lib/code-generator";
import { computeInventoryStatus } from "@/schemas/inventory";
import { z } from "zod";

const moveFaultySchema = z.object({
  problemDescription: z.string().trim().min(5, "Fault description is required").max(1000),
  faultCategory:      z.string().trim().max(100).optional().nullable(),
  priority:           z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  reportedDate:       z.string().optional(),
  reportedByName:     z.string().trim().max(150).optional().nullable(),
  assignedTechId:     z.string().uuid().optional().nullable(),
  notes:              z.string().trim().max(2000).optional().nullable(),
});

/**
 * POST /api/assets/[id]/move-faulty
 * Atomically:
 *  1. Set asset condition to FAULTY and status to FAULTY (preserving original ID, serial, brand, specs)
 *  2. Handle active assignment responsibility if the asset was ASSIGNED
 *  3. Adjust linked inventory item quantities safely (no negative values)
 *  4. Create a RepairTicket + Notification
 *  5. Record immutable AuditLog
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("assets:move_faulty");
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid asset ID" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = moveFaultySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const reportedDate = data.reportedDate ? new Date(data.reportedDate) : new Date();

  const asset = await prisma.asset.findUnique({
    where: { id },
    include: {
      inventoryItem: true,
    },
  });

  if (!asset) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  if (asset.condition === "FAULTY" || asset.status === "FAULTY") {
    return NextResponse.json(
      { error: "Asset is already marked as faulty." },
      { status: 409 }
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const wasAssigned = asset.status === "IN_USE";
    const wasAvailable = asset.status === "BACKUP";
    const prevStation = asset.stationNumber;

    // 1. Update asset condition & status (save previousStationNumber, clear stationNumber)
    const updatedAsset = await tx.asset.update({
      where: { id },
      data: {
        condition: "FAULTY",
        status: "FAULTY",
        previousStationNumber: prevStation ?? asset.previousStationNumber,
        stationNumber: null,
        faultReason: data.problemDescription,
        assignedToName: null,
        departmentName: null,
        seatNumber: null,
      },
    });

    // Trigger Station Vacancy Alert if it had a stationNumber
    if (prevStation) {
      const otherAtStation = await tx.asset.count({
        where: { stationNumber: prevStation, status: "IN_USE", id: { not: id } },
      });
      if (otherAtStation === 0) {
        await tx.stationAlert.upsert({
          where: { stationNumber: prevStation },
          update: {
            previousAssetId: asset.id,
            previousAssetCode: asset.assetCode,
            reason: data.problemDescription,
            isResolved: false,
            resolvedAt: null,
          },
          create: {
            stationNumber: prevStation,
            previousAssetId: asset.id,
            previousAssetCode: asset.assetCode,
            reason: data.problemDescription,
            isResolved: false,
          },
        });
      }
    }

    // 2. If it was actively assigned, mark active assignment items as returned with FAULTY condition
    if (wasAssigned) {
      const activeItems = await tx.assetAssignmentItem.findMany({
        where: { assetId: id, returnedAt: null },
        include: { assignment: true },
      });
      for (const ai of activeItems) {
        await tx.assetAssignmentItem.update({
          where: { id: ai.id },
          data: {
            returnedQty: ai.quantity,
            returnedAt: reportedDate,
            returnCondition: "FAULTY",
          },
        });
        await tx.assetAssignment.update({
          where: { id: ai.assignmentId },
          data: { status: "RETURNED" },
        });
      }
    }

    // 3. Adjust inventory item quantities safely (if linked)
    if (asset.inventoryItemId) {
      const inv = await tx.inventoryItem.findUnique({ where: { id: asset.inventoryItemId } });
      if (inv) {
        const nextAvailable = wasAvailable ? Math.max(0, inv.availableQty - 1) : inv.availableQty;
        const nextAssigned = wasAssigned ? Math.max(0, inv.assignedQty - 1) : inv.assignedQty;
        const nextFaulty = inv.faultyQty + 1;
        await tx.inventoryItem.update({
          where: { id: asset.inventoryItemId },
          data: {
            availableQty: nextAvailable,
            assignedQty: nextAssigned,
            faultyQty: nextFaulty,
            status: computeInventoryStatus(nextAvailable, inv.minStockLevel),
          },
        });
      }
    }

    // 4. Create repair ticket with full fault details & employee responsibility
    const ticketCount = await tx.repairTicket.count();
    const formattedDesc = data.faultCategory
      ? `[${data.faultCategory}] ${data.problemDescription}`
      : data.problemDescription;

    const ticket = await tx.repairTicket.create({
      data: {
        ticketCode: formatBusinessCode("BAL-RPR", ticketCount + 1),
        assetId: id,
        reportedByName: data.reportedByName ?? asset.assignedToName ?? auth.ctx.fullName,
        departmentName: asset.departmentName ?? null,
        assignedTechId: data.assignedTechId ?? null,
        problemDescription: formattedDesc,
        diagnosis: data.notes ?? null,
        priority: data.priority,
        status: "FAULT_REPORTED",
        reportedDate,
      },
    });

    // 5. Create notification
    await tx.notification.create({
      data: {
        type: "FAULTY_EQUIPMENT",
        title: `Faulty Equipment: ${asset.assetCode}`,
        message: `${ticket.ticketCode}: ${formattedDesc.slice(0, 120)}`,
        linkUrl: "/repairs?tab=faulty",
      },
    });

    return { asset: updatedAsset, ticket };
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "ASSET_MOVED_TO_FAULTY",
    entity: "Asset",
    entityId: id,
    ipAddress,
    userAgent,
    previousValues: {
      status: asset.status,
      condition: asset.condition,
      assignedToName: asset.assignedToName ?? null,
    },
    newValues: {
      assetCode: asset.assetCode,
      condition: "FAULTY",
      status: "FAULTY",
      repairTicket: result.ticket.ticketCode,
      faultReportId: result.ticket.id,
      faultCategory: data.faultCategory ?? null,
      faultDescription: data.problemDescription,
    },
  });

  return NextResponse.json({ asset: result.asset, ticket: result.ticket }, { status: 201 });
}
