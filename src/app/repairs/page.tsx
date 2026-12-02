"use client";

import React, { Suspense, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus, Wrench, CheckCircle2, AlertTriangle, ExternalLink,
  ArchiveRestore, RotateCcw, Loader2, X,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { formatDate, cn } from "@/lib/utils";

interface RepairRow {
  id: string;
  ticketCode: string;
  problemDescription: string;
  priority: string;
  status: string;
  repairCost: string | null;
  reportedDate: string;
  returnedToStock: boolean;
  reportedByName: string | null;
  asset: { id: string; assetCode: string; name: string; serialNumber?: string | null };
  assignedTech?: { fullName: string } | null;
}

interface FaultyAssetRow {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string | null;
  previousStationNumber: string | null;
  faultReason: string | null;
  status: string;
  category: { name: string };
}

interface EmptyStationOption {
  id: string;
  stationNumber: string;
}

type RepairTab = "faulty" | "in-repair" | "resolved" | "all";

function RepairsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as RepairTab) || "faulty";

  const [user, setUser] = useState<ShellUser | null>(null);
  const [tickets, setTickets] = useState<RepairRow[]>([]);
  const [faultyAssets, setFaultyAssets] = useState<FaultyAssetRow[]>([]);
  const [allAssets, setAllAssets] = useState<{ id: string; assetCode: string; name: string }[]>([]);
  const [emptyStations, setEmptyStations] = useState<EmptyStationOption[]>([]);
  const [activeTab, setActiveTab] = useState<RepairTab>(
    ["faulty", "in-repair", "resolved", "all"].includes(initialTab) ? initialTab : "faulty"
  );
  const [showNew, setShowNew] = useState(false);
  const [assetId, setAssetId] = useState("");
  const [problemDescription, setProblemDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Return to Station modal
  const [returnAsset, setReturnAsset] = useState<FaultyAssetRow | null>(null);
  const [returnStation, setReturnStation] = useState("");
  const [returning, setReturning] = useState(false);

  const load = useCallback(async () => {
    const [meRes, repRes, faultyRes, allAstRes, alertRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/repairs"),
      fetch("/api/assets?status=FAULTY"),
      fetch("/api/assets"),
      fetch("/api/station-alerts"),
    ]);
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    if (repRes.ok) setTickets((await repRes.json()).tickets || []);
    if (faultyRes.ok) setFaultyAssets((await faultyRes.json()).assets || []);
    if (allAstRes.ok) {
      const ad = await allAstRes.json();
      setAllAssets(ad.assets || []);
      if (!assetId && ad.assets?.length) setAssetId(ad.assets[0].id);
    }
    if (alertRes.ok) {
      setEmptyStations((await alertRes.json()).alerts || []);
    }
  }, [router, assetId]);

  useEffect(() => {
    load();
  }, [load]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/repairs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assetId, problemDescription, priority }),
    });
    if (res.ok) {
      setShowNew(false);
      setProblemDescription("");
      await load();
    }
  }

  async function updateStatus(id: string, status: string, returnToAvailableStock = false) {
    const res = await fetch(`/api/repairs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, returnToAvailableStock }),
    });
    if (res.ok) {
      notify(returnToAvailableStock ? "Marked repaired and moved to Backup Assets." : "Repair status updated.");
      await load();
    }
  }

  async function moveFaultyAssetToBackup(asset: FaultyAssetRow) {
    setBusyId(asset.id);
    setFaultyAssets((prev) => prev.filter((x) => x.id !== asset.id));
    try {
      const res = await fetch(`/api/assets/${asset.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetStatus: "BACKUP" }),
      });
      if (res.ok) notify(`${asset.assetCode} repaired and moved to Backup Assets.`);
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReturnToStation(e: React.FormEvent) {
    e.preventDefault();
    if (!returnAsset || !returnStation.trim()) return;
    setReturning(true);
    try {
      const res = await fetch(`/api/assets/${returnAsset.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "IN_USE",
          stationNumber: returnStation.trim(),
        }),
      });
      if (res.ok) {
        setFaultyAssets((prev) => prev.filter((x) => x.id !== returnAsset.id));
        notify(`${returnAsset.assetCode} returned to ${returnStation.trim()} (In Use).`);
        setReturnAsset(null);
        await load();
      }
    } finally {
      setReturning(false);
    }
  }

  if (!user) return null;

  const faultyList = tickets.filter((t) => t.status === "FAULT_REPORTED");
  const inRepairList = tickets.filter((t) =>
    ["UNDER_INSPECTION", "UNDER_REPAIR", "WAITING_FOR_PARTS", "SENT_TO_VENDOR"].includes(t.status)
  );
  const resolvedList = tickets.filter((t) =>
    ["REPAIRED", "UNREPAIRABLE", "RETIRED"].includes(t.status)
  );

  const displayedTickets =
    activeTab === "faulty"
      ? faultyList
      : activeTab === "in-repair"
      ? inRepairList
      : activeTab === "resolved"
      ? resolvedList
      : tickets;

  const tabs: { id: RepairTab; label: string }[] = [
    { id: "faulty", label: `Faulty / Reported (${faultyAssets.length})` },
    { id: "in-repair", label: `In Repair (${inRepairList.length})` },
    { id: "resolved", label: `Resolved (${resolvedList.length})` },
    { id: "all", label: `All Tickets (${tickets.length})` },
  ];

  return (
    <AppShell
      user={user}
      pageTitle="Repairs & Maintenance (Faulty)"
      breadcrumb={["BALITECH IT", "Repairs & Maintenance"]}
    >
      <div className="space-y-5">
        {toast && (
          <div className="fixed right-4 top-20 z-[200] rounded-xl bg-[#16A34A] px-4 py-3 text-xs font-medium text-white shadow-xl">
            {toast}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white/88 p-1 dark:border-[#25374C] dark:bg-[#101F33]/88">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  activeTab === t.id
                    ? "bg-[#F28C00] text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 dark:text-[#A5B4C7] dark:hover:bg-[#16283D]"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Button onClick={() => setShowNew((s) => !s)} className="bg-[#F28C00] hover:bg-[#E97800]">
            <Plus className="h-4 w-4" />
            Report Fault / Repair
          </Button>
        </div>

        {showNew && (
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Create Repair Ticket</h2>
            <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                {allAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetCode} — {a.name}
                  </option>
                ))}
              </Select>
              <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </Select>
              <Input
                required
                placeholder="Problem description *"
                value={problemDescription}
                onChange={(e) => setProblemDescription(e.target.value)}
              />
              <div className="flex gap-2 sm:col-span-3">
                <Button type="submit">Submit Ticket</Button>
                <Button type="button" variant="outline" onClick={() => setShowNew(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Faulty Assets Lifecycle Panel */}
        {(activeTab === "faulty" || activeTab === "all") && (
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5 dark:border-[#25374C]">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-[#F1F5F9]">
                <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
                Faulty Assets ({faultyAssets.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                  <tr>
                    <th className="px-4 py-3">Asset ID</th>
                    <th className="px-4 py-3">Equipment</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Pulled From Station</th>
                    <th className="px-4 py-3">Fault Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">1-Click Recovery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                  {faultyAssets.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                        No assets currently in FAULTY state.
                      </td>
                    </tr>
                  ) : (
                    faultyAssets.map((a) => {
                      const isBusy = busyId === a.id;
                      return (
                        <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-[#16283D]/50">
                          <td className="px-4 py-3 font-mono font-medium text-[#2563EB]">
                            <Link href={`/assets/${a.id}`} className="hover:underline">
                              {a.assetCode}
                            </Link>
                          </td>
                          <td className="px-4 py-3 font-medium">
                            {a.name}{" "}
                            <span className="font-normal text-[#64748B]">
                              ({a.brand} {a.model})
                            </span>
                          </td>
                          <td className="px-4 py-3">{a.category.name}</td>
                          <td className="px-4 py-3">
                            {a.previousStationNumber ? (
                              <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                {a.previousStationNumber}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-4 py-3 max-w-[220px] truncate" title={a.faultReason || ""}>
                            {a.faultReason || "—"}
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone="danger">FAULTY</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isBusy}
                                onClick={() => moveFaultyAssetToBackup(a)}
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <ArchiveRestore className="h-3 w-3" />
                                )}
                                Move to Backup
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => {
                                  setReturnAsset(a);
                                  setReturnStation(
                                    a.previousStationNumber ||
                                      emptyStations[0]?.stationNumber ||
                                      ""
                                  );
                                }}
                                className="bg-[#F28C00] text-white hover:bg-[#E97800]"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Return to Station
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Repair Tickets Table */}
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5 dark:border-[#25374C]">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-[#F1F5F9]">
              <Wrench className="h-4 w-4 text-[#F28C00]" />
              Repair Tickets
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                <tr>
                  <th className="px-4 py-3">Ticket ID</th>
                  <th className="px-4 py-3">Asset</th>
                  <th className="px-4 py-3">Problem</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Reported</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                {displayedTickets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#64748B]">
                      <Wrench className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      No repair tickets in this view.
                    </td>
                  </tr>
                ) : (
                  displayedTickets.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-mono font-medium text-[#F59E0B]">{t.ticketCode}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/assets/${t.asset.id}`}
                          className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
                        >
                          {t.asset.assetCode} — {t.asset.name}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                      <td className="px-4 py-3">{t.problemDescription}</td>
                      <td className="px-4 py-3">
                        <Badge tone={t.priority === "CRITICAL" || t.priority === "HIGH" ? "danger" : "warning"}>
                          {t.priority}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={t.status === "REPAIRED" ? "success" : t.status === "FAULT_REPORTED" ? "danger" : "warning"}>
                          {t.status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">{formatDate(t.reportedDate)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {t.status === "FAULT_REPORTED" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateStatus(t.id, "UNDER_REPAIR", false)}
                            >
                              Start Repair
                            </Button>
                          )}
                          {!t.returnedToStock && !["REPAIRED", "UNREPAIRABLE", "RETIRED"].includes(t.status) && (
                            <Button
                              size="sm"
                              onClick={() => updateStatus(t.id, "REPAIRED", true)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Repaired &rarr; Backup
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

        {/* Return to Station Mini-Modal */}
        {returnAsset && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <Card className="w-full max-w-md p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#172033] dark:text-[#F1F5F9]">
                    Return {returnAsset.assetCode} to Station
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#A5B4C7]">
                    {returnAsset.previousStationNumber
                      ? `Suggested previous station: ${returnAsset.previousStationNumber}`
                      : "Enter target station number to re-deploy."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnAsset(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#16283D]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleReturnToStation} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">Station Number *</label>
                  <Input
                    required
                    value={returnStation}
                    onChange={(e) => setReturnStation(e.target.value)}
                    placeholder="e.g. Station-01"
                    autoFocus
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setReturnAsset(null)} disabled={returning}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={returning} className="bg-[#F28C00] text-white hover:bg-[#E97800]">
                    {returning ? "Deploying..." : "Confirm Return to Station"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function RepairsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading repairs...</div>}>
      <RepairsContent />
    </Suspense>
  );
}
