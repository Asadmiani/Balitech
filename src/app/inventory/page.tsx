"use client";

import React, { Suspense, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Plus, Search, Download, Boxes, AlertTriangle, ExternalLink,
  ChevronDown, Pencil, Trash2, LayoutGrid, List, RefreshCw, MoreVertical,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { CategoryProductImage, getCategoryIcon } from "@/components/CategoryIcons";
import { resolveQueryCategorySlug } from "@/lib/category-normalization";
import { cn } from "@/lib/utils";

interface Category {
  id: string;
  slug: string;
  name: string;
  iconName?: string | null;
  description?: string | null;
}

interface InventoryRow {
  id: string;
  itemCode: string;
  name: string;
  brand: string;
  model: string;
  totalQty: number;
  availableQty: number;
  assignedQty: number;
  faultyQty: number;
  serialNumber: string | null;
  condition: string;
  status: string;
  minStockLevel: number;
  imagePath?: string | null;
  category: { id: string; name: string; slug: string };
}

interface TrackedAssetRow {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string | null;
  status: string;
  condition: string;
  stationNumber: string | null;
  category: { id: string; name: string; slug: string };
}

interface CategoryStat {
  id: string;
  slug: string;
  name: string;
  iconName?: string | null;
  recordCount: number;
  totalQty: number;
  availableQty: number;
  assignedQty: number;
  faultyQty: number;
}

// ─── Three-dot dropdown for inventory list rows (Radix Portal) ────────────────
function RowActions({
  item,
  onEdit,
  onMoveToFaulty,
  onRefresh,
}: {
  item: InventoryRow;
  onEdit: (item: InventoryRow) => void;
  onMoveToFaulty: (item: InventoryRow) => void;
  onRefresh: () => void;
}) {
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!confirm(`Are you sure you want to delete "${item.name}" (${item.itemCode})?\n\nThis will soft-archive the record and preserve all history.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/inventory/${item.id}`, { method: "DELETE" });
      if (res.ok) onRefresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:border-[#F28C00]/40 hover:text-[#F28C00] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          aria-label="Item actions"
          title="Actions"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onEdit(item)}>
          <Pencil className="h-3.5 w-3.5 text-[#2563EB]" /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={deleting}
          onSelect={handleDelete}
          className="text-[#DC2626] focus:bg-red-50 dark:focus:bg-red-900/20"
        >
          <Trash2 className="h-3.5 w-3.5" /> {deleting ? "Deleting..." : "Delete"}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={item.availableQty <= 0}
          onSelect={() => onMoveToFaulty(item)}
          className="text-amber-700 focus:bg-amber-50 dark:text-amber-400 dark:focus:bg-amber-900/20"
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" /> Move to Faulty
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ─── Category stat card ───────────────────────────────────────────────────────
function CategoryCard({ stat }: { stat: CategoryStat }) {
  const pctAvailable = stat.totalQty > 0 ? Math.round((stat.availableQty / stat.totalQty) * 100) : 0;
  const isOutOfStock = stat.availableQty <= 0;
  const isLowStock   = !isOutOfStock && stat.availableQty <= 10;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/88 shadow-sm backdrop-blur-[2px] transition-all hover:border-[#F28C00]/30 hover:shadow-md dark:border-[#25374C] dark:bg-[#101F33]/88"
    >
      {/* Card header */}
      <div className="flex items-start justify-between border-b border-slate-100 px-4 pt-4 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-[#172033] dark:text-white group-hover:text-[#F28C00] transition-colors">
            {stat.name}
          </h3>
          <p className="text-[11px] text-[#64748B]">{stat.recordCount} records</p>
        </div>
        {stat.recordCount === 0 ? (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#64748B] dark:bg-slate-800 dark:text-slate-400">
            Empty
          </span>
        ) : isOutOfStock ? (
          <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-[#DC2626]">
            Out of Stock
          </span>
        ) : isLowStock ? (
          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-[#D97706]">
            Low Stock
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-[#16A34A]">
            In Stock
          </span>
        )}
      </div>

      {/* Category image */}
      <Link
        href={`/inventory?category=${stat.slug}`}
        className="flex flex-1 items-center justify-center bg-slate-50/60 py-4 dark:bg-slate-800/30"
      >
        <div className="transition-transform duration-300 group-hover:scale-105">
          <CategoryProductImage slug={stat.slug} name={stat.name} size={76} />
        </div>
      </Link>

      {/* Action bar */}
      <div className="flex items-center gap-2 border-t border-b border-slate-100 px-4 py-2 dark:border-slate-800">
        <ActionsDropdown categorySlug={stat.slug} categoryId={stat.id} />
        <Link
          href={`/inventory?category=${stat.slug}`}
          className="ml-auto flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-[#F28C00]/40 hover:text-[#F28C00] dark:border-slate-700 dark:text-slate-300"
        >
          Open <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      {/* Stats */}
      <div className="px-4 py-3 space-y-2">
        {/* Progress bar */}
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-[#F28C00] transition-all"
              style={{ width: `${pctAvailable}%` }}
            />
          </div>
          <span className="text-[10px] font-medium text-[#64748B]">{pctAvailable}%</span>
        </div>

        <div className="grid grid-cols-3 gap-1 text-center">
          <div>
            <p className="text-sm font-bold text-[#172033] dark:text-white">
              {stat.totalQty.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#64748B]">Total</p>
          </div>
          <div>
            <p className="text-sm font-bold text-[#16A34A]">
              {stat.availableQty.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#64748B]">Available</p>
          </div>
          <div>
            <p className="text-sm font-bold text-[#2563EB]">
              {stat.assignedQty.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#64748B]">Assigned</p>
          </div>
        </div>

        {stat.faultyQty > 0 && (
          <div className="flex items-center justify-center gap-1 rounded bg-red-50 px-2 py-1">
            <AlertTriangle className="h-3 w-3 text-[#DC2626]" />
            <span className="text-[10px] font-medium text-[#DC2626]">
              {stat.faultyQty} Faulty
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Category card actions dropdown (Radix Portal) ─────────────────────────────
function ActionsDropdown({ categorySlug, categoryId }: { categorySlug: string; categoryId: string }) {
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 rounded-lg bg-[#F28C00] px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#E97800] hover:shadow-[0_0_10px_rgba(242,140,0,0.3)]"
        >
          Actions <ChevronDown className="h-3 w-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuItem onSelect={() => router.push(`/inventory?category=${categorySlug}`)}>
          <List className="h-3.5 w-3.5 text-[#2563EB]" /> View All Items
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push(`/inventory?category=${categorySlug}&add=1&categoryId=${categoryId}`)}>
          <Plus className="h-3.5 w-3.5 text-[#16A34A]" /> Add Inventory Item
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => router.push(`/inventory?category=${categorySlug}&status=OUT_OF_STOCK`)}
          className="text-[#DC2626] focus:bg-red-50 dark:focus:bg-red-900/20"
        >
          <AlertTriangle className="h-3.5 w-3.5" /> View Out of Stock
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ─── Main inventory content ───────────────────────────────────────────────────
function InventoryContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [user, setUser] = useState<ShellUser | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStat[]>([]);
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [trackedAssets, setTrackedAssets] = useState<TrackedAssetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const initialCat = searchParams.get("category") ? resolveQueryCategorySlug(searchParams.get("category")!) : "";
  const [viewMode, setViewMode] = useState<"grid" | "list">(
    initialCat ? "list" : "grid"
  );

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [categorySlug, setCategorySlug] = useState(initialCat);
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");

  // Add form
  const [showAdd, setShowAdd] = useState(searchParams.get("add") === "1");
  const [form, setForm] = useState({
    name: "",
    categoryId: searchParams.get("categoryId") || "",
    brand: "",
    model: "",
    totalQty: "1", serialNumber: "", specification: "",
    purchasePrice: "", storageShelf: "", minStockLevel: "2",
  });
  const [editingItem, setEditingItem] = useState<InventoryRow | null>(null);
  const [editForm, setEditForm] = useState({ name: "", categoryId: "", brand: "", model: "", totalQty: "0", condition: "GOOD" });
  const [faultyItem, setFaultyItem] = useState<InventoryRow | null>(null);
  const [faultyForm, setFaultyForm] = useState({
    faultyQty: "1",
    problemDescription: "",
    faultCategory: "Hardware Failure",
    priority: "MEDIUM",
    reportedDate: new Date().toISOString().split("T")[0],
    notes: "",
  });
  const [faultyError, setFaultyError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });

  // Sync URL search params (when user clicks a Category card Link or Actions dropdown)
  useEffect(() => {
    const rawCat = searchParams.get("category");
    const nextCat = rawCat ? resolveQueryCategorySlug(rawCat) : "";
    const nextStatus = searchParams.get("status") || "";
    const nextSearch = searchParams.get("search") || "";
    const nextAdd = searchParams.get("add") === "1";
    const nextCatId = searchParams.get("categoryId") || "";

    setCategorySlug(nextCat);
    setStatusFilter(nextStatus);
    if (nextSearch) setSearch(nextSearch);
    if (nextAdd) {
      setShowAdd(true);
      if (nextCatId) setForm((f) => ({ ...f, categoryId: nextCatId }));
    }
    if (nextCat || nextStatus || nextSearch) {
      setViewMode("list");
    }
  }, [searchParams]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search)       params.set("search", search);
      if (categorySlug) params.set("category", categorySlug);
      if (statusFilter) params.set("status", statusFilter);
      params.set("pageSize", "50");

      const assetParams = new URLSearchParams();
      if (search) assetParams.set("search", search);
      if (categorySlug) assetParams.set("category", categorySlug);

      const [meRes, catRes, invRes, astRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/categories"),
        fetch(`/api/inventory?${params.toString()}`),
        categorySlug || search
          ? fetch(`/api/assets?${assetParams.toString()}`)
          : Promise.resolve(null),
      ]);

      if (meRes.status === 401) { router.push("/login"); return; }

      const meData = await meRes.json();
      setUser(meData.user);

      if (catRes.ok) {
        const catData = await catRes.json();
        setCategories(catData.categories || []);
        if (!form.categoryId && catData.categories?.length > 0) {
          setForm((f) => ({ ...f, categoryId: catData.categories[0].id }));
        }
      }

      if (invRes.ok) {
        const invData = await invRes.json();
        setItems(invData.items || []);
        setPagination(invData.pagination || { page: 1, total: 0, totalPages: 1 });
      }

      if (astRes && astRes.ok) {
        const astData = await astRes.json();
        setTrackedAssets(astData.assets || []);
      } else {
        setTrackedAssets([]);
      }

      // Build category stats from unified inventory + assets
      const statsRes = await fetch("/api/inventory/category-stats");
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setCategoryStats(statsData.stats || []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, categorySlug, statusFilter, router]);

  useEffect(() => { loadData(); }, [loadData]);

  // Switch to list when filtering
  useEffect(() => {
    if (search || categorySlug || statusFilter) setViewMode("list");
  }, [search, categorySlug, statusFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          totalQty: Number(form.totalQty),
          minStockLevel: Number(form.minStockLevel),
          purchasePrice: form.purchasePrice ? Number(form.purchasePrice) : null,
          serialNumber: form.serialNumber || null,
          specification: form.specification || null,
          storageShelf: form.storageShelf || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error || "Failed to create inventory item"); return; }
      setShowAdd(false);
      setForm({ name: "", categoryId: categories[0]?.id || "", brand: "", model: "",
        totalQty: "1", serialNumber: "", specification: "", purchasePrice: "", storageShelf: "", minStockLevel: "2" });
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  function exportCsv() {
    const header = "Item ID,Name,Category,Brand,Model,Total,Available,Assigned,Faulty,Status\n";
    const rows = items.map((i) =>
      [i.itemCode, `"${i.name.replace(/"/g, '""')}"`, i.category.name, i.brand,
       i.model, i.totalQty, i.availableQty, i.assignedQty, i.faultyQty, i.status].join(",")
    ).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "balitech-inventory.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  if (!user) return null;

  const totalUnitsAll  = categoryStats.reduce((s, c) => s + c.totalQty, 0);
  const totalAvailable = categoryStats.reduce((s, c) => s + c.availableQty, 0);
  const totalAssigned  = categoryStats.reduce((s, c) => s + c.assignedQty, 0);
  const totalFaulty    = categoryStats.reduce((s, c) => s + c.faultyQty, 0);

  return (
    <AppShell user={user} pageTitle="Inventory Management" breadcrumb={["BALITECH IT", "Inventory"]}>
      <div className="space-y-5">

        {/* ── Summary banner ── */}
        {viewMode === "grid" && categoryStats.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Total Units",  value: totalUnitsAll,  color: "text-[#172033] dark:text-white" },
              { label: "Available",    value: totalAvailable, color: "text-[#16A34A]" },
              { label: "Assigned",     value: totalAssigned,  color: "text-[#2563EB]" },
              { label: "Faulty",       value: totalFaulty,    color: "text-[#DC2626]" },
            ].map((s) => (
              <Card key={s.label} className="p-4 text-center">
                <p className={cn("text-2xl font-bold", s.color)}>{s.value.toLocaleString()}</p>
                <p className="text-xs text-[#64748B]">{s.label}</p>
              </Card>
            ))}
          </div>
        )}

        {/* ── Toolbar ── */}
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, name, brand, serial..."
                  className="w-60 pl-8"
                />
              </div>
              <Select value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} className="w-48">
                <option value="">All Categories</option>
                {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </Select>
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
                <option value="">All Statuses</option>
                <option value="IN_STOCK">In Stock</option>
                <option value="LOW_STOCK">Low Stock</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
              </Select>
              <div className="flex overflow-hidden rounded-lg border border-slate-200 dark:border-[#25374C]">
                {[
                  { label: "All", value: "" },
                  { label: "Low Stock", value: "LOW_STOCK" },
                  { label: "Out of Stock", value: "OUT_OF_STOCK" },
                ].map((tab) => (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.value);
                      if (tab.value) setViewMode("list");
                    }}
                    className={cn(
                      "px-2.5 py-1.5 text-xs font-medium transition-colors",
                      statusFilter === tab.value
                        ? "bg-[#F28C00] text-white"
                        : "bg-white text-slate-600 hover:bg-slate-50 dark:bg-[#16283D] dark:text-[#A5B4C7]"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {(search || categorySlug || statusFilter) && (
                <button
                  type="button"
                  onClick={() => { setSearch(""); setCategorySlug(""); setStatusFilter(""); }}
                  className="text-xs text-[#64748B] underline hover:text-[#F28C00]"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* View toggle */}
              <div className="flex overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={cn("px-3 py-1.5 text-xs transition-colors",
                    viewMode === "grid" ? "bg-[#F28C00] text-white" : "bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300"
                  )}
                  title="Category grid view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={cn("px-3 py-1.5 text-xs transition-colors",
                    viewMode === "list" ? "bg-[#F28C00] text-white" : "bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300"
                  )}
                  title="List view"
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
              <Button variant="outline" onClick={loadData}>
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button variant="outline" onClick={exportCsv}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
              <Button onClick={() => setShowAdd((s) => !s)}>
                <Plus className="h-4 w-4" /> Add Item
              </Button>
            </div>
          </div>
        </Card>

        {/* ── Add form ── */}
        <AnimatePresence>
          {showAdd && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
            >
              <Card className="p-5">
                <h2 className="mb-4 text-sm font-semibold text-[#172033] dark:text-white">
                  Register New Inventory Item
                </h2>
                {formError && (
                  <div className="mb-3 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-[#DC2626]">
                    <AlertTriangle className="h-4 w-4" /> {formError}
                  </div>
                )}
                <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    { label: "Item Name *",    key: "name",          placeholder: "e.g. Dell 22-inch Monitor" },
                    { label: "Brand *",        key: "brand",         placeholder: "e.g. Dell, HP, Jabra" },
                    { label: "Model *",        key: "model",         placeholder: "e.g. P2219H" },
                    { label: "Storage Shelf",  key: "storageShelf",  placeholder: "Rack A / Shelf 2" },
                    { label: "Specification",  key: "specification", placeholder: "Core i5, 16GB RAM..." },
                    { label: "Serial Number",  key: "serialNumber",  placeholder: "Optional" },
                  ].map(({ label, key, placeholder }) => (
                    <div key={key}>
                      <label className="mb-1 block text-xs font-medium">{label}</label>
                      <Input
                        required={label.includes("*")}
                        value={form[key as keyof typeof form]}
                        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                        placeholder={placeholder}
                      />
                    </div>
                  ))}
                  <div>
                    <label className="mb-1 block text-xs font-medium">Category *</label>
                    <Select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Initial Quantity *</label>
                    <Input type="number" min={0} required value={form.totalQty}
                      onChange={(e) => setForm({ ...form, totalQty: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Unit Price</label>
                    <Input type="number" step="0.01" min={0} value={form.purchasePrice}
                      onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
                  </div>
                  <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
                    <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Item"}</Button>
                    <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
                  </div>
                </form>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── GRID VIEW — Category cards ── */}
        {viewMode === "grid" && (
          <div>
            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="animate-skeleton h-64 rounded-xl" />
                ))}
              </div>
            ) : categoryStats.length === 0 ? (
              <Card className="p-12 text-center">
                <Boxes className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                <p className="text-sm font-medium text-[#172033] dark:text-white">No inventory data yet</p>
                <p className="mt-1 text-xs text-[#64748B]">Add inventory items or run the database seed to get started.</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {categoryStats.map((stat) => (
                  <CategoryCard key={stat.id} stat={stat} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── LIST VIEW — Table ── */}
        {viewMode === "list" && (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                  <tr>
                    <th className="px-4 py-3">Item ID</th>
                    <th className="px-4 py-3">Item Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Brand / Model</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Available</th>
                    <th className="px-4 py-3 text-right">Assigned</th>
                    <th className="px-4 py-3 text-right">Faulty</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr><td colSpan={10} className="px-4 py-8 text-center text-[#64748B]">Loading inventory...</td></tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-10 text-center text-[#64748B]">
                        <Boxes className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                        No inventory items found matching your criteria.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="px-4 py-3 font-mono font-medium text-[#2563EB]">{item.itemCode}</td>
                        <td className="px-4 py-3 font-medium text-[#172033] dark:text-white">
                          <div className="flex items-center gap-2">
                            <span className="shrink-0">{getCategoryIcon(item.category.slug, 24)}</span>
                            <span className="truncate max-w-[180px]">{item.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">{item.category.name}</td>
                        <td className="px-4 py-3 text-[#64748B]">{item.brand} {item.model}</td>
                        <td className="px-4 py-3 text-right font-medium">{item.totalQty.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[#16A34A]">{item.availableQty.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right text-[#2563EB]">{item.assignedQty.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right text-[#DC2626]">{item.faultyQty}</td>
                        <td className="px-4 py-3">
                          <Badge tone={item.status === "OUT_OF_STOCK" ? "danger" : item.status === "LOW_STOCK" ? "warning" : "success"}>
                            {item.status.replace(/_/g, " ")}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <RowActions
                            item={item}
                            onEdit={(it) => {
                              setEditingItem(it);
                              setEditForm({
                                name: it.name,
                                categoryId: it.category.id,
                                brand: it.brand,
                                model: it.model,
                                totalQty: String(it.totalQty),
                                condition: it.condition,
                              });
                            }}
                            onMoveToFaulty={(it) => {
                              setFaultyError(null);
                              setFaultyItem(it);
                              setFaultyForm({
                                faultyQty: "1",
                                problemDescription: "",
                                faultCategory: "Hardware Failure",
                                priority: "MEDIUM",
                                reportedDate: new Date().toISOString().split("T")[0],
                                notes: "",
                              });
                            }}
                            onRefresh={loadData}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-[#64748B] dark:border-slate-800">
                <span>{pagination.total} total items</span>
                <div className="flex gap-2">
                  <Button variant="outline" disabled={pagination.page <= 1}>← Prev</Button>
                  <span className="px-2 py-1.5">Page {pagination.page} of {pagination.totalPages}</span>
                  <Button variant="outline" disabled={pagination.page >= pagination.totalPages}>Next →</Button>
                </div>
              </div>
            )}
          </Card>
        )}

        {viewMode === "list" && trackedAssets.length > 0 && (
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Tracked Physical Assets in Category ({trackedAssets.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                  <tr>
                    <th className="px-4 py-2.5">Asset Code</th>
                    <th className="px-4 py-2.5">Asset Name</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Brand / Model</th>
                    <th className="px-4 py-2.5">Station</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {trackedAssets.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#F28C00]">
                        <Link href={`/assets/${a.id}`} className="hover:underline">{a.assetCode}</Link>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#172033] dark:text-white">{a.name}</td>
                      <td className="px-4 py-2.5">{a.category.name}</td>
                      <td className="px-4 py-2.5 text-[#64748B]">{a.brand} {a.model}</td>
                      <td className="px-4 py-2.5">{a.stationNumber || "Backup Stock"}</td>
                      <td className="px-4 py-2.5">
                        <Badge tone={a.status === "FAULTY" ? "danger" : a.status === "IN_USE" ? "blue" : "success"}>
                          {a.status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* ── Edit Inventory Modal ── */}
        {editingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <Card className="w-full max-w-md p-5">
              <h3 className="mb-3 text-sm font-bold text-[#172033] dark:text-white">
                Edit {editingItem.itemCode}
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSaving(true);
                  try {
                    const res = await fetch(`/api/inventory/${editingItem.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        name: editForm.name,
                        categoryId: editForm.categoryId,
                        brand: editForm.brand,
                        model: editForm.model,
                        totalQty: Number(editForm.totalQty),
                        condition: editForm.condition,
                      }),
                    });
                    if (res.ok) {
                      setEditingItem(null);
                      await loadData();
                    }
                  } finally {
                    setSaving(false);
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block text-xs font-medium">Item Name</label>
                  <Input
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Category</label>
                  <Select
                    required
                    value={editForm.categoryId}
                    onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Brand</label>
                    <Input
                      required
                      value={editForm.brand}
                      onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Model</label>
                    <Input
                      required
                      value={editForm.model}
                      onChange={(e) => setEditForm({ ...editForm, model: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Total Quantity</label>
                    <Input
                      type="number"
                      min={0}
                      required
                      value={editForm.totalQty}
                      onChange={(e) => setEditForm({ ...editForm, totalQty: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Condition</label>
                    <Select
                      value={editForm.condition}
                      onChange={(e) => setEditForm({ ...editForm, condition: e.target.value })}
                    >
                      {["NEW", "GOOD", "FAIR", "FAULTY", "DAMAGED", "RETIRED"].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setEditingItem(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* ── Toast Notification ── */}
        {toastMsg && (
          <div className="fixed right-4 top-20 z-[200] rounded-xl bg-[#16A34A] px-4 py-3 text-xs font-medium text-white shadow-xl">
            {toastMsg}
          </div>
        )}

        {/* ── Move Bulk Inventory to Faulty Modal ── */}
        {faultyItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <Card className="w-full max-w-md p-5">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                Move Equipment to Faulty
              </h3>
              <p className="mb-3 text-xs text-[#64748B]">
                Are you sure you want to mark units of <strong>{faultyItem.name}</strong> ({faultyItem.itemCode}) as faulty?
              </p>
              {faultyError && (
                <div className="mb-3 rounded-lg bg-red-50 p-2.5 text-xs text-[#DC2626]">
                  {faultyError}
                </div>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setFaultyError(null);
                  setSaving(true);
                  try {
                    const res = await fetch(`/api/inventory/${faultyItem.id}/move-to-faulty`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        faultyQty: Number(faultyForm.faultyQty),
                        problemDescription: faultyForm.problemDescription,
                        faultCategory: faultyForm.faultCategory,
                        priority: faultyForm.priority,
                        reportedDate: faultyForm.reportedDate,
                        notes: faultyForm.notes || null,
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setFaultyError(data.error || "Failed to move to faulty");
                      return;
                    }
                    setFaultyItem(null);
                    setToastMsg("Equipment successfully moved to Faulty Equipment.");
                    setTimeout(() => setToastMsg(null), 3500);
                    await loadData();
                  } finally {
                    setSaving(false);
                  }
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Faulty Quantity * (max {faultyItem.availableQty})
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={faultyItem.availableQty}
                      required
                      value={faultyForm.faultyQty}
                      onChange={(e) => setFaultyForm({ ...faultyForm, faultyQty: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Fault Category *</label>
                    <Select
                      value={faultyForm.faultCategory}
                      onChange={(e) => setFaultyForm({ ...faultyForm, faultCategory: e.target.value })}
                    >
                      <option value="Hardware Failure">Hardware Failure</option>
                      <option value="Physical Damage">Physical Damage</option>
                      <option value="Power / Battery Issue">Power / Battery Issue</option>
                      <option value="Display / Screen Issue">Display / Screen Issue</option>
                      <option value="Connectivity / Network">Connectivity / Network</option>
                      <option value="Other">Other</option>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Fault Description *</label>
                  <Input
                    required
                    placeholder="Describe the fault..."
                    value={faultyForm.problemDescription}
                    onChange={(e) => setFaultyForm({ ...faultyForm, problemDescription: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Priority</label>
                    <Select
                      value={faultyForm.priority}
                      onChange={(e) => setFaultyForm({ ...faultyForm, priority: e.target.value })}
                    >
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
                      value={faultyForm.reportedDate}
                      onChange={(e) => setFaultyForm({ ...faultyForm, reportedDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Reported By</label>
                    <Input readOnly value={user.fullName} className="bg-slate-50" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Additional Notes</label>
                  <Input
                    placeholder="Optional notes..."
                    value={faultyForm.notes}
                    onChange={(e) => setFaultyForm({ ...faultyForm, notes: e.target.value })}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setFaultyItem(null)} disabled={saving}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving} className="bg-amber-600 text-white hover:bg-amber-700">
                    {saving ? "Moving..." : "Confirm Move to Faulty"}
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

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading inventory...</div>}>
      <InventoryContent />
    </Suspense>
  );
}
