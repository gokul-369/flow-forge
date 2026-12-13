"use client";

import { useEffect, useState } from "react";
import { animated, useTransition } from "@react-spring/web";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";
import { CustomInput } from "@/components/ui/CustomInput";
import { SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { FlowForgeLogo } from "@/components/icons/BrandIcons";
import { useAppDispatch } from "@/store";
import { fetchStudioData, setUser } from "@/store/studioSlice";

type AuthMode = "login" | "register" | "forgot";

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
    from: { opacity: 0, x: direction * 22 },
    enter: { opacity: 1, x: 0 },
    leave: { opacity: 0, x: direction * -22 },
    config: { mass: 0.7, tension: 340, friction: 28 },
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
    <div className="flex min-h-screen items-center justify-center p-4">
      <SpringFadeIn className="w-full max-w-md">
        <div className="canvas-card overflow-hidden rounded-2xl p-8">
          <div className="mb-6 flex items-center gap-3">
            <FlowForgeLogo className="h-10 w-10 shrink-0 shadow-xs" />
            <div>
              <h1 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                {mode === "login"
                  ? "Sign in to FlowForge"
                  : mode === "register"
                    ? "Create your FlowForge account"
                    : "Reset your password"}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {mode === "forgot"
                  ? "Recover access to your AI studio workspace"
                  : "Your AI agent & visual workflow canvas"}
              </p>
            </div>
          </div>

          {mode !== "forgot" ? (
            <div className="mb-5">
              <SpringTabs
                activeId={mode}
                onChange={(id) => switchMode(id as AuthMode)}
                tabs={[
                  { id: "login", label: "Sign In", icon: <KeyRound className="h-3.5 w-3.5" /> },
                  { id: "register", label: "Register", icon: <UserPlus className="h-3.5 w-3.5" /> },
                ]}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </button>
          )}

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div>
                <p>{notice}</p>
                {devCodeHint && (
                  <p className="mt-1 font-mono text-[11px] font-semibold">
                    Verification code: <span className="underline">{devCodeHint}</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {viewTransition((style, currentMode) => (
            <animated.div
              style={{
                opacity: style.opacity,
                transform: style.x.to((x) => `translateX(${x}px)`),
              }}
            >
              {currentMode === "login" && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <CustomInput
                    label="Email"
                    required
                    value={email}
                    onChange={setEmail}
                    placeholder="you@example.com"
                    icon={<Mail className="h-4 w-4" />}
                  />
                  <div>
                    <CustomInput
                      label="Password"
                      type="password"
                      required
                      value={password}
                      onChange={setPassword}
                      placeholder="••••••••"
                      icon={<Lock className="h-4 w-4" />}
                    />
                    <div className="mt-1.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => switchMode("forgot")}
                        className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" />
                        Sign In
                      </>
                    )}
                  </button>
                </form>
              )}

              {currentMode === "register" && (
                <form onSubmit={handleRegister} className="space-y-4">
                  <CustomInput
                    label="Full Name"
                    required
                    value={name}
                    onChange={setName}
                    placeholder="Gokulakrishnan"
                    icon={<User className="h-4 w-4" />}
                  />
                  <CustomInput
                    label="Email"
                    required
                    value={email}
                    onChange={setEmail}
                    placeholder="you@example.com"
                    icon={<Mail className="h-4 w-4" />}
                  />
                  <CustomInput
                    label="Password"
                    type="password"
                    required
                    value={password}
                    onChange={setPassword}
                    placeholder="At least 8 characters"
                    icon={<Lock className="h-4 w-4" />}
                  />
                  <CustomInput
                    label="Confirm Password"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Repeat password"
                    icon={<ShieldCheck className="h-4 w-4" />}
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        Create Account
                      </>
                    )}
                  </button>
                </form>
              )}

              {currentMode === "forgot" && forgotStep === "request" && (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <CustomInput
                    label="Account Email"
                    required
                    value={email}
                    onChange={setEmail}
                    placeholder="you@example.com"
                    icon={<Mail className="h-4 w-4" />}
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending reset code...
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4" />
                        Send Reset Code
                      </>
                    )}
                  </button>
                </form>
              )}

              {currentMode === "forgot" && forgotStep === "verify" && (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <CustomInput
                    label="6-Digit Reset Code"
                    required
                    value={resetCode}
                    onChange={setResetCode}
                    placeholder="123456"
                    icon={<ShieldCheck className="h-4 w-4" />}
                  />
                  <CustomInput
                    label="New Password"
                    type="password"
                    required
                    value={password}
                    onChange={setPassword}
                    placeholder="At least 8 characters"
                    icon={<Lock className="h-4 w-4" />}
                  />
                  <CustomInput
                    label="Confirm New Password"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Repeat new password"
                    icon={<Lock className="h-4 w-4" />}
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Updating password...
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" />
                        Reset Password &amp; Sign In
                      </>
                    )}
                  </button>
                </form>
              )}
            </animated.div>
          ))}

          {mode !== "forgot" && (
            <div className="mt-6">
              <div className="relative mb-4 flex items-center">
                <div className="flex-1 border-t border-[#EFECE6] dark:border-[#2C2C38]" />
                <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Or continue with
                </span>
                <div className="flex-1 border-t border-[#EFECE6] dark:border-[#2C2C38]" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <a
                  href="/api/auth/oauth/google"
                  className="canvas-subcard flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-zinc-800 transition hover:border-indigo-400 dark:text-zinc-100 cursor-pointer"
                >
                  <GoogleIcon />
                  Google
                </a>
                <a
                  href="/api/auth/oauth/github"
                  className="canvas-subcard flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-zinc-800 transition hover:border-indigo-400 dark:text-zinc-100 cursor-pointer"
                >
                  <GitHubIcon />
                  GitHub
                </a>
              </div>
            </div>
          )}
        </div>
      </SpringFadeIn>
    </div>
  );
}
