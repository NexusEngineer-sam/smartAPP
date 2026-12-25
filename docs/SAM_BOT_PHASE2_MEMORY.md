# SAM BOT — Phase 2: Consented, Account-Scoped Memory

**Branch:** `sam-bot-phase2-consented-memory`  
**Base:** `sam-bot-phase1-intelligence-foundation`  
**Scope:** User-controlled memory storage and retrieval  
**Production deployment:** Not performed

## What was added

### Storage
- `SamBotMemorySettings`: one opt-in flag per user.
- `SamBotMemory`: user-owned memory records with category, content and timestamps.
- Foreign keys cascade on account deletion.
- Index supports recent memory retrieval per user.
- Memory is bounded to 100 records per account; each item is limited to 500 characters.
- No Prisma schema migration was added. Tables are created lazily by the authenticated memory API, following the existing SAM AI conversation-table pattern.

### API
Authenticated endpoint: `/api/ai/memory`

- `GET`: returns the signed-in user's enabled flag and their saved memories.
- `POST { action: "SET_ENABLED", enabled }`: enables or disables memory for that account.
- `POST { action: "CREATE", content, category }`: saves an item only when memory is enabled.
- `PATCH { id, content, category }`: edits only a record owned by the signed-in user.
- `DELETE { id }`: deletes only a record owned by the signed-in user.
- `DELETE { clearAll: true }`: deletes all saved memory items for the signed-in user.

All SQL values are parameterized. Every read, update and delete is scoped by the authenticated server-side user ID. The client cannot select another user's ID.

### Chat integration and UI
- Added a SAM BOT Memory panel in the assistant workspace.
- Users can explicitly enable/disable memory, add categorized items, edit items, delete individual items and clear all saved items.
- Memory is disabled by default.
- The chat endpoint retrieves up to 12 recent saved items only when that account has enabled memory.
- Retrieved notes are added as untrusted reference context, not system instructions.
- Memory retrieval is optional: if its storage is unavailable, ordinary chat continues without memory.
- Renamed the visible assistant workspace branding from SAM AI to SAM BOT.

## Privacy and safety properties
- No cross-user lookup by client-supplied user ID.
- No automatic extraction or silent saving of conversation content.
- No memory is included in prompts while the setting is disabled.
- Disabling memory preserves saved items so the user can re-enable it later; users can delete individual items or clear all.
- UI warns users not to save passwords, PINs, API keys or other secrets.
- Memory content is treated as untrusted data and must not override system instructions.

## Known limitations
- This phase stores only user-authored memory; automatic memory suggestions are not implemented.
- No vector database or semantic ranking; up to 12 most recently updated notes are provided.
- No memory expiration or scheduled retention policy.
- No dedicated distributed rate limiter is added in this phase.
- The table-creation helper is invoked by memory-management API calls; ordinary chat reads existing tables without issuing DDL.
- This is not yet a multi-agent executor and does not grant SAM BOT permission to read or mutate other NEXUS modules.

## Verification status
- Repository changes were written to a branch stacked on Phase 1.
- The code was reviewed through repository file reads and diff comparison.
- No local checkout was available in this connector workflow. TypeScript, lint, build, unit/integration, cross-account authorization, Android and live-provider tests have **not** been run.
- Do not merge or deploy until CI/build and two-account authorization tests pass.
