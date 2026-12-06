"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  Bot,
  CheckCircle2,
  GitFork,
  Loader2,
  PlayCircle,
  TerminalSquare,
  Wrench,
  XCircle,
} from "lucide-react";
import type { FlowNodeType } from "@/lib/types";

export type RuntimeNodeStatus = "idle" | "running" | "completed" | "skipped" | "error";

export type CustomFlowNodeData = {
  label: string;
  nodeType: FlowNodeType;
  agentName?: string;
  toolName?: string;
  conditionExpr?: string;
  status?: RuntimeNodeStatus;
  durationMs?: number;
  streamPreview?: string;
};

const TYPE_META: Record<
  FlowNodeType,
  { title: string; color: string; icon: typeof Bot }
> = {
  trigger: {
    title: "Trigger",
    color: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    icon: PlayCircle,
  },
  agent: {
    title: "Agent",
    color: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300",
    icon: Bot,
  },
  condition: {
    title: "Condition",
    color: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    icon: GitFork,
  },
  tool: {
    title: "Tool",
    color: "border-sky-500/40 bg-sky-500/10 text-sky-300",
    icon: Wrench,
  },
  output: {
    title: "Output",
    color: "border-purple-500/40 bg-purple-500/10 text-purple-300",
    icon: TerminalSquare,
  },
};

export function FlowNodeCard({ data, selected }: NodeProps) {
  const nodeData = data as unknown as CustomFlowNodeData;
  const nodeType = nodeData.nodeType || "agent";
  const meta = TYPE_META[nodeType] ?? TYPE_META.agent;
  const Icon = meta.icon;
  const status = nodeData.status ?? "idle";

  const statusBorder =
    status === "running"
      ? "ring-2 ring-indigo-500 border-indigo-400"
      : status === "completed"
      ? "border-emerald-500/70"
      : status === "error"
      ? "border-red-500"
      : status === "skipped"
      ? "opacity-50 border-zinc-700"
      : selected
      ? "border-indigo-400 ring-1 ring-indigo-400/50"
      : "border-zinc-800";

  return (
    <div
      className={`min-w-[210px] max-w-[260px] rounded-xl border bg-zinc-900/95 shadow-lg transition ${statusBorder}`}
    >
      {nodeType !== "trigger" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-3 !w-3 !border-2 !border-zinc-950 !bg-zinc-400"
        />
      )}

      <div className="flex items-center justify-between border-b border-zinc-800/80 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className={`flex h-6 w-6 items-center justify-center rounded-md border ${meta.color}`}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            {meta.title}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {status === "running" && <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />}
          {status === "completed" && (
            <span className="flex items-center gap-1 text-[10px] text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {nodeData.durationMs ? `${nodeData.durationMs}ms` : ""}
            </span>
          )}
          {status === "error" && <XCircle className="h-3.5 w-3.5 text-red-400" />}
          {status === "skipped" && (
            <span className="text-[10px] text-zinc-500">skipped</span>
          )}
        </div>
      </div>

      <div className="px-3 py-2.5">
        <div className="truncate text-sm font-medium text-white">{nodeData.label}</div>
        {nodeData.agentName && (
          <div className="mt-0.5 truncate text-[11px] text-indigo-300">
            Agent: {nodeData.agentName}
          </div>
        )}
        {nodeData.toolName && (
          <div className="mt-0.5 truncate text-[11px] text-sky-300">
            Tool: {nodeData.toolName}
          </div>
        )}
        {nodeData.conditionExpr && (
          <div className="mt-0.5 truncate font-mono text-[11px] text-amber-300">
            {nodeData.conditionExpr}
          </div>
        )}
        {nodeData.streamPreview && (
          <div className="mt-2 line-clamp-2 rounded bg-zinc-950/80 p-1.5 font-mono text-[10px] text-zinc-300">
            {nodeData.streamPreview}
          </div>
        )}
      </div>

      {nodeType === "condition" ? (
        <>
          <Handle
            type="source"
            id="true"
            position={Position.Right}
            style={{ top: "35%" }}
            className="!h-3 !w-3 !border-2 !border-zinc-950 !bg-emerald-400"
          />
          <Handle
            type="source"
            id="false"
            position={Position.Right}
            style={{ top: "70%" }}
            className="!h-3 !w-3 !border-2 !border-zinc-950 !bg-amber-400"
          />
        </>
      ) : (
        nodeType !== "output" && (
          <Handle
            type="source"
            position={Position.Right}
            className="!h-3 !w-3 !border-2 !border-zinc-950 !bg-indigo-400"
          />
        )
      )}
    </div>
  );
}
