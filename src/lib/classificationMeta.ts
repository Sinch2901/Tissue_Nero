import { Classification, PatchItem, SuitabilityStatus } from "../types";

export const CLASSIFICATION_PRIORITY: Record<string, number> = {
  suspicious: 0,
  uncertain: 1,
  analyzing: 2,
  error: 3,
  pending: 4,
  "not suitable": 5,
  "not suspicious": 6,
};

export function getPatchSortRank(patch: PatchItem): number {
  if (patch.status === "complete" && patch.analysis) {
    return CLASSIFICATION_PRIORITY[patch.analysis.classification] ?? 4;
  }
  return CLASSIFICATION_PRIORITY[patch.status] ?? 4;
}

export function sortPatchesByPriority(patches: PatchItem[]): PatchItem[] {
  return [...patches].sort((a, b) => {
    const rankDiff = getPatchSortRank(a) - getPatchSortRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.addedAt.localeCompare(b.addedAt);
  });
}

export interface ClassificationMeta {
  label: string;
  shortLabel: string;
  glyph: string;
  description: string;
  textClass: string;
  borderClass: string;
  surfaceClass: string;
  boxStroke: string;
  boxFill: string;
}

export const CLASSIFICATION_META: Record<Classification, ClassificationMeta> = {
  suspicious: {
    label: "Suspicious",
    shortLabel: "Suspicious",
    glyph: "▲",
    description:
      "Visible clusters or cytologic patterns differ from background small round lymphocytes and warrant closer human review. Not a diagnosis.",
    textClass: "text-eosin-300",
    borderClass: "border-eosin-400/75",
    surfaceClass: "bg-eosin-500/14",
    boxStroke: "#ef82b3",
    boxFill: "rgba(229, 94, 155, 0.12)",
  },
  uncertain: {
    label: "Uncertain",
    shortLabel: "Uncertain",
    glyph: "◆",
    description:
      "Ambiguous, borderline, or artifact-affected visual features — or the tissue type cannot be determined clearly — so human review is needed.",
    textClass: "text-hema-300",
    borderClass: "border-hema-400/75",
    surfaceClass: "bg-hema-500/14",
    boxStroke: "#a588ff",
    boxFill: "rgba(133, 99, 240, 0.12)",
  },
  "not suspicious": {
    label: "Not suspicious",
    shortLabel: "Not suspicious",
    glyph: "○",
    description:
      "Predominantly uniform small lymphocytes, orderly follicles, or typical capsule/sinus elements without clearly atypical cohesive clusters. Not a rule-out diagnosis.",
    textClass: "text-sage-300",
    borderClass: "border-sage-400/70",
    surfaceClass: "bg-sage-400/10",
    boxStroke: "#5bc4a8",
    boxFill: "rgba(91, 196, 168, 0.08)",
  },
  "not suitable": {
    label: "Not suitable",
    shortLabel: "Not suitable",
    glyph: "⊘",
    description:
      "Does not appear to be an H&E-stained lymph node microscopy patch (for example, a gross specimen photo, another tissue type, non-H&E stain, or unrelated image). No regions are drawn.",
    textClass: "text-[#e5c2a8]",
    borderClass: "border-[#c99b7a]/65",
    surfaceClass: "bg-[#c99b7a]/12",
    boxStroke: "#d4ab8d",
    boxFill: "rgba(201, 155, 122, 0.1)",
  },
};

export const SUITABILITY_META: Record<
  SuitabilityStatus,
  { label: string; description: string; textClass: string }
> = {
  suitable: {
    label: "H&E lymph node check passed",
    description:
      "Visual appearance is consistent with an H&E-stained lymph node microscopy patch.",
    textClass: "text-sage-300",
  },
  indeterminate: {
    label: "Tissue type cannot be determined",
    description:
      "This looks like stained microscopy tissue, but whether it originates from lymph node cannot be confirmed from this image alone.",
    textClass: "text-hema-300",
  },
  "not suitable": {
    label: "Not an H&E lymph node patch",
    description:
      "Pre-analysis check indicates a gross photo, another tissue type, non-H&E stain, or unrelated image. No regions are drawn.",
    textClass: "text-[#e5c2a8]",
  },
};

export function formatBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTimeShort(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
