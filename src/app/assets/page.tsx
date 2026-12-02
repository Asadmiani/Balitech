"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus, Search, Laptop, QrCode, MoreVertical, Pencil,
  Trash2, AlertTriangle, ArchiveRestore, Loader2,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { StationAlertBanner } from "@/components/StationAlertBanner";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

interface AssetRow {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string | null;
  processor: string | null;
  ram: string | null;
  storage: string | null;
  status: string;
  condition: string;
  stationNumber: string | null;
  assignedToName: string | null;
  category: { name: string };
}

export default function AssetsPage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [categories, setCategories] = useState<{ id: string; slug: string; name: string }[]>([]);
  const [search, setSearch] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [alertRefreshKey, setAlertRefreshKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    categoryId: "",
    brand: "",
    model: "",
    stationNumber: "",
    serialNumber: "",
    processor: "",
    ram: "",
    storage: "",
    operatingSystem: "",
    hostname: "",
    macAddress: "",
  });

  const load = useCallback(async () => {
    const [meRes, catRes, assetRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/categories"),
      fetch(`/api/assets?status=IN_USE&search=${encodeURIComponent(search)}${categorySlug ? `&category=${encodeURIComponent(categorySlug)}` : ""}`),
    ]);
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    if (catRes.ok) {
      const cd = await catRes.json();
      setCategories(cd.categories || []);
      if (!form.categoryId && cd.categories?.length) {
        setForm((f) => ({ ...f, categoryId: cd.categories[0].id }));
      }
    }
    if (assetRes.ok) {
      setAssets((await assetRes.json()).assets || []);
    }
  }, [search, categorySlug, router]);

  useEffect(() => {
    load();
  }, [load]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        stationNumber: form.stationNumber.trim() || null,
        serialNumber: form.serialNumber || null,
        processor: form.processor || null,
        ram: form.ram || null,
        storage: form.storage || null,
        operatingSystem: form.operatingSystem || null,
        hostname: form.hostname || null,
        macAddress: form.macAddress || null,
      }),
    });
    if (res.ok) {
      const created = await res.json();
      setShowAdd(false);
      setForm((f) => ({
        ...f,
        name: "",
        brand: "",
        model: "",
        stationNumber: "",
        serialNumber: "",
        processor: "",
        ram: "",
        storage: "",
        operatingSystem: "",
        hostname: "",
        macAddress: "",
      }));
      notify(
        created.asset?.status === "IN_USE"
          ? `Asset ${created.asset.assetCode} deployed to ${created.asset.stationNumber}.`
          : `Asset ${created.asset.assetCode} added to Backup Assets.`
      );
      setAlertRefreshKey((k) => k + 1);
      await load();
    }
  }

  async function handleTransition(asset: AssetRow, targetStatus: "FAULTY" | "BACKUP") {
    setBusyId(asset.id);
    // Optimistically remove from Active (IN_USE) list
    setAssets((prev) => prev.filter((x) => x.id !== asset.id));
    try {
      const res = await fetch(`/api/assets/${asset.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus,
          faultReason:
            targetStatus === "FAULTY"
              ? `Marked faulty from ${asset.stationNumber || "Active"}`
              : undefined,
        }),
      });
      if (!res.ok) {
        await load();
        return;
      }
      setAlertRefreshKey((k) => k + 1);
      notify(
        targetStatus === "FAULTY"
          ? `${asset.assetCode} moved to Faulty. Station ${asset.stationNumber || ""} alert triggered.`
          : `${asset.assetCode} moved to Backup Assets.`
      );
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle="Active Assets (In Use)"
      breadcrumb={["BALITECH IT", "Active Assets"]}
    >
      <div className="space-y-5">
        {toast && (
          <div className="fixed right-4 top-20 z-[200] rounded-xl bg-[#16A34A] px-4 py-3 text-xs font-medium text-white shadow-xl">
            {toast}
          </div>
        )}

        <StationAlertBanner
          refreshKey={alertRefreshKey}
          onAssigned={() => {
            load();
          }}
        />

        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search station, BAL-ASSET, serial..."
                className="w-72 pl-8"
              />
            </div>
            <Select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="w-48"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </Select>
            <Badge tone="blue">{assets.length} Active In Use</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/backup"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#F1F5F9]"
            >
              View Backup Assets
            </Link>
            <Button onClick={() => setShowAdd((s) => !s)} className="bg-[#F28C00] hover:bg-[#E97800]">
              <Plus className="h-4 w-4" />
              Register Asset
            </Button>
          </div>
        </Card>

        {showAdd && (
          <Card className="p-5">
            <h2 className="mb-1 text-sm font-semibold">Register Physical Asset</h2>
            <p className="mb-4 text-xs text-[#64748B] dark:text-[#A5B4C7]">
              Enter a Station Number to deploy immediately (In Use), or leave blank to store in Backup Assets.
            </p>
            <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                required
                placeholder="Asset Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Input
                required
                placeholder="Brand *"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
              <Input
                required
                placeholder="Model *"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
              />
              <Input
                placeholder="Station Number (e.g. Station-01)"
                value={form.stationNumber}
                onChange={(e) => setForm({ ...form, stationNumber: e.target.value })}
              />
              <Input
                placeholder="Serial Number"
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
              />
              <Input
                placeholder="Processor"
                value={form.processor}
                onChange={(e) => setForm({ ...form, processor: e.target.value })}
              />
              <Input
                placeholder="RAM (e.g. 16GB)"
                value={form.ram}
                onChange={(e) => setForm({ ...form, ram: e.target.value })}
              />
              <Input
                placeholder="Storage (e.g. 512GB SSD)"
                value={form.storage}
                onChange={(e) => setForm({ ...form, storage: e.target.value })}
              />
              <Input
                placeholder="Operating System"
                value={form.operatingSystem}
                onChange={(e) => setForm({ ...form, operatingSystem: e.target.value })}
              />
              <Input
                placeholder="Hostname"
                value={form.hostname}
                onChange={(e) => setForm({ ...form, hostname: e.target.value })}
              />
              <div className="flex gap-2">
                <Button type="submit">Save Asset</Button>
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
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
                  <th className="px-4 py-3">Station</th>
                  <th className="px-4 py-3">Asset ID</th>
                  <th className="px-4 py-3">Name &amp; Specs</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Serial Number</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Quick Transitions</th>
                  <th className="px-4 py-3 text-right">Menu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                {assets.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#64748B]">
                      <Laptop className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      No active assets currently In Use. Deploy from{" "}
                      <Link href="/backup" className="font-medium text-[#F28C00] hover:underline">
                        Backup Assets
                      </Link>{" "}
                      or register a new asset with a Station Number.
                    </td>
                  </tr>
                ) : (
                  assets.map((a) => {
                    const specs = [a.processor, a.ram, a.storage].filter(Boolean).join(" • ");
                    const isBusy = busyId === a.id;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-[#16283D]/50">
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-md bg-[#F28C00]/15 px-2.5 py-1 font-mono text-xs font-bold text-[#F28C00]">
                            {a.stationNumber || a.assignedToName || "UNASSIGNED"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono font-medium text-[#2563EB]">
                          <Link href={`/assets/${a.id}`} className="hover:underline">
                            {a.assetCode}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#172033] dark:text-[#F1F5F9]">
                            {a.name}{" "}
                            <span className="font-normal text-[#64748B] dark:text-[#A5B4C7]">
                              ({a.brand} {a.model})
                            </span>
                          </p>
                          {specs && (
                            <p className="text-[11px] text-[#64748B] dark:text-[#A5B4C7]">{specs}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">{a.category.name}</td>
                        <td className="px-4 py-3 font-mono">{a.serialNumber || "—"}</td>
                        <td className="px-4 py-3">
                          <Badge tone="blue">IN USE</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleTransition(a, "FAULTY")}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-[#DC2626] transition-colors hover:bg-red-100 disabled:opacity-50 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <AlertTriangle className="h-3 w-3" />
                              )}
                              Mark Faulty
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleTransition(a, "BACKUP")}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#F1F5F9]"
                            >
                              <ArchiveRestore className="h-3 w-3" />
                              Move to Backup
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs hover:border-[#F28C00]/50 hover:text-[#F28C00] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#F1F5F9]"
                                aria-label="Asset actions"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onSelect={() => router.push(`/assets/${a.id}`)}>
                                <Pencil className="h-3.5 w-3.5 text-[#2563EB]" /> Edit / Details
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={async () => {
                                  if (!confirm(`Are you sure you want to delete "${a.name}" (${a.assetCode})?`)) return;
                                  const res = await fetch(`/api/assets/${a.id}`, { method: "DELETE" });
                                  if (res.ok) await load();
                                }}
                                className="text-[#DC2626] focus:bg-red-50 dark:focus:bg-red-900/20"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => handleTransition(a, "FAULTY")}
                                className="text-amber-700 focus:bg-amber-50 dark:text-amber-400 dark:focus:bg-amber-900/20"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" /> Move to Faulty
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
