import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";

const updateSettingSchema = z.object({
  currency: z.string().trim().min(3).max(10).optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  mfa_required_for_admins: z.enum(["true", "false"]).optional(),
});

export async function GET() {
  const auth = await requireApiPermission("settings:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const settings = await prisma.systemSetting.findMany({ orderBy: { key: "asc" } });
  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiPermission("settings:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = updateSettingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
  }

  const entries = Object.entries(parsed.data).filter(([, v]) => v !== undefined);
  for (const [key, value] of entries) {
    await prisma.systemSetting.upsert({
      where: { key },
      update: { value: String(value), updatedById: auth.ctx.userId },
      create: { key, value: String(value), updatedById: auth.ctx.userId },
    });
  }

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "SETTINGS_UPDATED",
    entity: "SystemSetting",
    ipAddress,
    userAgent,
    newValues: parsed.data,
  });

  return NextResponse.json({ success: true });
}
