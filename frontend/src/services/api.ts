import type {
  AnalyticsResponse,
  CompareAllResponse,
  HealthResponse,
  ImageInspection,
  OutputFormat,
  PadResultMeta,
  PaddingAlgorithm,
  PaddingSides,
  PixelGridResponse,
  PreprocessResponse,
  RecommendationResponse,
  SampleImageItem,
  StudioConfig,
  VisionTask,
} from "../types/studio";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      detail?: string | Array<{ msg?: string; message?: string }>;
    };
    if (typeof body.detail === "string") {
      return body.detail;
    }
    if (Array.isArray(body.detail) && body.detail.length > 0) {
      return body.detail
        .map((item) => item.message ?? item.msg ?? "Invalid input")
        .join("; ");
    }
  } catch {
    // Non-JSON error body
  }
  return `Request failed with HTTP ${response.status}`;
}

export async function fetchHealthStatus(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE_URL}/health`);
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.json() as Promise<HealthResponse>;
}

export async function fetchSamples(): Promise<SampleImageItem[]> {
  const res = await fetch(`${API_BASE_URL}/images/samples`);
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  const data = (await res.json()) as { samples: SampleImageItem[] };
  return data.samples;
}

export async function fetchSampleAsFile(
  sampleId: string,
  filename: string
): Promise<File> {
  const res = await fetch(`${API_BASE_URL}/images/samples/${sampleId}`);
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  const blob = await res.blob();
  return new File([blob], filename, { type: "image/png" });
}

export async function inspectImage(
  file: File,
  signal?: AbortSignal
): Promise<ImageInspection> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE_URL}/images/inspect`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.json() as Promise<ImageInspection>;
}

export async function applyPadding(
  file: File,
  config: StudioConfig,
  signal?: AbortSignal
): Promise<{ blob: Blob; meta: PadResultMeta }> {
  const form = new FormData();
  form.append("file", file);
  form.append("mode", config.mode);
  form.append("top", String(config.sides.top));
  form.append("bottom", String(config.sides.bottom));
  form.append("left", String(config.sides.left));
  form.append("right", String(config.sides.right));
  form.append("border_color", config.borderColor);
  form.append("output_format", config.outputFormat);
  form.append("quality", String(config.quality));

  const res = await fetch(`${API_BASE_URL}/padding/apply`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));

  const blob = await res.blob();
  const readInt = (h: string): number => {
    const val = Number.parseInt(res.headers.get(h) ?? "0", 10);
    return Number.isNaN(val) ? 0 : val;
  };
  return {
    blob,
    meta: {
      originalWidth: readInt("X-Original-Width"),
      originalHeight: readInt("X-Original-Height"),
      outputWidth: readInt("X-Output-Width"),
      outputHeight: readInt("X-Output-Height"),
      paddingTop: readInt("X-Padding-Top"),
      paddingBottom: readInt("X-Padding-Bottom"),
      paddingLeft: readInt("X-Padding-Left"),
      paddingRight: readInt("X-Padding-Right"),
    },
  };
}

export async function compareAllPadding(
  file: File,
  sides: PaddingSides,
  borderColor: string,
  outputFormat: OutputFormat = "png",
  signal?: AbortSignal
): Promise<CompareAllResponse> {
  const form = new FormData();
  form.append("file", file);
  form.append("top", String(sides.top));
  form.append("bottom", String(sides.bottom));
  form.append("left", String(sides.left));
  form.append("right", String(sides.right));
  form.append("border_color", borderColor);
  form.append("output_format", outputFormat);

  const res = await fetch(`${API_BASE_URL}/padding/compare`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.json() as Promise<CompareAllResponse>;
}

export async function fetchPixelGrid(
  file: File,
  params: {
    mode: PaddingAlgorithm;
    sides: PaddingSides;
    borderColor: string;
    startX?: number;
    startY?: number;
    gridSize: number;
  },
  signal?: AbortSignal
): Promise<PixelGridResponse> {
  const form = new FormData();
  form.append("file", file);
  form.append("mode", params.mode);
  form.append("top", String(params.sides.top));
  form.append("bottom", String(params.sides.bottom));
  form.append("left", String(params.sides.left));
  form.append("right", String(params.sides.right));
  form.append("border_color", params.borderColor);
  form.append("grid_size", String(params.gridSize));
  if (params.startX !== undefined) form.append("start_x", String(params.startX));
  if (params.startY !== undefined) form.append("start_y", String(params.startY));

  const res = await fetch(`${API_BASE_URL}/padding/pixels`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.json() as Promise<PixelGridResponse>;
}

export async function preprocessFixedSize(
  file: File,
  params: {
    targetWidth: number;
    targetHeight: number;
    mode: PaddingAlgorithm;
    borderColor: string;
    preserveAspectRatio: boolean;
    outputFormat: OutputFormat;
  },
  signal?: AbortSignal
): Promise<PreprocessResponse> {
  const form = new FormData();
  form.append("file", file);
  form.append("target_width", String(params.targetWidth));
  form.append("target_height", String(params.targetHeight));
  form.append("mode", params.mode);
  form.append("border_color", params.borderColor);
  form.append("preserve_aspect_ratio", String(params.preserveAspectRatio));
  form.append("output_format", params.outputFormat);

  const res = await fetch(`${API_BASE_URL}/padding/preprocess`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.json() as Promise<PreprocessResponse>;
}

export async function analyzePaddingMetrics(
  file: File,
  config: StudioConfig,
  signal?: AbortSignal
): Promise<AnalyticsResponse> {
  const form = new FormData();
  form.append("file", file);
  form.append("mode", config.mode);
  form.append("top", String(config.sides.top));
  form.append("bottom", String(config.sides.bottom));
  form.append("left", String(config.sides.left));
  form.append("right", String(config.sides.right));
  form.append("border_color", config.borderColor);
  form.append("output_format", config.outputFormat);

  const res = await fetch(`${API_BASE_URL}/analytics/analyze`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.json() as Promise<AnalyticsResponse>;
}

export async function recommendPaddingTask(
  file: File,
  task: VisionTask,
  signal?: AbortSignal
): Promise<RecommendationResponse> {
  const form = new FormData();
  form.append("file", file);
  form.append("task", task);

  const res = await fetch(`${API_BASE_URL}/analytics/recommend`, {
    method: "POST",
    body: form,
    signal,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.json() as Promise<RecommendationResponse>;
}

export async function downloadZipBundle(
  file: File,
  sides: PaddingSides,
  borderColor: string,
  outputFormat: OutputFormat = "png"
): Promise<Blob> {
  const form = new FormData();
  form.append("file", file);
  form.append("top", String(sides.top));
  form.append("bottom", String(sides.bottom));
  form.append("left", String(sides.left));
  form.append("right", String(sides.right));
  form.append("border_color", borderColor);
  form.append("output_format", outputFormat);

  const res = await fetch(`${API_BASE_URL}/reports/zip`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.blob();
}

export async function downloadPdfReport(
  file: File,
  sides: PaddingSides,
  borderColor: string
): Promise<Blob> {
  const form = new FormData();
  form.append("file", file);
  form.append("top", String(sides.top));
  form.append("bottom", String(sides.bottom));
  form.append("left", String(sides.left));
  form.append("right", String(sides.right));
  form.append("border_color", borderColor);

  const res = await fetch(`${API_BASE_URL}/reports/pdf`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res));
  return res.blob();
}
