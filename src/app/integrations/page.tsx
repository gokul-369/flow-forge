"use client";

import { useRef, useState } from "react";
import { animated, useTransition } from "@react-spring/web";
import {
  Check,
  KeyRound,
  Loader2,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomSelect, type SelectOption } from "@/components/ui/CustomSelect";
import { CustomTextarea } from "@/components/ui/CustomTextarea";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { InfiniteScrollList } from "@/components/ui/InfiniteScrollList";
import { SpringCollapse, SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { ProviderBrandIcon } from "@/components/icons/BrandIcons";
import { APP_CONNECTOR_TILES, findConnectorByToolName } from "@/lib/connectors";
import { getModelsForProvider } from "@/lib/models";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  addIntegration,
  addTool,
  removeIntegration,
  removeTool,
  setDefaultIntegration,
  upsertTool,
  type StudioIntegration,
  type StudioTool,
} from "@/store/studioSlice";

const PROVIDER_TILES = [
  {
    label: "Google Gemini",
    subtitle: "Multimodal & fast",
    name: "Google Gemini",
    provider: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-3.5-flash-lite",
  },
  {
    label: "OpenAI",
    subtitle: "Cloud API models",
    name: "OpenAI",
    provider: "openai-compatible",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
  },
  {
    label: "Anthropic",
    subtitle: "Reasoning & coding",
    name: "Anthropic Claude",
    provider: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-3-5-sonnet-latest",
  },
  {
    label: "Groq",
    subtitle: "Ultra-fast LPU",
    name: "Groq Fast",
    provider: "openai-compatible",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
  },
  {
    label: "xAI Grok",
    subtitle: "xAI API models",
    name: "xAI Grok",
    provider: "openai-compatible",
    baseUrl: "https://api.x.ai/v1",
    defaultModel: "grok-3-mini",
  },
  {
    label: "OpenRouter",
    subtitle: "Multi-provider hub",
    name: "OpenRouter",
    provider: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "google/gemini-2.5-flash",
  },
  {
    label: "Ollama",
    subtitle: "Local models",
    name: "Ollama Local",
    provider: "openai-compatible",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "llama3.2",
  },
  {
    label: "DeepSeek",
    subtitle: "Open-weight reasoning",
    name: "DeepSeek",
    provider: "openai-compatible",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
  },
];

export default function IntegrationsPage() {
  const dispatch = useAppDispatch();
  const { integrations, tools, initialized } = useAppSelector((s) => s.studio);
  const [activeTab, setActiveTab] = useState<"providers" | "tools" | "mcp">("providers");
  const toolFormRef = useRef<HTMLFormElement>(null);

  // Integration form
  const [name, setName] = useState("Google Gemini");
  const [provider, setProvider] = useState("gemini");
  const [baseUrl, setBaseUrl] = useState("https://generativelanguage.googleapis.com/v1beta");
  const [apiKey, setApiKey] = useState("");
  const [defaultModel, setDefaultModel] = useState("gemini-3.5-flash-lite");
  const [isDefault, setIsDefault] = useState(true);

  const [liveModels, setLiveModels] = useState<SelectOption[] | null>(null);
  const [modelSource, setModelSource] = useState<"curated" | "live">("curated");
  const [fetchingModels, setFetchingModels] = useState(false);

  const [addingIntegration, setAddingIntegration] = useState(false);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);
  const [deletingIntegrationId, setDeletingIntegrationId] = useState<string | null>(null);
  const [addingTool, setAddingTool] = useState(false);
  const [deletingToolId, setDeletingToolId] = useState<string | null>(null);

  // Tool form
  const [editingToolId, setEditingToolId] = useState<string | null>(null);
  const [toolType, setToolType] = useState<"HTTP_WEBHOOK" | "MCP_SERVER">("HTTP_WEBHOOK");
  const [mcpToolName, setMcpToolName] = useState("");
  const [discoveringMcp, setDiscoveringMcp] = useState(false);
  const [discoveredMcpTools, setDiscoveredMcpTools] = useState<
    { name: string; description?: string; inputSchema?: Record<string, unknown> }[]
  >([]);
  const [toolSearch, setToolSearch] = useState("");
  const [toolSavedNotice, setToolSavedNotice] = useState<string | null>(null);
  const [toolName, setToolName] = useState("");
  const [toolDesc, setToolDesc] = useState("");
  const [toolUrl, setToolUrl] = useState("");
  const [toolMethod, setToolMethod] = useState("POST");
  const [toolAuthHeader, setToolAuthHeader] = useState("");
  const [toolCustomHeaders, setToolCustomHeaders] = useState<Array<{ key: string; value: string }>>([]);
  const [selectedConnectorLabel, setSelectedConnectorLabel] = useState<string | null>(null);
  const [toolParams, setToolParams] = useState(
    '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "Input query" }\n  },\n  "required": ["query"]\n}'
  );
  const [error, setError] = useState<string | null>(null);
  const [integrationSavedNotice, setIntegrationSavedNotice] = useState<string | null>(null);

  const [deleteIntegrationTarget, setDeleteIntegrationTarget] =
    useState<StudioIntegration | null>(null);
  const [deleteToolTarget, setDeleteToolTarget] = useState<StudioTool | null>(null);

  function applyPreset(preset: (typeof PROVIDER_TILES)[number]) {
    setName(preset.name);
    setProvider(preset.provider);
    setBaseUrl(preset.baseUrl);
    setDefaultModel(preset.defaultModel);
    setLiveModels(null);
    setModelSource("curated");
  }

  function applyConnectorAction(
    tile: (typeof APP_CONNECTOR_TILES)[number],
    action: (typeof APP_CONNECTOR_TILES)[number]["actions"][number]
  ) {
    setSelectedConnectorLabel(tile.label);
    setToolName(action.toolName);
    setToolDesc(action.toolDesc);
    setToolMethod(action.method);
    setToolUrl(action.url);
    setToolCustomHeaders(
      action.defaultHeaders ? action.defaultHeaders.map((h) => ({ ...h })) : []
    );
    setToolParams(action.params);
  }

  function applyConnectorTile(tile: (typeof APP_CONNECTOR_TILES)[number]) {
    applyConnectorAction(tile, tile.actions[0]);
  }

  async function handleFetchModelsFromKey() {
    setError(null);
    setFetchingModels(true);
    try {
      const res = await fetch("/api/integrations/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, baseUrl, apiKey }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Failed to fetch models from API key."
        );
        return;
      }
      const data = await res.json();
      setLiveModels(data.models ?? null);
      setModelSource(data.source ?? "curated");
      if (data.models?.[0]?.value) {
        setDefaultModel(data.models[0].value);
      }
    } catch {
      setError("Network error while fetching models.");
    } finally {
      setFetchingModels(false);
    }
  }

  async function handleAddIntegration(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAddingIntegration(true);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, provider, baseUrl, apiKey, defaultModel, isDefault }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Failed to add integration. Check all required fields."
        );
        return;
      }
      const created: StudioIntegration = await res.json();
      dispatch(addIntegration(created));
      setApiKey("");
      setIntegrationSavedNotice("Provider saved");
      setTimeout(() => setIntegrationSavedNotice(null), 2500);
    } catch {
      setError("Network error while saving provider.");
    } finally {
      setAddingIntegration(false);
    }
  }

  async function confirmDeleteIntegration(item: StudioIntegration) {
    setError(null);
    setDeletingIntegrationId(item.id);
    try {
      const res = await fetch(`/api/integrations/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          typeof data?.error === "string" ? data.error : "Failed to delete provider."
        );
        return;
      }
      dispatch(removeIntegration(item.id));
    } catch {
      setError("Network error while deleting provider.");
    } finally {
      setDeletingIntegrationId(null);
    }
  }

  async function handleSetDefault(id: string) {
    setError(null);
    setSettingDefaultId(id);
    try {
      const res = await fetch(`/api/integrations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDefault: true }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          typeof data?.error === "string" ? data.error : "Failed to set default provider."
        );
        return;
      }
      dispatch(setDefaultIntegration(id));
    } catch {
      setError("Network error while updating default provider.");
    } finally {
      setSettingDefaultId(null);
    }
  }

  function resetToolForm(targetType?: "HTTP_WEBHOOK" | "MCP_SERVER") {
    setEditingToolId(null);
    setError(null);
    setToolType(targetType ?? (activeTab === "mcp" ? "MCP_SERVER" : "HTTP_WEBHOOK"));
    setMcpToolName("");
    setDiscoveredMcpTools([]);
    setToolName("");
    setToolDesc("");
    setToolMethod("POST");
    setToolUrl("");
    setToolAuthHeader("");
    setToolCustomHeaders([]);
    setSelectedConnectorLabel(null);
    setToolParams(
      '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "Input query" }\n  },\n  "required": ["query"]\n}'
    );
    requestAnimationFrame(() => {
      toolFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      const firstInput = toolFormRef.current?.querySelector("input");
      firstInput?.focus();
    });
  }

  function startEditTool(tool: StudioTool) {
    if (tool.type === "BUILTIN") return;
    const cfg = (tool.config ?? {}) as {
      url?: string;
      method?: string;
      toolName?: string;
      headers?: Record<string, string>;
    };
    setError(null);
    setEditingToolId(tool.id);
    setToolType(tool.type === "MCP_SERVER" ? "MCP_SERVER" : "HTTP_WEBHOOK");
    setMcpToolName(cfg.toolName ?? tool.name);
    setDiscoveredMcpTools([]);
    setToolName(tool.name);
    setToolDesc(tool.description);
    setToolMethod((cfg.method ?? "POST").toUpperCase());
    setToolUrl(cfg.url ?? "");
    setToolAuthHeader(cfg.headers?.Authorization ?? cfg.headers?.authorization ?? "");
    setToolCustomHeaders(
      Object.entries(cfg.headers ?? {})
        .filter(([k]) => k.toLowerCase() !== "authorization")
        .map(([key, value]) => ({ key, value: String(value ?? "") }))
    );
    setToolParams(JSON.stringify(tool.parameters ?? { type: "object", properties: {} }, null, 2));
  }

  async function handleDiscoverMcpTools() {
    if (!toolUrl.trim()) {
      setError("Enter the MCP Server URL first.");
      return;
    }
    setError(null);
    setDiscoveringMcp(true);
    try {
      const res = await fetch("/api/tools/mcp-discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: toolUrl.trim(), authHeader: toolAuthHeader.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.error === "string" ? data.error : "Failed to fetch MCP tools.");
        return;
      }
      const list = Array.isArray(data.tools) ? data.tools : [];
      setDiscoveredMcpTools(list);
      if (list.length === 0) {
        setError("Connected to MCP server, but tools/list returned 0 tools.");
      }
    } catch {
      setError("Network error while connecting to MCP server.");
    } finally {
      setDiscoveringMcp(false);
    }
  }

  async function handleAddTool(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    let parsedParams: Record<string, unknown> = {};
    try {
      parsedParams = JSON.parse(toolParams);
    } catch {
      setError("Tool parameters must be valid JSON Schema.");
      return;
    }

    setAddingTool(true);
    try {
      const nextHeaders: Record<string, string> = {};
      const rawAuth = toolAuthHeader.trim();
      if (rawAuth) {
        nextHeaders.Authorization = rawAuth.includes(" ") ? rawAuth : `Bearer ${rawAuth}`;
      }
      for (const row of toolCustomHeaders) {
        const k = row.key.trim();
        const v = row.value.trim();
        if (k && v && k.toLowerCase() !== "authorization") {
          nextHeaders[k] = v;
        }
      }

      const payload = {
        name: toolName.trim(),
        description: toolDesc.trim(),
        parameters: parsedParams,
        config:
          toolType === "MCP_SERVER"
            ? {
                url: toolUrl.trim(),
                toolName: (mcpToolName || toolName).trim(),
                ...(Object.keys(nextHeaders).length > 0 ? { headers: nextHeaders } : {}),
              }
            : {
                url: toolUrl.trim(),
                method: toolMethod,
                ...(Object.keys(nextHeaders).length > 0 ? { headers: nextHeaders } : {}),
              },
      };

      if (editingToolId) {
        const res = await fetch(`/api/tools/${editingToolId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          setError("Failed to update tool. Check name and URL.");
          return;
        }
        const updated: StudioTool = await res.json();
        dispatch(upsertTool(updated));
        setToolSavedNotice("Saved");
        setTimeout(() => setToolSavedNotice(null), 2000);
      } else {
        const res = await fetch("/api/tools", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, type: toolType }),
        });

        if (!res.ok) {
          setError("Failed to create tool. Name must be alphanumeric/underscores.");
          return;
        }
        const created: StudioTool = await res.json();
        dispatch(addTool(created));
        resetToolForm();
      }
    } finally {
      setAddingTool(false);
    }
  }

  async function confirmDeleteTool(tool: StudioTool) {
    setError(null);
    setDeletingToolId(tool.id);
    try {
      const res = await fetch(`/api/tools/${tool.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          typeof data?.error === "string" ? data.error : "Failed to delete tool."
        );
        return;
      }
      dispatch(removeTool(tool.id));
    } catch {
      setError("Network error while deleting tool.");
    } finally {
      setDeletingToolId(null);
    }
  }

  const modelOptions = liveModels ?? getModelsForProvider(provider);

  const tabTransition = useTransition(activeTab, {
    exitBeforeEnter: true,
    from: {
      opacity: 0,
      x: activeTab === "tools" ? 28 : -28,
    },
    enter: { opacity: 1, x: 0 },
    leave: {
      opacity: 0,
      x: activeTab === "tools" ? -28 : 28,
    },
    config: { mass: 0.7, tension: 320, friction: 26 },
  });

  return (
    <SpringFadeIn className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-8">
      {/* Header + Sliding Spring Tabs */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Integrations &amp; Tools
          </h1>
          <p className="mt-1 text-[15px] text-zinc-500 dark:text-zinc-400">
            Manage LLM providers, webhook app connectors, and remote MCP servers separately.
          </p>
        </div>

        <SpringTabs
          activeId={activeTab}
          onChange={(id) => {
            const next = id as "providers" | "tools" | "mcp";
            setError(null);
            setActiveTab(next);
            if (next === "tools") {
              setEditingToolId(null);
              setToolType("HTTP_WEBHOOK");
            } else if (next === "mcp") {
              setEditingToolId(null);
              setToolType("MCP_SERVER");
            }
          }}
          tabs={[
            {
              id: "providers",
              label: "AI Providers",
              icon: <Plug className="h-3.5 w-3.5" />,
              badge: integrations.length,
            },
            {
              id: "tools",
              label: "Tools & Apps",
              icon: <Wrench className="h-3.5 w-3.5" />,
              badge: tools.filter((t) => t.type !== "MCP_SERVER").length,
            },
            {
              id: "mcp",
              label: "MCP Servers",
              icon: <Server className="h-3.5 w-3.5" />,
              badge: tools.filter((t) => t.type === "MCP_SERVER").length,
            },
          ]}
        />
      </div>

      <SpringCollapse open={Boolean(error)} unmountOnExit innerClassName="pb-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </div>
        )}
      </SpringCollapse>

      <div className="relative overflow-visible">
        {tabTransition((style, tab) => (
          <animated.div
            style={{
              opacity: style.opacity,
              transform: style.x.to((x) => `translateX(${x}px)`),
            }}
          >
            {tab === "providers" ? (
              <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Connected Providers
            </h2>
            <InfiniteScrollList
              items={integrations}
              keyExtractor={(item) => item.id}
              pageSize={12}
              loading={!initialized}
              skeletonCount={2}
              className="space-y-3"
              renderSkeleton={() => (
                <div className="canvas-card flex items-center justify-between rounded-2xl p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32 rounded" />
                      <Skeleton className="h-3 w-44 rounded" />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Skeleton className="h-7 w-7 rounded-lg" />
                    <Skeleton className="h-7 w-7 rounded-lg" />
                  </div>
                </div>
              )}
              emptyState={
                <div className="rounded-2xl border border-dashed border-[var(--card-border)] p-6 text-center text-xs text-zinc-400">
                  No providers connected yet.
                </div>
              }
              renderItem={(item) => (
                <div
                  className="canvas-card flex items-center justify-between rounded-2xl p-4 transition hover:border-indigo-400 dark:hover:border-indigo-500/60"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="canvas-subcard flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                      <ProviderBrandIcon
                        provider={item.provider}
                        name={item.name}
                        className="h-6 w-6"
                      />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-white">{item.name}</span>
                        {item.isDefault && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
                            Default
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        {item.provider === "gemini" ? (
                          <span className="text-zinc-700 dark:text-zinc-300">All Gemini models</span>
                        ) : (
                          <span className="font-mono text-zinc-700 dark:text-zinc-300">{item.defaultModel}</span>
                        )}
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <KeyRound className="h-3 w-3 text-zinc-400" />
                          {item.hasKey ? item.apiKeyMasked : "Simulator"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!item.isDefault && (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(item.id)}
                        disabled={settingDefaultId === item.id}
                        aria-label={`Set ${item.name} as default provider`}
                        className="rounded-lg border border-[var(--card-border)] px-2.5 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 disabled:opacity-50 dark:text-zinc-300 dark:hover:bg-[var(--card-subtle)]"
                        title="Set as default"
                      >
                        {settingDefaultId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteIntegrationTarget(item)}
                      disabled={deletingIntegrationId === item.id}
                      aria-label={`Delete ${item.name}`}
                      className="rounded-lg border border-[var(--card-border)] p-1.5 text-zinc-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                      title="Delete"
                    >
                      {deletingIntegrationId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            />
          </div>

          <form
            onSubmit={handleAddIntegration}
            className="canvas-card space-y-5 rounded-2xl p-6 lg:col-span-8"
          >
            <div className="border-b border-[var(--card-border)] pb-4">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Connect New Provider</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Select a provider tile, paste your API key, and fetch live models.
              </p>
            </div>

            <div data-tour="integrations-providers" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PROVIDER_TILES.map((p) => {
                const active = name === p.name && provider === p.provider;
                return (
                  <button
                    type="button"
                    key={p.label}
                    onClick={() => applyPreset(p)}
                    className={`flex flex-col items-start gap-2.5 rounded-xl border p-3.5 text-left transition-all ${
                      active
                        ? "border-indigo-600 bg-indigo-50/60 dark:border-indigo-500 dark:bg-indigo-500/10"
                        : "border-[var(--card-border)] bg-[var(--card-bg)] hover:border-indigo-400 dark:hover:border-indigo-500/60"
                    }`}
                  >
                    <span className="canvas-subcard flex h-9 w-9 items-center justify-center rounded-lg">
                      <ProviderBrandIcon
                        provider={p.provider}
                        name={p.name}
                        className="h-5 w-5"
                      />
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-zinc-900 dark:text-white">{p.label}</div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{p.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <CustomInput
                label="Integration Name"
                required
                value={name}
                onChange={setName}
                placeholder="e.g. Google Gemini"
              />
              <CustomSelect
                label="Protocol"
                value={provider}
                onChange={(val) => {
                  setProvider(val);
                  setLiveModels(null);
                  setModelSource("curated");
                  const first = getModelsForProvider(val)[0];
                  if (first) setDefaultModel(first.value);
                }}
                options={[
                  { value: "gemini", label: "Google Gemini", sublabel: "Generative Language API" },
                  {
                    value: "openai-compatible",
                    label: "OpenAI-Compatible",
                    sublabel: "OpenAI, Groq, xAI Grok, DeepSeek, OpenRouter, Ollama",
                  },
                  { value: "anthropic", label: "Anthropic Claude", sublabel: "Messages API" },
                  { value: "mock", label: "Simulator (Mock)", sublabel: "No API key required" },
                ]}
              />
            </div>

            <CustomInput
              label="API Base URL"
              required
              value={baseUrl}
              onChange={setBaseUrl}
              placeholder="https://generativelanguage.googleapis.com/v1beta"
              mono
            />

            <div className="grid gap-3.5 sm:grid-cols-2">
              <CustomInput
                label="API Key"
                type="password"
                value={apiKey}
                onChange={setApiKey}
                placeholder="AIza... or sk-..."
                mono
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Model ({modelSource})
                  </span>
                  <button
                    type="button"
                    onClick={handleFetchModelsFromKey}
                    disabled={fetchingModels || !apiKey}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 hover:underline disabled:opacity-40 dark:text-indigo-400"
                  >
                    <RefreshCw className={`h-3 w-3 ${fetchingModels ? "animate-spin" : ""}`} />
                    {fetchingModels ? "Fetching..." : "Fetch from Key"}
                  </button>
                </div>
                <CustomSelect
                  value={defaultModel}
                  onChange={setDefaultModel}
                  options={modelOptions}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <CustomCheckbox
                checked={isDefault}
                onChange={setIsDefault}
                label="Set as default provider"
              />

              <div className="flex items-center gap-2.5">
                {integrationSavedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" />
                    {integrationSavedNotice}
                  </span>
                )}
                <button
                  type="submit"
                  disabled={addingIntegration}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {addingIntegration ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {addingIntegration ? "Saving..." : "Save Provider"}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {activeTab === "mcp"
                  ? `Connected MCP Tools (${tools.filter((t) => t.type === "MCP_SERVER").length})`
                  : `Your Tools & Apps (${tools.filter((t) => t.type !== "MCP_SERVER").length})`}
              </h2>
              <button
                type="button"
                onClick={() => resetToolForm(activeTab === "mcp" ? "MCP_SERVER" : "HTTP_WEBHOOK")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-indigo-700"
              >
                <Plus className="h-3 w-3" />
                {activeTab === "mcp" ? "New MCP" : "New Tool"}
              </button>
            </div>
            <div className="relative">
              <CustomInput
                value={toolSearch}
                onChange={setToolSearch}
                placeholder="Filter tools by name..."
                icon={<Search className="h-3.5 w-3.5" />}
              />
              {toolSearch && (
                <button
                  type="button"
                  onClick={() => setToolSearch("")}
                  aria-label="Clear tool search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <InfiniteScrollList
              items={tools.filter(
                (t) =>
                  (activeTab === "mcp" ? t.type === "MCP_SERVER" : t.type !== "MCP_SERVER") &&
                  (t.name.toLowerCase().includes(toolSearch.trim().toLowerCase()) ||
                    t.description.toLowerCase().includes(toolSearch.trim().toLowerCase()))
              )}
              keyExtractor={(t) => t.id}
              pageSize={12}
              loading={!initialized}
              skeletonCount={2}
              className="space-y-3"
              renderSkeleton={() => (
                <div className="canvas-card flex items-center justify-between rounded-2xl p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32 rounded" />
                      <Skeleton className="h-3 w-44 rounded" />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Skeleton className="h-7 w-7 rounded-lg" />
                    <Skeleton className="h-7 w-7 rounded-lg" />
                  </div>
                </div>
              )}
              emptyState={
                <div className="rounded-2xl border border-dashed border-[var(--card-border)] p-6 text-center text-xs text-zinc-400">
                  No tools match your search.
                </div>
              }
              renderItem={(t) => {
                const connector = findConnectorByToolName(t.name);
                const isEditing = editingToolId === t.id;
                const cfg = (t.config ?? {}) as { headers?: Record<string, string> };
                const hasToken = Boolean(cfg.headers?.Authorization || cfg.headers?.authorization);
                return (
                  <div
                    role={t.type !== "BUILTIN" ? "button" : undefined}
                    tabIndex={t.type !== "BUILTIN" ? 0 : undefined}
                    onClick={() => startEditTool(t)}
                    onKeyDown={(e) => {
                      if (t.type !== "BUILTIN" && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        startEditTool(t);
                      }
                    }}
                    className={`canvas-card flex items-center justify-between rounded-2xl p-4 transition ${
                      t.type !== "BUILTIN" ? "cursor-pointer hover:border-indigo-400" : ""
                    } ${
                      isEditing
                        ? "border-indigo-600 ring-2 ring-indigo-600/15 dark:border-indigo-500"
                        : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="canvas-subcard flex h-10 w-10 shrink-0 items-center justify-center rounded-xl p-2 text-sky-700 dark:text-sky-400">
                        {connector ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={connector.iconUrl}
                            alt={connector.label}
                            className={`h-full w-full object-contain ${
                              connector.invertOnDark ? "dark:invert" : ""
                            }`}
                          />
                        ) : (
                          <Wrench className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <code className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                            {t.name}
                          </code>
                          <span className="canvas-subcard rounded-full px-2 py-0.5 text-[10px] text-zinc-600 dark:text-zinc-300">
                            {t.type === "BUILTIN" ? "Built-in" : t.type === "MCP_SERVER" ? "MCP" : "HTTP"}
                          </span>
                          {t.type !== "BUILTIN" && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                hasToken
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                  : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                              }`}
                            >
                              {hasToken ? "Auth Set" : "No Auth"}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {t.description}
                        </p>
                      </div>
                    </div>
                    {t.type !== "BUILTIN" && (
                      <div className="ml-2 flex shrink-0 items-center gap-1">
                        <span
                          title="Click to edit"
                          className="rounded-lg p-1.5 text-zinc-400 hover:text-indigo-600"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete tool ${t.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteToolTarget(t);
                          }}
                          disabled={deletingToolId === t.id}
                          className="rounded-lg border border-[var(--card-border)] p-1.5 text-zinc-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                        >
                          {deletingToolId === t.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              }}
            />
          </div>

          <form
            ref={toolFormRef}
            onSubmit={handleAddTool}
            className="canvas-card space-y-4 rounded-2xl p-6 lg:col-span-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--card-border)] pb-4">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                  {editingToolId
                    ? `Edit ${toolType === "MCP_SERVER" ? "MCP Tool" : "Tool"} · ${toolName}`
                    : activeTab === "mcp"
                      ? "Connect Remote MCP Server"
                      : "Create App Connector or Custom Tool"}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {editingToolId
                    ? "Update URL, Authorization Bearer token, or JSON parameters below."
                    : "Click an existing tool on the left to edit it, or pick a preset below to create a new one."}
                </p>
              </div>
              {editingToolId && (
                <button
                  type="button"
                  onClick={() => resetToolForm()}
                  className="canvas-subcard cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-indigo-400 dark:text-zinc-200"
                >
                  + Create New Instead
                </button>
              )}
            </div>

            <SpringCollapse open={!editingToolId}>
              {toolType === "HTTP_WEBHOOK" && (
              <div className="space-y-4">
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      1. Choose App
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedConnectorLabel(null);
                        setToolName("");
                        setToolDesc("");
                        setToolMethod("POST");
                        setToolUrl("");
                        setToolAuthHeader("");
                        setToolCustomHeaders([]);
                        setToolParams(
                          '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "Input query" }\n  },\n  "required": ["query"]\n}'
                        );
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border border-dashed px-2.5 py-1 text-[11px] font-medium transition-all ${
                        !selectedConnectorLabel && toolName === ""
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300"
                          : "border-[var(--card-border)] bg-[var(--card-bg)] text-zinc-600 hover:border-indigo-400 hover:text-indigo-600 dark:text-zinc-400 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
                      }`}
                    >
                      <Plus className="h-3 w-3" />
                      Blank Custom Tool
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {APP_CONNECTOR_TILES.map((tile) => {
                const active = selectedConnectorLabel === tile.label;
                const configuredCount = tools.filter((t) =>
                  tile.actions.some((a) => a.toolName === t.name)
                ).length;
                const isConfigured = configuredCount > 0;
                return (
                  <button
                    type="button"
                    key={tile.label}
                    onClick={() => applyConnectorTile(tile)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                      active
                        ? "border-indigo-600 bg-indigo-50/60 opacity-100 dark:border-indigo-500 dark:bg-indigo-500/10"
                        : isConfigured
                          ? "border-[var(--card-border)] bg-[var(--card-bg)] opacity-100 hover:border-indigo-400 dark:hover:border-indigo-500/60"
                          : "border-[var(--card-border)] bg-[var(--card-bg)]/60 opacity-70 hover:border-indigo-400 hover:opacity-100 dark:hover:border-indigo-500/60"
                    }`}
                  >
                    <span className="canvas-subcard flex h-8 w-8 shrink-0 items-center justify-center rounded-lg p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tile.iconUrl}
                        alt={tile.label}
                        className={`h-full w-full object-contain ${
                          tile.invertOnDark ? "dark:invert" : ""
                        }`}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                          {tile.label}
                        </span>
                        {isConfigured && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                            title={`${configuredCount} saved`}
                          />
                        )}
                      </div>
                      <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                        {isConfigured
                          ? `${configuredCount} saved`
                          : tile.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
                  </div>
                </div>
                {(() => {
                  const activeTile = APP_CONNECTOR_TILES.find(
                    (t) => t.label === selectedConnectorLabel
                  );
                  if (!activeTile) return null;
                  const isCustomAction = !activeTile.actions.some(
                    (a) => a.toolName === toolName
                  );
                  return (
                    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-subtle)]/70 p-3.5 dark:bg-[var(--card-bg)]/70">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          2. Choose Action · {activeTile.label}
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          Pre-fills URL, headers &amp; schema
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {activeTile.actions.map((action) => {
                          const isSelected = toolName === action.toolName;
                          return (
                            <button
                              key={action.toolName}
                              type="button"
                              onClick={() => applyConnectorAction(activeTile, action)}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all ${
                                isSelected
                                  ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300"
                                  : "border-[var(--card-border)] bg-[var(--card-bg)] text-zinc-700 hover:border-indigo-400 dark:text-zinc-300 dark:hover:border-indigo-500/60"
                              }`}
                            >
                              <span
                                className={`rounded px-1 py-0.5 font-mono text-[9px] font-semibold ${
                                  action.method === "GET"
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                    : "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                                }`}
                              >
                                {action.method}
                              </span>
                              {action.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setToolName("");
                            setToolDesc("");
                            setToolMethod("POST");
                            setToolParams(
                              '{\n  "type": "object",\n  "properties": {}\n}'
                            );
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border border-dashed px-2.5 py-1.5 text-xs font-medium transition-all ${
                            isCustomAction
                              ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300"
                              : "border-[var(--card-border)] bg-[var(--card-bg)] text-zinc-600 hover:border-indigo-400 hover:text-indigo-600 dark:text-zinc-400 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
                          }`}
                        >
                          <Plus className="h-3 w-3" />
                          Custom Action
                        </button>
                      </div>
                    </div>
                  );
                })()}
                <div className="border-t border-[var(--card-border)]/70 pt-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    3. Configure Endpoint &amp; Auth
                  </span>
                </div>
              </div>
              )}
            </SpringCollapse>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <CustomInput
                label={toolType === "MCP_SERVER" ? "1. MCP Server Endpoint URL" : "Webhook / API URL"}
                required
                value={toolUrl}
                onChange={setToolUrl}
                placeholder={
                  toolType === "MCP_SERVER"
                    ? "https://mcp.example.com/mcp"
                    : "https://hooks.slack.com/services/..."
                }
                mono
              />
              <CustomInput
                label={toolType === "MCP_SERVER" ? "2. Bearer Token (Optional)" : "Bearer Token (Optional)"}
                info="Paste your API token (e.g. github_pat_... or ghp_...). 'Bearer ' is added automatically if you omit it. Leave blank for public endpoints."
                type="password"
                value={toolAuthHeader}
                onChange={setToolAuthHeader}
                placeholder="Paste token (e.g. github_pat_...)"
                mono
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Custom Headers (Optional)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setToolCustomHeaders((prev) => [...prev, { key: "", value: "" }])
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-400 hover:text-indigo-600 dark:text-zinc-300 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
                >
                  <Plus className="h-3 w-3" />
                  Add Header
                </button>
              </div>
              {toolCustomHeaders.length > 0 && (
                <div className="space-y-2">
                  {toolCustomHeaders.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                      <CustomInput
                        value={row.key}
                        onChange={(val) =>
                          setToolCustomHeaders((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, key: val } : item))
                          )
                        }
                        placeholder="Header name (e.g. Notion-Version)"
                        mono
                      />
                      <CustomInput
                        value={row.value}
                        onChange={(val) =>
                          setToolCustomHeaders((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, value: val } : item))
                          )
                        }
                        placeholder="Value (e.g. 2022-06-28)"
                        mono
                      />
                      <button
                        type="button"
                        aria-label="Remove header"
                        onClick={() =>
                          setToolCustomHeaders((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="mb-0.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--card-border)] text-zinc-400 hover:border-rose-400 hover:text-rose-500 dark:hover:border-rose-500/60 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {toolType === "MCP_SERVER" && !editingToolId && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                    3. Discover tools from this MCP server
                  </span>
                  <button
                    type="button"
                    onClick={handleDiscoverMcpTools}
                    disabled={discoveringMcp}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {discoveringMcp && <Loader2 className="h-3 w-3 animate-spin" />}
                    <span>{discoveringMcp ? "Fetching…" : "Discover MCP Tools"}</span>
                  </button>
                </div>
                {discoveredMcpTools.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {discoveredMcpTools.map((mt) => (
                      <button
                        key={mt.name}
                        type="button"
                        onClick={() => {
                          const safeName = mt.name.replace(/[^a-zA-Z0-9_]/g, "_");
                          setToolName(safeName);
                          setMcpToolName(mt.name);
                          setToolDesc(mt.description || `Calls MCP tool ${mt.name}`);
                          if (mt.inputSchema) {
                            setToolParams(JSON.stringify(mt.inputSchema, null, 2));
                          }
                        }}
                        className="cursor-pointer rounded-lg border border-indigo-300 bg-[var(--card-bg)] px-2.5 py-1 font-mono text-[11px] text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/40 dark:text-indigo-300"
                      >
                        {mt.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-3.5 sm:grid-cols-2">
              <CustomInput
                label="Tool Name"
                required
                value={toolName}
                onChange={setToolName}
                placeholder={toolType === "MCP_SERVER" ? "search_issues" : "send_slack_message"}
                mono
              />
              {toolType === "MCP_SERVER" ? (
                <CustomInput
                  label="MCP Remote Tool Name"
                  value={mcpToolName}
                  onChange={setMcpToolName}
                  placeholder="Defaults to Tool Name"
                  mono
                />
              ) : (
                <CustomSelect
                  label="HTTP Method"
                  value={toolMethod}
                  onChange={setToolMethod}
                  options={[
                    { value: "POST", label: "POST" },
                    { value: "GET", label: "GET" },
                  ]}
                />
              )}
            </div>
            <CustomInput
              label="Description"
              required
              value={toolDesc}
              onChange={setToolDesc}
              placeholder="What this tool does (shown to the LLM)"
            />
            <CustomTextarea
              label="Input Parameters (JSON Schema)"
              info="Describes what inputs the AI agent should fill in when calling this tool (for example, 'text' for Slack or 'title' for GitHub). Clicking any preset tile above fills this automatically."
              rows={5}
              value={toolParams}
              onChange={setToolParams}
              mono
            />
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={addingTool}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {addingTool ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editingToolId ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {addingTool
                  ? editingToolId
                    ? "Saving..."
                    : "Registering..."
                  : editingToolId
                  ? "Save Tool Changes"
                  : "Register Tool"}
              </button>
              {toolSavedNotice && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {toolSavedNotice}
                </span>
              )}
            </div>
          </form>
        </div>
            )}
          </animated.div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteIntegrationTarget)}
        title={`Delete provider "${deleteIntegrationTarget?.name ?? ""}"?`}
        description="Agents linked to this provider will fall back to environment defaults."
        confirmLabel="Delete Provider"
        onConfirm={() => {
          if (deleteIntegrationTarget) confirmDeleteIntegration(deleteIntegrationTarget);
        }}
        onCancel={() => setDeleteIntegrationTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteToolTarget)}
        title={`Delete tool "${deleteToolTarget?.name ?? ""}"?`}
        description="Agents using this tool will no longer be able to invoke it."
        confirmLabel="Delete Tool"
        onConfirm={() => {
          if (deleteToolTarget) confirmDeleteTool(deleteToolTarget);
        }}
        onCancel={() => setDeleteToolTarget(null)}
      />
    </SpringFadeIn>
  );
}
