"""End-to-end FastAPI route tests for images, padding, analytics, and reports."""

import io
import zipfile

import numpy as np
from fastapi.testclient import TestClient

from main import app
from utils.image_conversion import decode_image_bytes, encode_image_bytes

client = TestClient(app)


def _sample_png(width: int = 32, height: int = 24) -> bytes:
    img = np.zeros((height, width, 3), dtype=np.uint8)
    img[:, :] = (40, 100, 200)
    img[:4, :4] = (255, 255, 255)
    return encode_image_bytes(img, "png")


def test_health_and_samples_routes() -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    samples = client.get("/api/images/samples")
    assert samples.status_code == 200
    sample_list = samples.json()["samples"]
    assert len(sample_list) == 4

    sample_dl = client.get(f"/api/images/samples/{sample_list[0]['id']}")
    assert sample_dl.status_code == 200
    assert sample_dl.headers["content-type"] == "image/png"


def test_inspect_apply_compare_and_pixel_routes() -> None:
    png = _sample_png(32, 24)

    inspect_resp = client.post(
        "/api/images/inspect",
        files={"file": ("demo.png", png, "image/png")},
    )
    assert inspect_resp.status_code == 200
    assert inspect_resp.json()["width"] == 32
    assert inspect_resp.json()["height"] == 24

    apply_resp = client.post(
        "/api/padding/apply",
        files={"file": ("demo.png", png, "image/png")},
        data={"mode": "reflect_101", "top": "10", "bottom": "6", "left": "8", "right": "4"},
    )
    assert apply_resp.status_code == 200
    assert apply_resp.headers["x-output-width"] == "44"
    assert apply_resp.headers["x-output-height"] == "40"

    compare_resp = client.post(
        "/api/padding/compare",
        files={"file": ("demo.png", png, "image/png")},
        data={"top": "8", "bottom": "8", "left": "8", "right": "8", "border_color": "#2563eb"},
    )
    assert compare_resp.status_code == 200
    comp_data = compare_resp.json()
    assert len(comp_data["results"]) == 4
    assert {r["algorithm"] for r in comp_data["results"]} == {
        "constant",
        "replicate",
        "reflect",
        "reflect_101",
    }

    pixels_resp = client.post(
        "/api/padding/pixels",
        files={"file": ("demo.png", png, "image/png")},
        data={"mode": "reflect", "top": "4", "bottom": "4", "left": "4", "right": "4", "grid_size": "9"},
    )
    assert pixels_resp.status_code == 200
    pix = pixels_resp.json()
    assert pix["grid_width"] == 9
    assert pix["grid_height"] == 9
    assert len(pix["cells"]) == 9


def test_preprocess_analytics_and_recommend_routes() -> None:
    png = _sample_png(40, 20)

    inspect_resp = client.post(
        "/api/images/inspect",
        files={"file": ("demo.png", png, "image/png")},
    )
    assert inspect_resp.status_code == 200
    image_id = inspect_resp.json()["image_id"]
    assert isinstance(image_id, str) and len(image_id) > 0

    prep_resp = client.post(
        "/api/padding/preprocess",
        data={
            "image_id": image_id,
            "target_width": "224",
            "target_height": "224",
            "mode": "constant",
            "border_color": "#808080",
            "try_frequency": "true",
        },
    )
    assert prep_resp.status_code == 200
    prep_data = prep_resp.json()
    assert (prep_data["target_width"], prep_data["target_height"]) == (224, 224)
    assert (prep_data["resized_width"], prep_data["resized_height"]) == (224, 112)
    assert prep_data["processing_ms"] >= 0
    assert prep_data["frequency_hz"] > 0
    freq = prep_data["frequency_analysis"]
    assert freq is not None
    assert freq["spectrum_url"].startswith("data:image/png;base64,")

    analytics_resp = client.post(
        "/api/analytics/analyze",
        files={"file": ("demo.png", png, "image/png")},
        data={"mode": "constant", "top": "10", "bottom": "10", "left": "10", "right": "10"},
    )
    assert analytics_resp.status_code == 200
    assert analytics_resp.json()["added_pixel_count"] == (60 * 40) - (40 * 20)

    rec_resp = client.post(
        "/api/analytics/recommend",
        files={"file": ("demo.png", png, "image/png")},
        data={"task": "object_detection"},
    )
    assert rec_resp.status_code == 200
    assert rec_resp.json()["recommended_algorithm"] == "constant"


def test_zip_and_pdf_report_routes() -> None:
    png = _sample_png(48, 36)

    zip_resp = client.post(
        "/api/reports/zip",
        files={"file": ("report_img.png", png, "image/png")},
        data={"top": "12", "bottom": "12", "left": "12", "right": "12", "border_color": "#1e3a8a"},
    )
    assert zip_resp.status_code == 200
    assert zip_resp.headers["content-type"] == "application/zip"

    with zipfile.ZipFile(io.BytesIO(zip_resp.content)) as zf:
        names = set(zf.namelist())
        assert "report_img_original.png" in names
        assert "report_img_constant.png" in names
        assert "report_img_replicate.png" in names
        assert "report_img_reflect.png" in names
        assert "report_img_reflect_101.png" in names
        decoded, meta = decode_image_bytes(zf.read("report_img_constant.png"))
        assert (meta.width, meta.height) == (72, 60)
        assert decoded.shape == (60, 72, 3)

    pdf_resp = client.post(
        "/api/reports/pdf",
        files={"file": ("report_img.png", png, "image/png")},
        data={"top": "12", "bottom": "12", "left": "12", "right": "12", "border_color": "#1e3a8a"},
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF-")
    assert len(pdf_resp.content) > 5000
