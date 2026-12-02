import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  generateSessionToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "@/lib/crypto";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { computeInventoryStatus } from "@/schemas/inventory";
import { formatBusinessCode } from "@/lib/code-generator";

describe("BALITECH Security & Domain Core", () => {
  it("hashes and verifies passwords with Argon2id", async () => {
    const plain = "Balitech!StrongPass2026";
    const hashed = await hashPassword(plain);
    expect(hashed).toContain("$argon2id$");
    expect(await verifyPassword(hashed, plain)).toBe(true);
    expect(await verifyPassword(hashed, "WrongPassword")).toBe(false);
  });

  it("encrypts and decrypts sensitive secrets with AES-256-GCM", () => {
    const secret = "XXXX-YYYY-ZZZZ-1234";
    const encrypted = encryptSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted)).toBe(secret);
  });

  it("hashes session tokens deterministically", () => {
    const tok = generateSessionToken();
    expect(tok.length).toBe(64);
    expect(hashToken(tok)).toBe(hashToken(tok));
    expect(hashToken(tok)).not.toBe(tok);
  });

  it("enforces login rate limiting", () => {
    const key = "test:ip:user";
    resetRateLimit(key);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit(key, 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("computes Out of Stock strictly from available quantity", () => {
    expect(computeInventoryStatus(0, 2)).toBe("OUT_OF_STOCK");
    expect(computeInventoryStatus(2, 2)).toBe("LOW_STOCK");
    expect(computeInventoryStatus(10, 2)).toBe("IN_STOCK");
  });

  it("formats business codes with 6-digit padding", () => {
    expect(formatBusinessCode("BAL-ASSET", 21)).toBe("BAL-ASSET-000021");
    expect(formatBusinessCode("BAL-IT", 1)).toBe("BAL-IT-000001");
  });
});
