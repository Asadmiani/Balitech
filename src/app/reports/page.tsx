"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, FileText, Printer } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { AppShell, ShellUser } from "@/components/AppShell";
import { AnimatedBrandLogo } from "@/components/AnimatedBrandLogo";
import { Button, Card, Select } from "@/components/ui/primitives";

const REPORT_TYPES = [
  { id: "total_inventory", label: "1. Total Inventory" },
  { id: "out_of_stock", label: "2. Out of Stock" },
  { id: "faulty_equipment", label: "3. Faulty Equipment" },
  { id: "repair_history", label: "4. Repair History & Costs" },
  { id: "stock_transactions", label: "5. Stock Transactions" },
  { id: "audit_activity", label: "6. Audit Activity" },
  { id: "equipment_by_station", label: "7. Equipment by Station" },
  { id: "equipment_by_floor", label: "8. Equipment by Floor" },
  { id: "equipment_by_campaign", label: "9. Equipment by Campaign" },
  { id: "equipment_by_employee", label: "10. Equipment by Employee" },
  { id: "unallocated_equipment", label: "11. Unallocated Equipment" },
  { id: "station_equipment_summary", label: "12. Station Equipment Summary" },
  { id: "asset_location_history", label: "13. Asset Location History" },
];

export default function ReportsPage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [reportType, setReportType] = useState("total_inventory");
  const [report, setReport] = useState<{
    title: string;
    columns: string[];
    rows: (string | number)[][];
    generatedAt: string;
  } | null>(null);

  const load = useCallback(async () => {
    const [meRes, repRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch(`/api/reports?type=${reportType}`),
    ]);
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    if (repRes.ok) {
      setReport(await repRes.json());
    }
  }, [reportType, router]);

  useEffect(() => {
    load();
  }, [load]);

  function exportPdf() {
    if (!report) return;
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("BALITECH ENTERPRISE IT MANAGEMENT SYSTEM", 14, 16);
    doc.setFontSize(11);
    doc.text(report.title, 14, 24);
    doc.setFontSize(8);
    doc.text(`Generated: ${new Date(report.generatedAt).toLocaleString()}`, 14, 30);

    autoTable(doc, {
      startY: 36,
      head: [report.columns],
      body: report.rows.map((r) => r.map(String)),
    });
    doc.save(`balitech-${reportType}.pdf`);
  }

  function exportCsv() {
    if (!report) return;
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [
      report.columns.map(esc).join(","),
      ...report.rows.map((r) => r.map(esc).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `balitech-${reportType}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle="Reports & Analytics"
      breadcrumb={["BALITECH IT", "Reports & Analytics"]}
    >
      <div className="space-y-5">
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4 print:hidden">
          <Select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="w-72"
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.label}
              </option>
            ))}
          </Select>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </Button>
            <Button variant="outline" onClick={exportPdf}>
              <FileText className="h-4 w-4" />
              Export PDF
            </Button>
            <Button variant="outline" onClick={exportCsv}>
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </Button>
            <a href={`/api/reports?type=${reportType}&format=xlsx`}>
              <Button>
                <FileSpreadsheet className="h-4 w-4" />
                Export Excel
              </Button>
            </a>
          </div>
        </Card>

        {report && (
          <Card className="p-6">
            <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-4">
                <AnimatedBrandLogo variant="document" />
                <div>
                  <h2 className="text-base font-bold text-[#172033] dark:text-white">
                    {report.title}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Generated {new Date(report.generatedAt).toLocaleString()} • {report.rows.length} record(s)
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-slate-800 dark:bg-slate-900">
                  <tr>
                    {report.columns.map((col) => (
                      <th key={col} className="px-3 py-2.5">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.rows.length === 0 ? (
                    <tr>
                      <td colSpan={report.columns.length} className="px-3 py-8 text-center text-[#64748B]">
                        No data available for this report.
                      </td>
                    </tr>
                  ) : (
                    report.rows.map((row, idx) => (
                      <tr key={idx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
