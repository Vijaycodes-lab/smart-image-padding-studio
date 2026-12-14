import { useCallback, useEffect, useRef, useState } from "react";
import {
  applyPadding,
  fetchHealthStatus,
  fetchSampleAsFile,
  fetchSamples,
  inspectImage,
} from "../services/api";
import type {
  ImageInspection,
  NavSection,
  PadResultMeta,
  PaddingAlgorithm,
  PaddingSides,
  SampleImageItem,
  SessionHistoryEntry,
  StudioConfig,
} from "../types/studio";

export const DEFAULT_STUDIO_CONFIG: StudioConfig = {
  mode: "reflect_101",
  sides: { top: 32, bottom: 32, left: 32, right: 32 },
  linkSides: true,
  borderColor: "#2563eb",
  outputFormat: "png",
  quality: 92,
};

const VALID_HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function useStudioSession() {
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>("dashboard");
  const [samples, setSamples] = useState<SampleImageItem[]>([]);

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<ImageInspection | null>(null);
  const [config, setConfig] = useState<StudioConfig>(DEFAULT_STUDIO_CONFIG);

  const [paddedPreviewUrl, setPaddedPreviewUrl] = useState<string | null>(null);
  const [paddedBlob, setPaddedBlob] = useState<Blob | null>(null);
  const [padMeta, setPadMeta] = useState<PadResultMeta | null>(null);

  const [isInspecting, setIsInspecting] = useState(false);
  const [isPadding, setIsPadding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SessionHistoryEntry[]>([]);

  const paddedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchHealthStatus()
      .then((res) => {
        if (!active) return;
        setBackendOnline(res.status === "ok");
      })
      .catch(() => {
        if (!active) return;
        setBackendOnline(false);
      });

    fetchSamples()
      .then((list) => {
        if (active) setSamples(list);
      })
      .catch(() => {
        // Non-fatal if backend offline initially
      });

    return () => {
      active = false;
      if (paddedUrlRef.current) URL.revokeObjectURL(paddedUrlRef.current);
    };
  }, []);

  const recordHistory = useCallback(
    (entry: Omit<SessionHistoryEntry, "id" | "timestamp">) => {
      setHistory((prev) => [
        {
          ...entry,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  const uploadFile = useCallback(
    async (file: File) => {
      setIsInspecting(true);
      setError(null);
      try {
        const info = await inspectImage(file);
        setSourceFile(file);
        setInspection(info);
        recordHistory({
          action: "Image Loaded",
          filename: info.filename,
          algorithm: config.mode,
          dimensions: `${info.width}×${info.height}px`,
          details: `${info.color_space} (${info.channels}ch)`,
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to inspect image.");
      } finally {
        setIsInspecting(false);
      }
    },
    [config.mode, recordHistory]
  );

  const loadSample = useCallback(
    async (sample: SampleImageItem) => {
      setIsInspecting(true);
      setError(null);
      try {
        const file = await fetchSampleAsFile(sample.id, sample.filename);
        await uploadFile(file);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load sample image.");
        setIsInspecting(false);
      }
    },
    [uploadFile]
  );

  const clearImage = useCallback(() => {
    if (paddedUrlRef.current) {
      URL.revokeObjectURL(paddedUrlRef.current);
      paddedUrlRef.current = null;
    }
    setSourceFile(null);
    setInspection(null);
    setPaddedPreviewUrl(null);
    setPaddedBlob(null);
    setPadMeta(null);
    setError(null);
  }, []);

  const updateConfig = useCallback(
    <K extends keyof StudioConfig>(key: K, value: StudioConfig[K]) => {
      setConfig((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const updateSide = useCallback((side: keyof PaddingSides, raw: number) => {
    const val = Math.max(0, Math.min(1000, Math.round(raw || 0)));
    setConfig((prev) => ({
      ...prev,
      sides: prev.linkSides
        ? { top: val, bottom: val, left: val, right: val }
        : { ...prev.sides, [side]: val },
    }));
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_STUDIO_CONFIG);
  }, []);

  const applyRecommendation = useCallback(
    (
      algorithm: PaddingAlgorithm,
      borderColor: string,
      sides: PaddingSides
    ) => {
      setConfig((prev) => ({
        ...prev,
        mode: algorithm,
        borderColor,
        sides,
        linkSides:
          sides.top === sides.bottom &&
          sides.left === sides.right &&
          sides.top === sides.left,
      }));
      setActiveNav("studio");
    },
    []
  );

  // Live debounced padding preview whenever sourceFile or config changes.
  useEffect(() => {
    if (!sourceFile) return;
    if (config.mode === "constant" && !VALID_HEX.test(config.borderColor.trim())) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsPadding(true);
      setError(null);

      applyPadding(sourceFile, config, controller.signal)
        .then(({ blob, meta }) => {
          if (controller.signal.aborted) return;
          if (paddedUrlRef.current) URL.revokeObjectURL(paddedUrlRef.current);
          const nextUrl = URL.createObjectURL(blob);
          paddedUrlRef.current = nextUrl;
          setPaddedPreviewUrl(nextUrl);
          setPaddedBlob(blob);
          setPadMeta(meta);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setError(err instanceof Error ? err.message : "Padding failed.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsPadding(false);
        });
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [sourceFile, config]);

  return {
    backendOnline,
    activeNav,
    setActiveNav,
    samples,
    sourceFile,
    inspection,
    config,
    paddedPreviewUrl,
    paddedBlob,
    padMeta,
    isInspecting,
    isPadding,
    error,
    setError,
    history,
    uploadFile,
    loadSample,
    clearImage,
    updateConfig,
    updateSide,
    resetConfig,
    applyRecommendation,
    recordHistory,
  };
}
