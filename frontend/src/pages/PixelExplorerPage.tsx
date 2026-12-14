import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  EmptyImagePrompt,
  ErrorAlert,
  SectionHeader,
} from "../components/common/UiPrimitives";
import { fetchPixelGrid } from "../services/api";
import type {
  ImageInspection,
  NavSection,
  PaddingAlgorithm,
  PixelCell,
  PixelGridResponse,
  SampleImageItem,
  StudioConfig,
} from "../types/studio";
import { ALGORITHM_META } from "../utils/formatters";

interface PixelExplorerPageProps {
  sourceFile: File | null;
  inspection: ImageInspection | null;
  samples: SampleImageItem[];
  config: StudioConfig;
  onSelectSample: (sample: SampleImageItem) => Promise<void>;
  onNavigate: (nav: NavSection) => void;
}

type RegionPreset = "top_left" | "top_edge" | "left_edge" | "bottom_right";

export function PixelExplorerPage({
  sourceFile,
  inspection,
  samples,
  config,
  onSelectSample,
  onNavigate,
}: PixelExplorerPageProps) {
  const [algo, setAlgo] = useState<PaddingAlgorithm>(config.mode);
  const [padSize, setPadSize] = useState(5);
  const [gridSize, setGridSize] = useState(11);
  const [regionPreset, setRegionPreset] = useState<RegionPreset>("top_left");
  const [grid, setGrid] = useState<PixelGridResponse | null>(null);
  const [selectedCell, setSelectedCell] = useState<PixelCell | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sourceFile || !inspection) return;

    const paddedW = inspection.width + padSize * 2;
    const paddedH = inspection.height + padSize * 2;

    let startX = 0;
    let startY = 0;
    if (regionPreset === "top_left") {
      startX = 0;
      startY = 0;
    } else if (regionPreset === "top_edge") {
      startX = Math.max(0, Math.floor(paddedW / 2 - gridSize / 2));
      startY = 0;
    } else if (regionPreset === "left_edge") {
      startX = 0;
      startY = Math.max(0, Math.floor(paddedH / 2 - gridSize / 2));
    } else {
      startX = Math.max(0, paddedW - gridSize);
      startY = Math.max(0, paddedH - gridSize);
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchPixelGrid(
      sourceFile,
      {
        mode: algo,
        sides: { top: padSize, bottom: padSize, left: padSize, right: padSize },
        borderColor: config.borderColor,
        startX,
        startY,
        gridSize,
      },
      controller.signal
    )
      .then((res) => {
        setGrid(res);
        setSelectedCell(res.cells[0]?.[0] ?? null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to load pixel grid."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [sourceFile, inspection, algo, padSize, gridSize, regionPreset, config.borderColor]);

  if (!sourceFile || !inspection) {
    return (
      <div>
        <SectionHeader
          title="Pixel Explorer"
          subtitle="Inspect real RGB / grayscale pixel values and trace where each border pixel originated."
        />
        <EmptyImagePrompt
          samples={samples}
          onNavigate={onNavigate}
          onSelectSample={onSelectSample}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Pixel Explorer — Border Matrix Inspector"
        subtitle="Real pixel values extracted directly from the OpenCV padded NumPy array. Switch algorithms to see how border pixels change."
      />

      <ErrorAlert message={error} />

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(ALGORITHM_META) as PaddingAlgorithm[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setAlgo(key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                algo === key
                  ? "border-blue-500 bg-blue-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {ALGORITHM_META[key].label.replace(" Padding", "")}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-slate-600">
            Region:
            <select
              value={regionPreset}
              onChange={(e) => setRegionPreset(e.target.value as RegionPreset)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="top_left">Top-Left Corner</option>
              <option value="top_edge">Top Center Edge</option>
              <option value="left_edge">Left Center Edge</option>
              <option value="bottom_right">Bottom-Right Corner</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-slate-600">
            Pad Width:
            <select
              value={padSize}
              onChange={(e) => setPadSize(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900"
            >
              {[3, 4, 5, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n}px
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-slate-600">
            Grid:
            <select
              value={gridSize}
              onChange={(e) => setGridSize(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900"
            >
              {[7, 9, 11, 13].map((n) => (
                <option key={n} value={n}>
                  {n}×{n}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Main Grid + Cell Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <span className="h-3 w-3 rounded-xs border-2 border-slate-800 bg-white" />
                Original Pixel
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-violet-700">
                <span className="h-3 w-3 rounded-xs border-2 border-dashed border-violet-500 bg-violet-100" />
                Generated Padding Pixel
              </span>
            </div>

            {loading && (
              <span className="inline-flex items-center gap-1.5 text-xs text-blue-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Reading pixel matrix...
              </span>
            )}
          </div>

          {grid && (
            <div className="overflow-x-auto pb-2">
              <div
                className="inline-grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${grid.grid_width}, minmax(44px, 1fr))`,
                }}
              >
                {grid.cells.flatMap((row) =>
                  row.map((cell) => {
                    const isSelected =
                      selectedCell?.x === cell.x && selectedCell?.y === cell.y;
                    const brightness =
                      cell.values.length === 1
                        ? cell.values[0]
                        : 0.299 * cell.values[0] +
                          0.587 * cell.values[1] +
                          0.114 * cell.values[2];
                    const darkText = brightness > 140;

                    return (
                      <button
                        key={`${cell.x}-${cell.y}`}
                        type="button"
                        onClick={() => setSelectedCell(cell)}
                        title={`(${cell.x}, ${cell.y}) ${cell.is_padded ? "Padded" : "Original"} ${cell.hex}`}
                        style={{ backgroundColor: cell.hex }}
                        className={`flex h-11 min-w-11 flex-col items-center justify-center rounded-md px-0.5 font-mono text-[9px] leading-tight transition ${
                          cell.is_padded
                            ? "border-2 border-dashed border-violet-500"
                            : "border border-slate-400"
                        } ${isSelected ? "ring-2 ring-blue-600 ring-offset-1" : ""} ${
                          darkText ? "text-slate-900" : "text-white"
                        }`}
                      >
                        <span className="font-semibold">
                          {cell.is_padded ? "PAD" : "IMG"}
                        </span>
                        <span className="truncate">
                          {cell.values.length === 1
                            ? cell.values[0]
                            : `${cell.values[0]},${cell.values[1]},${cell.values[2]}`}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Selected Pixel Details & Explanation */}
        <div className="space-y-4 xl:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Selected Pixel Inspector
            </h3>

            {selectedCell ? (
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center gap-3">
                  <div
                    className="h-12 w-12 rounded-xl border border-slate-300 shadow-inner"
                    style={{ backgroundColor: selectedCell.hex }}
                  />
                  <div>
                    <div className="font-mono text-sm font-bold text-slate-900">
                      {selectedCell.hex.toUpperCase()}
                    </div>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        selectedCell.is_padded
                          ? "bg-violet-50 text-violet-700"
                          : "bg-blue-50 text-blue-700"
                      }`}
                    >
                      {selectedCell.is_padded
                        ? `Padded (${selectedCell.region})`
                        : "Original Image Pixel"}
                    </span>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
                  <div>
                    <dt className="text-slate-500">Padded Coord</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      (x={selectedCell.x}, y={selectedCell.y})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">
                      {grid?.is_grayscale ? "Intensity" : "RGB Values"}
                    </dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {grid?.is_grayscale
                        ? `I = ${selectedCell.values[0]}`
                        : `(${selectedCell.values.join(", ")})`}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">Origin Mapping</dt>
                    <dd className="font-mono text-slate-800">
                      {selectedCell.source_x !== null &&
                      selectedCell.source_y !== null
                        ? `Mapped from original pixel (x=${selectedCell.source_x}, y=${selectedCell.source_y})`
                        : "Fixed constant border value (no source pixel)"}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                Click any cell in the grid to inspect its values and origin.
              </p>
            )}
          </div>

          {grid && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-slate-700">
              <div className="font-semibold text-blue-900">
                How {ALGORITHM_META[grid.algorithm].label} Works Here
              </div>
              <p className="mt-1 leading-relaxed">{grid.explanation}</p>
              <p className="mt-2 font-mono text-[11px] text-blue-800">
                Window: ({grid.start_x}, {grid.start_y}) · Array:{" "}
                {grid.padded_width}×{grid.padded_height} ({grid.channels}ch)
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
