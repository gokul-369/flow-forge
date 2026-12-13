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
  ShieldCheck,
  Sparkles,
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
        .ff-flow-line {
          animation: ffDashFlow 2.4s linear infinite;
        }
      `}</style>

      {/* Subtle ambient washes letting body's native FlowForge canvas dots show through */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 70% 50% at 18% 20%, rgba(79, 70, 229, 0.14) 0%, transparent 55%),
            radial-gradient(ellipse 65% 48% at 85% 24%, rgba(14, 165, 233, 0.12) 0%, transparent 55%),
            radial-gradient(ellipse 70% 50% at 72% 85%, rgba(16, 185, 129, 0.10) 0%, transparent 55%)
          `,
        }}
      />

      {/* Flowing workflow streams sweeping across the canvas */}
      <svg
        className="absolute inset-0 h-full w-full opacity-75 dark:opacity-65"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="ff-stream-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.08" />
            <stop offset="50%" stopColor="#6366f1" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id="ff-stream-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.08" />
            <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.50" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id="ff-stream-3" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.08" />
            <stop offset="50%" stopColor="#10b981" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.08" />
          </linearGradient>
        </defs>

        <path
          d="M -60 190 C 260 110, 480 280, 760 200 C 1040 120, 1220 260, 1500 175"
          stroke="url(#ff-stream-1)"
          strokeWidth="2"
          strokeDasharray="6 6"
          className="ff-flow-line"
        />
        <path
          d="M -60 410 C 240 490, 460 320, 740 410 C 1020 500, 1240 340, 1500 420"
          stroke="url(#ff-stream-2)"
          strokeWidth="2"
          strokeDasharray="6 6"
          className="ff-flow-line"
        />
        <path
          d="M -60 660 C 280 580, 500 740, 780 650 C 1060 560, 1240 700, 1500 620"
          stroke="url(#ff-stream-3)"
          strokeWidth="2"
          strokeDasharray="6 6"
          className="ff-flow-line"
        />
        <path
          d="M -60 790 C 310 730, 540 840, 840 780 C 1120 720, 1290 820, 1500 760"
          stroke="url(#ff-stream-1)"
          strokeWidth="1.75"
          strokeDasharray="5 7"
          className="ff-flow-line"
        />

        {/* Animated data packets flowing along the streams */}
        <circle r="4" fill="#6366f1">
          <animateMotion
            dur="7.5s"
            repeatCount="indefinite"
            path="M -60 190 C 260 110, 480 280, 760 200 C 1040 120, 1220 260, 1500 175"
          />
        </circle>
        <circle r="3.5" fill="#0ea5e9">
          <animateMotion
            dur="8.5s"
            begin="1.6s"
            repeatCount="indefinite"
            path="M -60 410 C 240 490, 460 320, 740 410 C 1020 500, 1240 340, 1500 420"
          />
        </circle>
        <circle r="4" fill="#10b981">
          <animateMotion
            dur="8s"
            begin="0.8s"
            repeatCount="indefinite"
            path="M -60 660 C 280 580, 500 740, 780 650 C 1060 560, 1240 700, 1500 620"
          />
        </circle>
        <circle r="3.5" fill="#f59e0b">
          <animateMotion
            dur="9s"
            begin="2.4s"
            repeatCount="indefinite"
            path="M -60 790 C 310 730, 540 840, 840 780 C 1120 720, 1290 820, 1500 760"
          />
        </circle>
      </svg>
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
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <StudioCanvasBackdrop />

      <SpringFadeIn className="relative z-10 w-full max-w-5xl space-y-8">
        {/* Top Centered Brand Stage Header */}
        <div className="mx-auto max-w-2xl text-center space-y-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/85 px-3 py-1 text-[11px] font-semibold text-indigo-700 shadow-xs backdrop-blur-sm dark:border-indigo-500/30 dark:bg-zinc-900/85 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Artist Canvas for AI Orchestration
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Build AI agents, wire visual workflows, and trace every run
          </h2>
        </div>

        {/* Centerpiece Auth Studio Card */}
        <div className="mx-auto w-full max-w-[440px]">
          <div className="mb-2.5 flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              FlowForge Workspace
            </span>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 shadow-xs backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/85 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Studio Online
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
        </div>

        {/* Bottom 3-Column Explainable Feature Strip */}
        <div className="grid gap-3.5 md:grid-cols-3">
          <div className="canvas-card rounded-2xl p-4 backdrop-blur-md">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                <Bot className="h-4 w-4" />
              </span>
              <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                Gemini · OpenAI · Claude
              </span>
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Agent Studio &amp; Live Sandbox
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Craft prompted AI personas, attach custom tools, and test responses in an isolated
              sandbox before wiring them into flows.
            </p>
          </div>

          <div className="canvas-card rounded-2xl p-4 backdrop-blur-md">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <GitBranch className="h-4 w-4" />
              </span>
              <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                Trigger → Agent → Tool
              </span>
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Visual DAG &amp; Webhook API
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Connect triggers, conditional branches, and REST/GitHub actions on a node canvas,
              then invoke any flow via a single REST endpoint.
            </p>
          </div>

          <div className="canvas-card rounded-2xl p-4 backdrop-blur-md">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                <Wrench className="h-4 w-4" />
              </span>
              <span className="rounded-md bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                Live Telemetry
              </span>
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Step-by-Step Execution Traces
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Watch in-progress runs live and inspect formatted JSON inputs, Markdown/PR outputs,
              step latency, and token usage.
            </p>
          </div>
        </div>
      </SpringFadeIn>
    </div>
  );
}
