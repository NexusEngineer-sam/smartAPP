# NEXUS OFFICE OF ENGINEERS — Background Runtime

## What this runtime does

The dedicated worker continuously polls the PostgreSQL-backed engineering task queue. It atomically claims one queued task using `FOR UPDATE SKIP LOCKED`, acquires expiring specialist leases, and coordinates the existing SAM AI provider through CTO, Application Security, QA, and Executive review passes. Every contribution is persisted in `NexusEngineeringMessage`; task state and worker heartbeats are stored in PostgreSQL.

This is a real background process and does not depend on a Founder keeping the Data Center page open. Multiple worker instances can safely compete for queued tasks because claims are atomic. Specialist leases prevent overlapping reviews from using the same shared specialist simultaneously.

## Current execution boundary

The worker performs **autonomous planning and engineering review only**. It does not:
- read or write GitHub repositories;
- execute shell commands or arbitrary project code;
- run tests or claim test results;
- deploy or change production infrastructure;
- purchase services, subscribe to paid plans, or spend money;
- access or disclose secrets.

A successful task ends in `REVIEWED`, not `DEPLOYED`. This is intentional until a separately isolated code sandbox, scoped repository credentials, test harness, and Founder approval gates are implemented.

## Run locally

From the repository root:

```bash
yarn install
yarn prisma generate
OFFICE_OF_ENGINEERS_WORKER_ENABLED=true yarn office:worker
```

Required environment:
- `DATABASE_URL`: same PostgreSQL database used by the NEXUS API.
- `AI_PROVIDER_API_KEY` (or existing `GROQ_API_KEY`): existing SAM AI provider key.
- `AI_PROVIDER_BASE_URL` and `AI_MODEL`: optional; existing provider defaults are retained.
- `OFFICE_OF_ENGINEERS_WORKER_ENABLED=true`: explicit opt-in; without it the worker exits safely.
- `OFFICE_WORKER_ID`: optional stable worker label.
- `OFFICE_WORKER_POLL_MS`: optional polling interval, minimum 2000 ms, default 5000 ms.

The worker creates its heartbeat and queue-support columns/tables idempotently. It also recovers tasks left in `PROCESSING` for more than 15 minutes. Tasks are retried up to three attempts; exhausted tasks become `FAILED`. Partial specialist results are preserved as `PARTIAL_REVIEW`.

## Render deployment

Create a **separate Background Worker service** from the same repository and branch. Do not replace or alter the existing web services.

- Root directory: repository root.
- Build command: `yarn install --frozen-lockfile && yarn prisma generate` (use the repository's actual package manager/lockfile if it differs).
- Start command: `yarn office:worker`.
- Add the required environment variables above, using the same database and SAM AI provider configuration as the API service.
- Set `OFFICE_OF_ENGINEERS_WORKER_ENABLED=true` only on this worker service.
- Keep the flag unset/false on ordinary web services to avoid accidentally starting duplicate worker loops there.

The worker is serial per process and makes up to four SAM AI provider requests per completed task. Provider usage may consume the existing quota or incur charges according to the configured provider. Keep the worker disabled until the Founder has confirmed provider limits and any costs.

## ngrok connectivity

Agent-to-agent communication inside this company is handled by the persistent PostgreSQL task/message store; it does not require a public tunnel. ngrok is a connectivity layer, not the orchestration engine. Add a secured ngrok endpoint only when a real inbound webhook, local development callback, or remote tool callback is required. Never expose PostgreSQL, model API keys, or the worker's internal control surface through a public tunnel. Store ngrok credentials only as server-side secrets and restrict ingress to authenticated webhook routes.

## Monitoring

The Data Center page reads `NexusEngineeringWorkerHeartbeat` and refreshes its status every 10 seconds. A heartbeat older than 90 seconds is shown as waiting/stale rather than incorrectly appearing online. Inspect worker logs for `[OFFICE_WORKER_TASK_ERROR]` and `[OFFICE_WORKER_LOOP_ERROR]`.

## Recovery and safety notes

- Claims use row locking with `SKIP LOCKED` so parallel workers do not claim the same task.
- Specialist leases expire and are released on completion/failure.
- Stale `PROCESSING` tasks are recovered on the next worker loop.
- Only Founder-authenticated API requests can create and inspect tasks.
- Worker credentials remain server-side; the Data Center browser never receives provider keys.
- No database migration is destructive; runtime support uses additive `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` operations.
