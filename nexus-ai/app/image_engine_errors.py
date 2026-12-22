class ImageGenerationError(RuntimeError):
    """Safe, user-facing inference error without leaking model or provider details."""
