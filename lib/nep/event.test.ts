import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { stableNepJson, verifyNepEventHash, verifyNepEventRecord } from "./hash";

const hash = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

test("accepts a SHA-256 hash matching the canonical event payload", () => {
  const payload = '{"eventId":"evt-1","eventType":"USER_LOGIN","version":1}';
  assert.equal(verifyNepEventHash(payload, hash(payload)), true);
});

test("detects payload alteration", () => {
  const payload = '{"eventId":"evt-1","eventType":"USER_LOGIN","version":1}';
  assert.equal(verifyNepEventHash(payload + " ", hash(payload)), false);
});

test("rejects malformed and non-hex expected hashes", () => {
  assert.equal(verifyNepEventHash("payload", "not-a-hash"), false);
  assert.equal(verifyNepEventHash("payload", "A".repeat(64)), false);
  assert.equal(verifyNepEventHash("payload", "a".repeat(63)), false);
});

test("canonical JSON sorts object keys but preserves array order", () => {
  assert.equal(stableNepJson({ z: 1, a: { y: true, b: "x" } }), '{"a":{"b":"x","y":true},"z":1}');
  assert.notEqual(stableNepJson([1, 2]), stableNepJson([2, 1]));
});

test("canonical JSON rejects unsupported values", () => {
  assert.throws(() => stableNepJson({ value: undefined }), /JSON-compatible/);
});


test("detects database column tampering even when canonical payload and hash are unchanged", () => {
  const canonicalPayload = stableNepJson({
    version: 1, eventId: "evt-1", actorId: "admin-1", eventType: "USER_LOGIN",
    resourceType: null, resourceId: null, metadata: { ipClass: "masked" },
    occurredAt: "2026-12-26T08:00:00.000Z", previousHash: null,
  });
  const eventHash = hash(canonicalPayload);
  const record = {
    eventId: "evt-1", actorId: "admin-1", eventType: "USER_LOGIN",
    resourceType: null, resourceId: null, metadata: { ipClass: "masked" },
    occurredAt: new Date("2026-12-26T08:00:00.000Z"), previousHash: null,
    canonicalPayload, eventHash,
  };
  assert.equal(verifyNepEventRecord(record), true);
  assert.equal(verifyNepEventRecord({ ...record, eventType: "USER_ROLE_CHANGED" }), false);
  assert.equal(verifyNepEventRecord({ ...record, metadata: { ipClass: "different" } }), false);
});
