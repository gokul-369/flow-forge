"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Loader2,
  LogOut,
  Moon,
  Palette,
  Save,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { logoutStudio, setUser } from "@/store/studioSlice";
import { CustomInput } from "@/components/ui/CustomInput";
import { SpringFadeIn } from "@/components/ui/SpringMotion";

export default function SettingsPage() {
  const dispatch = useAppDispatch();
  const { user, agents, flows, integrations } = useAppSelector((s) => s.studio);

  const [name, setName] = useState(user?.name ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setAvatarUrl(user.avatarUrl ?? null);
    }
  }, [user]);

  useEffect(() => {
    setDarkMode(document.documentElement.classList.contains("dark"));
  }, []);

  function applyTheme(nextDark: boolean) {
    setDarkMode(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    localStorage.setItem("ff_theme", nextDark ? "dark" : "light");
  }

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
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
        <div className="flex items-center justify-between border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400">
              <User className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Your Profile</h2>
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

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </div>
        )}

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

        <div className="grid grid-cols-3 gap-3">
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
        </div>

        <div className="flex items-center justify-between border-t border-[#EFECE6] pt-4 dark:border-[#2C2C38]">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Signed in as <strong className="text-zinc-900 dark:text-white">{user?.email}</strong>
          </span>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="canvas-subcard inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-red-600 hover:border-red-300 dark:text-red-400"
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
    </SpringFadeIn>
  );
}
