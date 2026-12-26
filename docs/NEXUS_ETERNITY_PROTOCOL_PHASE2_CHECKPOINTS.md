# NEXUS ETERNITY PROTOCOL — Phase 2 External Trust Checkpoints

> Status: implementation-ready design specification only. No signing key, KMS/HSM integration, checkpoint publisher, external immutable store, or signed checkpoint verification is deployed by this document.

## 1. Security objective

Make the event-ledger head independently verifiable even if an attacker can rewrite the complete PostgreSQL ledger and recompute every SHA-256 link. A checkpoint is a signed statement that a particular ledger sequence and hash existed at a particular signing time. It does not make the database immutable and does not prove that every business event was truthful.

## 2. Trust separation

The signer and checkpoint storage MUST be outside the PostgreSQL account and administrative boundary that owns `NepEvent`.

Required separation:
- Application runtime receives permission to request signing of a narrowly validated checkpoint digest; it never receives private key bytes.
- KMS/HSM holds the private signing key and enforces key-use IAM policy.
- Checkpoint publisher writes the signed envelope to a separately administered append-only/retention-locked object store or transparency service.
- Independent verifier receives only the pinned public key set and checkpoint envelopes.
- Database administrators cannot delete or replace external checkpoint objects or alter KMS audit records.

A KMS in the same cloud account with the same administrator credentials is not sufficient separation by itself. Document the actual account, role, key policy, retention policy, and recovery owner before claiming independent trust.

## 3. Version 1 checkpoint envelope

The canonical signed payload is a UTF-8 JSON object with lexicographically sorted keys and no insignificant whitespace:

```json
{
  "protocol": "NEXUS-NEP-CHECKPOINT",
  "version": 1,
  "ledger": "NepEvent",
  "chainId": "<stable deployment identifier>",
  "firstSequence": "1",
  "headSequence": "12345",
  "headEventHash": "<64 lowercase hex characters>",
  "previousCheckpointDigest": "<64 lowercase hex or null>",
  "issuedAt": "2026-12-26T12:00:00.000Z",
  "signingKeyId": "<provider key version identifier>",
  "signatureAlgorithm": "ED25519"
}
```

Rules:
- Sequence numbers are decimal strings to avoid JSON number precision loss.
- Empty ledgers do not produce a checkpoint.
- `chainId` is provisioned once per environment and is not copied from user input.
- `firstSequence` identifies the earliest sequence covered by the checkpoint range; the first checkpoint starts at 1. Subsequent checkpoints reference the prior checkpoint digest and must advance the head.
- `issuedAt` is the signing service's returned timestamp where supported, not an untrusted browser clock.
- The signature is detached over the exact canonical payload bytes.
- The published envelope contains payload, signature encoding, provider key ID, and immutable object receipt/version. It contains no private key material, secrets, user content, or location data.

The example values above are illustrative and are not real production evidence.

## 4. Cryptographic policy

Initial classical signature option: Ed25519, only where the selected managed KMS/HSM explicitly supports it and its key semantics have been reviewed. Use the provider's documented signing API and output encoding; do not export the private key to Node.js.

Post-quantum migration target: evaluate ML-DSA (FIPS 204) through a vetted provider/library when managed signing, independent verification, key lifecycle, and runtime compatibility are available. Do not invent a hybrid format or claim quantum resistance before interoperability and downgrade testing.

SHA-256 remains the event-chain digest in protocol version 1. Future digest changes require a versioned protocol and explicit verifier support. Never silently reinterpret old checkpoints under a new algorithm.

## 5. Publisher workflow

1. Acquire a per-chain publisher lease/lock to prevent concurrent checkpoint publishers.
2. Read the current ledger head from PostgreSQL and independently verify the proposed range from a previously trusted checkpoint (or genesis).
3. Construct and canonicalize the envelope; validate all fields and monotonic sequence progression.
4. Ask the external KMS/HSM to sign the digest of the exact canonical bytes.
5. Verify the returned signature locally using the pinned public key before publishing.
6. Write the envelope to external retention-locked storage using a deterministic object key containing chain ID and head sequence. Use conditional create; never overwrite an existing checkpoint.
7. Read back and verify the stored object and retention/version metadata.
8. Record only the external receipt/reference and checkpoint digest in PostgreSQL as a convenience index. The database copy is not the trust anchor.
9. Emit a NEP audit event for publication outcome without storing credentials or signature-service secrets.

If any step fails, do not mark the checkpoint as published. Retry safely using idempotency on chain ID + head sequence + canonical payload digest.

## 6. Independent verification

The verifier must:
- load the pinned public key by `signingKeyId` from a separately controlled trust bundle;
- reject unknown, revoked, expired, or wrong-purpose keys;
- verify the detached signature over the exact canonical payload bytes;
- verify protocol/version/algorithm allowlists;
- verify sequence monotonicity, chain ID, previous checkpoint digest and event-hash continuity;
- fetch the referenced ledger range and verify each event hash and previousHash link;
- report gaps, missing checkpoint objects, invalid signatures, rollback, duplicate sequence, and unsupported algorithms as explicit failures.

A valid checkpoint authenticates the signed head at the checkpoint time. It does not prove that the newest uncheckpointed database tail is intact. The UI must distinguish:
- `SIGNED_CHECKPOINT_VERIFIED`
- `UNSIGNED_TAIL_PRESENT`
- `CHECKPOINT_MISSING`
- `SIGNATURE_INVALID`
- `CHAIN_GAP`
- `KEY_REVOKED`
- `VERIFICATION_UNAVAILABLE`

Never display a generic green "secure" status when verification is unavailable.

## 7. Key lifecycle and incident response

Before production use, document and test:
- key owner and purpose-bound IAM policy;
- dual approval for key creation, rotation, disablement and deletion;
- key version IDs and public-key pinning;
- rotation overlap, old-key verification and revocation semantics;
- emergency revocation and compromise recovery;
- provider outage and rate-limit behavior;
- backup/restore of public trust bundles and external checkpoint receipts;
- independent audit logs for signing operations;
- retention lock duration and legal/operational ownership.

A compromised signing key requires revocation, a separately approved replacement key, and a new trust anchor distributed out-of-band. Do not rewrite or re-sign old checkpoints to conceal compromise.

## 8. Failure and availability behavior

Checkpoint publication is asynchronous and must never block ordinary NEXUS login, messaging, SOS, or existing audit writes. Queue only bounded checkpoint jobs. Apply retries with exponential backoff and jitter, dead-letter handling, alerting, and strict provider cost/rate limits. A KMS outage means the newest tail is temporarily unsigned; it must be clearly shown as such, not silently treated as verified.

## 9. Required tests before release

- signature valid/invalid and canonical-payload mutation;
- unknown, wrong-purpose, expired and revoked key IDs;
- duplicate publish and concurrent publisher race;
- sequence rollback, checkpoint gap and fork;
- missing or replaced external object;
- object retention/conditional-create enforcement;
- KMS timeout, throttling and outage;
- key rotation with historical verification;
- database full-chain rewrite after a prior external checkpoint;
- restore from backup with checkpoints newer than restored database head;
- unauthorized signer invocation and cross-environment chain ID confusion.

## 10. Current implementation boundary

Phase 1 currently provides a same-database hash chain and a ROOT OWNER view of at most the latest 100 events. A valid latest window is not proof of the entire history: the first event in that window is not anchored to an independently trusted prior hash. The adaptive-defense endpoint analyzes at most the newest 500 matching AuditLog rows in its 24-hour lookback and now reports when that result is truncated.

No KMS/HSM provider, external storage account, queue, key policy, signing code, checkpoint table, or signed-checkpoint UI is configured. Those components must be selected and tested against the actual deployment account and budget before implementation. Do not add placeholder signatures or self-signed keys stored beside the database and call them external trust.

## 11. Release gate

Phase 2 is complete only after a real provider is selected, signing and external retention are configured in staging, independent verification succeeds from a separate environment, key rotation/revocation and restore tests pass, and CI plus security review are green. Production rollout requires explicit owner approval and a verified rollback/recovery plan.
