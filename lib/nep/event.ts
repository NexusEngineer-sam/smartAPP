import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";

type DbTx = Prisma.TransactionClient;
export type NepEventInput = {
  actorId: string | null;
  eventType: string;
  resourceType?: string | null;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  occurredAt?: Date;
};
export type NepAppendResult = { eventId: string; sequence: string; eventHash: string; recordedAt: Date };

function stableJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value) ?? "null";
  if (typeof value === "number") return Number.isFinite(value) ? (JSON.stringify(value) ?? "null") : "null";
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return "{" + Object.keys(record).sort().map((key) => JSON.stringify(key) + ":" + stableJson(record[key])).join(",") + "}";
  }
  throw new Error("NEP metadata must contain JSON-compatible values only.");
}
function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Append inside the caller's transaction; advisory lock serializes chain-head selection across app instances. */
export async function appendNepEvent(tx: DbTx, input: NepEventInput): Promise<NepAppendResult> {
  if (!/^[A-Z][A-Z0-9_]{2,79}$/.test(input.eventType)) throw new Error("Invalid NEP event type.");
  const rawMetadata = input.metadata ?? {};
  if (rawMetadata === null || Array.isArray(rawMetadata) || Object.getPrototypeOf(rawMetadata) !== Object.prototype) {
    throw new Error("NEP metadata must be a plain JSON object.");
  }
  let normalizedMetadata: Record<string, unknown>;
  try {
    const serialized = JSON.stringify(rawMetadata);
    if (!serialized) throw new Error("Metadata is not serializable.");
    normalizedMetadata = JSON.parse(serialized) as Record<string, unknown>;
  } catch {
    throw new Error("NEP metadata must contain valid JSON-compatible values only.");
  }
  const metadataJson = stableJson(normalizedMetadata);
  if (Buffer.byteLength(metadataJson, "utf8") > 8192) throw new Error("NEP event metadata exceeds 8 KB.");
  if (input.resourceType && input.resourceType.length > 80) throw new Error("Invalid resource type.");
  if (input.resourceId && input.resourceId.length > 190) throw new Error("Invalid resource ID.");

  await tx.$queryRaw`SELECT pg_advisory_xact_lock(731942, 260126)`;
  const heads = await tx.$queryRaw<Array<{ sequence: bigint; eventHash: string }>>`
    SELECT "sequence", "eventHash" FROM "NepEvent" ORDER BY "sequence" DESC LIMIT 1 FOR UPDATE
  `;
  const previousHash = heads[0]?.eventHash ?? null;
  const eventId = randomUUID();
  const occurredAt = input.occurredAt ?? new Date();
  const canonicalPayload = stableJson({
    version: 1, eventId, actorId: input.actorId, eventType: input.eventType,
    resourceType: input.resourceType ?? null, resourceId: input.resourceId ?? null,
    metadata: normalizedMetadata, occurredAt: occurredAt.toISOString(), previousHash,
  });
  const eventHash = sha256(canonicalPayload);
  const rows = await tx.$queryRaw<Array<{ sequence: bigint; recordedAt: Date }>>`
    INSERT INTO "NepEvent" ("eventId", "actorId", "eventType", "resourceType", "resourceId", "metadata", "canonicalPayload", "previousHash", "eventHash", "occurredAt")
    VALUES (\${eventId}::uuid, \${input.actorId}, \${input.eventType}, \${input.resourceType ?? null}, \${input.resourceId ?? null}, \${metadataJson}::jsonb, \${canonicalPayload}, \${previousHash}, \${eventHash}, \${occurredAt})
    RETURNING "sequence", "recordedAt"
  `;
  return { eventId, sequence: rows[0].sequence.toString(), eventHash, recordedAt: rows[0].recordedAt };
}
export async function appendNepEventTransaction(prisma: PrismaClient, input: NepEventInput): Promise<NepAppendResult> {
  return prisma.$transaction((tx) => appendNepEvent(tx, input), { maxWait: 5000, timeout: 10000 });
}
export function verifyNepEventHash(canonicalPayload: string, expectedHash: string): boolean {
  return /^[a-f0-9]{64}$/.test(expectedHash) && sha256(canonicalPayload) === expectedHash;
}
