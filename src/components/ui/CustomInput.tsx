"use client";

import { useId, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { InfoTip } from "@/components/ui/InfoTip";

interface CustomInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  ariaLabel?: string;
  info?: string;
  type?: "text" | "password" | "email";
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
  ariaLabel,
  info,
  type = "text",
  icon,
  required,
  className = "",
  mono = false,
}: CustomInputProps) {
  const inputId = useId();
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const effectiveType = isPassword && showPassword ? "text" : type;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
        >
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
          id={inputId}
          type={effectiveType}
          required={required}
          aria-label={ariaLabel}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full appearance-none bg-transparent px-3.5 py-2 text-sm text-zinc-900 placeholder-zinc-400 outline-none dark:text-zinc-100 dark:placeholder-zinc-500 ${
            mono ? "font-mono text-xs" : ""
          } ${isPassword ? "pr-10" : ""}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
