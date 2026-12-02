import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { computeInventoryStatus } from "@/schemas/inventory";
import { resolveCategoryReference } from "@/lib/category-normalization";
import { z } from "zod";

const updateInventorySchema = z.object({
  name:          z.string().min(2).max(200).optional(),
  categoryId:    z.string().trim().min(1).optional(),
  categoryName:  z.string().trim().min(1).optional(),
  category:      z.string().trim().min(1).optional(),
  brand:         z.string().min(1).max(100).optional(),
  model:         z.string().min(1).max(100).optional(),
  totalQty:      z.number().int().min(0).optional(),
  serialNumber:  z.string().max(100).nullable().optional(),
  specification: z.string().max(1000).nullable().optional(),
  description:   z.string().max(2000).nullable().optional(),
  condition:     z.enum(["NEW","GOOD","FAIR","FAULTY","DAMAGED","RETIRED"]).optional(),
  storageShelf:  z.string().max(100).nullable().optional(),
  purchasePrice: z.number().positive().nullable().optional(),
  purchaseDate:  z.string().nullable().optional(),
  warrantyMonths:z.number().int().min(0).nullable().optional(),
  vendorId:      z.string().uuid().nullable().optional(),
  locationId:    z.string().uuid().nullable().optional(),
  minStockLevel: z.number().int().min(0).optional(),
  maxStockLevel: z.number().int().min(0).nullable().optional(),
  isSerialized:  z.boolean().optional(),
  notes:         z.string().max(2000).nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("inventory:view");
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;

  const item = await prisma.inventoryItem.findUnique({
    where: { id },
    include: {
      category: true,
      vendor: { select: { id: true, name: true } },
      location: { select: { id: true, name: true } },
      stockTransactions: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { performedBy: { select: { fullName: true } } },
      },
      assignmentItems: {
        include: {
          assignment: {
            select: {
              assignmentCode: true,
              assignmentDate: true,
              status: true,
              assignedToName: true,
              departmentName: true,
            },
          },
        },
        orderBy: { assignment: { assignmentDate: "desc" } },
        take: 10,
      },
    },
  });

  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ item });
}

async function updateInventoryHandler(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("inventory:update");
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;

  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.status === "ARCHIVED") {
    return NextResponse.json({ error: "Cannot update an archived item" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = updateInventorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }, { status: 400 });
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

  const purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : undefined;
  const warrantyExpiry = purchaseDate && data.warrantyMonths
    ? new Date(new Date(purchaseDate).setMonth(purchaseDate.getMonth() + data.warrantyMonths))
    : undefined;

  // If totalQty is being updated, recalculate available
  let availableQty = existing.availableQty;
  if (data.totalQty !== undefined) {
    const diff = data.totalQty - existing.totalQty;
    availableQty = Math.max(0, existing.availableQty + diff);
  }
  const computedStatus = computeInventoryStatus(
    availableQty,
    data.minStockLevel ?? existing.minStockLevel
  );

  const updated = await prisma.inventoryItem.update({
    where: { id },
    data: {
      ...(data.name          !== undefined && { name: data.name }),
      ...(resolvedCategoryId !== undefined && { categoryId: resolvedCategoryId }),
      ...(data.brand         !== undefined && { brand: data.brand }),
      ...(data.model         !== undefined && { model: data.model }),
      ...(data.totalQty      !== undefined && { totalQty: data.totalQty, availableQty }),
      ...(data.serialNumber  !== undefined && { serialNumber: data.serialNumber }),
      ...(data.specification !== undefined && { specification: data.specification }),
      ...(data.description   !== undefined && { description: data.description }),
      ...(data.condition     !== undefined && { condition: data.condition }),
      ...(data.storageShelf  !== undefined && { storageShelf: data.storageShelf }),
      ...(data.purchasePrice !== undefined && { purchasePrice: data.purchasePrice }),
      ...(purchaseDate       !== undefined && { purchaseDate }),
      ...(data.warrantyMonths!== undefined && { warrantyMonths: data.warrantyMonths }),
      ...(warrantyExpiry     !== undefined && { warrantyExpiry }),
      ...(data.vendorId      !== undefined && { vendorId: data.vendorId }),
      ...(data.locationId    !== undefined && { locationId: data.locationId }),
      ...(data.minStockLevel !== undefined && { minStockLevel: data.minStockLevel }),
      ...(data.maxStockLevel !== undefined && { maxStockLevel: data.maxStockLevel }),
      ...(data.isSerialized  !== undefined && { isSerialized: data.isSerialized }),
      status: computedStatus,
    },
    include: { category: true },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "INVENTORY_UPDATED",
    entity: "InventoryItem",
    entityId: id,
    ipAddress, userAgent,
    previousValues: { name: existing.name, totalQty: existing.totalQty, condition: existing.condition },
    newValues: { name: updated.name, totalQty: updated.totalQty, condition: updated.condition },
  });

  return NextResponse.json({ item: updated });
}

export const PATCH = updateInventoryHandler;
export const PUT = updateInventoryHandler;

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("inventory:delete");
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;

  const item = await prisma.inventoryItem.findUnique({
    where: { id },
    include: { assignmentItems: { where: { assignment: { status: "ACTIVE" } } } },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Safety: prevent hard delete if actively assigned
  if (item.assignmentItems.length > 0) {
    return NextResponse.json(
      { error: "Cannot archive this item — it has active assignments. Return all equipment first." },
      { status: 409 }
    );
  }

  // Soft archive
  await prisma.inventoryItem.update({
    where: { id },
    data: { status: "ARCHIVED" },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "INVENTORY_ARCHIVED",
    entity: "InventoryItem",
    entityId: id,
    ipAddress, userAgent,
    newValues: { itemCode: item.itemCode, name: item.name, reason: "Soft archived by authorized user" },
  });

  return NextResponse.json({ success: true });
}
