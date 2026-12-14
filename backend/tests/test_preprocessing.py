"""Unit tests for fixed-size resizing and aspect-ratio-preserving preprocessing."""

import numpy as np
import pytest

from services.padding_service import PaddingAlgorithm
from services.preprocessing_service import compute_frequency_analysis, preprocess_to_fixed_size
from utils.image_validation import ImageValidationError


@pytest.mark.parametrize("target", [(224, 224), (256, 256), (512, 512), (640, 640)])
def test_fixed_size_presets_exact_dimensions(target: tuple[int, int]) -> None:
    # Wide 400x200 RGB image
    img = np.full((200, 400, 3), (40, 120, 200), dtype=np.uint8)
    snapshot = img.copy()

    tw, th = target
    res = preprocess_to_fixed_size(
        img,
        target_width=tw,
        target_height=th,
        mode=PaddingAlgorithm.CONSTANT,
        border_color="#808080",
        preserve_aspect_ratio=True,
    )

    assert res.image.shape == (th, tw, 3)
    assert res.target_width == tw
    assert res.target_height == th
    assert res.resized_width == tw
    assert res.resized_height == tw // 2
    assert res.padding_left == 0 and res.padding_right == 0
    assert res.padding_top + res.padding_bottom + res.resized_height == th
    assert np.array_equal(img, snapshot)


def test_fixed_size_grayscale_and_tall_image() -> None:
    tall_gray = np.full((300, 100), 180, dtype=np.uint8)
    res = preprocess_to_fixed_size(
        tall_gray,
        target_width=240,
        target_height=240,
        mode=PaddingAlgorithm.REPLICATE,
        preserve_aspect_ratio=True,
    )
    assert res.image.shape == (240, 240)
    assert res.resized_height == 240
    assert res.resized_width == 80
    assert res.padding_left == 80 and res.padding_right == 80


def test_direct_stretch_mode_and_validation() -> None:
    img = np.zeros((100, 200, 3), dtype=np.uint8)
    stretched = preprocess_to_fixed_size(
        img,
        target_width=128,
        target_height=128,
        preserve_aspect_ratio=False,
    )
    assert stretched.image.shape == (128, 128, 3)
    assert (stretched.padding_top, stretched.padding_bottom, stretched.padding_left, stretched.padding_right) == (0, 0, 0, 0)

    with pytest.raises(ImageValidationError):
        preprocess_to_fixed_size(img, target_width=8, target_height=224)


def test_frequency_analysis_energy_distribution() -> None:
    x = np.linspace(0, 8 * np.pi, 128, dtype=np.float32)
    wave = (127.5 + 127.5 * np.sin(x)).astype(np.uint8)
    stripes = np.tile(wave, (128, 1))
    freq = compute_frequency_analysis(stripes)
    assert freq.spectrum_image.shape == (128, 128, 3)
    assert pytest.approx(freq.low_freq_pct + freq.mid_freq_pct + freq.high_freq_pct, abs=0.2) == 100.0
    assert freq.dominant_period_px is not None
