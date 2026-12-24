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

export const metadata: Metadata = {
  title: "FlowForge — AI Agent Crafter & Visual Workflow Studio",
  description:
    "Artist canvas for AI: craft tool-augmented agents and orchestrate multi-agent DAG workflows.",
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
