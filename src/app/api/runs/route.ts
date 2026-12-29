import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const workflowId = searchParams.get("workflowId");
  const type = searchParams.get("type") ?? "all";
  const rawLimit = Number(searchParams.get("limit") ?? "15");
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50) : 15;
  const rawWfOffset = Number(searchParams.get("wfOffset") ?? "0");
  const wfOffset = Number.isFinite(rawWfOffset) ? Math.max(Math.trunc(rawWfOffset), 0) : 0;
  const rawSbOffset = Number(searchParams.get("sbOffset") ?? "0");
  const sbOffset = Number.isFinite(rawSbOffset) ? Math.max(Math.trunc(rawSbOffset), 0) : 0;

  const retentionCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  await Promise.all([
    prisma.workflowRun.deleteMany({
      where: {
        workflow: { userId: user.id },
        startedAt: { lt: retentionCutoff },
      },
    }),
    prisma.sandboxRun.deleteMany({
      where: {
        agent: { userId: user.id },
        createdAt: { lt: retentionCutoff },
      },
    }),
  ]);

  const wfWhere = {
    workflow: { userId: user.id },
    ...(workflowId ? { workflowId } : {}),
  };
  const sbWhere = { agent: { userId: user.id } };

  const fetchWf = type === "all" || type === "workflows";
  const fetchSb = type === "all" || type === "sandbox";

  const [wfRaw, sbRaw, wfTotal, sbTotal, wfCompletedCount, sbCompletedCount, wfAgg, sbAgg] =
    await Promise.all([
      fetchWf
        ? prisma.workflowRun.findMany({
            where: wfWhere,
            include: {
              workflow: { select: { id: true, name: true } },
              nodeLogs: { orderBy: { startedAt: "asc" } },
            },
            orderBy: { startedAt: "desc" },
            skip: wfOffset,
            take: limit + 1,
          })
        : Promise.resolve([]),
      fetchSb
        ? prisma.sandboxRun.findMany({
            where: sbWhere,
            include: {
              agent: { select: { id: true, name: true, model: true } },
            },
            orderBy: { createdAt: "desc" },
            skip: sbOffset,
            take: limit + 1,
          })
        : Promise.resolve([]),
      prisma.workflowRun.count({ where: wfWhere }),
      prisma.sandboxRun.count({ where: sbWhere }),
      prisma.workflowRun.count({ where: { ...wfWhere, status: "COMPLETED" } }),
      prisma.sandboxRun.count({ where: { ...sbWhere, status: "COMPLETED" } }),
      prisma.workflowRun.aggregate({
        where: wfWhere,
        _sum: { durationMs: true, totalTokens: true },
      }),
      prisma.sandboxRun.aggregate({
        where: sbWhere,
        _sum: { durationMs: true, tokensUsed: true },
      }),
    ]);

  const wfHasMore = wfRaw.length > limit;
  const sbHasMore = sbRaw.length > limit;
  const workflowRuns = wfHasMore ? wfRaw.slice(0, limit) : wfRaw;
  const sandboxRuns = sbHasMore ? sbRaw.slice(0, limit) : sbRaw;

  const totalRuns = wfTotal + sbTotal;
  const successCount = wfCompletedCount + sbCompletedCount;
  const successRate = totalRuns > 0 ? Math.round((successCount / totalRuns) * 100) : 100;
  const totalDuration = (wfAgg._sum.durationMs ?? 0) + (sbAgg._sum.durationMs ?? 0);
  const avgLatencyMs = totalRuns > 0 ? Math.round(totalDuration / totalRuns) : 0;
  const totalTokens = (wfAgg._sum.totalTokens ?? 0) + (sbAgg._sum.tokensUsed ?? 0);

  return NextResponse.json({
    workflowRuns,
    sandboxRuns,
    pagination: {
      limit,
      wfOffset,
      sbOffset,
      wfHasMore,
      sbHasMore,
      wfTotal,
      sbTotal,
    },
    metrics: {
      totalRuns,
      successRate,
      avgLatencyMs,
      totalTokens,
    },
  });
}
