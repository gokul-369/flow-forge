import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { getPlanLimits } from "@/lib/plans";

const createAgentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  integrationId: z.string().nullable().optional(),
  model: z.string().trim().min(1).max(120).default("gpt-4o-mini"),
  systemPrompt: z.string().trim().min(1).max(20000),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().min(64).max(32000).default(2048),
  toolIds: z.array(z.string()).default([]),
});

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limits = getPlanLimits(user.plan, user.email);
  if (Number.isFinite(limits.maxAgents)) {
    const count = await prisma.agent.count({ where: { userId: user.id } });
    if (count >= limits.maxAgents) {
      return NextResponse.json(
        {
          error: `Free plan allows up to ${limits.maxAgents} AI agents. Upgrade to Pro for unlimited agents.`,
          code: "PLAN_LIMIT_REACHED",
          upgradeUrl: "/settings?tab=billing",
        },
        { status: 402 }
      );
    }
  }

  const agents = await prisma.agent.findMany({
    where: { userId: user.id },
    include: {
      tools: { include: { tool: true } },
      integration: { select: { id: true, name: true, provider: true } },
      _count: { select: { sandboxRuns: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(agents);
}

export async function POST(req: Request) {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limits = getPlanLimits(user.plan, user.email);
  if (Number.isFinite(limits.maxAgents)) {
    const count = await prisma.agent.count({ where: { userId: user.id } });
    if (count >= limits.maxAgents) {
      return NextResponse.json(
        {
          error: `Free plan allows up to ${limits.maxAgents} AI agents. Upgrade to Pro for unlimited agents.`,
          code: "PLAN_LIMIT_REACHED",
          upgradeUrl: "/settings?tab=billing",
        },
        { status: 402 }
      );
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = createAgentSchema.safeParse(body);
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

  if (toolIds.length > 0) {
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

  const created = await prisma.agent.create({
    data: {
      ...rest,
      integrationId: integrationId ?? null,
      userId: user.id,
      tools:
        toolIds.length > 0
          ? { create: Array.from(new Set(toolIds)).map((toolId) => ({ toolId })) }
          : undefined,
    },
    include: {
      tools: { include: { tool: true } },
      integration: { select: { id: true, name: true, provider: true } },
    },
  });

  return NextResponse.json(created, { status: 201 });
}
