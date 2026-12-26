import test from "node:test";
import assert from "node:assert/strict";
import { runNepCheckpointWorkerOnce, type NepCheckpointJob, type NepCheckpointJobQueue } from "./worker";
import type { NepCheckpointPublishResult } from "./publisher";
import type { NepCheckpointPayload, NepTrustedSigningKey } from "./checkpoint";

const payload: NepCheckpointPayload = {
  protocol: "NEXUS-NEP-CHECKPOINT", version: 1, ledger: "NepEvent",
  chainId: "nexus-worker-test", firstSequence: "1", headSequence: "1",
  headEventHash: "a".repeat(64), previousCheckpointDigest: null,
  issuedAt: "2026-12-26T08:00:00.000Z", signingKeyId: "worker-key",
  signatureAlgorithm: "ED25519",
};
const trustedKey = {
  keyId: "worker-key", publicKey: {} as never, purpose: "NEP_CHECKPOINT",
  status: "ACTIVE", validFrom: "2026-01-01T00:00:00.000Z", validUntil: null,
} as NepTrustedSigningKey;
const job: NepCheckpointJob = { id: "job-1", idempotencyKey: "chain:1", attempt: 1, payload };
const success: NepCheckpointPublishResult = {
  status: "PUBLISHED_AND_READBACK_VERIFIED", digest: "b".repeat(64),
  receipt: { objectKey: "x", versionId: "v1", retentionMode: "COMPLIANCE", retainUntil: "2036-01-01T00:00:00.000Z" },
};

function harness(options: { claimed?: NepCheckpointJob | null; publish?: NepCheckpointPublishResult; throwSigner?: boolean } = {}) {
  const calls: Array<{ action: string; data?: unknown }> = [];
  const queue: NepCheckpointJobQueue = {
    async claim(input) { calls.push({ action: "claim", data: input }); return options.claimed === undefined ? job : options.claimed; },
    async complete(j, result) { calls.push({ action: "complete", data: { id: j.id, result } }); },
    async retry(j, data) { calls.push({ action: "retry", data: { id: j.id, ...data } }); },
    async deadLetter(j, data) { calls.push({ action: "deadLetter", data: { id: j.id, ...data } }); },
  };
  const signer = {
    keyId: "worker-key",
    async sign() { if (options.throwSigner) throw new Error("provider secret must not be exposed"); return ""; },
  };
  const rangeVerifier = { async verifyRange() { return { valid: false as const, reason: "not used" }; } };
  const store = { async putIfAbsent() { throw new Error("not used"); }, async get() { return null; } };
  return { calls, queue, signer, rangeVerifier, store, options };
}

test("returns NO_JOB when queue has no eligible work", async () => {
  const h = harness({ claimed: null });
  const result = await runNepCheckpointWorkerOnce({ ...h, trustedKey });
  assert.deepEqual(result, { status: "NO_JOB" });
});

test("acknowledges only verified publisher success", async () => {
  const h = harness({ publish: success });
  const result = await runNepCheckpointWorkerOnce({
    ...h, trustedKey,
    rangeVerifier: { async verifyRange() { return { valid: true as const }; } },
    signer: { keyId: "worker-key", async sign() { return "invalid-signature"; } },
  });
  assert.equal(result.status, "DEAD_LETTERED");
});

test("retries provider exceptions with bounded exponential backoff and safe reason code", async () => {
  const h = harness({ throwSigner: true });
  const result = await runNepCheckpointWorkerOnce({
    ...h, trustedKey,
    rangeVerifier: { async verifyRange() { return { valid: true as const }; } },
    store: { async putIfAbsent() { throw new Error("unused"); }, async get() { return null; } },
    random: () => 0,
  });
  assert.deepEqual(result, { status: "RETRY_SCHEDULED", jobId: "job-1", delayMs: 5_000 });
  assert.deepEqual(h.calls[1], { action: "retry", data: { id: "job-1", delayMs: 5_000, reasonCode: "Error" } });
});

test("dead-letters malformed jobs instead of attempting publication", async () => {
  const h = harness({ claimed: { ...job, attempt: 0 } });
  const result = await runNepCheckpointWorkerOnce({ ...h, trustedKey });
  assert.deepEqual(result, { status: "DEAD_LETTERED", jobId: "job-1", reasonCode: "MALFORMED_JOB" });
});
