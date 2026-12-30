import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { maskAgentToolsForClient, maskApiKey, maskToolForClient } from "@/lib/crypto";

export async function GET() {
  const [, user] = await Promise.all([ensureSeeded(), getCurrentUser()]);
  if (!user) {
    const res = NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    res.cookies.delete("ff_session");
    return res;
  }

  const wfWhere = { workflow: { userId: user.id } };
  const sbWhere = { agent: { userId: user.id } };

  const [
    agents,
    flows,
    tools,
    integrations,
    workflowRuns,
    sandboxRuns,
    wfStats,
    sbStats,
  ] = await Promise.all([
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
      where: wfWhere,
      select: {
        id: true,
        workflowId: true,
        status: true,
        startedAt: true,
        completedAt: true,
        durationMs: true,
        totalTokens: true,
        workflow: { select: { id: true, name: true } },
      },
      orderBy: { startedAt: "desc" },
      take: 15,
    }),
    prisma.sandboxRun.findMany({
      where: sbWhere,
      include: {
        agent: { select: { id: true, name: true, model: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.workflowRun.groupBy({
      by: ["status"],
      where: wfWhere,
      _count: { _all: true },
      _sum: { durationMs: true, totalTokens: true },
    }),
    prisma.sandboxRun.groupBy({
      by: ["status"],
      where: sbWhere,
      _count: { _all: true },
      _sum: { durationMs: true, tokensUsed: true },
    }),
  ]);

  let totalRuns = 0;
  let successCount = 0;
  let totalDuration = 0;
  let totalTokens = 0;

  for (const row of wfStats) {
    totalRuns += row._count._all;
    if (row.status === "COMPLETED") successCount += row._count._all;
    totalDuration += row._sum.durationMs ?? 0;
    totalTokens += row._sum.totalTokens ?? 0;
  }
  for (const row of sbStats) {
    totalRuns += row._count._all;
    if (row.status === "COMPLETED") successCount += row._count._all;
    totalDuration += row._sum.durationMs ?? 0;
    totalTokens += row._sum.tokensUsed ?? 0;
  }

  const successRate = totalRuns > 0 ? Math.round((successCount / totalRuns) * 100) : 100;
  const avgLatencyMs = totalRuns > 0 ? Math.round(totalDuration / totalRuns) : 0;

  return NextResponse.json({
    user: {
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl ?? null,
      authProvider: user.authProvider,
      isAdmin: isAdminEmail(user.email),
      plan: user.plan,
      planInterval: user.planInterval,
      subscriptionStatus: user.subscriptionStatus,
      paymentProvider: user.paymentProvider,
      planCurrentPeriodEnd: user.planCurrentPeriodEnd
        ? user.planCurrentPeriodEnd.toISOString()
        : null,
    },
    agents: agents.map(({ userId: _u, ...rest }) => maskAgentToolsForClient(rest)),
    flows: flows.map(({ userId: _u, ...rest }) => rest),
    tools: tools.map(({ userId: _u, ...rest }) => maskToolForClient(rest)),
    integrations: integrations.map(({ userId: _u, apiKey, ...rest }) => ({
      ...rest,
      apiKeyMasked: maskApiKey(apiKey),
      hasKey: Boolean(apiKey),
    })),
    workflowRuns,
    sandboxRuns,
    metrics: { totalRuns, successRate, avgLatencyMs, totalTokens },
  });
}
