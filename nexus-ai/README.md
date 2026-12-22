# NEXUS-1 AI Service

This directory is reserved for the independently operated NEXUS-1 inference service.

## Scope
- Separate Python inference service from the existing Next.js application.
- NEXUS-controlled containers and model weights on managed GPU compute.
- Separate image and video worker pools.
- The Next.js application remains the authenticated public gateway and system of record.

## Development status
Architecture/bootstrap only. No model weights, GPU provider credentials, generation pipeline, public endpoint or production deployment are included yet.

## Planned service boundaries
- `/health`: process health.
- `/ready`: readiness of configured model files and GPU runtime.
- Private worker protocol: accept validated jobs and report state/output object keys.
- Image and video pipelines are separate adapters and must be benchmarked independently.

## Runtime rules
- Never expose this service directly to the public internet without service authentication.
- Never put provider credentials, storage secrets or model access tokens in the repository.
- Mount pinned model revisions from controlled storage; do not download unpinned latest weights at container startup.
- Keep generated media out of the service container filesystem; upload to private object storage.
- Use durable queue/DB state, not process memory, for production jobs.

See [NEXUS-1 GPU Architecture](../docs/NEXUS_1_GPU_ARCHITECTURE.md).
