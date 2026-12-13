import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, setSessionCookie, verifyPasswordResetToken } from "@/lib/auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const resetToken = String(body.resetToken ?? "").trim();
  const code = String(body.code ?? "").trim();
  const newPassword = String(body.newPassword ?? "");

  if (!resetToken || !code || !newPassword) {
    return NextResponse.json(
      { error: "Reset code and new password are required." },
      { status: 400 }
    );
  }

  if (newPassword.length < 8) {
    return NextResponse.json(
      { error: "New password must be at least 8 characters long." },
      { status: 400 }
    );
  }

  const verified = await verifyPasswordResetToken(resetToken, code);
  if (!verified) {
    return NextResponse.json(
      { error: "Invalid or expired reset code." },
      { status: 400 }
    );
  }

  const user = await prisma.user.update({
    where: { id: verified.userId },
    data: { passwordHash: hashPassword(newPassword) },
    select: { id: true, email: true, name: true, avatarUrl: true },
  });

  await setSessionCookie({ id: user.id, email: user.email, name: user.name });

  return NextResponse.json({
    ok: true,
    user: { email: user.email, name: user.name, avatarUrl: user.avatarUrl },
  });
}
