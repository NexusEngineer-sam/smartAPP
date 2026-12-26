import "server-only";
import { randomUUID } from "node:crypto";
import { nepSha256, stableNepJson, normalizeNepMetadata } from "./hash";
export { verifyNepEventHash } from "./hash";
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

/** Append inside the caller's transaction; advisory lock serializes chain-head selection across app instances. */
export async function appendNepEvent(tx: DbTx, input: NepEventInput): Promise<NepAppendResult> {
  if (typeof input.eventType !== "string" || !/^[A-Z][A-Z0-9_]{2,79}$/.test(input.eventType)) throw new Error("Invalid NEP event type.");
  const normalizedMetadata = normalizeNepMetadata(input.metadata ?? {});
  const metadataJson = stableNepJson(normalizedMetadata);
  if (Buffer.byteLength(metadataJson, "utf8") > 8192) throw new Error("NEP event metadata exceeds 8 KB.");
  if (input.actorId !== null && (typeof input.actorId !== "string" || input.actorId.length === 0 || input.actorId.length > 190)) throw new Error("Invalid NEP actor ID.");
  if (input.resourceType != null && (typeof input.resourceType !== "string" || input.resourceType.length === 0 || input.resourceType.length > 80)) throw new Error("Invalid resource type.");
  if (input.resourceId != null && (typeof input.resourceId !== "string" || input.resourceId.length === 0 || input.resourceId.length > 190)) throw new Error("Invalid resource ID.");

  const occurredAt = input.occurredAt ?? new Date();
  if (!(occurredAt instanceof Date) || !Number.isFinite(occurredAt.getTime())) throw new Error("Invalid NEP occurrence timestamp.");

  await tx.$queryRaw`SELECT pg_advisory_xact_lock(731942, 260126)`;
  const heads = await tx.$queryRaw<Array<{ sequence: bigint; eventHash: string }>>`
    SELECT "sequence", "eventHash" FROM "NepEvent" ORDER BY "sequence" DESC LIMIT 1 FOR UPDATE
  `;
  const previousHash = heads[0]?.eventHash ?? null;
  const eventId = randomUUID();
  const canonicalPayload = stableNepJson({
    version: 1, eventId, actorId: input.actorId, eventType: input.eventType,
    resourceType: input.resourceType ?? null, resourceId: input.resourceId ?? null,
    metadata: normalizedMetadata, occurredAt: occurredAt.toISOString(), previousHash,
  });
  const eventHash = nepSha256(canonicalPayload);
  const rows = await tx.$queryRaw<Array<{ sequence: bigint; recordedAt: Date }>>`
    INSERT INTO "NepEvent" ("eventId", "actorId", "eventType", "resourceType", "resourceId", "metadata", "canonicalPayload", "previousHash", "eventHash", "occurredAt")
    VALUES (\${eventId}::uuid, \${input.actorId}, \${input.eventType}, \${input.resourceType ?? null}, \${input.resourceId ?? null}, \${metadataJson}::jsonb, \${canonicalPayload}, \${previousHash}, \${eventHash}, \${occurredAt})
    RETURNING "sequence", "recordedAt"
  `;
  const inserted = rows[0];
  if (!inserted || typeof inserted.sequence !== "bigint" || !(inserted.recordedAt instanceof Date) || !Number.isFinite(inserted.recordedAt.getTime())) {
    throw new Error("NEP event insert did not return a valid persisted record.");
  }
  return { eventId, sequence: inserted.sequence.toString(), eventHash, recordedAt: inserted.recordedAt };
}
export async function appendNepEventTransaction(prisma: PrismaClient, input: NepEventInput): Promise<NepAppendResult> {
  return prisma.$transaction((tx) => appendNepEvent(tx, input), { maxWait: 5000, timeout: 10000 });
}
