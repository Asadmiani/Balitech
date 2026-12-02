import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";

const createRepairSchema = z.object({
  assetId: z.string().uuid(),
  reportedByName: z.string().trim().max(150).optional().nullable(),
  departmentName: z.string().trim().max(100).optional().nullable(),
  assignedTechId: z.string().uuid().optional().nullable(),
  problemDescription: z.string().trim().min(5).max(2000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
});

export async function GET() {
  const auth = await requireApiPermission("repairs:view");
  if (auth.errorResponse) return auth.errorResponse;

  const tickets = await prisma.repairTicket.findMany({
    orderBy: { reportedDate: "desc" },
    include: {
      asset: {
        select: {
          id: true,
          assetCode: true,
          name: true,
          brand: true,
          model: true,
          serialNumber: true,
          imagePath: true,
          category: { select: { name: true, slug: true } },
        },
      },
      assignedTech: { select: { id: true, fullName: true } },
      vendor: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("repairs:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = createRepairSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const ticket = await prisma.$transaction(async (tx) => {
    const count = await tx.repairTicket.count();
    const created = await tx.repairTicket.create({
      data: {
        ticketCode: formatBusinessCode("BAL-REP", count + 1),
        assetId: data.assetId,
        reportedByName: data.reportedByName ?? auth.ctx.fullName,
        departmentName: data.departmentName ?? null,
        assignedTechId: data.assignedTechId ?? null,
        problemDescription: data.problemDescription,
        priority: data.priority,
        status: "FAULT_REPORTED",
      },
      include: { asset: true },
    });

    await tx.asset.update({
      where: { id: data.assetId },
      data: { status: "FAULTY", condition: "FAULTY" },
    });

    await tx.notification.create({
      data: {
        type: "FAULTY_EQUIPMENT",
        title: `Faulty Equipment Reported: ${created.asset.assetCode}`,
        message: `${created.ticketCode}: ${data.problemDescription.slice(0, 120)}`,
        linkUrl: "/repairs?tab=faulty",
      },
    });

    return created;
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "REPAIR_TICKET_CREATED",
    entity: "RepairTicket",
    entityId: ticket.id,
    ipAddress,
    userAgent,
    newValues: { ticketCode: ticket.ticketCode, assetId: data.assetId },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}
