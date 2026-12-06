"use client";

import type { ReactNode } from "react";
import { InfoTip } from "@/components/ui/InfoTip";

interface CustomInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  info?: string;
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
  info,
  type = "text",
  icon,
  required,
  className = "",
  mono = false,
}: CustomInputProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          <span>{label}</span>
          {info && <InfoTip text={info} />}
        </label>
      )}
      <div className="group relative flex items-center rounded-xl border border-[#E4E2DA] bg-white transition-all focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/15 dark:border-[#2C2C38] dark:bg-[#14141A] dark:focus-within:border-indigo-500">
        {icon && (
          <span className="pl-3 text-zinc-400 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400">
            {icon}
          </span>
        )}
        <input
          type={type}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full appearance-none bg-transparent px-3.5 py-2 text-sm text-zinc-900 placeholder-zinc-400 outline-none dark:text-zinc-100 dark:placeholder-zinc-500 ${
            mono ? "font-mono text-xs" : ""
          }`}
        />
      </div>
    </div>
  );
}
