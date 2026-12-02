"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck, Search, Rocket, AlertTriangle, Loader2, X, Plus,
} from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { StationAlertBanner } from "@/components/StationAlertBanner";

interface BackupAssetRow {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string | null;
  processor: string | null;
  ram: string | null;
  storage: string | null;
  previousStationNumber: string | null;
  condition: string;
  category: { name: string };
}

interface EmptyStationOption {
  id: string;
  stationNumber: string;
  previousAssetCode: string | null;
}

export default function BackupAssetsPage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [assets, setAssets] = useState<BackupAssetRow[]>([]);
  const [emptyStations, setEmptyStations] = useState<EmptyStationOption[]>([]);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [alertRefreshKey, setAlertRefreshKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Deploy mini-modal
  const [deployAsset, setDeployAsset] = useState<BackupAssetRow | null>(null);
  const [selectedStation, setSelectedStation] = useState("");
  const [customStation, setCustomStation] = useState("");
  const [deployError, setDeployError] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);

  const load = useCallback(async () => {
    const [meRes, assetRes, alertRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch(`/api/assets?status=BACKUP&search=${encodeURIComponent(search)}`),
      fetch("/api/station-alerts"),
    ]);
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    if (assetRes.ok) {
      setAssets((await assetRes.json()).assets || []);
    }
    if (alertRes.ok) {
      const ad = await alertRes.json();
      setEmptyStations(ad.alerts || []);
    }
  }, [search, router]);

  useEffect(() => {
    load();
  }, [load]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function openDeployModal(asset: BackupAssetRow) {
    setDeployError(null);
    setDeployAsset(asset);
    if (emptyStations.length > 0) {
      setSelectedStation(emptyStations[0].stationNumber);
      setCustomStation("");
    } else {
      setSelectedStation("__custom__");
      setCustomStation(asset.previousStationNumber || "");
    }
  }

  async function handleDeploy(e: React.FormEvent) {
    e.preventDefault();
    if (!deployAsset) return;
    const targetStation =
      selectedStation === "__custom__" ? customStation.trim() : selectedStation;
    if (!targetStation) {
      setDeployError("Please select or enter a Station Number.");
      return;
    }

    setDeploying(true);
    setDeployError(null);
    try {
      const res = await fetch(`/api/assets/${deployAsset.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "IN_USE",
          stationNumber: targetStation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeployError(data.error || "Deployment failed");
        return;
      }
      setAssets((prev) => prev.filter((x) => x.id !== deployAsset.id));
      notify(`${deployAsset.assetCode} deployed to ${targetStation} (In Use).`);
      setDeployAsset(null);
      setAlertRefreshKey((k) => k + 1);
      await load();
    } finally {
      setDeploying(false);
    }
  }

  async function handleMarkFaulty(asset: BackupAssetRow) {
    setBusyId(asset.id);
    setAssets((prev) => prev.filter((x) => x.id !== asset.id));
    try {
      const res = await fetch(`/api/assets/${asset.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "FAULTY",
          faultReason: "Marked faulty from Backup inventory",
        }),
      });
      if (res.ok) {
        notify(`${asset.assetCode} moved to Faulty Equipment.`);
        setAlertRefreshKey((k) => k + 1);
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle="Backup Assets (Ready to Deploy)"
      breadcrumb={["BALITECH IT", "Backup Assets"]}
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
                placeholder="Search backup asset, serial..."
                className="w-72 pl-8"
              />
            </div>
            <Badge tone="success">{assets.length} Ready in Backup</Badge>
          </div>
          <Link
            href="/assets"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F28C00] px-3 py-2 text-xs font-semibold text-white hover:bg-[#E97800]"
          >
            <Plus className="h-3.5 w-3.5" />
            Register New Asset
          </Link>
        </Card>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                <tr>
                  <th className="px-4 py-3">Asset ID</th>
                  <th className="px-4 py-3">Name &amp; Specs</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Serial Number</th>
                  <th className="px-4 py-3">Condition</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                {assets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#64748B]">
                      <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      No spare assets currently in Backup.
                    </td>
                  </tr>
                ) : (
                  assets.map((a) => {
                    const specs = [a.processor, a.ram, a.storage].filter(Boolean).join(" • ");
                    const isBusy = busyId === a.id;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-[#16283D]/50">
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
                        <td className="px-4 py-3">{a.condition}</td>
                        <td className="px-4 py-3">
                          <Badge tone="success">BACKUP</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => openDeployModal(a)}
                              className="bg-[#F28C00] text-white hover:bg-[#E97800]"
                            >
                              <Rocket className="h-3.5 w-3.5" />
                              Deploy / Activate
                            </Button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMarkFaulty(a)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#DC2626] transition-colors hover:bg-red-100 disabled:opacity-50 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <AlertTriangle className="h-3 w-3" />
                              )}
                              Mark Faulty
                            </button>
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

        {/* Deploy / Activate Mini-Modal */}
        {deployAsset && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <Card className="w-full max-w-md p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#172033] dark:text-[#F1F5F9]">
                    Deploy {deployAsset.assetCode} to Station
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#A5B4C7]">
                    {deployAsset.name} ({deployAsset.brand} {deployAsset.model})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeployAsset(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#16283D]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {deployError && (
                <div className="mb-3 rounded-lg bg-red-50 p-2.5 text-xs text-[#DC2626]">
                  {deployError}
                </div>
              )}

              <form onSubmit={handleDeploy} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Target Station Number *
                  </label>
                  <Select
                    value={selectedStation}
                    onChange={(e) => setSelectedStation(e.target.value)}
                  >
                    {emptyStations.map((st) => (
                      <option key={st.id} value={st.stationNumber}>
                        ⚠ {st.stationNumber} (Empty Station Alert)
                      </option>
                    ))}
                    <option value="__custom__">Enter custom Station Number...</option>
                  </Select>
                </div>

                {selectedStation === "__custom__" && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Station Number *
                    </label>
                    <Input
                      required
                      value={customStation}
                      onChange={(e) => setCustomStation(e.target.value)}
                      placeholder="e.g. Station-01 or ST-14"
                      autoFocus
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeployAsset(null)}
                    disabled={deploying}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={deploying}
                    className="bg-[#F28C00] text-white hover:bg-[#E97800]"
                  >
                    {deploying ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Deploying...
                      </>
                    ) : (
                      "Confirm Deploy"
                    )}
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
