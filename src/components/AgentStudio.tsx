"use client";

import { useEffect, useState } from "react";
import {
  Copy,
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
} from "lucide-react";
import { consumeSseStream } from "@/lib/sse";
import { getModelsForProvider } from "@/lib/models";
import type { ToolCallRecord } from "@/lib/types";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomTextarea } from "@/components/ui/CustomTextarea";
import { CustomSelect, type SelectOption } from "@/components/ui/CustomSelect";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { CustomSlider } from "@/components/ui/CustomSlider";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { SpringFadeIn } from "@/components/ui/SpringMotion";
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
  const { agents, tools, integrations, initialized } = useAppSelector((s) => s.studio);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [integrationId, setIntegrationId] = useState<string>("");
  const [model, setModel] = useState("gemini-2.5-flash");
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

  // Context menu & Confirm dialog state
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

  useEffect(() => {
    if (initialized && agents.length > 0 && !selectedId) {
      selectAgent(agents[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialized]);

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
                model: defIntegration?.defaultModel ?? "gemini-2.5-flash",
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
    <SpringFadeIn className="flex min-h-screen w-full flex-1 flex-col lg:flex-row">
      {/* Left Sidebar: Rich Agent Roster */}
      <aside className="w-full border-b border-zinc-800/80 bg-[#0d0d13] p-4 lg:w-80 lg:border-r lg:border-b-0">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Agent Roster
            </h2>
            <p className="text-[11px] text-zinc-500">{agents.length} configured</p>
          </div>
          <button
            type="button"
            onClick={() => handleCreateAgent()}
            disabled={creatingAgent}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {creatingAgent ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>{creatingAgent ? "Creating..." : "New Agent"}</span>
          </button>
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
              <Skeleton className="h-20 w-full rounded-xl" />
            </>
          ) : filteredAgents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
              No agents match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            filteredAgents.map((a) => {
              const initials = a.name
                .split(" ")
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const isSelected = selectedId === a.id;
              const isDeleting = deletingId === a.id;

              return (
                <div
                  key={a.id}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setMenuState({ x: e.clientX, y: e.clientY, agent: a });
                  }}
                  className={`group relative rounded-xl border p-3 transition ${
                    isSelected
                      ? "border-indigo-500/50 bg-indigo-500/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
                      : "border-zinc-800/80 bg-[#121219] hover:border-zinc-700 hover:bg-[#16161f]"
                  } ${isDeleting ? "opacity-50" : ""}`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => selectAgent(a.id)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          isSelected
                            ? "bg-indigo-500 text-white"
                            : "border border-zinc-700 bg-zinc-800/80 text-zinc-300"
                        }`}
                      >
                        {initials || "AG"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-white">{a.name}</div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-400">
                          {a.description || "No description"}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                            <Cpu className="h-2.5 w-2.5 text-indigo-400" />
                            {a.model}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950/70 px-1.5 py-0.5 text-[10px] text-zinc-400">
                            <Wrench className="h-2.5 w-2.5 text-sky-400" />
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
                      className="rounded-md p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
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

      {/* Center: Agent Crafter */}
      <section className="flex-1 border-b border-zinc-800/80 p-6 lg:border-r lg:border-b-0">
        {!initialized ? (
          <div className="space-y-5">
            <Skeleton className="h-8 w-56" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
            <Skeleton className="h-48 rounded-xl" />
          </div>
        ) : !selectedId ? (
          <div className="flex h-full items-center justify-center text-sm text-zinc-500">
            Select or create an agent to start crafting.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-semibold text-white">Agent Configuration</h1>
                <p className="text-xs text-zinc-400">
                  Craft system instructions, select models, and attach callable tools.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {saveNotice && (
                  <span className="text-xs font-medium text-emerald-400">{saveNotice}</span>
                )}
                <button
                  type="button"
                  onClick={handleSaveAgent}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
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
                    className="rounded-xl border border-zinc-800 p-2 text-zinc-400 hover:border-red-500/40 hover:text-red-400 disabled:opacity-50"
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

            <div className="grid gap-4 sm:grid-cols-2">
              <CustomInput label="Name" value={name} onChange={setName} />
              <CustomInput
                label="Description"
                value={description}
                onChange={setDescription}
                placeholder="Role summary"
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
                value={temperature}
                onChange={setTemperature}
                min={0}
                max={2}
                step={0.1}
              />
              <CustomSlider
                label="Max Tokens"
                value={maxTokens}
                onChange={setMaxTokens}
                min={256}
                max={8192}
                step={256}
              />
            </div>

            <CustomTextarea
              label="System Prompt"
              rows={8}
              value={systemPrompt}
              onChange={setSystemPrompt}
              mono
              placeholder="Define the agent's persona, constraints, and output format..."
            />

            <div>
              <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <Wrench className="h-3.5 w-3.5 text-sky-400" />
                <span>Attached Tools ({selectedToolIds.length})</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {tools.map((t) => {
                  const active = selectedToolIds.includes(t.id);
                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl border p-3 transition ${
                        active
                          ? "border-sky-500/40 bg-sky-500/10"
                          : "border-zinc-800 bg-[#121219] hover:border-zinc-700"
                      }`}
                    >
                      <CustomCheckbox
                        checked={active}
                        onChange={() => toggleTool(t.id)}
                        label={t.name}
                        description={t.description}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Right: Live Test Sandbox */}
      <section className="flex w-full flex-col bg-[#0d0d13] p-6 lg:w-[440px]">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Live Test Sandbox</h2>
          </div>
          {runMeta && (
            <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[11px] text-zinc-300">
              {runMeta.durationMs}ms · ~{runMeta.tokensUsed} tok
            </span>
          )}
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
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
          <div className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
            {sandboxError}
          </div>
        )}

        {streamToolCalls.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Tool Calls
            </div>
            {streamToolCalls.map((tc) => (
              <div
                key={tc.id}
                className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between font-mono text-sky-300">
                  <span>{tc.name}</span>
                  <span className="text-[10px] text-zinc-400">{tc.durationMs}ms</span>
                </div>
                <pre className="mt-1 overflow-x-auto text-[11px] text-zinc-300">
                  {JSON.stringify(tc.result, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex-1 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
          {streamOutput ? (
            <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-100">
              {streamOutput}
            </pre>
          ) : (
            <p className="text-xs leading-relaxed text-zinc-500">
              Run output will stream here in real time. Edits in the configuration panel are
              tested immediately without needing to save first.
            </p>
          )}
        </div>

        <div className="mt-4 border-t border-zinc-800 pt-3">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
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
            <p className="text-[11px] text-zinc-500">No sandbox runs yet.</p>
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
                  className="flex w-full items-center justify-between rounded-lg border border-zinc-800/80 bg-[#121219] px-2.5 py-1.5 text-left text-xs hover:bg-zinc-900"
                >
                  <span className="truncate text-zinc-300">{h.input}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-zinc-500">
                    {h.durationMs ? `${h.durationMs}ms` : h.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {menuState && (
        <ContextMenu
          x={menuState.x}
          y={menuState.y}
          onClose={() => setMenuState(null)}
          items={[
            {
              label: "Duplicate Agent",
              icon: <Copy className="h-3.5 w-3.5 text-indigo-400" />,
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
        description="This permanently deletes the agent and its sandbox run history from PostgreSQL."
        confirmLabel="Delete Agent"
        onConfirm={() => {
          if (deleteTarget) confirmDeleteAgent(deleteTarget);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </SpringFadeIn>
  );
}
