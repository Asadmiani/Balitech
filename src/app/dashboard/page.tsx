import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  UserCheck,
  PackageX,
  AlertTriangle,
  Wrench,
  Clock,
  ShieldAlert,
} from "lucide-react";
import { requirePageAuth } from "@/lib/auth-page";
import { getDashboardData } from "@/services/dashboard.service";
import { AppShell } from "@/components/AppShell";
import { Card, Badge } from "@/components/ui/primitives";
import { DashboardCharts } from "@/components/DashboardCharts";
import { CategoryProductImage } from "@/components/CategoryIcons";
import { StationAlertBanner } from "@/components/StationAlertBanner";
import { formatDate } from "@/lib/utils";

export default async function DashboardPage() {
  const ctx = await requirePageAuth("dashboard:view");
  const data = await getDashboardData();

  const statusCards = [
    {
      label: "Total Inventory",
      value: data.statusSummary.totalInventory,
      icon: Boxes,
      tone: "text-[#2563EB] bg-blue-50 dark:bg-blue-950/60",
      href: "/inventory",
    },
    {
      label: "Available Stock",
      value: data.statusSummary.availableStock,
      icon: CheckCircle2,
      tone: "text-[#16A34A] bg-emerald-50 dark:bg-emerald-950/60",
      href: "/inventory?status=IN_STOCK",
    },
    {
      label: "Assigned Equipment",
      value: data.statusSummary.assignedEquipment,
      icon: UserCheck,
      tone: "text-[#2563EB] bg-sky-50 dark:bg-sky-950/60",
      href: "/assignments",
    },
    {
      label: "Out of Stock",
      value: data.statusSummary.outOfStockItems,
      icon: PackageX,
      tone: "text-[#DC2626] bg-red-50 dark:bg-red-950/60",
      href: "/stock?tab=out-of-stock",
    },
    {
      label: "Faulty Equipment",
      value: data.statusSummary.faultyEquipment,
      icon: AlertTriangle,
      tone: "text-[#F59E0B] bg-amber-50 dark:bg-amber-950/60",
      href: "/repairs?tab=faulty",
    },
    {
      label: "Under Repair",
      value: data.statusSummary.underRepairCount,
      icon: Wrench,
      tone: "text-slate-700 bg-slate-100 dark:text-slate-200 dark:bg-slate-800",
      href: "/repairs?tab=in-repair",
    },
  ];

  return (
    <AppShell
      user={{
        id: ctx.userId,
        username: ctx.username,
        fullName: ctx.fullName,
        email: ctx.email,
        roles: ctx.roles,
      }}
      pageTitle="Enterprise IT Dashboard"
      breadcrumb={["BALITECH IT", "Dashboard"]}
    >
      <div className="space-y-6">
        {/* Empty Station Alerts */}
        <StationAlertBanner />

        {/* Status Summary Cards */}
        <section>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
            {statusCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link key={card.label} href={card.href}>
                  <Card className="p-4 transition-all hover:-translate-y-0.5 hover:border-[#2563EB]/40 hover:shadow-md">
                    <div className="flex items-center justify-between">
                      <span className={`rounded-lg p-2 ${card.tone}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-bold text-[#172033] dark:text-white">
                      {card.value}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#64748B] dark:text-slate-400">
                      {card.label}
                    </p>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Main Equipment Category Cards */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
                Equipment Categories
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Click any category to view filtered inventory
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {data.categoryCards.map((cat) => (
              <Link key={cat.id} href={`/inventory?category=${encodeURIComponent(cat.slug)}`}>
                <Card className="group flex h-full flex-col justify-between p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#F28C00]/50 hover:shadow-lg">
                  <div>
                    {/* Upper-left Category Name & Total + Upper-right 3D Equipment Image */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-bold text-[#172033] transition-colors group-hover:text-[#F28C00] dark:text-white">
                          {cat.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                          Total Units: <span className="font-semibold text-[#172033] dark:text-white">{cat.totalQty}</span>
                        </p>
                      </div>
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white p-2 transition-transform duration-300 group-hover:scale-105 dark:bg-white">
                        <CategoryProductImage slug={cat.slug} name={cat.name} size={64} className="h-full w-full" />
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-lg bg-[#F4F7FB] p-2 text-center dark:bg-[#16283D]">
                      <div>
                        <p className="text-[10px] text-[#64748B]">Available</p>
                        <p className="text-xs font-bold text-[#16A34A]">
                          {cat.availableQty}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#64748B]">Assigned</p>
                        <p className="text-xs font-bold text-[#2563EB]">
                          {cat.assignedQty}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#64748B]">Faulty</p>
                        <p className="text-xs font-bold text-[#DC2626]">
                          {cat.faultyQty}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs font-medium text-[#F28C00] dark:border-slate-800">
                    <span>View Details</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        {/* Analytics Charts */}
        <DashboardCharts
          byCategory={data.charts.byCategory}
          byBrand={data.charts.byBrand}
        />

        {/* Alerts & Recent Activity */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
                <ShieldAlert className="h-4 w-4 text-[#F59E0B]" />
                Operational Alerts
              </h3>
              <Badge tone={data.statusSummary.underRepairCount > 0 ? "warning" : "neutral"}>
                {data.statusSummary.underRepairCount} Active Repairs
              </Badge>
            </div>
            <div className="space-y-2.5 text-xs">
              {data.alerts.lowStock.length === 0 && data.alerts.warrantyExpiring.length === 0 ? (
                <p className="text-[#64748B]">No low-stock or warranty alerts right now.</p>
              ) : (
                <>
                  {data.alerts.lowStock.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2"
                    >
                      <span className="font-medium text-[#172033]">
                        Low Stock: {item.name} ({item.itemCode})
                      </span>
                      <Badge tone="warning">
                        {item.availableQty} / min {item.minStockLevel}
                      </Badge>
                    </div>
                  ))}
                  {data.alerts.warrantyExpiring.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                    >
                      <span className="font-medium text-[#172033]">
                        Warranty Expiring: {w.name}
                      </span>
                      <span className="text-[#64748B]">{formatDate(w.warrantyExpiry)}</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
                <Clock className="h-4 w-4 text-[#2563EB]" />
                Recent System Activity
              </h3>
              <Link href="/audit-logs" className="text-xs font-medium text-[#2563EB] hover:underline">
                View All
              </Link>
            </div>
            <div className="space-y-2.5 text-xs">
              {data.recentActivities.length === 0 ? (
                <p className="text-[#64748B]">No recent activities recorded.</p>
              ) : (
                data.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800"
                  >
                    <div>
                      <span className="font-medium text-[#172033] dark:text-slate-100">
                        {act.action}
                      </span>{" "}
                      <span className="text-[#64748B]">on {act.entity}</span>
                      <p className="text-[11px] text-[#64748B]">by {act.actor}</p>
                    </div>
                    <span className="text-[11px] text-[#64748B]">{formatDate(act.createdAt)}</span>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
