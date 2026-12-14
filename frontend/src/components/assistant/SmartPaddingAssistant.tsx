import { useEffect, useState } from "react";
import { Check, Cpu, Loader2, Sparkles } from "lucide-react";
import { recommendPaddingTask } from "../../services/api";
import type {
  PaddingAlgorithm,
  PaddingSides,
  RecommendationResponse,
  VisionTask,
} from "../../types/studio";
import { ALGORITHM_META } from "../../utils/formatters";

interface SmartPaddingAssistantProps {
  sourceFile: File;
  onApplyRecommendation: (
    algorithm: PaddingAlgorithm,
    borderColor: string,
    sides: PaddingSides
  ) => void;
}

const TASKS: Array<{ value: VisionTask; label: string }> = [
  { value: "classification", label: "Image Classification (CNN / ViT)" },
  { value: "object_detection", label: "Object Detection (YOLO / SSD)" },
  { value: "segmentation", label: "Image Segmentation (U-Net)" },
  { value: "filtering", label: "Spatial Image Filtering / Edges" },
  { value: "general", label: "General Image Preprocessing" },
];

export function SmartPaddingAssistant({
  sourceFile,
  onApplyRecommendation,
}: SmartPaddingAssistantProps) {
  const [task, setTask] = useState<VisionTask>("classification");
  const [recommendation, setRecommendation] =
    useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    recommendPaddingTask(sourceFile, task, controller.signal)
      .then((res) => setRecommendation(res))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to compute recommendation."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [sourceFile, task]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Smart Padding Assistant
            </h3>
            <p className="text-[11px] text-slate-500">
              Transparent rule-based CV advisor
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-medium text-violet-700">
          <Cpu className="h-3 w-3" />
          Rule-Based Engine
        </span>
      </div>

      <div className="mt-4">
        <label
          htmlFor="cv-task-select"
          className="block text-xs font-medium text-slate-700"
        >
          Intended Computer Vision Application
        </label>
        <select
          id="cv-task-select"
          value={task}
          onChange={(e) => setTask(e.target.value as VisionTask)}
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
        >
          {TASKS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {loading && (
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
          Evaluating image dimensions and task heuristics...
        </div>
      )}

      {error && (
        <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
      )}

      {recommendation && !loading && (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium text-blue-700 uppercase">
                  Recommended Strategy
                </span>
                <div className="text-sm font-bold text-slate-900">
                  {ALGORITHM_META[recommendation.recommended_algorithm].label}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onApplyRecommendation(
                    recommendation.recommended_algorithm,
                    recommendation.recommended_color,
                    recommendation.suggested_padding
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" />
                Apply Recommendation
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-700">
              {recommendation.reasoning}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
              <span className="rounded bg-white px-2 py-0.5 font-mono ring-1 ring-slate-200">
                Aspect Ratio: {recommendation.aspect_ratio}:1
              </span>
              <span className="rounded bg-white px-2 py-0.5 font-mono ring-1 ring-slate-200">
                Suggested Pad: {recommendation.suggested_padding.top}/
                {recommendation.suggested_padding.bottom}/
                {recommendation.suggested_padding.left}/
                {recommendation.suggested_padding.right}px
              </span>
              {recommendation.suggested_target_size && (
                <span className="rounded bg-white px-2 py-0.5 font-mono ring-1 ring-slate-200">
                  Target: {recommendation.suggested_target_size.width}×
                  {recommendation.suggested_target_size.height}
                </span>
              )}
            </div>
          </div>

          {/* Transparent Rules Evaluated */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] font-semibold text-slate-700 uppercase">
              Rules Evaluated
            </div>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
              {recommendation.rules_evaluated.map((rule, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
              {recommendation.engine_note}
            </p>
          </div>

          {/* Alternatives */}
          <div>
            <div className="text-[11px] font-semibold text-slate-600 uppercase">
              Alternative Methods
            </div>
            <div className="mt-1.5 space-y-1.5">
              {recommendation.alternatives.map((alt) => (
                <div
                  key={alt.algorithm}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {alt.label}:
                    </span>{" "}
                    <span className="text-slate-600">{alt.reason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyRecommendation(
                        alt.algorithm,
                        recommendation.recommended_color,
                        recommendation.suggested_padding
                      )
                    }
                    className="shrink-0 text-[11px] font-semibold text-blue-600 hover:text-blue-800"
                  >
                    Use
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
