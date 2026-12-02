"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldCheck, User, Loader2, AlertCircle } from "lucide-react";
import { AnimatedBrandLogo } from "@/components/AnimatedBrandLogo";
import { Button, Input } from "@/components/ui/primitives";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError("Please enter your username/email and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          rememberMe,
          ...(mfaRequired && totpCode ? { totpCode: totpCode.trim() } : {}),
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await res.json() : null;
      if (!res.ok) {
        setError(
          data?.error ||
            `Authentication server error (HTTP ${res.status}). Ensure PostgreSQL is running and .env is configured.`
        );
        return;
      }

      if (data?.mfaRequired) {
        setMfaRequired(true);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while connecting to authentication server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#06152B]/85 via-[#0B1F3A]/80 to-[#06152B]/85 px-4 py-12">
      {/* Subtle Ambient Glow — BALITECH Orange & Navy */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#F28C00]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#2563EB]/15 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <AnimatedBrandLogo variant="login" className="mb-4" />
          <h1 className="text-xl font-semibold tracking-tight text-white">
            IT Inventory & Asset Management
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Enterprise Operations Portal
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white p-7 shadow-2xl dark:bg-[#0B1F3A]">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#172033] dark:text-slate-200">
                Username or Email
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="superadmin or name@balitech.local"
                  className="pl-9"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#172033] dark:text-slate-200">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="pl-9 pr-10"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mfaRequired && (
              <div className="space-y-1.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3">
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#172033]">
                  <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                  TOTP Authenticator Code
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit code"
                  autoFocus
                />
              </div>
            )}

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-[#64748B] dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#2563EB]"
                />
                Remember me (7 days)
              </label>
              <button
                type="button"
                onClick={() => setShowForgotInfo((s) => !s)}
                className="font-medium text-[#2563EB] hover:underline"
              >
                Forgot password?
              </button>
            </div>

            {showForgotInfo && (
              <div className="rounded-lg bg-slate-100 p-3 text-xs text-[#64748B]">
                Password resets are managed by BALITECH IT Super Administrators. Contact your IT
                Administrator to reset your account credentials.
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full bg-[#F28C00] text-white hover:bg-[#E97800] focus-visible:ring-[#F28C00]"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : mfaRequired ? (
                "Verify & Sign In"
              ) : (
                "Sign In"
              )}
            </Button>
          </form>
        </div>

        <footer className="mt-6 text-center text-xs text-slate-400">
          <p className="font-medium text-slate-300">BALITECH IT Management System</p>
          <p className="mt-0.5">Authorized Personnel Only.</p>
        </footer>
      </div>
    </div>
  );
}
