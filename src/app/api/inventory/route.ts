import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { computeInventoryStatus, createInventorySchema } from "@/schemas/inventory";
import { resolveCategoryReference, resolveQueryCategorySlug } from "@/lib/category-normalization";

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission("inventory:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const rawCategorySlug = searchParams.get("category")?.trim() || "";
  const categorySlug = rawCategorySlug ? resolveQueryCategorySlug(rawCategorySlug) : "";
  const brand = searchParams.get("brand")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const outOfStockOnly = searchParams.get("outOfStock") === "true";
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || "25")));

  const where: Prisma.InventoryItemWhereInput = {
    status: status ? (status as Prisma.EnumInventoryStatusFilter) : { not: "ARCHIVED" },
    ...(outOfStockOnly ? { availableQty: { lte: 0 } } : {}),
    ...(brand ? { brand: { equals: brand, mode: "insensitive" } } : {}),
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(search
      ? {
          OR: [
            { itemCode: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
            { brand: { contains: search, mode: "insensitive" } },
            { model: { contains: search, mode: "insensitive" } },
            { serialNumber: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.inventoryItem.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        vendor: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
      },
    }),
    prisma.inventoryItem.count({ where }),
  ]);

  return NextResponse.json({
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("inventory:create");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = createInventorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const resolvedCategory = await resolveCategoryReference(prisma, {
    categoryId: data.categoryId,
    categoryName: data.categoryName || data.category,
  });
  if (!resolvedCategory) {
    return NextResponse.json(
      { error: "Valid equipment category is required" },
      { status: 400 }
    );
  }

  const purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : null;
  const warrantyExpiry =
    purchaseDate && data.warrantyMonths
      ? new Date(new Date(purchaseDate).setMonth(purchaseDate.getMonth() + data.warrantyMonths))
      : null;

  const availableQty = data.condition === "FAULTY" || data.condition === "DAMAGED" ? 0 : data.totalQty;
  const faultyQty = data.condition === "FAULTY" || data.condition === "DAMAGED" ? data.totalQty : 0;
  const computedStatus = computeInventoryStatus(availableQty, data.minStockLevel);

  const item = await prisma.$transaction(async (tx) => {
    const count = await tx.inventoryItem.count();
    const itemCode = formatBusinessCode("BAL-IT", count + 1);

    const created = await tx.inventoryItem.create({
      data: {
        itemCode,
        name: data.name,
        categoryId: resolvedCategory.id,
        brand: data.brand,
        model: data.model,
        totalQty: data.totalQty,
        availableQty,
        assignedQty: 0,
        faultyQty,
        serialNumber: data.serialNumber ?? null,
        specification: data.specification ?? null,
        description: data.description ?? null,
        purchasePrice: data.purchasePrice ?? null,
        purchaseDate,
        vendorId: data.vendorId ?? null,
        warrantyMonths: data.warrantyMonths ?? null,
        warrantyExpiry,
        locationId: data.locationId ?? null,
        storageShelf: data.storageShelf ?? null,
        condition: data.condition,
        status: computedStatus,
        minStockLevel: data.minStockLevel,
        maxStockLevel: data.maxStockLevel ?? null,
        isSerialized: data.isSerialized,
        createdById: auth.ctx.userId,
      },
      include: { category: true },
    });

    if (data.totalQty > 0) {
      const txnCount = await tx.stockTransaction.count();
      await tx.stockTransaction.create({
        data: {
          transactionCode: formatBusinessCode("BAL-TXN", txnCount + 1),
          inventoryItemId: created.id,
          type: "RECEIVE",
          quantity: data.totalQty,
          previousQty: 0,
          newQty: data.totalQty,
          unitCost: data.purchasePrice ?? null,
          referenceNumber: created.itemCode,
          notes: "Initial inventory registration",
          performedById: auth.ctx.userId,
        },
      });
    }

    return created;
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "INVENTORY_CREATED",
    entity: "InventoryItem",
    entityId: item.id,
    ipAddress,
    userAgent,
    newValues: { itemCode: item.itemCode, name: item.name, totalQty: item.totalQty },
  });

  return NextResponse.json({ item }, { status: 201 });
}
