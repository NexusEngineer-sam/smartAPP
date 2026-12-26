# NEXUS ETERNITY PROTOCOL — Phase 3 Distributed Trust & Recovery

> Status: source-level verifier and recovery design added. No external signer, independent object store, scheduled publisher, recovery environment, or production control has been provisioned or exercised.

## 1. Phase 3 objectives

Phase 3 builds on the event ledger and external-checkpoint envelope specification to reduce single-database trust, detect rollback/forks, and make recovery repeatable. It does not claim that a database hash chain alone is tamper-proof.

## 2. Source implementation boundary

`lib/nep/checkpoint.ts` implements offline verification of a detached Ed25519 checkpoint envelope against a public key supplied by an independently controlled trust bundle. It validates:
- protocol, version, ledger, chain ID and canonical UTC timestamp;
- positive decimal sequence bounds without JavaScript number precision loss;
- SHA-256 digest of canonical payload bytes;
- canonical base64url Ed25519 signature encoding and signature validity;
- key identity, purpose, status and validity interval;
- genesis anchoring, previous-checkpoint digest continuity, chain identity and monotonic sequence progression.

The verifier does not load keys from the application database, create keys, sign checkpoints, publish objects, or claim that a signature is trusted merely because it verifies mathematically. The caller must supply an independently authenticated trust key. A retired key may verify historical checkpoints within its validity interval; a revoked key is rejected.

## 3. Trust bundle requirements

Before any production checkpoint can be trusted, establish a separately administered trust bundle containing:
- chain/environment ID and expected ledger identity;
- key ID, public key, purpose, validity interval and revocation state;
- out-of-band approval and distribution record;
- previous trust-bundle digest and recovery copy.

Pin the trust-bundle digest in an independent operator-controlled location. Do not retrieve the only public key copy from the same database or deployment that the checkpoint is meant to protect.

## 4. External publisher requirements

The future publisher must run as a restricted server-side workload. It must:
1. acquire a per-chain lease and read the ledger head;
2. verify the uncovered event range from the last trusted checkpoint;
3. request signing from a managed KMS/HSM without exporting private key bytes;
4. locally verify the returned signature against the pinned public key;
5. publish with conditional-create semantics to separately administered retention-locked storage;
6. read back and verify the stored envelope and retention receipt;
7. emit a bounded operational result and alert on failure.

The publisher must be idempotent on chain ID + head sequence + payload digest. It must never overwrite an existing checkpoint object. Ordinary login, messaging, SOS and audit writes must not wait for publication.

## 5. Recovery objectives and sequence

No numerical RPO/RTO is asserted until an operator measures the actual provider, database, backup and restore path.

### Recovery order
1. Declare incident and freeze privileged changes; preserve provider audit logs and external checkpoint objects.
2. Identify the last independently verified checkpoint and record its chain ID, head sequence, digest, key ID and storage receipt.
3. Restore PostgreSQL into an isolated recovery environment from a known backup. Do not overwrite the active production database during validation.
4. Verify the restored ledger from genesis or the latest trusted checkpoint through the restored head. Confirm the restored head is not older than the recovery point required by policy.
5. Compare restored database head against the newest external checkpoint. If the checkpoint is newer, treat the restored database as stale and investigate missing events; never silently roll the checkpoint backward.
6. Replay only independently recoverable business records through approved application workflows. Do not fabricate NEP event history or re-sign a rewritten chain as though it were original.
7. Rotate compromised credentials and revoke compromised signing keys through the provider's approved process. Publish a new trust bundle out of band.
8. Run authentication, authorization, data-integrity, messaging, notification and emergency-flow smoke tests in isolation.
9. Obtain ROOT OWNER and incident-owner approval before controlled cutover. Preserve the compromised snapshot and evidence for investigation.

## 6. Required failure states

Expose explicit states rather than a generic secure/green badge:
- `SIGNED_CHECKPOINT_VERIFIED`
- `UNSIGNED_TAIL_PRESENT`
- `CHECKPOINT_MISSING`
- `SIGNATURE_INVALID`
- `CHAIN_GAP`
- `KEY_REVOKED`
- `VERIFICATION_UNAVAILABLE`
- `RESTORE_BEHIND_TRUSTED_CHECKPOINT`

A valid signed checkpoint authenticates only the signed head and covered history that has been independently verified. It does not authenticate an uncheckpointed tail or prove that an event was truthful when recorded.

## 7. Operational safeguards

- Keep publisher credentials, KMS grants and storage credentials outside source control and database rows.
- Require least privilege, environment separation, dual approval for key lifecycle operations and independent audit logging.
- Enforce retention lock and conditional object creation outside the app's database administrator boundary.
- Rate-limit and bound retries; expose backlog age and last successful checkpoint time.
- Alert on missing checkpoint cadence, signature failures, sequence rollback, fork, trust-bundle drift and restore mismatch.
- Test backups by restoring them; a successful backup job is not proof of recoverability.
- Do not automatically suspend users or mutate production accounts based on anomaly signals alone.

## 8. Validation and release gates

Source tests cover envelope signatures, tampering, malformed encodings, key status/purpose/validity, genesis anchoring, sequence gaps/rollback and environment identity mismatch. These tests still need to run in CI.

Before staging activation:
- choose and document a KMS/HSM and independent object-store provider;
- provision a distinct staging chain ID and least-privilege service identities;
- establish independently pinned public trust bundle;
- test conditional create, retention lock and read-back;
- run concurrent publisher, provider outage, key rotation/revocation and restore-behind-checkpoint exercises.

Before production:
- complete an isolated restore drill and record measured RPO/RTO;
- complete security review and CI;
- confirm alert ownership, on-call process, key recovery and retention obligations;
- obtain explicit ROOT OWNER approval.

No production migration, provider configuration, deployment, APK build or merge is authorized by this document.
