import { prisma } from "@/lib/prisma";
import { getAggregatedCategoryStats } from "@/lib/category-stats";

export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  iconName: string | null;
  totalQty: number;
  availableQty: number;
  assignedQty: number;
  faultyQty: number;
}

export async function getDashboardData() {
  const [
    catAggregation,
    inventoryItems,
    underRepairCount,
    recentAudits,
    warrantyAlerts,
  ] = await Promise.all([
    getAggregatedCategoryStats(prisma),
    prisma.inventoryItem.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: {
        id: true,
        itemCode: true,
        name: true,
        categoryId: true,
        brand: true,
        totalQty: true,
        availableQty: true,
        assignedQty: true,
        faultyQty: true,
        minStockLevel: true,
        warrantyExpiry: true,
      },
    }),
    prisma.repairTicket.count({
      where: {
        status: {
          in: ["FAULT_REPORTED", "UNDER_INSPECTION", "UNDER_REPAIR", "WAITING_FOR_PARTS", "SENT_TO_VENDOR"],
        },
      },
    }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { fullName: true, username: true } } },
    }),
    prisma.inventoryItem.findMany({
      where: {
        status: { not: "ARCHIVED" },
        warrantyExpiry: {
          lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          gte: new Date(),
        },
      },
      take: 5,
      orderBy: { warrantyExpiry: "asc" },
      select: { id: true, itemCode: true, name: true, warrantyExpiry: true },
    }),
  ]);

  const { stats: categoryCards, summary } = catAggregation;
  const { totalInventory, availableStock, assignedEquipment, faultyEquipment } = summary;
  let outOfStockItems = 0;

  const brandMap = new Map<string, number>();
  const lowStockAlerts: { id: string; itemCode: string; name: string; availableQty: number; minStockLevel: number }[] = [];

  for (const item of inventoryItems) {
    if (item.availableQty <= 0) {
      outOfStockItems += 1;
    } else if (item.availableQty <= item.minStockLevel) {
      lowStockAlerts.push({
        id: item.id,
        itemCode: item.itemCode,
        name: item.name,
        availableQty: item.availableQty,
        minStockLevel: item.minStockLevel,
      });
    }

    brandMap.set(item.brand, (brandMap.get(item.brand) || 0) + item.totalQty);
  }

  const brandChart = Array.from(brandMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  return {
    categoryCards,
    statusSummary: {
      totalInventory,
      availableStock,
      assignedEquipment,
      outOfStockItems,
      faultyEquipment,
      underRepairCount,
    },
    charts: {
      byCategory: categoryCards.map((c) => ({
        name: c.name,
        Available: c.availableQty,
        Assigned: c.assignedQty,
        Faulty: c.faultyQty,
      })),
      byBrand: brandChart,
    },
    alerts: {
      lowStock: lowStockAlerts.slice(0, 5),
      warrantyExpiring: warrantyAlerts,
    },
    recentActivities: recentAudits.map((a) => ({
      id: a.id,
      action: a.action,
      entity: a.entity,
      actor: a.user?.fullName || a.user?.username || "System",
      createdAt: a.createdAt.toISOString(),
    })),
  };
}
