import { useState } from "react";
import {
  FileArchive,
  FileText,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import {
  EmptyImagePrompt,
  ErrorAlert,
  SectionHeader,
} from "../components/common/UiPrimitives";
import { downloadPdfReport, downloadZipBundle } from "../services/api";
import type {
  ImageInspection,
  NavSection,
  PadResultMeta,
  SampleImageItem,
  SessionHistoryEntry,
  StudioConfig,
} from "../types/studio";
import { triggerBlobDownload } from "../utils/formatters";

interface ReportsDownloadsPageProps {
  sourceFile: File | null;
  inspection: ImageInspection | null;
  samples: SampleImageItem[];
  config: StudioConfig;
  paddedBlob: Blob | null;
  padMeta: PadResultMeta | null;
  onSelectSample: (sample: SampleImageItem) => Promise<void>;
  onNavigate: (nav: NavSection) => void;
  onRecordHistory: (entry: Omit<SessionHistoryEntry, "id" | "timestamp">) => void;
}

export function ReportsDownloadsPage({
  sourceFile,
  inspection,
  samples,
  config,
  paddedBlob,
  padMeta,
  onSelectSample,
  onNavigate,
  onRecordHistory,
}: ReportsDownloadsPageProps) {
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!sourceFile || !inspection) {
    return (
      <div>
        <SectionHeader
          title="Reports & Downloads"
          subtitle="Export original images, individual padded results, a 4-algorithm ZIP archive, or a ReportLab PDF analysis report."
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

  const handleZip = async () => {
    setDownloadingZip(true);
    setError(null);
    try {
      const blob = await downloadZipBundle(
        sourceFile,
        config.sides,
        config.borderColor,
        config.outputFormat
      );
      triggerBlobDownload(blob, `${stem}_padding_bundle.zip`);
      onRecordHistory({
        action: "Downloaded ZIP Bundle",
        filename: inspection.filename,
        algorithm: config.mode,
        dimensions: padMeta
          ? `${padMeta.outputWidth}×${padMeta.outputHeight}px`
          : "—",
        details: "Original + all 4 padded outputs",
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ZIP export failed.");
    } finally {
      setDownloadingZip(false);
    }
  };

  const handlePdf = async () => {
    setDownloadingPdf(true);
    setError(null);
    try {
      const blob = await downloadPdfReport(
        sourceFile,
        config.sides,
        config.borderColor
      );
      triggerBlobDownload(blob, `${stem}_padding_report.pdf`);
      onRecordHistory({
        action: "Generated PDF Report",
        filename: inspection.filename,
        algorithm: config.mode,
        dimensions: padMeta
          ? `${padMeta.outputWidth}×${padMeta.outputHeight}px`
          : "—",
        details: "ReportLab multi-page CV report",
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "PDF generation failed.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Reports & Downloads"
        subtitle={`Export real processed artifacts for ${inspection.filename} (Padding T/B/L/R: ${config.sides.top}/${config.sides.bottom}/${config.sides.left}/${config.sides.right}px).`}
      />

      <ErrorAlert message={error} />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* PDF Report Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-blue-200 bg-white p-6 shadow-xs">
          <div>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <FileText className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              PDF Comparison Report (ReportLab)
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Generates a formatted engineering PDF containing your original
              image, all four OpenCV padded outputs, algorithm descriptions,
              dimensions &amp; pixel statistics, a Matplotlib 7×7 border pixel
              visualization, and comparison summary.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handlePdf()}
            disabled={downloadingPdf}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
          >
            {downloadingPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Building PDF Report...
              </>
            ) : (
              <>
                <FileText className="h-4 w-4" />
                Download PDF Report
              </>
            )}
          </button>
        </div>

        {/* ZIP Bundle Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-violet-200 bg-white p-6 shadow-xs">
          <div>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <FileArchive className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              All Four Padded Images (ZIP Bundle)
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Packages the original image plus Constant, Replicate, Reflect, and
              Reflect 101 outputs as 5 separate {config.outputFormat.toUpperCase()}{" "}
              files inside a single compressed ZIP archive.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleZip()}
            disabled={downloadingZip}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-violet-700 disabled:opacity-50"
          >
            {downloadingZip ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating ZIP Archive...
              </>
            ) : (
              <>
                <FileArchive className="h-4 w-4" />
                Download ZIP Archive
              </>
            )}
          </button>
        </div>

        {/* Individual Original & Active Padded Downloads */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Original Source Image
              </div>
              <div className="font-mono text-xs text-slate-500">
                {inspection.width}×{inspection.height}px · {inspection.filename}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => triggerBlobDownload(sourceFile, inspection.filename)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Download
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Active Padded Output ({config.mode})
              </div>
              <div className="font-mono text-xs text-slate-500">
                {padMeta
                  ? `${padMeta.outputWidth}×${padMeta.outputHeight}px`
                  : "Ready"}{" "}
                · {config.outputFormat.toUpperCase()}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={!paddedBlob}
            onClick={() => {
              if (!paddedBlob) return;
              triggerBlobDownload(paddedBlob, `${stem}_${config.mode}.${ext}`);
            }}
            className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Download
          </button>
        </div>
      </div>
    </div>
  );
}
