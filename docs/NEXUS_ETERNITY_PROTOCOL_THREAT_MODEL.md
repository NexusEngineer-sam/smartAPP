# NEXUS ETERNITY PROTOCOL — Phase 1 Threat Model

> Status: design and review artifact for the isolated `nep/architecture-foundation` branch. This document does not claim that future controls are deployed.

## 1. Security objectives

1. Preserve an attributable, ordered record of selected privileged administrative actions.
2. Detect accidental or unauthorized changes to recorded event data within the verification window.
3. Restrict event history and defense findings to the configured ROOT OWNER identity.
4. Detect selected high-volume administrative patterns and present explainable review candidates.
5. Preserve existing NEXUS AuditLog behavior when the additive NEP ledger is unavailable.
6. Avoid collecting message bodies, passwords, authentication tokens, precise location history, or unrelated personal data in NEP metadata.

## 2. Assets and trust boundaries

| Asset | Security requirement | Current boundary |
|---|---|---|
| ROOT OWNER session | Authenticate and authorize every request | Existing session token hash, active ADMIN role, configured ADMIN_EMAIL |
| AuditLog | Preserve existing application audit trail | Existing Prisma-managed table |
| NepEvent ledger | Append-only application event history | PostgreSQL table, triggers, hash chain |
| Canonical event payload | Bind event fields to their hash | SHA-256 canonical JSON |
| ETERNITY Control Center | Reveal privileged audit information only to owner | Data Center session proxy to Campus API |
| Defense findings | Explain suspicious administrative patterns | Read-only deterministic rules |

The browser is untrusted. Data Center server routes are a proxy boundary. Campus API authorization is the final authorization boundary. The application database is trusted for normal operation but is not an independent trust anchor against its own owner or superuser.

## 3. Threat actors and assumptions

Consider:
- an unauthenticated internet user;
- an authenticated ordinary NEXUS account attempting privilege escalation;
- a compromised non-owner administrator account;
- a compromised ROOT OWNER session or browser;
- a malicious or compromised application server;
- a database operator or database superuser;
- an attacker able to replay requests or cause bursts of administrative actions.

Assumptions:
- TLS and hosting-provider account security are configured outside this code change;
- application secrets are not exposed to browser bundles or logs;
- database backups and provider access controls are managed operationally;
- a SHA-256 hash chain stored only in the same database cannot prove integrity against a privileged database operator who can rewrite the entire chain.

## 4. Threat scenarios and current controls

| Threat | Current control | Residual risk / required follow-up |
|---|---|---|
| Ordinary user reads privileged event history | Campus API checks ROOT OWNER session on every request | Add integration tests for missing, expired, inactive, wrong-role and wrong-email sessions |
| Attacker changes an event row | UPDATE/DELETE/TRUNCATE triggers; verifier checks canonical payload against row columns | Database owner can disable triggers or rewrite table and chain |
| Attacker changes only indexed columns | `verifyNepEventRecord` compares all represented columns to canonical payload | Exact-head CI and staging tamper tests still required |
| Concurrent writers fork the chain | Transaction-scoped PostgreSQL advisory lock serializes append operations | Add real PostgreSQL concurrency test before release |
| Admin performs many role/account changes | Deterministic threshold rules over AuditLog | Thresholds can create false positives; bounded query (500 records) may omit older events during extreme volume |
| Admin Bot is used repeatedly | Command burst rule and existing AuditLog | NEP append is best-effort and not atomic with AuditLog |
| Browser bypasses Data Center UI | Campus API repeats ROOT OWNER authorization | Test both proxy and direct API access |
| Sensitive data is copied into ledger metadata | Current Admin Bot event metadata is intentionally limited | Enforce an event metadata allowlist and review every future producer |
| Full database history is rewritten | No complete same-database control can prevent this | Future external signed checkpoints using separate KMS/HSM and storage account |

## 5. Data minimization rules

NEP event producers must:
- record stable internal actor/resource identifiers only where necessary;
- use enumerated event types and bounded resource labels;
- store short, structured metadata with a documented schema;
- never store passwords, raw session tokens, API keys, message bodies, private chat attachments, or precise location traces;
- avoid copying complete request bodies or arbitrary user-provided text into the ledger;
- keep event metadata size bounded and validate it before append.

For link scanning, do not store full URLs or query strings by default. A normalized hostname may be recorded only where operationally justified.

## 6. Verification and release test plan

Before merge:
- [ ] Exact PR head passes the repository's required CI workflows.
- [ ] ROOT OWNER endpoint tests cover missing bearer token, malformed token, expired session, inactive account, non-ADMIN role, mismatched ADMIN_EMAIL, and valid owner.
- [ ] Data Center proxy cannot be used to bypass Campus API authorization.
- [ ] Hash tests cover canonical key order, metadata changes, actor/resource changes, event time, previous hash, malformed payload and malformed digest.
- [ ] A real PostgreSQL test runs concurrent append transactions and proves one continuous chain.
- [ ] Disposable staging tests prove UPDATE, DELETE and TRUNCATE are rejected.
- [ ] Read-only verifier detects column/payload mismatch using a controlled test fixture.
- [ ] Defense tests cover threshold boundaries, time-window expiry, null actors, high-volume inputs and ordering.
- [ ] Metadata review confirms no secrets, message content or location history are included.
- [ ] Staging backup and restore are verified before provisioning.

## 7. Incident response boundaries

A HIGH or MEDIUM finding is a request for human review, not proof of compromise. The current defense engine must not automatically suspend accounts, change roles, revoke sessions, or block users.

If a finding is raised:
1. Preserve relevant AuditLog and NEP evidence.
2. Confirm actor identity, session context, target account and approval trail.
3. Check whether the action was expected and authorized.
4. Escalate to the system owner/security operator.
5. Perform any containment only through an independently authorized, reviewed workflow.
6. Record the human decision and outcome in the existing audit process.

If hash verification fails, stop treating the displayed window as verified. Preserve the database state for investigation; do not delete or recreate the ledger to make the warning disappear.

## 8. Future security architecture (not implemented)

- External signed checkpoints: sign ledger head sequence/hash using a separately controlled KMS/HSM key and publish to an independently administered immutable store.
- Key lifecycle: rotation, revocation, dual control, audit of key use, disaster recovery and offline verification.
- Post-quantum migration: evaluate standardized ML-DSA for signatures and ML-KEM for key establishment using vetted libraries and a versioned hybrid migration plan. Do not invent cryptographic primitives.
- Distributed trust: independent witness services and quorum policy with explicit failure and recovery semantics.
- Temporal reconstruction: versioned state snapshots tied to verified event checkpoints.
- Controlled optimization: proposals generated in a sandbox, evaluated against tests and policy, then human-approved before production changes.

These are future phases and are not part of the current Phase 1 implementation.

## 9. Current release decision

Phase 1 remains a foundation branch, not a production security guarantee. Do not merge, provision production, or deploy until exact-head CI, PostgreSQL staging tests, authorization tests, security review, backup verification and human approval are complete.
