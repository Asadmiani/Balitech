"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRightLeft, CheckCircle2, Loader2, X } from "lucide-react";
import { Button, Card, Select } from "@/components/ui/primitives";

interface StationAlertRow {
  id: string;
  stationNumber: string;
  previousAssetCode: string | null;
  reason: string | null;
  createdAt: string;
}

interface BackupAssetOption {
  id: string;
  assetCode: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string | null;
}

export function StationAlertBanner({
  refreshKey = 0,
  onAssigned,
}: {
  refreshKey?: number;
  onAssigned?: () => void;
}) {
  const [alerts, setAlerts] = useState<StationAlertRow[]>([]);
  const [backupAssets, setBackupAssets] = useState<BackupAssetOption[]>([]);
  const [assigningAlert, setAssigningAlert] = useState<StationAlertRow | null>(null);
  const [selectedBackupId, setSelectedBackupId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetch("/api/station-alerts");
      if (!res.ok) return;
      const data = await res.json();
      setAlerts(data.alerts || []);
      const backups: BackupAssetOption[] = data.backupAssets || [];
      setBackupAssets(backups);
      if (backups.length > 0) {
        setSelectedBackupId((prev) =>
          backups.some((b) => b.id === prev) ? prev : backups[0].id
        );
      } else {
        setSelectedBackupId("");
      }
    } catch {
      // Ignore transient polling errors
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts, refreshKey]);

  async function handleAssignBackup(e: React.FormEvent) {
    e.preventDefault();
    if (!assigningAlert || !selectedBackupId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/assets/${selectedBackupId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: "IN_USE",
          stationNumber: assigningAlert.stationNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to assign backup unit");
        return;
      }
      setSuccessMsg(
        `Assigned ${data.asset?.assetCode || "backup unit"} to ${assigningAlert.stationNumber}.`
      );
      setAssigningAlert(null);
      await loadAlerts();
      onAssigned?.();
      setTimeout(() => setSuccessMsg(null), 3500);
    } finally {
      setSubmitting(false);
    }
  }

  if (alerts.length === 0 && !successMsg) return null;

  return (
    <div className="space-y-2.5">
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/60 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {alerts.map((alert) => (
        <div
          key={alert.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs shadow-xs dark:border-amber-700/50 dark:bg-amber-950/40"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F28C00]" />
            <div>
              <p className="font-semibold text-amber-950 dark:text-amber-200">
                Alert: Station {alert.stationNumber} currently has no active PC assigned.
              </p>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                {alert.previousAssetCode ? `Previous unit: ${alert.previousAssetCode}` : "Vacancy detected"}
                {alert.reason ? ` — ${alert.reason}` : ""}
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => {
              setError(null);
              setAssigningAlert(alert);
            }}
            className="bg-[#F28C00] text-white hover:bg-[#E97800]"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Assign from Backup
          </Button>
        </div>
      ))}

      {assigningAlert && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <Card className="w-full max-w-md p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#172033] dark:text-[#F1F5F9]">
                  Assign Backup Unit to {assigningAlert.stationNumber}
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#A5B4C7]">
                  Select a ready-to-deploy backup unit to resolve this station alert.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigningAlert(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#16283D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded-lg bg-red-50 p-2.5 text-xs text-[#DC2626]">
                {error}
              </div>
            )}

            {backupAssets.length === 0 ? (
              <div className="space-y-3 py-2 text-xs text-[#64748B] dark:text-[#A5B4C7]">
                <p>No backup units are currently available in Backup Assets.</p>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setAssigningAlert(null)}>
                    Close
                  </Button>
                  <Link
                    href="/backup"
                    className="inline-flex items-center rounded-lg bg-[#F28C00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E97800]"
                  >
                    Go to Backup Assets
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAssignBackup} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Select Backup Asset *
                  </label>
                  <Select
                    required
                    value={selectedBackupId}
                    onChange={(e) => setSelectedBackupId(e.target.value)}
                  >
                    {backupAssets.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.assetCode} — {b.name} ({b.brand} {b.model})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAssigningAlert(null)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="bg-[#F28C00] text-white hover:bg-[#E97800]"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Deploying...
                      </>
                    ) : (
                      "Deploy to Station"
                    )}
                  </Button>
                </div>
              </form>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
