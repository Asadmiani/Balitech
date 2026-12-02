import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestMeta, getSessionContext, SESSION_COOKIE_NAME } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

export async function POST() {
  const ctx = await getSessionContext();
  const { ipAddress, userAgent } = await getRequestMeta();

  if (ctx) {
    await prisma.userSession.update({
      where: { id: ctx.sessionId },
      data: { revokedAt: new Date() },
    });
    await recordAuditLog({
      userId: ctx.userId,
      action: "LOGOUT",
      entity: "UserSession",
      entityId: ctx.sessionId,
      ipAddress,
      userAgent,
    });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
