# NEXUS WhatsApp Experience — Implementation Baseline

Date: 2026-12-19
Repository: NexusEngineer-sam/smartAPP
Base branch: main
Working branch: feat/nexus-whatsapp-experience

## Verified existing implementation

- NEXUS is a Next.js 16 / React 19 / TypeScript modular monolith.
- Persistence is PostgreSQL accessed through Prisma 6.
- Authentication uses the existing cookie session and getCurrentUser() server helper.
- The existing Campus Messenger is wired to /api/messenger and /api/messenger/[id]/messages.
- Private message requests support pending, accepted and declined states.
- Presence is inferred from EngagementSession activity.
- The message UI refreshes the conversation list every 15 seconds and the open conversation every 5 seconds; this is polling, not push realtime.
- Messages are currently plain text (up to 4,000 characters). The current ChatMessage schema has no attachment, reaction, delivery receipt, edit/delete, reply, forward, star or pin metadata.
- The current messenger schema contains ChatConversation, ChatParticipant and ChatMessage. Direct-conversation uniqueness for an unordered pair is not enforced at the database level.
- The current call buttons create Jitsi meeting URLs and send those URLs as chat messages. This is not a native WebRTC calling implementation.
- WhatsApp Status Saver imports user-selected image/video files from Android-accessible storage into IndexedDB on that browser/device. It does not silently monitor WhatsApp, Messenger or another app.
- Existing authentication, chat request authorization and participant checks must remain in place.

## Non-negotiable implementation rules

1. Preserve existing NEXUS modules, accounts, sessions, API contracts and user data.
2. Keep this work on the feature branch until tests and review pass.
3. Reuse the existing Prisma/PostgreSQL and cookie-authentication architecture.
4. Every message, attachment, status, group and call action must be scoped to an authenticated user and authorized conversation membership.
5. Use explicit user consent for contacts, media, camera, microphone and location.
6. Do not claim end-to-end encryption until a vetted protocol, key lifecycle, device recovery model and independent security review are complete.
7. Do not introduce AI features.
8. Do not add sample users or fake conversations to production.
9. Prefer backward-compatible additive migrations. Never run destructive schema changes as part of a normal application build.
10. Do not deploy until the database migration, build, tests and smoke checks have passed.

## Implementation sequence

### Phase 0 — Baseline and safety
- Confirm current schema, API behavior and existing user flows.
- Add automated tests around existing direct messaging and message-request authorization.
- Establish a reviewed migration and rollback procedure.
- Confirm Render environment and production database migration procedure without exposing secrets.

### Phase 1 — Messaging foundation
- [x] Add persistent message reactions with a unique per-user/message/emoji constraint, participant authorization and a compact chat UI.
- [x] Return stored reactions with message history.
- [x] Add persistent replies with same-conversation validation, quoted context and reply composer.
- [x] Add sender-only message editing and soft-delete-for-everyone tombstones.
- [x] Add delivery timestamps when the recipient loads the conversation; use participant `lastReadAt` for read receipts.
- [ ] Add cursor pagination and idempotency keys.
- Add explicit delivered/read receipt records and unread counters.
- Add message edit/delete/reply/forward/reaction/star/pin/archive/mute behavior.
- Add attachment metadata and secure object-storage integration.
- Add server-side rate limits, payload limits, origin checks and audit events.
- Introduce managed realtime delivery only after provider configuration and authorization are verified; retain polling fallback.

### Phase 2 — Status and media
- Extend the existing status module rather than creating a competing status system.
- Add media/text status publishing, 24-hour expiry, visibility rules, viewers, reactions and private replies.
- Keep WhatsApp Status Saver as an explicitly user-driven import/share workflow, respecting Android scoped-storage and picker permissions.
- Store uploaded NEXUS media in durable object storage, not local app files or IndexedDB as the only copy.

### Phase 3 — Groups and communities
- Add group membership, roles, invitations, permissions, mentions and group media.
- Integrate existing NEXUS community concepts where appropriate; avoid duplicate community tables without a migration map.

### Phase 4 — Calls and Android
- Implement WebRTC signaling, ICE/TURN configuration, incoming-call lifecycle and call history.
- Add Android wrapper deep links and explicit camera/microphone/notification permission handling.
- Verify background behavior on the installed APK; a PWA/browser wrapper cannot be assumed to provide native capabilities.

### Phase 5 — Privacy, settings and release
- Add block/report, visibility controls, active-session management, app lock support where the Android wrapper permits it, and account export/deletion flows.
- Add integration and end-to-end tests with two real test accounts.
- Verify media upload/download, status privacy, notifications, authorization and regression flows.
- Deploy via the existing Render service only after all release gates pass.

## Current status

- Repository inspection: complete for the existing messenger component, primary messenger API routes, Prisma messenger schema/SQL, WhatsApp Status Saver and architecture audit.
- Feature branch: created.
- Production changes: none.
- Database migrations: none.
- Phase 1 implementation: message reactions API, Prisma model, additive SQL migration and UI committed on the feature branch. Phase 1.1 adds persisted message replies with same-conversation target validation and quoted UI context. Phase 1.2 adds sender-owned edit/delete, delivery timestamps on recipient fetch, and read receipts from the existing participant lastReadAt field. All additive messenger SQL is integrated into the existing `db:messenger` startup script.
- GitHub Actions `Next.js application validation`: TypeScript validation passed and Next.js production build passed.
- GitHub Actions `Campus OS quality checks`: Prisma validation, Prisma client generation, TypeScript check and production build passed. Hosted database connectivity and production dependency audit steps failed; these are release blockers requiring separate investigation and were not caused by a new package dependency in this change.
- Two-account runtime tests and Android verification remain pending.
- Production database migration: not applied; requires backup and a controlled release operation.
- Render deployment: not started.
- Installed Android APK verification: pending.

## Known release blockers

- No configured managed realtime transport has been verified.
- No durable object-storage configuration has been verified for chat attachments.
- No WebRTC signaling/TURN infrastructure has been verified.
- No end-to-end encryption implementation or independent review exists in the inspected messenger code.
- The existing project audit notes that build-time SQL mutations need to be separated from application builds before expanding production schema changes.
