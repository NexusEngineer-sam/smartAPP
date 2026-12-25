# SAM BOT Phase 4 — Read-only NEXUS tools

## Delivered
Authenticated `POST /api/ai/tools` exposes three narrowly scoped capabilities:
- `READ_MY_PROFILE`: minimal profile fields.
- `READ_MY_SCHEDULE`: upcoming timetable events addressed to the signed-in user.
- `READ_MY_EXPENSE_SUMMARY`: aggregate and five recent expense records owned by the signed-in user.

## Security
- Requires `getCurrentUser()` before any tool query.
- Request schema is strict and accepts no user ID, arbitrary query, or resource ID.
- Every Prisma query is scoped to the authenticated account or its timetable recipient relation.
- Uses explicit selected fields and bounded results.
- Mutation capabilities remain disabled.

## Limitation
This is a server-side tool endpoint, not yet an automatic model tool-calling loop. The chat interface/provider must explicitly invoke it and pass returned facts to the model in a later integration phase. Do not claim autonomous model invocation yet.

## Verification
Source reviewed against existing account, timetable, and expense routes. No local TypeScript/build/security/integration test was executed through this workflow. Keep Draft pending CI and tests. No production database, secrets, Render settings, or deployment changed.
