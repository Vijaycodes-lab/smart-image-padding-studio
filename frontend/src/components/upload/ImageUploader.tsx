import { useRef, useState } from "react";
import { CheckCircle2, Loader2, Trash2, UploadCloud } from "lucide-react";
import type { ImageInspection, SampleImageItem } from "../../types/studio";
import { formatBytes } from "../../utils/formatters";

interface ImageUploaderProps {
  inspection: ImageInspection | null;
  samples: SampleImageItem[];
  isInspecting: boolean;
  onUploadFile: (file: File) => Promise<void>;
  onSelectSample: (sample: SampleImageItem) => Promise<void>;
  onClearImage: () => void;
}

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const ALLOWED_EXT = /\.(png|jpe?g|webp)$/i;

export function ImageUploader({
  inspection,
  samples,
  isInspecting,
  onUploadFile,
  onSelectSample,
  onClearImage,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  const validateAndLoad = (file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type) && !ALLOWED_EXT.test(file.name)) {
      setClientError("Unsupported format. Upload PNG, JPG, JPEG, or WEBP.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setClientError("File exceeds the 20 MB upload limit.");
      return;
    }
    setClientError(null);
    void onUploadFile(file);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Dropzone */}
        <div className="lg:col-span-7">
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              validateAndLoad(e.dataTransfer.files?.[0]);
            }}
            className={`flex h-full min-h-56 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragging
                ? "border-blue-500 bg-blue-50/70"
                : "border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/80"
            }`}
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              {isInspecting ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <UploadCloud className="h-6 w-6" />
              )}
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              {isInspecting
                ? "Inspecting image with OpenCV..."
                : "Drag & drop an image, or click to browse"}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Supports PNG, JPG, JPEG, and WEBP up to 20 MB. Original image is
              preserved untouched.
            </p>
            <span className="mt-4 inline-flex items-center rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs">
              Select Image File
            </span>

            <input
              ref={inputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                validateAndLoad(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          {clientError && (
            <p className="mt-2 text-xs font-medium text-rose-600">
              {clientError}
            </p>
          )}
        </div>

        {/* Active Image Metadata Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Source Image Inspector
            </h3>
            {inspection && (
              <button
                type="button"
                onClick={onClearImage}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>

          {inspection ? (
            <div className="mt-4 space-y-4">
              <div className="checkerboard-light flex h-32 items-center justify-center overflow-hidden rounded-xl border border-slate-200 p-2">
                <img
                  src={inspection.preview_url}
                  alt={inspection.filename}
                  className="max-h-full max-w-full rounded object-contain"
                />
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div>
                  <dt className="text-slate-500">Filename</dt>
                  <dd className="truncate font-medium text-slate-900">
                    {inspection.filename}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Dimensions</dt>
                  <dd className="font-mono font-medium text-slate-900">
                    {inspection.width} × {inspection.height} px
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Color Channels</dt>
                  <dd className="font-medium text-slate-900">
                    {inspection.color_space} ({inspection.channels}ch)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Format &amp; Size</dt>
                  <dd className="font-medium text-slate-900">
                    {inspection.format.toUpperCase()} ·{" "}
                    {formatBytes(inspection.file_size_bytes)}
                  </dd>
                </div>
              </dl>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Original pixel matrix locked &amp; preserved
              </div>
            </div>
          ) : (
            <div className="mt-8 text-center text-xs text-slate-500">
              Upload an image or choose a sample below to inspect its exact
              dimensions, channels, format, and byte size.
            </div>
          )}
        </div>
      </div>

      {/* Built-in Sample Images */}
      {samples.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Sample Computer Vision Images
              </h3>
              <p className="text-xs text-slate-500">
                One-click test images generated by OpenCV for immediate
                experimentation.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {samples.map((sample) => {
              const isSelected = inspection?.filename === sample.filename;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => void onSelectSample(sample)}
                  className={`flex flex-col rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? "border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/30"
                      : "border-slate-200 bg-slate-50/50 hover:border-blue-300 hover:bg-white"
                  }`}
                >
                  <div className="checkerboard-light mb-2.5 flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-slate-200">
                    <img
                      src={sample.preview_url}
                      alt={sample.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-slate-900">
                      {sample.name}
                    </span>
                    <span className="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      {sample.width}×{sample.height}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500">
                    {sample.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
