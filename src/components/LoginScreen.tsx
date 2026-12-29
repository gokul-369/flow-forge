"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { animated, useSpring } from "@react-spring/web";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  GitFork,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
  Webhook,
  Zap,
} from "lucide-react";
import { CanvasBoardBackdrop } from "@/components/auth/CanvasBoardBackdrop";
import { CustomInput } from "@/components/ui/CustomInput";
import { SpringCollapse, SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { FlowForgeLogo, GitHubIcon, GoogleIcon } from "@/components/icons/BrandIcons";
import { useAppDispatch } from "@/store";
import { fetchStudioData, setUser } from "@/store/studioSlice";

type AuthMode = "login" | "register" | "forgot";

function SpatialDagFlank() {
  const leftRef = useRef<HTMLDivElement | null>(null);
  const rightRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;
    let lastNow = performance.now();

    const onMove = (e: PointerEvent) => {
      targetX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      targetY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const tick = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      const damp = 1 - Math.exp(-4.5 * dt);
      curX += (targetX - curX) * damp;
      curY += (targetY - curY) * damp;

      if (leftRef.current) {
        leftRef.current.style.transform = `translate3d(${curX * -14}px, ${curY * -10}px, 0) rotateY(${curX * 3.5}deg) rotateX(${curY * -2.5}deg)`;
      }
      if (rightRef.current) {
        rightRef.current.style.transform = `translate3d(${curX * 16}px, ${curY * 12}px, 0) rotateY(${curX * 3.5}deg) rotateX(${curY * -2.5}deg)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 hidden overflow-hidden xl:block"
      style={{ perspective: "1200px" }}
    >
      {/* Subtle curved energy beams flowing behind the central glass portal */}
      <svg
        className="absolute inset-0 h-full w-full opacity-55 dark:opacity-75"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="ffEdgeLeft" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="ffEdgeRight" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.06" />
            <stop offset="45%" stopColor="#f59e0b" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <path
          d="M 160 285 C 340 285, 360 445, 530 445"
          fill="none"
          stroke="url(#ffEdgeLeft)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
          className="ff-beam-flow"
        />
        <path
          d="M 210 615 C 365 615, 385 495, 530 495"
          fill="none"
          stroke="url(#ffEdgeLeft)"
          strokeWidth="1.5"
          strokeDasharray="4 10"
          className="ff-beam-flow"
        />
        <path
          d="M 910 445 C 1070 445, 1085 270, 1275 270"
          fill="none"
          stroke="url(#ffEdgeRight)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
          className="ff-beam-flow"
        />
        <path
          d="M 910 495 C 1080 495, 1095 620, 1265 620"
          fill="none"
          stroke="url(#ffEdgeRight)"
          strokeWidth="1.5"
          strokeDasharray="4 10"
          className="ff-beam-flow"
        />
      </svg>

      {/* Left floating node pair */}
      <div
        ref={leftRef}
        className="absolute left-[4.5%] top-[24%] flex flex-col gap-28 will-change-transform"
        style={{ transformStyle: "preserve-3d" }}
      >
        <div className="w-[218px] overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white/90 shadow-[0_10px_30px_-8px_rgba(24,24,27,0.1)] backdrop-blur-md dark:border-[#2c2d3a] dark:bg-[#181920]/90 dark:shadow-[0_16px_40px_-10px_rgba(0,0,0,0.6)]">
          <div className="p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Webhook className="h-3 w-3" />
                Trigger
              </span>
              <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">0.1s</span>
            </div>
            <p className="mt-2 font-display text-sm font-semibold text-zinc-900 dark:text-[#f4f4f5]">
              GitHub Webhook
            </p>
            <p className="mt-0.5 text-[11px] text-[#52525b] dark:text-[#a1a1aa]">
              PR opened · diff payload
            </p>
            <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Verified ingress
            </div>
          </div>
        </div>

        <div className="ml-10 w-[224px] overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white/90 shadow-[0_10px_30px_-8px_rgba(24,24,27,0.1)] backdrop-blur-md dark:border-[#2c2d3a] dark:bg-[#181920]/90 dark:shadow-[0_16px_40px_-10px_rgba(0,0,0,0.6)]">
          <div className="p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-50 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                <Bot className="h-3 w-3" />
                Agent
              </span>
              <span className="rounded-md bg-[#f9fafb] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#52525b] ring-1 ring-[#e5e7eb] dark:bg-[#20212b] dark:text-[#a1a1aa] dark:ring-[#2c2d3a]">
                Gateway
              </span>
            </div>
            <p className="mt-2 font-display text-sm font-semibold text-zinc-900 dark:text-[#f4f4f5]">
              Code Reviewer
            </p>
            <p className="mt-0.5 text-[11px] text-[#52525b] dark:text-[#a1a1aa]">
              Gemini · Claude · OpenAI
            </p>
            <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-[#2c2d3a]">
              <div className="h-full w-4/5 rounded-full bg-[#4f46e5] dark:bg-[#6366f1]" />
            </div>
          </div>
        </div>
      </div>

      {/* Right floating node pair */}
      <div
        ref={rightRef}
        className="absolute right-[4.5%] top-[21%] flex flex-col gap-32 will-change-transform"
        style={{ transformStyle: "preserve-3d" }}
      >
        <div className="w-[220px] overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white/90 shadow-[0_10px_30px_-8px_rgba(24,24,27,0.1)] backdrop-blur-md dark:border-[#2c2d3a] dark:bg-[#181920]/90 dark:shadow-[0_16px_40px_-10px_rgba(0,0,0,0.6)]">
          <div className="p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                <GitFork className="h-3 w-3" />
                Router
              </span>
              <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">0.2s</span>
            </div>
            <p className="mt-2 font-display text-sm font-semibold text-zinc-900 dark:text-[#f4f4f5]">
              Severity Branch
            </p>
            <p className="mt-0.5 text-[11px] text-[#52525b] dark:text-[#a1a1aa]">
              If blocking issues found
            </p>
            <div className="mt-2.5 flex items-center justify-between font-mono text-[10px]">
              <span className="text-amber-600 dark:text-amber-300">DAG valid</span>
              <span className="text-zinc-400">4 edges</span>
            </div>
          </div>
        </div>

        <div className="mr-8 w-[222px] overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white/90 shadow-[0_10px_30px_-8px_rgba(24,24,27,0.1)] backdrop-blur-md dark:border-[#2c2d3a] dark:bg-[#181920]/90 dark:shadow-[0_16px_40px_-10px_rgba(0,0,0,0.6)]">
          <div className="p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-violet-50 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                <Zap className="h-3 w-3" />
                Output
              </span>
              <span className="font-mono text-[10px] text-violet-600 dark:text-violet-300">SSE</span>
            </div>
            <p className="mt-2 font-display text-sm font-semibold text-zinc-900 dark:text-[#f4f4f5]">
              Execution Trace
            </p>
            <p className="mt-0.5 text-[11px] text-[#52525b] dark:text-[#a1a1aa]">
              Token usage &amp; step latency
            </p>
            <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[10px] text-[#52525b] dark:text-[#a1a1aa]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              Ready to stream
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LoginScreenInner() {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const initialModeParam = searchParams.get("mode") === "register" ? "register" : "login";
  const cardRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<AuthMode>(initialModeParam);
  const [isDark, setIsDark] = useState(false);
  const [contentHeight, setContentHeight] = useState<number | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [forgotStep, setForgotStep] = useState<"request" | "verify">("request");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState("");
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(() => searchParams.get("authError"));
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const syncTheme = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("authError")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  function toggleTheme() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ff_theme", next ? "dark" : "light");
  }

  function handleCardPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }

  function switchMode(next: AuthMode) {
    if (next === mode) return;
    setMode(next);
    setError(null);
    setNotice(null);
    setPassword("");
    setConfirmPassword("");
    if (next === "forgot") {
      setForgotStep("request");
      setResetToken(null);
      setResetCode("");
      setDevCodeHint(null);
    }
  }

  // Smoothly track active form height without ever collapsing to 0 during tab switches
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => {
      const next = el.offsetHeight;
      if (next > 0) {
        setContentHeight((prev) => (prev !== null && Math.abs(prev - next) < 1 ? prev : next));
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, forgotStep, devCodeHint]);

  const heightSpring = useSpring({
    height: contentHeight ?? 320,
    immediate: contentHeight === null,
    config: { tension: 260, friction: 30, mass: 0.9 },
  });

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      dispatch(setUser(data.user));
      dispatch(fetchStudioData({ force: true }));
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      dispatch(setUser(data.user));
      dispatch(fetchStudioData({ force: true }));
    } catch {
      setError("Network error while creating account.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start password reset.");
        return;
      }
      setResetToken(data.resetToken ?? null);
      setDevCodeHint(data.devCode ?? null);
      setNotice(data.message || "Check your email for the 6-digit reset code.");
      if (data.resetToken) {
        setForgotStep("verify");
      }
    } catch {
      setError("Network error while requesting reset code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (password.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resetToken,
          code: resetCode,
          newPassword: password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
        return;
      }
      dispatch(setUser(data.user));
      dispatch(fetchStudioData({ force: true }));
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setLoading(false);
    }
  }

  const headerCopy =
    mode === "register"
      ? {
          title: "Create your studio",
          subtitle: "Start building visual multi-agent DAG workflows",
        }
      : mode === "forgot"
        ? {
            title: "Recover access",
            subtitle:
              forgotStep === "request"
                ? "Enter your email for a 6-digit verification code"
                : "Enter your verification code and choose a new password",
          }
        : {
            title: "Welcome back",
            subtitle: "Sign in to FlowForge Studio",
          };

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[#eef0f4] text-[#18181b] dark:bg-[#0f1014] dark:text-[#f4f4f5]">
      <style>{`
        @keyframes ffBeamFlow {
          to {
            stroke-dashoffset: -28;
          }
        }
        .ff-beam-flow {
          animation: ffBeamFlow 1.8s linear infinite;
        }
        @keyframes ffModeEnter {
          from {
            opacity: 0;
            transform: translate3d(0, 6px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        .ff-mode-enter {
          animation: ffModeEnter 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .ff-beam-flow,
          .ff-mode-enter {
            animation: none;
          }
        }
        .ff-spotlight-card::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          padding: 1px;
          background: radial-gradient(
            320px circle at var(--mx, 50%) var(--my, 0%),
            rgba(99, 102, 241, 0.45),
            transparent 58%
          );
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.35s ease;
        }
        .ff-spotlight-card:hover::before {
          opacity: 1;
        }
      `}</style>

      {/* Layer 1: Interactive FlowForge drafting-board canvas (dot matrix, grid, schematic routes) */}
      <div className="fixed inset-0 z-0 overflow-hidden">
        <CanvasBoardBackdrop isDark={isDark} />
      </div>

      {/* Layer 2: Floating Spatial DAG Flank Nodes (xl+ desktop) */}
      <SpatialDagFlank />

      {/* Top Floating Minimal Navigation Bar */}
      <header className="relative z-20 flex h-16 w-full items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 transition hover:opacity-85">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-[#e5e7eb] dark:bg-[#181920] dark:ring-[#2c2d3a]">
            <FlowForgeLogo className="h-5 w-5" />
          </div>
          <span className="font-display text-sm font-semibold tracking-tight text-[#18181b] dark:text-[#f4f4f5]">
            FlowForge
          </span>
          <span className="hidden rounded-md border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-widest text-indigo-700 sm:inline-block dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-300">
            Studio
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-2 rounded-full border border-[#e5e7eb] bg-white/85 px-3 py-1 text-[11px] font-medium text-[#52525b] backdrop-blur-md sm:flex dark:border-[#2c2d3a] dark:bg-[#181920]/85 dark:text-[#a1a1aa]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Engine Online</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e5e7eb] bg-white/85 text-[#52525b] shadow-sm backdrop-blur-md transition hover:bg-white dark:border-[#2c2d3a] dark:bg-[#181920]/85 dark:text-[#f4f4f5] dark:hover:bg-[#20212b]"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Centerpiece: Floating Liquid-Glass Auth Portal */}
      <main className="relative z-20 flex flex-1 flex-col items-center justify-center px-4 pb-10 pt-2">
        <SpringFadeIn className="w-full max-w-[432px]">
          <div
            ref={cardRef}
            onPointerMove={handleCardPointerMove}
            className="ff-spotlight-card relative overflow-hidden rounded-[24px] border border-[#e5e7eb] bg-white/92 p-7 shadow-[0_24px_60px_-20px_rgba(24,24,27,0.14),0_1px_2px_rgba(24,24,27,0.04)] backdrop-blur-xl sm:p-8 dark:border-[#2c2d3a] dark:bg-[#181920]/90 dark:shadow-[0_28px_80px_-20px_rgba(0,0,0,0.72),0_1px_2px_rgba(0,0,0,0.4)]"
          >
            {/* Soft top inner accent line matching FlowForge indigo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#6366f1]/60 to-transparent"
            />

            {/* Header */}
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="relative mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f9fafb] shadow-sm ring-1 ring-[#e5e7eb] dark:bg-[#20212b] dark:ring-[#2c2d3a]">
                <FlowForgeLogo className="h-7 w-7" />
              </div>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-[#18181b] dark:text-[#f4f4f5]">
                {headerCopy.title}
              </h1>
              <p className="mt-1 text-xs text-[#52525b] dark:text-[#a1a1aa]">{headerCopy.subtitle}</p>
            </div>

            {mode !== "forgot" && (
              <div className="mb-5">
                <SpringTabs
                  fullWidth
                  tabs={[
                    { id: "login", label: "Sign In" },
                    { id: "register", label: "Create Account" },
                  ]}
                  activeId={mode}
                  onChange={(id) => switchMode(id as AuthMode)}
                />
              </div>
            )}

            <SpringCollapse open={Boolean(error)} unmountOnExit innerClassName="pb-4">
              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </div>
              )}
            </SpringCollapse>

            <SpringCollapse open={Boolean(notice)} unmountOnExit innerClassName="pb-4">
              {notice && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}
            </SpringCollapse>

            <animated.div
              style={{
                height: contentHeight === null ? "auto" : heightSpring.height,
                overflow: "hidden",
              }}
            >
              <div ref={contentRef} key={mode} className="ff-mode-enter">
                {mode === "login" && (
                    <div className="space-y-4">
                      {/* Quick OAuth row */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <a
                          href="/api/auth/oauth/google"
                          className="flex items-center justify-center gap-2 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2.5 text-xs font-semibold text-[#18181b] transition hover:border-indigo-500/40 hover:bg-white dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#f4f4f5] dark:hover:border-indigo-400/45 dark:hover:bg-[#262834]"
                        >
                          <GoogleIcon />
                          Google
                        </a>
                        <a
                          href="/api/auth/oauth/github"
                          className="flex items-center justify-center gap-2 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2.5 text-xs font-semibold text-[#18181b] transition hover:border-indigo-500/40 hover:bg-white dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#f4f4f5] dark:hover:border-indigo-400/45 dark:hover:bg-[#262834]"
                        >
                          <GitHubIcon />
                          GitHub
                        </a>
                      </div>

                      <div className="flex items-center gap-3 py-0.5">
                        <div className="h-px flex-1 bg-[#e5e7eb] dark:bg-[#2c2d3a]" />
                        <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-[#52525b] dark:text-[#a1a1aa]">
                          or with email
                        </span>
                        <div className="h-px flex-1 bg-[#e5e7eb] dark:bg-[#2c2d3a]" />
                      </div>

                      <form onSubmit={handleLogin} className="space-y-3.5">
                        <CustomInput
                          label="Email"
                          type="email"
                          required
                          value={email}
                          onChange={setEmail}
                          placeholder="you@studio.ai"
                          icon={<Mail className="h-4 w-4" />}
                        />

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                              Password
                            </span>
                            <button
                              type="button"
                              onClick={() => switchMode("forgot")}
                              className="text-[11px] font-medium text-indigo-600 transition hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
                            >
                              Forgot?
                            </button>
                          </div>
                          <CustomInput
                            type="password"
                            ariaLabel="Password"
                            required
                            value={password}
                            onChange={setPassword}
                            placeholder="••••••••"
                            icon={<Lock className="h-4 w-4" />}
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="group relative mt-1 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#4f46e5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-[#4338ca] active:scale-[0.99] disabled:opacity-60 dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                        >
                          {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-4 w-4" />
                          )}
                          <span>{loading ? "Signing in..." : "Sign In to Studio"}</span>
                          {!loading && (
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          )}
                        </button>
                      </form>
                    </div>
                  )}

                  {mode === "register" && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-2.5">
                        <a
                          href="/api/auth/oauth/google"
                          className="flex items-center justify-center gap-2 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2.5 text-xs font-semibold text-[#18181b] transition hover:border-indigo-500/40 hover:bg-white dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#f4f4f5] dark:hover:border-indigo-400/45 dark:hover:bg-[#262834]"
                        >
                          <GoogleIcon />
                          Google
                        </a>
                        <a
                          href="/api/auth/oauth/github"
                          className="flex items-center justify-center gap-2 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2.5 text-xs font-semibold text-[#18181b] transition hover:border-indigo-500/40 hover:bg-white dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#f4f4f5] dark:hover:border-indigo-400/45 dark:hover:bg-[#262834]"
                        >
                          <GitHubIcon />
                          GitHub
                        </a>
                      </div>

                      <div className="flex items-center gap-3 py-0.5">
                        <div className="h-px flex-1 bg-[#e5e7eb] dark:bg-[#2c2d3a]" />
                        <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-[#52525b] dark:text-[#a1a1aa]">
                          or with email
                        </span>
                        <div className="h-px flex-1 bg-[#e5e7eb] dark:bg-[#2c2d3a]" />
                      </div>

                      <form onSubmit={handleRegister} className="space-y-3">
                        <CustomInput
                          label="Full Name"
                          type="text"
                          required
                          value={name}
                          onChange={setName}
                          placeholder="Alex Rivera"
                          icon={<User className="h-4 w-4" />}
                        />
                        <CustomInput
                          label="Email"
                          type="email"
                          required
                          value={email}
                          onChange={setEmail}
                          placeholder="you@studio.ai"
                          icon={<Mail className="h-4 w-4" />}
                        />
                        <CustomInput
                          label="Password"
                          type="password"
                          required
                          value={password}
                          onChange={setPassword}
                          placeholder="Minimum 8 characters"
                          icon={<Lock className="h-4 w-4" />}
                        />
                        <CustomInput
                          label="Confirm Password"
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={setConfirmPassword}
                          placeholder="Re-enter password"
                          icon={<Lock className="h-4 w-4" />}
                        />

                        <button
                          type="submit"
                          disabled={loading}
                          className="group relative mt-1 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#4f46e5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-[#4338ca] active:scale-[0.99] disabled:opacity-60 dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                        >
                          {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <UserPlus className="h-4 w-4" />
                          )}
                          <span>{loading ? "Creating account..." : "Create Studio Account"}</span>
                          {!loading && (
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          )}
                        </button>
                      </form>
                    </div>
                  )}

                  {mode === "forgot" && (
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => switchMode("login")}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to Sign In
                      </button>

                      {devCodeHint && (
                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                          Local preview reset code:{" "}
                          <span className="font-mono font-bold tracking-wider">{devCodeHint}</span>
                        </div>
                      )}

                      {forgotStep === "request" ? (
                        <form onSubmit={handleRequestReset} className="space-y-4">
                          <CustomInput
                            label="Account Email"
                            type="email"
                            required
                            value={email}
                            onChange={setEmail}
                            placeholder="you@studio.ai"
                            icon={<Mail className="h-4 w-4" />}
                          />
                          <button
                            type="submit"
                            disabled={loading}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#4f46e5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-[#4338ca] disabled:opacity-60 dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                          >
                            {loading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <KeyRound className="h-4 w-4" />
                            )}
                            {loading ? "Sending code..." : "Send Reset Code"}
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={handleResetPassword} className="space-y-3.5">
                          <CustomInput
                            label="6-Digit Reset Code"
                            type="text"
                            required
                            value={resetCode}
                            onChange={(v) => setResetCode(v.replace(/\D/g, "").slice(0, 6))}
                            placeholder="123456"
                            icon={<KeyRound className="h-4 w-4" />}
                          />
                          <CustomInput
                            label="New Password"
                            type="password"
                            required
                            value={password}
                            onChange={setPassword}
                            placeholder="Minimum 8 characters"
                            icon={<Lock className="h-4 w-4" />}
                          />
                          <CustomInput
                            label="Confirm New Password"
                            type="password"
                            required
                            value={confirmPassword}
                            onChange={setConfirmPassword}
                            placeholder="Re-enter new password"
                            icon={<Lock className="h-4 w-4" />}
                          />
                          <button
                            type="submit"
                            disabled={loading}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#4f46e5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-[#4338ca] disabled:opacity-60 dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                          >
                            {loading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <ShieldCheck className="h-4 w-4" />
                            )}
                            {loading ? "Updating password..." : "Update Password & Sign In"}
                          </button>
                        </form>
                      )}
                    </div>
                  )}
              </div>
            </animated.div>
          </div>

          {/* Legal notice */}
          <p className="mt-4 text-center text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            By continuing, you agree to our{" "}
            <Link href="/terms" className="underline hover:text-zinc-800 dark:hover:text-zinc-200">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline hover:text-zinc-800 dark:hover:text-zinc-200">
              Privacy Policy
            </Link>
            .
          </p>

          {/* Subtle bottom trust line */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
            <span>Visual DAG Canvas</span>
            <span className="h-1 w-1 rounded-full bg-indigo-400/70" />
            <span>Encrypted API Keys</span>
            <span className="h-1 w-1 rounded-full bg-indigo-400/70" />
            <span>Live SSE Traces</span>
          </div>
        </SpringFadeIn>
      </main>
    </div>
  );
}

export function LoginScreen() {
  return (
    <Suspense fallback={<div className="min-h-screen w-full bg-[#eef0f4] dark:bg-[#0f1014]" />}>
      <LoginScreenInner />
    </Suspense>
  );
}
