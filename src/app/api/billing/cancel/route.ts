import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { immediate?: boolean } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { paymentProvider: true, externalSubId: true, planCurrentPeriodEnd: true },
  });

  const cancelAtPeriodEnd = Boolean(record?.externalSubId && record?.planCurrentPeriodEnd && !body.immediate);

  if (record?.externalSubId && record.paymentProvider === "dodo" && process.env.DODO_PAYMENTS_API_KEY) {
    const dodoBase = (process.env.DODO_PAYMENTS_BASE_URL || "https://live.dodopayments.com").replace(/\/$/, "");
    await fetch(`${dodoBase}/subscriptions/${encodeURIComponent(record.externalSubId)}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        cancelAtPeriodEnd ? { cancel_at_next_billing_date: true } : { status: "cancelled" }
      ),
    }).catch(() => null);
  }

  if (record?.externalSubId && record.paymentProvider === "lemonsqueezy" && process.env.LEMONSQUEEZY_API_KEY) {
    await fetch(`https://api.lemonsqueezy.com/v1/subscriptions/${record.externalSubId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
        Accept: "application/vnd.api+json",
      },
    }).catch(() => null);
  }

  if (
    record?.externalSubId &&
    record.paymentProvider === "razorpay" &&
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET
  ) {
    const basic = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");
    await fetch(`https://api.razorpay.com/v1/subscriptions/${record.externalSubId}/cancel`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ cancel_at_cycle_end: cancelAtPeriodEnd ? 1 : 0 }),
    }).catch(() => null);
  }

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: cancelAtPeriodEnd
      ? {
          subscriptionStatus: "canceling",
        }
      : {
          plan: "free",
          subscriptionStatus: "canceled",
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

  return NextResponse.json({
    downgraded: !cancelAtPeriodEnd,
    canceling: cancelAtPeriodEnd,
    user: updatedUser,
  });
}
