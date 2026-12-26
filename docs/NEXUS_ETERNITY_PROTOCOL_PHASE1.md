# NEP Phase 1 — Eternity Event Fabric

## Files
- prisma/nep-event-fabric.sql: additive PostgreSQL ledger, indexes, and mutation-blocking triggers.
- lib/nep/event.ts: server-only append helper with stable JSON canonicalization, SHA-256 event hashes, and a transaction-scoped advisory lock.
- app/api/data-center/eternity/events/route.ts: ADMIN-only read and latest-window integrity verification endpoint.

## Integrity model
Each event hash covers a canonical JSON payload containing event ID, actor, type, resource reference, metadata, occurrence time, and previous hash. A transaction-scoped PostgreSQL advisory lock serializes chain-head selection across application instances sharing the database.

Triggers reject ordinary UPDATE and DELETE operations. A database owner/superuser can still bypass them; independently signed checkpoints in a separately controlled KMS/HSM and storage boundary are a later phase.

## Integration contract
Call appendNepEvent(tx, input) inside the same Prisma transaction as the state change. Derive actorId from the authenticated server-side principal. Never accept actor IDs, roles, or privileged event types from the browser. Minimize metadata; exclude secrets, credentials, raw message contents, and unnecessary location data.

No existing module emits NEP events automatically in this phase. Module-by-module integration requires review and tests.

## Deployment gates
1. Verify target branch and database identity; take and verify a backup.
2. Apply the SQL to staging first.
3. Run build/typecheck, concurrent append, hash tamper, trigger, and admin authorization tests.
4. Exercise rollback/restore. Preserve ledger evidence; do not casually drop the table.
5. Deploy only after explicit review and staging verification.

## Limitations
No KMS/HSM signer or external checkpoint publisher exists yet. The API verifies at most the latest 100 events. No client write endpoint is exposed. No production migration, Render deployment, or APK build has been run.
