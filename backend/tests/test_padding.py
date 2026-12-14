"""Unit tests for padding_service and image validation/conversion utilities."""

import numpy as np
import pytest

from services.padding_service import (
    PaddingAlgorithm,
    PaddingError,
    apply_all_four_algorithms,
    apply_padding,
    extract_pixel_grid,
)
from utils.image_conversion import decode_image_bytes, encode_image_bytes
from utils.image_validation import (
    ImageDecodeError,
    ImageDimensionError,
    ImageFormatError,
    ImageValidationError,
)


def _strip_rgb() -> np.ndarray:
    """2x4 BGR array with distinct horizontal intensities [10, 20, 30, 40]."""
    return np.array(
        [
            [[10, 10, 10], [20, 20, 20], [30, 30, 30], [40, 40, 40]],
            [[50, 50, 50], [60, 60, 60], [70, 70, 70], [80, 80, 80]],
        ],
        dtype=np.uint8,
    )


@pytest.mark.parametrize("algo", list(PaddingAlgorithm))
def test_all_four_algorithms_dimensions_and_immutability(algo: PaddingAlgorithm) -> None:
    original = _strip_rgb()
    snapshot = original.copy()

    padded = apply_padding(
        original,
        mode=algo,
        top=3,
        bottom=5,
        left=2,
        right=4,
        border_color="#ff8000",
    )
    assert padded.shape == (2 + 3 + 5, 4 + 2 + 4, 3)
    assert np.array_equal(padded[3:5, 2:6], original)
    assert np.array_equal(original, snapshot)

    padded[3, 2] = [255, 255, 255]
    assert np.array_equal(original, snapshot)


def test_grayscale_and_asymmetric_padding_pixel_values() -> None:
    gray = np.array([[10, 20, 30], [40, 50, 60]], dtype=np.uint8)
    snapshot = gray.copy()

    const_g = apply_padding(gray, mode="constant", top=1, bottom=2, left=3, right=1, border_color=(255, 255, 255))
    assert const_g.shape == (5, 7)
    assert const_g[0, 0] == 255

    repl_g = apply_padding(gray, mode="replicate", left=2, right=1)
    assert list(repl_g[0]) == [10, 10, 10, 20, 30, 30]

    refl_g = apply_padding(gray, mode="reflect", left=2, right=2)
    assert list(refl_g[0]) == [20, 10, 10, 20, 30, 30, 20]

    refl101_g = apply_padding(gray, mode="reflect_101", left=2, right=2)
    assert list(refl101_g[0]) == [30, 20, 10, 20, 30, 20, 10]

    assert np.array_equal(gray, snapshot)


def test_zero_padding_and_different_sizes() -> None:
    for shape in [(1, 5, 3), (32, 16, 3), (64, 64)]:
        img = np.full(shape, 77, dtype=np.uint8)
        zero_out = apply_padding(img, mode="reflect_101", top=0, bottom=0, left=0, right=0)
        assert zero_out.shape == img.shape
        assert zero_out is not img
        assert np.array_equal(zero_out, img)


def test_apply_all_four_simultaneously() -> None:
    img = _strip_rgb()
    results = apply_all_four_algorithms(img, top=2, bottom=2, left=3, right=3, border_color="#123456")
    assert set(results.keys()) == set(PaddingAlgorithm)
    for out in results.values():
        assert out.shape == (6, 10, 3)


def test_pixel_explorer_extracts_real_pixels_and_sources() -> None:
    img = _strip_rgb()
    grid = extract_pixel_grid(
        img,
        mode=PaddingAlgorithm.REFLECT_101,
        top=2,
        bottom=2,
        left=2,
        right=2,
        start_x=0,
        start_y=0,
        grid_size=6,
    )
    assert grid.grid_width == 6
    assert grid.grid_height == 6
    assert grid.padded_width == 8
    assert grid.padded_height == 6

    # Height=2 under REFLECT_101: y_rel=-2 wraps [1 | 0 1 | 0] -> y_orig=0; x_rel=-2 -> x_orig=2 => [30, 30, 30]
    corner_cell = grid.cells[0][0]
    assert corner_cell.is_padded is True
    assert corner_cell.region == "corner"
    assert (corner_cell.source_x, corner_cell.source_y) == (2, 0)
    assert corner_cell.values == [30, 30, 30]

    # Cell (x=1, y=1) maps to (x_orig=1, y_orig=1) => [60, 60, 60]
    inner_corner = grid.cells[1][1]
    assert (inner_corner.source_x, inner_corner.source_y) == (1, 1)
    assert inner_corner.values == [60, 60, 60]

    # Original pixel at padded (x=2, y=2) corresponds to original (0, 0) = [10, 10, 10]
    orig_cell = grid.cells[2][2]
    assert orig_cell.is_padded is False
    assert orig_cell.region == "original"
    assert (orig_cell.source_x, orig_cell.source_y) == (0, 0)
    assert orig_cell.values == [10, 10, 10]


def test_invalid_uploads_and_padding_errors() -> None:
    img = _strip_rgb()
    with pytest.raises(ImageValidationError):
        apply_padding(img, mode="constant", top=-1)
    with pytest.raises(PaddingError):
        apply_padding(img, mode="constant", border_color="bad-hex")
    with pytest.raises(PaddingError):
        apply_padding(img, mode="unknown", top=2)
    with pytest.raises(ImageDimensionError):
        apply_padding(np.zeros((2, 2, 5), dtype=np.uint8), top=1)

    with pytest.raises(ImageFormatError):
        decode_image_bytes(b"")
    with pytest.raises(ImageFormatError):
        decode_image_bytes(b"not an image")
    with pytest.raises(ImageDecodeError):
        decode_image_bytes(b"\xff\xd8\xff\xe0corrupted", filename="bad.jpg")

    png_bytes = encode_image_bytes(img, "png")
    decoded, meta = decode_image_bytes(png_bytes, filename="ok.png")
    assert (meta.width, meta.height, meta.format) == (4, 2, "png")
    assert np.array_equal(decoded, img)
