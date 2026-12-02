import React from "react";
import Link from "next/link";
import { Warehouse, PackageX, AlertTriangle } from "lucide-react";
import { requirePageAuth } from "@/lib/auth-page";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { Badge, Card } from "@/components/ui/primitives";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requirePageAuth("stock:view");
  const { tab = "all" } = await searchParams;
  const activeTab = ["all", "low-stock", "out-of-stock", "ledger"].includes(tab) ? tab : "all";

  const [transactions, items] = await Promise.all([
    prisma.stockTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        inventoryItem: true,
        performedBy: { select: { fullName: true } },
      },
    }),
    prisma.inventoryItem.findMany({
      where: { status: { not: "ARCHIVED" } },
      include: { category: { select: { name: true } } },
      orderBy: { availableQty: "asc" },
    }),
  ]);

  const valuation = items.reduce((sum, i) => sum + i.totalQty * Number(i.purchasePrice || 0), 0);
  const lowStockItems = items.filter((i) => i.availableQty > 0 && i.availableQty <= i.minStockLevel);
  const outOfStockItems = items.filter((i) => i.availableQty <= 0);

  const displayedItems =
    activeTab === "out-of-stock"
      ? outOfStockItems
      : activeTab === "low-stock"
      ? lowStockItems
      : items;

  const tabs = [
    { id: "all", label: `All (${items.length})` },
    { id: "low-stock", label: `Low Stock (${lowStockItems.length})` },
    { id: "out-of-stock", label: `Out of Stock (${outOfStockItems.length})` },
    { id: "ledger", label: `Stock Ledger (${transactions.length})` },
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
      pageTitle="Stock Management & Levels"
      breadcrumb={["BALITECH IT", "Stock Management"]}
    >
      <div className="space-y-5">
        <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <p className="text-xs text-[#64748B] dark:text-[#A5B4C7]">Total Active Stock Valuation</p>
            <p className="text-xl font-bold text-[#172033] dark:text-[#F1F5F9]">
              {formatCurrency(valuation)}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 p-1 dark:border-[#25374C] dark:bg-[#16283D]/50">
            {tabs.map((t) => (
              <Link
                key={t.id}
                href={`/stock?tab=${t.id}`}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  activeTab === t.id
                    ? "bg-[#F28C00] text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 dark:text-[#A5B4C7] dark:hover:bg-[#16283D]"
                )}
              >
                {t.label}
              </Link>
            ))}
          </div>
        </Card>

        {activeTab === "ledger" ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                  <tr>
                    <th className="px-4 py-3">Txn ID</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Prev</th>
                    <th className="px-4 py-3 text-right">New</th>
                    <th className="px-4 py-3">Performed By</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-[#64748B]">
                        <Warehouse className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                        No stock transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="px-4 py-3 font-mono font-medium text-[#2563EB]">
                          {t.transactionCode}
                        </td>
                        <td className="px-4 py-3 font-medium">{t.inventoryItem.name}</td>
                        <td className="px-4 py-3">
                          <Badge tone={t.type === "RECEIVE" || t.type === "RETURN" ? "success" : "warning"}>
                            {t.type}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">{t.quantity}</td>
                        <td className="px-4 py-3 text-right text-[#64748B]">{t.previousQty}</td>
                        <td className="px-4 py-3 text-right font-medium">{t.newQty}</td>
                        <td className="px-4 py-3">{t.performedBy.fullName}</td>
                        <td className="px-4 py-3">{formatDate(t.createdAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                  <tr>
                    <th className="px-4 py-3">Item Code</th>
                    <th className="px-4 py-3">Item Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Available</th>
                    <th className="px-4 py-3 text-right">Min Stock</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                  {displayedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[#64748B]">
                        {activeTab === "out-of-stock" ? (
                          <>
                            <PackageX className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                            No out-of-stock items right now.
                          </>
                        ) : activeTab === "low-stock" ? (
                          <>
                            <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                            No low-stock items right now.
                          </>
                        ) : (
                          <>
                            <Warehouse className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                            No inventory items recorded yet.
                          </>
                        )}
                      </td>
                    </tr>
                  ) : (
                    displayedItems.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3 font-mono font-medium text-[#2563EB]">
                          {item.itemCode}
                        </td>
                        <td className="px-4 py-3 font-medium text-[#172033] dark:text-[#F1F5F9]">
                          {item.name}
                        </td>
                        <td className="px-4 py-3">{item.category.name}</td>
                        <td className="px-4 py-3 text-right">{item.totalQty}</td>
                        <td className="px-4 py-3 text-right font-semibold">{item.availableQty}</td>
                        <td className="px-4 py-3 text-right text-[#64748B]">{item.minStockLevel}</td>
                        <td className="px-4 py-3">
                          <Badge
                            tone={
                              item.availableQty <= 0
                                ? "danger"
                                : item.availableQty <= item.minStockLevel
                                ? "warning"
                                : "success"
                            }
                          >
                            {item.availableQty <= 0
                              ? "OUT OF STOCK"
                              : item.availableQty <= item.minStockLevel
                              ? "LOW STOCK"
                              : "IN STOCK"}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
