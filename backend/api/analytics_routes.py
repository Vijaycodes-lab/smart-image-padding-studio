"""Routes for image analytics and rule-based Smart Padding Assistant."""

from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from api.image_routes import resolve_image_input
from core.config import settings
from services.analytics_service import compute_image_analytics
from services.padding_service import apply_padding, resolve_algorithm
from services.recommendation_service import VisionTask, recommend_padding
from utils.image_conversion import encode_image_bytes

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.post("/analyze")
async def analyze_padding_metrics(
    file: Annotated[UploadFile | None, File(description="Image file to analyze")] = None,
    image_id: Annotated[str | None, Form()] = None,
    mode: Annotated[str, Form()] = "reflect_101",
    top: Annotated[int, Form()] = 32,
    bottom: Annotated[int, Form()] = 32,
    left: Annotated[int, Form()] = 32,
    right: Annotated[int, Form()] = 32,
    border_color: Annotated[str, Form()] = "#000000",
    output_format: Annotated[str, Form()] = "png",
) -> dict[str, object]:
    """Compute exact quantitative analytics comparing original and padded images."""
    image, meta, _ = await resolve_image_input(file, image_id)

    out_w = meta.width + left + right
    out_h = meta.height + top + bottom
    if out_w > settings.max_image_dimension or out_h > settings.max_image_dimension:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Output dimensions exceed maximum allowed limits.",
        )

    algo = resolve_algorithm(mode)
    padded = apply_padding(
        image,
        mode=algo,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
    )
    encoded = encode_image_bytes(padded, output_format=output_format)

    stats = compute_image_analytics(
        original=image,
        processed=padded,
        padding=(top, bottom, left, right),
        algorithm=algo,
        original_size_bytes=meta.file_size_bytes,
        processed_size_bytes=len(encoded),
    )

    return {
        "original_width": stats.original_width,
        "original_height": stats.original_height,
        "processed_width": stats.processed_width,
        "processed_height": stats.processed_height,
        "original_pixel_count": stats.original_pixel_count,
        "processed_pixel_count": stats.processed_pixel_count,
        "added_pixel_count": stats.added_pixel_count,
        "added_pixel_percentage": stats.added_pixel_percentage,
        "padding": {
            "top": stats.padding_top,
            "bottom": stats.padding_bottom,
            "left": stats.padding_left,
            "right": stats.padding_right,
        },
        "original_file_size_bytes": stats.original_file_size_bytes,
        "processed_file_size_bytes": stats.processed_file_size_bytes,
        "file_size_delta_bytes": stats.file_size_delta_bytes,
        "selected_algorithm": stats.selected_algorithm.value,
        "channels": stats.channels,
        "color_space": stats.color_space,
        "mean_rgb": list(stats.mean_rgb),
        "mean_hex": stats.mean_hex,
        "brightness": stats.brightness,
        "edge_average_rgb": list(stats.edge_average_rgb),
        "edge_average_hex": stats.edge_average_hex,
        "histogram": [
            {
                "bin_label": b.bin_label,
                "original_pct": b.original_pct,
                "processed_pct": b.processed_pct,
            }
            for b in stats.histogram
        ],
    }


@router.post("/recommend")
async def recommend_padding_route(
    file: Annotated[UploadFile | None, File(description="Image file to inspect")] = None,
    image_id: Annotated[str | None, Form()] = None,
    task: Annotated[str, Form()] = VisionTask.GENERAL.value,
) -> dict[str, object]:
    """Evaluate image geometry and CV task via transparent rule-based heuristics."""
    _, meta, _ = await resolve_image_input(file, image_id)

    rec = recommend_padding(
        width=meta.width,
        height=meta.height,
        channels=meta.channels,
        task=task,
    )

    return {
        "task": rec.task.value,
        "recommended_algorithm": rec.recommended_algorithm.value,
        "recommended_color": rec.recommended_color,
        "suggested_padding": {
            "top": rec.suggested_padding[0],
            "bottom": rec.suggested_padding[1],
            "left": rec.suggested_padding[2],
            "right": rec.suggested_padding[3],
        },
        "suggested_target_size": (
            {"width": rec.suggested_target_size[0], "height": rec.suggested_target_size[1]}
            if rec.suggested_target_size
            else None
        ),
        "aspect_ratio": rec.aspect_ratio,
        "reasoning": rec.reasoning,
        "rules_evaluated": rec.rules_evaluated,
        "alternatives": [
            {
                "algorithm": alt.algorithm.value,
                "label": alt.label,
                "reason": alt.reason,
            }
            for alt in rec.alternatives
        ],
        "engine_note": rec.engine_note,
    }
