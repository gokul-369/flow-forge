import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";

const createAgentSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  integrationId: z.string().nullable().optional(),
  model: z.string().min(1).default("gpt-4o-mini"),
  systemPrompt: z.string().min(1),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().min(64).max(32000).default(2048),
  toolIds: z.array(z.string()).default([]),
});

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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

  const body = await req.json();
  const parsed = createAgentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { toolIds, ...rest } = parsed.data;
  const created = await prisma.agent.create({
    data: {
      ...rest,
      userId: user.id,
      tools:
        toolIds.length > 0
          ? { create: toolIds.map((toolId) => ({ toolId })) }
          : undefined,
    },
    include: {
      tools: { include: { tool: true } },
      integration: { select: { id: true, name: true, provider: true } },
    },
  });

  return NextResponse.json(created, { status: 201 });
}
