"""Validation helpers for image payloads, pixel arrays, and padding parameters."""

from dataclasses import dataclass
from pathlib import Path

import numpy as np
from numpy.typing import NDArray

ImageArray = NDArray[np.uint8]

SUPPORTED_FORMATS: frozenset[str] = frozenset({"png", "jpeg", "jpg", "webp"})
DEFAULT_MAX_BYTES: int = 20 * 1024 * 1024
DEFAULT_MAX_DIMENSION: int = 8192


class ImageValidationError(ValueError):
    """Base exception raised when an uploaded image or parameter fails validation."""


class ImageFormatError(ImageValidationError):
    """Raised when image bytes or extension do not match PNG, JPEG, or WEBP."""


class ImageDecodeError(ImageValidationError):
    """Raised when image bytes are corrupted or cannot be decoded."""


class ImageDimensionError(ImageValidationError):
    """Raised when image shape, channels, or dimensions are out of bounds."""


@dataclass(frozen=True, slots=True)
class ImageMetadata:
    """Structural metadata extracted from a validated image."""

    width: int
    height: int
    channels: int
    format: str
    file_size_bytes: int
    color_space: str


def detect_image_format(data: bytes) -> str | None:
    """Sniff image format from magic bytes (PNG, JPEG, or WEBP)."""
    if len(data) < 12:
        if data.startswith(b"\xff\xd8\xff"):
            return "jpeg"
        return None

    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def validate_upload_bytes(
    data: bytes,
    filename: str | None = None,
    max_bytes: int = DEFAULT_MAX_BYTES,
) -> str:
    """Validate uploaded bytes size, magic-byte signature, and optional extension."""
    if not isinstance(data, (bytes, bytearray)) or len(data) == 0:
        raise ImageFormatError("Uploaded image file is empty.")

    raw = bytes(data)
    if len(raw) > max_bytes:
        max_mb = max_bytes / (1024 * 1024)
        raise ImageFormatError(f"Image exceeds maximum allowed size of {max_mb:.1f} MB.")

    detected = detect_image_format(raw)
    if detected is None or detected not in SUPPORTED_FORMATS:
        raise ImageFormatError(
            "Unsupported image format. Please upload a PNG, JPG, JPEG, or WEBP file."
        )

    if detected == "png" and (len(raw) < 33 or raw[12:16] != b"IHDR"):
        raise ImageDecodeError("Malformed PNG header: missing or invalid IHDR chunk.")

    if filename:
        ext = Path(filename).suffix.lower().lstrip(".")
        if ext and ext not in SUPPORTED_FORMATS:
            raise ImageFormatError(
                f"Unsupported file extension '.{ext}'. Allowed: PNG, JPG, JPEG, WEBP."
            )

    return detected


def validate_image_array(
    image: np.ndarray,
    min_width: int = 1,
    min_height: int = 1,
    max_width: int = DEFAULT_MAX_DIMENSION,
    max_height: int = DEFAULT_MAX_DIMENSION,
) -> tuple[int, int, int]:
    """Validate that an array is a valid 2D grayscale or 3D BGR/BGRA image."""
    if not isinstance(image, np.ndarray):
        raise ImageDimensionError("Image must be a valid NumPy ndarray.")
    if image.size == 0:
        raise ImageDimensionError("Image pixel array is empty.")
    if image.ndim not in (2, 3):
        raise ImageDimensionError(
            f"Expected 2D grayscale or 3D color array, received {image.ndim}D."
        )

    height, width = int(image.shape[0]), int(image.shape[1])
    channels = 1 if image.ndim == 2 else int(image.shape[2])

    if channels not in (1, 3, 4):
        raise ImageDimensionError(
            f"Unsupported channel count ({channels}). Expected 1, 3, or 4 channels."
        )
    if width < min_width or height < min_height:
        raise ImageDimensionError(
            f"Image dimensions ({width}x{height}) are below minimum ({min_width}x{min_height})."
        )
    if width > max_width or height > max_height:
        raise ImageDimensionError(
            f"Image dimensions ({width}x{height}) exceed maximum ({max_width}x{max_height})."
        )

    return height, width, channels


def validate_padding_sides(
    top: int,
    bottom: int,
    left: int,
    right: int,
    max_side: int = 4000,
) -> tuple[int, int, int, int]:
    """Validate independent top, bottom, left, and right padding widths."""
    for name, value in (
        ("top", top),
        ("bottom", bottom),
        ("left", left),
        ("right", right),
    ):
        if isinstance(value, bool) or not isinstance(value, int):
            raise ImageValidationError(
                f"Padding '{name}' must be an integer, got {type(value).__name__}."
            )
        if value < 0:
            raise ImageValidationError(
                f"Padding '{name}' must be non-negative, got {value}."
            )
        if value > max_side:
            raise ImageValidationError(
                f"Padding '{name}' ({value}px) exceeds maximum allowed ({max_side}px)."
            )
    return top, bottom, left, right
