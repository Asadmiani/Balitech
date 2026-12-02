"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MoreVertical, Pencil, Trash2, AlertTriangle, ArrowLeft,
  X, Loader2, CheckCircle, Package, MapPin,
  ClipboardList, ShieldCheck, ArrowLeftRight, RotateCcw, History,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { getCategoryIcon } from "@/components/CategoryIcons";
import { cn } from "@/lib/utils";

interface AssetDetail {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string | null;
  processor: string | null;
  ram: string | null;
  storage: string | null;
  operatingSystem: string | null;
  macAddress: string | null;
  hostname: string | null;
  condition: string;
  status: string;
  specification: string | null;
  notes: string | null;
  purchasePrice: number | null;
  purchaseDate: string | null;
  warrantyMonths: number | null;
  warrantyExpiry: string | null;
  imagePath: string | null;
  createdAt: string;
  updatedAt: string;
  category:  { id: string; name: string; slug: string };
  location:  { id: string; name: string } | null;
  stationNumber: string | null;
  previousStationNumber: string | null;
  faultReason: string | null;
  assignedToName: string | null;
  departmentName: string | null;
  seatNumber: string | null;
  assignmentItems: Array<{
    id: string;
    assignment: {
      assignmentCode: string;
      assignmentDate: string;
      status: string;
      assignedToName: string;
      assignedBy: { fullName: string };
    };
  }>;
  repairTickets: Array<{
    id: string;
    ticketCode: string;
    problemDescription: string;
    status: string;
    reportedDate: string;
    priority: string;
    assignedTech: { fullName: string } | null;
  }>;
  stationAllocations?: Array<{
    id: string;
    stationId: string;
    employeeName: string | null;
    agentExtension: string | null;
    campaign: string | null;
    allocationDate: string;
    station: {
      id: string;
      stationCode: string;
      stationName: string;
      floor: string;
      department: string;
      campaign: string | null;
    };
  }>;
  locationHistory?: Array<{
    id: string;
    movementType: string;
    previousEmployee: string | null;
    newEmployee: string | null;
    movementReason: string | null;
    movementDate: string;
    previousStation: { stationCode: string; stationName: string } | null;
    newStation: { stationCode: string; stationName: string } | null;
    performedBy: { fullName: string } | null;
  }>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function statusTone(s: string): "success" | "danger" | "warning" | "blue" | "neutral" {
  if (s === "BACKUP")  return "success";
  if (s === "FAULTY")  return "danger";
  if (s === "IN_USE")  return "blue";
  return "neutral";
}

function conditionBadge(c: string): "success" | "warning" | "danger" | "neutral" {
  if (c === "NEW" || c === "GOOD")   return "success";
  if (c === "FAIR")                  return "warning";
  if (c === "FAULTY" || c === "DAMAGED" || c === "RETIRED") return "danger";
  return "neutral";
}

// ─── Three-dot dropdown menu (Radix Portal, accessible, zero clipping) ─────────
function AssetActionMenu({
  asset,
  onEdit,
  onDelete,
  onMoveToFaulty,
}: {
  asset: AssetDetail;
  onEdit:        () => void;
  onDelete:      () => void;
  onMoveToFaulty:() => void;
}) {
  const isFaulty = asset.condition === "FAULTY" || asset.status === "FAULTY";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all hover:border-[#F28C00]/50 hover:text-[#F28C00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C00] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          aria-label="Asset actions"
          title="Asset actions"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil className="h-4 w-4 text-[#2563EB]" />
          <div>
            <p className="font-semibold text-[#172033] dark:text-white">Edit</p>
            <p className="text-[10px] text-[#64748B]">Update asset details</p>
          </div>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={onDelete}
          className="text-[#DC2626] focus:bg-red-50 dark:focus:bg-red-900/20"
        >
          <Trash2 className="h-4 w-4 text-[#DC2626]" />
          <div>
            <p className="font-semibold">Delete</p>
            <p className="text-[10px] opacity-75">Soft-archive with history</p>
          </div>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          disabled={isFaulty}
          onSelect={onMoveToFaulty}
          className="text-amber-700 focus:bg-amber-50 dark:text-amber-400 dark:focus:bg-amber-900/20"
        >
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Move to Faulty</p>
            <p className="text-[10px] opacity-75">
              {isFaulty ? "Already marked faulty" : "Report fault & create ticket"}
            </p>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ─── Edit modal ───────────────────────────────────────────────────────────────
function EditAssetModal({
  asset,
  categories,
  onClose,
  onSaved,
}: {
  asset:       AssetDetail;
  categories:  Array<{ id: string; name: string; slug: string }>;
  onClose:     () => void;
  onSaved:     () => void;
}) {
  const [form, setForm] = useState({
    name:         asset.name,
    categoryId:   asset.category.id,
    brand:        asset.brand,
    model:        asset.model,
    serialNumber: asset.serialNumber ?? "",
    specification:asset.specification ?? "",
    processor:    asset.processor ?? "",
    ram:          asset.ram ?? "",
    storage:      asset.storage ?? "",
    operatingSystem: asset.operatingSystem ?? "",
    hostname:     asset.hostname ?? "",
    macAddress:   asset.macAddress ?? "",
    condition:    asset.condition,
    notes:        asset.notes ?? "",
    purchasePrice:"",
    warrantyMonths: asset.warrantyMonths?.toString() ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/assets/${asset.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          serialNumber:   form.serialNumber || null,
          specification:  form.specification || null,
          processor:      form.processor || null,
          ram:            form.ram || null,
          storage:        form.storage || null,
          operatingSystem:form.operatingSystem || null,
          hostname:       form.hostname || null,
          macAddress:     form.macAddress || null,
          notes:          form.notes || null,
          warrantyMonths: form.warrantyMonths ? parseInt(form.warrantyMonths) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Failed to update asset"); return; }
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  const fields = [
    { label: "Asset Name *",      key: "name",         placeholder: "" },
    { label: "Brand *",           key: "brand",        placeholder: "" },
    { label: "Model *",           key: "model",        placeholder: "" },
    { label: "Serial Number",     key: "serialNumber", placeholder: "" },
    { label: "Specification",     key: "specification",placeholder: "" },
    { label: "Processor",         key: "processor",    placeholder: "" },
    { label: "RAM",               key: "ram",          placeholder: "e.g. 16GB" },
    { label: "Storage",           key: "storage",      placeholder: "e.g. 512GB SSD" },
    { label: "Operating System",  key: "operatingSystem",placeholder: "" },
    { label: "Hostname",          key: "hostname",     placeholder: "" },
    { label: "MAC Address",       key: "macAddress",   placeholder: "" },
    { label: "Warranty (months)", key: "warrantyMonths",placeholder: "e.g. 24" },
  ] as const;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-10 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-[#172033] dark:text-white">Edit Asset</h2>
            <p className="text-xs text-[#64748B]">{asset.assetCode} — {asset.name}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6">
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-[#DC2626]">
              <AlertTriangle className="h-4 w-4 shrink-0" />{error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Condition</label>
              <Select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
                {["NEW","GOOD","FAIR","FAULTY","DAMAGED","RETIRED"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>

            {fields.map(({ label, key, placeholder }) => (
              <div key={key}>
                <label className="mb-1 block text-xs font-medium">{label}</label>
                <Input
                  required={label.includes("*")}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  placeholder={placeholder}
                />
              </div>
            ))}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Notes</label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 focus:border-[#F28C00]/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : <><CheckCircle className="h-4 w-4" /> Save Changes</>}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

// ─── Delete confirm modal ─────────────────────────────────────────────────────
function DeleteConfirmModal({
  asset, onClose, onConfirm, loading,
}: {
  asset: AssetDetail; onClose: () => void; onConfirm: () => void; loading: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
            <Trash2 className="h-5 w-5 text-[#DC2626]" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#172033] dark:text-white">
              Are you sure you want to delete this asset?
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              <strong className="text-[#172033] dark:text-white">{asset.name}</strong> ({asset.assetCode}) will be
              soft-archived. All assignment, repair, and audit history is preserved.
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Confirm Delete
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Move to Faulty modal ─────────────────────────────────────────────────────
function MoveToFaultyModal({
  asset,
  currentUser,
  technicians,
  onClose,
  onConfirm,
  loading,
}: {
  asset: AssetDetail;
  currentUser: ShellUser;
  technicians: Array<{ id: string; fullName: string }>;
  onClose: () => void;
  onConfirm: (data: Record<string, string | null>) => void;
  loading: boolean;
}) {
  const [form, setForm] = useState({
    problemDescription: "",
    faultCategory:      "Hardware Failure",
    priority:           "MEDIUM",
    reportedDate:       new Date().toISOString().split("T")[0],
    reportedByName:     currentUser.fullName,
    assignedTechId:     "",
    notes:              "",
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onConfirm({
      problemDescription: form.problemDescription,
      faultCategory:      form.faultCategory || null,
      priority:           form.priority,
      reportedDate:       form.reportedDate,
      reportedByName:     form.reportedByName || currentUser.fullName,
      assignedTechId:     form.assignedTechId || null,
      notes:              form.notes || null,
    });
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-10 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#172033] dark:text-white">Move Equipment to Faulty</h2>
              <p className="text-xs text-[#64748B]">Are you sure you want to mark this equipment as faulty?</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Selected Asset Information */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] dark:border-slate-800 dark:bg-slate-800/50">
            <div><span className="text-[#64748B]">Asset:</span> <strong className="text-[#172033] dark:text-white">{asset.name}</strong></div>
            <div><span className="text-[#64748B]">ID:</span> <strong className="font-mono text-[#F28C00]">{asset.assetCode}</strong></div>
            <div><span className="text-[#64748B]">Category:</span> <strong>{asset.category.name}</strong></div>
            <div><span className="text-[#64748B]">Brand / Model:</span> <strong>{asset.brand} {asset.model}</strong></div>
            <div><span className="text-[#64748B]">Serial:</span> <strong className="font-mono">{asset.serialNumber || "—"}</strong></div>
            <div><span className="text-[#64748B]">Status:</span> <strong>{asset.status.replace(/_/g, " ")}</strong></div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Fault Description *</label>
            <textarea
              required
              rows={3}
              value={form.problemDescription}
              onChange={(e) => setForm({ ...form, problemDescription: e.target.value })}
              placeholder="Describe the fault in detail..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Fault Category</label>
              <Select value={form.faultCategory} onChange={(e) => setForm({ ...form, faultCategory: e.target.value })}>
                <option value="Hardware Failure">Hardware Failure</option>
                <option value="Physical Damage">Physical Damage</option>
                <option value="Power / Battery Issue">Power / Battery Issue</option>
                <option value="Display / Screen Issue">Display / Screen Issue</option>
                <option value="Connectivity / Network">Connectivity / Network</option>
                <option value="Software / OS">Software / OS</option>
                <option value="Other">Other</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reported Date</label>
              <Input
                type="date"
                value={form.reportedDate}
                onChange={(e) => setForm({ ...form, reportedDate: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reported By</label>
              <Input
                value={form.reportedByName}
                onChange={(e) => setForm({ ...form, reportedByName: e.target.value })}
                placeholder={currentUser.fullName}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Assigned Technician</label>
              <Select value={form.assignedTechId} onChange={(e) => setForm({ ...form, assignedTechId: e.target.value })}>
                <option value="">Unassigned (assign later)</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>{tech.fullName}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Any additional context, observed symptoms..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            <strong>This will:</strong> mark the asset as Faulty, remove it from available stock,
            create a repair ticket, and record an audit entry.
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
              Confirm Move to Faulty
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

// ─── Info section ─────────────────────────────────────────────────────────────
function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-[11px] text-[#64748B]">{label}</p>
      <p className="mt-0.5 text-xs font-medium text-[#172033] dark:text-white">{value || "—"}</p>
    </div>
  );
}

// ─── Main asset detail ────────────────────────────────────────────────────────
export function AssetDetailClient({ assetId }: { assetId: string }) {
  const router = useRouter();
  const [user, setUser]       = useState<ShellUser | null>(null);
  const [asset, setAsset]     = useState<AssetDetail | null>(null);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [technicians, setTechnicians] = useState<Array<{ id: string; fullName: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [showEdit,    setShowEdit]    = useState(false);
  const [showDelete,  setShowDelete]  = useState(false);
  const [showFaulty,  setShowFaulty]  = useState(false);
  const [stations, setStations] = useState<Array<{ id: string; stationCode: string; stationName: string; floor: string; status: string }>>([]);
  const [showAssignStation, setShowAssignStation] = useState(false);
  const [showTransferStation, setShowTransferStation] = useState(false);
  const [showUnassignStation, setShowUnassignStation] = useState(false);
  const [stationFormId, setStationFormId] = useState("");
  const [stationFormEmployee, setStationFormEmployee] = useState("");
  const [stationFormReason, setStationFormReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const showToast = (msg: string, type: "success" | "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadAsset = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, assetRes, catRes, userRes, stRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/assets/${assetId}`),
        fetch("/api/categories"),
        fetch("/api/users"),
        fetch("/api/stations"),
      ]);
      if (meRes.status === 401) { router.push("/login"); return; }
      const meData = await meRes.json();
      setUser(meData.user);
      if (!assetRes.ok) { setNotFound(true); return; }
      const assetData = await assetRes.json();
      setAsset(assetData.asset);
      if (catRes.ok) {
        const catData = await catRes.json();
        setCategories(catData.categories || []);
      }
      if (userRes.ok) {
        const userData = await userRes.json();
        setTechnicians(userData.users || []);
      }
      if (stRes.ok) {
        const stData = await stRes.json();
        setStations((stData.stations || []).filter((s: { status: string }) => s.status !== "INACTIVE"));
      }
    } finally {
      setLoading(false);
    }
  }, [assetId, router]);

  useEffect(() => { loadAsset(); }, [loadAsset]);

  async function handleAllocateToStation(e: React.FormEvent) {
    e.preventDefault();
    if (!stationFormId) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/in-use/allocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId,
          stationId: stationFormId,
          employeeName: stationFormEmployee || null,
        }),
      });
      const d = await res.json();
      if (!res.ok) { showToast(d.error || "Failed to allocate to station", "error"); return; }
      setShowAssignStation(false);
      showToast("Equipment allocated to station.", "success");
      loadAsset();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleTransferStation(e: React.FormEvent) {
    e.preventDefault();
    if (!stationFormId || !stationFormReason.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/in-use/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId,
          destinationStationId: stationFormId,
          transferReason: stationFormReason,
        }),
      });
      const d = await res.json();
      if (!res.ok) { showToast(d.error || "Transfer failed", "error"); return; }
      setShowTransferStation(false);
      showToast("Equipment transferred to new station.", "success");
      loadAsset();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleUnassignStation(e: React.FormEvent) {
    e.preventDefault();
    if (!stationFormReason.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/in-use/unassign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId,
          reason: stationFormReason,
        }),
      });
      const d = await res.json();
      if (!res.ok) { showToast(d.error || "Unassign failed", "error"); return; }
      setShowUnassignStation(false);
      showToast("Equipment returned to Backup inventory.", "success");
      loadAsset();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete() {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/assets/${assetId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || "Failed to archive asset", "error"); return; }
      setShowDelete(false);
      showToast("Asset archived successfully.", "success");
      setTimeout(() => router.push("/assets"), 1200);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleMoveToFaulty(formData: Record<string, string | null>) {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/assets/${assetId}/move-to-faulty`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || "Failed to move to faulty", "error"); return; }
      setShowFaulty(false);
      showToast("Equipment successfully moved to Faulty Equipment.", "success");
      await loadAsset();
    } finally {
      setActionLoading(false);
    }
  }

  if (!user || loading) return null;
  if (notFound) return (
    <AppShell user={{ id:"", username:"", fullName:"", email:"", roles:[] }} pageTitle="Not Found" breadcrumb={["BALITECH IT", "Assets"]}>
      <Card className="p-10 text-center">
        <Package className="mx-auto mb-3 h-10 w-10 text-slate-300" />
        <p className="font-medium text-[#172033] dark:text-white">Asset not found</p>
        <Link href="/assets" className="mt-3 inline-block text-xs text-[#2563EB] hover:underline">← Back to Assets</Link>
      </Card>
    </AppShell>
  );
  if (!asset) return null;

  return (
    <AppShell
      user={user}
      pageTitle={`Asset ${asset.assetCode}`}
      breadcrumb={["BALITECH IT", "Assets", asset.assetCode]}
    >
      {/* Toast notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={cn(
              "fixed right-4 top-20 z-[200] rounded-xl px-4 py-3 text-xs font-medium text-white shadow-xl",
              toast.type === "success" ? "bg-[#16A34A]" : "bg-[#DC2626]"
            )}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {showEdit && (
          <EditAssetModal
            asset={asset}
            categories={categories}
            onClose={() => setShowEdit(false)}
            onSaved={() => { setShowEdit(false); showToast("Asset updated successfully.", "success"); loadAsset(); }}
          />
        )}
        {showDelete && (
          <DeleteConfirmModal
            asset={asset}
            onClose={() => setShowDelete(false)}
            onConfirm={handleDelete}
            loading={actionLoading}
          />
        )}
        {showFaulty && (
          <MoveToFaultyModal
            asset={asset}
            currentUser={user}
            technicians={technicians}
            onClose={() => setShowFaulty(false)}
            onConfirm={handleMoveToFaulty}
            loading={actionLoading}
          />
        )}
      </AnimatePresence>

      <div className="space-y-5">
        {/* Back link */}
        <div>
          <Link href="/assets" className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#F28C00] transition-colors">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Assets
          </Link>
        </div>

        {/* ── TOP HEADER CARD ── */}
        <Card className="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            {/* Left: icon + info */}
            <div className="flex items-start gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                {asset.imagePath ? (
                  <img src={asset.imagePath} alt={asset.name} className="h-full w-full object-contain" />
                ) : (
                  getCategoryIcon(asset.category.slug, 60)
                )}
              </div>
              <div>
                <p className="font-mono text-xs font-semibold text-[#F28C00]">{asset.assetCode}</p>
                <h1 className="mt-0.5 text-xl font-bold text-[#172033] dark:text-white">{asset.name}</h1>
                <p className="text-xs text-[#64748B]">
                  {asset.category.name} · {asset.brand} {asset.model}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone(asset.status)}>{asset.status.replace(/_/g, " ")}</Badge>
                  <Badge tone={conditionBadge(asset.condition)}>{asset.condition}</Badge>
                  {asset.stationNumber && (
                    <span className="rounded-full bg-[#F28C00]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#F28C00]">
                      Station: {asset.stationNumber}
                    </span>
                  )}
                  {!asset.stationNumber && asset.previousStationNumber && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      Prev Station: {asset.previousStationNumber}
                    </span>
                  )}
                  {asset.assignedToName && (
                    <span className="rounded-full bg-[#2563EB]/10 px-2 py-0.5 text-[10px] font-medium text-[#2563EB]">
                      → {asset.assignedToName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right: three-dot menu */}
            <div className="flex items-start gap-2 sm:justify-end">
              <AssetActionMenu
                asset={asset}
                onEdit={()          => setShowEdit(true)}
                onDelete={()        => setShowDelete(true)}
                onMoveToFaulty={()  => setShowFaulty(true)}
              />
            </div>
          </div>
        </Card>

        {/* ── DETAIL GRID ── */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

          {/* General Information */}
          <Card className="p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
              <Package className="h-4 w-4 text-[#F28C00]" /> General Information
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <InfoRow label="Asset ID"    value={asset.assetCode} />
              <InfoRow label="Category"    value={asset.category.name} />
              <InfoRow label="Brand"       value={asset.brand} />
              <InfoRow label="Model"       value={asset.model} />
              <InfoRow label="Serial No."  value={asset.serialNumber} />
              <InfoRow label="Hostname"    value={asset.hostname} />
              <InfoRow label="MAC Address" value={asset.macAddress} />
              <InfoRow label="OS"          value={asset.operatingSystem} />
            </div>
            {asset.specification && (
              <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800">
                <p className="mb-1 text-[11px] text-[#64748B]">Specification</p>
                <p className="text-[#172033] dark:text-white">{asset.specification}</p>
              </div>
            )}
          </Card>

          {/* Technical Specs */}
          <Card className="p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
              <ShieldCheck className="h-4 w-4 text-[#F28C00]" /> Technical Details
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <InfoRow label="Processor" value={asset.processor} />
              <InfoRow label="RAM"       value={asset.ram} />
              <InfoRow label="Storage"   value={asset.storage} />
              <InfoRow label="Condition" value={asset.condition} />
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <h4 className="mb-3 text-xs font-semibold text-[#64748B]">Purchase Information</h4>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <InfoRow label="Purchase Date"    value={fmtDate(asset.purchaseDate)} />
                <InfoRow label="Warranty (mo.)"  value={asset.warrantyMonths?.toString()} />
                <InfoRow label="Warranty Expiry" value={fmtDate(asset.warrantyExpiry)} />
              </div>
            </div>
          </Card>

          {/* Current Location */}
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
                <MapPin className="h-4 w-4 text-[#F28C00]" /> CURRENT LOCATION
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {asset.stationAllocations && asset.stationAllocations.length > 0 ? (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const curId = asset.stationAllocations![0].stationId;
                        const next = stations.find((s) => s.id !== curId);
                        setStationFormId(next?.id || "");
                        setStationFormReason("");
                        setShowTransferStation(true);
                      }}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      Transfer Station
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setStationFormReason("");
                        setShowUnassignStation(true);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Unassign
                    </Button>
                  </>
                ) : asset.status !== "FAULTY" ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setStationFormId(stations[0]?.id || "");
                      setStationFormEmployee(asset.assignedToName || "");
                      setShowAssignStation(true);
                    }}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Assign to Station
                  </Button>
                ) : null}
              </div>
            </div>

            {asset.stationAllocations && asset.stationAllocations.length > 0 ? (
              <div className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <Link
                    href={`/in-use/stations/${asset.stationAllocations[0].station.id}`}
                    className="font-bold text-emerald-700 hover:underline dark:text-emerald-300"
                  >
                    {asset.stationAllocations[0].station.stationCode} —{" "}
                    {asset.stationAllocations[0].station.stationName}
                  </Link>
                  <Badge tone="success">ALLOCATED</Badge>
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  {asset.stationAllocations[0].station.floor} ·{" "}
                  {asset.stationAllocations[0].station.department}
                  {asset.stationAllocations[0].campaign || asset.stationAllocations[0].station.campaign
                    ? ` · ${asset.stationAllocations[0].campaign || asset.stationAllocations[0].station.campaign}`
                    : ""}
                </p>
              </div>
            ) : (
              <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                Not Currently Allocated to a Station
              </div>
            )}

            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <InfoRow label="Location"         value={asset.location?.name} />
              <InfoRow label="Station Number"   value={asset.stationAllocations?.[0]?.station.stationCode || asset.stationNumber || asset.seatNumber} />
              <InfoRow label="Previous Station" value={asset.previousStationNumber} />
              <InfoRow label="Department"       value={asset.stationAllocations?.[0]?.station.department || asset.departmentName} />
              <InfoRow label="Assigned To"      value={asset.stationAllocations?.[0]?.employeeName || asset.assignedToName || "Unassigned"} />
              <InfoRow label="Fault Reason"     value={asset.faultReason} />
            </div>
            {asset.notes && (
              <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs dark:bg-amber-900/20">
                <p className="mb-1 text-[11px] text-amber-700 dark:text-amber-400">Notes</p>
                <p className="text-amber-900 dark:text-amber-200">{asset.notes}</p>
              </div>
            )}
          </Card>

          {/* History */}
          <Card className="p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
              <ClipboardList className="h-4 w-4 text-[#F28C00]" /> Assignment & Repair History
            </h3>

            {/* Location & Allocation History */}
            <div className="mb-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase text-[#64748B]">
                <History className="h-3.5 w-3.5" /> Location &amp; Allocation History
              </p>
              {!asset.locationHistory || asset.locationHistory.length === 0 ? (
                <p className="text-xs text-[#64748B]">No station movement records.</p>
              ) : (
                <ul className="space-y-2">
                  {asset.locationHistory.map((lh) => (
                    <li key={lh.id} className="rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <Badge tone={lh.movementType === "ALLOCATED" ? "success" : lh.movementType === "TRANSFERRED" ? "blue" : "warning"}>
                          {lh.movementType}
                        </Badge>
                        <span className="text-[11px] text-[#64748B]">{fmtDate(lh.movementDate)}</span>
                      </div>
                      <p className="mt-1 font-medium text-[#172033] dark:text-slate-200">
                        {lh.previousStation ? lh.previousStation.stationCode : "Inventory"} →{" "}
                        {lh.newStation ? lh.newStation.stationCode : "Inventory"}
                        {lh.newEmployee || lh.previousEmployee
                          ? ` · ${lh.newEmployee || lh.previousEmployee}`
                          : ""}
                      </p>
                      {lh.movementReason && <p className="text-[11px] text-[#64748B]">{lh.movementReason}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Assignment history */}
            <div className="mb-4">
              <p className="mb-2 text-[11px] font-medium uppercase text-[#64748B]">Assignments</p>
              {asset.assignmentItems.length === 0 ? (
                <p className="text-xs text-[#64748B]">No assignment records.</p>
              ) : (
                <ul className="space-y-2">
                  {asset.assignmentItems.map((ai) => (
                    <li key={ai.id} className="rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                      <span className="font-mono font-semibold text-[#2563EB]">
                        {ai.assignment.assignmentCode}
                      </span>
                      {" → "}{ai.assignment.assignedToName}
                      <span className="ml-2 text-[#64748B]">({fmtDate(ai.assignment.assignmentDate)})</span>
                      <Badge tone={ai.assignment.status === "ACTIVE" ? "blue" : "neutral"} className="ml-2">
                        {ai.assignment.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Repair history */}
            <div>
              <p className="mb-2 text-[11px] font-medium uppercase text-[#64748B]">Repairs</p>
              {asset.repairTickets.length === 0 ? (
                <p className="text-xs text-[#64748B]">No repair tickets.</p>
              ) : (
                <ul className="space-y-2">
                  {asset.repairTickets.map((rt) => (
                    <li key={rt.id} className="rounded-lg border border-amber-100 bg-amber-50/50 p-2.5 text-xs dark:border-amber-900/30 dark:bg-amber-900/10">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                          {rt.ticketCode}
                        </span>
                        <Badge tone={rt.status === "REPAIRED" ? "success" : "warning"}>
                          {rt.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[#64748B]">{rt.problemDescription}</p>
                      <p className="mt-1 text-[10px] text-[#64748B]">
                        Reported: {fmtDate(rt.reportedDate)}
                        {rt.assignedTech && ` · Tech: ${rt.assignedTech.fullName}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>

        {/* Timestamps */}
        <p className="text-right text-[11px] text-[#64748B]">
          Created: {fmtDate(asset.createdAt)} · Last updated: {fmtDate(asset.updatedAt)}
        </p>
      </div>

      {/* Assign to Station Modal */}
      {showAssignStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172033] dark:text-white">Assign to Station</h3>
              <button onClick={() => setShowAssignStation(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleAllocateToStation} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Station *</label>
                <Select value={stationFormId} onChange={(e) => setStationFormId(e.target.value)} required>
                  <option value="">Select station...</option>
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>{s.stationCode} — {s.stationName} ({s.floor})</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Assigned Employee / Agent</label>
                <Input value={stationFormEmployee} onChange={(e) => setStationFormEmployee(e.target.value)} placeholder="Optional" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowAssignStation(false)}>Cancel</Button>
                <Button type="submit" disabled={actionLoading}>{actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Assign"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Station Modal */}
      {showTransferStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172033] dark:text-white">Transfer Station</h3>
              <button onClick={() => setShowTransferStation(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleTransferStation} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Destination Station *</label>
                <Select value={stationFormId} onChange={(e) => setStationFormId(e.target.value)} required>
                  <option value="">Select destination station...</option>
                  {stations
                    .filter((s) => s.id !== asset.stationAllocations?.[0]?.stationId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.stationCode} — {s.stationName} ({s.floor})</option>
                    ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Transfer Reason *</label>
                <Input value={stationFormReason} onChange={(e) => setStationFormReason(e.target.value)} placeholder="Reason for transfer" required />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowTransferStation(false)}>Cancel</Button>
                <Button type="submit" disabled={actionLoading}>{actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Transfer"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Unassign Modal */}
      {showUnassignStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172033] dark:text-white">Unassign &amp; Return to Backup</h3>
              <button onClick={() => setShowUnassignStation(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleUnassignStation} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Return Reason *</label>
                <Input value={stationFormReason} onChange={(e) => setStationFormReason(e.target.value)} placeholder="e.g. Returned to IT stock" required />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowUnassignStation(false)}>Cancel</Button>
                <Button type="submit" disabled={actionLoading}>{actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Unassign"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
