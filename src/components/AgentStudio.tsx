"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Copy,
  Globe,
  MoreVertical,
  Play,
  Plus,
  Save,
  Search,
  Trash2,
  Wrench,
  Terminal,
  Clock,
  Loader2,
  Cpu,
  X,
} from "lucide-react";
import { animated, useSpring } from "@react-spring/web";
import { consumeSseStream } from "@/lib/sse";
import { getModelsForProvider } from "@/lib/models";
import type { ToolCallRecord } from "@/lib/types";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomTextarea } from "@/components/ui/CustomTextarea";
import { CustomSelect, type SelectOption } from "@/components/ui/CustomSelect";
import { CustomSlider } from "@/components/ui/CustomSlider";
import { InfoTip } from "@/components/ui/InfoTip";
import { InfiniteScrollList } from "@/components/ui/InfiniteScrollList";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { CodeBlock, FormattedOutput } from "@/components/ui/CodeBlock";
import { SpringCollapse, SpringDrawer, SpringFadeIn } from "@/components/ui/SpringMotion";
import { AgentModelIcon } from "@/components/icons/BrandIcons";
import {
  removeAgent,
  upsertAgent,
  type StudioAgent,
  type StudioSandboxRun,
} from "@/store/studioSlice";
import { useAppDispatch, useAppSelector } from "@/store";

type SandboxSseEvent =
  | { type: "token"; token: string }
  | { type: "tool_call"; toolCall: ToolCallRecord }
  | {
      type: "complete";
      run: StudioSandboxRun;
      output: string;
      toolCalls: ToolCallRecord[];
      tokensUsed: number;
      durationMs: number;
    }
  | { type: "error"; error: string };

export function AgentStudio() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoCraftedRef = useRef(false);
  const { agents, tools, integrations, initialized } = useAppSelector((s) => s.studio);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sandboxOpen, setSandboxOpen] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [integrationId, setIntegrationId] = useState<string>("");
  const [model, setModel] = useState("gemini-3.5-flash-lite");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(2048);
  const [selectedToolIds, setSelectedToolIds] = useState<string[]>([]);

  // Action loaders
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [liveModels, setLiveModels] = useState<SelectOption[] | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingSwitchId, setPendingSwitchId] = useState<string | null>(null);
  const [isCompactViewport, setIsCompactViewport] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsCompactViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    function renderSandboxPanel(isDrawer = false) {
    return (
      <div
        className={`flex h-full flex-col ${
          isDrawer ? "w-full" : "canvas-card w-[400px] rounded-2xl p-5"
        }`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#EFECE6] pb-3 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Live Test Sandbox
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {runMeta && (
              <span className="rounded-full border border-[#E4E2DA] bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-300">
                {runMeta.durationMs}ms · ~{runMeta.tokensUsed} tok
              </span>
            )}
            <button
              type="button"
              onClick={() => setSandboxOpen(false)}
              aria-label="Close Sandbox"
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.08] dark:hover:text-white"
              title="Collapse Sandbox"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <CustomTextarea
            rows={3}
            value={testInput}
            onChange={setTestInput}
            placeholder="Enter a test prompt for this agent..."
          />
          <button
            type="button"
            onClick={handleRunSandbox}
            disabled={!selectedId || running}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Streaming...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Run Sandbox (SSE)
              </>
            )}
          </button>
        </div>

        <SpringCollapse open={Boolean(sandboxError)} unmountOnExit innerClassName="pt-3">
          {sandboxError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {sandboxError}
            </div>
          )}
        </SpringCollapse>

        <SpringCollapse open={streamToolCalls.length > 0} innerClassName="pt-4">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Tool Calls
            </div>
            {streamToolCalls.map((tc) => (
              <div
                key={tc.id}
                className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-xs dark:border-sky-500/30 dark:bg-sky-500/10"
              >
                <div className="mb-1 flex items-center justify-between font-mono text-sky-800 dark:text-sky-300">
                  <span>{tc.name}</span>
                  <span className="text-[10px] text-zinc-500">{tc.durationMs}ms</span>
                </div>
                <CodeBlock code={JSON.stringify(tc.result, null, 2)} language="json" />
              </div>
            ))}
          </div>
        </SpringCollapse>

        <div className="mt-4 min-h-[140px] flex-1 overflow-y-auto rounded-xl border border-[#E4E2DA] bg-zinc-50 p-3.5 dark:border-[#2C2C38] dark:bg-[#14141A]">
          {streamOutput ? (
            <FormattedOutput value={streamOutput} />
          ) : (
            <p className="text-xs leading-relaxed text-zinc-400">
              Run output streams here in real time. Unsaved prompt edits are tested
              immediately.
            </p>
          )}
        </div>

        <div className="mt-4 border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              Recent Runs
            </span>
            {loadingHistory && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />}
          </div>
          {loadingHistory ? (
            <div className="space-y-1.5">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : history.length === 0 ? (
            <p className="text-[11px] text-zinc-400">No sandbox runs yet.</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {history.map((h) => (
                <button
                  type="button"
                  key={h.id}
                  onClick={() => {
                    setTestInput(h.input);
                    setStreamOutput(h.output ?? "");
                    setStreamToolCalls(h.toolCalls ?? []);
                    setRunMeta({
                      durationMs: h.durationMs ?? undefined,
                      tokensUsed: h.tokensUsed ?? undefined,
                    });
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-[#EFECE6] bg-zinc-50 px-2.5 py-1.5 text-left text-xs hover:bg-white dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:bg-white/[0.05]"
                >
                  <span className="truncate text-zinc-700 dark:text-zinc-200">{h.input}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-zinc-400">
                    {h.durationMs ? `${h.durationMs}ms` : h.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return () => mq.removeEventListener("change", update);
  }, []);

  const [menuState, setMenuState] = useState<{
    x: number;
    y: number;
    agent: StudioAgent;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudioAgent | null>(null);

  // Sandbox state
  const [testInput, setTestInput] = useState(
    "What is the current UTC time and what is (24 * 7) + 12?"
  );
  const [running, setRunning] = useState(false);
  const [streamOutput, setStreamOutput] = useState("");
  const [streamToolCalls, setStreamToolCalls] = useState<ToolCallRecord[]>([]);
  const [runMeta, setRunMeta] = useState<{ durationMs?: number; tokensUsed?: number } | null>(
    null
  );
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [history, setHistory] = useState<StudioSandboxRun[]>([]);

  // Liquid canvas width spring so main area expands smoothly when Sandbox closes
  const sandboxSpring = useSpring({
    width: sandboxOpen ? 400 : 0,
    opacity: sandboxOpen ? 1 : 0,
    marginLeft: sandboxOpen ? 12 : 0,
    config: { mass: 0.9, tension: 250, friction: 24 },
  });

  async function refreshModelsForIntegration(intId: string) {
    if (!intId) {
      setLiveModels(null);
      return;
    }
    setLoadingModels(true);
    try {
      const res = await fetch("/api/integrations/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integrationId: intId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(
          typeof data?.error === "string"
            ? data.error
            : "Failed to load models for the selected provider."
        );
        return;
      }
      const data = await res.json();
      setLiveModels(data.models ?? null);
    } catch {
      setActionError("Network error while loading provider models.");
    } finally {
      setLoadingModels(false);
    }
  }

  function populateForm(agent: StudioAgent) {
    setSelectedId(agent.id);
    setName(agent.name);
    setDescription(agent.description ?? "");
    setIntegrationId(agent.integrationId ?? "");
    setModel(agent.model);
    setSystemPrompt(agent.systemPrompt);
    setTemperature(agent.temperature);
    setMaxTokens(agent.maxTokens);
    setSelectedToolIds(agent.tools.map((t) => t.toolId));
    setStreamOutput("");
    setStreamToolCalls([]);
    setRunMeta(null);
    setSandboxError(null);
  }

  async function selectAgent(id: string) {
    const local = agents.find((a) => a.id === id);
    if (local) {
      populateForm(local);
      refreshModelsForIntegration(local.integrationId ?? "");
    }

    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/agents/${id}`);
      if (!res.ok) return;
      const detail: StudioAgent = await res.json();
      setHistory(detail.sandboxRuns ?? []);
    } finally {
      setLoadingHistory(false);
    }
  }

  const requestedAgentId = searchParams.get("agentId");
  const isNewRequest = searchParams.get("new") === "1";

  useEffect(() => {
    if (!initialized) return;
    if (isNewRequest && !autoCraftedRef.current) {
      autoCraftedRef.current = true;
      handleCreateAgent().then(() => {
        router.replace("/agents");
      });
      return;
    }
    if (agents.length === 0) return;
    if (requestedAgentId) {
      const target = agents.find((a) => a.id === requestedAgentId);
      if (target && selectedId !== target.id) {
        selectAgent(target.id);
        return;
      }
    }
    if (!selectedId) {
      selectAgent(agents[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialized, requestedAgentId, isNewRequest, agents]);

  async function handleCreateAgent(template?: StudioAgent) {
    setCreatingAgent(true);
    setActionError(null);
    try {
      const defIntegration = integrations.find((i) => i.isDefault) ?? integrations[0];
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          template
            ? {
                name: `${template.name} (Copy)`,
                description: template.description ?? undefined,
                integrationId: template.integrationId,
                model: template.model,
                systemPrompt: template.systemPrompt,
                temperature: template.temperature,
                maxTokens: template.maxTokens,
                toolIds: template.tools.map((t) => t.toolId),
              }
            : {
                name: "New Custom Agent",
                description: "Describe what this agent specializes in",
                integrationId: defIntegration?.id ?? null,
                model: defIntegration?.defaultModel ?? "gemini-3.5-flash-lite",
                systemPrompt: "You are a helpful, precise AI assistant.",
                temperature: 0.7,
                maxTokens: 2048,
                toolIds: [],
              }
        ),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to create agent (${res.status}).`
        );
        return;
      }
      const created: StudioAgent = await res.json();
      dispatch(upsertAgent(created));
      populateForm(created);
      setHistory([]);
    } catch {
      setActionError("Network error while creating agent.");
    } finally {
      setCreatingAgent(false);
    }
  }

  async function handleSaveAgent() {
    if (!selectedId) return;
    setSaving(true);
    setSaveNotice(null);
    setActionError(null);
    try {
      const res = await fetch(`/api/agents/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description || null,
          integrationId: integrationId || null,
          model,
          systemPrompt,
          temperature,
          maxTokens,
          toolIds: selectedToolIds,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to save agent (${res.status}).`
        );
        return;
      }
      const updated: StudioAgent = await res.json();
      dispatch(upsertAgent(updated));
      setSaveNotice("Saved");
      setTimeout(() => setSaveNotice(null), 2000);
    } catch {
      setActionError("Network error while saving agent.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteAgent(agent: StudioAgent) {
    setDeletingId(agent.id);
    setActionError(null);
    try {
      const res = await fetch(`/api/agents/${agent.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to delete agent (${res.status}).`
        );
        return;
      }
      const remaining = agents.filter((a) => a.id !== agent.id);
      dispatch(removeAgent(agent.id));
      if (selectedId === agent.id) {
        if (remaining[0]) {
          selectAgent(remaining[0].id);
        } else {
          setSelectedId(null);
        }
      }
    } catch {
      setActionError("Network error while deleting agent.");
    } finally {
      setDeletingId(null);
    }
  }

  function syncToolInstructionsInPrompt(nextToolIds: string[]) {
    const attachedNames = tools
      .filter((t) => nextToolIds.includes(t.id))
      .map((t) => t.name);

    setSystemPrompt((prev) => {
      const stripped = prev
        .replace(/\n*\[ATTACHED TOOLS — ALWAYS PRIORITIZE\][\s\S]*$/i, "")
        .trimEnd();
      if (attachedNames.length === 0) return stripped;
      const block = `[ATTACHED TOOLS — ALWAYS PRIORITIZE]\nYou have access to the following tools: ${attachedNames.join(
        ", "
      )}.\nAlways prioritize calling these attached tools first whenever relevant before answering directly.`;
      return stripped ? `${stripped}\n\n${block}` : block;
    });
  }

  function toggleTool(toolId: string) {
    const nextToolIds = selectedToolIds.includes(toolId)
      ? selectedToolIds.filter((id) => id !== toolId)
      : [...selectedToolIds, toolId];
    setSelectedToolIds(nextToolIds);
    syncToolInstructionsInPrompt(nextToolIds);
  }

  const hasToolingInstructions = useMemo(() => {
    if (selectedToolIds.length === 0) return true;
    const lower = systemPrompt.toLowerCase();
    if (lower.includes("[attached tools")) return true;
    const attachedNames = tools
      .filter((t) => selectedToolIds.includes(t.id))
      .map((t) => t.name.toLowerCase());
    return (
      attachedNames.some((name) => lower.includes(name)) &&
      /(use|call|priorit|invoke|tool)/.test(lower)
    );
  }, [selectedToolIds, systemPrompt, tools]);

  async function handleRunSandbox() {
    if (!selectedId || !testInput.trim() || running) return;
    setRunning(true);
    setStreamOutput("");
    setStreamToolCalls([]);
    setRunMeta(null);
    setSandboxError(null);

    try {
      await consumeSseStream<SandboxSseEvent>(
        `/api/agents/${selectedId}/sandbox`,
        {
          input: testInput,
          systemPrompt,
          model,
          temperature,
          maxTokens,
          toolIds: selectedToolIds,
          integrationId: integrationId || null,
        },
        (evt) => {
          if (evt.type === "token") {
            setStreamOutput((prev) => prev + evt.token);
          } else if (evt.type === "tool_call") {
            setStreamToolCalls((prev) => [...prev, evt.toolCall]);
          } else if (evt.type === "complete") {
            setRunMeta({ durationMs: evt.durationMs, tokensUsed: evt.tokensUsed });
            setHistory((prev) => [evt.run, ...prev.slice(0, 14)]);
          } else if (evt.type === "error") {
            setSandboxError(evt.error);
          }
        }
      );
    } catch (err) {
      setSandboxError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  const activeProvider = integrations.find((i) => i.id === integrationId)?.provider;
  const baseModelOptions = liveModels ?? getModelsForProvider(activeProvider);
  const modelOptions = baseModelOptions.some((m) => m.value === model)
    ? baseModelOptions
    : [{ value: model, label: model, sublabel: "Selected model" }, ...baseModelOptions];

  const currentAgent = agents.find((a) => a.id === selectedId) ?? null;

  const isDirty = useMemo(() => {
    if (!currentAgent) return false;
    const savedToolIds = [...currentAgent.tools.map((t) => t.toolId)].sort();
    const currentToolIds = [...selectedToolIds].sort();
    function renderSandboxPanel(isDrawer = false) {
    return (
      <div
        className={`flex h-full flex-col ${
          isDrawer ? "w-full" : "canvas-card w-[400px] rounded-2xl p-5"
        }`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#EFECE6] pb-3 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Live Test Sandbox
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {runMeta && (
              <span className="rounded-full border border-[#E4E2DA] bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-300">
                {runMeta.durationMs}ms · ~{runMeta.tokensUsed} tok
              </span>
            )}
            <button
              type="button"
              onClick={() => setSandboxOpen(false)}
              aria-label="Close Sandbox"
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.08] dark:hover:text-white"
              title="Collapse Sandbox"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <CustomTextarea
            rows={3}
            value={testInput}
            onChange={setTestInput}
            placeholder="Enter a test prompt for this agent..."
          />
          <button
            type="button"
            onClick={handleRunSandbox}
            disabled={!selectedId || running}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Streaming...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Run Sandbox (SSE)
              </>
            )}
          </button>
        </div>

        <SpringCollapse open={Boolean(sandboxError)} unmountOnExit innerClassName="pt-3">
          {sandboxError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {sandboxError}
            </div>
          )}
        </SpringCollapse>

        <SpringCollapse open={streamToolCalls.length > 0} innerClassName="pt-4">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Tool Calls
            </div>
            {streamToolCalls.map((tc) => (
              <div
                key={tc.id}
                className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-xs dark:border-sky-500/30 dark:bg-sky-500/10"
              >
                <div className="mb-1 flex items-center justify-between font-mono text-sky-800 dark:text-sky-300">
                  <span>{tc.name}</span>
                  <span className="text-[10px] text-zinc-500">{tc.durationMs}ms</span>
                </div>
                <CodeBlock code={JSON.stringify(tc.result, null, 2)} language="json" />
              </div>
            ))}
          </div>
        </SpringCollapse>

        <div className="mt-4 min-h-[140px] flex-1 overflow-y-auto rounded-xl border border-[#E4E2DA] bg-zinc-50 p-3.5 dark:border-[#2C2C38] dark:bg-[#14141A]">
          {streamOutput ? (
            <FormattedOutput value={streamOutput} />
          ) : (
            <p className="text-xs leading-relaxed text-zinc-400">
              Run output streams here in real time. Unsaved prompt edits are tested
              immediately.
            </p>
          )}
        </div>

        <div className="mt-4 border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              Recent Runs
            </span>
            {loadingHistory && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />}
          </div>
          {loadingHistory ? (
            <div className="space-y-1.5">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : history.length === 0 ? (
            <p className="text-[11px] text-zinc-400">No sandbox runs yet.</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {history.map((h) => (
                <button
                  type="button"
                  key={h.id}
                  onClick={() => {
                    setTestInput(h.input);
                    setStreamOutput(h.output ?? "");
                    setStreamToolCalls(h.toolCalls ?? []);
                    setRunMeta({
                      durationMs: h.durationMs ?? undefined,
                      tokensUsed: h.tokensUsed ?? undefined,
                    });
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-[#EFECE6] bg-zinc-50 px-2.5 py-1.5 text-left text-xs hover:bg-white dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:bg-white/[0.05]"
                >
                  <span className="truncate text-zinc-700 dark:text-zinc-200">{h.input}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-zinc-400">
                    {h.durationMs ? `${h.durationMs}ms` : h.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
      name !== currentAgent.name ||
      description !== (currentAgent.description ?? "") ||
      integrationId !== (currentAgent.integrationId ?? "") ||
      model !== currentAgent.model ||
      systemPrompt !== currentAgent.systemPrompt ||
      temperature !== currentAgent.temperature ||
      maxTokens !== currentAgent.maxTokens ||
      JSON.stringify(savedToolIds) !== JSON.stringify(currentToolIds)
    );
  }, [
    currentAgent,
    name,
    description,
    integrationId,
    model,
    systemPrompt,
    temperature,
    maxTokens,
    selectedToolIds,
  ]);

  function requestSelectAgent(id: string) {
    if (id === selectedId) return;
    if (isDirty) {
      setPendingSwitchId(id);
      return;
    }
    selectAgent(id);
  }
  const filteredAgents = agents.filter(
    (a) =>
      a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.model.toLowerCase().includes(searchQuery.toLowerCase())
  );

  function renderSandboxPanel(isDrawer = false) {
    return (
      <div
        className={`flex h-full flex-col ${
          isDrawer ? "w-full" : "canvas-card w-[400px] rounded-2xl p-5"
        }`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#EFECE6] pb-3 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Live Test Sandbox
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {runMeta && (
              <span className="rounded-full border border-[#E4E2DA] bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-300">
                {runMeta.durationMs}ms · ~{runMeta.tokensUsed} tok
              </span>
            )}
            <button
              type="button"
              onClick={() => setSandboxOpen(false)}
              aria-label="Close Sandbox"
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.08] dark:hover:text-white"
              title="Collapse Sandbox"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <CustomTextarea
            rows={3}
            value={testInput}
            onChange={setTestInput}
            placeholder="Enter a test prompt for this agent..."
          />
          <button
            type="button"
            onClick={handleRunSandbox}
            disabled={!selectedId || running}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Streaming...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Run Sandbox (SSE)
              </>
            )}
          </button>
        </div>

        <SpringCollapse open={Boolean(sandboxError)} unmountOnExit innerClassName="pt-3">
          {sandboxError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {sandboxError}
            </div>
          )}
        </SpringCollapse>

        <SpringCollapse open={streamToolCalls.length > 0} innerClassName="pt-4">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Tool Calls
            </div>
            {streamToolCalls.map((tc) => (
              <div
                key={tc.id}
                className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-xs dark:border-sky-500/30 dark:bg-sky-500/10"
              >
                <div className="mb-1 flex items-center justify-between font-mono text-sky-800 dark:text-sky-300">
                  <span>{tc.name}</span>
                  <span className="text-[10px] text-zinc-500">{tc.durationMs}ms</span>
                </div>
                <CodeBlock code={JSON.stringify(tc.result, null, 2)} language="json" />
              </div>
            ))}
          </div>
        </SpringCollapse>

        <div className="mt-4 min-h-[140px] flex-1 overflow-y-auto rounded-xl border border-[#E4E2DA] bg-zinc-50 p-3.5 dark:border-[#2C2C38] dark:bg-[#14141A]">
          {streamOutput ? (
            <FormattedOutput value={streamOutput} />
          ) : (
            <p className="text-xs leading-relaxed text-zinc-400">
              Run output streams here in real time. Unsaved prompt edits are tested
              immediately.
            </p>
          )}
        </div>

        <div className="mt-4 border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              Recent Runs
            </span>
            {loadingHistory && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />}
          </div>
          {loadingHistory ? (
            <div className="space-y-1.5">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : history.length === 0 ? (
            <p className="text-[11px] text-zinc-400">No sandbox runs yet.</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {history.map((h) => (
                <button
                  type="button"
                  key={h.id}
                  onClick={() => {
                    setTestInput(h.input);
                    setStreamOutput(h.output ?? "");
                    setStreamToolCalls(h.toolCalls ?? []);
                    setRunMeta({
                      durationMs: h.durationMs ?? undefined,
                      tokensUsed: h.tokensUsed ?? undefined,
                    });
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-[#EFECE6] bg-zinc-50 px-2.5 py-1.5 text-left text-xs hover:bg-white dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:bg-white/[0.05]"
                >
                  <span className="truncate text-zinc-700 dark:text-zinc-200">{h.input}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-zinc-400">
                    {h.durationMs ? `${h.durationMs}ms` : h.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <SpringFadeIn className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-1 flex-col gap-5 px-6 py-7 lg:h-[calc(100vh-24px)] lg:min-h-0 lg:overflow-hidden lg:py-5">
      {/* Unified Studio Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Agent Studio
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Craft tool-augmented AI personas, tune models, and test responses in real time.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {!sandboxOpen && (
            <button
              type="button"
              onClick={() => setSandboxOpen(true)}
              className="canvas-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-700 hover:border-indigo-400 dark:text-zinc-200"
            >
              <Terminal className="h-3.5 w-3.5 text-emerald-600" />
              Open Sandbox
            </button>
          )}
          <button
            type="button"
            data-tour="agents-new"
            onClick={() => handleCreateAgent()}
            disabled={creatingAgent}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {creatingAgent ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>New Agent</span>
          </button>
        </div>
      </div>

      <SpringCollapse open={Boolean(actionError)} unmountOnExit>
        {actionError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <span>{actionError}</span>
            <div className="flex shrink-0 items-center gap-3">
              {/upgrade to pro|free plan|limit/i.test(actionError) && (
                <Link
                  href="/settings#billing"
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-700"
                >
                  Upgrade to Pro →
                </Link>
              )}
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="font-semibold underline hover:opacity-80"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </SpringCollapse>

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-0">
      {/* Left: Agent Roster Card */}
      <aside className="canvas-card w-full rounded-2xl p-4 lg:mr-4 lg:flex lg:w-[340px] lg:shrink-0 lg:flex-col lg:overflow-hidden xl:w-[360px]">
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Agent Roster ({agents.length})
          </h2>
        </div>

        <div className="mb-3">
          <CustomInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Filter agents..."
            icon={<Search className="h-3.5 w-3.5" />}
          />
        </div>

        <div className="min-h-0 flex-1 lg:overflow-y-auto">
        <InfiniteScrollList
          items={filteredAgents}
          keyExtractor={(a) => a.id}
          pageSize={15}
          loading={!initialized}
          skeletonCount={3}
          className="space-y-2"
          renderSkeleton={() => (
            <div className="canvas-subcard flex items-start gap-3 rounded-xl p-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-32 rounded" />
                  <Skeleton className="h-4 w-4 rounded" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Skeleton className="h-5 w-28 rounded-md" />
                  <Skeleton className="h-5 w-10 rounded-md" />
                </div>
              </div>
            </div>
          )}
          emptyState={
            <div className="rounded-xl border border-dashed border-[#E4E2DA] p-6 text-center text-xs text-zinc-400 dark:border-[#2C2C38]">
              {agents.length === 0
                ? "No agents yet. Create one to begin."
                : `No agents match "${searchQuery}".`}
            </div>
          }
          renderItem={(a) => {
            const isSelected = selectedId === a.id;
            const isDeleting = deletingId === a.id;

            function renderSandboxPanel(isDrawer = false) {
    return (
      <div
        className={`flex h-full flex-col ${
          isDrawer ? "w-full" : "canvas-card w-[400px] rounded-2xl p-5"
        }`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#EFECE6] pb-3 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Live Test Sandbox
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {runMeta && (
              <span className="rounded-full border border-[#E4E2DA] bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-300">
                {runMeta.durationMs}ms · ~{runMeta.tokensUsed} tok
              </span>
            )}
            <button
              type="button"
              onClick={() => setSandboxOpen(false)}
              aria-label="Close Sandbox"
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.08] dark:hover:text-white"
              title="Collapse Sandbox"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <CustomTextarea
            rows={3}
            value={testInput}
            onChange={setTestInput}
            placeholder="Enter a test prompt for this agent..."
          />
          <button
            type="button"
            onClick={handleRunSandbox}
            disabled={!selectedId || running}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Streaming...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Run Sandbox (SSE)
              </>
            )}
          </button>
        </div>

        <SpringCollapse open={Boolean(sandboxError)} unmountOnExit innerClassName="pt-3">
          {sandboxError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {sandboxError}
            </div>
          )}
        </SpringCollapse>

        <SpringCollapse open={streamToolCalls.length > 0} innerClassName="pt-4">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Tool Calls
            </div>
            {streamToolCalls.map((tc) => (
              <div
                key={tc.id}
                className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-xs dark:border-sky-500/30 dark:bg-sky-500/10"
              >
                <div className="mb-1 flex items-center justify-between font-mono text-sky-800 dark:text-sky-300">
                  <span>{tc.name}</span>
                  <span className="text-[10px] text-zinc-500">{tc.durationMs}ms</span>
                </div>
                <CodeBlock code={JSON.stringify(tc.result, null, 2)} language="json" />
              </div>
            ))}
          </div>
        </SpringCollapse>

        <div className="mt-4 min-h-[140px] flex-1 overflow-y-auto rounded-xl border border-[#E4E2DA] bg-zinc-50 p-3.5 dark:border-[#2C2C38] dark:bg-[#14141A]">
          {streamOutput ? (
            <FormattedOutput value={streamOutput} />
          ) : (
            <p className="text-xs leading-relaxed text-zinc-400">
              Run output streams here in real time. Unsaved prompt edits are tested
              immediately.
            </p>
          )}
        </div>

        <div className="mt-4 border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              Recent Runs
            </span>
            {loadingHistory && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />}
          </div>
          {loadingHistory ? (
            <div className="space-y-1.5">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : history.length === 0 ? (
            <p className="text-[11px] text-zinc-400">No sandbox runs yet.</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {history.map((h) => (
                <button
                  type="button"
                  key={h.id}
                  onClick={() => {
                    setTestInput(h.input);
                    setStreamOutput(h.output ?? "");
                    setStreamToolCalls(h.toolCalls ?? []);
                    setRunMeta({
                      durationMs: h.durationMs ?? undefined,
                      tokensUsed: h.tokensUsed ?? undefined,
                    });
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-[#EFECE6] bg-zinc-50 px-2.5 py-1.5 text-left text-xs hover:bg-white dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:bg-white/[0.05]"
                >
                  <span className="truncate text-zinc-700 dark:text-zinc-200">{h.input}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-zinc-400">
                    {h.durationMs ? `${h.durationMs}ms` : h.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
              <div
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenuState({ x: e.clientX, y: e.clientY, agent: a });
                }}
                className={`group relative rounded-xl border p-3 transition-all duration-200 ${
                  isSelected
                    ? "border-indigo-500/60 bg-white shadow-xs dark:border-indigo-500/60 dark:bg-[#191A22]"
                    : "border-[#EFECE6] bg-white hover:border-indigo-400 dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-indigo-500/60"
                } ${isDeleting ? "opacity-50" : ""}`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-indigo-600 dark:bg-indigo-400"
                  />
                )}
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => requestSelectAgent(a.id)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E4E2DA] bg-white dark:border-[#2C2C38] dark:bg-[#191920]">
                      <AgentModelIcon model={a.model} className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                        {a.name}
                      </div>
                      <div className="mt-1.5 flex flex-nowrap items-center gap-1.5">
                        <span className="inline-flex min-w-0 flex-1 items-center gap-1 rounded-md border border-[#E4E2DA] bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-[#2C2C38] dark:bg-[#191920] dark:text-zinc-300">
                          <Cpu className="h-2.5 w-2.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          <span className="truncate">{a.model}</span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E4E2DA] bg-white px-1.5 py-0.5 text-[10px] text-zinc-500 dark:border-[#2C2C38] dark:bg-[#191920] dark:text-zinc-400">
                          <Wrench className="h-2.5 w-2.5 text-sky-600 dark:text-sky-400" />
                          {a.tools.length}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setMenuState({ x: rect.right - 160, y: rect.bottom + 4, agent: a });
                    }}
                    className="rounded-md p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.08] dark:hover:text-white"
                    title="Agent actions"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MoreVertical className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          }}
        />
        </div>
      </aside>

      {/* Center: Liquid-Expanding Agent Crafter */}
      <section className="canvas-card min-w-0 flex-1 rounded-2xl p-6 lg:overflow-y-auto">
        {!initialized || creatingAgent ? (
          <div className="space-y-5">
            {creatingAgent && (
              <div className="canvas-subcard inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Crafting new draft agent...</span>
              </div>
            )}
            <Skeleton className="h-8 w-56" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
            <Skeleton className="h-48 rounded-xl" />
          </div>
        ) : !selectedId ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 text-center">
            <div className="canvas-subcard flex h-12 w-12 items-center justify-center rounded-2xl text-indigo-600 dark:text-indigo-400">
              <Cpu className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                {agents.length === 0 ? "Create your first AI Agent" : "Select an agent"}
              </h2>
              <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                {agents.length === 0
                  ? "Craft a custom persona with system instructions, model settings, and callable tools, or deploy a starter blueprint."
                  : "Pick an agent from the roster on the left or create a new one."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleCreateAgent()}
                disabled={creatingAgent}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Agent
              </button>
              <Link
                href="/dashboard"
                className="canvas-subcard rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:border-indigo-400 dark:text-zinc-200"
              >
                Deploy Blueprint
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                    Agent Configuration
                  </h1>
                  {isDirty && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                      Unsaved
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Craft system instructions, select models, and attach callable tools.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {saveNotice && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {saveNotice}
                  </span>
                )}
                {!sandboxOpen && (
                  <button
                    type="button"
                    onClick={() => setSandboxOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E2DA] bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                  >
                    <Terminal className="h-3.5 w-3.5 text-emerald-600" />
                    Test Sandbox
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveAgent}
                  disabled={saving}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-white transition disabled:opacity-50 ${
                    isDirty
                      ? "bg-indigo-600 shadow-sm shadow-indigo-500/25 ring-2 ring-indigo-500/30 hover:bg-indigo-700"
                      : "bg-indigo-600 hover:bg-indigo-700"
                  }`}
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {saving ? "Saving..." : "Save Agent"}
                </button>
                {currentAgent && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(currentAgent)}
                    disabled={deletingId === currentAgent.id}
                    className="rounded-xl border border-[#E4E2DA] p-2 text-zinc-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-[#2C2C38] dark:hover:bg-red-500/15"
                    title="Delete Agent"
                  >
                    {deletingId === currentAgent.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <CustomInput label="Name" value={name} onChange={setName} />
              <CustomTextarea
                label="Description"
                rows={2}
                value={description}
                onChange={setDescription}
                placeholder="Describe this agent's role, domain, and expected behavior..."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <CustomSelect
                label="AI Provider Integration"
                value={integrationId}
                onChange={(val) => {
                  setIntegrationId(val);
                  const found = integrations.find((i) => i.id === val);
                  if (found?.defaultModel) setModel(found.defaultModel);
                  refreshModelsForIntegration(val);
                }}
                options={[
                  { value: "", label: "Default / Env Fallback" },
                  ...integrations.map((intg) => ({
                    value: intg.id,
                    label: intg.name,
                    sublabel: `${intg.provider} · ${intg.defaultModel}`,
                  })),
                ]}
              />
              <CustomSelect
                label={loadingModels ? "Model (Fetching...)" : "Model"}
                value={model}
                onChange={setModel}
                options={modelOptions}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <CustomSlider
                label="Temperature"
                info="Controls randomness: 0.0 is focused and deterministic; 1.0+ is more creative and varied."
                value={temperature}
                onChange={setTemperature}
                min={0}
                max={2}
                step={0.1}
              />
              <CustomSlider
                label="Max Tokens"
                info="Maximum length of the agent's generated response in tokens (~4 characters per token)."
                value={maxTokens}
                onChange={setMaxTokens}
                min={256}
                max={8192}
                step={256}
              />
            </div>

            <CustomTextarea
              label="System Prompt"
              info="Persistent instructions that define the agent's persona, constraints, and output format."
              rows={8}
              value={systemPrompt}
              onChange={setSystemPrompt}
              mono
              placeholder="Define the agent's persona, constraints, and output format..."
            />

            {selectedToolIds.length > 0 && !hasToolingInstructions && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    <strong>Warning:</strong> Your system prompt does not include tooling
                    instructions. Attached tools may be skipped by the LLM unless you explicitly
                    instruct it to prioritize them first.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => syncToolInstructionsInPrompt(selectedToolIds)}
                  className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-amber-700"
                >
                  Add tool instructions
                </button>
              </div>
            )}

            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Wrench className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Attached Tools ({selectedToolIds.length})</span>
                  <InfoTip text="Callable built-in utilities or HTTP webhooks the agent can autonomously invoke during execution." />
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    href="/integrations"
                    className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    + Manage / Create Tools
                  </Link>
                  {selectedToolIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedToolIds([]);
                        syncToolInstructionsInPrompt([]);
                      }}
                      className="text-[11px] font-medium text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      Clear all
                    </button>
                  )}
                </div>
              </div>
              {tools.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E4E2DA] p-5 text-center text-xs text-zinc-500 dark:border-[#2C2C38] dark:text-zinc-400">
                  No tools available yet.{" "}
                  <Link
                    href="/integrations"
                    className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Create an HTTP webhook tool
                  </Link>{" "}
                  to attach capabilities.
                </div>
              ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {tools.map((t) => {
                  const active = selectedToolIds.includes(t.id);
                  const isHttp = t.type !== "BUILTIN";
                  function renderSandboxPanel(isDrawer = false) {
    return (
      <div
        className={`flex h-full flex-col ${
          isDrawer ? "w-full" : "canvas-card w-[400px] rounded-2xl p-5"
        }`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#EFECE6] pb-3 dark:border-[#2C2C38]">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Live Test Sandbox
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {runMeta && (
              <span className="rounded-full border border-[#E4E2DA] bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-300">
                {runMeta.durationMs}ms · ~{runMeta.tokensUsed} tok
              </span>
            )}
            <button
              type="button"
              onClick={() => setSandboxOpen(false)}
              aria-label="Close Sandbox"
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.08] dark:hover:text-white"
              title="Collapse Sandbox"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <CustomTextarea
            rows={3}
            value={testInput}
            onChange={setTestInput}
            placeholder="Enter a test prompt for this agent..."
          />
          <button
            type="button"
            onClick={handleRunSandbox}
            disabled={!selectedId || running}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Streaming...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Run Sandbox (SSE)
              </>
            )}
          </button>
        </div>

        <SpringCollapse open={Boolean(sandboxError)} unmountOnExit innerClassName="pt-3">
          {sandboxError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {sandboxError}
            </div>
          )}
        </SpringCollapse>

        <SpringCollapse open={streamToolCalls.length > 0} innerClassName="pt-4">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Tool Calls
            </div>
            {streamToolCalls.map((tc) => (
              <div
                key={tc.id}
                className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-xs dark:border-sky-500/30 dark:bg-sky-500/10"
              >
                <div className="mb-1 flex items-center justify-between font-mono text-sky-800 dark:text-sky-300">
                  <span>{tc.name}</span>
                  <span className="text-[10px] text-zinc-500">{tc.durationMs}ms</span>
                </div>
                <CodeBlock code={JSON.stringify(tc.result, null, 2)} language="json" />
              </div>
            ))}
          </div>
        </SpringCollapse>

        <div className="mt-4 min-h-[140px] flex-1 overflow-y-auto rounded-xl border border-[#E4E2DA] bg-zinc-50 p-3.5 dark:border-[#2C2C38] dark:bg-[#14141A]">
          {streamOutput ? (
            <FormattedOutput value={streamOutput} />
          ) : (
            <p className="text-xs leading-relaxed text-zinc-400">
              Run output streams here in real time. Unsaved prompt edits are tested
              immediately.
            </p>
          )}
        </div>

        <div className="mt-4 border-t border-[#EFECE6] pt-3 dark:border-[#2C2C38]">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              Recent Runs
            </span>
            {loadingHistory && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />}
          </div>
          {loadingHistory ? (
            <div className="space-y-1.5">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : history.length === 0 ? (
            <p className="text-[11px] text-zinc-400">No sandbox runs yet.</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {history.map((h) => (
                <button
                  type="button"
                  key={h.id}
                  onClick={() => {
                    setTestInput(h.input);
                    setStreamOutput(h.output ?? "");
                    setStreamToolCalls(h.toolCalls ?? []);
                    setRunMeta({
                      durationMs: h.durationMs ?? undefined,
                      tokensUsed: h.tokensUsed ?? undefined,
                    });
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-[#EFECE6] bg-zinc-50 px-2.5 py-1.5 text-left text-xs hover:bg-white dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:bg-white/[0.05]"
                >
                  <span className="truncate text-zinc-700 dark:text-zinc-200">{h.input}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-zinc-400">
                    {h.durationMs ? `${h.durationMs}ms` : h.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => toggleTool(t.id)}
                      className={`group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                        active
                          ? "border-indigo-600 bg-indigo-50/70 shadow-2xs dark:border-indigo-500 dark:bg-indigo-500/15"
                          : "border-[#E4E2DA] bg-white hover:border-indigo-300 dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-indigo-500/50"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
                          active
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-[#E4E2DA] bg-zinc-50 text-zinc-500 group-hover:text-indigo-600 dark:border-[#2C2C38] dark:bg-[#1E1E28] dark:text-zinc-400"
                        }`}
                      >
                        {active ? (
                          <Check className="h-4 w-4" />
                        ) : isHttp ? (
                          <Globe className="h-4 w-4" />
                        ) : (
                          <Wrench className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-xs font-semibold text-zinc-900 dark:text-white">
                            {t.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                              isHttp
                                ? "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
                                : "bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
                            }`}
                          >
                            {t.type}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                          {t.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Right: Liquid-Collapsing Live Test Sandbox (Desktop) */}
      <animated.section
        style={sandboxSpring}
        className="hidden overflow-hidden lg:block lg:shrink-0"
      >
        {renderSandboxPanel(false)}
      </animated.section>

      {/* Mobile / Tablet Live Test Sandbox Drawer */}
      <SpringDrawer
        open={isCompactViewport && sandboxOpen}
        onClose={() => setSandboxOpen(false)}
        width="max-w-md"
      >
        {renderSandboxPanel(true)}
      </SpringDrawer>

      {menuState && (
        <ContextMenu
          x={menuState.x}
          y={menuState.y}
          onClose={() => setMenuState(null)}
          items={[
            {
              label: "Duplicate Agent",
              icon: <Copy className="h-3.5 w-3.5 text-indigo-600" />,
              onClick: () => handleCreateAgent(menuState.agent),
            },
            {
              label: "Delete Agent",
              icon: <Trash2 className="h-3.5 w-3.5" />,
              danger: true,
              onClick: () => setDeleteTarget(menuState.agent),
            },
          ]}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name ?? "Agent"}"?`}
        description="This permanently deletes the agent and its sandbox run history."
        confirmLabel="Delete Agent"
        onConfirm={() => {
          if (deleteTarget) confirmDeleteAgent(deleteTarget);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingSwitchId)}
        title="Discard unsaved changes?"
        description="You have unsaved edits on the current agent. Switching agents will discard those changes."
        confirmLabel="Discard & Switch"
        onConfirm={() => {
          if (pendingSwitchId) selectAgent(pendingSwitchId);
          setPendingSwitchId(null);
        }}
        onCancel={() => setPendingSwitchId(null)}
      />
      </div>
    </SpringFadeIn>
  );
}
