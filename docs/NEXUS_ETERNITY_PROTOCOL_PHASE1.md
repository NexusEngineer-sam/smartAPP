# NEP Phase 1 — Eternity Event Fabric

## Files
- prisma/nep-event-fabric.sql: additive PostgreSQL ledger, indexes, and mutation-blocking triggers.
- lib/nep/event.ts: server-only append helper with stable JSON canonicalization, SHA-256 event hashes, and a transaction-scoped advisory lock.
- app/api/data-center/eternity/events/route.ts: ROOT OWNER-only read and latest-window integrity verification endpoint.
- data-center/app/api/eternity/events/route.ts: forwards the Data Center session securely to the Campus API.
- data-center/app/eternity/page.tsx: dedicated ETERNITY CONTROL CENTER UI, linked from the root-owner navigation.

## Integrity model
Each event hash covers a canonical JSON payload containing event ID, actor, type, resource reference, metadata, occurrence time, and previous hash. A transaction-scoped PostgreSQL advisory lock serializes chain-head selection across application instances sharing the database.

Triggers reject ordinary UPDATE and DELETE operations. A database owner/superuser can still bypass them; independently signed checkpoints in a separately controlled KMS/HSM and storage boundary are a later phase.

## Integration contract
Call appendNepEvent(tx, input) inside the same Prisma transaction as the state change. Derive actorId from the authenticated server-side principal. Never accept actor IDs, roles, or privileged event types from the browser. Minimize metadata; exclude secrets, credentials, raw message contents, and unnecessary location data.

The ROOT OWNER Admin Bot command recorder now attempts a best-effort NEP event append after preserving its existing AuditLog write. If the ledger has not been provisioned or is temporarily unavailable, the existing Admin Bot flow continues and the legacy AuditLog remains authoritative. This append is intentionally not represented as transactionally atomic with the legacy audit write. Other modules do not yet emit NEP events; each integration requires review and tests.

## Deployment gates
1. Verify target branch and database identity; take and verify a backup.
2. Provision the ledger in staging using `yarn db:nep` (or the equivalent package-manager command) after verifying the database URL and backup. The script is intentionally not part of automatic application startup.
3. Run build/typecheck, concurrent append, hash tamper, trigger, and admin authorization tests.
4. Exercise rollback/restore. Preserve ledger evidence; do not casually drop the table.
5. Deploy only after explicit review and staging verification.

## Limitations
A dedicated `db:nep` command provisions the additive ledger SQL; it is intentionally excluded from automatic startup until an operator reviews the target database and backup. No KMS/HSM signer or external checkpoint publisher exists yet. The API verifies at most the latest 100 events. No client write endpoint is exposed. No production migration, Render deployment, or APK build has been run.


## Phase 3 foundation — Adaptive Defense (read-only)
- `lib/nep/defense.ts` evaluates explainable thresholds against the existing administrator AuditLog.
- `app/api/data-center/eternity/defense/route.ts` exposes findings only to the configured ROOT OWNER.
- `data-center/app/api/eternity/defense/route.ts` proxies the request through the existing Data Center session.
- The Control Center displays findings and explicitly labels them as human-review candidates.
- Rules cover bursts of role changes, repeated account activation/suspension, high-frequency ADMIN BOT commands, and multi-admin role changes on one target.
- Tests cover thresholds, false-positive boundaries, cross-admin patterns, and expired windows.

This is deterministic, read-only detection—not an AI model, not proof of compromise, and not automated containment. Thresholds require calibration against real operating patterns before production reliance.

## Offline review update — integrity verification hardening
The ROOT OWNER verification endpoint now checks more than the SHA-256 of the stored canonical payload. It also parses the payload, requires canonical serialization, and compares the payload's event ID, actor, event type, resource references, metadata, occurrence timestamp, and previous hash against the corresponding database row columns. This detects column-only tampering where the canonical payload and its hash were left untouched.

The automated test suite includes a regression test for altered event type and metadata columns. These tests are committed but still require a completed CI result before they can be called passing. The API continues to verify only the latest 100 returned events; a valid window is not a complete historical proof and does not replace an externally signed checkpoint.


## Additional offline validation hardening
- `lib/nep/hash.ts` now provides strict metadata normalization before canonical serialization.
- Metadata validation rejects undefined, functions, symbols, bigint values, non-finite numbers, dates/class instances, circular references, accessor properties, and sparse arrays instead of allowing JSON serialization to silently omit or coerce values.
- Regression tests cover metadata rejection and cloning, plus actor/resource/time/previous-hash column tampering and non-canonical or extended payloads.
- These are committed source-level tests; no CI run has yet reported execution of the latest test suite.


## Additional validation and bounded-analysis safeguards
- Event append now rejects empty/oversized actor and resource identifiers and invalid Date values before database writes.
- The defense API explicitly reports `analysisTruncated` when the 500-record query limit is reached and labels the findings as based on only the newest 500 matching records.
- Phase 2 external checkpoint trust requirements are specified in `NEXUS_ETERNITY_PROTOCOL_PHASE2_CHECKPOINTS.md`; no KMS/HSM or external signer is configured yet.
