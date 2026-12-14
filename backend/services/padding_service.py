"""Core OpenCV border padding service, 4-in-1 comparison, and Pixel Explorer."""

from dataclasses import dataclass
from enum import Enum

import cv2
import numpy as np

from utils.image_validation import (
    ImageArray,
    ImageValidationError,
    validate_image_array,
    validate_padding_sides,
)

ColorInput = tuple[int, int, int] | tuple[int, int, int, int] | str


class PaddingError(ImageValidationError):
    """Raised when padding mode, color, or region parameters are invalid."""


class PaddingAlgorithm(str, Enum):
    """The four genuine OpenCV border padding techniques."""

    CONSTANT = "constant"
    REPLICATE = "replicate"
    REFLECT = "reflect"
    REFLECT_101 = "reflect_101"


_CV_BORDER_MAP: dict[PaddingAlgorithm, int] = {
    PaddingAlgorithm.CONSTANT: cv2.BORDER_CONSTANT,
    PaddingAlgorithm.REPLICATE: cv2.BORDER_REPLICATE,
    PaddingAlgorithm.REFLECT: cv2.BORDER_REFLECT,
    PaddingAlgorithm.REFLECT_101: cv2.BORDER_REFLECT_101,
}

ALGORITHM_DESCRIPTIONS: dict[PaddingAlgorithm, str] = {
    PaddingAlgorithm.CONSTANT: (
        "cv2.BORDER_CONSTANT fills new border pixels with a fixed user-selected color."
    ),
    PaddingAlgorithm.REPLICATE: (
        "cv2.BORDER_REPLICATE repeats the outermost row and column pixels outward (aaaa|abcd|dddd)."
    ),
    PaddingAlgorithm.REFLECT: (
        "cv2.BORDER_REFLECT mirrors border pixels including the edge pixel (cba|abc|cba)."
    ),
    PaddingAlgorithm.REFLECT_101: (
        "cv2.BORDER_REFLECT_101 mirrors border pixels without duplicating the edge pixel (dcb|abcd|cba)."
    ),
}


@dataclass(frozen=True, slots=True)
class PixelCell:
    """Actual pixel value and origin metadata for Pixel Explorer visualization."""

    x: int
    y: int
    is_padded: bool
    region: str
    values: list[int]
    hex: str
    source_x: int | None
    source_y: int | None


@dataclass(frozen=True, slots=True)
class PixelGridResult:
    """Magnified pixel grid slice extracted from an actual padded OpenCV image."""

    algorithm: PaddingAlgorithm
    start_x: int
    start_y: int
    grid_width: int
    grid_height: int
    padded_width: int
    padded_height: int
    original_width: int
    original_height: int
    channels: int
    is_grayscale: bool
    padding: tuple[int, int, int, int]
    explanation: str
    cells: list[list[PixelCell]]


def parse_color_input(color: ColorInput) -> tuple[int, int, int, int]:
    """Parse a #RRGGBB/#RRGGBBAA hex string or RGB(A) tuple into RGBA integers."""
    if isinstance(color, str):
        cleaned = color.strip().lstrip("#")
        if len(cleaned) == 3:
            cleaned = "".join(ch * 2 for ch in cleaned)
        if len(cleaned) not in (6, 8):
            raise PaddingError(
                f"Invalid hex color '{color}'. Expected #RRGGBB or #RRGGBBAA."
            )
        try:
            r = int(cleaned[0:2], 16)
            g = int(cleaned[2:4], 16)
            b = int(cleaned[4:6], 16)
            a = int(cleaned[6:8], 16) if len(cleaned) == 8 else 255
        except ValueError as exc:
            raise PaddingError(f"Invalid hex color '{color}'.") from exc
        return (r, g, b, a)

    if isinstance(color, tuple) and len(color) in (3, 4):
        for ch in color:
            if isinstance(ch, bool) or not isinstance(ch, int) or not 0 <= ch <= 255:
                raise PaddingError("RGB color channels must be integers in [0, 255].")
        if len(color) == 3:
            return (color[0], color[1], color[2], 255)
        return (color[0], color[1], color[2], color[3])

    raise PaddingError("Border color must be a #RRGGBB hex string or RGB(A) tuple.")


def resolve_algorithm(mode: PaddingAlgorithm | str) -> PaddingAlgorithm:
    """Normalize a string or enum into a validated PaddingAlgorithm."""
    if isinstance(mode, PaddingAlgorithm):
        return mode
    if isinstance(mode, str):
        try:
            return PaddingAlgorithm(mode.lower().strip())
        except ValueError as exc:
            valid = ", ".join(m.value for m in PaddingAlgorithm)
            raise PaddingError(
                f"Unsupported padding algorithm '{mode}'. Choose from: {valid}."
            ) from exc
    raise PaddingError(f"Invalid algorithm type: {type(mode).__name__}.")


def _to_opencv_border_value(rgba: tuple[int, int, int, int], channels: int) -> list[int]:
    r, g, b, a = rgba
    if channels == 1:
        return [int(round(0.299 * r + 0.587 * g + 0.114 * b))]
    if channels == 3:
        return [b, g, r]
    if channels == 4:
        return [b, g, r, a]
    raise PaddingError(f"Unsupported channel count: {channels}.")


def apply_padding(
    image: np.ndarray,
    mode: PaddingAlgorithm | str = PaddingAlgorithm.CONSTANT,
    top: int = 0,
    bottom: int = 0,
    left: int = 0,
    right: int = 0,
    border_color: ColorInput = "#000000",
) -> ImageArray:
    """Apply genuine OpenCV cv2.copyMakeBorder padding without mutating the input."""
    _, _, channels = validate_image_array(image)
    algorithm = resolve_algorithm(mode)
    validate_padding_sides(top, bottom, left, right)
    rgba = parse_color_input(border_color) if algorithm == PaddingAlgorithm.CONSTANT else None

    if top == 0 and bottom == 0 and left == 0 and right == 0:
        return np.array(image, dtype=np.uint8, copy=True)

    cv_type = _CV_BORDER_MAP[algorithm]
    try:
        if algorithm == PaddingAlgorithm.CONSTANT:
            assert rgba is not None
            border_val = _to_opencv_border_value(rgba, channels)
            padded = cv2.copyMakeBorder(
                image, top, bottom, left, right, borderType=cv_type, value=border_val
            )
        else:
            padded = cv2.copyMakeBorder(
                image, top, bottom, left, right, borderType=cv_type
            )
    except cv2.error as exc:
        raise PaddingError(
            f"OpenCV failed to apply '{algorithm.value}' padding: {exc}"
        ) from exc

    return np.ascontiguousarray(padded, dtype=np.uint8)


def apply_all_four_algorithms(
    image: np.ndarray,
    top: int = 0,
    bottom: int = 0,
    left: int = 0,
    right: int = 0,
    border_color: ColorInput = "#000000",
) -> dict[PaddingAlgorithm, ImageArray]:
    """Generate all four OpenCV padding results simultaneously from one source image."""
    validate_image_array(image)
    validate_padding_sides(top, bottom, left, right)
    parse_color_input(border_color)

    return {
        algo: apply_padding(
            image,
            mode=algo,
            top=top,
            bottom=bottom,
            left=left,
            right=right,
            border_color=border_color,
        )
        for algo in PaddingAlgorithm
    }


def _map_border_coord(coord: int, length: int, algo: PaddingAlgorithm) -> int | None:
    """Map a padded 1D coordinate back to its OpenCV source index."""
    if algo == PaddingAlgorithm.CONSTANT:
        return None if (coord < 0 or coord >= length) else coord
    if 0 <= coord < length:
        return coord
    if length == 1:
        return 0

    if algo == PaddingAlgorithm.REPLICATE:
        return 0 if coord < 0 else length - 1

    if algo == PaddingAlgorithm.REFLECT:
        # cv2.BORDER_REFLECT: ... 2 1 0 | 0 1 2 ... N-1 | N-1 N-2 ...
        period = 2 * length
        idx = coord % period
        return idx if idx < length else (period - 1 - idx)

    # cv2.BORDER_REFLECT_101: ... 2 1 | 0 1 2 ... N-1 | N-2 N-3 ...
    period = 2 * length - 2
    idx = coord % period
    return idx if idx < length else (period - idx)


def _classify_region(
    x: int, y: int, left: int, top: int, orig_w: int, orig_h: int
) -> tuple[bool, str]:
    in_x = left <= x < left + orig_w
    in_y = top <= y < top + orig_h
    if in_x and in_y:
        return False, "original"
    if not in_x and not in_y:
        return True, "corner"
    if y < top:
        return True, "top"
    if y >= top + orig_h:
        return True, "bottom"
    if x < left:
        return True, "left"
    return True, "right"


def _pixel_to_rgb_values_and_hex(pixel: np.ndarray | np.uint8, channels: int) -> tuple[list[int], str]:
    if channels == 1:
        val = int(pixel[0]) if isinstance(pixel, np.ndarray) else int(pixel)
        return [val], f"#{val:02x}{val:02x}{val:02x}"
    b, g, r = int(pixel[0]), int(pixel[1]), int(pixel[2])
    if channels == 4:
        a = int(pixel[3])
        return [r, g, b, a], f"#{r:02x}{g:02x}{b:02x}"
    return [r, g, b], f"#{r:02x}{g:02x}{b:02x}"


def extract_pixel_grid(
    image: np.ndarray,
    mode: PaddingAlgorithm | str = PaddingAlgorithm.REFLECT_101,
    top: int = 8,
    bottom: int = 8,
    left: int = 8,
    right: int = 8,
    border_color: ColorInput = "#000000",
    start_x: int | None = None,
    start_y: int | None = None,
    grid_size: int = 11,
) -> PixelGridResult:
    """Slice a magnified pixel grid from an actually padded image with origin tags."""
    orig_h, orig_w, channels = validate_image_array(image)
    algo = resolve_algorithm(mode)
    validate_padding_sides(top, bottom, left, right)

    if isinstance(grid_size, bool) or not isinstance(grid_size, int) or not 3 <= grid_size <= 21:
        raise PaddingError("grid_size must be an integer between 3 and 21.")

    padded = apply_padding(
        image,
        mode=algo,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
    )
    pad_h, pad_w, _ = validate_image_array(padded)

    # Default window straddles the top-left boundary so original and padded pixels appear side-by-side.
    default_x = max(0, left - (grid_size // 2))
    default_y = max(0, top - (grid_size // 2))
    sx = default_x if start_x is None else int(start_x)
    sy = default_y if start_y is None else int(start_y)

    sx = max(0, min(sx, max(0, pad_w - 1)))
    sy = max(0, min(sy, max(0, pad_h - 1)))
    end_x = min(pad_w, sx + grid_size)
    end_y = min(pad_h, sy + grid_size)

    cells: list[list[PixelCell]] = []
    for y in range(sy, end_y):
        row_cells: list[PixelCell] = []
        for x in range(sx, end_x):
            is_padded, region = _classify_region(x, y, left, top, orig_w, orig_h)
            src_x = _map_border_coord(x - left, orig_w, algo)
            src_y = _map_border_coord(y - top, orig_h, algo)
            if src_x is None or src_y is None:
                src_x, src_y = None, None

            raw_px = padded[y, x] if padded.ndim == 3 else padded[y, x]
            values, hex_code = _pixel_to_rgb_values_and_hex(raw_px, channels)
            row_cells.append(
                PixelCell(
                    x=x,
                    y=y,
                    is_padded=is_padded,
                    region=region,
                    values=values,
                    hex=hex_code,
                    source_x=src_x,
                    source_y=src_y,
                )
            )
        cells.append(row_cells)

    return PixelGridResult(
        algorithm=algo,
        start_x=sx,
        start_y=sy,
        grid_width=end_x - sx,
        grid_height=end_y - sy,
        padded_width=pad_w,
        padded_height=pad_h,
        original_width=orig_w,
        original_height=orig_h,
        channels=channels,
        is_grayscale=(channels == 1),
        padding=(top, bottom, left, right),
        explanation=ALGORITHM_DESCRIPTIONS[algo],
        cells=cells,
    )
