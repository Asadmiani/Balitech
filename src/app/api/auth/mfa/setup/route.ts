import { NextResponse } from "next/server";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { getSessionContext } from "@/lib/rbac";

export async function POST() {
  const ctx = await getSessionContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer: "BALITECH IT",
    label: ctx.username,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret,
  });

  const otpauthUrl = totp.toString();
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl);

  await prisma.user.update({
    where: { id: ctx.userId },
    data: {
      mfaSecretEncrypted: encryptSecret(secret.base32),
      mfaEnabled: false, // Enabled after verification
    },
  });

  return NextResponse.json({
    qrDataUrl,
    secret: secret.base32,
  });
}
