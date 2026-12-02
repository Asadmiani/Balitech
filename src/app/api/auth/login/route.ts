import { NextRequest, NextResponse } from "next/server";
import * as OTPAuth from "otpauth";
import { prisma } from "@/lib/prisma";
import { decryptSecret, generateSessionToken, hashToken, verifyPassword } from "@/lib/crypto";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, SESSION_COOKIE_NAME } from "@/lib/rbac";
import { loginSchema } from "@/schemas/auth";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid login payload", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { identifier, password, rememberMe, totpCode } = parsed.data;
    const { ipAddress, userAgent } = await getRequestMeta();

    const rateKey = `login:${ipAddress || "unknown"}:${identifier.toLowerCase()}`;
    const rate = checkRateLimit(rateKey, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: { equals: identifier, mode: "insensitive" } },
          { email: { equals: identifier, mode: "insensitive" } },
        ],
      },
      include: {
        userRoles: { include: { role: true } },
      },
    });

    if (!user) {
      await recordAuditLog({
        action: "LOGIN_FAILED",
        entity: "User",
        ipAddress,
        userAgent,
        newValues: { identifier, reason: "USER_NOT_FOUND" },
      });
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    if (!user.isActive) {
      await recordAuditLog({
        userId: user.id,
        action: "LOGIN_FAILED",
        entity: "User",
        entityId: user.id,
        ipAddress,
        userAgent,
        newValues: { reason: "ACCOUNT_DEACTIVATED" },
      });
      return NextResponse.json({ error: "Account is deactivated. Contact IT Administrator." }, { status: 403 });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json(
        { error: "Account temporarily locked due to repeated failed attempts. Try again later." },
        { status: 423 }
      );
    }

    const validPassword = await verifyPassword(user.passwordHash, password);
    if (!validPassword) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null,
        },
      });
      await recordAuditLog({
        userId: user.id,
        action: "LOGIN_FAILED",
        entity: "User",
        entityId: user.id,
        ipAddress,
        userAgent,
        newValues: { failedLoginAttempts: nextAttempts, locked: shouldLock },
      });
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    // Check TOTP MFA if enabled
    if (user.mfaEnabled && user.mfaSecretEncrypted) {
      if (!totpCode) {
        return NextResponse.json({ mfaRequired: true, message: "MFA verification code required" }, { status: 200 });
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
      const delta = totp.validate({ token: totpCode, window: 1 });
      if (delta === null) {
        await recordAuditLog({
          userId: user.id,
          action: "MFA_FAILED",
          entity: "User",
          entityId: user.id,
          ipAddress,
          userAgent,
        });
        return NextResponse.json({ error: "Invalid MFA verification code" }, { status: 401 });
      }
    }

    // Create server-side session
    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);
    const maxAgeSeconds = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 12;
    const expiresAt = new Date(Date.now() + maxAgeSeconds * 1000);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
          lastLoginIp: ipAddress,
        },
      }),
      prisma.userSession.create({
        data: {
          userId: user.id,
          tokenHash,
          mfaVerified: user.mfaEnabled,
          ipAddress,
          userAgent,
          rememberMe,
          expiresAt,
        },
      }),
    ]);

    resetRateLimit(rateKey);

    await recordAuditLog({
      userId: user.id,
      action: "LOGIN_SUCCESS",
      entity: "UserSession",
      entityId: user.id,
      ipAddress,
      userAgent,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        roles: user.userRoles.map((ur) => ur.role.code),
        mustChangePassword: user.mustChangePassword,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: maxAgeSeconds,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
