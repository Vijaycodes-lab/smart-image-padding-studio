import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  EmptyImagePrompt,
  ErrorAlert,
  SectionHeader,
  StatCard,
} from "../components/common/UiPrimitives";
import { analyzePaddingMetrics } from "../services/api";
import type {
  AnalyticsResponse,
  ImageInspection,
  NavSection,
  SampleImageItem,
  StudioConfig,
} from "../types/studio";
import { ALGORITHM_META, formatBytes } from "../utils/formatters";

interface ImageAnalyticsPageProps {
  sourceFile: File | null;
  inspection: ImageInspection | null;
  samples: SampleImageItem[];
  config: StudioConfig;
  onSelectSample: (sample: SampleImageItem) => Promise<void>;
  onNavigate: (nav: NavSection) => void;
}

export function ImageAnalyticsPage({
  sourceFile,
  inspection,
  samples,
  config,
  onSelectSample,
  onNavigate,
}: ImageAnalyticsPageProps) {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sourceFile) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    analyzePaddingMetrics(sourceFile, config, controller.signal)
      .then((res) => setAnalytics(res))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to compute analytics."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [sourceFile, config]);

  if (!sourceFile || !inspection) {
    return (
      <div>
        <SectionHeader
          title="Image Analytics Dashboard"
          subtitle="Quantitative pixel counts, memory size changes, and intensity histograms computed from real image arrays."
        />
        <EmptyImagePrompt
          samples={samples}
          onNavigate={onNavigate}
          onSelectSample={onSelectSample}
        />
      </div>
    );
  }

  const pixelBreakdownData = analytics
    ? [
        {
          name: "Original Image",
          Pixels: analytics.original_pixel_count,
          Bytes: analytics.original_file_size_bytes,
        },
        {
          name: "Added Border",
          Pixels: analytics.added_pixel_count,
          Bytes: Math.max(0, analytics.file_size_delta_bytes),
        },
        {
          name: "Total Padded",
          Pixels: analytics.processed_pixel_count,
          Bytes: analytics.processed_file_size_bytes,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Image Analytics Dashboard"
        subtitle={`Live pixel & byte telemetry for ${inspection.filename} under ${ALGORITHM_META[config.mode].label}.`}
        actions={
          loading ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-blue-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Computing metrics...
            </span>
          ) : undefined
        }
      />

      <ErrorAlert message={error} />

      {analytics && (
        <>
          {/* Stat Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Dimensions Change"
              value={`${analytics.original_width}×${analytics.original_height} → ${analytics.processed_width}×${analytics.processed_height}`}
              hint={`Pad T/B/L/R: ${analytics.padding.top}/${analytics.padding.bottom}/${analytics.padding.left}/${analytics.padding.right}px`}
              accent="blue"
            />
            <StatCard
              label="Pixel Expansion"
              value={`+${analytics.added_pixel_count.toLocaleString()} px`}
              hint={`+${analytics.added_pixel_percentage}% (${analytics.original_pixel_count.toLocaleString()} → ${analytics.processed_pixel_count.toLocaleString()})`}
              accent="violet"
            />
            <StatCard
              label="File Size Before → After"
              value={`${formatBytes(analytics.original_file_size_bytes)} → ${formatBytes(analytics.processed_file_size_bytes)}`}
              hint={`Delta: ${analytics.file_size_delta_bytes >= 0 ? "+" : ""}${formatBytes(analytics.file_size_delta_bytes)}`}
              accent="emerald"
            />
            <StatCard
              label="Algorithm & Luminance"
              value={ALGORITHM_META[analytics.selected_algorithm].label}
              hint={`Mean ${analytics.mean_hex} · Edge ${analytics.edge_average_hex} · Luma ${analytics.brightness}`}
              accent="slate"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Pixel Count Breakdown
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                Exact original, newly generated border, and final pixel counts
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pixelBreakdownData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="Pixels" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Intensity Distribution Histogram (16 Bins)
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                Comparing pixel luminance percentages before vs. after padding
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.histogram}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bin_label"
                      tick={{ fontSize: 10 }}
                      interval={2}
                    />
                    <YAxis unit="%" tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="original_pct"
                      name="Original %"
                      stroke="#2563eb"
                      fill="#93c5fd"
                      fillOpacity={0.35}
                    />
                    <Area
                      type="monotone"
                      dataKey="processed_pct"
                      name="Processed %"
                      stroke="#7c3aed"
                      fill="#c4b5fd"
                      fillOpacity={0.35}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
