# NEP Phase 3.3 — Background Publisher Worker Contract

> Status: bounded worker orchestration and queue adapter contract are implemented as source and unit tests. No queue provider, scheduler, worker process, database job table, KMS/HSM, or object store is configured.

## Worker behavior

`lib/nep/worker.ts` implements one bounded worker tick:
- atomically claims one job through a queue adapter with a time-bounded lease;
- validates job identity and delivery count;
- runs the Phase 3.2 checkpoint publisher;
- acknowledges only after signature verification and external object readback;
- retries transient provider/readback/retention failures with bounded exponential backoff and jitter;
- dead-letters malformed jobs, invalid signatures, chain/range failures, key mismatches, object conflicts, and exhausted deliveries;
- records only sanitized error class names as retry reason codes, never raw provider messages or credentials.

## Required queue adapter guarantees

A real adapter must provide durable storage, atomic claim/lease semantics, lease expiry after worker crash, idempotent completion, bounded retry delivery, delayed scheduling, restricted dead-letter access, and monitoring for queue age/depth and poison jobs. It must preserve the job idempotency key across retries. Do not use an in-memory queue in production.

## Operational constraints

- Run as a separate server-side worker/service, not as a public Next.js route or browser task.
- Keep concurrency low and bounded; use a per-chain publisher lease to prevent two workers from signing competing heads.
- Never make application login, Messenger, SOS, or normal audit writes wait for checkpoint publication.
- Alert on repeated signer/storage failures, dead-letter growth, stale queue age, missing checkpoint intervals, and lease contention.
- Do not expose job payloads, signatures, trust bundles, provider errors, or receipts to ordinary users.

## Still not configured

A production queue/scheduler and its service identity, managed signer, external retention-locked object store, trust bundle distribution, provider adapters, and operational alerts must be selected and independently tested. The worker source alone does not schedule itself and does not publish anything until a trusted adapter and worker process are deployed.

No migrations, provider credentials, production configuration, Render deployment, APK build, or merge were performed.
