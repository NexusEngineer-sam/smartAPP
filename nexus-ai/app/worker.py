import asyncio
import base64
import contextlib
import logging
import os
from typing import Any

import boto3
import httpx

from app.gpu_preflight import verify_gpu_runtime
from app.image_engine import ImageEngine, ImageGenerationError
from app.moderation import moderation, ModerationUnavailable, ContentRejected

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("nexus-1-worker")



def required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required worker setting: {name}")
    return value


def build_storage_client():
    endpoint = os.getenv("R2_ENDPOINT_URL", "").strip()
    if not endpoint:
        account_id = required_env("R2_ACCOUNT_ID")
        endpoint = f"https://{account_id}.r2.cloudflarestorage.com"
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=required_env("R2_ACCESS_KEY_ID"),
        aws_secret_access_key=required_env("R2_SECRET_ACCESS_KEY"),
        region_name="auto",
    )


async def callback(client: httpx.AsyncClient, token: str, worker_id: str, job_id: str, **payload: Any):
    response = await client.patch(
        f"/api/internal/creative/jobs/{job_id}",
        headers={"Authorization": f"Bearer {token}"},
        json={"workerId": worker_id, **payload},
    )
    response.raise_for_status()


async def keep_lease_alive(client, token, worker_id, job_id, phase):
    while True:
        await asyncio.sleep(30)
        status = phase["status"]
        progress = 95 if status == "UPLOADING" else 10
        try:
            await callback(client, token, worker_id, job_id, status=status, progress=progress)
        except Exception:
            logger.exception("Worker heartbeat failed: %s", job_id)


async def stop_heartbeat(task):
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await task


async def process_image(client, storage, engine, token, worker_id, job):
    job_id = job["id"]
    settings = job.get("settings") or {}
    await callback(client, token, worker_id, job_id, status="RUNNING", progress=5)
    phase = {"status": "RUNNING"}
    heartbeat = asyncio.create_task(keep_lease_alive(client, token, worker_id, job_id, phase))
    try:
        await asyncio.to_thread(moderation.check_prompt, job["prompt"], job.get("negativePrompt"))
        encoded = await asyncio.to_thread(
            engine.generate,
            prompt=job["prompt"],
            negative_prompt=job.get("negativePrompt"),
            width=int(settings.get("width", 1024)),
            height=int(settings.get("height", 1024)),
            steps=int(settings.get("steps", 4)),
            seed=settings.get("seed"),
        )
        image_bytes = base64.b64decode(encoded, validate=True)
        await asyncio.to_thread(moderation.check_image, image_bytes)

        # Keep renewing the worker lease during potentially slow object-storage uploads.
        phase["status"] = "UPLOADING"
        await callback(client, token, worker_id, job_id, status="UPLOADING", progress=90)
        object_key = f"nexus-ai/{job['userId']}/{job_id}/output.png"
        await asyncio.to_thread(
            storage.put_object,
            Bucket=required_env("R2_BUCKET_NAME"),
            Key=object_key,
            Body=image_bytes,
            ContentType="image/png",
            Metadata={"nexus-job-id": job_id, "model-version": str(job.get("modelVersion", "unknown"))},
        )
        await callback(
            client, token, worker_id, job_id,
            status="SUCCEEDED",
            progress=100,
            asset={
                "objectKey": object_key,
                "mimeType": "image/png",
                "sizeBytes": len(image_bytes),
                "width": int(settings.get("width", 1024)),
                "height": int(settings.get("height", 1024)),
            },
        )
        await stop_heartbeat(heartbeat)
        logger.info("Image job completed: %s", job_id)
    except Exception as exc:
        await stop_heartbeat(heartbeat)
        logger.exception("Image job failed: %s", job_id)
        safe_message = str(exc) if isinstance(exc, ImageGenerationError) else "Image generation failed. Please retry."
        try:
            await callback(
                client, token, worker_id, job_id,
                status="FAILED",
                progress=0,
                errorCode="IMAGE_GENERATION_FAILED",
                safeErrorMessage=safe_message[:500],
            )
        except Exception:
            logger.exception("Could not report failed job: %s", job_id)


async def main():
    if os.getenv("NEXUS_WORKER_RUN_LOOP", "false").lower() != "true":
        raise RuntimeError("NEXUS_WORKER_RUN_LOOP must be explicitly enabled.")
    if os.getenv("NEXUS_IMAGE_GENERATION_ENABLED", "false").lower() != "true":
        raise RuntimeError("Image generation is disabled on this worker.")
    if os.getenv("NEXUS_CREATIVE_MODERATION_READY", "false").lower() != "true":
        raise RuntimeError("A tested prompt-and-output moderation runtime is required before generation.")
    try:
        gpu_info = await asyncio.to_thread(verify_gpu_runtime)
        logger.info(
            "CUDA preflight passed: device=%s devices=%s vram_bytes=%s model=%s",
            gpu_info["device"], gpu_info["device_count"],
            gpu_info["total_vram_bytes"], gpu_info["model_path"],
        )
        await asyncio.to_thread(moderation.load)
    except (RuntimeError, ModerationUnavailable) as exc:
        raise RuntimeError("GPU, image checkpoint and local moderation preflight must pass before worker startup.") from exc
    if os.getenv("NEXUS_CREATIVE_SPEND_GUARD_READY", "false").lower() != "true":
        raise RuntimeError("Global spend protection must be approved before generation.")
    token = required_env("NEXUS_WORKER_API_TOKEN")
    worker_id = required_env("NEXUS_WORKER_ID")
    gateway = required_env("NEXUS_GATEWAY_BASE_URL").rstrip("/")
    poll_seconds = max(2, min(int(os.getenv("NEXUS_WORKER_POLL_SECONDS", "5")), 30))

    engine = ImageEngine()
    storage = build_storage_client()
    timeout = httpx.Timeout(30.0, connect=10.0)
    async with httpx.AsyncClient(base_url=gateway, timeout=timeout) as client:
        logger.info("NEXUS-1 image worker started: %s", worker_id)
        while True:
            try:
                response = await client.post(
                    "/api/internal/creative/claim",
                    headers={"Authorization": f"Bearer {token}"},
                    json={"workerId": worker_id, "capabilities": ["IMAGE"]},
                )
                response.raise_for_status()
                job = response.json().get("job")
                if not job:
                    await asyncio.sleep(poll_seconds)
                    continue
                await process_image(client, storage, engine, token, worker_id, job)
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("Worker polling cycle failed")
                await asyncio.sleep(poll_seconds)


if __name__ == "__main__":
    asyncio.run(main())
