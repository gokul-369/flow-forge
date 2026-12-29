import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

function timingSafeHexMatch(expectedHex: string, actualHex: string): boolean {
  try {
    const a = Buffer.from(expectedHex.trim().toLowerCase(), "hex");
    const b = Buffer.from(actualHex.trim().toLowerCase(), "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function verifyStandardWebhook(
  rawBody: string,
  secret: string,
  id: string,
  timestamp: string,
  signatureHeader: string
): boolean {
  const cleanSecret = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const key = Buffer.from(cleanSecret, "base64");
  const signedContent = `${id}.${timestamp}.${rawBody}`;
  const expected = crypto.createHmac("sha256", key).update(signedContent).digest("base64");
  const signatures = signatureHeader.split(" ");
  for (const part of signatures) {
    const [, sig] = part.split(",");
    if (!sig) continue;
    const a = Buffer.from(expected);
    const b = Buffer.from(sig);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
}

async function applySubscriptionState(params: {
  userId?: string;
  email?: string;
  provider: string;
  active: boolean;
  interval?: string;
  status: string;
  customerId?: string;
  subId?: string;
  periodEnd?: Date | null;
}) {
  const where = params.userId
    ? { id: params.userId }
    : params.email
    ? { email: params.email }
    : null;
  if (!where) return;

  await prisma.user.updateMany({
    where,
    data: {
      plan: params.active ? "pro" : "free",
      planInterval: params.interval === "monthly" ? "monthly" : "yearly",
      subscriptionStatus: params.status,
      paymentProvider: params.provider,
      ...(params.customerId ? { externalCustomerId: params.customerId } : {}),
      ...(params.subId ? { externalSubId: params.subId } : {}),
      planCurrentPeriodEnd: params.periodEnd ?? null,
    },
  });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  // 1. Lemon Squeezy webhook
  const lsSig = req.headers.get("x-signature");
  const lsSecret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  if (lsSig && lsSecret) {
    const digest = crypto.createHmac("sha256", lsSecret).update(rawBody).digest("hex");
    if (!timingSafeHexMatch(digest, lsSig)) {
      return NextResponse.json({ error: "Invalid Lemon Squeezy signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const eventName: string = payload?.meta?.event_name || "";
    const custom = payload?.meta?.custom_data || {};
    const attrs = payload?.data?.attributes || {};
    const status: string = attrs?.status || "active";
    const activeEvents = new Set([
      "subscription_created",
      "subscription_updated",
      "subscription_resumed",
      "subscription_payment_success",
    ]);
    const inactiveEvents = new Set(["subscription_cancelled", "subscription_expired"]);
    const isActive =
      activeEvents.has(eventName) && !inactiveEvents.has(eventName) && status !== "expired" && status !== "cancelled";

    await applySubscriptionState({
      userId: custom.user_id,
      email: attrs.user_email,
      provider: "lemonsqueezy",
      active: isActive,
      interval: custom.interval || "yearly",
      status,
      customerId: attrs.customer_id ? String(attrs.customer_id) : undefined,
      subId: payload?.data?.id ? String(payload.data.id) : undefined,
      periodEnd: attrs.renews_at ? new Date(attrs.renews_at) : attrs.ends_at ? new Date(attrs.ends_at) : null,
    });

    return NextResponse.json({ received: true, provider: "lemonsqueezy" });
  }

  // 2. Razorpay webhook
  const rzpSig = req.headers.get("x-razorpay-signature");
  const rzpSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (rzpSig && rzpSecret) {
    const digest = crypto.createHmac("sha256", rzpSecret).update(rawBody).digest("hex");
    if (!timingSafeHexMatch(digest, rzpSig)) {
      return NextResponse.json({ error: "Invalid Razorpay signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const eventName: string = payload?.event || "";
    const sub = payload?.payload?.subscription?.entity || {};
    const notes = sub?.notes || {};
    const active = eventName === "subscription.activated" || eventName === "subscription.charged";
    const inactive = eventName === "subscription.cancelled" || eventName === "subscription.halted" || eventName === "subscription.completed";

    if (active || inactive) {
      await applySubscriptionState({
        userId: notes.user_id,
        email: notes.email,
        provider: "razorpay",
        active,
        interval: notes.interval || "yearly",
        status: sub.status || (active ? "active" : "canceled"),
        customerId: sub.customer_id ? String(sub.customer_id) : undefined,
        subId: sub.id ? String(sub.id) : undefined,
        periodEnd: sub.current_end ? new Date(sub.current_end * 1000) : null,
      });
    }

    return NextResponse.json({ received: true, provider: "razorpay" });
  }

  // 3. Dodo Payments webhook
  const dodoSig = req.headers.get("webhook-signature") || req.headers.get("dodo-signature");
  const dodoSecret = process.env.DODO_PAYMENTS_WEBHOOK_SECRET;
  if (dodoSig && dodoSecret) {
    const webhookId = req.headers.get("webhook-id") || "";
    const webhookTs = req.headers.get("webhook-timestamp") || "";
    const valid =
      webhookId && webhookTs
        ? verifyStandardWebhook(rawBody, dodoSecret, webhookId, webhookTs, dodoSig)
        : timingSafeHexMatch(crypto.createHmac("sha256", dodoSecret).update(rawBody).digest("hex"), dodoSig);

    if (!valid) {
      return NextResponse.json({ error: "Invalid Dodo Payments signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const type: string = payload?.type || "";
    const data = payload?.data || {};
    const meta = data?.metadata || {};
    const subStatus: string = data?.status || "";
    const active =
      type === "subscription.active" ||
      type === "subscription.renewed" ||
      type === "payment.succeeded" ||
      (type === "subscription.updated" && (subStatus === "active" || subStatus === "trialing"));
    const inactive =
      type === "subscription.cancelled" ||
      type === "subscription.expired" ||
      type === "subscription.failed" ||
      type === "subscription.on_hold" ||
      type === "refund.succeeded" ||
      (type === "subscription.updated" &&
        (subStatus === "cancelled" || subStatus === "expired" || subStatus === "failed"));

    if (active || inactive) {
      const newSubId: string | undefined = data?.subscription_id;
      const replaceSubId: string | undefined =
        typeof meta?.replace_subscription_id === "string" && meta.replace_subscription_id
          ? meta.replace_subscription_id
          : undefined;

      // Ignore stale inactive events from a previous subscription that has already been replaced
      if (!active && newSubId) {
        const currentUser = await prisma.user.findFirst({
          where: meta.user_id
            ? { id: meta.user_id }
            : data?.customer?.email
            ? { email: data.customer.email }
            : undefined,
          select: { externalSubId: true },
        });
        if (currentUser?.externalSubId && currentUser.externalSubId !== newSubId) {
          return NextResponse.json({ received: true, provider: "dodo", ignoredStaleSub: true });
        }
      }

      await applySubscriptionState({
        userId: meta.user_id,
        email: data?.customer?.email,
        provider: "dodo",
        active,
        interval: meta.interval || "yearly",
        status: active ? (data?.cancel_at_next_billing_date ? "canceling" : "active") : "canceled",
        customerId: data?.customer?.customer_id,
        subId: newSubId,
        periodEnd: data?.next_billing_date ? new Date(data.next_billing_date) : null,
      });

      // Auto-cancel the old subscription once the replacement subscription activates
      if (
        active &&
        replaceSubId &&
        newSubId &&
        replaceSubId !== newSubId &&
        process.env.DODO_PAYMENTS_API_KEY
      ) {
        const dodoBase = (
          process.env.DODO_PAYMENTS_BASE_URL || "https://live.dodopayments.com"
        ).replace(/\/$/, "");
        await fetch(`${dodoBase}/subscriptions/${encodeURIComponent(replaceSubId)}`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "cancelled" }),
        }).catch(() => null);
      }
    }

    return NextResponse.json({ received: true, provider: "dodo" });
  }

  return NextResponse.json({ error: "Missing or unconfigured webhook signature" }, { status: 401 });
}
