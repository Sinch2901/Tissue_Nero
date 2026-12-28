import React from "react";
import { Upload } from "lucide-react";
import { DISCLAIMER_TEXT } from "../lib/samplePatches";

interface HeaderProps {
  onUploadClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onUploadClick }) => {
  return (
    <div className="sticky top-0 z-40 bg-plum-950/92 backdrop-blur-md border-b border-white/10">
      <header className="mx-auto flex max-w-[1480px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-14 sm:h-16">
        <a
          href="#top"
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink-primary whitespace-nowrap shrink-0 hover:text-eosin-300 transition-colors"
        >
          TissueNero
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-secondary"
        >
          <a
            href="#bench"
            className="whitespace-nowrap shrink-0 hover:text-ink-primary transition-colors py-1"
          >
            Bench
          </a>
          <a
            href="#queue"
            className="whitespace-nowrap shrink-0 hover:text-ink-primary transition-colors py-1"
          >
            Queue
          </a>
          <a
            href="#how-it-works"
            className="whitespace-nowrap shrink-0 hover:text-ink-primary transition-colors py-1"
          >
            How it works
          </a>
          <a
            href="#report"
            className="whitespace-nowrap shrink-0 hover:text-ink-primary transition-colors py-1"
          >
            Report
          </a>
        </nav>

        <button
          type="button"
          onClick={onUploadClick}
          className="inline-flex items-center gap-2 rounded-md bg-eosin-500 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-plum-950 hover:bg-eosin-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Upload patches</span>
        </button>
      </header>

      <div className="border-t border-white/8 bg-plum-900/90">
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-1.5 text-[11px] sm:text-xs text-ink-secondary">
          <p className="font-medium text-eosin-300 tracking-[0.01em] truncate">
            {DISCLAIMER_TEXT}
          </p>
          <p className="hidden sm:block text-ink-muted whitespace-nowrap shrink-0">
            H&amp;E lymph node patch inspection · Qualitative review only
          </p>
        </div>
      </div>
    </div>
  );
};
