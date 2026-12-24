"use client";

import { useEffect, useId, useRef, useState } from "react";
import { animated, useTransition } from "@react-spring/web";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  className?: string;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Select option...",
  label,
  className = "",
}: CustomSelectProps) {
  const selectId = useId();
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<{ openUp: boolean; maxHeight: number }>({
    openUp: false,
    maxHeight: 240,
  });
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const handleToggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const edge = 12;
      const spaceBelow = window.innerHeight - rect.bottom - edge;
      const spaceAbove = rect.top - edge;
      const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const available = openUp ? spaceAbove : spaceBelow;
      setPlacement({
        openUp,
        maxHeight: Math.max(120, Math.min(240, Math.floor(available - 6))),
      });
    }
    setOpen((o) => !o);
  };

  const yOffset = placement.openUp ? 6 : -6;
  const transitions = useTransition(open, {
    from: { opacity: 0, y: yOffset, scale: 0.96 },
    enter: { opacity: 1, y: 0, scale: 1 },
    leave: { opacity: 0, y: yOffset * 0.65, scale: 0.97 },
    config: { tension: 360, friction: 26 },
  });

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={selectId}
          className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <button
          ref={triggerRef}
          id={selectId}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={handleToggle}
          className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2 text-left text-sm transition-all dark:bg-[#14141A] ${
            open
              ? "border-indigo-600 ring-2 ring-indigo-600/15 dark:border-indigo-500"
              : "border-[#E4E2DA] hover:border-indigo-400 dark:border-[#2C2C38] dark:hover:border-indigo-500/60"
          }`}
        >
          <span
            className={`truncate ${
              selected ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-400 dark:text-zinc-500"
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${
              open ? "rotate-180 text-indigo-600 dark:text-indigo-400" : ""
            }`}
          />
        </button>

        {transitions((style, isOpen) =>
          isOpen ? (
            <animated.div
              role="listbox"
              style={{
                opacity: style.opacity,
                maxHeight: placement.maxHeight,
                transform: style.y.to((y) => `translateY(${y}px) scale(${style.scale.get()})`),
              }}
              className={`canvas-card absolute left-0 right-0 z-50 overflow-y-auto rounded-xl p-1.5 shadow-xl ${
                placement.openUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
              }`}
            >
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-zinc-400">No options</div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    key={opt.value}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                      isSelected
                        ? "bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200"
                        : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="truncate text-[11px] text-zinc-400">{opt.sublabel}</div>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    )}
                  </button>
                );
              })
            )}
          </animated.div>
        ) : null
      )}
      </div>
    </div>
  );
}
