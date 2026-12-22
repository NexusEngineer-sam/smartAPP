""""Fail-closed CUDA and checkpoint preflight for the private NEXUS image worker."""
import os
from pathlib import Path


def verify_gpu_runtime(torch_module=None, model_path=None, min_vram_bytes=None):
    if torch_module is None:
        try:
            import torch as torch_module
        except Exception as exc:
            raise RuntimeError("PyTorch is unavailable in the GPU worker.") from exc

    if not torch_module.cuda.is_available():
        raise RuntimeError("CUDA is not available; refusing CPU fallback.")

    try:
        device_count = torch_module.cuda.device_count()
        if device_count < 1:
            raise RuntimeError("No CUDA device is visible.")
        properties = torch_module.cuda.get_device_properties(0)
        total_memory = int(properties.total_memory)
        device_name = str(properties.name)
    except Exception as exc:
        raise RuntimeError("Could not inspect the CUDA device.") from exc

    raw_model_path = str(model_path or os.getenv("NEXUS_IMAGE_MODEL_PATH", "")).strip()
    if not raw_model_path:
        raise RuntimeError("The approved image checkpoint directory is missing or empty.")
    checkpoint = Path(raw_model_path)
    if not checkpoint.is_dir() or not any(checkpoint.iterdir()):
        raise RuntimeError("The approved image checkpoint directory is missing or empty.")

    required_memory = int(
        min_vram_bytes
        if min_vram_bytes is not None
        else int(os.getenv("NEXUS_GPU_MIN_VRAM_GIB", "8")) * 1024**3
    )
    if total_memory < required_memory:
        raise RuntimeError(
            f"GPU VRAM is below the configured minimum ({total_memory} < {required_memory} bytes)."
        )

    return {
        "device": device_name,
        "device_count": device_count,
        "total_vram_bytes": total_memory,
        "model_path": str(checkpoint),
    }
