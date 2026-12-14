import type { ReactNode } from "react";
import { AlertCircle, HelpCircle, ImagePlus } from "lucide-react";
import type { NavSection, SampleImageItem } from "../../types/studio";

export function SectionHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  accent = "blue",
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: "blue" | "violet" | "emerald" | "slate";
}) {
  const accentMap = {
    blue: "border-l-blue-600",
    violet: "border-l-violet-600",
    emerald: "border-l-emerald-600",
    slate: "border-l-slate-400",
  };
  return (
    <div
      className={`rounded-xl border border-slate-200 border-l-4 ${accentMap[accent]} bg-white p-4 shadow-xs`}
    >
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function InfoTooltip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex cursor-help items-center align-middle">
      <HelpCircle className="h-3.5 w-3.5 text-slate-400 transition group-hover:text-blue-600" />
      <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 hidden w-56 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] leading-snug text-white shadow-lg group-hover:block">
        {text}
      </span>
    </span>
  );
}

export function ErrorAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyImagePrompt({
  samples,
  onNavigate,
  onSelectSample,
}: {
  samples: SampleImageItem[];
  onNavigate: (nav: NavSection) => void;
  onSelectSample: (sample: SampleImageItem) => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        <ImagePlus className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-900">
        No active image in this session
      </h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
        Upload an image on the Dashboard or Padding Studio, or pick one of the
        built-in CV calibration samples below to get started immediately.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => onNavigate("dashboard")}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
        >
          Go to Upload Center
        </button>
        {samples.slice(0, 3).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelectSample(s)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            Load {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}
