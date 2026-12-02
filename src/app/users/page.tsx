"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, UserCog } from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";

interface UserRow {
  id: string;
  username: string;
  email: string;
  fullName: string;
  isActive: boolean;
  mfaEnabled: boolean;
  roles: { code: string; name: string }[];
}

export default function UsersPage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    username: "",
    email: "",
    fullName: "",
    password: "",
    roleCode: "IT_TECHNICIAN",
  });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [meRes, uRes] = await Promise.all([fetch("/api/auth/me"), fetch("/api/users")]);
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: form.username,
        email: form.email,
        fullName: form.fullName,
        password: form.password,
        roleCodes: [form.roleCode],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Failed to create user");
      return;
    }
    setShowNew(false);
    setForm({ username: "", email: "", fullName: "", password: "", roleCode: "IT_TECHNICIAN" });
    await load();
  }

  async function toggleActive(u: UserRow) {
    await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    await load();
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle="User & Role Management"
      breadcrumb={["BALITECH IT", "User Management"]}
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Button onClick={() => setShowNew((s) => !s)}>
            <Plus className="h-4 w-4" />
            Create Authorized User
          </Button>
        </div>

        {showNew && (
          <Card className="p-5">
            {error && <p className="mb-3 text-xs text-[#DC2626]">{error}</p>}
            <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                required
                placeholder="Username *"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
              <Input
                required
                type="email"
                placeholder="Email *"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <Input
                required
                placeholder="Full Name *"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
              <Input
                required
                type="password"
                placeholder="Initial Password (min 10 chars) *"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <Select
                value={form.roleCode}
                onChange={(e) => setForm({ ...form, roleCode: e.target.value })}
              >
                <option value="SUPER_ADMIN">Super Administrator</option>
                <option value="IT_ADMIN">IT Administrator</option>
                <option value="IT_TECHNICIAN">IT Technician</option>
                <option value="INVENTORY_MANAGER">Inventory Manager</option>
                <option value="VIEWER_AUDITOR">Viewer / Auditor</option>
              </Select>
              <div className="flex gap-2">
                <Button type="submit">Create User</Button>
                <Button type="button" variant="outline" onClick={() => setShowNew(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        <Card className="overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-slate-800 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Full Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">MFA</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#64748B]">
                    <UserCog className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                    No users found or insufficient permissions.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-mono font-medium">{u.username}</td>
                    <td className="px-4 py-3">{u.fullName}</td>
                    <td className="px-4 py-3">{u.roles.map((r) => r.name).join(", ")}</td>
                    <td className="px-4 py-3">
                      <Badge tone={u.mfaEnabled ? "success" : "warning"}>
                        {u.mfaEnabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={u.isActive ? "success" : "danger"}>
                        {u.isActive ? "Active" : "Deactivated"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Button size="sm" variant="outline" onClick={() => toggleActive(u)}>
                        {u.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      </div>
    </AppShell>
  );
}
