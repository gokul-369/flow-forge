import { prisma } from "@/lib/db";
import type { FlowNode } from "@/lib/types";

export type MarketplacePrerequisites = {
  models: string[];
  tools: { name: string; type: string }[];
  webhooks: string[];
};

const SENSITIVE_KEY_PATTERN =
  /^(authorization|x-api-key|api[-_]?key|token|secret|bearer|cookie|password|credential)$/i;

function extractSafeWebhookHost(config: unknown, fallbackName: string): string {
  if (config && typeof config === "object" && !Array.isArray(config)) {
    const rawUrl = (config as Record<string, unknown>).url;
    if (typeof rawUrl === "string" && rawUrl.trim()) {
      try {
        const parsed = new URL(rawUrl.trim());
        return parsed.origin;
      } catch {
        // Invalid or templated URL; fall back to tool name without exposing raw URL
      }
    }
  }
  return fallbackName;
}

function inferProviderLabel(integrationProvider?: string | null, model?: string | null): string {
  const p = (integrationProvider || "").toLowerCase();
  const m = (model || "").toLowerCase();
  if (p === "gemini" || m.includes("gemini")) return "Gemini";
  if (p === "anthropic" || m.includes("claude")) return "Anthropic";
  if (p === "mock" || m.includes("simulator") || m.includes("mock")) return "FlowForge Simulator";
  if (p === "openai-compatible" || p === "openai" || /^(gpt|o1|o3|o4)/.test(m)) return "OpenAI";
  return integrationProvider || "AI Provider";
}

/**
 * Extracts sanitized provider, tool, and webhook prerequisites from a workflow's nodes.
 */
export async function extractWorkflowPrerequisites(
  nodes: FlowNode[]
): Promise<MarketplacePrerequisites> {
  const agentIds = new Set<string>();
  const directToolIds = new Set<string>();

  for (const node of nodes) {
    if (node.type === "agent" && typeof node.data?.agentId === "string" && node.data.agentId) {
      agentIds.add(node.data.agentId);
    } else if (node.type === "tool" && typeof node.data?.toolId === "string" && node.data.toolId) {
      directToolIds.add(node.data.toolId);
    }
  }

  const [agents, directTools] = await Promise.all([
    agentIds.size > 0
      ? prisma.agent.findMany({
          where: { id: { in: Array.from(agentIds) } },
          select: {
            model: true,
            integration: { select: { provider: true } },
            tools: {
              select: {
                tool: {
                  select: { id: true, name: true, type: true, config: true },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
    directToolIds.size > 0
      ? prisma.tool.findMany({
          where: { id: { in: Array.from(directToolIds) } },
          select: { id: true, name: true, type: true, config: true },
        })
      : Promise.resolve([]),
  ]);

  const modelSet = new Set<string>();
  const toolMap = new Map<string, { name: string; type: string }>();
  const webhookSet = new Set<string>();

  const recordTool = (t: { id: string; name: string; type: string; config: unknown }) => {
    if (!toolMap.has(t.name)) {
      toolMap.set(t.name, { name: t.name, type: t.type });
    }
    if (t.type === "HTTP_WEBHOOK") {
      webhookSet.add(extractSafeWebhookHost(t.config, t.name));
    }
  };

  for (const agent of agents) {
    modelSet.add(inferProviderLabel(agent.integration?.provider, agent.model));
    for (const at of agent.tools) {
      recordTool(at.tool);
    }
  }

  for (const tool of directTools) {
    recordTool(tool);
  }

  return {
    models: Array.from(modelSet),
    tools: Array.from(toolMap.values()),
    webhooks: Array.from(webhookSet),
  };
}

/**
 * Redacts sensitive header/credential values from a cloned tool's config
 * so the template author's secrets are never copied to another user's workspace.
 */
export function sanitizeToolConfig(type: string, config: unknown): Record<string, unknown> {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return {};
  }

  const cloned: Record<string, unknown> = { ...(config as Record<string, unknown>) };

  for (const key of Object.keys(cloned)) {
    if (SENSITIVE_KEY_PATTERN.test(key) && typeof cloned[key] === "string" && cloned[key]) {
      cloned[key] = "<REPLACE_WITH_YOUR_KEY>";
    }
  }

  if (type === "HTTP_WEBHOOK" && cloned.headers && typeof cloned.headers === "object" && !Array.isArray(cloned.headers)) {
    const sanitizedHeaders: Record<string, unknown> = {};
    for (const [headerKey, headerVal] of Object.entries(cloned.headers as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(headerKey) && headerVal) {
        sanitizedHeaders[headerKey] = "<REPLACE_WITH_YOUR_KEY>";
      } else {
        sanitizedHeaders[headerKey] = headerVal;
      }
    }
    cloned.headers = sanitizedHeaders;
  }

  return cloned;
}
