"""Routes for ZIP archive and ReportLab PDF comparison report downloads."""

from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile, status

from api.image_routes import resolve_image_input
from core.config import settings
from services.report_service import build_padding_zip_bundle, build_pdf_comparison_report

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("/zip")
async def download_zip_bundle(
    file: Annotated[UploadFile | None, File(description="Source image file")] = None,
    image_id: Annotated[str | None, Form()] = None,
    top: Annotated[int, Form()] = 32,
    bottom: Annotated[int, Form()] = 32,
    left: Annotated[int, Form()] = 32,
    right: Annotated[int, Form()] = 32,
    border_color: Annotated[str, Form()] = "#000000",
    output_format: Annotated[str, Form()] = "png",
) -> Response:
    """Download a ZIP bundle containing the original image and all four padded outputs."""
    image, meta, _ = await resolve_image_input(file, image_id)

    if (
        meta.width + left + right > settings.max_image_dimension
        or meta.height + top + bottom > settings.max_image_dimension
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Output dimensions exceed maximum allowed limits.",
        )

    stem = Path((file.filename if file else None) or "image").stem
    zip_bytes = build_padding_zip_bundle(
        image,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
        output_format=output_format,
        base_filename=stem,
    )
    safe_stem = "".join(c for c in stem if c.isalnum() or c in ("-", "_")) or "image"
    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_stem}_padding_bundle.zip"'
        },
    )


@router.post("/pdf")
async def download_pdf_report(
    file: Annotated[UploadFile | None, File(description="Source image file")] = None,
    image_id: Annotated[str | None, Form()] = None,
    top: Annotated[int, Form()] = 32,
    bottom: Annotated[int, Form()] = 32,
    left: Annotated[int, Form()] = 32,
    right: Annotated[int, Form()] = 32,
    border_color: Annotated[str, Form()] = "#000000",
) -> Response:
    """Generate and download a comprehensive ReportLab PDF comparison report."""
    image, meta, _ = await resolve_image_input(file, image_id)

    if (
        meta.width + left + right > settings.max_image_dimension
        or meta.height + top + bottom > settings.max_image_dimension
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Output dimensions exceed maximum allowed limits.",
        )

    filename = (file.filename if file else None) or f"image.{meta.format}"
    pdf_bytes = build_pdf_comparison_report(
        image=image,
        original_filename=filename,
        original_size_bytes=meta.file_size_bytes,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
    )
    safe_stem = "".join(c for c in Path(filename).stem if c.isalnum() or c in ("-", "_")) or "image"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_stem}_padding_report.pdf"'
        },
    )
