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

test("allows enabled read-only capabilities without confirmation", () => {
  for (const capability of ["READ_MY_PROFILE", "READ_MY_SCHEDULE", "READ_MY_EXPENSE_SUMMARY"]) {
    const result = evaluateSamBotCapability({ capability, authenticatedUserId: "account-a" });
    assert.equal(result.allowed, true);
    if (result.allowed) {
      assert.equal(result.risk, "READ_ONLY");
      assert.equal(result.requiresConfirmation, false);
    }
  }
});

test("allows schedule writes only as low-risk confirmed capabilities", () => {
  for (const capability of ["CREATE_REMINDER", "CREATE_STUDY_BLOCK"]) {
    const result = evaluateSamBotCapability({ capability, authenticatedUserId: "account-a" });
    assert.equal(result.allowed, true);
    if (result.allowed) {
      assert.equal(result.risk, "LOW");
      assert.equal(result.requiresConfirmation, true);
    }
  }
});

test("keeps financial and externally visible mutations disabled", () => {
  for (const capability of ["LOG_EXPENSE", "SEND_MESSAGE", "PUBLISH_POST"]) {
    const result = evaluateSamBotCapability({ capability, authenticatedUserId: "account-a" });
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.equal(result.code, "CAPABILITY_DISABLED");
  }
});
