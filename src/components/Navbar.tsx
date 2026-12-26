"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Bot, GitBranch, LayoutGrid, LogIn, Plug, UserPlus, X } from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/agents", label: "Agent Studio", icon: Bot },
  { href: "/flows", label: "Flow Canvas", icon: GitBranch },
  { href: "/integrations", label: "Integrations & Tools", icon: Plug },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);

  const activePath = isPending && pendingPath ? pendingPath : pathname;

  function handleNav(e: React.MouseEvent, href: string) {
    e.preventDefault();
    if (href === pathname) return;
    setPendingPath(href);
    startTransition(() => {
      router.push(href);
    });
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090d]/90 backdrop-blur-md">
        {/* Instant top loading bar during route transitions */}
        {isPending && (
          <div className="absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-indigo-500/20">
            <div className="h-full w-1/2 animate-[pulse_0.8s_ease-in-out_infinite] bg-gradient-to-r from-indigo-500 via-cyan-400 to-indigo-500" />
          </div>
        )}

        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-5">
            <Link
              href="/dashboard"
              onClick={(e) => handleNav(e, "/")}
              className="flex items-center gap-2.5 font-semibold tracking-tight text-white"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-[11px] font-bold text-white shadow-sm">
                FF
              </span>
              <span className="text-sm font-semibold text-white">FlowForge</span>
              <span className="hidden rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-block">
                WORKSPACE
              </span>
            </Link>

            <nav className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? activePath === "/"
                    : activePath.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch
                    onClick={(e) => handleNav(e, item.href)}
                    className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-zinc-800/90 text-white"
                        : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? "text-indigo-400" : ""}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 md:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Neon Postgres</span>
            </div>

            <button
              type="button"
              onClick={() => setAuthModal("login")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => setAuthModal("register")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Register</span>
            </button>
          </div>
        </div>
      </header>

      {/* Product Auth Placeholder Modal (ready for NextAuth/Clerk later) */}
      {authModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#111116] p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {authModal === "login" ? "Sign in to FlowForge" : "Create FlowForge Account"}
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Workspace authentication (NextAuth / Clerk) can be wired here when deploying
                  multi-user workspaces.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModal(null)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs text-zinc-400">
              Currently running in <strong className="text-zinc-200">Personal Workspace</strong>{" "}
              mode backed by your Neon PostgreSQL database.
            </div>
            <button
              type="button"
              onClick={() => setAuthModal(null)}
              className="mt-5 w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Continue in Personal Workspace
            </button>
          </div>
        </div>
      )}
    </>
  );
}
