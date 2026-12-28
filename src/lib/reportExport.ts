import { PatchItem } from "../types";
import { sortPatchesByPriority } from "./classificationMeta";
import { DISCLAIMER_TEXT } from "./samplePatches";

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: string): string {
  const clean = value.replace(/\r?\n/g, " ");
  if (/[",]/.test(clean)) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportReportJson(patches: PatchItem[]) {
  const ordered = sortPatchesByPriority(patches);
  const payload = {
    application: "TissueNero",
    disclaimer: DISCLAIMER_TEXT,
    generated_at: new Date().toISOString(),
    note: "No accuracy or confidence scores are reported. Regions of interest are approximate visual cues for research and educational review only.",
    patch_count: ordered.length,
    patches: ordered.map((patch) => ({
      file_name: patch.fileName,
      source: patch.source,
      dimensions:
        patch.width && patch.height ? { width: patch.width, height: patch.height } : null,
      status: patch.status,
      suitability_status: patch.analysis?.suitability_status ?? null,
      suitability_note: patch.analysis?.suitability_note ?? null,
      classification: patch.analysis?.classification ?? null,
      summary: patch.analysis?.summary ?? null,
      visual_observations: patch.analysis?.visual_observations ?? [],
      approximate_regions:
        patch.analysis?.classification === "not suitable"
          ? []
          : (patch.analysis?.approximate_regions ?? []).map((r) => ({
              ...r,
              approximate: true,
            })),
      image_quality_note: patch.analysis?.image_quality_note ?? null,
      research_caveat: patch.analysis?.research_caveat ?? DISCLAIMER_TEXT,
      reviewer_decision: patch.reviewerDecision ?? "Awaiting your review",
      reviewer_note: patch.reviewerNote || null,
      error: patch.error ?? null,
      analyzed_at: patch.analysis?.analyzed_at ?? null,
    })),
  };

  triggerDownload(
    JSON.stringify(payload, null, 2),
    `tissuenero-review-${dateStamp()}.json`,
    "application/json;charset=utf-8"
  );
}

export function exportReportCsv(patches: PatchItem[]) {
  const ordered = sortPatchesByPriority(patches);
  const headers = [
    "File Name",
    "Source",
    "Status",
    "Suitability Status",
    "Suitability Note",
    "Classification",
    "Reviewer Decision",
    "Approximate Region Count",
    "Summary",
    "Observations",
    "Image Quality Note",
    "Reviewer Note",
    "Disclaimer",
  ];

  const rows = ordered.map((patch) => {
    const observations = (patch.analysis?.visual_observations ?? [])
      .map((o) => `${o.feature}: ${o.description}`)
      .join(" | ");

    const regionCount =
      patch.analysis?.classification === "not suitable"
        ? 0
        : patch.analysis?.approximate_regions.length ?? 0;

    return [
      patch.fileName,
      patch.source,
      patch.status,
      patch.analysis?.suitability_status ?? "",
      patch.analysis?.suitability_note ?? "",
      patch.analysis?.classification ?? "",
      patch.reviewerDecision ?? "Awaiting your review",
      String(regionCount),
      patch.analysis?.summary ?? patch.error ?? "",
      observations,
      patch.analysis?.image_quality_note ?? "",
      patch.reviewerNote ?? "",
      DISCLAIMER_TEXT,
    ]
      .map((val) => escapeCsvCell(val))
      .join(",");
  });

  const csv = [headers.join(","), ...rows].join("\n");
  triggerDownload(csv, `tissuenero-review-${dateStamp()}.csv`, "text/csv;charset=utf-8");
}

export function exportReportHtml(patches: PatchItem[]) {
  const ordered = sortPatchesByPriority(patches);
  const generatedAt = new Date().toLocaleString();

  const patchSections = ordered
    .map((patch, idx) => {
      const cls = patch.analysis?.classification ?? patch.status;
      const decision = patch.reviewerDecision ?? "Awaiting your review";
      const isNotSuitable = patch.analysis?.classification === "not suitable";
      const observationsHtml = (patch.analysis?.visual_observations ?? [])
        .map(
          (obs) =>
            `<li><strong>${escapeHtml(obs.feature)}:</strong> ${escapeHtml(obs.description)}</li>`
        )
        .join("");

      const regionsHtml = isNotSuitable
        ? ""
        : (patch.analysis?.approximate_regions ?? [])
            .map(
              (r) =>
                `<tr>
                  <td>${escapeHtml(r.label)} (approx.)</td>
                  <td class="mono">[${r.box_2d.xmin}, ${r.box_2d.ymin}] to [${r.box_2d.xmax}, ${r.box_2d.ymax}]</td>
                  <td>${escapeHtml(r.rationale)}</td>
                </tr>`
            )
            .join("");

      return `<section class="patch-block">
        <div class="patch-head">
          <div>
            <span class="index">${String(idx + 1).padStart(2, "0")}.</span>
            <h2>${escapeHtml(patch.fileName)}</h2>
          </div>
          <div class="meta">
            <span>Label: <strong>${escapeHtml(cls)}</strong></span>
            <span>·</span>
            <span>Reviewer: <strong>${escapeHtml(decision)}</strong></span>
          </div>
        </div>
        ${
          patch.analysis
            ? `<p class="quality"><strong>Suitability check (${escapeHtml(patch.analysis.suitability_status)}):</strong> ${escapeHtml(patch.analysis.suitability_note)}</p>
               <p class="summary">${escapeHtml(patch.analysis.summary)}</p>
               ${observationsHtml ? `<h3>Visual Observations</h3><ul>${observationsHtml}</ul>` : ""}
               ${
                 isNotSuitable
                   ? `<p class="muted">No regions drawn — image marked not suitable.</p>`
                   : regionsHtml
                     ? `<h3>Approximate Regions of Interest (0–1000 normalized grid)</h3>
                        <table>
                          <thead><tr><th>Label</th><th>Approx. Bounds</th><th>Rationale</th></tr></thead>
                          <tbody>${regionsHtml}</tbody>
                        </table>`
                     : `<p class="muted">No approximate regions flagged.</p>`
               }
               <p class="quality"><strong>Image quality note:</strong> ${escapeHtml(patch.analysis.image_quality_note)}</p>`
            : `<p class="muted">${escapeHtml(patch.error ?? "Patch has not been analyzed yet.")}</p>`
        }
        ${
          patch.reviewerNote
            ? `<p class="reviewer-note"><strong>Reviewer note:</strong> ${escapeHtml(patch.reviewerNote)}</p>`
            : ""
        }
      </section>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>TissueNero Review Report (${dateStamp()})</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1f1629; max-width: 920px; margin: 40px auto; padding: 0 24px; line-height: 1.55; background: #fff; }
    header { border-bottom: 2px solid #2a1c38; padding-bottom: 18px; margin-bottom: 28px; }
    h1 { font-family: Georgia, serif; font-size: 32px; margin: 0 0 6px; letter-spacing: -0.02em; }
    .disclaimer { font-size: 13px; color: #9c2b60; font-weight: 600; margin: 6px 0 0; }
    .sub { font-size: 13px; color: #5b4d68; margin: 4px 0 0; }
    .patch-block { border-bottom: 1px solid #dfd6e6; padding: 20px 0 24px; page-break-inside: avoid; }
    .patch-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 12px; }
    .patch-head h2 { display: inline; font-size: 18px; margin: 0; font-family: Georgia, serif; }
    .index { font-family: ui-monospace, monospace; color: #7a688a; margin-right: 6px; }
    .meta { font-size: 13px; color: #4a3a57; display: flex; gap: 8px; }
    h3 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #635174; margin: 16px 0 8px; }
    .summary { margin: 10px 0; }
    ul { margin: 6px 0; padding-left: 20px; }
    li { margin: 4px 0; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e6dfec; vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #635174; }
    .mono { font-family: ui-monospace, monospace; font-size: 12px; white-space: nowrap; }
    .quality, .reviewer-note { font-size: 13px; color: #433451; margin: 10px 0 0; }
    .muted { font-size: 13px; color: #7a688a; font-style: italic; }
    footer { margin-top: 32px; font-size: 12px; color: #6b5b7a; border-top: 1px solid #dfd6e6; padding-top: 14px; }
  </style>
</head>
<body>
  <header>
    <h1>TissueNero — Patch Review Report</h1>
    <p class="disclaimer">${escapeHtml(DISCLAIMER_TEXT)}</p>
    <p class="sub">Generated ${escapeHtml(generatedAt)} · ${ordered.length} patch${ordered.length === 1 ? "" : "es"} (ordered suspicious &amp; uncertain first) · No accuracy or confidence figures are reported.</p>
  </header>
  <main>
    ${patchSections || `<p class="muted">No patches recorded in this session.</p>`}
  </main>
  <footer>
    ${escapeHtml(DISCLAIMER_TEXT)} All region coordinates are approximate visual cues generated for educational inspection and must never be used for medical diagnosis or patient care.
  </footer>
</body>
</html>`;

  triggerDownload(html, `tissuenero-report-${dateStamp()}.html`, "text/html;charset=utf-8");
}
