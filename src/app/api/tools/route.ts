import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { encryptToolConfig, maskToolForClient } from "@/lib/crypto";

const createToolSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-zA-Z0-9_]+$/, "Tool name must be alphanumeric/underscores"),
  description: z.string().trim().min(1).max(2000),
  type: z.enum(["BUILTIN", "HTTP_WEBHOOK", "MCP_SERVER"]).default("HTTP_WEBHOOK"),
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
  return NextResponse.json(tools.map(maskToolForClient));
}

export async function POST(req: Request) {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
  const parsed = createToolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const created = await prisma.tool.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        description: parsed.data.description,
        type: parsed.data.type,
        parameters: parsed.data.parameters as object,
        config: encryptToolConfig(parsed.data.config) as object,
      },
    });
    return NextResponse.json(maskToolForClient(created), { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: "A tool with this name already exists." },
        { status: 409 }
      );
    }
    throw err;
  }
}
