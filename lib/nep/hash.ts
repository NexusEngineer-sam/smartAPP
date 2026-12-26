import { createHash } from "node:crypto";

export function stableNepJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value) ?? "null";
  if (typeof value === "number") return Number.isFinite(value) ? (JSON.stringify(value) ?? "null") : "null";
  if (Array.isArray(value)) return "[" + value.map(stableNepJson).join(",") + "]";
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return "{" + Object.keys(record).sort().map((key) => JSON.stringify(key) + ":" + stableNepJson(record[key])).join(",") + "}";
  }
  throw new Error("NEP metadata must contain JSON-compatible values only.");
}

export function nepSha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function verifyNepEventHash(canonicalPayload: string, expectedHash: string): boolean {
  return /^[a-f0-9]{64}$/.test(expectedHash) && nepSha256(canonicalPayload) === expectedHash;
}
