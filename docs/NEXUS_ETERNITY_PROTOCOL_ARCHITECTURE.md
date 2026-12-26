# NEXUS ETERNITY PROTOCOL (NEP) — Architecture Foundation

**Repository:** NexusEngineer-sam/smartAPP  
**Base:** main  
**Work branch:** nep/architecture-foundation  
**Status:** Architecture baseline only; no runtime feature, schema migration, cryptographic claim, or deployment is delivered by this document.

## 1. Mission and engineering boundary

NEP is a security, trust, observability, and controlled-intelligence layer for the existing NEXUS modular monolith. It must strengthen existing modules without replacing their authentication, APIs, data ownership, or user experience.

NEP is not a claim of unknowable, unbreakable, quantum computing, sentient intelligence, or autonomous self-modifying software. Novelty must come from a carefully engineered composition of verifiable mechanisms, evaluated against measurable baselines.

## 2. Repository baseline verified on 2026-12-26

- Runtime: Next.js 16, React 19, TypeScript 5.7, Prisma 6, PostgreSQL; Render deployment is documented in repository history.
- Existing authentication uses an HTTP-only session cookie and a SHA-256 token hash persisted in the database.
- Existing `AuditLog` records actor, action, entity, metadata, and timestamp, but the current model is not a cryptographically chained event ledger.
- Existing SAM BOT provider adapter is server-side and OpenAI-compatible; the SAM BOT codebase has consented user memory and a small authenticated read-only tool set documented in prior phase notes.
- Existing Data Center admin audit endpoint is ADMIN-role gated. A separate Admin Bot command route has a ROOT OWNER check based on the configured ADMIN_EMAIL and a valid session.
- Existing NEXUS Shield, Campus Messenger, notifications, and user/admin APIs are already present and must be integrated through narrow server-side interfaces.
- The package manifest does not currently include a dedicated post-quantum cryptography library, a Supabase JS client, a distributed queue, or a dedicated metrics/telemetry backend.
- The repository's existing audit notes explicitly state that source inspection does not establish live Supabase settings, production RLS, Render environment values, production data state, or deployed runtime health.

## 3. Proposed NEP architecture

### 3.1 Eternity Control Plane

A server-only orchestration boundary that exposes typed capabilities to NEXUS modules. Each capability has:
- explicit caller identity derived from the existing server session;
- a narrow permission scope and resource ownership check;
- Zod-validated input and bounded output;
- idempotency where retries can cause duplicate effects;
- an audit event emitted transactionally with the protected state change where possible.

No browser-supplied role, user ID, root-owner flag, or trust score is authoritative.

### 3.2 Verifiable Event Fabric

Introduce an append-only NEP event stream for security-relevant actions. Each event contains a schema version, event ID, actor/service identity, event type, resource reference, minimized metadata, occurrence time, previous event hash, and canonical event hash.

Important limits:
- A hash chain detects accidental alteration and many forms of tampering, but a database administrator capable of rewriting the entire chain can recompute it.
- Stronger tamper evidence requires periodic signed checkpoints exported to a separately controlled storage/key boundary.
- Signing keys must be held by a managed KMS/HSM or equivalent protected signing service; they must never be stored in source code, client bundles, or ordinary database rows.
- Existing AuditLog remains compatible during migration; NEP does not silently reinterpret legacy records as cryptographically verified.

### 3.3 Trust and Identity Layer

Build on the existing session and role system:
- default-deny authorization;
- short-lived scoped service credentials for internal jobs;
- session/device inventory and revocation only after a safe device identity model is defined;
- step-up confirmation for destructive, financial, administrative, and account-security actions;
- signed service-to-service assertions only where a real separate service boundary exists.

Do not introduce a blockchain or distributed consensus network merely for appearance. The current single-application PostgreSQL architecture does not justify it.

### 3.4 Adaptive Defense Engine

Start with explainable deterministic detections (rate anomalies, repeated failed authentication, unusual privilege changes, suspicious session patterns, high-risk admin actions). Each finding records the signals, rule/model version, confidence or severity, and recommended response.

Later statistical or ML models must be evaluated for false positives, drift, privacy impact, and operational cost. Detection must not automatically suspend users or perform irreversible actions. Sensitive containment requires human approval and an auditable reason.

### 3.5 Temporal Intelligence

Record versioned security decisions and state-change events so operators can reconstruct what the system knew and why it acted. Distinguish:
- event occurrence time;
- server ingestion time;
- signed checkpoint time;
- inferred risk window.

Do not imply that ordinary server timestamps are cryptographically trusted time.

### 3.6 Controlled Optimization Lab

Collect performance metrics, identify bottlenecks, and generate proposed patches or configuration changes in isolated branches/environments. Require tests, security review, human approval, and rollback plan before production release. Generated code is untrusted input and is never executed directly in production.

### 3.7 Cryptographic Agility and Post-Quantum Readiness

Create an abstraction for algorithm identifiers, key versions, protocol versions, and migration policy before adding a cryptographic dependency.

Candidate standards for a separately reviewed implementation:
- ML-KEM (FIPS 203) for post-quantum key establishment;
- ML-DSA (FIPS 204) for post-quantum digital signatures;
- hybrid classical + post-quantum handshakes where protocol and library support are independently verified;
- established AEAD and hashing primitives for data protection and event integrity.

Do not roll custom cryptography. Do not label a system quantum-safe until the chosen library, protocol composition, key lifecycle, interoperability, and deployment have been reviewed and tested. Browser compatibility, Node runtime support, package provenance, side-channel considerations, and key recovery need a dedicated design decision.

## 4. Module integration map

- **Data Center:** NEP health, event verification, security findings, checkpoint status, controlled action approvals, and optimization proposals. Every metric must come from a real query or be marked unavailable.
- **NEXUS Shield:** record security-relevant SOS/hazard workflow events with minimized location data. Location remains permission-based and is not copied into general telemetry.
- **SAM BOT:** expose only allow-listed, user-scoped read tools initially. NEP findings are not a license to read private student records. Any write action follows propose → validate → user confirmation → execute → audit.
- **Campus Messenger:** audit authentication, membership, message moderation/security events without logging message plaintext or media contents. Preserve existing message APIs and privacy boundaries.
- **Authentication:** session issuance, revocation, failed attempts, role changes, and step-up approvals feed the event fabric.
- **Notifications:** send only authorized, deduplicated security notifications; never include secrets or unnecessary sensitive content.

## 5. Initial data model proposal (not yet migrated)

Candidate tables:
- `NepEvent`: append-only event envelope and hash-chain fields.
- `NepCheckpoint`: signed checkpoint metadata, signer key ID, algorithm ID, covered sequence/hash, and external receipt reference (never private key material).
- `NepFinding`: detection rule/version, severity, evidence references, lifecycle status, reviewer and resolution.
- `NepApproval`: actor, requested capability, immutable request digest, expiry, decision and execution reference.
- `NepKeyMetadata`: non-secret key identifiers, algorithm, version, purpose, lifecycle state and rotation timestamps only.
- `NepMetricSample`: bounded operational measurements with retention and aggregation.

Before migrations, inspect production database state, table naming conventions, data volume, backups, migration strategy, and whether the project uses Prisma migrations or SQL startup scripts for each subsystem. Do not store full GPS trails, message bodies, passwords, session tokens, API keys, or cryptographic private keys in NEP telemetry.

## 6. Delivery sequence and release gates

### Phase 0 — Baseline and threat model
- Map current routes, roles, data owners, session lifecycle, admin/root-owner policy, and existing audit writes.
- Define threat actors, protected assets, trust boundaries, privacy classification, and abuse cases.
- Establish build, test, latency, and query-count baselines.
- Confirm staging database, backup/restore, Render configuration names (never values), and operational budget.

### Phase 1 — Safe event foundation
- Add typed event contracts and append-only event persistence, with a ROOT OWNER-only Data Center verification view.
- Add canonical serialization and hash-chain verification tests.
- Add retention, redaction, access control, and bounded Data Center read API.
- Keep legacy AuditLog intact and dual-write only selected security events with transactional consistency.
- Add tamper-detection tests, concurrency tests, and cross-account authorization tests.

### Phase 2 — External trust checkpoints
- Detailed design and signed-envelope contract: `docs/NEXUS_ETERNITY_PROTOCOL_PHASE2_CHECKPOINTS.md`.
- Select and configure an independently managed signing/KMS boundary.
- Sign periodic event-chain checkpoints and verify them independently.
- Test key rotation, signer outage, replay, backup restore, and checkpoint gaps.
- Only then describe checkpointed records as externally tamper-evident.

### Phase 3 — Explainable defense
- Add deterministic detection rules, finding lifecycle, analyst review, rate limits, and incident notifications.
- Validate false-positive rates against test fixtures and staged traffic.
- Require explicit approval for sensitive containment.

### Phase 4 — Temporal and controlled optimization
- Add event timeline/reconstruction and versioned decisions.
- Add isolated optimization proposals, test evidence, approvals, canary rollout, and rollback.
- No autonomous production code mutation.

### Phase 5 — Post-quantum readiness
- Perform library and protocol selection review against current standards and platform support.
- Add algorithm negotiation/versioning and test vectors in a non-production environment.
- Deploy hybrid cryptography only after interoperability, key management, migration, and performance testing.

### Phase 6 — SAM BOT orchestration
- Add specialist routing only if evaluations show quality improvement over the existing provider flow.
- Keep typed tool contracts, account scoping, budget/rate controls, and full approval/audit lifecycle.
- Never allow the model to choose arbitrary SQL, URLs, shell commands, or code execution.

## 7. Acceptance criteria

A release is not complete until:
- no cross-account data access is possible in adversarial integration tests;
- event-chain verification detects modified, removed, reordered, and inserted test events;
- externally signed checkpoints verify using a separately controlled public verification key;
- authorization and approval decisions are audited without secret leakage;
- detection precision/recall and false-positive rates are reported on a documented test set;
- API latency, database query counts, storage growth, and operational costs are measured;
- build, typecheck, unit, integration, migration, security, and mobile/web regression tests pass;
- rollback and backup restoration are exercised in staging;
- Render deployment and Android/PWA behavior are verified before any success claim.

## 8. Explicit non-goals

- No claims of literal unbreakability, perfect prediction, sentience, or technology that cannot be discovered.
- No custom cryptographic algorithms.
- No blockchain/consensus layer without a demonstrated multi-operator trust requirement.
- No uncontrolled self-modifying production code.
- No silent collection of location, message contents, biometric data, or private student records.
- No decorative live metrics or simulated threat feeds.
- No production deployment or schema mutation without verified staging, backups, and release evidence.

## 9. Current implementation status

**Architecture and Phase 1 source implementation prepared on an isolated branch.** The branch contains an additive ledger SQL script, transactional hash-chain writer, ROOT OWNER-only verification API, Data Center proxy and Control Center page, plus hash unit tests. The SQL has not been run against staging or production; no external KMS/HSM checkpoints, existing-module event wiring, Render deployment, or APK build has been completed. CI failures caused by a malformed SQL template literal were identified and corrected in a later branch commit; the corrected latest head still requires a fresh successful CI run before merge.
