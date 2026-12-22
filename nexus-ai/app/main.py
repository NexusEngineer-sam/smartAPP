from fastapi import FastAPI
from pydantic import BaseModel
import os
from pathlib import Path

app = FastAPI(title="NEXUS-1 Inference Service", version="0.1.0")


class Capability(BaseModel):
    image: bool
    video: bool
    gpu_visible: bool


@app.get("/health")
def health():
    return {"ok": True, "service": "nexus-1-inference", "stage": "bootstrap"}


@app.get("/ready")
def ready():
    image_path = os.getenv("NEXUS_IMAGE_MODEL_PATH", "")
    video_path = os.getenv("NEXUS_VIDEO_MODEL_PATH", "")
    cuda_visible = os.path.exists("/dev/nvidiactl")
    image_ready = bool(image_path) and Path(image_path).exists()
    video_ready = bool(video_path) and Path(video_path).exists()
    return {
        "ready": image_ready or video_ready,
        "capabilities": Capability(
            image=image_ready,
            video=video_ready,
            gpu_visible=cuda_visible,
        ).model_dump(),
        "note": "Model paths and GPU runtime must be mounted and validated before enabling generation.",
    }


@app.get("/v1/capabilities")
def capabilities():
    return {
        "service": "NEXUS-1",
        "generation": ["image", "video"],
        "execution": "self-hosted-model-weights",
        "stage": "bootstrap",
        "generation_enabled": False,
    }
