"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { AppShell, ShellUser } from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);

  const load = useCallback(async () => {
    const [meRes, nRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/notifications"),
    ]);
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    setUser((await meRes.json()).user);
    if (nRes.ok) setNotifications((await nRes.json()).notifications || []);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await load();
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      pageTitle="Notifications"
      breadcrumb={["BALITECH IT", "Notifications"]}
    >
      <div className="space-y-4">
        <div className="flex justify-end">
          <Button variant="outline" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        </div>

        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#64748B]">
              <Bell className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="flex items-start justify-between gap-4 p-4 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#172033] dark:text-white">
                      {n.title}
                    </span>
                    {!n.isRead && <Badge tone="blue">New</Badge>}
                  </div>
                  <p className="mt-1 text-[#64748B]">{n.message}</p>
                </div>
                <span className="shrink-0 text-[11px] text-[#64748B]">
                  {formatDate(n.createdAt)}
                </span>
              </div>
            ))
          )}
        </Card>
      </div>
    </AppShell>
  );
}
