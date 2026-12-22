import hmac
import os
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from app.image_engine import ImageEngine, ImageGenerationError
from app.moderation import ModerationUnavailable, ContentRejected, moderation

app = FastAPI(title="NEXUS-1 Inference Service", version="0.2.1")

image_engine = ImageEngine()


class ImageRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=2000)
    negative_prompt: str | None = Field(default=None, max_length=1000)
    width: int = Field(default=1024, ge=256, le=1024, multiple_of=8)
    height: int = Field(default=1024, ge=256, le=1024, multiple_of=8)
    steps: int = Field(default=4, ge=1, le=50)
    seed: int | None = Field(default=None, ge=0, le=2**32 - 1)


def _require_worker_token(authorization: str | None) -> None:
    expected = os.getenv("NEXUS_WORKER_API_TOKEN", "")
    if not expected:
        raise HTTPException(status_code=503, detail="Worker authentication is not configured.")
    supplied = authorization.removeprefix("Bearer ") if authorization else ""
    if not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="Unauthorized worker request.")


def _moderation_ready() -> bool:
    try:
        moderation.load()
        return True
    except ModerationUnavailable:
        return False


def _image_model_ready() -> bool:
    configured_path = os.getenv("NEXUS_IMAGE_MODEL_PATH", "").strip()
    if not configured_path:
        return False
    model_path = Path(configured_path)
    return model_path.is_dir() and any(model_path.iterdir())


@app.get("/health")
def health():
    return {"ok": True, "service": "nexus-1-inference", "stage": "image-engine-bootstrap"}


@app.get("/ready")
def ready():
    model_ready = _image_model_ready()
    gpu_visible = Path("/dev/nvidiactl").exists()
    enabled = os.getenv("NEXUS_IMAGE_GENERATION_ENABLED", "false").lower() == "true"
    token_configured = bool(os.getenv("NEXUS_WORKER_API_TOKEN"))
    moderation_runtime_available = _moderation_ready()
    moderation_ready = moderation_runtime_available and os.getenv("NEXUS_CREATIVE_MODERATION_READY", "false").lower() == "true"
    return {
        "ready": bool(model_ready and gpu_visible and enabled and token_configured and moderation_ready),
        "capabilities": {
            "image": bool(model_ready and gpu_visible and enabled and token_configured and moderation_ready),
            "video": False,
            "gpu_visible": gpu_visible,
        },
        "generation_enabled": enabled,
        "requirements": {
            "image_model_mounted": model_ready,
            "gpu_visible": gpu_visible,
            "worker_token_configured": token_configured,
            "moderation_runtime_available": moderation_runtime_available,
            "moderation_approved": moderation_ready,
        },
    }


@app.get("/v1/capabilities")
def capabilities():
    return {
        "service": "NEXUS-1",
        "generation": ["image", "video"],
        "execution": "NEXUS-managed model runtime on managed GPU compute",
        "image_generation_enabled": _moderation_ready() and os.getenv("NEXUS_CREATIVE_MODERATION_READY", "false").lower() == "true" and os.getenv("NEXUS_IMAGE_GENERATION_ENABLED", "false").lower() == "true",
        "video_generation_enabled": False,
        "stage": "image-engine-bootstrap",
    }


@app.post("/v1/image/generate")
async def generate_image(
    request: ImageRequest,
    authorization: str | None = Header(default=None),
):
    _require_worker_token(authorization)
    if not _moderation_ready() or os.getenv("NEXUS_CREATIVE_MODERATION_READY", "false").lower() != "true":
        raise HTTPException(status_code=503, detail="Approved prompt and output moderation is not available.")
    if os.getenv("NEXUS_IMAGE_GENERATION_ENABLED", "false").lower() != "true":
        raise HTTPException(status_code=503, detail="Image generation is not enabled on this worker.")
    if not _image_model_ready():
        raise HTTPException(status_code=503, detail="The approved image model is not mounted.")
    if not Path("/dev/nvidiactl").exists():
        raise HTTPException(status_code=503, detail="A CUDA GPU is required for this worker.")
    try:
        await run_in_threadpool(moderation.check_prompt, request.prompt, request.negative_prompt)
        result = await run_in_threadpool(
            image_engine.generate,
            prompt=request.prompt,
            negative_prompt=request.negative_prompt,
            width=request.width,
            height=request.height,
            steps=request.steps,
            seed=request.seed,
        )
        import base64
        await run_in_threadpool(moderation.check_image, base64.b64decode(result, validate=True))
        return {"status": "succeeded", "mime_type": "image/png", "image_base64": result}
    except ContentRejected as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except (ImageGenerationError, ModerationUnavailable) as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/v1/video/generate")
def generate_video_not_ready(authorization: str | None = Header(default=None)):
    _require_worker_token(authorization)
    raise HTTPException(status_code=503, detail="Video model runtime is not installed or enabled yet.")
