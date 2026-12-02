import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const updateStationSchema = z.object({
  stationCode: z.string().trim().min(2).max(40).optional(),
  stationName: z.string().trim().min(2).max(120).optional(),
  building: z.string().trim().max(120).optional().nullable(),
  floor: z.string().trim().min(1).max(40).optional(),
  zone: z.string().trim().max(40).optional().nullable(),
  row: z.string().trim().max(40).optional().nullable(),
  deskNumber: z.string().trim().max(40).optional().nullable(),
  department: z.string().trim().min(1).max(100).optional(),
  campaign: z.string().trim().max(120).optional().nullable(),
  team: z.string().trim().max(100).optional().nullable(),
  employeeName: z.string().trim().max(120).optional().nullable(),
  employeeId: z.string().trim().max(60).optional().nullable(),
  agentExtension: z.string().trim().max(30).optional().nullable(),
  supervisorName: z.string().trim().max(120).optional().nullable(),
  status: z
    .enum(["OCCUPIED", "AVAILABLE", "RESERVED", "UNDER_MAINTENANCE", "INACTIVE"])
    .optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
  requirements: z
    .array(
      z.object({
        categoryId: z.string().uuid(),
        requiredQuantity: z.number().int().min(1).max(20),
      })
    )
    .optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("assets:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  const [station, history] = await Promise.all([
    prisma.station.findUnique({
      where: { id },
      include: {
        allocations: {
          where: { allocationStatus: "ACTIVE" },
          orderBy: { allocationDate: "desc" },
          include: {
            asset: {
              include: { category: { select: { id: true, name: true, slug: true } } },
            },
            assignedBy: { select: { fullName: true } },
          },
        },
        requirements: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
      },
    }),
    prisma.assetLocationHistory.findMany({
      where: { OR: [{ previousStationId: id }, { newStationId: id }] },
      orderBy: { movementDate: "desc" },
      take: 30,
      include: {
        asset: { select: { id: true, assetCode: true, name: true } },
        previousStation: { select: { stationCode: true, stationName: true } },
        newStation: { select: { stationCode: true, stationName: true } },
        performedBy: { select: { fullName: true } },
      },
    }),
  ]);

  if (!station) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  return NextResponse.json({ station, history });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("assets:update");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  const existing = await prisma.station.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateStationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { requirements, ...fields } = parsed.data;

  if (fields.stationCode && fields.stationCode !== existing.stationCode) {
    const dup = await prisma.station.findUnique({ where: { stationCode: fields.stationCode } });
    if (dup) {
      return NextResponse.json(
        { error: `Station ID "${fields.stationCode}" already exists.` },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const st = await tx.station.update({
      where: { id },
      data: fields,
    });

    if (requirements !== undefined) {
      await tx.stationEquipmentRequirement.deleteMany({ where: { stationId: id } });
      if (requirements.length > 0) {
        await tx.stationEquipmentRequirement.createMany({
          data: requirements.map((r) => ({
            stationId: id,
            categoryId: r.categoryId,
            requiredQuantity: r.requiredQuantity,
          })),
        });
      }
    }

    return st;
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "STATION_UPDATED",
    entity: "Station",
    entityId: id,
    ipAddress,
    userAgent,
    previousValues: { stationCode: existing.stationCode, status: existing.status },
    newValues: { stationCode: updated.stationCode, status: updated.status },
  });

  return NextResponse.json({ station: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("assets:delete");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  const activeCount = await prisma.stationAllocation.count({
    where: { stationId: id, allocationStatus: "ACTIVE" },
  });
  if (activeCount > 0) {
    return NextResponse.json(
      { error: "Cannot deactivate station with active equipment allocations. Transfer or unassign equipment first." },
      { status: 409 }
    );
  }

  const updated = await prisma.station.update({
    where: { id },
    data: { status: "INACTIVE" },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "STATION_DEACTIVATED",
    entity: "Station",
    entityId: id,
    ipAddress,
    userAgent,
    newValues: { stationCode: updated.stationCode, status: "INACTIVE" },
  });

  return NextResponse.json({ station: updated });
}
