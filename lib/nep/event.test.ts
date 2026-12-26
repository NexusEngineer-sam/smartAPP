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

test("rejects tampering across every remaining indexed event field", () => {
  const canonicalPayload = stableNepJson({
    version: 1, eventId: "evt-2", actorId: "admin-2", eventType: "USER_LOGIN",
    resourceType: "Session", resourceId: "session-2", metadata: { source: "web" },
    occurredAt: "2026-12-26T08:30:00.000Z", previousHash: "b".repeat(64),
  });
  const record = {
    eventId: "evt-2", actorId: "admin-2", eventType: "USER_LOGIN",
    resourceType: "Session", resourceId: "session-2", metadata: { source: "web" },
    occurredAt: new Date("2026-12-26T08:30:00.000Z"), previousHash: "b".repeat(64),
    canonicalPayload, eventHash: hash(canonicalPayload),
  };
  assert.equal(verifyNepEventRecord(record), true);
  assert.equal(verifyNepEventRecord({ ...record, actorId: "admin-other" }), false);
  assert.equal(verifyNepEventRecord({ ...record, resourceType: "User" }), false);
  assert.equal(verifyNepEventRecord({ ...record, resourceId: "other" }), false);
  assert.equal(verifyNepEventRecord({ ...record, previousHash: "c".repeat(64) }), false);
  assert.equal(verifyNepEventRecord({ ...record, occurredAt: new Date("2026-12-26T08:31:00.000Z") }), false);
});

test("rejects validly hashed but non-canonical or structurally extended payloads", () => {
  const nonCanonical = '{"version":1,"eventId":"evt-3","actorId":null,"eventType":"USER_LOGIN","resourceType":null,"resourceId":null,"metadata":{},"occurredAt":"2026-12-26T08:00:00.000Z","previousHash":null}';
  const record = {
    eventId: "evt-3", actorId: null, eventType: "USER_LOGIN",
    resourceType: null, resourceId: null, metadata: {},
    occurredAt: new Date("2026-12-26T08:00:00.000Z"), previousHash: null,
    canonicalPayload: nonCanonical, eventHash: hash(nonCanonical),
  };
  assert.equal(verifyNepEventRecord(record), false);
  const canonical = stableNepJson({
    version: 1, eventId: "evt-3", actorId: null, eventType: "USER_LOGIN",
    resourceType: null, resourceId: null, metadata: {},
    occurredAt: "2026-12-26T08:00:00.000Z", previousHash: null,
    unexpected: "extra",
  });
  assert.equal(verifyNepEventRecord({ ...record, canonicalPayload: canonical, eventHash: hash(canonical) }), false);
});

import { normalizeNepMetadata } from "./hash";

test("metadata normalization rejects values JSON.stringify would silently erase or coerce", () => {
  assert.throws(() => normalizeNepMetadata({ missing: undefined }), /JSON-compatible/);
  assert.throws(() => normalizeNepMetadata({ callback: () => true }), /JSON-compatible/);
  assert.throws(() => normalizeNepMetadata({ amount: Number.NaN }), /finite/);
  assert.throws(() => normalizeNepMetadata({ amount: Number.POSITIVE_INFINITY }), /finite/);
  assert.throws(() => normalizeNepMetadata({ date: new Date() }), /plain objects/);
  assert.throws(() => normalizeNepMetadata({ nested: Object.create({ inherited: true }) }), /plain objects/);
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  assert.throws(() => normalizeNepMetadata(circular), /circular/);
});

test("metadata normalization clones supported JSON and preserves dense array order", () => {
  const source = { z: [2, { b: true }], a: "safe" };
  const normalized = normalizeNepMetadata(source);
  assert.deepEqual(normalized, source);
  assert.notEqual(normalized, source);
  assert.notEqual(normalized.z, source.z);
  assert.equal(stableNepJson(normalized), '{"a":"safe","z":[2,{"b":true}]}');
});


test("event record verification rejects an invalid occurrence date", () => {
  const canonicalPayload = stableNepJson({
    version: 1, eventId: "evt-invalid-date", actorId: null, eventType: "USER_LOGIN",
    resourceType: null, resourceId: null, metadata: {},
    occurredAt: "2026-12-26T08:00:00.000Z", previousHash: null,
  });
  assert.equal(verifyNepEventRecord({
    eventId: "evt-invalid-date", actorId: null, eventType: "USER_LOGIN",
    resourceType: null, resourceId: null, metadata: {},
    occurredAt: new Date("invalid"), previousHash: null,
    canonicalPayload, eventHash: hash(canonicalPayload),
  }), false);
});
