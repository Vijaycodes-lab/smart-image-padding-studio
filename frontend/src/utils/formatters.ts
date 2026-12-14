import type { PaddingAlgorithm } from "../types/studio";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export const ALGORITHM_META: Record<
  PaddingAlgorithm,
  {
    label: string;
    cvFlag: string;
    pattern: string;
    summary: string;
    accentClass: string;
  }
> = {
  constant: {
    label: "Constant Padding",
    cvFlag: "cv2.BORDER_CONSTANT",
    pattern: "ccc | abcdef | ccc",
    summary: "Fills border pixels with a fixed user-selected RGB/Hex value.",
    accentClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  replicate: {
    label: "Replicate Padding",
    cvFlag: "cv2.BORDER_REPLICATE",
    pattern: "aaa | abcdef | fff",
    summary: "Repeats the outermost edge pixel outward across the border.",
    accentClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  reflect: {
    label: "Reflect Padding",
    cvFlag: "cv2.BORDER_REFLECT",
    pattern: "cba | abcdef | fed",
    summary: "Mirrors image border pixels including the boundary pixel itself.",
    accentClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  reflect_101: {
    label: "Reflect 101 Padding",
    cvFlag: "cv2.BORDER_REFLECT_101",
    pattern: "dcb | abcdef | edc",
    summary: "Mirrors smoothly around the boundary pixel without repeating it.",
    accentClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
};

export const COLOR_PRESETS: Array<{ name: string; hex: string }> = [
  { name: "Black", hex: "#000000" },
  { name: "White", hex: "#ffffff" },
  { name: "YOLO Gray", hex: "#808080" },
  { name: "Deep Navy", hex: "#0f172a" },
  { name: "Royal Blue", hex: "#2563eb" },
  { name: "Violet", hex: "#7c3aed" },
];
