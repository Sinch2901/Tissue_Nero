import React, { useMemo } from "react";
import { Download, FileJson, FileSpreadsheet, FileText } from "lucide-react";
import { PatchItem } from "../types";
import { CLASSIFICATION_META, sortPatchesByPriority } from "../lib/classificationMeta";
import {
  exportReportCsv,
  exportReportHtml,
  exportReportJson,
} from "../lib/reportExport";
import { DISCLAIMER_TEXT } from "../lib/samplePatches";
import { LabelTooltip } from "./LabelTooltip";

interface ReportSectionProps {
  patches: PatchItem[];
  onSelectPatchAndScroll: (patchId: string) => void;
}

export const ReportSection: React.FC<ReportSectionProps> = ({
  patches,
  onSelectPatchAndScroll,
}) => {
  const ordered = useMemo(() => sortPatchesByPriority(patches), [patches]);

  const counts = useMemo(() => {
    let agreed = 0;
    let disagreed = 0;
    let analyzed = 0;
    for (const p of patches) {
      if (p.status === "complete") analyzed++;
      if (p.reviewerDecision === "agree") agreed++;
      if (p.reviewerDecision === "disagree") disagreed++;
    }
    return { agreed, disagreed, analyzed };
  }, [patches]);

  return (
    <section
      id="report"
      className="border-t border-white/10 bg-plum-900/50 py-14 sm:py-18"
    >
      <div className="mx-auto max-w-[1480px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/10">
          <div>
            <p className="text-xs font-mono text-eosin-300">Session summary</p>
            <h2 className="mt-2 font-display text-[clamp(1.7rem,2.6vw,2.35rem)] leading-[1.14] font-normal text-ink-primary">
              Exportable review report
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-ink-secondary tabular-nums">
              {ordered.length} patch{ordered.length === 1 ? "" : "es"} queued
              <span aria-hidden="true"> · </span>
              {counts.analyzed} analyzed
              <span aria-hidden="true"> · </span>
              {counts.agreed} agreed
              <span aria-hidden="true"> · </span>
              {counts.disagreed} disagreed
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={ordered.length === 0}
              onClick={() => exportReportHtml(ordered)}
              className="inline-flex items-center gap-2 rounded-md bg-ink-primary px-4 py-2 text-xs font-semibold text-plum-950 hover:bg-eosin-300 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export HTML report</span>
            </button>
            <button
              type="button"
              disabled={ordered.length === 0}
              onClick={() => exportReportCsv(ordered)}
              className="inline-flex items-center gap-2 rounded-md border border-white/16 px-3.5 py-2 text-xs font-medium text-ink-primary hover:border-hema-400/70 hover:text-hema-300 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              disabled={ordered.length === 0}
              onClick={() => exportReportJson(ordered)}
              className="inline-flex items-center gap-2 rounded-md border border-white/16 px-3.5 py-2 text-xs font-medium text-ink-primary hover:border-hema-400/70 hover:text-hema-300 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* Clean tabular review register */}
        {ordered.length === 0 ? (
          <div className="py-12 text-center text-sm text-ink-muted flex flex-col items-center gap-2">
            <Download className="h-5 w-5 text-plum-600" aria-hidden="true" />
            <p>Upload or load sample patches on the bench to populate your review report.</p>
          </div>
        ) : (
          <div className="overflow-x-auto bench-scroll">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-mono text-ink-muted">
                  <th className="py-3 pr-4 font-normal">Patch</th>
                  <th className="py-3 px-4 font-normal">Triage label</th>
                  <th className="py-3 px-4 font-normal">Approx. regions</th>
                  <th className="py-3 px-4 font-normal">Reviewer</th>
                  <th className="py-3 pl-4 font-normal">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-xs">
                {ordered.map((patch) => {
                  const meta = patch.analysis
                    ? CLASSIFICATION_META[patch.analysis.classification]
                    : null;
                  const isNotSuitable = patch.analysis?.classification === "not suitable";
                  return (
                    <tr
                      key={patch.id}
                      className="hover:bg-white/[0.025] transition-colors align-top"
                    >
                      <td className="py-3.5 pr-4">
                        <button
                          type="button"
                          onClick={() => onSelectPatchAndScroll(patch.id)}
                          className="text-left font-medium text-ink-primary hover:text-eosin-300 transition-colors cursor-pointer max-w-[260px] truncate block"
                        >
                          {patch.fileName}
                        </button>
                        <span className="text-[11px] font-mono text-ink-muted">
                          {patch.source === "sample" ? "Sample slide" : "Uploaded"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                        {meta ? (
                          <div className="inline-flex items-center gap-1">
                            <span className={meta.textClass}>
                              {meta.glyph} {meta.shortLabel}
                            </span>
                            <LabelTooltip
                              title={meta.label}
                              description={meta.description}
                            />
                          </div>
                        ) : patch.status === "analyzing" ? (
                          <span className="text-hema-300">Scanning…</span>
                        ) : patch.status === "error" ? (
                          <span className="text-eosin-400">Error</span>
                        ) : (
                          <span className="text-ink-muted">Pending</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-ink-secondary">
                        {isNotSuitable
                          ? "None"
                          : patch.analysis
                            ? patch.analysis.approximate_regions.length
                            : "—"}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                        {patch.reviewerDecision === "agree" ? (
                          <span className="text-sage-300">Agree</span>
                        ) : patch.reviewerDecision === "disagree" ? (
                          <span className="text-eosin-300">Disagree</span>
                        ) : (
                          <span className="text-ink-muted">Awaiting your review</span>
                        )}
                      </td>
                      <td className="py-3.5 pl-4 text-ink-secondary max-w-[340px]">
                        {patch.reviewerNote ? (
                          <span className="line-clamp-2">{patch.reviewerNote}</span>
                        ) : patch.analysis?.suitability_status === "not suitable" ? (
                          <span className="line-clamp-2 text-[#e5c2a8]">
                            {patch.analysis.suitability_note}
                          </span>
                        ) : patch.analysis?.summary ? (
                          <span className="line-clamp-2 text-ink-muted">
                            {patch.analysis.summary}
                          </span>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-6 text-[11px] text-ink-muted">
          Every export embeds the notice: <span className="text-eosin-300">{DISCLAIMER_TEXT}</span>
        </p>
      </div>
    </section>
  );
};
