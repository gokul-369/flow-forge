"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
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
  Loader2,
  PlayCircle,
  RefreshCw,
  TerminalSquare,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { SpringCollapse, SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { AgentModelIcon } from "@/components/icons/BrandIcons";
import { FormattedOutput, parsePayload } from "@/components/ui/CodeBlock";
import { InfiniteScrollList } from "@/components/ui/InfiniteScrollList";
import { Skeleton } from "@/components/ui/Skeleton";
import { findConnectorByToolName } from "@/lib/connectors";
import {
  appendSandboxRuns,
  appendWorkflowRuns,
  setRunsPage,
  type StudioAgentSandboxLog,
  type StudioWorkflowRun,
} from "@/store/studioSlice";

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

function PayloadCard({
  title,
  badge,
  value,
  error,
  maxHeight = "",
  className = "",
}: {
  title: React.ReactNode;
  badge?: string;
  value: unknown;
  error?: string | null;
  maxHeight?: string;
  className?: string;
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
    <div className={`flex flex-col ${className}`}>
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
        className={`canvas-subcard ${maxHeight} min-h-0 overflow-y-auto rounded-2xl p-4 [scrollbar-width:thin] ${
          error ? "border-red-300 dark:border-red-500/40" : ""
        }`}
      >
        <FormattedOutput value={value} error={error} />
      </div>
    </div>
  );
}

function RunsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filterFlowId = searchParams.get("flowId");
  const requestedTab = searchParams.get("tab");
  const requestedRunId = searchParams.get("runId");
  const dispatch = useAppDispatch();
  const {
    workflowRuns,
    sandboxRuns,
    runsHydrated,
    wfHasMore: reduxWfHasMore,
    sbHasMore: reduxSbHasMore,
    wfTotal: reduxWfTotal,
    sbTotal: reduxSbTotal,
    flows,
    agents,
    tools,
    initialized,
  } = useAppSelector((s) => s.studio);
  const [tab, setTab] = useState<"workflows" | "sandbox">(
    requestedTab === "sandbox" ? "sandbox" : "workflows"
  );
  const [filteredWorkflowRuns, setFilteredWorkflowRuns] = useState<StudioWorkflowRun[] | null>(null);
  const [filteredWfHasMore, setFilteredWfHasMore] = useState(true);
  const [filteredWfTotal, setFilteredWfTotal] = useState<number | null>(null);
  const [wfLoadingMore, setWfLoadingMore] = useState(false);
  const [sbLoadingMore, setSbLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [liveWatch, setLiveWatch] = useState(true);

  const wfHasMore = filterFlowId ? filteredWfHasMore : reduxWfHasMore;
  const sbHasMore = reduxSbHasMore;
  const wfTotal = filterFlowId ? filteredWfTotal : reduxWfTotal;
  const sbTotal = reduxSbTotal;
  const liveWorkflowRuns = filterFlowId ? filteredWorkflowRuns : runsHydrated ? workflowRuns : null;
  const liveSandboxRuns = runsHydrated ? sandboxRuns : null;

  useEffect(() => {
    setLiveWatch(localStorage.getItem("ff_pref_live_runs") !== "0");
  }, []);

  const [selectedWorkflowRunId, setSelectedWorkflowRunId] = useState<string | null>(
    requestedTab !== "sandbox" ? requestedRunId : null
  );
  const [selectedNodeStepId, setSelectedNodeStepId] = useState<string | null>(null);
  const [selectedSandboxRunId, setSelectedSandboxRunId] = useState<string | null>(
    requestedTab === "sandbox" ? requestedRunId : null
  );

  useEffect(() => {
    if (requestedTab === "sandbox") {
      setTab("sandbox");
      if (requestedRunId) setSelectedSandboxRunId(requestedRunId);
    } else if (requestedRunId) {
      setTab("workflows");
      setSelectedWorkflowRunId(requestedRunId);
    }
  }, [requestedTab, requestedRunId]);

  const allWfList = liveWorkflowRuns ?? workflowRuns;
  const hasRunning = allWfList.some((r) => r.status === "RUNNING");

  const fetchFirstPage = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ limit: "15", wfOffset: "0", sbOffset: "0" });
      if (filterFlowId) qs.set("workflowId", filterFlowId);
      const res = await fetch(`/api/runs?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        setFetchError(`Failed to load runs (${res.status}).`);
        return;
      }
      setFetchError(null);
      const data = await res.json();
      const firstWf: StudioWorkflowRun[] = data.workflowRuns ?? [];
      const firstSb: StudioAgentSandboxLog[] = data.sandboxRuns ?? [];
      if (filterFlowId) {
        setFilteredWorkflowRuns((prev) => {
          if (!prev || prev.length <= 15) return firstWf;
          const firstIds = new Set(firstWf.map((r) => r.id));
          return [...firstWf, ...prev.filter((r) => !firstIds.has(r.id))];
        });
        if (data.pagination) {
          setFilteredWfHasMore(Boolean(data.pagination.wfHasMore));
          setFilteredWfTotal(typeof data.pagination.wfTotal === "number" ? data.pagination.wfTotal : null);
        }
      } else {
        dispatch(
          setRunsPage({
            workflowRuns: firstWf,
            sandboxRuns: firstSb,
            wfHasMore: data.pagination ? Boolean(data.pagination.wfHasMore) : undefined,
            sbHasMore: data.pagination ? Boolean(data.pagination.sbHasMore) : undefined,
            wfTotal:
              typeof data.pagination?.wfTotal === "number" ? data.pagination.wfTotal : undefined,
            sbTotal:
              typeof data.pagination?.sbTotal === "number" ? data.pagination.sbTotal : undefined,
          })
        );
      }
    } catch {
      setFetchError("Unable to reach the runs API. Check your connection and retry.");
    }
  }, [filterFlowId, dispatch]);

  useEffect(() => {
    if (filterFlowId) {
      setFilteredWfHasMore(true);
      setFilteredWorkflowRuns(null);
      void fetchFirstPage();
    } else if (!runsHydrated) {
      void fetchFirstPage();
    }
  }, [filterFlowId, runsHydrated, fetchFirstPage]);

  // Real-time auto-polling ONLY when a run is actively RUNNING
  useEffect(() => {
    if (!liveWatch || !hasRunning) return;
    const timer = setInterval(() => {
      void fetchFirstPage();
    }, 2000);
    return () => clearInterval(timer);
  }, [liveWatch, hasRunning, fetchFirstPage]);

  const wfList = useMemo(
    () => (filterFlowId ? allWfList.filter((r) => r.workflowId === filterFlowId) : allWfList),
    [allWfList, filterFlowId]
  );
  const sbList = liveSandboxRuns ?? sandboxRuns;

  const loadMoreWorkflows = useCallback(async () => {
    if (wfLoadingMore || !wfHasMore) return;
    setWfLoadingMore(true);
    try {
      const qs = new URLSearchParams({
        type: "workflows",
        limit: "15",
        wfOffset: String(wfList.length),
      });
      if (filterFlowId) qs.set("workflowId", filterFlowId);
      const res = await fetch(`/api/runs?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        setFetchError(`Failed to load more workflow runs (${res.status}).`);
        return;
      }
      const data = await res.json();
      const nextItems: StudioWorkflowRun[] = data.workflowRuns ?? [];
      const nextHasMore = Boolean(data.pagination?.wfHasMore) && nextItems.length > 0;
      const nextTotal =
        typeof data.pagination?.wfTotal === "number" ? data.pagination.wfTotal : undefined;
      if (filterFlowId) {
        setFilteredWorkflowRuns((prev) => {
          const base = prev ?? [];
          const seen = new Set(base.map((r) => r.id));
          return [...base, ...nextItems.filter((r) => !seen.has(r.id))];
        });
        setFilteredWfHasMore(nextHasMore);
        if (nextTotal !== undefined) setFilteredWfTotal(nextTotal);
      } else {
        dispatch(
          appendWorkflowRuns({
            items: nextItems,
            wfHasMore: nextHasMore,
            wfTotal: nextTotal,
          })
        );
      }
    } catch {
      setFetchError("Network error while loading more workflow runs.");
    } finally {
      setWfLoadingMore(false);
    }
  }, [wfLoadingMore, wfHasMore, wfList.length, filterFlowId, dispatch]);

  const loadMoreSandbox = useCallback(async () => {
    if (sbLoadingMore || !sbHasMore) return;
    setSbLoadingMore(true);
    try {
      const qs = new URLSearchParams({
        type: "sandbox",
        limit: "15",
        sbOffset: String(sbList.length),
      });
      const res = await fetch(`/api/runs?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        setFetchError(`Failed to load more sandbox runs (${res.status}).`);
        return;
      }
      const data = await res.json();
      const nextItems: StudioAgentSandboxLog[] = data.sandboxRuns ?? [];
      dispatch(
        appendSandboxRuns({
          items: nextItems,
          sbHasMore: Boolean(data.pagination?.sbHasMore) && nextItems.length > 0,
          sbTotal:
            typeof data.pagination?.sbTotal === "number" ? data.pagination.sbTotal : undefined,
        })
      );
    } catch {
      setFetchError("Network error while loading more sandbox runs.");
    } finally {
      setSbLoadingMore(false);
    }
  }, [sbLoadingMore, sbHasMore, sbList.length, dispatch]);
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
      await fetchFirstPage();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <SpringFadeIn className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-6 py-5 lg:h-[calc(100vh-16px)] lg:max-h-[calc(100vh-16px)] lg:flex-none lg:overflow-hidden">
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
          <button
            type="button"
            onClick={() => setLiveWatch((v) => !v)}
            title="Auto-refresh incoming and in-progress runs in real time"
            className={`canvas-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
              liveWatch || hasRunning
                ? "border-emerald-300 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-400"
                : "text-zinc-500 hover:border-indigo-400 dark:text-zinc-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                liveWatch || hasRunning ? "animate-pulse bg-emerald-500" : "bg-zinc-400"
              }`}
            />
            {hasRunning ? "Live (Running)" : liveWatch ? "Live" : "Paused"}
          </button>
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

      <SpringCollapse open={Boolean(fetchError)} unmountOnExit>
        {fetchError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <span>{fetchError}</span>
            <button
              type="button"
              onClick={handleRefresh}
              className="shrink-0 font-semibold underline hover:opacity-80"
            >
              Retry
            </button>
          </div>
        )}
      </SpringCollapse>

      {/* Master-Detail Split Layout */}
      {tabTransition((style, currentTab) => (
        <animated.div
          style={{
            opacity: style.opacity,
            transform: style.x.to((x) => `translateX(${x}px)`),
          }}
          className="flex min-h-0 flex-1 flex-col gap-5 lg:flex-row lg:overflow-hidden"
        >
          {currentTab === "workflows" ? (
            !initialized || (liveWorkflowRuns === null && wfList.length === 0) ? (
              <div className="canvas-card flex flex-1 flex-col gap-3 rounded-2xl p-6">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="canvas-subcard space-y-2.5 rounded-xl p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-4 w-20 rounded-full" />
                    </div>
                    <Skeleton className="h-3 w-48" />
                  </div>
                ))}
              </div>
            ) : wfList.length === 0 ? (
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
                <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col rounded-2xl p-4 lg:h-full lg:w-[340px] lg:overflow-hidden">
                  <div className="mb-3 flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Run History ({wfTotal ?? wfList.length})
                    </span>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
                    <InfiniteScrollList
                      items={wfList}
                      keyExtractor={(run) => run.id}
                      hasMore={wfHasMore}
                      loadingMore={wfLoadingMore}
                      onLoadMore={loadMoreWorkflows}
                      skeletonCount={3}
                      className="space-y-2"
                      endMessage={wfList.length > 5 ? "All runs loaded" : undefined}
                      renderSkeleton={() => (
                        <div className="canvas-subcard space-y-2.5 rounded-xl p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <Skeleton className="h-4 w-36" />
                            <Skeleton className="h-4 w-20 rounded-full" />
                          </div>
                          <Skeleton className="h-3 w-40" />
                          <Skeleton className="h-2.5 w-28" />
                        </div>
                      )}
                      renderItem={(run) => {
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
                            onClick={() => {
                              setSelectedWorkflowRunId(run.id);
                              setSelectedNodeStepId(run.nodeLogs?.[0]?.id ?? null);
                            }}
                            className={`relative w-full rounded-xl border p-3.5 text-left transition-all ${
                              active
                                ? "canvas-card border-indigo-500/60 shadow-xs"
                                : "canvas-subcard hover:border-indigo-400 dark:hover:border-indigo-500/60"
                            }`}
                          >
                            {active && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-indigo-600 dark:bg-indigo-400"
                              />
                            )}
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                                {run.workflow?.name ?? "Workflow"}
                              </span>
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  run.status === "COMPLETED"
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                    : run.status === "RUNNING"
                                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                                    : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400"
                                }`}
                              >
                                {run.status === "COMPLETED" ? (
                                  <CheckCircle2 className="h-3 w-3" />
                                ) : run.status === "RUNNING" ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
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
                      }}
                    />
                  </div>
                </aside>

                {/* Right Pane: Visual Flow Execution Detail */}
                {activeWorkflowRun && (
                  <section className="canvas-card flex min-h-0 min-w-0 flex-1 flex-col gap-4 rounded-2xl p-6 lg:h-full lg:overflow-hidden">
                    {/* Summary Header */}
                    <div className="flex shrink-0 flex-wrap items-start justify-between gap-4 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                            {activeWorkflowRun.workflow?.name ?? "Workflow Run"}
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              activeWorkflowRun.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                : activeWorkflowRun.status === "RUNNING"
                                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                                : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400"
                            }`}
                          >
                            {activeWorkflowRun.status === "COMPLETED" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : activeWorkflowRun.status === "RUNNING" ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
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
                    <div className="shrink-0">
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
                                    ) : step.status === "RUNNING" ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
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
                      className="shrink-0"
                      title={
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Trigger Input
                        </span>
                      }
                      value={activeWorkflowRun.input}
                      maxHeight="max-h-[240px]"
                    />

                    {/* Selected Step Output Inspector */}
                    <SpringCollapse open={Boolean(activeNodeStep)} unmountOnExit>
                      {activeNodeStep && (
                        <PayloadCard
                          className="min-h-0 flex-1"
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
                          maxHeight="max-h-[420px] lg:max-h-none lg:flex-1"
                        />
                      )}
                    </SpringCollapse>
                  </section>
                )}
              </>
            )
          ) : !initialized || (liveSandboxRuns === null && sbList.length === 0) ? (
            <div className="canvas-card flex flex-1 flex-col gap-3 rounded-2xl p-6">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="canvas-subcard space-y-2 rounded-xl p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3.5 w-3.5 rounded-full" />
                  </div>
                  <Skeleton className="h-3 w-48" />
                </div>
              ))}
            </div>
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
              <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col rounded-2xl p-4 lg:h-full lg:w-[340px] lg:overflow-hidden">
                <div className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Sandbox History ({sbTotal ?? sbList.length})
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
                  <InfiniteScrollList
                    items={sbList}
                    keyExtractor={(run) => run.id}
                    hasMore={sbHasMore}
                    loadingMore={sbLoadingMore}
                    onLoadMore={loadMoreSandbox}
                    skeletonCount={3}
                    className="space-y-2"
                    endMessage={sbList.length > 5 ? "All sandbox runs loaded" : undefined}
                    renderSkeleton={() => (
                      <div className="canvas-subcard space-y-2 rounded-xl p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3.5 w-3.5 rounded-full" />
                        </div>
                        <Skeleton className="h-3 w-48" />
                        <Skeleton className="h-2.5 w-28" />
                      </div>
                    )}
                    renderItem={(run) => {
                      const active = activeSandboxRun?.id === run.id;
                      return (
                        <button
                          type="button"
                          onClick={() => setSelectedSandboxRunId(run.id)}
                          className={`relative w-full rounded-xl border p-3.5 text-left transition-all ${
                            active
                              ? "canvas-card border-indigo-500/60 shadow-xs"
                              : "canvas-subcard hover:border-indigo-400 dark:hover:border-indigo-500/60"
                          }`}
                        >
                          {active && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-indigo-600 dark:bg-indigo-400"
                            />
                          )}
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
                    }}
                  />
                </div>
              </aside>

              {/* Right Pane: Sandbox Detail */}
              {activeSandboxRun && (
                <section className="canvas-card flex min-h-0 min-w-0 flex-1 flex-col gap-4 rounded-2xl p-6 lg:h-full lg:overflow-hidden">
                  <div className="flex shrink-0 flex-wrap items-start justify-between gap-4 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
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
                    className="shrink-0"
                    title={
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Prompt Input
                      </span>
                    }
                    value={activeSandboxRun.input}
                    maxHeight="max-h-[240px]"
                  />

                  <PayloadCard
                    className="min-h-0 flex-1"
                    title={
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Agent Output
                      </span>
                    }
                    value={activeSandboxRun.output || "No output"}
                    maxHeight="flex-1"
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
