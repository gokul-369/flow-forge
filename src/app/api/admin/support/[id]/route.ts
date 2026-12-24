import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { escapeHtml, sendEmail } from "@/lib/email";

const patchTicketSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]).optional(),
  adminNote: z.string().trim().max(4000).optional(),
  notifyUser: z.boolean().optional(),
});

const STATUS_LABEL: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
};

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdminEmail(user.email)) {
    return NextResponse.json({ error: "Forbidden — admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing ticket ID." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const existing = await prisma.supportTicket.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  const nextStatus = parsed.data.status ?? existing.status;
  const nextNote =
    parsed.data.adminNote !== undefined ? parsed.data.adminNote || null : existing.adminNote;
  const resolvedAt =
    nextStatus === "RESOLVED"
      ? existing.resolvedAt ?? new Date()
      : nextStatus === "OPEN" || nextStatus === "IN_PROGRESS"
      ? null
      : existing.resolvedAt;

  const updated = await prisma.supportTicket.update({
    where: { id },
    data: {
      status: nextStatus,
      adminNote: nextNote,
      resolvedAt,
    },
  });

  // Optionally notify the user when status or note changes
  let userNotified = false;
  const changed = nextStatus !== existing.status || nextNote !== existing.adminNote;
  if (parsed.data.notifyUser !== false && changed) {
    const label = STATUS_LABEL[nextStatus] ?? nextStatus;
    const result = await sendEmail({
      to: updated.email,
      subject: `[FlowForge Support] ${updated.subject} — ${label}`,
      html: `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;color:#18181b">
          <h2 style="margin:0 0 12px;color:#4f46e5">Update on your FlowForge ticket</h2>
          <p style="margin:0 0 12px;font-size:14px">Hi ${escapeHtml(updated.userName)},</p>
          <p style="margin:0 0 14px;font-size:14px">
            Your ticket <strong>${escapeHtml(updated.subject)}</strong> is now marked <strong>${escapeHtml(label)}</strong>.
          </p>
          ${
            nextNote
              ? `<div style="padding:14px 16px;border-radius:10px;border:1px solid #e5e7eb;background:#f9fafb;white-space:pre-wrap;font-size:14px;line-height:1.5">${escapeHtml(nextNote)}</div>`
              : ""
          }
          <p style="margin:16px 0 0;font-size:12px;color:#71717a">
            View full status anytime under <strong>Help &amp; Support → My Tickets</strong> inside FlowForge.
          </p>
        </div>
      `,
    });
    userNotified = result.sent;
  }

  return NextResponse.json({ ticket: updated, userNotified });
}
