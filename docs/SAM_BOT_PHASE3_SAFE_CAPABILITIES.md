# SAM BOT — Phase 3: Safe Capability Registry

**Branch:** `sam-bot-phase3-safe-tool-policy`  
**Base:** Phase 2 consented-memory branch  
**Production deployment:** Not performed

## Scope delivered

- Added a typed, centralized capability allowlist.
- Classified capabilities by risk: read-only, low, medium and high.
- Encoded explicit confirmation requirements for every proposed write or externally visible action.
- Added a fail-closed policy evaluator that requires a server-derived authenticated principal and rejects a mismatched resource owner.
- Kept every capability disabled because the current audit has not yet verified the complete backing route, authorization, side effects, and runtime behavior for each operation.

## Important limitation

This is a policy foundation, not an action executor. It does not call NEXUS APIs, write database records, send messages, publish posts, create reminders, or access private student data. The existing planner remains proposal-only. The model must never be treated as an authorization source.

## Required before enabling any capability

1. Map the exact existing API route and its server-side authorization checks.
2. Confirm that the route derives ownership from the authenticated session rather than client-supplied user IDs.
3. Validate every argument server-side with a strict schema and bounded payload.
4. Add idempotency and audit logging for mutations.
5. Require a short-lived, single-use confirmation bound to the authenticated user, exact capability, and canonical argument hash.
6. Re-check authorization at execution time; never rely on a prior chat message or model-generated approval.
7. Add tests for unauthenticated access, cross-account access, replay, duplicate requests, malformed arguments, and denied confirmation.
8. Enable one capability at a time only after tests pass.

## Current verification status

- GitHub branch created from the Phase 2 PR head.
- No local checkout, TypeScript check, unit tests, integration tests, or build has been run in this connector workflow.
- No production database, Render environment, secret, or deployment was changed.
- Keep this work in Draft until automated checks and security review pass.
