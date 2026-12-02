import { NextRequest, NextResponse } from "next/server";
import { Prisma, StationStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const stationSchema = z.object({
  stationCode: z.string().trim().min(2, "Station ID is required").max(40),
  stationName: z.string().trim().min(2, "Station Name is required").max(120),
  building: z.string().trim().max(120).optional().nullable(),
  floor: z.string().trim().min(1, "Floor is required").max(40),
  zone: z.string().trim().max(40).optional().nullable(),
  row: z.string().trim().max(40).optional().nullable(),
  deskNumber: z.string().trim().max(40).optional().nullable(),
  department: z.string().trim().min(1, "Department is required").max(100),
  campaign: z.string().trim().max(120).optional().nullable(),
  team: z.string().trim().max(100).optional().nullable(),
  employeeName: z.string().trim().max(120).optional().nullable(),
  employeeId: z.string().trim().max(60).optional().nullable(),
  agentExtension: z.string().trim().max(30).optional().nullable(),
  supervisorName: z.string().trim().max(120).optional().nullable(),
  status: z
    .enum(["OCCUPIED", "AVAILABLE", "RESERVED", "UNDER_MAINTENANCE", "INACTIVE"])
    .default("AVAILABLE"),
  notes: z.string().trim().max(1000).optional().nullable(),
});

const bulkImportSchema = z.object({
  items: z.array(stationSchema).min(1).max(500),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission("assets:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const floor = searchParams.get("floor")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const campaign = searchParams.get("campaign")?.trim() || "";

  const where: Prisma.StationWhereInput = {
    ...(floor ? { floor: { equals: floor, mode: "insensitive" } } : {}),
    ...(status ? { status: status as StationStatus } : {}),
    ...(campaign ? { campaign: { contains: campaign, mode: "insensitive" } } : {}),
    ...(search
      ? {
          OR: [
            { stationCode: { contains: search, mode: "insensitive" } },
            { stationName: { contains: search, mode: "insensitive" } },
            { employeeName: { contains: search, mode: "insensitive" } },
            { employeeId: { contains: search, mode: "insensitive" } },
            { campaign: { contains: search, mode: "insensitive" } },
            { department: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const stations = await prisma.station.findMany({
    where,
    orderBy: [{ floor: "asc" }, { stationCode: "asc" }],
    include: {
      allocations: {
        where: { allocationStatus: "ACTIVE" },
        include: {
          asset: {
            select: {
              id: true,
              assetCode: true,
              name: true,
              brand: true,
              model: true,
              serialNumber: true,
              condition: true,
              category: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      },
      requirements: {
        include: { category: { select: { id: true, name: true, slug: true } } },
      },
    },
  });

  return NextResponse.json({ stations });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("assets:create");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const { ipAddress, userAgent } = await getRequestMeta();

  // Support bulk CSV import
  if (Array.isArray(body?.items)) {
    const parsedBulk = bulkImportSchema.safeParse(body);
    if (!parsedBulk.success) {
      return NextResponse.json(
        { error: "Bulk validation failed", details: parsedBulk.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    let createdCount = 0;
    const skippedCodes: string[] = [];

    await prisma.$transaction(async (tx) => {
      for (const item of parsedBulk.data.items) {
        const exists = await tx.station.findUnique({
          where: { stationCode: item.stationCode },
        });
        if (exists) {
          skippedCodes.push(item.stationCode);
          continue;
        }
        await tx.station.create({ data: item });
        createdCount++;
      }
    });

    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "STATIONS_BULK_IMPORTED",
      entity: "Station",
      ipAddress,
      userAgent,
      newValues: { createdCount, skippedCodes },
    });

    return NextResponse.json({ createdCount, skippedCodes }, { status: 201 });
  }

  const parsed = stationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.station.findUnique({
    where: { stationCode: parsed.data.stationCode },
  });
  if (existing) {
    return NextResponse.json(
      { error: `Station ID "${parsed.data.stationCode}" already exists.` },
      { status: 409 }
    );
  }

  const station = await prisma.station.create({
    data: parsed.data,
  });

  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "STATION_CREATED",
    entity: "Station",
    entityId: station.id,
    ipAddress,
    userAgent,
    newValues: { stationCode: station.stationCode, stationName: station.stationName },
  });

  return NextResponse.json({ station }, { status: 201 });
}
