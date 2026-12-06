import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  await prisma.aiIntegration.deleteMany({ where: { id, userId: user.id } });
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

  const body = await req.json();
  if (body.isDefault) {
    await prisma.aiIntegration.updateMany({
      where: { userId: user.id },
      data: { isDefault: false },
    });
  }
  const updated = await prisma.aiIntegration.update({
    where: { id },
    data: {
      ...(typeof body.name === "string" ? { name: body.name } : {}),
      ...(typeof body.isDefault === "boolean" ? { isDefault: body.isDefault } : {}),
    },
  });
  return NextResponse.json({ ...updated, apiKey: undefined });
}
