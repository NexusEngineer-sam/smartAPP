# NEXUS-1 AI Service

Independent Python inference service for NEXUS-managed model runtimes on managed GPU compute.

## Implemented in this branch

- Authenticated internal image-generation endpoint: `POST /v1/image/generate`.
- Lazy-loaded Hugging Face Diffusers pipeline using a locally mounted model directory.
- Bounded prompt, dimensions, inference steps and optional deterministic seed.
- GPU/model/feature-flag readiness checks.
- Video endpoint explicitly reports unavailable until a separately validated video runtime is implemented.
- No model downloads at startup and no model/provider secrets in source control.

## Required private worker configuration

- `NEXUS_WORKER_API_TOKEN`: strong random internal bearer token.
- `NEXUS_IMAGE_MODEL_PATH`: directory containing the approved, locally mounted model.
- `NEXUS_IMAGE_GENERATION_ENABLED=false` until the exact model card/license, model revision, CUDA/PyTorch compatibility, GPU benchmark, storage integration, moderation and end-to-end tests are approved.

Install a PyTorch build compatible with the managed GPU host's CUDA runtime. The broad dependency ranges here are for development bootstrap only; pin and lock exact tested versions before production.

Set the enable flag to true only on a private GPU worker after those validations. The endpoint returns PNG bytes as base64 for the internal gateway to store; do not expose this worker directly to browsers or Android clients.

## Not production-complete yet

This service does not yet provide durable job orchestration, object-storage upload, callback signing, per-user quotas, moderation, video inference, or a public NEXUS Creative Studio UI. Those belong in the authenticated Next.js gateway and dedicated worker orchestration. The existing SAM AI chat service remains separate and must not be replaced by NEXUS-1.

See [NEXUS-1 GPU Architecture](../docs/NEXUS_1_GPU_ARCHITECTURE.md).
