import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [agents, flows, tools, integrations] = await Promise.all([
    prisma.agent.findMany({
      where: { userId: user.id },
      include: {
        tools: { include: { tool: true } },
        integration: { select: { id: true, name: true, provider: true } },
        _count: { select: { sandboxRuns: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.workflow.findMany({
      where: { userId: user.id },
      include: { _count: { select: { runs: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.tool.findMany({
      where: { OR: [{ userId: null }, { userId: user.id }] },
      orderBy: { createdAt: "asc" },
    }),
    prisma.aiIntegration.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
  ]);

  return NextResponse.json({
    user: { email: user.email, name: user.name },
    agents: agents.map(({ userId: _u, ...rest }) => rest),
    flows: flows.map(({ userId: _u, ...rest }) => rest),
    tools: tools.map(({ userId: _u, ...rest }) => rest),
    integrations: integrations.map(({ userId: _u, apiKey, ...rest }) => ({
      ...rest,
      apiKeyMasked: apiKey ? `${apiKey.slice(0, 4)}••••${apiKey.slice(-3)}` : "",
      hasKey: Boolean(apiKey),
    })),
  });
}
