"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { animated, useSpring, useTransition as useSpringTransition } from "@react-spring/web";
import {
  Activity,
  Bot,
  GitBranch,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Plug,
  Search,
  Settings,
  Sun,
  Wrench,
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

function SlidingNavIndicator({
  top,
  visible,
}: {
  top: number;
  visible: boolean;
}) {
  const spring = useSpring({
    top,
    opacity: visible ? 1 : 0,
    config: { mass: 0.75, tension: 320, friction: 24 },
  });
  return (
    <animated.span
      style={spring}
      aria-hidden="true"
      className="pointer-events-none absolute left-0 z-20 h-4 w-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400"
    />
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Hover-to-expand, 350ms-delay collapse
  const [expanded, setExpanded] = useState(false);
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const navListRef = useRef<HTMLDivElement>(null);
  const [indicatorPos, setIndicatorPos] = useState<{ top: number; visible: boolean }>({
    top: 10,
    visible: false,
  });
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const { user, authChecked, agents, flows, tools } = useAppSelector((s) => s.studio);
  const activePath = pathname;

  useEffect(() => {
    const saved = localStorage.getItem("ff_theme");
    const isDark = saved === "dark";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  // Cmd+K / Ctrl+K focuses global search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setExpanded(true);
        setTimeout(() => searchInputRef.current?.focus(), 60);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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
      setSearchQuery("");
    }, 350);
  }

  useEffect(() => {
    return () => {
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
    };
  }, []);

  const isStudioTreeActive = studioTreeItems.some((item) =>
    item.href === "/" ? activePath === "/" : activePath.startsWith(item.href)
  );

  useEffect(() => {
    function updateIndicator() {
      const container = navListRef.current;
      if (!container) return;
      const activeEl = container.querySelector<HTMLElement>('[data-nav-active="true"]');
      if (!activeEl) {
        setIndicatorPos((prev) => ({ ...prev, visible: false }));
        return;
      }
      const cRect = container.getBoundingClientRect();
      const eRect = activeEl.getBoundingClientRect();
      const top = eRect.top - cRect.top + (eRect.height - 16) / 2;
      setIndicatorPos({ top, visible: true });
    }
    updateIndicator();
    const t = setTimeout(updateIndicator, 220);
    return () => clearTimeout(t);
  }, [activePath, expanded, user]);

  // Liquid spring physics
  const sidebarSpring = useSpring({
    width: expanded ? 244 : 84,
    config: { mass: 1, tension: 210, friction: 20 },
  });

  const treeSpring = useSpring({
    height: expanded ? 104 : 0,
    opacity: expanded ? 1 : 0,
    config: { mass: 0.9, tension: 220, friction: 20 },
  });

  const flyoutTransition = useSpringTransition(!expanded && flyoutOpen, {
    from: { opacity: 0, x: -10, scale: 0.94 },
    enter: { opacity: 1, x: 0, scale: 1 },
    leave: { opacity: 0, x: -8, scale: 0.96 },
    config: { mass: 0.85, tension: 260, friction: 22 },
  });

  function closeNavMenus() {
    setMobileOpen(false);
    setFlyoutOpen(false);
    setSearchQuery("");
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

  const q = searchQuery.trim().toLowerCase();
  const searchResults = q
    ? [
        ...agents
          .filter((a) => a.name.toLowerCase().includes(q))
          .map((a) => ({
            id: a.id,
            label: a.name,
            sub: `Agent · ${a.model}`,
            href: `/agents?agentId=${a.id}`,
            icon: <AgentModelIcon model={a.model} className="h-3.5 w-3.5" />,
          })),
        ...flows
          .filter((f) => f.name.toLowerCase().includes(q))
          .map((f) => ({
            id: f.id,
            label: f.name,
            sub: `Workflow · ${f.nodes?.length ?? 0} nodes`,
            href: `/flows?flowId=${f.id}`,
            icon: <GitBranch className="h-3.5 w-3.5 text-emerald-600" />,
          })),
        ...tools
          .filter((t) => t.name.toLowerCase().includes(q))
          .map((t) => ({
            id: t.id,
            label: t.name,
            sub: "Tool",
            href: "/integrations",
            icon: <Wrench className="h-3.5 w-3.5 text-sky-600" />,
          })),
      ].slice(0, 6)
    : [];

  const renderSidebarCard = (isExpanded: boolean) => (
    <div className="canvas-card relative flex h-full flex-col justify-between rounded-2xl p-2.5">
      <div className="space-y-3.5">
        {/* Top Brand Mark */}
        <Link
          href="/"
          onClick={closeNavMenus}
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

        {/* Global Command Search (Contracts to square icon button when collapsed) */}
        <div className="relative">
          <div
            className={`canvas-subcard flex h-9 items-center rounded-xl transition-all ${
              isExpanded ? "px-2.5" : "mx-auto w-9 justify-center px-0"
            }`}
          >
            <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            {isExpanded && (
              <>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Jump to..."
                  className="ml-2 w-full bg-transparent text-xs text-zinc-800 placeholder-zinc-400 outline-none dark:text-zinc-200"
                />
                <span className="canvas-card ml-1 shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
                  ⌘K
                </span>
              </>
            )}
          </div>

          {isExpanded && q.length > 0 && (
            <div className="canvas-card absolute left-0 right-0 top-10 z-50 rounded-xl p-1.5 shadow-xl">
              {searchResults.length === 0 ? (
                <div className="px-2.5 py-2 text-[11px] text-zinc-400">
                  No matching agents, flows, or tools
                </div>
              ) : (
                searchResults.map((res) => (
                  <Link
                    key={`${res.sub}-${res.id}`}
                    href={res.href}
                    onClick={closeNavMenus}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-indigo-50 dark:hover:bg-indigo-500/15"
                  >
                    <span className="shrink-0">{res.icon}</span>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-zinc-900 dark:text-white">
                        {res.label}
                      </div>
                      <div className="truncate text-[10px] text-zinc-400">{res.sub}</div>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}
        </div>

        {/* WORKSPACE Section */}
        <div className="border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
          <div
            className={`mb-1.5 text-[9px] font-semibold uppercase tracking-wider text-zinc-400 ${
              isExpanded ? "px-2.5" : "text-center"
            }`}
          >
            Studio
          </div>

          <div ref={navListRef} className="relative space-y-1">
            <SlidingNavIndicator top={indicatorPos.top} visible={indicatorPos.visible} />
            {/* Studio Tree Parent */}
            <div
              className="relative"
              onMouseEnter={() => !isExpanded && setFlyoutOpen(true)}
              onMouseLeave={() => !isExpanded && setFlyoutOpen(false)}
            >
              <Link
                href="/"
                onClick={closeNavMenus}
                data-nav-active={!isExpanded && isStudioTreeActive ? "true" : undefined}
                className={`relative flex h-9 w-full items-center rounded-xl text-xs font-medium transition-colors duration-200 ${
                  isExpanded ? "justify-between px-1" : "justify-center px-0"
                } ${
                  isStudioTreeActive
                    ? "font-semibold text-indigo-700 dark:text-indigo-300"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
                }`}
              >
                <span className="relative z-10 flex items-center gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center">
                    <LayoutGrid className="h-4 w-4" />
                  </span>
                  {isExpanded && <span className="whitespace-nowrap">Workspace</span>}
                </span>
                {isExpanded && (
                  <span className="relative z-10 pr-2 font-mono text-[10px] text-zinc-400">{flows.length}</span>
                )}
              </Link>

              {/* Animated Inline Tree-Branch Submenu */}
              <animated.div style={treeSpring} className="overflow-hidden">
                <div className="relative ml-5 mt-1 space-y-0.5 border-l border-zinc-200 pl-3 dark:border-zinc-700">
                  {studioTreeItems.map((sub) => {
                    const active =
                      sub.href === "/" ? activePath === "/" : activePath.startsWith(sub.href);
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={closeNavMenus}
                        data-nav-active={isExpanded && active ? "true" : undefined}
                        className={`relative flex items-center rounded-lg px-2.5 py-1.5 text-xs whitespace-nowrap transition-colors duration-200 ${
                          active
                            ? "font-semibold text-indigo-700 dark:text-indigo-300"
                            : "font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
                        }`}
                      >
                        <span className="absolute -left-3 top-1/2 h-px w-2.5 bg-zinc-200 dark:bg-zinc-700" />
                        <span className="relative z-10">{sub.label}</span>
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
                      Workspace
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
                            onClick={closeNavMenus}
                            className={`relative block rounded-lg px-2.5 py-1.5 text-xs transition ${
                              active
                                ? "font-semibold text-indigo-700 dark:text-indigo-300"
                                : "font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05]"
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
                  title={item.label}
                  onClick={closeNavMenus}
                  data-nav-active={active ? "true" : undefined}
                  className={`relative flex h-9 items-center rounded-xl text-xs transition-colors duration-200 ${
                    isExpanded ? "gap-2 px-1" : "justify-center px-0"
                  } ${
                    active
                      ? "font-semibold text-indigo-700 dark:text-indigo-300"
                      : "font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
                  }`}
                >
                  <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center">
                    <Icon className="h-4 w-4" />
                  </span>
                  {isExpanded && <span className="relative z-10 whitespace-nowrap">{item.label}</span>}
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
          className={`canvas-subcard flex items-center rounded-xl ${
            isExpanded ? "justify-between px-2 py-2" : "mx-auto h-10 w-10 justify-center p-0"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {user.avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-7 w-7 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-[11px] font-bold text-white">
                {initials || "U"}
              </span>
            )}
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
      {/* Mobile Header */}
      <div className="canvas-card flex h-13 items-center justify-between rounded-none border-x-0 border-t-0 px-4 lg:hidden">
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
            className="canvas-subcard rounded-lg p-1.5 text-zinc-600 dark:text-zinc-300"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="canvas-subcard rounded-lg p-1.5 text-zinc-700 dark:text-zinc-200"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Hover-Expand / 350ms-Collapse Desktop Floating Sidebar Rail */}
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
