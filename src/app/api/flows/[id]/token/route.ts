import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await prisma.workflow.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }

  const apiToken = `ff_flow_${crypto.randomBytes(16).toString("hex")}`;
  const updated = await prisma.workflow.update({
    where: { id },
    data: { apiToken },
    include: { _count: { select: { runs: true } } },
  });

  const { userId: _u, ...rest } = updated;
  void _u;
  return NextResponse.json(rest);
}
