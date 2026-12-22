import base64
import io
import os
import threading

from app.image_engine_errors import ImageGenerationError


class ImageEngine:
    """Lazy-loaded Diffusers image pipeline. Model files must be pre-mounted locally."""

    def __init__(self):
        self._pipeline = None
        self._lock = threading.Lock()

    def _load(self):
        if self._pipeline is not None:
            return self._pipeline
        with self._lock:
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

            pipeline = self._load()
            generator = None
            if seed is not None:
                generator = torch.Generator(device="cuda").manual_seed(seed)
            result = pipeline(
                prompt=prompt,
                negative_prompt=negative_prompt,
                width=width,
                height=height,
                num_inference_steps=steps,
                generator=generator,
            )
            image = result.images[0]
            buffer = io.BytesIO()
            image.save(buffer, format="PNG")
            return base64.b64encode(buffer.getvalue()).decode("ascii")
        except ImageGenerationError:
            raise
        except Exception as exc:
            raise ImageGenerationError("Image generation failed.") from exc
