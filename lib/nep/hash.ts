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

export type NepEventIntegrityRecord = {
  eventId: string;
  actorId: string | null;
  eventType: string;
  resourceType: string | null;
  resourceId: string | null;
  metadata: unknown;
  occurredAt: Date;
  previousHash: string | null;
  canonicalPayload: string;
  eventHash: string;
};

/** Verifies both the hash and that indexed/database columns still match the signed canonical payload. */
export function verifyNepEventRecord(record: NepEventIntegrityRecord): boolean {
  if (!verifyNepEventHash(record.canonicalPayload, record.eventHash)) return false;
  try {
    const payload = JSON.parse(record.canonicalPayload) as Record<string, unknown>;
    const expected = {
      version: 1,
      eventId: record.eventId,
      actorId: record.actorId,
      eventType: record.eventType,
      resourceType: record.resourceType,
      resourceId: record.resourceId,
      metadata: record.metadata,
      occurredAt: record.occurredAt.toISOString(),
      previousHash: record.previousHash,
    };
    return stableNepJson(payload) === record.canonicalPayload &&
      stableNepJson(payload) === stableNepJson(expected);
  } catch {
    return false;
  }
}
