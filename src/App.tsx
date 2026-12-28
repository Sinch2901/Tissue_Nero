/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Header } from "./components/Header";
import { HeroSection } from "./components/HeroSection";
import { PatchQueue } from "./components/PatchQueue";
import { OpticalViewer } from "./components/OpticalViewer";
import { InspectorPanel } from "./components/InspectorPanel";
import { HowItWorksSection } from "./components/HowItWorksSection";
import { ReportSection } from "./components/ReportSection";
import {
  AnalysisResult,
  ApproximateRegion,
  PatchItem,
  ReviewerDecision,
} from "./types";
import {
  DISCLAIMER_TEXT,
  fileToBase64,
  SAMPLE_PATCHES,
  urlToBase64,
} from "./lib/samplePatches";
import { CLASSIFICATION_META, sortPatchesByPriority } from "./lib/classificationMeta";
import { LabelTooltip } from "./components/LabelTooltip";

const ACCEPTED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readImageDimensions(url: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const benchRef = useRef<HTMLElement | null>(null);
  const patchesRef = useRef<PatchItem[]>([]);

  const [patches, setPatches] = useState<PatchItem[]>([]);
  const [activePatchId, setActivePatchId] = useState<string | null>(null);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [showRegions, setShowRegions] = useState(true);
  const [magnifierEnabled, setMagnifierEnabled] = useState(true);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [isDraggingOverWindow, setIsDraggingOverWindow] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    region: ApproximateRegion;
    nonce: number;
  } | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  // Store original uploaded File objects outside React state for fast re-analysis
  const fileMapRef = useRef<Map<string, File>>(new Map());

  useEffect(() => {
    patchesRef.current = patches;
  }, [patches]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      for (const p of patchesRef.current) {
        if (p.source === "upload" && p.objectUrl.startsWith("blob:")) {
          URL.revokeObjectURL(p.objectUrl);
        }
      }
    };
  }, []);

  const sortedPatches = useMemo(() => sortPatchesByPriority(patches), [patches]);

  const activePatch = useMemo(
    () => patches.find((p) => p.id === activePatchId) ?? sortedPatches[0] ?? null,
    [patches, activePatchId, sortedPatches]
  );

  const activeIndex = useMemo(
    () => (activePatch ? sortedPatches.findIndex((p) => p.id === activePatch.id) : -1),
    [sortedPatches, activePatch]
  );

  const scrollToBench = useCallback(() => {
    benchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const analyzeSinglePatch = useCallback(async (patchId: string) => {
    const target = patchesRef.current.find((p) => p.id === patchId);
    if (!target) return;

    setPatches((prev) =>
      prev.map((p) =>
        p.id === patchId ? { ...p, status: "analyzing", error: undefined } : p
      )
    );

    try {
      let base64: string;
      let mimeType: string;

      const fileObj = fileMapRef.current.get(patchId);
      if (fileObj) {
        const encoded = await fileToBase64(fileObj);
        base64 = encoded.base64;
        mimeType = encoded.mimeType;
      } else {
        const encoded = await urlToBase64(target.objectUrl);
        base64 = encoded.base64;
        mimeType = target.mimeType || encoded.mimeType;
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          fileName: target.fileName,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof payload?.error === "string"
            ? payload.error
            : `Analysis failed (HTTP ${response.status}).`
        );
      }

      const analysis = payload as AnalysisResult;
      const isNotSuitable =
        analysis.classification === "not suitable" ||
        analysis.suitability_status === "not suitable";
      const safeAnalysis: AnalysisResult = isNotSuitable
        ? { ...analysis, classification: "not suitable", approximate_regions: [] }
        : analysis;

      setPatches((prev) =>
        prev.map((p) =>
          p.id === patchId
            ? {
                ...p,
                status: "complete",
                error: undefined,
                analysis: safeAnalysis,
              }
            : p
        )
      );
      if (isNotSuitable) {
        setSelectedRegionId(null);
      } else {
        setShowRegions(true);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unable to analyze this patch right now.";
      setPatches((prev) =>
        prev.map((p) =>
          p.id === patchId ? { ...p, status: "error", error: message } : p
        )
      );
    }
  }, []);

  const handleFilesAdded = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      if (!incoming.length) return;

      const validFiles: File[] = [];
      let skipped = 0;

      for (const file of incoming) {
        if (!ACCEPTED_MIME_TYPES.has(file.type) || file.size > 10 * 1024 * 1024) {
          skipped++;
          continue;
        }
        validFiles.push(file);
      }

      if (skipped > 0) {
        setUploadNotice(
          `${skipped} file${skipped === 1 ? "" : "s"} skipped (use PNG, JPEG, or WebP under 10 MB).`
        );
        window.setTimeout(() => setUploadNotice(null), 5000);
      } else {
        setUploadNotice(null);
      }

      if (!validFiles.length) return;

      const created: PatchItem[] = [];
      for (const file of validFiles) {
        const id = makeId("patch");
        const objectUrl = URL.createObjectURL(file);
        fileMapRef.current.set(id, file);
        const dims = await readImageDimensions(objectUrl);
        created.push({
          id,
          fileName: file.name,
          objectUrl,
          mimeType: file.type,
          sizeBytes: file.size,
          width: dims?.width,
          height: dims?.height,
          source: "upload",
          status: "pending",
          reviewerDecision: null,
          reviewerNote: "",
          addedAt: new Date().toISOString(),
        });
      }

      setPatches((prev) => [...prev, ...created]);
      setActivePatchId(created[0].id);
      setSelectedRegionId(null);
      scrollToBench();

      // Automatically trigger analysis for newly uploaded patch(es) sequentially
      if (created.length === 1) {
        void analyzeSinglePatch(created[0].id);
      }
    },
    [analyzeSinglePatch, scrollToBench]
  );

  const handleLoadSamples = useCallback(async () => {
    const existingNames = new Set(patchesRef.current.map((p) => p.fileName));
    const toAdd = SAMPLE_PATCHES.filter((s) => !existingNames.has(s.fileName));

    if (!toAdd.length) {
      const firstSample = patchesRef.current.find((p) => p.source === "sample");
      if (firstSample) setActivePatchId(firstSample.id);
      scrollToBench();
      return;
    }

    const created: PatchItem[] = [];
    for (const sample of toAdd) {
      const dims = await readImageDimensions(sample.url);
      created.push({
        id: makeId("sample"),
        fileName: sample.fileName,
        objectUrl: sample.url,
        mimeType: sample.mimeType,
        width: dims?.width,
        height: dims?.height,
        source: "sample",
        sampleHint: sample.stainNote,
        status: "pending",
        reviewerDecision: null,
        reviewerNote: "",
        addedAt: new Date().toISOString(),
      });
    }

    setPatches((prev) => [...prev, ...created]);
    setActivePatchId(created[0].id);
    setSelectedRegionId(null);
    scrollToBench();
  }, [scrollToBench]);

  const handleAnalyzeAll = useCallback(async () => {
    const pendingIds = patchesRef.current
      .filter((p) => p.status === "pending" || p.status === "error")
      .map((p) => p.id);

    if (!pendingIds.length || isBatchRunning) return;

    setIsBatchRunning(true);
    try {
      for (const id of pendingIds) {
        setActivePatchId(id);
        setSelectedRegionId(null);
        await analyzeSinglePatch(id);
      }
    } finally {
      setIsBatchRunning(false);
    }
  }, [analyzeSinglePatch, isBatchRunning]);

  const handleRemovePatch = useCallback((patchId: string) => {
    const target = patchesRef.current.find((p) => p.id === patchId);
    if (target?.source === "upload" && target.objectUrl.startsWith("blob:")) {
      URL.revokeObjectURL(target.objectUrl);
    }
    fileMapRef.current.delete(patchId);

    setPatches((prev) => {
      const next = prev.filter((p) => p.id !== patchId);
      setActivePatchId((current) => {
        if (current !== patchId) return current;
        const nextSorted = sortPatchesByPriority(next);
        return nextSorted[0]?.id ?? null;
      });
      return next;
    });
    setSelectedRegionId(null);
  }, []);

  const handleDecisionChange = useCallback(
    (patchId: string, decision: ReviewerDecision) => {
      setPatches((prev) =>
        prev.map((p) => (p.id === patchId ? { ...p, reviewerDecision: decision } : p))
      );
    },
    []
  );

  const handleNoteChange = useCallback((patchId: string, note: string) => {
    setPatches((prev) =>
      prev.map((p) => (p.id === patchId ? { ...p, reviewerNote: note } : p))
    );
  }, []);

  const handleSelectPatch = useCallback((patchId: string) => {
    setActivePatchId(patchId);
    setSelectedRegionId(null);
  }, []);

  const handleFocusRegion = useCallback((region: ApproximateRegion) => {
    setShowRegions(true);
    setSelectedRegionId(region.id);
    setFocusRequest({ region, nonce: Date.now() });
  }, []);

  const handlePrevPatch = useCallback(() => {
    if (activeIndex > 0) {
      handleSelectPatch(sortedPatches[activeIndex - 1].id);
    }
  }, [activeIndex, sortedPatches, handleSelectPatch]);

  const handleNextPatch = useCallback(() => {
    if (activeIndex >= 0 && activeIndex < sortedPatches.length - 1) {
      handleSelectPatch(sortedPatches[activeIndex + 1].id);
    }
  }, [activeIndex, sortedPatches, handleSelectPatch]);

  // Keyboard shortcuts when not typing in textarea/input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowDown" || e.key === "j") {
        if (sortedPatches.length > 1) {
          e.preventDefault();
          handleNextPatch();
        }
      } else if (e.key === "ArrowUp" || e.key === "k") {
        if (sortedPatches.length > 1) {
          e.preventDefault();
          handlePrevPatch();
        }
      } else if (e.key === "m" || e.key === "M") {
        setMagnifierEnabled((v) => !v);
      } else if (e.key === "o" || e.key === "O") {
        setShowRegions((v) => !v);
      } else if (e.key === "r" || e.key === "R") {
        setResetSignal((s) => s + 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sortedPatches.length, handleNextPatch, handlePrevPatch]);

  // Global drag-and-drop overlay for easy batch uploads
  useEffect(() => {
    let dragCounter = 0;

    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      dragCounter++;
      setIsDraggingOverWindow(true);
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setIsDraggingOverWindow(false);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDraggingOverWindow(false);
      if (e.dataTransfer?.files?.length) {
        void handleFilesAdded(e.dataTransfer.files);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [handleFilesAdded]);

  return (
    <div className="min-h-screen flex flex-col bg-plum-950 text-ink-primary">
      {/* Hidden shared multi-file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleFilesAdded(e.target.files);
          }
          e.target.value = "";
        }}
      />

      {/* Drag & drop overlay */}
      {isDraggingOverWindow && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-plum-950/88 backdrop-blur-sm border-2 border-dashed border-eosin-400/80 m-3 rounded-lg pointer-events-none"
        >
          <div className="text-center px-6">
            <Upload className="h-10 w-10 text-eosin-300 mx-auto mb-3" />
            <p className="font-display text-2xl text-ink-primary">
              Drop lymph node patches to queue
            </p>
            <p className="mt-1 text-xs font-mono text-ink-secondary">
              PNG, JPEG, or WebP · up to 10 MB per image
            </p>
          </div>
        </div>
      )}

      <Header onUploadClick={openFilePicker} />

      <main className="flex-1">
        <HeroSection
          hasPatches={patches.length > 0}
          onUploadClick={openFilePicker}
          onLoadSamples={() => void handleLoadSamples()}
          onJumpToBench={scrollToBench}
        />

        {/* Upload validation feedback */}
        {uploadNotice && (
          <div
            role="status"
            className="border-b border-eosin-400/40 bg-eosin-500/12 px-4 sm:px-6 lg:px-8 py-2 text-xs text-eosin-300 text-center"
          >
            {uploadNotice}
          </div>
        )}

        {/* Asymmetric 3-column microscope bench */}
        <section
          ref={benchRef}
          id="bench"
          aria-label="Microscope review bench"
          className="border-b border-white/10 bg-plum-950 scroll-mt-[88px]"
        >
          {/* Quiet single-line label guide with tooltips */}
          <div className="border-b border-white/8 bg-plum-900/40">
            <div className="mx-auto max-w-[1480px] px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-mono text-ink-muted">
              <span className="text-ink-secondary">Labels:</span>
              {(["suspicious", "uncertain", "not suspicious", "not suitable"] as const).map(
                (key) => {
                  const meta = CLASSIFICATION_META[key];
                  return (
                    <span key={key} className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className={meta.textClass}>
                        {meta.glyph} {meta.label}
                      </span>
                      <LabelTooltip title={meta.label} description={meta.description} />
                    </span>
                  );
                }
              )}
            </div>
          </div>

          <div className="mx-auto max-w-[1480px] grid grid-cols-1 lg:grid-cols-[296px_minmax(0,1fr)_336px] min-h-[620px]">
            <PatchQueue
              patches={patches}
              activePatchId={activePatch?.id ?? null}
              onSelectPatch={handleSelectPatch}
              onUploadClick={openFilePicker}
              onLoadSamples={() => void handleLoadSamples()}
              onAnalyzeAll={() => void handleAnalyzeAll()}
              onRemovePatch={handleRemovePatch}
              isBatchRunning={isBatchRunning}
            />

            <OpticalViewer
              patch={activePatch}
              selectedRegionId={selectedRegionId}
              onSelectRegion={setSelectedRegionId}
              showRegions={showRegions}
              onToggleRegions={() => setShowRegions((v) => !v)}
              magnifierEnabled={magnifierEnabled}
              onToggleMagnifier={() => setMagnifierEnabled((v) => !v)}
              onAnalyzePatch={(id) => void analyzeSinglePatch(id)}
              onUploadClick={openFilePicker}
              onPrevPatch={handlePrevPatch}
              onNextPatch={handleNextPatch}
              canPrev={activeIndex > 0}
              canNext={activeIndex >= 0 && activeIndex < sortedPatches.length - 1}
              focusRequest={focusRequest}
              resetSignal={resetSignal}
            />

            <InspectorPanel
              patch={activePatch}
              selectedRegionId={selectedRegionId}
              onFocusRegion={handleFocusRegion}
              onDecisionChange={handleDecisionChange}
              onNoteChange={handleNoteChange}
              onAnalyzePatch={(id) => void analyzeSinglePatch(id)}
            />
          </div>
        </section>

        <HowItWorksSection />

        <ReportSection
          patches={patches}
          onSelectPatchAndScroll={(id) => {
            handleSelectPatch(id);
            scrollToBench();
          }}
        />
      </main>

      <footer className="border-t border-white/10 bg-plum-950 py-8">
        <div className="mx-auto max-w-[1480px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-ink-muted">
          <div>
            <span className="font-display text-base text-ink-primary mr-3">TissueNero</span>
            <span className="text-eosin-300 font-medium">{DISCLAIMER_TEXT}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#bench" className="hover:text-ink-primary transition-colors">
              Bench
            </a>
            <a href="#how-it-works" className="hover:text-ink-primary transition-colors">
              How it works
            </a>
            <a href="#report" className="hover:text-ink-primary transition-colors">
              Report
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
