"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { animated, useTransition } from "@react-spring/web";
import {
  Activity,
  Bot,
  CheckCircle2,
  Clock,
  GitBranch,
  RefreshCw,
  X,
  XCircle,
} from "lucide-react";
import { useAppSelector } from "@/store";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { SpringDrawer, SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import type { StudioAgentSandboxLog, StudioWorkflowRun } from "@/store/studioSlice";

function RunsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filterFlowId = searchParams.get("flowId");
  const { workflowRuns, sandboxRuns, flows } = useAppSelector((s) => s.studio);
  const [tab, setTab] = useState<"workflows" | "sandbox">("workflows");
  const [liveWorkflowRuns, setLiveWorkflowRuns] = useState<StudioWorkflowRun[] | null>(null);
  const [liveSandboxRuns, setLiveSandboxRuns] = useState<StudioAgentSandboxLog[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedWorkflowRun, setSelectedWorkflowRun] = useState<StudioWorkflowRun | null>(null);
  const [selectedSandboxRun, setSelectedSandboxRun] = useState<StudioAgentSandboxLog | null>(null);

  const allWfList = liveWorkflowRuns ?? workflowRuns;
  const wfList = filterFlowId
    ? allWfList.filter((r) => r.workflowId === filterFlowId)
    : allWfList;
  const sbList = liveSandboxRuns ?? sandboxRuns;
  const filteredFlowName = filterFlowId
    ? flows.find((f) => f.id === filterFlowId)?.name ?? "Selected Flow"
    : null;

  const tabTransition = useTransition(tab, {
    exitBeforeEnter: true,
    from: { opacity: 0, x: tab === "sandbox" ? 28 : -28 },
    enter: { opacity: 1, x: 0 },
    leave: { opacity: 0, x: tab === "sandbox" ? -28 : 28 },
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
    <SpringFadeIn className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Execution Runs &amp; Traces
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <span>
              Inspect node-by-node DAG execution logs, latency, token usage, and outputs.
            </span>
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

      <div className="canvas-card overflow-hidden rounded-2xl p-5">
        {tabTransition((style, currentTab) => (
          <animated.div
            style={{
              opacity: style.opacity,
              transform: style.x.to((x) => `translateX(${x}px)`),
            }}
          >
            {currentTab === "workflows" ? (
          wfList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E4E2DA] p-10 text-center text-xs text-zinc-400 dark:border-[#2C2C38]">
              No workflow runs yet. Execute a workflow in Flow Canvas to inspect traces here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EFECE6] text-[11px] uppercase tracking-wider text-zinc-400 dark:border-[#2C2C38]">
                    <th className="pb-3 font-medium">Workflow</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Nodes</th>
                    <th className="pb-3 font-medium">Duration</th>
                    <th className="pb-3 font-medium">Tokens</th>
                    <th className="pb-3 text-right font-medium">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] dark:divide-[#2C2C38]">
                  {wfList.map((run) => {
                    const dur =
                      run.completedAt && run.startedAt
                        ? new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()
                        : (run.nodeLogs ?? []).reduce((a, n) => a + (n.durationMs ?? 0), 0);
                    const tokens = (run.nodeLogs ?? []).reduce(
                      (a, n) => a + (n.tokensUsed ?? 0),
                      0
                    );
                    return (
                      <tr
                        key={run.id}
                        onClick={() => setSelectedWorkflowRun(run)}
                        className="cursor-pointer transition hover:bg-zinc-50 dark:hover:bg-[#1E1E26]"
                      >
                        <td className="py-3.5 font-semibold text-zinc-900 dark:text-white">
                          {run.workflow?.name ?? "Workflow"}
                        </td>
                        <td className="py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                              run.status === "COMPLETED" ? "text-emerald-600" : "text-red-600"
                            }`}
                          >
                            {run.status === "COMPLETED" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5" />
                            )}
                            {run.status}
                          </span>
                        </td>
                        <td className="py-3.5 font-mono text-zinc-500 dark:text-zinc-400">
                          {run.nodeLogs?.length ?? 0} steps
                        </td>
                        <td className="py-3.5 font-mono text-zinc-700 dark:text-zinc-300">{dur}ms</td>
                        <td className="py-3.5 font-mono text-zinc-500">{tokens}</td>
                        <td className="py-3.5 text-right text-zinc-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(run.startedAt).toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : sbList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E4E2DA] p-10 text-center text-xs text-zinc-400 dark:border-[#2C2C38]">
            No sandbox runs yet. Test an agent in Agent Studio to inspect runs here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#EFECE6] text-[11px] uppercase tracking-wider text-zinc-400 dark:border-[#2C2C38]">
                  <th className="pb-3 font-medium">Agent</th>
                  <th className="pb-3 font-medium">Prompt</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Duration</th>
                  <th className="pb-3 font-medium">Tokens</th>
                  <th className="pb-3 text-right font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] dark:divide-[#2C2C38]">
                {sbList.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => setSelectedSandboxRun(run)}
                    className="cursor-pointer transition hover:bg-zinc-50 dark:hover:bg-[#1E1E26]"
                  >
                    <td className="py-3.5 font-semibold text-zinc-900 dark:text-white">
                      {run.agent?.name ?? "Agent"}
                    </td>
                    <td className="max-w-xs truncate py-3.5 text-zinc-600 dark:text-zinc-300">{run.input}</td>
                    <td className="py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                          run.status === "COMPLETED" ? "text-emerald-600" : "text-red-600"
                        }`}
                      >
                        {run.status === "COMPLETED" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {run.status}
                      </span>
                    </td>
                    <td className="py-3.5 font-mono text-zinc-700 dark:text-zinc-300">
                      {run.durationMs ?? 0}ms
                    </td>
                    <td className="py-3.5 font-mono text-zinc-500">{run.tokensUsed ?? 0}</td>
                    <td className="py-3.5 text-right text-zinc-400">
                      {new Date(run.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
          </animated.div>
        ))}
      </div>

      {/* Workflow Trace Drawer */}
      <SpringDrawer
        open={Boolean(selectedWorkflowRun)}
        onClose={() => setSelectedWorkflowRun(null)}
        side="right"
        width="max-w-xl"
      >
        {selectedWorkflowRun && (
          <div className="space-y-5">
            <div className="flex items-start justify-between border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
                    {selectedWorkflowRun.workflow?.name ?? "Workflow Trace"}
                  </h3>
                </div>
                <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  Run ID: {selectedWorkflowRun.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWorkflowRun(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-[#22222C] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Node Execution Steps ({selectedWorkflowRun.nodeLogs?.length ?? 0})
              </div>
              {(selectedWorkflowRun.nodeLogs ?? []).map((n) => (
                <div
                  key={n.id}
                  className="canvas-subcard rounded-xl p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-white">
                        {n.nodeId}
                      </span>
                      <span className="canvas-card rounded px-1.5 py-0.5 text-[10px] uppercase text-zinc-500 dark:text-zinc-300">
                        {n.nodeType}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                      <span>{n.durationMs ?? 0}ms</span>
                      {n.tokensUsed ? <span>· {n.tokensUsed} tok</span> : null}
                      <span
                        className={
                          n.status === "COMPLETED" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                        }
                      >
                        {n.status}
                      </span>
                    </div>
                  </div>
                  {(n.output !== null || n.error) && (
                    <pre className="canvas-card mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg p-2.5 font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                      {n.error ||
                        (typeof n.output === "string"
                          ? n.output
                          : JSON.stringify(n.output, null, 2))}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </SpringDrawer>

      {/* Sandbox Trace Drawer */}
      <SpringDrawer
        open={Boolean(selectedSandboxRun)}
        onClose={() => setSelectedSandboxRun(null)}
        side="right"
        width="max-w-lg"
      >
        {selectedSandboxRun && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
                  {selectedSandboxRun.agent?.name ?? "Sandbox Run"}
                </h3>
                <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {selectedSandboxRun.durationMs ?? 0}ms · {selectedSandboxRun.tokensUsed ?? 0} tokens
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSandboxRun(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-[#22222C] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">Input</div>
              <pre className="canvas-subcard whitespace-pre-wrap rounded-xl p-3 font-mono text-xs text-zinc-800 dark:text-zinc-200">
                {selectedSandboxRun.input}
              </pre>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">Output</div>
              <pre className="canvas-subcard whitespace-pre-wrap rounded-xl p-3 font-mono text-xs text-zinc-900 dark:text-white">
                {selectedSandboxRun.output || "No output"}
              </pre>
            </div>
          </div>
        )}
      </SpringDrawer>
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
