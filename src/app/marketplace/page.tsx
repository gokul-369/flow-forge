"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Copy,
  GitFork,
  Globe,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  TerminalSquare,
  Webhook,
  Wrench,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  fetchMarketplaceTemplates,
  fetchMoreMarketplaceTemplates,
  incrementTemplateCloneCount,
  upsertAgent,
  upsertFlow,
  upsertTool,
  type MarketplaceTemplate,
  type StudioAgent,
  type StudioTool,
  type StudioWorkflow,
} from "@/store/studioSlice";
import { SpringCollapse, SpringDrawer, SpringFadeIn } from "@/components/ui/SpringMotion";
import { Skeleton } from "@/components/ui/Skeleton";
import { InfiniteScrollList } from "@/components/ui/InfiniteScrollList";
import { AgentModelIcon } from "@/components/icons/BrandIcons";

const CATEGORIES = [
  "All",
  "Engineering",
  "Support",
  "Research",
  "Marketing",
  "Operations",
  "General",
] as const;

function toProviderLabel(raw: string): string {
  const s = raw.toLowerCase();
  if (s === "gemini" || s.includes("gemini")) return "Gemini";
  if (s === "anthropic" || s.includes("claude")) return "Anthropic";
  if (s === "openai" || s === "openai-compatible" || /^(gpt|o1|o3|o4)/.test(s)) return "OpenAI";
  if (s === "mock" || s.includes("simulator") || s.includes("mock")) return "FlowForge Simulator";
  return raw;
}

function nodeTypeMeta(type: string) {
  switch (type) {
    case "trigger":
      return { label: "Trigger", icon: Play, tone: "text-emerald-600 dark:text-emerald-400" };
    case "agent":
      return { label: "Agent", icon: Bot, tone: "text-indigo-600 dark:text-indigo-400" };
    case "tool":
      return { label: "Tool", icon: Wrench, tone: "text-sky-600 dark:text-sky-400" };
    case "condition":
      return { label: "Condition", icon: GitFork, tone: "text-amber-600 dark:text-amber-400" };
    case "output":
      return { label: "Output", icon: TerminalSquare, tone: "text-purple-600 dark:text-purple-400" };
    default:
      return { label: type, icon: Sparkles, tone: "text-zinc-600 dark:text-zinc-300" };
  }
}

export default function MarketplacePage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    marketplaceTemplates: templates,
    marketplaceHydrated,
    marketplaceHasMore,
    marketplaceTotal,
    marketplaceLoadingMore,
    marketplaceStatus,
    marketplaceError: error,
  } = useAppSelector((s) => s.studio);
  const loading = !marketplaceHydrated && marketplaceStatus !== "error";

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [previewTemplate, setPreviewTemplate] = useState<MarketplaceTemplate | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [cloneError, setCloneError] = useState<string | null>(null);

  useEffect(() => {
    if (!marketplaceHydrated && marketplaceStatus !== "loading") {
      void dispatch(fetchMarketplaceTemplates());
    }
  }, [marketplaceHydrated, marketplaceStatus, dispatch]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((t) => {
      const cat = t.templateCategory || "General";
      if (selectedCategory !== "All" && cat.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        t.name,
        t.templateSummary,
        t.description,
        t.author?.name,
        cat,
        ...(t.prerequisites?.models ?? []),
        ...(t.prerequisites?.tools ?? []).map((tool) => tool.name),
        ...(t.prerequisites?.webhooks ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [templates, searchQuery, selectedCategory]);

  async function handleUseTemplate(template: MarketplaceTemplate) {
    setCloningId(template.id);
    setCloneError(null);
    try {
      const res = await fetch(`/api/marketplace/${template.id}/clone`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCloneError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to clone template (${res.status}).`
        );
        return;
      }

      const clonedFlow = data.flow as StudioWorkflow;
      const clonedAgents = Array.isArray(data.agents) ? (data.agents as StudioAgent[]) : [];
      const clonedTools = Array.isArray(data.tools) ? (data.tools as StudioTool[]) : [];

      for (const tool of clonedTools) {
        dispatch(upsertTool(tool));
      }
      for (const agent of clonedAgents) {
        dispatch(upsertAgent(agent));
      }
      if (clonedFlow) {
        dispatch(incrementTemplateCloneCount(template.id));
        dispatch(upsertFlow(clonedFlow));
        const needsWebhookSetup = clonedTools.some((t) =>
          JSON.stringify(t.config ?? {}).includes("<REPLACE_WITH_YOUR_KEY>")
        );
        const qs = new URLSearchParams({
          flowId: clonedFlow.id,
          cloned: "1",
          clonedAgents: String(clonedAgents.length),
          clonedTools: String(clonedTools.length),
        });
        if (needsWebhookSetup) qs.set("needsWebhookSetup", "1");
        router.push(`/flows?${qs.toString()}`);
      }
    } catch {
      setCloneError("Network error while cloning template.");
    } finally {
      setCloningId(null);
    }
  }

  return (
    <SpringFadeIn className="mx-auto w-full max-w-[1600px] space-y-6 px-6 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Marketplace
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Discover public workflows, inspect prerequisites, and clone them into your studio in one click.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch(fetchMarketplaceTemplates({ force: true }))}
            disabled={marketplaceStatus === "loading"}
            className="canvas-subcard inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-indigo-400 disabled:opacity-60 dark:text-zinc-200"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${marketplaceStatus === "loading" ? "animate-spin" : ""}`}
            />
            Refresh
          </button>

          <div className="canvas-subcard inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            <Store className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>
              {(() => {
                const displayCount =
                  !searchQuery.trim() &&
                  selectedCategory === "All" &&
                  marketplaceTotal !== null &&
                  marketplaceTotal > 0
                    ? marketplaceTotal
                    : filteredTemplates.length;
                return `${displayCount} ${displayCount === 1 ? "Template" : "Templates"}`;
              })()}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="canvas-card flex flex-wrap items-center gap-3 rounded-2xl p-3">
        <div className="canvas-subcard flex h-9 min-w-[240px] flex-1 items-center rounded-xl px-3">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates, authors, models, or tools..."
            aria-label="Search marketplace templates"
            className="ml-2 w-full bg-transparent text-xs text-zinc-800 placeholder-zinc-400 outline-none dark:text-zinc-200"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="rounded p-0.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "canvas-subcard text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      <SpringCollapse open={Boolean(error || cloneError)} unmountOnExit>
        {(error || cloneError) && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {cloneError || error}
          </div>
        )}
      </SpringCollapse>

      {/* Template Grid */}
      <InfiniteScrollList
        items={filteredTemplates}
        keyExtractor={(template) => template.id}
        loading={loading}
        hasMore={marketplaceHasMore}
        loadingMore={marketplaceLoadingMore}
        onLoadMore={() => void dispatch(fetchMoreMarketplaceTemplates())}
        skeletonCount={6}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        renderSkeleton={(idx) => (
          <div key={`sk-${idx}`} className="canvas-card space-y-4 rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-8 w-full rounded-xl" />
          </div>
        )}
        emptyState={
          <div className="canvas-card flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Globe className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">
              No matching public templates
            </h2>
            <p className="mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
              {templates.length === 0
                ? "No workflows have been published yet. Open any workflow in Flow Canvas and toggle it to Public Template to share it here."
                : "Try clearing your search query or switching to a different category."}
            </p>
          </div>
        }
        renderItem={(template) => {
            const category = template.templateCategory || "General";
            const summary =
              template.templateSummary || template.description || "No description provided.";
            const providers = Array.from(
              new Set((template.prerequisites?.models ?? []).map(toProviderLabel))
            );
            const tools = template.prerequisites?.tools ?? [];
            const isCloning = cloningId === template.id;

            return (
              <article
                key={template.id}
                className="canvas-card flex flex-col justify-between gap-4 rounded-2xl p-5 transition hover:border-indigo-300 dark:hover:border-indigo-500/40"
              >
                <div className="space-y-3.5">
                  {/* Info row */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {category}
                    </span>
                    {template.cloneCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        <Copy className="h-3 w-3" />
                        {template.cloneCount} {template.cloneCount === 1 ? "clone" : "clones"}
                      </span>
                    )}
                  </div>

                  {/* Title & Author */}
                  <div>
                    <h2 className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                      {template.name}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      by {template.author?.name || "Community Creator"} · {template.nodeCount}{" "}
                      {template.nodeCount === 1 ? "node" : "nodes"}
                    </p>
                  </div>

                  {/* Functionality: Summary + Pipeline Preview */}
                  <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {summary}
                  </p>

                  {template.nodeTypes && template.nodeTypes.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {template.nodeTypes.slice(0, 4).map((nt, i) => {
                        const meta = nodeTypeMeta(nt);
                        const Icon = meta.icon;
                        return (
                          <span key={`${nt}-${i}`} className="inline-flex items-center gap-1">
                            {i > 0 && <ArrowRight className="h-2.5 w-2.5 text-zinc-400" />}
                            <span className="canvas-subcard inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-200">
                              <Icon className={`h-2.5 w-2.5 ${meta.tone}`} />
                              {meta.label}
                            </span>
                          </span>
                        );
                      })}
                      {template.nodeTypes.length > 4 && (
                        <span className="text-[10px] text-zinc-400">
                          +{template.nodeTypes.length - 4}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Prerequisites */}
                  <div className="space-y-1.5 border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Prerequisites
                    </div>
                    {providers.length === 0 && tools.length === 0 ? (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        No external tools required
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {providers.slice(0, 2).map((p) => (
                          <span
                            key={`p-${p}`}
                            className="canvas-subcard inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-200"
                          >
                            <AgentModelIcon model={p.toLowerCase()} className="h-3 w-3 shrink-0" />
                            {p}
                          </span>
                        ))}
                        {tools.slice(0, 2).map((tool) => (
                          <span
                            key={`t-${tool.name}`}
                            className="canvas-subcard inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-200"
                          >
                            {tool.type === "HTTP_WEBHOOK" ? (
                              <Webhook className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                            ) : (
                              <Wrench className="h-3 w-3 shrink-0 text-sky-600 dark:text-sky-400" />
                            )}
                            {tool.name}
                          </span>
                        ))}
                        {providers.length + tools.length > 4 && (
                          <span className="text-[10px] text-zinc-400">
                            +{providers.length + tools.length - 4} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(template)}
                    className="canvas-subcard flex-1 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 transition hover:border-indigo-300 hover:text-zinc-900 dark:text-zinc-200 dark:hover:text-white"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    disabled={isCloning}
                    onClick={() => handleUseTemplate(template)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {isCloning ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Cloning...
                      </>
                    ) : (
                      "Use Template"
                    )}
                  </button>
                </div>
              </article>
            );
        }}
      />

      {/* Detail Preview Drawer */}
      <SpringDrawer
        open={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        width="max-w-lg"
      >
        {previewTemplate && (
          <div className="flex h-full flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {previewTemplate.templateCategory || "General"}
                    </span>
                    {previewTemplate.cloneCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <Copy className="h-3 w-3" />
                        {previewTemplate.cloneCount}{" "}
                        {previewTemplate.cloneCount === 1 ? "clone" : "clones"}
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                    {previewTemplate.name}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Published by {previewTemplate.author?.name || "Community Creator"}
                    {previewTemplate.publishedAt
                      ? ` · ${new Date(previewTemplate.publishedAt).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  aria-label="Close preview"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Functionality */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Functionality
                </h3>
                <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {previewTemplate.templateSummary ||
                    previewTemplate.description ||
                    "No description provided."}
                </p>
              </div>

              {/* Pipeline Nodes Breakdown */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Pipeline ({previewTemplate.nodeCount} nodes)
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(previewTemplate.nodeTypes ?? []).map((nt, idx) => {
                    const meta = nodeTypeMeta(nt);
                    const Icon = meta.icon;
                    return (
                      <span key={`${nt}-${idx}`} className="inline-flex items-center gap-1.5">
                        {idx > 0 && <ArrowRight className="h-3 w-3 text-zinc-400" />}
                        <span className="canvas-subcard inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          <Icon className={`h-3.5 w-3.5 ${meta.tone}`} />
                          {meta.label}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Prerequisites Checklist */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Prerequisites &amp; Setup
                </h3>
                <div className="canvas-subcard space-y-3 rounded-xl p-4">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                      AI Providers
                    </div>
                    {(previewTemplate.prerequisites?.models ?? []).length === 0 ? (
                      <p className="text-xs text-zinc-400">No AI providers required.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {Array.from(
                          new Set((previewTemplate.prerequisites?.models ?? []).map(toProviderLabel))
                        ).map((p) => (
                          <span
                            key={p}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E2DA] bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-200"
                          >
                            <AgentModelIcon model={p.toLowerCase()} className="h-3.5 w-3.5 shrink-0" />
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                      Tools &amp; Webhooks
                    </div>
                    {(previewTemplate.prerequisites?.tools ?? []).length === 0 ? (
                      <p className="text-xs text-zinc-400">No external tools required.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {previewTemplate.prerequisites?.tools.map((tool) => (
                          <span
                            key={tool.name}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E2DA] bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-200"
                          >
                            {tool.type === "HTTP_WEBHOOK" ? (
                              <Webhook className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                            ) : (
                              <Wrench className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                            )}
                            {tool.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 border-t border-[#EFECE6] pt-2.5 text-[11px] text-zinc-500 dark:border-[#2C2C38] dark:text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        Agents and custom tools are cloned safely into your workspace without exposing author keys.
                      </span>
                    </div>
                    {(previewTemplate.prerequisites?.models ?? []).length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        <span>Requires a configured AI Integration in AI &amp; Tools (or runs in mock mode).</span>
                      </div>
                    )}
                    {(previewTemplate.prerequisites?.webhooks ?? []).length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>Requires configuring your own Webhook credentials/headers after cloning.</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky CTA */}
            <div className="sticky bottom-0 flex items-center gap-2.5 border-t border-[#EFECE6] bg-inherit pt-4 dark:border-[#2C2C38]">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="canvas-subcard rounded-xl px-4 py-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200"
              >
                Close
              </button>
              <button
                type="button"
                disabled={cloningId === previewTemplate.id}
                onClick={() => handleUseTemplate(previewTemplate)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {cloningId === previewTemplate.id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cloning to My Flows...
                  </>
                ) : (
                  "Use Template"
                )}
              </button>
            </div>
          </div>
        )}
      </SpringDrawer>
    </SpringFadeIn>
  );
}
