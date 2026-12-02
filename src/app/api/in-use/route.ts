import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/rbac";

/**
 * GET /api/in-use
 * Returns live Inventory In Use KPIs, filtered in-use equipment rows,
 * station-wise overview, location movement history, and eligible backup assets.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiPermission("assets:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const categoryId = searchParams.get("categoryId")?.trim() || "";
  const floor = searchParams.get("floor")?.trim() || "";
  const stationId = searchParams.get("stationId")?.trim() || "";
  const campaign = searchParams.get("campaign")?.trim() || "";
  const employee = searchParams.get("employee")?.trim() || "";
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || "25")));

  const assetWhere: Prisma.AssetWhereInput = {
    status: "IN_USE",
    ...(categoryId ? { categoryId } : {}),
    ...(stationId
      ? {
          stationAllocations: {
            some: { stationId, allocationStatus: "ACTIVE" },
          },
        }
      : {}),
    ...(floor
      ? {
          stationAllocations: {
            some: { allocationStatus: "ACTIVE", station: { floor: { equals: floor, mode: "insensitive" } } },
          },
        }
      : {}),
    ...(campaign
      ? {
          stationAllocations: {
            some: {
              allocationStatus: "ACTIVE",
              OR: [
                { campaign: { contains: campaign, mode: "insensitive" } },
                { station: { campaign: { contains: campaign, mode: "insensitive" } } },
              ],
            },
          },
        }
      : {}),
    ...(employee
      ? {
          OR: [
            { assignedToName: { contains: employee, mode: "insensitive" } },
            {
              stationAllocations: {
                some: { allocationStatus: "ACTIVE", employeeName: { contains: employee, mode: "insensitive" } },
              },
            },
          ],
        }
      : {}),
    ...(search
      ? {
          OR: [
            { assetCode: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
            { brand: { contains: search, mode: "insensitive" } },
            { model: { contains: search, mode: "insensitive" } },
            { serialNumber: { contains: search, mode: "insensitive" } },
            { stationNumber: { contains: search, mode: "insensitive" } },
            { assignedToName: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [
    inUseAssets,
    totalInUseFiltered,
    allInUseCount,
    allInUseAssetsForKpi,
    stations,
    backupAssets,
    locationHistory,
    categories,
  ] = await Promise.all([
    prisma.asset.findMany({
      where: assetWhere,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        stationAllocations: {
          where: { allocationStatus: "ACTIVE" },
          take: 1,
          include: {
            station: true,
          },
        },
      },
    }),
    prisma.asset.count({ where: assetWhere }),
    prisma.asset.count({ where: { status: "IN_USE" } }),
    prisma.asset.findMany({
      where: { status: "IN_USE" },
      select: {
        id: true,
        stationNumber: true,
        assignedToName: true,
        stationAllocations: {
          where: { allocationStatus: "ACTIVE" },
          take: 1,
          select: { id: true, employeeName: true },
        },
      },
    }),
    prisma.station.findMany({
      orderBy: [{ floor: "asc" }, { stationCode: "asc" }],
      include: {
        allocations: {
          where: { allocationStatus: "ACTIVE" },
          include: {
            asset: {
              select: {
                id: true,
                assetCode: true,
                name: true,
                brand: true,
                model: true,
                serialNumber: true,
                condition: true,
                category: { select: { id: true, name: true, slug: true } },
              },
            },
          },
        },
        requirements: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
      },
    }),
    prisma.asset.findMany({
      where: { status: "BACKUP" },
      orderBy: { createdAt: "desc" },
      include: { category: { select: { id: true, name: true, slug: true } } },
    }),
    prisma.assetLocationHistory.findMany({
      orderBy: { movementDate: "desc" },
      take: 60,
      include: {
        asset: { select: { id: true, assetCode: true, name: true } },
        previousStation: { select: { stationCode: true, stationName: true } },
        newStation: { select: { stationCode: true, stationName: true } },
        performedBy: { select: { fullName: true } },
      },
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const totalActiveStations = stations.filter((s) => s.status !== "INACTIVE").length;
  const occupiedStations = stations.filter((s) => s.status === "OCCUPIED").length;
  const emptyStations = stations.filter((s) => s.status === "AVAILABLE").length;

  const assetsAssignedToEmployees = allInUseAssetsForKpi.filter(
    (a) => Boolean(a.assignedToName || a.stationAllocations[0]?.employeeName)
  ).length;

  const assetsWithoutConfirmedStation = allInUseAssetsForKpi.filter(
    (a) => a.stationAllocations.length === 0 && !a.stationNumber
  ).length;

  return NextResponse.json({
    kpis: {
      totalAssetsInUse: allInUseCount,
      totalActiveStations,
      occupiedStations,
      emptyStations,
      assetsAssignedToEmployees,
      assetsWithoutConfirmedStation,
    },
    inUseAssets,
    pagination: {
      page,
      pageSize,
      total: totalInUseFiltered,
      totalPages: Math.max(1, Math.ceil(totalInUseFiltered / pageSize)),
    },
    stations,
    backupAssets,
    locationHistory,
    categories,
  });
}
