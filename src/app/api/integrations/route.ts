import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { encryptSecret, maskApiKey } from "@/lib/crypto";

const createIntegrationSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    provider: z.enum(["openai-compatible", "gemini", "anthropic", "mock"]).default("gemini"),
    baseUrl: z.string().trim().min(1).max(500),
    apiKey: z.string().max(1000).default(""),
    defaultModel: z.string().trim().min(1).max(120).default("gemini-3.5-flash-lite"),
    isDefault: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.provider === "mock" && data.baseUrl === "mock://local") return;
    try {
      const parsed = new URL(data.baseUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["baseUrl"],
          message: "baseUrl must use http:// or https://",
        });
      }
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["baseUrl"],
        message: "baseUrl must be a valid URL",
      });
    }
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
