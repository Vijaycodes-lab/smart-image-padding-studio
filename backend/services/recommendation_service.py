"""Transparent rule-based Smart Padding Assistant recommendation engine."""

from dataclasses import dataclass
from enum import Enum

from services.padding_service import PaddingAlgorithm
from utils.image_validation import ImageValidationError


class VisionTask(str, Enum):
    """Supported downstream computer vision applications."""

    CLASSIFICATION = "classification"
    OBJECT_DETECTION = "object_detection"
    SEGMENTATION = "segmentation"
    FILTERING = "filtering"
    GENERAL = "general"


@dataclass(frozen=True, slots=True)
class AlternativeOption:
    """Alternative padding strategy with trade-off explanation."""

    algorithm: PaddingAlgorithm
    label: str
    reason: str


@dataclass(frozen=True, slots=True)
class PaddingRecommendation:
    """Structured recommendation returned by the rule-based assistant."""

    task: VisionTask
    recommended_algorithm: PaddingAlgorithm
    recommended_color: str
    suggested_padding: tuple[int, int, int, int]
    suggested_target_size: tuple[int, int] | None
    aspect_ratio: float
    reasoning: str
    rules_evaluated: list[str]
    alternatives: list[AlternativeOption]
    engine_note: str


def recommend_padding(
    width: int,
    height: int,
    channels: int,
    task: VisionTask | str = VisionTask.GENERAL,
) -> PaddingRecommendation:
    """Analyze image geometry and CV task to recommend a padding strategy."""
    if width < 1 or height < 1:
        raise ImageValidationError("Image width and height must be positive.")
    if channels not in (1, 3, 4):
        raise ImageValidationError("Image channels must be 1, 3, or 4.")

    try:
        resolved_task = task if isinstance(task, VisionTask) else VisionTask(task.lower().strip())
    except ValueError as exc:
        valid = ", ".join(t.value for t in VisionTask)
        raise ImageValidationError(
            f"Unsupported CV task '{task}'. Choose from: {valid}."
        ) from exc

    ratio = round(width / height, 3)
    is_square = 0.9 <= ratio <= 1.1
    is_extreme_aspect = ratio > 1.6 or ratio < 0.625
    is_gray = channels == 1

    rules: list[str] = [
        f"Measured image geometry: {width}x{height}px (aspect ratio {ratio}:1, channels={channels}).",
        f"Selected downstream task: {resolved_task.value}.",
    ]

    if resolved_task == VisionTask.OBJECT_DETECTION:
        rules.append(
            "Object detection rule: avoid Reflect/Replicate borders because mirrored objects near edges can trigger false-positive bounding boxes."
        )
        rules.append(
            "Letterbox rule: Constant neutral gray (#727272 / #808080) minimizes activation spikes in CNN/YOLO backbones."
        )
        # Suggest minimal square padding if non-square, otherwise 32px stride padding.
        if not is_square:
            target_dim = max(width, height)
            pad_w = max(0, target_dim - width)
            pad_h = max(0, target_dim - height)
            suggested = (pad_h // 2, pad_h - pad_h // 2, pad_w // 2, pad_w - pad_w // 2)
        else:
            suggested = (32, 32, 32, 32)
        return PaddingRecommendation(
            task=resolved_task,
            recommended_algorithm=PaddingAlgorithm.CONSTANT,
            recommended_color="#727272" if not is_gray else "#808080",
            suggested_padding=suggested,
            suggested_target_size=(640, 640),
            aspect_ratio=ratio,
            reasoning=(
                f"For object detection on a {width}x{height} image (ratio {ratio}:1), "
                "Constant neutral-gray padding (letterboxing) preserves exact object shapes "
                "without inventing duplicate textures or fake objects at the border."
            ),
            rules_evaluated=rules,
            alternatives=[
                AlternativeOption(
                    algorithm=PaddingAlgorithm.REPLICATE,
                    label="Replicate Padding",
                    reason="Can extend clean backgrounds, though streaked edges may still bias anchor boxes.",
                ),
            ],
            engine_note="Transparent rule-based heuristic engine (no ML model trained; interface ready for future ML integration).",
        )

    if resolved_task == VisionTask.FILTERING:
        rules.append(
            "Spatial filtering rule: Reflect 101 avoids duplicating the outermost pixel, preventing double-edge artifacts during Gaussian/Sobel/Laplacian convolution."
        )
        return PaddingRecommendation(
            task=resolved_task,
            recommended_algorithm=PaddingAlgorithm.REFLECT_101,
            recommended_color="#000000",
            suggested_padding=(16, 16, 16, 16),
            suggested_target_size=None,
            aspect_ratio=ratio,
            reasoning=(
                f"For spatial filtering and kernel convolution on this {width}x{height} "
                f"{'grayscale' if is_gray else 'color'} image, Reflect 101 smoothly mirrors "
                "intensity gradients without repeating the boundary pixel, reducing ringing and edge darkening."
            ),
            rules_evaluated=rules,
            alternatives=[
                AlternativeOption(
                    algorithm=PaddingAlgorithm.REFLECT,
                    label="Reflect Padding",
                    reason="Similar mirror behavior, though repeating the edge pixel slightly alters 1st-derivative filters.",
                ),
                AlternativeOption(
                    algorithm=PaddingAlgorithm.REPLICATE,
                    label="Replicate Padding",
                    reason="Useful when smoothing flat backgrounds without introducing mirrored foreground objects.",
                ),
            ],
            engine_note="Transparent rule-based heuristic engine (no ML model trained; interface ready for future ML integration).",
        )

    if resolved_task == VisionTask.SEGMENTATION:
        rules.append(
            "Segmentation rule: Reflect 101 preserves continuous boundary textures for U-Net/encoder-decoder receptive fields without sharp synthetic borders."
        )
        if is_extreme_aspect:
            rules.append(
                "Extreme aspect ratio detected: square padding prevents excessive cropping/distortion."
            )
        return PaddingRecommendation(
            task=resolved_task,
            recommended_algorithm=PaddingAlgorithm.REFLECT_101,
            recommended_color="#000000",
            suggested_padding=(32, 32, 32, 32),
            suggested_target_size=(512, 512),
            aspect_ratio=ratio,
            reasoning=(
                f"For pixel-wise segmentation ({width}x{height}), Reflect 101 provides continuous "
                "local texture around edges so convolutional receptive fields do not misclassify sharp black borders."
            ),
            rules_evaluated=rules,
            alternatives=[
                AlternativeOption(
                    algorithm=PaddingAlgorithm.CONSTANT,
                    label="Constant Padding",
                    reason="Preferred if your segmentation mask explicitly assigns a 'void/ignore' border label.",
                ),
                AlternativeOption(
                    algorithm=PaddingAlgorithm.REPLICATE,
                    label="Replicate Padding",
                    reason="Extends edge classes uniformly outward when mirroring nearby objects is undesirable.",
                ),
            ],
            engine_note="Transparent rule-based heuristic engine (no ML model trained; interface ready for future ML integration).",
        )

    if resolved_task == VisionTask.CLASSIFICATION:
        if is_extreme_aspect:
            rules.append(
                f"Aspect ratio ({ratio}:1) is far from square: Constant padding preserves subject proportions before resizing to 224x224."
            )
            algo = PaddingAlgorithm.CONSTANT
            reason = (
                f"Because this {width}x{height} image has a non-square aspect ratio ({ratio}:1), "
                "Constant padding into a square frame prevents stretching objects when feeding a 224x224 classifier."
            )
        else:
            rules.append(
                f"Near-square aspect ratio ({ratio}:1): Reflect 101 adds seamless context without harsh black borders."
            )
            algo = PaddingAlgorithm.REFLECT_101
            reason = (
                f"With a balanced {ratio}:1 aspect ratio, Reflect 101 provides natural boundary "
                "continuation for standard 224x224 CNN/ViT classification inputs."
            )

        return PaddingRecommendation(
            task=resolved_task,
            recommended_algorithm=algo,
            recommended_color="#000000" if algo == PaddingAlgorithm.CONSTANT else "#1e293b",
            suggested_padding=(24, 24, 24, 24),
            suggested_target_size=(224, 224),
            aspect_ratio=ratio,
            reasoning=reason,
            rules_evaluated=rules,
            alternatives=[
                AlternativeOption(
                    algorithm=PaddingAlgorithm.REPLICATE,
                    label="Replicate Padding",
                    reason="Extends sky or studio backgrounds cleanly when objects do not touch image edges.",
                ),
                AlternativeOption(
                    algorithm=PaddingAlgorithm.CONSTANT,
                    label="Constant Padding",
                    reason="Deterministic, reproducible border value aligned with dataset mean normalization.",
                ),
            ],
            engine_note="Transparent rule-based heuristic engine (no ML model trained; interface ready for future ML integration).",
        )

    # General image preprocessing
    rules.append(
        "General preprocessing rule: Replicate or Constant provides clean framing depending on whether continuity or explicit borders are desired."
    )
    return PaddingRecommendation(
        task=resolved_task,
        recommended_algorithm=PaddingAlgorithm.REPLICATE if is_extreme_aspect else PaddingAlgorithm.CONSTANT,
        recommended_color="#0f172a",
        suggested_padding=(32, 32, 32, 32),
        suggested_target_size=(512, 512),
        aspect_ratio=ratio,
        reasoning=(
            f"For general preprocessing on {width}x{height}px, "
            + (
                "Replicate padding smoothly extends edge tones across wide margins."
                if is_extreme_aspect
                else "Constant padding creates a clean, predictable canvas border without altering texture statistics."
            )
        ),
        rules_evaluated=rules,
        alternatives=[
            AlternativeOption(
                algorithm=PaddingAlgorithm.REFLECT_101,
                label="Reflect 101",
                reason="Seamless natural continuation for photographic edges.",
            ),
            AlternativeOption(
                algorithm=PaddingAlgorithm.REFLECT,
                label="Reflect",
                reason="Symmetrical mirroring including boundary pixels.",
            ),
        ],
        engine_note="Transparent rule-based heuristic engine (no ML model trained; interface ready for future ML integration).",
    )
