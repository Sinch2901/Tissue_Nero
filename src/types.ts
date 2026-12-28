export type Classification =
  | "suspicious"
  | "not suspicious"
  | "uncertain"
  | "not suitable";

export type SuitabilityStatus = "suitable" | "not suitable" | "indeterminate";

export type PatchStatus = "pending" | "analyzing" | "complete" | "error";

export type ReviewerDecision = "agree" | "disagree" | null;

export interface Box2D {
  ymin: number; // 0..1000 normalized
  xmin: number; // 0..1000 normalized
  ymax: number; // 0..1000 normalized
  xmax: number; // 0..1000 normalized
}

export interface ApproximateRegion {
  id: string;
  label: string;
  rationale: string;
  box_2d: Box2D;
}

export interface VisualObservation {
  feature: string;
  description: string;
}

export interface AnalysisResult {
  suitability_status: SuitabilityStatus;
  suitability_note: string;
  classification: Classification;
  summary: string;
  visual_observations: VisualObservation[];
  approximate_regions: ApproximateRegion[];
  image_quality_note: string;
  research_caveat: string;
  analyzed_at: string;
}

export interface PatchItem {
  id: string;
  fileName: string;
  objectUrl: string;
  mimeType: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  source: "upload" | "sample";
  sampleHint?: string;
  status: PatchStatus;
  error?: string;
  analysis?: AnalysisResult;
  reviewerDecision: ReviewerDecision;
  reviewerNote: string;
  addedAt: string;
}

export interface SamplePatchSpec {
  id: string;
  fileName: string;
  title: string;
  url: string;
  mimeType: string;
  stainNote: string;
}
