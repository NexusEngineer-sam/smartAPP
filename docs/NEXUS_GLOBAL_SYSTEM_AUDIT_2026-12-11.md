# NEXUS Global Platform — System Audit (2026-12-11)

## Scope and evidence

Repository inspected: `NexusEngineer-sam/smartAPP`, default branch `main`, latest inspected main commit `8e7e670668b7e9a2b191f0240080284e496b364e`. The recursive Git tree contains 209 tracked files. This audit maps the complete tracked file inventory and reviews the main application configuration, deployment guide, Prisma schema, authentication, social feed, stories, Messenger, reminders, push subscription, Data Center routes, CI workflows, and Render service configuration/logs.

This is a source/configuration audit plus a read-only Render inspection. It is not a penetration test, database data inspection, load test, or physical Android verification. Secret values were not retrieved or reproduced.

## 1. Existing architecture

- Frontend and server: Next.js 16 App Router, React 19, TypeScript.
- Data: PostgreSQL on Supabase, accessed through Prisma 6 and selected raw SQL tables.
- Authentication: custom database-backed sessions; 32-byte random token, SHA-256 token hash in PostgreSQL, HttpOnly cookie, SameSite=Lax, Secure in production.
- Hosting: Render Node.js Web Service; production URL `https://smartapp-d4va.onrender.com`; region Oregon; Free plan; one instance; auto-deploy from `main`.
- Admin: separate Data Center Next.js application in `data-center/`, deployed as a second Render web service.
- Media: Cloudinary signed direct uploads; VAPID Web Push; Google Drive backup integration.
- Delivery model: modular monolith. Retain this model; do not introduce microservices without measured need.

## 2. Existing feature inventory

Tracked source includes authentication and onboarding; social posts, comments, likes, saves and views; stories and story engagement; Messenger, presence and read receipts; campus videos; timetable and personal schedules; study planner; finance and budget; events and announcements; global communities and student matching; search; digital identity QR; push notifications; Data Center administration, finance and audit routes; backups; PWA installation and update checking.

The presence of source code does not prove every feature works in production. End-to-end verification is still required for each user journey.

## 3. Priority findings

### P0 — Schema changes run as part of application startup

The root `package.json` start script runs several `prisma db execute --file ...` commands before `next start`. This couples every restart/deploy to database schema mutation and runtime database availability. It also makes release ordering and rollback harder to reason about.

**Target:** versioned, reviewed, additive migrations in a controlled release step. The application start command should start the server only. Do not remove the existing SQL scripts until their schema ownership and production application state are reconciled; several models are represented by raw SQL rather than Prisma models.

### P1 — Messenger approval is bypassed

The main branch's `POST /api/messenger` creates direct conversations with `requestStatus: ACCEPTED`. If a pending conversation exists, another start-chat request automatically changes it to accepted. The message GET/POST routes also auto-accept pending conversations. This defeats the request/accept/decline workflow exposed in the Messenger UI.

**Branch fix:** new conversations are now created as `PENDING`; an existing pending request stays pending; message read/send endpoints require `ACCEPTED`; the UI reports that the request was sent rather than opening the chat. This change is isolated to a feature branch pending CI and review.

### P1 — Runtime DDL in request handlers

Social feed, social views, story, story comments and story-engagement handlers call `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` while serving user requests. This adds database DDL work to normal traffic, creates unnecessary permission requirements, and can cause request latency or lock contention.

**Target:** move these statements into versioned migrations, after checking existing production tables and indexes. Keep request handlers read/write-only.

### P1 — Abuse protection is not centralized

The reviewed login, search, posting, messaging and reminder endpoints do not use a shared rate limiter. Some endpoints have input validation, but request-size and per-user/IP abuse controls are inconsistent.

**Target:** add a shared, storage-backed rate-limit abstraction with route-specific policies. A single in-memory limiter is insufficient for multiple instances and restarts.

### P1 — Reminder job is synchronous and sequential

`POST /api/jobs/reminders` performs timetable, personal schedule, budget aggregation, notification creation and push delivery in one HTTP request. It iterates recipients and budgets sequentially with fixed query caps. Failures can delay later recipients; the current endpoint has limited operational delivery telemetry.

**Target:** bounded batches, explicit job run IDs, idempotent delivery records, retries/backoff, per-recipient outcomes and a worker/queue only when budget and measured workload justify it.

### P1 — Reminder and backup schedulers are failing

The GitHub Actions `NEXUS free reminder scheduler` has repeated scheduled failures. The latest inspected run (run 52, 2026-12-11) failed before making an HTTP request because `NEXUS_REMINDER_CRON_SECRET` / fallback `CRON_SECRET` is absent from repository Actions secrets. Therefore scheduled reminders, including class reminders and the 19:00 Daily Check-in, are not being triggered by this workflow.

The Google Drive backup workflow also failed before its HTTP request because `CAMPUS_BACKUP_CRON_SECRET` is absent. This means the scheduled backup job is not currently operating through this workflow.

**Required owner action:** configure matching random secrets in GitHub Actions and the corresponding Render service environment. Do not put secret values in source code or chat. After configuration, manually dispatch one run and verify the HTTP response and delivery outcome. This audit did not change or create any secret.

### P1 — Direct-message conversation uniqueness

The schema guarantees unique membership per conversation but does not enforce one direct conversation per unordered user pair at the database level. The application performs a find-then-create sequence, which can race under concurrent requests.

**Target:** design a safe pair-key/constraint and backfill strategy after checking duplicates in production. Do not add a uniqueness migration until existing data has been inspected.

### P1 — CI database connection secret is malformed

The GitHub Actions quality workflow has a configured `DATABASE_URL`, but the connectivity check cannot connect. The Prisma error reports the parsed host as `2006` on port `5432`, indicating the stored connection URL is malformed or the host portion was copied incorrectly. The secret value was not exposed in this audit.

**Required owner action:** re-copy the complete Supabase Session Pooler URI (port 5432) from Supabase Connect and update the GitHub Actions `DATABASE_URL` secret; verify `DIRECT_URL` separately. Do not send either URI through chat.

### P1 — High-severity dependency advisories

The existing CI `npm audit --omit=dev --audit-level=high` step reports five high-severity findings involving `deepmerge-ts`, `effect` and `zod`. The suggested automatic force fix would jump Prisma 6 to Prisma 7 and Zod 3 to Zod 4, which are major-version changes and could break the current application.

**Target:** review the dependency tree and advisories, select compatible patched versions/overrides or plan controlled major migrations, then run full type/build/regression checks. Do not run `npm audit fix --force` on production-bound code.

### P1 — Duplicate Render service is misconfigured

Render also contains `smartAPP-databaseconnect`, a second root-level web service connected to the same repository and using the same root build/start commands as the primary `smartAPP` service. Its latest inspected deployment failed. Logs show Prisma error `P1012` because `DATABASE_URL` is not configured, followed by no open port detection. The main `smartAPP` service is separate and has a successful deployment.

**Required owner decision:** establish whether this duplicate service is still used. Do not suspend or delete it until ownership and traffic are confirmed. If retained, configure it intentionally; if obsolete, retire it with an approved change.

### P2 — Automated test coverage

Root `package.json` has no `test` script or dedicated test runner. GitHub Actions runs Prisma validation, Prisma generation, TypeScript checking, production build and a conditional database connectivity check. These are useful CI checks but not unit, integration or end-to-end tests. The two CI workflows overlap and both perform build work. In the inspected PR run, the standalone Next.js CI build passed, but the quality workflow failed its database connectivity check and dependency audit; its Prisma validation, TypeScript check and production build passed.

**Target:** add focused tests for ownership, Messenger approval, auth/session expiry, media signature inputs, reminder timezone/deduplication and budget boundaries; add critical browser journeys. Consolidate duplicate build work where safe.

### P2 — Security hardening

- `next.config.ts` sets several useful headers but no Content Security Policy is configured.
- Cookie-authenticated mutation routes need a consistent Origin/CSRF policy review.
- Login and search abuse controls need strengthening.
- The core Data Center authentication endpoint returns a bearer token to its same-origin Data Center proxy. The proxy stores it in an HttpOnly, Secure, SameSite cookie and returns only the user object to the browser; retain this boundary and review the proxy's origin/CSRF protections.
- The current permissions policy denies camera and microphone; voice/video calling behavior must be reconciled with this before representing calls as fully supported.
- Media uploads enforce a Cloudinary URL prefix after upload, but server-side upload policy, resource limits, ownership and orphan cleanup need a complete review.

No secrets were read or exposed during this audit.

### P2 — Maintainability and performance

- `app/globals.css` is approximately 254 KB, alongside multiple NEXUS visual override stylesheets. Consolidate only after visual regression baselines.
- Social and story feeds use fixed limits; add cursor pagination before large-scale growth.
- Messenger uses polling for conversations and messages; this is not true realtime delivery.
- Student matching scores a bounded candidate set in application memory.
- Prisma schema and raw SQL tables have split ownership; document table ownership and move to a single migration lifecycle.
- The schema datasource inspected does not declare `directUrl`, while README instructions describe using one; reconcile documentation and Prisma configuration.

## 4. Render production inspection

- Main service `smartAPP` is connected to `NexusEngineer-sam/smartAPP`, branch `main`, auto-deploy enabled.
- Render build command: `yarn install && yarn build`; start command: `yarn start`.
- No Render health-check path is configured, although `/api/health` exists in the repository.
- The latest observed deployment on 2026-12-11 built commit `8e7e670668b7e9a2b191f0240080284e496b364e` and Render recorded build and deploy as succeeded.
- Recent logs include Prisma's deprecated `package.json#prisma` configuration warning and client-disconnect `ECONNRESET` / `Error: aborted` traces. The latter are not, by themselves, proof of an application defect.
- The main Render service is Free plan, Oregon, one instance, with no build cache. This limits available capacity and should guide performance decisions.
- A duplicate root-level `smartAPP-databaseconnect` service is misconfigured: its logs show missing `DATABASE_URL` (Prisma P1012) and failed deploys. It was not suspended or deleted.
- The production health endpoint could not be independently fetched during this inspection. GitHub Actions scheduler runs for reminders and backups were inspected; both failed because required secrets were absent. A successful Render deploy is not proof that database connectivity or all user journeys work.

## 5. Product constraints

- Preserve existing accounts, records, API behavior and working features.
- Do not add AI or AI-powered features. Existing `app/api/ai/*` files are present in the repository; this upgrade does not expand them or introduce new AI functionality.
- Do not introduce paid providers or infrastructure without approval.
- Continue using Render and the existing Supabase database.
- Do not run destructive schema changes or deploy unverified changes to production.

## 6. Recommended engineering sequence

1. Restore the missing scheduler secrets and verify reminder/backup runs; complete baseline tests and a verified database backup/restore rehearsal.
2. Resolve Messenger approval behavior and test both sender and recipient journeys.
3. Map raw SQL tables to migration ownership; stop runtime DDL only after safe migrations exist.
4. Repair the malformed CI database connection secret and address high-severity dependency advisories without forced major upgrades.
5. Separate schema release steps from application build/start.
6. Add centralized origin checks, rate limits and request-size controls.
7. Add cursor pagination and inspect query plans/indexes.
8. Make reminder delivery observable and batch-safe.
9. Add privacy controls, moderation, export/deletion and retention review.
10. Establish UI regression coverage before consolidating styles.
11. Verify Render health, database connectivity, push delivery and Android behavior before calling any release production-ready.

## 7. Current implementation status

- Messenger request/acceptance fix: committed to `hardening/messenger-approval-audit-2026-12-11`. Standalone Next.js CI production build and TypeScript validation passed for the code changes. The quality workflow's Prisma validation, TypeScript check and production build passed, but its external database connectivity and dependency-audit steps failed. Manual two-account acceptance/decline testing remains pending.
- Main branch: unchanged by this branch.
- Production: unchanged; no Render deployment triggered. Cloudflare's PR preview integration reported a failed build and no deployment for the PR head; its build log API returned HTTP 403 in this inspection, so the failure cause could not be verified.
- Database: unchanged; no migrations executed.
- New features: none introduced in this audit branch.
