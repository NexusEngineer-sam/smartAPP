# NEXUS Global Platform — Architecture & Delivery Blueprint

**Status:** Architecture baseline / implementation plan  
**Repository baseline:** main — Next.js App Router, React, TypeScript, Prisma 6, PostgreSQL  
**Hosting baseline:** Existing Render deployment and Supabase-hosted PostgreSQL  
**Policy:** No new AI features. Preserve existing users, records, APIs, and working modules.

## 1. Non-negotiable delivery rules

1. Inspect the current implementation before changing a module.
2. Keep the existing modular monolith and Render deployment unless measured evidence justifies a change. Do not split into microservices as a cosmetic exercise.
3. Do not replace the database, authentication, media provider, or deployment platform during feature work.
4. Never run destructive production migrations, Prisma db push, table drops, mass updates, or seed operations against production as part of routine deployment.
5. Add schema changes as reviewed, additive migrations with safe defaults and rollback notes.
6. Keep existing API contracts backward compatible. Version only when a breaking change is unavoidable.
7. Enforce authorization server-side for every read and write involving private data.
8. Do not add AI endpoints, assistants, recommendations, or dependencies. Existing code is not removed solely because it is AI-related; removal requires a separate explicit migration plan.
9. A feature is not complete until tests, production build, migration safety review, and deployed smoke checks pass.
10. Never report deployment as successful based only on a GitHub commit or pull request.

## 2. Repository baseline observed

The current repository already contains foundations or modules for:

- Next.js App Router, React, TypeScript, Prisma 6, PostgreSQL.
- Database-backed sessions, hashed session tokens, HttpOnly cookies, bcrypt password hashes, and Zod validation.
- Student profiles and onboarding.
- Social feed, comments, saves, engagement, stories, and story engagement.
- Campus video endpoints and Cloudinary signature endpoints.
- Messenger, class messages, and global campus communities.
- Timetable, personal schedules, study planner, student life, expenses, income, savings, and daily budget.
- In-app notifications, push subscriptions, reminder jobs, and notification inbox.
- Campus events, announcements, search, business centre, sponsored campaigns, and data usage tracking.
- Data Center authentication, user management, class management, finance, announcements, audit, and cleanup.
- Admin routes, audit logs, digital identity, and Google Drive backup integration.

Important caution: the current package start script runs several SQL setup scripts before Next.js starts. Review this operational design before changing it. Do not add more schema mutation to application startup; production schema evolution should move toward explicit, reviewed migrations and a controlled release step.

The current schema has single-university assumptions, including User.university as nullable text and globally unique class names. Global multi-university support must be introduced additively and migrated carefully; do not simply rename or repurpose existing columns.

## 3. Target architecture: modular monolith

Keep one deployable application with strict domain boundaries. Each domain owns its validation, service functions, persistence access, and API handlers. Cross-domain access must go through explicit service interfaces rather than copying business logic.

Suggested structure (adapt to the actual repository layout; do not move files in bulk without a separate migration):

    app/api/       auth, users, social, stories, messenger, academic,
                   finance, marketplace, payments, notifications,
                   universities, directory, admin, data-center
    components/   social, academic, finance, marketplace, communication, admin
    lib/domains/  identity, profiles, social, media, messaging,
                  notifications, academic, finance, marketplace,
                  payments, universities, moderation, administration
    lib/security/
    lib/observability/
    prisma/schema.prisma
    prisma/migrations/
    docs/architecture/

A domain service should expose application operations, not Prisma models directly. API route handlers should remain thin: authenticate, validate, authorize, call a domain service, and serialize a stable response.

### Domain ownership

| Domain | Owns |
|---|---|
| Identity & access | Sign-up, sessions, recovery, roles, account state |
| Profiles | User profile, preferences, privacy settings |
| Universities | Institutions, campuses, countries, time zones |
| Social | Posts, comments, reactions, follows/friends, saves, reports |
| Media | Upload signatures, validation, ownership, metadata, cleanup |
| Messaging | Direct/group conversations, membership, message state |
| Notifications | Preferences, inbox, push delivery, retries, deduplication |
| Academic | Courses, class membership, timetable, assignments, exams, notes |
| Finance | Budgets, income, expenses, savings, recurring expenses |
| Marketplace | Listings, categories, seller profiles, orders, reviews, reports |
| Payments | Provider adapters, intents, callbacks, reconciliation, refunds |
| Directory | Accommodation, food, transport, jobs, scholarships, services |
| Administration | Moderation, role scopes, audit, configuration, reporting |

## 4. Multi-university data model strategy

Introduce institution identity without breaking current records.

Proposed additive entities (final names and relations must be checked against the complete schema before migration):

- University: stable ID, canonical name, slug, country code, default currency, IANA time zone, status.
- Campus: university ID, name, location metadata, status.
- AcademicTerm: university ID, name, start/end dates, status.
- Faculty: university ID, name, optional code.
- AcademicDepartment: faculty ID, name, optional code.
- CourseProgram: university ID, department/faculty links, name, code, level.
- CourseUnit: program/term links, code, title, credits.
- ClassGroup: institution-scoped class identity and academic period.
- UniversityMembership: user ID, university ID, campus ID, role/status, dates.

Migration approach:
1. Create institution tables and indexes.
2. Seed one canonical UDOM record only after verifying current production values.
3. Backfill existing users/classes through a reviewed mapping; preserve original text fields during transition.
4. Add nullable foreign keys first, validate backfill, then enforce required constraints only where safe.
5. Update reads to prefer foreign keys and fall back to legacy fields during transition.
6. Remove legacy fields only in a later, separately approved migration after confirming no consumers remain.

Do not assume a student's country, university, currency, or time zone from device locale.

## 5. Feature delivery specifications

### A. Campus social network
- Preserve existing feed, stories, comments, saves, views, and engagement APIs.
- Add institution/community feed filters and clear audience scopes.
- Support text, image, and video posts with media ownership checks.
- Add follow/friend requests with explicit privacy controls.
- Add post edit/delete, hide, report, block, and moderation workflows.
- Enforce visibility on the server for feed, search, comments, and media URLs.
- Add cursor pagination, stable sorting, and duplicate prevention.
- Add engagement analytics with deduplicated view events and privacy-aware aggregation.

### B. Academic management
- Extend existing timetable and personal schedule rather than creating competing schedule systems.
- Add assignments with course, due date, status, attachments, reminders, and ownership.
- Add examination schedule and academic calendar.
- Add notes and course-material records with access scopes and storage quotas.
- Add study plans, task lists, group study membership, and progress summaries.
- Attendance must be institution-authorized and auditable; do not expose location tracking by default.
- Reminder delivery must respect user time zone, quiet hours, preferences, and idempotency keys.

### C. Personal life and finance
- Extend existing expenses, income, savings, daily budget, and premium access modules.
- Store monetary amounts as integer minor units or a documented decimal representation; never use floating-point arithmetic for money.
- Store ISO currency codes per financial record and snapshot exchange rates only when conversion is explicitly needed.
- Add recurring expense schedules with safe duplicate prevention.
- Add daily check-in and personal tasks as separate concepts from academic assignments.
- Keep private financial records inaccessible to friends, class representatives, and ordinary admins unless a narrowly authorized support process applies.

### D. Marketplace
- Listings: seller, institution scope, category, title, description, price, currency, condition, media, status, timestamps.
- Orders: buyer, seller, line items, immutable price/currency snapshots, lifecycle state, timestamps.
- Reviews: verified completed-order relationship, one review per eligible order, moderation state.
- Reports: reporter, target, reason, status, moderator audit.
- Buyer/seller messaging must use existing communication primitives where safe.
- Start with listing/contact/order-request functionality if payment operations are not ready.
- Never mark an order paid from a client request or unverified callback.

### E. Communication
- Extend current messenger rather than introducing a second chat stack.
- Add group conversations, membership roles, media attachments, read/delivery states, and user availability with privacy settings.
- Use WebSocket/SSE/polling only after assessing current Render runtime and connection limits.
- Voice/video calling requires a separately tested WebRTC signalling and TURN infrastructure plan; do not show fake call buttons or pretend calls work.

### F. Services directory
- Institution-scoped and global listings for accommodation, food, transport, opportunities, scholarships, jobs, and emergency contacts.
- Include verified/unverified status, contact permissions, location, opening hours where applicable, report workflow, and expiry dates.
- Emergency contacts should be clearly labelled and reviewed by an authorized institution administrator.

### G. User control and privacy
- Add notification preferences, blocked users, feed controls, media management, account export, deactivation, and deletion request workflows.
- Explain retention and deletion consequences before destructive actions.
- Provide export in a documented machine-readable format.
- Deletion must account for legal/financial audit retention and preserve aggregate integrity without exposing personal data.

## 6. Payments and monetization

Use provider adapters; never couple business logic to one mobile-money or card vendor.

Suggested lifecycle:
1. Create a server-side payment intent with a unique idempotency key.
2. Store amount, currency, purpose, payer, payee, and pending state.
3. Initiate provider checkout using server-held credentials.
4. Verify callback signatures and provider transaction status server-side.
5. Reconcile pending/failed/duplicate callbacks.
6. Record immutable transaction events and audit entries.
7. Fulfil an order or subscription only after verified settlement.
8. Support refunds/reversals and reconciliation reports.

Do not store card PAN/CVV. Do not claim a payment succeeded based on a redirect query parameter. Subscription and sponsored-placement terms must show price, renewal/cancellation rules, and receipts.

## 7. Security and privacy baseline

- Keep authentication server-side; rotate/revoke sessions on password changes, suspension, and sensitive account events.
- Enforce least-privilege RBAC plus resource-level checks (university, class, conversation, listing, record ownership).
- A class representative can act only within their assigned class and permitted operations.
- Validate all input with schemas; use parameterized database access.
- Apply per-user and per-IP rate limits to login, recovery, uploads, search, messaging, and expensive endpoints.
- Validate upload MIME, extension, size, resource type, ownership, and provider response. Do not trust client-supplied URLs or MIME alone.
- Protect against XSS, CSRF where cookie-authenticated mutations require it, SSRF, open redirects, IDOR, and enumeration.
- Use security headers and restrictive content security policy after checking current media/CDN requirements.
- Never log passwords, tokens, session cookies, payment secrets, or sensitive financial payloads.
- Record sensitive administrative actions in append-only audit records.
- Apply data minimization and retention limits to analytics and online-presence data.

## 8. Notifications and background work

Use one notification pipeline for in-app and push channels:
- Persist a notification intent with a unique dedupe key.
- Respect per-category preferences, quiet hours, user time zone, and permission status.
- Deliver asynchronously with bounded retries and exponential backoff.
- Mark permanent provider failures and remove invalid push subscriptions.
- Track queued, sent, delivered/accepted, failed, and read states accurately; do not equate provider acceptance with device display.
- Schedule reminders using UTC timestamps plus the user's IANA time zone for recurring local-time events.
- Make jobs idempotent and protect job endpoints with secrets and rate limits.
- Use an external durable queue only if measured volume/reliability needs justify the operational cost.

## 9. Performance and reliability

- Use cursor pagination for growing feeds, messages, listings, and audit history.
- Add composite indexes from measured query patterns; inspect query plans before adding broad indexes.
- Avoid N+1 queries and unbounded includes.
- Compress/transform media at the provider or controlled worker layer.
- Cache only public or safely keyed data; never share private user responses across users.
- Add request IDs, structured logs, error boundaries, health/readiness checks, and operational dashboards.
- Set explicit upload, request, and background-job timeouts.
- Handle offline/retry states on mobile without duplicating writes.
- Define backup schedule, restore drills, retention, and recovery objectives before real global scale.

## 10. UI/UX design system

- Keep the established white and blue NEXUS visual language.
- Use consistent spacing, typography, icon sizing, focus states, and accessible contrast.
- Keep social feed content-first and avoid unnecessary nested cards.
- More Space must occupy the full available screen.
- Design for Android first while preserving responsive web layouts.
- Include loading, empty, error, offline, permission-denied, and success states for every major flow.
- Respect reduced-motion preferences and keyboard/screen-reader navigation.
- Do not use decorative controls that do not perform a real action.

## 11. Phased implementation and release gates

### Phase 0 — Baseline and safety
- Inventory routes, components, schema, SQL scripts, environment variables, scheduled jobs, and deployment settings.
- Map existing features to their current owners and tests.
- Record production database backup and restore verification.
- Establish a known-good build and smoke-test suite.
- Review open PRs and avoid duplicating their changes.

### Phase 1 — Architecture hardening
- Introduce domain service boundaries incrementally.
- Centralize validation, authorization helpers, pagination, error responses, and logging.
- Review startup-time SQL execution and move schema changes to explicit migration/release steps.
- Add tests for authentication, ownership, role scopes, and existing critical flows.

### Phase 2 — Academic and personal life
- Extend timetable, reminders, tasks, assignments, exam calendar, notes, and study plans.
- Extend finance with recurring records, savings goals, currency correctness, and summaries.
- Add user notification preferences and timezone-aware delivery.

### Phase 3 — Social and communication
- Complete existing stories/video upload reliability and engagement workflows.
- Add follow/friend, blocking, reporting, community scopes, and group chat.
- Add delivery/read state and online presence privacy.
- Plan voice/video only after signalling/TURN infrastructure is available.

### Phase 4 — Marketplace and directory
- Implement listings, moderation, seller profiles, order requests, reviews, and directory listings.
- Add payment adapter only after a real provider, credentials, callback verification, and reconciliation tests are configured.

### Phase 5 — Global institution support
- Add university/campus membership and scoped academic structures.
- Backfill legacy UDOM data safely.
- Add country, currency, and time-zone aware experiences.

### Phase 6 — Monetization and scale
- Add premium subscriptions, sponsored placements, business promotion, reporting, and university plans.
- Add load tests, query tuning, observability, backup/restore drills, and operational runbooks.

### Release gate for every phase
- TypeScript check passes.
- Prisma schema validation and migration review pass.
- Unit/integration tests pass for changed domains.
- Production build passes.
- Existing login, onboarding, feed, stories, messaging, timetable, finance, notifications, and Data Center smoke tests pass.
- Authorization and cross-user access tests pass.
- No secrets or personal data appear in logs.
- Render deployment and post-deploy smoke tests are confirmed before calling the phase deployed.

## 12. Immediate repository actions

1. Review open Marketplace and media/status pull requests for conflicts and CI results; do not merge blindly.
2. Fix or document CI duplication and ensure one authoritative quality gate.
3. Review production start scripts and database initialization behaviour.
4. Add domain-level tests before refactoring shared code.
5. Create a migration inventory mapping every SQL file and Prisma migration to its deployment status.
6. Implement the next phase as small reviewable PRs, not one giant rewrite.

## 13. Definition of done

NEXUS is considered production-ready for a feature only when its user flow works end-to-end, authorization is enforced, data is persisted safely, failure states are handled, tests pass, migration and rollback are reviewed, production deployment is verified, and the installed Android/PWA client can use the feature.

**Final direction:** NEXUS is a modular, secure, global campus and social platform. Keep it AI-free for new development, preserve the existing production system, and expand through measurable, reversible releases.
