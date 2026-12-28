import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

interface LabelTooltipProps {
  title: string;
  description: string;
  className?: string;
}

export const LabelTooltip: React.FC<LabelTooltipProps> = ({
  title,
  description,
  className = "",
}) => {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placeAbove: boolean }>({
    top: 0,
    left: 0,
    placeAbove: true,
  });

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedWidth = 264;
    const margin = 12;

    let left = rect.left + rect.width / 2 - estimatedWidth / 2;
    left = Math.max(margin, Math.min(window.innerWidth - estimatedWidth - margin, left));

    const placeAbove = rect.top > 130;
    const top = placeAbove ? rect.top - 8 : rect.bottom + 8;
    setCoords({ top, left, placeAbove });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const onScrollOrResize = () => updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (triggerRef.current && !triggerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Explain ${title} label`}
        aria-describedby={open ? tooltipId : undefined}
        onMouseEnter={() => {
          updatePosition();
          setOpen(true);
        }}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => {
          updatePosition();
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          updatePosition();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center justify-center rounded-full p-0.5 text-ink-muted hover:text-ink-primary focus-visible:text-ink-primary transition-colors cursor-pointer shrink-0 ${className}`}
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              transform: coords.placeAbove ? "translateY(-100%)" : "none",
              width: "264px",
            }}
            className="fixed z-[90] rounded-md border border-white/16 bg-plum-950/96 px-3 py-2.5 text-left shadow-[0_14px_34px_rgba(0,0,0,0.6)] backdrop-blur-md pointer-events-none"
          >
            <p className="text-xs font-semibold text-ink-primary">{title}</p>
            <p className="mt-1 text-[11px] leading-[1.5] text-ink-secondary font-normal">
              {description}
            </p>
          </div>,
          document.body
        )}
    </>
  );
};
