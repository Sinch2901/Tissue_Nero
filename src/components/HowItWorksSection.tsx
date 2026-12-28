import React from "react";
import { DISCLAIMER_TEXT } from "../lib/samplePatches";

export const HowItWorksSection: React.FC = () => {
  const steps = [
    {
      num: "01",
      title: "Upload patch tiles",
      body: "Add one or multiple PNG, JPEG, or WebP H&E lymph node crops directly from disk, or load the included illustrative sample slides to explore the stage.",
      detail: "Processed in session · drag & drop supported",
    },
    {
      num: "02",
      title: "Screen suitability & inspect observations",
      body: "Gemini vision first checks whether each image looks like an H&E-stained lymph node microscopy patch. Gross photos, other tissues, or unrelated uploads are marked Not suitable with no regions drawn; if tissue type cannot be determined, the tool says so. Suitable patches return qualitative observations and approximate regions.",
      detail: "Approximate 0–1000 normalized boxes · no confidence scores",
    },
    {
      num: "03",
      title: "Record agreement & export",
      body: "Suspicious and uncertain patches rise to the top of the batch queue. Zoom, pan, check under the circular magnifier, mark agree or disagree with notes, and download a structured report.",
      detail: "Exports as JSON, CSV, or printable HTML",
    },
  ];

  return (
    <section
      id="how-it-works"
      className="border-t border-white/10 bg-plum-950 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1480px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Asymmetric editorial lead */}
          <div className="lg:col-span-4">
            <p className="text-xs font-mono text-hema-300">How it works</p>
            <h2 className="mt-3 font-display text-[clamp(1.85rem,3vw,2.6rem)] leading-[1.12] font-normal text-ink-primary [text-wrap:balance]">
              Built to keep human judgment in view
            </h2>
            <p className="mt-4 text-sm leading-[1.68] text-ink-secondary max-w-[40ch]">
              TissueNero pairs exploratory vision-language morphology review with familiar
              microscope-bench ergonomics so educators and researchers can examine patches side
              by side.
            </p>
          </div>

          {/* Numbered editorial steps separated by hairlines */}
          <div className="lg:col-span-8 divide-y divide-white/10 border-t border-b border-white/10">
            {steps.map((step) => (
              <div
                key={step.num}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 py-6 items-baseline"
              >
                <span className="sm:col-span-2 font-mono text-sm text-eosin-300 tabular-nums">
                  {step.num}.
                </span>
                <div className="sm:col-span-10">
                  <h3 className="font-display text-xl font-normal text-ink-primary">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-[1.65] text-ink-secondary max-w-[62ch]">
                    {step.body}
                  </p>
                  <p className="mt-2 text-[11px] font-mono text-ink-muted">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Limitations & Responsible Research Use */}
        <div className="mt-12 pt-8 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h3 className="text-sm font-semibold text-ink-primary">
              Why there are no accuracy or confidence figures
            </h3>
            <p className="mt-2 text-xs sm:text-[13px] leading-[1.65] text-ink-secondary max-w-[60ch]">
              General-purpose vision-language models are not validated diagnostic pathology
              classifiers and cannot produce calibrated probabilities. Rather than displaying
              misleading numeric scores, TissueNero presents qualitative cues and approximate
              regions so a reviewer can decide for themselves.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink-primary">
              Scope &amp; non-diagnostic use
            </h3>
            <p className="mt-2 text-xs sm:text-[13px] leading-[1.65] text-ink-secondary max-w-[60ch]">
              {DISCLAIMER_TEXT} Do not upload identifiable patient data or rely on overlaid
              boxes for clinical care. Bounding coordinates are approximate visual references
              and may miss subtle features or highlight non-lesional tissue.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
