# NEXUS-1 Free GPU Path: Hugging Face ZeroGPU

## Decision

Use Hugging Face Spaces ZeroGPU as an optional, best-effort development GPU backend. Keep the existing private FastAPI queue worker as the production-capable architecture and keep all generation feature flags disabled until the ZeroGPU bridge, safety checks, private storage, and end-to-end tests pass.

Official documentation:
- https://huggingface.co/docs/hub/spaces-zerogpu
- https://huggingface.co/docs/hub/spaces-api-endpoints

## Important free-tier limits

- Free personal accounts in good standing can host up to two ZeroGPU Spaces; the account must have a verified email and be at least 30 days old.
- Free accounts currently receive a limited daily GPU quota (the published documentation lists 5 minutes); queues and availability are not guaranteed.
- ZeroGPU Spaces currently require the Gradio SDK and use the `spaces.GPU` decorator.
- This is shared, quota-limited compute. It is not suitable as a promise of unlimited public generation or reliable 24/7 service.
- When NEXUS uses one Hugging Face account token for server-to-server calls, all NEXUS users share that account's quota. Do not represent this as five minutes per NEXUS user.

## Required integration work

The current NEXUS worker is a private FastAPI polling process. ZeroGPU is a Gradio-hosted execution environment, so it is not a drop-in replacement. Implement a separate adapter with these boundaries:

1. NEXUS remains the source of truth for authenticated users, job ownership, credits, idempotency, job state, and global rate limits.
2. The NEXUS server—not a browser—calls the Gradio Space API. Store the Hugging Face token only as a server-side secret.
3. Never send the Hugging Face token, R2 credentials, worker token, or private job metadata to client-side code.
4. The Space must validate a server-to-server shared secret before accepting a generation request. Rate-limit and reject direct unauthenticated calls.
5. Prompt and generated-image moderation must run fail-closed. Reuse only reviewed classifiers with verified label maps and thresholds; do not set readiness flags just because environment variables exist.
6. Generated output must be uploaded to the private NEXUS R2 bucket and reported back through the authenticated internal callback. Do not expose public Gradio temporary file URLs as NEXUS assets.
7. Bound GPU duration, image dimensions, inference steps, request size, concurrency, and daily calls. Handle quota exhaustion, queue timeouts, and Space sleep/restarts as retryable failures.
8. Keep video generation disabled. ZeroGPU image proof-of-concept does not establish a working video runtime.

## Secrets and settings (server-side only)

The future adapter will need a Hugging Face access token with the minimum required access, the exact Space ID, a separate adapter authentication secret, and the existing NEXUS worker/R2 secrets. Configure them in the hosting provider's secret manager. Never commit them or paste them into chat.

Suggested future names:
- `NEXUS_ZEROGPU_ENABLED=false` (must remain false until acceptance tests pass)
- `NEXUS_ZEROGPU_SPACE_ID`
- `NEXUS_ZEROGPU_API_TOKEN`
- `NEXUS_ZEROGPU_SHARED_SECRET`

## Acceptance gates before enabling

- Space builds on the free ZeroGPU hardware and passes a GPU allocation smoke test.
- Model license, model identity, pinned revision, VRAM, latency, and image quality are reviewed.
- Prompt and output moderation are validated against a documented test set and fail closed on missing models or errors.
- Backend-to-Space authentication and abuse/rate limits are tested.
- Output is stored privately in R2; temporary public Gradio URLs are not returned to users.
- Queue expiry, quota exhaustion, worker restart, failed jobs, refunds, and duplicate requests are tested.
- A real authenticated NEXUS user completes an end-to-end image job without exposing secrets.
- Production generation remains disabled until all gates pass.

## Current status

This document records the free-tier architecture decision only. No Hugging Face Space has been created or deployed, no GPU has been allocated, no model has been loaded, and no real image generation has been tested. No paid service has been enabled.
