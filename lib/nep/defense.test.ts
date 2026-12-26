import test from "node:test";
import assert from "node:assert/strict";
import { evaluateNepDefense, type NepAuditSignal } from "./defense";

const now = Date.parse("2026-12-26T10:00:00.000Z");
function signal(index: number, action: string, actorId = "admin-a", entityId = "user-" + index, minutesAgo = index): NepAuditSignal {
  return {
    id: "log-" + index, actorId, action, entityType: "User", entityId,
    createdAt: new Date(now - minutesAgo * 60_000), actor: { name: actorId },
  };
}

test("detects a burst of administrator role changes and requires human review", () => {
  const logs = Array.from({ length: 4 }, (_, i) => signal(i, "USER_ROLE_CHANGED"));
  const findings = evaluateNepDefense(logs, now);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "ADMIN_ROLE_CHANGE_BURST");
  assert.equal(findings[0].severity, "HIGH");
  assert.equal(findings[0].requiresHumanReview, true);
});

test("does not flag activity below the configured thresholds", () => {
  const logs = [signal(0, "USER_ROLE_CHANGED"), signal(1, "USER_ROLE_CHANGED"), signal(2, "USER_ROLE_CHANGED")];
  assert.deepEqual(evaluateNepDefense(logs, now), []);
});

test("detects repeated target-account role changes by multiple administrators", () => {
  const logs = [
    signal(1, "USER_ROLE_CHANGED", "admin-a", "target-1", 1),
    signal(2, "USER_ROLE_CHANGED", "admin-b", "target-1", 2),
    signal(3, "USER_ROLE_CHANGED", "admin-a", "target-1", 3),
  ];
  const findings = evaluateNepDefense(logs, now);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "MULTI_ADMIN_ROLE_CHANGE");
  assert.equal(findings[0].severity, "HIGH");
});

test("ignores records outside the detection window", () => {
  const logs = Array.from({ length: 8 }, (_, i) => signal(i, "USER_DEACTIVATED", "admin-a", "user-" + i, 90));
  assert.deepEqual(evaluateNepDefense(logs, now), []);
});

test("ignores future-dated audit records instead of treating them as recent activity", () => {
  const logs = Array.from({ length: 4 }, (_, i) => ({
    ...signal(i, "USER_ROLE_CHANGED"),
    createdAt: new Date(now + (i + 1) * 60_000),
  }));
  assert.deepEqual(evaluateNepDefense(logs, now), []);
});

test("reports firstSeen and lastSeen correctly even when input logs are unordered", () => {
  const logs = [signal(3, "USER_ROLE_CHANGED"), signal(0, "USER_ROLE_CHANGED"), signal(2, "USER_ROLE_CHANGED"), signal(1, "USER_ROLE_CHANGED")];
  const finding = evaluateNepDefense(logs, now)[0];
  assert.equal(finding.firstSeen, new Date(now - 3 * 60_000).toISOString());
  assert.equal(finding.lastSeen, new Date(now).toISOString());
});
