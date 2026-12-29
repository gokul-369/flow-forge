"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  GitBranch,
  GitFork,
  Globe,
  Loader2,
  Lock,
  Play,
  PlayCircle,
  RotateCcw,
  Sparkles,
  TerminalSquare,
} from "lucide-react";
import { HeroCircuitCanvas } from "./HeroCircuitCanvas";
import { BentoTiltCard } from "./BentoTiltCard";
import { MarketingFooter, MarketingHeader } from "./MarketingChrome";
import { PricingSection } from "./PricingSection";
import { GitHubIcon, ProviderBrandIcon } from "@/components/icons/BrandIcons";

interface BlueprintNode {
  id: string;
  type: string;
  dot: string;
  badge: string;
  title: string;
  meta: string;
  ms: number;
  icon: typeof PlayCircle;
  detail: string;
  trace: string;
}

interface Blueprint {
  id: string;
  label: string;
  file: string;
  tokens: number;
  nodes: BlueprintNode[];
}

const BLUEPRINTS: Blueprint[] = [
  {
    id: "pr-review",
    label: "PR Review",
    file: "pr-review-pipeline.flow",
    tokens: 342,
    nodes: [
      {
        id: "trigger",
        type: "Trigger",
        dot: "bg-emerald-500",
        badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        title: "GitHub Webhook",
        meta: "pull_request.opened",
        ms: 110,
        icon: PlayCircle,
        detail: "Ingests signed PR payloads and routes diff context downstream.",
        trace: `{ "event": "pull_request.opened", "pr": 142, "files": 6 }`,
      },
      {
        id: "agent",
        type: "Agent",
        dot: "bg-[#6366f1]",
        badge: "bg-indigo-500/10 text-[#4f46e5] dark:text-indigo-300",
        title: "Code Reviewer",
        meta: "Gemini 2.5 Pro",
        ms: 680,
        icon: Bot,
        detail: "Scores security & architecture risks using your own API key.",
        trace: `"Found 1 missing auth guard in /api/billing. Risk: HIGH"`,
      },
      {
        id: "router",
        type: "Router",
        dot: "bg-amber-500",
        badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        title: "Severity Branch",
        meta: "risk == HIGH",
        ms: 140,
        icon: GitFork,
        detail: "Routes urgent warnings to escalation while skipping auto-approve.",
        trace: `{ "passed": true, "branch": "escalate", "skipped": ["auto_approve"] }`,
      },
      {
        id: "output",
        type: "Output",
        dot: "bg-violet-500",
        badge: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
        title: "PR Summary",
        meta: "SSE · 342 tokens",
        ms: 210,
        icon: TerminalSquare,
        detail: "Streams step output live over SSE and stores JSON run history.",
        trace: `"Posted review summary to PR #142 in 1.14s · 342 tokens"`,
      },
    ],
  },
  {
    id: "support-triage",
    label: "Support Triage",
    file: "support-triage.flow",
    tokens: 218,
    nodes: [
      {
        id: "trigger",
        type: "Trigger",
        dot: "bg-emerald-500",
        badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        title: "Ticket Webhook",
        meta: "POST /v1/invoke",
        ms: 90,
        icon: PlayCircle,
        detail: "Accepts customer tickets from Intercom, Help Scout, or your API.",
        trace: `{ "ticket": "#8841", "subject": "Double charge on renewal" }`,
      },
      {
        id: "agent",
        type: "Agent",
        dot: "bg-[#6366f1]",
        badge: "bg-indigo-500/10 text-[#4f46e5] dark:text-indigo-300",
        title: "Triage Classifier",
        meta: "Claude Sonnet",
        ms: 490,
        icon: Bot,
        detail: "Extracts category, sentiment, and urgency as structured JSON.",
        trace: `{ "category": "billing", "priority": "URGENT", "score": 0.96 }`,
      },
      {
        id: "router",
        type: "Router",
        dot: "bg-amber-500",
        badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        title: "Urgency Router",
        meta: "priority == URGENT",
        ms: 120,
        icon: GitFork,
        detail: "Escalates urgent billing tickets and routes FAQs to auto-draft.",
        trace: `{ "passed": true, "branch": "billing_escalation" }`,
      },
      {
        id: "output",
        type: "Output",
        dot: "bg-violet-500",
        badge: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
        title: "Draft Response",
        meta: "SSE · 218 tokens",
        ms: 180,
        icon: TerminalSquare,
        detail: "Returns a ready-to-send reply with full audit trace.",
        trace: `"Drafted refund acknowledgment for #8841 · 0.88s"`,
      },
    ],
  },
  {
    id: "research-brief",
    label: "Research Brief",
    file: "research-brief.flow",
    tokens: 510,
    nodes: [
      {
        id: "trigger",
        type: "Trigger",
        dot: "bg-emerald-500",
        badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        title: "Topic Input",
        meta: "manual · schedule",
        ms: 85,
        icon: PlayCircle,
        detail: "Starts with a research topic, URL list, or cron webhook.",
        trace: `{ "topic": "BYOK AI pricing benchmarks", "sources": 4 }`,
      },
      {
        id: "agent",
        type: "Agent",
        dot: "bg-[#6366f1]",
        badge: "bg-indigo-500/10 text-[#4f46e5] dark:text-indigo-300",
        title: "Web Extractor",
        meta: "HTTP tool · RAG",
        ms: 790,
        icon: Bot,
        detail: "Calls SSRF-guarded HTTP tools to pull grounded facts.",
        trace: `"Extracted 12 benchmarks across 4 pricing pages"`,
      },
      {
        id: "router",
        type: "Router",
        dot: "bg-amber-500",
        badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        title: "Citation Gate",
        meta: "citations >= 1",
        ms: 130,
        icon: GitFork,
        detail: "Verifies source links exist before formatting final markdown.",
        trace: `{ "passed": true, "citations": 4 }`,
      },
      {
        id: "output",
        type: "Output",
        dot: "bg-violet-500",
        badge: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
        title: "Markdown Brief",
        meta: "SSE · 510 tokens",
        ms: 220,
        icon: TerminalSquare,
        detail: "Delivers clean markdown ready for Notion, Slack, or email.",
        trace: `"Generated 1-page pricing brief · 1.23s"`,
      },
    ],
  },
];

const PROVIDERS = [
  { id: "gemini", name: "Gemini" },
  { id: "openai", name: "OpenAI" },
  { id: "anthropic", name: "Claude" },
  { id: "groq", name: "Groq" },
  { id: "xai", name: "xAI Grok" },
  { id: "openrouter", name: "OpenRouter" },
  { id: "ollama", name: "Ollama" },
  { id: "deepseek", name: "DeepSeek" },
];

const SAAS_ECOSYSTEM = [
  {
    name: "GitHub",
    role: "PR Reviews & Webhooks",
    tag: "MCP · Webhook",
    icon: "https://cdn.simpleicons.org/github/18181b",
    darkInvert: true,
    accent: "bg-zinc-900/5 dark:bg-white/10",
  },
  {
    name: "Slack",
    role: "Alerts & Approvals",
    tag: "Bot · Webhook",
    icon: "slack-inline",
    darkInvert: false,
    accent: "bg-rose-500/10",
  },
  {
    name: "Linear",
    role: "Issue Triage & Sync",
    tag: "MCP Server",
    icon: "https://cdn.simpleicons.org/linear/5E6AD2",
    darkInvert: false,
    accent: "bg-indigo-500/10",
  },
  {
    name: "Notion",
    role: "Knowledge & Docs",
    tag: "MCP Server",
    icon: "https://cdn.simpleicons.org/notion/18181b",
    darkInvert: true,
    accent: "bg-zinc-900/5 dark:bg-white/10",
  },
  {
    name: "Context7",
    role: "Live Library Docs",
    tag: "MCP Server",
    icon: "https://unpkg.com/@lobehub/icons-static-svg@latest/icons/mcp.svg",
    darkInvert: true,
    accent: "bg-emerald-500/10",
  },
  {
    name: "Cloudflare",
    role: "Docs & Workers",
    tag: "MCP Server",
    icon: "https://cdn.simpleicons.org/cloudflare/F38020",
    darkInvert: false,
    accent: "bg-orange-500/10",
  },
  {
    name: "Discord",
    role: "Community Bots",
    tag: "Webhook",
    icon: "https://cdn.simpleicons.org/discord/5865F2",
    darkInvert: false,
    accent: "bg-indigo-500/10",
  },
  {
    name: "PostgreSQL",
    role: "Encrypted Vault",
    tag: "Native",
    icon: "https://cdn.simpleicons.org/postgresql/4169E1",
    darkInvert: false,
    accent: "bg-sky-500/10",
  },
];

const MANIFESTO_WORDS = "Glue scripts break silently. Visual agent pipelines don't.".split(" ");

const STEPS = [
  {
    index: "01",
    title: "Plug in the models you already love",
    body: "Connect Gemini, OpenAI, Claude, Groq, xAI Grok, DeepSeek, or local Ollama in seconds—and swap brains per agent anytime.",
    icon: Sparkles,
    snippetTitle: "integrations.config.json",
    snippet: `{
  "provider": "gemini",
  "model": "gemini-2.5-pro",
  "encryption": "AES-256-GCM",
  "status": "connected"
}`,
  },
  {
    index: "02",
    title: "Wire agents, tools & MCP servers",
    body: "Connect multi-step agents visually with smart routing branches, authenticated webhooks, and remote MCP server tools.",
    icon: GitBranch,
    snippetTitle: "workflow.dag.json",
    snippet: `{
  "nodes": ["trigger", "agent", "mcp_tool", "output"],
  "mcpServers": ["github-mcp", "linear-mcp"],
  "routing": "risk == HIGH -> escalate"
}`,
  },
  {
    index: "03",
    title: "Flip the switch & call one API",
    body: "Watch every step think in real time with full JSON logs and token counts—then trigger the whole pipeline from one POST endpoint.",
    icon: Activity,
    snippetTitle: "POST /api/v1/flows/invoke",
    snippet: `curl -X POST https://flowforge.app/api/v1/flows/pr-review/invoke \\
  -H "Authorization: Bearer ff_live_••••••••" \\
  -d '{ "pr": 142 }'
# 200 OK · streamed 342 tokens in 1.14s`,
  },
];

const FAQS = [
  {
    q: "What AI providers and models does FlowForge support?",
    a: "Google Gemini, OpenAI, Anthropic Claude, Groq, xAI Grok, OpenRouter, DeepSeek, and local Ollama models—all mix-and-matchable per agent.",
  },
  {
    q: "Does FlowForge support MCP servers and custom tools?",
    a: "Yep! Paste any remote MCP server URL to auto-discover its tools in one click, or wire custom REST webhooks straight onto agents and workflow steps.",
  },
  {
    q: "Are my API keys and secrets safe?",
    a: "100%. All API keys and auth headers are AES-encrypted at rest in PostgreSQL, masked across the UI, and never sent back in client responses.",
  },
  {
    q: "How does yearly billing work?",
    a: "Go yearly and get 2 months on me—Pro drops to $5/month billed yearly ($60/yr) instead of $6/month. Cancel anytime with a 7-day refund window.",
  },
  {
    q: "How do automatic renewals and card/UPI charges work?",
    a: "Your saved card or payment method is automatically charged the selected amount ($6/month on Monthly or $60/year on Yearly) at the start of each billing cycle until you cancel.",
  },
  {
    q: "Can I switch between Monthly and Yearly without being double-charged?",
    a: "Yes. When you switch intervals, we carry over all remaining days you've already paid for before billing the new interval, and cancel your previous subscription automatically.",
  },
  {
    q: "What happens to my agents and workflows if my subscription ends or a renewal fails?",
    a: "Nothing is deleted. Your account returns to the Free plan—existing agents and workflows remain intact and usable, and creating new ones above the Free limit (3 agents, 2 workflows) resumes once you renew.",
  },
];

type SimState = "idle" | "running" | "done";

function FadingDivider() {
  return (
    <div className="pointer-events-none relative mx-auto flex w-full max-w-6xl items-center justify-center px-5">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#e5e7eb] to-transparent dark:via-[#2c2d3a]" />
      <div className="absolute h-px w-56 bg-gradient-to-r from-transparent via-[#6366f1]/60 to-transparent blur-[0.5px]" />
    </div>
  );
}

export function LandingPage() {
  const [blueprintId, setBlueprintId] = useState<string>(BLUEPRINTS[0].id);
  const [selectedId, setSelectedId] = useState<string>("agent");
  const [simState, setSimState] = useState<SimState>("idle");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const manifestoRef = useRef<HTMLDivElement | null>(null);
  const profileCardRef = useRef<HTMLDivElement | null>(null);

  const blueprint = BLUEPRINTS.find((b) => b.id === blueprintId) ?? BLUEPRINTS[0];
  const activeNode = blueprint.nodes.find((n) => n.id === selectedId) ?? blueprint.nodes[1];
  const totalSeconds = (
    blueprint.nodes.reduce((sum, n) => sum + n.ms, 0) / 1000
  ).toFixed(2);

  function clearTimers() {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }

  useEffect(() => {
    let scrollRaf = 0;
    const onMove = (e: PointerEvent) => {
      if (spotlightRef.current) {
        spotlightRef.current.style.setProperty("--mx", `${e.clientX}px`);
        spotlightRef.current.style.setProperty("--my", `${e.clientY}px`);
      }
    };
    const updateManifesto = () => {
      scrollRaf = 0;
      const container = manifestoRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const p = Math.max(0, Math.min(1, (vh * 0.85 - rect.top) / (vh * 0.55)));
      const wordEls = container.querySelectorAll<HTMLElement>("[data-manifesto-idx]");
      const total = wordEls.length || 1;
      wordEls.forEach((el) => {
        const idx = Number(el.dataset.manifestoIdx || 0);
        const start = (idx / total) * 0.55;
        const progress = Math.max(0, Math.min(1, (p - start) * 4.5));
        el.style.opacity = (0.25 + progress * 0.75).toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - progress) * 8).toFixed(1)}px, 0)`;
        const isHl = el.dataset.manifestoHighlight === "1";
        if (isHl) {
          el.classList.toggle("text-[#4f46e5]", progress > 0.5);
          el.classList.toggle("dark:text-[#818cf8]", progress > 0.5);
        }
      });
    };
    const onScroll = () => {
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(updateManifesto);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    updateManifesto();
    return () => {
      clearTimers();
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Auto-cycle the "How it works" interactive stage gently
  useEffect(() => {
    const id = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % STEPS.length);
    }, 4800);
    return () => clearInterval(id);
  }, []);

  function selectBlueprint(next: Blueprint) {
    clearTimers();
    setBlueprintId(next.id);
    setSelectedId(next.nodes[1].id);
    setCompletedIds([]);
    setRunningId(null);
    setSimState("idle");
  }

  function startSimulation() {
    clearTimers();
    setCompletedIds([]);
    setRunningId(blueprint.nodes[0].id);
    setSelectedId(blueprint.nodes[0].id);
    setSimState("running");

    let elapsed = 0;
    blueprint.nodes.forEach((node, idx) => {
      const dur = 440;
      const startAt = elapsed;
      const finishAt = elapsed + dur;
      timersRef.current.push(
        setTimeout(() => {
          setRunningId(node.id);
          setSelectedId(node.id);
        }, startAt),
      );
      timersRef.current.push(
        setTimeout(() => {
          setRunningId(null);
          setCompletedIds((prev) => [...prev, node.id]);
          if (idx === blueprint.nodes.length - 1) setSimState("done");
        }, finishAt),
      );
      elapsed += dur + 70;
    });
  }

  return (
    <div
      ref={spotlightRef}
      className="relative min-h-screen w-full overflow-x-clip bg-[#f4f5f9] text-[#18181b] dark:bg-[#0b0c10] dark:text-[#f4f4f5]"
    >
      {/* Single unified, seamless architectural blueprint grid across the entire page */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(to_right,rgba(79,70,229,0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgba(79,70,229,0.055)_1px,transparent_1px)] bg-[size:40px_40px] dark:bg-[linear-gradient(to_right,rgba(99,102,241,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(99,102,241,0.07)_1px,transparent_1px)]"
      />
      <style>{`
        @keyframes ffMarquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @keyframes ffPacket {
          0% { transform: translateX(-100%); opacity: 0; }
          15% { opacity: 1; }
          85% { opacity: 1; }
          100% { transform: translateX(400%); opacity: 0; }
        }
        @keyframes ffPulseWidth {
          0%, 100% { opacity: 0.78; transform: scaleX(0.96); }
          50% { opacity: 1; transform: scaleX(1.03); }
        }
        .ff-marquee {
          display: flex;
          width: max-content;
          animation: ffMarquee 26s linear infinite;
        }
        .ff-marquee-wrap:hover .ff-marquee {
          animation-play-state: paused;
        }
        .ff-packet {
          animation: ffPacket 2.2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .ff-bar-live {
          transform-origin: left center;
          animation: ffPulseWidth 2.4s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .ff-marquee, .ff-packet, .ff-bar-live { animation: none; }
        }
      `}</style>

      {/* Subtle cursor-following spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 opacity-75 transition-opacity duration-300"
        style={{
          background:
            "radial-gradient(520px circle at var(--mx, 50%) var(--my, 28%), rgba(99,102,241,0.08), transparent 65%)",
        }}
      />

      <MarketingHeader />

      <main className="relative z-20">
        {/* ─── 1. Kinetic SaaS Hero + Live Circuit Grid ─────────────────── */}
        <section id="product" className="relative overflow-hidden pt-16 pb-20 sm:pt-24">
          <HeroCircuitCanvas />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 left-1/2 h-[380px] w-[780px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(79,70,229,0.14),transparent)] dark:bg-[radial-gradient(closest-side,rgba(99,102,241,0.22),transparent)]"
          />

          <div className="relative mx-auto max-w-6xl px-5 sm:px-6">
            <div className="relative mx-auto max-w-3xl text-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-10 -inset-y-6 -z-10 rounded-full bg-[#eef0f4]/75 blur-2xl dark:bg-[#0f1014]/70"
              />
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white/90 px-3.5 py-1 font-mono text-[11px] font-semibold text-[#4f46e5] shadow-2xs backdrop-blur-md dark:border-[#2c2d3a] dark:bg-[#181920]/90 dark:text-indigo-300">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span>Agents · Custom Tools · MCP Servers</span>
              </div>

              <h1 className="font-display mt-6 text-[40px] font-bold leading-[1.06] tracking-[-0.035em] text-[#18181b] sm:text-[56px] lg:text-[64px] dark:text-[#f4f4f5]">
                Stop prompting in loops. Ship real AI workflows.
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed text-[#52525b] sm:text-[17px] dark:text-[#a1a1aa]">
                Wire autonomous agents, plug in MCP servers &amp; custom webhooks, and watch every step think in real time.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/login?mode=register"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#4f46e5] px-5 py-3 text-[13px] font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:-translate-y-0.5 hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                >
                  <span>Start building free</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={startSimulation}
                  disabled={simState === "running"}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white/90 px-5 py-3 text-[13px] font-semibold text-[#18181b] backdrop-blur-md transition hover:-translate-y-0.5 hover:border-[#4f46e5]/50 disabled:opacity-60 dark:border-[#2c2d3a] dark:bg-[#181920]/90 dark:text-[#f4f4f5] dark:hover:border-[#6366f1]/50"
                >
                  {simState === "running" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#4f46e5] dark:text-[#6366f1]" />
                  ) : (
                    <Play className="h-4 w-4 text-[#4f46e5] dark:text-[#6366f1]" />
                  )}
                  <span>{simState === "running" ? "Running demo…" : "Run live demo"}</span>
                </button>
              </div>
            </div>

            {/* Authentic Interactive FlowForge Studio Window */}
            <div className="mt-14 overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_28px_80px_-24px_rgba(79,70,229,0.22)] dark:border-[#2c2d3a] dark:bg-[#15161e] dark:shadow-[0_32px_90px_-24px_rgba(0,0,0,0.8)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] bg-[#f7f8fa] px-4 py-3 sm:px-5 dark:border-[#2c2d3a] dark:bg-[#181920]">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                  </div>
                  <span className="font-mono text-xs font-medium text-[#52525b] dark:text-[#a1a1aa]">
                    {blueprint.file}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-[#e5e7eb] bg-white p-0.5 dark:border-[#2c2d3a] dark:bg-[#0f1014]">
                    {BLUEPRINTS.map((bp) => (
                      <button
                        key={bp.id}
                        type="button"
                        onClick={() => selectBlueprint(bp)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          bp.id === blueprintId
                            ? "bg-[#4f46e5] text-white dark:bg-[#6366f1]"
                            : "text-[#52525b] hover:text-[#18181b] dark:text-[#a1a1aa] dark:hover:text-[#f4f4f5]"
                        }`}
                      >
                        {bp.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={startSimulation}
                    disabled={simState === "running"}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4338ca] disabled:opacity-60 dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                  >
                    {simState === "running" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : simState === "done" ? (
                      <RotateCcw className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {simState === "running"
                        ? "Streaming…"
                        : simState === "done"
                          ? `Replay · ${totalSeconds}s`
                          : "Run flow"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_0.6fr]">
                <div className="relative border-b border-[#e5e7eb] bg-[#eef0f4] bg-[radial-gradient(#c7ccd6_1px,transparent_1px)] [background-size:20px_20px] p-6 sm:p-8 lg:border-r lg:border-b-0 dark:border-[#2c2d3a] dark:bg-[#0f1014] dark:bg-[radial-gradient(#2c2d3a_1px,transparent_1px)]">
                  {/* Live Bezier DAG connector overlay linking 01 -> 02 -> 03 -> 04 */}
                  <svg
                    viewBox="0 0 600 260"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-6 hidden h-[calc(100%-3rem)] w-[calc(100%-3rem)] sm:inset-8 sm:block sm:h-[calc(100%-4rem)] sm:w-[calc(100%-4rem)]"
                  >
                    <defs>
                      <linearGradient id="ff-hero-edge-active" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#10b981" />
                        <stop offset="50%" stopColor="#6366f1" />
                        <stop offset="100%" stopColor="#8b5cf6" />
                      </linearGradient>
                    </defs>
                    {[
                      {
                        id: "e1",
                        d: "M 278 58 C 302 58, 298 58, 322 58",
                        active:
                          completedIds.includes(blueprint.nodes[0]?.id) ||
                          runningId === blueprint.nodes[1]?.id,
                      },
                      {
                        id: "e2",
                        d: "M 455 112 C 455 142, 145 118, 145 148",
                        active:
                          completedIds.includes(blueprint.nodes[1]?.id) ||
                          runningId === blueprint.nodes[2]?.id,
                      },
                      {
                        id: "e3",
                        d: "M 278 202 C 302 202, 298 202, 322 202",
                        active:
                          completedIds.includes(blueprint.nodes[2]?.id) ||
                          runningId === blueprint.nodes[3]?.id,
                      },
                    ].map((edge) => (
                      <g key={edge.id}>
                        <path
                          d={edge.d}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeDasharray="4 4"
                          className="text-[#cbd5e1] dark:text-[#2c2d3a]"
                        />
                        <path
                          d={edge.d}
                          fill="none"
                          stroke="url(#ff-hero-edge-active)"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeDasharray="6 10"
                          className={`transition-opacity duration-300 ${
                            edge.active ? "opacity-100" : "opacity-35"
                          }`}
                        >
                          <animate
                            attributeName="stroke-dashoffset"
                            from="32"
                            to="0"
                            dur={edge.active ? "0.9s" : "2.4s"}
                            repeatCount="indefinite"
                          />
                        </path>
                      </g>
                    ))}
                  </svg>

                  <div className="relative z-10 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                    {blueprint.nodes.map((node, idx) => {
                      const Icon = node.icon;
                      const isSel = node.id === selectedId;
                      const isRun = runningId === node.id;
                      const isDone = completedIds.includes(node.id);
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => setSelectedId(node.id)}
                          className={`group relative rounded-xl border bg-white p-4 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 dark:bg-[#181920] ${
                            isRun
                              ? "border-[#4f46e5] shadow-md shadow-indigo-500/20 ring-2 ring-[#4f46e5]/30 dark:border-[#6366f1]"
                              : isSel
                                ? "border-[#4f46e5] shadow-md shadow-indigo-500/10 dark:border-[#6366f1]"
                                : isDone
                                  ? "border-emerald-500/50 hover:border-emerald-500 dark:border-emerald-500/40"
                                  : "border-[#e5e7eb] hover:border-[#4f46e5]/50 dark:border-[#2c2d3a] dark:hover:border-[#6366f1]/50"
                          }`}
                        >
                          {/* Subtle node port indicators */}
                          {idx > 0 && (
                            <span
                              aria-hidden="true"
                              className={`absolute -left-1.5 top-1/2 hidden h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-white sm:block dark:border-[#181920] ${
                                isRun || isDone ? "bg-[#6366f1]" : "bg-[#cbd5e1] dark:bg-[#3f4254]"
                              }`}
                            />
                          )}
                          {idx < blueprint.nodes.length - 1 && (
                            <span
                              aria-hidden="true"
                              className={`absolute -right-1.5 top-1/2 hidden h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-white sm:block dark:border-[#181920] ${
                                isDone ? "bg-emerald-500" : isRun ? "bg-[#6366f1]" : "bg-[#cbd5e1] dark:bg-[#3f4254]"
                              }`}
                            />
                          )}
                          <div className="flex items-center justify-between">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${node.badge}`}
                            >
                              <Icon className="h-3 w-3" />
                              <span>
                                0{idx + 1} · {node.type}
                              </span>
                            </span>
                            {isRun ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4f46e5] dark:text-[#6366f1]" />
                            ) : isDone ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <span className="font-mono text-[10px] text-[#52525b] dark:text-[#a1a1aa]">
                                {node.ms}ms
                              </span>
                            )}
                          </div>
                          <div className="mt-3 text-sm font-bold text-[#18181b] dark:text-[#f4f4f5]">
                            {node.title}
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-[#52525b] dark:text-[#a1a1aa]">
                            {node.meta}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col justify-between bg-white p-6 dark:bg-[#181920]">
                  <div>
                    <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525b] dark:text-[#a1a1aa]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${activeNode.dot}`} />
                        <span>Inspector</span>
                      </span>
                      <span>{activeNode.type}</span>
                    </div>

                    {/* Interactive step timeline rail */}
                    <div className="mt-3 flex items-center gap-1.5" aria-label="Pipeline step progress">
                      {blueprint.nodes.map((n, i) => {
                        const active = n.id === activeNode.id;
                        const done = completedIds.includes(n.id);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => setSelectedId(n.id)}
                            title={n.title}
                            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                              active
                                ? "bg-[#4f46e5] dark:bg-[#6366f1]"
                                : done
                                  ? "bg-emerald-500/80"
                                  : "bg-[#e5e7eb] hover:bg-[#cbd5e1] dark:bg-[#2c2d3a] dark:hover:bg-[#3f4254]"
                            }`}
                            aria-label={`Inspect step ${i + 1}: ${n.title}`}
                          />
                        );
                      })}
                    </div>

                    <h3 className="font-display mt-3.5 text-base font-bold text-[#18181b] dark:text-[#f4f4f5]">
                      {activeNode.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                      {activeNode.detail}
                    </p>

                    <div className="mt-5 rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-3.5 dark:border-[#2c2d3a] dark:bg-[#0f1014]">
                      <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#52525b] dark:text-[#a1a1aa]">
                        <span>Trace Output</span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {simState === "running" ? "SSE LIVE" : "JSON"}
                        </span>
                      </div>
                      <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-emerald-700 dark:text-emerald-400">
                        {activeNode.trace}
                      </pre>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[#e5e7eb] pt-4 font-mono text-[11px] text-[#52525b] dark:border-[#2c2d3a] dark:text-[#a1a1aa]">
                    <span>Step: {activeNode.ms}ms</span>
                    <span>Tokens: {blueprint.tokens}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── 2. Seamless Live Provider Marquee ────────────────────────── */}
        <section className="py-8">
          <p className="mb-5 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#52525b] dark:text-[#a1a1aa]">
            Runs on every model you already love
          </p>
          <div className="ff-marquee-wrap relative mx-auto max-w-6xl overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
            <div className="ff-marquee gap-3">
              {[...PROVIDERS, ...PROVIDERS].map((p, idx) => (
                <div
                  key={`${p.id}-${idx}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white/90 px-4 py-2 text-[13px] font-medium text-[#18181b] backdrop-blur-sm transition hover:border-[#4f46e5]/50 dark:border-[#2c2d3a] dark:bg-[#181920]/90 dark:text-[#f4f4f5] dark:hover:border-[#6366f1]/50"
                >
                  <ProviderBrandIcon provider={p.id} name={p.name} className="h-4 w-4" />
                  <span>{p.name}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── 2.5 Dramatic Manifesto (Seamless over unified grid) ─────── */}
        <section
          ref={manifestoRef}
          className="relative flex flex-col items-center justify-center px-5 py-16 text-center sm:px-8 sm:py-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[320px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#4f46e5]/[0.1] blur-[130px] dark:bg-[#6366f1]/[0.16]"
          />

          {/* Floating live integration pills */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative mb-7 hidden w-full max-w-4xl items-center justify-between sm:flex"
          >
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white/85 px-3 py-1.5 font-mono text-[11px] text-[#18181b] shadow-xs backdrop-blur-md dark:border-[#2c2d3a] dark:bg-[#181920]/85 dark:text-zinc-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              <span>GitHub PR #142 · Webhook 200 OK</span>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white/85 px-3 py-1.5 font-mono text-[11px] text-[#18181b] shadow-xs backdrop-blur-md dark:border-[#2c2d3a] dark:bg-[#181920]/85 dark:text-zinc-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#6366f1]" />
              <span>MCP tools/call · Linear Sync</span>
            </div>
          </div>

          <p className="relative mb-5 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#4f46e5] dark:text-indigo-300">
            02 / Built for Clarity
          </p>

          <h2 className="font-display relative max-w-4xl text-[36px] font-semibold leading-[1.14] tracking-[-0.03em] text-[#18181b] sm:text-[54px] lg:text-[62px] dark:text-[#f4f4f5]">
            {MANIFESTO_WORDS.map((word, idx) => {
              const isHighlight =
                word.toLowerCase().includes("visual") ||
                word.toLowerCase().includes("pipelines");
              return (
                <span
                  key={idx}
                  data-manifesto-idx={idx}
                  data-manifesto-highlight={isHighlight ? "1" : "0"}
                  className="mr-[0.26em] inline-block will-change-[opacity,transform]"
                  style={{ opacity: 0.75 }}
                >
                  {word}
                </span>
              );
            })}
          </h2>

          <p className="relative mt-6 max-w-xl text-[15px] leading-relaxed text-[#52525b] sm:text-base dark:text-[#a1a1aa]">
            See every prompt, branch decision, MCP server call, and token trace in real time—before your agents ever touch production.
          </p>

          <div
            aria-hidden="true"
            className="pointer-events-none relative mt-9 hidden w-full max-w-3xl items-center justify-center gap-4 sm:flex"
          >
            {[
              { label: "8 AI Providers", dot: "bg-indigo-500" },
              { label: "Streamable HTTP MCP", dot: "bg-sky-500" },
              { label: "Real-Time SSE Traces", dot: "bg-emerald-500" },
            ].map((chip) => (
              <div
                key={chip.label}
                className="inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white/85 px-3.5 py-1.5 font-mono text-[11px] text-[#52525b] backdrop-blur-md dark:border-[#2c2d3a] dark:bg-[#181920]/85 dark:text-[#a1a1aa]"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${chip.dot}`} />
                <span>{chip.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ─── 3. Asymmetric SaaS Feature Bento ─────────────────────────── */}
        <section id="capabilities" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-10 pb-20 sm:px-6">
          <div className="mb-12 max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4f46e5] dark:text-[#6366f1]">
              Platform
            </p>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-[#18181b] sm:text-4xl dark:text-[#f4f4f5]">
              Everything your agents need to stop breaking at 2 AM.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
              Ditch fragile glue code. Build reliable multi-agent pipelines visually, inspect every step live, and deploy behind one API endpoint.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Row 1 Left (2 cols): Visual Multi-Agent Canvas */}
            <BentoTiltCard className="lg:col-span-2" spotlightColor="rgba(99, 102, 241, 0.16)">
              <div className="relative mb-6 flex h-36 items-center justify-center overflow-hidden rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] bg-[radial-gradient(#d1d5db_1px,transparent_1px)] [background-size:16px_16px] px-4 dark:border-[#2c2d3a] dark:bg-[#15161e] dark:bg-[radial-gradient(#2c2d3a_1px,transparent_1px)]">
                <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                  {[
                    { label: "Webhook", color: "bg-emerald-500" },
                    { label: "AI Agent", color: "bg-[#6366f1]" },
                    { label: "Router", color: "bg-amber-500" },
                    { label: "Output", color: "bg-violet-500" },
                  ].map((n, i) => (
                    <div key={n.label} className="flex items-center gap-2 sm:gap-3">
                      <div className="flex items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white px-3 py-2 font-mono text-[11px] font-semibold shadow-xs dark:border-[#2c2d3a] dark:bg-[#20212b]">
                        <span className={`h-2 w-2 rounded-full ${n.color}`} />
                        {n.label}
                      </div>
                      {i < 3 && (
                        <div className="relative hidden h-[2px] w-7 overflow-hidden rounded-full bg-[#4f46e5]/45 sm:block dark:bg-[#818cf8]/45">
                          <span className="ff-packet absolute inset-y-0 left-0 w-3 bg-[#6366f1] dark:bg-indigo-300" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <h3 className="font-display text-lg font-bold text-[#18181b] dark:text-[#f4f4f5]">
                Visual multi-agent canvas
              </h3>
              <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                Drag, wire, and branch agents visually—with guardrails that catch infinite loops before your wallet does.
              </p>
            </BentoTiltCard>

            {/* Row 1 Right (1 col): Agent Studio & Sandbox */}
            <BentoTiltCard spotlightColor="rgba(16, 185, 129, 0.15)">
              <div className="mb-6 flex h-36 flex-col justify-center gap-3 rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-4 dark:border-[#2c2d3a] dark:bg-[#15161e]">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold">
                    <ProviderBrandIcon provider="gemini" name="Gemini" className="h-4 w-4" />
                    <span>Code Reviewer</span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="h-1 w-1 animate-pulse rounded-full bg-emerald-500" />
                    Sandbox
                  </span>
                </div>
                <div className="rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 font-mono text-[11px] text-[#52525b] dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#a1a1aa]">
                  &ldquo;Check PR #142 for auth guards<span className="animate-pulse">_</span>&rdquo;
                </div>
                <div className="flex items-center justify-between font-mono text-[10px] text-[#71717a] dark:text-[#a1a1aa]">
                  <span>gemini-2.5-pro</span>
                  <span className="text-emerald-600 dark:text-emerald-400">240ms · 0.002¢</span>
                </div>
              </div>
              <h3 className="font-display text-lg font-bold text-[#18181b] dark:text-[#f4f4f5]">
                Agent studio &amp; sandbox
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                Give each agent its own brain, prompt, and tools—then stress-test it safely before wiring it live.
              </p>
            </BentoTiltCard>

            {/* Row 2 Left (1 col): MCP Servers & Custom Tools */}
            <BentoTiltCard spotlightColor="rgba(14, 165, 233, 0.15)">
              <div className="mb-6 flex h-36 flex-col justify-center gap-3 rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-4 dark:border-[#2c2d3a] dark:bg-[#15161e]">
                <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-[#4f46e5] dark:text-indigo-300">
                  <span>MCP · tools/list</span>
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    Connected
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["github_mcp", "linear_issues", "slack_notify", "http_webhook"].map((t) => (
                    <span
                      key={t}
                      className="rounded-lg border border-[#e5e7eb] bg-white px-2 py-1 font-mono text-[10px] text-[#18181b] dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-zinc-200"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <h3 className="font-display text-lg font-bold text-[#18181b] dark:text-[#f4f4f5]">
                MCP servers &amp; custom tools
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                Paste any MCP server URL to auto-discover tools in one click, or connect authenticated webhooks in seconds.
              </p>
            </BentoTiltCard>

            {/* Row 2 Right (2 cols): Live Execution Traces */}
            <BentoTiltCard className="lg:col-span-2" spotlightColor="rgba(139, 92, 246, 0.16)">
              <div className="mb-6 flex h-36 flex-col justify-center gap-2.5 rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] px-5 dark:border-[#2c2d3a] dark:bg-[#15161e]">
                {[
                  { name: "webhook", width: "20%", ms: "110ms", bar: "bg-emerald-500" },
                  { name: "agent", width: "78%", ms: "680ms", bar: "bg-[#6366f1]" },
                  { name: "mcp_tool", width: "42%", ms: "240ms", bar: "bg-sky-500" },
                  { name: "output", width: "32%", ms: "180ms", bar: "bg-violet-500" },
                ].map((row, i) => (
                  <div key={row.name} className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="w-16 text-[#52525b] dark:text-[#a1a1aa]">{row.name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#e5e7eb] dark:bg-[#2c2d3a]">
                      <div
                        className={`ff-bar-live h-full rounded-full ${row.bar}`}
                        style={{ width: row.width, animationDelay: `${i * 0.25}s` }}
                      />
                    </div>
                    <span className="w-12 text-right text-[#52525b] dark:text-[#a1a1aa]">{row.ms}</span>
                  </div>
                ))}
              </div>
              <h3 className="font-display text-lg font-bold text-[#18181b] dark:text-[#f4f4f5]">
                Real-time step traces &amp; observability
              </h3>
              <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                X-ray vision for your AI runs. See exact inputs, outputs, latency spikes, and token counts on every step.
              </p>
            </BentoTiltCard>

            {/* Row 3 Left (1 col): Template Marketplace */}
            <BentoTiltCard spotlightColor="rgba(245, 158, 11, 0.14)">
              <div className="mb-6 flex min-h-36 flex-wrap content-center gap-2 rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] px-4 py-4 dark:border-[#2c2d3a] dark:bg-[#15161e]">
                {[
                  { name: "PR Review", nodes: "4 nodes" },
                  { name: "Support Triage", nodes: "4 nodes" },
                  { name: "RAG Research", nodes: "5 nodes" },
                  { name: "Lead Scorer", nodes: "3 nodes" },
                ].map((tpl) => (
                  <span
                    key={tpl.name}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] bg-white px-2.5 py-1 text-[11px] font-medium text-[#18181b] shadow-2xs transition group-hover:border-[#4f46e5]/40 dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-zinc-200"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#4f46e5] dark:bg-[#6366f1]" />
                    <span>{tpl.name}</span>
                    <span className="font-mono text-[9px] text-[#71717a] dark:text-[#a1a1aa]">
                      {tpl.nodes}
                    </span>
                  </span>
                ))}
              </div>
              <h3 className="font-display text-lg font-bold text-[#18181b] dark:text-[#f4f4f5]">
                Template marketplace
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                Clone battle-tested multi-agent blueprints in one click or publish your own templates to share with the community.
              </p>
            </BentoTiltCard>

            {/* Row 3 Right (2 cols): Production REST API & Encrypted Vault */}
            <BentoTiltCard className="lg:col-span-2" spotlightColor="rgba(16, 185, 129, 0.15)">
              <div className="mb-6 flex h-36 flex-col justify-between rounded-xl border border-[#2c2d3a] bg-[#181920] p-4 font-mono text-[11px] leading-relaxed text-zinc-200 dark:bg-[#0b0c10]">
                <div className="flex items-center justify-between">
                  <span className="text-indigo-400">POST /api/v1/flows/pr-review/invoke</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    200 OK · 1.14s
                  </span>
                </div>
                <div className="text-zinc-400">
                  {`{ "status": "COMPLETED", "tokens": 342, "output": "PR #142 approved" }`}
                </div>
                <div className="flex items-center gap-2 text-[10px] text-emerald-400/90">
                  <Lock className="h-3 w-3" />
                  <span>API keys &amp; MCP credentials encrypted at rest</span>
                </div>
              </div>
              <h3 className="font-display text-lg font-bold text-[#18181b] dark:text-[#f4f4f5]">
                One-endpoint API &amp; enterprise-grade security
              </h3>
              <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                Trigger any published workflow from CI/CD, Slack bots, or backend services while keeping all provider keys encrypted at rest.
              </p>
            </BentoTiltCard>
          </div>
        </section>

        {/* ─── 3.5 Connected SaaS & MCP Ecosystem ──────────────────────── */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-6">
          <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 sm:p-8 dark:border-[#2c2d3a] dark:bg-[#181920]">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4f46e5] dark:text-[#6366f1]">
                  Ecosystem
                </p>
                <h3 className="font-display mt-2 text-2xl font-bold tracking-tight text-[#18181b] dark:text-[#f4f4f5]">
                  Plays nice with the tools you already pay for
                </h3>
              </div>
              <span className="font-mono text-xs text-[#52525b] dark:text-[#a1a1aa]">
                Webhooks · Streamable HTTP MCP · REST APIs
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {SAAS_ECOSYSTEM.map((app) => (
                <div
                  key={app.name}
                  className="group flex flex-col justify-between rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#4f46e5]/60 hover:bg-white hover:shadow-md hover:shadow-indigo-500/10 dark:border-[#2c2d3a] dark:bg-[#15161e] dark:hover:border-[#6366f1]/60 dark:hover:bg-[#1b1d27]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e5e7eb] dark:border-[#2c2d3a] ${app.accent}`}
                      >
                        {app.icon === "slack-inline" ? (
                          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-label="Slack" role="img">
                            <path fill="#E01E5A" d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zm1.271 0a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z" />
                            <path fill="#36C5F0" d="M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zm0 1.271a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z" />
                            <path fill="#2EB67D" d="M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zm-1.268 0a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z" />
                            <path fill="#ECB22E" d="M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zm0-1.268a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" />
                          </svg>
                        ) : (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={app.icon}
                            alt={app.name}
                            className={`h-4 w-4 object-contain ${app.darkInvert ? "dark:invert" : ""}`}
                          />
                        )}
                      </span>
                      <span className="font-display text-sm font-bold text-[#18181b] dark:text-[#f4f4f5]">
                        {app.name}
                      </span>
                    </div>
                    <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#4f46e5] dark:text-indigo-300">
                      {app.tag}
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-[#52525b] dark:text-[#a1a1aa]">{app.role}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <FadingDivider />

        {/* ─── 4. Interactive "How It Works" Stage ──────────────────────── */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24 sm:px-6">
          <div className="mb-12 max-w-xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4f46e5] dark:text-[#6366f1]">
              How it works
            </p>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-[#18181b] sm:text-4xl dark:text-[#f4f4f5]">
              From shower thought to live API in 3 steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1fr_1fr]">
            <div className="space-y-3">
              {STEPS.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === activeStep;
                return (
                  <button
                    key={item.index}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`w-full rounded-2xl border p-5 text-left transition ${
                      active
                        ? "border-[#4f46e5] bg-white shadow-md shadow-indigo-500/10 dark:border-[#6366f1] dark:bg-[#181920]"
                        : "border-[#e5e7eb] bg-white/60 hover:border-[#4f46e5]/40 dark:border-[#2c2d3a] dark:bg-[#181920]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                            active
                              ? "bg-[#4f46e5] text-white dark:bg-[#6366f1]"
                              : "bg-indigo-500/10 text-[#4f46e5] dark:text-indigo-300"
                          }`}
                        >
                          {item.index}
                        </span>
                        <span className="font-display text-base font-bold text-[#18181b] dark:text-[#f4f4f5]">
                          {item.title}
                        </span>
                      </div>
                      <Icon className="h-4 w-4 text-[#52525b] dark:text-[#a1a1aa]" />
                    </div>
                    <p className="mt-2.5 text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                      {item.body}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Interactive Live Code / Payload Preview synced to step */}
            <div className="overflow-hidden rounded-2xl border border-[#2c2d3a] bg-[#181920] shadow-xl shadow-indigo-500/10">
              <div className="flex items-center justify-between border-b border-[#2c2d3a] bg-[#121319] px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2 w-2 rounded-full bg-rose-400/70" />
                    <span className="h-2 w-2 rounded-full bg-amber-400/70" />
                    <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
                  </div>
                  <span className="font-mono text-xs text-indigo-300">
                    {STEPS[activeStep].snippetTitle}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-emerald-400">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    LIVE STEP 0{activeStep + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveStep((activeStep + 1) % STEPS.length)}
                    className="rounded-md border border-[#2c2d3a] bg-[#1b1d26] px-2 py-0.5 font-mono text-[10px] text-zinc-300 transition hover:border-indigo-500/60 hover:text-white"
                  >
                    Next →
                  </button>
                </div>
              </div>
              {/* Animated step progress bar */}
              <div className="h-0.5 w-full bg-[#2c2d3a]">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${((activeStep + 1) / STEPS.length) * 100}%` }}
                />
              </div>
              <pre
                key={activeStep}
                className="min-h-[220px] overflow-x-auto p-6 font-mono text-xs leading-relaxed text-zinc-200"
              >
                {STEPS[activeStep].snippet}
              </pre>
            </div>
          </div>
        </section>

        <FadingDivider />

        {/* ─── 5. Pricing ───────────────────────────────────────────────── */}
        <PricingSection />

        <FadingDivider />

        {/* ─── 6. FAQ ───────────────────────────────────────────────────── */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-20 sm:px-6">
          <div className="mb-10 text-center">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4f46e5] dark:text-[#6366f1]">
              FAQ
            </p>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-[-0.03em] text-[#18181b] dark:text-[#f4f4f5]">
              Common questions
            </h2>
          </div>

          <div className="divide-y divide-[#e5e7eb] rounded-2xl border border-[#e5e7eb] bg-white px-6 dark:divide-[#2c2d3a] dark:border-[#2c2d3a] dark:bg-[#181920]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left"
                  >
                    <span className="text-[14px] font-semibold text-[#18181b] dark:text-[#f4f4f5]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#52525b] transition-transform duration-200 dark:text-[#a1a1aa] ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="pb-5 text-[13px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ─── 6.5 Get to Know the Developer (gokul.ink Holo Card) ──────── */}
        <section id="developer" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-16 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-10 rounded-3xl border border-[#e5e7eb] bg-white/85 p-7 shadow-sm backdrop-blur-md md:grid-cols-[0.42fr_0.58fr] md:p-10 dark:border-[#2c2d3a] dark:bg-[#181920]/85">
            {/* Left: gokul.ink-style 3D Iridescent Holo Profile Card */}
            <div className="flex justify-center">
              <div
                ref={profileCardRef}
                onPointerMove={(e) => {
                  const el = profileCardRef.current;
                  if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
                  const r = el.getBoundingClientRect();
                  const rx = ((e.clientY - r.top) / r.height - 0.5) * -10;
                  const ry = ((e.clientX - r.left) / r.width - 0.5) * 12;
                  el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
                }}
                onPointerLeave={() => {
                  if (profileCardRef.current) {
                    profileCardRef.current.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg)";
                  }
                }}
                className="relative flex h-[400px] w-full max-w-[310px] flex-col justify-between overflow-hidden rounded-[26px] border border-indigo-400/35 bg-gradient-to-br from-[#eef2ff] via-[#e0e7ff] to-[#f5f3ff] shadow-[0_24px_60px_-20px_rgba(79,70,229,0.28)] transition-transform duration-200 will-change-transform dark:border-white/[0.16] dark:bg-gradient-to-br dark:from-[#171929] dark:via-[#12131f] dark:to-[#1a162b] dark:shadow-[0_28px_70px_-20px_rgba(99,102,241,0.32)]"
              >
                {/* Iridescent glow + subtle blueprint grid behind portrait */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(79,70,229,0.12)_1px,transparent_1px)] [background-size:16px_16px] opacity-60 dark:bg-[radial-gradient(rgba(129,140,248,0.14)_1px,transparent_1px)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 h-60 w-60 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6366f1]/25 blur-3xl"
                />

                {/* Top Card Header (matches gokul.ink ProfileCard) */}
                <div className="relative z-10 pt-5 text-center">
                  <div className="font-display text-2xl font-bold tracking-tight text-[#18181b] dark:text-white">
                    Gokul
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-[#52525b] dark:text-indigo-200/80">
                    Software Engineer
                  </div>
                </div>

                {/* Cutout Portrait scaled cleanly to fill frame without top void */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-[345px] items-end justify-center overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/gokul-profile.webp"
                    alt="Gokul — Creator of FlowForge"
                    className="h-full w-auto max-w-none origin-bottom scale-[1.28] object-contain object-bottom drop-shadow-[0_14px_28px_rgba(0,0,0,0.38)]"
                  />
                </div>

                {/* Bottom Frosted Dossier Pill Bar floating over bottom edge */}
                <div className="relative z-20 mx-3 mb-3 flex items-center justify-between rounded-2xl border border-white/70 bg-white/80 px-3 py-2 shadow-sm backdrop-blur-xl dark:border-white/[0.16] dark:bg-[#0f1014]/75">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                    <span className="font-mono text-[11px] font-semibold text-[#18181b] dark:text-zinc-200">
                      @gokul-369
                    </span>
                  </div>
                  <a
                    href="https://gokul.ink"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-[#4f46e5] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#4338ca] dark:bg-[#6366f1]"
                  >
                    gokul.ink ↗
                  </a>
                </div>
              </div>
            </div>

            {/* Right: Builder Story & Portfolio Link */}
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4f46e5] dark:text-[#6366f1]">
                Get to know the developer
              </p>
              <h2 className="font-display mt-3 text-2xl font-bold tracking-tight text-[#18181b] sm:text-3xl dark:text-[#f4f4f5]">
                Hey, I&apos;m Gokul — I got tired of debugging AI spaghetti.
              </h2>
              <p className="mt-3 text-[14px] leading-relaxed text-[#52525b] dark:text-[#a1a1aa]">
                I built FlowForge after spending one too many 2 AM nights wondering why an agent hallucinated a JSON payload at step 4. Now you can wire agents, plug in MCP servers, and actually see what your bots are thinking—no duct-taped scripts required.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="https://gokul.ink"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#4f46e5] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Explore Portfolio (gokul.ink)</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://github.com/gokul-369"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] px-4 py-2.5 text-xs font-semibold text-[#18181b] transition hover:border-[#4f46e5]/50 dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#f4f4f5]"
                >
                  <GitHubIcon className="h-3.5 w-3.5" />
                  <span>GitHub</span>
                </a>
                <a
                  href="https://www.linkedin.com/in/gokulrao369"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] px-4 py-2.5 text-xs font-semibold text-[#18181b] transition hover:border-[#4f46e5]/50 dark:border-[#2c2d3a] dark:bg-[#20212b] dark:text-[#f4f4f5]"
                >
                  <span>LinkedIn</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ─── 7. Final CTA ─────────────────────────────────────────────── */}
        <section className="mx-auto max-w-6xl px-5 pt-4 pb-24 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#e5e7eb] bg-white px-8 py-12 shadow-xs sm:flex-row sm:items-center sm:px-12 dark:border-[#2c2d3a] dark:bg-[#181920]">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-[-0.03em] text-[#18181b] sm:text-3xl dark:text-[#f4f4f5]">
                Ready to build agents that actually behave?
              </h2>
              <p className="mt-2 text-sm text-[#52525b] dark:text-[#a1a1aa]">
                Start free with 3 agents and custom MCP tools. Go Pro for $5/month billed yearly (2 months on me).
              </p>
            </div>
            <Link
              href="/login?mode=register"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#4f46e5] px-5 py-3 text-[13px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
            >
              <span>Start building free</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
