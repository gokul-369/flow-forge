import { prisma } from "@/lib/db";
import { runAgentCompletion } from "@/lib/ai/gateway";
import { executeTool } from "@/lib/ai/tools-runtime";
import type { FlowEdge, FlowNode, SseEvent } from "@/lib/types";
import { validateWorkflowGraph } from "./validate-graph";

const MAX_NODE_CONCURRENCY = 4;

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

function formatInterpolatedValue(
  val: unknown,
  jsonEscape: boolean,
  isUnquotedJsonSlot = false
): string {
  if (isUnquotedJsonSlot) {
    if (val === undefined || val === null) return "null";
    if (typeof val !== "string") return JSON.stringify(val);
    return JSON.stringify(val);
  }
  const str = typeof val === "string" ? val : JSON.stringify(val);
  if (!jsonEscape) return str;
  return JSON.stringify(str).slice(1, -1);
}

function interpolateTemplate(
  template: string,
  outputs: Record<string, unknown>,
  rawInput: string,
  jsonEscape = false
): string {
  return template.replace(
    /\{\{([^}]+)\}\}/g,
    (fullMatch, expr: string, offset: number) => {
      const key = expr.trim();
      const prevChar = offset > 0 ? template[offset - 1] : "";
      const nextChar = template[offset + fullMatch.length] ?? "";
      const isUnquotedJsonSlot = jsonEscape && prevChar !== '"' && nextChar !== '"';

      if (key === "input") {
        return formatInterpolatedValue(rawInput, jsonEscape, isUnquotedJsonSlot);
      }
      if (key.startsWith("input.")) {
        const sub = resolvePath(rawInput, key.slice("input.".length).split("."));
        if (sub === undefined) return isUnquotedJsonSlot ? "null" : "";
        return formatInterpolatedValue(sub, jsonEscape, isUnquotedJsonSlot);
      }
      const [nodeId, ...rest] = key.split(".");
      const val = outputs[nodeId];
      if (val === undefined) return isUnquotedJsonSlot ? "null" : "";
      if (rest.length === 0 || (rest.length === 1 && rest[0] === "output")) {
        return formatInterpolatedValue(val, jsonEscape, isUnquotedJsonSlot);
      }
      const sub = resolvePath(val, rest);
      if (sub === undefined) return isUnquotedJsonSlot ? "null" : "";
      return formatInterpolatedValue(sub, jsonEscape, isUnquotedJsonSlot);
    }
  );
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

export async function executeWorkflowDag(params: {
  workflowId: string;
  userId?: string;
  input: string;
  signal?: AbortSignal;
  emit: (event: SseEvent) => void;
}) {
  const workflow = await prisma.workflow.findFirst({
    where: params.userId
      ? { id: params.workflowId, userId: params.userId }
      : { id: params.workflowId },
  });
  if (!workflow) {
    throw new Error("Workflow not found");
  }

  const nodes = (workflow.nodes as unknown as FlowNode[]) ?? [];
  const edges = (workflow.edges as unknown as FlowEdge[]) ?? [];
  const validation = validateWorkflowGraph(nodes, edges);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const runStartedAt = Date.now();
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
  const skippedEdgeIds = new Set<string>();
  const incomingEdges = new Map<string, FlowEdge[]>();
  const outgoingEdges = new Map<string, FlowEdge[]>();
  const inDegree = new Map<string, number>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    incomingEdges.set(n.id, []);
    outgoingEdges.set(n.id, []);
  }
  for (const e of edges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue;
    incomingEdges.get(e.target)!.push(e);
    outgoingEdges.get(e.source)!.push(e);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  const readyQueue: FlowNode[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) readyQueue.push(nodeMap.get(id)!);
  }

  let finalOutput: unknown = null;
  let hasExplicitOutputNode = false;
  let totalTokens = 0;

  const executeSingleNode = async (node: FlowNode) => {
    if (params.signal?.aborted) {
      throw new Error("Workflow run cancelled");
    }

    const inc = incomingEdges.get(node.id) ?? [];
    if (
      inc.length > 0 &&
      inc.every((e) => skippedEdgeIds.has(e.id) || skippedNodes.has(e.source))
    ) {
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
      return;
    }

    const activeUpstreamIds = inc
      .filter((e) => !skippedEdgeIds.has(e.id) && !skippedNodes.has(e.source))
      .map((e) => e.source);
    const defaultUpstreamText = activeUpstreamIds
      .map((id) => {
        const v = outputs[id];
        if (
          v &&
          typeof v === "object" &&
          "evaluatedInput" in (v as Record<string, unknown>) &&
          typeof (v as Record<string, unknown>).evaluatedInput === "string"
        ) {
          return (v as Record<string, unknown>).evaluatedInput as string;
        }
        return typeof v === "string" ? v : JSON.stringify(v);
      })
      .join("\n\n");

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

    let nodeInput: unknown = null;
    let nodeOutput: unknown = undefined;

    try {
      let tokensUsed: number | undefined;
      let toolCalls: unknown = undefined;
      let isSimulated = false;
      let provider: string | undefined;

      if (node.type === "trigger") {
        nodeInput = { text: params.input };
        params.emit({
          type: "node:start",
          nodeId: node.id,
          nodeType: node.type,
          label: node.data.label || node.type,
        });
        nodeOutput = params.input;
      } else if (node.type === "agent") {
        if (!node.data.agentId) {
          throw new Error(`Agent node "${node.data.label}" has no agent assigned.`);
        }
        const agent = await prisma.agent.findFirst({
          where: workflow.userId
            ? { id: node.data.agentId, userId: workflow.userId }
            : { id: node.data.agentId },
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
        nodeInput = { prompt, model: agent.model };
        provider = agent.integration?.provider;

        params.emit({
          type: "node:start",
          nodeId: node.id,
          nodeType: node.type,
          label: node.data.label || node.type,
          provider,
        });

        const res = await runAgentCompletion({
          systemPrompt: agent.systemPrompt,
          userPrompt: prompt,
          model: agent.model,
          temperature: agent.temperature,
          maxTokens: agent.maxTokens,
          tools: agent.tools.map((at) => at.tool),
          integration: agent.integration,
          userId: workflow.userId ?? undefined,
          signal: params.signal,
          onToken: (token) => params.emit({ type: "node:token", nodeId: node.id, token }),
          onToolCall: (tc) =>
            params.emit({ type: "node:tool_call", nodeId: node.id, toolCall: tc }),
        });

        nodeOutput = res.output;
        tokensUsed = res.tokensUsed;
        toolCalls = res.toolCalls;
        isSimulated = res.isSimulated;
        totalTokens += res.tokensUsed ?? 0;
      } else if (node.type === "condition") {
        nodeInput = { conditionExpr: node.data.conditionExpr ?? "", text: defaultUpstreamText };
        params.emit({
          type: "node:start",
          nodeId: node.id,
          nodeType: node.type,
          label: node.data.label || node.type,
        });

        const passed = evaluateCondition(node.data.conditionExpr, defaultUpstreamText);
        nodeOutput = { passed, evaluatedInput: defaultUpstreamText };

        const outgoing = outgoingEdges.get(node.id) ?? [];
        for (const edge of outgoing) {
          const handle = (edge.sourceHandle || edge.label || "").toLowerCase();
          if (handle === "true" && !passed) skippedEdgeIds.add(edge.id);
          if (handle === "false" && passed) skippedEdgeIds.add(edge.id);
        }
      } else if (node.type === "tool") {
        if (!node.data.toolId) {
          throw new Error(`Tool node "${node.data.label}" has no tool assigned.`);
        }
        const tool = await prisma.tool.findFirst({
          where: workflow.userId
            ? {
                id: node.data.toolId,
                OR: [{ userId: null }, { userId: workflow.userId }],
              }
            : { id: node.data.toolId },
        });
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
        nodeInput = parsedArgs;

        params.emit({
          type: "node:start",
          nodeId: node.id,
          nodeType: node.type,
          label: node.data.label || node.type,
        });

        const exec = await executeTool(tool, parsedArgs, params.signal);
        if (exec.result && typeof exec.result === "object") {
          const resObj = exec.result as Record<string, unknown>;
          if ("error" in resObj && typeof resObj.error === "string") {
            nodeOutput = exec.result;
            throw new Error(resObj.error);
          }
          if ("status" in resObj && typeof resObj.status === "number" && resObj.status >= 400) {
            nodeOutput = exec.result;
            const dataObj =
              resObj.data && typeof resObj.data === "object"
                ? (resObj.data as Record<string, unknown>)
                : null;
            const rawErrors =
              dataObj && Array.isArray(dataObj.errors) ? dataObj.errors : [];
            const errorItems = rawErrors
              .map((entry) => {
                if (typeof entry === "string") return entry.trim();
                if (entry && typeof entry === "object") {
                  const obj = entry as Record<string, unknown>;
                  if (typeof obj.message === "string" && obj.message.trim()) {
                    return obj.message.trim();
                  }
                  const parts = [obj.resource, obj.field, obj.code]
                    .filter((v): v is string => typeof v === "string" && Boolean(v.trim()));
                  return parts.length > 0 ? parts.join(" ") : JSON.stringify(entry);
                }
                return "";
              })
              .filter(Boolean);
            const primary =
              (dataObj && typeof dataObj.message === "string" && dataObj.message.trim()) ||
              (dataObj && typeof dataObj.error === "string" && dataObj.error.trim()) ||
              (dataObj && typeof dataObj.error_description === "string" && dataObj.error_description.trim()) ||
              (dataObj && typeof dataObj.detail === "string" && dataObj.detail.trim()) ||
              (typeof resObj.data === "string" && resObj.data.trim().slice(0, 300)) ||
              `Request failed with status ${resObj.status}`;
            const detail =
              errorItems.length > 0 ? `${primary} — ${errorItems.join("; ")}` : primary;
            throw new Error(`HTTP ${resObj.status}: ${detail}`);
          }
        }
        nodeOutput = exec.result;
        const outgoing = outgoingEdges.get(node.id) ?? [];
        for (const edge of outgoing) {
          const handle = (edge.sourceHandle || edge.label || "").toLowerCase();
          if (handle === "error") skippedEdgeIds.add(edge.id);
        }
      } else if (node.type === "output") {
        const trimmedTpl = (node.data.promptTemplate ?? "").trim();
        let outputValue: unknown;
        if (trimmedTpl) {
          outputValue = interpolateTemplate(trimmedTpl, outputs, params.input);
          nodeInput = { text: outputValue };
        } else if (activeUpstreamIds.length === 1) {
          const single = outputs[activeUpstreamIds[0]];
          outputValue = single ?? defaultUpstreamText;
          nodeInput = typeof outputValue === "string" ? { text: outputValue } : outputValue;
        } else if (
          activeUpstreamIds.length > 1 &&
          activeUpstreamIds.some((id) => {
            const v = outputs[id];
            return v !== null && typeof v === "object";
          })
        ) {
          const merged: Record<string, unknown> = {};
          for (const id of activeUpstreamIds) {
            const label = String(nodeMap.get(id)?.data?.label || id).trim() || id;
            const key = label in merged ? `${label} (${id})` : label;
            merged[key] = outputs[id];
          }
          outputValue = merged;
          nodeInput = merged;
        } else {
          outputValue = defaultUpstreamText;
          nodeInput = { text: defaultUpstreamText };
        }
        params.emit({
          type: "node:start",
          nodeId: node.id,
          nodeType: node.type,
          label: node.data.label || node.type,
        });
        nodeOutput = outputValue;
        finalOutput = nodeOutput;
        hasExplicitOutputNode = true;
      }

      outputs[node.id] = nodeOutput;
      if (node.type !== "output" && !hasExplicitOutputNode) {
        finalOutput = nodeOutput;
      }

      const durationMs = Date.now() - nodeStart;
      await prisma.nodeExecution.update({
        where: { id: nodeLog.id },
        data: {
          status: "COMPLETED",
          input: nodeInput as object,
          output: typeof nodeOutput === "string" ? { text: nodeOutput } : (nodeOutput as object),
          toolCalls: toolCalls ? (toolCalls as object) : undefined,
          tokensUsed,
          durationMs,
          isSimulated,
          completedAt: new Date(),
        },
      });

      params.emit({
        type: "node:complete",
        nodeId: node.id,
        output: nodeOutput,
        durationMs,
        tokensUsed,
        isSimulated,
      });
    } catch (nodeErr) {
      const message = nodeErr instanceof Error ? nodeErr.message : String(nodeErr);
      await prisma.nodeExecution.update({
        where: { id: nodeLog.id },
        data: {
          status: "FAILED",
          input: nodeInput !== undefined ? (nodeInput as object) : undefined,
          output:
            nodeOutput !== undefined
              ? typeof nodeOutput === "string"
                ? { text: nodeOutput }
                : (nodeOutput as object)
              : undefined,
          error: message,
          durationMs: Date.now() - nodeStart,
          completedAt: new Date(),
        },
      });
      params.emit({ type: "node:error", nodeId: node.id, error: message });

      if (node.type === "tool") {
        const outgoing = outgoingEdges.get(node.id) ?? [];
        const errorEdges = outgoing.filter(
          (edge) => (edge.sourceHandle || edge.label || "").toLowerCase() === "error"
        );
        if (errorEdges.length > 0) {
          outputs[node.id] = {
            ...(nodeOutput && typeof nodeOutput === "object"
              ? (nodeOutput as Record<string, unknown>)
              : {}),
            error: message,
          };
          for (const edge of outgoing) {
            const handle = (edge.sourceHandle || edge.label || "").toLowerCase();
            if (handle !== "error") skippedEdgeIds.add(edge.id);
          }
          return;
        }
      }

      throw nodeErr;
    }
  };

  try {
    while (readyQueue.length > 0) {
      if (params.signal?.aborted) {
        throw new Error("Workflow run cancelled");
      }
      const batch = readyQueue.splice(0, MAX_NODE_CONCURRENCY);
      await Promise.all(batch.map((node) => executeSingleNode(node)));

      for (const completed of batch) {
        for (const edge of outgoingEdges.get(completed.id) ?? []) {
          const nextDeg = (inDegree.get(edge.target) ?? 1) - 1;
          inDegree.set(edge.target, nextDeg);
          if (nextDeg === 0) {
            readyQueue.push(nodeMap.get(edge.target)!);
          }
        }
      }
    }

    const runDurationMs = Date.now() - runStartedAt;
    await prisma.workflowRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        output: typeof finalOutput === "string" ? { text: finalOutput } : (finalOutput as object),
        totalTokens,
        durationMs: runDurationMs,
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
    const runDurationMs = Date.now() - runStartedAt;
    await prisma.workflowRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        error: message,
        totalTokens,
        durationMs: runDurationMs,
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
