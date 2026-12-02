import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { z } from "zod";
import { resolveCategoryReference } from "@/lib/category-normalization";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("assets:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }
  const asset = await prisma.asset.findUnique({
    where: { id },
    include: {
      category: true,
      location: true,
      inventoryItem: true,
      assignmentItems: {
        include: {
          assignment: {
            include: {
              assignedBy: { select: { fullName: true } },
            },
          },
        },
        orderBy: { assignment: { assignmentDate: "desc" } },
      },
      repairTickets: {
        orderBy: { reportedDate: "desc" },
        include: { assignedTech: { select: { fullName: true } } },
      },
      maintenanceRecords: { orderBy: { scheduledDate: "desc" } },
      stationAllocations: {
        where: { allocationStatus: "ACTIVE" },
        take: 1,
        include: {
          station: true,
        },
      },
      locationHistory: {
        orderBy: { movementDate: "desc" },
        take: 30,
        include: {
          previousStation: { select: { stationCode: true, stationName: true } },
          newStation: { select: { stationCode: true, stationName: true } },
          performedBy: { select: { fullName: true } },
        },
      },
    },
  });

  if (!asset) return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  return NextResponse.json({ asset });
}

const updateAssetSchema = z.object({
  name:            z.string().min(2).max(200).optional(),
  categoryId:      z.string().trim().min(1).optional(),
  categoryName:    z.string().trim().min(1).optional(),
  category:        z.string().trim().min(1).optional(),
  brand:           z.string().min(1).max(100).optional(),
  model:           z.string().min(1).max(100).optional(),
  serialNumber:    z.string().max(100).nullable().optional(),
  specification:   z.string().max(1000).nullable().optional(),
  processor:       z.string().max(100).nullable().optional(),
  ram:             z.string().max(50).nullable().optional(),
  storage:         z.string().max(50).nullable().optional(),
  operatingSystem: z.string().max(100).nullable().optional(),
  macAddress:      z.string().max(17).nullable().optional(),
  hostname:        z.string().max(100).nullable().optional(),
  condition:       z.enum(["NEW","GOOD","FAIR","FAULTY","DAMAGED","RETIRED"]).optional(),
  notes:           z.string().max(2000).nullable().optional(),
  warrantyMonths:  z.number().int().min(0).nullable().optional(),
  locationId:      z.string().uuid().nullable().optional(),
});

async function updateAssetHandler(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("assets:update");
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;

  const existing = await prisma.asset.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Asset not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateAssetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  let resolvedCategoryId: string | undefined;
  if (data.categoryId || data.categoryName || data.category) {
    const resolved = await resolveCategoryReference(prisma, {
      categoryId: data.categoryId,
      categoryName: data.categoryName || data.category,
    });
    if (!resolved) {
      return NextResponse.json(
        { error: "Valid equipment category is required" },
        { status: 400 }
      );
    }
    resolvedCategoryId = resolved.id;
  }

  const updated = await prisma.asset.update({
    where: { id },
    data: {
      ...(data.name            !== undefined && { name: data.name }),
      ...(resolvedCategoryId   !== undefined && { categoryId: resolvedCategoryId }),
      ...(data.brand           !== undefined && { brand: data.brand }),
      ...(data.model           !== undefined && { model: data.model }),
      ...(data.serialNumber    !== undefined && { serialNumber: data.serialNumber }),
      ...(data.specification   !== undefined && { specification: data.specification }),
      ...(data.processor       !== undefined && { processor: data.processor }),
      ...(data.ram             !== undefined && { ram: data.ram }),
      ...(data.storage         !== undefined && { storage: data.storage }),
      ...(data.operatingSystem !== undefined && { operatingSystem: data.operatingSystem }),
      ...(data.macAddress      !== undefined && { macAddress: data.macAddress }),
      ...(data.hostname        !== undefined && { hostname: data.hostname }),
      ...(data.condition       !== undefined && { condition: data.condition }),
      ...(data.notes           !== undefined && { notes: data.notes }),
      ...(data.warrantyMonths  !== undefined && { warrantyMonths: data.warrantyMonths }),
      ...(data.locationId      !== undefined && { locationId: data.locationId }),
    },
    include: { category: true },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "ASSET_UPDATED",
    entity: "Asset",
    entityId: id,
    ipAddress, userAgent,
    previousValues: { name: existing.name, condition: existing.condition },
    newValues: { name: updated.name,  condition: updated.condition  },
  });

  return NextResponse.json({ asset: updated });
}

export const PATCH = updateAssetHandler;
export const PUT = updateAssetHandler;

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("assets:delete");
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;

  const asset = await prisma.asset.findUnique({
    where: { id },
    include: { assignmentItems: { where: { assignment: { status: "ACTIVE" } } } },
  });
  if (!asset) return NextResponse.json({ error: "Asset not found" }, { status: 404 });

  if (asset.assignmentItems.length > 0) {
    return NextResponse.json(
      { error: "Cannot retire this asset — it has active assignments. Process the return first." },
      { status: 409 }
    );
  }

  await prisma.asset.update({
    where: { id },
    data: { status: "FAULTY", condition: "RETIRED", stationNumber: null },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "ASSET_RETIRED",
    entity: "Asset",
    entityId: id,
    ipAddress, userAgent,
    newValues: { assetCode: asset.assetCode, name: asset.name, reason: "Retired by authorized user" },
  });

  return NextResponse.json({ success: true });
}
