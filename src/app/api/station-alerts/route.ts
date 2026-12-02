import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/rbac";

/**
 * GET /api/station-alerts
 * Returns active (unresolved) empty-station alerts plus available BACKUP assets
 * so the UI can assign a replacement unit in 1 click.
 */
export async function GET() {
  const auth = await requireApiPermission("assets:view");
  if (auth.errorResponse) return auth.errorResponse;

  const [alerts, backupAssets] = await Promise.all([
    prisma.stationAlert.findMany({
      where: { isResolved: false },
      orderBy: { createdAt: "desc" },
    }),
    prisma.asset.findMany({
      where: { status: "BACKUP" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        assetCode: true,
        name: true,
        brand: true,
        model: true,
        serialNumber: true,
        category: { select: { name: true, slug: true } },
      },
    }),
  ]);

  return NextResponse.json({ alerts, backupAssets });
}
