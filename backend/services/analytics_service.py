"""Image and padding analytics computation from real pixel arrays."""

from dataclasses import dataclass

import cv2
import numpy as np

from services.padding_service import PaddingAlgorithm
from utils.image_validation import validate_image_array


@dataclass(frozen=True, slots=True)
class HistogramBucket:
    """One histogram bin summarizing pixel intensity distribution."""

    bin_label: str
    original_pct: float
    processed_pct: float


@dataclass(frozen=True, slots=True)
class ImageAnalyticsResult:
    """Exact quantitative analytics comparing original and processed images."""

    original_width: int
    original_height: int
    processed_width: int
    processed_height: int
    original_pixel_count: int
    processed_pixel_count: int
    added_pixel_count: int
    added_pixel_percentage: float
    padding_top: int
    padding_bottom: int
    padding_left: int
    padding_right: int
    original_file_size_bytes: int
    processed_file_size_bytes: int
    file_size_delta_bytes: int
    selected_algorithm: PaddingAlgorithm
    channels: int
    color_space: str
    mean_rgb: tuple[int, int, int]
    mean_hex: str
    brightness: float
    edge_average_rgb: tuple[int, int, int]
    edge_average_hex: str
    histogram: list[HistogramBucket]


def _rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    r, g, b = (max(0, min(255, int(c))) for c in rgb)
    return f"#{r:02x}{g:02x}{b:02x}"


def _to_rgb_and_gray(image: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    _, _, channels = validate_image_array(image)
    if image.ndim == 2:
        rgb = cv2.cvtColor(image, cv2.COLOR_GRAY2RGB)
        return rgb, image
    if channels == 1:
        gray = image[:, :, 0]
        return cv2.cvtColor(gray, cv2.COLOR_GRAY2RGB), gray
    if channels == 4:
        rgb = cv2.cvtColor(image, cv2.COLOR_BGRA2RGB)
        gray = cv2.cvtColor(image, cv2.COLOR_BGRA2GRAY)
        return rgb, gray
    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    return rgb, gray


def compute_image_analytics(
    original: np.ndarray,
    processed: np.ndarray,
    padding: tuple[int, int, int, int],
    algorithm: PaddingAlgorithm,
    original_size_bytes: int,
    processed_size_bytes: int,
) -> ImageAnalyticsResult:
    """Calculate dimensions, pixel deltas, file-size deltas, and intensity histograms."""
    orig_h, orig_w, channels = validate_image_array(original)
    proc_h, proc_w, _ = validate_image_array(processed)

    orig_pixels = orig_w * orig_h
    proc_pixels = proc_w * proc_h
    added_pixels = proc_pixels - orig_pixels
    added_pct = round((added_pixels / orig_pixels) * 100.0, 2) if orig_pixels > 0 else 0.0

    orig_rgb, orig_gray = _to_rgb_and_gray(original)
    _, proc_gray = _to_rgb_and_gray(processed)

    mean_vals = orig_rgb.reshape(-1, 3).mean(axis=0)
    mean_rgb = (
        int(round(float(mean_vals[0]))),
        int(round(float(mean_vals[1]))),
        int(round(float(mean_vals[2]))),
    )
    brightness = round(
        float(0.299 * mean_vals[0] + 0.587 * mean_vals[1] + 0.114 * mean_vals[2]),
        2,
    )

    top_row = orig_rgb[0, :, :].reshape(-1, 3)
    bot_row = orig_rgb[-1, :, :].reshape(-1, 3)
    left_col = orig_rgb[:, 0, :].reshape(-1, 3)
    right_col = orig_rgb[:, -1, :].reshape(-1, 3)
    edge_mean = np.concatenate([top_row, bot_row, left_col, right_col], axis=0).mean(axis=0)
    edge_rgb = (
        int(round(float(edge_mean[0]))),
        int(round(float(edge_mean[1]))),
        int(round(float(edge_mean[2]))),
    )

    orig_hist, _ = np.histogram(orig_gray.ravel(), bins=16, range=(0, 256))
    proc_hist, _ = np.histogram(proc_gray.ravel(), bins=16, range=(0, 256))
    orig_total = float(orig_hist.sum()) or 1.0
    proc_total = float(proc_hist.sum()) or 1.0

    histogram = [
        HistogramBucket(
            bin_label=f"{i * 16}-{i * 16 + 15}",
            original_pct=round(float(orig_hist[i]) / orig_total * 100.0, 2),
            processed_pct=round(float(proc_hist[i]) / proc_total * 100.0, 2),
        )
        for i in range(16)
    ]

    color_space = "Grayscale" if channels == 1 else ("RGBA" if channels == 4 else "RGB")
    top, bottom, left, right = padding

    return ImageAnalyticsResult(
        original_width=orig_w,
        original_height=orig_h,
        processed_width=proc_w,
        processed_height=proc_h,
        original_pixel_count=orig_pixels,
        processed_pixel_count=proc_pixels,
        added_pixel_count=added_pixels,
        added_pixel_percentage=added_pct,
        padding_top=top,
        padding_bottom=bottom,
        padding_left=left,
        padding_right=right,
        original_file_size_bytes=original_size_bytes,
        processed_file_size_bytes=processed_size_bytes,
        file_size_delta_bytes=processed_size_bytes - original_size_bytes,
        selected_algorithm=algorithm,
        channels=channels,
        color_space=color_space,
        mean_rgb=mean_rgb,
        mean_hex=_rgb_to_hex(mean_rgb),
        brightness=brightness,
        edge_average_rgb=edge_rgb,
        edge_average_hex=_rgb_to_hex(edge_rgb),
        histogram=histogram,
    )
