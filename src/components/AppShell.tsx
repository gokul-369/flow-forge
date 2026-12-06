"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { animated, useSpring } from "@react-spring/web";
import {
  Activity,
  Bot,
  GitBranch,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Settings,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { logoutStudio } from "@/store/studioSlice";
import { LoginScreen } from "@/components/LoginScreen";

const navItems = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/agents", label: "Agent Studio", icon: Bot },
  { href: "/flows", label: "Flow Canvas", icon: GitBranch },
  { href: "/runs", label: "Execution Runs", icon: Activity },
  { href: "/integrations", label: "AI & Tools", icon: Plug },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isPending, startTransition] = useTransition();
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const { user, authChecked, agents, flows, integrations, metrics } = useAppSelector(
    (s) => s.studio
  );
  const activePath = isPending && pendingPath ? pendingPath : pathname;

  const activeNavHref =
    navItems.find((item) =>
      item.href === "/" ? activePath === "/" : activePath.startsWith(item.href)
    )?.href ?? "/";

  const navLinkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pillPos, setPillPos] = useState({ top: 0, height: 40, ready: false });

  useEffect(() => {
    const el = navLinkRefs.current[activeNavHref];
    if (el) {
      setPillPos({ top: el.offsetTop, height: el.offsetHeight, ready: true });
    }
  }, [activeNavHref, collapsed, user]);

  const sidebarSpring = useSpring({
    width: collapsed ? 74 : 240,
    config: { tension: 340, friction: 30 },
  });

  const navPillSpring = useSpring({
    top: pillPos.top,
    height: pillPos.height,
    opacity: pillPos.ready ? 1 : 0,
    config: { tension: 360, friction: 30 },
  });

  function handleNav(e: React.MouseEvent, href: string) {
    e.preventDefault();
    setMobileOpen(false);
    if (href === pathname) return;
    setPendingPath(href);
    startTransition(() => {
      router.push(href);
    });
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      dispatch(logoutStudio());
    } finally {
      setLoggingOut(false);
    }
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-[#7C5CFF]" />
          <span>Loading FlowForge Studio...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const initials = user.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const renderSidebar = (measureRefs: boolean, isCollapsed: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#0d0e16]/90 p-3 backdrop-blur-2xl">
      <div>
        {/* Brand Header */}
        <div
          className={`mb-6 flex items-center ${
            isCollapsed ? "justify-center" : "justify-between"
          } rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 py-2.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]`}
        >
          <Link
            href="/"
            onClick={(e) => handleNav(e, "/")}
            className="flex items-center gap-2.5 overflow-hidden"
            title="FlowForge"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7C5CFF] to-[#C084FC] text-[11px] font-bold text-white shadow-[0_0_18px_rgba(124,92,255,0.45)]">
              FF
            </span>
            {!isCollapsed && (
              <div className="leading-tight whitespace-nowrap">
                <div className="text-xs font-semibold text-white">FlowForge</div>
                <div className="text-[10px] text-zinc-400">Studio</div>
              </div>
            )}
          </Link>
        </div>

        {/* Nav Section with Sliding Spring Pill */}
        {!isCollapsed && (
          <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Workspace
          </div>
        )}
        <nav className="relative space-y-1">
          {measureRefs && (
            <animated.div
              style={navPillSpring}
              className="pointer-events-none absolute inset-x-0 rounded-xl border border-[#7C5CFF]/45 bg-gradient-to-r from-[#7C5CFF]/25 to-[#C084FC]/10 shadow-[0_0_20px_rgba(124,92,255,0.18)]"
            />
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === activeNavHref;
            const count =
              item.href === "/agents"
                ? agents.length
                : item.href === "/flows"
                ? flows.length
                : item.href === "/runs"
                ? metrics.totalRuns
                : item.href === "/integrations"
                ? integrations.length
                : null;

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                title={item.label}
                ref={
                  measureRefs
                    ? (el) => {
                        navLinkRefs.current[item.href] = el;
                      }
                    : undefined
                }
                onClick={(e) => handleNav(e, item.href)}
                className={`relative z-10 flex items-center ${
                  isCollapsed ? "justify-center px-2" : "justify-between px-3"
                } rounded-xl py-2.5 text-[13px] font-medium transition-colors ${
                  active ? "text-white" : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      active ? "text-[#C084FC]" : "text-zinc-500"
                    }`}
                  />
                  {!isCollapsed && <span className="whitespace-nowrap">{item.label}</span>}
                </span>
                {!isCollapsed && count !== null && count > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                      active
                        ? "bg-[#7C5CFF]/30 text-white"
                        : "border border-white/[0.06] bg-white/[0.04] text-zinc-400"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Collapse Toggle + Logged-in User + Sign Out */}
      <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
        {measureRefs && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`flex w-full items-center ${
              isCollapsed ? "justify-center px-2" : "gap-2.5 px-3"
            } rounded-xl py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-200`}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">Collapse</span>
              </>
            )}
          </button>
        )}

        <div
          className={`flex items-center ${
            isCollapsed ? "flex-col gap-2" : "justify-between gap-2"
          } rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7C5CFF]/25 text-xs font-bold text-[#C084FC]">
              {initials || "U"}
            </span>
            {!isCollapsed && (
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-semibold text-white">{user.name}</div>
                <div className="truncate text-[10px] text-zinc-400">{user.email}</div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign Out"
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.08] hover:text-red-400 disabled:opacity-50"
          >
            {loggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Top transition progress bar */}
      {isPending && (
        <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-[#7C5CFF]/20">
          <div className="h-full w-1/2 animate-pulse bg-gradient-to-r from-[#7C5CFF] via-[#C084FC] to-cyan-400" />
        </div>
      )}

      {/* Mobile Header */}
      <div className="flex h-13 items-center justify-between border-b border-white/[0.08] bg-[#0d0e16]/90 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/" className="flex items-center gap-2 font-semibold text-white">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#7C5CFF] to-[#C084FC] text-[11px] font-bold">
            FF
          </span>
          <span className="text-sm">FlowForge</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="rounded-lg border border-white/[0.08] p-1.5 text-zinc-300"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Collapsible Desktop Left Sidebar Rail */}
      <animated.aside
        style={sidebarSpring}
        className="hidden shrink-0 overflow-hidden border-r border-white/[0.08] lg:block"
      >
        <div className="sticky top-0 h-screen">{renderSidebar(true, collapsed)}</div>
      </animated.aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 border-r border-white/[0.08] bg-[#0d0e16]">
            {renderSidebar(false, false)}
          </div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
