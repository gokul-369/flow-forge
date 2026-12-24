import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getPlanLimits } from "@/lib/plans";
import { validateWorkflowGraph } from "@/lib/engine/validate-graph";
import { extractWorkflowPrerequisites } from "@/lib/marketplace";
import type { FlowEdge, FlowNode } from "@/lib/types";

const publishSchema = z.object({
  isPublic: z.boolean(),
  templateCategory: z.string().trim().max(60).nullable().optional(),
  templateSummary: z.string().trim().max(500).nullable().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.workflow.findFirst({ where: { id, userId: user.id } });
  if (!existing) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = publishSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { isPublic, templateCategory, templateSummary } = parsed.data;

  if (isPublic) {
    const limits = getPlanLimits(user.plan, user.email);
    if (!limits.canPublishTemplates) {
      return NextResponse.json(
        {
          error: "Publishing templates to the Marketplace requires a Pro plan.",
          code: "PLAN_LIMIT_REACHED",
          upgradeUrl: "/settings?tab=billing",
        },
        { status: 402 }
      );
    }
    const nodes = existing.nodes as unknown as FlowNode[];
    const edges = existing.edges as unknown as FlowEdge[];
    const validation = validateWorkflowGraph(nodes, edges);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const prerequisites = await extractWorkflowPrerequisites(nodes);

    const updated = await prisma.workflow.update({
      where: { id },
      data: {
        isPublic: true,
        publishedAt: existing.publishedAt ?? new Date(),
        ...(templateCategory !== undefined
          ? { templateCategory: templateCategory || "General" }
          : existing.templateCategory
            ? {}
            : { templateCategory: "General" }),
        ...(templateSummary !== undefined ? { templateSummary } : {}),
        prerequisites: prerequisites as object,
      },
      include: { _count: { select: { runs: true } } },
    });

    const { userId: _u, ...rest } = updated;
    return NextResponse.json(rest);
  }

  const updated = await prisma.workflow.update({
    where: { id },
    data: {
      isPublic: false,
    },
    include: { _count: { select: { runs: true } } },
  });

  const { userId: _u, ...rest } = updated;
  return NextResponse.json(rest);
}
