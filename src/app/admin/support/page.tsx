"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { SpringFadeIn } from "@/components/ui/SpringMotion";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomTextarea } from "@/components/ui/CustomTextarea";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { FlowForgeLogo } from "@/components/icons/BrandIcons";

type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

interface AdminTicket {
  id: string;
  userId: string | null;
  email: string;
  userName: string;
  category: string;
  subject: string;
  message: string;
  pagePath: string | null;
  status: TicketStatus;
  adminNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Counts {
  ALL: number;
  OPEN: number;
  IN_PROGRESS: number;
  RESOLVED: number;
}

const STATUS_META: Record<TicketStatus, { label: string; badge: string }> = {
  OPEN: {
    label: "Open",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badge:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  },
  RESOLVED: {
    label: "Resolved",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
};

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<AdminTicket[]>([]);
  const [counts, setCounts] = useState<Counts>({ ALL: 0, OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 });
  const [filterStatus, setFilterStatus] = useState<"ALL" | TicketStatus>("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<TicketStatus>("OPEN");
  const [draftNote, setDraftNote] = useState("");
  const [notifyUser, setNotifyUser] = useState(true);

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyTicketsPayload = useCallback(
    (list: AdminTicket[], nextCounts?: Counts) => {
      setTickets(list);
      if (nextCounts) setCounts(nextCounts);
      setSelectedId((prev) => {
        const nextId = prev && list.some((t) => t.id === prev) ? prev : list[0]?.id ?? null;
        const nextTicket = list.find((t) => t.id === nextId);
        if (nextTicket && nextId !== prev) {
          setDraftStatus(nextTicket.status);
          setDraftNote(nextTicket.adminNote ?? "");
        }
        return nextId;
      });
    },
    []
  );

  const fetchTickets = useCallback(
    async (status: "ALL" | TicketStatus) => {
      setLoading(true);
      setError(null);
      try {
        const qs = status === "ALL" ? "" : `?status=${status}`;
        const res = await fetch(`/api/admin/support${qs}`, { cache: "no-store" });
        if (res.status === 403) {
          setForbidden(true);
          return;
        }
        if (!res.ok) {
          setError(`Failed to load tickets (${res.status}).`);
          return;
        }
        const data = await res.json();
        applyTicketsPayload(data.tickets ?? [], data.counts);
      } catch {
        setError("Network error while loading support tickets.");
      } finally {
        setLoading(false);
      }
    },
    [applyTicketsPayload]
  );

  useEffect(() => {
    let active = true;
    const qs = filterStatus === "ALL" ? "" : `?status=${filterStatus}`;
    fetch(`/api/admin/support${qs}`, { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 403) {
          setForbidden(true);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          setError(`Failed to load tickets (${res.status}).`);
          setLoading(false);
          return;
        }
        const data = await res.json();
        if (!active) return;
        applyTicketsPayload(data.tickets ?? [], data.counts);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error while loading support tickets.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filterStatus, applyTicketsPayload]);

  const filteredTickets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        t.subject.toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.userName.toLowerCase().includes(q)
    );
  }, [tickets, query]);

  const selectedTicket =
    filteredTickets.find((t) => t.id === selectedId) ?? filteredTickets[0] ?? null;

  const selectTicket = (t: AdminTicket) => {
    setSelectedId(t.id);
    setDraftStatus(t.status);
    setDraftNote(t.adminNote ?? "");
    setFeedback(null);
    setError(null);
  };

  async function handleSave() {
    if (!selectedTicket) return;
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/support/${selectedTicket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: draftStatus,
          adminNote: draftNote,
          notifyUser,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not update ticket.");
        return;
      }
      setFeedback(
        data.userNotified
          ? "Saved & emailed update to the user."
          : "Ticket updated."
      );
      await fetchTickets(filterStatus);
    } catch {
      setError("Network error while saving update.");
    } finally {
      setSaving(false);
    }
  }

  if (forbidden) {
    return (
      <SpringFadeIn className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col items-center justify-center px-6 text-center">
        <div className="canvas-card w-full rounded-2xl p-8">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
            <ShieldAlert className="h-6 w-6" />
          </span>
          <h1 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
            Admin Access Required
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Your account isn&apos;t listed in <code className="font-mono">ADMIN_EMAILS</code>. Add your account email to the server environment variables to manage support tickets.
          </p>
        </div>
      </SpringFadeIn>
    );
  }

  return (
    <SpringFadeIn className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 px-6 py-6 lg:h-[calc(100vh-16px)] lg:overflow-hidden">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Support Inbox (Admin)
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Triage incoming tickets, mark status, and send resolution replies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "OPEN", "IN_PROGRESS", "RESOLVED"] as const).map((st) => {
            const active = filterStatus === st;
            const label =
              st === "ALL" ? "All" : st === "IN_PROGRESS" ? "In Progress" : st === "OPEN" ? "Open" : "Resolved";
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#4f46e5] bg-[#4f46e5] text-white dark:border-[#6366f1] dark:bg-[#6366f1]"
                    : "canvas-card text-zinc-600 hover:border-indigo-400 dark:text-zinc-300"
                }`}
              >
                {label} · {counts[st]}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => void fetchTickets(filterStatus)}
            disabled={loading}
            className="canvas-card inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-indigo-400 disabled:opacity-50 dark:text-zinc-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="flex min-h-0 flex-1 flex-col gap-5 lg:flex-row lg:overflow-hidden">
        {/* Left List */}
        <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col gap-3 rounded-2xl p-4 lg:h-full lg:w-[380px] xl:w-[400px]">
          <CustomInput
            type="text"
            value={query}
            onChange={setQuery}
            placeholder="Search tickets or users..."
            icon={<Search className="h-3.5 w-3.5" />}
          />

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
            {loading && tickets.length === 0 ? (
              <div className="flex items-center justify-center py-10 text-xs text-zinc-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading tickets...
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="py-10 text-center">
                <Inbox className="mx-auto mb-2 h-7 w-7 text-zinc-400" />
                <p className="text-xs text-zinc-400">No tickets in this view</p>
              </div>
            ) : (
              filteredTickets.map((t) => {
                const active = selectedTicket?.id === t.id;
                const meta = STATUS_META[t.status] ?? STATUS_META.OPEN;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTicket(t)}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      active
                        ? "canvas-card border-indigo-500/70"
                        : "canvas-subcard hover:border-indigo-400"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                        {t.subject}
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-semibold ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {t.userName} · {t.email}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-400">
                      <span className="font-mono">{t.category}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(t.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Detail */}
        <section className="canvas-card flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto rounded-2xl p-6 lg:h-full">
          {!selectedTicket ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-xs text-zinc-400">
              <Inbox className="mb-2 h-8 w-8" />
              Select a ticket to inspect and update its status.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5e7eb] pb-4 dark:border-[#2c2d3a]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                      {selectedTicket.category}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      ID: {selectedTicket.id}
                    </span>
                  </div>
                  <h2 className="font-display mt-1.5 text-lg font-semibold text-zinc-900 dark:text-white">
                    {selectedTicket.subject}
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {selectedTicket.userName} ({selectedTicket.email}) ·{" "}
                    {new Date(selectedTicket.createdAt).toLocaleString()}
                    {selectedTicket.pagePath ? ` · from ${selectedTicket.pagePath}` : ""}
                  </p>
                </div>

                <span
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                    (STATUS_META[selectedTicket.status] ?? STATUS_META.OPEN).badge
                  }`}
                >
                  {(STATUS_META[selectedTicket.status] ?? STATUS_META.OPEN).label}
                </span>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  User Message
                </div>
                <div className="canvas-subcard whitespace-pre-wrap rounded-xl p-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                  {selectedTicket.message}
                </div>
              </div>

              {selectedTicket.adminNote && (
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Current Sent Reply
                  </div>
                  <div className="relative flex gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-500/25 dark:bg-indigo-500/[0.08]">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs ring-1 ring-[#e5e7eb] dark:bg-[#20212b] dark:ring-[#2c2d3a]">
                      <FlowForgeLogo className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                          FlowForge Team
                        </span>
                        <span className="rounded-md bg-indigo-600/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                          Developer
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          Updated {new Date(selectedTicket.updatedAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-zinc-700 dark:text-zinc-200">
                        {selectedTicket.adminNote}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Triage Controls */}
              <div className="space-y-4 border-t border-[#e5e7eb] pt-4 dark:border-[#2c2d3a]">
                <div>
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Status
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["OPEN", "IN_PROGRESS", "RESOLVED"] as TicketStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setDraftStatus(st)}
                        className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                          draftStatus === st
                            ? "border-[#4f46e5] bg-[#4f46e5] text-white dark:border-[#6366f1] dark:bg-[#6366f1]"
                            : "canvas-subcard text-zinc-700 hover:border-indigo-400 dark:text-zinc-300"
                        }`}
                      >
                        {STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>

                <CustomTextarea
                  label="Developer Reply / Resolution Note"
                  rows={4}
                  value={draftNote}
                  onChange={setDraftNote}
                  placeholder="Write a reply or resolution note visible to the user under My Tickets..."
                />

                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    {error}
                  </div>
                )}

                {feedback && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {feedback}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CustomCheckbox
                    checked={notifyUser}
                    onChange={setNotifyUser}
                    label="Email status & reply to user"
                  />

                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#4f46e5] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#4338ca] disabled:opacity-60 dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {saving ? "Saving..." : "Save Update"}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </SpringFadeIn>
  );
}
