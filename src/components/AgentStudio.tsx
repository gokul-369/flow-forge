"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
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
import { ContextMenu } from "@/components/ui/ContextMenu";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { CodeBlock, FormattedOutput } from "@/components/ui/CodeBlock";
import { SpringFadeIn } from "@/components/ui/SpringMotion";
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
      if (res.ok) {
        const data = await res.json();
        setLiveModels(data.models ?? null);
      }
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
      if (res.ok) {
        const created: StudioAgent = await res.json();
        dispatch(upsertAgent(created));
        populateForm(created);
        setHistory([]);
      }
    } finally {
      setCreatingAgent(false);
    }
  }

  async function handleSaveAgent() {
    if (!selectedId) return;
    setSaving(true);
    setSaveNotice(null);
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
      if (res.ok) {
        const updated: StudioAgent = await res.json();
        dispatch(upsertAgent(updated));
        setSaveNotice("Saved");
        setTimeout(() => setSaveNotice(null), 2000);
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteAgent(agent: StudioAgent) {
    setDeletingId(agent.id);
    try {
      const res = await fetch(`/api/agents/${agent.id}`, { method: "DELETE" });
      if (res.ok) {
        const remaining = agents.filter((a) => a.id !== agent.id);
        dispatch(removeAgent(agent.id));
        if (selectedId === agent.id) {
          if (remaining[0]) {
            selectAgent(remaining[0].id);
          } else {
            setSelectedId(null);
          }
        }
      }
    } finally {
      setDeletingId(null);
    }
  }

  function toggleTool(toolId: string) {
    setSelectedToolIds((prev) =>
      prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [...prev, toolId]
    );
  }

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
  const filteredAgents = agents.filter(
    (a) =>
      a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.model.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SpringFadeIn className="mx-auto flex min-h-screen w-full max-w-7xl flex-1 flex-col gap-5 px-6 py-7">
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

      <div className="flex flex-1 flex-col gap-4 lg:flex-row lg:gap-0">
      {/* Left: Agent Roster Card */}
      <aside className="canvas-card w-full rounded-2xl p-4 lg:mr-4 lg:w-72 lg:shrink-0">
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

        <div className="space-y-2">
          {!initialized ? (
            <>
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </>
          ) : filteredAgents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E4E2DA] p-6 text-center text-xs text-zinc-400 dark:border-[#2C2C38]">
              No agents match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            filteredAgents.map((a) => {
              const isSelected = selectedId === a.id;
              const isDeleting = deletingId === a.id;

              return (
                <div
                  key={a.id}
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
                      onClick={() => selectAgent(a.id)}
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
            })
          )}
        </div>
      </aside>

      {/* Center: Liquid-Expanding Agent Crafter */}
      <section className="canvas-card min-w-0 flex-1 rounded-2xl p-6">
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
          <div className="flex h-full items-center justify-center text-sm text-zinc-400">
            Select or create an agent to start crafting.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4 dark:border-[#2C2C38]">
              <div>
                <h1 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                  Agent Configuration
                </h1>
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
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

            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Wrench className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Attached Tools ({selectedToolIds.length})</span>
                  <InfoTip text="Callable built-in utilities or HTTP webhooks the agent can autonomously invoke during execution." />
                </div>
                {selectedToolIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedToolIds([])}
                    className="text-[11px] font-medium text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    Clear all
                  </button>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {tools.map((t) => {
                  const active = selectedToolIds.includes(t.id);
                  const isHttp = t.type === "HTTP";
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
            </div>
          </div>
        )}
      </section>

      {/* Right: Liquid-Collapsing Live Test Sandbox */}
      <animated.section
        style={sandboxSpring}
        className="hidden overflow-hidden lg:block lg:shrink-0"
      >
        <div className="canvas-card flex h-full w-[400px] flex-col rounded-2xl p-5">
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

          {sandboxError && (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {sandboxError}
            </div>
          )}

          {streamToolCalls.length > 0 && (
            <div className="mt-4 space-y-2">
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
          )}

          <div className="mt-4 flex-1 overflow-y-auto rounded-xl border border-[#E4E2DA] bg-zinc-50 p-3.5 dark:border-[#2C2C38] dark:bg-[#14141A]">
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
      </animated.section>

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
        }}
        onCancel={() => setDeleteTarget(null)}
      />
      </div>
    </SpringFadeIn>
  );
}
