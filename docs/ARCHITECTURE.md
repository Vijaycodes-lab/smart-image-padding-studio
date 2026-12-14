# Architecture & Technical Design Notes

## 1. Layered Separation of Concerns

- **Frontend (`frontend/src/`)**: React 19 + TypeScript SPA organized into `layouts/`, `pages/`, `components/`, `hooks/`, `services/`, `types/`, and `utils/`. All pixel math, image transformations, histograms, ZIP bundles, and PDFs are requested from the FastAPI REST API rather than simulated in CSS.
- **API Layer (`backend/api/`)**:
  - `image_routes.py`: Upload validation (`/api/images/inspect`) and deterministic OpenCV sample generation (`/api/images/samples`).
  - `padding_routes.py`: `cv2.copyMakeBorder` execution (`/api/padding/apply`), simultaneous 4-mode generation (`/api/padding/compare`), pixel matrix slicing (`/api/padding/pixels`), and fixed-size preprocessing (`/api/padding/preprocess`).
  - `analytics_routes.py`: Quantitative pixel/byte metrics (`/api/analytics/analyze`) and transparent rule-based task advisor (`/api/analytics/recommend`).
  - `report_routes.py`: In-memory ZIP (`/api/reports/zip`) and ReportLab PDF (`/api/reports/pdf`).
- **CV Services (`backend/services/`) & Utilities (`backend/utils/`)**: Pure functions operating on NumPy `uint8` arrays (`image_validation.py`, `image_conversion.py`, `padding_service.py`, `preprocessing_service.py`, `analytics_service.py`, `recommendation_service.py`, `report_service.py`).

## 2. Mathematical Verification Formulas

- **Output Dimensions**: $W_{\text{out}} = W + \text{left} + \text{right}$, $H_{\text{out}} = H + \text{top} + \text{bottom}$.
- **Fixed-Size Aspect-Preserving Scale**: $s = \min(W_{\text{target}} / W, H_{\text{target}} / H)$, resized to $(\text{round}(W \cdot s), \text{round}(H \cdot s))$, then symmetrically padded to hit exact $(W_{\text{target}}, H_{\text{target}})$.
- **Origin Coordinate Mapping (Pixel Explorer)**:
  - `REPLICATE`: clamps out-of-bounds indices to `0` or `N - 1`.
  - `REFLECT`: periodic mirror with period $2N$ (`cba | abc | cba`).
  - `REFLECT_101`: periodic mirror without boundary duplication, period $2N - 2$ (`dcb | abcd | cba`).
