import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Download, Loader2 } from "lucide-react";
import {
  EmptyImagePrompt,
  ErrorAlert,
  SectionHeader,
} from "../components/common/UiPrimitives";
import { preprocessFixedSize } from "../services/api";
import type {
  ImageInspection,
  NavSection,
  PaddingAlgorithm,
  PreprocessResponse,
  SampleImageItem,
  SessionHistoryEntry,
  StudioConfig,
} from "../types/studio";
import {
  ALGORITHM_META,
  COLOR_PRESETS,
  formatBytes,
  triggerDataUrlDownload,
} from "../utils/formatters";

interface SmartPreprocessingPageProps {
  sourceFile: File | null;
  inspection: ImageInspection | null;
  samples: SampleImageItem[];
  config: StudioConfig;
  onSelectSample: (sample: SampleImageItem) => Promise<void>;
  onNavigate: (nav: NavSection) => void;
  onRecordHistory: (entry: Omit<SessionHistoryEntry, "id" | "timestamp">) => void;
}

const TARGET_PRESETS = [
  { label: "224 × 224", sub: "ResNet / ViT", w: 224, h: 224 },
  { label: "256 × 256", sub: "U-Net / GAN", w: 256, h: 256 },
  { label: "512 × 512", sub: "Segmentation", w: 512, h: 512 },
  { label: "640 × 640", sub: "YOLO Detector", w: 640, h: 640 },
];

export function SmartPreprocessingPage({
  sourceFile,
  inspection,
  samples,
  config,
  onSelectSample,
  onNavigate,
  onRecordHistory,
}: SmartPreprocessingPageProps) {
  const [targetW, setTargetW] = useState(224);
  const [targetH, setTargetH] = useState(224);
  const [mode, setMode] = useState<PaddingAlgorithm>("constant");
  const [borderColor, setBorderColor] = useState("#808080");
  const [preserveAspect, setPreserveAspect] = useState(true);
  const [result, setResult] = useState<PreprocessResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sourceFile) return;
    if (targetW < 16 || targetH < 16 || targetW > 4096 || targetH > 4096) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      preprocessFixedSize(
        sourceFile,
        {
          targetWidth: targetW,
          targetHeight: targetH,
          mode,
          borderColor,
          preserveAspectRatio: preserveAspect,
          outputFormat: config.outputFormat,
        },
        controller.signal
      )
        .then((res) => setResult(res))
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setError(
            err instanceof Error ? err.message : "Preprocessing failed."
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [sourceFile, targetW, targetH, mode, borderColor, preserveAspect, config.outputFormat]);

  if (!sourceFile || !inspection) {
    return (
      <div>
        <SectionHeader
          title="Smart Preprocessing — Fixed-Size Resize & Pad"
          subtitle="Convert any image to exact ML/DL input dimensions (224×224, 512×512, 640×640) without stretching."
        />
        <EmptyImagePrompt
          samples={samples}
          onNavigate={onNavigate}
          onSelectSample={onSelectSample}
        />
      </div>
    );
  }

  const handleDownload = () => {
    if (!result) return;
    const stem = inspection.filename.replace(/\.[^.]+$/, "") || "image";
    const ext = config.outputFormat === "jpeg" ? "jpg" : config.outputFormat;
    triggerDataUrlDownload(
      result.image_url,
      `${stem}_${result.target_width}x${result.target_height}.${ext}`
    );
    onRecordHistory({
      action: "Fixed-Size Preprocessed",
      filename: inspection.filename,
      algorithm: result.algorithm,
      dimensions: `${result.target_width}×${result.target_height}px`,
      details: preserveAspect ? "Aspect-ratio preserved" : "Stretched",
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Smart Preprocessing — Fixed-Size Tensor Prep"
        subtitle="Aspect-ratio-preserving resize followed by OpenCV border padding to hit exact deep learning model input dimensions."
        actions={
          <button
            type="button"
            onClick={handleDownload}
            disabled={!result || loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download Preprocessed
          </button>
        }
      />

      <ErrorAlert message={error} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Configuration Card */}
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
          <div>
            <span className="block text-xs font-semibold text-slate-900">
              Target Size Presets
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TARGET_PRESETS.map((preset) => {
                const active = targetW === preset.w && targetH === preset.h;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setTargetW(preset.w);
                      setTargetH(preset.h);
                    }}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-blue-500 bg-blue-50 text-blue-800"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                    }`}
                  >
                    <div className="font-mono text-xs font-bold">
                      {preset.label}
                    </div>
                    <div className="text-[11px] opacity-75">{preset.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-700">
              Target Width (px)
              <input
                type="number"
                min={16}
                max={4096}
                value={targetW}
                onChange={(e) => setTargetW(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Target Height (px)
              <input
                type="number"
                min={16}
                max={4096}
                value={targetH}
                onChange={(e) => setTargetH(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <div className="font-semibold text-slate-900">
                Preserve Aspect Ratio (Fit &amp; Pad)
              </div>
              <div className="text-[11px] text-slate-500">
                Prevents stretching or squashing subjects
              </div>
            </div>
            <input
              type="checkbox"
              checked={preserveAspect}
              onChange={(e) => setPreserveAspect(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
          </label>

          {preserveAspect && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-900">
                  Padding Technique
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as PaddingAlgorithm)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  {(Object.keys(ALGORITHM_META) as PaddingAlgorithm[]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {ALGORITHM_META[k].label}
                      </option>
                    )
                  )}
                </select>
              </div>

              {mode === "constant" && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-900">
                    Letterbox Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={borderColor}
                      onChange={(e) => setBorderColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-slate-300"
                    />
                    <input
                      type="text"
                      value={borderColor}
                      onChange={(e) => setBorderColor(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_PRESETS.slice(0, 4).map((p) => (
                      <button
                        key={p.hex}
                        type="button"
                        onClick={() => setBorderColor(p.hex)}
                        className="rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:border-blue-400"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Before / After + Pipeline Math */}
        <div className="space-y-5 lg:col-span-8">
          {result && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-800">
                    Orig: {result.original_width}×{result.original_height}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span className="rounded-md bg-blue-50 px-2.5 py-1 text-blue-800">
                    Scale {result.scale_ratio}× → {result.resized_width}×
                    {result.resized_height}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                    Final: {result.target_width}×{result.target_height}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Exact dimensions verified ({formatBytes(result.file_size_bytes)})
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Computed Padding: Top {result.padding.top}px · Bottom{" "}
                {result.padding.bottom}px · Left {result.padding.left}px · Right{" "}
                {result.padding.right}px
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">
                  Before (Original)
                </span>
                <span className="font-mono text-slate-500">
                  {inspection.width} × {inspection.height}
                </span>
              </div>
              <div className="checkerboard-light flex h-72 items-center justify-center rounded-xl border border-slate-200 p-3">
                <img
                  src={inspection.preview_url}
                  alt="Original before preprocessing"
                  className="max-h-full max-w-full rounded object-contain shadow-xs"
                />
              </div>
            </div>

            <div className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">
                  After ({targetW} × {targetH})
                </span>
                <span className="font-mono text-blue-700">
                  {result
                    ? `${result.target_width} × ${result.target_height}`
                    : "—"}
                </span>
              </div>
              <div className="checkerboard-light relative flex h-72 items-center justify-center rounded-xl border border-slate-200 p-3">
                {result && (
                  <img
                    src={result.image_url}
                    alt="Preprocessed target output"
                    className="max-h-full max-w-full rounded object-contain shadow-xs"
                  />
                )}
                {loading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/60">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
