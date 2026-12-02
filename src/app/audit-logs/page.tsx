import React from "react";
import { FileClock } from "lucide-react";
import { requirePageAuth } from "@/lib/auth-page";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { Badge, Card } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

export default async function AuditLogsPage() {
  const ctx = await requirePageAuth("audit:view");

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 150,
    include: { user: { select: { username: true, fullName: true } } },
  });

  return (
    <AppShell
      user={{
        id: ctx.userId,
        username: ctx.username,
        fullName: ctx.fullName,
        email: ctx.email,
        roles: ctx.roles,
      }}
      pageTitle="Audit Logs"
      breadcrumb={["BALITECH IT", "Audit Logs"]}
    >
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-[#64748B] dark:border-slate-800 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#64748B]">
                    <FileClock className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                    No audit records found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 text-[#64748B]">{formatDate(log.createdAt)}</td>
                    <td className="px-4 py-3 font-medium">
                      {log.user?.fullName || log.user?.username || "System"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={log.action.includes("FAILED") ? "danger" : "blue"}>
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{log.entity}</td>
                    <td className="px-4 py-3 font-mono text-[#64748B]">{log.ipAddress || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
