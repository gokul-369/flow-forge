import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getSupportNotifyEmails } from "@/lib/admin";
import { escapeHtml, sendEmail } from "@/lib/email";

const createTicketSchema = z.object({
  category: z.enum(["BUG", "FEATURE", "QUESTION", "ACCOUNT"]).default("BUG"),
  subject: z.string().trim().min(3, "Subject must be at least 3 characters.").max(120),
  message: z.string().trim().min(10, "Please describe the issue in at least 10 characters.").max(4000),
  pagePath: z.string().trim().max(240).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tickets = await prisma.supportTicket.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      category: true,
      subject: true,
      message: true,
      pagePath: true,
      status: true,
      adminNote: true,
      resolvedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ tickets });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Invalid support ticket payload.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { category, subject, message, pagePath } = parsed.data;

  const ticket = await prisma.supportTicket.create({
    data: {
      userId: user.id,
      email: user.email,
      userName: user.name,
      category,
      subject,
      message,
      pagePath: pagePath || null,
      status: "OPEN",
    },
    select: {
      id: true,
      category: true,
      subject: true,
      message: true,
      pagePath: true,
      status: true,
      adminNote: true,
      resolvedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  // Notify admin(s) by email if RESEND_API_KEY + ADMIN_EMAILS / SUPPORT_NOTIFY_EMAIL are configured
  const notifyEmails = getSupportNotifyEmails();
  let emailSent = false;
  if (notifyEmails.length > 0) {
    const result = await sendEmail({
      to: notifyEmails,
      replyTo: user.email,
      subject: `[FlowForge ${category}] ${subject}`,
      html: `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;color:#18181b">
          <h2 style="margin:0 0 12px;color:#4f46e5">New FlowForge Support Ticket</h2>
          <p style="margin:0 0 16px;font-size:13px;color:#52525b">
            <strong>From:</strong> ${escapeHtml(user.name)} (${escapeHtml(user.email)})<br/>
            <strong>Category:</strong> ${escapeHtml(category)}<br/>
            <strong>Page:</strong> ${escapeHtml(pagePath || "N/A")}<br/>
            <strong>Ticket ID:</strong> ${escapeHtml(ticket.id)}
          </p>
          <div style="padding:14px 16px;border-radius:10px;border:1px solid #e5e7eb;background:#f9fafb;white-space:pre-wrap;font-size:14px;line-height:1.5">${escapeHtml(message)}</div>
          <p style="margin:16px 0 0;font-size:12px;color:#71717a">
            Reply directly to this email to respond to ${escapeHtml(user.name)}, or triage it in <strong>/admin/support</strong> inside FlowForge.
          </p>
        </div>
      `,
    });
    emailSent = result.sent;
  }

  return NextResponse.json({ ticket, emailSent }, { status: 201 });
}
