"use client";

import { useState } from "react";
import {
  Check,
  KeyRound,
  Loader2,
  Plug,
  Plus,
  RefreshCw,
  Trash2,
  Wrench,
} from "lucide-react";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomSelect, type SelectOption } from "@/components/ui/CustomSelect";
import { CustomTextarea } from "@/components/ui/CustomTextarea";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { SpringFadeIn, SpringTabs } from "@/components/ui/SpringMotion";
import { ProviderBrandIcon } from "@/components/icons/BrandIcons";
import { getModelsForProvider } from "@/lib/models";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  addIntegration,
  addTool,
  removeIntegration,
  removeTool,
  setDefaultIntegration,
  type StudioIntegration,
  type StudioTool,
} from "@/store/studioSlice";

const PROVIDER_TILES = [
  {
    label: "Google Gemini",
    subtitle: "2.5 Flash & Pro",
    name: "Google Gemini",
    provider: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.5-flash",
  },
  {
    label: "OpenAI",
    subtitle: "GPT-4o & o3",
    name: "OpenAI",
    provider: "openai-compatible",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
  },
  {
    label: "Anthropic",
    subtitle: "Claude 3.5 / 3.7",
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
    label: "OpenRouter",
    subtitle: "100+ Models",
    name: "OpenRouter",
    provider: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "google/gemini-2.5-flash",
  },
  {
    label: "Ollama",
    subtitle: "Local Models",
    name: "Ollama Local",
    provider: "openai-compatible",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "llama3.2",
  },
];

const APP_CONNECTOR_TILES = [
  {
    label: "Slack",
    subtitle: "Channel Alerts",
    iconUrl: "https://api.iconify.design/logos/slack-icon.svg",
    toolName: "send_slack_message",
    toolDesc: "Post a formatted message to a Slack channel via Incoming Webhook.",
    method: "POST",
    url: "https://hooks.slack.com/services/T000/B000/XXXX",
    params: '{\n  "type": "object",\n  "properties": {\n    "text": { "type": "string", "description": "Message text to post to Slack" }\n  },\n  "required": ["text"]\n}',
  },
  {
    label: "n8n",
    subtitle: "Trigger Workflow",
    iconUrl: "https://cdn.simpleicons.org/n8n/EA4B71",
    toolName: "trigger_n8n_workflow",
    toolDesc: "Trigger an n8n automation workflow via its Webhook node.",
    method: "POST",
    url: "https://your-n8n.app.n8n.cloud/webhook/flowforge",
    params: '{\n  "type": "object",\n  "properties": {\n    "event": { "type": "string", "description": "Event name" },\n    "payload": { "type": "string", "description": "JSON or text payload" }\n  },\n  "required": ["event", "payload"]\n}',
  },
  {
    label: "Discord",
    subtitle: "Bot Webhook",
    iconUrl: "https://cdn.simpleicons.org/discord/5865F2",
    toolName: "send_discord_message",
    toolDesc: "Send a notification message to a Discord channel.",
    method: "POST",
    url: "https://discord.com/api/webhooks/ID/TOKEN",
    params: '{\n  "type": "object",\n  "properties": {\n    "content": { "type": "string", "description": "Discord message content" }\n  },\n  "required": ["content"]\n}',
  },
  {
    label: "GitHub",
    subtitle: "Issues & PRs",
    iconUrl: "https://cdn.simpleicons.org/github/18181B",
    toolName: "create_github_issue",
    toolDesc: "Create a new issue in a GitHub repository.",
    method: "POST",
    url: "https://api.github.com/repos/OWNER/REPO/issues",
    params: '{\n  "type": "object",\n  "properties": {\n    "title": { "type": "string", "description": "Issue title" },\n    "body": { "type": "string", "description": "Issue markdown body" }\n  },\n  "required": ["title"]\n}',
  },
  {
    label: "Notion",
    subtitle: "Pages & DBs",
    iconUrl: "https://cdn.simpleicons.org/notion/18181B",
    toolName: "create_notion_page",
    toolDesc: "Create a page or note inside a Notion database.",
    method: "POST",
    url: "https://api.notion.com/v1/pages",
    params: '{\n  "type": "object",\n  "properties": {\n    "title": { "type": "string", "description": "Page title" },\n    "content": { "type": "string", "description": "Summary content" }\n  },\n  "required": ["title"]\n}',
  },
  {
    label: "Linear",
    subtitle: "Track Issues",
    iconUrl: "https://cdn.simpleicons.org/linear/5E6AD2",
    toolName: "create_linear_issue",
    toolDesc: "Create a tracked issue in Linear.",
    method: "POST",
    url: "https://api.linear.app/graphql",
    params: '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "GraphQL mutation payload" }\n  },\n  "required": ["query"]\n}',
  },
];

export default function IntegrationsPage() {
  const dispatch = useAppDispatch();
  const { integrations, tools, initialized } = useAppSelector((s) => s.studio);
  const [activeTab, setActiveTab] = useState<"providers" | "tools">("providers");

  // Integration form
  const [name, setName] = useState("Google Gemini");
  const [provider, setProvider] = useState("gemini");
  const [baseUrl, setBaseUrl] = useState("https://generativelanguage.googleapis.com/v1beta");
  const [apiKey, setApiKey] = useState("");
  const [defaultModel, setDefaultModel] = useState("gemini-2.5-flash");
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
  const [toolName, setToolName] = useState("");
  const [toolDesc, setToolDesc] = useState("");
  const [toolUrl, setToolUrl] = useState("");
  const [toolMethod, setToolMethod] = useState("POST");
  const [toolAuthHeader, setToolAuthHeader] = useState("");
  const [toolParams, setToolParams] = useState(
    '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "Input query" }\n  },\n  "required": ["query"]\n}'
  );
  const [error, setError] = useState<string | null>(null);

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

  function applyConnectorTile(tile: (typeof APP_CONNECTOR_TILES)[number]) {
    setToolName(tile.toolName);
    setToolDesc(tile.toolDesc);
    setToolMethod(tile.method);
    setToolUrl(tile.url);
    setToolParams(tile.params);
  }

  async function handleFetchModelsFromKey() {
    setFetchingModels(true);
    try {
      const res = await fetch("/api/integrations/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, baseUrl, apiKey }),
      });
      if (res.ok) {
        const data = await res.json();
        setLiveModels(data.models ?? null);
        setModelSource(data.source ?? "curated");
        if (data.models?.[0]?.value) {
          setDefaultModel(data.models[0].value);
        }
      }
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
        setError("Failed to add integration. Check all required fields.");
        return;
      }
      const created: StudioIntegration = await res.json();
      dispatch(addIntegration(created));
      setApiKey("");
    } finally {
      setAddingIntegration(false);
    }
  }

  async function confirmDeleteIntegration(item: StudioIntegration) {
    setDeletingIntegrationId(item.id);
    try {
      const res = await fetch(`/api/integrations/${item.id}`, { method: "DELETE" });
      if (res.ok) dispatch(removeIntegration(item.id));
    } finally {
      setDeletingIntegrationId(null);
    }
  }

  async function handleSetDefault(id: string) {
    setSettingDefaultId(id);
    try {
      const res = await fetch(`/api/integrations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDefault: true }),
      });
      if (res.ok) dispatch(setDefaultIntegration(id));
    } finally {
      setSettingDefaultId(null);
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
      const res = await fetch("/api/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: toolName.trim(),
          description: toolDesc.trim(),
          type: "HTTP_WEBHOOK",
          parameters: parsedParams,
          config: {
            url: toolUrl.trim(),
            method: toolMethod,
            ...(toolAuthHeader.trim()
              ? { headers: { Authorization: toolAuthHeader.trim() } }
              : {}),
          },
        }),
      });

      if (!res.ok) {
        setError("Failed to create tool. Name must be alphanumeric/underscores.");
        return;
      }
      const created: StudioTool = await res.json();
      dispatch(addTool(created));
      setToolName("");
      setToolDesc("");
      setToolUrl("");
    } finally {
      setAddingTool(false);
    }
  }

  async function confirmDeleteTool(tool: StudioTool) {
    setDeletingToolId(tool.id);
    try {
      const res = await fetch(`/api/tools/${tool.id}`, { method: "DELETE" });
      if (res.ok) dispatch(removeTool(tool.id));
    } finally {
      setDeletingToolId(null);
    }
  }

  const modelOptions = liveModels ?? getModelsForProvider(provider);

  return (
    <SpringFadeIn className="mx-auto w-full max-w-6xl px-6 py-8">
      {/* Header + Sliding Spring Tabs */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            AI Integrations &amp; Tools
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Connect model providers with your API keys and manage n8n-style app connectors.
          </p>
        </div>

        <SpringTabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as "providers" | "tools")}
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
              badge: tools.length,
            },
          ]}
        />
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {activeTab === "providers" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Connected Providers
            </h2>
            {!initialized ? (
              <>
                <Skeleton className="h-20 w-full rounded-2xl" />
                <Skeleton className="h-20 w-full rounded-2xl" />
              </>
            ) : (
              integrations.map((item) => (
                <div
                  key={item.id}
                  className="canvas-card flex items-center justify-between rounded-2xl p-4 transition hover:border-zinc-400"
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
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Default
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-mono text-zinc-700 dark:text-zinc-300">{item.defaultModel}</span>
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
                        className="rounded-lg border border-[#E4E2DA] px-2.5 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 disabled:opacity-50 dark:border-[#2C2C38] dark:text-zinc-300 dark:hover:bg-[#22222C]"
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
                      className="rounded-lg border border-[#E4E2DA] p-1.5 text-zinc-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-[#2C2C38] dark:hover:bg-red-950/30 dark:hover:text-red-400"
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
              ))
            )}
          </div>

          <form
            onSubmit={handleAddIntegration}
            className="canvas-card space-y-5 rounded-2xl p-6 lg:col-span-7"
          >
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Connect New Provider</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Select a provider tile, paste your API key, and fetch live models.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
                        : "border-[#E4E2DA] bg-white hover:border-zinc-400 dark:border-[#2C2C38] dark:bg-[#14141A]"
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
                    sublabel: "OpenAI, Groq, OpenRouter, Ollama",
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
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 hover:underline disabled:opacity-40"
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
          </form>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Available Tools
            </h2>
            {!initialized ? (
              <>
                <Skeleton className="h-20 w-full rounded-2xl" />
                <Skeleton className="h-20 w-full rounded-2xl" />
              </>
            ) : (
              tools.map((t) => (
                <div
                  key={t.id}
                  className="canvas-card flex items-center justify-between rounded-2xl p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700">
                      <Wrench className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <code className="text-sm font-semibold text-zinc-900 dark:text-white">{t.name}</code>
                        <span className="canvas-subcard rounded-full px-2 py-0.5 text-[10px] text-zinc-600 dark:text-zinc-300">
                          {t.type}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{t.description}</p>
                    </div>
                  </div>
                  {t.type !== "BUILTIN" && (
                    <button
                      type="button"
                      onClick={() => setDeleteToolTarget(t)}
                      disabled={deletingToolId === t.id}
                      className="rounded-lg border border-[#E4E2DA] p-1.5 text-zinc-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-[#2C2C38] dark:hover:bg-red-950/30 dark:hover:text-red-400"
                    >
                      {deletingToolId === t.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddTool}
            className="canvas-card space-y-4 rounded-2xl p-6 lg:col-span-7"
          >
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                App Connectors &amp; Webhook Tools
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Pick an n8n-style app connector tile or define any custom REST webhook callable
                by your agents.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {APP_CONNECTOR_TILES.map((tile) => {
                const active = toolName === tile.toolName;
                return (
                  <button
                    type="button"
                    key={tile.label}
                    onClick={() => applyConnectorTile(tile)}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                      active
                        ? "border-indigo-600 bg-indigo-50/60 dark:border-indigo-500 dark:bg-indigo-500/10"
                        : "border-[#E4E2DA] bg-white hover:border-zinc-400 dark:border-[#2C2C38] dark:bg-[#14141A]"
                    }`}
                  >
                    <span className="canvas-subcard flex h-8 w-8 shrink-0 items-center justify-center rounded-lg p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tile.iconUrl}
                        alt={tile.label}
                        className="h-full w-full object-contain"
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                        {tile.label}
                      </div>
                      <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">{tile.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <CustomInput
                label="Tool Name"
                required
                value={toolName}
                onChange={setToolName}
                placeholder="send_slack_message"
                mono
              />
              <CustomSelect
                label="HTTP Method"
                value={toolMethod}
                onChange={setToolMethod}
                options={[
                  { value: "POST", label: "POST" },
                  { value: "GET", label: "GET" },
                ]}
              />
            </div>
            <CustomInput
              label="Description"
              required
              value={toolDesc}
              onChange={setToolDesc}
              placeholder="What this tool does (shown to the LLM)"
            />
            <div className="grid gap-3.5 sm:grid-cols-2">
              <CustomInput
                label="Webhook / API URL"
                required
                value={toolUrl}
                onChange={setToolUrl}
                placeholder="https://hooks.slack.com/services/..."
                mono
              />
              <CustomInput
                label="Authorization Header (Optional)"
                type="password"
                value={toolAuthHeader}
                onChange={setToolAuthHeader}
                placeholder="Bearer ghp_... or token"
                mono
              />
            </div>
            <CustomTextarea
              label="JSON Schema Parameters"
              rows={5}
              value={toolParams}
              onChange={setToolParams}
              mono
            />
            <button
              type="submit"
              disabled={addingTool}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {addingTool ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {addingTool ? "Registering..." : "Register Tool"}
            </button>
          </form>
        </div>
      )}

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
