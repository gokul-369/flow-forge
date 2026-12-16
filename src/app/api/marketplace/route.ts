import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { FlowNode } from "@/lib/types";
import type { MarketplacePrerequisites } from "@/lib/marketplace";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const category = url.searchParams.get("category")?.trim() ?? "";

  const workflows = await prisma.workflow.findMany({
    where: {
      isPublic: true,
      ...(category && category.toLowerCase() !== "all"
        ? { templateCategory: { equals: category, mode: "insensitive" } }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
              { templateSummary: { contains: q, mode: "insensitive" } },
              { user: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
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
  });

  const templates = workflows.map((wf) => {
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

  return NextResponse.json({ templates });
}
