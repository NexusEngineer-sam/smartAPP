import os
import threading
from pathlib import Path
from typing import Any

from PIL import Image


class ModerationUnavailable(RuntimeError):
    pass


class ContentRejected(RuntimeError):
    pass


class LocalModeration:
    """Local-only prompt and generated-image classifiers; never downloads model weights."""

    def __init__(self):
        self._text_pipeline = None
        self._image_pipeline = None
        self._lock = threading.Lock()

    @staticmethod
    def _path(name: str) -> Path:
        value = os.getenv(name, "").strip()
        if not value:
            raise ModerationUnavailable(f"{name} is not configured.")
        path = Path(value)
        if not path.is_dir() or not (path / "config.json").is_file():
            raise ModerationUnavailable(f"{name} must point to a mounted model directory.")
        return path

    @staticmethod
    def _blocked_labels(name: str) -> set[str]:
        values = os.getenv(name, "").strip()
        if not values:
            raise ModerationUnavailable(f"{name} must explicitly list the model's blocked labels.")
        return {item.strip().casefold() for item in values.split(",") if item.strip()}

    @staticmethod
    def _threshold(name: str) -> float:
        try:
            value = float(os.getenv(name, ""))
        except ValueError as exc:
            raise ModerationUnavailable(f"{name} must be a number between 0 and 1.") from exc
        if not 0 < value <= 1:
            raise ModerationUnavailable(f"{name} must be a number between 0 and 1.")
        return value

    @staticmethod
    def _validate_label_mapping(pipe: Any, labels: set[str], kind: str) -> None:
        config = getattr(getattr(pipe, "model", None), "config", None)
        id2label = getattr(config, "id2label", None)
        if not isinstance(id2label, dict):
            raise ModerationUnavailable(f"{kind} classifier does not expose a label map.")
        model_labels = {str(value).casefold() for value in id2label.values()}
        if not labels.intersection(model_labels):
            raise ModerationUnavailable(f"{kind} blocked labels do not match the mounted model label map.")

    def load(self) -> None:
        if self._text_pipeline is not None and self._image_pipeline is not None:
            return
        with self._lock:
            if self._text_pipeline is not None and self._image_pipeline is not None:
                return
            text_path = self._path("NEXUS_PROMPT_MODERATION_MODEL_PATH")
            image_path = self._path("NEXUS_IMAGE_MODERATION_MODEL_PATH")
            self._blocked_labels("NEXUS_PROMPT_BLOCKED_LABELS")
            self._blocked_labels("NEXUS_IMAGE_BLOCKED_LABELS")
            self._threshold("NEXUS_PROMPT_MODERATION_THRESHOLD")
            self._threshold("NEXUS_IMAGE_MODERATION_THRESHOLD")
            try:
                from transformers import pipeline

                # CPU moderation avoids competing with the image diffusion model for GPU VRAM.
                text_pipe = pipeline(
                    "text-classification", model=str(text_path), tokenizer=str(text_path),
                    device=-1, local_files_only=True, top_k=None,
                )
                image_pipe = pipeline(
                    "image-classification", model=str(image_path), device=-1,
                    local_files_only=True, top_k=None,
                )
                self._validate_label_mapping(text_pipe, self._blocked_labels("NEXUS_PROMPT_BLOCKED_LABELS"), "Prompt")
                self._validate_label_mapping(image_pipe, self._blocked_labels("NEXUS_IMAGE_BLOCKED_LABELS"), "Image")
                self._text_pipeline = text_pipe
                self._image_pipeline = image_pipe
            except Exception as exc:
                raise ModerationUnavailable("Could not load the approved local moderation models.") from exc

    @staticmethod
    def _scores(result: Any) -> list[dict[str, Any]]:
        if isinstance(result, list) and result and isinstance(result[0], list):
            result = result[0]
        if isinstance(result, dict):
            result = [result]
        if not isinstance(result, list) or not all(isinstance(x, dict) for x in result):
            raise ModerationUnavailable("Moderation model returned an unsupported result.")
        return result

    def _check(self, result: Any, labels: set[str], threshold: float, kind: str) -> None:
        scores = self._scores(result)
        if not scores:
            raise ModerationUnavailable(f"{kind} moderation returned no scores.")
        if not any(str(item.get("label", "")).casefold() in labels for item in scores):
            raise ModerationUnavailable(f"{kind} model labels do not match the configured blocked labels.")
        for item in scores:
            label = str(item.get("label", "")).casefold()
            try:
                score = float(item.get("score", 0))
            except (TypeError, ValueError) as exc:
                raise ModerationUnavailable(f"{kind} moderation returned an invalid score.") from exc
            if label in labels and score >= threshold:
                raise ContentRejected(f"{kind} content did not pass safety review.")

    def check_prompt(self, prompt: str, negative_prompt: str | None = None) -> None:
        self.load()
        text = prompt if not negative_prompt else f"{prompt}\nNegative prompt: {negative_prompt}"
        result = self._text_pipeline(text, truncation=True)
        self._check(
            result, self._blocked_labels("NEXUS_PROMPT_BLOCKED_LABELS"),
            self._threshold("NEXUS_PROMPT_MODERATION_THRESHOLD"), "Prompt",
        )

    def check_image(self, image_bytes: bytes) -> None:
        self.load()
        try:
            import io
            image = Image.open(io.BytesIO(image_bytes))
            image.load()
            image = image.convert("RGB")
        except Exception as exc:
            raise ModerationUnavailable("Generated image could not be decoded for safety review.") from exc
        result = self._image_pipeline(image)
        self._check(
            result, self._blocked_labels("NEXUS_IMAGE_BLOCKED_LABELS"),
            self._threshold("NEXUS_IMAGE_MODERATION_THRESHOLD"), "Generated image",
        )


moderation = LocalModeration()
