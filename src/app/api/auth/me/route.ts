import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, setSessionCookie } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { isAdminEmail } from "@/lib/admin";

function isSafeAvatarUrl(val: string): boolean {
  if (val === "") return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=\s]+$/i.test(val)) {
    return true;
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  avatarUrl: z
    .string()
    .max(400000)
    .refine(isSafeAvatarUrl, "Avatar URL must be an http(s) URL or raster image data URI")
    .nullable()
    .optional(),
});

export async function GET() {
  await ensureSeeded();
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ user: null });
  }
  return NextResponse.json({
    user: {
      email: session.email,
      name: session.name,
      avatarUrl: session.avatarUrl,
      authProvider: session.authProvider,
      isAdmin: isAdminEmail(session.email),
      plan: session.plan,
      planInterval: session.planInterval,
      subscriptionStatus: session.subscriptionStatus,
      paymentProvider: session.paymentProvider,
      planCurrentPeriodEnd: session.planCurrentPeriodEnd
        ? session.planCurrentPeriodEnd.toISOString()
        : null,
    },
  });
}

export async function PATCH(req: Request) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile fields" }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: session.id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.avatarUrl !== undefined ? { avatarUrl: parsed.data.avatarUrl } : {}),
    },
    select: { id: true, email: true, name: true, avatarUrl: true, authProvider: true },
  });

  await setSessionCookie({ id: updated.id, email: updated.email, name: updated.name });

  return NextResponse.json({
    user: {
      email: updated.email,
      name: updated.name,
      avatarUrl: updated.avatarUrl,
      authProvider: updated.authProvider,
    },
  });
}
