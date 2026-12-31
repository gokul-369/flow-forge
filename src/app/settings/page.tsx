"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  CreditCard,
  Download,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { setUser } from "@/store/studioSlice";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SpringCollapse, SpringFadeIn, SpringSegmentedToggle } from "@/components/ui/SpringMotion";
import { GitHubIcon, GoogleIcon } from "@/components/icons/BrandIcons";
import { getPlanLimits, normalizePlan } from "@/lib/plans";
import { isAdminEmail } from "@/lib/admin";

export default function SettingsPage() {
  const dispatch = useAppDispatch();
  const { user, authChecked, agents, flows, integrations, tools } = useAppSelector((s) => s.studio);

  const [name, setName] = useState(user?.name ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  // Studio preferences
  const [autoLiveRuns, setAutoLiveRuns] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("ff_pref_live_runs") !== "0" : true
  );
  const [exportedNotice, setExportedNotice] = useState(false);

  // Plan & billing
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">(() => {
    if (typeof window === "undefined") return "yearly";
    return new URLSearchParams(window.location.search).get("interval") === "monthly"
      ? "monthly"
      : "yearly";
  });
  const [billingBusy, setBillingBusy] = useState(false);
  const [billingNotice, setBillingNotice] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [switchTargetInterval, setSwitchTargetInterval] = useState<"monthly" | "yearly" | null>(
    null
  );
  const syncedBillingRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authChecked || syncedBillingRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const isCheckoutReturn = params.get("billing") === "success";
    const gatewayStatus = (params.get("status") || "").toLowerCase();
    const isFailedReturn =
      gatewayStatus === "failed" ||
      gatewayStatus === "cancelled" ||
      gatewayStatus === "canceled" ||
      gatewayStatus === "expired";
    const subscriptionId = params.get("subscription_id") || undefined;
    const paymentId = params.get("payment_id") || undefined;
    const interval = params.get("interval") || undefined;
    const provider = params.get("provider") || undefined;

    if (isCheckoutReturn && (subscriptionId || paymentId)) {
      syncedBillingRef.current = true;
      let cancelled = false;
      let completed = false;
      let retryTimer: ReturnType<typeof setTimeout> | null = null;
      const attemptSync = async (attempt: number) => {
        try {
          const res = await fetch("/api/billing/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ provider, subscriptionId, paymentId, interval }),
          });
          const data = await res.json().catch(() => ({}));
          if (cancelled) return;

          if (res.ok && data?.synced && data?.user) {
            completed = true;
            dispatch(setUser(data.user));
            if (data.downgraded || data.user.plan !== "pro") {
              setBillingNotice(null);
              setBillingError(
                typeof data.error === "string"
                  ? data.error
                  : "Payment failed or subscription is inactive. Your Pro plan is not active."
              );
            } else {
              setBillingError(null);
              setBillingNotice(
                data.user.subscriptionStatus === "canceling"
                  ? "Auto-renewal is canceled. Your Pro access remains active until the end of the billing period."
                  : "Your Pro subscription is active."
              );
            }
            window.history.replaceState({}, "", "/settings");
          } else if (!data?.failed && attempt < 4) {
            setBillingError(null);
            setBillingNotice("Confirming your subscription update...");
            retryTimer = setTimeout(() => {
              if (!cancelled) void attemptSync(attempt + 1);
            }, 2000);
          } else if (data?.error) {
            completed = true;
            setBillingNotice(null);
            setBillingError(data.error);
          }
        } catch {
          if (!cancelled) {
            completed = true;
            setBillingError("Could not verify payment status.");
          }
        }
      };
      void attemptSync(0);
      return () => {
        cancelled = true;
        if (retryTimer) clearTimeout(retryTimer);
        if (!completed) syncedBillingRef.current = false;
      };
    }

    if (isCheckoutReturn && isFailedReturn) {
      syncedBillingRef.current = true;
      queueMicrotask(() => {
        setBillingNotice(null);
        setBillingError("Payment failed or was canceled. Your plan has not been upgraded.");
      });
      window.history.replaceState({}, "", "/settings");
      return;
    }

    if (user?.plan === "pro" && !isAdminEmail(user.email)) {
      syncedBillingRef.current = true;
      fetch("/api/billing/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
        .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => ({})) }))
        .then(({ ok, data }) => {
          if (ok && data?.synced && data?.user) {
            dispatch(setUser(data.user));
          }
        })
        .catch(() => null);
    }
  }, [dispatch, authChecked, user?.plan, user?.email]);

  useEffect(() => {
    if (!user) return;
    queueMicrotask(() => {
      setName(user.name);
      setAvatarUrl(user.avatarUrl ?? null);
    });
  }, [user]);

  useEffect(() => {
    const syncTheme = () => setDarkMode(document.documentElement.classList.contains("dark"));
    queueMicrotask(syncTheme);

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  function updatePref(key: string, val: boolean, setter: (v: boolean) => void) {
    setter(val);
    localStorage.setItem(key, val ? "1" : "0");
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error || "Failed to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 2500);
    } catch {
      setPasswordError("Network error while updating password.");
    } finally {
      setChangingPassword(false);
    }
  }

  function handleExportWorkspace() {
    const payload = {
      exportedAt: new Date().toISOString(),
      agents,
      flows,
      tools: tools.filter((t) => t.type !== "BUILTIN"),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `flowforge-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportedNotice(true);
    setTimeout(() => setExportedNotice(false), 2000);
  }

  function applyTheme(nextDark: boolean) {
    setDarkMode(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    localStorage.setItem("ff_theme", nextDark ? "dark" : "light");
  }

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      setError("Failed to read the selected image file.");
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        setError("Unsupported or corrupted image file. Please choose a valid PNG or JPEG.");
      };
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        setAvatarUrl(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Display name cannot be empty.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), avatarUrl }),
      });
      if (!res.ok) {
        setError("Could not update profile. Please try again.");
        return;
      }
      const data = await res.json();
      if (data.user) {
        dispatch(setUser(data.user));
      }
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.replace("/login");
    } catch {
      setLoggingOut(false);
    }
  }

  async function handleUpgradeToPro() {
    setBillingError(null);
    setBillingNotice(null);
    setBillingBusy(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "pro", interval: billingInterval }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBillingError(data?.error || "Could not start checkout.");
        return;
      }
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      if (data.upgraded && data.user) {
        dispatch(setUser(data.user));
        setBillingNotice("Upgraded to Pro (Test Mode — $0 charged).");
      }
    } catch {
      setBillingError("Network error while contacting billing.");
    } finally {
      setBillingBusy(false);
    }
  }

  async function handleSwitchBillingInterval(targetInterval: "monthly" | "yearly") {
    setSwitchTargetInterval(null);
    setBillingError(null);
    setBillingNotice(null);
    setBillingBusy(true);
    try {
      const res = await fetch("/api/billing/change-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval: targetInterval }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBillingError(data?.error || "Could not switch billing interval.");
        return;
      }
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      if (data.user) {
        dispatch(setUser(data.user));
      }
      setBillingNotice(
        targetInterval === "yearly"
          ? "Switched to Yearly billing ($60/yr)."
          : "Switched to Monthly billing ($6/mo)."
      );
    } catch {
      setBillingError("Network error while switching billing interval.");
    } finally {
      setBillingBusy(false);
    }
  }

  async function handleDowngradeToFree() {
    setBillingError(null);
    setBillingNotice(null);
    setBillingBusy(true);
    try {
      const res = await fetch("/api/billing/cancel", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setBillingError(data?.error || "Could not downgrade plan.");
        return;
      }
      if (data.user) {
        dispatch(setUser(data.user));
      }
      setBillingNotice(
        data.canceling
          ? "Auto-renewal canceled. You keep Pro access until the end of your current billing period."
          : "Switched back to the Free plan."
      );
    } catch {
      setBillingError("Network error while updating plan.");
    } finally {
      setBillingBusy(false);
    }
  }

  async function handleResetFreeDev() {
    setBillingError(null);
    setBillingNotice(null);
    setBillingBusy(true);
    try {
      const res = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ immediate: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBillingError(data?.error || "Could not reset plan.");
        return;
      }
      if (data.user) {
        dispatch(setUser(data.user));
      }
      setBillingNotice("Reset to Free tier (Dev).");
    } catch {
      setBillingError("Network error while resetting plan.");
    } finally {
      setBillingBusy(false);
    }
  }

  const currentPlan = normalizePlan(user?.plan, user?.email);
  const limits = getPlanLimits(user?.plan, user?.email);
  const isOwner = isAdminEmail(user?.email);
  const isPaidPro = currentPlan !== "free";

  const initials = (name || user?.name || "U")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <SpringFadeIn className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Customize your profile, photo, plan, and studio preferences.
        </p>
      </div>

      {/* Plan & Billing */}
      <section id="billing" className="canvas-card space-y-5 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400">
              <CreditCard className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  Plan &amp; Billing
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    isPaidPro
                      ? "bg-indigo-600 text-white"
                      : "border border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {currentPlan === "team" ? "Team" : currentPlan === "pro" ? "Pro" : "Free"}
                </span>
                {isOwner ? (
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                    Owner · Unlimited
                  </span>
                ) : isPaidPro ? (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    {user?.subscriptionStatus === "canceling"
                      ? "Cancels at period end"
                      : user?.planInterval === "monthly"
                        ? "Billed Monthly"
                        : "Billed Yearly"}
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isPaidPro
                  ? "Unlimited agents, workflows, Marketplace publishing, and REST API triggers."
                  : "Free tier includes up to 3 AI agents and 2 visual workflows."}
              </p>
            </div>
          </div>

          {!isPaidPro ? (
            <SpringSegmentedToggle
              value={billingInterval}
              onChange={setBillingInterval}
              className="border-[#EFECE6] bg-[#FAF9F6] dark:border-[#2C2C38] dark:bg-[#111116]"
              buttonClassName="px-3 py-1 text-[11px]"
              options={[
                { value: "monthly", label: "$6/mo" },
                { value: "yearly", label: "$5/mo · 2 months on me" },
              ]}
            />
          ) : null}
        </div>

        <SpringCollapse open={Boolean(billingError)} unmountOnExit>
          {billingError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {billingError}
            </div>
          )}
        </SpringCollapse>

        <SpringCollapse open={Boolean(billingNotice)} unmountOnExit>
          {billingNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              {billingNotice}
            </div>
          )}
        </SpringCollapse>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="canvas-subcard rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-200">
              <span>AI Agents</span>
              <span className="font-mono">
                {agents.length} / {!Number.isFinite(limits.maxAgents) ? "∞" : limits.maxAgents}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{
                  width: !Number.isFinite(limits.maxAgents)
                    ? "100%"
                    : `${Math.min(100, (agents.length / limits.maxAgents) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="canvas-subcard rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-200">
              <span>Visual Workflows</span>
              <span className="font-mono">
                {flows.length} / {!Number.isFinite(limits.maxFlows) ? "∞" : limits.maxFlows}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{
                  width: !Number.isFinite(limits.maxFlows)
                    ? "100%"
                    : `${Math.min(100, (flows.length / limits.maxFlows) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {isPaidPro && user?.planCurrentPeriodEnd
              ? user.subscriptionStatus === "canceling"
                ? `Pro access ends on ${new Date(user.planCurrentPeriodEnd).toLocaleDateString()}. You won't be charged again.`
                : `Your saved payment method will be automatically charged ${
                    user.planInterval === "monthly" ? "$6/mo" : "$60/yr"
                  } on ${new Date(user.planCurrentPeriodEnd).toLocaleDateString()} (${
                    user.planInterval === "monthly" ? "Monthly" : "Yearly"
                  }). Cancel anytime.`
              : `Your saved payment method will be charged ${
                  billingInterval === "yearly" ? "$60 every year" : "$6 every month"
                } automatically until canceled. Cancel anytime.`}{" "}
            <Link href="/terms" className="underline hover:text-zinc-800 dark:hover:text-zinc-200">
              Terms
            </Link>
            {" · "}
            <Link href="/privacy" className="underline hover:text-zinc-800 dark:hover:text-zinc-200">
              Privacy
            </Link>
            {" · "}
            <Link href="/refund" className="underline hover:text-zinc-800 dark:hover:text-zinc-200">
              Refund Policy
            </Link>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {process.env.NODE_ENV !== "production" && isPaidPro && !isOwner ? (
              <button
                type="button"
                disabled={billingBusy}
                onClick={handleResetFreeDev}
                className="canvas-subcard inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-medium text-amber-700 hover:border-amber-400 disabled:opacity-50 dark:text-amber-300"
              >
                Reset to Free (Dev)
              </button>
            ) : null}

            {!isPaidPro ? (
              <button
                type="button"
                disabled={billingBusy}
                onClick={handleUpgradeToPro}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {billingBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {billingBusy
                  ? "Processing..."
                  : `Upgrade to Pro (${billingInterval === "yearly" ? "$60/yr" : "$6/mo"})`}
              </button>
            ) : !isOwner && user?.subscriptionStatus !== "canceling" ? (
              <>
                {user?.paymentProvider === "dodo" || !user?.paymentProvider ? (
                  <button
                    type="button"
                    disabled={billingBusy}
                    onClick={() =>
                      setSwitchTargetInterval(
                        user?.planInterval === "monthly" ? "yearly" : "monthly"
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                  >
                    {billingBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    {user?.planInterval === "monthly"
                      ? "Switch to Yearly ($60/yr)"
                      : "Switch to Monthly ($6/mo)"}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={billingBusy}
                  onClick={handleDowngradeToFree}
                  className="canvas-subcard inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-700 hover:border-red-300 hover:text-red-600 disabled:opacity-50 dark:text-zinc-300 dark:hover:text-red-400"
                >
                  {billingBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Cancel Subscription
                </button>
              </>
            ) : null}
          </div>
        </div>
        <ConfirmDialog
          open={switchTargetInterval !== null}
          title={
            switchTargetInterval === "yearly"
              ? "Switch to Yearly billing ($60/yr)?"
              : "Switch to Monthly billing ($6/mo)?"
          }
          description={
            switchTargetInterval === "yearly"
              ? `You won't be double-charged. Your remaining paid Monthly time${
                  user?.planCurrentPeriodEnd
                    ? ` (through ${new Date(user.planCurrentPeriodEnd).toLocaleDateString()})`
                    : ""
                } carries over. After it ends, your saved card or payment method will be charged $60/yr automatically, and your current Monthly plan will be canceled automatically.`
              : `You won't be double-charged. Your remaining paid Yearly time${
                  user?.planCurrentPeriodEnd
                    ? ` (through ${new Date(user.planCurrentPeriodEnd).toLocaleDateString()})`
                    : ""
                } carries over. After it ends, your saved card or payment method will be charged $6/mo automatically, and your current Yearly plan will be canceled automatically.`
          }
          confirmLabel={
            switchTargetInterval === "yearly" ? "Switch to Yearly" : "Switch to Monthly"
          }
          variant="info"
          onConfirm={() => {
            if (switchTargetInterval) void handleSwitchBillingInterval(switchTargetInterval);
          }}
          onCancel={() => setSwitchTargetInterval(null)}
        />
      </section>

      {/* Profile Settings */}
      <form onSubmit={handleSaveProfile} className="canvas-card space-y-5 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400">
              <User className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Your Profile</h2>
                {(user?.authProvider === "google" || user?.authProvider === "github") && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                    {user.authProvider === "google" ? (
                      <>
                        <GoogleIcon className="h-3 w-3 shrink-0" />
                        Signed in with Google
                      </>
                    ) : (
                      <>
                        <GitHubIcon className="h-3 w-3 shrink-0 fill-current" />
                        Signed in with GitHub
                      </>
                    )}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Personalize your name and profile photo
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : savedNotice ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {saving ? "Saving..." : savedNotice ? "Saved" : "Save Changes"}
          </button>
        </div>

        <SpringCollapse open={Boolean(error)} unmountOnExit>
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </div>
          )}
        </SpringCollapse>

        {/* Avatar Upload */}
        <div className="flex flex-wrap items-center gap-4">
          {avatarUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={avatarUrl}
              alt={name || "Profile"}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-2xl border border-[#E4E2DA] object-cover dark:border-[#2C2C38]"
            />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white">
              {initials}
            </span>
          )}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="canvas-subcard inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-indigo-400 dark:text-zinc-200"
              >
                <Camera className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                Change Photo
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(null)}
                  className="canvas-subcard inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:border-red-300 hover:text-red-600 dark:text-zinc-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
            <p className="text-[11px] text-zinc-400">PNG or JPG recommended.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <CustomInput
            label="Display Name"
            required
            value={name}
            onChange={setName}
            placeholder="Your name"
          />
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Email
            </label>
            <div className="canvas-subcard flex h-[38px] items-center rounded-xl px-3.5 text-sm text-zinc-500 dark:text-zinc-400">
              {user?.email ?? "—"}
            </div>
          </div>
        </div>
      </form>

      {/* Studio Preferences & Theme */}
      <section className="canvas-card space-y-5 rounded-2xl p-6">
        <div className="flex items-center gap-2.5 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400">
            <Palette className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Appearance &amp; Workspace
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Choose your canvas theme and inspect workspace usage
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={!darkMode}
            onClick={() => applyTheme(false)}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
              !darkMode
                ? "border-indigo-600 bg-indigo-50/60 dark:border-indigo-500"
                : "border-[#E4E2DA] bg-white hover:border-indigo-400 dark:border-[#2C2C38] dark:bg-[#14141A]"
            }`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
              <Sun className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-white">
                Light Canvas
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Crisp studio paper surface
              </div>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={darkMode}
            onClick={() => applyTheme(true)}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
              darkMode
                ? "border-indigo-500 bg-indigo-500/15"
                : "border-[#E4E2DA] bg-white hover:border-indigo-400 dark:border-[#2C2C38] dark:bg-[#14141A]"
            }`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-400">
              <Moon className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-white">
                Dark Canvas
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Low-glare matte slate surface
              </div>
            </div>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="canvas-subcard rounded-xl p-3.5 text-center">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Agents</div>
            <div className="mt-1 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              {agents.length}
            </div>
          </div>
          <div className="canvas-subcard rounded-xl p-3.5 text-center">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Workflows</div>
            <div className="mt-1 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              {flows.length}
            </div>
          </div>
          <div className="canvas-subcard rounded-xl p-3.5 text-center">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Providers</div>
            <div className="mt-1 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              {integrations.length}
            </div>
          </div>
          <div className="canvas-subcard rounded-xl p-3.5 text-center">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Tools</div>
            <div className="mt-1 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              {tools.length}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#EFECE6] pt-4 dark:border-[#2C2C38]">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Signed in as <strong className="text-zinc-900 dark:text-white">{user?.email}</strong>
          </span>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="canvas-subcard inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-red-600 hover:border-red-300 dark:text-red-400 cursor-pointer"
          >
            {loggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            Sign Out
          </button>
        </div>
      </section>

      {/* Security & Change Password */}
      <form onSubmit={handleChangePassword} className="canvas-card space-y-5 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Security &amp; Password
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Update your account password or set one for SSO-linked accounts
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={changingPassword}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {changingPassword ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : passwordSaved ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
            {passwordSaved ? "Updated" : "Update Password"}
          </button>
        </div>

        <SpringCollapse open={Boolean(passwordError)} unmountOnExit>
          {passwordError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {passwordError}
            </div>
          )}
        </SpringCollapse>

        <SpringCollapse open={passwordSaved} unmountOnExit>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            Your password has been updated successfully.
          </div>
        </SpringCollapse>

        <div className="grid gap-4 sm:grid-cols-3">
          <CustomInput
            label="Current Password"
            type="password"
            value={currentPassword}
            onChange={setCurrentPassword}
            placeholder="Optional for SSO accounts"
            icon={<Lock className="h-4 w-4" />}
          />
          <CustomInput
            label="New Password"
            type="password"
            required
            value={newPassword}
            onChange={setNewPassword}
            placeholder="At least 8 characters"
            icon={<KeyRound className="h-4 w-4" />}
          />
          <CustomInput
            label="Confirm New Password"
            type="password"
            required
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Repeat new password"
            icon={<ShieldCheck className="h-4 w-4" />}
          />
        </div>
      </form>

      {/* Studio Execution & Export */}
      <section className="canvas-card space-y-5 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-400">
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Studio Preferences &amp; Backup
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Configure default canvas behavior or export your agents and workflows
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportWorkspace}
            className="canvas-subcard inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-700 hover:border-indigo-400 dark:text-zinc-200 cursor-pointer"
          >
            {exportedNotice ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {exportedNotice ? "Exported" : "Export JSON"}
          </button>
        </div>

        <div className="canvas-subcard rounded-xl p-3.5">
          <CustomCheckbox
            checked={autoLiveRuns}
            onChange={(v) => updatePref("ff_pref_live_runs", v, setAutoLiveRuns)}
            label="Live Run Polling"
          />
          <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            Automatically enables the Live watcher on the Execution Runs page to stream in-progress runs.
          </p>
        </div>
      </section>
    </SpringFadeIn>
  );
}
