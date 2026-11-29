# NEXUS Cloudflare migration (staging only)

## Safety boundary

This branch is preparation work only. It does not deploy to production, change DNS, alter the existing Render service, or run database schema commands. Keep Render and the current PostgreSQL database online until the Cloudflare preview has passed the acceptance checklist.

## Current architecture discovered

- Next.js 16 App Router and React 19
- Prisma ORM 6.19 with PostgreSQL (currently documented as Supabase)
- Database-backed sessions and HTTP-only cookies
- Web Push (VAPID), Cloudinary media uploads, Google Drive OAuth/backup
- Reminder endpoint currently invoked by an external cron service
- SQL compatibility scripts are run by the Render start command

## Target staging architecture

- Cloudflare Workers with the official OpenNext adapter (not Pages static hosting)
- Wrangler preview worker name: `nexus-campus-os-preview`
- Existing PostgreSQL database retained for the first staging pass
- Prisma 6 engine-less client with the PostgreSQL driver adapter
- Existing Cloudinary media storage retained
- Existing VAPID keys and Google OAuth credentials copied only into Cloudflare secrets after owner authentication

## Required Cloudflare secrets / variables

Do not commit values to Git. Configure them in the Cloudflare dashboard or with Wrangler after authenticating the owner account.

Required:
- `DATABASE_URL`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` only if the app's owner bootstrap flow needs them
- `NEXUS_REMINDER_CRON_SECRET` (or the current `CRON_SECRET` fallback)
- `VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

Optional, depending on enabled features:
- `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REDIRECT_URI`, `GOOGLE_DRIVE_TOKEN_ENCRYPTION_KEY`
- `GROQ_API_KEY`, `GROQ_MODEL`
- `CAMPUS_API_URL` and data-center secrets if the separate Data Center is brought into this deployment
- Other environment names referenced by the app must be audited before staging

Never paste secret values into chat or commit them into this repository. Build-time variables and runtime secrets are separate Cloudflare settings; only expose public `NEXT_PUBLIC_*` values to browser builds.

## Database safety

1. Take a verified PostgreSQL backup before the first staging connection.
2. Use the existing database URL only after confirming it is the intended Supabase project.
3. Do not run `prisma db push`, SQL scripts, or destructive migrations against production during staging.
4. Use read-only health checks first, then test writes only with a dedicated test account and remove only those test records.
5. Preserve all existing SQL scripts and compare their effects before designing a migration system. The Render startup command must not be copied into a Worker startup hook.

## Reminder scheduler

The current app has a protected `POST /api/jobs/reminders` endpoint. Cloudflare Cron Triggers invoke a Worker scheduled handler, not an arbitrary HTTP route directly. Before cutover, implement a separate scheduled Worker (or an explicitly supported scheduled entrypoint) that calls the protected endpoint with the configured secret. Test deduplication and timezone behaviour; never run the old and new schedulers simultaneously during cutover.

## Staging acceptance checklist

- [ ] OpenNext build completes with the project's actual Next.js version
- [ ] Worker preview starts in the Cloudflare runtime
- [ ] `/api/health` reports the intended database as connected
- [ ] Register, login, logout, session expiry and cookie security work
- [ ] Discover feed, post, like, comment and share work
- [ ] Status upload, view, reply and expiry work
- [ ] Messenger and conversation isolation work
- [ ] Push subscription and test push work
- [ ] Timetable, study reminders, budget alerts and daily check-in work
- [ ] Cloudinary image/video uploads work
- [ ] Google Drive OAuth callback and backup work (if configured)
- [ ] Admin and Data Center permissions remain isolated
- [ ] Android installed app and deep links work on the preview URL
- [ ] Backup restore procedure is documented and tested

Only after every required item passes should a separate production cutover plan be approved. Keep Render available as rollback until the new deployment has been stable and data integrity verified.
