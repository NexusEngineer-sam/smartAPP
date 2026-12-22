import base64
import io
import os
import inspect
import threading

from app.image_engine_errors import ImageGenerationError


class ImageEngine:
    """Lazy-loaded Diffusers image pipeline. Model files must be pre-mounted locally."""

    def __init__(self):
        self._pipeline = None
        self._load_lock = threading.Lock()
        self._inference_lock = threading.Lock()

    def _load(self):
        if self._pipeline is not None:
            return self._pipeline
        with self._load_lock:
            if self._pipeline is None:
                try:
                    import torch
                    from diffusers import DiffusionPipeline

                    model_path = os.environ["NEXUS_IMAGE_MODEL_PATH"]
                    if not torch.cuda.is_available():
                        raise ImageGenerationError("CUDA is not available.")
                    pipeline = DiffusionPipeline.from_pretrained(
                        model_path,
                        torch_dtype=torch.float16,
                        local_files_only=True,
                    )
                    pipeline.to("cuda")
                    self._pipeline = pipeline
                except ImageGenerationError:
                    raise
                except Exception as exc:
                    raise ImageGenerationError("Could not load the mounted image model.") from exc
        return self._pipeline

    def generate(self, *, prompt, negative_prompt, width, height, steps, seed):
        try:
            import torch

            # Serialize access to one GPU pipeline until multi-worker capacity is benchmarked.
            with self._inference_lock:
                pipeline = self._load()
                generator = None
                if seed is not None:
                    generator = torch.Generator(device="cuda").manual_seed(seed)
                parameters = inspect.signature(pipeline.__call__).parameters
                call_args = {
                    "prompt": prompt,
                    "width": width,
                    "height": height,
                    "num_inference_steps": steps,
                    "generator": generator,
                }
                if negative_prompt and "negative_prompt" in parameters:
                    call_args["negative_prompt"] = negative_prompt
                if "guidance_scale" in parameters and os.getenv("NEXUS_IMAGE_GUIDANCE_SCALE"):
                    call_args["guidance_scale"] = float(os.environ["NEXUS_IMAGE_GUIDANCE_SCALE"])
                result = pipeline(**call_args)
                buffer = io.BytesIO()
                result.images[0].save(buffer, format="PNG")
                return base64.b64encode(buffer.getvalue()).decode("ascii")
        except ImageGenerationError:
            raise
        except Exception as exc:
            raise ImageGenerationError("Image generation failed.") from exc
