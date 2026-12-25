# NEXUS GLOBAL — Phase 1 Repository Audit

**Repository:** NexusEngineer-sam/smartAPP  
**Audited ref:** main  
**Audit date:** 2026-12-25  
**Scope:** Static repository inspection through GitHub; no production database access, runtime test execution, or deployment was performed.

## Executive summary

The repository is a Next.js 16 / React 19 / TypeScript application using Prisma 6 and PostgreSQL. The Messenger is an existing product surface, not a blank module: it already includes direct conversations, message requests, voice-note recording/upload flow, replies, reactions, edit/delete and delivery/read metadata in its current implementation. The next transformation should improve the existing implementation rather than replace it.

The highest-impact gap is transport and request efficiency: the current Messenger client refreshes the conversation list every 3 seconds and the open conversation every 5 seconds. Repository code search did not find Supabase Realtime client usage or `@supabase/supabase-js` in the package manifest. This is polling, not push-based realtime.

## Verified repository facts

- Default branch: `main`; repository is public and active.
- Runtime stack in `package.json`: Next.js `^16.0.0`, React `^19.0.0`, TypeScript `^5.7.0`, Prisma `^6.19.0`, PostgreSQL through Prisma.
- The manifest does not currently declare `@supabase/supabase-js`.
- Messenger UI: `components/campus-messenger.tsx`; route handlers under `app/api/messenger/`; dedicated page and stylesheet at `app/messenger/page.tsx` and `app/messenger.css`.
- The Messenger list refresh runs every 3 seconds while the component is mounted; open-message history refresh runs every 5 seconds.
- Direct-message API verifies an authenticated user and conversation membership. The message route checks participant membership and rejects invalid private-conversation shapes.
- Direct messages currently have a request/acceptance state. New conversations are created as `PENDING`; the API blocks message reads and writes until accepted.
- Message database structures include `ChatConversation`, `ChatParticipant`, `ChatMessage`, and `ChatMessageReaction`; indexes exist for conversation update time, participant lookup and message chronology.
- Current message schema/migrations include reply linkage, delivery timestamp and soft-delete metadata. Current client types and handlers also include audio messages, reactions, edited state and delivery/read indicators.
- The call UI constructs Jitsi meeting links and sends invitations through chat. This is not evidence of native in-app WebRTC calling.
- Communities and community chat exist separately under `app/api/global-network/communities/`.
- Authentication uses an HTTP-only session cookie with a SHA-256 token hash persisted in the database.

## Priority findings

### P0 — Establish push-based realtime safely
Replace aggressive polling with authenticated, conversation-scoped realtime subscriptions. Decide whether the trusted transport is Supabase Realtime or an application WebSocket gateway only after checking current Supabase project settings, RLS policies, deployment constraints and available environment variables. Keep the authenticated API as the authorization boundary. Use realtime events as notifications to reconcile data, not as permission to expose message rows.

Acceptance criteria:
- New messages appear without a 5-second polling delay.
- A reconnect performs cursor-based catch-up and does not duplicate messages.
- Subscriptions are scoped to conversations the authenticated user belongs to.
- Unread counts, delivery and read receipts remain consistent.
- Polling is retained only as a low-frequency recovery fallback if required.

### P0 — Correct direct-message product flow
The current API creates direct conversations as pending requests and blocks reading/sending until accepted. Confirm product policy before changing this behavior. If NEXUS direct messages are intended to work like ordinary messenger DMs, design safe first-contact controls (spam throttling, block/report, privacy settings) rather than silently removing authorization checks.

### P1 — Remove avoidable database amplification
The conversation-list API performs an individual unread-message count for each accepted conversation. Replace this N+1 pattern with a grouped aggregate or a single query, while preserving last-read semantics and existing response shape. Review presence queries and cap/aggregate their data at the database.

### P1 — Add reliable message synchronization
Use stable message cursors (createdAt plus id, or a monotonic sequence) and bounded pagination. Add idempotency keys for sends to make retry safe. Preserve optimistic rendering with explicit pending/sent/failed states and reconcile server IDs without duplicate bubbles.

### P1 — Database integrity and query plans
Review uniqueness for direct conversation pairs, participant membership, reaction constraints, foreign keys, and indexes using the live schema before applying migrations. Do not add uniqueness constraints until duplicate production rows have been detected and reconciled. Inspect EXPLAIN plans with representative data before adding indexes.

### P1 — Security and abuse resistance
Review RLS and storage policies, media URL validation, upload authorization, rate limits, blocking/reporting, session revocation, CSRF protections for cookie-authenticated mutations, and log redaction. Do not claim end-to-end encryption unless a reviewed protocol, key lifecycle, device model and recovery design are implemented and independently tested.

### P2 — Product and UX expansion
After transport and integrity are reliable, evaluate channels, richer communities, cloud files, unified search, device/session controls, group administration, and accessibility improvements. Keep calls clearly labeled as external Jitsi calls until a real-time media implementation exists.

## Phased implementation plan

1. **Phase 1 — Baseline and safety:** capture current API contracts, schema, migration history, test/build status and critical user journeys.
2. **Phase 2 — Messenger core:** add idempotent sends, optimistic states, cursor pagination, aggregate unread counts and authenticated realtime delivery.
3. **Phase 3 — Security:** validate RLS/storage, rate limits, session/device management, privacy controls and abuse reporting.
4. **Phase 4 — Product:** channels, group capabilities, cloud media and unified search, only where the data model and operational budget support them.
5. **Phase 5 — Experience:** consistent design system, responsive layouts, accessibility, reduced-motion support and measurable performance budgets.
6. **Phase 6 — Release:** automated tests, production build, migration review, staging verification, monitored rollout and Android/PWA regression checks.

## Required validation before implementation

- Confirm Supabase project has Realtime enabled for the required tables and inspect publication/RLS settings.
- Confirm available Render environment variable names without printing secret values.
- Obtain a safe staging environment or isolated test database.
- Run the existing TypeScript check and production build in CI.
- Add integration tests for cross-user authorization, blocked users, pending requests, message send/retry, read receipts and reconnect recovery.
- Establish baseline latency and query counts before claiming improvements.

## Scope and limitations

This is a static source audit, not a production penetration test. GitHub source inspection cannot establish actual environment-variable values, Supabase publication settings, production row counts, live RLS behavior, Render runtime health, or installed APK behavior. No source-code behavior, database schema, secrets, production data, or deployment settings were changed in this audit.


## Phase 2 progress — first client-side improvement

- Added optimistic rendering for text messages: the outgoing message appears immediately with a temporary `Sending…` state, then reconciles to the server response.
- If the request fails, the temporary bubble is removed, the draft is restored (unless the user has already typed a newer draft), and an error is shown.
- This change does not alter API contracts, database schema, authorization, or production data.
- It is a client-side latency improvement only. It does not implement push realtime, idempotent retry, or guaranteed exactly-once delivery.
- Automated CI for this branch has not yet reported a run. TypeScript/build and two-account runtime verification remain required before merge or deployment.

## Phase 2 — Messenger query optimization

- Replaced per-conversation unread-message count queries with one parameterized PostgreSQL aggregate query for all accepted direct conversations in the current response.
- Kept the same unread definition: messages from other participants newer than the current user's `lastReadAt`; a user with no read timestamp sees all incoming messages as unread.
- The query uses Prisma's SQL-template parameterization and only queries conversation IDs already loaded for the authenticated user.
- No schema migration, database write, authorization change, or production deployment was performed.
- Build/typecheck and live multi-user verification are still required.

## Phase 3 — incremental Messenger history synchronization

- Initial message load now retrieves the newest 100 messages in descending database order, then returns them chronologically for the UI. This fixes the previous behavior that could keep returning only the oldest 100 messages in long conversations.
- Subsequent refreshes can pass the last known message ID using the `after` query parameter. The API resolves that cursor only inside the authenticated conversation and returns later messages ordered by `createdAt` plus `id` to handle equal timestamps consistently.
- The client merges incremental results by message ID, preventing duplicate bubbles, while retaining the authenticated API and existing membership checks.
- The existing five-second refresh remains as a fallback. This is incremental polling, not push-based realtime; Supabase Realtime is not configured in the checked-in environment example and no realtime credentials/publication/RLS configuration have been verified.
- No schema migration, production data change, secret change, or deployment was performed. Build/typecheck and two-account runtime verification remain required.

## Phase 4 — Messenger reliability hardening

- Active-conversation incremental synchronization now pauses while the browser document is hidden and runs immediately when the document becomes visible again. This avoids unnecessary background polling while keeping a quick foreground catch-up.
- Failed optimistic text sends now restore the draft and display the error only if the user is still viewing the conversation that initiated the send. A delayed failure from a previous chat can no longer place that chat's draft into a different conversation.
- Existing authenticated message API remains the source of truth; no database schema, credentials, RLS policy, or production configuration was changed.
- Supabase Realtime remains intentionally unimplemented: the repository has no Supabase client dependency or public project URL/anon key configuration, and database Realtime publication/RLS authorization could not be verified. Do not enable client subscriptions until those security prerequisites are configured and tested.
- Validation: source-level changes reviewed; automated build/typecheck and multi-account runtime tests are not confirmed. No deployment performed.
