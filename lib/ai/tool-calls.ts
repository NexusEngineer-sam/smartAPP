const ALLOWED_TOOL_NAMES = new Set([
  "read_my_profile",
  "read_my_schedule",
  "read_my_expense_summary",
]);

export type SamBotToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

/**
 * Accept only bounded, allowlisted read-only tool calls from an AI provider.
 * The server still performs authorization and capability checks at execution time.
 */
export function extractSamBotToolCalls(message: unknown): SamBotToolCall[] {
  if (!message || typeof message !== "object") return [];
  const calls = (message as { tool_calls?: unknown }).tool_calls;
  if (!Array.isArray(calls)) return [];

  const accepted: SamBotToolCall[] = [];
  const seenIds = new Set<string>();
  for (const candidate of calls) {
    if (accepted.length >= 3) break;
    if (!candidate || typeof candidate !== "object") continue;
    const call = candidate as Record<string, unknown>;
    const fn = call.function && typeof call.function === "object"
      ? call.function as Record<string, unknown>
      : null;
    const id = call.id;
    const name = fn?.name;
    const argsText = fn?.arguments;
    if (call.type !== "function" || typeof id !== "string" || !id.trim() || id.length > 128 || seenIds.has(id)) continue;
    if (typeof name !== "string" || !ALLOWED_TOOL_NAMES.has(name) || typeof argsText !== "string" || argsText.length > 256) continue;

    let args: unknown;
    try { args = JSON.parse(argsText); } catch { continue; }
    if (!args || typeof args !== "object" || Array.isArray(args) || Object.keys(args).length !== 0) continue;

    seenIds.add(id);
    accepted.push({ id, type: "function", function: { name, arguments: "{}" } });
  }
  return accepted;
}
