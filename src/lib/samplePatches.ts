import { SamplePatchSpec } from "../types";

export const HERO_HISTOLOGY_URL = "/src/assets/images/hero_histology_field_1798451280195.jpg";

export const SAMPLE_PATCHES: SamplePatchSpec[] = [
  {
    id: "sample-atypical-01",
    fileName: "lymph-node_patch_01_epithelioid-focus.jpg",
    title: "Patch 01 — Cohesive epithelial focus",
    url: "/src/assets/images/patch_atypical_cluster_1798451280521.jpg",
    mimeType: "image/jpeg",
    stainNote: "H&E · 40x brightfield crop",
  },
  {
    id: "sample-follicle-02",
    fileName: "lymph-node_patch_02_reactive-follicle.jpg",
    title: "Patch 02 — Secondary lymphoid follicle",
    url: "/src/assets/images/patch_reactive_follicle_1798451279744.jpg",
    mimeType: "image/jpeg",
    stainNote: "H&E · 20x brightfield crop",
  },
  {
    id: "sample-sinus-03",
    fileName: "lymph-node_patch_03_subcapsular-sinus.jpg",
    title: "Patch 03 — Subcapsular sinus border",
    url: "/src/assets/images/patch_sinus_edge_1798451277980.jpg",
    mimeType: "image/jpeg",
    stainNote: "H&E · 20x brightfield crop",
  },
];

export const DISCLAIMER_TEXT = "Research and education demo. Not for diagnosis.";

export async function urlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load image data (${response.status}).`);
  }
  const blob = await response.blob();
  const mimeType = blob.type || "image/jpeg";
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      if (!base64) {
        reject(new Error("Image encoding produced empty data."));
        return;
      }
      resolve({ base64, mimeType });
    };
    reader.onerror = () => reject(new Error("Failed to read image bytes."));
    reader.readAsDataURL(blob);
  });
}

export function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      if (!base64) {
        reject(new Error("Unable to read uploaded file."));
        return;
      }
      resolve({ base64, mimeType: file.type || "image/png" });
    };
    reader.onerror = () => reject(new Error("Failed to read uploaded file."));
    reader.readAsDataURL(file);
  });
}
