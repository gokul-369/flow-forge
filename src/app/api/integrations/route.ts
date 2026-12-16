import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { encryptSecret, maskApiKey } from "@/lib/crypto";

const createIntegrationSchema = z.object({
  name: z.string().min(1),
  provider: z.enum(["openai-compatible", "gemini", "anthropic", "mock"]).default("gemini"),
  baseUrl: z.string().min(1),
  apiKey: z.string().default(""),
  defaultModel: z.string().min(1).default("gemini-3.5-flash-lite"),
  isDefault: z.boolean().default(false),
});

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const integrations = await prisma.aiIntegration.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
  return NextResponse.json(
    integrations.map((i) => ({
      ...i,
      apiKeyMasked: maskApiKey(i.apiKey),
      hasKey: Boolean(i.apiKey),
      apiKey: undefined,
    }))
  );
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

  const parsed = createIntegrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.isDefault) {
    await prisma.aiIntegration.updateMany({
      where: { userId: user.id },
      data: { isDefault: false },
    });
  }

  const encryptedKey = parsed.data.apiKey ? encryptSecret(parsed.data.apiKey) : "";
  const created = await prisma.aiIntegration.create({
    data: {
      ...parsed.data,
      apiKey: encryptedKey,
      userId: user.id,
    },
  });
  return NextResponse.json(
    {
      ...created,
      apiKeyMasked: maskApiKey(created.apiKey),
      apiKey: undefined,
      hasKey: Boolean(created.apiKey),
    },
    { status: 201 }
  );
}
