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
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          {label}
        </label>
      )}
      <div className="group relative flex items-center rounded-xl border border-[#E4E2DA] bg-white transition-all focus-within:border-zinc-900 focus-within:ring-2 focus-within:ring-zinc-900/10">
        {icon && <span className="pl-3 text-zinc-400 group-focus-within:text-zinc-900">{icon}</span>}
        <input
          type={type}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full appearance-none bg-transparent px-3.5 py-2 text-sm text-zinc-900 placeholder-zinc-400 outline-none ${
            mono ? "font-mono text-xs" : ""
          }`}
        />
      </div>
    </div>
  );
}
