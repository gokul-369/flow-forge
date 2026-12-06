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
    color: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: PlayCircle,
  },
  agent: {
    title: "Agent",
    color: "border-indigo-200 bg-indigo-50 text-indigo-700",
    icon: Bot,
  },
  condition: {
    title: "Condition",
    color: "border-amber-200 bg-amber-50 text-amber-700",
    icon: GitFork,
  },
  tool: {
    title: "Tool",
    color: "border-sky-200 bg-sky-50 text-sky-700",
    icon: Wrench,
  },
  output: {
    title: "Output",
    color: "border-purple-200 bg-purple-50 text-purple-700",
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
      ? "ring-2 ring-indigo-500 border-indigo-500"
      : status === "completed"
      ? "border-emerald-500"
      : status === "error"
      ? "border-red-500"
      : status === "skipped"
      ? "opacity-50 border-zinc-300"
      : selected
      ? "border-zinc-900 ring-2 ring-zinc-900/15"
      : "border-[#E4E2DA]";

  return (
    <div
      className={`min-w-[210px] max-w-[260px] rounded-2xl border bg-white shadow-[0_6px_24px_-6px_rgba(24,24,27,0.1)] transition ${statusBorder}`}
    >
      {nodeType !== "trigger" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-3 !w-3 !border-2 !border-white !bg-zinc-400"
        />
      )}

      <div className="flex items-center justify-between border-b border-[#EFECE6] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className={`flex h-6 w-6 items-center justify-center rounded-lg border ${meta.color}`}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            {meta.title}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {status === "running" && <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />}
          {status === "completed" && (
            <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {nodeData.durationMs ? `${nodeData.durationMs}ms` : ""}
            </span>
          )}
          {status === "error" && <XCircle className="h-3.5 w-3.5 text-red-600" />}
          {status === "skipped" && (
            <span className="text-[10px] text-zinc-400">skipped</span>
          )}
        </div>
      </div>

      <div className="px-3.5 py-2.5">
        <div className="truncate text-sm font-semibold text-zinc-900">{nodeData.label}</div>
        {nodeData.agentName && (
          <div className="mt-0.5 truncate text-[11px] font-medium text-indigo-600">
            Agent: {nodeData.agentName}
          </div>
        )}
        {nodeData.toolName && (
          <div className="mt-0.5 truncate text-[11px] font-medium text-sky-600">
            Tool: {nodeData.toolName}
          </div>
        )}
        {nodeData.conditionExpr && (
          <div className="mt-0.5 truncate font-mono text-[11px] text-amber-700">
            {nodeData.conditionExpr}
          </div>
        )}
        {nodeData.streamPreview && (
          <div className="mt-2 line-clamp-2 rounded-lg border border-[#EFECE6] bg-zinc-50 p-1.5 font-mono text-[10px] text-zinc-700">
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
            className="!h-3 !w-3 !border-2 !border-white !bg-emerald-500"
          />
          <Handle
            type="source"
            id="false"
            position={Position.Right}
            style={{ top: "70%" }}
            className="!h-3 !w-3 !border-2 !border-white !bg-amber-500"
          />
        </>
      ) : (
        nodeType !== "output" && (
          <Handle
            type="source"
            position={Position.Right}
            className="!h-3 !w-3 !border-2 !border-white !bg-zinc-900"
          />
        )
      )}
    </div>
  );
}
