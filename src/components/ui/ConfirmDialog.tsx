"use client";

import { AlertTriangle, HelpCircle, X } from "lucide-react";
import { SpringModal } from "./SpringMotion";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: "danger" | "warning" | "info";
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  variant = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const isWarning = variant === "warning";
  const isInfo = variant === "info";
  return (
    <SpringModal open={open} onClose={onCancel} maxWidth="max-w-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              isInfo
                ? "border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400"
                : isWarning
                ? "border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400"
                : "border-red-200 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400"
            }`}
          >
            {isInfo ? (
              <HelpCircle className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </span>
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {description}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#E4E2DA] bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-200 dark:hover:bg-white/[0.06]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onCancel();
          }}
          className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm ${
            isInfo
              ? "bg-indigo-600 hover:bg-indigo-700"
              : isWarning
              ? "bg-amber-600 hover:bg-amber-700"
              : "bg-red-600 hover:bg-red-700"
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </SpringModal>
  );
}
