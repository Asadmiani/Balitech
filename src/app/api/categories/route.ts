import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { createCategorySchema, updateCategorySchema } from "@/schemas/inventory";
import {
  findMatchingCategory,
  normalizeCategoryDisplayName,
  normalizeCategoryKey,
  resolveCanonicalCategorySpec,
  slugifyCategory,
} from "@/lib/category-normalization";

export async function GET() {
  const auth = await requireApiPermission("inventory:view");
  if (auth.errorResponse) return auth.errorResponse;

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      children: true,
      _count: { select: { inventoryItems: true, assets: true } },
    },
  });

  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("categories:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  // Normalize & check case-insensitive + singular/plural uniqueness
  const existing = await findMatchingCategory(prisma, parsed.data.name);
  if (existing) {
    return NextResponse.json(
      {
        error: `Category "${parsed.data.name.trim()}" matches existing category "${existing.name}".`,
        category: existing,
      },
      { status: 409 }
    );
  }

  const canonical = resolveCanonicalCategorySpec(parsed.data.name);
  const displayName = canonical
    ? canonical.name
    : normalizeCategoryDisplayName(parsed.data.name);
  const normalizedName = normalizeCategoryKey(displayName);
  const slug = canonical ? canonical.slug : slugifyCategory(displayName);

  const category = await prisma.category.create({
    data: {
      name: displayName,
      normalizedName,
      slug,
      description: parsed.data.description || canonical?.description,
      iconName: parsed.data.iconName || canonical?.iconName || "Package",
      parentId: parsed.data.parentId ?? null,
      isDefault: false,
      sortOrder: canonical?.sortOrder ?? 99,
    },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "CATEGORY_CREATED",
    entity: "Category",
    entityId: category.id,
    ipAddress,
    userAgent,
    newValues: category,
  });

  return NextResponse.json({ category }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiPermission("categories:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { id, name, description, iconName, parentId } = parsed.data;
  const canonical = resolveCanonicalCategorySpec(name);
  const displayName = canonical ? canonical.name : normalizeCategoryDisplayName(name);
  const normalizedName = normalizeCategoryKey(displayName);
  const slug = canonical ? canonical.slug : slugifyCategory(displayName);

  if (id) {
    const existingSelf = await prisma.category.findUnique({ where: { id } });
    if (!existingSelf) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    const duplicate = await findMatchingCategory(prisma, name, id);
    if (duplicate) {
      return NextResponse.json(
        {
          error: `Category "${name.trim()}" conflicts with existing category "${duplicate.name}".`,
          category: duplicate,
        },
        { status: 409 }
      );
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        name: displayName,
        normalizedName,
        slug,
        ...(description !== undefined && { description }),
        ...(iconName !== undefined && { iconName }),
        ...(parentId !== undefined && { parentId }),
      },
    });
    return NextResponse.json({ category: updated });
  }

  // Upsert-style resolution when PUT is called without id: map to existing normalized match or create cleanly
  const matched = await findMatchingCategory(prisma, name);
  if (matched) {
    return NextResponse.json({ category: matched, deduplicated: true });
  }

  const created = await prisma.category.create({
    data: {
      name: displayName,
      normalizedName,
      slug,
      description: description ?? canonical?.description ?? null,
      iconName: iconName || canonical?.iconName || "Package",
      parentId: parentId ?? null,
      isDefault: false,
      sortOrder: canonical?.sortOrder ?? 99,
    },
  });
  return NextResponse.json({ category: created }, { status: 201 });
}
