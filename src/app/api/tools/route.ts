import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";

const createToolSchema = z.object({
  name: z
    .string()
    .min(1)
    .regex(/^[a-zA-Z0-9_]+$/, "Tool name must be alphanumeric/underscores"),
  description: z.string().min(1),
  type: z.enum(["BUILTIN", "HTTP_WEBHOOK"]).default("HTTP_WEBHOOK"),
  parameters: z.record(z.string(), z.unknown()).default({
    type: "object",
    properties: {},
  }),
  config: z.record(z.string(), z.unknown()).default({}),
});

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tools = await prisma.tool.findMany({
    where: { OR: [{ userId: null }, { userId: user.id }] },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(tools);
}

export async function POST(req: Request) {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createToolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const created = await prisma.tool.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      type: parsed.data.type,
      parameters: parsed.data.parameters as object,
      config: parsed.data.config as object,
    },
  });
  return NextResponse.json(created, { status: 201 });
}
