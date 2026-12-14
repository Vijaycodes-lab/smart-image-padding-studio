<<<<<<< HEAD
# smart-image-padding-studio
=======
# Smart Image Padding Studio

**"Explore. Analyze. Compare. Understand Image Padding."**

An interactive Computer Vision, Image Processing, and ML Preprocessing web platform built with **React + TypeScript + Tailwind CSS + Recharts** on the frontend and **Python + FastAPI + OpenCV + NumPy + Pillow + Matplotlib + ReportLab** on the backend.

## Platform Modules

1. **Dashboard**: Drag-and-drop image uploader (`PNG`, `JPG/JPEG`, `WEBP`), metadata inspector, 4 built-in OpenCV calibration samples, quick module launcher, and session processing history.
2. **Image Padding Studio**: Genuine `cv2.copyMakeBorder()` padding (`BORDER_CONSTANT`, `BORDER_REPLICATE`, `BORDER_REFLECT`, `BORDER_REFLECT_101`), independent or linked Top/Bottom/Left/Right sliders, color presets, zoom, Before/After toggle, and embedded **Smart Padding Assistant**.
3. **Pixel Explorer**: Magnified interactive pixel grid extracted directly from processed OpenCV NumPy arrays, distinguishing original vs. generated border pixels with exact RGB/grayscale values and source coordinate mapping.
4. **Smart Preprocessing**: Aspect-ratio-preserving resize + exact-dimension padding (`224×224`, `256×256`, `512×512`, `640×640`, or custom) with distortion comparison.
5. **Algorithm Comparison**: Simultaneous 4-in-1 comparison cards + original reference, synchronized region zoom, expand modal, and individual downloads.
6. **Image Analytics**: Real pixel counts, added pixel percentage, byte size deltas, luminance/color stats, and Recharts visualizations (bar breakdown + 16-bin intensity histogram).
7. **Learn Image Padding**: Beginner-friendly CV textbook + **"How Padding Works"** interactive step-by-step Play/Pause/Reset animator.
8. **Reports & Downloads**: Individual image downloads, in-memory 5-file ZIP bundle, and multi-page ReportLab PDF comparison report with Matplotlib pixel figures.
9. **About Project**: Technical overview and REST API reference.

## Setup Instructions (Windows PowerShell)

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

- Health check: `http://localhost:8000/api/health`
- Interactive API docs: `http://localhost:8000/docs`

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

- Studio UI: `http://localhost:5173`

## Running Automated Tests & Build Checks

```powershell
# Backend Pytest Suite
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend TypeScript & Vite Production Build
cd frontend
npm run build
```
>>>>>>> 2423bb8 (initial commit - Smart Image Padding Studio)
