"use client";

import React, { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

interface WebNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  depth: number; // 0.45 (far) to 1.0 (near)
  isHighlighted: boolean;
  isOrange: boolean;
  pulsePhase: number;
}

/**
 * AnimatedSpiderWebBackground
 *
 * Digital cybersecurity spider-web network rendered on HTML5 Canvas.
 * - Clearly visible in both Light Mode (#8AA8CE / #527DB8 / #F28C00 on #F4F7FB)
 *   and Dark Mode (#1687D5 / #38BDF8 / #F28C00 on #07111F).
 * - Fixed at z-0 with pointer-events: none; content sits at z-[1].
 * - Desktop pointer interaction + automatic mobile/tablet ambient motion.
 * - Pauses when tab is hidden and respects prefers-reduced-motion.
 */
export function AnimatedSpiderWebBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDarkRef = useRef(false);

  useEffect(() => {
    isDarkRef.current =
      resolvedTheme === "dark" ||
      (typeof document !== "undefined" &&
        document.documentElement.classList.contains("dark"));
  }, [resolvedTheme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Keep isDarkRef synced immediately with <html class="dark">
    isDarkRef.current = document.documentElement.classList.contains("dark");
    const classObserver = new MutationObserver(() => {
      isDarkRef.current = document.documentElement.classList.contains("dark");
    });
    classObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animId: number | null = null;
    let isHidden = document.hidden;
    let lastTime = performance.now();

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
    };

    const getNodeCount = (w: number) => {
      if (w < 640) return 32;  // Mobile: 25-40
      if (w < 1024) return 54; // Tablet: 45-65
      return 86;               // Desktop: 75-100
    };

    const getMaxDist = (w: number) => {
      if (w < 640) return 130;
      if (w < 1024) return 155;
      return 175;
    };

    let nodes: WebNode[] = [];

    function initNodes() {
      const count = getNodeCount(width);
      nodes = Array.from({ length: count }, (_, i) => {
        const depth = 0.45 + Math.random() * 0.55;
        const speed = 0.16 + Math.random() * 0.22; // 0.16 - 0.38 px/frame
        const angle = Math.random() * Math.PI * 2;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: Math.cos(angle) * speed * depth,
          vy: Math.sin(angle) * speed * depth,
          radius: 1.5 + depth * 1.8,
          depth,
          isHighlighted: i % 5 === 0,
          isOrange: i % 8 === 0,
          pulsePhase: Math.random() * Math.PI * 2,
        };
      });
    }

    function resize() {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = getNodeCount(width);
      if (nodes.length === 0 || Math.abs(nodes.length - target) > 10) {
        initNodes();
      }
    }

    function drawFrame(now: number) {
      if (!ctx) return;
      const dt = Math.min((now - lastTime) / 16.667, 2.5);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      const dark = isDarkRef.current;
      const maxDist = getMaxDist(width);
      const pointerDist = 195;
      const isDesktop = width >= 768;

      // Subtle radial light around pointer on desktop
      if (isDesktop && pointer.active) {
        const grad = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          pointerDist
        );
        if (dark) {
          grad.addColorStop(0, "rgba(96, 200, 255, 0.14)");
          grad.addColorStop(0.55, "rgba(242, 140, 0, 0.05)");
          grad.addColorStop(1, "rgba(7, 17, 31, 0)");
        } else {
          grad.addColorStop(0, "rgba(52, 120, 212, 0.10)");
          grad.addColorStop(0.55, "rgba(242, 140, 0, 0.04)");
          grad.addColorStop(1, "rgba(244, 247, 251, 0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, pointerDist, 0, Math.PI * 2);
        ctx.fill();
      }

      // Move nodes smoothly
      if (!prefersReducedMotion) {
        for (const n of nodes) {
          n.x += n.vx * dt;
          n.y += n.vy * dt;

          // Subtle pointer attraction on desktop
          if (isDesktop && pointer.active) {
            const dx = pointer.x - n.x;
            const dy = pointer.y - n.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 400 && distSq < pointerDist * pointerDist) {
              const dist = Math.sqrt(distSq);
              const pull = (1 - dist / pointerDist) * 0.018 * dt;
              n.x += dx * pull;
              n.y += dy * pull;
            }
          }

          if (n.x < 0) {
            n.x = 0;
            n.vx *= -1;
          } else if (n.x > width) {
            n.x = width;
            n.vx *= -1;
          }
          if (n.y < 0) {
            n.y = 0;
            n.vy *= -1;
          } else if (n.y > height) {
            n.y = height;
            n.vy *= -1;
          }
        }
      }

      // Draw interconnected web lines
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < maxDist) {
            const closeness = 1 - dist / maxDist;
            const isPrimary = a.depth > 0.7 && b.depth > 0.7;

            if (a.isOrange && b.isOrange) {
              const alpha = closeness * (dark ? 0.45 : 0.34);
              ctx.strokeStyle = `rgba(242, 140, 0, ${alpha})`;
              ctx.lineWidth = 1.05;
            } else if (dark) {
              // Dark mode: #1687D5 (0.35-0.55) primary, #164D79 (0.18-0.30) secondary
              const alpha = isPrimary
                ? 0.14 + closeness * 0.41
                : 0.08 + closeness * 0.22;
              ctx.strokeStyle = isPrimary
                ? `rgba(22, 135, 213, ${alpha})`
                : `rgba(22, 77, 121, ${alpha})`;
              ctx.lineWidth = isPrimary ? 1.0 : 0.75;
            } else {
              // Light mode: #8AA8CE (0.25-0.40) primary, #AFC3DD (0.12-0.22) secondary
              const alpha = isPrimary
                ? 0.10 + closeness * 0.30
                : 0.06 + closeness * 0.16;
              ctx.strokeStyle = isPrimary
                ? `rgba(138, 168, 206, ${alpha})`
                : `rgba(175, 195, 221, ${alpha})`;
              ctx.lineWidth = isPrimary ? 1.0 : 0.75;
            }

            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        // Pointer-to-node web connections on desktop
        if (isDesktop && pointer.active) {
          const dx = a.x - pointer.x;
          const dy = a.y - pointer.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < pointerDist) {
            const closeness = 1 - dist / pointerDist;
            ctx.lineWidth = 1.05;
            if (a.isOrange) {
              ctx.strokeStyle = `rgba(242, 140, 0, ${0.22 + closeness * 0.45})`;
            } else if (dark) {
              ctx.strokeStyle = `rgba(96, 200, 255, ${0.20 + closeness * 0.45})`;
            } else {
              ctx.strokeStyle = `rgba(52, 120, 212, ${0.18 + closeness * 0.35})`;
            }
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      // Draw nodes with depth & subtle glow
      for (const n of nodes) {
        const pulse = prefersReducedMotion
          ? 1
          : 0.8 + 0.2 * Math.sin(now * 0.002 + n.pulsePhase);

        if (n.isOrange) {
          const alpha = (dark ? 0.82 : 0.68) * pulse;
          ctx.fillStyle = `rgba(242, 140, 0, ${alpha})`;
          ctx.shadowBlur = dark ? 10 : 5;
          ctx.shadowColor = "rgba(242, 140, 0, 0.6)";
        } else if (n.isHighlighted) {
          if (dark) {
            // #60C8FF (0.75-1.0)
            ctx.fillStyle = `rgba(96, 200, 255, ${0.85 * pulse})`;
            ctx.shadowBlur = 10;
            ctx.shadowColor = "rgba(96, 200, 255, 0.7)";
          } else {
            // #3478D4 (0.70-0.90)
            ctx.fillStyle = `rgba(52, 120, 212, ${0.78 * pulse})`;
            ctx.shadowBlur = 4;
            ctx.shadowColor = "rgba(52, 120, 212, 0.35)";
          }
        } else {
          if (dark) {
            // #38BDF8 (0.55-0.80)
            ctx.fillStyle = `rgba(56, 189, 248, ${(0.48 + n.depth * 0.28) * pulse})`;
            ctx.shadowBlur = 5;
            ctx.shadowColor = "rgba(56, 189, 248, 0.4)";
          } else {
            // #527DB8 (0.45-0.70)
            ctx.fillStyle = `rgba(82, 125, 184, ${(0.38 + n.depth * 0.28) * pulse})`;
            ctx.shadowBlur = 0;
          }
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    function loop(now: number) {
      if (!isHidden) {
        drawFrame(now);
      }
      if (!prefersReducedMotion) {
        animId = window.requestAnimationFrame(loop);
      }
    }

    function handleMouseMove(e: MouseEvent) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }

    function handleMouseLeave() {
      pointer.active = false;
    }

    function handleVisibility() {
      isHidden = document.hidden;
      if (!isHidden) lastTime = performance.now();
    }

    resize();
    initNodes();

    if (prefersReducedMotion) {
      drawFrame(performance.now());
    } else {
      animId = window.requestAnimationFrame(loop);
    }

    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      classObserver.disconnect();
      if (animId !== null) window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none block h-full w-full"
      />
    </div>
  );
}
