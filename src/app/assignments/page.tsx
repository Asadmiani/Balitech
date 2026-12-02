"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Plus, Printer, RotateCcw } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

interface AssignmentRow {
  id: string;
  assignmentCode: string;
  assignmentDate: string;
  status: string;
  notes: string | null;
  assignedToName: string;
  departmentName: string | null;
  seatNumber: string | null;
  assignedBy: { fullName: string };
  items: {
    id: string;
    quantity: number;
    asset: { assetCode: string; name: string; serialNumber: string | null } | null;
    inventoryItem: { itemCode: string; name: string } | null;
  }[];
}

export default function AssignmentsPage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [availableAssets, setAvailableAssets] = useState<{ id: string; assetCode: string; name: string; serialNumber: string | null }[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [assignedToName, setAssignedToName] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [seatNumber, setSeatNumber] = useState("");
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [meRes, asnRes, astRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/assignments"),
      fetch("/api/assets?status=BACKUP"),
    ]);
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    if (asnRes.ok) setAssignments((await asnRes.json()).assignments || []);
    if (astRes.ok) setAvailableAssets((await astRes.json()).assets || []);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!assignedToName.trim() || selectedAssetIds.length === 0) {
      setError("Enter an assignee name and select at least one available asset.");
      return;
    }
    const res = await fetch("/api/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignedToName: assignedToName.trim(),
        departmentName: departmentName.trim() || null,
        seatNumber: seatNumber.trim() || null,
        assetIds: selectedAssetIds,
        notes: notes || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to create assignment");
      return;
    }
    setShowNew(false);
    setAssignedToName("");
    setDepartmentName("");
    setSeatNumber("");
    setSelectedAssetIds([]);
    setNotes("");
    await load();
  }

  async function handleReturn(id: string) {
    const res = await fetch(`/api/assignments/${id}/return`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ condition: "GOOD", notes: "Returned via IT portal" }),
    });
    if (res.ok) await load();
  }

  function printReceipt(asn: AssignmentRow) {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("BALITECH ENTERPRISE IT", 14, 18);
    doc.setFontSize(11);
    doc.text(`Equipment Assignment Receipt — ${asn.assignmentCode}`, 14, 26);
    doc.setFontSize(9);
    doc.text(`Assigned To: ${asn.assignedToName}`, 14, 34);
    doc.text(`Department / Unit: ${asn.departmentName || "—"}  |  Seat: ${asn.seatNumber || "—"}`, 14, 40);
    doc.text(`Date: ${formatDate(asn.assignmentDate)}  |  Assigned By: ${asn.assignedBy.fullName}`, 14, 46);

    autoTable(doc, {
      startY: 54,
      head: [["Code", "Equipment", "Serial Number", "Qty"]],
      body: asn.items.map((i) => [
        i.asset?.assetCode || i.inventoryItem?.itemCode || "—",
        i.asset?.name || i.inventoryItem?.name || "—",
        i.asset?.serialNumber || "Bulk",
        String(i.quantity),
      ]),
    });

    doc.save(`${asn.assignmentCode}-receipt.pdf`);
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle="Asset Assignments & Returns"
      breadcrumb={["BALITECH IT", "Asset Assignments"]}
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Button onClick={() => setShowNew((s) => !s)} className="bg-[#F28C00] hover:bg-[#E97800]">
            <Plus className="h-4 w-4" />
            New Assignment
          </Button>
        </div>

        {showNew && (
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Assign Equipment</h2>
            {error && <p className="mb-3 text-xs text-[#DC2626]">{error}</p>}
            <form onSubmit={handleAssign} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">Assigned To *</label>
                  <Input
                    required
                    value={assignedToName}
                    onChange={(e) => setAssignedToName(e.target.value)}
                    placeholder="Full name or workstation"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Department / Unit</label>
                  <Input
                    value={departmentName}
                    onChange={(e) => setDepartmentName(e.target.value)}
                    placeholder="e.g. Support, Sales, IT"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Seat / Desk</label>
                  <Input
                    value={seatNumber}
                    onChange={(e) => setSeatNumber(e.target.value)}
                    placeholder="e.g. F1-S04"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Notes</label>
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Setup notes" />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  Select Available Assets ({selectedAssetIds.length} selected)
                </label>
                <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-3 dark:border-[#25374C] sm:grid-cols-2 lg:grid-cols-3">
                  {availableAssets.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No available serialized assets.</p>
                  ) : (
                    availableAssets.map((a) => {
                      const checked = selectedAssetIds.includes(a.id);
                      return (
                        <label
                          key={a.id}
                          className="flex cursor-pointer items-center gap-2 rounded border border-slate-100 p-2 text-xs hover:bg-slate-50 dark:border-[#25374C] dark:hover:bg-[#16283D]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedAssetIds((prev) =>
                                checked ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                              )
                            }
                          />
                          <span className="font-mono text-[#2563EB]">{a.assetCode}</span>
                          <span className="truncate">{a.name}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                <Button type="submit">Confirm Assignment</Button>
                <Button type="button" variant="outline" onClick={() => setShowNew(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                <tr>
                  <th className="px-4 py-3">Assignment ID</th>
                  <th className="px-4 py-3">Assigned To</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Seat</th>
                  <th className="px-4 py-3">Equipment</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                {assignments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#64748B]">
                      <ClipboardCheck className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      No asset assignments recorded yet.
                    </td>
                  </tr>
                ) : (
                  assignments.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 font-mono font-medium text-[#2563EB]">
                        {a.assignmentCode}
                      </td>
                      <td className="px-4 py-3 font-medium">{a.assignedToName}</td>
                      <td className="px-4 py-3">{a.departmentName || "—"}</td>
                      <td className="px-4 py-3">{a.seatNumber || "—"}</td>
                      <td className="px-4 py-3">
                        {a.items.map((i) => i.asset?.assetCode || i.inventoryItem?.name).join(", ")}
                      </td>
                      <td className="px-4 py-3">{formatDate(a.assignmentDate)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={a.status === "ACTIVE" ? "blue" : "success"}>
                          {a.status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" onClick={() => printReceipt(a)}>
                            <Printer className="h-3.5 w-3.5" />
                            Receipt
                          </Button>
                          {a.status === "ACTIVE" && (
                            <Button size="sm" variant="secondary" onClick={() => handleReturn(a.id)}>
                              <RotateCcw className="h-3.5 w-3.5" />
                              Return
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
