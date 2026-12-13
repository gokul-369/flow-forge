"use client";

import { useState } from "react";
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

export function LoginScreen() {
  const dispatch = useAppDispatch();
  const [mode, setMode] = useState<AuthMode>("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<"request" | "verify">("request");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState("");
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function switchMode(next: AuthMode) {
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
        <div className="canvas-card rounded-2xl p-8">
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

          {mode === "login" && (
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

          {mode === "register" && (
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

          {mode === "forgot" && forgotStep === "request" && (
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

          {mode === "forgot" && forgotStep === "verify" && (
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

          <div className="canvas-subcard mt-6 rounded-xl p-3 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
            All agents, workflows, tools, and AI keys are scoped to your signed-in account.
          </div>
        </div>
      </SpringFadeIn>
    </div>
  );
}
