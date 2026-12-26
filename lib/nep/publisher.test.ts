import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { stableNepJson, nepSha256 } from "./hash";
import { publishNepCheckpoint, type NepCheckpointStore, type NepCheckpointStorageReceipt } from "./publisher";
import type { NepCheckpointEnvelope, NepCheckpointPayload, NepTrustedSigningKey } from "./checkpoint";

const pair = generateKeyPairSync("ed25519");
const trustedKey: NepTrustedSigningKey = {
  keyId: "publisher-test-key",
  publicKey: pair.publicKey,
  purpose: "NEP_CHECKPOINT",
  status: "ACTIVE",
  validFrom: "2026-01-01T00:00:00.000Z",
  validUntil: null,
};
const payload: NepCheckpointPayload = {
  protocol: "NEXUS-NEP-CHECKPOINT",
  version: 1,
  ledger: "NepEvent",
  chainId: "nexus-test-01",
  firstSequence: "1",
  headSequence: "5",
  headEventHash: "a".repeat(64),
  previousCheckpointDigest: null,
  issuedAt: "2026-12-26T08:00:00.000Z",
  signingKeyId: trustedKey.keyId,
  signatureAlgorithm: "ED25519",
};
const receipt: NepCheckpointStorageReceipt = {
  objectKey: "nep/v1/nexus-test-01/5.json",
  versionId: "immutable-version-1",
  retentionMode: "COMPLIANCE",
  retainUntil: "2036-01-01T00:00:00.000Z",
};

function makeStore(options: { mutateReadback?: boolean; wrongVersion?: boolean } = {}): NepCheckpointStore {
  const objects = new Map<string, { envelope: NepCheckpointEnvelope; receipt: NepCheckpointStorageReceipt }>();
  return {
    async putIfAbsent(key, envelope) {
      if (objects.has(key)) return { created: false, receipt: objects.get(key)!.receipt };
      const objectReceipt = { ...receipt, objectKey: key };
      objects.set(key, { envelope, receipt: objectReceipt });
      return { created: true, receipt: objectReceipt };
    },
    async get(key) {
      const found = objects.get(key);
      if (!found) return null;
      if (options.mutateReadback) {
        return {
          envelope: { ...found.envelope, payload: { ...found.envelope.payload, headSequence: "6" } },
          receipt: options.wrongVersion ? { ...found.receipt, versionId: "other-version" } : found.receipt,
        };
      }
      return found;
    },
  };
}

function dependencies(store = makeStore(), rangeValid = true) {
  return {
    payload,
    signer: {
      keyId: trustedKey.keyId,
      async sign(message: Uint8Array) {
        return sign(null, Buffer.from(message), pair.privateKey).toString("base64url");
      },
    },
    trustedKey,
    rangeVerifier: {
      async verifyRange() {
        return rangeValid ? { valid: true as const } : { valid: false as const, reason: "event link mismatch" };
      },
    },
    store,
  };
}

test("publishes only after range verification, local signature verification and immutable readback", async () => {
  const result = await publishNepCheckpoint(dependencies());
  assert.equal(result.status, "PUBLISHED_AND_READBACK_VERIFIED");
  if (result.status === "PUBLISHED_AND_READBACK_VERIFIED") {
    assert.equal(result.digest, nepSha256(stableNepJson(payload)));
    assert.equal(result.receipt.versionId, receipt.versionId);
  }
});

test("refuses to sign/publish an unverified event range", async () => {
  const result = await publishNepCheckpoint(dependencies(makeStore(), false));
  assert.deepEqual(result, { status: "RANGE_VERIFICATION_FAILED", reason: "event link mismatch" });
});

test("rejects a signer whose identity does not match the pinned trust key", async () => {
  const input = dependencies();
  input.signer.keyId = "unexpected-key";
  assert.deepEqual(await publishNepCheckpoint(input), { status: "SIGNER_KEY_MISMATCH" });
});

test("detects modified external object during readback", async () => {
  const result = await publishNepCheckpoint(dependencies(makeStore({ mutateReadback: true })));
  assert.deepEqual(result, { status: "OBJECT_CONFLICT" });
});

test("does not accept a storage receipt without a confirmed retention window", async () => {
  const store = makeStore();
  const noRetention: NepCheckpointStore = {
    ...store,
    async putIfAbsent(key, envelope) {
      const result = await store.putIfAbsent(key, envelope);
      return { ...result, receipt: { ...result.receipt, retainUntil: "invalid" } };
    },
  };
  const result = await publishNepCheckpoint(dependencies(noRetention));
  assert.deepEqual(result, { status: "STORAGE_RETENTION_UNCONFIRMED" });
});

test("treats a repeated conditional-create as idempotent only after readback", async () => {
  const store = makeStore();
  const first = await publishNepCheckpoint(dependencies(store));
  const second = await publishNepCheckpoint(dependencies(store));
  assert.equal(first.status, "PUBLISHED_AND_READBACK_VERIFIED");
  assert.equal(second.status, "ALREADY_PUBLISHED_AND_VERIFIED");
});

test("rejects a receipt for a different object key", async () => {
  const store = makeStore();
  const mismatched: NepCheckpointStore = {
    ...store,
    async putIfAbsent(key, envelope) {
      const result = await store.putIfAbsent(key, envelope);
      return { ...result, receipt: { ...result.receipt, objectKey: "unexpected/object" } };
    },
  };
  const result = await publishNepCheckpoint(dependencies(mismatched));
  assert.deepEqual(result, { status: "STORAGE_RETENTION_UNCONFIRMED" });
});
