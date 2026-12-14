"""Fixed-size image resizing and aspect-ratio-preserving padding preprocessing."""

from dataclasses import dataclass

import cv2
import numpy as np

from services.padding_service import ColorInput, PaddingAlgorithm, apply_padding
from utils.image_validation import ImageArray, ImageValidationError, validate_image_array


@dataclass(frozen=True, slots=True)
class PreprocessingResult:
    """Output of fixed-size image preprocessing."""

    image: ImageArray
    original_width: int
    original_height: int
    resized_width: int
    resized_height: int
    target_width: int
    target_height: int
    scale_ratio: float
    padding_top: int
    padding_bottom: int
    padding_left: int
    padding_right: int
    preserve_aspect_ratio: bool
    algorithm: PaddingAlgorithm


@dataclass(frozen=True, slots=True)
class FrequencyAnalysis:
    """2D FFT spectral energy distribution and log-magnitude spectrum image."""

    spectrum_image: ImageArray
    low_freq_pct: float
    mid_freq_pct: float
    high_freq_pct: float
    dominant_period_px: float | None


def compute_frequency_analysis(image: np.ndarray) -> FrequencyAnalysis:
    """Compute a fast 2D FFT magnitude spectrum and frequency band energy ratios."""
    h, w, channels = validate_image_array(image)
    if channels == 1:
        gray = image if image.ndim == 2 else image[:, :, 0]
    elif channels == 3:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    else:
        gray = cv2.cvtColor(image, cv2.COLOR_BGRA2GRAY)

    # Cap FFT input to 256x256 so spectral computation stays ~1-2 ms regardless of resolution.
    fft_size = 256
    if h > fft_size or w > fft_size:
        gray_fft = cv2.resize(gray, (fft_size, fft_size), interpolation=cv2.INTER_AREA)
    else:
        gray_fft = gray

    fh, fw = gray_fft.shape
    centered = gray_fft.astype(np.float32) - float(np.mean(gray_fft))
    fshift = np.fft.fftshift(np.fft.fft2(centered))
    magnitude = np.abs(fshift)
    power = magnitude * magnitude
    total_power = float(np.sum(power)) or 1.0

    yy, xx = np.ogrid[:fh, :fw]
    cy, cx = fh / 2.0, fw / 2.0
    max_r = max(1.0, float(np.hypot(cy, cx)))
    radius_norm = np.hypot(yy - cy, xx - cx) / max_r

    low_mask = radius_norm <= 0.18
    mid_mask = (radius_norm > 0.18) & (radius_norm <= 0.50)
    low_pct = round(float(np.sum(power[low_mask])) / total_power * 100.0, 2)
    mid_pct = round(float(np.sum(power[mid_mask])) / total_power * 100.0, 2)
    high_pct = round(max(0.0, 100.0 - low_pct - mid_pct), 2)

    # Find dominant non-DC spatial period in pixels.
    mag_no_dc = magnitude.copy()
    y0, y1 = max(0, int(cy) - 1), min(fh, int(cy) + 2)
    x0, x1 = max(0, int(cx) - 1), min(fw, int(cx) + 2)
    mag_no_dc[y0:y1, x0:x1] = 0.0
    peak_idx = np.unravel_index(int(np.argmax(mag_no_dc)), mag_no_dc.shape)
    peak_dist = float(np.hypot(peak_idx[0] - cy, peak_idx[1] - cx))
    dominant_period = round(max(fh, fw) / peak_dist, 2) if peak_dist > 0.5 else None

    log_mag = np.log1p(magnitude)
    norm_mag = cv2.normalize(log_mag, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
    spectrum_bgr = cv2.applyColorMap(norm_mag, cv2.COLORMAP_INFERNO)

    return FrequencyAnalysis(
        spectrum_image=np.ascontiguousarray(spectrum_bgr, dtype=np.uint8),
        low_freq_pct=low_pct,
        mid_freq_pct=mid_pct,
        high_freq_pct=high_pct,
        dominant_period_px=dominant_period,
    )


def _fast_resize(image: np.ndarray, target_w: int, target_h: int) -> np.ndarray:
    """Downscale large images rapidly using 2x pyramid steps before final interpolation."""
    curr = image
    curr_h, curr_w = curr.shape[:2]
    while curr_w >= target_w * 2 and curr_h >= target_h * 2 and min(curr_w, curr_h) >= 4:
        curr = cv2.pyrDown(curr)
        curr_h, curr_w = curr.shape[:2]
    interp = cv2.INTER_LINEAR
    return cv2.resize(curr, (target_w, target_h), interpolation=interp)


def preprocess_to_fixed_size(
    image: np.ndarray,
    target_width: int,
    target_height: int,
    mode: PaddingAlgorithm | str = PaddingAlgorithm.CONSTANT,
    border_color: ColorInput = "#808080",
    preserve_aspect_ratio: bool = True,
) -> PreprocessingResult:
    """Resize and pad an image to exact (target_width, target_height) dimensions."""
    orig_h, orig_w, _ = validate_image_array(image)

    for dim_name, val in (("target_width", target_width), ("target_height", target_height)):
        if isinstance(val, bool) or not isinstance(val, int) or not 16 <= val <= 4096:
            raise ImageValidationError(
                f"{dim_name} must be an integer between 16 and 4096."
            )

    if not preserve_aspect_ratio:
        resized = _fast_resize(image, target_width, target_height)
        algo = PaddingAlgorithm.CONSTANT if isinstance(mode, str) and mode not in {m.value for m in PaddingAlgorithm} else (
            mode if isinstance(mode, PaddingAlgorithm) else PaddingAlgorithm(mode.lower().strip())
        )
        return PreprocessingResult(
            image=np.ascontiguousarray(resized, dtype=np.uint8),
            original_width=orig_w,
            original_height=orig_h,
            resized_width=target_width,
            resized_height=target_height,
            target_width=target_width,
            target_height=target_height,
            scale_ratio=round(min(target_width / orig_w, target_height / orig_h), 4),
            padding_top=0,
            padding_bottom=0,
            padding_left=0,
            padding_right=0,
            preserve_aspect_ratio=False,
            algorithm=algo,
        )

    scale = min(target_width / orig_w, target_height / orig_h)
    resized_w = max(1, min(target_width, int(round(orig_w * scale))))
    resized_h = max(1, min(target_height, int(round(orig_h * scale))))

    resized = _fast_resize(image, resized_w, resized_h)

    pad_w = target_width - resized_w
    pad_h = target_height - resized_h
    left = pad_w // 2
    right = pad_w - left
    top = pad_h // 2
    bottom = pad_h - top

    padded = apply_padding(
        resized,
        mode=mode,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
    )

    out_h, out_w, _ = validate_image_array(padded)
    if out_w != target_width or out_h != target_height:
        raise ImageValidationError(
            f"Preprocessed dimensions ({out_w}x{out_h}) failed to match target ({target_width}x{target_height})."
        )

    resolved_algo = mode if isinstance(mode, PaddingAlgorithm) else PaddingAlgorithm(mode.lower().strip())
    return PreprocessingResult(
        image=padded,
        original_width=orig_w,
        original_height=orig_h,
        resized_width=resized_w,
        resized_height=resized_h,
        target_width=target_width,
        target_height=target_height,
        scale_ratio=round(scale, 4),
        padding_top=top,
        padding_bottom=bottom,
        padding_left=left,
        padding_right=right,
        preserve_aspect_ratio=True,
        algorithm=resolved_algo,
    )
