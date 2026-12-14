"""Routes for OpenCV padding, 4-in-1 comparison, Pixel Explorer, and preprocessing."""

import time
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile, status

from api.image_routes import resolve_image_input
from core.config import settings
from services.padding_service import (
    ALGORITHM_DESCRIPTIONS,
    PaddingAlgorithm,
    apply_all_four_algorithms,
    apply_padding,
    extract_pixel_grid,
    resolve_algorithm,
)
from services.preprocessing_service import (
    compute_frequency_analysis,
    preprocess_to_fixed_size,
)
from utils.image_conversion import (
    bytes_to_data_url,
    encode_image_bytes,
    image_to_base64_data_url,
)

router = APIRouter(prefix="/padding", tags=["padding"])

_MEDIA_TYPES = {
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "webp": "image/webp",
}


def _check_output_bounds(width: int, height: int) -> None:
    if width > settings.max_image_dimension or height > settings.max_image_dimension:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Output dimensions ({width}x{height}) exceed maximum allowed "
                f"({settings.max_image_dimension}x{settings.max_image_dimension})."
            ),
        )


@router.post("/apply")
async def apply_padding_route(
    file: Annotated[UploadFile | None, File(description="Image file to pad")] = None,
    image_id: Annotated[str | None, Form()] = None,
    mode: Annotated[str, Form()] = PaddingAlgorithm.CONSTANT.value,
    top: Annotated[int, Form()] = 32,
    bottom: Annotated[int, Form()] = 32,
    left: Annotated[int, Form()] = 32,
    right: Annotated[int, Form()] = 32,
    border_color: Annotated[str, Form()] = "#000000",
    output_format: Annotated[str, Form()] = "png",
    quality: Annotated[int, Form(ge=1, le=100)] = 92,
) -> Response:
    """Apply one of the four OpenCV padding techniques and return encoded image bytes."""
    image, meta, _ = await resolve_image_input(file, image_id)

    out_w = meta.width + left + right
    out_h = meta.height + top + bottom
    _check_output_bounds(out_w, out_h)

    padded = apply_padding(
        image,
        mode=mode,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
    )
    fmt = output_format.lower().strip()
    encoded = encode_image_bytes(padded, output_format=fmt, quality=quality)

    ext = "jpg" if fmt in ("jpg", "jpeg") else fmt
    return Response(
        content=encoded,
        media_type=_MEDIA_TYPES.get(fmt, "image/png"),
        headers={
            "X-Original-Width": str(meta.width),
            "X-Original-Height": str(meta.height),
            "X-Output-Width": str(out_w),
            "X-Output-Height": str(out_h),
            "X-Padding-Top": str(top),
            "X-Padding-Bottom": str(bottom),
            "X-Padding-Left": str(left),
            "X-Padding-Right": str(right),
            "Content-Disposition": f'inline; filename="padded_{mode}.{ext}"',
        },
    )


@router.post("/compare")
async def compare_all_route(
    file: Annotated[UploadFile | None, File(description="Image file to compare across all 4 techniques")] = None,
    image_id: Annotated[str | None, Form()] = None,
    top: Annotated[int, Form()] = 32,
    bottom: Annotated[int, Form()] = 32,
    left: Annotated[int, Form()] = 32,
    right: Annotated[int, Form()] = 32,
    border_color: Annotated[str, Form()] = "#000000",
    output_format: Annotated[str, Form()] = "png",
) -> dict[str, object]:
    """Generate original plus all four OpenCV padding outputs simultaneously."""
    image, meta, _ = await resolve_image_input(file, image_id)

    out_w = meta.width + left + right
    out_h = meta.height + top + bottom
    _check_output_bounds(out_w, out_h)

    results = apply_all_four_algorithms(
        image,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
    )

    items: list[dict[str, object]] = []
    for algo, arr in results.items():
        encoded = encode_image_bytes(arr, output_format=output_format)
        items.append(
            {
                "algorithm": algo.value,
                "label": algo.value.replace("_", " ").title(),
                "description": ALGORITHM_DESCRIPTIONS[algo],
                "width": out_w,
                "height": out_h,
                "file_size_bytes": len(encoded),
                "image_url": bytes_to_data_url(encoded, output_format=output_format),
            }
        )

    return {
        "original": {
            "width": meta.width,
            "height": meta.height,
            "channels": meta.channels,
            "color_space": meta.color_space,
            "file_size_bytes": meta.file_size_bytes,
            "image_url": image_to_base64_data_url(image, output_format="png"),
        },
        "padding": {"top": top, "bottom": bottom, "left": left, "right": right},
        "border_color": border_color,
        "results": items,
    }


@router.post("/pixels")
async def pixel_explorer_route(
    file: Annotated[UploadFile | None, File(description="Image file to inspect at pixel level")] = None,
    image_id: Annotated[str | None, Form()] = None,
    mode: Annotated[str, Form()] = PaddingAlgorithm.REFLECT_101.value,
    top: Annotated[int, Form()] = 8,
    bottom: Annotated[int, Form()] = 8,
    left: Annotated[int, Form()] = 8,
    right: Annotated[int, Form()] = 8,
    border_color: Annotated[str, Form()] = "#000000",
    start_x: Annotated[int | None, Form()] = None,
    start_y: Annotated[int | None, Form()] = None,
    grid_size: Annotated[int, Form()] = 11,
) -> dict[str, object]:
    """Return real pixel grid values and origin tags from an OpenCV padded array."""
    image, meta, _ = await resolve_image_input(file, image_id)
    _check_output_bounds(meta.width + left + right, meta.height + top + bottom)

    grid = extract_pixel_grid(
        image,
        mode=resolve_algorithm(mode),
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
        start_x=start_x,
        start_y=start_y,
        grid_size=grid_size,
    )

    return {
        "algorithm": grid.algorithm.value,
        "start_x": grid.start_x,
        "start_y": grid.start_y,
        "grid_width": grid.grid_width,
        "grid_height": grid.grid_height,
        "padded_width": grid.padded_width,
        "padded_height": grid.padded_height,
        "original_width": grid.original_width,
        "original_height": grid.original_height,
        "channels": grid.channels,
        "is_grayscale": grid.is_grayscale,
        "padding": {
            "top": grid.padding[0],
            "bottom": grid.padding[1],
            "left": grid.padding[2],
            "right": grid.padding[3],
        },
        "explanation": grid.explanation,
        "cells": [
            [
                {
                    "x": cell.x,
                    "y": cell.y,
                    "is_padded": cell.is_padded,
                    "region": cell.region,
                    "values": cell.values,
                    "hex": cell.hex,
                    "source_x": cell.source_x,
                    "source_y": cell.source_y,
                }
                for cell in row
            ]
            for row in grid.cells
        ],
    }


@router.post("/preprocess")
async def preprocess_fixed_size_route(
    file: Annotated[UploadFile | None, File(description="Image file to resize and pad")] = None,
    image_id: Annotated[str | None, Form()] = None,
    target_width: Annotated[int, Form()] = 224,
    target_height: Annotated[int, Form()] = 224,
    mode: Annotated[str, Form()] = PaddingAlgorithm.CONSTANT.value,
    border_color: Annotated[str, Form()] = "#808080",
    preserve_aspect_ratio: Annotated[bool, Form()] = True,
    output_format: Annotated[str, Form()] = "png",
    try_frequency: Annotated[bool, Form()] = False,
) -> dict[str, object]:
    """Resize and pad an image to exact fixed dimensions, with optional 2D FFT frequency analysis."""
    image, _, _ = await resolve_image_input(file, image_id)

    t0 = time.perf_counter()
    result = preprocess_to_fixed_size(
        image,
        target_width=target_width,
        target_height=target_height,
        mode=mode,
        border_color=border_color,
        preserve_aspect_ratio=preserve_aspect_ratio,
    )
    encoded = encode_image_bytes(result.image, output_format=output_format)

    frequency_payload: dict[str, object] | None = None
    if try_frequency:
        freq = compute_frequency_analysis(result.image)
        freq_bytes = encode_image_bytes(freq.spectrum_image, output_format="png")
        frequency_payload = {
            "low_freq_pct": freq.low_freq_pct,
            "mid_freq_pct": freq.mid_freq_pct,
            "high_freq_pct": freq.high_freq_pct,
            "dominant_period_px": freq.dominant_period_px,
            "spectrum_url": bytes_to_data_url(freq_bytes, output_format="png"),
        }

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    frequency_hz = round(1000.0 / max(elapsed_ms, 0.05), 1)

    return {
        "original_width": result.original_width,
        "original_height": result.original_height,
        "resized_width": result.resized_width,
        "resized_height": result.resized_height,
        "target_width": result.target_width,
        "target_height": result.target_height,
        "scale_ratio": result.scale_ratio,
        "preserve_aspect_ratio": result.preserve_aspect_ratio,
        "algorithm": result.algorithm.value,
        "padding": {
            "top": result.padding_top,
            "bottom": result.padding_bottom,
            "left": result.padding_left,
            "right": result.padding_right,
        },
        "file_size_bytes": len(encoded),
        "processing_ms": elapsed_ms,
        "frequency_hz": frequency_hz,
        "frequency_analysis": frequency_payload,
        "image_url": bytes_to_data_url(encoded, output_format=output_format),
    }
