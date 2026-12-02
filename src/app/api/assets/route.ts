import { NextRequest, NextResponse } from "next/server";
import { AssetStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { createAssetSchema } from "@/schemas/inventory";
import { resolveCategoryReference, resolveQueryCategorySlug } from "@/lib/category-normalization";

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission("assets:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const rawCategorySlug = searchParams.get("category")?.trim() || "";
  const categorySlug = rawCategorySlug ? resolveQueryCategorySlug(rawCategorySlug) : "";

  const statusList = status
    ? status
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const where: Prisma.AssetWhereInput = {
    ...(statusList.length === 1
      ? { status: statusList[0] as AssetStatus }
      : statusList.length > 1
      ? { status: { in: statusList as AssetStatus[] } }
      : {}),
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(search
      ? {
          OR: [
            { assetCode: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
            { serialNumber: { contains: search, mode: "insensitive" } },
            { hostname: { contains: search, mode: "insensitive" } },
            { brand: { contains: search, mode: "insensitive" } },
            { stationNumber: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const assets = await prisma.asset.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });

  return NextResponse.json({ assets });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("assets:create");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = createAssetSchema.safeParse(body);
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

  if (data.serialNumber) {
    const dup = await prisma.asset.findUnique({ where: { serialNumber: data.serialNumber } });
    if (dup) {
      return NextResponse.json({ error: "Serial number already registered" }, { status: 409 });
    }
  }

  const purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : null;
  const warrantyExpiry =
    purchaseDate && data.warrantyMonths
      ? new Date(new Date(purchaseDate).setMonth(purchaseDate.getMonth() + data.warrantyMonths))
      : null;

  const asset = await prisma.$transaction(async (tx) => {
    const count = await tx.asset.count();
    const assetCode = formatBusinessCode("BAL-ASSET", count + 1);
    const created = await tx.asset.create({
      data: {
        assetCode,
        inventoryItemId: data.inventoryItemId ?? null,
        name: data.name,
        categoryId: resolvedCategory.id,
        brand: data.brand,
        model: data.model,
        serialNumber: data.serialNumber ?? null,
        serviceTag: data.serviceTag ?? null,
        specification: data.specification ?? null,
        processor: data.processor ?? null,
        ram: data.ram ?? null,
        storage: data.storage ?? null,
        operatingSystem: data.operatingSystem ?? null,
        macAddress: data.macAddress ?? null,
        hostname: data.hostname ?? null,
        purchasePrice: data.purchasePrice ?? null,
        purchaseDate,
        warrantyMonths: data.warrantyMonths ?? null,
        warrantyExpiry,
        locationId: data.locationId ?? null,
        stationNumber: data.stationNumber?.trim() || null,
        seatNumber: data.stationNumber?.trim() || null,
        condition: data.condition,
        status:
          data.condition === "FAULTY" || data.condition === "DAMAGED"
            ? "FAULTY"
            : data.stationNumber?.trim()
            ? "IN_USE"
            : "BACKUP",
        barcodeValue: assetCode,
        notes: data.notes ?? null,
      },
    });

    if (created.status === "IN_USE" && created.stationNumber) {
      await tx.stationAlert.updateMany({
        where: { stationNumber: created.stationNumber, isResolved: false },
        data: { isResolved: true, resolvedAt: new Date() },
      });
    }

    // QR points only to authenticated internal route (no PII)
    return tx.asset.update({
      where: { id: created.id },
      data: { qrPayload: `/assets/${created.id}` },
    });
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "ASSET_CREATED",
    entity: "Asset",
    entityId: asset.id,
    ipAddress,
    userAgent,
    newValues: { assetCode: asset.assetCode, serialNumber: asset.serialNumber },
  });

  return NextResponse.json({ asset }, { status: 201 });
}
