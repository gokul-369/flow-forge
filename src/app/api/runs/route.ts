import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const workflowId = searchParams.get("workflowId");

  const [workflowRuns, sandboxRuns] = await Promise.all([
    prisma.workflowRun.findMany({
      where: {
        workflow: { userId: user.id },
        ...(workflowId ? { workflowId } : {}),
      },
      include: {
        workflow: { select: { id: true, name: true } },
        nodeLogs: { orderBy: { startedAt: "asc" } },
      },
      orderBy: { startedAt: "desc" },
      take: 30,
    }),
    prisma.sandboxRun.findMany({
      where: { agent: { userId: user.id } },
      include: {
        agent: { select: { id: true, name: true, model: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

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
    metrics: {
      totalRuns,
      successRate,
      avgLatencyMs,
      totalTokens,
    },
  });
}
