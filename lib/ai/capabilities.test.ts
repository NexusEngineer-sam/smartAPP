import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSamBotCapability } from "./capabilities";

test("rejects missing authenticated principal", () => {
  const result = evaluateSamBotCapability({ capability: "READ_MY_PROFILE", authenticatedUserId: null });
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "INVALID_PRINCIPAL");
});

test("rejects a mismatched resource owner", () => {
  const result = evaluateSamBotCapability({
    capability: "READ_MY_PROFILE",
    authenticatedUserId: "account-a",
    resourceOwnerId: "account-b",
  });
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "INVALID_PRINCIPAL");
});

test("rejects unknown capability names", () => {
  const result = evaluateSamBotCapability({ capability: "READ_ALL_USERS", authenticatedUserId: "account-a" });
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "UNKNOWN_CAPABILITY");
});

test("allows the enabled read-only capabilities for an authenticated account", () => {
  for (const capability of ["READ_MY_PROFILE", "READ_MY_SCHEDULE", "READ_MY_EXPENSE_SUMMARY"]) {
    const result = evaluateSamBotCapability({ capability, authenticatedUserId: "account-a" });
    assert.equal(result.allowed, true);
    if (result.allowed) {
      assert.equal(result.risk, "READ_ONLY");
      assert.equal(result.requiresConfirmation, false);
    }
  }
});

test("keeps all mutation capabilities disabled", () => {
  for (const capability of ["CREATE_REMINDER", "LOG_EXPENSE", "SEND_MESSAGE", "PUBLISH_POST"]) {
    const result = evaluateSamBotCapability({ capability, authenticatedUserId: "account-a" });
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.equal(result.code, "CAPABILITY_DISABLED");
  }
});
