"use client";

import { useEffect, useRef, useState } from "react";
import { animated, useSpring, useTransition } from "@react-spring/web";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  GitBranch,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  UserPlus,
  Webhook,
  Wrench,
} from "lucide-react";
import { CustomInput } from "@/components/ui/CustomInput";
import { SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { FlowForgeLogo } from "@/components/icons/BrandIcons";
import { useAppDispatch } from "@/store";
import { fetchStudioData, setUser } from "@/store/studioSlice";

type AuthMode = "login" | "register" | "forgot";

function SmoothHeight({ children }: { children: React.ReactNode }) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    setHeight(el.getBoundingClientRect().height);
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setHeight(entry.contentRect.height);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const springStyle = useSpring({
    height: height === "auto" ? undefined : height,
    config: { mass: 0.85, tension: 290, friction: 26 },
  });

  return (
    <animated.div style={height === "auto" ? undefined : springStyle} className="overflow-hidden">
      <div ref={innerRef}>{children}</div>
    </animated.div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function StudioCanvasBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <style>{`
        @keyframes ffDashFlow {
          to {
            stroke-dashoffset: -48;
          }
        }
        @keyframes ffFloatSlow {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-8px);
          }
        }
        @keyframes ffSpin3dA {
          0% {
            transform: rotateX(-24deg) rotateY(28deg) translateY(0px);
          }
          50% {
            transform: rotateX(-16deg) rotateY(48deg) translateY(-10px);
          }
          100% {
            transform: rotateX(-24deg) rotateY(28deg) translateY(0px);
          }
        }
        @keyframes ffSpin3dB {
          0% {
            transform: rotateX(22deg) rotateY(-32deg) translateY(0px);
          }
          50% {
            transform: rotateX(14deg) rotateY(-52deg) translateY(9px);
          }
          100% {
            transform: rotateX(22deg) rotateY(-32deg) translateY(0px);
          }
        }
        .ff-flow-line {
          animation: ffDashFlow 2.4s linear infinite;
        }
        .ff-float-a {
          animation: ffFloatSlow 6s ease-in-out infinite;
        }
        .ff-float-b {
          animation: ffFloatSlow 7.5s ease-in-out 1.2s infinite;
        }
        .ff-cube-a {
          transform-style: preserve-3d;
          animation: ffSpin3dA 9s ease-in-out infinite;
        }
        .ff-cube-b {
          transform-style: preserve-3d;
          animation: ffSpin3dB 10.5s ease-in-out infinite;
        }
      `}</style>

      {/* Rich studio canvas base + visible drafting grid & dots */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: "var(--canvas-surface)",
          backgroundImage: `
            linear-gradient(to right, var(--canvas-grid) 1px, transparent 1px),
            linear-gradient(to bottom, var(--canvas-grid) 1px, transparent 1px),
            radial-gradient(var(--canvas-dot) 1.5px, transparent 1.5px)
          `,
          backgroundSize: "96px 96px, 96px 96px, 24px 24px",
        }}
      />

      {/* Vibrant multi-point studio aura orbs */}
      <div className="absolute -left-28 -top-28 h-[460px] w-[460px] rounded-full bg-indigo-500/20 blur-3xl dark:bg-indigo-500/25" />
      <div className="absolute -right-24 top-[10%] h-[420px] w-[420px] rounded-full bg-sky-400/20 blur-3xl dark:bg-sky-500/20" />
      <div className="absolute bottom-[-120px] left-[20%] h-[380px] w-[380px] rounded-full bg-violet-500/15 blur-3xl dark:bg-violet-500/20" />
      <div className="absolute -bottom-24 right-[12%] h-[360px] w-[360px] rounded-full bg-amber-400/15 blur-3xl dark:bg-amber-500/15" />

      {/* Center studio spotlight halo behind the modal */}
      <div
        className="absolute left-1/2 top-1/2 h-[540px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(99,102,241,0.16) 0%, rgba(14,165,233,0.08) 45%, transparent 72%)",
        }}
      />

      {/* Architectural blueprint rings + animated pipeline curves */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="ff-flow-a" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
            <stop offset="50%" stopColor="#6366f1" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.25" />
          </linearGradient>
          <linearGradient id="ff-flow-b" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.25" />
            <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {/* Subtle geometric blueprint circles */}
        <circle
          cx="720"
          cy="450"
          r="310"
          stroke="currentColor"
          className="text-indigo-500/10 dark:text-indigo-400/15"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <circle
          cx="720"
          cy="450"
          r="460"
          stroke="currentColor"
          className="text-sky-500/10 dark:text-sky-400/12"
          strokeWidth="1"
        />

        {/* Animated flow paths */}
        <path
          d="M -40 205 C 210 205, 250 365, 510 365"
          stroke="url(#ff-flow-a)"
          strokeWidth="2"
          strokeDasharray="6 6"
          className="ff-flow-line hidden md:block"
        />
        <path
          d="M 930 365 C 1170 365, 1210 225, 1480 225"
          stroke="url(#ff-flow-a)"
          strokeWidth="2"
          strokeDasharray="6 6"
          className="ff-flow-line hidden md:block"
        />
        <path
          d="M -40 695 C 220 695, 270 545, 510 545"
          stroke="url(#ff-flow-b)"
          strokeWidth="2"
          strokeDasharray="6 6"
          className="ff-flow-line hidden md:block"
        />
        <path
          d="M 930 545 C 1180 545, 1230 685, 1480 685"
          stroke="url(#ff-flow-b)"
          strokeWidth="2"
          strokeDasharray="6 6"
          className="ff-flow-line hidden md:block"
        />
      </svg>

      {/* Floating 3D isometric glass cubes & tilted canvas planes */}
      <div
        className="hidden md:block absolute left-[14%] top-[44%]"
        style={{ perspective: "900px" }}
      >
        <div className="ff-cube-a relative h-14 w-14">
          <div
            className="absolute inset-0 rounded-xl border border-indigo-400/40 bg-indigo-500/15 backdrop-blur-sm dark:border-indigo-400/30 dark:bg-indigo-500/20"
            style={{ transform: "translateZ(28px)" }}
          />
          <div
            className="absolute inset-0 rounded-xl border border-indigo-400/25 bg-indigo-500/10"
            style={{ transform: "rotateY(90deg) translateZ(28px)" }}
          />
          <div
            className="absolute inset-0 rounded-xl border border-sky-400/35 bg-sky-400/15"
            style={{ transform: "rotateX(90deg) translateZ(28px)" }}
          />
        </div>
      </div>

      <div
        className="hidden md:block absolute right-[13%] top-[46%]"
        style={{ perspective: "900px" }}
      >
        <div className="ff-cube-b relative h-12 w-12">
          <div
            className="absolute inset-0 rounded-xl border border-sky-400/40 bg-sky-500/15 backdrop-blur-sm dark:border-sky-400/30 dark:bg-sky-500/20"
            style={{ transform: "translateZ(24px)" }}
          />
          <div
            className="absolute inset-0 rounded-xl border border-violet-400/30 bg-violet-500/10"
            style={{ transform: "rotateY(-90deg) translateZ(24px)" }}
          />
          <div
            className="absolute inset-0 rounded-xl border border-emerald-400/35 bg-emerald-400/15"
            style={{ transform: "rotateX(90deg) translateZ(24px)" }}
          />
        </div>
      </div>

      <div
        className="hidden xl:block absolute left-[4%] bottom-[38%]"
        style={{ perspective: "1000px" }}
      >
        <div
          className="h-24 w-36 rounded-2xl border border-indigo-500/20 bg-white/45 p-3 shadow-xl shadow-indigo-500/10 backdrop-blur-md dark:border-indigo-400/20 dark:bg-zinc-900/45"
          style={{ transform: "rotateX(26deg) rotateY(24deg) rotateZ(-8deg)" }}
        >
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500/80" />
            <span className="h-1.5 w-12 rounded-full bg-zinc-400/35" />
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="h-2 w-20 rounded bg-indigo-500/25" />
            <div className="h-2 w-14 rounded bg-sky-500/20" />
          </div>
        </div>
      </div>

      <div
        className="hidden xl:block absolute right-[4%] top-[36%]"
        style={{ perspective: "1000px" }}
      >
        <div
          className="h-24 w-36 rounded-2xl border border-amber-500/20 bg-white/45 p-3 shadow-xl shadow-amber-500/10 backdrop-blur-md dark:border-amber-400/20 dark:bg-zinc-900/45"
          style={{ transform: "rotateX(24deg) rotateY(-26deg) rotateZ(7deg)" }}
        >
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500/80" />
            <span className="h-1.5 w-14 rounded-full bg-zinc-400/35" />
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="h-2 w-24 rounded bg-amber-500/25" />
            <div className="h-2 w-16 rounded bg-emerald-500/20" />
          </div>
        </div>
      </div>

      {/* Floating studio node cards around the perimeter (desktop) */}
      <div className="ff-float-a hidden lg:flex absolute left-[6%] top-[18%] items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-white/85 px-3.5 py-2.5 shadow-lg shadow-emerald-500/10 backdrop-blur-md dark:border-emerald-500/25 dark:bg-zinc-900/85">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <Webhook className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Trigger
          </p>
          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">Webhook Event</p>
        </div>
      </div>

      <div className="ff-float-b hidden lg:flex absolute right-[6%] top-[20%] items-center gap-2.5 rounded-2xl border border-indigo-500/30 bg-white/85 px-3.5 py-2.5 shadow-lg shadow-indigo-500/10 backdrop-blur-md dark:border-indigo-500/25 dark:bg-zinc-900/85">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
          <Bot className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Agent
          </p>
          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">Reasoning Core</p>
        </div>
      </div>

      <div className="ff-float-b hidden lg:flex absolute left-[8%] bottom-[17%] items-center gap-2.5 rounded-2xl border border-sky-500/30 bg-white/85 px-3.5 py-2.5 shadow-lg shadow-sky-500/10 backdrop-blur-md dark:border-sky-500/25 dark:bg-zinc-900/85">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <Wrench className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Tool
          </p>
          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">Sandbox & API</p>
        </div>
      </div>

      <div className="ff-float-a hidden lg:flex absolute right-[8%] bottom-[18%] items-center gap-2.5 rounded-2xl border border-amber-500/30 bg-white/85 px-3.5 py-2.5 shadow-lg shadow-amber-500/10 backdrop-blur-md dark:border-amber-500/25 dark:bg-zinc-900/85">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <GitBranch className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Trace
          </p>
          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">Live Telemetry</p>
        </div>
      </div>
    </div>
  );
}

export function LoginScreen() {
  const dispatch = useAppDispatch();
  const [mode, setMode] = useState<AuthMode>("login");
  const [direction, setDirection] = useState<1 | -1>(1);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [forgotStep, setForgotStep] = useState<"request" | "verify">("request");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState("");
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    setDarkMode(document.documentElement.classList.contains("dark"));
  }, []);

  function toggleTheme() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ff_theme", next ? "dark" : "light");
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authErr = params.get("authError");
    if (authErr) {
      setError(authErr);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  function switchMode(next: AuthMode) {
    if (next === mode) return;
    setDirection(next === "register" || next === "forgot" ? 1 : -1);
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

  const viewTransition = useTransition(mode, {
    exitBeforeEnter: true,
    from: { opacity: 0, x: direction * 18 },
    enter: { opacity: 1, x: 0 },
    leave: { opacity: 0, x: direction * -18 },
    config: { mass: 0.65, tension: 360, friction: 28 },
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

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4 sm:p-6">
      <StudioCanvasBackdrop />

      <SpringFadeIn className="relative z-10 w-full max-w-[440px]">
        {/* Top studio pill */}
        <div className="mb-3 flex items-center justify-between px-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 shadow-xs backdrop-blur-sm dark:border-indigo-500/30 dark:bg-zinc-900/80 dark:text-indigo-300">
            <Sparkles className="h-3 w-3" />
            Artist Canvas for AI
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-zinc-600 shadow-xs backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Studio Online
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-zinc-200/80 bg-white/80 text-zinc-600 shadow-xs backdrop-blur-sm transition hover:border-indigo-400 hover:text-indigo-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <div className="canvas-card overflow-hidden rounded-3xl shadow-xl shadow-indigo-500/5">
          <div className="p-6 sm:p-7">
            <div className="mb-5 flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 ring-1 ring-indigo-500/20">
                <FlowForgeLogo className="h-7 w-7" />
              </div>
              <div>
                <h1 className="font-display text-lg font-semibold tracking-tight text-zinc-900 dark:text-white">
                  FlowForge Studio
                </h1>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Design agents, wire workflows, and inspect live runs
                </p>
              </div>
            </div>

            {mode !== "forgot" && (
              <div className="mb-5">
                <SpringTabs
                  tabs={[
                    { id: "login", label: "Sign In" },
                    { id: "register", label: "Create Account" },
                  ]}
                  activeId={mode}
                  onChange={(id) => switchMode(id as AuthMode)}
                />
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            {notice && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            <SmoothHeight>
              {viewTransition((style, activeMode) => (
                <animated.div style={style}>
                  {activeMode === "login" && (
                    <div className="space-y-4">
                      <form onSubmit={handleLogin} className="space-y-4">
                        <CustomInput
                          label="Email"
                          type="text"
                          required
                          value={email}
                          onChange={setEmail}
                          placeholder="you@studio.ai"
                          icon={<Mail className="h-4 w-4" />}
                        />

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                              Password
                            </span>
                            <button
                              type="button"
                              onClick={() => switchMode("forgot")}
                              className="cursor-pointer text-[11px] font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                            >
                              Forgot password?
                            </button>
                          </div>
                          <CustomInput
                            type="password"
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
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-4 w-4" />
                          )}
                          {loading ? "Signing in..." : "Sign In to Studio"}
                        </button>
                      </form>

                      <div className="relative py-1">
                        <div className="absolute inset-0 flex items-center">
                          <div className="w-full border-t border-zinc-200 dark:border-zinc-800" />
                        </div>
                        <div className="relative flex justify-center">
                          <span
                            className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500"
                            style={{ backgroundColor: "var(--card-bg)" }}
                          >
                            or continue with
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <a
                          href="/api/auth/oauth/google"
                          className="canvas-subcard flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 dark:text-zinc-200 dark:hover:border-zinc-700"
                        >
                          <GoogleIcon />
                          Google
                        </a>
                        <a
                          href="/api/auth/oauth/github"
                          className="canvas-subcard flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 dark:text-zinc-200 dark:hover:border-zinc-700"
                        >
                          <GitHubIcon />
                          GitHub
                        </a>
                      </div>
                    </div>
                  )}

                  {activeMode === "register" && (
                    <div className="space-y-4">
                      <form onSubmit={handleRegister} className="space-y-3.5">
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
                          type="text"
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
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <UserPlus className="h-4 w-4" />
                          )}
                          {loading ? "Creating account..." : "Create Studio Account"}
                        </button>
                      </form>

                      <div className="relative py-1">
                        <div className="absolute inset-0 flex items-center">
                          <div className="w-full border-t border-zinc-200 dark:border-zinc-800" />
                        </div>
                        <div className="relative flex justify-center">
                          <span
                            className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500"
                            style={{ backgroundColor: "var(--card-bg)" }}
                          >
                            or sign up with
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <a
                          href="/api/auth/oauth/google"
                          className="canvas-subcard flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 dark:text-zinc-200 dark:hover:border-zinc-700"
                        >
                          <GoogleIcon />
                          Google
                        </a>
                        <a
                          href="/api/auth/oauth/github"
                          className="canvas-subcard flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 dark:text-zinc-200 dark:hover:border-zinc-700"
                        >
                          <GitHubIcon />
                          GitHub
                        </a>
                      </div>
                    </div>
                  )}

                  {activeMode === "forgot" && (
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => switchMode("login")}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to Sign In
                      </button>

                      <div>
                        <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                          Reset your password
                        </h2>
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {forgotStep === "request"
                            ? "Enter your account email and we will issue a 6-digit verification code."
                            : "Enter the 6-digit verification code and choose a new password."}
                        </p>
                      </div>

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
                            type="text"
                            required
                            value={email}
                            onChange={setEmail}
                            placeholder="you@studio.ai"
                            icon={<Mail className="h-4 w-4" />}
                          />
                          <button
                            type="submit"
                            disabled={loading}
                            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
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
                            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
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
                </animated.div>
              ))}
            </SmoothHeight>
          </div>
        </div>
      </SpringFadeIn>
    </div>
  );
}
