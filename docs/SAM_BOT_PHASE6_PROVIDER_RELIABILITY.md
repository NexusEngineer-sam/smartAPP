# SAM BOT Phase 6 — Provider Reliability

## Scope
- Validate model-returned tool calls before any server-side execution.
- Accept only the three explicitly allowlisted read-only tools.
- Reject malformed JSON, non-empty arguments, unknown tools, duplicate/invalid identifiers and oversized identifiers.
- Bound each provider response to at most three accepted tool calls.
- Keep authentication and capability authorization at execution time; provider output never supplies an account identity.
- Add automated tests for accepted and rejected provider response shapes.

## Security boundary
This phase does not add write tools, execute arbitrary code, accept user IDs from the model, or alter production credentials, database state, Render configuration or deployment. The authenticated user ID continues to come only from the server session. Read-only capability checks remain mandatory when each tool executes.

## Verification status
GitHub Actions must pass the policy tests, provider tool-call validation tests, TypeScript check and Next.js production build before this phase is considered CI-verified. Live provider compatibility, real-database integration, two-account isolation and Android regression remain separate runtime checks.
