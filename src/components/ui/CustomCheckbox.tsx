"use client";

import { Check } from "lucide-react";

interface CustomCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  className?: string;
}

export function CustomCheckbox({
  checked,
  onChange,
  label,
  description,
  className = "",
}: CustomCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`group flex items-start gap-2.5 text-left ${className}`}
    >
      <span
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-all ${
          checked
            ? "border-indigo-400 bg-indigo-500 text-white shadow-[0_0_12px_rgba(99,102,241,0.45)]"
            : "border-white/20 bg-zinc-900/80 group-hover:border-white/40"
        }`}
      >
        {checked && <Check className="h-3 w-3 stroke-[3]" />}
      </span>
      {(label || description) && (
        <span className="min-w-0 flex-1">
          {label && <span className="block text-xs font-medium text-zinc-200">{label}</span>}
          {description && (
            <span className="block text-[11px] text-zinc-400">{description}</span>
          )}
        </span>
      )}
    </button>
  );
}
