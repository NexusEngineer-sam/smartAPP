import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSamBotCapability, SAM_BOT_CAPABILITIES } from "./capabilities";

test("rejects a missing authenticated principal", () => {
  const result = evaluateSamBotCapability({
    capability: "READ_MY_PROFILE",
    authenticatedUserId: null,
  });

  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "INVALID_PRINCIPAL");
});

test("rejects a resource owned by another account", () => {
  const result = evaluateSamBotCapability({
    capability: "READ_MY_PROFILE",
    authenticatedUserId: "account-a",
    resourceOwnerId: "account-b",
  });

  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "INVALID_PRINCIPAL");
});

test("rejects unknown capability names", () => {
  const result = evaluateSamBotCapability({
    capability: "DELETE_EVERYTHING",
    authenticatedUserId: "account-a",
  });

  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "UNKNOWN_CAPABILITY");
});

test("keeps every capability disabled until its integration is verified", () => {
  for (const [name, definition] of Object.entries(SAM_BOT_CAPABILITIES)) {
    assert.equal(definition.enabled, false, `${name} must remain disabled`);

    const result = evaluateSamBotCapability({
      capability: name,
      authenticatedUserId: "account-a",
      resourceOwnerId: "account-a",
    });

    assert.equal(result.allowed, false, `${name} must fail closed`);
    if (!result.allowed) assert.equal(result.code, "CAPABILITY_DISABLED");
  }
});

test("allows an omitted resource owner for account-scoped checks, but still fails closed when disabled", () => {
  const result = evaluateSamBotCapability({
    capability: "READ_MY_SCHEDULE",
    authenticatedUserId: "account-a",
  });

  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "CAPABILITY_DISABLED");
});
