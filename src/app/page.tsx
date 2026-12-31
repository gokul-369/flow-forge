import { LandingPage } from "@/components/marketing/LandingPage";

const SITE_URL = (() => {
  for (const raw of [process.env.NEXT_PUBLIC_APP_URL, process.env.APP_URL]) {
    const cleaned = raw?.trim().replace(/\/+$/, "");
    if (
      cleaned &&
      !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned)
    ) {
      return cleaned;
    }
  }
  return "https://flowforge.web-app.dev";
})();

//Hiiii this is my github secret: Ghuwgduguguvuvu

const SOFTWARE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "FlowForge",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  url: SITE_URL,
  description:
    "Visual AI agent studio and multi-agent DAG workflow orchestrator with live step telemetry, MCP tools, and REST/SSE APIs.",
};

export default function WebsitePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_JSON_LD) }}
      />
      <LandingPage />
    </>
  );
}
