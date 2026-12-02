import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordHash",
  "token",
  "tokenHash",
  "mfaSecret",
  "mfaSecretEncrypted",
  "licenseKey",
  "licenseKeyEncrypted",
  "secret",
]);

function sanitizeAuditData(data: unknown): Prisma.InputJsonValue | undefined {
  if (data === null || data === undefined) return undefined;
  if (typeof data !== "object") return data as Prisma.InputJsonValue;
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeAuditData(item) ?? null) as Prisma.InputJsonValue;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(k)) {
      clean[k] = "[REDACTED]";
    } else if (v instanceof Date) {
      clean[k] = v.toISOString();
    } else if (typeof v === "object" && v !== null) {
      clean[k] = sanitizeAuditData(v);
    } else {
      clean[k] = v;
    }
  }
  return clean as Prisma.InputJsonValue;
}

export interface AuditInput {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  previousValues?: unknown;
  newValues?: unknown;
}

export async function recordAuditLog(
  input: AuditInput,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma;
  await client.auditLog.create({
    data: {
      userId: input.userId ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      previousValues: sanitizeAuditData(input.previousValues),
      newValues: sanitizeAuditData(input.newValues),
    },
  });
}
