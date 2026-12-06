"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { animated, useSpring, useTransition as useSpringTransition } from "@react-spring/web";
import {
  Activity,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Plug,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { logoutStudio } from "@/store/studioSlice";
import { LoginScreen } from "@/components/LoginScreen";
import { AgentModelIcon } from "@/components/icons/BrandIcons";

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

  // Hover-to-expand, 2s-delay collapse
  const [expanded, setExpanded] = useState(false);
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const { user, authChecked, agents, flows } = useAppSelector((s) => s.studio);
  const activePath = isPending && pendingPath ? pendingPath : pathname;

  useEffect(() => {
    const saved = localStorage.getItem("ff_theme");
    const isDark = saved === "dark";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  function toggleTheme() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ff_theme", next ? "dark" : "light");
  }

  function handleMouseEnterSidebar() {
    if (collapseTimerRef.current) {
      clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
    setExpanded(true);
    setFlyoutOpen(false);
  }

  function handleMouseLeaveSidebar() {
    if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
    collapseTimerRef.current = setTimeout(() => {
      setExpanded(false);
    }, 2000);
  }

  useEffect(() => {
    return () => {
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
    };
  }, []);

  const isStudioTreeActive = studioTreeItems.some((item) =>
    item.href === "/" ? activePath === "/" : activePath.startsWith(item.href)
  );

  const sidebarSpring = useSpring({
    width: expanded ? 244 : 84,
    config: { mass: 0.9, tension: 260, friction: 26 },
  });

  const treeSpring = useSpring({
    height: expanded ? 104 : 0,
    opacity: expanded ? 1 : 0,
    config: { mass: 0.85, tension: 280, friction: 26 },
  });

  const flyoutTransition = useSpringTransition(!expanded && flyoutOpen, {
    from: { opacity: 0, x: -8, scale: 0.95 },
    enter: { opacity: 1, x: 0, scale: 1 },
    leave: { opacity: 0, x: -6, scale: 0.97 },
    config: { tension: 360, friction: 26 },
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
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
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

  const renderSidebarCard = (isExpanded: boolean) => (
    <div className="canvas-card relative flex h-full flex-col justify-between rounded-2xl p-2.5">
      <div className="space-y-3.5">
        {/* Top Brand Mark */}
        <Link
          href="/"
          onClick={(e) => handleNav(e, "/")}
          className="flex h-10 items-center gap-2.5 px-0.5"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white shadow-xs">
            FF
          </span>
          {isExpanded && (
            <div className="overflow-hidden whitespace-nowrap">
              <div className="font-display text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
                FlowForge
              </div>
              <div className="text-[10px] text-zinc-400">AI Studio</div>
            </div>
          )}
        </Link>

        {/* Morphing Search Bar */}
        <div
          className={`flex h-9 items-center rounded-xl border border-[#E4E2DA] bg-[#F8F8F6] transition-all dark:border-[#2C2C38] dark:bg-[#14141A] ${
            isExpanded ? "px-2.5" : "mx-auto w-9 justify-center px-0"
          }`}
        >
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
          {isExpanded && (
            <>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
                className="ml-2 w-full bg-transparent text-xs text-zinc-800 placeholder-zinc-400 outline-none dark:text-zinc-200"
              />
              <span className="ml-1 shrink-0 rounded border border-[#E4E2DA] bg-white px-1.5 py-0.5 font-mono text-[9px] text-zinc-400 dark:border-[#2C2C38] dark:bg-[#1C1C24]">
                ⌘K
              </span>
            </>
          )}
        </div>

        {/* MAIN Section */}
        <div className="border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
          <div
            className={`mb-1.5 text-[9px] font-semibold uppercase tracking-wider text-zinc-400 ${
              isExpanded ? "px-2.5" : "text-center"
            }`}
          >
            Main
          </div>

          <div className="space-y-1">
            {/* Studio Tree Parent */}
            <div
              className="relative"
              onMouseEnter={() => !isExpanded && setFlyoutOpen(true)}
              onMouseLeave={() => !isExpanded && setFlyoutOpen(false)}
            >
              <button
                type="button"
                onClick={() => router.push("/")}
                className={`flex h-9 w-full items-center rounded-xl text-xs font-medium transition ${
                  isExpanded ? "justify-between px-1" : "justify-center px-0"
                } ${
                  isStudioTreeActive
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center">
                    <LayoutGrid className="h-4 w-4" />
                  </span>
                  {isExpanded && <span className="whitespace-nowrap">Studio</span>}
                </span>
                {isExpanded && (
                  <span className="pr-2 font-mono text-[10px] text-zinc-400">{flows.length}</span>
                )}
              </button>

              {/* Animated Inline Tree-Branch Submenu */}
              <animated.div
                style={treeSpring}
                className="overflow-hidden"
              >
                <div className="relative ml-5 mt-1 space-y-0.5 border-l border-zinc-200 pl-3 dark:border-zinc-700">
                  {studioTreeItems.map((sub) => {
                    const active =
                      sub.href === "/" ? activePath === "/" : activePath.startsWith(sub.href);
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        prefetch
                        onClick={(e) => handleNav(e, sub.href)}
                        className={`relative flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                          active
                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                            : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
                        }`}
                      >
                        <span className="absolute -left-3 top-1/2 h-px w-2.5 bg-zinc-200 dark:bg-zinc-700" />
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              </animated.div>

              {/* Floating Flyout Submenu when collapsed */}
              {flyoutTransition((style, show) =>
                show ? (
                  <animated.div
                    style={{
                      opacity: style.opacity,
                      transform: style.x.to(
                        (x) => `translateX(${x}px) scale(${style.scale.get()})`
                      ),
                    }}
                    className="canvas-card absolute top-0 left-full z-50 ml-3 w-44 rounded-2xl p-2.5 shadow-xl"
                  >
                    <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Studio
                    </div>
                    <div className="relative ml-2 space-y-0.5 border-l border-zinc-200 pl-3 dark:border-zinc-700">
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
                                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                                : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05]"
                            }`}
                          >
                            <span className="absolute -left-3 top-1/2 h-px w-2.5 bg-zinc-200 dark:bg-zinc-700" />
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
                  className={`flex h-9 items-center rounded-xl text-xs font-medium transition ${
                    isExpanded ? "gap-2 px-1" : "justify-center px-0"
                  } ${
                    active
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
                  }`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center">
                    <Icon className="h-4 w-4" />
                  </span>
                  {isExpanded && <span className="whitespace-nowrap">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        </div>

        {/* AGENTS Section with real AI model icons */}
        <div className="border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
          <div
            className={`mb-1.5 flex items-center ${
              isExpanded ? "justify-between px-2.5" : "justify-center"
            }`}
          >
            <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
              Agents
            </span>
            {isExpanded && (
              <Link
                href="/agents"
                onClick={(e) => handleNav(e, "/agents")}
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.06] dark:hover:text-white"
                title="Open Agent Studio"
              >
                <Plus className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <div className="space-y-1">
            {filteredAgents.map((ag, idx) => {
              const dotColor = idx % 2 === 0 ? "bg-emerald-500" : "bg-amber-500";
              return (
                <Link
                  key={ag.id}
                  href="/agents"
                  onClick={(e) => handleNav(e, "/agents")}
                  title={`${ag.name} (${ag.model})`}
                  className={`flex h-9 items-center rounded-xl text-xs text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.05] dark:hover:text-white ${
                    isExpanded ? "gap-2 px-1" : "justify-center px-0"
                  }`}
                >
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E4E2DA] bg-white dark:border-[#2C2C38] dark:bg-[#14141A]">
                    <AgentModelIcon model={ag.model} className="h-4 w-4" />
                    <span
                      className={`absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border border-white dark:border-[#191920] ${dotColor}`}
                    />
                  </span>
                  {isExpanded && <span className="truncate font-medium">{ag.name}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer: Theme Toggle + Profile Card */}
      <div className="space-y-2 border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
        <button
          type="button"
          onClick={toggleTheme}
          title={darkMode ? "Switch to Light Canvas" : "Switch to Dark Canvas"}
          className={`flex h-9 w-full items-center rounded-xl text-xs font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white ${
            isExpanded ? "gap-2 px-1" : "justify-center px-0"
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center">
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </span>
          {isExpanded && (
            <span className="whitespace-nowrap">{darkMode ? "Light Canvas" : "Dark Canvas"}</span>
          )}
        </button>

        <div
          className={`flex items-center rounded-xl border border-[#E4E2DA] bg-[#FAFAFA] dark:border-[#2C2C38] dark:bg-[#14141A] ${
            isExpanded ? "justify-between px-2 py-2" : "mx-auto h-10 w-10 justify-center p-0"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-[11px] font-bold text-white">
              {initials || "U"}
            </span>
            {isExpanded && (
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                  {user.name}
                </div>
                <div className="truncate text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
                  Creator
                </div>
              </div>
            )}
          </div>
          {isExpanded && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign Out"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-200/70 hover:text-red-600 disabled:opacity-50 dark:hover:bg-white/[0.08]"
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
        <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-indigo-100 dark:bg-indigo-950">
          <div className="h-full w-1/2 animate-pulse bg-indigo-600" />
        </div>
      )}

      {/* Mobile Header */}
      <div className="flex h-13 items-center justify-between border-b border-[#E4E2DA] bg-white px-4 dark:border-[#2C2C38] dark:bg-[#191920] lg:hidden">
        <Link href="/" className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-white">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-[11px] font-bold text-white">
            FF
          </span>
          <span className="font-display text-sm">FlowForge</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-[#E4E2DA] p-1.5 text-zinc-600 dark:border-[#2C2C38] dark:text-zinc-300"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="rounded-lg border border-[#E4E2DA] p-1.5 text-zinc-700 dark:border-[#2C2C38] dark:text-zinc-200"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Hover-Expand / 2s-Collapse Desktop Floating Sidebar Rail */}
      <animated.aside
        style={sidebarSpring}
        onMouseEnter={handleMouseEnterSidebar}
        onMouseLeave={handleMouseLeaveSidebar}
        className="relative hidden shrink-0 p-3 lg:block"
      >
        <div className="sticky top-3 h-[calc(100vh-24px)]">{renderSidebarCard(expanded)}</div>
      </animated.aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-68 p-3">{renderSidebarCard(true)}</div>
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
