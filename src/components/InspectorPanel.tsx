import React from "react";
import {
  ThumbsUp,
  ThumbsDown,
  ScanLine,
  Crosshair,
  RotateCw,
  AlertTriangle,
} from "lucide-react";
import { ApproximateRegion, PatchItem, ReviewerDecision } from "../types";
import {
  CLASSIFICATION_META,
  SUITABILITY_META,
  formatTimeShort,
} from "../lib/classificationMeta";
import { DISCLAIMER_TEXT } from "../lib/samplePatches";
import { LabelTooltip } from "./LabelTooltip";

interface InspectorPanelProps {
  patch: PatchItem | null;
  selectedRegionId: string | null;
  onFocusRegion: (region: ApproximateRegion) => void;
  onDecisionChange: (patchId: string, decision: ReviewerDecision) => void;
  onNoteChange: (patchId: string, note: string) => void;
  onAnalyzePatch: (patchId: string) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  patch,
  selectedRegionId,
  onFocusRegion,
  onDecisionChange,
  onNoteChange,
  onAnalyzePatch,
}) => {
  if (!patch) {
    return (
      <aside
        aria-label="Patch observations"
        className="flex flex-col justify-between bg-plum-900/55 border-t lg:border-t-0 lg:border-l border-white/10 p-5 min-w-0"
      >
        <div>
          <h2 className="font-display text-lg font-normal text-ink-primary tracking-tight">
            Observations
          </h2>
          <p className="mt-3 text-sm text-ink-muted leading-relaxed">
            Select or upload a lymph node patch to run the H&amp;E suitability check, review
            qualitative morphology observations, inspect approximate regions of interest, and
            record agree or disagree notes.
          </p>
        </div>
        <p className="mt-8 pt-4 border-t border-white/10 text-[11px] text-ink-muted">
          {DISCLAIMER_TEXT}
        </p>
      </aside>
    );
  }

  const analysis = patch.analysis;
  const meta = analysis ? CLASSIFICATION_META[analysis.classification] : null;
  const suitMeta = analysis ? SUITABILITY_META[analysis.suitability_status] : null;
  const isNotSuitable =
    analysis?.classification === "not suitable" ||
    analysis?.suitability_status === "not suitable";

  return (
    <aside
      aria-label="Patch observations"
      className="flex flex-col bg-plum-900/55 border-t lg:border-t-0 lg:border-l border-white/10 min-w-0 lg:max-h-[688px] overflow-y-auto bench-scroll"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-normal text-ink-primary tracking-tight">
          Observations
        </h2>

        <button
          type="button"
          onClick={() => onAnalyzePatch(patch.id)}
          disabled={patch.status === "analyzing"}
          className="inline-flex items-center gap-1.5 rounded border border-white/15 px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink-primary hover:border-eosin-400/60 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          {analysis ? (
            <>
              <RotateCw className="h-3 w-3" aria-hidden="true" />
              <span>Re-analyze</span>
            </>
          ) : (
            <>
              <ScanLine className="h-3 w-3" aria-hidden="true" />
              <span>Analyze</span>
            </>
          )}
        </button>
      </div>

      <div className="p-4 space-y-5 flex-1 animate-panel-enter" key={patch.id}>
        {/* Loading state */}
        {patch.status === "analyzing" && (
          <div className="space-y-3 py-4">
            <p className="text-xs font-mono text-eosin-300">
              Checking suitability &amp; morphology…
            </p>
            <div className="h-3 w-2/3 rounded-sm bg-white/8 animate-pulse" />
            <div className="h-3 w-full rounded-sm bg-white/6 animate-pulse" />
            <div className="h-3 w-5/6 rounded-sm bg-white/6 animate-pulse" />
            <p className="text-[11px] text-ink-muted pt-2 leading-relaxed">
              First verifying whether this image appears to be an H&amp;E-stained lymph node
              microscopy patch. No confidence scores are computed.
            </p>
          </div>
        )}

        {/* Error state */}
        {patch.status === "error" && (
          <div className="rounded border border-eosin-400/50 bg-eosin-500/8 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-eosin-300">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Analysis failed</span>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {patch.error ?? "An unexpected error occurred while analyzing this patch."}
            </p>
            <button
              type="button"
              onClick={() => onAnalyzePatch(patch.id)}
              className="mt-1 rounded bg-eosin-500 px-3 py-1.5 text-xs font-semibold text-plum-950 hover:bg-eosin-400 transition-colors cursor-pointer"
            >
              Try again
            </button>
          </div>
        )}

        {/* Pending state */}
        {patch.status === "pending" && (
          <div className="space-y-3 py-2">
            <p className="text-sm text-ink-primary">Awaiting visual review</p>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Analysis begins with an H&amp;E lymph node suitability check. Unsuitable images
              (gross photos, other tissues, or unrelated uploads) are labeled Not suitable with
              no regions drawn.
            </p>
            <button
              type="button"
              onClick={() => onAnalyzePatch(patch.id)}
              className="inline-flex items-center gap-2 rounded bg-eosin-500 px-4 py-2 text-xs font-semibold text-plum-950 hover:bg-eosin-400 transition-colors cursor-pointer min-h-[40px]"
            >
              <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Analyze this patch</span>
            </button>
          </div>
        )}

        {/* Completed analysis readout */}
        {analysis && meta && suitMeta && patch.status === "complete" && (
          <>
            {/* Classification readout — strictly qualitative, zero scores */}
            <div className="pb-4 border-b border-white/10">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-mono text-ink-muted">
                  Qualitative triage label
                </p>
                <span className="text-[10px] font-mono text-ink-muted tabular-nums">
                  {formatTimeShort(analysis.analyzed_at)}
                </span>
              </div>

              <div className="mt-1.5 flex items-center gap-2">
                <p
                  className={`font-display text-2xl font-normal tracking-tight ${meta.textClass}`}
                >
                  <span aria-hidden="true" className="mr-2 text-lg align-middle">
                    {meta.glyph}
                  </span>
                  {meta.label}
                </p>
                <LabelTooltip title={meta.label} description={meta.description} />
              </div>

              {/* Pre-analysis suitability check note */}
              <div
                className={`mt-3 rounded border px-3 py-2.5 text-[11px] leading-[1.55] ${
                  isNotSuitable
                    ? "border-[#c99b7a]/45 bg-[#c99b7a]/10 text-[#f1dac8]"
                    : analysis.suitability_status === "indeterminate"
                      ? "border-hema-400/45 bg-hema-500/10 text-ink-primary"
                      : "border-white/10 bg-plum-950/55 text-ink-secondary"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`font-mono font-medium ${suitMeta.textClass}`}>
                    {suitMeta.label}
                  </span>
                  <LabelTooltip
                    title={suitMeta.label}
                    description={suitMeta.description}
                  />
                </div>
                <p className="mt-1 text-ink-secondary">{analysis.suitability_note}</p>
              </div>

              <p className="mt-3 text-[13px] leading-[1.6] text-ink-secondary">
                {analysis.summary}
              </p>
            </div>

            {/* Reviewer agree / disagree decision */}
            <div className="pb-4 border-b border-white/10">
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <p className="text-[11px] font-mono text-ink-muted">Your assessment</p>
                <span className="text-[10px] font-mono text-ink-muted">
                  {patch.reviewerDecision === "agree"
                    ? "Agreed"
                    : patch.reviewerDecision === "disagree"
                      ? "Disagreed"
                      : "Awaiting your review"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={patch.reviewerDecision === "agree"}
                  onClick={() =>
                    onDecisionChange(
                      patch.id,
                      patch.reviewerDecision === "agree" ? null : "agree"
                    )
                  }
                  className={`inline-flex items-center justify-center gap-2 rounded border px-3 py-2 text-xs font-medium transition-colors cursor-pointer min-h-[40px] ${
                    patch.reviewerDecision === "agree"
                      ? "border-sage-400 bg-sage-400/18 text-sage-300"
                      : "border-white/14 bg-plum-950/60 text-ink-secondary hover:text-ink-primary hover:border-white/30"
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Agree</span>
                </button>

                <button
                  type="button"
                  aria-pressed={patch.reviewerDecision === "disagree"}
                  onClick={() =>
                    onDecisionChange(
                      patch.id,
                      patch.reviewerDecision === "disagree" ? null : "disagree"
                    )
                  }
                  className={`inline-flex items-center justify-center gap-2 rounded border px-3 py-2 text-xs font-medium transition-colors cursor-pointer min-h-[40px] ${
                    patch.reviewerDecision === "disagree"
                      ? "border-eosin-400 bg-eosin-500/18 text-eosin-300"
                      : "border-white/14 bg-plum-950/60 text-ink-secondary hover:text-ink-primary hover:border-white/30"
                  }`}
                >
                  <ThumbsDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Disagree</span>
                </button>
              </div>

              <label className="mt-3 block">
                <span className="sr-only">Reviewer note</span>
                <textarea
                  value={patch.reviewerNote}
                  onChange={(e) => onNoteChange(patch.id, e.target.value)}
                  rows={2}
                  placeholder="Add an optional review note for the exported report…"
                  className="w-full rounded border border-white/12 bg-plum-950/75 px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-hema-400/70 focus:outline-none resize-none"
                />
              </label>
            </div>

            {/* Approximate regions of interest */}
            <div className="pb-4 border-b border-white/10">
              <div className="flex items-baseline justify-between gap-2 mb-2.5">
                <p className="text-[11px] font-mono text-ink-muted">
                  Approximate regions of interest
                </p>
                <span className="text-[10px] font-mono text-ink-muted tabular-nums">
                  {isNotSuitable ? "None" : `${analysis.approximate_regions.length} marked`}
                </span>
              </div>

              {isNotSuitable ? (
                <p className="text-xs text-[#e5c2a8]/90 leading-relaxed">
                  No regions were drawn because this image did not pass the H&amp;E lymph node
                  patch check.
                </p>
              ) : analysis.approximate_regions.length === 0 ? (
                <p className="text-xs text-ink-muted italic">
                  No focal regions were highlighted for this patch.
                </p>
              ) : (
                <ul className="space-y-2">
                  {analysis.approximate_regions.map((region, idx) => {
                    const isSelected = selectedRegionId === region.id;
                    return (
                      <li key={region.id}>
                        <button
                          type="button"
                          onClick={() => onFocusRegion(region)}
                          className={`w-full text-left rounded border px-3 py-2.5 transition-colors cursor-pointer ${
                            isSelected
                              ? "border-eosin-400/75 bg-eosin-500/12"
                              : "border-white/10 bg-plum-950/55 hover:border-hema-400/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-ink-primary truncate">
                              R{idx + 1} · {region.label}
                            </span>
                            <Crosshair
                              className="h-3.5 w-3.5 text-ink-muted shrink-0"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                            {region.rationale}
                          </p>
                          <p className="mt-1.5 text-[10px] font-mono text-ink-muted tabular-nums">
                            Approx. bounds [{region.box_2d.xmin}, {region.box_2d.ymin}]–[
                            {region.box_2d.xmax}, {region.box_2d.ymax}]
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Qualitative visual observations */}
            {analysis.visual_observations.length > 0 && (
              <div className="pb-4 border-b border-white/10">
                <p className="text-[11px] font-mono text-ink-muted mb-2.5">
                  Visual observations
                </p>
                <dl className="space-y-2.5">
                  {analysis.visual_observations.map((obs, idx) => (
                    <div key={`${obs.feature}-${idx}`}>
                      <dt className="text-xs font-medium text-ink-primary">{obs.feature}</dt>
                      <dd className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                        {obs.description}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Image quality & research caveat */}
            <div className="space-y-2 text-[11px] leading-relaxed text-ink-muted">
              <p>
                <span className="text-ink-secondary font-medium">Image quality:</span>{" "}
                {analysis.image_quality_note}
              </p>
              <p className="text-eosin-300/85">{analysis.research_caveat}</p>
            </div>
          </>
        )}

        {/* Always-present reminder even during pending/error */}
        <div className="pt-3 border-t border-white/10 text-[11px] text-ink-muted">
          {DISCLAIMER_TEXT}
        </div>
      </div>
    </aside>
  );
};
