# SAM BOT Phase 4 — authenticated read-only NEXUS tools

## Delivered
The SAM BOT chat route now performs a bounded OpenAI-compatible tool-calling pass before streaming the final answer. Three read-only tools are available:
- `READ_MY_PROFILE`: minimal profile fields.
- `READ_MY_SCHEDULE`: upcoming timetable events addressed to the signed-in user.
- `READ_MY_EXPENSE_SUMMARY`: aggregate and five recent expense records owned by the signed-in user.

A dedicated authenticated `POST /api/ai/tools` endpoint exposes the same narrow capability set for controlled integration and verification.

## Security
- Requires `getCurrentUser()` before any tool query.
- Tool arguments must be an empty JSON object; the model cannot supply user IDs, resource IDs, filters, or arbitrary query text.
- Account identity is derived only from the server-side session.
- Every Prisma query is scoped to the authenticated account or timetable recipient relation.
- Uses explicit selected fields and bounded result sets.
- Only the three read-only capabilities are enabled. Reminder creation, expense writes, messages and publishing remain disabled.
- Provider tool calls are capped at three per user turn; malformed call IDs and arguments are rejected.

## Runtime behavior
The first provider request decides whether one of the read-only tools is needed. Authorized calls execute server-side, their results are returned to the model, and the final response is streamed through the existing chat UI. When the provider returns an ordinary text response without a tool call, SAM BOT streams that response without a second model request.

## Limitations and verification
- Provider tool-call compatibility depends on the configured OpenAI-compatible model/provider. A live provider smoke test has not been run.
- Added Node test coverage for the capability policy (unauthenticated principal, owner mismatch, unknown capability, allowed read-only capabilities, and disabled mutations). The test command is `npm test`.
- The test command and TypeScript check passed in GitHub Actions. The CI workflow passed: Prisma Client generation, SAM BOT policy unit tests, TypeScript validation, and production build. Security/integration tests, live provider smoke tests, two-account isolation, and Android regression remain outstanding.
- Two-account isolation, Android regression, and production runtime behavior remain unverified.
- Keep Draft pending CI and tests. No production database, secrets, Render settings, or deployment changed.
