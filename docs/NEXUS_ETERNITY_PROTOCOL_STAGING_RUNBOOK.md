# NEXUS ETERNITY PROTOCOL — Staging Operations Runbook

> Status: preparation only. No database migration or deployment has been executed by this runbook.

## Non-negotiable safety gates
- Never run the provisioning command against production while staging validation is pending.
- Confirm the selected environment and database host using the deployment provider's secret/environment interface. Do not print, paste, commit, or screenshot a full database URL or password.
- Confirm the database is the intended NEXUS staging database and that a recent backup exists.
- Verify the backup can be restored before treating it as a recovery plan.
- Keep the application change isolated until CI, staging checks, and a human review are complete.

## Read-only preflight
Run these queries against the intended staging database before provisioning:

```sql
SELECT current_database() AS database_name,
       current_user AS database_role,
       current_schema() AS schema_name,
       now() AS checked_at;

SELECT to_regclass('"NepEvent"') AS nep_event_table;
```

Expected before first install: the correct staging database identity and `nep_event_table` is NULL. If the table already exists, stop and inspect its structure and existing data before proceeding. Do not assume a partial install is safe to overwrite.

## Provisioning
Only after backup verification and database identity confirmation, run the explicit package script from the reviewed NEP branch in the staging environment:

```bash
yarn db:nep
```

Do not add this command to startup, build hooks, or automatic deploy scripts. The SQL is intended to be additive; inspect the exact script and target database again immediately before execution.

## Post-install verification
Run the following read-only checks:

```sql
SELECT COUNT(*) AS event_count,
       MIN("recordedAt") AS first_recorded_at,
       MAX("recordedAt") AS latest_recorded_at
FROM "NepEvent";

SELECT trigger_name, event_manipulation, action_timing
FROM information_schema.triggers
WHERE event_object_table = 'NepEvent'
ORDER BY trigger_name, event_manipulation;
```

Then verify through the ROOT OWNER-only Control Center:
- An empty ledger reports no recorded events, not a fabricated healthy event history.
- A newly recorded test event appears once.
- The latest-window verifier reports the correct sequence and hash.
- A controlled staging-only test changing a copied row's event columns is rejected by the append-only trigger; separately validate that the verifier detects column/payload mismatches using the unit tests.
- Ordinary application accounts cannot access the event or defense endpoints.
- ROOT OWNER access succeeds only with a valid active ADMIN session matching the configured `ADMIN_EMAIL`.

Do not perform destructive UPDATE, DELETE, or TRUNCATE tests against valuable audit evidence. Use disposable staging data only.

## Recovery and rollback
- If provisioning fails, stop and capture the exact database error without exposing secrets.
- Do not automatically drop `NepEvent` or its triggers as a rollback step. Preserve any events already recorded for investigation.
- Restore from the verified backup only under the database owner's approved recovery procedure.
- Record the database identity, migration outcome, event count, and operator approval in the deployment record.

## Release gates
1. Fresh CI for the exact PR head is green.
2. Staging provisioning and verification are successful.
3. Authorization, concurrent append, hash-chain, tamper-detection, and defense-rule tests pass.
4. Security review confirms no secrets or sensitive message/location payloads are logged.
5. Human approval is recorded before merge and production rollout.
6. Render deployment and Android compatibility are verified separately; a successful web deployment is not proof that a new APK has been built or installed.

## Known implementation boundaries
- The ledger is integrated only with the Admin Bot command recorder so far, and that write is best-effort rather than atomic with the existing AuditLog entry.
- Defense is deterministic and read-only; it does not suspend accounts or claim AI threat detection.
- The API checks at most the latest 100 event records.
- Database-owner/superuser tampering cannot be defeated by same-database triggers. External signed checkpoints using a separately controlled KMS/HSM and storage boundary remain future work.
- Post-quantum cryptography, distributed quorum trust, temporal reconstruction, and controlled self-optimization are not implemented.
