import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";

const createFlowSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  nodes: z.array(z.unknown()).default([
    {
      id: "trigger-1",
      type: "trigger",
      position: { x: 80, y: 180 },
      data: { label: "Trigger Input", description: "Start of workflow" },
    },
    {
      id: "output-1",
      type: "output",
      position: { x: 520, y: 180 },
      data: { label: "Final Output", promptTemplate: "{{trigger-1.output}}" },
    },
  ]),
  edges: z.array(z.unknown()).default([]),
});

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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

  const body = await req.json();
  const parsed = createFlowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const created = await prisma.workflow.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      nodes: parsed.data.nodes as object,
      edges: parsed.data.edges as object,
    },
  });
  return NextResponse.json(created, { status: 201 });
}
