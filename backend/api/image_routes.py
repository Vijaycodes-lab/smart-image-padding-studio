"""Routes for image upload inspection and built-in CV sample images."""

from typing import Annotated

from fastapi import APIRouter, File, HTTPException, Response, UploadFile, status

from core.config import settings
from services.image_service import generate_sample_bytes, list_sample_descriptors
from utils.image_conversion import (
    decode_and_cache_image_bytes,
    decode_image_bytes,
    get_cached_image_by_id,
    image_to_base64_data_url,
)
from utils.image_validation import ImageArray, ImageMetadata

router = APIRouter(prefix="/images", tags=["images"])


async def read_validated_upload(file: UploadFile) -> bytes:
    """Read uploaded file bytes and enforce configured upload size bounds."""
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    data = await file.read()
    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Uploaded image exceeds maximum size of {settings.max_upload_size_mb} MB.",
        )
    return data


async def resolve_image_input(
    file: UploadFile | None,
    image_id: str | None = None,
) -> tuple[ImageArray, ImageMetadata, str]:
    """Resolve an image either from the in-memory image_id cache or an uploaded file."""
    if image_id:
        cached = get_cached_image_by_id(image_id)
        if cached is not None:
            arr, meta = cached
            return arr, meta, image_id.strip()
        if file is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Cached image not found; please re-upload file.",
            )

    if file is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either an image file or a valid image_id must be provided.",
        )

    raw = await read_validated_upload(file)
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    return decode_and_cache_image_bytes(
        raw,
        filename=file.filename,
        max_bytes=max_bytes,
        max_dimension=settings.max_image_dimension,
    )


@router.post("/inspect")
async def inspect_image(
    file: Annotated[UploadFile, File(description="Uploaded PNG, JPG, JPEG, or WEBP image")],
) -> dict[str, object]:
    """Validate an uploaded image and return structural metadata, image_id, and preview."""
    image, meta, image_id = await resolve_image_input(file)
    return {
        "image_id": image_id,
        "filename": file.filename or f"image.{meta.format}",
        "width": meta.width,
        "height": meta.height,
        "channels": meta.channels,
        "format": meta.format,
        "color_space": meta.color_space,
        "file_size_bytes": meta.file_size_bytes,
        "preview_url": image_to_base64_data_url(image, output_format="png"),
    }


@router.get("/samples")
def get_samples() -> dict[str, list[dict[str, object]]]:
    """List built-in sample images with metadata and base64 previews."""
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    samples_payload: list[dict[str, object]] = []
    for desc in list_sample_descriptors():
        png_bytes, _ = generate_sample_bytes(desc.id)
        arr, meta = decode_image_bytes(
            png_bytes,
            filename=desc.filename,
            max_bytes=max_bytes,
        )
        samples_payload.append(
            {
                "id": desc.id,
                "name": desc.name,
                "description": desc.description,
                "filename": desc.filename,
                "color_space": desc.color_space,
                "width": meta.width,
                "height": meta.height,
                "channels": meta.channels,
                "file_size_bytes": len(png_bytes),
                "preview_url": image_to_base64_data_url(arr, output_format="png"),
            }
        )
    return {"samples": samples_payload}


@router.get("/samples/{sample_id}")
def download_sample(sample_id: str) -> Response:
    """Return PNG bytes for a built-in sample image."""
    png_bytes, desc = generate_sample_bytes(sample_id)
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Content-Disposition": f'inline; filename="{desc.filename}"'},
    )
