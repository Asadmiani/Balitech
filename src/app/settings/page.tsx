"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Settings } from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Button, Card, Input, Select } from "@/components/ui/primitives";

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [currency, setCurrency] = useState("USD");
  const [timezone, setTimezone] = useState("UTC");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const meRes = await fetch("/api/auth/me");
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    const setRes = await fetch("/api/settings");
    if (setRes.ok) {
      const d = await setRes.json();
      for (const s of d.settings || []) {
        if (s.key === "currency") setCurrency(s.value);
        if (s.key === "timezone") setTimezone(s.value);
      }
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency, timezone }),
    });
    if (res.ok) setMessage("System settings saved.");
  }

  async function initMfa() {
    const res = await fetch("/api/auth/mfa/setup", { method: "POST" });
    if (res.ok) {
      const d = await res.json();
      setQrDataUrl(d.qrDataUrl);
    }
  }

  async function verifyMfa(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/mfa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: totpCode }),
    });
    if (res.ok) {
      setMessage("TOTP MFA successfully enabled on your account.");
      setQrDataUrl(null);
      setTotpCode("");
    }
  }

  if (!user) return null;

  return (
    <AppShell user={user} pageTitle="System Settings" breadcrumb={["BALITECH IT", "Settings"]}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <Settings className="h-4 w-4 text-[#2563EB]" />
            Organization Preferences
          </h2>
          {message && (
            <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-[#16A34A]">
              {message}
            </div>
          )}
          <form onSubmit={saveSettings} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Currency</label>
              <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="IDR">IDR (Rp)</option>
                <option value="PKR">PKR (₨)</option>
                <option value="AED">AED</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Timezone</label>
              <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
            </div>
            <Button type="submit">Save Configuration</Button>
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
            Multi-Factor Authentication (TOTP)
          </h2>
          <p className="mb-4 text-xs text-[#64748B]">
            Protect administrator and IT staff accounts with an authenticator app (Google Authenticator, Authy, 1Password).
          </p>
          {!qrDataUrl ? (
            <Button variant="secondary" onClick={initMfa}>
              Configure / Reset TOTP MFA
            </Button>
          ) : (
            <form onSubmit={verifyMfa} className="space-y-3">
              <img src={qrDataUrl} alt="TOTP QR Code" className="h-40 w-40 rounded border p-2 bg-white" />
              <Input
                required
                maxLength={6}
                placeholder="Enter 6-digit code to activate"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
              />
              <Button type="submit">Verify & Enable MFA</Button>
            </form>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
