import React, { useEffect, useRef, useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Search,
  Eye,
  EyeOff,
  Upload,
  AlertTriangle,
  ScanLine,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { ApproximateRegion, PatchItem } from "../types";
import { CLASSIFICATION_META } from "../lib/classificationMeta";

interface OpticalViewerProps {
  patch: PatchItem | null;
  selectedRegionId: string | null;
  onSelectRegion: (regionId: string | null) => void;
  showRegions: boolean;
  onToggleRegions: () => void;
  magnifierEnabled: boolean;
  onToggleMagnifier: () => void;
  onAnalyzePatch: (patchId: string) => void;
  onUploadClick: () => void;
  onPrevPatch: () => void;
  onNextPatch: () => void;
  canPrev: boolean;
  canNext: boolean;
  focusRequest: { region: ApproximateRegion; nonce: number } | null;
  resetSignal: number;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const LOUPE_SIZE = 188;
const LOUPE_MULTIPLIER = 2.4;

export const OpticalViewer: React.FC<OpticalViewerProps> = ({
  patch,
  selectedRegionId,
  onSelectRegion,
  showRegions,
  onToggleRegions,
  magnifierEnabled,
  onToggleMagnifier,
  onAnalyzePatch,
  onUploadClick,
  onPrevPatch,
  onNextPatch,
  canPrev,
  canNext,
  focusRequest,
  resetSignal,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(
    null
  );
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);

  const [imgError, setImgError] = useState(false);
  const [stageSize, setStageSize] = useState({ w: 600, h: 520 });
  const [naturalSize, setNaturalSize] = useState({ w: 1000, h: 1000 });

  // Cursor state for circular magnifier
  const [pointerFine, setPointerFine] = useState(true);
  const [hoverPos, setHoverPos] = useState<{
    stageX: number;
    stageY: number;
    imgNormX: number; // 0..1 relative to rendered image box
    imgNormY: number;
    insideImage: boolean;
  } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const update = () => setPointerFine(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setStageSize({
          w: Math.max(1, entry.contentRect.width),
          h: Math.max(1, entry.contentRect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset zoom/pan when changing patch or pressing reset shortcut
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImgError(false);
    setHoverPos(null);
  }, [patch?.id, resetSignal]);

  // Compute fitted image rectangle inside stage at zoom=1
  const fitRect = (() => {
    const pad = 20;
    const availW = Math.max(1, stageSize.w - pad * 2);
    const availH = Math.max(1, stageSize.h - pad * 2);
    const natAspect = naturalSize.w / Math.max(1, naturalSize.h);
    const stageAspect = availW / availH;

    let width = availW;
    let height = availH;
    if (natAspect > stageAspect) {
      height = availW / natAspect;
    } else {
      width = availH * natAspect;
    }
    return { width, height };
  })();

  // Focus smoothly onto a requested ROI region from the InspectorPanel
  useEffect(() => {
    if (!focusRequest || !patch) return;
    if (patch.analysis?.classification === "not suitable") return;
    const { box_2d } = focusRequest.region;
    const cx = (box_2d.xmin + box_2d.xmax) / 2000; // 0..1
    const cy = (box_2d.ymin + box_2d.ymax) / 2000; // 0..1
    const bw = Math.max(0.08, (box_2d.xmax - box_2d.xmin) / 1000);
    const bh = Math.max(0.08, (box_2d.ymax - box_2d.ymin) / 1000);
    const targetZoom = Math.min(MAX_ZOOM, Math.max(1.8, Math.min(0.62 / bw, 0.62 / bh)));
    const nextPanX = (0.5 - cx) * fitRect.width * targetZoom;
    const nextPanY = (0.5 - cy) * fitRect.height * targetZoom;
    setZoom(Number(targetZoom.toFixed(2)));
    setPan({ x: nextPanX, y: nextPanY });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.nonce, patch?.id]);

  const clampPan = (nextX: number, nextY: number, targetZoom: number) => {
    const maxOffsetX = Math.max(40, (fitRect.width * targetZoom - stageSize.w * 0.4) / 2);
    const maxOffsetY = Math.max(40, (fitRect.height * targetZoom - stageSize.h * 0.4) / 2);
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  };

  const applyZoom = (factor: number) => {
    setZoom((prev) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((prev * factor).toFixed(2))));
      if (next === 1) {
        setPan({ x: 0, y: 0 });
      } else {
        setPan((p) => clampPan(p.x * (next / prev), p.y * (next / prev), next));
      }
      return next;
    });
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Native wheel listener with passive:false so zooming doesn't scroll page
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !patch) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      setZoom((prev) => {
        const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((prev * factor).toFixed(2))));
        if (next === 1) {
          setPan({ x: 0, y: 0 });
        } else {
          setPan((p) => clampPan(p.x * (next / prev), p.y * (next / prev), next));
        }
        return next;
      });
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patch?.id, fitRect.width, fitRect.height, stageSize.w, stageSize.h]);

  const updateHoverCoords = (clientX: number, clientY: number) => {
    const stageEl = stageRef.current;
    if (!stageEl || !patch) return;
    const stageRect = stageEl.getBoundingClientRect();
    const stageX = clientX - stageRect.left;
    const stageY = clientY - stageRect.top;

    // Rendered image bounds centered in stage + pan
    const renderedW = fitRect.width * zoom;
    const renderedH = fitRect.height * zoom;
    const left = (stageSize.w - renderedW) / 2 + pan.x;
    const top = (stageSize.h - renderedH) / 2 + pan.y;

    const imgNormX = (stageX - left) / renderedW;
    const imgNormY = (stageY - top) / renderedH;
    const insideImage = imgNormX >= 0 && imgNormX <= 1 && imgNormY >= 0 && imgNormY <= 1;

    setHoverPos({ stageX, stageY, imgNormX, imgNormY, insideImage });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!patch || e.button !== 0) return;
    // Don't start drag when clicking ROI label buttons
    if ((e.target as HTMLElement).closest("[data-roi-interactive='true']")) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoom));
    }
    if (pointerFine) {
      updateHoverCoords(e.clientX, e.clientY);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!patch) return;
    if (e.touches.length === 1) {
      const t = e.touches[0];
      dragStartRef.current = { x: t.clientX, y: t.clientY, panX: pan.x, panY: pan.y };
      setIsDragging(true);
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = { startDist: Math.hypot(dx, dy), startZoom: zoom };
      setIsDragging(false);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!patch) return;
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = dist / Math.max(1, pinchRef.current.startDist);
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchRef.current.startZoom * scale));
      setZoom(Number(nextZoom.toFixed(2)));
    } else if (e.touches.length === 1 && isDragging && dragStartRef.current) {
      const t = e.touches[0];
      const dx = t.clientX - dragStartRef.current.x;
      const dy = t.clientY - dragStartRef.current.y;
      setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoom));
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    dragStartRef.current = null;
    pinchRef.current = null;
  };

  const isNotSuitable =
    patch?.analysis?.classification === "not suitable" ||
    patch?.analysis?.suitability_status === "not suitable";

  const visibleRegions =
    !isNotSuitable && showRegions && patch?.analysis
      ? patch.analysis.approximate_regions
      : [];

  const activeMeta =
    patch?.analysis ? CLASSIFICATION_META[patch.analysis.classification] : null;

  const renderedW = fitRect.width * zoom;
  const renderedH = fitRect.height * zoom;
  const imgLeft = (stageSize.w - renderedW) / 2 + pan.x;
  const imgTop = (stageSize.h - renderedH) / 2 + pan.y;

  const showLoupe =
    !!patch &&
    !imgError &&
    patch.status !== "analyzing" &&
    magnifierEnabled &&
    pointerFine &&
    !isDragging &&
    hoverPos?.insideImage;

  const loupeEffectiveZoom = Math.min(10, zoom * LOUPE_MULTIPLIER);
  const loupeContentW = fitRect.width * loupeEffectiveZoom;
  const loupeContentH = fitRect.height * loupeEffectiveZoom;

  return (
    <div className="flex flex-col bg-plum-950 min-w-0">
      {/* Stage toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-plum-900/75">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center">
            <button
              type="button"
              onClick={onPrevPatch}
              disabled={!canPrev}
              aria-label="Previous patch"
              className="p-1.5 rounded text-ink-secondary hover:text-ink-primary hover:bg-white/6 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onNextPatch}
              disabled={!canNext}
              aria-label="Next patch"
              className="p-1.5 rounded text-ink-secondary hover:text-ink-primary hover:bg-white/6 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-medium text-ink-primary truncate max-w-[200px] sm:max-w-[320px]">
              {patch ? patch.fileName : "No patch selected"}
            </p>
            {patch && (
              <p className="text-[11px] font-mono text-ink-muted tabular-nums truncate">
                {patch.width && patch.height
                  ? `${patch.width}×${patch.height} px`
                  : "Patch tile"}
                <span aria-hidden="true"> · </span>
                <span>{patch.source === "sample" ? "Sample specimen" : "Uploaded file"}</span>
              </p>
            )}
          </div>
        </div>

        {/* Interactive viewer controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center rounded border border-white/12 bg-plum-950/70 p-0.5">
            <button
              type="button"
              onClick={() => applyZoom(1 / 1.3)}
              disabled={!patch || zoom <= MIN_ZOOM}
              aria-label="Zoom out"
              className="p-1.5 rounded text-ink-secondary hover:text-ink-primary hover:bg-white/8 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono text-ink-primary tabular-nums min-w-[46px] text-center select-none">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => applyZoom(1.3)}
              disabled={!patch || zoom >= MAX_ZOOM}
              aria-label="Zoom in"
              className="p-1.5 rounded text-ink-secondary hover:text-ink-primary hover:bg-white/8 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={resetView}
              disabled={!patch || (zoom === 1 && pan.x === 0 && pan.y === 0)}
              aria-label="Reset view"
              title="Reset view (R)"
              className="p-1.5 rounded text-ink-secondary hover:text-ink-primary hover:bg-white/8 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleMagnifier}
            disabled={!patch}
            aria-pressed={magnifierEnabled}
            title="Toggle cursor magnifier (M)"
            className={`hidden sm:inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
              magnifierEnabled
                ? "border-hema-400/70 bg-hema-500/18 text-hema-300"
                : "border-white/12 bg-plum-950/70 text-ink-secondary hover:text-ink-primary"
            }`}
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Loupe</span>
          </button>

          <button
            type="button"
            onClick={onToggleRegions}
            disabled={
              !patch || isNotSuitable || !patch.analysis?.approximate_regions.length
            }
            aria-pressed={showRegions && !isNotSuitable}
            title="Toggle approximate regions (O)"
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
              showRegions && !isNotSuitable && patch?.analysis?.approximate_regions.length
                ? "border-eosin-400/70 bg-eosin-500/16 text-eosin-300"
                : "border-white/12 bg-plum-950/70 text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {showRegions && !isNotSuitable ? (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Approx. regions</span>
          </button>
        </div>
      </div>

      {/* Main optical viewport */}
      <div
        ref={stageRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          handleMouseUp();
          setHoverPos(null);
        }}
        onDoubleClick={() => {
          if (!patch) return;
          if (zoom > 1.2) resetView();
          else setZoom(2.2);
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`relative h-[380px] sm:h-[490px] lg:h-[580px] w-full overflow-hidden select-none touch-none ${
          !patch
            ? "bg-plum-950"
            : isDragging
              ? "cursor-grabbing bg-[#09050d]"
              : showLoupe
                ? "cursor-crosshair bg-[#09050d]"
                : "cursor-grab bg-[#09050d]"
        }`}
        style={{
          backgroundImage:
            "radial-gradient(rgba(165, 136, 255, 0.08) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        {!patch ? (
          /* Empty state */
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <div className="h-20 w-20 rounded-full border border-dashed border-hema-300/35 flex items-center justify-center mb-5">
              <Upload className="h-7 w-7 text-eosin-300/85" aria-hidden="true" />
            </div>
            <h3 className="font-display text-2xl text-ink-primary font-normal">
              No patch on the stage
            </h3>
            <p className="mt-2 text-sm text-ink-secondary max-w-[38ch] leading-relaxed">
              Upload one or more PNG, JPEG, or WebP lymph node histopathology patches, or pick a
              specimen from the queue to inspect it here.
            </p>
            <button
              type="button"
              onClick={onUploadClick}
              className="mt-6 inline-flex items-center gap-2 rounded-md bg-eosin-500 px-4 py-2.5 text-sm font-medium text-plum-950 hover:bg-eosin-400 transition-colors cursor-pointer min-h-[44px]"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Select patch images</span>
            </button>
          </div>
        ) : imgError ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <AlertTriangle className="h-8 w-8 text-eosin-400 mb-3" aria-hidden="true" />
            <p className="text-sm font-medium text-ink-primary">Unable to display this image</p>
            <p className="mt-1 text-xs text-ink-muted max-w-[36ch]">
              The file may be corrupted or in an unsupported browser format. Try re-uploading as
              PNG or JPEG.
            </p>
          </div>
        ) : (
          <>
            {/* Transformed patch + pixel-locked approximate ROI overlays */}
            <div
              style={{
                width: `${renderedW}px`,
                height: `${renderedH}px`,
                left: `${imgLeft}px`,
                top: `${imgTop}px`,
              }}
              className="absolute shadow-[0_0_0_1px_rgba(255,255,255,0.14),0_20px_60px_rgba(0,0,0,0.6)]"
            >
              <img
                ref={imgRef}
                src={patch.objectUrl}
                alt={`Histopathology patch ${patch.fileName}`}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setImgError(true)}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  setNaturalSize({
                    w: el.naturalWidth || 1000,
                    h: el.naturalHeight || 1000,
                  });
                }}
                className="block h-full w-full object-fill"
              />

              {/* Approximate Regions of Interest overlay (strictly suppressed when Not suitable) */}
              {visibleRegions.map((region, idx) => {
                  const isSelected = selectedRegionId === region.id;
                  const topPct = (region.box_2d.ymin / 1000) * 100;
                  const leftPct = (region.box_2d.xmin / 1000) * 100;
                  const widthPct = ((region.box_2d.xmax - region.box_2d.xmin) / 1000) * 100;
                  const heightPct = ((region.box_2d.ymax - region.box_2d.ymin) / 1000) * 100;
                  const stroke = activeMeta?.boxStroke ?? "#a588ff";
                  const fill = isSelected
                    ? activeMeta?.boxFill ?? "rgba(165, 136, 255, 0.2)"
                    : "rgba(13, 8, 18, 0.08)";

                  return (
                    <button
                      key={region.id}
                      type="button"
                      data-roi-interactive="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRegion(isSelected ? null : region.id);
                      }}
                      style={{
                        top: `${topPct}%`,
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        height: `${heightPct}%`,
                        borderColor: stroke,
                        backgroundColor: fill,
                        borderStyle: isSelected ? "solid" : "dashed",
                      }}
                      aria-label={`Approximate region ${idx + 1}: ${region.label}`}
                      className={`absolute border transition-colors cursor-pointer group ${
                        isSelected
                          ? "border-2 shadow-[0_0_0_1px_rgba(13,8,18,0.85)] z-20"
                          : "border-[1.5px] hover:bg-eosin-500/12 z-10"
                      }`}
                    >
                      {/* Corner optical ticks */}
                      <span
                        aria-hidden="true"
                        style={{ borderColor: stroke }}
                        className="absolute -top-px -left-px h-2.5 w-2.5 border-t-2 border-l-2"
                      />
                      <span
                        aria-hidden="true"
                        style={{ borderColor: stroke }}
                        className="absolute -top-px -right-px h-2.5 w-2.5 border-t-2 border-r-2"
                      />
                      <span
                        aria-hidden="true"
                        style={{ borderColor: stroke }}
                        className="absolute -bottom-px -left-px h-2.5 w-2.5 border-b-2 border-l-2"
                      />
                      <span
                        aria-hidden="true"
                        style={{ borderColor: stroke }}
                        className="absolute -bottom-px -right-px h-2.5 w-2.5 border-b-2 border-r-2"
                      />

                      <span
                        style={{ color: stroke }}
                        className="absolute left-1 -top-5 max-w-[200px] truncate rounded-sm bg-plum-950/90 px-1.5 py-0.5 text-[10px] font-mono leading-none border border-white/15 pointer-events-none"
                      >
                        R{idx + 1} · approx.
                      </span>
                    </button>
                  );
                })}

              {/* Optical scanning sweep during analysis */}
              {patch.status === "analyzing" && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden bg-plum-950/28 z-30"
                >
                  <div className="absolute inset-0 animate-scan-sweep">
                    <div className="h-full w-full flex flex-col justify-end">
                      <div className="h-24 w-full bg-gradient-to-b from-transparent via-hema-400/18 to-eosin-400/45" />
                      <div className="h-[2px] w-full bg-eosin-300 shadow-[0_0_16px_rgba(239,130,179,0.9)]" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Circular cursor-following optical magnifier */}
            {showLoupe && hoverPos && (
              <div
                aria-hidden="true"
                style={{
                  width: `${LOUPE_SIZE}px`,
                  height: `${LOUPE_SIZE}px`,
                  transform: `translate3d(${hoverPos.stageX - LOUPE_SIZE / 2}px, ${hoverPos.stageY - LOUPE_SIZE / 2}px, 0)`,
                }}
                className="pointer-events-none absolute top-0 left-0 z-40 rounded-full overflow-hidden border border-eosin-300/80 shadow-[0_0_0_2px_rgba(13,8,18,0.85),0_18px_42px_rgba(0,0,0,0.65)] bg-plum-950"
              >
                <img
                  src={patch.objectUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  draggable={false}
                  style={{
                    width: `${loupeContentW}px`,
                    height: `${loupeContentH}px`,
                    transform: `translate3d(${LOUPE_SIZE / 2 - hoverPos.imgNormX * loupeContentW}px, ${LOUPE_SIZE / 2 - hoverPos.imgNormY * loupeContentH}px, 0)`,
                    maxWidth: "none",
                  }}
                  className="pointer-events-none block select-none"
                />
                {/* Fine crosshair reticle */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-5 h-px bg-eosin-300/80" />
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="h-5 w-px bg-eosin-300/80" />
                </div>
                <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/18 shadow-[inset_0_0_24px_rgba(13,8,18,0.35)]" />
                <div className="absolute bottom-2.5 inset-x-0 flex justify-center">
                  <span className="font-mono text-[10px] tabular-nums text-ink-primary bg-plum-950/85 px-1.5 py-0.5 rounded-sm border border-white/15">
                    {Math.round(hoverPos.imgNormX * 1000)}, {Math.round(hoverPos.imgNormY * 1000)}
                  </span>
                </div>
              </div>
            )}

            {/* Status banner inside stage when analyzing */}
            {patch.status === "analyzing" && (
              <div className="absolute top-3.5 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-2 rounded bg-plum-950/92 border border-eosin-400/50 px-3.5 py-1.5 text-xs font-medium text-eosin-300 shadow-lg backdrop-blur-sm">
                <ScanLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Analyzing visible patch morphology…</span>
              </div>
            )}

            {/* Error CTA inside stage if analysis failed */}
            {patch.status === "error" && (
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-30 flex items-center justify-between gap-3 rounded bg-plum-950/94 border border-eosin-400/60 px-3.5 py-2.5 text-xs text-ink-primary shadow-lg">
                <span className="text-eosin-300 leading-snug">
                  {patch.error ?? "Analysis could not complete."}
                </span>
                <button
                  type="button"
                  onClick={() => onAnalyzePatch(patch.id)}
                  className="rounded border border-eosin-400/70 px-2.5 py-1 font-medium text-eosin-300 hover:bg-eosin-500/15 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Pending quick action pill */}
            {patch.status === "pending" && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 rounded bg-plum-950/92 border border-white/16 px-4 py-2 text-xs shadow-lg backdrop-blur-sm">
                <span className="text-ink-secondary whitespace-nowrap">
                  Ready for review scan
                </span>
                <button
                  type="button"
                  onClick={() => onAnalyzePatch(patch.id)}
                  className="rounded bg-eosin-500 px-3 py-1 font-semibold text-plum-950 hover:bg-eosin-400 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Analyze patch
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Stage footer readout strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 border-t border-white/10 bg-plum-900/55 text-[11px] font-mono text-ink-muted">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            Cursor:{" "}
            <span className="text-ink-secondary">
              {hoverPos?.insideImage
                ? `${Math.round(hoverPos.imgNormX * 1000)}, ${Math.round(hoverPos.imgNormY * 1000)}`
                : "—, —"}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Scale grid: <span className="text-ink-secondary">0–1000 normalized</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          {isNotSuitable ? (
            <span className="text-[#e5c2a8]">Not suitable · no regions drawn</span>
          ) : patch?.analysis?.approximate_regions.length ? (
            <span className="text-eosin-300/90">
              {patch.analysis.approximate_regions.length} approx. region
              {patch.analysis.approximate_regions.length === 1 ? "" : "s"} overlaid
            </span>
          ) : (
            <span>Drag to pan · Scroll to zoom · M for loupe</span>
          )}
        </div>
      </div>
    </div>
  );
};
