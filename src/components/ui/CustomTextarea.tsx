"use client";

interface CustomTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  rows?: number;
  mono?: boolean;
  className?: string;
}

export function CustomTextarea({
  value,
  onChange,
  placeholder,
  label,
  rows = 4,
  mono = false,
  className = "",
}: CustomTextareaProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          {label}
        </label>
      )}
      <div className="rounded-xl border border-white/[0.08] bg-zinc-900/70 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] transition-all focus-within:border-indigo-500/70 focus-within:bg-zinc-900 focus-within:ring-2 focus-within:ring-indigo-500/20">
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full resize-y appearance-none bg-transparent p-3.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none ${
            mono ? "font-mono text-xs leading-relaxed" : ""
          }`}
        />
      </div>
    </div>
  );
}
