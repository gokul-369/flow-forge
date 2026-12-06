"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Cpu,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { upsertAgent, upsertFlow } from "@/store/studioSlice";
import { SpringFadeIn } from "@/components/ui/SpringMotion";
import { ProviderBrandIcon, AgentModelIcon } from "@/components/icons/BrandIcons";

const BLUEPRINTS = [
  {
    id: "triage-router",
    title: "Support Triage Router",
    description:
      "Classifies incoming tickets, branches urgent escalations via Condition node, and drafts replies.",
    pipeline: ["Trigger", "Classifier", "Condition", "Responder"],
    tag: "Conditional DAG",
    icon: ShieldCheck,
    accent: "text-amber-700 bg-amber-50 border-amber-200",
  },
  {
    id: "code-review",
    title: "Automated PR Reviewer",
    description:
      "Audits code snippets or diffs for security vulnerabilities, edge cases, and refactoring ideas.",
    pipeline: ["Trigger", "PR Reviewer", "Report"],
    tag: "Engineering",
    icon: Layers,
    accent: "text-sky-700 bg-sky-50 border-sky-200",
  },
];

export default function HomePage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    user,
    agents,
    flows,
    tools,
    integrations,
    workflowRuns,
    sandboxRuns,
    metrics,
    initialized,
  } = useAppSelector((s) => s.studio);
  const [deployingId, setDeployingId] = useState<string | null>(null);

  async function handleDeployBlueprint(templateId: string) {
    setDeployingId(templateId);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId }),
      });
      if (res.ok) {
        const data = await res.json();
        for (const ag of data.createdAgents ?? []) {
          dispatch(upsertAgent(ag));
        }
        if (data.workflow) {
          dispatch(upsertFlow(data.workflow));
        }
        router.push("/flows");
      }
    } finally {
      setDeployingId(null);
    }
  }

  const recentActivity = [
    ...workflowRuns.map((r) => ({
      id: r.id,
      kind: "Workflow" as const,
      name: r.workflow?.name ?? "Workflow Run",
      status: r.status,
      timestamp: r.startedAt,
    })),
    ...sandboxRuns.map((s) => ({
      id: s.id,
      kind: "Sandbox" as const,
      name: s.agent?.name ?? "Agent Sandbox",
      status: s.status,
      timestamp: s.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 5);

  return (
    <SpringFadeIn className="mx-auto w-full max-w-6xl space-y-7 px-6 py-8">
      {/* Workspace Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E2DA] bg-white px-3 py-1 text-[11px] font-medium text-zinc-600 shadow-2xs">
            <Sparkles className="h-3 w-3 text-indigo-600" />
            <span>AI Agent &amp; Workflow Canvas</span>
          </div>
          <h1 className="font-display mt-2.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
            Welcome back, {user?.name ?? "Builder"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Craft tool-augmented agents, sketch multi-agent flows, and deploy REST endpoints.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/agents"
            className="canvas-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:border-indigo-400 dark:text-zinc-200"
          >
            <Plus className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            Craft Agent
          </Link>
          <Link
            href="/flows"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-indigo-700"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Open Flow Canvas
          </Link>
        </div>
      </div>

      {/* Compact Product Summary Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/agents"
          className="canvas-card flex items-center justify-between rounded-2xl px-4 py-3.5 transition hover:border-zinc-400"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-600">
              <Bot className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs text-zinc-500">Agents</div>
              <div className="font-display text-xl font-semibold tabular-nums text-zinc-900">
                {initialized ? agents.length : "—"}
              </div>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 text-zinc-400" />
        </Link>

        <Link
          href="/flows"
          className="canvas-card flex items-center justify-between rounded-2xl px-4 py-3.5 transition hover:border-zinc-400"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
              <GitBranch className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs text-zinc-500">Workflows</div>
              <div className="font-display text-xl font-semibold tabular-nums text-zinc-900">
                {initialized ? flows.length : "—"}
              </div>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 text-zinc-400" />
        </Link>

        <Link
          href="/runs"
          className="canvas-card flex items-center justify-between rounded-2xl px-4 py-3.5 transition hover:border-zinc-400"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs text-zinc-500">Executions</div>
              <div className="font-display text-xl font-semibold tabular-nums text-zinc-900">
                {initialized ? metrics.totalRuns : "—"}
              </div>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 text-zinc-400" />
        </Link>

        <Link
          href="/integrations"
          className="canvas-card flex items-center justify-between rounded-2xl px-4 py-3.5 transition hover:border-zinc-400"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
              <Wrench className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs text-zinc-500">Providers &amp; Tools</div>
              <div className="font-display text-xl font-semibold tabular-nums text-zinc-900">
                {initialized ? `${integrations.length} / ${tools.length}` : "—"}
              </div>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 text-zinc-400" />
        </Link>
      </div>

      {/* Main Workspace Grid: Your Workflows & Your Agents */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="canvas-card rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Your Workflows</h2>
              <p className="text-xs text-zinc-500">Multi-agent DAG pipelines</p>
            </div>
            <Link
              href="/flows"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
            >
              Open Canvas <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {flows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E4E2DA] p-6 text-center text-xs text-zinc-400">
              No workflows yet. Deploy a blueprint below or create one in Flow Canvas.
            </div>
          ) : (
            <div className="space-y-2.5">
              {flows.slice(0, 4).map((f) => (
                <Link
                  key={f.id}
                  href="/flows"
                  className="flex items-center justify-between rounded-xl border border-[#EFECE6] bg-zinc-50/70 p-3.5 transition hover:border-zinc-400 hover:bg-white"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-zinc-900">{f.name}</div>
                    <div className="mt-0.5 truncate text-xs text-zinc-500">
                      {f.description || `${f.nodes?.length ?? 0} nodes · ${f.edges?.length ?? 0} edges`}
                    </div>
                  </div>
                  <span className="ml-3 shrink-0 rounded-lg border border-[#E4E2DA] bg-white px-2 py-1 font-mono text-[10px] text-zinc-700">
                    {f.nodes?.length ?? 0} nodes
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="canvas-card rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Your Agents</h2>
              <p className="text-xs text-zinc-500">Prompted personas with attached tools</p>
            </div>
            <Link
              href="/agents"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline"
            >
              Open Studio <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {agents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E4E2DA] p-6 text-center text-xs text-zinc-400">
              No agents yet. Create your first agent in Agent Studio.
            </div>
          ) : (
            <div className="space-y-2.5">
              {agents.slice(0, 4).map((a) => (
                <Link
                  key={a.id}
                  href="/agents"
                  className="flex items-center justify-between rounded-xl border border-[#EFECE6] bg-zinc-50/70 p-3.5 transition hover:border-indigo-400 hover:bg-white dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-indigo-500"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E4E2DA] bg-white dark:border-[#2C2C38] dark:bg-[#191920]">
                      <AgentModelIcon model={a.model} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                        {a.name}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {a.description || "Custom AI agent"}
                      </div>
                    </div>
                  </div>
                  <span className="ml-3 inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E4E2DA] bg-white px-2 py-1 font-mono text-[10px] text-zinc-700 dark:border-[#2C2C38] dark:bg-[#191920] dark:text-zinc-300">
                    <Cpu className="h-2.5 w-2.5 text-indigo-600 dark:text-indigo-400" />
                    {a.model}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: Starter Blueprints + Connected Ecosystem & Recent Runs */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="canvas-card rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Starter Blueprints</h2>
              <p className="text-xs text-zinc-500">
                1-click deploy ready-to-run multi-agent templates
              </p>
            </div>
            <Rocket className="h-4 w-4 text-zinc-500" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {BLUEPRINTS.map((bp) => {
              const Icon = bp.icon;
              const isDeploying = deployingId === bp.id;
              return (
                <div
                  key={bp.id}
                  className="flex flex-col justify-between rounded-xl border border-[#EFECE6] bg-zinc-50/60 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border ${bp.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="rounded-md border border-[#E4E2DA] bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                        {bp.tag}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-zinc-900">{bp.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                      {bp.description}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-1 font-mono text-[10px] text-zinc-500">
                      {bp.pipeline.map((step, idx) => (
                        <span key={step} className="inline-flex items-center gap-1">
                          <span className="rounded border border-[#E4E2DA] bg-white px-1.5 py-0.5 text-zinc-700">
                            {step}
                          </span>
                          {idx < bp.pipeline.length - 1 && <span>→</span>}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeployBlueprint(bp.id)}
                    disabled={Boolean(deployingId)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {isDeploying ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    {isDeploying ? "Deploying..." : "Deploy Blueprint"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="canvas-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">Connected AI Providers</h2>
              <Link href="/integrations" className="text-xs font-medium text-indigo-700 hover:underline">
                Manage
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {integrations.map((intg) => (
                <div
                  key={intg.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E4E2DA] bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800"
                >
                  <ProviderBrandIcon
                    provider={intg.provider}
                    name={intg.name}
                    className="h-4 w-4"
                  />
                  <span>{intg.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 border-t border-[#EFECE6] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Recent Runs
              </h3>
              <Link href="/runs" className="text-xs font-medium text-zinc-700 hover:underline">
                View all
              </Link>
            </div>
            {recentActivity.length === 0 ? (
              <p className="text-xs text-zinc-400">No executions yet.</p>
            ) : (
              <div className="space-y-1.5">
                {recentActivity.map((item) => (
                  <Link
                    key={item.id}
                    href="/runs"
                    className="flex items-center justify-between rounded-lg border border-[#EFECE6] bg-zinc-50/70 px-3 py-2 text-xs hover:bg-white"
                  >
                    <span className="flex items-center gap-2 truncate font-medium text-zinc-800">
                      {item.status === "COMPLETED" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                      )}
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="ml-2 shrink-0 text-[10px] text-zinc-400">{item.kind}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </SpringFadeIn>
  );
}
