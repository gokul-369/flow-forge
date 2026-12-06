"use client";

import type { ReactNode } from "react";

interface CustomInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  type?: "text" | "password";
  icon?: ReactNode;
  required?: boolean;
  className?: string;
  mono?: boolean;
}

export function CustomInput({
  value,
  onChange,
  placeholder,
  label,
  type = "text",
  icon,
  required,
  className = "",
  mono = false,
}: CustomInputProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          {label}
        </label>
      )}
      <div className="group relative flex items-center rounded-xl border border-white/[0.08] bg-zinc-900/70 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] transition-all focus-within:border-indigo-500/70 focus-within:bg-zinc-900 focus-within:ring-2 focus-within:ring-indigo-500/20">
        {icon && <span className="pl-3 text-zinc-500 group-focus-within:text-indigo-400">{icon}</span>}
        <input
          type={type}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full appearance-none bg-transparent px-3.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none ${
            mono ? "font-mono text-xs" : ""
          }`}
        />
      </div>
    </div>
  );
}
