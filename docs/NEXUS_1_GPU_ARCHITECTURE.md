# NEXUS-1 GPU Architecture and Implementation Plan

## Confirmed product decisions
- Product: NEXUS-1, an independently operated multimodal generation platform.
- First capabilities: text-to-image and text/image-to-video.
- Infrastructure: managed GPU compute; NEXUS owns and deploys the model weights and inference containers.
- Audience: all authenticated NEXUS users globally, protected by quotas and staged rollout.
- Existing application remains the system of record: Next.js 16, React 19, Prisma 6, Supabase PostgreSQL, deployed on Render.

## Important distinction
Managed GPU hosting is compute rental, not an external model API. The provider runs NEXUS-controlled containers and model weights. Model licenses must be reviewed before downloading, fine-tuning, redistribution, or commercial use. Do not describe a fine-tuned open-weight model as trained from scratch.

## Target topology
1. NEXUS web/mobile app on Render.
2. Authenticated Next.js API gateway validates session, ownership, quotas and request limits.
3. PostgreSQL stores job metadata and usage ledger; no media binaries in PostgreSQL.
4. Durable queue dispatches jobs to isolated image and video GPU worker pools.
5. Workers load pinned model revisions from controlled model storage/cache and write outputs to S3-compatible object storage.
6. API returns job IDs; clients poll or subscribe to status and receive short-lived signed media URLs.
7. Root-owner-only AI Control Center monitors workers, model versions, job failures and spend.

## Initial model candidates (subject to license and hardware validation)
- Image: FLUX.1-schnell as an initial image foundation candidate. Verify the exact model card and license for the selected revision before use.
- Video: Wan2.2 TI2V-5B as an initial video foundation candidate. Verify model card, dependencies, VRAM needs and license for the exact checkpoint.
- NEXUS model names are release names only after NEXUS-specific evaluation/fine-tuning; do not imply ownership of upstream architecture or weights.

## Managed GPU deployment
Runpod Serverless is the first provider candidate, not a locked vendor dependency. Build OCI containers for our own workers and deploy them behind private endpoints. Keep provider-specific queue/worker adapters behind an internal interface so migration remains possible.

### Worker pools
- image-worker: isolated GPU pool, one generation per worker initially.
- video-worker: isolated GPU pool, one generation per worker initially; video jobs receive stricter duration/resolution limits.
- Start with a small capped worker maximum. Scale only after measuring cold start, peak VRAM, generation latency, failure rate and cost per successful output.
- Use warm workers only when measured queue delay justifies the extra cost.
- Never expose GPU provider credentials or worker endpoints to browsers or Android clients.

## Job lifecycle
QUEUED -> CLAIMED -> RUNNING -> UPLOADING -> SUCCEEDED
Terminal alternatives: FAILED, CANCELLED, EXPIRED.
- Every job has an opaque ID, owner user ID, type, model version, validated settings, timestamps, retry count and output object key.
- Idempotency key prevents duplicate charges/jobs on client retries.
- Worker callbacks are authenticated and idempotent.
- User can read/cancel only their own jobs; admin access is audited.
- Job submission and status updates must be transactional where possible.
- Do not use in-memory queues or process-local rate limits in multi-instance production.

## Proposed API contract
- POST /api/creative/image
- POST /api/creative/video
- GET /api/creative/jobs/:jobId
- POST /api/creative/jobs/:jobId/cancel
- GET /api/creative/library
- DELETE /api/creative/library/:assetId
- GET /api/creative/models

All routes require an active NEXUS session. Validate prompts and generation settings with Zod. Enforce account quotas, file ownership, request-size limits, abuse controls and moderation. Never accept arbitrary worker URLs or storage keys from clients.

## Storage
Use private S3-compatible object storage (Cloudflare R2 is a candidate). Store original outputs, thumbnails and metadata separately. Deliver files through short-lived signed URLs. Define retention and deletion policies before public rollout.

## Database approach
Reuse the existing Supabase PostgreSQL/Prisma system. Add the smallest reviewed schema for:
- generation jobs;
- generated media assets;
- usage ledger;
- model registry (only if model metadata cannot remain in configuration initially).
Review migrations and backup/restore before production. Do not run an unreviewed schema push against production.

## Security and responsible generation
- Keep GPU and storage secrets server-side.
- Authenticate worker-to-API callbacks with rotating service credentials.
- Apply per-user and global quotas, concurrency caps and spend ceilings.
- Moderate prompts and outputs; add safeguards against non-consensual intimate imagery, impersonation and harmful deepfakes.
- Use provenance metadata where supported and retain model/version provenance.
- Do not train on user uploads by default. Obtain explicit opt-in and confirm rights/consent before any training use.
- Root-owner-only infrastructure controls; audit model deploys, quota overrides and administrative actions.

## Phased implementation
1. Repository audit and isolated branch (no changes to main).
2. Define worker protocol, job state machine, schema and threat model.
3. Build local image worker and validate one pinned model checkpoint.
4. Deploy private managed-GPU image worker; benchmark cost, latency and VRAM.
5. Build video worker and validate text-to-video and image-to-video.
6. Add authenticated NEXUS API, queue, storage and media library.
7. Add Creative Studio UI and AI Control Center.
8. Load, security, deletion, backup and Android regression tests.
9. Staged rollout with strict quotas; expand globally only after production metrics meet targets.

## Release gates
No production enablement until:
- model licenses and model revisions are documented;
- image and video generation succeed on real GPU hardware;
- jobs survive API restarts and duplicate client requests;
- user-to-user media isolation is tested;
- spend caps and emergency disable switch work;
- outputs are stored and served with private access controls;
- TypeScript, Python, container and Android regression checks pass.

## Implemented foundation in the current feature branch
- Prisma schema models for durable image/video jobs and private generated-asset metadata.
- Idempotent SQL setup script at `prisma/nexus-ai.sql`; run explicitly only after reviewing the target database.
- Authenticated user APIs to submit image/video jobs, inspect a user's own job, and cancel queued jobs.
- Per-user daily and active-job caps, idempotency keys, and a feature-flag default-off release gate.
- Private worker claim and callback APIs using a shared server-side bearer secret, explicit state transitions, and output metadata validation.
- Python image inference bootstrap using a locally mounted Diffusers model. Image inference remains disabled until GPU/model checks pass.
- Video inference remains unavailable pending its separate runtime.

## Current status
This is an isolated feature branch and open draft PR. No production database migration has been applied, no GPU infrastructure provisioned, no model weights downloaded, no object storage connected, no generation job completed on real hardware, and nothing has been deployed to Render or the Android app. The worker callback currently validates asset metadata and records its object key; actual private object-storage upload and signed-URL delivery remain release blockers.
