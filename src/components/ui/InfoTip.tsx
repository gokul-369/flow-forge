"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

interface InfoTipProps {
  text: string;
}

export function InfoTip({ text }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const tooltipWidth = 240;
    const clampedLeft = Math.min(
      Math.max(8, rect.left + rect.width / 2 - tooltipWidth / 2),
      window.innerWidth - tooltipWidth - 8
    );
    setPos({ top: rect.top - 8, left: clampedLeft });
  }, [open]);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        aria-label="More info"
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full text-zinc-400 transition hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-400"
      >
        <Info className="h-3 w-3" />
      </button>
      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            role="tooltip"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: 240,
              transform: "translateY(-100%)",
            }}
            className="canvas-card pointer-events-none z-[9999] rounded-xl px-3 py-2 text-[11px] font-normal normal-case tracking-normal leading-relaxed text-zinc-700 shadow-xl dark:text-zinc-200"
          >
            {text}
          </span>,
          document.body
        )}
    </span>
  );
}
