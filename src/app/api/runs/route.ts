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

  const wfWhere = {
    workflow: { userId: user.id },
    ...(workflowId ? { workflowId } : {}),
  };
  const sbWhere = { agent: { userId: user.id } };

  const fetchWf = type === "all" || type === "workflows";
  const fetchSb = type === "all" || type === "sandbox";

  const [wfRaw, sbRaw, wfTotal, sbTotal] = await Promise.all([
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
  ]);

  const wfHasMore = wfRaw.length > limit;
  const sbHasMore = sbRaw.length > limit;
  const workflowRuns = wfHasMore ? wfRaw.slice(0, limit) : wfRaw;
  const sandboxRuns = sbHasMore ? sbRaw.slice(0, limit) : sbRaw;

  const allCompleted = [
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

  const totalRuns = allCompleted.length;
  const successCount = allCompleted.filter((r) => r.status === "COMPLETED").length;
  const successRate = totalRuns > 0 ? Math.round((successCount / totalRuns) * 100) : 100;
  const totalDuration = allCompleted.reduce((acc, r) => acc + r.durationMs, 0);
  const avgLatencyMs = totalRuns > 0 ? Math.round(totalDuration / totalRuns) : 0;
  const totalTokens = allCompleted.reduce((acc, r) => acc + r.tokens, 0);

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
