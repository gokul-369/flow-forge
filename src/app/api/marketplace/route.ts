import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import type { FlowNode } from "@/lib/types";
import type { MarketplacePrerequisites } from "@/lib/marketplace";

export async function GET(req: Request) {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const category = url.searchParams.get("category")?.trim() ?? "";
  const rawLimit = Number(url.searchParams.get("limit") ?? 12);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50) : 12;
  const offset = Number.isFinite(rawOffset) ? Math.max(Math.trunc(rawOffset), 0) : 0;

  const where = {
    isPublic: true,
    ...(category && category.toLowerCase() !== "all"
      ? { templateCategory: { equals: category, mode: "insensitive" as const } }
      : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
            { templateSummary: { contains: q, mode: "insensitive" as const } },
            { user: { name: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const [workflows, total] = await Promise.all([
    prisma.workflow.findMany({
      where,
      select: {
        id: true,
        name: true,
        description: true,
        templateCategory: true,
        templateSummary: true,
        prerequisites: true,
        cloneCount: true,
        publishedAt: true,
        nodes: true,
        user: {
          select: {
            name: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: [{ cloneCount: "desc" }, { publishedAt: "desc" }],
      skip: offset,
      take: limit + 1,
    }),
    prisma.workflow.count({ where }),
  ]);

  const hasMore = workflows.length > limit;
  const sliced = hasMore ? workflows.slice(0, limit) : workflows;

  const templates = sliced.map((wf) => {
    const nodes = Array.isArray(wf.nodes) ? (wf.nodes as unknown as FlowNode[]) : [];
    return {
      id: wf.id,
      name: wf.name,
      description: wf.description,
      templateCategory: wf.templateCategory,
      templateSummary: wf.templateSummary,
      prerequisites: (wf.prerequisites as MarketplacePrerequisites | null) ?? null,
      cloneCount: wf.cloneCount,
      publishedAt: wf.publishedAt ? wf.publishedAt.toISOString() : null,
      nodeCount: nodes.length,
      nodeTypes: nodes.map((n) => n.type),
      author: {
        name: wf.user?.name ?? "FlowForge Community",
        avatarUrl: wf.user?.avatarUrl ?? null,
      },
    };
  });

  return NextResponse.json({
    templates,
    pagination: {
      total,
      limit,
      offset,
      hasMore,
    },
  });
}
