import { useState } from "react";
import {
  Download,
  Eye,
  Link2,
  Link2Off,
  Loader2,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { SmartPaddingAssistant } from "../components/assistant/SmartPaddingAssistant";
import {
  EmptyImagePrompt,
  ErrorAlert,
  InfoTooltip,
  SectionHeader,
} from "../components/common/UiPrimitives";
import type {
  ImageInspection,
  NavSection,
  OutputFormat,
  PadResultMeta,
  PaddingAlgorithm,
  PaddingSides,
  SampleImageItem,
  SessionHistoryEntry,
  StudioConfig,
} from "../types/studio";
import {
  ALGORITHM_META,
  COLOR_PRESETS,
  triggerBlobDownload,
} from "../utils/formatters";

interface PaddingStudioPageProps {
  sourceFile: File | null;
  inspection: ImageInspection | null;
  samples: SampleImageItem[];
  config: StudioConfig;
  paddedPreviewUrl: string | null;
  paddedBlob: Blob | null;
  padMeta: PadResultMeta | null;
  isPadding: boolean;
  error: string | null;
  onUpdateConfig: <K extends keyof StudioConfig>(
    key: K,
    value: StudioConfig[K]
  ) => void;
  onUpdateSide: (side: keyof PaddingSides, value: number) => void;
  onApplyRecommendation: (
    algo: PaddingAlgorithm,
    color: string,
    sides: PaddingSides
  ) => void;
  onSelectSample: (sample: SampleImageItem) => Promise<void>;
  onNavigate: (nav: NavSection) => void;
  onRecordHistory: (entry: Omit<SessionHistoryEntry, "id" | "timestamp">) => void;
}

const SIDE_LIST: Array<{ key: keyof PaddingSides; label: string }> = [
  { key: "top", label: "Top" },
  { key: "bottom", label: "Bottom" },
  { key: "left", label: "Left" },
  { key: "right", label: "Right" },
];

export function PaddingStudioPage({
  sourceFile,
  inspection,
  samples,
  config,
  paddedPreviewUrl,
  paddedBlob,
  padMeta,
  isPadding,
  error,
  onUpdateConfig,
  onUpdateSide,
  onApplyRecommendation,
  onSelectSample,
  onNavigate,
  onRecordHistory,
}: PaddingStudioPageProps) {
  const [showOriginal, setShowOriginal] = useState(false);
  const [zoom, setZoom] = useState<"fit" | number>("fit");

  if (!sourceFile || !inspection) {
    return (
      <div>
        <SectionHeader
          title="Image Padding Studio"
          subtitle="Apply OpenCV border padding techniques with real-time pixel preview."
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
    if (!paddedBlob) return;
    const stem = inspection.filename.replace(/\.[^.]+$/, "") || "image";
    const ext = config.outputFormat === "jpeg" ? "jpg" : config.outputFormat;
    triggerBlobDownload(paddedBlob, `${stem}_${config.mode}.${ext}`);
    onRecordHistory({
      action: "Downloaded Padded Image",
      filename: inspection.filename,
      algorithm: config.mode,
      dimensions: padMeta
        ? `${padMeta.outputWidth}×${padMeta.outputHeight}px`
        : "—",
      details: `Format: ${config.outputFormat.toUpperCase()}`,
    });
  };

  const activeUrl =
    showOriginal || !paddedPreviewUrl
      ? inspection.preview_url
      : paddedPreviewUrl;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Image Padding Studio"
        subtitle="Configure OpenCV cv2.copyMakeBorder() modes, independent edge thickness, and export format."
        actions={
          <button
            type="button"
            onClick={handleDownload}
            disabled={!paddedBlob || isPadding}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download Output
          </button>
        }
      />

      <ErrorAlert message={error} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
            {/* Algorithm Cards */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <span>OpenCV Padding Algorithm</span>
                <InfoTooltip text="All four options execute real OpenCV cv2.copyMakeBorder() pixel operations on the Python backend." />
              </div>

              <div className="grid grid-cols-1 gap-2">
                {(Object.keys(ALGORITHM_META) as PaddingAlgorithm[]).map(
                  (algoKey) => {
                    const meta = ALGORITHM_META[algoKey];
                    const selected = config.mode === algoKey;
                    return (
                      <button
                        key={algoKey}
                        type="button"
                        onClick={() => onUpdateConfig("mode", algoKey)}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-blue-500 bg-blue-50/70 ring-1 ring-blue-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {meta.label}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                            {meta.cvFlag.replace("cv2.", "")}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">
                          {meta.summary}
                        </p>
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Padding Sides */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Border Thickness (px)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig("linkSides", !config.linkSides)
                  }
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                    config.linkSides
                      ? "border-blue-300 bg-blue-50 text-blue-700"
                      : "border-slate-300 bg-white text-slate-600"
                  }`}
                >
                  {config.linkSides ? (
                    <>
                      <Link2 className="h-3 w-3" /> Linked
                    </>
                  ) : (
                    <>
                      <Link2Off className="h-3 w-3" /> Independent
                    </>
                  )}
                </button>
              </div>

              {SIDE_LIST.map(({ key, label }) => (
                <div key={key} className="flex items-center gap-2.5">
                  <span className="w-12 text-xs text-slate-600">{label}</span>
                  <input
                    type="range"
                    min={0}
                    max={300}
                    value={config.sides[key]}
                    onChange={(e) => onUpdateSide(key, Number(e.target.value))}
                    className="h-1.5 flex-1 cursor-pointer accent-blue-600"
                  />
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={config.sides[key]}
                    onChange={(e) => onUpdateSide(key, Number(e.target.value))}
                    className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {/* Constant Color Selection */}
            {config.mode === "constant" && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <label
                  htmlFor="constant-color-input"
                  className="block text-xs font-semibold text-slate-900"
                >
                  Constant Border Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Color picker"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(config.borderColor)
                        ? config.borderColor
                        : "#2563eb"
                    }
                    onChange={(e) =>
                      onUpdateConfig("borderColor", e.target.value)
                    }
                    className="h-9 w-11 cursor-pointer rounded-md border border-slate-300 bg-white p-0.5"
                  />
                  <input
                    id="constant-color-input"
                    type="text"
                    value={config.borderColor}
                    onChange={(e) =>
                      onUpdateConfig("borderColor", e.target.value)
                    }
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => onUpdateConfig("borderColor", preset.hex)}
                      title={preset.name}
                      className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 hover:border-blue-400"
                    >
                      <span
                        className="h-3 w-3 rounded-xs border border-slate-300"
                        style={{ backgroundColor: preset.hex }}
                      />
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Output Format */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-900">
                Output Format
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(["png", "jpeg", "webp"] as OutputFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onUpdateConfig("outputFormat", fmt)}
                    className={`rounded-lg border py-1.5 text-xs font-semibold uppercase transition ${
                      config.outputFormat === fmt
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <SmartPaddingAssistant
            sourceFile={sourceFile}
            onApplyRecommendation={onApplyRecommendation}
          />
        </div>

        {/* Right Preview Stage */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900">
                {ALGORITHM_META[config.mode].label}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                {padMeta
                  ? `${padMeta.originalWidth}×${padMeta.originalHeight} → ${padMeta.outputWidth}×${padMeta.outputHeight}`
                  : `${inspection.width}×${inspection.height}`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) =>
                      Math.max(0.25, (z === "fit" ? 1 : z) - 0.25)
                    )
                  }
                  className="rounded p-1 text-slate-600 hover:bg-white"
                  title="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom("fit")}
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] ${
                    zoom === "fit"
                      ? "bg-white font-semibold text-blue-700 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  <Maximize2 className="h-3 w-3" />
                  {zoom === "fit" ? "Fit" : `${Math.round(zoom * 100)}%`}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) =>
                      Math.min(2.5, (z === "fit" ? 1 : z) + 0.25)
                    )
                  }
                  className="rounded p-1 text-slate-600 hover:bg-white"
                  title="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowOriginal((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  showOriginal
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {showOriginal ? "Showing Original" : "Compare Original"}
              </button>
            </div>
          </div>

          <div className="checkerboard-light relative flex min-h-96 flex-1 items-center justify-center overflow-auto p-6">
            <img
              src={activeUrl}
              alt={showOriginal ? "Original image" : "Padded image preview"}
              style={
                zoom === "fit"
                  ? undefined
                  : { transform: `scale(${zoom})`, transformOrigin: "center" }
              }
              className={
                zoom === "fit"
                  ? "max-h-[62vh] max-w-full rounded-lg object-contain shadow-md"
                  : "rounded-lg object-contain shadow-md transition-transform"
              }
            />

            {isPadding && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
                <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  Applying OpenCV border...
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-2.5 text-[11px] text-slate-600">
            <span>
              Pattern:{" "}
              <strong className="font-mono text-slate-800">
                {ALGORITHM_META[config.mode].pattern}
              </strong>
            </span>
            {padMeta && (
              <span className="font-mono">
                Padding Applied: T {padMeta.paddingTop}px · B{" "}
                {padMeta.paddingBottom}px · L {padMeta.paddingLeft}px · R{" "}
                {padMeta.paddingRight}px
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
