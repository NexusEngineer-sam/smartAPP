import test from "node:test";
import assert from "node:assert/strict";
import { isCreativeOwner } from "../lib/creative-owner";

test("only the exact configured database user ID is the creative owner", () => {
  assert.equal(isCreativeOwner("user-owner-123", "user-owner-123"), true);
  assert.equal(isCreativeOwner("another-user", "user-owner-123"), false);
});

test("missing or blank owner configuration fails closed", () => {
  assert.equal(isCreativeOwner("user-owner-123", undefined), false);
  assert.equal(isCreativeOwner("user-owner-123", ""), false);
  assert.equal(isCreativeOwner("user-owner-123", "   "), false);
});

test("empty user IDs cannot receive owner privileges", () => {
  assert.equal(isCreativeOwner("", "user-owner-123"), false);
});
