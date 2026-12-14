"""In-memory ZIP archive and ReportLab PDF comparison report generator."""

import io
import zipfile
from datetime import datetime, timezone

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image as RLImage,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from services.analytics_service import compute_image_analytics
from services.padding_service import (
    ALGORITHM_DESCRIPTIONS,
    PaddingAlgorithm,
    apply_all_four_algorithms,
    extract_pixel_grid,
)
from utils.image_conversion import encode_image_bytes, opencv_to_pil
from utils.image_validation import ImageArray, validate_image_array, validate_padding_sides


def build_padding_zip_bundle(
    image: ImageArray,
    top: int = 32,
    bottom: int = 32,
    left: int = 32,
    right: int = 32,
    border_color: str = "#000000",
    output_format: str = "png",
    base_filename: str = "image",
) -> bytes:
    """Create an in-memory ZIP containing the original and all four padded images."""
    validate_image_array(image)
    validate_padding_sides(top, bottom, left, right)

    ext = "jpg" if output_format.lower() in ("jpg", "jpeg") else output_format.lower()
    safe_base = "".join(c for c in base_filename if c.isalnum() or c in ("-", "_")) or "image"

    results = apply_all_four_algorithms(
        image,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
    )

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        orig_bytes = encode_image_bytes(image, output_format=output_format)
        zf.writestr(f"{safe_base}_original.{ext}", orig_bytes)

        for algo, arr in results.items():
            img_bytes = encode_image_bytes(arr, output_format=output_format)
            zf.writestr(f"{safe_base}_{algo.value}.{ext}", img_bytes)

    return buffer.getvalue()


def _pil_to_rl_image(image: ImageArray, max_width: float, max_height: float) -> RLImage:
    pil_img = opencv_to_pil(image)
    if pil_img.mode == "RGBA":
        bg = pil_img.convert("RGB")
        pil_img = bg
    img_buf = io.BytesIO()
    pil_img.save(img_buf, format="PNG")
    img_buf.seek(0)

    w, h = pil_img.size
    scale = min(max_width / max(1, w), max_height / max(1, h))
    return RLImage(img_buf, width=w * scale, height=h * scale)


def _render_pixel_example_chart(image: ImageArray, top: int, left: int, border_color: str) -> io.BytesIO:
    """Render a side-by-side Matplotlib visual of a 7x7 border region across modes."""
    fig, axes = plt.subplots(1, 4, figsize=(10.5, 2.8), dpi=140)
    algos = [
        PaddingAlgorithm.CONSTANT,
        PaddingAlgorithm.REPLICATE,
        PaddingAlgorithm.REFLECT,
        PaddingAlgorithm.REFLECT_101,
    ]
    titles = ["Constant", "Replicate", "Reflect", "Reflect 101"]

    for ax, algo, title in zip(axes, algos, titles):
        grid = extract_pixel_grid(
            image,
            mode=algo,
            top=max(3, top),
            bottom=max(3, top),
            left=max(3, left),
            right=max(3, left),
            border_color=border_color,
            start_x=max(0, max(3, left) - 3),
            start_y=max(0, max(3, top) - 3),
            grid_size=7,
        )
        rgb_block = []
        for row in grid.cells:
            rgb_row = []
            for cell in row:
                if len(cell.values) == 1:
                    v = cell.values[0]
                    rgb_row.append([v, v, v])
                else:
                    rgb_row.append(cell.values[:3])
            rgb_block.append(rgb_row)

        ax.imshow(rgb_block)
        # Highlight boundary between padded border and original region
        orig_offset_x = max(0, max(3, left) - grid.start_x)
        orig_offset_y = max(0, max(3, top) - grid.start_y)
        ax.axvline(orig_offset_x - 0.5, color="#2563eb", linewidth=1.8, linestyle="--")
        ax.axhline(orig_offset_y - 0.5, color="#2563eb", linewidth=1.8, linestyle="--")
        ax.set_title(title, fontsize=9, fontweight="bold", color="#0f172a")
        ax.set_xticks([])
        ax.set_yticks([])

    fig.suptitle(
        "7x7 Border Region Pixel Comparison (Dashed Blue Line = Original Image Boundary)",
        fontsize=9.5,
        color="#334155",
    )
    plt.tight_layout()

    out = io.BytesIO()
    fig.savefig(out, format="png", bbox_inches="tight")
    plt.close(fig)
    out.seek(0)
    return out


def build_pdf_comparison_report(
    image: ImageArray,
    original_filename: str,
    original_size_bytes: int,
    top: int = 32,
    bottom: int = 32,
    left: int = 32,
    right: int = 32,
    border_color: str = "#000000",
) -> bytes:
    """Generate a comprehensive multi-page PDF comparison report using ReportLab."""
    orig_h, orig_w, channels = validate_image_array(image)
    validate_padding_sides(top, bottom, left, right)

    results = apply_all_four_algorithms(
        image,
        top=top,
        bottom=bottom,
        left=left,
        right=right,
        border_color=border_color,
    )

    sample_algo = PaddingAlgorithm.REFLECT_101
    sample_encoded = encode_image_bytes(results[sample_algo], output_format="png")
    analytics = compute_image_analytics(
        original=image,
        processed=results[sample_algo],
        padding=(top, bottom, left, right),
        algorithm=sample_algo,
        original_size_bytes=original_size_bytes,
        processed_size_bytes=len(sample_encoded),
    )

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
        title="Smart Image Padding Studio - Analysis Report",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Title"],
        fontSize=19,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#475569"),
        spaceAfter=14,
    )
    h2_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=13,
        textColor=colors.HexColor("#1e3a8a"),
        spaceBefore=10,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BodyTextClean",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor("#1e293b"),
    )

    elements: list[object] = []
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    # 1. Title & Metadata
    elements.append(Paragraph("Smart Image Padding Studio", title_style))
    elements.append(
        Paragraph(
            f"Computer Vision &amp; Image Preprocessing Comparison Report · Generated {timestamp}",
            subtitle_style,
        )
    )

    # 2. Parameters & Image Statistics Table
    elements.append(Paragraph("1. Input Image &amp; Padding Configuration", h2_style))
    stats_rows = [
        ["Metric", "Value", "Metric", "Value"],
        ["Source Filename", original_filename, "Color Space", f"{analytics.color_space} ({channels}ch)"],
        ["Original Dimensions", f"{orig_w} × {orig_h} px", "Final Dimensions", f"{analytics.processed_width} × {analytics.processed_height} px"],
        ["Original Pixels", f"{analytics.original_pixel_count:,}", "Processed Pixels", f"{analytics.processed_pixel_count:,}"],
        ["Added Pixels", f"{analytics.added_pixel_count:,} (+{analytics.added_pixel_percentage}%)", "Padding (T/B/L/R)", f"{top} / {bottom} / {left} / {right} px"],
        ["Constant Border Color", border_color, "Mean / Edge Hex", f"{analytics.mean_hex} / {analytics.edge_average_hex}"],
        ["Original File Size", f"{analytics.original_file_size_bytes:,} bytes", "Sample Output Size", f"{analytics.processed_file_size_bytes:,} bytes"],
    ]
    stats_table = Table(stats_rows, colWidths=[1.5 * inch, 2.0 * inch, 1.5 * inch, 2.0 * inch])
    stats_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eff6ff")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(stats_table)
    elements.append(Spacer(1, 10))

    # 3. Original Image Preview
    elements.append(Paragraph("2. Original Source Image", h2_style))
    elements.append(_pil_to_rl_image(image, max_width=4.2 * inch, max_height=2.2 * inch))
    elements.append(Spacer(1, 10))

    # 4. Algorithm Descriptions
    elements.append(Paragraph("3. OpenCV Padding Algorithms Evaluated", h2_style))
    for algo in PaddingAlgorithm:
        label = algo.value.replace("_", " ").title()
        elements.append(
            Paragraph(f"<b>{label}:</b> {ALGORITHM_DESCRIPTIONS[algo]}", body_style)
        )
        elements.append(Spacer(1, 3))

    elements.append(PageBreak())

    # 5. Four Padded Outputs Visual Grid
    elements.append(Paragraph("4. Four-in-One Padded Output Comparison", h2_style))
    grid_data = [
        [
            Paragraph("<b>Constant (cv2.BORDER_CONSTANT)</b>", body_style),
            Paragraph("<b>Replicate (cv2.BORDER_REPLICATE)</b>", body_style),
        ],
        [
            _pil_to_rl_image(results[PaddingAlgorithm.CONSTANT], 3.1 * inch, 2.2 * inch),
            _pil_to_rl_image(results[PaddingAlgorithm.REPLICATE], 3.1 * inch, 2.2 * inch),
        ],
        [
            Paragraph("<b>Reflect (cv2.BORDER_REFLECT)</b>", body_style),
            Paragraph("<b>Reflect 101 (cv2.BORDER_REFLECT_101)</b>", body_style),
        ],
        [
            _pil_to_rl_image(results[PaddingAlgorithm.REFLECT], 3.1 * inch, 2.2 * inch),
            _pil_to_rl_image(results[PaddingAlgorithm.REFLECT_101], 3.1 * inch, 2.2 * inch),
        ],
    ]
    img_table = Table(grid_data, colWidths=[3.45 * inch, 3.45 * inch])
    img_table.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e2e8f0")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(img_table)
    elements.append(Spacer(1, 14))

    # 6. Pixel-Level Boundary Visualization
    elements.append(Paragraph("5. Pixel-Level Border Generation Example", h2_style))
    pixel_chart_buf = _render_pixel_example_chart(image, top=top, left=left, border_color=border_color)
    elements.append(RLImage(pixel_chart_buf, width=6.9 * inch, height=1.9 * inch))
    elements.append(Spacer(1, 10))

    # 7. Comparison Summary
    elements.append(Paragraph("6. Engineering Summary", h2_style))
    elements.append(
        Paragraph(
            f"Expanding <b>{original_filename}</b> from {orig_w}×{orig_h} to "
            f"{analytics.processed_width}×{analytics.processed_height} added "
            f"{analytics.added_pixel_count:,} border pixels (+{analytics.added_pixel_percentage}%). "
            "<b>Constant</b> padding provides deterministic fixed-value borders (useful for object detection letterboxing); "
            "<b>Replicate</b> extends edge colors cleanly across flat backdrops; "
            "<b>Reflect</b> and <b>Reflect 101</b> preserve spatial texture continuity, with "
            "<b>Reflect 101</b> avoiding duplicate edge pixels to minimize convolution filter artifacts.",
            body_style,
        )
    )

    doc.build(elements)
    return buffer.getvalue()
