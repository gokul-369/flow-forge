import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";

const VALID_STATUSES = new Set(["OPEN", "IN_PROGRESS", "RESOLVED"]);

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdminEmail(user.email)) {
    return NextResponse.json({ error: "Forbidden — admin access required." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get("status")?.toUpperCase();
  const where = statusParam && VALID_STATUSES.has(statusParam) ? { status: statusParam } : {};

  const [tickets, grouped] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    prisma.supportTicket.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const counts = {
    ALL: 0,
    OPEN: 0,
    IN_PROGRESS: 0,
    RESOLVED: 0,
  };
  for (const row of grouped) {
    const n = row._count._all;
    counts.ALL += n;
    if (row.status === "OPEN") counts.OPEN = n;
    else if (row.status === "IN_PROGRESS") counts.IN_PROGRESS = n;
    else if (row.status === "RESOLVED") counts.RESOLVED = n;
  }

  return NextResponse.json({ tickets, counts });
}
