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
  ChevronDown,
  ChevronRight,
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
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SpringCollapse, SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { AgentModelIcon } from "@/components/icons/BrandIcons";
import { FormattedOutput, parsePayload } from "@/components/ui/CodeBlock";
import { InfiniteScrollList } from "@/components/ui/InfiniteScrollList";
import { Skeleton } from "@/components/ui/Skeleton";
import { findConnectorByToolName } from "@/lib/connectors";
import { consumeSseStream } from "@/lib/sse";
import type { SseEvent, ToolCallRecord } from "@/lib/types";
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
        className={`canvas-subcard ${maxHeight} min-h-0 overflow-y-auto rounded-2xl p-4 ${
          error ? "border-red-300 dark:border-red-500/40" : ""
        }`}
      >
        <FormattedOutput value={value} error={error} />
      </div>
    </div>
  );
}

function getToolCallStatus(result: unknown): { isError: boolean; label: string } {
  if (result && typeof result === "object" && !Array.isArray(result)) {
    const obj = result as Record<string, unknown>;
    if (typeof obj.error === "string" && obj.error.trim().length > 0) {
      return { isError: true, label: "Error" };
    }
    if (typeof obj.status === "number") {
      return obj.status >= 400
        ? { isError: true, label: `HTTP ${obj.status}` }
        : { isError: false, label: `HTTP ${obj.status}` };
    }
  }
  return { isError: false, label: "OK" };
}

function ToolExecutionsSection({ toolCalls }: { toolCalls: ToolCallRecord[] }) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(toolCalls.map((tc, idx) => [tc.id || `${tc.name}-${idx}`, true]))
  );

  function toggle(key: string) {
    setExpandedIds((prev) => ({ ...prev, [key]: prev[key] === false }));
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Tool Executions ({toolCalls.length})
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        {toolCalls.map((tc, idx) => {
          const key = tc.id || `${tc.name}-${idx}`;
          const expanded = expandedIds[key] !== false;
          const status = getToolCallStatus(tc.result);
          const connector = findConnectorByToolName(tc.name);

          return (
            <div
              key={key}
              className="canvas-subcard overflow-hidden rounded-2xl border border-[#E4E2DA] dark:border-[#2C2C38]"
            >
              <button
                type="button"
                onClick={() => toggle(key)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {expanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  )}
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
                    {connector ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={connector.iconUrl}
                        alt={connector.label}
                        className={`h-3.5 w-3.5 object-contain ${
                          connector.invertOnDark ? "dark:invert" : ""
                        }`}
                      />
                    ) : (
                      <Wrench className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <code className="truncate font-mono text-xs font-semibold text-zinc-900 dark:text-white">
                    {tc.name}
                  </code>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      status.isError
                        ? "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                        : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    }`}
                  >
                    {status.label}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    {tc.durationMs ?? 0}ms
                  </span>
                </div>
              </button>

              {expanded && (
                <div className="space-y-3 border-t border-[#EFECE6] bg-white/40 p-4 dark:border-[#2C2C38] dark:bg-[#111218]/60">
                  <PayloadCard
                    title={
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Arguments
                      </span>
                    }
                    value={tc.arguments}
                    maxHeight="max-h-[220px]"
                  />
                  <PayloadCard
                    title={
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Result
                      </span>
                    }
                    value={tc.result}
                    maxHeight="max-h-[360px]"
                  />
                </div>
              )}
            </div>
          );
        })}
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
  const [liveRerun, setLiveRerun] = useState<StudioWorkflowRun | null>(null);

  useEffect(() => {
    if (requestedTab === "sandbox") {
      setTab("sandbox");
      if (requestedRunId) setSelectedSandboxRunId(requestedRunId);
    } else if (requestedRunId) {
      setTab("workflows");
      setSelectedWorkflowRunId(requestedRunId);
    }
  }, [requestedTab, requestedRunId]);

  const allWfList = useMemo(() => liveWorkflowRuns ?? [], [liveWorkflowRuns]);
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

  const wfList = useMemo(() => {
    const base = filterFlowId ? allWfList.filter((r) => r.workflowId === filterFlowId) : allWfList;
    if (!liveRerun) return base;
    if (filterFlowId && liveRerun.workflowId !== filterFlowId) return base;
    const exists = base.some((r) => r.id === liveRerun.id);
    if (exists) {
      return base.map((r) => (r.id === liveRerun.id ? liveRerun : r));
    }
    return [liveRerun, ...base];
  }, [allWfList, filterFlowId, liveRerun]);
  const sbList = useMemo(() => liveSandboxRuns ?? [], [liveSandboxRuns]);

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

  const [confirmRerunOpen, setConfirmRerunOpen] = useState(false);
  const [rerunning, setRerunning] = useState(false);
  const [rerunError, setRerunError] = useState<string | null>(null);

  async function handleRerunWorkflow() {
    if (!activeWorkflowRun || rerunning) return;
    const sourceRun = activeWorkflowRun;
    setConfirmRerunOpen(false);
    setRerunning(true);
    setRerunError(null);

    const rawInput =
      sourceRun.input &&
      typeof sourceRun.input === "object" &&
      "text" in sourceRun.input
        ? String((sourceRun.input as { text?: unknown }).text ?? "")
        : typeof sourceRun.input === "string"
        ? sourceRun.input
        : JSON.stringify(sourceRun.input ?? "");

    let newRunId: string | null = null;
    try {
      await consumeSseStream<SseEvent>(
        `/api/flows/${sourceRun.workflowId}/run`,
        { input: rawInput },
        (evt) => {
          if (evt.type === "run:start") {
            newRunId = evt.runId;
            setTab("workflows");
            setLiveRerun({
              id: evt.runId,
              workflowId: evt.workflowId,
              status: "RUNNING",
              input: sourceRun.input,
              output: null,
              error: null,
              startedAt: new Date().toISOString(),
              completedAt: null,
              workflow: sourceRun.workflow,
              nodeLogs: [],
            });
            setSelectedWorkflowRunId(evt.runId);
            setSelectedNodeStepId(null);
            return;
          }

          if (evt.type === "node:start") {
            const liveStepId = `live-${evt.nodeId}`;
            setSelectedNodeStepId(liveStepId);
            setLiveRerun((prev) => {
              if (!prev) return prev;
              const logs = prev.nodeLogs ?? [];
              const existingIdx = logs.findIndex((n) => n.nodeId === evt.nodeId);
              const nextStep = {
                id: liveStepId,
                nodeId: evt.nodeId,
                nodeType: evt.nodeType,
                status: "RUNNING",
                durationMs: 0,
                tokensUsed: null,
                output: "",
                error: null,
              };
              const nextLogs =
                existingIdx >= 0
                  ? logs.map((n, i) => (i === existingIdx ? { ...n, ...nextStep } : n))
                  : [...logs, nextStep];
              return { ...prev, nodeLogs: nextLogs };
            });
            return;
          }

          if (evt.type === "node:token") {
            setLiveRerun((prev) => {
              if (!prev) return prev;
              const logs = (prev.nodeLogs ?? []).map((n) =>
                n.nodeId === evt.nodeId
                  ? {
                      ...n,
                      output:
                        typeof n.output === "string"
                          ? n.output + evt.token
                          : evt.token,
                    }
                  : n
              );
              return { ...prev, nodeLogs: logs };
            });
            return;
          }

          if (evt.type === "node:tool_call") {
            setLiveRerun((prev) => {
              if (!prev) return prev;
              const logs = (prev.nodeLogs ?? []).map((n) => {
                if (n.nodeId !== evt.nodeId) return n;
                const existing = Array.isArray(n.toolCalls) ? n.toolCalls : [];
                const already = existing.some((tc) => tc.id === evt.toolCall.id);
                return {
                  ...n,
                  toolCalls: already
                    ? existing.map((tc) => (tc.id === evt.toolCall.id ? evt.toolCall : tc))
                    : [...existing, evt.toolCall],
                };
              });
              return { ...prev, nodeLogs: logs };
            });
            return;
          }

          if (evt.type === "node:complete") {
            setLiveRerun((prev) => {
              if (!prev) return prev;
              const logs = (prev.nodeLogs ?? []).map((n) =>
                n.nodeId === evt.nodeId
                  ? {
                      ...n,
                      status: "COMPLETED",
                      output: evt.output,
                      durationMs: evt.durationMs,
                      tokensUsed: evt.tokensUsed ?? null,
                      isSimulated: evt.isSimulated,
                    }
                  : n
              );
              return { ...prev, nodeLogs: logs };
            });
            return;
          }

          if (evt.type === "node:skipped") {
            setLiveRerun((prev) => {
              if (!prev) return prev;
              const logs = prev.nodeLogs ?? [];
              const exists = logs.some((n) => n.nodeId === evt.nodeId);
              const nextLogs = exists
                ? logs.map((n) =>
                    n.nodeId === evt.nodeId ? { ...n, status: "SKIPPED" } : n
                  )
                : [
                    ...logs,
                    {
                      id: `live-${evt.nodeId}`,
                      nodeId: evt.nodeId,
                      nodeType: activeNodeDefMap.get(evt.nodeId)?.type ?? "agent",
                      status: "SKIPPED",
                      durationMs: 0,
                      tokensUsed: null,
                      output: null,
                      error: null,
                    },
                  ];
              return { ...prev, nodeLogs: nextLogs };
            });
            return;
          }

          if (evt.type === "node:error") {
            setLiveRerun((prev) => {
              if (!prev) return prev;
              const logs = (prev.nodeLogs ?? []).map((n) =>
                n.nodeId === evt.nodeId
                  ? { ...n, status: "FAILED", error: evt.error }
                  : n
              );
              return { ...prev, nodeLogs: logs };
            });
            return;
          }

          if (evt.type === "run:complete") {
            newRunId = evt.runId;
            setLiveRerun((prev) =>
              prev
                ? {
                    ...prev,
                    status: evt.status,
                    output: evt.output,
                    completedAt: new Date().toISOString(),
                  }
                : prev
            );
          }
        }
      );
      await fetchFirstPage();
      if (newRunId) {
        setSelectedWorkflowRunId(newRunId);
      }
    } catch (err) {
      setRerunError(err instanceof Error ? err.message : "Failed to re-run workflow.");
    } finally {
      setLiveRerun(null);
      setRerunning(false);
    }
  }

  return (
    <SpringFadeIn className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 px-6 py-5 lg:h-[calc(100vh-16px)] lg:max-h-[calc(100vh-16px)] lg:flex-none lg:overflow-hidden">
      {/* Header Toolbar */}
      <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Execution Runs &amp; Traces
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-500 dark:text-zinc-400">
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
          <p className="mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500">
            Execution logs older than 30 days are automatically deleted.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 xl:shrink-0 xl:flex-nowrap">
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
            data-tour="runs-live"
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
              <>
                <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col rounded-2xl p-4 lg:h-full lg:w-[380px] lg:overflow-hidden xl:w-[400px]">
                  <div className="mb-3 px-1">
                    <Skeleton className="h-3.5 w-28 rounded" />
                  </div>
                  <div className="space-y-2">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="canvas-subcard space-y-2.5 rounded-xl p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <Skeleton className="h-4 w-40 rounded" />
                          <Skeleton className="h-5 w-20 rounded-full" />
                        </div>
                        <Skeleton className="h-3 w-36 rounded" />
                        <Skeleton className="h-2.5 w-28 rounded" />
                      </div>
                    ))}
                  </div>
                </aside>
                <div className="canvas-card flex min-h-0 min-w-0 flex-1 flex-col gap-5 rounded-2xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-6 w-48 rounded" />
                        <Skeleton className="h-5 w-24 rounded-full" />
                      </div>
                      <Skeleton className="h-3 w-64 rounded" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-9 w-24 rounded-xl" />
                      <Skeleton className="h-12 w-16 rounded-xl" />
                      <Skeleton className="h-12 w-20 rounded-xl" />
                      <Skeleton className="h-12 w-16 rounded-xl" />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <Skeleton className="h-3 w-52 rounded" />
                    <div className="canvas-subcard flex items-center gap-3 overflow-hidden rounded-2xl p-4">
                      {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-16 w-44 shrink-0 rounded-xl" />
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-3.5 w-32 rounded" />
                      <Skeleton className="h-7 w-16 rounded-lg" />
                    </div>
                    <Skeleton className="h-28 w-full rounded-xl" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-3.5 w-36 rounded" />
                      <Skeleton className="h-7 w-16 rounded-lg" />
                    </div>
                    <Skeleton className="h-28 w-full rounded-xl" />
                  </div>
                </div>
              </>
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
                <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col rounded-2xl p-4 lg:h-full lg:w-[380px] lg:overflow-hidden xl:w-[400px]">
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

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmRerunOpen(true)}
                          disabled={rerunning || activeWorkflowRun.status === "RUNNING"}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                        >
                          {rerunning ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          {rerunning ? "Re-running..." : "Re-run"}
                        </button>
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
                    {rerunError && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                        {rerunError}
                      </div>
                    )}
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

                    {/* Scrollable Inspector Details */}
                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
                      {/* Trigger Input Payload (Formatted JSON / Text) */}
                      <PayloadCard
                        title={
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            Trigger Input
                          </span>
                        }
                        value={activeWorkflowRun.input}
                        maxHeight="max-h-[240px]"
                      />

                      {/* Attached Tool Executions (Dynamic) */}
                      {activeNodeStep &&
                        Array.isArray(activeNodeStep.toolCalls) &&
                        activeNodeStep.toolCalls.length > 0 && (
                          <ToolExecutionsSection
                            key={activeNodeStep.id}
                            toolCalls={activeNodeStep.toolCalls}
                          />
                        )}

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
                          maxHeight="max-h-[520px]"
                        />
                      )}
                    </div>
                  </section>
                )}
              </>
            )
          ) : !initialized || (liveSandboxRuns === null && sbList.length === 0) ? (
            <>
              <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col rounded-2xl p-4 lg:h-full lg:w-[380px] lg:overflow-hidden xl:w-[400px]">
                <div className="mb-3 px-1">
                  <Skeleton className="h-3.5 w-32 rounded" />
                </div>
                <div className="space-y-2">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="canvas-subcard space-y-2.5 rounded-xl p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <Skeleton className="h-4 w-36 rounded" />
                        <Skeleton className="h-4 w-4 rounded-full" />
                      </div>
                      <Skeleton className="h-3 w-44 rounded" />
                      <Skeleton className="h-2.5 w-28 rounded" />
                    </div>
                  ))}
                </div>
              </aside>
              <div className="canvas-card flex min-h-0 min-w-0 flex-1 flex-col gap-5 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-2">
                    <Skeleton className="h-6 w-44 rounded" />
                    <Skeleton className="h-3 w-56 rounded" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-12 w-20 rounded-xl" />
                    <Skeleton className="h-12 w-16 rounded-xl" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-24 rounded" />
                  <Skeleton className="h-24 w-full rounded-xl" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-28 rounded" />
                  <Skeleton className="h-44 w-full rounded-xl" />
                </div>
              </div>
            </>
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
              <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col rounded-2xl p-4 lg:h-full lg:w-[380px] lg:overflow-hidden xl:w-[400px]">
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
      <ConfirmDialog
        open={confirmRerunOpen}
        title={`Re-run "${activeWorkflowRun?.workflow?.name ?? "workflow"}"?`}
        description="This will execute the workflow again using the original trigger input and may re-run attached tools or external webhooks."
        confirmLabel="Re-run Pipeline"
        variant="warning"
        onConfirm={() => void handleRerunWorkflow()}
        onCancel={() => setConfirmRerunOpen(false)}
      />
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
