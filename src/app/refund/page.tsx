import type { Metadata } from "next";
import { MarketingFooter, MarketingHeader } from "@/components/marketing/MarketingChrome";

export const metadata: Metadata = {
  title: "Refund Policy — FlowForge",
};

export default function RefundPage() {
  return (
    <div className="min-h-screen w-full bg-[#eef0f4] text-[#18181b] dark:bg-[#0f1014] dark:text-[#f4f4f5]">
      <MarketingHeader />
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-6">
        <div className="canvas-card space-y-6 rounded-2xl p-7 sm:p-10">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              Legal
            </p>
            <h1 className="font-display mt-2 text-3xl font-bold tracking-tight">Refund Policy</h1>
            <p className="mt-1 text-xs text-[#52525b] dark:text-[#a1a1aa]">
              Last updated: December 2026
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              7-Day Money-Back Guarantee
            </h2>
            <p>
              If FlowForge Pro isn&apos;t the right fit, submit a refund request within <strong>7 days</strong> of your initial purchase or renewal via the in-app Help &amp; Support page and we will issue a full refund—no questions asked.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              Cancellations
            </h2>
            <p>
              You can cancel your subscription anytime from your billing portal. After cancellation, you retain access through the end of your current billing period and your account automatically reverts to the Free plan.
            </p>
          </section>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
