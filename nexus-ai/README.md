# NEXUS-1 AI Service

Independent Python inference service for NEXUS-managed model runtimes on managed GPU compute.

## Dedicated GPU worker image

Build `Dockerfile.gpu` for NVIDIA-backed compute; the default `Dockerfile` remains the generic API image for local/API checks. The GPU image pins PyTorch 2.6.0 with CUDA 12.6 wheels and starts only the private queue worker. The host must provide a compatible NVIDIA driver and NVIDIA Container Toolkit. Verify the provider's driver/runtime compatibility before deployment; do not assume every GPU instance supports this image.

Example build from the `nexus-ai` directory:

```bash
docker build -f Dockerfile.gpu -t nexus-1-gpu-worker:staging .
```

Before provisioning paid GPU capacity, run a staging preflight on the actual provider instance and verify `torch.cuda.is_available()`, GPU name/VRAM, model checkpoint integrity, moderation checkpoints, R2 access, and one end-to-end test job. The Docker build alone does not prove GPU compatibility or model readiness.

## Image worker

The container includes both the private FastAPI inference service and a separate queue worker process. The Render/GPU worker command should be overridden to `python -m app.worker`; do not run the API and queue worker as one public process.

The worker:
- Authenticates to the NEXUS internal claim/callback endpoints using `NEXUS_WORKER_API_TOKEN`.
- Claims only IMAGE jobs until a dedicated video runtime is implemented.
- Loads a locally mounted Diffusers model; it never downloads weights at runtime.
- Writes generated PNGs to a private Cloudflare R2 bucket and reports only object metadata to the app.
- Runs local-only prompt classification before inference and image classification before storage.
- Fails closed if either moderation checkpoint, label mapping or threshold is missing or cannot load.
- Does not expose R2 credentials, object keys, or worker endpoints to clients.

Required worker configuration:
- `NEXUS_WORKER_RUN_LOOP=true`
- `NEXUS_WORKER_ID` (unique per running worker instance)
- `NEXUS_GATEWAY_BASE_URL`
- `NEXUS_WORKER_API_TOKEN`
- `NEXUS_IMAGE_MODEL_PATH`
- `NEXUS_IMAGE_GENERATION_ENABLED=true`
- `NEXUS_PROMPT_MODERATION_MODEL_PATH` and `NEXUS_IMAGE_MODERATION_MODEL_PATH` (mounted local classifier checkpoints)
- `NEXUS_PROMPT_BLOCKED_LABELS` and `NEXUS_IMAGE_BLOCKED_LABELS` (exact labels from those checkpoints)
- `NEXUS_PROMPT_MODERATION_THRESHOLD` and `NEXUS_IMAGE_MODERATION_THRESHOLD` (reviewed thresholds between 0 and 1)
- `NEXUS_CREATIVE_MODERATION_READY=true` only after classifier labels, thresholds, coverage and false-negative tests have been reviewed
- `NEXUS_CREATIVE_SPEND_GUARD_READY=true` only after usage metering, emergency spend ceilings and kill switch have been deployed and tested
- Optional `NEXUS_IMAGE_GUIDANCE_SCALE` (model-specific; validate against the pinned checkpoint)
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`

The matching Render app must separately be configured with `NEXUS_CREATIVE_IMAGE_ENABLED=true`, the same worker token, and the R2 credentials. Keep all generation flags false until the model license, GPU benchmark, storage access, prompt/output moderation and end-to-end checks have passed. The moderation adapter is implemented, but its model checkpoints, exact label mappings and thresholds are deployment-specific and have not been validated. The moderation-ready and spend-guard-ready flags remain release gates; never enable them merely because environment variables exist.

## API service

Run `uvicorn app.main:app --host 0.0.0.0 --port 8080` for health and readiness checks. The internal generation endpoint is authenticated and disabled unless explicitly enabled.

## Video

Video jobs are not claimed by the image worker. A separate video model/runtime, worker pool, validation and GPU benchmark are still required.

## Important limitations

No model weights or GPU are included in this repository. The service is not ready for production until an approved model checkpoint is mounted, the GPU worker is deployed privately, R2 is configured, and end-to-end tests pass. The existing SAM AI chat service remains separate and is not replaced.

See [NEXUS-1 GPU Architecture](../docs/NEXUS_1_GPU_ARCHITECTURE.md).
