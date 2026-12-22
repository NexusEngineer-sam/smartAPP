# NEXUS-1 Independent Generative Model — Build Plan

Status: architecture and implementation plan only. This document does not claim that model weights have been trained, downloaded, or deployed.

## Product goal

Build NEXUS-1 as an independently operated generative AI service for NEXUS, with image and video generation as equal first-class capabilities. Keep the existing NEXUS campus application operational and integrate through a versioned server-to-server API.

## Model components

- **NEXUS-Image-1:** initial image-generation baseline using FLUX.1-schnell. Add NEXUS-owned LoRA adapters and evaluation datasets as the project develops.
- **NEXUS-Video-1:** initial video-generation baseline using Wan 2.2 TI2V-5B. Keep video inference isolated from image workers because memory and runtime requirements differ.
- These are initial open-weight foundations, not a claim that the base models were created from scratch. NEXUS-1 becomes increasingly differentiated through curated data, fine-tuning, adapters, evaluation, orchestration, and product behavior. Verify each model's current license and deployment terms before downloading or serving it.

## Service architecture

1. Existing NEXUS Next.js application remains on its current hosting path (Render).
2. A separate Python 3.11+ / FastAPI AI service owns model orchestration and inference APIs.
3. Dedicated NVIDIA GPU workers host image and video inference separately.
4. Redis-backed queue handles long-running jobs; workers report queued, running, succeeded, and failed states.
5. Supabase PostgreSQL stores job metadata, ownership, model versions, usage accounting, and audit events. Do not store generated binary media in PostgreSQL.
6. S3-compatible object storage stores inputs and outputs. Use signed, short-lived URLs.
7. The NEXUS app calls the AI service only from authenticated server-side routes. Never expose provider credentials or privileged service tokens to browsers.

## API contract (v1)

- `POST /v1/generations/images` — submit image prompt and validated options.
- `POST /v1/generations/videos` — submit video prompt, duration/resolution profile, and validated options.
- `GET /v1/jobs/{job_id}` — read job state and result metadata.
- `POST /v1/jobs/{job_id}/cancel` — request cancellation when supported.
- `GET /health` and `GET /ready` — liveness and readiness checks.

All submit endpoints must be idempotent when given an idempotency key, enforce request size/type limits, and return a job ID rather than holding an HTTP connection open during generation.

## Access and security rules

- Verify the platform owner's identity on the server using an immutable account identifier and trusted database record; never trust a client-supplied role flag.
- The verified owner has no per-user daily generation quota or usage-time cap. This does not promise infinite capacity: GPU availability, provider spending controls, safety checks, and service availability still apply.
- All other users receive configurable quotas, rate limits, and usage accounting.
- Keep authentication, authorization, prompt safety checks, abuse controls, audit logs, and secret management server-side.
- Do not log API keys, signed URLs, or private prompts unnecessarily.

## Phased implementation

### Phase 0 — repository and infrastructure audit
- Identify the authoritative NEXUS application repository, default branch, current server-side auth model, database schema, and deployment environment variables without exposing secrets.
- Confirm available GPU hosting, GPU memory, storage, region, expected idle/active costs, and model license constraints.
- Create a separate private repository for the AI service; do not mix Python GPU inference dependencies into the Next.js application.

### Phase 1 — service foundation
- FastAPI service, typed request/response schemas, health/readiness endpoints, structured logging, auth middleware, job model, and queue abstraction.
- Add local CPU/mock workers for API and queue tests; these must clearly report that no real generation occurred.
- Add CI for formatting, static checks, unit tests, and dependency/security scanning.

### Phase 2 — image inference
- Provision a GPU worker with sufficient VRAM and storage.
- Download and pin the approved FLUX.1-schnell model revision.
- Implement image worker, queue lifecycle, output storage, cancellation/timeouts, and repeatable smoke tests.
- Evaluate prompt adherence, output quality, latency, failure rate, and cost per successful image.

### Phase 3 — video inference
- Provision a separate compatible GPU worker.
- Pin the approved Wan 2.2 TI2V-5B revision and implement video jobs independently.
- Validate encoding, duration, resolution, memory use, queue fairness, and storage lifecycle.

### Phase 4 — NEXUS integration and controlled release
- Add server-side NEXUS routes that proxy to the AI service.
- Add generation history, progress, retry, cancellation, and media viewing to the app.
- Roll out to the owner account first, then configurable user quotas.
- Run security, load, cost, and Android client verification before announcing production availability.

### Phase 5 — model differentiation
- Build licensed, consented, curated datasets and evaluation sets.
- Fine-tune with LoRA/QLoRA where technically and legally appropriate.
- Track every base-model revision, adapter, dataset version, evaluation report, and deployment artifact.
- Promote a model version only when it passes the same quality, safety, latency, and regression gates.

## Release gates

Do not mark NEXUS-1 as built or deployed until real GPU inference has completed end-to-end for both image and video, outputs are stored and retrievable, authorization and quotas pass tests, and production health checks plus Android app verification succeed.

## Current verified state

The GitHub application repository contains the NEXUS Next.js application. This plan is being recorded as an architecture artifact only. No independent AI-service repository, GPU worker, model weights, fine-tuned adapter, or production image/video inference deployment has been verified yet.
