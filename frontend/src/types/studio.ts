export type NavSection =
  | "dashboard"
  | "studio"
  | "pixels"
  | "preprocess"
  | "compare"
  | "analytics"
  | "learn"
  | "reports"
  | "about";

export type PaddingAlgorithm =
  | "constant"
  | "replicate"
  | "reflect"
  | "reflect_101";

export type VisionTask =
  | "classification"
  | "object_detection"
  | "segmentation"
  | "filtering"
  | "general";

export type OutputFormat = "png" | "jpeg" | "webp";

export interface PaddingSides {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface StudioConfig {
  mode: PaddingAlgorithm;
  sides: PaddingSides;
  linkSides: boolean;
  borderColor: string;
  outputFormat: OutputFormat;
  quality: number;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

export interface ImageInspection {
  filename: string;
  width: number;
  height: number;
  channels: number;
  format: string;
  color_space: string;
  file_size_bytes: number;
  preview_url: string;
}

export interface SampleImageItem {
  id: string;
  name: string;
  description: string;
  filename: string;
  color_space: string;
  width: number;
  height: number;
  channels: number;
  file_size_bytes: number;
  preview_url: string;
}

export interface PadResultMeta {
  originalWidth: number;
  originalHeight: number;
  outputWidth: number;
  outputHeight: number;
  paddingTop: number;
  paddingBottom: number;
  paddingLeft: number;
  paddingRight: number;
}

export interface ComparisonCardResult {
  algorithm: PaddingAlgorithm;
  label: string;
  description: string;
  width: number;
  height: number;
  file_size_bytes: number;
  image_url: string;
}

export interface CompareAllResponse {
  original: {
    width: number;
    height: number;
    channels: number;
    color_space: string;
    file_size_bytes: number;
    image_url: string;
  };
  padding: PaddingSides;
  border_color: string;
  results: ComparisonCardResult[];
}

export interface PixelCell {
  x: number;
  y: number;
  is_padded: boolean;
  region: "original" | "top" | "bottom" | "left" | "right" | "corner";
  values: number[];
  hex: string;
  source_x: number | null;
  source_y: number | null;
}

export interface PixelGridResponse {
  algorithm: PaddingAlgorithm;
  start_x: number;
  start_y: number;
  grid_width: number;
  grid_height: number;
  padded_width: number;
  padded_height: number;
  original_width: number;
  original_height: number;
  channels: number;
  is_grayscale: boolean;
  padding: PaddingSides;
  explanation: string;
  cells: PixelCell[][];
}

export interface PreprocessResponse {
  original_width: number;
  original_height: number;
  resized_width: number;
  resized_height: number;
  target_width: number;
  target_height: number;
  scale_ratio: number;
  preserve_aspect_ratio: boolean;
  algorithm: PaddingAlgorithm;
  padding: PaddingSides;
  file_size_bytes: number;
  image_url: string;
}

export interface HistogramBin {
  bin_label: string;
  original_pct: number;
  processed_pct: number;
}

export interface AnalyticsResponse {
  original_width: number;
  original_height: number;
  processed_width: number;
  processed_height: number;
  original_pixel_count: number;
  processed_pixel_count: number;
  added_pixel_count: number;
  added_pixel_percentage: number;
  padding: PaddingSides;
  original_file_size_bytes: number;
  processed_file_size_bytes: number;
  file_size_delta_bytes: number;
  selected_algorithm: PaddingAlgorithm;
  channels: number;
  color_space: string;
  mean_rgb: [number, number, number];
  mean_hex: string;
  brightness: number;
  edge_average_rgb: [number, number, number];
  edge_average_hex: string;
  histogram: HistogramBin[];
}

export interface RecommendationResponse {
  task: VisionTask;
  recommended_algorithm: PaddingAlgorithm;
  recommended_color: string;
  suggested_padding: PaddingSides;
  suggested_target_size: { width: number; height: number } | null;
  aspect_ratio: number;
  reasoning: string;
  rules_evaluated: string[];
  alternatives: Array<{
    algorithm: PaddingAlgorithm;
    label: string;
    reason: string;
  }>;
  engine_note: string;
}

export interface SessionHistoryEntry {
  id: string;
  timestamp: string;
  action: string;
  filename: string;
  algorithm: PaddingAlgorithm;
  dimensions: string;
  details: string;
}
