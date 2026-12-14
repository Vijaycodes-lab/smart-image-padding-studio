"""Conversion helpers between raw bytes, OpenCV NumPy arrays, Pillow, and Base64."""

import base64
import hashlib
from collections import OrderedDict
from pathlib import Path
from threading import Lock

import cv2
import numpy as np
from PIL import Image

from utils.image_validation import (
    DEFAULT_MAX_BYTES,
    DEFAULT_MAX_DIMENSION,
    ImageArray,
    ImageDecodeError,
    ImageFormatError,
    ImageMetadata,
    SUPPORTED_FORMATS,
    validate_image_array,
    validate_upload_bytes,
)

_DECODE_CACHE_MAX = 16
_decode_cache: OrderedDict[tuple[bytes, int, int], tuple[ImageArray, ImageMetadata, str]] = OrderedDict()
_image_id_index: OrderedDict[str, tuple[ImageArray, ImageMetadata]] = OrderedDict()
_decode_cache_lock = Lock()


def normalize_to_uint8(image: np.ndarray) -> ImageArray:
    """Normalize an image array to contiguous uint8 pixel values."""
    if image.dtype == np.uint8:
        return np.ascontiguousarray(image)
    if image.dtype == np.uint16:
        return np.ascontiguousarray((image / 256).astype(np.uint8))
    if np.issubdtype(image.dtype, np.floating):
        return np.ascontiguousarray(np.clip(image, 0.0, 255.0).astype(np.uint8))
    raise ImageDecodeError(f"Unsupported pixel dtype: {image.dtype}.")


def _describe_color_space(channels: int) -> str:
    if channels == 1:
        return "Grayscale"
    if channels == 3:
        return "RGB"
    if channels == 4:
        return "RGBA"
    return f"{channels}-channel"


def get_cached_image_by_id(image_id: str) -> tuple[ImageArray, ImageMetadata] | None:
    """Retrieve a previously decoded image by its short content hash ID."""
    key = image_id.strip()
    if not key:
        return None
    with _decode_cache_lock:
        cached = _image_id_index.get(key)
        if cached is None:
            return None
        _image_id_index.move_to_end(key)
        arr, meta = cached
        return arr.copy(), meta


def decode_and_cache_image_bytes(
    data: bytes,
    filename: str | None = None,
    max_bytes: int = DEFAULT_MAX_BYTES,
    max_dimension: int = DEFAULT_MAX_DIMENSION,
) -> tuple[ImageArray, ImageMetadata, str]:
    """Decode validated bytes, cache by content hash, and return (array, metadata, image_id)."""
    if not isinstance(data, (bytes, bytearray)) or len(data) == 0:
        raise ImageFormatError("Uploaded image file is empty.")

    raw = bytes(data)
    if len(raw) > max_bytes:
        max_mb = max_bytes / (1024 * 1024)
        raise ImageFormatError(f"Image exceeds maximum allowed size of {max_mb:.1f} MB.")

    if filename:
        ext = Path(filename).suffix.lower().lstrip(".")
        if ext and ext not in SUPPORTED_FORMATS:
            raise ImageFormatError(
                f"Unsupported file extension '.{ext}'. Allowed: PNG, JPG, JPEG, WEBP."
            )

    digest = hashlib.blake2b(raw, digest_size=12).digest()
    image_id = digest.hex()
    cache_key = (digest, max_bytes, max_dimension)
    with _decode_cache_lock:
        cached = _decode_cache.get(cache_key)
        if cached is not None:
            _decode_cache.move_to_end(cache_key)
            cached_arr, cached_meta, cached_id = cached
            _image_id_index[cached_id] = (cached_arr, cached_meta)
            _image_id_index.move_to_end(cached_id)
            return cached_arr.copy(), cached_meta, cached_id

    detected_format = validate_upload_bytes(raw, filename=filename, max_bytes=max_bytes)

    buffer = np.frombuffer(raw, dtype=np.uint8)
    decoded = cv2.imdecode(buffer, cv2.IMREAD_UNCHANGED)
    if decoded is None:
        raise ImageDecodeError(
            "Unable to decode image bytes; the file appears corrupted."
        )

    normalized = normalize_to_uint8(decoded)
    height, width, channels = validate_image_array(
        normalized,
        max_width=max_dimension,
        max_height=max_dimension,
    )

    metadata = ImageMetadata(
        width=width,
        height=height,
        channels=channels,
        format=detected_format,
        file_size_bytes=len(raw),
        color_space=_describe_color_space(channels),
    )

    with _decode_cache_lock:
        _decode_cache[cache_key] = (normalized, metadata, image_id)
        _decode_cache.move_to_end(cache_key)
        while len(_decode_cache) > _DECODE_CACHE_MAX:
            _decode_cache.popitem(last=False)

        _image_id_index[image_id] = (normalized, metadata)
        _image_id_index.move_to_end(image_id)
        while len(_image_id_index) > _DECODE_CACHE_MAX:
            _image_id_index.popitem(last=False)

    return normalized.copy(), metadata, image_id


def decode_image_bytes(
    data: bytes,
    filename: str | None = None,
    max_bytes: int = DEFAULT_MAX_BYTES,
    max_dimension: int = DEFAULT_MAX_DIMENSION,
) -> tuple[ImageArray, ImageMetadata]:
    """Decode validated bytes into an OpenCV NumPy array and metadata (with LRU cache)."""
    arr, meta, _ = decode_and_cache_image_bytes(
        data,
        filename=filename,
        max_bytes=max_bytes,
        max_dimension=max_dimension,
    )
    return arr, meta


def encode_image_bytes(
    image: np.ndarray,
    output_format: str = "png",
    quality: int = 92,
) -> bytes:
    """Encode an OpenCV array into PNG, JPEG, or WEBP bytes."""
    validate_image_array(image)
    fmt = output_format.lower().lstrip(".")
    if fmt not in SUPPORTED_FORMATS:
        raise ImageFormatError(
            f"Unsupported output format '{output_format}'. Choose png, jpeg, or webp."
        )
    if not 1 <= quality <= 100:
        raise ImageDecodeError("Output encoding quality must be between 1 and 100.")

    to_encode = normalize_to_uint8(image)
    ext = ".jpg" if fmt in ("jpeg", "jpg") else f".{fmt}"
    params: list[int] = []

    if ext == ".jpg":
        if to_encode.ndim == 3 and to_encode.shape[2] == 4:
            to_encode = cv2.cvtColor(to_encode, cv2.COLOR_BGRA2BGR)
        params = [cv2.IMWRITE_JPEG_QUALITY, quality]
    elif ext == ".webp":
        params = [cv2.IMWRITE_WEBP_QUALITY, quality]
    elif ext == ".png":
        compression = max(0, min(9, round((100 - quality) / 11)))
        params = [cv2.IMWRITE_PNG_COMPRESSION, compression]

    ok, encoded = cv2.imencode(ext, to_encode, params)
    if not ok:
        raise ImageDecodeError(f"Failed to encode image as '{fmt}'.")
    return encoded.tobytes()


def bytes_to_data_url(encoded: bytes, output_format: str = "png") -> str:
    """Convert already-encoded image bytes into a Base64 data URL."""
    mime_ext = "jpeg" if output_format.lower() in ("jpg", "jpeg") else output_format.lower()
    encoded_b64 = base64.b64encode(encoded).decode("ascii")
    return f"data:image/{mime_ext};base64,{encoded_b64}"


def image_to_base64_data_url(
    image: np.ndarray,
    output_format: str = "png",
    quality: int = 92,
) -> str:
    """Encode an OpenCV array into a Base64 data URL for JSON responses."""
    raw = encode_image_bytes(image, output_format=output_format, quality=quality)
    return bytes_to_data_url(raw, output_format=output_format)


def opencv_to_pil(image: np.ndarray) -> Image.Image:
    """Convert an OpenCV grayscale/BGR/BGRA NumPy array to a Pillow Image."""
    _, _, channels = validate_image_array(image)
    arr = normalize_to_uint8(image)
    if arr.ndim == 2:
        return Image.fromarray(arr, mode="L")
    if channels == 1:
        return Image.fromarray(arr[:, :, 0], mode="L")
    if channels == 3:
        return Image.fromarray(cv2.cvtColor(arr, cv2.COLOR_BGR2RGB), mode="RGB")
    return Image.fromarray(cv2.cvtColor(arr, cv2.COLOR_BGRA2RGBA), mode="RGBA")
