"use client";

import { useState } from "react";
import { Check, Code2, Copy, Shield, User } from "lucide-react";
import { useAppSelector } from "@/store";
import { SpringFadeIn } from "@/components/ui/SpringMotion";

export default function SettingsPage() {
  const { user, flows } = useAppSelector((s) => s.studio);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  function copyUrl(id: string, url: string) {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <SpringFadeIn className="mx-auto w-full max-w-4xl space-y-6 px-6 py-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Manage your account session and workflow invoke endpoints.
        </p>
      </div>

      {/* Account Profile */}
      <section className="canvas-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400">
            <User className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Account Profile</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Authenticated via HttpOnly JWT session</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="canvas-subcard rounded-xl p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Name</div>
            <div className="mt-1 text-sm font-medium text-zinc-900 dark:text-white">{user?.name ?? "—"}</div>
          </div>
          <div className="canvas-subcard rounded-xl p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Email</div>
            <div className="mt-1 text-sm font-medium text-zinc-900 dark:text-white">{user?.email ?? "—"}</div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <Shield className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Zero-trust isolation active: all agents, workflows, tools, and AI keys are scoped
            exclusively to your account.
          </span>
        </div>
      </section>

      {/* Deployed Workflow Endpoints */}
      <section className="canvas-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700">
            <Code2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Workflow REST &amp; SSE Endpoints</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Invoke any workflow programmatically via HTTP POST
            </p>
          </div>
        </div>

        {flows.length === 0 ? (
          <p className="text-xs text-zinc-400">No workflows created yet.</p>
        ) : (
          <div className="space-y-2.5">
            {flows.map((f) => {
              const url = `${origin}/api/v1/flows/${f.id}/invoke`;
              return (
                <div
                  key={f.id}
                  className="canvas-subcard flex flex-col justify-between gap-2 rounded-xl p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-900 dark:text-white">{f.name}</div>
                    <div className="mt-0.5 truncate font-mono text-[11px] text-sky-700 dark:text-sky-400">
                      POST {url}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyUrl(f.id, url)}
                    className="canvas-card inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-indigo-400 dark:text-zinc-200"
                  >
                    {copiedId === f.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === f.id ? "Copied" : "Copy URL"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </SpringFadeIn>
  );
}
