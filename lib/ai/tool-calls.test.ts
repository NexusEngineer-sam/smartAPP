import test from "node:test";
import assert from "node:assert/strict";
import { extractSamBotToolCalls } from "./tool-calls";

const call = (id: string, name = "read_my_profile", args = "{}") => ({
  id, type: "function", function: { name, arguments: args },
});

test("accepts a valid allowlisted read-only call", () => {
  assert.deepEqual(extractSamBotToolCalls({ tool_calls: [call("call-1")] }), [call("call-1")]);
});

test("rejects unknown tools and malformed arguments", () => {
  assert.deepEqual(extractSamBotToolCalls({ tool_calls: [
    call("call-1", "delete_account"),
    call("call-2", "read_my_profile", "{bad json"),
    call("call-3", "read_my_schedule", "{\\"userId\\":\\"other\\"}"),
  ] }), []);
});

test("rejects duplicate, empty and oversized call identifiers", () => {
  assert.deepEqual(extractSamBotToolCalls({ tool_calls: [
    call("same"), call("same"), call(""), call("x".repeat(129)),
  ] }), [call("same")]);
});

test("caps provider requests at three valid calls", () => {
  const calls = Array.from({ length: 5 }, (_, index) => call("call-" + index));
  assert.equal(extractSamBotToolCalls({ tool_calls: calls }).length, 3);
});

test("fails closed for malformed provider response shapes", () => {
  assert.deepEqual(extractSamBotToolCalls(null), []);
  assert.deepEqual(extractSamBotToolCalls({ tool_calls: "not-an-array" }), []);
});
