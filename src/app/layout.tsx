import type { Metadata } from "next";
import Script from "next/script";
import { Outfit, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { StoreProvider } from "@/store/StoreProvider";
import { getCurrentUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const SITE_URL = (() => {
  for (const raw of [process.env.NEXT_PUBLIC_APP_URL, process.env.APP_URL]) {
    const cleaned = raw?.trim().replace(/\/+$/, "");
    if (cleaned && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned)) {
      return cleaned;
    }
  }
  return "https://flowforge.web-app.dev";
})();

const GOOGLE_VERIFICATION =
  process.env.GOOGLE_SITE_VERIFICATION?.trim() ||
  "Hc-x9hah83vYAnY_xkA6P28lCFxu_ohcpmX9hxP5VXM";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "FlowForge — AI Agent Crafter & Visual Workflow Studio",
    template: "%s | FlowForge",
  },
  description:
    "Artist canvas for AI: craft tool-augmented agents and orchestrate multi-agent DAG workflows with live streaming telemetry and REST APIs.",
  keywords: [
    "FlowForge",
    "AI agent studio",
    "visual workflow builder",
    "multi-agent orchestration",
    "DAG workflow",
    "LLM pipeline",
    "MCP tools",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "FlowForge",
    title: "FlowForge — AI Agent Crafter & Visual Workflow Studio",
    description:
      "Craft tool-augmented AI agents and orchestrate multi-agent DAG workflows with live step telemetry and one-click REST endpoints.",
    images: [
      {
        url: "/flowforge-icon.png",
        width: 512,
        height: 512,
        alt: "FlowForge Studio",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "FlowForge — AI Agent Crafter & Visual Workflow Studio",
    description:
      "Craft tool-augmented AI agents and orchestrate multi-agent DAG workflows with live step telemetry.",
    images: ["/flowforge-icon.png"],
  },
  verification: { google: GOOGLE_VERIFICATION },
  icons: {
    icon: "/flowforge-icon.png",
    apple: "/flowforge-icon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const sessionUser = await getCurrentUser();
  const initialUser = sessionUser
    ? {
        email: sessionUser.email,
        name: sessionUser.name,
        avatarUrl: sessionUser.avatarUrl ?? null,
        isAdmin: isAdminEmail(sessionUser.email),
        plan: sessionUser.plan ?? "free",
        planInterval: sessionUser.planInterval ?? "monthly",
        subscriptionStatus: sessionUser.subscriptionStatus ?? "active",
        paymentProvider: sessionUser.paymentProvider ?? null,
        planCurrentPeriodEnd: sessionUser.planCurrentPeriodEnd
          ? sessionUser.planCurrentPeriodEnd.toISOString()
          : null,
      }
    : null;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${outfit.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <Script id="ff-theme-init" strategy="beforeInteractive">
          {`try{if(localStorage.getItem("ff_theme")==="dark"){document.documentElement.classList.add("dark");}else{document.documentElement.classList.remove("dark");}}catch(e){}`}
        </Script>
      </head>
      <body className="min-h-full text-zinc-900 dark:text-zinc-100 selection:bg-indigo-500/20">
        <StoreProvider initialUser={initialUser}>
          <AppShell>{children}</AppShell>
        </StoreProvider>
      </body>
    </html>
  );
}
