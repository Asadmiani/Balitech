import type { PrismaClient } from "@prisma/client";

export interface AggregatedCategoryStat {
  id: string;
  slug: string;
  name: string;
  iconName: string | null;
  description: string | null;
  recordCount: number;
  inventoryRecordCount: number;
  assetRecordCount: number;
  totalQty: number;
  availableQty: number;
  assignedQty: number;
  faultyQty: number;
}

/**
 * Dynamically calculates category totals across unified Asset records and
 * non-archived bulk InventoryItem records without double-counting linked assets.
 */
export async function getAggregatedCategoryStats(
  db: PrismaClient
): Promise<{
  stats: AggregatedCategoryStat[];
  summary: {
    totalInventory: number;
    availableStock: number;
    assignedEquipment: number;
    faultyEquipment: number;
  };
}> {
  const [categories, inventoryItems, standaloneAssets] = await Promise.all([
    db.category.findMany({
      where: { parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    db.inventoryItem.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: {
        categoryId: true,
        totalQty: true,
        availableQty: true,
        assignedQty: true,
        faultyQty: true,
      },
    }),
    db.asset.findMany({
      where: {
        inventoryItemId: null,
        condition: { not: "RETIRED" },
      },
      select: {
        categoryId: true,
        status: true,
      },
    }),
  ]);

  const map = new Map<string, AggregatedCategoryStat>();
  for (const cat of categories) {
    map.set(cat.id, {
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      iconName: cat.iconName,
      description: cat.description,
      recordCount: 0,
      inventoryRecordCount: 0,
      assetRecordCount: 0,
      totalQty: 0,
      availableQty: 0,
      assignedQty: 0,
      faultyQty: 0,
    });
  }

  for (const item of inventoryItems) {
    const entry = map.get(item.categoryId);
    if (!entry) continue;
    entry.inventoryRecordCount += 1;
    entry.recordCount += 1;
    entry.totalQty += item.totalQty;
    entry.availableQty += item.availableQty;
    entry.assignedQty += item.assignedQty;
    entry.faultyQty += item.faultyQty;
  }

  for (const asset of standaloneAssets) {
    const entry = map.get(asset.categoryId);
    if (!entry) continue;
    entry.assetRecordCount += 1;
    entry.recordCount += 1;
    entry.totalQty += 1;
    if (asset.status === "BACKUP") entry.availableQty += 1;
    else if (asset.status === "IN_USE") entry.assignedQty += 1;
    else if (asset.status === "FAULTY") entry.faultyQty += 1;
  }

  const stats = Array.from(map.values());
  const summary = stats.reduce(
    (acc, s) => ({
      totalInventory: acc.totalInventory + s.totalQty,
      availableStock: acc.availableStock + s.availableQty,
      assignedEquipment: acc.assignedEquipment + s.assignedQty,
      faultyEquipment: acc.faultyEquipment + s.faultyQty,
    }),
    { totalInventory: 0, availableStock: 0, assignedEquipment: 0, faultyEquipment: 0 }
  );

  return { stats, summary };
}
