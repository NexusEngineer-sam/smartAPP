# SAM BOT Phase 7 — Action Planner Experience

## Scope
- Connect the existing authenticated `POST /api/ai/plan` proposal endpoint to the SAM BOT workspace.
- Let a signed-in user submit a natural-language task and inspect the structured proposal, risk level, parameters, and missing information.
- Keep planning separate from execution. The UI accepts only responses marked `PROPOSAL_ONLY`.

## Safety boundary
- This phase does not create reminders, study blocks, expenses, messages, or posts.
- No write-capability is enabled and no database mutation is added.
- The UI explicitly tells the user that the proposal is not an executed action.
- Existing authenticated planner validation and provider error handling remain in place.

## Verification
- Run the repository SAM BOT quality workflow: Prisma generation, policy/tool-call tests, TypeScript validation, and production build.
- Runtime provider smoke tests and real-account verification remain separate requirements; CI alone does not prove provider compatibility.
