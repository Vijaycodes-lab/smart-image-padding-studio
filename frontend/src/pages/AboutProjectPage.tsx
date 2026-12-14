import { SectionHeader } from "../components/common/UiPrimitives";

export function AboutProjectPage() {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="About Smart Image Padding Studio"
        subtitle="Third-Year Bachelor of Engineering Computer Vision & Image Preprocessing Platform."
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="text-base font-semibold text-slate-900">
          Project Identity &amp; Purpose
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          <strong>Smart Image Padding Studio</strong> bridges theoretical
          computer vision concepts with practical machine learning preprocessing.
          Rather than treating borders as decorative CSS styling, every padded
          output, pixel matrix inspection, histogram, and PDF report is computed
          directly from real OpenCV &amp; NumPy image arrays on a modular
          FastAPI backend.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-semibold text-slate-900 uppercase">
              Frontend Architecture
            </h4>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              <li>• React 19 + TypeScript + Vite</li>
              <li>• Tailwind CSS clean light-theme SaaS layout</li>
              <li>• Recharts for real-time pixel &amp; histogram charts</li>
              <li>• Lucide icons &amp; shared session image context</li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-semibold text-slate-900 uppercase">
              Backend &amp; CV Pipeline
            </h4>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              <li>• Python + FastAPI REST API</li>
              <li>• OpenCV (cv2.copyMakeBorder, cv2.resize) + NumPy</li>
              <li>• Pillow + Matplotlib + ReportLab PDF reporting</li>
              <li>• Pytest automated suite verifying pixels &amp; math</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-900">
          REST API Endpoints
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
              <tr>
                <th className="py-2 pr-4 font-medium">Method &amp; Route</th>
                <th className="py-2 font-medium">Responsibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2 pr-4 font-mono text-blue-700">
                  GET /api/health
                </td>
                <td className="py-2">Service connectivity &amp; version check</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono text-blue-700">
                  POST /api/images/inspect &amp; GET /api/images/samples
                </td>
                <td className="py-2">
                  Magic-byte validation, metadata readout &amp; built-in CV samples
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono text-blue-700">
                  POST /api/padding/apply &amp; /compare
                </td>
                <td className="py-2">
                  Single-mode OpenCV padding &amp; simultaneous 4-in-1 output
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono text-blue-700">
                  POST /api/padding/pixels
                </td>
                <td className="py-2">
                  Pixel Explorer slice with origin coordinates &amp; RGB/intensity values
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono text-blue-700">
                  POST /api/padding/preprocess
                </td>
                <td className="py-2">
                  Aspect-ratio-preserving resize + exact-dimension padding
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono text-blue-700">
                  POST /api/analytics/analyze &amp; /recommend
                </td>
                <td className="py-2">
                  Pixel/byte telemetry, histograms, and rule-based Smart Assistant
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono text-blue-700">
                  POST /api/reports/zip &amp; /pdf
                </td>
                <td className="py-2">
                  In-memory ZIP archive &amp; multi-page ReportLab PDF comparison report
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
