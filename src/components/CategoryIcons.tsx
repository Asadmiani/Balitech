"use client";

/**
 * BALITECH Equipment Category Icons & Product Images
 * Uses local studio product photos from /assets/inventory/categories/<slug>.jpg
 * with automatic fallback to crisp inline SVG illustrations.
 */
import React, { useState } from "react";

interface IconProps {
  size?: number;
  className?: string;
}

const iconStyle = {
  display: "inline-block",
};

function Base({ size = 80, children }: { size: number; children: React.ReactNode; bg?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={iconStyle}
    >
      <rect width="80" height="80" rx="12" fill="#FFFFFF" />
      {children}
    </svg>
  );
}

export const CategoryIcons: Record<string, React.FC<IconProps>> = {
  "face-biometric-machine": ({ size = 80 }) => (
    <Base size={size} bg="#FFF5F0">
      {/* Face outline */}
      <ellipse cx="40" cy="36" rx="18" ry="22" stroke="#F28C00" strokeWidth="2.5" fill="#FFF" />
      {/* Eyes */}
      <circle cx="33" cy="32" r="2.5" fill="#F28C00" />
      <circle cx="47" cy="32" r="2.5" fill="#F28C00" />
      {/* Smile */}
      <path d="M33 42 Q40 48 47 42" stroke="#F28C00" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Scan lines */}
      <line x1="12" y1="20" x2="20" y2="20" stroke="#06152B" strokeWidth="2" strokeLinecap="round" />
      <line x1="12" y1="20" x2="12" y2="28" stroke="#06152B" strokeWidth="2" strokeLinecap="round" />
      <line x1="60" y1="20" x2="68" y2="20" stroke="#06152B" strokeWidth="2" strokeLinecap="round" />
      <line x1="68" y1="20" x2="68" y2="28" stroke="#06152B" strokeWidth="2" strokeLinecap="round" />
      <line x1="12" y1="52" x2="20" y2="52" stroke="#06152B" strokeWidth="2" strokeLinecap="round" />
      <line x1="12" y1="52" x2="12" y2="44" stroke="#06152B" strokeWidth="2" strokeLinecap="round" />
      <line x1="60" y1="52" x2="68" y2="52" stroke="#06152B" strokeWidth="2" strokeLinecap="round" />
      <line x1="68" y1="52" x2="68" y2="44" stroke="#06152B" strokeWidth="2" strokeLinecap="round" />
      {/* Device body bottom */}
      <rect x="22" y="62" width="36" height="10" rx="3" fill="#06152B" />
      <circle cx="40" cy="67" r="2" fill="#F28C00" />
    </Base>
  ),

  "mouse": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Mouse body */}
      <path d="M28 42 Q28 20 40 18 Q52 20 52 42 Q52 60 40 62 Q28 60 28 42Z" fill="#E2E8F0" stroke="#06152B" strokeWidth="2" />
      {/* Center line */}
      <line x1="40" y1="18" x2="40" y2="38" stroke="#06152B" strokeWidth="1.5" />
      {/* Left button */}
      <path d="M28 42 Q28 28 40 25 L40 42Z" fill="#CBD5E1" />
      {/* Scroll wheel */}
      <rect x="37" y="28" width="6" height="12" rx="3" fill="#F28C00" />
      {/* Cable */}
      <path d="M40 18 Q40 10 46 8" stroke="#06152B" strokeWidth="2" strokeLinecap="round" fill="none" />
    </Base>
  ),

  "keyboards": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Keyboard body */}
      <rect x="10" y="27" width="60" height="34" rx="5" fill="#E2E8F0" stroke="#06152B" strokeWidth="2" />
      {/* Key rows */}
      {[32, 39, 46, 53].map((y) => (
        <g key={y}>
          {[15, 22, 29, 36, 43, 50, 57].map((x) => (
            <rect key={x} x={x} y={y} width="5" height="4" rx="1" fill="#94A3B8" />
          ))}
        </g>
      ))}
      {/* Space bar */}
      <rect x="22" y="53" width="36" height="4" rx="2" fill="#F28C00" />
      {/* Cable */}
      <path d="M40 27 Q40 18 48 15" stroke="#06152B" strokeWidth="2" strokeLinecap="round" fill="none" />
    </Base>
  ),

  "headphones": ({ size = 80 }) => (
    <Base size={size} bg="#F0F9FF">
      {/* Arc headband */}
      <path d="M20 44 Q20 16 40 16 Q60 16 60 44" stroke="#06152B" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* Left ear cup */}
      <rect x="10" y="40" width="14" height="20" rx="7" fill="#06152B" />
      <rect x="13" y="43" width="8" height="14" rx="4" fill="#F28C00" />
      {/* Right ear cup */}
      <rect x="56" y="40" width="14" height="20" rx="7" fill="#06152B" />
      <rect x="59" y="43" width="8" height="14" rx="4" fill="#F28C00" />
      {/* Mic boom */}
      <path d="M24 54 Q30 60 34 65" stroke="#06152B" strokeWidth="2" strokeLinecap="round" fill="none" />
      <circle cx="34" cy="66" r="3" fill="#F28C00" />
      {/* USB connector */}
      <rect x="37" y="68" width="10" height="5" rx="1" fill="#06152B" />
    </Base>
  ),

  "led": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Monitor screen */}
      <rect x="8" y="12" width="64" height="42" rx="4" fill="#06152B" stroke="#334155" strokeWidth="2" />
      {/* Screen inner */}
      <rect x="12" y="16" width="56" height="34" rx="2" fill="#1E3A5F" />
      {/* Screen content */}
      <rect x="16" y="20" width="30" height="4" rx="1" fill="#F28C00" opacity="0.8" />
      <rect x="16" y="27" width="20" height="2" rx="1" fill="#94A3B8" opacity="0.7" />
      <rect x="16" y="32" width="24" height="2" rx="1" fill="#94A3B8" opacity="0.5" />
      {/* Power LED */}
      <circle cx="40" cy="49" r="2" fill="#F28C00" />
      {/* Stand neck */}
      <rect x="37" y="54" width="6" height="12" rx="2" fill="#475569" />
      {/* Stand base */}
      <rect x="27" y="64" width="26" height="5" rx="3" fill="#334155" />
    </Base>
  ),

  "display-cable": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Cable line */}
      <path d="M15 40 Q40 20 65 40" stroke="#475569" strokeWidth="6" fill="none" strokeLinecap="round" />
      {/* Left connector */}
      <rect x="6" y="34" width="12" height="12" rx="2" fill="#06152B" />
      <rect x="8" y="37" width="8" height="6" rx="1" fill="#F28C00" />
      {/* Right connector */}
      <rect x="62" y="34" width="12" height="12" rx="2" fill="#06152B" />
      <rect x="64" y="37" width="8" height="6" rx="1" fill="#F28C00" />
      {/* Screws */}
      <circle cx="10" cy="38" r="1.5" fill="#94A3B8" />
      <circle cx="10" cy="44" r="1.5" fill="#94A3B8" />
      <circle cx="70" cy="38" r="1.5" fill="#94A3B8" />
      <circle cx="70" cy="44" r="1.5" fill="#94A3B8" />
      <text x="40" y="68" textAnchor="middle" fontFamily="monospace" fontSize="8" fill="#64748B">DISPLAY</text>
    </Base>
  ),

  "vga-cable": ({ size = 80 }) => (
    <Base size={size} bg="#FFF9F0">
      {/* Cable */}
      <path d="M15 40 Q40 22 65 40" stroke="#6B7280" strokeWidth="6" fill="none" strokeLinecap="round" />
      {/* Left VGA connector — trapezoidal */}
      <path d="M6 32 L18 36 L18 48 L6 52Z" fill="#06152B" />
      {/* Pin dots */}
      {[36, 40, 44].map((y) => [9, 12, 15].map((x) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.8" fill="#F28C00" />
      )))}
      {/* Right VGA connector */}
      <path d="M74 32 L62 36 L62 48 L74 52Z" fill="#06152B" />
      {[36, 40, 44].map((y) => [65, 68, 71].map((x) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.8" fill="#F28C00" />
      )))}
      <text x="40" y="68" textAnchor="middle" fontFamily="monospace" fontSize="9" fill="#64748B">VGA</text>
    </Base>
  ),

  "hdmi-cables": ({ size = 80 }) => (
    <Base size={size} bg="#F0FFF4">
      {/* Cable */}
      <path d="M15 40 Q40 20 65 40" stroke="#374151" strokeWidth="6" fill="none" strokeLinecap="round" />
      {/* Left HDMI connector */}
      <rect x="4" y="33" width="14" height="14" rx="2" fill="#06152B" />
      <path d="M6 36 L16 36 L16 44 L6 44Z" fill="#16A34A" />
      {/* Right HDMI connector */}
      <rect x="62" y="33" width="14" height="14" rx="2" fill="#06152B" />
      <path d="M64 36 L74 36 L74 44 L64 44Z" fill="#16A34A" />
      <text x="40" y="68" textAnchor="middle" fontFamily="monospace" fontSize="9" fill="#64748B">HDMI</text>
    </Base>
  ),

  "routers": ({ size = 80 }) => (
    <Base size={size} bg="#F0F9FF">
      {/* Router body */}
      <rect x="12" y="40" width="56" height="20" rx="4" fill="#06152B" />
      {/* Signal waves */}
      <path d="M25 36 Q40 24 55 36" stroke="#F28C00" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M30 32 Q40 20 50 32" stroke="#F28C00" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.6" />
      <circle cx="40" cy="36" r="3" fill="#F28C00" />
      {/* Antennas */}
      <line x1="20" y1="40" x2="20" y2="22" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="60" y1="40" x2="60" y2="22" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
      {/* LEDs */}
      <circle cx="22" cy="50" r="2.5" fill="#16A34A" />
      <circle cx="30" cy="50" r="2.5" fill="#16A34A" />
      <circle cx="38" cy="50" r="2.5" fill="#F28C00" />
      <circle cx="46" cy="50" r="2.5" fill="#16A34A" />
      {/* Ports */}
      <rect x="52" y="47" width="4" height="6" rx="1" fill="#94A3B8" />
      <rect x="58" y="47" width="4" height="6" rx="1" fill="#94A3B8" />
      {/* Feet */}
      <rect x="18" y="60" width="8" height="4" rx="2" fill="#334155" />
      <rect x="54" y="60" width="8" height="4" rx="2" fill="#334155" />
    </Base>
  ),

  "projector": ({ size = 80 }) => (
    <Base size={size} bg="#FFFBF0">
      {/* Body */}
      <rect x="10" y="28" width="45" height="30" rx="5" fill="#334155" />
      {/* Lens */}
      <circle cx="55" cy="43" r="14" fill="#1E3A5F" stroke="#475569" strokeWidth="2" />
      <circle cx="55" cy="43" r="8" fill="#06152B" />
      <circle cx="55" cy="43" r="4" fill="#F28C00" opacity="0.8" />
      <circle cx="55" cy="43" r="2" fill="#FFAA22" />
      {/* Projection beam */}
      <path d="M69 36 L78 20 M69 50 L78 60 M69 36 L78 60 M69 50 L78 20" stroke="#FFAA22" strokeWidth="0.8" opacity="0.4" />
      {/* Top vents */}
      {[18, 25, 32, 39].map((x) => (
        <line key={x} x1={x} y1="28" x2={x} y2="22" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
      ))}
      {/* Power LED */}
      <circle cx="18" cy="45" r="3" fill="#16A34A" />
      {/* Leg */}
      <rect x="27" y="58" width="8" height="6" rx="2" fill="#475569" />
    </Base>
  ),

  "switches": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Switch body */}
      <rect x="6" y="26" width="68" height="28" rx="4" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
      {/* Port grid — 12 ports */}
      {[0, 1, 2, 3, 4, 5].map((col) =>
        [0, 1].map((row) => (
          <rect
            key={`${col}-${row}`}
            x={12 + col * 10}
            y={31 + row * 10}
            width="7"
            height="6"
            rx="1"
            fill="#06152B"
            stroke="#475569"
            strokeWidth="0.8"
          />
        ))
      )}
      {/* Activity LEDs */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={15.5 + i * 10} cy={47} r="1.5" fill={i % 3 === 0 ? "#F28C00" : "#16A34A"} />
      ))}
      {/* Uplink ports */}
      <rect x="62" y="31" width="8" height="6" rx="1" fill="#F28C00" opacity="0.8" />
      <rect x="62" y="41" width="8" height="6" rx="1" fill="#F28C00" opacity="0.8" />
      {/* Feet */}
      <rect x="14" y="54" width="6" height="4" rx="2" fill="#475569" />
      <rect x="60" y="54" width="6" height="4" rx="2" fill="#475569" />
    </Base>
  ),

  "desktop-pcs": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Tower body */}
      <rect x="22" y="10" width="30" height="52" rx="4" fill="#334155" stroke="#475569" strokeWidth="1.5" />
      {/* Power button */}
      <circle cx="37" cy="20" r="5" stroke="#F28C00" strokeWidth="2" fill="none" />
      <line x1="37" y1="15" x2="37" y2="20" stroke="#F28C00" strokeWidth="2" strokeLinecap="round" />
      {/* Drive bay */}
      <rect x="27" y="28" width="20" height="6" rx="1" fill="#1E293B" />
      <rect x="27" y="37" width="20" height="4" rx="1" fill="#1E293B" />
      {/* USB ports */}
      <rect x="27" y="44" width="6" height="4" rx="1" fill="#06152B" />
      <rect x="35" y="44" width="6" height="4" rx="1" fill="#06152B" />
      {/* Activity LED */}
      <circle cx="45" cy="20" r="2" fill="#16A34A" />
      {/* HDD LED */}
      <circle cx="45" cy="27" r="2" fill="#F28C00" />
      {/* Base */}
      <rect x="14" y="62" width="46" height="8" rx="3" fill="#475569" />
    </Base>
  ),

  "poe": ({ size = 80 }) => (
    <Base size={size} bg="#FFFBF0">
      {/* Body */}
      <rect x="14" y="22" width="52" height="36" rx="5" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
      {/* Lightning bolt / POE icon */}
      <path d="M42 28 L35 42 L40 42 L38 56 L46 38 L41 38Z" fill="#F28C00" />
      {/* Ethernet port left */}
      <rect x="6" y="34" width="10" height="12" rx="2" fill="#06152B" />
      <rect x="8" y="36" width="6" height="8" rx="1" fill="#475569" />
      {/* Ethernet port right */}
      <rect x="64" y="34" width="10" height="12" rx="2" fill="#06152B" />
      <rect x="66" y="36" width="6" height="8" rx="1" fill="#475569" />
      <text x="40" y="66" textAnchor="middle" fontFamily="monospace" fontSize="7" fill="#94A3B8">PoE</text>
    </Base>
  ),

  "access-point": ({ size = 80 }) => (
    <Base size={size} bg="#F0FFF4">
      {/* Circular AP body */}
      <circle cx="40" cy="40" r="22" fill="#06152B" stroke="#334155" strokeWidth="2" />
      <circle cx="40" cy="40" r="16" fill="#1E3A5F" />
      {/* Signal rings */}
      <circle cx="40" cy="40" r="10" stroke="#F28C00" strokeWidth="1.5" fill="none" opacity="0.9" />
      <circle cx="40" cy="40" r="6"  stroke="#F28C00" strokeWidth="1.5" fill="none" opacity="0.6" />
      <circle cx="40" cy="40" r="3"  fill="#F28C00" />
      {/* Mounting bracket */}
      <rect x="34" y="62" width="12" height="6" rx="2" fill="#475569" />
      <rect x="36" y="68" width="8" height="4" rx="1" fill="#334155" />
      {/* Status LED */}
      <circle cx="40" cy="40" r="1.5" fill="#FFAA22" />
    </Base>
  ),

  "printers": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Printer body */}
      <rect x="10" y="30" width="60" height="32" rx="4" fill="#334155" />
      {/* Paper input tray */}
      <rect x="20" y="20" width="40" height="12" rx="2" fill="#475569" />
      {/* Paper sheets */}
      <rect x="23" y="22" width="34" height="2" rx="1" fill="white" opacity="0.9" />
      <rect x="23" y="25" width="34" height="2" rx="1" fill="white" opacity="0.7" />
      {/* Paper output */}
      <rect x="20" y="62" width="40" height="6" rx="2" fill="#475569" />
      <rect x="23" y="63" width="34" height="3" rx="1" fill="white" opacity="0.8" />
      {/* Control panel */}
      <circle cx="58" cy="42" r="4" fill="#F28C00" />
      <circle cx="50" cy="42" r="3" fill="#16A34A" />
      {/* Vents */}
      {[20, 26, 32].map((x) => (
        <line key={x} x1={x} y1="38" x2={x} y2="52" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round" />
      ))}
      {/* Logo area */}
      <rect x="14" y="38" width="28" height="14" rx="2" fill="#1E293B" />
    </Base>
  ),

  "biometric-machine": ({ size = 80 }) => (
    <Base size={size} bg="#FFF5F0">
      {/* Device body */}
      <rect x="20" y="12" width="40" height="58" rx="6" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
      {/* Screen */}
      <rect x="25" y="17" width="30" height="18" rx="3" fill="#06152B" />
      <rect x="27" y="19" width="26" height="14" rx="2" fill="#1E3A5F" />
      {/* Fingerprint sensor */}
      <ellipse cx="40" cy="50" rx="10" ry="12" fill="#06152B" stroke="#F28C00" strokeWidth="1.5" />
      {/* Fingerprint lines */}
      <path d="M34 44 Q40 40 46 44" stroke="#F28C00" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M33 48 Q40 43 47 48" stroke="#F28C00" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.6" />
      <path d="M34 52 Q40 47 46 52" stroke="#F28C00" strokeWidth="1" fill="none" strokeLinecap="round" opacity="0.4" />
      {/* Fingerprint center dot */}
      <circle cx="40" cy="50" r="2" fill="#F28C00" />
      {/* Status LED */}
      <circle cx="40" cy="65" r="3" fill="#16A34A" />
      {/* Mount holes */}
      <circle cx="26" cy="66" r="2" fill="#06152B" />
      <circle cx="54" cy="66" r="2" fill="#06152B" />
    </Base>
  ),

  "chargers": ({ size = 80 }) => (
    <Base size={size} bg="#FFFBF0">
      {/* Adapter brick */}
      <rect x="16" y="20" width="40" height="28" rx="5" fill="#334155" stroke="#475569" strokeWidth="1.5" />
      {/* Brand stripe */}
      <rect x="16" y="30" width="40" height="6" fill="#06152B" opacity="0.5" />
      {/* Lightning bolt */}
      <path d="M37 24 L32 32 L37 32 L35 38 L41 30 L36 30Z" fill="#F28C00" />
      {/* Power cable */}
      <line x1="36" y1="48" x2="36" y2="62" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
      {/* Laptop connector */}
      <rect x="30" y="62" width="12" height="6" rx="2" fill="#06152B" />
      <rect x="32" y="63" width="8" height="4" rx="1" fill="#94A3B8" />
      {/* Power cord left */}
      <line x1="16" y1="34" x2="6" y2="34" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
      {/* Prongs */}
      <line x1="4" y1="31" x2="4" y2="37" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      <line x1="8" y1="31" x2="8" y2="37" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
    </Base>
  ),

  "server": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Server rack units */}
      {[12, 24, 36, 48].map((y, i) => (
        <g key={y}>
          <rect x="10" y={y} width="60" height="10" rx="2" fill={i === 0 ? "#1E293B" : "#334155"} stroke="#475569" strokeWidth="1" />
          {/* Drive LEDs */}
          <circle cx="18" cy={y + 5} r="2" fill={i === 0 ? "#F28C00" : "#16A34A"} />
          <circle cx="24" cy={y + 5} r="2" fill="#16A34A" />
          {/* Vents */}
          {[30, 36, 42, 48, 54].map((x) => (
            <line key={x} x1={x} y1={y + 2} x2={x} y2={y + 8} stroke="#06152B" strokeWidth="1" strokeLinecap="round" />
          ))}
          {/* Power button */}
          <circle cx="62" cy={y + 5} r="3" fill={i === 0 ? "#F28C00" : "#334155"} stroke="#475569" strokeWidth="1" />
        </g>
      ))}
      {/* Rack frame */}
      <rect x="6" y="8" width="68" height="64" rx="4" fill="none" stroke="#06152B" strokeWidth="2" />
      {/* Rack ears */}
      <rect x="6" y="10" width="6" height="60" rx="2" fill="#1E293B" />
      <rect x="68" y="10" width="6" height="60" rx="2" fill="#1E293B" />
    </Base>
  ),

  "laptops": ({ size = 80 }) => (
    <Base size={size} bg="#F0F4FF">
      {/* Lid */}
      <rect x="10" y="12" width="60" height="38" rx="4" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
      {/* Screen */}
      <rect x="14" y="16" width="52" height="30" rx="2" fill="#06152B" />
      <rect x="16" y="18" width="48" height="26" rx="1" fill="#1E3A5F" />
      {/* Screen content */}
      <rect x="20" y="22" width="20" height="3" rx="1" fill="#F28C00" opacity="0.8" />
      <rect x="20" y="28" width="30" height="2" rx="1" fill="#94A3B8" opacity="0.6" />
      <rect x="20" y="33" width="25" height="2" rx="1" fill="#94A3B8" opacity="0.4" />
      {/* Webcam */}
      <circle cx="40" cy="17" r="2" fill="#06152B" stroke="#475569" strokeWidth="0.8" />
      {/* Base */}
      <rect x="6" y="50" width="68" height="10" rx="3" fill="#334155" />
      {/* Touchpad */}
      <rect x="30" y="52" width="20" height="6" rx="2" fill="#1E293B" />
      {/* Keyboard row suggestion */}
      {[14, 20, 26, 32, 38, 44, 50, 56].map((x) => (
        <rect key={x} x={x} y={51} width="4" height="3" rx="0.5" fill="#06152B" />
      ))}
      {/* Feet */}
      <circle cx="14" cy="61" r="2" fill="#06152B" />
      <circle cx="66" cy="61" r="2" fill="#06152B" />
    </Base>
  ),

  "lcd": ({ size = 80 }) => (
    <Base size={size} bg="#F1F5F9">
      {/* 3D Widescreen LCD Monitor */}
      <ellipse cx="40" cy="69" rx="22" ry="4" fill="#CBD5E1" opacity="0.6" />
      <path d="M35 52 L45 52 L47 64 L33 64 Z" fill="#94A3B8" />
      <ellipse cx="40" cy="65" rx="16" ry="3.5" fill="#64748B" />
      <rect x="6" y="12" width="68" height="42" rx="3" fill="#0F172A" stroke="#475569" strokeWidth="1.5" />
      <rect x="9" y="15" width="62" height="35" rx="1.5" fill="#1E293B" />
      <path d="M9 15 L45 15 L25 50 L9 50 Z" fill="#334155" opacity="0.35" />
      <circle cx="40" cy="52" r="1.2" fill="#F28C00" />
    </Base>
  ),

  "laptop": ({ size = 80 }) => (
    <Base size={size} bg="#F1F5F9">
      {/* 3D Three-quarter Business Laptop */}
      <ellipse cx="40" cy="66" rx="28" ry="5" fill="#CBD5E1" opacity="0.6" />
      <path d="M16 14 L60 10 L62 46 L18 50 Z" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
      <path d="M19 17 L57 14 L58 43 L20 46 Z" fill="#0F172A" />
      <path d="M19 17 L40 15 L28 45 L20 46 Z" fill="#334155" opacity="0.35" />
      <path d="M18 50 L62 46 L72 60 L10 64 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.2" />
      <path d="M22 52 L58 49 L63 55 L20 58 Z" fill="#334155" />
      <path d="M36 58 L48 57 L50 61 L35 62 Z" fill="#94A3B8" />
    </Base>
  ),

  "mini-pc": ({ size = 80 }) => (
    <Base size={size} bg="#F1F5F9">
      {/* 3D Compact Mini PC Box */}
      <ellipse cx="40" cy="64" rx="26" ry="6" fill="#CBD5E1" opacity="0.6" />
      <path d="M12 34 L40 22 L68 34 L40 46 Z" fill="#334155" stroke="#475569" strokeWidth="1.2" />
      <path d="M12 34 L40 46 L40 60 L12 48 Z" fill="#0F172A" />
      <path d="M40 46 L68 34 L68 48 L40 60 Z" fill="#1E293B" />
      <circle cx="20" cy="44" r="2" fill="#F28C00" />
      <rect x="25" y="45" width="4" height="3" rx="0.5" fill="#64748B" />
      <rect x="31" y="48" width="4" height="3" rx="0.5" fill="#64748B" />
      {[46, 51, 56].map((x) => (
        <line key={x} x1={x} y1={52 - (x - 40) * 0.4} x2={x} y2={56 - (x - 40) * 0.4} stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
      ))}
    </Base>
  ),

  "keyboard": ({ size = 80 }) => (
    <Base size={size} bg="#F1F5F9">
      {/* 3D Compact Wireless Keyboard */}
      <ellipse cx="40" cy="60" rx="28" ry="5" fill="#CBD5E1" opacity="0.6" />
      <path d="M10 38 L66 28 L72 48 L16 58 Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
      <path d="M16 58 L72 48 L72 52 L16 62 Z" fill="#94A3B8" />
      {[0, 1, 2].map((row) =>
        [0, 1, 2, 3, 4, 5].map((col) => (
          <rect
            key={`${row}-${col}`}
            x={18 + col * 8 + row * 1.5}
            y={38 + row * 5 - col * 1.2}
            width="6"
            height="3.5"
            rx="0.8"
            fill="#1E293B"
          />
        ))
      )}
    </Base>
  ),

  "headset": ({ size = 80 }) => (
    <Base size={size} bg="#F1F5F9">
      {/* 3D USB Call-Center Headset */}
      <ellipse cx="40" cy="68" rx="20" ry="4" fill="#CBD5E1" opacity="0.6" />
      <path d="M22 42 C22 16 58 16 58 42" stroke="#1E293B" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <ellipse cx="21" cy="46" rx="7" ry="11" fill="#0F172A" stroke="#475569" strokeWidth="1.5" />
      <ellipse cx="21" cy="46" rx="4" ry="7" fill="#334155" />
      <ellipse cx="59" cy="46" rx="7" ry="11" fill="#0F172A" stroke="#475569" strokeWidth="1.5" />
      <ellipse cx="59" cy="46" rx="4" ry="7" fill="#334155" />
      <path d="M22 54 Q30 62 42 60" stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle cx="43" cy="60" r="2.8" fill="#F28C00" />
    </Base>
  ),

  "others": ({ size = 80 }) => (
    <Base size={size} bg="#F1F5F9">
      {/* 3D IT Accessories Kit */}
      <ellipse cx="40" cy="65" rx="24" ry="5" fill="#CBD5E1" opacity="0.6" />
      <path d="M16 32 L40 22 L64 32 L40 42 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.2" />
      <path d="M16 32 L40 42 L40 62 L16 52 Z" fill="#94A3B8" />
      <path d="M40 42 L64 32 L64 52 L40 62 Z" fill="#64748B" />
      <path d="M26 28 L50 37 L50 45 L26 36 Z" fill="#F28C00" opacity="0.85" />
    </Base>
  ),

  "other": ({ size = 80 }) => (
    <Base size={size} bg="#F8F9FA">
      {/* Box/package */}
      <rect x="15" y="25" width="50" height="38" rx="4" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="2" />
      {/* Box top flaps */}
      <path d="M15 25 L40 18 L65 25" stroke="#94A3B8" strokeWidth="2" fill="#CBD5E1" />
      <line x1="40" y1="18" x2="40" y2="25" stroke="#94A3B8" strokeWidth="1.5" />
      {/* Orange tape strip */}
      <rect x="15" y="35" width="50" height="8" fill="#F28C00" opacity="0.3" />
      <rect x="37" y="25" width="6" height="38" fill="#F28C00" opacity="0.3" />
      {/* Question mark */}
      <text x="40" y="50" textAnchor="middle" fontFamily="Arial" fontWeight="bold" fontSize="20" fill="#64748B">?</text>
      {/* Stars / sparkles */}
      <circle cx="22" cy="30" r="1.5" fill="#F28C00" />
      <circle cx="58" cy="28" r="1.5" fill="#F28C00" />
    </Base>
  ),
};

// Fallback generic icon for unknown categories
export function GenericCategoryIcon({ size = 80 }: IconProps) {
  return (
    <Base size={size} bg="#F8F9FA">
      <rect x="20" y="20" width="40" height="40" rx="6" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="2" />
      <text x="40" y="46" textAnchor="middle" fontFamily="Arial" fontSize="22" fill="#94A3B8">📦</text>
    </Base>
  );
}

const ICON_SLUG_ALIASES: Record<string, string> = {
  "monitors": "led",
  "monitors-lcd-led": "led",
  "mice": "mouse",
  "headsets": "headset",
  "biometric-machines": "biometric-machine",
  "display-cables": "display-cable",
  "vga-cables": "vga-cable",
  "projectors": "projector",
  "access-points": "access-point",
  "servers": "server",
  "mini-pcs": "mini-pc",
};

export function getCategoryIcon(slug: string, size = 80) {
  const canonical = ICON_SLUG_ALIASES[slug] || slug;
  const Icon = CategoryIcons[slug] || CategoryIcons[canonical];
  if (Icon) return <Icon size={size} />;
  return <GenericCategoryIcon size={size} />;
}

export function CategoryProductImage({
  slug,
  name,
  size = 88,
  className = "",
}: {
  slug: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        {getCategoryIcon(slug, size)}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center overflow-hidden rounded-xl bg-white p-2 ${className}`}
      style={{ width: size + 16, height: size + 16 }}
    >
      <img
        src={`/assets/inventory/3d/${slug}.jpg`}
        alt={`${name} 3D equipment`}
        loading="lazy"
        className="h-full w-full object-contain object-center"
        onError={() => setImgFailed(true)}
      />
    </div>
  );
}
