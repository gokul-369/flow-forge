import type { Metadata } from "next";
import { MarketingFooter, MarketingHeader } from "@/components/marketing/MarketingChrome";

export const metadata: Metadata = {
  title: "Privacy Policy — FlowForge",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen w-full bg-[#eef0f4] text-[#18181b] dark:bg-[#0f1014] dark:text-[#f4f4f5]">
      <MarketingHeader />
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-6">
        <div className="canvas-card space-y-6 rounded-2xl p-7 sm:p-10">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              Legal
            </p>
            <h1 className="font-display mt-2 text-3xl font-bold tracking-tight">Privacy Policy</h1>
            <p className="mt-1 text-xs text-[#52525b] dark:text-[#a1a1aa]">
              Last updated: December 2026
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              1. Information We Collect
            </h2>
            <p>
              FlowForge collects your account email, display name, optional profile avatar (including OAuth profile details from Google or GitHub when you sign in with SSO), workflows, agents, execution traces, and support tickets you choose to submit.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              2. API Keys &amp; BYOK Data
            </h2>
            <p>
              Third-party AI provider API keys you add in FlowForge are encrypted at rest and masked in API responses. Prompts and payloads sent through your own API keys are transmitted directly to the provider you configured.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              3. Cookies &amp; Local Storage
            </h2>
            <p>
              We use an HttpOnly session cookie solely to keep you signed in securely, and local storage for UI preferences (such as dark/light theme, live run polling, and onboarding progress).
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#52525b] dark:text-zinc-300">
            <h2 className="font-display text-base font-semibold text-[#18181b] dark:text-white">
              4. Data Retention, Deletion &amp; Contact
            </h2>
            <p>
              Workflow and sandbox execution logs older than 30 days are automatically deleted. You can delete workflows, agents, tools, and integrations at any time. To request full account deletion or ask privacy questions, contact us via the in-app Help &amp; Support page.
            </p>
          </section>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
