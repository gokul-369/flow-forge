import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { encryptSecret, maskApiKey } from "@/lib/crypto";

const patchIntegrationSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  isDefault: z.boolean().optional(),
  baseUrl: z.string().trim().min(1).max(500).optional(),
  defaultModel: z.string().trim().min(1).max(120).optional(),
  apiKey: z.string().max(1000).optional(),
});

function isValidIntegrationBaseUrl(rawUrl: string, provider: string): boolean {
  if (provider === "mock" && rawUrl === "mock://local") return true;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deleted = await prisma.aiIntegration.deleteMany({ where: { id, userId: user.id } });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Integration not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.aiIntegration.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Integration not found" }, { status: 404 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = patchIntegrationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const body = parsed.data;
  if (body.baseUrl !== undefined && !isValidIntegrationBaseUrl(body.baseUrl, existing.provider)) {
    return NextResponse.json(
      { error: "Invalid baseUrl: must be a valid http:// or https:// URL" },
      { status: 400 }
    );
  }
  if (body.isDefault) {
    await prisma.aiIntegration.updateMany({
      where: { userId: user.id },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.aiIntegration.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.isDefault !== undefined ? { isDefault: body.isDefault } : {}),
      ...(body.baseUrl !== undefined ? { baseUrl: body.baseUrl } : {}),
      ...(body.defaultModel !== undefined ? { defaultModel: body.defaultModel } : {}),
      ...(body.apiKey !== undefined
        ? { apiKey: body.apiKey ? encryptSecret(body.apiKey) : "" }
        : {}),
    },
  });
  return NextResponse.json({
    ...updated,
    apiKeyMasked: maskApiKey(updated.apiKey),
    hasKey: Boolean(updated.apiKey),
    apiKey: undefined,
  });
}
