# SAM BOT Phase 7 — Action Planner and Confirmed Schedule Actions

## Scope
- Connect the authenticated proposal endpoint to the SAM BOT workspace.
- Show the action, rationale, risk, proposed parameters, and missing information.
- Permit only two low-risk write actions: create a personal reminder or a study block.
- Require an explicit user confirmation click after showing the exact title and start time.

## Execution boundary
- The dedicated `POST /api/ai/actions` route accepts only `CREATE_REMINDER` and `CREATE_STUDY_BLOCK`, requires `confirmed: true`, rejects unknown fields, and derives the owner exclusively from the authenticated server session.
- Reminder and study-block records are written to the existing `PersonalSchedule` model and scoped to the signed-in user.
- Start times must be in the future and within one year; end times must be later than start times.
- No model-provided user ID, database query, arbitrary endpoint, or executable instruction is accepted.
- Expense logging, sending messages, and publishing posts remain disabled.

## Verification
- GitHub Actions validates Prisma generation, policy/tool-call tests, TypeScript, and production build.
- Runtime provider compatibility, two-account database isolation, notification delivery, and Android regression tests remain separate acceptance checks.
- No production deployment is part of this phase.
