import { useEffect, useState } from "react";
import { Download, Loader2, Maximize2, X } from "lucide-react";
import {
  EmptyImagePrompt,
  ErrorAlert,
  SectionHeader,
} from "../components/common/UiPrimitives";
import { compareAllPadding } from "../services/api";
import type {
  CompareAllResponse,
  ImageInspection,
  NavSection,
  SampleImageItem,
  SessionHistoryEntry,
  StudioConfig,
} from "../types/studio";
import {
  ALGORITHM_META,
  formatBytes,
  triggerDataUrlDownload,
} from "../utils/formatters";

interface AlgorithmComparisonPageProps {
  sourceFile: File | null;
  inspection: ImageInspection | null;
  samples: SampleImageItem[];
  config: StudioConfig;
  onSelectSample: (sample: SampleImageItem) => Promise<void>;
  onNavigate: (nav: NavSection) => void;
  onRecordHistory: (entry: Omit<SessionHistoryEntry, "id" | "timestamp">) => void;
}

export function AlgorithmComparisonPage({
  sourceFile,
  inspection,
  samples,
  config,
  onSelectSample,
  onNavigate,
  onRecordHistory,
}: AlgorithmComparisonPageProps) {
  const [data, setData] = useState<CompareAllResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncZoom, setSyncZoom] = useState(1);
  const [focusX, setFocusX] = useState(0);
  const [focusY, setFocusY] = useState(0);
  const [expanded, setExpanded] = useState<{
    title: string;
    url: string;
    dims: string;
  } | null>(null);

  useEffect(() => {
    if (!sourceFile) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    compareAllPadding(
      sourceFile,
      config.sides,
      config.borderColor,
      config.outputFormat,
      controller.signal
    )
      .then((res) => setData(res))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to compare algorithms."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [sourceFile, config.sides, config.borderColor, config.outputFormat]);

  if (!sourceFile || !inspection) {
    return (
      <div>
        <SectionHeader
          title="Four-in-One Algorithm Comparison"
          subtitle="Generate and inspect Original, Constant, Replicate, Reflect, and Reflect 101 outputs side by side."
        />
        <EmptyImagePrompt
          samples={samples}
          onNavigate={onNavigate}
          onSelectSample={onSelectSample}
        />
      </div>
    );
  }

  const stem = inspection.filename.replace(/\.[^.]+$/, "") || "image";
  const ext = config.outputFormat === "jpeg" ? "jpg" : config.outputFormat;

  const zoomStyle =
    syncZoom > 1
      ? {
          transform: `scale(${syncZoom})`,
          transformOrigin: `${focusX}% ${focusY}%`,
        }
      : undefined;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Four-in-One Algorithm Comparison"
        subtitle="Simultaneous OpenCV outputs using your active padding parameters, with synchronized region zoom."
      />

      <ErrorAlert message={error} />

      {/* Synchronized Zoom Inspector Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-slate-900">
            Synchronized Region Zoom:
          </span>
          <div className="flex items-center gap-1">
            {[1, 1.5, 2, 3].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setSyncZoom(z)}
                className={`rounded-lg border px-2.5 py-1 font-mono transition ${
                  syncZoom === z
                    ? "border-blue-500 bg-blue-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {z}×
              </button>
            ))}
          </div>
        </div>

        {syncZoom > 1 && (
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-slate-600">
              Focus X ({focusX}%)
              <input
                type="range"
                min={0}
                max={100}
                value={focusX}
                onChange={(e) => setFocusX(Number(e.target.value))}
                className="w-24 accent-blue-600"
              />
            </label>
            <label className="flex items-center gap-2 text-slate-600">
              Focus Y ({focusY}%)
              <input
                type="range"
                min={0}
                max={100}
                value={focusY}
                onChange={(e) => setFocusY(Number(e.target.value))}
                className="w-24 accent-blue-600"
              />
            </label>
          </div>
        )}

        <div className="font-mono text-[11px] text-slate-500">
          Pad: T{config.sides.top} B{config.sides.bottom} L{config.sides.left} R
          {config.sides.right}px
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-xs text-blue-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          Computing all 4 OpenCV padded outputs simultaneously...
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {/* Original Reference Card */}
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                Original Source
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {data.original.width}×{data.original.height} ·{" "}
                {formatBytes(data.original.file_size_bytes)}
              </span>
            </div>
            <div className="checkerboard-light relative h-56 overflow-hidden rounded-xl border border-slate-200 p-2">
              <img
                src={data.original.image_url}
                alt="Original source"
                style={zoomStyle}
                className="h-full w-full object-contain transition-transform"
              />
            </div>
            <p className="mt-2.5 flex-1 text-xs text-slate-500">
              Unmodified reference image ({data.original.color_space},{" "}
              {data.original.channels}ch).
            </p>
            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setExpanded({
                    title: "Original Source Image",
                    url: data.original.image_url,
                    dims: `${data.original.width}×${data.original.height}`,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Maximize2 className="h-3.5 w-3.5" /> Expand
              </button>
            </div>
          </div>

          {/* 4 OpenCV Padding Cards */}
          {data.results.map((item) => {
            const meta = ALGORITHM_META[item.algorithm];
            return (
              <div
                key={item.algorithm}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.accentClass}`}
                  >
                    {meta.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {item.width}×{item.height} ·{" "}
                    {formatBytes(item.file_size_bytes)}
                  </span>
                </div>

                <div className="checkerboard-light relative h-56 overflow-hidden rounded-xl border border-slate-200 p-2">
                  <img
                    src={item.image_url}
                    alt={meta.label}
                    style={zoomStyle}
                    className="h-full w-full object-contain transition-transform"
                  />
                </div>

                <p className="mt-2.5 flex-1 text-xs text-slate-600">
                  {item.description}
                </p>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                  <span className="font-mono text-[10px] text-slate-400">
                    {meta.cvFlag}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpanded({
                          title: meta.label,
                          url: item.image_url,
                          dims: `${item.width}×${item.height}`,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Maximize2 className="h-3.5 w-3.5" /> Expand
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerDataUrlDownload(
                          item.image_url,
                          `${stem}_${item.algorithm}.${ext}`
                        );
                        onRecordHistory({
                          action: "Comparison Card Download",
                          filename: inspection.filename,
                          algorithm: item.algorithm,
                          dimensions: `${item.width}×${item.height}px`,
                          details: meta.cvFlag,
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <Download className="h-3.5 w-3.5" /> Save
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Expand Modal */}
      {expanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setExpanded(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {expanded.title}
                </h3>
                <p className="font-mono text-xs text-slate-500">
                  {expanded.dims} px
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="checkerboard-light flex max-h-[75vh] items-center justify-center overflow-auto p-6">
              <img
                src={expanded.url}
                alt={expanded.title}
                className="max-h-[68vh] max-w-full rounded object-contain shadow"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
