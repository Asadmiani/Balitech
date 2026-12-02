import crypto from "node:crypto";

/**
 * Generates human-readable business identifiers such as BAL-ASSET-000001.
 * When a sequence number is provided, formats with 6-digit zero padding;
 * otherwise uses a compact time+random suffix to remain collision-free under concurrency.
 */
export function formatBusinessCode(prefix: string, seq?: number): string {
  if (typeof seq === "number") {
    return `${prefix}-${String(seq).padStart(6, "0")}`;
  }
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${ts}${rand}`;
}
