"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Monitor,
  Users,
  AlertTriangle,
  Building2,
  ArrowLeftRight,
  RotateCcw,
  Plus,
  Upload,
  Download,
  Search,
  History,
  CheckCircle2,
  Loader2,
  X,
  ExternalLink,
  Layers,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { CategoryProductImage } from "@/components/CategoryIcons";
import { StationAlertBanner } from "@/components/StationAlertBanner";

interface CategoryInfo {
  id: string;
  name: string;
  slug: string;
}

interface StationAllocationRow {
  id: string;
  assetId: string;
  stationId: string;
  employeeName: string | null;
  employeeCode: string | null;
  agentExtension: string | null;
  campaign: string | null;
  allocationDate: string;
  notes: string | null;
  station: StationRow;
}

interface StationRow {
  id: string;
  stationCode: string;
  stationName: string;
  floor: string;
  building: string | null;
  department: string;
  zone: string | null;
  row: string | null;
  deskNumber: string | null;
  campaign: string | null;
  team: string | null;
  employeeName: string | null;
  employeeId: string | null;
  agentExtension: string | null;
  supervisorName: string | null;
  status: "OCCUPIED" | "AVAILABLE" | "RESERVED" | "UNDER_MAINTENANCE" | "INACTIVE";
  notes: string | null;
  allocations?: {
    id: string;
    employeeName: string | null;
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
  requirements?: {
    id: string;
    categoryId: string;
    requiredQuantity: number;
    category: CategoryInfo;
  }[];
}

interface InUseAssetRow {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string | null;
  stationNumber: string | null;
  assignedToName: string | null;
  departmentName: string | null;
  condition: string;
  updatedAt: string;
  category: CategoryInfo;
  stationAllocations: StationAllocationRow[];
}

interface BackupAssetOption {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string | null;
  category: CategoryInfo;
}

interface LocationHistoryRow {
  id: string;
  movementType: "ALLOCATED" | "TRANSFERRED" | "RETURNED" | "MARKED_FAULTY";
  previousEmployee: string | null;
  newEmployee: string | null;
  movementReason: string | null;
  notes: string | null;
  movementDate: string;
  asset: { id: string; assetCode: string; name: string };
  previousStation: { stationCode: string; stationName: string } | null;
  newStation: { stationCode: string; stationName: string } | null;
  performedBy: { fullName: string } | null;
}

interface KpisData {
  totalAssetsInUse: number;
  totalActiveStations: number;
  occupiedStations: number;
  emptyStations: number;
  assetsAssignedToEmployees: number;
  assetsWithoutConfirmedStation: number;
}

const STATION_STATUS_TONE: Record<
  StationRow["status"],
  "success" | "blue" | "warning" | "danger" | "neutral"
> = {
  OCCUPIED: "success",
  AVAILABLE: "blue",
  RESERVED: "warning",
  UNDER_MAINTENANCE: "danger",
  INACTIVE: "neutral",
};

const MOVEMENT_TONE: Record<
  LocationHistoryRow["movementType"],
  "success" | "blue" | "warning" | "danger"
> = {
  ALLOCATED: "success",
  TRANSFERRED: "blue",
  RETURNED: "warning",
  MARKED_FAULTY: "danger",
};

export default function InventoryInUsePage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"equipment" | "stations" | "history">("equipment");
  const [toast, setToast] = useState<string | null>(null);

  // Data
  const [kpis, setKpis] = useState<KpisData>({
    totalAssetsInUse: 0,
    totalActiveStations: 0,
    occupiedStations: 0,
    emptyStations: 0,
    assetsAssignedToEmployees: 0,
    assetsWithoutConfirmedStation: 0,
  });
  const [inUseAssets, setInUseAssets] = useState<InUseAssetRow[]>([]);
  const [stations, setStations] = useState<StationRow[]>([]);
  const [backupAssets, setBackupAssets] = useState<BackupAssetOption[]>([]);
  const [locationHistory, setLocationHistory] = useState<LocationHistoryRow[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [floor, setFloor] = useState("");
  const [stationId, setStationId] = useState("");
  const [campaign, setCampaign] = useState("");
  const [employee, setEmployee] = useState("");
  const [stationSearch, setStationSearch] = useState("");
  const [stationStatusFilter, setStationStatusFilter] = useState("");

  // Modals
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignAssetId, setAssignAssetId] = useState("");
  const [assignStationId, setAssignStationId] = useState("");
  const [assignEmployeeName, setAssignEmployeeName] = useState("");
  const [assignEmployeeCode, setAssignEmployeeCode] = useState("");
  const [assignExtension, setAssignExtension] = useState("");
  const [assignCampaign, setAssignCampaign] = useState("");
  const [assignNotes, setAssignNotes] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [transferAsset, setTransferAsset] = useState<InUseAssetRow | null>(null);
  const [transferDestStationId, setTransferDestStationId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [transferNotes, setTransferNotes] = useState("");
  const [transferError, setTransferError] = useState<string | null>(null);

  const [unassignAsset, setUnassignAsset] = useState<InUseAssetRow | null>(null);
  const [unassignReason, setUnassignReason] = useState("");
  const [unassignReturnedBy, setUnassignReturnedBy] = useState("");
  const [unassignNotes, setUnassignNotes] = useState("");
  const [unassignError, setUnassignError] = useState<string | null>(null);

  const [showCreateStation, setShowCreateStation] = useState(false);
  const [newStation, setNewStation] = useState({
    stationCode: "",
    stationName: "",
    floor: "Floor 1",
    department: "Operations",
    campaign: "",
    team: "",
    employeeName: "",
    agentExtension: "",
    status: "AVAILABLE" as StationRow["status"],
    notes: "",
  });
  const [stationError, setStationError] = useState<string | null>(null);

  const [showImportModal, setShowImportModal] = useState(false);
  const [csvText, setCsvText] = useState(
    "stationCode,stationName,floor,department,campaign,team,employeeName,status\nST-101,Station 101,Floor 1,Call Center,Sales US,Alpha,John Doe,AVAILABLE"
  );
  const [importError, setImportError] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "20",
      });
      if (search) params.set("search", search);
      if (categoryId) params.set("categoryId", categoryId);
      if (floor) params.set("floor", floor);
      if (stationId) params.set("stationId", stationId);
      if (campaign) params.set("campaign", campaign);
      if (employee) params.set("employee", employee);

      const [meRes, inUseRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/in-use?${params.toString()}`),
      ]);

      if (meRes.status === 401) {
        router.push("/login");
        return;
      }
      if (meRes.ok) {
        setUser((await meRes.json()).user);
      }
      if (inUseRes.ok) {
        const data = await inUseRes.json();
        setKpis(data.kpis);
        setInUseAssets(data.inUseAssets || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotalFiltered(data.pagination?.total || 0);
        setStations(data.stations || []);
        setBackupAssets(data.backupAssets || []);
        setLocationHistory(data.locationHistory || []);
        setCategories(data.categories || []);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryId, floor, stationId, campaign, employee, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const floors = useMemo(
    () => Array.from(new Set(stations.map((s) => s.floor).filter(Boolean))).sort(),
    [stations]
  );

  const campaigns = useMemo(
    () => Array.from(new Set(stations.map((s) => s.campaign).filter((c): c is string => Boolean(c)))).sort(),
    [stations]
  );

  const activeStations = useMemo(
    () => stations.filter((s) => s.status !== "INACTIVE"),
    [stations]
  );

  const filteredStations = useMemo(() => {
    return stations.filter((s) => {
      if (stationStatusFilter && s.status !== stationStatusFilter) return false;
      if (!stationSearch.trim()) return true;
      const q = stationSearch.toLowerCase();
      return (
        s.stationCode.toLowerCase().includes(q) ||
        s.stationName.toLowerCase().includes(q) ||
        s.floor.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        (s.campaign || "").toLowerCase().includes(q) ||
        (s.employeeName || "").toLowerCase().includes(q)
      );
    });
  }, [stations, stationSearch, stationStatusFilter]);

  function openAssignModal(preselectedAssetId?: string) {
    setAssignError(null);
    setAssignAssetId(preselectedAssetId || backupAssets[0]?.id || "");
    const firstStation = activeStations[0];
    setAssignStationId(firstStation?.id || "");
    setAssignEmployeeName(firstStation?.employeeName || "");
    setAssignEmployeeCode(firstStation?.employeeId || "");
    setAssignExtension(firstStation?.agentExtension || "");
    setAssignCampaign(firstStation?.campaign || "");
    setAssignNotes("");
    setShowAssignModal(true);
  }

  function handleStationChangeInAssign(nextStationId: string) {
    setAssignStationId(nextStationId);
    const st = stations.find((s) => s.id === nextStationId);
    if (st) {
      if (st.employeeName) setAssignEmployeeName(st.employeeName);
      if (st.employeeId) setAssignEmployeeCode(st.employeeId);
      if (st.agentExtension) setAssignExtension(st.agentExtension);
      if (st.campaign) setAssignCampaign(st.campaign);
    }
  }

  async function submitAssign(e: React.FormEvent) {
    e.preventDefault();
    setAssignError(null);
    if (!assignAssetId || !assignStationId) {
      setAssignError("Please select both an asset and a destination station.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/in-use/allocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: assignAssetId,
          stationId: assignStationId,
          employeeName: assignEmployeeName || null,
          employeeCode: assignEmployeeCode || null,
          agentExtension: assignExtension || null,
          campaign: assignCampaign || null,
          notes: assignNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAssignError(data.error || "Allocation failed.");
        return;
      }
      setShowAssignModal(false);
      notify("Equipment allocated to station successfully.");
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  function openTransferModal(asset: InUseAssetRow) {
    setTransferError(null);
    setTransferAsset(asset);
    const currentStationId = asset.stationAllocations[0]?.stationId;
    const candidate = activeStations.find((s) => s.id !== currentStationId);
    setTransferDestStationId(candidate?.id || "");
    setTransferReason("");
    setTransferNotes("");
  }

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferAsset) return;
    setTransferError(null);
    if (!transferDestStationId || !transferReason.trim()) {
      setTransferError("Destination station and transfer reason are required.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/in-use/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: transferAsset.id,
          destinationStationId: transferDestStationId,
          transferReason,
          notes: transferNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTransferError(data.error || "Transfer failed.");
        return;
      }
      setTransferAsset(null);
      notify("Equipment transferred to new station.");
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  function openUnassignModal(asset: InUseAssetRow) {
    setUnassignError(null);
    setUnassignAsset(asset);
    setUnassignReason("");
    setUnassignReturnedBy(user?.fullName || "");
    setUnassignNotes("");
  }

  async function submitUnassign(e: React.FormEvent) {
    e.preventDefault();
    if (!unassignAsset) return;
    setUnassignError(null);
    if (!unassignReason.trim()) {
      setUnassignError("Return reason is required.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/in-use/unassign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: unassignAsset.id,
          reason: unassignReason,
          returnedByName: unassignReturnedBy || null,
          notes: unassignNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnassignError(data.error || "Unassign failed.");
        return;
      }
      setUnassignAsset(null);
      notify("Equipment returned to Backup inventory.");
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCreateStation(e: React.FormEvent) {
    e.preventDefault();
    setStationError(null);
    if (!newStation.stationCode.trim() || !newStation.stationName.trim()) {
      setStationError("Station code and name are required.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/stations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newStation),
      });
      const data = await res.json();
      if (!res.ok) {
        setStationError(data.error || "Failed to create station.");
        return;
      }
      setShowCreateStation(false);
      setNewStation({
        stationCode: "",
        stationName: "",
        floor: "Floor 1",
        department: "Operations",
        campaign: "",
        team: "",
        employeeName: "",
        agentExtension: "",
        status: "AVAILABLE",
        notes: "",
      });
      notify("Station created successfully.");
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCsvImport(e: React.FormEvent) {
    e.preventDefault();
    setImportError(null);
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setImportError("Provide a header row and at least one station row.");
      return;
    }
    const headers = lines[0].split(",").map((h) => h.trim());
    const items = lines.slice(1).map((line) => {
      const cols = line.split(",").map((c) => c.trim());
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        if (cols[i] !== undefined) obj[h] = cols[i];
      });
      return obj;
    });

    setSubmitting(true);
    try {
      const res = await fetch("/api/stations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "Bulk import failed.");
        return;
      }
      setShowImportModal(false);
      notify(
        `Imported ${data.createdCount || 0} station(s)${
          data.skipped?.length ? ` (${data.skipped.length} skipped)` : ""
        }.`
      );
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  function exportInUseCsv() {
    const headers = [
      "Asset Code",
      "Name",
      "Category",
      "Brand",
      "Model",
      "Serial Number",
      "Station Code",
      "Station Name",
      "Floor",
      "Campaign",
      "Employee",
      "Allocated Date",
    ];
    const rows = inUseAssets.map((a) => {
      const alloc = a.stationAllocations[0];
      return [
        a.assetCode,
        a.name,
        a.category.name,
        a.brand,
        a.model,
        a.serialNumber || "",
        alloc?.station.stationCode || a.stationNumber || "Unconfirmed",
        alloc?.station.stationName || "",
        alloc?.station.floor || "",
        alloc?.campaign || alloc?.station.campaign || "",
        alloc?.employeeName || a.assignedToName || "",
        alloc?.allocationDate ? new Date(alloc.allocationDate).toISOString().slice(0, 10) : "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `inventory-in-use-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle="Inventory In Use & Station Locations"
      breadcrumb={["BALITECH IT", "Inventory In Use"]}
    >
      <div className="space-y-6">
        <StationAlertBanner />

        {toast && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {toast}
            </span>
            <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <MapPin className="h-6 w-6 text-[#F28C00]" />
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Inventory In Use &amp; Station Locations
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Track live call-center station allocations, assigned agents, campaigns, and equipment movement history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={exportInUseCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="secondary" onClick={() => setShowImportModal(true)}>
              <Upload className="h-4 w-4" />
              Bulk Import Stations
            </Button>
            <Button variant="secondary" onClick={() => setShowCreateStation(true)}>
              <Building2 className="h-4 w-4" />
              Add Station
            </Button>
            <Button onClick={() => openAssignModal()}>
              <Plus className="h-4 w-4" />
              Assign to Station
            </Button>
          </div>
        </div>

        {/* 6 Live KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Total Assets in Use</span>
              <Monitor className="h-4 w-4 text-[#F28C00]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {kpis.totalAssetsInUse}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Total Active Stations</span>
              <Building2 className="h-4 w-4 text-blue-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {kpis.totalActiveStations}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Occupied Stations</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {kpis.occupiedStations}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Empty Stations</span>
              <Layers className="h-4 w-4 text-sky-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-sky-600 dark:text-sky-400">
              {kpis.emptyStations}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Assigned to Employees</span>
              <Users className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {kpis.assetsAssignedToEmployees}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Unconfirmed Station</span>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
              {kpis.assetsWithoutConfirmedStation}
            </p>
          </Card>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#25374C]">
          {[
            { id: "equipment", label: `In-Use Equipment (${totalFiltered})`, icon: Monitor },
            { id: "stations", label: `Stations Overview (${stations.length})`, icon: Building2 },
            { id: "history", label: `Location History (${locationHistory.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "border-[#F28C00] text-[#F28C00]"
                    : "border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: In-Use Equipment */}
        {activeTab === "equipment" && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
                <div className="relative lg:col-span-2">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search asset code, serial, model, station, agent..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    className="pl-9"
                  />
                </div>

                <Select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={floor}
                  onChange={(e) => {
                    setFloor(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Floors</option>
                  {floors.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </Select>

                <Select
                  value={stationId}
                  onChange={(e) => {
                    setStationId(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Stations</option>
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stationCode} — {s.stationName}
                    </option>
                  ))}
                </Select>

                <Select
                  value={campaign}
                  onChange={(e) => {
                    setCampaign(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Campaigns</option>
                  {campaigns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>

              {(search || categoryId || floor || stationId || campaign || employee) && (
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>Showing {inUseAssets.length} of {totalFiltered} matching assets</span>
                  <button
                    onClick={() => {
                      setSearch("");
                      setCategoryId("");
                      setFloor("");
                      setStationId("");
                      setCampaign("");
                      setEmployee("");
                      setPage(1);
                    }}
                    className="font-semibold text-[#F28C00] hover:underline"
                  >
                    Clear all filters
                  </button>
                </div>
              )}
            </Card>

            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-[#25374C] dark:bg-[#0D1A2B] dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Equipment</th>
                      <th className="px-4 py-3">Asset Code &amp; Serial</th>
                      <th className="px-4 py-3">Station Location</th>
                      <th className="px-4 py-3">Floor / Campaign</th>
                      <th className="px-4 py-3">Assigned Employee</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#25374C]">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#F28C00]" />
                        </td>
                      </tr>
                    ) : inUseAssets.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                          No in-use assets match your current filters.
                        </td>
                      </tr>
                    ) : (
                      inUseAssets.map((asset) => {
                        const alloc = asset.stationAllocations[0];
                        return (
                          <tr
                            key={asset.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-[#14253B]/60"
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <CategoryProductImage
                                  slug={asset.category.slug}
                                  name={asset.category.name}
                                  size={40}
                                />
                                <div>
                                  <Link
                                    href={`/assets/${asset.id}`}
                                    className="font-semibold text-slate-900 hover:text-[#F28C00] dark:text-slate-100"
                                  >
                                    {asset.name}
                                  </Link>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {asset.brand} {asset.model} · {asset.category.name}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-3">
                              <Link
                                href={`/assets/${asset.id}`}
                                className="font-mono text-xs font-semibold text-[#F28C00] hover:underline"
                              >
                                {asset.assetCode}
                              </Link>
                              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                SN: {asset.serialNumber || "—"}
                              </p>
                            </td>

                            <td className="px-4 py-3">
                              {alloc ? (
                                <Link
                                  href={`/in-use/stations/${alloc.station.id}`}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                                >
                                  <MapPin className="h-3.5 w-3.5" />
                                  {alloc.station.stationCode} ({alloc.station.stationName})
                                </Link>
                              ) : asset.stationNumber ? (
                                <Badge tone="blue">{asset.stationNumber}</Badge>
                              ) : (
                                <Badge tone="warning">Unconfirmed Station</Badge>
                              )}
                            </td>

                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                              <p className="font-medium">{alloc?.station.floor || "—"}</p>
                              <p className="text-slate-500 dark:text-slate-400">
                                {alloc?.campaign || alloc?.station.campaign || asset.departmentName || "—"}
                              </p>
                            </td>

                            <td className="px-4 py-3 text-xs">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {alloc?.employeeName || asset.assignedToName || "Unassigned"}
                              </p>
                              {alloc?.agentExtension && (
                                <p className="text-slate-500 dark:text-slate-400">
                                  Ext: {alloc.agentExtension}
                                </p>
                              )}
                            </td>

                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                {alloc ? (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() => openTransferModal(asset)}
                                    >
                                      <ArrowLeftRight className="h-3.5 w-3.5" />
                                      Transfer
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() => openUnassignModal(asset)}
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                      Unassign
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    size="sm"
                                    onClick={() => openAssignModal(asset.id)}
                                  >
                                    <MapPin className="h-3.5 w-3.5" />
                                    Confirm Station
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-[#25374C] dark:text-slate-400">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        )}

        {/* TAB 2: Stations Overview */}
        {activeTab === "stations" && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Filter stations by code, floor, campaign, department, agent..."
                    value={stationSearch}
                    onChange={(e) => setStationSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select
                  value={stationStatusFilter}
                  onChange={(e) => setStationStatusFilter(e.target.value)}
                  className="sm:w-52"
                >
                  <option value="">All Statuses</option>
                  <option value="OCCUPIED">Occupied</option>
                  <option value="AVAILABLE">Available (Empty)</option>
                  <option value="RESERVED">Reserved</option>
                  <option value="UNDER_MAINTENANCE">Under Maintenance</option>
                  <option value="INACTIVE">Inactive</option>
                </Select>
              </div>
            </Card>

            {filteredStations.length === 0 ? (
              <Card className="p-10 text-center text-sm text-slate-500">
                No stations found. Click &ldquo;Add Station&rdquo; or &ldquo;Bulk Import Stations&rdquo; to create your call-center floor map.
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredStations.map((st) => {
                  const activeCount = st.allocations?.length || 0;
                  const requiredTotal =
                    st.requirements?.reduce((acc, r) => acc + r.requiredQuantity, 0) || 0;
                  const missingCount = Math.max(0, requiredTotal - activeCount);

                  return (
                    <Card key={st.id} className="flex flex-col justify-between p-5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <Link
                              href={`/in-use/stations/${st.id}`}
                              className="text-base font-bold text-slate-900 hover:text-[#F28C00] dark:text-slate-100"
                            >
                              {st.stationCode} — {st.stationName}
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {st.floor} · {st.department}
                              {st.campaign ? ` · ${st.campaign}` : ""}
                            </p>
                          </div>
                          <Badge tone={STATION_STATUS_TONE[st.status]}>
                            {st.status.replace("_", " ")}
                          </Badge>
                        </div>

                        <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <p>
                            <span className="font-semibold text-slate-500 dark:text-slate-400">Agent:</span>{" "}
                            {st.employeeName || "Unassigned"}
                            {st.agentExtension ? ` (Ext ${st.agentExtension})` : ""}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-500 dark:text-slate-400">Allocated Equipment:</span>{" "}
                            <span className="font-bold text-slate-900 dark:text-slate-100">{activeCount}</span>{" "}
                            item(s)
                          </p>
                        </div>

                        {missingCount > 0 && (
                          <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            Missing {missingCount} required equipment item(s)
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-[#25374C]">
                        <Link
                          href={`/in-use/stations/${st.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#F28C00] hover:underline"
                        >
                          Manage Station
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setAssignStationId(st.id);
                            handleStationChangeInAssign(st.id);
                            setAssignAssetId(backupAssets[0]?.id || "");
                            setShowAssignModal(true);
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Assign Asset
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Location History */}
        {activeTab === "history" && (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-[#25374C] dark:bg-[#0D1A2B] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Movement</th>
                    <th className="px-4 py-3">Asset</th>
                    <th className="px-4 py-3">Previous → New Station</th>
                    <th className="px-4 py-3">Employee / Reason</th>
                    <th className="px-4 py-3">Performed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#25374C]">
                  {locationHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                        No station movement history recorded yet.
                      </td>
                    </tr>
                  ) : (
                    locationHistory.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70 dark:hover:bg-[#14253B]/60">
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {new Date(h.movementDate).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={MOVEMENT_TONE[h.movementType]}>{h.movementType}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/assets/${h.asset.id}`}
                            className="font-mono text-xs font-semibold text-[#F28C00] hover:underline"
                          >
                            {h.asset.assetCode}
                          </Link>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{h.asset.name}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                          {h.previousStation ? h.previousStation.stationCode : "Inventory"} →{" "}
                          {h.newStation ? h.newStation.stationCode : "Inventory"}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {h.newEmployee || h.previousEmployee || "—"}
                          </p>
                          {h.movementReason && (
                            <p className="text-slate-500 dark:text-slate-400">{h.movementReason}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {h.performedBy?.fullName || "System"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Modal: Assign Equipment to Station */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Assign Equipment to Station
              </h2>
              <button onClick={() => setShowAssignModal(false)}>
                <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <form onSubmit={submitAssign} className="mt-4 space-y-4">
              {assignError && (
                <div className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                  {assignError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Equipment (Backup / Unconfirmed In-Use) *
                </label>
                <Select
                  value={assignAssetId}
                  onChange={(e) => setAssignAssetId(e.target.value)}
                  required
                >
                  <option value="">Select equipment...</option>
                  {backupAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      [BACKUP] {a.assetCode} — {a.name} ({a.brand} {a.model})
                    </option>
                  ))}
                  {inUseAssets
                    .filter((a) => a.stationAllocations.length === 0)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        [UNCONFIRMED] {a.assetCode} — {a.name}
                      </option>
                    ))}
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Destination Station *
                </label>
                <Select
                  value={assignStationId}
                  onChange={(e) => handleStationChangeInAssign(e.target.value)}
                  required
                >
                  <option value="">Select station...</option>
                  {activeStations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stationCode} — {s.stationName} ({s.floor})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Assigned Employee / Agent
                  </label>
                  <Input
                    value={assignEmployeeName}
                    onChange={(e) => setAssignEmployeeName(e.target.value)}
                    placeholder="Agent full name"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Extension / Seat ID
                  </label>
                  <Input
                    value={assignExtension}
                    onChange={(e) => setAssignExtension(e.target.value)}
                    placeholder="e.g. 4012"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Campaign / Team
                </label>
                <Input
                  value={assignCampaign}
                  onChange={(e) => setAssignCampaign(e.target.value)}
                  placeholder="e.g. Sales US"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Notes
                </label>
                <Input
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Optional deployment notes"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowAssignModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Allocate Equipment"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Transfer Equipment */}
      {transferAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Transfer Equipment
              </h2>
              <button onClick={() => setTransferAsset(null)}>
                <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Moving <span className="font-semibold">{transferAsset.assetCode}</span> ({transferAsset.name}) from{" "}
              <span className="font-semibold">
                {transferAsset.stationAllocations[0]?.station.stationCode || "Current Station"}
              </span>
              . Inventory quantities remain unchanged.
            </p>

            <form onSubmit={submitTransfer} className="mt-4 space-y-4">
              {transferError && (
                <div className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                  {transferError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Destination Station *
                </label>
                <Select
                  value={transferDestStationId}
                  onChange={(e) => setTransferDestStationId(e.target.value)}
                  required
                >
                  <option value="">Select destination station...</option>
                  {activeStations
                    .filter((s) => s.id !== transferAsset.stationAllocations[0]?.stationId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.stationCode} — {s.stationName} ({s.floor})
                      </option>
                    ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Transfer Reason *
                </label>
                <Input
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="e.g. Agent seat relocation / campaign shift"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Notes
                </label>
                <Input
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  placeholder="Optional notes"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setTransferAsset(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Transfer"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Unassign / Return to Inventory */}
      {unassignAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Unassign &amp; Return to Backup Inventory
              </h2>
              <button onClick={() => setUnassignAsset(null)}>
                <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Returning <span className="font-semibold">{unassignAsset.assetCode}</span> ({unassignAsset.name}) to Backup stock.
            </p>
            <form onSubmit={submitUnassign} className="mt-4 space-y-4">
              {unassignError && (
                <div className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                  {unassignError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Return Reason *
                </label>
                <Input
                  value={unassignReason}
                  onChange={(e) => setUnassignReason(e.target.value)}
                  placeholder="e.g. Shift ended / station decommissioned"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Returned By
                </label>
                <Input
                  value={unassignReturnedBy}
                  onChange={(e) => setUnassignReturnedBy(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Notes
                </label>
                <Input
                  value={unassignNotes}
                  onChange={(e) => setUnassignNotes(e.target.value)}
                  placeholder="Optional condition notes"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setUnassignAsset(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Return to Inventory"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Station */}
      {showCreateStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Create Call-Center Station
              </h2>
              <button onClick={() => setShowCreateStation(false)}>
                <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <form onSubmit={submitCreateStation} className="mt-4 space-y-3">
              {stationError && (
                <div className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                  {stationError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Station Code *</label>
                  <Input
                    value={newStation.stationCode}
                    onChange={(e) => setNewStation({ ...newStation, stationCode: e.target.value })}
                    placeholder="e.g. ST-01"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Station Name *</label>
                  <Input
                    value={newStation.stationName}
                    onChange={(e) => setNewStation({ ...newStation, stationName: e.target.value })}
                    placeholder="e.g. Desk 01"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Floor *</label>
                  <Input
                    value={newStation.floor}
                    onChange={(e) => setNewStation({ ...newStation, floor: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Department *</label>
                  <Input
                    value={newStation.department}
                    onChange={(e) => setNewStation({ ...newStation, department: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Campaign</label>
                  <Input
                    value={newStation.campaign}
                    onChange={(e) => setNewStation({ ...newStation, campaign: e.target.value })}
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Employee / Agent</label>
                  <Input
                    value={newStation.employeeName}
                    onChange={(e) => setNewStation({ ...newStation, employeeName: e.target.value })}
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowCreateStation(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Station"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Bulk CSV Import */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#25374C] dark:bg-[#101F33]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Bulk Import Stations (CSV)
              </h2>
              <button onClick={() => setShowImportModal(false)}>
                <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <form onSubmit={submitCsvImport} className="mt-4 space-y-3">
              {importError && (
                <div className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                  {importError}
                </div>
              )}
              <textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 dark:border-[#25374C] dark:bg-[#16283D] dark:text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setShowImportModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Import Stations"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
