import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { signPasswordResetToken } from "@/lib/auth";
import { escapeHtml } from "@/lib/email";

const GENERIC_RESET_MESSAGE =
  "If an account exists for that email, a 6-digit reset code has been issued.";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    // Issue an indistinguishable opaque token with an unmatchable nonce hash
    // so callers cannot enumerate whether an email address is registered.
    const dummyToken = await signPasswordResetToken({
      id: "nonexistent",
      email,
      code: crypto.randomBytes(16).toString("hex"),
    });
    return NextResponse.json({
      ok: true,
      resetToken: dummyToken,
      message: GENERIC_RESET_MESSAGE,
    });
  }

  const code = String(crypto.randomInt(100000, 999999));
  const resetToken = await signPasswordResetToken({
    id: user.id,
    email: user.email,
    code,
  });

  // Optional Resend email delivery if RESEND_API_KEY is configured
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || "FlowForge <onboarding@resend.dev>";

  if (resendKey) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [user.email],
          subject: "FlowForge Password Reset Code",
          html: `<p>Hi ${escapeHtml(user.name)},</p><p>Your FlowForge password reset code is <strong>${code}</strong>. It expires in 15 minutes.</p>`,
        }),
      });
      return NextResponse.json({
        ok: true,
        resetToken,
        message: GENERIC_RESET_MESSAGE,
      });
    } catch {
      // Fall through to local response if email relay fails
    }
  }

  return NextResponse.json({
    ok: true,
    resetToken,
    ...(process.env.NODE_ENV !== "production" ? { devCode: code } : {}),
    message: GENERIC_RESET_MESSAGE,
  });
}
