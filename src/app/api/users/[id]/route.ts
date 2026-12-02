import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { updateUserSchema } from "@/schemas/auth";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("users:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const body = await req.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({
    where: { id },
    include: { userRoles: { include: { role: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { fullName, email, isActive, roleCodes, newPassword } = parsed.data;
  const passwordHash = newPassword ? await hashPassword(newPassword) : undefined;

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id },
      data: {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(email !== undefined ? { email } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(passwordHash ? { passwordHash, mustChangePassword: true } : {}),
      },
    });

    if (roleCodes) {
      const roles = await tx.role.findMany({ where: { code: { in: roleCodes } } });
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({
        data: roles.map((r) => ({ userId: id, roleId: r.id })),
      });
    }

    // Revoke active sessions if deactivated or password reset
    if (isActive === false || passwordHash) {
      await tx.userSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return u;
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "USER_UPDATED",
    entity: "User",
    entityId: id,
    ipAddress,
    userAgent,
    previousValues: {
      fullName: existing.fullName,
      email: existing.email,
      isActive: existing.isActive,
      roles: existing.userRoles.map((ur) => ur.role.code),
    },
    newValues: {
      fullName: updated.fullName,
      email: updated.email,
      isActive: updated.isActive,
      roleCodes,
      passwordReset: Boolean(newPassword),
    },
  });

  return NextResponse.json({ success: true });
}
