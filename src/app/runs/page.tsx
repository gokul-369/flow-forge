"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { animated, useTransition } from "@react-spring/web";
import {
  Activity,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  GitBranch,
  GitFork,
  PlayCircle,
  RefreshCw,
  TerminalSquare,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { useAppSelector } from "@/store";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { AgentModelIcon } from "@/components/icons/BrandIcons";
import { findConnectorByToolName } from "@/lib/connectors";
import type { StudioAgentSandboxLog, StudioWorkflowRun } from "@/store/studioSlice";

const NODE_VISUAL_META: Record<
  string,
  { label: string; icon: typeof Bot; color: string; dot: string }
> = {
  trigger: {
    label: "Trigger",
    icon: PlayCircle,
    color:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  agent: {
    label: "Agent",
    icon: Bot,
    color:
      "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400",
    dot: "bg-indigo-600",
  },
  condition: {
    label: "Condition",
    icon: GitFork,
    color:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  tool: {
    label: "Tool",
    icon: Wrench,
    color:
      "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-400",
    dot: "bg-sky-500",
  },
  output: {
    label: "Output",
    icon: TerminalSquare,
    color:
      "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-400",
    dot: "bg-purple-500",
  },
};

function parsePayload(raw: unknown): { formatted: string; isJson: boolean } {
  let val = raw;
  if (
    val &&
    typeof val === "object" &&
    !Array.isArray(val) &&
    "text" in (val as Record<string, unknown>) &&
    Object.keys(val as Record<string, unknown>).length === 1
  ) {
    val = (val as Record<string, unknown>).text;
  }

  if (val === null || val === undefined || val === "") {
    return { formatted: "No data", isJson: false };
  }

  if (typeof val === "string") {
    const trimmed = val.trim();
    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        const parsed = JSON.parse(trimmed);
        return { formatted: JSON.stringify(parsed, null, 2), isJson: true };
      } catch {
        return { formatted: val, isJson: false };
      }
    }
    return { formatted: val, isJson: false };
  }

  return { formatted: JSON.stringify(val, null, 2), isJson: true };
}

function FormattedJsonBlock({ jsonText }: { jsonText: string }) {
  const lines = jsonText.split("\n");
  return (
    <pre className="font-mono text-xs leading-relaxed">
      {lines.map((line, i) => {
        const keyMatch = line.match(/^(\s*)"([^"]+)":(.*)$/);
        if (keyMatch) {
          const [, indent, key, rest] = keyMatch;
          return (
            <div key={i} className="whitespace-pre-wrap break-words">
              <span>{indent}</span>
              <span className="text-indigo-600 dark:text-indigo-400">&quot;{key}&quot;</span>
              <span className="text-zinc-400">:</span>
              <span className="text-emerald-700 dark:text-emerald-300">{rest}</span>
            </div>
          );
        }
        return (
          <div key={i} className="whitespace-pre-wrap break-words text-zinc-700 dark:text-zinc-300">
            {line}
          </div>
        );
      })}
    </pre>
  );
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-zinc-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[11px] text-indigo-700 dark:bg-white/10 dark:text-indigo-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMarkdownBlock({ text }: { text: string }) {
  const segments = text.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-3 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
      {segments.map((seg, idx) => {
        if (seg.startsWith("```") && seg.endsWith("```")) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf("\n");
          const lang = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : "";
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-[#E4E2DA] bg-white dark:border-[#2C2C38] dark:bg-[#111218]"
            >
              {lang && (
                <div className="border-b border-[#EFECE6] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:border-[#2C2C38]">
                  {lang}
                </div>
              )}
              <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                {code.trimEnd()}
              </pre>
            </div>
          );
        }

        const lines = seg.split("\n");
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              if (trimmed.startsWith("### ")) {
                return (
                  <h4
                    key={lIdx}
                    className="pt-2 font-display text-sm font-semibold text-zinc-900 dark:text-white"
                  >
                    {renderInlineMarkdown(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
                const content = trimmed.replace(/^#+\s+/, "");
                return (
                  <h3
                    key={lIdx}
                    className="pt-2 font-display text-base font-semibold text-zinc-900 dark:text-white"
                  >
                    {renderInlineMarkdown(content)}
                  </h3>
                );
              }
              if (trimmed.startsWith("* ") || trimmed.startsWith("- ")) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                    <span className="flex-1">{renderInlineMarkdown(trimmed.slice(2))}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInlineMarkdown(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

function PayloadCard({
  title,
  badge,
  value,
  error,
  maxHeight = "max-h-[340px]",
}: {
  title: React.ReactNode;
  badge?: string;
  value: unknown;
  error?: string | null;
  maxHeight?: string;
}) {
  const [copied, setCopied] = useState(false);
  const { formatted, isJson } = error
    ? { formatted: error, isJson: false }
    : parsePayload(value);

  function copy() {
    navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {title}
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              error
                ? "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                : isJson
                ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                : "canvas-subcard text-zinc-500 dark:text-zinc-400"
            }`}
          >
            {error ? "Error" : badge ?? (isJson ? "JSON" : "Text")}
          </span>
        </div>
        <button
          type="button"
          onClick={copy}
          className="canvas-subcard inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-400 dark:text-zinc-200"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div
        className={`canvas-subcard ${maxHeight} overflow-y-auto rounded-2xl p-4 ${
          error ? "border-red-300 dark:border-red-500/40" : ""
        }`}
      >
        {error ? (
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-red-700 dark:text-red-300">
            {formatted}
          </pre>
        ) : isJson ? (
          <FormattedJsonBlock jsonText={formatted} />
        ) : (
          <FormattedMarkdownBlock text={formatted} />
        )}
      </div>
    </div>
  );
}

function RunsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filterFlowId = searchParams.get("flowId");
  const { workflowRuns, sandboxRuns, flows, agents, tools } = useAppSelector((s) => s.studio);
  const [tab, setTab] = useState<"workflows" | "sandbox">("workflows");
  const [liveWorkflowRuns, setLiveWorkflowRuns] = useState<StudioWorkflowRun[] | null>(null);
  const [liveSandboxRuns, setLiveSandboxRuns] = useState<StudioAgentSandboxLog[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedWorkflowRunId, setSelectedWorkflowRunId] = useState<string | null>(null);
  const [selectedNodeStepId, setSelectedNodeStepId] = useState<string | null>(null);
  const [selectedSandboxRunId, setSelectedSandboxRunId] = useState<string | null>(null);

  const allWfList = liveWorkflowRuns ?? workflowRuns;
  const wfList = useMemo(
    () => (filterFlowId ? allWfList.filter((r) => r.workflowId === filterFlowId) : allWfList),
    [allWfList, filterFlowId]
  );
  const sbList = liveSandboxRuns ?? sandboxRuns;
  const filteredFlowName = filterFlowId
    ? flows.find((f) => f.id === filterFlowId)?.name ?? "Selected Flow"
    : null;

  // Auto-select first run when list loads or filter changes
  useEffect(() => {
    if (wfList.length > 0 && !wfList.some((r) => r.id === selectedWorkflowRunId)) {
      setSelectedWorkflowRunId(wfList[0].id);
      setSelectedNodeStepId(wfList[0].nodeLogs?.[0]?.id ?? null);
    } else if (wfList.length === 0) {
      setSelectedWorkflowRunId(null);
      setSelectedNodeStepId(null);
    }
  }, [wfList, selectedWorkflowRunId]);

  useEffect(() => {
    if (sbList.length > 0 && !sbList.some((r) => r.id === selectedSandboxRunId)) {
      setSelectedSandboxRunId(sbList[0].id);
    } else if (sbList.length === 0) {
      setSelectedSandboxRunId(null);
    }
  }, [sbList, selectedSandboxRunId]);

  const activeWorkflowRun = wfList.find((r) => r.id === selectedWorkflowRunId) ?? wfList[0] ?? null;
  const activeFlowDef = useMemo(
    () => (activeWorkflowRun ? flows.find((f) => f.id === activeWorkflowRun.workflowId) : undefined),
    [flows, activeWorkflowRun]
  );
  const activeNodeDefMap = useMemo(
    () => new Map((activeFlowDef?.nodes ?? []).map((n) => [n.id, n])),
    [activeFlowDef]
  );
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const toolMap = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);
  const activeNodeLogs = activeWorkflowRun?.nodeLogs ?? [];
  const activeNodeStep =
    activeNodeLogs.find((n) => n.id === selectedNodeStepId) ??
    activeNodeLogs[activeNodeLogs.length - 1] ??
    null;

  const activeSandboxRun = sbList.find((r) => r.id === selectedSandboxRunId) ?? sbList[0] ?? null;

  const tabTransition = useTransition(tab, {
    exitBeforeEnter: true,
    from: { opacity: 0, x: tab === "sandbox" ? 24 : -24 },
    enter: { opacity: 1, x: 0 },
    leave: { opacity: 0, x: tab === "sandbox" ? -24 : 24 },
    config: { mass: 0.7, tension: 320, friction: 26 },
  });

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/runs");
      if (res.ok) {
        const data = await res.json();
        setLiveWorkflowRuns(data.workflowRuns ?? []);
        setLiveSandboxRuns(data.sandboxRuns ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <SpringFadeIn className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-6 py-7">
      {/* Header Toolbar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Execution Runs &amp; Traces
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <span>Visualize workflow execution steps, latency, tokens, and outputs.</span>
            {filteredFlowName && (
              <button
                type="button"
                onClick={() => router.replace("/runs")}
                className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                <span>Flow: {filteredFlowName}</span>
                <span className="font-semibold underline">Reset</span>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {tab === "workflows" && flows.length > 0 && (
            <div className="w-48">
              <CustomSelect
                value={filterFlowId ?? ""}
                onChange={(val) =>
                  router.replace(val ? `/runs?flowId=${encodeURIComponent(val)}` : "/runs")
                }
                options={[
                  { value: "", label: "All Workflows" },
                  ...flows.map((f) => ({ value: f.id, label: f.name })),
                ]}
                placeholder="All Workflows"
              />
            </div>
          )}
          <SpringTabs
            activeId={tab}
            onChange={(id) => setTab(id as "workflows" | "sandbox")}
            tabs={[
              {
                id: "workflows",
                label: "Workflow Runs",
                icon: <GitBranch className="h-3.5 w-3.5" />,
                badge: wfList.length,
              },
              {
                id: "sandbox",
                label: "Sandbox Runs",
                icon: <Bot className="h-3.5 w-3.5" />,
                badge: sbList.length,
              },
            ]}
          />
          {filterFlowId && (
            <button
              type="button"
              onClick={() => router.replace("/runs")}
              className="canvas-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-indigo-600 hover:border-indigo-400 dark:text-indigo-400"
            >
              <X className="h-3.5 w-3.5" />
              Reset Filter
            </button>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="canvas-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:border-indigo-400 disabled:opacity-50 dark:text-zinc-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Master-Detail Split Layout */}
      {tabTransition((style, currentTab) => (
        <animated.div
          style={{
            opacity: style.opacity,
            transform: style.x.to((x) => `translateX(${x}px)`),
          }}
          className="flex flex-1 flex-col gap-5 lg:flex-row"
        >
          {currentTab === "workflows" ? (
            wfList.length === 0 ? (
              <div className="canvas-card flex flex-1 flex-col items-center justify-center rounded-2xl p-12 text-center">
                <Activity className="mb-3 h-8 w-8 text-zinc-400" />
                <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                  No workflow runs yet
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Execute a workflow in Flow Canvas or invoke its REST API to inspect visual traces here.
                </p>
              </div>
            ) : (
              <>
                {/* Left Pane: Run History List */}
                <aside className="canvas-card flex w-full shrink-0 flex-col rounded-2xl p-4 lg:w-[340px]">
                  <div className="mb-3 flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Run History ({wfList.length})
                    </span>
                  </div>
                  <div className="max-h-[calc(100vh-230px)] space-y-2 overflow-y-auto pr-0.5">
                    {wfList.map((run) => {
                      const active = activeWorkflowRun?.id === run.id;
                      const dur =
                        run.completedAt && run.startedAt
                          ? new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()
                          : (run.nodeLogs ?? []).reduce((a, n) => a + (n.durationMs ?? 0), 0);
                      const tokens = (run.nodeLogs ?? []).reduce(
                        (a, n) => a + (n.tokensUsed ?? 0),
                        0
                      );
                      return (
                        <button
                          type="button"
                          key={run.id}
                          onClick={() => {
                            setSelectedWorkflowRunId(run.id);
                            setSelectedNodeStepId(run.nodeLogs?.[0]?.id ?? null);
                          }}
                          className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                            active
                              ? "border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/15 dark:border-indigo-500 dark:bg-indigo-500/15"
                              : "border-[#E4E2DA] bg-white hover:border-indigo-300 dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-indigo-500/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                              {run.workflow?.name ?? "Workflow"}
                            </span>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                run.status === "COMPLETED"
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                  : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400"
                              }`}
                            >
                              {run.status === "COMPLETED" ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <XCircle className="h-3 w-3" />
                              )}
                              {run.status}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                            <span className="font-mono">
                              {run.nodeLogs?.length ?? 0} steps · {dur}ms · {tokens} tok
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1 text-[10px] text-zinc-400">
                            <Clock className="h-3 w-3" />
                            {new Date(run.startedAt).toLocaleString()}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </aside>

                {/* Right Pane: Visual Flow Execution Detail */}
                {activeWorkflowRun && (
                  <section className="canvas-card flex min-w-0 flex-1 flex-col gap-5 rounded-2xl p-6">
                    {/* Summary Header */}
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                            {activeWorkflowRun.workflow?.name ?? "Workflow Run"}
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              activeWorkflowRun.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400"
                            }`}
                          >
                            {activeWorkflowRun.status === "COMPLETED" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5" />
                            )}
                            {activeWorkflowRun.status}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-zinc-400">
                          Run ID: {activeWorkflowRun.id} ·{" "}
                          {new Date(activeWorkflowRun.startedAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="canvas-subcard rounded-xl px-3 py-1.5 text-center">
                          <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                            Steps
                          </div>
                          <div className="font-mono text-xs font-semibold text-zinc-900 dark:text-white">
                            {activeNodeLogs.length}
                          </div>
                        </div>
                        <div className="canvas-subcard rounded-xl px-3 py-1.5 text-center">
                          <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                            Duration
                          </div>
                          <div className="font-mono text-xs font-semibold text-zinc-900 dark:text-white">
                            {activeWorkflowRun.completedAt && activeWorkflowRun.startedAt
                              ? new Date(activeWorkflowRun.completedAt).getTime() -
                                new Date(activeWorkflowRun.startedAt).getTime()
                              : activeNodeLogs.reduce((a, n) => a + (n.durationMs ?? 0), 0)}
                            ms
                          </div>
                        </div>
                        <div className="canvas-subcard rounded-xl px-3 py-1.5 text-center">
                          <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                            Tokens
                          </div>
                          <div className="font-mono text-xs font-semibold text-zinc-900 dark:text-white">
                            {activeNodeLogs.reduce((a, n) => a + (n.tokensUsed ?? 0), 0)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Visual Flow Pipeline */}
                    <div>
                      <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Execution Flow (Click a node to inspect)
                      </div>
                      <div className="canvas-surface overflow-x-auto rounded-2xl p-4">
                        <div className="flex min-w-max items-center gap-2">
                          {activeNodeLogs.map((step, idx) => {
                            const meta =
                              NODE_VISUAL_META[step.nodeType] ?? NODE_VISUAL_META.agent;
                            const Icon = meta.icon;
                            const nodeDef = activeNodeDefMap.get(step.nodeId);
                            const stepLabel = String(nodeDef?.data?.label || step.nodeId);
                            const assignedAgent = nodeDef?.data?.agentId
                              ? agentMap.get(String(nodeDef.data.agentId))
                              : undefined;
                            const assignedToolName = nodeDef?.data?.toolId
                              ? toolMap.get(String(nodeDef.data.toolId))?.name
                              : ((nodeDef?.data as Record<string, unknown> | undefined)?.toolName as string | undefined);
                            const connector = findConnectorByToolName(assignedToolName);
                            const isSelected = activeNodeStep?.id === step.id;
                            const isError = Boolean(step.error) || step.status === "FAILED";
                            return (
                              <div key={step.id} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedNodeStepId(step.id)}
                                  className={`canvas-card flex w-48 flex-col rounded-xl p-3 text-left transition-all ${
                                    isSelected
                                      ? "border-indigo-600 ring-2 ring-indigo-600/20 dark:border-indigo-500"
                                      : isError
                                      ? "border-red-400 dark:border-red-500/60"
                                      : "hover:border-indigo-400"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="flex items-center gap-1.5">
                                      <span
                                        className={`flex h-6 w-6 items-center justify-center rounded-lg border ${meta.color}`}
                                      >
                                        {step.nodeType === "agent" && assignedAgent?.model ? (
                                          <AgentModelIcon model={assignedAgent.model} className="h-3.5 w-3.5" />
                                        ) : step.nodeType === "tool" && connector ? (
                                          /* eslint-disable-next-line @next/next/no-img-element */
                                          <img
                                            src={connector.iconUrl}
                                            alt={connector.label}
                                            className={`h-3.5 w-3.5 object-contain ${
                                              connector.invertOnDark ? "dark:invert" : ""
                                            }`}
                                          />
                                        ) : (
                                          <Icon className="h-3.5 w-3.5" />
                                        )}
                                      </span>
                                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                        {meta.label}
                                      </span>
                                    </span>
                                    {isError ? (
                                      <XCircle className="h-3.5 w-3.5 text-red-500" />
                                    ) : step.status === "SKIPPED" ? (
                                      <span className="text-[9px] text-zinc-400">SKIP</span>
                                    ) : (
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                    )}
                                  </div>
                                  <div className="mt-2 truncate text-xs font-semibold text-zinc-900 dark:text-white">
                                    {stepLabel}
                                  </div>
                                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                                    <span>{step.durationMs ?? 0}ms</span>
                                    {step.tokensUsed ? <span>{step.tokensUsed} tok</span> : null}
                                  </div>
                                </button>
                                {idx < activeNodeLogs.length - 1 && (
                                  <ArrowRight className="h-4 w-4 shrink-0 text-zinc-400" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Trigger Input Payload (Formatted JSON / Text) */}
                    <PayloadCard
                      title={
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Trigger Input
                        </span>
                      }
                      value={activeWorkflowRun.input}
                      maxHeight="max-h-[180px]"
                    />

                    {/* Selected Step Output Inspector */}
                    {activeNodeStep && (
                      <PayloadCard
                        title={
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                              Step Output ·
                            </span>
                            <code className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                              {String(activeNodeDefMap.get(activeNodeStep.nodeId)?.data?.label || activeNodeStep.nodeId)}
                            </code>
                          </div>
                        }
                        value={activeNodeStep.output}
                        error={activeNodeStep.error}
                        maxHeight="max-h-[380px]"
                      />
                    )}
                  </section>
                )}
              </>
            )
          ) : sbList.length === 0 ? (
            <div className="canvas-card flex flex-1 flex-col items-center justify-center rounded-2xl p-12 text-center">
              <Bot className="mb-3 h-8 w-8 text-zinc-400" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                No sandbox runs yet
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Test an agent in Agent Studio to inspect runs here.
              </p>
            </div>
          ) : (
            <>
              {/* Left Pane: Sandbox Runs List */}
              <aside className="canvas-card flex w-full shrink-0 flex-col rounded-2xl p-4 lg:w-[340px]">
                <div className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Sandbox History ({sbList.length})
                </div>
                <div className="max-h-[calc(100vh-230px)] space-y-2 overflow-y-auto pr-0.5">
                  {sbList.map((run) => {
                    const active = activeSandboxRun?.id === run.id;
                    return (
                      <button
                        type="button"
                        key={run.id}
                        onClick={() => setSelectedSandboxRunId(run.id)}
                        className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? "border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/15 dark:border-indigo-500 dark:bg-indigo-500/15"
                            : "border-[#E4E2DA] bg-white hover:border-indigo-300 dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-indigo-500/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                            {run.agent?.name ?? "Agent"}
                          </span>
                          {run.status === "COMPLETED" ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />
                          )}
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {run.input}
                        </p>
                        <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-zinc-400">
                          <span>
                            {run.durationMs ?? 0}ms · {run.tokensUsed ?? 0} tok
                          </span>
                          <span>{new Date(run.createdAt).toLocaleDateString()}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Right Pane: Sandbox Detail */}
              {activeSandboxRun && (
                <section className="canvas-card flex min-w-0 flex-1 flex-col gap-5 rounded-2xl p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                        {activeSandboxRun.agent?.name ?? "Sandbox Run"}
                      </h2>
                      <p className="mt-1 font-mono text-[11px] text-zinc-400">
                        {activeSandboxRun.durationMs ?? 0}ms · {activeSandboxRun.tokensUsed ?? 0}{" "}
                        tokens · {new Date(activeSandboxRun.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <PayloadCard
                    title={
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Prompt Input
                      </span>
                    }
                    value={activeSandboxRun.input}
                    maxHeight="max-h-[200px]"
                  />

                  <PayloadCard
                    title={
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Agent Output
                      </span>
                    }
                    value={activeSandboxRun.output || "No output"}
                    maxHeight="max-h-[420px]"
                  />
                </section>
              )}
            </>
          )}
        </animated.div>
      ))}
    </SpringFadeIn>
  );
}

export default function RunsPage() {
  return (
    <Suspense fallback={<div className="h-full w-full" />}>
      <RunsContent />
    </Suspense>
  );
}
