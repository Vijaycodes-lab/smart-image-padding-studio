import {
  ArrowRight,
  BarChart3,
  Cpu,
  FileDown,
  Grid3X3,
  History,
  Layers,
  SlidersHorizontal,
} from "lucide-react";
import {
  ErrorAlert,
  SectionHeader,
  StatCard,
} from "../components/common/UiPrimitives";
import { ImageUploader } from "../components/upload/ImageUploader";
import type {
  ImageInspection,
  NavSection,
  PadResultMeta,
  SampleImageItem,
  SessionHistoryEntry,
  StudioConfig,
} from "../types/studio";
import { ALGORITHM_META, formatBytes } from "../utils/formatters";

interface DashboardPageProps {
  inspection: ImageInspection | null;
  samples: SampleImageItem[];
  config: StudioConfig;
  padMeta: PadResultMeta | null;
  history: SessionHistoryEntry[];
  isInspecting: boolean;
  error: string | null;
  onUploadFile: (file: File) => Promise<void>;
  onSelectSample: (sample: SampleImageItem) => Promise<void>;
  onClearImage: () => void;
  onNavigate: (nav: NavSection) => void;
}

const WORKFLOW_CARDS: Array<{
  nav: NavSection;
  title: string;
  desc: string;
  icon: typeof SlidersHorizontal;
}> = [
  {
    nav: "studio",
    title: "Image Padding Studio",
    desc: "Tune Top/Bottom/Left/Right widths & custom colors with live OpenCV preview.",
    icon: SlidersHorizontal,
  },
  {
    nav: "compare",
    title: "4-in-1 Comparison",
    desc: "Compare Constant, Replicate, Reflect & Reflect 101 side-by-side with zoom.",
    icon: Layers,
  },
  {
    nav: "pixels",
    title: "Pixel Explorer",
    desc: "Inspect real pixel grids and distinguish original vs generated border values.",
    icon: Grid3X3,
  },
  {
    nav: "preprocess",
    title: "Smart Preprocessing",
    desc: "Resize & pad to exact CNN/YOLO dimensions (224×224, 512×512, 640×640).",
    icon: Cpu,
  },
  {
    nav: "analytics",
    title: "Image Analytics",
    desc: "Explore pixel expansion percentages, byte deltas, and intensity histograms.",
    icon: BarChart3,
  },
  {
    nav: "reports",
    title: "Reports & Downloads",
    desc: "Export individual outputs, full 4-mode ZIP bundles, or a ReportLab PDF.",
    icon: FileDown,
  },
];

export function DashboardPage({
  inspection,
  samples,
  config,
  padMeta,
  history,
  isInspecting,
  error,
  onUploadFile,
  onSelectSample,
  onClearImage,
  onNavigate,
}: DashboardPageProps) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Computer Vision Workspace"
        subtitle="Upload an image or select a calibration sample to explore OpenCV border padding, pixel matrices, and fixed-size preprocessing."
      />

      <ErrorAlert message={error} />

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Source Image"
          value={
            inspection
              ? `${inspection.width} × ${inspection.height} px`
              : "None Selected"
          }
          hint={
            inspection
              ? `${inspection.color_space} · ${formatBytes(inspection.file_size_bytes)}`
              : "Upload PNG, JPG, or WEBP"
          }
          accent="blue"
        />
        <StatCard
          label="Active Algorithm"
          value={ALGORITHM_META[config.mode].label}
          hint={ALGORITHM_META[config.mode].cvFlag}
          accent="violet"
        />
        <StatCard
          label="Padded Canvas Size"
          value={
            padMeta
              ? `${padMeta.outputWidth} × ${padMeta.outputHeight} px`
              : "—"
          }
          hint={`Pad T/B/L/R: ${config.sides.top}/${config.sides.bottom}/${config.sides.left}/${config.sides.right}px`}
          accent="emerald"
        />
        <StatCard
          label="Session Operations"
          value={`${history.length} Recorded`}
          hint="All outputs generated via OpenCV"
          accent="slate"
        />
      </div>

      {/* Module A: Image Upload & Samples */}
      <ImageUploader
        inspection={inspection}
        samples={samples}
        isInspecting={isInspecting}
        onUploadFile={onUploadFile}
        onSelectSample={onSelectSample}
        onClearImage={onClearImage}
      />

      {/* Quick Module Shortcuts */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          Platform Modules
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {WORKFLOW_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.nav}
                type="button"
                onClick={() => onNavigate(card.nav)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-blue-300 hover:shadow-sm"
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Icon className="h-4 w-4" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {card.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {card.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Session Processing History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900">
            Session Processing History
          </h3>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-slate-500">
            Actions such as loading images, exporting padded outputs,
            preprocessing, and downloading reports appear here during your
            session.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3 font-medium">Time</th>
                  <th className="py-2 pr-3 font-medium">Action</th>
                  <th className="py-2 pr-3 font-medium">Image</th>
                  <th className="py-2 pr-3 font-medium">Algorithm</th>
                  <th className="py-2 pr-3 font-medium">Dimensions</th>
                  <th className="py-2 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-500">
                      {item.timestamp}
                    </td>
                    <td className="py-2 pr-3 font-medium text-slate-900">
                      {item.action}
                    </td>
                    <td className="py-2 pr-3">{item.filename}</td>
                    <td className="py-2 pr-3 font-mono text-[11px]">
                      {item.algorithm}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px]">
                      {item.dimensions}
                    </td>
                    <td className="py-2 text-slate-500">{item.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
