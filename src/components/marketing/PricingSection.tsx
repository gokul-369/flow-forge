"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { SpringSegmentedToggle } from "@/components/ui/SpringMotion";

const PLANS = [
  {
    id: "free",
    name: "Free",
    tagline: "Build autonomous agents, custom tools & workflows for free.",
    monthly: 0,
    annualPerMonth: 0,
    annualTotal: 0,
    cta: "Start free",
    href: "/login?mode=register",
    featured: false,
    badge: null as string | null,
    features: [
      "Up to 3 AI agents with isolated sandbox",
      "Up to 2 multi-step visual workflows",
      "Connect custom webhooks & MCP servers",
      "Support for all leading AI model providers",
      "1-click Marketplace blueprint cloning",
      "Real-time execution logs & traces",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For builders and teams shipping production AI automations.",
    monthly: 6,
    annualPerMonth: 5,
    annualTotal: 60,
    cta: "Start Pro",
    href: "/login?mode=register&plan=pro",
    featured: true,
    badge: "Most popular",
    features: [
      "Unlimited AI agents & visual workflows",
      "Unlimited workflow & sandbox executions",
      "Production REST API & webhook triggers",
      "Publish templates to the Marketplace",
      "Authenticated MCP servers & custom tools",
      "Priority email & in-app support",
    ],
  },
  {
    id: "team",
    name: "Team",
    tagline: "Shared workspaces, roles & audit logs for product teams.",
    monthly: 18,
    annualPerMonth: 15,
    annualTotal: 180,
    cta: "Join waitlist",
    href: "/login?mode=register&plan=team",
    featured: false,
    badge: "Coming soon",
    features: [
      "Everything in Pro",
      "Shared team workspaces & RBAC",
      "Centralized provider & secret vault",
      "Higher API invoke rate limits",
      "Full execution audit logs",
      "Dedicated onboarding support",
    ],
  },
];

export function PricingSection({ showHeading = true }: { showHeading?: boolean }) {
  const [annual, setAnnual] = useState(true);

  return (
    <section
      id="pricing"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 py-24 sm:px-6"
    >
      {showHeading && (
        <div className="mx-auto mb-10 max-w-xl text-center">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4f46e5] dark:text-[#6366f1]">
            Pricing
          </p>
          <h2 className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-[#18181b] sm:text-4xl dark:text-[#f4f4f5]">
            Fair pricing. Zero AI token tax.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
            Plug in your own model keys and never pay a penny of token markup. Start free today, upgrade when your bots start doing real work.
          </p>
        </div>
      )}

      {/* Billing toggle */}
      <div className="mb-12 flex items-center justify-center">
        <SpringSegmentedToggle
          value={annual ? "yearly" : "monthly"}
          onChange={(v) => setAnnual(v === "yearly")}
          className="border-[#e5e7eb] bg-white dark:border-[#2c2d3a] dark:bg-[#181920]"
          options={[
            { value: "monthly", label: "Monthly" },
            {
              value: "yearly",
              label: (
                <span className="inline-flex items-center gap-2">
                  <span>Yearly</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                      annual
                        ? "bg-white/20 text-white"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    2 months on me
                  </span>
                </span>
              ),
            },
          ]}
        />
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const price = annual ? plan.annualPerMonth : plan.monthly;
          const yearlySavings = plan.monthly * 12 - plan.annualTotal;
          return (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-2xl border p-7 transition ${
                plan.featured
                  ? "border-[#4f46e5] bg-white ring-2 ring-[#4f46e5]/15 dark:border-[#6366f1] dark:bg-[#181920] dark:ring-[#6366f1]/20"
                  : "border-[#e5e7eb] bg-white dark:border-[#2c2d3a] dark:bg-[#181920]"
              }`}
            >
              {plan.badge && (
                <span
                  className={`absolute -top-2.5 right-6 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    plan.featured
                      ? "bg-[#4f46e5] text-white dark:bg-[#6366f1]"
                      : "border border-[#e5e7eb] bg-[#f9fafb] text-[#52525b] dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#a1a1aa]"
                  }`}
                >
                  {plan.badge}
                </span>
              )}

              <div>
                <h3 className="font-display text-base font-bold text-[#18181b] dark:text-[#f4f4f5]">
                  {plan.name}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                  {plan.tagline}
                </p>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-[#18181b] dark:text-[#f4f4f5]">
                    ${price}
                  </span>
                  <span className="text-xs text-[#52525b] dark:text-[#a1a1aa]">
                    / month
                  </span>
                </div>
                <p className="mt-1.5 min-h-[18px] font-mono text-[11px] text-[#52525b] dark:text-[#a1a1aa]">
                  {plan.monthly === 0
                    ? "Free forever · no card required"
                    : annual
                      ? `$${plan.annualTotal} billed yearly · 2 months on me (save $${yearlySavings})`
                      : `Or $${plan.annualPerMonth}/mo billed yearly (2 months on me)`}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-[#e5e7eb] pt-5 dark:border-[#2c2d3a]">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-[13px] text-[#18181b] dark:text-zinc-200"
                    >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={
                  plan.id === "pro"
                    ? `/settings?tab=billing&upgrade=pro&interval=${annual ? "yearly" : "monthly"}`
                    : plan.href
                }
                className={`mt-8 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition ${
                  plan.featured
                    ? "bg-[#4f46e5] text-white hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                    : "border border-[#e5e7eb] bg-[#f9fafb] text-[#18181b] hover:border-[#4f46e5]/50 dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#f4f4f5] dark:hover:border-[#6366f1]/50"
                }`}
              >
                <span>{plan.cta}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          );
        })}
      </div>

      <p className="mt-8 text-center text-xs text-[#52525b] dark:text-[#a1a1aa]">
        Paid plans renew automatically at the selected interval until canceled. Covered by our{" "}
        <Link href="/refund" className="underline hover:text-[#18181b] dark:hover:text-[#f4f4f5]">
          7-day refund policy
        </Link>
        ,{" "}
        <Link href="/terms" className="underline hover:text-[#18181b] dark:hover:text-[#f4f4f5]">
          Terms of Service
        </Link>
        , and{" "}
        <Link href="/privacy" className="underline hover:text-[#18181b] dark:hover:text-[#f4f4f5]">
          Privacy Policy
        </Link>
        .
      </p>
    </section>
  );
}
