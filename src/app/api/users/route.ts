import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, requireApiPermission } from "@/lib/rbac";
import { createUserSchema } from "@/schemas/auth";

export async function GET() {
  const auth = await requireApiPermission("users:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      isActive: true,
      mfaEnabled: true,
      lastLoginAt: true,
      lastLoginIp: true,
      createdAt: true,
      userRoles: {
        include: { role: { select: { code: true, name: true } } },
      },
    },
  });

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      roles: u.userRoles.map((ur) => ur.role),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("users:manage");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { username, email, fullName, password, roleCodes, isActive } = parsed.data;
  const existing = await prisma.user.findFirst({
    where: { OR: [{ username }, { email }] },
  });
  if (existing) {
    return NextResponse.json({ error: "Username or email already exists" }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const roles = await prisma.role.findMany({ where: { code: { in: roleCodes } } });

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        username,
        email,
        fullName,
        passwordHash,
        isActive,
        mustChangePassword: true,
      },
    });
    await tx.userRole.createMany({
      data: roles.map((r) => ({ userId: created.id, roleId: r.id })),
    });
    return created;
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: auth.ctx.userId,
    action: "USER_CREATED",
    entity: "User",
    entityId: user.id,
    ipAddress,
    userAgent,
    newValues: { username, email, fullName, roleCodes, isActive },
  });

  return NextResponse.json(
    {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        isActive: user.isActive,
        roles: roles.map((r) => ({ code: r.code, name: r.name })),
      },
    },
    { status: 201 }
  );
}
