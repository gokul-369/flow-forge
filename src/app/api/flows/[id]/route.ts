import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import {
  flowEdgeSchema,
  flowNodeSchema,
  validateWorkflowGraph,
} from "@/lib/engine/validate-graph";
import { extractWorkflowPrerequisites } from "@/lib/marketplace";
import type { FlowEdge, FlowNode } from "@/lib/types";

const patchFlowSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  nodes: z.array(flowNodeSchema).optional(),
  edges: z.array(flowEdgeSchema).optional(),
  viewport: z.record(z.string(), z.unknown()).nullable().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const flow = await prisma.workflow.findFirst({
    where: { id, userId: user.id },
    include: {
      runs: {
        orderBy: { startedAt: "desc" },
        take: 10,
        include: { nodeLogs: true },
      },
    },
  });
  if (!flow) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }
  return NextResponse.json(flow);
}

export async function PATCH(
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

  const parsed = patchFlowSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const body = parsed.data;
  let recomputedPrerequisites: object | undefined;
  if (body.nodes !== undefined || body.edges !== undefined) {
    const nextNodes = (body.nodes ?? existing.nodes) as unknown as FlowNode[];
    const nextEdges = (body.edges ?? existing.edges) as unknown as FlowEdge[];
    const validation = validateWorkflowGraph(nextNodes, nextEdges);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    if (existing.isPublic && body.nodes !== undefined) {
      recomputedPrerequisites = (await extractWorkflowPrerequisites(nextNodes)) as object;
    }
  }

  const updated = await prisma.workflow.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.nodes !== undefined ? { nodes: body.nodes as object } : {}),
      ...(body.edges !== undefined ? { edges: body.edges as object } : {}),
      ...(body.viewport !== undefined ? { viewport: body.viewport as object } : {}),
      ...(recomputedPrerequisites !== undefined ? { prerequisites: recomputedPrerequisites } : {}),
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deleted = await prisma.workflow.deleteMany({ where: { id, userId: user.id } });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
