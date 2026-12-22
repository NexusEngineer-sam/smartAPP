import assert from "node:assert/strict";
import test from "node:test";
import { CREATIVE_PLANS, CREATIVE_TOPUPS, CREATIVE_CREDIT_WEIGHTS, getCreativePlan } from "../lib/creative-pricing";

test("pricing catalogue has stable unique plan keys and nonnegative prices", () => {
  const keys = CREATIVE_PLANS.map((plan) => plan.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(keys, ["FREE", "STARTER", "CREATOR", "PRO"]);
  for (const plan of CREATIVE_PLANS) {
    assert.equal(plan.version, 1);
    assert.equal(plan.currency, "USD");
    assert.ok(Number.isSafeInteger(plan.monthlyPriceMinor) && plan.monthlyPriceMinor >= 0);
    assert.ok(Number.isSafeInteger(plan.monthlyCredits) && plan.monthlyCredits >= 0);
  }
});

test("top-ups and generation weights are positive integer values", () => {
  for (const topup of CREATIVE_TOPUPS) {
    assert.ok(Number.isSafeInteger(topup.credits) && topup.credits > 0);
    assert.ok(Number.isSafeInteger(topup.priceMinor) && topup.priceMinor > 0);
  }
  assert.equal(CREATIVE_CREDIT_WEIGHTS.IMAGE_STANDARD, 1);
  assert.equal(CREATIVE_CREDIT_WEIGHTS.VIDEO_3S_480P, 20);
});

test("unknown plan keys cannot resolve to an entitlement", () => {
  assert.equal(getCreativePlan("ROOT_UNLIMITED"), undefined);
  assert.equal(getCreativePlan("CREATOR")?.monthlyCredits, 600);
});
