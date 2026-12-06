"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { animated, useSpring, useTransition as useSpringTransition } from "@react-spring/web";
import {
  Activity,
  Bot,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Plug,
  Plus,
  Search,
  Settings,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { logoutStudio } from "@/store/studioSlice";
import { LoginScreen } from "@/components/LoginScreen";

const studioTreeItems = [
  { href: "/", label: "Overview" },
  { href: "/agents", label: "Agent Studio" },
  { href: "/flows", label: "Flow Canvas" },
];

const secondaryItems = [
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
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const { user, authChecked, agents, flows } = useAppSelector((s) => s.studio);
  const activePath = isPending && pendingPath ? pendingPath : pathname;

  const isStudioTreeActive = studioTreeItems.some((item) =>
    item.href === "/" ? activePath === "/" : activePath.startsWith(item.href)
  );

  const sidebarSpring = useSpring({
    width: collapsed ? 76 : 244,
    config: { tension: 320, friction: 28 },
  });

  const labelSpring = useSpring({
    opacity: collapsed ? 0 : 1,
    x: collapsed ? -6 : 0,
    config: { tension: 340, friction: 28 },
  });

  const flyoutTransition = useSpringTransition(collapsed && flyoutOpen, {
    from: { opacity: 0, x: -8, scale: 0.96 },
    enter: { opacity: 1, x: 0, scale: 1 },
    leave: { opacity: 0, x: -6, scale: 0.97 },
    config: { tension: 380, friction: 28 },
  });

  function handleNav(e: React.MouseEvent, href: string) {
    e.preventDefault();
    setMobileOpen(false);
    setFlyoutOpen(false);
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
        <div className="flex items-center gap-3 text-sm text-zinc-500">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-900" />
          <span>Loading FlowForge...</span>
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

  const filteredAgents = searchQuery.trim()
    ? agents.filter((a) => a.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : agents.slice(0, 3);

  const renderSidebarCard = (isCollapsed: boolean, showToggle: boolean) => (
    <div className="relative flex h-full flex-col justify-between rounded-2xl border border-[#E4E2DA] bg-white p-3 shadow-[0_6px_28px_-6px_rgba(24,24,27,0.08)]">
      {/* Dribbble-style circular edge toggle button aligned with top logo */}
      {showToggle && (
        <button
          type="button"
          onClick={() => {
            setCollapsed((c) => !c);
            setFlyoutOpen(false);
          }}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3.5 top-5 z-30 flex h-7 w-7 items-center justify-center rounded-full border border-[#E4E2DA] bg-white text-zinc-600 shadow-md transition hover:border-zinc-400 hover:text-zinc-900"
        >
          {isCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      <div className="space-y-4">
        {/* Top Brand Mark */}
        <Link
          href="/"
          onClick={(e) => handleNav(e, "/")}
          className={`flex items-center gap-2.5 px-1 pt-1 ${
            isCollapsed ? "justify-center" : ""
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-xs font-bold text-white">
            FF
          </span>
          {!isCollapsed && (
            <animated.div style={labelSpring} className="overflow-hidden whitespace-nowrap">
              <div className="font-display text-sm font-bold tracking-tight text-zinc-900">
                FlowForge
              </div>
              <div className="text-[10px] text-zinc-400">AI Studio</div>
            </animated.div>
          )}
        </Link>

        {/* Morphing Search Bar (Contracts to square icon button when collapsed) */}
        <div
          className={`flex items-center rounded-xl border border-[#E4E2DA] bg-[#F8F8F6] transition-all ${
            isCollapsed ? "mx-auto h-9 w-9 justify-center p-0" : "h-9 justify-between px-2.5"
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (isCollapsed) setCollapsed(false);
            }}
            className="flex items-center gap-2 text-zinc-400"
            title="Search"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
          </button>
          {!isCollapsed && (
            <>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
                className="ml-2 w-full bg-transparent text-xs text-zinc-800 placeholder-zinc-400 outline-none"
              />
              <span className="ml-1 shrink-0 rounded border border-[#E4E2DA] bg-white px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
                ⌘K
              </span>
            </>
          )}
        </div>

        {/* MAIN Section */}
        <div className="border-t border-[#EFECE6] pt-3">
          <div
            className={`mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 ${
              isCollapsed ? "text-center" : "px-2"
            }`}
          >
            Main
          </div>

          <div className="space-y-1">
            {/* Studio Tree Parent */}
            <div
              className="relative"
              onMouseEnter={() => isCollapsed && setFlyoutOpen(true)}
              onMouseLeave={() => isCollapsed && setFlyoutOpen(false)}
            >
              <button
                type="button"
                onClick={() => {
                  if (isCollapsed) {
                    setFlyoutOpen((o) => !o);
                  } else {
                    router.push("/");
                  }
                }}
                className={`flex w-full items-center ${
                  isCollapsed ? "justify-center px-0 py-2" : "justify-between px-2.5 py-2"
                } rounded-xl text-xs font-medium transition ${
                  isStudioTreeActive
                    ? "bg-[#F4F4F5] text-zinc-900"
                    : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutGrid className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span>Studio</span>}
                </span>
                {!isCollapsed && (
                  <span className="font-mono text-[10px] text-zinc-400">{flows.length}</span>
                )}
              </button>

              {/* Inline Tree-Branch Submenu (Expanded) */}
              {!isCollapsed && (
                <div className="relative ml-4 mt-1 space-y-0.5 border-l border-zinc-200 pl-3">
                  {studioTreeItems.map((sub) => {
                    const active =
                      sub.href === "/" ? activePath === "/" : activePath.startsWith(sub.href);
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        prefetch
                        onClick={(e) => handleNav(e, sub.href)}
                        className={`relative flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                          active
                            ? "bg-[#F4F4F5] text-zinc-900"
                            : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                        }`}
                      >
                        <span className="absolute -left-3 top-1/2 h-px w-2.5 bg-zinc-200" />
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              )}

              {/* Floating Flyout Submenu (Collapsed — matches Dribbble shot) */}
              {flyoutTransition((style, show) =>
                show ? (
                  <animated.div
                    style={{
                      opacity: style.opacity,
                      transform: style.x.to(
                        (x) => `translateX(${x}px) scale(${style.scale.get()})`
                      ),
                    }}
                    className="absolute top-0 left-full z-50 ml-3 w-44 rounded-2xl border border-[#E4E2DA] bg-white p-2.5 shadow-xl"
                  >
                    <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Studio
                    </div>
                    <div className="relative ml-2 space-y-0.5 border-l border-zinc-200 pl-3">
                      {studioTreeItems.map((sub) => {
                        const active =
                          sub.href === "/"
                            ? activePath === "/"
                            : activePath.startsWith(sub.href);
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            prefetch
                            onClick={(e) => handleNav(e, sub.href)}
                            className={`relative block rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                              active
                                ? "bg-[#F4F4F5] text-zinc-900"
                                : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                            }`}
                          >
                            <span className="absolute -left-3 top-1/2 h-px w-2.5 bg-zinc-200" />
                            {sub.label}
                          </Link>
                        );
                      })}
                    </div>
                  </animated.div>
                ) : null
              )}
            </div>

            {secondaryItems.map((item) => {
              const Icon = item.icon;
              const active = activePath.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  title={item.label}
                  onClick={(e) => handleNav(e, item.href)}
                  className={`flex items-center ${
                    isCollapsed ? "justify-center px-0 py-2" : "gap-2.5 px-2.5 py-2"
                  } rounded-xl text-xs font-medium transition ${
                    active
                      ? "bg-[#F4F4F5] text-zinc-900"
                      : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span>{item.label}</span>}
                </Link>
              );
            })}
          </div>
        </div>

        {/* AGENTS Section (mirrors MESSAGES avatar list in Dribbble shot) */}
        <div className="border-t border-[#EFECE6] pt-3">
          <div
            className={`mb-2 flex items-center ${
              isCollapsed ? "justify-center" : "justify-between px-2"
            }`}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Agents
            </span>
            {!isCollapsed && (
              <Link
                href="/agents"
                onClick={(e) => handleNav(e, "/agents")}
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                title="Open Agent Studio"
              >
                <Plus className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <div className="space-y-1">
            {filteredAgents.map((ag, idx) => {
              const agInitials = ag.name
                .split(" ")
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const dotColor = idx % 2 === 0 ? "bg-emerald-500" : "bg-amber-500";
              return (
                <Link
                  key={ag.id}
                  href="/agents"
                  onClick={(e) => handleNav(e, "/agents")}
                  title={ag.name}
                  className={`flex items-center ${
                    isCollapsed ? "justify-center py-1.5" : "gap-2.5 px-2 py-1.5"
                  } rounded-xl text-xs text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900`}
                >
                  <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#E4E2DA] bg-zinc-100 text-[10px] font-semibold text-zinc-800">
                    {agInitials}
                    <span
                      className={`absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border border-white ${dotColor}`}
                    />
                  </span>
                  {!isCollapsed && <span className="truncate font-medium">{ag.name}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Profile Card */}
      <div className="border-t border-[#EFECE6] pt-3">
        <div
          className={`flex items-center ${
            isCollapsed ? "justify-center p-1.5" : "justify-between px-2.5 py-2"
          } rounded-xl border border-[#E4E2DA] bg-[#FAFAFA]`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-[11px] font-bold text-white">
              {initials || "U"}
            </span>
            {!isCollapsed && (
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-semibold text-zinc-900">{user.name}</div>
                <div className="truncate text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
                  Creator
                </div>
              </div>
            )}
          </div>
          {!isCollapsed && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign Out"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-200/70 hover:text-red-600 disabled:opacity-50"
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {isPending && (
        <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-zinc-200">
          <div className="h-full w-1/2 animate-pulse bg-zinc-900" />
        </div>
      )}

      {/* Mobile Header */}
      <div className="flex h-13 items-center justify-between border-b border-[#E4E2DA] bg-white px-4 lg:hidden">
        <Link href="/" className="flex items-center gap-2 font-semibold text-zinc-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-[11px] font-bold text-white">
            FF
          </span>
          <span className="font-display text-sm">FlowForge</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="rounded-lg border border-[#E4E2DA] p-1.5 text-zinc-700"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Desktop Floating Sidebar Rail */}
      <animated.aside
        style={sidebarSpring}
        className="relative hidden shrink-0 p-3 lg:block"
      >
        <div className="sticky top-3 h-[calc(100vh-24px)]">
          {renderSidebarCard(collapsed, true)}
        </div>
      </animated.aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-68 p-3">{renderSidebarCard(false, false)}</div>
          <div
            className="flex-1 bg-zinc-950/30"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
