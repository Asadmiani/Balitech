import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/crypto";
import { RoleCode } from "@prisma/client";

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-balitech_session" : "balitech_session";

export interface AuthContext {
  userId: string;
  username: string;
  email: string;
  fullName: string;
  roles: RoleCode[];
  permissions: Set<string>;
  sessionId: string;
  mfaVerified: boolean;
}

export async function getSessionContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.userSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          userRoles: {
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date() || !session.user.isActive) {
    return null;
  }

  const roles: RoleCode[] = [];
  const permissions = new Set<string>();

  for (const ur of session.user.userRoles) {
    roles.push(ur.role.code);
    for (const rp of ur.role.rolePermissions) {
      permissions.add(rp.permission.code);
    }
  }

  return {
    userId: session.user.id,
    username: session.user.username,
    email: session.user.email,
    fullName: session.user.fullName,
    roles,
    permissions,
    sessionId: session.id,
    mfaVerified: session.mfaVerified,
  };
}

export function hasPermission(ctx: AuthContext, permission: string): boolean {
  if (ctx.roles.includes("SUPER_ADMIN")) return true;
  return ctx.permissions.has(permission);
}

export async function requireApiPermission(
  permission: string
): Promise<{ ctx: AuthContext; errorResponse?: never } | { ctx?: never; errorResponse: NextResponse }> {
  const ctx = await getSessionContext();
  if (!ctx) {
    return {
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (!hasPermission(ctx, permission)) {
    return {
      errorResponse: NextResponse.json({ error: "Forbidden: insufficient permissions" }, { status: 403 }),
    };
  }
  return { ctx };
}

export async function getRequestMeta(): Promise<{ ipAddress: string | null; userAgent: string | null }> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  const ipAddress = forwarded ? forwarded.split(",")[0].trim() : h.get("x-real-ip");
  const userAgent = h.get("user-agent");
  return { ipAddress, userAgent };
}
