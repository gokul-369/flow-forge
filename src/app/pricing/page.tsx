import type { Metadata } from "next";
import { MarketingFooter, MarketingHeader } from "@/components/marketing/MarketingChrome";
import { PricingSection } from "@/components/marketing/PricingSection";

export const metadata: Metadata = {
  title: "Pricing — FlowForge",
  description: "Simple BYOK pricing for FlowForge AI Agent Crafter & Visual Workflow Studio.",
};

export default function PricingPage() {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#eef0f4] text-[#18181b] dark:bg-[#0f1014] dark:text-[#f4f4f5]">
      <MarketingHeader />
      <main className="py-8">
        <PricingSection />
      </main>
      <MarketingFooter />
    </div>
  );
}
