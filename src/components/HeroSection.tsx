import React, { useState } from "react";
import { ArrowDownRight, Upload, Layers } from "lucide-react";
import { HERO_HISTOLOGY_URL } from "../lib/samplePatches";

interface HeroSectionProps {
  hasPatches: boolean;
  onUploadClick: () => void;
  onLoadSamples: () => void;
  onJumpToBench: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  hasPatches,
  onUploadClick,
  onLoadSamples,
  onJumpToBench,
}) => {
  const [imageError, setImageError] = useState(false);

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-white/10 bg-plum-950"
    >
      <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left editorial column */}
        <div className="relative z-10 lg:col-span-5 flex flex-col justify-between px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
          <div>
            <p className="text-xs font-mono text-hema-300 tracking-[0.04em] mb-4">
              Lymph node histopathology · Patch review bench
            </p>

            <h1 className="font-display text-[clamp(2.35rem,4.4vw,3.9rem)] leading-[1.06] tracking-[-0.025em] text-ink-primary font-normal [text-wrap:balance] max-w-[14ch]">
              Review tissue patches with optical clarity
            </h1>

            <p className="mt-5 text-[15px] sm:text-base leading-[1.65] text-ink-secondary max-w-[46ch]">
              Upload single or batched H&amp;E lymph node tiles, inspect morphology under a
              cursor-following loupe, and review structured observations with approximate
              regions flagged for closer human attention.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={hasPatches ? onJumpToBench : onLoadSamples}
                className="inline-flex items-center gap-2 rounded-md bg-ink-primary px-5 py-2.5 text-sm font-semibold text-plum-950 hover:bg-eosin-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{hasPatches ? "Open review bench" : "Load sample slides"}</span>
              </button>

              <button
                type="button"
                onClick={onUploadClick}
                className="inline-flex items-center gap-2 rounded-md border border-white/18 px-5 py-2.5 text-sm font-medium text-ink-primary hover:border-eosin-400/70 hover:text-eosin-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Upload your patches</span>
              </button>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-1 text-ink-secondary hover:text-ink-primary transition-colors whitespace-nowrap shrink-0"
            >
              <span>How the workflow works</span>
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <span aria-hidden="true" className="text-plum-600">
              ·
            </span>
            <span>No confidence or accuracy scores generated</span>
          </div>
        </div>

        {/* Right optical rack-focus microscopy field */}
        <div className="relative lg:col-span-7 min-h-[290px] sm:min-h-[380px] lg:min-h-[470px] overflow-hidden bg-plum-900 border-t lg:border-t-0 lg:border-l border-white/10">
          {!imageError ? (
            <>
              <img
                src={HERO_HISTOLOGY_URL}
                alt="Brightfield H&E stained lymph node microscopy section showing violet lymphoid follicles and rose-pink stroma"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="absolute inset-0 h-full w-full object-cover animate-hero-focus"
              />
              {/* Soft optical depth vignette & plum edge blend */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-plum-950/80 via-plum-950/20 to-plum-950/40"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-plum-950/75 via-transparent to-plum-950/35"
              />

              {/* Subtle drifting focal cellular silhouettes */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[22%] top-[24%] h-28 w-28 sm:h-36 sm:w-36 rounded-full border border-eosin-300/35 bg-eosin-500/8 backdrop-blur-[1px] animate-cell-a"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-[18%] bottom-[22%] h-24 w-24 sm:h-32 sm:w-32 rounded-full border border-hema-300/35 bg-hema-500/10 backdrop-blur-[1px] animate-cell-b"
              />

              {/* Minimal microscope ocular crosshair in optical center */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className="relative h-44 w-44 sm:h-60 sm:w-60 rounded-full border border-white/22 shadow-[inset_0_0_40px_rgba(13,8,18,0.45)]">
                  <div className="absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-white/35" />
                  <div className="absolute left-1/2 bottom-0 h-4 w-px -translate-x-1/2 bg-white/35" />
                  <div className="absolute top-1/2 left-0 w-4 h-px -translate-y-1/2 bg-white/35" />
                  <div className="absolute top-1/2 right-0 w-4 h-px -translate-y-1/2 bg-white/35" />
                  <div className="absolute inset-4 rounded-full border border-dashed border-eosin-300/30" />
                </div>
              </div>

              {/* Quiet optical metadata caption */}
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4 text-[11px] font-mono text-ink-primary/90">
                <span className="bg-plum-950/75 px-2.5 py-1 rounded backdrop-blur-sm border border-white/10">
                  H&amp;E lymph node field · illustrative reference
                </span>
                <span className="hidden sm:inline bg-plum-950/75 px-2.5 py-1 rounded backdrop-blur-sm border border-white/10 text-ink-secondary tabular-nums">
                  Focal plane settling
                </span>
              </div>
            </>
          ) : (
            <div className="flex h-full min-h-[290px] w-full flex-col items-center justify-center bg-gradient-to-br from-plum-900 via-plum-850 to-eosin-600/20 p-8 text-center">
              <div className="h-32 w-32 rounded-full border border-eosin-300/40 bg-hema-500/15" />
              <p className="mt-4 text-xs font-mono text-ink-secondary">
                Histology optical field preview
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
