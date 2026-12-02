import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, hasPermission, requireApiPermission } from "@/lib/rbac";

const updateRepairSchema = z.object({
  status: z
    .enum([
      "FAULT_REPORTED",
      "UNDER_INSPECTION",
      "UNDER_REPAIR",
      "WAITING_FOR_PARTS",
      "SENT_TO_VENDOR",
      "REPAIRED",
      "UNREPAIRABLE",
      "RETIRED",
    ])
    .optional(),
  diagnosis: z.string().trim().max(2000).optional().nullable(),
  repairAction: z.string().trim().max(2000).optional().nullable(),
  partsUsed: z.string().trim().max(1000).optional().nullable(),
  repairCost: z.coerce.number().min(0).optional().nullable(),
  returnToAvailableStock: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("repairs:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const body = await req.json();
  const parsed = updateRepairSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid repair update" }, { status: 400 });
  }

  const { returnToAvailableStock, ...fields } = parsed.data;
  if (returnToAvailableStock && !hasPermission(auth.ctx, "repairs:return_stock")) {
    return NextResponse.json(
      { error: "Forbidden: authorized confirmation required to return repaired equipment to stock" },
      { status: 403 }
    );
  }

  const existing = await prisma.repairTicket.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Repair ticket not found" }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const isCompleted = fields.status === "REPAIRED" || fields.status === "UNREPAIRABLE" || fields.status === "RETIRED";
    const ticket = await tx.repairTicket.update({
      where: { id },
      data: {
        ...fields,
        ...(isCompleted ? { completionDate: new Date() } : {}),
        ...(returnToAvailableStock ? { returnedToStock: true, status: "REPAIRED" } : {}),
      },
    });

    if (returnToAvailableStock) {
      await tx.asset.update({
        where: { id: existing.assetId },
        data: {
          status: "BACKUP",
          condition: "GOOD",
          stationNumber: null,
          faultReason: null,
          assignedToName: null,
          departmentName: null,
          seatNumber: null,
        },
      });
    } else if (fields.status === "UNDER_REPAIR" || fields.status === "UNDER_INSPECTION" || fields.status === "SENT_TO_VENDOR") {
      await tx.asset.update({
        where: { id: existing.assetId },
        data: { status: "FAULTY" },
      });
    } else if (fields.status === "RETIRED" || fields.status === "UNREPAIRABLE") {
      await tx.asset.update({
        where: { id: existing.assetId },
        data: { status: "FAULTY", condition: "RETIRED", stationNumber: null },
      });
    }

    return ticket;
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "REPAIR_UPDATED",
    entity: "RepairTicket",
    entityId: id,
    ipAddress,
    userAgent,
    previousValues: { status: existing.status },
    newValues: { status: updated.status, returnedToStock: updated.returnedToStock },
  });

  return NextResponse.json({ ticket: updated });
}
