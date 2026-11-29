# NEXUS Autonomous 2.0 — Engineering Roadmap

**Status:** Approved for implementation  
**Product direction:** Autonomous Personal Campus Operating System  
**Primary audience:** University students, starting with UDOM  
**Existing stack:** Next.js 16 App Router, React 19, TypeScript, Prisma 6, PostgreSQL/Supabase, Render, installable PWA.

## Product north star

NEXUS should understand a student's goals and preferences, anticipate useful next steps, and carry out approved tasks across study planning, personal schedules, budgeting, communication, and campus information. Autonomy must be transparent, reversible where possible, and permission-scoped.

## Verified baseline from repository audit

- Authenticated student accounts and role-based admin routes exist.
- AI chat endpoint exists at `POST /api/ai/chat`; it currently uses Groq and explicitly has no access to private student records or action execution.
- Daily budget API and UI exist; budget data is scoped to the authenticated user.
- Personal schedule API exists for classes, study, assignments and exams.
- Timetable reminder job and notification records exist.
- Web Push subscription endpoints, a service worker, and a phone-alert enrollment UI exist.
- Alarm UI exists, but its audio/timer implementation runs in the browser page and is not a reliable background Android alarm.
- The app is an installable PWA today. A native Android APK/AAB and native background alarm service are not established by the current repository evidence.
- `next.config.ts` currently denies camera and microphone through Permissions-Policy; this must be reviewed before enabling calling or voice capture.

## Delivery principles

1. Stabilize and test existing functionality before adding parallel implementations.
2. Preserve the current white/blue, compact, feed-first mobile design; avoid empty side panels, duplicate navigation and unnecessary cards.
3. Keep user data private and tenant-scoped on every server action.
4. Never allow model-generated text to execute arbitrary SQL, shell commands, raw URLs, or unrestricted API calls.
5. Use typed, allow-listed tools with server-side authorization and validation.
6. Require explicit confirmation for consequential actions (sending messages, publishing posts, spending money, deleting data, changing account/security settings, or contacting third parties).
7. Provide an audit trail for autonomous actions and a user-visible way to revoke permissions.
8. Design for Tanzania time zone (`Africa/Dar_es_Salaam`) and TZS currency where relevant.
9. Do not claim background delivery until verified on a real Android device with the app closed and battery restrictions considered.
10. Do not expose secrets in source control; provider keys remain server-side environment variables.

## Phased implementation

### Phase 0 — Baseline audit and release safety
- Map existing routes, components, schema, cron jobs, service worker and environment variables.
- Capture baseline TypeScript/build status and identify production-only dependencies.
- Verify Render health, database connectivity, scheduler cadence and push-provider configuration.
- Establish regression checklist for sign-in, profile, feed, status, messenger, budget, schedules, alarm and push.
- Keep this work on a feature branch until verified.

**Exit criteria:** reproducible build, documented deployment prerequisites, no known critical data-isolation or authentication regression.

### Phase 1 — Reliability foundation
- Fix notification settings entry point and permission/status feedback.
- Add health diagnostics for service-worker registration, notification permission, push subscription and VAPID configuration without revealing secrets.
- Harden reminder idempotency, retries and delivery outcomes.
- Separate browser-only alarm behavior from native Android alarm capability in UI copy.
- Add automated tests for timezone boundaries, budget thresholds, schedule ownership and push payload handling.

**Exit criteria:** a student can diagnose why phone alerts are not arriving; reminder jobs are observable and deduplicated.

### Phase 2 — NEXUS AI Brain
- Replace the stateless chat-only model with a user-scoped assistant context assembled server-side.
- Add opt-in memory/preferences with inspect, edit and delete controls.
- Add typed intent planning: explain proposed action, required data, permissions and side effects before execution.
- Keep provider abstraction (Groq first; provider can be swapped through server configuration).
- Add rate limits, input/output limits, timeout handling and safe fallback.

**Exit criteria:** AI can answer using authorized NEXUS data, but cannot bypass permissions or execute unapproved actions.

### Phase 3 — Autonomous Action Engine
- Introduce an allow-listed action registry (schedule, reminder, budget check-in, study plan, notification preference).
- Use a propose → validate → confirm (when required) → execute → audit lifecycle.
- Add per-tool scopes, idempotency keys, ownership checks and action history.
- Add user controls: pause autonomy, revoke scopes, review pending actions and undo supported changes.

**Exit criteria:** approved actions execute reliably and are traceable; high-impact actions always require confirmation.

### Phase 4 — Smart Life and Money Guardian
- Merge personal schedule and timetable into a unified agenda view without duplicating records.
- Predict conflicts and suggest study blocks using availability and user preferences.
- Improve expense capture, daily check-in, weekly insights and budget threshold alerts.
- Provide forecasts with confidence/assumption explanations; never present estimates as guaranteed facts.

**Exit criteria:** daily plan and budget insights are accurate, explainable and user-editable.

### Phase 5 — Social Universe
- Regression-test feed visibility, friend requests, private conversation membership and status ownership/viewers.
- Fix cross-user message leakage before adding more chat features.
- Add notification deep links and delivery status.
- Evaluate voice/video calling provider and camera/microphone permissions; obtain explicit consent before call media starts.

**Exit criteria:** no cross-user data exposure; messaging, status and calls work on supported devices.

### Phase 6 — Smart Study Zone
- Add notes/document ingestion with ownership and file-size limits.
- Add grounded AI explanations, quizzes and revision plans.
- Link study tasks to the unified agenda with user approval.
- Clearly label AI-generated content and cite the student's supplied source material where possible.

**Exit criteria:** study tools are useful, private and integrated with the agenda.

### Phase 7 — Android native companion
- Decide and document the native wrapper/bridge approach (Capacitor or a dedicated Android shell) after checking current deployment and plugin compatibility.
- Implement native notification channels, exact/inexact alarm strategy, boot rescheduling, runtime permissions and battery-optimization guidance.
- Keep PWA fallback working.
- Build signed APK/AAB and test on physical Android devices, including app-closed, reboot, Doze and denied-permission scenarios.

**Exit criteria:** native capabilities are demonstrated on-device; no feature is labelled native before verification.

### Phase 8 — Premium release
- Optimize bundle size, image/media loading, database query count and realtime subscriptions.
- Run accessibility, security, privacy and regression checks.
- Release gradually with rollback plan and versioned database migrations.

## Initial engineering sequence

1. Finish the baseline audit and establish a green build.
2. Implement notification diagnostics and reliable delivery observability.
3. Introduce AI action planning without executing side effects.
4. Add the safe action registry and approval workflow.
5. Expand into the unified agenda and budget intelligence.

## Release gates

- Build and TypeScript checks pass.
- Authentication and authorization tests pass.
- User A cannot read or mutate User B's data.
- No secrets are committed or returned to clients.
- Push and alarm behavior is tested on a real Android device.
- Database changes use reviewed, additive migrations.
- Render deployment and health endpoint are verified before calling a release live.
