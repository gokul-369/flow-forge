"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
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
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { logoutStudio, setUser } from "@/store/studioSlice";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { SpringCollapse, SpringFadeIn } from "@/components/ui/SpringMotion";
import { GitHubIcon, GoogleIcon } from "@/components/icons/BrandIcons";

export default function SettingsPage() {
  const dispatch = useAppDispatch();
  const { user, agents, flows, integrations, tools } = useAppSelector((s) => s.studio);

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
  const [autoLiveRuns, setAutoLiveRuns] = useState(true);
  const [exportedNotice, setExportedNotice] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setAvatarUrl(user.avatarUrl ?? null);
    }
  }, [user]);

  useEffect(() => {
    const syncTheme = () => setDarkMode(document.documentElement.classList.contains("dark"));
    syncTheme();
    setAutoLiveRuns(localStorage.getItem("ff_pref_live_runs") !== "0");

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
      dispatch(logoutStudio());
      window.location.assign("/");
    } finally {
      setLoggingOut(false);
    }
  }

  const initials = (name || user?.name || "U")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <SpringFadeIn className="mx-auto w-full max-w-4xl space-y-6 px-6 py-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Customize your profile, photo, and studio preferences.
        </p>
      </div>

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
                        Google SSO
                      </>
                    ) : (
                      <>
                        <GitHubIcon className="h-3 w-3 shrink-0 fill-current" />
                        GitHub SSO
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
