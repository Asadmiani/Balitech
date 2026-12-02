"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Boxes,
  Laptop,
  ClipboardCheck,
  Warehouse,
  Wrench,
  ShoppingCart,
  BarChart3,
  FileClock,
  ShieldCheck,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Search,
  Bell,
  Plus,
  Sun,
  Moon,
  LogOut,
} from "lucide-react";
import { AnimatedBrandLogo } from "@/components/AnimatedBrandLogo";
import { cn } from "@/lib/utils";

export interface ShellUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  roles: string[];
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard",             href: "/dashboard",   icon: LayoutDashboard },
  { label: "Inventory",             href: "/inventory",   icon: Boxes },
  { label: "Assets",                href: "/assets",      icon: Laptop },
  { label: "Inventory In Use",      href: "/in-use",      icon: MapPin },
  { label: "Backup Assets",         href: "/backup",      icon: ShieldCheck },
  { label: "Asset Assignments",     href: "/assignments", icon: ClipboardCheck },
  { label: "Stock Management",      href: "/stock",       icon: Warehouse },
  { label: "Repairs & Maintenance", href: "/repairs",     icon: Wrench },
  { label: "Procurement",           href: "/procurement", icon: ShoppingCart },
  { label: "Reports & Analytics",   href: "/reports",     icon: BarChart3 },
  { label: "Audit Logs",            href: "/audit-logs",  icon: FileClock },
];

export function AppShell({
  user,
  pageTitle,
  breadcrumb,
  unreadNotifications = 0,
  children,
}: {
  user: ShellUser;
  pageTitle: string;
  breadcrumb?: string[];
  unreadNotifications?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/inventory?search=${encodeURIComponent(searchQuery.trim())}`);
  }

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#06152B] text-slate-200 dark:bg-[#08182B]">

      {/* ── TOP-LEFT BALITECH BRAND LOGO ─────────────────────────────── */}
      <div
        className={cn(
          "flex items-center border-b border-white/[0.07]",
          collapsed && !isMobile ? "h-16 justify-center px-2" : "h-16 justify-between px-3"
        )}
      >
        <Link
          href="/dashboard"
          className="flex items-center overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C00]/60"
          aria-label="BALITECH — Go to Dashboard"
        >
          <AnimatedBrandLogo
            variant={collapsed && !isMobile ? "collapsed" : "expanded"}
          />
        </Link>

        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="ml-1 shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F28C00]/50"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed
              ? <ChevronRight className="h-4 w-4" />
              : <ChevronLeft className="h-4 w-4" />
            }
          </button>
        )}

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Orange separator accent */}
      <div
        aria-hidden="true"
        className="mx-3 h-px bg-gradient-to-r from-transparent via-[#F28C00]/30 to-transparent"
      />

      {/* ── NAVIGATION ───────────────────────────────────────────────── */}
      <nav
        className="sidebar-scroll flex-1 overflow-y-auto px-2.5 py-3"
        aria-label="Main navigation"
      >
        <div className="space-y-0.5">
          {NAV_ITEMS.map((item, i) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => isMobile && setMobileOpen(false)}
                title={collapsed && !isMobile ? item.label : undefined}
                className={cn(
                  "animate-slide-in-left group relative flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-200",
                  `stagger-${Math.min(i + 1, 6)}`,
                  active
                    ? "nav-active-orange bg-[#0B1F3A] text-white shadow-sm"
                    : "text-slate-300 hover:bg-[#0B1F3A]/70 hover:text-white"
                )}
              >
                {/* Active orange indicator dot */}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-[#F28C00] shadow-[0_0_6px_#F28C00]"
                  />
                )}

                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors duration-200",
                    active
                      ? "text-[#F28C00]"
                      : "text-slate-400 group-hover:text-slate-200"
                  )}
                />

                <AnimatePresence>
                  {(!collapsed || isMobile) && (
                    <motion.span
                      key="label"
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: "auto" }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.18 }}
                      className="truncate overflow-hidden whitespace-nowrap"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* ── FOOTER USER BADGE ─────────────────────────────────────────── */}
      <AnimatePresence>
        {(!collapsed || isMobile) && (
          <motion.div
            key="footer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-white/[0.07] p-3"
          >
            {/* Orange separator top */}
            <div
              aria-hidden="true"
              className="mb-2.5 h-px bg-gradient-to-r from-transparent via-[#F28C00]/20 to-transparent"
            />
            <div className="flex items-center gap-2.5 text-xs">
              {/* Avatar circle */}
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F28C00]/20 text-[10px] font-bold text-[#F28C00]">
                {user.fullName.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-100">
                  {user.fullName}
                </p>
                <p className="truncate text-[10px] text-[#F28C00]/80">
                  {user.roles[0]?.replace(/_/g, " ") || "IT Staff"}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-transparent">

      {/* ── DESKTOP SIDEBAR ─────────────────────────────────────────── */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 256 }}
        transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
        className="hidden shrink-0 border-r border-slate-800/40 lg:block"
        style={{ minWidth: collapsed ? 72 : 256 }}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </motion.aside>

      {/* ── MOBILE DRAWER ───────────────────────────────────────────── */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              key="drawer"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full w-68 shadow-2xl"
            >
              {sidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ── MAIN CONTENT ────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">

        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/85 px-4 backdrop-blur-md dark:border-[#25374C] dark:bg-[#08182B]/85 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-[#A5B4C7] dark:hover:bg-[#16283D] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {breadcrumb && breadcrumb.length > 0 && (
                <p className="truncate text-[11px] text-[#64748B] dark:text-[#A5B4C7]">
                  {breadcrumb.join(" / ")}
                </p>
              )}
              <h1 className="truncate text-base font-semibold text-[#172033] dark:text-[#F1F5F9] lg:text-lg">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Global Search */}
            <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search equipment, serial..."
                className="h-9 w-56 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-[#172033] transition-colors focus:border-[#F28C00]/60 focus:bg-white focus:outline-none dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#F1F5F9] dark:placeholder:text-[#A5B4C7]/60 dark:focus:bg-[#16283D] lg:w-64"
              />
            </form>

            {/* Quick Action — orange primary button */}
            <Link
              href="/assignments"
              className="hidden items-center gap-1.5 rounded-lg bg-[#F28C00] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#E97800] hover:shadow-[0_0_12px_rgba(242,140,0,0.4)] sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Assign
            </Link>

            {/* Notifications */}
            <Link
              href="/notifications"
              className="relative rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:text-[#A5B4C7] dark:hover:bg-[#16283D] dark:hover:text-[#F1F5F9]"
              aria-label={mounted && resolvedTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              title={mounted && resolvedTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {mounted && resolvedTheme === "dark"
                ? <Sun className="h-4 w-4 text-[#F28C00]" />
                : <Moon className="h-4 w-4" />
              }
            </button>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#25374C] dark:bg-[#16283D]/70 dark:text-[#F1F5F9] dark:hover:bg-[#1E344D]"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
