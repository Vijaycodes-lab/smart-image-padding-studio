import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { PaddingAlgorithm } from "../../types/studio";
import { ALGORITHM_META } from "../../utils/formatters";

const ORIGINAL_ROW = [
  { label: "A", value: 42, color: "#3b82f6" },
  { label: "B", value: 98, color: "#6366f1" },
  { label: "C", value: 164, color: "#8b5cf6" },
  { label: "D", value: 228, color: "#ec4899" },
];

function computeBorderIndices(
  algo: PaddingAlgorithm
): { left: Array<{ label: string; value: number; color: string }>; right: Array<{ label: string; value: number; color: string }> } {
  if (algo === "constant") {
    const fixed = { label: "0", value: 0, color: "#0f172a" };
    return { left: [fixed, fixed], right: [fixed, fixed] };
  }
  if (algo === "replicate") {
    return {
      left: [ORIGINAL_ROW[0], ORIGINAL_ROW[0]],
      right: [ORIGINAL_ROW[3], ORIGINAL_ROW[3]],
    };
  }
  if (algo === "reflect") {
    // cba|abcd|dcb -> left 2: [B, A], right 2: [D, C]
    return {
      left: [ORIGINAL_ROW[1], ORIGINAL_ROW[0]],
      right: [ORIGINAL_ROW[3], ORIGINAL_ROW[2]],
    };
  }
  // reflect_101: dcb|abcd|cba -> left 2: [C, B], right 2: [C, B]
  return {
    left: [ORIGINAL_ROW[2], ORIGINAL_ROW[1]],
    right: [ORIGINAL_ROW[2], ORIGINAL_ROW[1]],
  };
}

const STEPS = [
  {
    title: "1. Original Image Row",
    description:
      "Start with a 4-pixel original image row [A, B, C, D] with intensity values [42, 98, 164, 228].",
  },
  {
    title: "2. Boundary Identification",
    description:
      "OpenCV locates the outer boundary pixels (A on the left, D on the right) that anchor border generation.",
  },
  {
    title: "3. Allocate Border Slots",
    description:
      "New empty memory slots are allocated on each side (pad = 2 pixels left and 2 pixels right).",
  },
  {
    title: "4. Apply Selected Algorithm",
    description:
      "The chosen OpenCV border rule computes or copies pixel values into the newly allocated border slots.",
  },
  {
    title: "5. Final Padded Output",
    description:
      "The original pixels remain untouched in the center while the expanded 8-pixel row is returned.",
  },
];

export function PaddingAnimator() {
  const [algo, setAlgo] = useState<PaddingAlgorithm>("reflect_101");
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStep((prev) => {
        if (prev >= STEPS.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1300);
    return () => window.clearInterval(id);
  }, [playing]);

  const borders = computeBorderIndices(algo);
  const showBoundaryHighlight = step >= 1 && step <= 3;
  const showEmptySlots = step >= 2;
  const showFilledBorders = step >= 3;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            How Padding Works — Step-by-Step Interactive Visualizer
          </h3>
          <p className="text-xs text-slate-600">
            Watch how a 1D row of image pixels expands under each OpenCV
            border rule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(ALGORITHM_META) as PaddingAlgorithm[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setAlgo(key);
                setStep(3);
                setPlaying(false);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                algo === key
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {ALGORITHM_META[key].label.replace(" Padding", "")}
            </button>
          ))}
        </div>
      </div>

      {/* Pixel Row Stage */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-6">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {showEmptySlots &&
            borders.left.map((px, i) => (
              <div
                key={`l-${i}`}
                className={`flex h-16 w-16 flex-col items-center justify-center rounded-xl border-2 border-dashed text-xs transition-all duration-300 ${
                  showFilledBorders
                    ? "border-violet-400 text-white shadow-sm"
                    : "border-slate-300 bg-white text-slate-400"
                }`}
                style={
                  showFilledBorders ? { backgroundColor: px.color } : undefined
                }
              >
                <span className="font-bold">
                  {showFilledBorders ? px.label : "?"}
                </span>
                <span className="font-mono text-[10px] opacity-90">
                  {showFilledBorders ? px.value : "empty"}
                </span>
              </div>
            ))}

          {ORIGINAL_ROW.map((px, idx) => {
            const isBoundary =
              showBoundaryHighlight && (idx === 0 || idx === ORIGINAL_ROW.length - 1);
            return (
              <div
                key={px.label}
                className={`flex h-16 w-16 flex-col items-center justify-center rounded-xl text-xs text-white shadow-sm transition-all duration-300 ${
                  isBoundary ? "ring-4 ring-amber-400" : ""
                }`}
                style={{ backgroundColor: px.color }}
              >
                <span className="font-bold">{px.label}</span>
                <span className="font-mono text-[10px] opacity-90">
                  {px.value}
                </span>
              </div>
            );
          })}

          {showEmptySlots &&
            borders.right.map((px, i) => (
              <div
                key={`r-${i}`}
                className={`flex h-16 w-16 flex-col items-center justify-center rounded-xl border-2 border-dashed text-xs transition-all duration-300 ${
                  showFilledBorders
                    ? "border-violet-400 text-white shadow-sm"
                    : "border-slate-300 bg-white text-slate-400"
                }`}
                style={
                  showFilledBorders ? { backgroundColor: px.color } : undefined
                }
              >
                <span className="font-bold">
                  {showFilledBorders ? px.label : "?"}
                </span>
                <span className="font-mono text-[10px] opacity-90">
                  {showFilledBorders ? px.value : "empty"}
                </span>
              </div>
            ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
            Original Pixels (A–D)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-violet-500 bg-violet-100" />
            Generated Padding Pixels
          </span>
          <span className="font-mono text-slate-700">
            Pattern: {ALGORITHM_META[algo].pattern}
          </span>
        </div>
      </div>

      {/* Step Controls & Explanation */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-xl">
          <div className="text-xs font-semibold text-blue-700">
            {STEPS[step].title}
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            {STEPS[step].description}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (step >= STEPS.length - 1) setStep(0);
              setPlaying((p) => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            {playing ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStep(0);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Step Progress Pills */}
      <div className="mt-4 grid grid-cols-5 gap-1.5">
        {STEPS.map((s, idx) => (
          <button
            key={s.title}
            type="button"
            onClick={() => {
              setPlaying(false);
              setStep(idx);
            }}
            className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
              idx === step
                ? "bg-blue-600 text-white"
                : idx < step
                  ? "bg-blue-100 text-blue-800"
                  : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}
          >
            Step {idx + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
