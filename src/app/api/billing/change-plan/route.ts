import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPublicOrigin } from "@/lib/oauth-user";

const USER_SELECT = {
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
};

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { interval?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  if (body.interval !== "monthly" && body.interval !== "yearly") {
    return NextResponse.json(
      { error: "Interval must be 'monthly' or 'yearly'." },
      { status: 400 }
    );
  }
  const targetInterval: "monthly" | "yearly" = body.interval;

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      plan: true,
      planInterval: true,
      subscriptionStatus: true,
      paymentProvider: true,
      externalSubId: true,
      planCurrentPeriodEnd: true,
    },
  });

  if (!record || record.plan !== "pro") {
    return NextResponse.json(
      { error: "An active Pro subscription is required to switch billing intervals." },
      { status: 400 }
    );
  }

  if (record.planInterval === targetInterval) {
    const currentUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: USER_SELECT,
    });
    return NextResponse.json({ changed: false, interval: targetInterval, user: currentUser });
  }

  if (record.externalSubId && record.paymentProvider === "dodo") {
    const dodoKey = process.env.DODO_PAYMENTS_API_KEY;
    const targetProductId =
      targetInterval === "yearly"
        ? process.env.DODO_PRO_YEARLY_PRODUCT_ID
        : process.env.DODO_PRO_MONTHLY_PRODUCT_ID;

    if (!dodoKey || !targetProductId) {
      return NextResponse.json(
        {
          error: `Dodo Payments ${targetInterval} product is not configured on the server.`,
        },
        { status: 500 }
      );
    }

    const dodoBase = (
      process.env.DODO_PAYMENTS_BASE_URL || "https://live.dodopayments.com"
    ).replace(/\/$/, "");
    const origin = getPublicOrigin(req);
    const remainingDays = record.planCurrentPeriodEnd
      ? Math.max(
          0,
          Math.ceil(
            (new Date(record.planCurrentPeriodEnd).getTime() - Date.now()) / 86_400_000
          )
        )
      : 0;

    const res = await fetch(`${dodoBase}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${dodoKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product_cart: [{ product_id: targetProductId, quantity: 1 }],
        customer: { email: user.email, name: user.name },
        ...(remainingDays > 0
          ? { subscription_data: { trial_period_days: remainingDays } }
          : {}),
        metadata: {
          user_id: user.id,
          plan: "pro",
          interval: targetInterval,
          replace_subscription_id: record.externalSubId,
        },
        return_url: `${origin}/settings?billing=success&interval=${targetInterval}`,
      }),
    });

    const data = await res.json().catch(() => null);
    const checkoutUrl = (data?.checkout_url || data?.url) as string | undefined;
    if (!res.ok || !checkoutUrl) {
      const detail =
        (typeof data?.message === "string" && data.message) ||
        (typeof data?.error === "string" && data.error) ||
        "Failed to create checkout session for plan switch.";
      return NextResponse.json({ error: detail }, { status: 502 });
    }

    return NextResponse.json({ checkoutUrl, provider: "dodo" });
  }

  if (record.externalSubId) {
    return NextResponse.json(
      {
        error:
          "In-place interval switching is only supported for Dodo Payments subscriptions. Cancel at period end and resubscribe on the new interval.",
      },
      { status: 400 }
    );
  }

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: { planInterval: targetInterval },
    select: USER_SELECT,
  });

  return NextResponse.json({
    changed: true,
    interval: targetInterval,
    user: updatedUser,
  });
}
