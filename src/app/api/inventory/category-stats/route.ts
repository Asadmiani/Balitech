import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/rbac";
import { getAggregatedCategoryStats } from "@/lib/category-stats";

/**
 * GET /api/inventory/category-stats
 * Returns dynamically aggregated equipment statistics grouped by category
 * from unified Assets & active InventoryItems so counts stay synchronized.
 */
export async function GET() {
  const auth = await requireApiPermission("inventory:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { stats, summary } = await getAggregatedCategoryStats(prisma);

  return NextResponse.json({
    stats,
    summary,
    totalCategories: stats.length,
  });
}
