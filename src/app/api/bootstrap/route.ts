import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const [, user] = await Promise.all([ensureSeeded(), getCurrentUser()]);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [agents, flows, tools, integrations, workflowRuns, sandboxRuns, dbUser] =
    await Promise.all([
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
      prisma.workflowRun.findMany({
        where: { workflow: { userId: user.id } },
        include: {
          workflow: { select: { id: true, name: true } },
          nodeLogs: { orderBy: { startedAt: "asc" } },
        },
        orderBy: { startedAt: "desc" },
        take: 15,
      }),
      prisma.sandboxRun.findMany({
        where: { agent: { userId: user.id } },
        include: {
          agent: { select: { id: true, name: true, model: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true, name: true, avatarUrl: true },
      }),
    ]);

  const combinedStats = [
    ...workflowRuns.map((r) => ({
      status: r.status,
      durationMs:
        r.completedAt && r.startedAt
          ? r.completedAt.getTime() - r.startedAt.getTime()
          : r.nodeLogs.reduce((acc, n) => acc + (n.durationMs ?? 0), 0),
      tokens: r.nodeLogs.reduce((acc, n) => acc + (n.tokensUsed ?? 0), 0),
    })),
    ...sandboxRuns.map((s) => ({
      status: s.status,
      durationMs: s.durationMs ?? 0,
      tokens: s.tokensUsed ?? 0,
    })),
  ];

  const totalRuns = combinedStats.length;
  const successCount = combinedStats.filter((r) => r.status === "COMPLETED").length;
  const successRate = totalRuns > 0 ? Math.round((successCount / totalRuns) * 100) : 100;
  const avgLatencyMs =
    totalRuns > 0
      ? Math.round(
          combinedStats.reduce((acc, r) => acc + r.durationMs, 0) / totalRuns
        )
      : 0;
  const totalTokens = combinedStats.reduce((acc, r) => acc + r.tokens, 0);

  return NextResponse.json({
    user: dbUser ?? { email: user.email, name: user.name, avatarUrl: null },
    agents: agents.map(({ userId: _u, ...rest }) => rest),
    flows: flows.map(({ userId: _u, ...rest }) => rest),
    tools: tools.map(({ userId: _u, ...rest }) => rest),
    integrations: integrations.map(({ userId: _u, apiKey, ...rest }) => ({
      ...rest,
      apiKeyMasked: apiKey ? `${apiKey.slice(0, 4)}••••${apiKey.slice(-3)}` : "",
      hasKey: Boolean(apiKey),
    })),
    workflowRuns,
    sandboxRuns,
    metrics: { totalRuns, successRate, avgLatencyMs, totalTokens },
  });
}
