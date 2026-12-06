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
            ? "border-indigo-600 bg-indigo-600 text-white"
            : "border-zinc-300 bg-white group-hover:border-indigo-400 dark:border-zinc-600 dark:bg-[#14141A]"
        }`}
      >
        {checked && <Check className="h-3 w-3 stroke-[3]" />}
      </span>
      {(label || description) && (
        <span className="min-w-0 flex-1">
          {label && (
            <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {label}
            </span>
          )}
          {description && (
            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
              {description}
            </span>
          )}
        </span>
      )}
    </button>
  );
}
