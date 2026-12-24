import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

function getOrigin(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { plan?: string; interval?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const plan = body.plan === "team" ? "team" : "pro";
  if (plan === "team") {
    return NextResponse.json(
      { error: "Team plan is coming soon. Please choose Pro." },
      { status: 400 }
    );
  }

  const interval: "monthly" | "yearly" = body.interval === "monthly" ? "monthly" : "yearly";
  const origin = getOrigin(req);

  const existing = await prisma.user.findUnique({
    where: { id: user.id },
    select: { plan: true, subscriptionStatus: true, externalSubId: true, paymentProvider: true },
  });

  if (existing?.plan === "pro" && existing.externalSubId) {
    if (existing.subscriptionStatus === "canceling" && existing.paymentProvider === "dodo" && process.env.DODO_PAYMENTS_API_KEY) {
      const dodoBase = (process.env.DODO_PAYMENTS_BASE_URL || "https://live.dodopayments.com").replace(/\/$/, "");
      const resumeRes = await fetch(`${dodoBase}/subscriptions/${encodeURIComponent(existing.externalSubId)}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ cancel_at_next_billing_date: false }),
      });
      if (resumeRes.ok) {
        const updatedUser = await prisma.user.update({
          where: { id: user.id },
          data: { subscriptionStatus: "active" },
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
        return NextResponse.json({ resumed: true, user: updatedUser });
      }
    }

    return NextResponse.json(
      { error: "You already have an active Pro subscription." },
      { status: 409 }
    );
  }

  // 1. Lemon Squeezy ($0/mo fixed fee, Merchant of Record)
  const lsKey = process.env.LEMONSQUEEZY_API_KEY;
  const lsStore = process.env.LEMONSQUEEZY_STORE_ID;
  const lsVariant =
    interval === "yearly"
      ? process.env.LEMONSQUEEZY_PRO_YEARLY_VARIANT_ID
      : process.env.LEMONSQUEEZY_PRO_MONTHLY_VARIANT_ID;

  if (lsKey && lsStore && lsVariant) {
    const res = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lsKey}`,
        Accept: "application/vnd.api+json",
        "Content-Type": "application/vnd.api+json",
      },
      body: JSON.stringify({
        data: {
          type: "checkouts",
          attributes: {
            product_options: {
              redirect_url: `${origin}/settings?billing=success&provider=lemonsqueezy`,
            },
            checkout_data: {
              email: user.email,
              name: user.name,
              custom: {
                user_id: user.id,
                plan: "pro",
                interval,
              },
            },
          },
          relationships: {
            store: { data: { type: "stores", id: String(lsStore) } },
            variant: { data: { type: "variants", id: String(lsVariant) } },
          },
        },
      }),
    });

    const data = await res.json().catch(() => null);
    const checkoutUrl = data?.data?.attributes?.url as string | undefined;
    if (!res.ok || !checkoutUrl) {
      return NextResponse.json(
        { error: "Failed to create Lemon Squeezy checkout session." },
        { status: 502 }
      );
    }

    return NextResponse.json({ checkoutUrl, provider: "lemonsqueezy" });
  }

  // 2. Dodo Payments ($0/mo fixed fee, Merchant of Record)
  const dodoKey = process.env.DODO_PAYMENTS_API_KEY;
  const dodoProduct =
    interval === "yearly"
      ? process.env.DODO_PRO_YEARLY_PRODUCT_ID
      : process.env.DODO_PRO_MONTHLY_PRODUCT_ID;

  if (dodoKey && dodoProduct) {
    const dodoBase = (process.env.DODO_PAYMENTS_BASE_URL || "https://live.dodopayments.com").replace(/\/$/, "");
    const res = await fetch(`${dodoBase}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${dodoKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product_cart: [{ product_id: dodoProduct, quantity: 1 }],
        customer: { email: user.email, name: user.name },
        metadata: { user_id: user.id, plan: "pro", interval },
        return_url: `${origin}/settings?billing=success&interval=${interval}`,
      }),
    });

    const data = await res.json().catch(() => null);
    const checkoutUrl = (data?.checkout_url || data?.url) as string | undefined;
    if (!res.ok || !checkoutUrl) {
      return NextResponse.json(
        { error: "Failed to create Dodo Payments checkout session." },
        { status: 502 }
      );
    }

    return NextResponse.json({ checkoutUrl, provider: "dodo" });
  }

  // 3. Razorpay Subscriptions ($0/mo fixed fee)
  const rzpKey = process.env.RAZORPAY_KEY_ID;
  const rzpSecret = process.env.RAZORPAY_KEY_SECRET;
  const rzpPlan =
    interval === "yearly"
      ? process.env.RAZORPAY_PRO_YEARLY_PLAN_ID
      : process.env.RAZORPAY_PRO_MONTHLY_PLAN_ID;

  if (rzpKey && rzpSecret && rzpPlan) {
    const basic = Buffer.from(`${rzpKey}:${rzpSecret}`).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/subscriptions", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: rzpPlan,
        total_count: interval === "yearly" ? 10 : 120,
        customer_notify: 1,
        notes: {
          user_id: user.id,
          email: user.email,
          plan: "pro",
          interval,
        },
      }),
    });

    const data = await res.json().catch(() => null);
    const checkoutUrl = data?.short_url as string | undefined;
    if (!res.ok || !checkoutUrl) {
      return NextResponse.json(
        { error: "Failed to create Razorpay subscription link." },
        { status: 502 }
      );
    }

    return NextResponse.json({ checkoutUrl, provider: "razorpay" });
  }

  return NextResponse.json(
    {
      error:
        "No payment gateway configured yet. Add LEMONSQUEEZY_*, DODO_PAYMENTS_*, or RAZORPAY_* environment variables to .env.",
    },
    { status: 503 }
  );
}
