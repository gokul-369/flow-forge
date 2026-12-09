import { prisma } from "@/lib/db";
import { runAgentCompletion } from "@/lib/ai/gateway";
import { executeTool } from "@/lib/ai/tools-runtime";
import type { FlowEdge, FlowNode, SseEvent } from "@/lib/types";

function resolvePath(root: unknown, parts: string[]): unknown {
  let cur: unknown = root;
  if (typeof cur === "string") {
    try {
      cur = JSON.parse(cur);
    } catch {
      return undefined;
    }
  }
  for (const part of parts) {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

function formatInterpolatedValue(val: unknown, jsonEscape: boolean): string {
  const str = typeof val === "string" ? val : JSON.stringify(val);
  if (!jsonEscape) return str;
  // Strip outer quotes from JSON.stringify(str) so it safely embeds inside "..."
  return JSON.stringify(str).slice(1, -1);
}

function interpolateTemplate(
  template: string,
  outputs: Record<string, unknown>,
  rawInput: string,
  jsonEscape = false
): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (_, expr: string) => {
    const key = expr.trim();
    if (key === "input") return formatInterpolatedValue(rawInput, jsonEscape);
    if (key.startsWith("input.")) {
      const sub = resolvePath(rawInput, key.slice("input.".length).split("."));
      if (sub === undefined) return "";
      return formatInterpolatedValue(sub, jsonEscape);
    }
    const [nodeId, ...rest] = key.split(".");
    const val = outputs[nodeId];
    if (val === undefined) return "";
    if (rest.length === 0 || (rest.length === 1 && rest[0] === "output")) {
      return formatInterpolatedValue(val, jsonEscape);
    }
    const sub = resolvePath(val, rest);
    if (sub === undefined) return "";
    return formatInterpolatedValue(sub, jsonEscape);
  });
}

function evaluateCondition(expr: string | undefined, value: string): boolean {
  const trimmed = (expr ?? "").trim();
  if (!trimmed) return value.trim().length > 0;
  if (trimmed.startsWith("contains:")) {
    const needle = trimmed.slice("contains:".length).trim().toLowerCase();
    return value.toLowerCase().includes(needle);
  }
  if (trimmed.startsWith("not_contains:")) {
    const needle = trimmed.slice("not_contains:".length).trim().toLowerCase();
    return !value.toLowerCase().includes(needle);
  }
  if (trimmed.startsWith("length>")) {
    const n = Number(trimmed.slice("length>".length).trim());
    return Number.isFinite(n) ? value.length > n : false;
  }
  if (trimmed.startsWith("length<")) {
    const n = Number(trimmed.slice("length<".length).trim());
    return Number.isFinite(n) ? value.length < n : false;
  }
  return value.toLowerCase().includes(trimmed.toLowerCase());
}

function topologicalSort(nodes: FlowNode[], edges: FlowEdge[]): FlowNode[] {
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

export async function executeWorkflowDag(params: {
  workflowId: string;
  input: string;
  emit: (event: SseEvent) => void;
}) {
  const workflow = await prisma.workflow.findUnique({
    where: { id: params.workflowId },
  });
  if (!workflow) {
    throw new Error("Workflow not found");
  }

  const nodes = (workflow.nodes as unknown as FlowNode[]) ?? [];
  const edges = (workflow.edges as unknown as FlowEdge[]) ?? [];
  const orderedNodes = topologicalSort(nodes, edges);

  const run = await prisma.workflowRun.create({
    data: {
      workflowId: workflow.id,
      status: "RUNNING",
      input: { text: params.input },
    },
  });

  params.emit({ type: "run:start", runId: run.id, workflowId: workflow.id });

  const outputs: Record<string, unknown> = {};
  const skippedNodes = new Set<string>();
  const incomingEdges = new Map<string, FlowEdge[]>();
  for (const e of edges) {
    const list = incomingEdges.get(e.target) ?? [];
    list.push(e);
    incomingEdges.set(e.target, list);
  }

  let finalOutput: unknown = null;

  try {
    for (const node of orderedNodes) {
      const inc = incomingEdges.get(node.id) ?? [];
      if (inc.length > 0 && inc.every((e) => skippedNodes.has(e.source))) {
        skippedNodes.add(node.id);
        await prisma.nodeExecution.create({
          data: {
            runId: run.id,
            nodeId: node.id,
            nodeType: node.type,
            status: "SKIPPED",
          },
        });
        params.emit({
          type: "node:skipped",
          nodeId: node.id,
          reason: "Upstream branch skipped",
        });
        continue;
      }

      const nodeStart = Date.now();
      const nodeLog = await prisma.nodeExecution.create({
        data: {
          runId: run.id,
          nodeId: node.id,
          nodeType: node.type,
          status: "RUNNING",
          startedAt: new Date(),
        },
      });

      params.emit({
        type: "node:start",
        nodeId: node.id,
        nodeType: node.type,
        label: node.data.label || node.type,
      });

      const upstreamIds = inc.map((e) => e.source).filter((id) => !skippedNodes.has(id));
      const defaultUpstreamText = upstreamIds
        .map((id) => {
          const v = outputs[id];
          return typeof v === "string" ? v : JSON.stringify(v);
        })
        .join("\n\n");

      try {
        let nodeOutput: unknown = "";
        let tokensUsed: number | undefined;
        let toolCalls: unknown = undefined;

        if (node.type === "trigger") {
          nodeOutput = params.input;
        } else if (node.type === "agent") {
          if (!node.data.agentId) {
            throw new Error(`Agent node "${node.data.label}" has no agent assigned.`);
          }
          const agent = await prisma.agent.findUnique({
            where: { id: node.data.agentId },
            include: {
              integration: true,
              tools: { include: { tool: true } },
            },
          });
          if (!agent) {
            throw new Error(`Assigned agent (${node.data.agentId}) not found.`);
          }

          const prompt = node.data.promptTemplate
            ? interpolateTemplate(node.data.promptTemplate, outputs, params.input)
            : defaultUpstreamText || params.input;

          const res = await runAgentCompletion({
            systemPrompt: agent.systemPrompt,
            userPrompt: prompt,
            model: agent.model,
            temperature: agent.temperature,
            maxTokens: agent.maxTokens,
            tools: agent.tools.map((at) => at.tool),
            integration: agent.integration,
            onToken: (token) => params.emit({ type: "node:token", nodeId: node.id, token }),
            onToolCall: (tc) =>
              params.emit({ type: "node:tool_call", nodeId: node.id, toolCall: tc }),
          });

          nodeOutput = res.output;
          tokensUsed = res.tokensUsed;
          toolCalls = res.toolCalls;
        } else if (node.type === "condition") {
          const passed = evaluateCondition(node.data.conditionExpr, defaultUpstreamText);
          nodeOutput = { passed, evaluatedInput: defaultUpstreamText };

          // Mark non-matching conditional branches as skipped
          const outgoing = edges.filter((e) => e.source === node.id);
          for (const edge of outgoing) {
            const handle = (edge.sourceHandle || edge.label || "").toLowerCase();
            if (handle === "true" && !passed) skippedNodes.add(edge.target);
            if (handle === "false" && passed) skippedNodes.add(edge.target);
          }
        } else if (node.type === "tool") {
          if (!node.data.toolId) {
            throw new Error(`Tool node "${node.data.label}" has no tool assigned.`);
          }
          const tool = await prisma.tool.findUnique({ where: { id: node.data.toolId } });
          if (!tool) throw new Error(`Tool (${node.data.toolId}) not found.`);
          const rawArgs = node.data.toolArgsTemplate
            ? interpolateTemplate(node.data.toolArgsTemplate, outputs, params.input, true)
            : "{}";
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(rawArgs);
          } catch {
            parsedArgs = { input: rawArgs };
          }
          const exec = await executeTool(tool, parsedArgs);
          nodeOutput = exec.result;
        } else if (node.type === "output") {
          nodeOutput = node.data.promptTemplate
            ? interpolateTemplate(node.data.promptTemplate, outputs, params.input)
            : defaultUpstreamText;
          finalOutput = nodeOutput;
        }

        outputs[node.id] = nodeOutput;
        if (node.type !== "output") {
          finalOutput = nodeOutput;
        }

        const durationMs = Date.now() - nodeStart;
        await prisma.nodeExecution.update({
          where: { id: nodeLog.id },
          data: {
            status: "COMPLETED",
            output: typeof nodeOutput === "string" ? { text: nodeOutput } : (nodeOutput as object),
            toolCalls: toolCalls ? (toolCalls as object) : undefined,
            tokensUsed,
            durationMs,
            completedAt: new Date(),
          },
        });

        params.emit({
          type: "node:complete",
          nodeId: node.id,
          output: nodeOutput,
          durationMs,
          tokensUsed,
        });
      } catch (nodeErr) {
        const message = nodeErr instanceof Error ? nodeErr.message : String(nodeErr);
        await prisma.nodeExecution.update({
          where: { id: nodeLog.id },
          data: {
            status: "FAILED",
            error: message,
            durationMs: Date.now() - nodeStart,
            completedAt: new Date(),
          },
        });
        params.emit({ type: "node:error", nodeId: node.id, error: message });
        throw nodeErr;
      }
    }

    await prisma.workflowRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        output: typeof finalOutput === "string" ? { text: finalOutput } : (finalOutput as object),
        completedAt: new Date(),
      },
    });

    params.emit({
      type: "run:complete",
      runId: run.id,
      status: "COMPLETED",
      output: finalOutput,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.workflowRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        error: message,
        completedAt: new Date(),
      },
    });
    params.emit({
      type: "run:complete",
      runId: run.id,
      status: "FAILED",
      output: { error: message },
    });
  }
}
