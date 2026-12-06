"use client";

import { useState } from "react";
import { KeyRound, Loader2, Lock, Mail } from "lucide-react";
import { CustomInput } from "@/components/ui/CustomInput";
import { SpringFadeIn } from "@/components/ui/SpringMotion";
import { useAppDispatch } from "@/store";
import { fetchStudioData, setUser } from "@/store/studioSlice";

export function LoginScreen() {
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <SpringFadeIn className="w-full max-w-md">
        <div className="glass-panel rounded-2xl p-8">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C5CFF] to-[#C084FC] text-sm font-bold text-white shadow-[0_0_24px_rgba(124,92,255,0.45)]">
              FF
            </span>
            <div>
              <h1 className="text-lg font-semibold text-white">Sign in to FlowForge</h1>
              <p className="text-xs text-zinc-400">
                Access your AI agents, workflows, and API keys
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
              placeholder="••••••••"
              icon={<Lock className="h-4 w-4" />}
            />

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#9F7AEA] py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(124,92,255,0.4)] transition hover:brightness-110 disabled:opacity-60"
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

          <div className="mt-6 rounded-xl border border-white/[0.07] bg-black/30 p-3 text-center text-[11px] text-zinc-400">
            Registration will be added next. All agents, flows, tools, and keys are scoped to
            your signed-in account.
          </div>
        </div>
      </SpringFadeIn>
    </div>
  );
}
