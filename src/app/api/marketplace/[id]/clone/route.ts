import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeToolConfig } from "@/lib/marketplace";
import type { FlowNode } from "@/lib/types";

function allocateUniqueToolName(baseName: string, usedNames: Set<string>): string {
  if (!usedNames.has(baseName)) {
    usedNames.add(baseName);
    return baseName;
  }
  const templateBase = `${baseName} (Template)`;
  if (!usedNames.has(templateBase)) {
    usedNames.add(templateBase);
    return templateBase;
  }
  let counter = 2;
  while (usedNames.has(`${baseName} (Template ${counter})`)) {
    counter += 1;
  }
  const candidate = `${baseName} (Template ${counter})`;
  usedNames.add(candidate);
  return candidate;
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const source = await prisma.workflow.findFirst({
    where: { id, isPublic: true },
  });
  if (!source) {
    return NextResponse.json({ error: "Public template not found" }, { status: 404 });
  }

  const sourceNodes = Array.isArray(source.nodes)
    ? (source.nodes as unknown as FlowNode[])
    : [];

  const referencedAgentIds = Array.from(
    new Set(
      sourceNodes
        .filter((n) => n.type === "agent" && typeof n.data?.agentId === "string" && n.data.agentId)
        .map((n) => n.data.agentId as string)
    )
  );
  const referencedDirectToolIds = Array.from(
    new Set(
      sourceNodes
        .filter((n) => n.type === "tool" && typeof n.data?.toolId === "string" && n.data.toolId)
        .map((n) => n.data.toolId as string)
    )
  );

  const [sourceAgents, sourceDirectTools] = await Promise.all([
    referencedAgentIds.length > 0
      ? prisma.agent.findMany({
          where: { id: { in: referencedAgentIds } },
          include: { tools: { include: { tool: true } } },
        })
      : Promise.resolve([]),
    referencedDirectToolIds.length > 0
      ? prisma.tool.findMany({
          where: { id: { in: referencedDirectToolIds } },
        })
      : Promise.resolve([]),
  ]);

  // Collect all unique source tools (from both direct tool nodes and agent-attached tools)
  const sourceToolMap = new Map<string, (typeof sourceDirectTools)[number]>();
  for (const t of sourceDirectTools) {
    sourceToolMap.set(t.id, t);
  }
  for (const a of sourceAgents) {
    for (const at of a.tools) {
      sourceToolMap.set(at.tool.id, at.tool);
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const userDefaultIntegration = await tx.aiIntegration.findFirst({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      select: { id: true },
    });

    const existingUserTools = await tx.tool.findMany({
      where: { userId: user.id },
    });
    const usedToolNames = new Set(existingUserTools.map((t) => t.name));
    const existingToolByName = new Map(existingUserTools.map((t) => [t.name, t]));

    const toolIdMap = new Map<string, string>();
    const returnedTools: Array<Omit<(typeof existingUserTools)[number], "userId">> = [];

    for (const srcTool of sourceToolMap.values()) {
      if (srcTool.userId === null) {
        // Built-in global tool: reuse directly
        toolIdMap.set(srcTool.id, srcTool.id);
        continue;
      }

      const existingSameName = existingToolByName.get(srcTool.name);
      if (existingSameName && existingSameName.type === srcTool.type) {
        // Reuse cloning user's existing tool with matching name and type
        toolIdMap.set(srcTool.id, existingSameName.id);
        const { userId: _u, ...rest } = existingSameName;
        returnedTools.push(rest);
        continue;
      }

      const uniqueName = allocateUniqueToolName(srcTool.name, usedToolNames);
      const createdTool = await tx.tool.create({
        data: {
          userId: user.id,
          name: uniqueName,
          description: srcTool.description,
          type: srcTool.type,
          parameters: (srcTool.parameters ?? {}) as Prisma.InputJsonValue,
          config: sanitizeToolConfig(srcTool.type, srcTool.config) as Prisma.InputJsonValue,
        },
      });
      toolIdMap.set(srcTool.id, createdTool.id);
      const { userId: _u, ...rest } = createdTool;
      returnedTools.push(rest);
    }

    const agentIdMap = new Map<string, string>();
    const createdAgents = [];

    for (const srcAgent of sourceAgents) {
      const mappedToolIds = Array.from(
        new Set(
          srcAgent.tools
            .map((at) => toolIdMap.get(at.toolId))
            .filter((tid): tid is string => Boolean(tid))
        )
      );

      const newAgent = await tx.agent.create({
        data: {
          userId: user.id,
          name: srcAgent.name,
          description: srcAgent.description,
          integrationId: userDefaultIntegration?.id ?? null,
          model: srcAgent.model,
          systemPrompt: srcAgent.systemPrompt,
          temperature: srcAgent.temperature,
          maxTokens: srcAgent.maxTokens,
          ...(mappedToolIds.length > 0
            ? {
                tools: {
                  create: mappedToolIds.map((toolId) => ({ toolId })),
                },
              }
            : {}),
        },
        include: {
          tools: { include: { tool: true } },
          integration: { select: { id: true, name: true, provider: true } },
          _count: { select: { sandboxRuns: true } },
        },
      });

      agentIdMap.set(srcAgent.id, newAgent.id);
      const { userId: _u, ...rest } = newAgent;
      createdAgents.push(rest);
    }

    const clonedNodes: FlowNode[] = sourceNodes.map((node) => {
      const nextData = { ...node.data };
      if (node.type === "agent" && typeof nextData.agentId === "string") {
        nextData.agentId = agentIdMap.get(nextData.agentId) ?? nextData.agentId;
      }
      if (node.type === "tool" && typeof nextData.toolId === "string") {
        nextData.toolId = toolIdMap.get(nextData.toolId) ?? nextData.toolId;
      }
      return {
        ...node,
        data: nextData,
      };
    });

    const clonedFlow = await tx.workflow.create({
      data: {
        userId: user.id,
        name: source.name,
        description: source.description,
        nodes: clonedNodes as unknown as Prisma.InputJsonValue,
        edges: (source.edges ?? []) as Prisma.InputJsonValue,
        ...(source.viewport !== null
          ? { viewport: source.viewport as Prisma.InputJsonValue }
          : {}),
        isPublic: false,
        cloneCount: 0,
      },
      include: { _count: { select: { runs: true } } },
    });

    await tx.workflow.update({
      where: { id: source.id },
      data: { cloneCount: { increment: 1 } },
    });

    const { userId: _u, ...flowRest } = clonedFlow;
    return {
      flow: flowRest,
      agents: createdAgents,
      tools: returnedTools,
    };
  });

  return NextResponse.json(result, { status: 201 });
}
