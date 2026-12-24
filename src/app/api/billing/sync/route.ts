import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    provider?: string;
    subscriptionId?: string;
    paymentId?: string;
    interval?: string;
  } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const dbRecord = await prisma.user.findUnique({
    where: { id: user.id },
    select: { externalSubId: true, paymentProvider: true },
  });

  const targetSubId = body.subscriptionId || dbRecord?.externalSubId || undefined;

  if ((targetSubId || body.paymentId) && process.env.DODO_PAYMENTS_API_KEY) {
    const dodoKey = process.env.DODO_PAYMENTS_API_KEY;
    const dodoBase = (
      process.env.DODO_PAYMENTS_BASE_URL || "https://live.dodopayments.com"
    ).replace(/\/$/, "");

    let verified = false;
    let revoked = false;
    let canceling = false;
    let resolvedInterval: "monthly" | "yearly" =
      body.interval === "monthly" ? "monthly" : "yearly";
    let customerId: string | undefined;
    let subId: string | undefined = targetSubId;
    let periodEnd: Date | null = null;

    if (targetSubId) {
      const res = await fetch(`${dodoBase}/subscriptions/${encodeURIComponent(targetSubId)}`, {
        headers: { Authorization: `Bearer ${dodoKey}` },
      });
      if (res.ok) {
        const sub = await res.json();
        const matchesUser =
          sub?.metadata?.user_id === user.id ||
          sub?.customer?.email?.toLowerCase() === user.email.toLowerCase();
        const isActive = sub?.status === "active" || sub?.status === "trialing";
        const isEnded =
          sub?.status === "cancelled" ||
          sub?.status === "expired" ||
          sub?.status === "failed";
        if (matchesUser && isActive) {
          verified = true;
          canceling = Boolean(sub?.cancel_at_next_billing_date);
          if (sub?.metadata?.interval === "monthly") resolvedInterval = "monthly";
          customerId = sub?.customer?.customer_id;
          subId = sub?.subscription_id || targetSubId;
          periodEnd = sub?.next_billing_date ? new Date(sub.next_billing_date) : null;
        } else if (matchesUser && isEnded) {
          revoked = true;
        }
      }
    }

    if (revoked) {
      const downgradedUser = await prisma.user.update({
        where: { id: user.id },
        data: {
          plan: "free",
          subscriptionStatus: "canceled",
          externalSubId: null,
          planCurrentPeriodEnd: null,
        },
        select: {
          id: true,
          email: true,
          name: true,
          avatarUrl: true,
          authProvider: true,
          plan: true,
          planInterval: true,
          subscriptionStatus: true,
          paymentProvider: true,
          planCurrentPeriodEnd: true,
        },
      });
      return NextResponse.json({ synced: true, downgraded: true, user: downgradedUser });
    }

    if (!verified && body.paymentId) {
      const res = await fetch(`${dodoBase}/payments/${encodeURIComponent(body.paymentId)}`, {
        headers: { Authorization: `Bearer ${dodoKey}` },
      });
      if (res.ok) {
        const pay = await res.json();
        const matchesUser =
          pay?.metadata?.user_id === user.id ||
          pay?.customer?.email?.toLowerCase() === user.email.toLowerCase();
        if (matchesUser && pay?.status === "succeeded") {
          verified = true;
          if (pay?.metadata?.interval === "monthly") resolvedInterval = "monthly";
          customerId = pay?.customer?.customer_id;
          subId = pay?.subscription_id || subId;
        }
      }
    }

    if (!verified) {
      return NextResponse.json(
        {
          synced: false,
          error:
            "Payment is not confirmed yet. If you just paid, please refresh in a moment.",
        },
        { status: 400 }
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        plan: "pro",
        planInterval: resolvedInterval,
        subscriptionStatus: canceling ? "canceling" : "active",
        paymentProvider: "dodo",
        ...(customerId ? { externalCustomerId: customerId } : {}),
        ...(subId ? { externalSubId: subId } : {}),
        planCurrentPeriodEnd:
          periodEnd ??
          new Date(Date.now() + (resolvedInterval === "yearly" ? 365 : 30) * 86_400_000),
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        authProvider: true,
        plan: true,
        planInterval: true,
        subscriptionStatus: true,
        paymentProvider: true,
        planCurrentPeriodEnd: true,
      },
    });

    return NextResponse.json({ synced: true, user: updatedUser });
  }

  return NextResponse.json({ synced: false, user });
}
