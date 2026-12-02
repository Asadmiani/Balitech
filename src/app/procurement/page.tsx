"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart, Plus, CheckCircle2, Store } from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { formatCurrency, formatDate, cn } from "@/lib/utils";

interface PurchaseRequestRow {
  id: string;
  requestCode: string;
  title: string;
  estimatedCost: string | null;
  status: string;
  createdAt: string;
  requestedBy: { fullName: string };
}

interface PurchaseOrderRow {
  id: string;
  poCode: string;
  status: string;
  totalAmount: string;
  orderDate: string;
  vendor: { name: string };
}

interface VendorRow {
  id: string;
  vendorCode: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
}

export default function ProcurementPage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [subTab, setSubTab] = useState<"orders" | "vendors">("orders");
  const [requests, setRequests] = useState<PurchaseRequestRow[]>([]);
  const [orders, setOrders] = useState<PurchaseOrderRow[]>([]);
  const [vendors, setVendors] = useState<VendorRow[]>([]);

  const [showNewPR, setShowNewPR] = useState(false);
  const [title, setTitle] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");

  const [showNewVendor, setShowNewVendor] = useState(false);
  const [vendorForm, setVendorForm] = useState({ name: "", contactName: "", email: "", phone: "" });

  const load = useCallback(async () => {
    const [meRes, procRes, vendRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/procurement"),
      fetch("/api/vendors"),
    ]);
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    if (procRes.ok) {
      const d = await procRes.json();
      setRequests(d.requests || []);
      setOrders(d.orders || []);
    }
    if (vendRes.ok) {
      setVendors((await vendRes.json()).vendors || []);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreatePR(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/procurement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        estimatedCost: estimatedCost ? Number(estimatedCost) : null,
      }),
    });
    if (res.ok) {
      setShowNewPR(false);
      setTitle("");
      setEstimatedCost("");
      await load();
    }
  }

  async function handleCreateVendor(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(vendorForm),
    });
    if (res.ok) {
      setShowNewVendor(false);
      setVendorForm({ name: "", contactName: "", email: "", phone: "" });
      await load();
    }
  }

  async function approvePR(requestId: string) {
    await fetch("/api/procurement", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "APPROVE", requestId }),
    });
    await load();
  }

  async function receivePO(poId: string) {
    await fetch(`/api/procurement/orders/${poId}/receive`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await load();
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle="Procurement & Vendors"
      breadcrumb={["BALITECH IT", "Procurement"]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1.5 rounded-lg border border-slate-200 bg-white/88 p-1 dark:border-[#25374C] dark:bg-[#101F33]/88">
            <button
              type="button"
              onClick={() => setSubTab("orders")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                subTab === "orders"
                  ? "bg-[#F28C00] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 dark:text-[#A5B4C7] dark:hover:bg-[#16283D]"
              )}
            >
              Purchase Orders
            </button>
            <button
              type="button"
              onClick={() => setSubTab("vendors")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                subTab === "vendors"
                  ? "bg-[#F28C00] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 dark:text-[#A5B4C7] dark:hover:bg-[#16283D]"
              )}
            >
              Vendors ({vendors.length})
            </button>
          </div>

          {subTab === "orders" ? (
            <Button onClick={() => setShowNewPR((s) => !s)} className="bg-[#F28C00] hover:bg-[#E97800]">
              <Plus className="h-4 w-4" />
              New Purchase Request
            </Button>
          ) : (
            <Button onClick={() => setShowNewVendor((s) => !s)} className="bg-[#F28C00] hover:bg-[#E97800]">
              <Plus className="h-4 w-4" />
              Add Vendor
            </Button>
          )}
        </div>

        {subTab === "orders" ? (
          <>
            <p className="text-xs text-[#64748B] dark:text-[#A5B4C7]">
              Stock quantities increase only after authorized Goods Receiving on a Purchase Order.
            </p>

            {showNewPR && (
              <Card className="p-5">
                <form onSubmit={handleCreatePR} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    required
                    placeholder="Purchase Request Title *"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="Estimated Cost"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <Button type="submit">Submit Request</Button>
                    <Button type="button" variant="outline" onClick={() => setShowNewPR(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold">Purchase Requests</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:text-[#A5B4C7]">
                    <tr>
                      <th className="py-2 pr-4">Request ID</th>
                      <th className="py-2 pr-4">Title</th>
                      <th className="py-2 pr-4">Est. Cost</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                    {requests.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[#64748B]">
                          <ShoppingCart className="mx-auto mb-2 h-5 w-5 text-slate-400" />
                          No purchase requests yet.
                        </td>
                      </tr>
                    ) : (
                      requests.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 pr-4 font-mono text-[#2563EB]">{r.requestCode}</td>
                          <td className="py-2.5 pr-4 font-medium">{r.title}</td>
                          <td className="py-2.5 pr-4">{formatCurrency(r.estimatedCost)}</td>
                          <td className="py-2.5 pr-4">
                            <Badge tone={r.status === "APPROVED" ? "success" : "blue"}>
                              {r.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-4">{formatDate(r.createdAt)}</td>
                          <td className="py-2.5">
                            {r.status === "SUBMITTED" && (
                              <Button size="sm" variant="outline" onClick={() => approvePR(r.id)}>
                                Approve
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold">Purchase Orders & Goods Receiving</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:text-[#A5B4C7]">
                    <tr>
                      <th className="py-2 pr-4">PO Code</th>
                      <th className="py-2 pr-4">Vendor</th>
                      <th className="py-2 pr-4">Total</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Order Date</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-[#64748B]">
                          No purchase orders issued yet.
                        </td>
                      </tr>
                    ) : (
                      orders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-2.5 pr-4 font-mono text-[#2563EB]">{o.poCode}</td>
                          <td className="py-2.5 pr-4">{o.vendor.name}</td>
                          <td className="py-2.5 pr-4">{formatCurrency(o.totalAmount)}</td>
                          <td className="py-2.5 pr-4">
                            <Badge tone={o.status === "RECEIVED" ? "success" : "warning"}>
                              {o.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-4">{formatDate(o.orderDate)}</td>
                          <td className="py-2.5">
                            {o.status !== "RECEIVED" && (
                              <Button size="sm" onClick={() => receivePO(o.id)}>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Receive Goods
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : (
          <>
            {showNewVendor && (
              <Card className="p-5">
                <form onSubmit={handleCreateVendor} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <Input
                    required
                    placeholder="Vendor Name *"
                    value={vendorForm.name}
                    onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                  />
                  <Input
                    placeholder="Contact Person"
                    value={vendorForm.contactName}
                    onChange={(e) => setVendorForm({ ...vendorForm, contactName: e.target.value })}
                  />
                  <Input
                    type="email"
                    placeholder="Email"
                    value={vendorForm.email}
                    onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })}
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="Phone"
                      value={vendorForm.phone}
                      onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })}
                    />
                    <Button type="submit">Save</Button>
                  </div>
                </form>
              </Card>
            )}

            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#A5B4C7]">
                    <tr>
                      <th className="px-4 py-3">Vendor ID</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Phone</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#25374C]">
                    {vendors.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-[#64748B]">
                          <Store className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                          No vendors registered yet.
                        </td>
                      </tr>
                    ) : (
                      vendors.map((v) => (
                        <tr key={v.id}>
                          <td className="px-4 py-3 font-mono text-[#2563EB]">{v.vendorCode}</td>
                          <td className="px-4 py-3 font-medium">{v.name}</td>
                          <td className="px-4 py-3">{v.contactName || "—"}</td>
                          <td className="px-4 py-3">{v.email || "—"}</td>
                          <td className="px-4 py-3">{v.phone || "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
