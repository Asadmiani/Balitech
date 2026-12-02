import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, hasPermission, requireApiPermission } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission("reports:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "total_inventory";
  const format = searchParams.get("format") || "json";

  if (format === "xlsx" && !hasPermission(auth.ctx, "reports:export")) {
    return NextResponse.json({ error: "Forbidden: export permission required" }, { status: 403 });
  }

  let title = "Total Inventory Report";
  let columns: string[] = [];
  let rows: (string | number)[][] = [];

  if (type === "out_of_stock") {
    title = "Out of Stock Equipment Report";
    columns = ["Item ID", "Name", "Category", "Brand", "Total", "Assigned", "Faulty", "Available"];
    const items = await prisma.inventoryItem.findMany({
      where: { status: { not: "ARCHIVED" }, availableQty: { lte: 0 } },
      include: { category: true },
    });
    rows = items.map((i) => [
      i.itemCode,
      i.name,
      i.category.name,
      i.brand,
      i.totalQty,
      i.assignedQty,
      i.faultyQty,
      i.availableQty,
    ]);
  } else if (type === "faulty_equipment" || type === "repair_history") {
    title = type === "faulty_equipment" ? "Faulty Equipment Report" : "Repair History Report";
    columns = ["Ticket ID", "Asset ID", "Asset Name", "Priority", "Status", "Cost", "Reported Date"];
    const tickets = await prisma.repairTicket.findMany({
      include: { asset: true },
      orderBy: { reportedDate: "desc" },
    });
    rows = tickets.map((t) => [
      t.ticketCode,
      t.asset.assetCode,
      t.asset.name,
      t.priority,
      t.status,
      Number(t.repairCost || 0),
      t.reportedDate.toISOString().slice(0, 10),
    ]);
  } else if (type === "stock_transactions") {
    title = "Stock Transactions Report";
    columns = ["Transaction ID", "Item", "Type", "Quantity", "Prev Qty", "New Qty", "Date"];
    const txns = await prisma.stockTransaction.findMany({
      include: { inventoryItem: true },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    rows = txns.map((t) => [
      t.transactionCode,
      t.inventoryItem.name,
      t.type,
      t.quantity,
      t.previousQty,
      t.newQty,
      t.createdAt.toISOString().slice(0, 10),
    ]);
  } else if (type === "audit_activity") {
    if (!hasPermission(auth.ctx, "audit:view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    title = "Audit Activity Report";
    columns = ["Action", "Entity", "Actor", "IP Address", "Timestamp"];
    const logs = await prisma.auditLog.findMany({
      include: { user: { select: { username: true } } },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    rows = logs.map((l) => [
      l.action,
      l.entity,
      l.user?.username || "System",
      l.ipAddress || "—",
      l.createdAt.toISOString(),
    ]);
  } else if (type === "equipment_by_station") {
    title = "Equipment by Station Report";
    columns = ["Station Code", "Station Name", "Floor", "Department", "Campaign", "Asset Code", "Equipment", "Category", "Employee", "Allocated Date"];
    const allocations = await prisma.stationAllocation.findMany({
      where: { allocationStatus: "ACTIVE" },
      include: {
        station: true,
        asset: { include: { category: true } },
      },
      orderBy: [{ station: { floor: "asc" } }, { station: { stationCode: "asc" } }],
    });
    rows = allocations.map((a) => [
      a.station.stationCode,
      a.station.stationName,
      a.station.floor,
      a.station.department,
      a.campaign || a.station.campaign || "—",
      a.asset.assetCode,
      a.asset.name,
      a.asset.category.name,
      a.employeeName || a.station.employeeName || "Unassigned",
      a.allocationDate.toISOString().slice(0, 10),
    ]);
  } else if (type === "equipment_by_floor") {
    title = "Equipment by Floor Summary";
    columns = ["Floor", "Total Stations", "Occupied Stations", "Empty Stations", "Allocated Equipment Count"];
    const stations = await prisma.station.findMany({
      where: { status: { not: "INACTIVE" } },
      include: { allocations: { where: { allocationStatus: "ACTIVE" } } },
    });
    const byFloor = new Map<string, { total: number; occupied: number; empty: number; equip: number }>();
    for (const s of stations) {
      const cur = byFloor.get(s.floor) || { total: 0, occupied: 0, empty: 0, equip: 0 };
      cur.total += 1;
      if (s.status === "OCCUPIED") cur.occupied += 1;
      if (s.status === "AVAILABLE") cur.empty += 1;
      cur.equip += s.allocations.length;
      byFloor.set(s.floor, cur);
    }
    rows = Array.from(byFloor.entries()).map(([f, v]) => [f, v.total, v.occupied, v.empty, v.equip]);
  } else if (type === "equipment_by_campaign") {
    title = "Equipment by Campaign Report";
    columns = ["Campaign", "Stations", "Allocated Equipment", "Assigned Employees"];
    const stations = await prisma.station.findMany({
      where: { status: { not: "INACTIVE" } },
      include: { allocations: { where: { allocationStatus: "ACTIVE" } } },
    });
    const byCamp = new Map<string, { stations: number; equip: number; employees: Set<string> }>();
    for (const s of stations) {
      const camp = s.campaign || "Unassigned Campaign";
      const cur = byCamp.get(camp) || { stations: 0, equip: 0, employees: new Set() };
      cur.stations += 1;
      cur.equip += s.allocations.length;
      if (s.employeeName) cur.employees.add(s.employeeName);
      s.allocations.forEach((a) => { if (a.employeeName) cur.employees.add(a.employeeName); });
      byCamp.set(camp, cur);
    }
    rows = Array.from(byCamp.entries()).map(([c, v]) => [c, v.stations, v.equip, v.employees.size]);
  } else if (type === "equipment_by_employee") {
    title = "Equipment by Employee / Agent Report";
    columns = ["Employee / Agent", "Station Code", "Floor", "Campaign", "Asset Code", "Equipment", "Category", "Serial Number"];
    const allocations = await prisma.stationAllocation.findMany({
      where: { allocationStatus: "ACTIVE" },
      include: { station: true, asset: { include: { category: true } } },
      orderBy: { employeeName: "asc" },
    });
    rows = allocations.map((a) => [
      a.employeeName || a.station.employeeName || "Unassigned",
      a.station.stationCode,
      a.station.floor,
      a.campaign || a.station.campaign || "—",
      a.asset.assetCode,
      a.asset.name,
      a.asset.category.name,
      a.asset.serialNumber || "—",
    ]);
  } else if (type === "unallocated_equipment") {
    title = "Unallocated / Unconfirmed In-Use Equipment";
    columns = ["Asset Code", "Name", "Category", "Brand", "Model", "Status", "Legacy Station", "Assigned To"];
    const assets = await prisma.asset.findMany({
      where: {
        status: { in: ["IN_USE", "BACKUP"] },
        stationAllocations: { none: { allocationStatus: "ACTIVE" } },
      },
      include: { category: true },
      orderBy: { assetCode: "asc" },
    });
    rows = assets.map((a) => [
      a.assetCode,
      a.name,
      a.category.name,
      a.brand,
      a.model,
      a.status,
      a.stationNumber || "—",
      a.assignedToName || "—",
    ]);
  } else if (type === "station_equipment_summary") {
    title = "Station Equipment Summary";
    columns = ["Station Code", "Station Name", "Floor", "Status", "Agent", "Allocated Items", "Required Items", "Missing Items"];
    const stations = await prisma.station.findMany({
      where: { status: { not: "INACTIVE" } },
      include: {
        allocations: { where: { allocationStatus: "ACTIVE" } },
        requirements: true,
      },
      orderBy: [{ floor: "asc" }, { stationCode: "asc" }],
    });
    rows = stations.map((s) => {
      const allocCount = s.allocations.length;
      const reqCount = s.requirements.reduce((sum, r) => sum + r.requiredQuantity, 0);
      return [
        s.stationCode,
        s.stationName,
        s.floor,
        s.status,
        s.employeeName || "—",
        allocCount,
        reqCount,
        Math.max(0, reqCount - allocCount),
      ];
    });
  } else if (type === "asset_location_history") {
    title = "Complete Asset Location History";
    columns = ["Date", "Movement Type", "Asset Code", "Asset Name", "Previous Station", "New Station", "Employee", "Reason", "Performed By"];
    const history = await prisma.assetLocationHistory.findMany({
      include: {
        asset: true,
        previousStation: true,
        newStation: true,
        performedBy: { select: { fullName: true } },
      },
      orderBy: { movementDate: "desc" },
      take: 500,
    });
    rows = history.map((h) => [
      h.movementDate.toISOString().slice(0, 10),
      h.movementType,
      h.asset.assetCode,
      h.asset.name,
      h.previousStation ? h.previousStation.stationCode : "Inventory",
      h.newStation ? h.newStation.stationCode : "Inventory",
      h.newEmployee || h.previousEmployee || "—",
      h.movementReason || "—",
      h.performedBy?.fullName || "System",
    ]);
  } else {
    title = "Total Inventory Report";
    columns = ["Item ID", "Name", "Category", "Brand", "Model", "Total", "Available", "Assigned", "Faulty", "Status"];
    const items = await prisma.inventoryItem.findMany({
      where: { status: { not: "ARCHIVED" } },
      include: { category: true },
      orderBy: { itemCode: "asc" },
    });
    rows = items.map((i) => [
      i.itemCode,
      i.name,
      i.category.name,
      i.brand,
      i.model,
      i.totalQty,
      i.availableQty,
      i.assignedQty,
      i.faultyQty,
      i.status,
    ]);
  }

  if (format === "xlsx") {
    const { ipAddress, userAgent } = await getRequestMeta();
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: "REPORT_EXPORTED",
      entity: "Report",
      ipAddress,
      userAgent,
      newValues: { type, format },
    });

    const wb = new ExcelJS.Workbook();
    wb.creator = "BALITECH IT Management System";
    const ws = wb.addWorksheet(title.slice(0, 31));
    ws.addRow(["BALITECH ENTERPRISE IT MANAGEMENT SYSTEM"]);
    ws.addRow([title, `Generated: ${new Date().toISOString().slice(0, 19)}`]);
    ws.addRow([]);
    ws.addRow(columns);
    for (const r of rows) ws.addRow(r);

    const buffer = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="balitech-${type}.xlsx"`,
      },
    });
  }

  return NextResponse.json({ title, columns, rows, generatedAt: new Date().toISOString() });
}
