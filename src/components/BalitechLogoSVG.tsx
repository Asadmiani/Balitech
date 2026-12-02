/**
 * BALITECH Official Logo — Inline SVG Component
 *
 * Faithfully reproduces the BALITECH brand identity:
 *  - "BALI"  → Primary Orange #F28C00
 *  - "TECH"  → Pure White    #FFFFFF
 *  - Circular swoosh → Silver-white #DCE2EA with gradient
 *  - Decorative orange dots/accents above lettering
 *
 * This component is the single authoritative logo source.
 * Never recolored, never distorted, never replaced with text.
 */

import React from "react";

interface BalitechLogoSVGProps {
  /** Width in pixels. Height scales proportionally (viewBox 220×72). */
  width?: number;
  className?: string;
  /** Unique ID suffix to avoid SVG gradient ID collisions on the same page */
  idSuffix?: string;
}

export function BalitechLogoSVG({
  width = 180,
  className,
  idSuffix = "a",
}: BalitechLogoSVGProps) {
  const height = Math.round((width / 220) * 72);
  const gId = `blt-g-${idSuffix}`;
  const sId = `blt-s-${idSuffix}`;
  const dId = `blt-d-${idSuffix}`;
  const oId = `blt-o-${idSuffix}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 220 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="BALITECH official logo"
      role="img"
    >
      <defs>
        {/* Swoosh silver gradient */}
        <linearGradient id={gId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="40%" stopColor="#DCE2EA" stopOpacity="1" />
          <stop offset="100%" stopColor="#B0BEC5" stopOpacity="0.7" />
        </linearGradient>
        {/* Swoosh shimmer overlay */}
        <linearGradient id={sId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        {/* Orange dot glow */}
        <radialGradient id={dId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFAA22" />
          <stop offset="100%" stopColor="#F28C00" />
        </radialGradient>
        {/* Outer glow filter */}
        <filter id={oId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* ── CIRCULAR SWOOSH ─────────────────────────────────────────────── */}
      {/* Outer ring arc — left side wraps around lettering */}
      <g filter={`url(#${oId})`}>
        {/* Full outer circle outline — silver white */}
        <circle
          cx="36"
          cy="36"
          r="33"
          stroke={`url(#${gId})`}
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
          strokeDasharray="160 48"
          strokeDashoffset="0"
        />
        {/* Inner arc — slightly inset, thinner */}
        <circle
          cx="36"
          cy="36"
          r="29"
          stroke="#DCE2EA"
          strokeWidth="1"
          fill="none"
          strokeOpacity="0.5"
          strokeDasharray="130 55"
          strokeDashoffset="0"
        />
        {/* Swoosh shimmer overlay */}
        <circle
          cx="36"
          cy="36"
          r="33"
          stroke={`url(#${sId})`}
          strokeWidth="2.2"
          fill="none"
          strokeDasharray="80 128"
          strokeDashoffset="-40"
        />
      </g>

      {/* ── DECORATIVE ORANGE ELEMENTS (top accents) ─────────────────────── */}
      {/* Primary accent dot — top center above BALI */}
      <circle cx="36" cy="4" r="3.5" fill={`url(#${dId})`} />
      {/* Secondary smaller dot — slightly offset right */}
      <circle cx="44" cy="6" r="2" fill="#F28C00" fillOpacity="0.75" />
      {/* Tertiary tiny dot */}
      <circle cx="29" cy="6.5" r="1.4" fill="#F28C00" fillOpacity="0.55" />
      {/* Arc accent line above text */}
      <path
        d="M 20 10 Q 36 3 52 10"
        stroke="#F28C00"
        strokeWidth="1.2"
        fill="none"
        strokeOpacity="0.6"
        strokeLinecap="round"
      />

      {/* ── "BALI" — PRIMARY ORANGE ──────────────────────────────────────── */}
      <text
        x="12"
        y="52"
        fontFamily="'Inter', 'Arial Black', 'Arial', sans-serif"
        fontWeight="800"
        fontSize="34"
        letterSpacing="-0.5"
        fill="#F28C00"
      >
        BALI
      </text>

      {/* Orange dot on the "I" — decorative brand element */}
      <circle cx="80" cy="17" r="3.2" fill="#F28C00" />

      {/* ── "TECH" — PURE WHITE ───────────────────────────────────────────── */}
      <text
        x="90"
        y="52"
        fontFamily="'Inter', 'Arial Black', 'Arial', sans-serif"
        fontWeight="800"
        fontSize="34"
        letterSpacing="-0.5"
        fill="#FFFFFF"
      >
        TECH
      </text>

      {/* ── Tagline / underline accent ────────────────────────────────────── */}
      <line
        x1="12"
        y1="58"
        x2="210"
        y2="58"
        stroke="#F28C00"
        strokeWidth="1"
        strokeOpacity="0.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Compact "BT" icon for collapsed sidebar — preserves brand colors */
export function BalitechLogoCompact({
  size = 36,
  className,
  idSuffix = "c",
}: {
  size?: number;
  className?: string;
  idSuffix?: string;
}) {
  const dId = `blt-cd-${idSuffix}`;
  const gId = `blt-cg-${idSuffix}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="BALITECH compact logo"
      role="img"
    >
      <defs>
        <linearGradient id={gId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#DCE2EA" stopOpacity="0.7" />
        </linearGradient>
        <radialGradient id={dId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFAA22" />
          <stop offset="100%" stopColor="#F28C00" />
        </radialGradient>
      </defs>

      {/* Circular swoosh ring */}
      <circle
        cx="18"
        cy="18"
        r="16"
        stroke={`url(#${gId})`}
        strokeWidth="1.8"
        fill="none"
        strokeDasharray="72 28"
        strokeLinecap="round"
      />

      {/* Orange accent dot top */}
      <circle cx="18" cy="3" r="2" fill={`url(#${dId})`} />

      {/* "B" in orange */}
      <text
        x="4"
        y="25"
        fontFamily="'Inter', 'Arial Black', 'Arial', sans-serif"
        fontWeight="800"
        fontSize="17"
        fill="#F28C00"
      >
        B
      </text>

      {/* "T" in white */}
      <text
        x="17"
        y="25"
        fontFamily="'Inter', 'Arial Black', 'Arial', sans-serif"
        fontWeight="800"
        fontSize="17"
        fill="#FFFFFF"
      >
        T
      </text>
    </svg>
  );
}
