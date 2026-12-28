import React, { useMemo, useState } from "react";
import { Upload, Play, Trash2, Loader2, Layers } from "lucide-react";
import { PatchItem } from "../types";
import {
  CLASSIFICATION_META,
  formatBytes,
  sortPatchesByPriority,
} from "../lib/classificationMeta";
import { LabelTooltip } from "./LabelTooltip";

export type QueueFilter = "all" | "priority" | "not suspicious" | "awaiting";

interface PatchQueueProps {
  patches: PatchItem[];
  activePatchId: string | null;
  onSelectPatch: (patchId: string) => void;
  onUploadClick: () => void;
  onLoadSamples: () => void;
  onAnalyzeAll: () => void;
  onRemovePatch: (patchId: string) => void;
  isBatchRunning: boolean;
}

export const PatchQueue: React.FC<PatchQueueProps> = ({
  patches,
  activePatchId,
  onSelectPatch,
  onUploadClick,
  onLoadSamples,
  onAnalyzeAll,
  onRemovePatch,
  isBatchRunning,
}) => {
  const [filter, setFilter] = useState<QueueFilter>("all");

  const sorted = useMemo(() => sortPatchesByPriority(patches), [patches]);

  const counts = useMemo(() => {
    let suspicious = 0;
    let uncertain = 0;
    let notSuitable = 0;
    let notSuspicious = 0;
    for (const p of patches) {
      if (p.analysis?.classification === "suspicious") suspicious++;
      else if (p.analysis?.classification === "uncertain") uncertain++;
      else if (p.analysis?.classification === "not suitable") notSuitable++;
      else if (p.analysis?.classification === "not suspicious") notSuspicious++;
    }
    return { suspicious, uncertain, notSuitable, notSuspicious };
  }, [patches]);

  const filtered = useMemo(() => {
    if (filter === "priority") {
      return sorted.filter(
        (p) =>
          p.analysis?.classification === "suspicious" ||
          p.analysis?.classification === "uncertain"
      );
    }
    if (filter === "not suspicious") {
      return sorted.filter((p) => p.analysis?.classification === "not suspicious");
    }
    if (filter === "awaiting") {
      return sorted.filter((p) => p.reviewerDecision === null);
    }
    return sorted;
  }, [sorted, filter]);

  const hasUnanalyzed = patches.some((p) => p.status === "pending" || p.status === "error");

  return (
    <aside
      id="queue"
      aria-label="Patch review queue"
      className="flex flex-col bg-plum-900/65 border-b lg:border-b-0 lg:border-r border-white/10 min-w-0"
    >
      {/* Queue header */}
      <div className="px-4 py-3.5 border-b border-white/10">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-normal text-ink-primary tracking-tight">
            Batch queue
          </h2>
          <span className="text-[11px] font-mono text-ink-muted tabular-nums">
            {patches.length} patch{patches.length === 1 ? "" : "es"}
          </span>
        </div>

        <p className="mt-1 text-[11px] text-ink-muted leading-snug">
          Ordered suspicious and uncertain first
        </p>

        {/* Actions */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onUploadClick}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-white/15 bg-plum-850 px-3 py-2 text-xs font-medium text-ink-primary hover:border-eosin-400/70 hover:text-eosin-300 transition-colors cursor-pointer min-h-[38px] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Add files</span>
          </button>

          <button
            type="button"
            onClick={onAnalyzeAll}
            disabled={!hasUnanalyzed || isBatchRunning}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded bg-eosin-500 px-3 py-2 text-xs font-semibold text-plum-950 hover:bg-eosin-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px] whitespace-nowrap"
          >
            {isBatchRunning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Scanning…</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Analyze all</span>
              </>
            )}
          </button>
        </div>

        {/* Summary readout (unboxed typographic metadata) */}
        {patches.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums text-ink-secondary">
            <span className="text-eosin-300">▲ {counts.suspicious} suspicious</span>
            <span aria-hidden="true" className="text-plum-600">
              ·
            </span>
            <span className="text-hema-300">◆ {counts.uncertain} uncertain</span>
            <span aria-hidden="true" className="text-plum-600">
              ·
            </span>
            <span className="text-sage-300">○ {counts.notSuspicious} not</span>
            {counts.notSuitable > 0 && (
              <>
                <span aria-hidden="true" className="text-plum-600">
                  ·
                </span>
                <span className="text-[#e5c2a8]">⊘ {counts.notSuitable} not suitable</span>
              </>
            )}
          </div>
        )}

        {/* Filter segmented controls */}
        {patches.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter patch queue"
            className="mt-3 grid grid-cols-4 gap-0.5 rounded bg-plum-950/75 p-0.5 border border-white/10"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "priority", label: "Flagged" },
                { id: "not suspicious", label: "Clear" },
                { id: "awaiting", label: "Open" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filter === tab.id
                    ? "bg-plum-800 text-ink-primary"
                    : "text-ink-muted hover:text-ink-secondary"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Queue list */}
      <div className="flex-1 overflow-y-auto bench-scroll max-h-[300px] lg:max-h-[600px]">
        {patches.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm text-ink-secondary">Queue is empty</p>
            <p className="mt-1 text-xs text-ink-muted leading-relaxed">
              Drop patch tiles anywhere on the bench or load three H&amp;E sample slides to test
              the review flow.
            </p>
            <button
              type="button"
              onClick={onLoadSamples}
              className="mt-4 inline-flex items-center gap-1.5 rounded border border-hema-400/50 px-3.5 py-2 text-xs font-medium text-hema-300 hover:bg-hema-500/12 transition-colors cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Load 3 sample slides</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-xs text-ink-muted">No patches match this filter.</p>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="mt-2 text-xs text-eosin-300 hover:underline cursor-pointer"
            >
              Show all patches
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-white/8">
            {filtered.map((patch) => {
              const isActive = patch.id === activePatchId;
              const meta = patch.analysis
                ? CLASSIFICATION_META[patch.analysis.classification]
                : null;
              const isNotSuitable = patch.analysis?.classification === "not suitable";

              return (
                <li
                  key={patch.id}
                  className={`relative transition-colors ${
                    isActive ? "bg-plum-800/85" : "hover:bg-plum-850/75"
                  }`}
                >
                  <div className="flex items-start gap-3 px-3.5 py-3">
                    {/* Thumbnail button */}
                    <button
                      type="button"
                      onClick={() => onSelectPatch(patch.id)}
                      aria-label={`Inspect ${patch.fileName}`}
                      className="relative h-12 w-12 shrink-0 overflow-hidden rounded-sm border border-white/15 bg-plum-950 cursor-pointer"
                    >
                      <img
                        src={patch.objectUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      {patch.status === "analyzing" && (
                        <div className="absolute inset-0 flex items-center justify-center bg-plum-950/65">
                          <Loader2 className="h-4 w-4 text-eosin-300 animate-spin" />
                        </div>
                      )}
                    </button>

                    {/* Text area (no nested buttons!) */}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectPatch(patch.id)}
                        className="block w-full text-left text-xs font-medium text-ink-primary hover:text-eosin-300 truncate cursor-pointer transition-colors"
                      >
                        {patch.fileName}
                      </button>

                      <div className="mt-1 flex items-center gap-1 text-[11px] font-mono">
                        {meta ? (
                          <>
                            <span className={meta.textClass}>
                              {meta.glyph} {meta.shortLabel}
                            </span>
                            <LabelTooltip
                              title={meta.label}
                              description={meta.description}
                            />
                          </>
                        ) : patch.status === "analyzing" ? (
                          <span className="text-hema-300">Scanning…</span>
                        ) : patch.status === "error" ? (
                          <span className="text-eosin-400">Error</span>
                        ) : (
                          <span className="text-ink-muted">Pending scan</span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-mono text-ink-muted tabular-nums">
                        <span>
                          {patch.reviewerDecision === "agree"
                            ? "Agreed"
                            : patch.reviewerDecision === "disagree"
                              ? "Disagreed"
                              : "Awaiting your review"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {patch.analysis
                            ? isNotSuitable
                              ? "No regions"
                              : `${patch.analysis.approximate_regions.length} approx. ROI`
                            : patch.source === "sample"
                              ? "Sample"
                              : formatBytes(patch.sizeBytes)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemovePatch(patch.id)}
                      aria-label={`Remove ${patch.fileName}`}
                      title="Remove patch"
                      className="p-1 rounded text-ink-muted hover:text-eosin-300 hover:bg-white/6 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Active indicator hairline along bottom */}
                  {isActive && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[1.5px] bg-eosin-400/80"
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Subtle sample loader footer when user already has uploads */}
      {patches.length > 0 && (
        <div className="px-4 py-2.5 border-t border-white/10 text-[11px] flex items-center justify-between gap-2">
          <span className="text-ink-muted truncate">Need example slides?</span>
          <button
            type="button"
            onClick={onLoadSamples}
            className="text-hema-300 hover:text-ink-primary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Load samples
          </button>
        </div>
      )}
    </aside>
  );
};
