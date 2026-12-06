"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Code2,
  GitBranch,
  KeyRound,
  Play,
  Plug,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useAppSelector } from "@/store";
import { ProviderBrandIcon } from "@/components/icons/BrandIcons";
import { SpringFadeIn } from "@/components/ui/SpringMotion";

export default function HomePage() {
  const { agents, flows, tools, integrations, initialized } = useAppSelector(
    (s) => s.studio
  );

  const steps = [
    {
      step: "01",
      title: "Connect your Gemini Key",
      desc: "Open AI & Tools, click the Google Gemini tile, paste your key, and fetch live models.",
      href: "/integrations",
      icon: KeyRound,
    },
    {
      step: "02",
      title: "Craft & Test an Agent",
      desc: "Open Agent Studio, pick a model from the dropdown, and run the live SSE sandbox.",
      href: "/agents",
      icon: Play,
    },
    {
      step: "03",
      title: "Run & Expose as API",
      desc: "Open Flow Canvas, execute your DAG live, and copy the REST / SSE endpoint.",
      href: "/flows",
      icon: Code2,
    },
  ];

  return (
    <SpringFadeIn className="mx-auto w-full max-w-6xl px-6 py-10">
      <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#7C5CFF]/35 bg-[#7C5CFF]/15 px-3 py-1 text-[11px] font-medium text-[#C084FC]">
            <Sparkles className="h-3 w-3" />
            <span>Perspective Studio</span>
          </div>
          <h1 className="mt-3 bg-gradient-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
            Multi-Agent Orchestration Studio
          </h1>
          <p className="mt-2 max-w-xl text-sm text-zinc-400">
            Craft tool-augmented AI agents, wire visual DAG pipelines, and invoke your flows
            from any app via REST or SSE.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/agents"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.09]"
          >
            <Bot className="h-3.5 w-3.5 text-[#C084FC]" />
            New Agent
          </Link>
          <Link
            href="/flows"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#9F7AEA] px-3.5 py-2 text-xs font-medium text-white shadow-[0_0_24px_rgba(124,92,255,0.4)] transition hover:brightness-110"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Open Canvas
          </Link>
        </div>
      </div>

      {/* Perspective Glass Bento Grid */}
      <div className="grid gap-4 md:grid-cols-12">
        <Link
          href="/agents"
          className="glass-panel group relative flex flex-col justify-between rounded-2xl p-6 transition hover:border-[#7C5CFF]/50 md:col-span-6"
        >
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#7C5CFF]/35 bg-[#7C5CFF]/15 text-[#C084FC]">
                  <Bot className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-white">Agent Studio</h2>
                  <p className="text-xs text-zinc-400">Prompts, tools &amp; SSE sandbox</p>
                </div>
              </div>
              <span className="font-mono text-2xl font-semibold tabular-nums text-white">
                {initialized ? agents.length : "—"}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap gap-1.5">
              {agents.slice(0, 4).map((a) => (
                <span
                  key={a.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C084FC]" />
                  {a.name}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/[0.07] pt-3.5 text-xs text-zinc-400 group-hover:text-[#C084FC]">
            <span>Configure agents &amp; test prompts</span>
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </Link>

        <Link
          href="/flows"
          className="glass-panel group relative flex flex-col justify-between rounded-2xl p-6 transition hover:border-emerald-400/50 md:col-span-6"
        >
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
                  <GitBranch className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-white">Visual Flow Canvas</h2>
                  <p className="text-xs text-zinc-400">DAG runner &amp; REST invoke API</p>
                </div>
              </div>
              <span className="font-mono text-2xl font-semibold tabular-nums text-white">
                {initialized ? flows.length : "—"}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap gap-1.5">
              {flows.slice(0, 3).map((f) => (
                <span
                  key={f.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {f.name}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/[0.07] pt-3.5 text-xs text-zinc-400 group-hover:text-emerald-300">
            <span>Orchestrate &amp; deploy workflows</span>
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </Link>

        <Link
          href="/integrations"
          className="glass-panel group flex items-center justify-between rounded-2xl p-5 transition hover:border-amber-400/40 md:col-span-6"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
              <Plug className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">AI Integrations</h2>
              <div className="mt-1 flex items-center gap-2">
                <ProviderBrandIcon provider="gemini" name="Gemini" className="h-3.5 w-3.5" />
                <ProviderBrandIcon provider="openai-compatible" name="OpenAI" className="h-3.5 w-3.5" />
                <ProviderBrandIcon provider="anthropic" name="Claude" className="h-3.5 w-3.5" />
                <span className="text-xs text-zinc-400">Gemini, OpenAI, Claude &amp; more</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xl font-semibold tabular-nums text-white">
              {initialized ? integrations.length : "—"}
            </span>
            <ArrowUpRight className="h-4 w-4 text-zinc-500 group-hover:text-amber-300" />
          </div>
        </Link>

        <Link
          href="/integrations"
          className="glass-panel group flex items-center justify-between rounded-2xl p-5 transition hover:border-sky-400/40 md:col-span-6"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
              <Wrench className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">Tool Registry</h2>
              <p className="text-xs text-zinc-400">Built-in &amp; HTTP webhook functions</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xl font-semibold tabular-nums text-white">
              {initialized ? tools.length : "—"}
            </span>
            <ArrowUpRight className="h-4 w-4 text-zinc-500 group-hover:text-sky-300" />
          </div>
        </Link>
      </div>

      {/* Quickstart Guide */}
      <div className="glass-panel mt-8 rounded-2xl p-6">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          How to Test &amp; Use Your Flows
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <Link
                key={s.step}
                href={s.href}
                className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-4 transition hover:border-[#7C5CFF]/45 hover:bg-white/[0.06]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-[#C084FC]">
                    STEP {s.step}
                  </span>
                  <Icon className="h-4 w-4 text-zinc-400" />
                </div>
                <div className="mt-2 text-sm font-semibold text-white">{s.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">{s.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </SpringFadeIn>
  );
}
