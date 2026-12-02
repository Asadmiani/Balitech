import { PrismaClient } from "@prisma/client";
import {
  CANONICAL_CATEGORIES,
  normalizeCategoryDisplayName,
  normalizeCategoryKey,
  resolveCanonicalCategorySpec,
  slugifyCategory,
} from "../src/lib/category-normalization";

const prisma = new PrismaClient();

async function consolidateCategories() {
  console.log("Starting safe category consolidation migration...");

  const result = await prisma.$transaction(async (tx) => {
    const allCategories = await tx.category.findMany({
      include: {
        _count: {
          select: {
            inventoryItems: true,
            assets: true,
            stationReqs: true,
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    console.log(`Found ${allCategories.length} existing categories before consolidation.`);

    // Group categories by target normalized key
    const groups = new Map<
      string,
      {
        targetSlug: string;
        targetName: string;
        targetNormalizedName: string;
        iconName: string;
        sortOrder: number;
        description: string;
        isDefault: boolean;
        members: typeof allCategories;
      }
    >();

    for (const cat of allCategories) {
      const spec =
        resolveCanonicalCategorySpec(cat.name) ||
        resolveCanonicalCategorySpec(cat.slug);

      const groupKey = spec
        ? spec.normalizedName
        : normalizeCategoryKey(cat.name);

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          targetSlug: spec ? spec.slug : slugifyCategory(cat.name),
          targetName: spec ? spec.name : normalizeCategoryDisplayName(cat.name),
          targetNormalizedName: groupKey,
          iconName: spec ? spec.iconName : cat.iconName || "Package",
          sortOrder: spec ? spec.sortOrder : cat.sortOrder,
          description: spec ? spec.description : cat.description || "",
          isDefault: spec ? true : cat.isDefault,
          members: [],
        });
      }
      groups.get(groupKey)!.members.push(cat);
    }

    let mergedCount = 0;
    let reassignedItems = 0;
    let reassignedAssets = 0;
    let updatedReqs = 0;
    const mergeLog: Array<{ into: string; mergedFrom: string[]; itemsMoved: number; assetsMoved: number }> = [];

    // Temporarily assign unique normalizedName markers to prevent transient unique collisions during renames
    for (const c of allCategories) {
      await tx.category.update({
        where: { id: c.id },
        data: { normalizedName: `__tmp_${c.id}` },
      });
    }

    for (const group of groups.values()) {
      // Pick survivor: prefer exact targetSlug match, else highest combined item+asset count, else first
      const sorted = [...group.members].sort((a, b) => {
        if (a.slug === group.targetSlug && b.slug !== group.targetSlug) return -1;
        if (b.slug === group.targetSlug && a.slug !== group.targetSlug) return 1;
        const aWeight = a._count.inventoryItems + a._count.assets;
        const bWeight = b._count.inventoryItems + b._count.assets;
        return bWeight - aWeight;
      });

      const survivor = sorted[0];
      const duplicates = sorted.slice(1);
      let groupItemsMoved = 0;
      let groupAssetsMoved = 0;

      for (const dup of duplicates) {
        // 1. Reassign InventoryItems
        const movedInv = await tx.inventoryItem.updateMany({
          where: { categoryId: dup.id },
          data: { categoryId: survivor.id },
        });
        reassignedItems += movedInv.count;
        groupItemsMoved += movedInv.count;

        // 2. Reassign Assets
        const movedAssets = await tx.asset.updateMany({
          where: { categoryId: dup.id },
          data: { categoryId: survivor.id },
        });
        reassignedAssets += movedAssets.count;
        groupAssetsMoved += movedAssets.count;

        // 3. Reassign child categories if any
        await tx.category.updateMany({
          where: { parentId: dup.id },
          data: { parentId: survivor.id },
        });

        // 4. Merge StationEquipmentRequirement carefully (unique on [stationId, categoryId])
        const dupReqs = await tx.stationEquipmentRequirement.findMany({
          where: { categoryId: dup.id },
        });
        for (const req of dupReqs) {
          const existingTargetReq = await tx.stationEquipmentRequirement.findUnique({
            where: {
              stationId_categoryId: {
                stationId: req.stationId,
                categoryId: survivor.id,
              },
            },
          });
          if (existingTargetReq) {
            await tx.stationEquipmentRequirement.update({
              where: { id: existingTargetReq.id },
              data: {
                requiredQuantity: Math.max(
                  existingTargetReq.requiredQuantity,
                  req.requiredQuantity
                ),
              },
            });
            await tx.stationEquipmentRequirement.delete({ where: { id: req.id } });
          } else {
            await tx.stationEquipmentRequirement.update({
              where: { id: req.id },
              data: { categoryId: survivor.id },
            });
          }
          updatedReqs += 1;
        }

        // 5. Delete duplicate category
        await tx.category.delete({ where: { id: dup.id } });
        mergedCount += 1;
      }

      if (duplicates.length > 0 || survivor.name !== group.targetName || survivor.slug !== group.targetSlug) {
        mergeLog.push({
          into: `${group.targetName} (${group.targetSlug})`,
          mergedFrom: group.members.map((m) => `${m.name} (${m.slug})`),
          itemsMoved: groupItemsMoved,
          assetsMoved: groupAssetsMoved,
        });
      }

      // Temporarily suffix slug/name before final pass? No, our disjoint groups won't collide
      // except if another survivor still holds the target slug/name; since all canonical specs have disjoint slugs/names,
      // rename survivor to final standardized metadata now:
      await tx.category.update({
        where: { id: survivor.id },
        data: {
          slug: group.targetSlug,
          name: group.targetName,
          normalizedName: group.targetNormalizedName,
          iconName: group.iconName,
          sortOrder: group.sortOrder,
          description: group.description || undefined,
          isDefault: group.isDefault,
        },
      });
    }

    // Ensure every canonical category exists (none missing)
    for (const spec of CANONICAL_CATEGORIES) {
      await tx.category.upsert({
        where: { slug: spec.slug },
        update: {
          name: spec.name,
          normalizedName: spec.normalizedName,
          iconName: spec.iconName,
          sortOrder: spec.sortOrder,
          description: spec.description,
          isDefault: true,
        },
        create: {
          slug: spec.slug,
          name: spec.name,
          normalizedName: spec.normalizedName,
          iconName: spec.iconName,
          sortOrder: spec.sortOrder,
          description: spec.description,
          isDefault: true,
        },
      });
    }

    const finalCategories = await tx.category.findMany({
      include: {
        _count: {
          select: {
            inventoryItems: true,
            assets: true,
            stationReqs: true,
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    await tx.auditLog.create({
      data: {
        action: "CATEGORY_CONSOLIDATION_MIGRATION",
        entity: "Category",
        previousValues: { totalCategories: allCategories.length },
        newValues: {
          totalCategories: finalCategories.length,
          duplicatesDeleted: mergedCount,
          reassignedItems,
          reassignedAssets,
          updatedReqs,
          merges: mergeLog,
        },
      },
    });

    return {
      beforeCount: allCategories.length,
      afterCount: finalCategories.length,
      mergedCount,
      reassignedItems,
      reassignedAssets,
      updatedReqs,
      mergeLog,
      finalCategories,
    };
  });

  console.log("Migration summary:");
  console.log(`  Before: ${result.beforeCount} categories -> After: ${result.afterCount} categories`);
  console.log(`  Duplicates removed: ${result.mergedCount}`);
  console.log(`  Reassigned InventoryItems: ${result.reassignedItems}`);
  console.log(`  Reassigned Assets: ${result.reassignedAssets}`);
  console.log(`  Updated StationRequirements: ${result.updatedReqs}`);
  for (const m of result.mergeLog) {
    console.log(`  - ${m.mergedFrom.join(" + ")} => ${m.into} (itemsMoved=${m.itemsMoved}, assetsMoved=${m.assetsMoved})`);
  }
  console.log("\nFinal standardized categories:");
  for (const c of result.finalCategories) {
    console.log(
      `  [${c.sortOrder}] ${c.name} (slug=${c.slug}, normalized=${c.normalizedName}, inv=${c._count.inventoryItems}, ast=${c._count.assets})`
    );
  }
}

consolidateCategories()
  .catch((err) => {
    console.error("Category consolidation failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
