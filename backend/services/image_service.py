"""Image inspection and built-in sample generation service."""

from dataclasses import dataclass

import cv2
import numpy as np

from utils.image_conversion import encode_image_bytes
from utils.image_validation import ImageArray, ImageValidationError


@dataclass(frozen=True, slots=True)
class SampleDescriptor:
    """Metadata for a built-in CV sample image."""

    id: str
    name: str
    description: str
    filename: str
    color_space: str


BUILTIN_SAMPLES: tuple[SampleDescriptor, ...] = (
    SampleDescriptor(
        id="color_grid",
        name="Geometric Spectrum Grid",
        description="Crisp color blocks and diagonal gradients ideal for comparing Reflect vs Reflect 101 vs Replicate borders.",
        filename="sample_color_grid.png",
        color_space="RGB",
    ),
    SampleDescriptor(
        id="portrait_scene",
        name="Portrait Landscape (3:4)",
        description="Vertical mountain and sunset scene suited for aspect-ratio-preserving 224x224 or 512x512 preprocessing.",
        filename="sample_portrait_scene.png",
        color_space="RGB",
    ),
    SampleDescriptor(
        id="grayscale_calibration",
        name="Grayscale Calibration Target",
        description="True 1-channel grayscale gradient and step-wedge target for testing grayscale pixel intensity behavior.",
        filename="sample_grayscale_target.png",
        color_space="Grayscale",
    ),
    SampleDescriptor(
        id="object_scene",
        name="Wide Object Scene (16:9)",
        description="Wide synthetic scene with distinct foreground targets ideal for YOLO-style letterbox padding.",
        filename="sample_object_scene.png",
        color_space="RGB",
    ),
)


def list_sample_descriptors() -> list[SampleDescriptor]:
    """Return all available built-in sample image descriptors."""
    return list(BUILTIN_SAMPLES)


def generate_sample_array(sample_id: str) -> tuple[ImageArray, SampleDescriptor]:
    """Generate a deterministic OpenCV sample image array by sample ID."""
    descriptor = next((s for s in BUILTIN_SAMPLES if s.id == sample_id), None)
    if descriptor is None:
        valid = ", ".join(s.id for s in BUILTIN_SAMPLES)
        raise ImageValidationError(
            f"Unknown sample_id '{sample_id}'. Available samples: {valid}."
        )

    if sample_id == "color_grid":
        img = np.zeros((240, 320, 3), dtype=np.uint8)
        # Smooth horizontal/vertical color gradient background
        xs = np.linspace(40, 235, 320, dtype=np.uint8)[None, :]
        ys = np.linspace(30, 210, 240, dtype=np.uint8)[:, None]
        img[:, :, 0] = np.broadcast_to(255 - xs, (240, 320))
        img[:, :, 1] = np.broadcast_to(ys, (240, 320))
        img[:, :, 2] = np.broadcast_to(xs, (240, 320))
        # Sharp border-touching stripes and shapes to make reflection visible
        cv2.rectangle(img, (0, 0), (55, 55), (245, 190, 40), -1)
        cv2.rectangle(img, (265, 0), (319, 55), (60, 80, 240), -1)
        cv2.circle(img, (160, 120), 58, (255, 255, 255), 5, lineType=cv2.LINE_AA)
        cv2.circle(img, (160, 120), 34, (30, 41, 59), -1, lineType=cv2.LINE_AA)
        return np.ascontiguousarray(img), descriptor

    if sample_id == "portrait_scene":
        img = np.zeros((320, 240, 3), dtype=np.uint8)
        for row in range(210):
            t = row / 209.0
            # BGR sunset sky gradient
            b = int(210 - 110 * t)
            g = int(145 - 35 * t)
            r = int(85 + 150 * t)
            img[row, :] = (b, g, r)
        cv2.circle(img, (165, 95), 32, (120, 225, 255), -1, lineType=cv2.LINE_AA)
        pts_back = np.array([[0, 215], [70, 145], [155, 215]], np.int32)
        pts_front = np.array([[95, 220], [185, 130], [240, 220]], np.int32)
        cv2.fillPoly(img, [pts_back], (115, 85, 70), lineType=cv2.LINE_AA)
        cv2.fillPoly(img, [pts_front], (80, 58, 48), lineType=cv2.LINE_AA)
        cv2.rectangle(img, (0, 210), (239, 319), (75, 125, 65), -1)
        return np.ascontiguousarray(img), descriptor

    if sample_id == "grayscale_calibration":
        img = np.zeros((200, 260), dtype=np.uint8)
        ramp = np.linspace(20, 240, 260, dtype=np.uint8)[None, :]
        img[:, :] = np.broadcast_to(ramp, (200, 260))
        # High-contrast step bands near edges
        img[0:24, 0:60] = 30
        img[0:24, 200:260] = 230
        cv2.rectangle(img, (75, 55), (185, 145), 180, 3)
        cv2.circle(img, (130, 100), 28, 45, -1, lineType=cv2.LINE_AA)
        return np.ascontiguousarray(img), descriptor

    # object_scene (16:9)
    img = np.full((180, 320, 3), (242, 238, 232), dtype=np.uint8)
    cv2.rectangle(img, (0, 128), (319, 179), (210, 205, 198), -1)
    # Distinct foreground objects
    cv2.rectangle(img, (28, 62), (96, 148), (225, 110, 55), -1)
    cv2.rectangle(img, (28, 62), (96, 148), (150, 60, 20), 2)
    cv2.circle(img, (175, 98), 42, (85, 155, 245), -1, lineType=cv2.LINE_AA)
    cv2.rectangle(img, (235, 45), (295, 142), (165, 95, 195), -1)
    return np.ascontiguousarray(img), descriptor


def generate_sample_bytes(sample_id: str) -> tuple[bytes, SampleDescriptor]:
    """Generate PNG bytes for a built-in sample image."""
    arr, descriptor = generate_sample_array(sample_id)
    return encode_image_bytes(arr, output_format="png"), descriptor
