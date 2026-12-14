"""Unit tests for analytics_service and recommendation_service."""

import numpy as np
import pytest

from services.analytics_service import compute_image_analytics
from services.padding_service import PaddingAlgorithm, apply_padding
from services.recommendation_service import VisionTask, recommend_padding
from utils.image_validation import ImageValidationError


def test_analytics_exact_pixel_math_and_histogram() -> None:
    orig = np.full((10, 20, 3), (10, 20, 30), dtype=np.uint8)
    padded = apply_padding(orig, mode=PaddingAlgorithm.CONSTANT, top=5, bottom=5, left=10, right=10, border_color="#ffffff")

    stats = compute_image_analytics(
        original=orig,
        processed=padded,
        padding=(5, 5, 10, 10),
        algorithm=PaddingAlgorithm.CONSTANT,
        original_size_bytes=500,
        processed_size_bytes=950,
    )

    assert (stats.original_width, stats.original_height) == (20, 10)
    assert (stats.processed_width, stats.processed_height) == (40, 20)
    assert stats.original_pixel_count == 200
    assert stats.processed_pixel_count == 800
    assert stats.added_pixel_count == 600
    assert stats.added_pixel_percentage == 300.0
    assert stats.file_size_delta_bytes == 450
    assert stats.mean_rgb == (30, 20, 10)
    assert len(stats.histogram) == 16
    assert sum(b.original_pct for b in stats.histogram) == pytest.approx(100.0, abs=0.5)
    assert sum(b.processed_pct for b in stats.histogram) == pytest.approx(100.0, abs=0.5)


@pytest.mark.parametrize("task", list(VisionTask))
def test_recommendation_engine_all_tasks(task: VisionTask) -> None:
    rec = recommend_padding(width=640, height=360, channels=3, task=task)
    assert rec.task == task
    assert isinstance(rec.recommended_algorithm, PaddingAlgorithm)
    assert len(rec.rules_evaluated) >= 2
    assert len(rec.alternatives) >= 1
    assert "rule-based" in rec.engine_note.lower()

    if task == VisionTask.OBJECT_DETECTION:
        assert rec.recommended_algorithm == PaddingAlgorithm.CONSTANT
    if task == VisionTask.FILTERING:
        assert rec.recommended_algorithm == PaddingAlgorithm.REFLECT_101


def test_recommendation_validation() -> None:
    with pytest.raises(ImageValidationError):
        recommend_padding(width=0, height=100, channels=3, task="general")
    with pytest.raises(ImageValidationError):
        recommend_padding(width=100, height=100, channels=3, task="unknown_task")
