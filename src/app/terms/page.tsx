import Link from "next/link";
import type { Metadata } from "next";
import { MarketingFooter, MarketingHeader } from "@/components/marketing/MarketingChrome";

export const metadata: Metadata = {
  title: "Terms of Service — FlowForge",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen w-full bg-[#eef0f4] text-[#18181b] dark:bg-[#0f1014] dark:text-[#f4f4f5]">
      <MarketingHeader />
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-6">
        <div className="canvas-card space-y-6 rounded-2xl p-7 sm:p-10">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              Legal
            </p>
            <h1 className="font-display mt-2 text-3xl font-bold tracking-tight">Terms of Service</h1>
            <p className="mt-1 text-xs text-[#52525b] dark:text-[#a1a1aa]">
              Last updated: December 2026
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              1. Acceptable Use
            </h2>
            <p>
              You agree not to use FlowForge for unlawful automation, abuse, unauthorized network scanning, or violating the terms of connected AI providers or third-party webhooks.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              2. Bring Your Own Key (BYOK)
            </h2>
            <p>
              When you configure external AI providers, you are responsible for complying with those providers&apos; usage policies and for all API charges incurred on your own provider accounts.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              3. Subscriptions &amp; Billing
            </h2>
            <p>
              Paid Pro plans renew automatically on your saved card or payment method at the selected interval and amount ($6/month on Monthly or $60/year on Yearly) until canceled. When switching between Monthly and Yearly, remaining paid days carry over before the new interval is billed, and the previous subscription is canceled automatically so you are not double-charged. If a subscription ends or a renewal fails, your account returns to the Free plan; existing agents and workflows remain intact, though creating new items above Free limits requires renewing. See our{" "}
              <Link href="/refund" className="text-indigo-600 underline hover:text-indigo-700 dark:text-indigo-400">
                Refund Policy
              </Link>{" "}
              for eligibility details.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              4. Availability &amp; Liability
            </h2>
            <p>
              FlowForge is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability. To the maximum extent permitted by law, FlowForge is not liable for indirect damages or third-party AI model outputs.
            </p>
          </section>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
