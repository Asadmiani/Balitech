import { NextRequest, NextResponse } from "next/server";
import * as OTPAuth from "otpauth";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { getRequestMeta, getSessionContext } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { mfaVerifySchema } from "@/schemas/auth";

export async function POST(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = mfaVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid TOTP code format" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: ctx.userId } });
  if (!user?.mfaSecretEncrypted) {
    return NextResponse.json({ error: "MFA setup not initiated" }, { status: 400 });
  }

  const secretBase32 = decryptSecret(user.mfaSecretEncrypted);
  const totp = new OTPAuth.TOTP({
    issuer: "BALITECH IT",
    label: user.username,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });

  const delta = totp.validate({ token: parsed.data.code, window: 1 });
  if (delta === null) {
    return NextResponse.json({ error: "Invalid verification code" }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: true },
    }),
    prisma.userSession.update({
      where: { id: ctx.sessionId },
      data: { mfaVerified: true },
    }),
  ]);

  const { ipAddress, userAgent } = await getRequestMeta();
  await recordAuditLog({
    userId: user.id,
    action: "MFA_ENABLED",
    entity: "User",
    entityId: user.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ success: true, mfaEnabled: true });
}
