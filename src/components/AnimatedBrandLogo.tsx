"use client";

/**
 * AnimatedBrandLogo — Official BALITECH animated brand component.
 *
 * Variants:
 *   "expanded"  → Full logo, sidebar top-left (default)
 *   "collapsed" → Compact BT icon, collapsed sidebar
 *   "login"     → Large hero logo, login page
 *   "document"  → Static logo, PDF / print headers
 *
 * Animation sequence (5 steps, skipped on prefers-reduced-motion):
 *   1. Fade-in + scale 96% → 100% entrance
 *   2. Circular swoosh silver-white light sweep
 *   3. Subtle orange highlight across BALI text
 *   4. White shimmer across TECH text
 *   5. Resting: gentle ambient glow loop
 */

import React, { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { BalitechLogoSVG, BalitechLogoCompact } from "@/components/BalitechLogoSVG";

export type BrandLogoVariant = "expanded" | "collapsed" | "login" | "document";

interface AnimatedBrandLogoProps {
  variant?: BrandLogoVariant;
  className?: string;
  /** Override logo width in px. Defaults per variant. */
  logoWidth?: number;
}

export function AnimatedBrandLogo({
  variant = "expanded",
  className,
  logoWidth,
}: AnimatedBrandLogoProps) {
  const reduced = useReducedMotion();
  const uid = useId().replace(/:/g, "");

  /* ── variant sizing ───────────────────────────────────────────────── */
  const resolvedWidth =
    logoWidth ??
    (variant === "login" ? 210 : variant === "collapsed" ? 36 : 160);

  /* ── document variant — purely static, no animation wrapper ─────── */
  if (variant === "document") {
    return (
      <div className={cn("inline-flex items-center", className)}>
        <BalitechLogoSVG width={130} idSuffix={`${uid}-doc`} />
      </div>
    );
  }

  /* ── collapsed sidebar icon ─────────────────────────────────────── */
  if (variant === "collapsed") {
    return (
      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className={cn(
          "group relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0B1F3A] shadow-lg transition-all duration-300 hover:border-[#F28C00]/30 hover:brightness-110 hover:shadow-[0_0_16px_rgba(242,140,0,0.25)]",
          className
        )}
        title="BALITECH"
      >
        {/* Ambient glow loop */}
        {!reduced && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-xl"
            animate={{ opacity: [0.2, 0.5, 0.2] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            style={{
              background:
                "radial-gradient(circle at 50% 50%, rgba(242,140,0,0.12), transparent 70%)",
            }}
          />
        )}

        {/* Swoosh orbit accent */}
        {!reduced && (
          <span
            aria-hidden="true"
            className="animate-balitech-orbit pointer-events-none absolute inset-0.5 rounded-lg border border-transparent border-t-[#DCE2EA]/50 border-r-[#F28C00]/30"
          />
        )}

        <BalitechLogoCompact size={28} idSuffix={`${uid}-col`} />
      </motion.div>
    );
  }

  /* ── login & expanded variants ──────────────────────────────────── */
  const isLogin = variant === "login";

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "group relative inline-flex items-center justify-center overflow-hidden rounded-2xl border transition-all duration-300",
        isLogin
          ? "border-white/10 bg-[#06152B]/80 px-6 py-4 shadow-2xl hover:border-[#F28C00]/20 hover:shadow-[0_0_40px_rgba(242,140,0,0.15)]"
          : "border-white/8 bg-[#0B1F3A]/90 px-3 py-2 shadow-lg hover:border-[#F28C00]/20 hover:brightness-110 hover:shadow-[0_0_20px_rgba(242,140,0,0.18)]",
        className
      )}
    >
      {/* ── Step 2: Swoosh silver light sweep ── */}
      {!reduced && (
        <motion.span
          aria-hidden="true"
          className="animate-balitech-swoosh-light pointer-events-none absolute left-0 top-0 h-full w-8 rounded-full"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(220,226,234,0.25), transparent)",
          }}
        />
      )}

      {/* ── Step 3: BALI orange highlight ── */}
      {!reduced && (
        <motion.span
          aria-hidden="true"
          className="animate-balitech-orange-sheen pointer-events-none absolute left-0 top-0 h-full w-10"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(242,140,0,0.18), transparent)",
          }}
        />
      )}

      {/* ── Step 4: TECH white shimmer ── */}
      {!reduced && (
        <motion.span
          aria-hidden="true"
          className="animate-balitech-shimmer pointer-events-none absolute inset-y-0 left-0 z-20 w-1/3"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(255,255,255,0.14), transparent)",
          }}
        />
      )}

      {/* ── Step 5: Resting ambient glow ── */}
      {!reduced && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl"
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          style={{
            background:
              "radial-gradient(ellipse at 50% 100%, rgba(242,140,0,0.1), transparent 70%)",
          }}
        />
      )}

      {/* ── The actual logo SVG ── */}
      <BalitechLogoSVG
        width={resolvedWidth}
        idSuffix={`${uid}-${variant}`}
        className="relative z-10 select-none"
      />

      {/* Orange underline accent for expanded sidebar */}
      {!isLogin && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-[#F28C00]/40 to-transparent"
        />
      )}
    </motion.div>
  );
}
