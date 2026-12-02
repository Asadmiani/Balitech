import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/rbac";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    user: {
      id: ctx.userId,
      username: ctx.username,
      email: ctx.email,
      fullName: ctx.fullName,
      roles: ctx.roles,
      permissions: Array.from(ctx.permissions),
      mfaVerified: ctx.mfaVerified,
    },
  });
}
