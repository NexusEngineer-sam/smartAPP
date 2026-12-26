# NEP Phase 3.2 — Provider-Neutral Checkpoint Publisher

> Status: provider-neutral orchestration and adapter contracts are implemented as source. No cloud KMS/HSM, external object store, publisher worker, queue, credentials, IAM policy or retention lock is configured or tested against a real provider.

## Components

- `lib/nep/publisher.ts`: orchestrates event-range verification, managed signing, local signature verification, conditional object creation, read-back and retention receipt checks.
- `lib/nep/checkpoint.ts`: verifies detached Ed25519 checkpoint envelopes against an independently supplied public key.
- `lib/nep/publisher.test.ts`: exercises successful publication, invalid range refusal, signer identity mismatch, altered readback and missing retention evidence.

## Adapter contracts

A provider adapter must implement:
1. `NepCheckpointSigner.sign`: call a managed KMS/HSM; private key bytes must never enter the app.
2. `NepCheckpointStore.putIfAbsent`: atomic conditional create; never overwrite an existing object.
3. `NepCheckpointStore.get`: fetch the exact stored envelope and immutable version receipt.
4. `NepCheckpointRangeVerifier.verifyRange`: verify all event hashes and previous-hash links from genesis or the last independently trusted checkpoint to the proposed head.

The publisher locally verifies the detached signature before storage, uses a deterministic object key, verifies the read-back envelope, and requires a future COMPLIANCE-mode retention timestamp and immutable version receipt. Provider adapters must map provider-specific evidence accurately; a self-asserted receipt is not proof of object lock.

## Deployment constraints

- Run only in a restricted server-side worker/service identity, never in a browser or public anonymous route.
- Keep provider credentials in deployment secret management, not source, database rows or client bundles.
- Use separate administrative boundaries for the signer, object store and application database.
- Enforce a per-chain lease outside this pure orchestration function to prevent concurrent publishers. A database advisory lock alone is not independent of a compromised database.
- Queue and retry asynchronously. Do not block authentication, messaging, emergency workflows or ordinary audit writes.
- Record external receipts as convenience metadata only; external storage and independently pinned public keys remain the trust anchors.

## Remaining integration work

Select the actual KMS/HSM and object-store providers; implement and review their adapters; establish a separately administered trust bundle; provision least-privilege identities; implement queue/lease/worker scheduling; and test conditional create, retention lock, throttling, outage, key rotation/revocation and recovery from a separate environment.

No production configuration, migration, deployment, APK build or merge is performed by this phase.
