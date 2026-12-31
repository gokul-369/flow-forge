"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  HelpCircle,
  Inbox,
  Keyboard,
  Loader2,
  MessageSquarePlus,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import { SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CustomTextarea } from "@/components/ui/CustomTextarea";
import { FlowForgeLogo } from "@/components/icons/BrandIcons";
import { startProductTour } from "@/components/onboarding/ProductTour";

type TicketCategory = "BUG" | "FEATURE" | "QUESTION" | "ACCOUNT";

interface UserTicket {
  id: string;
  category: TicketCategory;
  subject: string;
  message: string;
  pagePath: string | null;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  adminNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const FAQS = [
  {
    q: "Can I try FlowForge without adding an API key?",
    a: "Yes. New workspaces include Simulator Mode so you can build agents, wire DAG workflows, and run live execution traces immediately. Add an OpenAI, Anthropic, Gemini, or Ollama key in Integrations & Tools whenever you're ready for real LLM responses.",
  },
  {
    q: "How do I pass data between workflow nodes?",
    a: "Each node receives the output of its upstream connected node(s). Connect Trigger → Agent → Router → Output inside Flow Canvas; Router (Condition) nodes inspect the previous output to branch execution dynamically.",
  },
  {
    q: "Why does my workflow show an error or skip a node?",
    a: "Open Execution Runs and click the red or skipped node card to inspect its exact input/output payload and error trace. Common causes are an invalid/expired API key, missing required tool config, or a condition branch evaluating to false.",
  },
  {
    q: "Can I trigger a saved workflow from my own app?",
    a: "Yes. Invoke any saved workflow with a POST request to /api/v1/flows/<workflow-id>/invoke sending JSON input. See the REST API card above for a ready-to-copy curl snippet.",
  },
  {
    q: "Are my provider API keys stored securely?",
    a: "All integration keys are encrypted at rest before being stored in PostgreSQL and are always masked in API responses.",
  },
  {
    q: "How do I know when my support ticket is resolved?",
    a: "Open the My Tickets tab right here to track live status (Open, In Progress, Resolved) and read developer replies. You'll also receive an email update when email delivery is enabled.",
  },
];

const SHORTCUTS = [
  { keys: ["⌘", "K"], desc: "Quick jump to agents, flows, or tools" },
  { keys: ["Esc"], desc: "Close active modal, drawer, or search" },
  { keys: ["←", "→"], desc: "Step through the interactive product tour" },
  { keys: ["Drag"], desc: "Connect output handle to input handle on Flow Canvas" },
];

const STATUS_BADGE: Record<UserTicket["status"], { label: string; cls: string }> = {
  OPEN: {
    label: "Open",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  IN_PROGRESS: {
    label: "In Progress",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  },
  RESOLVED: {
    label: "Resolved",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
};

const CURL_SNIPPET = `curl -X POST https://your-domain/api/v1/flows/<FLOW_ID>/invoke \\
  -H "Content-Type: application/json" \\
  -d '{"input": "Summarize this pull request"}'`;

export default function HelpPage() {
  const [tab, setTab] = useState<"guides" | "contact" | "tickets">("guides");
  const [faqQuery, setFaqQuery] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // Support ticket form state
  const [category, setCategory] = useState<TicketCategory>("BUG");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  // User tickets history
  const [tickets, setTickets] = useState<UserTicket[]>([]);
  const [ticketsLoaded, setTicketsLoaded] = useState(false);
  const [ticketsLoading, setTicketsLoading] = useState(false);

  const loadTickets = useCallback(async () => {
    setTicketsLoading(true);
    try {
      const res = await fetch("/api/support", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setTickets(data.tickets ?? []);
      setTicketsLoaded(true);
    } finally {
      setTicketsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/support", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setTickets(data.tickets ?? []);
        setTicketsLoaded(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  function copyCurl() {
    navigator.clipboard.writeText(CURL_SNIPPET);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 1600);
  }

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          subject,
          message,
          pagePath: typeof window !== "undefined" ? window.location.pathname : "/help",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(data.error || "Could not submit ticket.");
        return;
      }
      setSubject("");
      setMessage("");
      setSubmitSuccess(
        data.emailSent
          ? "Ticket submitted and the developer has been notified by email."
          : "Ticket submitted! Track status and replies under My Tickets."
      );
      if (data.ticket) {
        setTickets((prev) => [data.ticket, ...prev]);
      } else {
        void loadTickets();
      }
    } catch {
      setSubmitError("Network error while submitting ticket. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SpringFadeIn className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="canvas-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
            <HelpCircle className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Help Center &amp; Support</span>
          </div>
          <h1 className="font-display mt-2.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            How can we help?
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Quick-start guides, troubleshooting FAQs, product tour, and direct developer support.
          </p>
        </div>

        <button
          type="button"
          onClick={startProductTour}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#4f46e5] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
        >
          <Compass className="h-4 w-4" />
          Replay Product Tour
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SpringTabs
          activeId={tab}
          onChange={(id) => setTab(id as "guides" | "contact" | "tickets")}
          tabs={[
            {
              id: "guides",
              label: "Guides & FAQ",
              icon: <BookOpen className="h-3.5 w-3.5" />,
            },
            {
              id: "contact",
              label: "Contact Support",
              icon: <MessageSquarePlus className="h-3.5 w-3.5" />,
            },
            {
              id: "tickets",
              label: "My Tickets",
              icon: <Inbox className="h-3.5 w-3.5" />,
              badge: tickets.length,
            },
          ]}
        />
      </div>

      {tab === "guides" && (
        <div className="min-w-0 max-w-full space-y-6">
          {/* Quick Start Guide Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="canvas-card min-w-0 overflow-hidden rounded-2xl p-5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                Node Types
              </div>
              <h2 className="font-display mt-2 text-sm font-semibold text-zinc-900 dark:text-white">
                Understanding the DAG Canvas
              </h2>
              <ul className="mt-2.5 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                <li><strong className="text-emerald-600 dark:text-emerald-400">Trigger</strong> — Entry payload from UI run or REST webhook.</li>
                <li><strong className="text-indigo-600 dark:text-indigo-400">Agent</strong> — LLM persona with prompt, model &amp; tools.</li>
                <li><strong className="text-amber-600 dark:text-amber-400">Router</strong> — Conditional branch evaluating upstream output.</li>
                <li><strong className="text-sky-600 dark:text-sky-400">Tool</strong> — Built-in action or custom HTTP webhook.</li>
                <li><strong className="text-violet-600 dark:text-violet-400">Output</strong> — Final formatted result streamed via SSE.</li>
              </ul>
            </div>

            <div className="canvas-card flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-5">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    REST API
                  </span>
                  <button
                    type="button"
                    onClick={copyCurl}
                    className="canvas-subcard inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-400 dark:text-zinc-200"
                  >
                    {copiedSnippet ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedSnippet ? "Copied" : "Copy"}
                  </button>
                </div>
                <h2 className="font-display mt-2 text-sm font-semibold text-zinc-900 dark:text-white">
                  Invoke any flow externally
                </h2>
                <pre className="canvas-subcard mt-2.5 w-full max-w-full overflow-x-auto rounded-xl p-3 font-mono text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {CURL_SNIPPET}
                </pre>
              </div>
            </div>
          </div>

          {/* Searchable FAQ */}
          <section className="canvas-card rounded-2xl p-5">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                Frequently Asked Questions
              </h2>
              <div className="w-full sm:w-64">
                <CustomInput
                  type="text"
                  value={faqQuery}
                  onChange={setFaqQuery}
                  placeholder="Search FAQs..."
                  icon={<Search className="h-3.5 w-3.5" />}
                />
              </div>
            </div>

            {filteredFaqs.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-400">
                No matching FAQs. Send us a question in the Contact Support tab!
              </p>
            ) : (
              <div className="space-y-2">
                {filteredFaqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={faq.q} className="canvas-subcard overflow-hidden rounded-xl transition-colors hover:border-indigo-400/60">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-semibold text-zinc-900 dark:text-white"
                      >
                        <span>{faq.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            isOpen ? "rotate-180 text-indigo-600 dark:text-indigo-400" : ""
                          }`}
                        />
                      </button>
                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="border-t border-[#e5e7eb] px-4 py-3.5 text-xs leading-relaxed text-zinc-600 dark:border-[#2c2d3a] dark:text-zinc-300">
                            {faq.a}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Keyboard Shortcuts */}
          <section className="canvas-card rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                Shortcuts &amp; Quick Controls
              </h2>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {SHORTCUTS.map((s) => (
                <div
                  key={s.desc}
                  className="canvas-subcard flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                >
                  <span className="text-xs text-zinc-600 dark:text-zinc-300">{s.desc}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {s.keys.map((k) => (
                      <kbd
                        key={k}
                        className="canvas-card rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:text-zinc-200"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === "contact" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="canvas-card rounded-2xl p-6 lg:col-span-8">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Send a Support Ticket
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Found a bug, have a feature idea, or need help with a workflow? Your message goes straight to the FlowForge developer.
            </p>

            {submitError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                {submitError}
              </div>
            )}

            {submitSuccess && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {submitSuccess}
                </span>
                <button
                  type="button"
                  onClick={() => setTab("tickets")}
                  className="shrink-0 font-semibold underline"
                >
                  View My Tickets
                </button>
              </div>
            )}

            <form onSubmit={handleSubmitTicket} className="mt-5 space-y-4">
              <CustomSelect
                label="Category"
                value={category}
                onChange={(val) => setCategory(val as TicketCategory)}
                options={[
                  { value: "BUG", label: "Bug Report" },
                  { value: "FEATURE", label: "Feature Request" },
                  { value: "QUESTION", label: "Question / Help" },
                  { value: "ACCOUNT", label: "Account / Auth" },
                ]}
              />

              <CustomInput
                label="Subject"
                type="text"
                required
                value={subject}
                onChange={setSubject}
                placeholder="Short summary (e.g. Router node skips branch)"
              />

              <CustomTextarea
                label="Details"
                rows={5}
                value={message}
                onChange={setMessage}
                placeholder="Tell us what happened, steps to reproduce, or what you'd like to see..."
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#4f46e5] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#4338ca] disabled:opacity-60 dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {submitting ? "Submitting..." : "Submit Ticket"}
                </button>
              </div>
            </form>
          </section>

          <aside className="flex flex-col gap-4 lg:col-span-4">
            <div className="canvas-card rounded-2xl p-5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <Sparkles className="h-3.5 w-3.5" />
                Faster Resolution
              </div>
              <h3 className="font-display mt-2 text-sm font-semibold text-zinc-900 dark:text-white">
                What helps us debug quickly
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <span>Mention the workflow or agent name where you hit the issue.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <span>Include the error text from Execution Runs if a step failed.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <span>Share quick steps to reproduce so we can fix it fast.</span>
                </li>
              </ul>
            </div>

            <div className="canvas-card rounded-2xl p-5">
              <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                Track your request
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Every ticket is saved to your account. Check live status and developer replies anytime under <strong>My Tickets</strong>.
              </p>
              <button
                type="button"
                onClick={() => setTab("tickets")}
                className="canvas-subcard mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:border-indigo-400 dark:text-zinc-200"
              >
                <Inbox className="h-3.5 w-3.5" />
                View My Tickets ({tickets.length})
              </button>
            </div>
          </aside>
        </div>
      )}

      {tab === "tickets" && (
        <section className="canvas-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
              Your Support Tickets ({tickets.length})
            </h2>
            <button
              type="button"
              onClick={() => setTab("contact")}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              + New Ticket
            </button>
          </div>

          {ticketsLoading && !ticketsLoaded ? (
            <div className="flex items-center justify-center py-10 text-xs text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading your tickets...
            </div>
          ) : tickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#e5e7eb] py-10 text-center dark:border-[#2c2d3a]">
              <Inbox className="mx-auto mb-2 h-7 w-7 text-zinc-400" />
              <p className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
                No tickets submitted yet
              </p>
              <p className="mt-1 text-[11px] text-zinc-400">
                Questions or bugs? Submit one under Contact Support.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {tickets.map((t) => {
                const badge = STATUS_BADGE[t.status] ?? STATUS_BADGE.OPEN;
                return (
                  <article
                    key={t.id}
                    className="canvas-card overflow-hidden rounded-2xl border-[#e5e7eb] dark:border-[#2c2d3a]"
                  >
                    {/* Ticket Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#f9fafb]/80 px-5 py-3 dark:border-[#2c2d3a] dark:bg-[#20212b]/60">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="rounded-md bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                          {t.category}
                        </span>
                        <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                          {t.subject}
                        </h3>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {/* Conversation Thread */}
                    <div className="p-5">
                      {/* User message */}
                      <div className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-200 text-[11px] font-bold text-zinc-700 dark:bg-[#2c2d3a] dark:text-zinc-200">
                            You
                          </span>
                          <span className="my-1.5 w-px flex-1 bg-[#e5e7eb] dark:bg-[#2c2d3a]" />
                        </div>
                        <div className="min-w-0 flex-1 pb-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                              Your request
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] text-zinc-400">
                              <Clock className="h-3 w-3" />
                              {new Date(t.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                            {t.message}
                          </p>
                        </div>
                      </div>

                      {/* Developer reply OR waiting indicator */}
                      {t.adminNote ? (
                        <div className="flex gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs ring-1 ring-[#e5e7eb] dark:bg-[#20212b] dark:ring-[#2c2d3a]">
                            <FlowForgeLogo className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1 rounded-2xl border border-indigo-200/80 bg-indigo-50/55 p-3.5 dark:border-indigo-500/25 dark:bg-indigo-500/[0.08]">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                                FlowForge Team
                              </span>
                              <span className="rounded-md bg-indigo-600/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                                Developer
                              </span>
                              <span className="text-[10px] text-zinc-400">
                                {new Date(t.updatedAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-zinc-700 dark:text-zinc-200">
                              {t.adminNote}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#e5e7eb] text-zinc-400 dark:border-[#2c2d3a]">
                            <Clock className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-[11px] italic text-zinc-400">
                            {t.status === "RESOLVED"
                              ? t.resolvedAt
                                ? `Marked resolved on ${new Date(t.resolvedAt).toLocaleDateString()}.`
                                : "Marked resolved."
                              : t.status === "IN_PROGRESS"
                              ? "The developer is actively looking into this."
                              : "Received — waiting for developer reply."}
                          </span>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </SpringFadeIn>
  );
}
