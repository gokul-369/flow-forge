import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { getPlanLimits } from "@/lib/plans";
import {
  flowEdgeSchema,
  flowNodeSchema,
  validateWorkflowGraph,
} from "@/lib/engine/validate-graph";
import type { FlowEdge, FlowNode } from "@/lib/types";

const createFlowSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  nodes: z.array(flowNodeSchema).default([
    {
      id: "trigger-1",
      type: "trigger" as const,
      position: { x: 80, y: 180 },
      data: { label: "Trigger Input", description: "Start of workflow" },
    },
    {
      id: "output-1",
      type: "output" as const,
      position: { x: 520, y: 180 },
      data: { label: "Final Output", promptTemplate: "{{trigger-1.output}}" },
    },
  ]),
  edges: z.array(flowEdgeSchema).default([]),
});

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limits = getPlanLimits(user.plan, user.email);
  if (Number.isFinite(limits.maxFlows)) {
    const count = await prisma.workflow.count({ where: { userId: user.id } });
    if (count >= limits.maxFlows) {
      return NextResponse.json(
        {
          error: `Free plan allows up to ${limits.maxFlows} visual workflows. Upgrade to Pro for unlimited workflows.`,
          code: "PLAN_LIMIT_REACHED",
          upgradeUrl: "/settings?tab=billing",
        },
        { status: 402 }
      );
    }
  }

  const flows = await prisma.workflow.findMany({
    where: { userId: user.id },
    include: {
      _count: { select: { runs: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(flows);
}

export async function POST(req: Request) {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limits = getPlanLimits(user.plan, user.email);
  if (Number.isFinite(limits.maxFlows)) {
    const count = await prisma.workflow.count({ where: { userId: user.id } });
    if (count >= limits.maxFlows) {
      return NextResponse.json(
        {
          error: `Free plan allows up to ${limits.maxFlows} visual workflows. Upgrade to Pro for unlimited workflows.`,
          code: "PLAN_LIMIT_REACHED",
          upgradeUrl: "/settings?tab=billing",
        },
        { status: 402 }
      );
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
  const parsed = createFlowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const validation = validateWorkflowGraph(
    parsed.data.nodes as unknown as FlowNode[],
    parsed.data.edges as unknown as FlowEdge[]
  );
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const created = await prisma.workflow.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      apiToken: `ff_flow_${crypto.randomBytes(16).toString("hex")}`,
      nodes: parsed.data.nodes as object,
      edges: parsed.data.edges as object,
    },
  });
  return NextResponse.json(created, { status: 201 });
}
