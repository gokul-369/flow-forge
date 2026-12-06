"use client";

import { useState } from "react";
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
import { SpringDrawer, SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import type { StudioAgentSandboxLog, StudioWorkflowRun } from "@/store/studioSlice";

export default function RunsPage() {
  const { workflowRuns, sandboxRuns } = useAppSelector((s) => s.studio);
  const [tab, setTab] = useState<"workflows" | "sandbox">("workflows");
  const [liveWorkflowRuns, setLiveWorkflowRuns] = useState<StudioWorkflowRun[] | null>(null);
  const [liveSandboxRuns, setLiveSandboxRuns] = useState<StudioAgentSandboxLog[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedWorkflowRun, setSelectedWorkflowRun] = useState<StudioWorkflowRun | null>(null);
  const [selectedSandboxRun, setSelectedSandboxRun] = useState<StudioAgentSandboxLog | null>(null);

  const wfList = liveWorkflowRuns ?? workflowRuns;
  const sbList = liveSandboxRuns ?? sandboxRuns;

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
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Execution Runs &amp; Traces
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Inspect node-by-node DAG execution logs, latency, token usage, and outputs.
          </p>
        </div>

        <div className="flex items-center gap-3">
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
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        {tab === "workflows" ? (
          wfList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] p-10 text-center text-xs text-zinc-500">
              No workflow runs yet. Execute a workflow in Flow Canvas to inspect traces here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-zinc-500">
                    <th className="pb-3 font-medium">Workflow</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Nodes</th>
                    <th className="pb-3 font-medium">Duration</th>
                    <th className="pb-3 font-medium">Tokens</th>
                    <th className="pb-3 text-right font-medium">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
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
                        className="cursor-pointer transition hover:bg-white/[0.04]"
                      >
                        <td className="py-3.5 font-medium text-white">
                          {run.workflow?.name ?? "Workflow"}
                        </td>
                        <td className="py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                              run.status === "COMPLETED" ? "text-emerald-400" : "text-red-400"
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
                        <td className="py-3.5 font-mono text-zinc-400">
                          {run.nodeLogs?.length ?? 0} steps
                        </td>
                        <td className="py-3.5 font-mono text-zinc-300">{dur}ms</td>
                        <td className="py-3.5 font-mono text-zinc-400">{tokens}</td>
                        <td className="py-3.5 text-right text-zinc-500">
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
          <div className="rounded-xl border border-dashed border-white/[0.08] p-10 text-center text-xs text-zinc-500">
            No sandbox runs yet. Test an agent in Agent Studio to inspect runs here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="pb-3 font-medium">Agent</th>
                  <th className="pb-3 font-medium">Prompt</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Duration</th>
                  <th className="pb-3 font-medium">Tokens</th>
                  <th className="pb-3 text-right font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {sbList.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => setSelectedSandboxRun(run)}
                    className="cursor-pointer transition hover:bg-white/[0.04]"
                  >
                    <td className="py-3.5 font-medium text-white">
                      {run.agent?.name ?? "Agent"}
                    </td>
                    <td className="max-w-xs truncate py-3.5 text-zinc-300">{run.input}</td>
                    <td className="py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                          run.status === "COMPLETED" ? "text-emerald-400" : "text-red-400"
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
                    <td className="py-3.5 font-mono text-zinc-300">
                      {run.durationMs ?? 0}ms
                    </td>
                    <td className="py-3.5 font-mono text-zinc-400">{run.tokensUsed ?? 0}</td>
                    <td className="py-3.5 text-right text-zinc-500">
                      {new Date(run.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#C084FC]" />
                  <h3 className="text-base font-semibold text-white">
                    {selectedWorkflowRun.workflow?.name ?? "Workflow Trace"}
                  </h3>
                </div>
                <p className="mt-1 font-mono text-[11px] text-zinc-400">
                  Run ID: {selectedWorkflowRun.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWorkflowRun(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Node Execution Steps ({selectedWorkflowRun.nodeLogs?.length ?? 0})
              </div>
              {(selectedWorkflowRun.nodeLogs ?? []).map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        {n.nodeId}
                      </span>
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] uppercase text-zinc-400">
                        {n.nodeType}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-400">
                      <span>{n.durationMs ?? 0}ms</span>
                      {n.tokensUsed ? <span>· {n.tokensUsed} tok</span> : null}
                      <span
                        className={
                          n.status === "COMPLETED" ? "text-emerald-400" : "text-amber-400"
                        }
                      >
                        {n.status}
                      </span>
                    </div>
                  </div>
                  {(n.output !== null || n.error) && (
                    <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg bg-black/40 p-2.5 font-mono text-[11px] text-zinc-200">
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
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {selectedSandboxRun.agent?.name ?? "Sandbox Run"}
                </h3>
                <p className="mt-1 font-mono text-[11px] text-zinc-400">
                  {selectedSandboxRun.durationMs ?? 0}ms · {selectedSandboxRun.tokensUsed ?? 0} tokens
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSandboxRun(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase text-zinc-400">Input</div>
              <pre className="whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-black/40 p-3 font-mono text-xs text-zinc-200">
                {selectedSandboxRun.input}
              </pre>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase text-zinc-400">Output</div>
              <pre className="whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-black/40 p-3 font-mono text-xs text-zinc-100">
                {selectedSandboxRun.output || "No output"}
              </pre>
            </div>
          </div>
        )}
      </SpringDrawer>
    </SpringFadeIn>
  );
}
