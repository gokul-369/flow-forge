"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  Rocket,
  ShieldCheck,
  XCircle,
  Zap,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { upsertAgent, upsertFlow } from "@/store/studioSlice";
import { SpringFadeIn } from "@/components/ui/SpringMotion";
import { ProviderBrandIcon } from "@/components/icons/BrandIcons";

const BLUEPRINTS = [
  {
    id: "triage-router",
    title: "Support Triage Router",
    description:
      "Classifies incoming requests, branches URGENT escalations via Condition node, and drafts replies.",
    nodesCount: 5,
    tag: "Conditional DAG",
    icon: ShieldCheck,
    accent: "text-amber-300 bg-amber-500/10 border-amber-500/25",
  },
  {
    id: "code-review",
    title: "Automated PR Reviewer",
    description:
      "Audits code snippets or diffs for security vulnerabilities, edge cases, and refactoring ideas.",
    nodesCount: 3,
    tag: "Single Agent",
    icon: Layers,
    accent: "text-cyan-300 bg-cyan-500/10 border-cyan-500/25",
  },
];

export default function HomePage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, agents, flows, integrations, workflowRuns, sandboxRuns, metrics, initialized } =
    useAppSelector((s) => s.studio);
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

  // Merge recent workflow + sandbox runs for the activity feed & latency bars
  const recentActivity = [
    ...workflowRuns.map((r) => {
      const dur =
        r.completedAt && r.startedAt
          ? new Date(r.completedAt).getTime() - new Date(r.startedAt).getTime()
          : (r.nodeLogs ?? []).reduce((a, n) => a + (n.durationMs ?? 0), 0);
      const tok = (r.nodeLogs ?? []).reduce((a, n) => a + (n.tokensUsed ?? 0), 0);
      return {
        id: r.id,
        kind: "Workflow" as const,
        name: r.workflow?.name ?? "Workflow Run",
        status: r.status,
        durationMs: dur,
        tokens: tok,
        timestamp: r.startedAt,
      };
    }),
    ...sandboxRuns.map((s) => ({
      id: s.id,
      kind: "Sandbox" as const,
      name: s.agent?.name ?? "Agent Sandbox",
      status: s.status,
      durationMs: s.durationMs ?? 0,
      tokens: s.tokensUsed ?? 0,
      timestamp: s.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8);

  const maxBarMs = Math.max(100, ...recentActivity.map((r) => r.durationMs));
  const defaultProvider = integrations.find((i) => i.isDefault) ?? integrations[0];

  return (
    <SpringFadeIn className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Welcome back, {user?.name ?? "Builder"}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Workspace telemetry, active agents, and workflow execution health.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/agents"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08]"
          >
            <Plus className="h-3.5 w-3.5 text-[#C084FC]" />
            New Agent
          </Link>
          <Link
            href="/flows"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#9F7AEA] px-3.5 py-2 text-xs font-medium text-white shadow-[0_0_22px_rgba(124,92,255,0.38)] transition hover:brightness-110"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Open Flow Canvas
          </Link>
        </div>
      </div>

      {/* 4 KPI Telemetry Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/agents"
          className="glass-panel group rounded-2xl p-5 transition hover:border-[#7C5CFF]/50"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Active Agents</span>
            <Bot className="h-4 w-4 text-[#C084FC]" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold tabular-nums text-white">
              {initialized ? agents.length : "—"}
            </span>
            <span className="text-[11px] text-zinc-400 group-hover:text-[#C084FC]">
              Studio →
            </span>
          </div>
        </Link>

        <Link
          href="/flows"
          className="glass-panel group rounded-2xl p-5 transition hover:border-emerald-400/50"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Workflow Pipelines</span>
            <GitBranch className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold tabular-nums text-white">
              {initialized ? flows.length : "—"}
            </span>
            <span className="text-[11px] text-zinc-400 group-hover:text-emerald-300">
              Canvas →
            </span>
          </div>
        </Link>

        <Link
          href="/runs"
          className="glass-panel group rounded-2xl p-5 transition hover:border-cyan-400/50"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Total Executions</span>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold tabular-nums text-white">
              {initialized ? metrics.totalRuns : "—"}
            </span>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              {metrics.successRate}% pass
            </span>
          </div>
        </Link>

        <Link
          href="/integrations"
          className="glass-panel group rounded-2xl p-5 transition hover:border-amber-400/50"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Avg Latency</span>
            <Zap className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold tabular-nums text-white">
              {initialized ? `${metrics.avgLatencyMs}ms` : "—"}
            </span>
            <span className="font-mono text-[11px] text-zinc-400">
              {metrics.totalTokens.toLocaleString()} tok
            </span>
          </div>
        </Link>
      </div>

      {/* Middle Row: Latency Telemetry + 1-Click Starter Blueprints */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Latency & Token Activity Chart */}
        <div className="glass-panel flex flex-col justify-between rounded-2xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Execution Latency Profile</h2>
              <p className="text-xs text-zinc-400">
                Recent workflow &amp; sandbox response times (ms)
              </p>
            </div>
            {defaultProvider && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300">
                <ProviderBrandIcon
                  provider={defaultProvider.provider}
                  name={defaultProvider.name}
                  className="h-3.5 w-3.5"
                />
                <span className="font-mono">{defaultProvider.defaultModel}</span>
              </div>
            )}
          </div>

          {recentActivity.length === 0 ? (
            <div className="my-8 rounded-xl border border-dashed border-white/[0.08] p-8 text-center text-xs text-zinc-500">
              No execution telemetry yet. Run an agent in Studio or execute a flow to see live
              latency bars here.
            </div>
          ) : (
            <div className="mt-6 flex h-40 items-end gap-2.5 border-b border-white/[0.06] pb-2">
              {recentActivity
                .slice()
                .reverse()
                .map((item) => {
                  const pct = Math.max(12, Math.round((item.durationMs / maxBarMs) * 100));
                  const isErr = item.status === "FAILED";
                  return (
                    <div
                      key={item.id}
                      className="group relative flex flex-1 flex-col items-center justify-end h-full"
                    >
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full max-w-[38px] rounded-t-lg transition-all ${
                          isErr
                            ? "bg-red-500/70 group-hover:bg-red-400"
                            : "bg-gradient-to-t from-[#7C5CFF]/60 to-cyan-400/80 group-hover:brightness-125"
                        }`}
                        title={`${item.name}: ${item.durationMs}ms (${item.tokens} tokens)`}
                      />
                      <span className="mt-2 truncate w-full text-center font-mono text-[9px] text-zinc-500">
                        {item.durationMs}ms
                      </span>
                    </div>
                  );
                })}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-[#C084FC]" />
              {integrations.length} AI provider{integrations.length === 1 ? "" : "s"} connected
            </span>
            <Link href="/runs" className="inline-flex items-center gap-1 text-[#C084FC] hover:underline">
              View full logs
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* 1-Click Starter Blueprints */}
        <div className="glass-panel flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">Starter Blueprints</h2>
                <p className="text-xs text-zinc-400">
                  1-click deploy production multi-agent templates
                </p>
              </div>
              <Rocket className="h-4 w-4 text-[#C084FC]" />
            </div>

            <div className="mt-4 space-y-3">
              {BLUEPRINTS.map((bp) => {
                const Icon = bp.icon;
                const isDeploying = deployingId === bp.id;
                return (
                  <div
                    key={bp.id}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5 transition hover:border-white/[0.14]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${bp.accent}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-white">{bp.title}</span>
                            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] text-zinc-300">
                              {bp.tag}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                            {bp.description}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5">
                      <span className="font-mono text-[10px] text-zinc-500">
                        {bp.nodesCount} nodes
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeployBlueprint(bp.id)}
                        disabled={Boolean(deployingId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C5CFF]/20 px-2.5 py-1 text-[11px] font-medium text-[#C084FC] transition hover:bg-[#7C5CFF]/35 hover:text-white disabled:opacity-50"
                      >
                        {isDeploying ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Plus className="h-3 w-3" />
                        )}
                        {isDeploying ? "Deploying..." : "Deploy to Canvas"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Executions Table */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Executions</h2>
            <p className="text-xs text-zinc-400">Latest workflow and sandbox runs</p>
          </div>
          <Link
            href="/runs"
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.07]"
          >
            All Runs
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentActivity.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] p-6 text-center text-xs text-zinc-500">
            No executions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="pb-2.5 font-medium">Name</th>
                  <th className="pb-2.5 font-medium">Type</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium">Latency</th>
                  <th className="pb-2.5 font-medium">Tokens</th>
                  <th className="pb-2.5 text-right font-medium">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {recentActivity.map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 font-medium text-white">{row.name}</td>
                    <td className="py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                          row.kind === "Workflow"
                            ? "bg-emerald-500/10 text-emerald-300"
                            : "bg-[#7C5CFF]/15 text-[#C084FC]"
                        }`}
                      >
                        {row.kind}
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                          row.status === "COMPLETED" ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {row.status === "COMPLETED" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 font-mono text-zinc-300">{row.durationMs}ms</td>
                    <td className="py-3 font-mono text-zinc-400">{row.tokens}</td>
                    <td className="py-3 text-right text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(row.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SpringFadeIn>
  );
}
