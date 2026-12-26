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

/**
 * Clone and validate metadata without invoking toJSON hooks or silently dropping
 * undefined/function/symbol values. Only finite JSON primitives, dense arrays,
 * and plain objects are accepted.
 */
export function normalizeNepMetadata(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype) {
    throw new Error("NEP metadata must be a plain JSON object.");
  }
  const ancestors = new Set<object>();
  const clone = (item: unknown): unknown => {
    if (item === null || typeof item === "string" || typeof item === "boolean") return item;
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw new Error("NEP metadata numbers must be finite.");
      return item;
    }
    if (typeof item !== "object") throw new Error("NEP metadata must contain JSON-compatible values only.");
    if (ancestors.has(item)) throw new Error("NEP metadata cannot contain circular references.");
    ancestors.add(item);
    try {
      if (Array.isArray(item)) {
        const result: unknown[] = [];
        for (let index = 0; index < item.length; index++) {
          if (!Object.prototype.hasOwnProperty.call(item, index)) {
            throw new Error("NEP metadata arrays must not contain empty slots.");
          }
          result.push(clone(item[index]));
        }
        return result;
      }
      const prototype = Object.getPrototypeOf(item);
      if (prototype !== Object.prototype && prototype !== null) {
        throw new Error("NEP metadata objects must be plain objects.");
      }
      const result: Record<string, unknown> = {};
      for (const key of Object.keys(item)) {
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !("value" in descriptor)) {
          throw new Error("NEP metadata cannot contain accessor properties.");
        }
        result[key] = clone(descriptor.value);
      }
      return result;
    } finally {
      ancestors.delete(item);
    }
  };
  return clone(value) as Record<string, unknown>;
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
