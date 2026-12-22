import assert from "node:assert/strict";
import test from "node:test";
import {
  isFlutterwavePaymentMatch,
  verifyFlutterwaveWebhookHash,
} from "../lib/flutterwave";

test("webhook secret hash is checked safely and fails closed", () => {
  assert.equal(verifyFlutterwaveWebhookHash("my-secret-hash", "my-secret-hash"), true);
  assert.equal(verifyFlutterwaveWebhookHash("wrong", "my-secret-hash"), false);
  assert.equal(verifyFlutterwaveWebhookHash(null, "my-secret-hash"), false);
  assert.equal(verifyFlutterwaveWebhookHash("my-secret-hash", undefined), false);
});

test("payment is accepted only when canonical transaction matches pending order", () => {
  const transaction = {
    id: 123,
    tx_ref: "nexus-order-123",
    status: "successful",
    amount: 499,
    currency: "USD",
  };
  assert.equal(isFlutterwavePaymentMatch({
    transaction,
    reference: "nexus-order-123",
    amount: 499,
    currency: "USD",
  }), true);
  assert.equal(isFlutterwavePaymentMatch({
    transaction: { ...transaction, tx_ref: "other-order" },
    reference: "nexus-order-123",
    amount: 499,
    currency: "USD",
  }), false);
  assert.equal(isFlutterwavePaymentMatch({
    transaction: { ...transaction, amount: 400 },
    reference: "nexus-order-123",
    amount: 499,
    currency: "USD",
  }), false);
  assert.equal(isFlutterwavePaymentMatch({
    transaction: { ...transaction, status: "pending" },
    reference: "nexus-order-123",
    amount: 499,
    currency: "USD",
  }), false);
});
