import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { maskAgentToolsForClient } from "@/lib/crypto";

const updateAgentSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  integrationId: z.string().nullable().optional(),
  model: z.string().trim().min(1).max(120).optional(),
  systemPrompt: z.string().trim().min(1).max(20000).optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(64).max(32000).optional(),
  toolIds: z.array(z.string()).optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const agent = await prisma.agent.findFirst({
    where: { id, userId: user.id },
    include: {
      tools: { include: { tool: true } },
      integration: { select: { id: true, name: true, provider: true } },
      sandboxRuns: { orderBy: { createdAt: "desc" }, take: 15 },
    },
  });
  if (!agent) {
    return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  }
  return NextResponse.json(maskAgentToolsForClient(agent));
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.agent.findFirst({ where: { id, userId: user.id } });
  if (!existing) {
    return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = updateAgentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { toolIds, integrationId, ...rest } = parsed.data;

  if (integrationId) {
    const ownedInt = await prisma.aiIntegration.findFirst({
      where: { id: integrationId, userId: user.id },
      select: { id: true },
    });
    if (!ownedInt) {
      return NextResponse.json(
        { error: "Selected AI integration was not found or is not owned by you." },
        { status: 400 }
      );
    }
  }

  if (toolIds !== undefined && toolIds.length > 0) {
    const uniqueToolIds = Array.from(new Set(toolIds));
    const ownedTools = await prisma.tool.findMany({
      where: {
        id: { in: uniqueToolIds },
        OR: [{ userId: null }, { userId: user.id }],
      },
      select: { id: true },
    });
    if (ownedTools.length !== uniqueToolIds.length) {
      return NextResponse.json(
        { error: "One or more selected tools were not found or are not accessible." },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (toolIds !== undefined) {
      await tx.agentTool.deleteMany({ where: { agentId: id } });
      const uniqueToolIds = Array.from(new Set(toolIds));
      if (uniqueToolIds.length > 0) {
        await tx.agentTool.createMany({
          data: uniqueToolIds.map((toolId) => ({ agentId: id, toolId })),
        });
      }
    }
    return tx.agent.update({
      where: { id },
      data: {
        ...rest,
        ...(integrationId !== undefined ? { integrationId } : {}),
      },
      include: {
        tools: { include: { tool: true } },
        integration: { select: { id: true, name: true, provider: true } },
      },
    });
  });

  return NextResponse.json(maskAgentToolsForClient(updated));
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deleted = await prisma.agent.deleteMany({ where: { id, userId: user.id } });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
