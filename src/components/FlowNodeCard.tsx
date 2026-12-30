"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  AlertTriangle,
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
import { findConnectorByToolName } from "@/lib/connectors";
import { AgentModelIcon } from "@/components/icons/BrandIcons";

export type RuntimeNodeStatus = "idle" | "running" | "completed" | "skipped" | "error";

export type CustomFlowNodeData = {
  label: string;
  nodeType: FlowNodeType;
  agentName?: string;
  agentModel?: string;
  toolName?: string;
  toolIconUrl?: string;
  toolMissingAuth?: boolean;
  conditionExpr?: string;
  status?: RuntimeNodeStatus;
  durationMs?: number;
  streamPreview?: string;
};

const TYPE_META: Record<
  FlowNodeType,
  { title: string; stripe: string; badge: string; icon: typeof Bot }
> = {
  trigger: {
    title: "Trigger",
    stripe: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    icon: PlayCircle,
  },
  agent: {
    title: "Agent",
    stripe: "bg-indigo-600",
    badge: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
    icon: Bot,
  },
  condition: {
    title: "Router",
    stripe: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    icon: GitFork,
  },
  tool: {
    title: "Tool",
    stripe: "bg-sky-500",
    badge: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    icon: Wrench,
  },
  output: {
    title: "Output",
    stripe: "bg-violet-500",
    badge: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    icon: TerminalSquare,
  },
};

export function FlowNodeCard({ data, selected }: NodeProps) {
  const nodeData = data as unknown as CustomFlowNodeData;
  const nodeType = nodeData.nodeType || "agent";
  const meta = TYPE_META[nodeType] ?? TYPE_META.agent;
  const Icon = meta.icon;
  const status = nodeData.status ?? "idle";

  const statusRing =
    status === "running"
      ? "ring-2 ring-indigo-500 border-indigo-500"
      : status === "completed"
      ? "border-emerald-500"
      : status === "error"
      ? "border-red-500"
      : status === "skipped"
      ? "opacity-50"
      : selected
      ? "ring-2 ring-indigo-500/30 border-indigo-600"
      : "";

  return (
    <div
      className={`canvas-card relative min-w-[240px] max-w-[280px] overflow-hidden rounded-2xl transition-shadow ${statusRing}`}
    >
      {nodeType !== "trigger" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1.5 !h-3.5 !w-3.5 !rounded-full !border-2 !border-white !bg-indigo-500 shadow-xs dark:!border-[#181920]"
        />
      )}

      {/* Studio Card Header Band */}
      <div className="canvas-subcard flex items-center justify-between gap-2 border-x-0 border-t-0 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${meta.stripe}`} />
          <span className={`flex h-5 w-5 items-center justify-center rounded-md ${meta.badge}`}>
            {nodeType === "agent" && nodeData.agentModel ? (
              <AgentModelIcon model={nodeData.agentModel} className="h-3.5 w-3.5" />
            ) : nodeType === "tool" && (nodeData.toolIconUrl || findConnectorByToolName(nodeData.toolName)?.iconUrl) ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={nodeData.toolIconUrl || findConnectorByToolName(nodeData.toolName)?.iconUrl}
                alt={nodeData.toolName || "Tool"}
                className={`h-3.5 w-3.5 object-contain ${
                  findConnectorByToolName(nodeData.toolName)?.invertOnDark ? "dark:invert" : ""
                }`}
              />
            ) : (
              <Icon className="h-3 w-3" />
            )}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {meta.title}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {status === "running" && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
          )}
          {status === "completed" && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              {nodeData.durationMs ? `${nodeData.durationMs}ms` : ""}
            </span>
          )}
          {status === "error" && <XCircle className="h-3.5 w-3.5 text-red-500" />}
          {status === "skipped" && <span className="text-[10px] text-zinc-400">skipped</span>}
        </div>
      </div>

      {/* Studio Card Body */}
      <div className="px-3.5 py-3">
        <div className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
          {nodeData.label}
        </div>

        {(nodeData.agentName || nodeData.agentModel || nodeData.toolName || nodeData.conditionExpr) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {nodeData.agentName && (
              <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                {nodeData.agentName}
              </span>
            )}
            {nodeData.agentModel && (
              <span className="canvas-subcard rounded-md px-1.5 py-0.5 font-mono text-[9px] text-zinc-600 dark:text-zinc-300">
                {nodeData.agentModel}
              </span>
            )}
            {nodeData.toolName && (
              <span className="rounded-md bg-sky-50 px-2 py-0.5 font-mono text-[10px] text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                {nodeData.toolName}
              </span>
            )}
            {nodeType === "tool" && nodeData.toolMissingAuth && (
              <span
                title="No auth token configured. Add one in Integrations if this tool requires authentication."
                className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
              >
                <AlertTriangle className="h-3 w-3" />
                No Auth
              </span>
            )}
            {nodeData.conditionExpr && (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[10px] text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                {nodeData.conditionExpr}
              </span>
            )}
          </div>
        )}

        {nodeData.streamPreview && (
          <div className="canvas-subcard mt-2 line-clamp-2 rounded-lg p-2 font-mono text-[10px] text-zinc-700 dark:text-zinc-200">
            {nodeData.streamPreview}
          </div>
        )}
      </div>

      {nodeType === "condition" ? (
        <>
          <Handle
            type="source"
            id="true"
            aria-label="True branch"
            position={Position.Right}
            style={{ top: "35%" }}
            className="!h-3.5 !w-3.5 !border-2 !border-white !bg-emerald-500 dark:!border-[#181920]"
          />
          <Handle
            type="source"
            id="false"
            aria-label="False branch"
            position={Position.Right}
            style={{ top: "70%" }}
            className="!h-3.5 !w-3.5 !border-2 !border-white !bg-amber-500 dark:!border-[#181920]"
          />
        </>
      ) : nodeType === "tool" ? (
        <>
          <Handle
            type="source"
            aria-label="Success path"
            position={Position.Right}
            style={{ top: "35%" }}
            className="!h-3.5 !w-3.5 !border-2 !border-white !bg-indigo-600 dark:!border-[#181920]"
          />
          <Handle
            type="source"
            id="error"
            aria-label="On error fallback path"
            position={Position.Right}
            style={{ top: "70%" }}
            className="!h-3.5 !w-3.5 !border-2 !border-white !bg-rose-500 dark:!border-[#181920]"
          />
        </>
      ) : (
        nodeType !== "output" && (
          <Handle
            type="source"
            aria-label="Next step"
            position={Position.Right}
            className="!h-3.5 !w-3.5 !border-2 !border-white !bg-indigo-600 dark:!border-[#181920]"
          />
        )
      )}
    </div>
  );
}
