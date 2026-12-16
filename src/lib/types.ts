export type ToolCallRecord = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  result: unknown;
  durationMs: number;
};

export type FlowNodeType = "trigger" | "agent" | "condition" | "tool" | "output";

export type FlowNodeData = {
  label: string;
  agentId?: string;
  promptTemplate?: string;
  conditionExpr?: string; // e.g. "contains:ERROR" or "length>100"
  toolId?: string;
  toolArgsTemplate?: string;
  description?: string;
};

export type FlowNode = {
  id: string;
  type: FlowNodeType;
  position: { x: number; y: number };
  data: FlowNodeData;
};

export type FlowEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label?: string;
};

export type SseEvent =
  | { type: "run:start"; runId: string; workflowId: string }
  | {
      type: "node:start";
      nodeId: string;
      nodeType: FlowNodeType;
      label: string;
      provider?: string;
    }
  | { type: "node:token"; nodeId: string; token: string }
  | { type: "node:tool_call"; nodeId: string; toolCall: ToolCallRecord }
  | {
      type: "node:complete";
      nodeId: string;
      output: unknown;
      durationMs: number;
      tokensUsed?: number;
      isSimulated?: boolean;
    }
  | { type: "node:skipped"; nodeId: string; reason: string }
  | { type: "node:error"; nodeId: string; error: string }
  | { type: "run:complete"; runId: string; status: "COMPLETED" | "FAILED"; output: unknown };
