import { useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  Cpu,
  FileDown,
  Grid3X3,
  Info,
  Layers,
  LayoutDashboard,
  Menu,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type { ImageInspection, NavSection } from "../types/studio";

interface DashboardLayoutProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  backendOnline: boolean | null;
  inspection: ImageInspection | null;
  onResetSettings: () => void;
  onClearImage: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "studio", label: "Image Padding Studio", icon: SlidersHorizontal },
  { id: "pixels", label: "Pixel Explorer", icon: Grid3X3 },
  { id: "preprocess", label: "Smart Preprocessing", icon: Cpu },
  { id: "compare", label: "Algorithm Comparison", icon: Layers },
  { id: "analytics", label: "Image Analytics", icon: BarChart3 },
  { id: "learn", label: "Learn Image Padding", icon: BookOpen },
  { id: "reports", label: "Reports & Downloads", icon: FileDown },
  { id: "about", label: "About Project", icon: Info },
];

export function DashboardLayout({
  activeNav,
  onSelectNav,
  backendOnline,
  inspection,
  onResetSettings,
  onClearImage,
  children,
}: DashboardLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3 py-5">
      <div>
        {/* Brand */}
        <div className="mb-6 flex items-center gap-2.5 px-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-sm">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-slate-900">
              Smart Padding Studio
            </div>
            <div className="truncate text-[11px] font-medium text-slate-500">
              CV &amp; Preprocessing Lab
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectNav(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition ${
                  active
                    ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-blue-600" : "text-slate-400"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Engine Badge */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <span
            className={`h-2 w-2 rounded-full ${
              backendOnline === true
                ? "bg-emerald-500"
                : backendOnline === false
                  ? "bg-rose-500"
                  : "bg-amber-400 animate-pulse"
            }`}
          />
          <span>
            {backendOnline === true
              ? "OpenCV Engine Online"
              : backendOnline === false
                ? "Backend Disconnected"
                : "Connecting to API..."}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          FastAPI + OpenCV + NumPy
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 border-r border-slate-200 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3 right-3 rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-5 py-3 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="text-xs font-semibold tracking-wide text-blue-700 uppercase">
                Smart Image Padding Studio
              </div>
              <p className="text-[11px] text-slate-500">
                Explore. Analyze. Compare. Understand Image Padding.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {inspection && (
              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700 sm:flex">
                <span className="max-w-36 truncate font-medium">
                  {inspection.filename}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {inspection.width}×{inspection.height}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={onResetSettings}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
              Reset Settings
            </button>

            {inspection && (
              <button
                type="button"
                onClick={onClearImage}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                Clear Image
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-5 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
