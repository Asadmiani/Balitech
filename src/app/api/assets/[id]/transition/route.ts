import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, getRequestMeta } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { formatBusinessCode } from "@/lib/code-generator";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const transitionSchema = z.object({
  targetStatus: z.enum(["IN_USE", "BACKUP", "FAULTY"]),
  stationNumber: z.string().trim().max(60).optional().nullable(),
  faultReason: z.string().trim().max(1000).optional().nullable(),
});

/**
 * POST /api/assets/[id]/transition
 * Unified 1-click lifecycle state transition:
 *  - IN_USE <-> BACKUP <-> FAULTY
 *  - Automatically creates/resolves StationAlert entries
 *  - Logs every transition in AuditLog
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const body = await req.json();
  const parsed = transitionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { targetStatus, stationNumber, faultReason } = parsed.data;
  const requiredPerm = targetStatus === "FAULTY" ? "assets:move_faulty" : "assets:update";
  const auth = await requireApiPermission(requiredPerm);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid asset ID" }, { status: 400 });
  }

  if (targetStatus === "IN_USE" && (!stationNumber || !stationNumber.trim())) {
    return NextResponse.json(
      { error: "Station Number is required when deploying an asset to In Use." },
      { status: 400 }
    );
  }

  const cleanStation = stationNumber?.trim() || null;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.findUnique({ where: { id } });
      if (!asset) {
        throw new Error("NOT_FOUND");
      }
      if (asset.status === targetStatus && (targetStatus !== "IN_USE" || asset.stationNumber === cleanStation)) {
        throw new Error(`ALREADY_IN_STATE:${targetStatus}`);
      }

      const prevStatus = asset.status;
      const prevStation = asset.stationNumber;
      let updatedAsset;

      if (targetStatus === "FAULTY") {
        updatedAsset = await tx.asset.update({
          where: { id },
          data: {
            status: "FAULTY",
            condition: "FAULTY",
            previousStationNumber: prevStation ?? asset.previousStationNumber,
            stationNumber: null,
            seatNumber: null,
            assignedToName: null,
            faultReason: faultReason?.trim() || "Marked faulty via 1-click action",
          },
          include: { category: true },
        });

        const ticketCount = await tx.repairTicket.count();
        await tx.repairTicket.create({
          data: {
            ticketCode: formatBusinessCode("BAL-RPR", ticketCount + 1),
            assetId: id,
            reportedByName: auth.ctx.fullName,
            problemDescription:
              faultReason?.trim() ||
              `Marked faulty${prevStation ? ` (pulled from ${prevStation})` : ""}`,
            priority: "MEDIUM",
            status: "FAULT_REPORTED",
            reportedDate: new Date(),
          },
        });

        // Trigger Station Vacancy Alert if it came from a station
        if (prevStation) {
          const otherAtStation = await tx.asset.count({
            where: { stationNumber: prevStation, status: "IN_USE", id: { not: id } },
          });
          if (otherAtStation === 0) {
            await tx.stationAlert.upsert({
              where: { stationNumber: prevStation },
              update: {
                previousAssetId: asset.id,
                previousAssetCode: asset.assetCode,
                reason: faultReason?.trim() || "Active PC marked faulty",
                isResolved: false,
                resolvedAt: null,
              },
              create: {
                stationNumber: prevStation,
                previousAssetId: asset.id,
                previousAssetCode: asset.assetCode,
                reason: faultReason?.trim() || "Active PC marked faulty",
                isResolved: false,
              },
            });
          }
        }
      } else if (targetStatus === "BACKUP") {
        updatedAsset = await tx.asset.update({
          where: { id },
          data: {
            status: "BACKUP",
            condition: asset.condition === "FAULTY" ? "GOOD" : asset.condition,
            previousStationNumber:
              prevStatus === "IN_USE" ? prevStation : asset.previousStationNumber,
            stationNumber: null,
            seatNumber: null,
            assignedToName: null,
            faultReason: null,
          },
          include: { category: true },
        });

        // If pulled from an active station, trigger Station Vacancy Alert
        if (prevStatus === "IN_USE" && prevStation) {
          const otherAtStation = await tx.asset.count({
            where: { stationNumber: prevStation, status: "IN_USE", id: { not: id } },
          });
          if (otherAtStation === 0) {
            await tx.stationAlert.upsert({
              where: { stationNumber: prevStation },
              update: {
                previousAssetId: asset.id,
                previousAssetCode: asset.assetCode,
                reason: "Active PC moved to Backup",
                isResolved: false,
                resolvedAt: null,
              },
              create: {
                stationNumber: prevStation,
                previousAssetId: asset.id,
                previousAssetCode: asset.assetCode,
                reason: "Active PC moved to Backup",
                isResolved: false,
              },
            });
          }
        }

        // If coming from FAULTY, mark open repair tickets as REPAIRED
        if (prevStatus === "FAULTY") {
          await tx.repairTicket.updateMany({
            where: {
              assetId: id,
              status: { notIn: ["REPAIRED", "UNREPAIRABLE", "RETIRED"] },
            },
            data: {
              status: "REPAIRED",
              returnedToStock: true,
              completionDate: new Date(),
            },
          });
        }
      } else {
        // targetStatus === "IN_USE"
        updatedAsset = await tx.asset.update({
          where: { id },
          data: {
            status: "IN_USE",
            condition: asset.condition === "FAULTY" ? "GOOD" : asset.condition,
            stationNumber: cleanStation,
            seatNumber: cleanStation,
            faultReason: null,
          },
          include: { category: true },
        });

        // Resolve any empty station alert for cleanStation
        if (cleanStation) {
          await tx.stationAlert.updateMany({
            where: { stationNumber: cleanStation, isResolved: false },
            data: { isResolved: true, resolvedAt: new Date() },
          });
        }

        if (prevStatus === "FAULTY") {
          await tx.repairTicket.updateMany({
            where: {
              assetId: id,
              status: { notIn: ["REPAIRED", "UNREPAIRABLE", "RETIRED"] },
            },
            data: {
              status: "REPAIRED",
              returnedToStock: true,
              completionDate: new Date(),
            },
          });
        }
      }

      return { asset: updatedAsset, prevStatus, prevStation };
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    const fromLabel = result.prevStation
      ? `${result.prevStation} (${result.prevStatus})`
      : result.prevStatus;
    const toLabel =
      targetStatus === "IN_USE" ? `${cleanStation} (IN_USE)` : targetStatus;

    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "ASSET_STATUS_TRANSITION",
      entity: "Asset",
      entityId: id,
      ipAddress,
      userAgent,
      previousValues: { status: result.prevStatus, stationNumber: result.prevStation },
      newValues: {
        status: targetStatus,
        stationNumber: cleanStation,
        summary: `Asset #${result.asset.assetCode} moved from ${fromLabel} to ${toLabel}`,
      },
    });

    return NextResponse.json({ asset: result.asset });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }
    if (msg.startsWith("ALREADY_IN_STATE:")) {
      return NextResponse.json(
        { error: `Asset is already in ${targetStatus} state.` },
        { status: 409 }
      );
    }
    throw err;
  }
}
