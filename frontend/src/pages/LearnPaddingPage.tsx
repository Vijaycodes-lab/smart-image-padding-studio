import { PaddingAnimator } from "../components/animation/PaddingAnimator";
import { SectionHeader } from "../components/common/UiPrimitives";
import type { PaddingAlgorithm } from "../types/studio";
import { ALGORITHM_META } from "../utils/formatters";

const FUNDAMENTALS = [
  {
    title: "What is a Digital Image?",
    body: "To a computer, an image is a 2D or 3D numerical matrix (NumPy array) of brightness values. Its size is expressed as Height × Width × Channels.",
  },
  {
    title: "What is a Pixel?",
    body: "A pixel (picture element) is the smallest unit of an image at coordinate (x, y). Each pixel stores integer intensity values between 0 (darkest) and 255 (brightest) in 8-bit images.",
  },
  {
    title: "RGB vs. Grayscale Images",
    body: "Grayscale images have 1 channel (shape H×W), storing only light intensity. Color RGB images have 3 channels (Red, Green, Blue; shape H×W×3). Note: OpenCV stores color channels in BGR order internally.",
  },
  {
    title: "What is Image Padding?",
    body: "Image padding expands an image's spatial dimensions by adding extra rows and columns of pixels around its top, bottom, left, and right boundaries without cropping the original content.",
  },
  {
    title: "Why is Padding Required?",
    body: "1) Convolutional filters shrink feature maps unless borders are padded. 2) Deep learning models expect fixed input sizes (e.g., 224×224 or 640×640). 3) Preserves aspect ratio without distorting objects.",
  },
  {
    title: "Applications in CNNs & Vision",
    body: "Used in 'same' convolution layers (ResNet, U-Net), YOLO object-detection letterboxing, sliding-window edge filters (Sobel, Gaussian blur), and batching variable-resolution datasets.",
  },
];

export function LearnPaddingPage() {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Learn Computer Vision — Image Padding"
        subtitle="Beginner-friendly foundations, mathematical border patterns, and interactive step-by-step visualization."
      />

      {/* Module H: Step-by-Step Padding Animation */}
      <PaddingAnimator />

      {/* Core Concepts Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {FUNDAMENTALS.map((card) => (
          <div
            key={card.title}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              {card.title}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {card.body}
            </p>
          </div>
        ))}
      </div>

      {/* Four OpenCV Algorithms Deep Dive */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="text-base font-semibold text-slate-900">
          Comparing the Four OpenCV Padding Algorithms
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          Given an original 1D pixel sequence{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">
            a b c d e f
          </code>
          , here is how each OpenCV constant generates 3 border pixels on both
          sides:
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {(Object.keys(ALGORITHM_META) as PaddingAlgorithm[]).map((key) => {
            const meta = ALGORITHM_META[key];
            return (
              <div
                key={key}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {meta.label}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${meta.accentClass}`}
                  >
                    {meta.cvFlag}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{meta.summary}</p>
                <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold text-slate-800">
                  {meta.pattern}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
