"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Save,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  History,
  Loader2,
  X,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { CategoryProductImage } from "@/components/CategoryIcons";

interface CategoryInfo {
  id: string;
  name: string;
  slug: string;
}

interface StationDetail {
  id: string;
  stationCode: string;
  stationName: string;
  building: string | null;
  floor: string;
  zone: string | null;
  row: string | null;
  deskNumber: string | null;
  department: string;
  campaign: string | null;
  team: string | null;
  employeeName: string | null;
  employeeId: string | null;
  agentExtension: string | null;
  supervisorName: string | null;
  status: "OCCUPIED" | "AVAILABLE" | "RESERVED" | "UNDER_MAINTENANCE" | "INACTIVE";
  notes: string | null;
  allocations: {
    id: string;
    allocationDate: string;
    employeeName: string | null;
    notes: string | null;
    assignedBy: { fullName: string } | null;
    asset: {
      id: string;
      assetCode: string;
      name: string;
      brand: string;
      model: string;
      serialNumber: string | null;
      condition: string;
      category: CategoryInfo;
    };
  }[];
  requirements: {
    id: string;
    categoryId: string;
    requiredQuantity: number;
    category: CategoryInfo;
  }[];
}

interface HistoryRow {
  id: string;
  movementType: "ALLOCATED" | "TRANSFERRED" | "RETURNED" | "MARKED_FAULTY";
  previousEmployee: string | null;
  newEmployee: string | null;
  movementReason: string | null;
  movementDate: string;
  asset: { id: string; assetCode: string; name: string };
  previousStation: { stationCode: string; stationName: string } | null;
  newStation: { stationCode: string; stationName: string } | null;
  performedBy: { fullName: string } | null;
}

interface BackupAssetOption {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
}

export default function StationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const stationId = params.id;

  const [user, setUser] = useState<ShellUser | null>(null);
  const [station, setStation] = useState<StationDetail | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [backupAssets, setBackupAssets] = useState<BackupAssetOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Editable metadata form
  const [form, setForm] = useState({
    stationCode: "",
    stationName: "",
    building: "",
    floor: "",
    zone: "",
    row: "",
    deskNumber: "",
    department: "",
    campaign: "",
    team: "",
    employeeName: "",
    employeeId: "",
    agentExtension: "",
    supervisorName: "",
    status: "AVAILABLE" as StationDetail["status"],
    notes: "",
  });

  // Requirements editor
  const [reqs, setReqs] = useState<{ categoryId: string; requiredQuantity: number }[]>([]);

  // Quick Assign Modal
  const [showAssign, setShowAssign] = useState(false);
  const [assignAssetId, setAssignAssetId] = useState("");
  const [assignNotes, setAssignNotes] = useState("");

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, stRes, inUseRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/stations/${stationId}`),
        fetch("/api/in-use?pageSize=1"),
      ]);
      if (meRes.status === 401) {
        router.push("/login");
        return;
      }
      if (meRes.ok) setUser((await meRes.json()).user);
      if (stRes.ok) {
        const d = await stRes.json();
        const st: StationDetail = d.station;
        setStation(st);
        setHistory(d.history || []);
        setForm({
          stationCode: st.stationCode,
          stationName: st.stationName,
          building: st.building || "",
          floor: st.floor,
          zone: st.zone || "",
          row: st.row || "",
          deskNumber: st.deskNumber || "",
          department: st.department,
          campaign: st.campaign || "",
          team: st.team || "",
          employeeName: st.employeeName || "",
          employeeId: st.employeeId || "",
          agentExtension: st.agentExtension || "",
          supervisorName: st.supervisorName || "",
          status: st.status,
          notes: st.notes || "",
        });
        setReqs(
          st.requirements.map((r) => ({
            categoryId: r.categoryId,
            requiredQuantity: r.requiredQuantity,
          }))
        );
      } else {
        setError("Station not found.");
      }
      if (inUseRes.ok) {
        const iu = await inUseRes.json();
        setCategories(iu.categories || []);
        setBackupAssets(iu.backupAssets || []);
      }
    } finally {
      setLoading(false);
    }
  }, [stationId, router]);

  useEffect(() => {
    load();
  }, [load]);

  const allocatedByCat = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const alloc of station?.allocations || []) {
      const cid = alloc.asset.category.id;
      counts[cid] = (counts[cid] || 0) + 1;
    }
    return counts;
  }, [station]);

  async function saveStation(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/stations/${stationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          building: form.building || null,
          zone: form.zone || null,
          row: form.row || null,
          deskNumber: form.deskNumber || null,
          campaign: form.campaign || null,
          team: form.team || null,
          employeeName: form.employeeName || null,
          employeeId: form.employeeId || null,
          agentExtension: form.agentExtension || null,
          supervisorName: form.supervisorName || null,
          notes: form.notes || null,
          requirements: reqs.filter((r) => r.categoryId),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update station.");
        return;
      }
      notify("Station details and requirements saved.");
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!assignAssetId || !station) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/in-use/allocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: assignAssetId,
          stationId: station.id,
          employeeName: station.employeeName || null,
          employeeCode: station.employeeId || null,
          agentExtension: station.agentExtension || null,
          campaign: station.campaign || null,
          notes: assignNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to assign asset.");
        return;
      }
      setShowAssign(false);
      setAssignNotes("");
      notify("Equipment allocated to station.");
      load();
    } finally {
      setSaving(false);
    }
  }

  async function handleUnassignAsset(assetId: string) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/in-use/unassign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId,
          reason: `Unassigned from station ${station?.stationCode || ""}`,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || "Failed to unassign asset.");
        return;
      }
      notify("Equipment returned to Backup inventory.");
      load();
    } finally {
      setSaving(false);
    }
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle={station ? `${station.stationCode} — ${station.stationName}` : "Station Detail"}
      breadcrumb={["BALITECH IT", "Inventory In Use", station?.stationCode || "Station"]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/in-use"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#25374C] dark:bg-[#101F33] dark:text-slate-300"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {station ? `${station.stationCode} — ${station.stationName}` : "Station Detail"}
              </h1>
              {station && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {station.floor} · {station.department}
                  {station.campaign ? ` · ${station.campaign}` : ""}
                </p>
              )}
            </div>
          </div>

          {station && (
            <Button
              onClick={() => {
                setAssignAssetId(backupAssets[0]?.id || "");
                setShowAssign(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Assign Equipment
            </Button>
          )}
        </div>

        {toast && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        {loading ? (
          <Card className="p-12 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#F28C00]" />
          </Card>
        ) : station ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left Column: Metadata & Requirements */}
            <div className="space-y-6 lg:col-span-1">
              <Card className="p-5">
                <div className="mb-4 flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#F28C00]" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Station Details
                  </h2>
                </div>
                <form onSubmit={saveStation} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Code</label>
                      <Input
                        value={form.stationCode}
                        onChange={(e) => setForm({ ...form, stationCode: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Status</label>
                      <Select
                        value={form.status}
                        onChange={(e) =>
                          setForm({ ...form, status: e.target.value as StationDetail["status"] })
                        }
                      >
                        <option value="OCCUPIED">Occupied</option>
                        <option value="AVAILABLE">Available</option>
                        <option value="RESERVED">Reserved</option>
                        <option value="UNDER_MAINTENANCE">Maintenance</option>
                        <option value="INACTIVE">Inactive</option>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Name</label>
                    <Input
                      value={form.stationName}
                      onChange={(e) => setForm({ ...form, stationName: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Floor</label>
                      <Input
                        value={form.floor}
                        onChange={(e) => setForm({ ...form, floor: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Department</label>
                      <Input
                        value={form.department}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Campaign</label>
                      <Input
                        value={form.campaign}
                        onChange={(e) => setForm({ ...form, campaign: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Team</label>
                      <Input
                        value={form.team}
                        onChange={(e) => setForm({ ...form, team: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Agent Name</label>
                      <Input
                        value={form.employeeName}
                        onChange={(e) => setForm({ ...form, employeeName: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Extension</label>
                      <Input
                        value={form.agentExtension}
                        onChange={(e) => setForm({ ...form, agentExtension: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Equipment Requirements Slots */}
                  <div className="border-t border-slate-200 pt-3 dark:border-[#25374C]">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        Required Equipment Slots
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setReqs((r) => [
                            ...r,
                            { categoryId: categories[0]?.id || "", requiredQuantity: 1 },
                          ])
                        }
                        className="text-xs font-semibold text-[#F28C00] hover:underline"
                      >
                        + Add Slot
                      </button>
                    </div>
                    <div className="space-y-2">
                      {reqs.map((req, idx) => {
                        const actual = allocatedByCat[req.categoryId] || 0;
                        const isMissing = actual < req.requiredQuantity;
                        return (
                          <div key={idx} className="flex items-center gap-2">
                            <Select
                              value={req.categoryId}
                              onChange={(e) => {
                                const next = [...reqs];
                                next[idx].categoryId = e.target.value;
                                setReqs(next);
                              }}
                              className="flex-1 text-xs"
                            >
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </Select>
                            <Input
                              type="number"
                              min={1}
                              max={20}
                              value={req.requiredQuantity}
                              onChange={(e) => {
                                const next = [...reqs];
                                next[idx].requiredQuantity = Number(e.target.value) || 1;
                                setReqs(next);
                              }}
                              className="w-16 text-xs"
                            />
                            <span
                              className={`text-xs font-bold ${
                                isMissing ? "text-amber-500" : "text-emerald-500"
                              }`}
                              title="Allocated / Required"
                            >
                              {actual}/{req.requiredQuantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => setReqs((r) => r.filter((_, i) => i !== idx))}
                              className="text-slate-400 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                      {reqs.length === 0 && (
                        <p className="text-xs text-slate-500">No equipment requirements configured.</p>
                      )}
                    </div>
                  </div>

                  <Button type="submit" disabled={saving} className="w-full">
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Save Station
                      </>
                    )}
                  </Button>
                </form>
              </Card>
            </div>

            {/* Right Column: Allocated Equipment + Movement History */}
            <div className="space-y-6 lg:col-span-2">
              <Card className="p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#F28C00]" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Allocated Equipment ({station.allocations.length})
                    </h2>
                  </div>
                </div>

                {/* Missing slot alerts */}
                {station.requirements.some(
                  (r) => (allocatedByCat[r.categoryId] || 0) < r.requiredQuantity
                ) && (
                  <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertTriangle className="h-4 w-4" />
                      Missing Required Equipment:
                    </div>
                    <ul className="mt-1 list-inside list-disc">
                      {station.requirements
                        .filter((r) => (allocatedByCat[r.categoryId] || 0) < r.requiredQuantity)
                        .map((r) => (
                          <li key={r.id}>
                            {r.category.name}: {allocatedByCat[r.categoryId] || 0} of{" "}
                            {r.requiredQuantity} allocated
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

                {station.allocations.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No equipment currently allocated to this station.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-[#25374C]">
                    {station.allocations.map((alloc) => (
                      <div
                        key={alloc.id}
                        className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <CategoryProductImage
                            slug={alloc.asset.category.slug}
                            name={alloc.asset.category.name}
                            size={40}
                          />
                          <div>
                            <Link
                              href={`/assets/${alloc.asset.id}`}
                              className="font-semibold text-slate-900 hover:text-[#F28C00] dark:text-slate-100"
                            >
                              {alloc.asset.assetCode} — {alloc.asset.name}
                            </Link>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {alloc.asset.brand} {alloc.asset.model} · SN:{" "}
                              {alloc.asset.serialNumber || "—"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone="success">{alloc.asset.condition}</Badge>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={saving}
                            onClick={() => handleUnassignAsset(alloc.asset.id)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Unassign
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <div className="mb-4 flex items-center gap-2">
                  <History className="h-4 w-4 text-[#F28C00]" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Station Movement History
                  </h2>
                </div>
                {history.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No movement history for this station yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {history.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-start justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-[#25374C]"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge tone="blue">{h.movementType}</Badge>
                            <Link
                              href={`/assets/${h.asset.id}`}
                              className="font-mono font-semibold text-[#F28C00] hover:underline"
                            >
                              {h.asset.assetCode}
                            </Link>
                            <span className="text-slate-600 dark:text-slate-300">
                              {h.asset.name}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-500 dark:text-slate-400">
                            {h.previousStation ? h.previousStation.stationCode : "Inventory"} →{" "}
                            {h.newStation ? h.newStation.stationCode : "Inventory"}
                            {h.movementReason ? ` · ${h.movementReason}` : ""}
                          </p>
                        </div>
                        <span className="text-slate-400">
                          {new Date(h.movementDate).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        ) : null}
      </div>

      {/* Quick Assign Modal */}
      {showAssign && station && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Assign to {station.stationCode}
              </h2>
              <button onClick={() => setShowAssign(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleQuickAssign} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">Backup Equipment *</label>
                <Select
                  value={assignAssetId}
                  onChange={(e) => setAssignAssetId(e.target.value)}
                  required
                >
                  <option value="">Select backup asset...</option>
                  {backupAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetCode} — {a.name} ({a.brand} {a.model})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Notes</label>
                <Input
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Optional allocation notes"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setShowAssign(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Assign"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
