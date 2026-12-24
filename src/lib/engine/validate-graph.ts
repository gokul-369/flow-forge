import { z } from "zod";
import type { FlowEdge, FlowNode } from "@/lib/types";

export const flowNodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["trigger", "agent", "condition", "tool", "output"]),
  position: z.object({ x: z.number(), y: z.number() }),
  data: z.record(z.string(), z.unknown()),
});

export const flowEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().nullable().optional(),
  targetHandle: z.string().nullable().optional(),
  label: z.string().optional(),
});

const VALID_NODE_TYPES = new Set(["trigger", "agent", "condition", "tool", "output"]);

export function topologicalSort(nodes: FlowNode[], edges: FlowEdge[]): FlowNode[] {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of edges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue;
    adj.get(e.source)!.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const ordered: FlowNode[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    ordered.push(nodeMap.get(id)!);
    for (const next of adj.get(id) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  if (ordered.length !== nodes.length) {
    throw new Error("Workflow graph contains a cycle. Remove circular edges before running.");
  }
  return ordered;
}

export function validateWorkflowGraph(
  nodes: FlowNode[],
  edges: FlowEdge[]
): { valid: true } | { valid: false; error: string } {
  const nodeIds = new Set<string>();
  for (const n of nodes) {
    if (!n.id || typeof n.id !== "string") {
      return { valid: false, error: "Every node must have a valid string id." };
    }
    if (nodeIds.has(n.id)) {
      return { valid: false, error: `Duplicate node id: "${n.id}".` };
    }
    if (!VALID_NODE_TYPES.has(n.type)) {
      return { valid: false, error: `Invalid node type "${n.type}" on node "${n.id}".` };
    }
    nodeIds.add(n.id);
  }

  for (const e of edges) {
    if (!nodeIds.has(e.source)) {
      return { valid: false, error: `Edge "${e.id}" references missing source node "${e.source}".` };
    }
    if (!nodeIds.has(e.target)) {
      return { valid: false, error: `Edge "${e.id}" references missing target node "${e.target}".` };
    }
    if (e.source === e.target) {
      return { valid: false, error: `Self-loop detected on node "${e.source}".` };
    }
  }

  try {
    topologicalSort(nodes, edges);
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Workflow graph contains a cycle.",
    };
  }

  return { valid: true };
}
