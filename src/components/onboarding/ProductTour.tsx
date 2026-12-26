"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Compass, Sparkles, X } from "lucide-react";

const TOUR_STORAGE_KEY = "ff_tour_seen_v1";

type Side = "top" | "bottom" | "left" | "right";

interface TourStep {
  id: string;
  route: string;
  selector: string;
  preferredSide: Side;
  title: string;
  body: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "nav-overview",
    route: "/dashboard",
    selector: '[data-tour="nav-overview"]',
    preferredSide: "right",
    title: "Studio Overview",
    body: "Your home base for stats, recent runs, and quick navigation. Hover the left rail anytime to expand labels or press ⌘K.",
  },
  {
    id: "home-blueprints",
    route: "/dashboard",
    selector: '[data-tour="home-blueprints"]',
    preferredSide: "right",
    title: "Deploy a starter blueprint",
    body: "Click Deploy Blueprint on a template to auto-create agents, tools, and a ready-to-run workflow.",
  },
  {
    id: "nav-marketplace",
    route: "/marketplace",
    selector: '[data-tour="nav-marketplace"]',
    preferredSide: "right",
    title: "Template Marketplace",
    body: "Browse and clone pre-built community workflows into your studio with one click.",
  },
  {
    id: "integrations-providers",
    route: "/integrations",
    selector: '[data-tour="integrations-providers"]',
    preferredSide: "bottom",
    title: "Connect an AI provider",
    body: "Pick a tile (Gemini, OpenAI, Anthropic, or Ollama) and paste your key. No key yet? Simulator Mode already works.",
  },
  {
    id: "agents-new",
    route: "/agents",
    selector: '[data-tour="agents-new"]',
    preferredSide: "bottom",
    title: "Create your first agent",
    body: "Click New Agent to write its system prompt, choose a model, attach tools, and test replies in the sandbox.",
  },
  {
    id: "flows-new",
    route: "/flows",
    selector: '[data-tour="flows-new"]',
    preferredSide: "bottom",
    title: "Add a new workflow",
    body: "Click New Flow to open a blank canvas. Each flow gets its own DAG graph, run history, and REST endpoint.",
  },
  {
    id: "flows-nodes",
    route: "/flows",
    selector: '[data-tour="flows-add-node"]',
    preferredSide: "top",
    title: "Add & connect nodes",
    body: "Drop Trigger, Agent, Router, Tool, or Output nodes onto the board, then drag between dots to wire them.",
  },
  {
    id: "flows-run",
    route: "/flows",
    selector: '[data-tour="flows-run"]',
    preferredSide: "top",
    title: "Run live & watch output",
    body: "Click Run to pass a test payload and watch every step execute in real time over SSE.",
  },
  {
    id: "runs-live",
    route: "/runs",
    selector: '[data-tour="runs-live"]',
    preferredSide: "bottom",
    title: "Inspect live traces",
    body: "Keep Live on while flows run, then click any step card to check its JSON input, output, tokens, and latency.",
  },
  {
    id: "nav-settings",
    route: "/settings",
    selector: '[data-tour="nav-settings"]',
    preferredSide: "right",
    title: "Account & Settings",
    body: "Manage your profile, password, theme preference, and live run polling defaults here.",
  },
  {
    id: "nav-help",
    route: "/help",
    selector: '[data-tour="nav-help"]',
    preferredSide: "right",
    title: "Guides & Support",
    body: "Come back here anytime for FAQs, REST API snippets, to replay this tour, or to send a ticket to the developer.",
  },
];

interface AnchorState {
  stepId: string;
  rect: { top: number; left: number; width: number; height: number; radius: number };
  side: Side;
  popoverTop: number;
  popoverLeft: number;
  arrowTop?: number;
  arrowLeft?: number;
}

const POPOVER_W = 316;
const POPOVER_EST_H = 172;
const GAP = 14;
const PAD = 4;
const EDGE = 14;

function computeAnchor(
  r: DOMRect,
  radius: number,
  preferred: Side,
  vw: number,
  vh: number,
  stepId: string
): AnchorState {
  const rect = {
    top: r.top - PAD,
    left: r.left - PAD,
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
    radius: Math.min(20, Math.max(8, radius + PAD)),
  };

  const space: Record<Side, number> = {
    top: rect.top - EDGE,
    bottom: vh - (rect.top + rect.height) - EDGE,
    left: rect.left - EDGE,
    right: vw - (rect.left + rect.width) - EDGE,
  };

  const need = (s: Side) =>
    s === "top" || s === "bottom" ? POPOVER_EST_H + GAP : POPOVER_W + GAP;

  const order: Side[] = [preferred, "bottom", "top", "right", "left"];
  const side =
    order.find((s) => space[s] >= need(s)) ??
    (Object.entries(space).sort((a, b) => b[1] - a[1])[0][0] as Side);

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let popoverTop = 0;
  let popoverLeft = 0;

  if (side === "bottom") {
    popoverTop = rect.top + rect.height + GAP;
    popoverLeft = Math.min(Math.max(EDGE, cx - POPOVER_W / 2), vw - POPOVER_W - EDGE);
  } else if (side === "top") {
    popoverTop = Math.max(EDGE, rect.top - POPOVER_EST_H - GAP);
    popoverLeft = Math.min(Math.max(EDGE, cx - POPOVER_W / 2), vw - POPOVER_W - EDGE);
  } else if (side === "right") {
    popoverLeft = Math.min(rect.left + rect.width + GAP, vw - POPOVER_W - EDGE);
    popoverTop = Math.min(Math.max(EDGE, cy - POPOVER_EST_H / 2), vh - POPOVER_EST_H - EDGE);
  } else {
    popoverLeft = Math.max(EDGE, rect.left - POPOVER_W - GAP);
    popoverTop = Math.min(Math.max(EDGE, cy - POPOVER_EST_H / 2), vh - POPOVER_EST_H - EDGE);
  }

  const arrowLeft =
    side === "top" || side === "bottom"
      ? Math.min(Math.max(20, cx - popoverLeft), POPOVER_W - 20)
      : undefined;
  const arrowTop =
    side === "left" || side === "right"
      ? Math.min(Math.max(22, cy - popoverTop), POPOVER_EST_H - 22)
      : undefined;

  return { stepId, rect, side, popoverTop, popoverLeft, arrowTop, arrowLeft };
}

function readBorderRadius(el: HTMLElement): number {
  const raw = window.getComputedStyle(el).borderTopLeftRadius;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : 12;
}

export function startProductTour() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("ff:start-tour"));
  }
}

export function ProductTour() {
  const router = useRouter();
  const pathname = usePathname();
  const [showPrompt, setShowPrompt] = useState(false);
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [anchor, setAnchor] = useState<AnchorState | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });

  const step = TOUR_STEPS[stepIndex];
  const currentAnchor = active && step && anchor?.stepId === step.id ? anchor : null;

  const markSeen = useCallback(() => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const beginTour = useCallback(() => {
    setShowPrompt(false);
    setAnchor(null);
    setStepIndex(0);
    setActive(true);
    markSeen();
  }, [markSeen]);

  const closeTour = useCallback(() => {
    setActive(false);
    setShowPrompt(false);
    setAnchor(null);
    markSeen();
  }, [markSeen]);

  useEffect(() => {
    try {
      if (localStorage.getItem(TOUR_STORAGE_KEY) !== "1") {
        const timer = window.setTimeout(() => setShowPrompt(true), 700);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const handler = () => beginTour();
    window.addEventListener("ff:start-tour", handler);
    return () => window.removeEventListener("ff:start-tour", handler);
  }, [beginTour]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTour();
      if (e.key === "ArrowRight") setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      if (e.key === "ArrowLeft") setStepIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, closeTour]);

  useEffect(() => {
    if (!active || !step) return;
    if (pathname !== step.route) {
      router.push(step.route);
    }
  }, [active, step, pathname, router]);

  // Wait until SpringFadeIn / scroll animations completely settle before locking ring coordinates,
  // AND stay synced via ResizeObserver / scroll / resize so the border never drifts off-target.
  useEffect(() => {
    if (!active || !step || pathname !== step.route) return;

    let cancelled = false;
    let rafId = 0;
    let scrolled = false;
    let lastRect: { top: number; left: number; width: number; height: number } | null = null;
    let stableFrames = 0;
    let resizeObserver: ResizeObserver | null = null;
    let observedEl: HTMLElement | null = null;

    const commit = (el: HTMLElement, r: DOMRect) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });
      setAnchor(computeAnchor(r, readBorderRadius(el), step.preferredSide, vw, vh, step.id));
    };

    const tick = () => {
      if (cancelled) return;
      const el = document.querySelector<HTMLElement>(step.selector);
      if (!el) {
        lastRect = null;
        stableFrames = 0;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        lastRect = null;
        stableFrames = 0;
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Scroll off-screen elements into view once before waiting for settle
      if (!scrolled && (r.top < 28 || r.bottom > window.innerHeight - 28)) {
        scrolled = true;
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        lastRect = null;
        stableFrames = 0;
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (
        lastRect &&
        Math.abs(lastRect.top - r.top) < 0.5 &&
        Math.abs(lastRect.left - r.left) < 0.5 &&
        Math.abs(lastRect.width - r.width) < 0.5 &&
        Math.abs(lastRect.height - r.height) < 0.5
      ) {
        stableFrames += 1;
      } else {
        stableFrames = 0;
      }
      lastRect = { top: r.top, left: r.left, width: r.width, height: r.height };

      // Require 3 consecutive settled frames so SpringFadeIn (translateY 12->0) finishes completely
      if (stableFrames >= 3) {
        commit(el, r);
        if (typeof ResizeObserver !== "undefined" && observedEl !== el) {
          resizeObserver?.disconnect();
          observedEl = el;
          resizeObserver = new ResizeObserver(() => {
            if (cancelled) return;
            const next = el.getBoundingClientRect();
            if (next.width > 0 && next.height > 0) commit(el, next);
          });
          resizeObserver.observe(el);
          resizeObserver.observe(document.body);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    const onSync = () => {
      const el = document.querySelector<HTMLElement>(step.selector);
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) commit(el, r);
    };
    window.addEventListener("resize", onSync);
    window.addEventListener("scroll", onSync, true);

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", onSync);
      window.removeEventListener("scroll", onSync, true);
    };
  }, [active, step, pathname]);

  if (!showPrompt && !active) return null;

  if (showPrompt && !active) {
    return (
      <div
        role="dialog"
        aria-label="Welcome tour prompt"
        className="canvas-card fixed bottom-5 right-5 z-40 w-[312px] max-w-[calc(100vw-2.5rem)] rounded-2xl border-indigo-200/80 p-4 shadow-2xl dark:border-indigo-500/35"
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
                New to FlowForge?
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Quick interactive walkthrough
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeTour}
            aria-label="Dismiss welcome tour"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={closeTour}
            className="rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={beginTour}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4f46e5] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Start Tour
          </button>
        </div>
      </div>
    );
  }

  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const r = currentAnchor?.rect;

  const arrowStyle: React.CSSProperties | undefined = currentAnchor
    ? currentAnchor.side === "bottom"
      ? { top: -6, left: (currentAnchor.arrowLeft ?? 40) - 6, borderBottom: "none", borderRight: "none" }
      : currentAnchor.side === "top"
      ? { bottom: -6, left: (currentAnchor.arrowLeft ?? 40) - 6, borderTop: "none", borderLeft: "none" }
      : currentAnchor.side === "right"
      ? { left: -6, top: (currentAnchor.arrowTop ?? 40) - 6, borderTop: "none", borderRight: "none" }
      : { right: -6, top: (currentAnchor.arrowTop ?? 40) - 6, borderBottom: "none", borderLeft: "none" }
    : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Product tour step ${stepIndex + 1} of ${TOUR_STEPS.length}: ${step.title}`}
      className="fixed inset-0 z-[70]"
    >
      <style>{`
        @keyframes ffPopIn {
          from { opacity: 0; transform: scale(0.96); }
          to { opacity: 1; transform: scale(1); }
        }
        .ff-pop-in {
          animation: ffPopIn 0.16s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <svg
        onClick={() => {
          if (currentAnchor) closeTour();
        }}
        aria-hidden="true"
        className="fixed inset-0 h-full w-full"
        width={viewport.w}
        height={viewport.h}
      >
        <defs>
          <mask id="ff-tour-mask">
            <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
            {r && (
              <rect
                x={r.left}
                y={r.top}
                width={r.width}
                height={r.height}
                rx={r.radius}
                ry={r.radius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.w}
          height={viewport.h}
          fill="rgba(9, 10, 15, 0.6)"
          mask="url(#ff-tour-mask)"
        />
      </svg>

      {r && (
        <div
          aria-hidden="true"
          style={{
            top: r.top,
            left: r.left,
            width: r.width,
            height: r.height,
            borderRadius: r.radius,
          }}
          className="pointer-events-none fixed ring-2 ring-[#6366f1]"
        />
      )}

      {currentAnchor && (
        <div
          key={currentAnchor.stepId}
          style={{
            top: currentAnchor.popoverTop,
            left: currentAnchor.popoverLeft,
            width: POPOVER_W,
          }}
          className="canvas-card ff-pop-in fixed z-[72] rounded-2xl border-[#6366f1]/45 p-4 shadow-2xl"
        >
          <span
            aria-hidden="true"
            style={arrowStyle}
            className="absolute h-3 w-3 rotate-45 border border-[#6366f1]/45 bg-white dark:bg-[#181920]"
          />

          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-white">
              {step.title}
            </h3>
            <button
              type="button"
              onClick={closeTour}
              aria-label="Close tour"
              className="rounded-lg p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            {step.body}
          </p>

          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-medium text-zinc-400">
              {stepIndex + 1} of {TOUR_STEPS.length}
            </span>

            <div className="flex items-center gap-1.5">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="canvas-subcard inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-400 dark:text-zinc-200"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Back
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isLast) closeTour();
                  else setStepIndex((i) => i + 1);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#4f46e5] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[#4338ca] dark:bg-[#6366f1] dark:hover:bg-[#4f46e5]"
              >
                <span>{isLast ? "Done" : "Next"}</span>
                {!isLast && <ArrowRight className="h-3 w-3" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
