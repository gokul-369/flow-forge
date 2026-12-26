import type { MetadataRoute } from "next";

function getSiteUrl(): string {
  const candidates = [process.env.NEXT_PUBLIC_APP_URL, process.env.APP_URL];
  for (const raw of candidates) {
    const cleaned = raw?.trim().replace(/\/+$/, "");
    if (cleaned && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned)) {
      return cleaned;
    }
  }
  return "https://flowforge.web-app.dev";
}

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/pricing", "/privacy", "/terms", "/refund"],
        disallow: [
          "/api/",
          "/dashboard",
          "/agents",
          "/flows",
          "/marketplace",
          "/runs",
          "/integrations",
          "/settings",
          "/help",
          "/admin/",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
