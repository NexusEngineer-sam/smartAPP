import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { stableNepJson } from "./hash";
import { verifyNepCheckpointEnvelope, type NepCheckpointPayload, type NepTrustedSigningKey } from "./checkpoint";

const pair = generateKeyPairSync("ed25519");
const key: NepTrustedSigningKey = {
  keyId: "staging-key-v1",
  publicKey: pair.publicKey,
  purpose: "NEP_CHECKPOINT",
  status: "ACTIVE",
  validFrom: "2026-01-01T00:00:00.000Z",
  validUntil: null,
};

function makeEnvelope(overrides: Partial<NepCheckpointPayload> = {}) {
  const payload: NepCheckpointPayload = {
    protocol: "NEXUS-NEP-CHECKPOINT",
    version: 1,
    ledger: "NepEvent",
    chainId: "nexus-staging-01",
    firstSequence: "1",
    headSequence: "10",
    headEventHash: "a".repeat(64),
    previousCheckpointDigest: null,
    issuedAt: "2026-12-26T08:00:00.000Z",
    signingKeyId: key.keyId,
    signatureAlgorithm: "ED25519",
    ...overrides,
  };
  const canonical = stableNepJson(payload);
  const payloadDigest = createHash("sha256").update(canonical, "utf8").digest("hex");
  return {
    payload,
    payloadDigest,
    signature: sign(null, Buffer.from(canonical, "utf8"), pair.privateKey).toString("base64url"),
  };
}

test("verifies a correctly signed genesis checkpoint", () => {
  const result = verifyNepCheckpointEnvelope(makeEnvelope(), key);
  assert.equal(result.valid, true);
  if (result.valid) assert.equal(result.status, "SIGNED_CHECKPOINT_VERIFIED");
});

test("rejects a modified payload and a modified digest", () => {
  const envelope = makeEnvelope();
  assert.deepEqual(
    verifyNepCheckpointEnvelope({ ...envelope, payload: { ...envelope.payload, headSequence: "11" } }, key),
    { valid: false, status: "DIGEST_MISMATCH" },
  );
  assert.deepEqual(
    verifyNepCheckpointEnvelope({ ...envelope, payloadDigest: "b".repeat(64) }, key),
    { valid: false, status: "DIGEST_MISMATCH" },
  );
});

test("rejects unknown, revoked, wrong-purpose and out-of-window keys", () => {
  const envelope = makeEnvelope();
  assert.deepEqual(verifyNepCheckpointEnvelope(envelope, null), { valid: false, status: "UNKNOWN_KEY" });
  assert.deepEqual(verifyNepCheckpointEnvelope(envelope, { ...key, status: "REVOKED" }), { valid: false, status: "KEY_REVOKED" });
  assert.deepEqual(verifyNepCheckpointEnvelope(envelope, { ...key, purpose: "OTHER" as "NEP_CHECKPOINT" }), { valid: false, status: "UNKNOWN_KEY" });
  assert.deepEqual(verifyNepCheckpointEnvelope(envelope, { ...key, validFrom: "2027-01-01T00:00:00.000Z" }), { valid: false, status: "KEY_NOT_VALID" });
});

test("rejects invalid signatures and malformed base64url", () => {
  const envelope = makeEnvelope();
  assert.deepEqual(
    verifyNepCheckpointEnvelope({ ...envelope, signature: Buffer.alloc(64, 7).toString("base64url") }, key),
    { valid: false, status: "SIGNATURE_INVALID" },
  );
  assert.deepEqual(
    verifyNepCheckpointEnvelope({ ...envelope, signature: "not base64url!" }, key),
    { valid: false, status: "MALFORMED_ENVELOPE" },
  );
});

test("requires genesis anchoring and rejects sequence rollback or gaps", () => {
  const nonGenesis = makeEnvelope({ firstSequence: "2", previousCheckpointDigest: "c".repeat(64) });
  assert.deepEqual(verifyNepCheckpointEnvelope(nonGenesis, key), { valid: false, status: "CHAIN_GAP" });

  const previous = makeEnvelope();
  const previousDigest = previous.payloadDigest;
  const next = makeEnvelope({
    firstSequence: "11",
    headSequence: "20",
    previousCheckpointDigest: previousDigest,
    issuedAt: "2026-12-26T09:00:00.000Z",
  });
  assert.equal(verifyNepCheckpointEnvelope(next, key, {
    payload: previous.payload,
    payloadDigest: previousDigest,
  }).valid, true);

  const rollback = makeEnvelope({
    firstSequence: "10",
    headSequence: "12",
    previousCheckpointDigest: previousDigest,
  });
  assert.deepEqual(
    verifyNepCheckpointEnvelope(rollback, key, { payload: previous.payload, payloadDigest: previousDigest }),
    { valid: false, status: "CHECKPOINT_ROLLBACK" },
  );
});

test("rejects cross-ledger chain identity and malformed sequence ranges", () => {
  const previous = makeEnvelope();
  const next = makeEnvelope({
    chainId: "another-environment",
    firstSequence: "11",
    headSequence: "12",
    previousCheckpointDigest: previous.payloadDigest,
  });
  assert.deepEqual(
    verifyNepCheckpointEnvelope(next, key, { payload: previous.payload, payloadDigest: previous.payloadDigest }),
    { valid: false, status: "CHAIN_ID_MISMATCH" },
  );
  const malformed = makeEnvelope({ firstSequence: "0" });
  assert.deepEqual(verifyNepCheckpointEnvelope(malformed, key), { valid: false, status: "MALFORMED_ENVELOPE" });
});
