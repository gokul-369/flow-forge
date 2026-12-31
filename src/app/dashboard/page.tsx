"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Circle,
  Compass,
  Cpu,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  addTool,
  fetchMarketplaceTemplates,
  incrementTemplateCloneCount,
  upsertAgent,
  upsertFlow,
} from "@/store/studioSlice";
import { SpringCollapse, SpringFadeIn } from "@/components/ui/SpringMotion";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProviderBrandIcon, AgentModelIcon } from "@/components/icons/BrandIcons";
import { startProductTour } from "@/components/onboarding/ProductTour";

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
    marketplaceTemplates,
    marketplaceHydrated,
    marketplaceStatus,
  } = useAppSelector((s) => s.studio);
  const [deployingId, setDeployingId] = useState<string | null>(null);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [quickstartDismissed, setQuickstartDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("ff_quickstart_dismissed") === "1";
  });

  useEffect(() => {
    if (!marketplaceHydrated && marketplaceStatus !== "loading") {
      void dispatch(fetchMarketplaceTemplates());
    }
  }, [marketplaceHydrated, marketplaceStatus, dispatch]);

  const [shuffleSeed] = useState(() => Math.random());

  const featuredTemplates = useMemo(() => {
    if (marketplaceTemplates.length <= 2) return marketplaceTemplates;
    const pool = [...marketplaceTemplates];
    let s = Math.floor(shuffleSeed * 2147483647) || 1;
    for (let i = pool.length - 1; i > 0; i--) {
      s = (s * 48271) % 2147483647;
      const j = s % (i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 2);
  }, [marketplaceTemplates, shuffleSeed]);

  function dismissQuickstart() {
    setQuickstartDismissed(true);
    localStorage.setItem("ff_quickstart_dismissed", "1");
  }

  async function handleDeployMarketplaceItem(templateId: string) {
    setDeployingId(templateId);
    setDeployError(null);
    try {
      const res = await fetch(`/api/marketplace/${encodeURIComponent(templateId)}/clone`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDeployError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to clone template (${res.status}).`
        );
        return;
      }
      const data = await res.json();
      for (const ag of data.clonedAgents ?? []) {
        dispatch(upsertAgent(ag));
      }
      for (const tl of data.clonedTools ?? []) {
        dispatch(addTool(tl));
      }
      dispatch(incrementTemplateCloneCount(templateId));
      const clonedFlow = data.flow ?? data.workflow;
      if (clonedFlow) {
        dispatch(upsertFlow(clonedFlow));
        router.push(`/flows?flowId=${encodeURIComponent(clonedFlow.id)}&cloned=1`);
      } else {
        router.push("/flows");
      }
    } catch {
      setDeployError("Network error while cloning template. Please try again.");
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

  const checklistItems = [
    {
      id: "provider",
      label: "Connect an AI provider",
      hint: "Gemini, OpenAI, Anthropic, or Ollama",
      href: "/integrations",
      done: integrations.length > 0,
    },
    {
      id: "agent",
      label: "Create your first agent",
      hint: "Craft a persona & test in Sandbox",
      href: "/agents?new=1",
      done: agents.length > 0,
    },
    {
      id: "flow",
      label: "Build or deploy a workflow",
      hint: "Wire nodes on Flow Canvas or clone a blueprint",
      href: "/flows",
      done: flows.length > 0,
    },
    {
      id: "run",
      label: "Run & inspect a trace",
      hint: "Watch live SSE output in Execution Runs",
      href: "/runs",
      done: metrics.totalRuns > 0 || workflowRuns.length > 0,
    },
  ];
  const completedSteps = checklistItems.filter((i) => i.done).length;
  const showChecklist = initialized && !quickstartDismissed && completedSteps < checklistItems.length;

  return (
    <SpringFadeIn className="mx-auto w-full max-w-[1600px] space-y-7 px-6 py-8">
      {/* Workspace Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="canvas-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 shadow-2xs">
            <Sparkles className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
            <span>AI Agent &amp; Workflow Canvas</span>
          </div>
          <h1 className="font-display mt-2.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
            Welcome back, {user?.name ?? "Builder"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Craft tool-augmented agents, sketch multi-agent flows, and deploy REST endpoints.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/agents?new=1"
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

      <SpringCollapse open={Boolean(deployError)} unmountOnExit>
        {deployError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <span>{deployError}</span>
            <button
              type="button"
              onClick={() => setDeployError(null)}
              className="shrink-0 font-semibold underline hover:opacity-80"
            >
              Dismiss
            </button>
          </div>
        )}
      </SpringCollapse>

      <SpringCollapse open={showChecklist} unmountOnExit>
        {showChecklist && (
          <section className="canvas-card rounded-2xl border-indigo-200/80 p-5 dark:border-indigo-500/25">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Getting Started · {completedSteps} / {checklistItems.length} complete
                </div>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Simulator Mode is active so you can test right away—or follow these 4 quick steps.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={startProductTour}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#4f46e5] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                >
                  <Compass className="h-3.5 w-3.5" />
                  Take 45s Tour
                </button>
                <button
                  type="button"
                  onClick={dismissQuickstart}
                  className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                >
                  Dismiss
                </button>
              </div>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-[#2c2d3a]">
              <div
                style={{ width: `${(completedSteps / checklistItems.length) * 100}%` }}
                className="h-full rounded-full bg-[#4f46e5] transition-all duration-500 dark:bg-[#6366f1]"
              />
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {checklistItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`canvas-subcard flex items-start gap-2.5 rounded-xl p-3 transition hover:border-indigo-400 ${
                    item.done ? "opacity-75" : ""
                  }`}
                >
                  {item.done ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold ${
                        item.done
                          ? "line-through text-zinc-500 dark:text-zinc-400"
                          : "text-zinc-900 dark:text-white"
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {item.hint}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </SpringCollapse>

      {/* Compact Product Summary Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            href: "/agents",
            label: "Agents",
            value: initialized ? (
              agents.length
            ) : (
              <Skeleton className="mt-1 h-6 w-10 rounded-md" />
            ),
            icon: Bot,
            iconClass:
              "border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400",
            borderHover: "hover:border-indigo-400/80 dark:hover:border-indigo-500/70",
            wash: "from-indigo-500/18 via-indigo-500/5 to-transparent dark:from-indigo-500/25",
            orb: "bg-indigo-500/25 dark:bg-indigo-500/30",
            arrowHover: "group-hover:text-indigo-600 dark:group-hover:text-indigo-400",
          },
          {
            href: "/flows",
            label: "Workflows",
            value: initialized ? (
              flows.length
            ) : (
              <Skeleton className="mt-1 h-6 w-10 rounded-md" />
            ),
            icon: GitBranch,
            iconClass:
              "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400",
            borderHover: "hover:border-emerald-400/80 dark:hover:border-emerald-500/70",
            wash: "from-emerald-500/18 via-emerald-500/5 to-transparent dark:from-emerald-500/25",
            orb: "bg-emerald-500/25 dark:bg-emerald-500/30",
            arrowHover: "group-hover:text-emerald-600 dark:group-hover:text-emerald-400",
          },
          {
            href: "/runs",
            label: "Executions",
            value: initialized ? (
              metrics.totalRuns
            ) : (
              <Skeleton className="mt-1 h-6 w-12 rounded-md" />
            ),
            icon: Activity,
            iconClass:
              "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-400",
            borderHover: "hover:border-sky-400/80 dark:hover:border-sky-500/70",
            wash: "from-sky-500/18 via-sky-500/5 to-transparent dark:from-sky-500/25",
            orb: "bg-sky-500/25 dark:bg-sky-500/30",
            arrowHover: "group-hover:text-sky-600 dark:group-hover:text-sky-400",
          },
          {
            href: "/integrations",
            label: "Providers & Tools",
            value: initialized ? (
              `${integrations.length} / ${tools.length}`
            ) : (
              <Skeleton className="mt-1 h-6 w-16 rounded-md" />
            ),
            icon: Wrench,
            iconClass:
              "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400",
            borderHover: "hover:border-amber-400/80 dark:hover:border-amber-500/70",
            wash: "from-amber-500/18 via-amber-500/5 to-transparent dark:from-amber-500/25",
            orb: "bg-amber-500/25 dark:bg-amber-500/30",
            arrowHover: "group-hover:text-amber-600 dark:group-hover:text-amber-400",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className={`canvas-card group relative flex items-center justify-between overflow-hidden rounded-2xl px-4 py-3.5 transition-all duration-300 ${card.borderHover}`}
            >
              {/* Top-Right Accent Hue Gradient on Hover */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-bl ${card.wash} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
              />
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full ${card.orb} opacity-0 blur-2xl transition-all duration-500 group-hover:scale-125 group-hover:opacity-100`}
              />

              <div className="relative z-10 flex items-center gap-3">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 ${card.iconClass}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">{card.label}</div>
                  <div className="font-display text-xl font-semibold tabular-nums text-zinc-900 dark:text-white">
                    {card.value}
                  </div>
                </div>
              </div>
              <ArrowUpRight
                className={`relative z-10 h-4 w-4 text-zinc-400 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${card.arrowHover}`}
              />
            </Link>
          );
        })}
      </div>

      {/* Main Workspace Grid: Your Workflows & Your Agents */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="canvas-card min-w-0 rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Your Workflows</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Multi-agent DAG pipelines</p>
            </div>
            <Link
              href="/flows"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Open Canvas <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {!initialized ? (
            <div className="space-y-2.5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[62px] w-full rounded-xl" />
              ))}
            </div>
          ) : flows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E4E2DA] p-6 text-center text-xs text-zinc-400 dark:border-[#2C2C38]">
              No workflows yet. Deploy a blueprint below or create one in Flow Canvas.
            </div>
          ) : (
            <div className="space-y-2.5">
              {flows.slice(0, 4).map((f) => (
                <Link
                  key={f.id}
                  href={`/flows?flowId=${f.id}`}
                  className="canvas-subcard flex items-center justify-between rounded-xl p-3.5 transition hover:border-indigo-400 dark:hover:border-indigo-500"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-zinc-900 dark:text-white">{f.name}</div>
                    <div className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {f.description || `${f.nodes?.length ?? 0} nodes · ${f.edges?.length ?? 0} edges`}
                    </div>
                  </div>
                  <span className="canvas-card ml-3 shrink-0 rounded-lg px-2 py-1 font-mono text-[10px] text-zinc-700 dark:text-zinc-300">
                    {f.nodes?.length ?? 0} nodes
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="canvas-card min-w-0 rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Your Agents</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Prompted personas with attached tools</p>
            </div>
            <Link
              href="/agents"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
            >
              Open Studio <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {!initialized ? (
            <div className="space-y-2.5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[62px] w-full rounded-xl" />
              ))}
            </div>
          ) : agents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E4E2DA] p-6 text-center text-xs text-zinc-400 dark:border-[#2C2C38]">
              No agents yet. Create your first agent in Agent Studio.
            </div>
          ) : (
            <div className="space-y-2.5">
              {agents.slice(0, 4).map((a) => (
                <Link
                  key={a.id}
                  href={`/agents?agentId=${a.id}`}
                  className="canvas-subcard flex items-center justify-between rounded-xl p-3.5 transition hover:border-indigo-400 dark:hover:border-indigo-500"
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
        <section data-tour="home-blueprints" className="canvas-card min-w-0 rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">From the Marketplace</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                1-click clone ready-to-run community &amp; preset workflows
              </p>
            </div>
            <Link
              href="/marketplace"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E4E2DA] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-200 dark:hover:border-indigo-500/60 dark:hover:text-indigo-400"
            >
              Marketplace
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {!marketplaceHydrated ? (
              <>
                <Skeleton className="h-52 w-full rounded-xl" />
                <Skeleton className="h-52 w-full rounded-xl" />
              </>
            ) : featuredTemplates.length === 0 ? (
              <div className="canvas-subcard col-span-full rounded-xl p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No Marketplace items available yet.{" "}
                <Link href="/marketplace" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                  Browse Marketplace
                </Link>
              </div>
            ) : (
              featuredTemplates.map((tpl, idx) => {
                const isDeploying = deployingId === tpl.id;
                const category = tpl.templateCategory || "General";
                const accent =
                  idx % 2 === 0
                    ? "text-indigo-700 bg-indigo-50 border-indigo-200 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-sky-700 bg-sky-50 border-sky-200 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300";
                const steps = (tpl.nodeTypes ?? []).slice(0, 4);
                return (
                  <div
                    key={tpl.id}
                    className="canvas-subcard flex flex-col justify-between rounded-xl p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border ${accent}`}
                        >
                          <Layers className="h-4 w-4" />
                        </span>
                        <span className="canvas-card rounded-md px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
                          {category}
                        </span>
                      </div>
                      <h3 className="mt-3 truncate text-sm font-semibold text-zinc-900 dark:text-white">
                        {tpl.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {tpl.templateSummary || tpl.description}
                      </p>
                      {steps.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-1 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                          {steps.map((step, sIdx) => (
                            <span key={`${tpl.id}-${sIdx}`} className="inline-flex items-center gap-1">
                              <span className="canvas-card rounded px-1.5 py-0.5 capitalize text-zinc-700 dark:text-zinc-300">
                                {step}
                              </span>
                              {sIdx < steps.length - 1 && <span>→</span>}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeployMarketplaceItem(tpl.id)}
                      disabled={Boolean(deployingId)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {isDeploying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      {isDeploying ? "Cloning..." : "Clone Template"}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="canvas-card flex min-w-0 flex-col justify-between rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Connected AI Providers</h2>
              <Link href="/integrations" className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400">
                Manage
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {!initialized ? (
                <>
                  <Skeleton className="h-8 w-24 rounded-xl" />
                  <Skeleton className="h-8 w-28 rounded-xl" />
                  <Skeleton className="h-8 w-20 rounded-xl" />
                </>
              ) : integrations.length === 0 ? (
                <div className="canvas-subcard flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>No AI providers connected yet.</span>
                  <Link
                    href="/integrations"
                    className="shrink-0 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Connect Provider
                  </Link>
                </div>
              ) : (
                integrations.map((intg) => (
                  <div
                    key={intg.id}
                    className="canvas-subcard inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    <ProviderBrandIcon
                      provider={intg.provider}
                      name={intg.name}
                      className="h-4 w-4"
                    />
                    <span>{intg.name}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-5 border-t border-[#EFECE6] pt-4 dark:border-[#2C2C38]">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Recent Runs
              </h3>
              <Link href="/runs" className="text-xs font-medium text-zinc-700 hover:underline dark:text-zinc-300">
                View all
              </Link>
            </div>
            {!initialized ? (
              <div className="space-y-1.5">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-9 w-full rounded-lg" />
                ))}
              </div>
            ) : recentActivity.length === 0 ? (
              <p className="text-xs text-zinc-400">No executions yet.</p>
            ) : (
              <div className="space-y-1.5">
                {recentActivity.map((item) => (
                  <Link
                    key={item.id}
                    href={
                      item.kind === "Sandbox"
                        ? `/runs?tab=sandbox&runId=${item.id}`
                        : `/runs?runId=${item.id}`
                    }
                    className="canvas-subcard flex items-center justify-between rounded-lg px-3 py-2 text-xs transition hover:border-indigo-400"
                  >
                    <span className="flex items-center gap-2 truncate font-medium text-zinc-800 dark:text-zinc-200">
                      {item.status === "COMPLETED" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : item.status === "RUNNING" || item.status === "PENDING" ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-500" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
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
