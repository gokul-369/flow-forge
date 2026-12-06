"use client";

import { InfoTip } from "@/components/ui/InfoTip";

interface CustomTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  info?: string;
  rows?: number;
  mono?: boolean;
  className?: string;
}

export function CustomTextarea({
  value,
  onChange,
  placeholder,
  label,
  info,
  rows = 4,
  mono = false,
  className = "",
}: CustomTextareaProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          <span>{label}</span>
          {info && <InfoTip text={info} />}
        </label>
      )}
      <div className="rounded-xl border border-[#E4E2DA] bg-white transition-all focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/15 dark:border-[#2C2C38] dark:bg-[#14141A] dark:focus-within:border-indigo-500">
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full resize-y appearance-none bg-transparent p-3.5 text-sm text-zinc-900 placeholder-zinc-400 outline-none dark:text-zinc-100 dark:placeholder-zinc-500 ${
            mono ? "font-mono text-xs leading-relaxed" : ""
          }`}
        />
      </div>
    </div>
  );
}
