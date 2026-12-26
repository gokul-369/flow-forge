"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Menu, Moon, Sun, X } from "lucide-react";
import { FlowForgeLogo } from "@/components/icons/BrandIcons";

const NAV_ITEMS = [
  { href: "/#product", hash: "product", label: "Product" },
  { href: "/#capabilities", hash: "capabilities", label: "Features" },
  { href: "/#how-it-works", hash: "how-it-works", label: "How it works" },
  { href: "/#pricing", hash: "pricing", label: "Pricing" },
  { href: "/#faq", hash: "faq", label: "FAQ" },
];

export function MarketingHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [isDark, setIsDark] = useState(true);
  const [activeHash, setActiveHash] = useState("product");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const sync = () => setIsDark(document.documentElement.classList.contains("dark"));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!isHome) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveHash(entry.target.id);
          }
        }
      },
      { rootMargin: "-35% 0px -50% 0px", threshold: 0.01 },
    );

    NAV_ITEMS.forEach((item) => {
      const el = document.getElementById(item.hash);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [isHome]);

  function toggleTheme() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("ff_theme", next ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }

  function handleNavClick(e: React.MouseEvent<HTMLAnchorElement>, hash: string) {
    setMobileOpen(false);
    if (!isHome) return;
    const target = document.getElementById(hash);
    if (!target) return;
    e.preventDefault();
    setActiveHash(hash);
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", `/#${hash}`);
  }

  return (
    <header className="sticky top-3 z-40 mx-auto w-full max-w-6xl px-4 sm:px-6">
      <div className="flex h-14 items-center justify-between gap-4 rounded-2xl border border-[#e5e7eb]/90 bg-white/80 px-4 shadow-[0_10px_34px_-14px_rgba(24,24,27,0.14)] backdrop-blur-xl dark:border-[#2c2d3a]/90 dark:bg-[#14151d]/80 dark:shadow-[0_14px_40px_-14px_rgba(0,0,0,0.7)]">
        {/* Brand */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <FlowForgeLogo className="h-7 w-7" />
          <span className="font-display text-[15px] font-bold tracking-tight text-[#18181b] dark:text-[#f4f4f5]">
            FlowForge
          </span>
        </Link>

        {/* Centered Single-Layer Links with Active Scroll-Spy Highlight */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = isHome && activeHash === item.hash;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.hash)}
                className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-[13px] font-medium transition ${
                  isActive
                    ? "bg-[#4f46e5]/10 text-[#4f46e5] dark:bg-[#6366f1]/15 dark:text-indigo-300"
                    : "text-[#52525b] hover:bg-black/[0.04] hover:text-[#18181b] dark:text-[#a1a1aa] dark:hover:bg-white/[0.06] dark:hover:text-[#f4f4f5]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] text-[#52525b] transition hover:border-[#4f46e5] dark:border-[#2c2d3a] dark:bg-[#1b1c26] dark:text-[#a1a1aa] dark:hover:border-[#6366f1] dark:hover:text-[#f4f4f5]"
          >
            {isDark ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <Link
            href="/login"
            className="hidden rounded-xl px-3 py-1.5 text-[13px] font-medium text-[#52525b] transition hover:bg-black/[0.04] hover:text-[#18181b] sm:inline-flex dark:text-[#a1a1aa] dark:hover:bg-white/[0.06] dark:hover:text-[#f4f4f5]"
          >
            Sign in
          </Link>

          <Link
            href="/login?mode=register"
            className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-xl bg-[#4f46e5] px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
          >
            <span>Start free</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] text-[#52525b] lg:hidden dark:border-[#2c2d3a] dark:bg-[#1b1c26] dark:text-[#a1a1aa]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileOpen && (
        <div className="mt-2 rounded-2xl border border-[#e5e7eb] bg-white/95 p-3 shadow-xl backdrop-blur-xl lg:hidden dark:border-[#2c2d3a] dark:bg-[#14151d]/95">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.hash)}
                className="rounded-xl px-3 py-2 text-sm font-medium text-[#18181b] hover:bg-[#f4f5f9] dark:text-[#f4f4f5] dark:hover:bg-[#1e202b]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="mt-1 rounded-xl border-t border-[#e5e7eb] px-3 pt-3 pb-2 text-sm font-medium text-[#52525b] dark:border-[#2c2d3a] dark:text-[#a1a1aa]"
            >
              Sign in
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-[#e5e7eb] bg-[#f7f8fa]/70 dark:border-[#2c2d3a] dark:bg-[#15161e]/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1.5">
          <Link href="/" className="inline-flex items-center gap-2">
            <FlowForgeLogo className="h-6 w-6" />
            <span className="font-display text-sm font-bold text-[#18181b] dark:text-[#f4f4f5]">
              FlowForge
            </span>
          </Link>
          <p className="text-xs text-[#52525b] dark:text-[#a1a1aa]">
            Visual AI agent studio &amp; workflow engine built for builders who ship.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#52525b] dark:text-[#a1a1aa]">
          <Link href="/pricing" className="hover:text-[#18181b] dark:hover:text-[#f4f4f5]">
            Pricing
          </Link>
          <Link href="/login" className="hover:text-[#18181b] dark:hover:text-[#f4f4f5]">
            Sign in
          </Link>
          <Link href="/privacy" className="hover:text-[#18181b] dark:hover:text-[#f4f4f5]">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-[#18181b] dark:hover:text-[#f4f4f5]">
            Terms of Service
          </Link>
          <Link href="/refund" className="hover:text-[#18181b] dark:hover:text-[#f4f4f5]">
            Refund Policy
          </Link>
        </div>
      </div>
      <div className="border-t border-[#e5e7eb]/70 py-5 text-center text-[11px] text-[#52525b] dark:border-[#2c2d3a]/70 dark:text-[#a1a1aa]">
        © {new Date().getFullYear()} FlowForge Studio. Crafted by Gokul.
      </div>
    </footer>
  );
}
