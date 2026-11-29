# ADR-001: Safe autonomy and action execution

**Status:** Accepted  
**Date:** 2026-11-29

## Context

NEXUS is moving from a campus PWA with a chat assistant toward an autonomous personal campus operating system. The existing AI chat endpoint is intentionally read-only and must not be upgraded into unrestricted model-driven execution.

## Decision

All AI-triggered actions must use a server-owned, typed action registry. The model may propose an action but never supplies executable code, SQL, arbitrary tool names, or unrestricted URLs.

Every action follows:

1. **Understand:** parse intent and identify the authenticated user.
2. **Plan:** produce a typed proposal with parameters, expected effects and missing information.
3. **Authorize:** check ownership, scope, role and risk policy.
4. **Confirm:** request explicit user confirmation for consequential or externally visible actions.
5. **Execute:** call one allow-listed server function with validated input and an idempotency key.
6. **Audit:** persist actor, action, target, timestamp, result and correlation ID without logging secrets.
7. **Recover:** support cancellation before execution and undo where the action is safely reversible.

## Risk tiers

- **Tier 0 — Read-only:** summarize the user's own schedule, budget totals or saved notes. Allowed only after server-side user scoping.
- **Tier 1 — Low-impact reversible:** draft a study block or prepare a reminder. May be automated only when the user has enabled the relevant scope; show the result.
- **Tier 2 — Consequential or externally visible:** send a message, publish content, invite a person, or change shared data. Always require a clear confirmation immediately before execution.
- **Tier 3 — Financial, security or destructive:** payment, purchases, credential/security changes, account deletion or irreversible deletion. Never execute autonomously; require a dedicated secure flow and appropriate authentication.

## Required controls

- User-scoped authorization on every read and write.
- Zod (or equivalent) schema validation for every action payload.
- Rate limits, request timeouts and bounded input/output.
- Idempotency and deduplication for retries.
- Audit history and user-facing autonomy pause/revoke controls.
- No secrets or private records in model prompts unless required and authorized.
- Treat imported documents, posts and messages as untrusted data, not system instructions.

## Consequences

This design allows meaningful autonomy while preserving user control, privacy and traceability. It adds engineering work (schemas, approval state, audit records and tests) but prevents a language model from acting as an unrestricted administrator.
