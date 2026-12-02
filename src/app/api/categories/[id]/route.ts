import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { updateCategorySchema } from "@/schemas/inventory";
import {
  findMatchingCategory,
  normalizeCategoryDisplayName,
  normalizeCategoryKey,
  resolveCanonicalCategorySpec,
  slugifyCategory,
} from "@/lib/category-normalization";

async function updateCategoryById(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("categories:manage");
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;

  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const duplicate = await findMatchingCategory(prisma, parsed.data.name, id);
  if (duplicate) {
    return NextResponse.json(
      {
        error: `Category "${parsed.data.name.trim()}" conflicts with existing category "${duplicate.name}".`,
        category: duplicate,
      },
      { status: 409 }
    );
  }

  const canonical = resolveCanonicalCategorySpec(parsed.data.name);
  const displayName = canonical
    ? canonical.name
    : normalizeCategoryDisplayName(parsed.data.name);

  const updated = await prisma.category.update({
    where: { id },
    data: {
      name: displayName,
      normalizedName: normalizeCategoryKey(displayName),
      slug: canonical ? canonical.slug : slugifyCategory(displayName),
      ...(parsed.data.description !== undefined && { description: parsed.data.description }),
      ...(parsed.data.iconName !== undefined && { iconName: parsed.data.iconName }),
      ...(parsed.data.parentId !== undefined && { parentId: parsed.data.parentId }),
    },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "CATEGORY_UPDATED",
    entity: "Category",
    entityId: id,
    ipAddress,
    userAgent,
    previousValues: { name: existing.name, slug: existing.slug },
    newValues: { name: updated.name, slug: updated.slug },
  });

  return NextResponse.json({ category: updated });
}

export const PATCH = updateCategoryById;
export const PUT = updateCategoryById;

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("categories:manage");
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;

  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: { select: { inventoryItems: true, assets: true, stationReqs: true } },
    },
  });
  if (!category) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  if (
    category._count.inventoryItems > 0 ||
    category._count.assets > 0 ||
    category._count.stationReqs > 0
  ) {
    return NextResponse.json(
      { error: "Cannot delete category that still has inventory items, assets, or station requirements." },
      { status: 409 }
    );
  }

  await prisma.category.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
