import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { FlowNodeData, FlowNodeType, ToolCallRecord } from "@/lib/types";

export type StudioUser = {
  email: string;
  name: string;
  avatarUrl?: string | null;
  authProvider?: "email" | "google" | "github" | string;
  isAdmin?: boolean;
  plan?: "free" | "pro" | "team" | string;
  planInterval?: "monthly" | "yearly" | string;
  subscriptionStatus?: string;
  paymentProvider?: string | null;
  planCurrentPeriodEnd?: string | null;
};

export type StudioTool = {
  id: string;
  name: string;
  description: string;
  type: string;
  parameters?: Record<string, unknown>;
  config?: Record<string, unknown>;
};

export type StudioIntegration = {
  id: string;
  name: string;
  provider: string;
  baseUrl: string;
  defaultModel: string;
  isDefault: boolean;
  hasKey: boolean;
  apiKeyMasked: string;
};

export type StudioSandboxRun = {
  id: string;
  input: string;
  output: string | null;
  toolCalls: ToolCallRecord[] | null;
  tokensUsed: number | null;
  durationMs: number | null;
  isSimulated?: boolean;
  status: string;
  createdAt: string;
};

export type StudioAgent = {
  id: string;
  name: string;
  description: string | null;
  integrationId: string | null;
  model: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  tools: Array<{ toolId: string; tool: StudioTool }>;
  sandboxRuns?: StudioSandboxRun[];
};

export type MarketplacePrerequisites = {
  models: string[];
  tools: Array<{ name: string; type: string }>;
  webhooks: string[];
};

export type MarketplaceTemplate = {
  id: string;
  name: string;
  description: string | null;
  templateCategory: string | null;
  templateSummary: string | null;
  prerequisites: MarketplacePrerequisites | null;
  cloneCount: number;
  publishedAt: string | null;
  nodeCount: number;
  nodeTypes: string[];
  author: {
    name: string;
    avatarUrl: string | null;
  };
};

export type StudioWorkflow = {
  id: string;
  name: string;
  description: string | null;
  apiToken?: string | null;
  isPublic?: boolean;
  templateCategory?: string | null;
  templateSummary?: string | null;
  prerequisites?: MarketplacePrerequisites | null;
  cloneCount?: number;
  publishedAt?: string | null;
  nodes: Array<{
    id: string;
    type: FlowNodeType;
    position: { x: number; y: number };
    data: FlowNodeData;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
    label?: string;
  }>;
};

export type StudioMetrics = {
  totalRuns: number;
  successRate: number;
  avgLatencyMs: number;
  totalTokens: number;
};

export type StudioWorkflowRun = {
  id: string;
  workflowId: string;
  status: string;
  input: unknown;
  output: unknown;
  error: string | null;
  totalTokens?: number | null;
  durationMs?: number | null;
  startedAt: string;
  completedAt: string | null;
  workflow?: { id: string; name: string };
  nodeLogs?: Array<{
    id: string;
    nodeId: string;
    nodeType: string;
    status: string;
    durationMs: number | null;
    tokensUsed: number | null;
    input?: unknown;
    output: unknown;
    error: string | null;
    toolCalls?: ToolCallRecord[] | null;
    isSimulated?: boolean;
  }>;
};

export type StudioAgentSandboxLog = {
  id: string;
  agentId: string;
  input: string;
  output: string | null;
  tokensUsed: number | null;
  durationMs: number | null;
  isSimulated?: boolean;
  status: string;
  createdAt: string;
  agent?: { id: string; name: string; model: string };
};

interface StudioState {
  user: StudioUser | null;
  authChecked: boolean;
  agents: StudioAgent[];
  flows: StudioWorkflow[];
  tools: StudioTool[];
  integrations: StudioIntegration[];
  workflowRuns: StudioWorkflowRun[];
  sandboxRuns: StudioAgentSandboxLog[];
  runsHydrated: boolean;
  wfHasMore: boolean;
  sbHasMore: boolean;
  wfTotal: number | null;
  sbTotal: number | null;
  marketplaceTemplates: MarketplaceTemplate[];
  marketplaceHydrated: boolean;
  marketplaceHasMore: boolean;
  marketplaceTotal: number | null;
  marketplaceLoadingMore: boolean;
  marketplaceStatus: "idle" | "loading" | "ready" | "error";
  marketplaceError: string | null;
  metrics: StudioMetrics;
  status: "idle" | "loading" | "ready" | "error";
  initialized: boolean;
}

const initialState: StudioState = {
  user: null,
  authChecked: false,
  agents: [],
  flows: [],
  tools: [],
  integrations: [],
  workflowRuns: [],
  sandboxRuns: [],
  runsHydrated: false,
  wfHasMore: true,
  sbHasMore: true,
  wfTotal: null,
  sbTotal: null,
  marketplaceTemplates: [],
  marketplaceHydrated: false,
  marketplaceHasMore: false,
  marketplaceTotal: null,
  marketplaceLoadingMore: false,
  marketplaceStatus: "idle",
  marketplaceError: null,
  metrics: { totalRuns: 0, successRate: 100, avgLatencyMs: 0, totalTokens: 0 },
  status: "idle",
  initialized: false,
};

export const fetchMarketplaceTemplates = createAsyncThunk<
  { templates: MarketplaceTemplate[]; hasMore: boolean; total: number | null },
  { force?: boolean } | undefined,
  { rejectValue: string }
>(
  "studio/fetchMarketplace",
  async (_arg, { rejectWithValue }) => {
    try {
      const res = await fetch("/api/marketplace?limit=12&offset=0");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return rejectWithValue(
          typeof data?.error === "string"
            ? data.error
            : `Failed to load marketplace (${res.status}).`
        );
      }
      return {
        templates: Array.isArray(data?.templates) ? (data.templates as MarketplaceTemplate[]) : [],
        hasMore: Boolean(data?.pagination?.hasMore),
        total: typeof data?.pagination?.total === "number" ? data.pagination.total : null,
      };
    } catch {
      return rejectWithValue("Network error while loading marketplace templates.");
    }
  },
  {
    condition: (arg, { getState }) => {
      if (arg?.force) return true;
      const state = getState() as { studio: StudioState };
      return !state.studio.marketplaceHydrated && state.studio.marketplaceStatus !== "loading";
    },
  }
);

export const fetchMoreMarketplaceTemplates = createAsyncThunk<
  { templates: MarketplaceTemplate[]; hasMore: boolean; total: number | null },
  void,
  { rejectValue: string }
>(
  "studio/fetchMoreMarketplace",
  async (_arg, { getState, rejectWithValue }) => {
    const state = getState() as { studio: StudioState };
    const offset = state.studio.marketplaceTemplates.length;
    try {
      const res = await fetch(`/api/marketplace?limit=12&offset=${offset}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return rejectWithValue(
          typeof data?.error === "string"
            ? data.error
            : `Failed to load more templates (${res.status}).`
        );
      }
      return {
        templates: Array.isArray(data?.templates) ? (data.templates as MarketplaceTemplate[]) : [],
        hasMore: Boolean(data?.pagination?.hasMore),
        total: typeof data?.pagination?.total === "number" ? data.pagination.total : null,
      };
    } catch {
      return rejectWithValue("Network error while loading more templates.");
    }
  },
  {
    condition: (_arg, { getState }) => {
      const state = getState() as { studio: StudioState };
      return (
        state.studio.marketplaceHasMore &&
        !state.studio.marketplaceLoadingMore &&
        state.studio.marketplaceStatus !== "loading"
      );
    },
  }
);

export const fetchStudioData = createAsyncThunk(
  "studio/fetchAll",
  async (_arg: { force?: boolean } | undefined, { rejectWithValue }) => {
    const res = await fetch("/api/bootstrap");
    if (res.status === 401) {
      return rejectWithValue("UNAUTHENTICATED");
    }
    if (!res.ok) {
      return rejectWithValue("FETCH_ERROR");
    }
    return res.json();
  },
  {
    condition: (arg, { getState }) => {
      if (arg?.force) return true;
      const state = getState() as { studio: StudioState };
      return !state.studio.initialized && state.studio.status !== "loading";
    },
  }
);

const studioSlice = createSlice({
  name: "studio",
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<StudioUser | null>) {
      state.user = action.payload;
      state.authChecked = true;
    },
    logoutStudio(state) {
      state.user = null;
      state.authChecked = true;
      state.agents = [];
      state.flows = [];
      state.tools = [];
      state.integrations = [];
      state.workflowRuns = [];
      state.sandboxRuns = [];
      state.runsHydrated = false;
      state.wfHasMore = true;
      state.sbHasMore = true;
      state.wfTotal = null;
      state.sbTotal = null;
      state.marketplaceTemplates = [];
      state.marketplaceHydrated = false;
      state.marketplaceHasMore = false;
      state.marketplaceTotal = null;
      state.marketplaceLoadingMore = false;
      state.marketplaceStatus = "idle";
      state.marketplaceError = null;
      state.initialized = false;
      state.status = "idle";
    },
    upsertAgent(state, action: PayloadAction<StudioAgent>) {
      const idx = state.agents.findIndex((a) => a.id === action.payload.id);
      if (idx >= 0) {
        state.agents[idx] = { ...state.agents[idx], ...action.payload };
      } else {
        state.agents.unshift(action.payload);
      }
    },
    removeAgent(state, action: PayloadAction<string>) {
      state.agents = state.agents.filter((a) => a.id !== action.payload);
    },
    upsertFlow(state, action: PayloadAction<StudioWorkflow>) {
      const idx = state.flows.findIndex((f) => f.id === action.payload.id);
      if (idx >= 0) {
        state.flows[idx] = { ...state.flows[idx], ...action.payload };
      } else {
        state.flows.unshift(action.payload);
      }
    },
    removeFlow(state, action: PayloadAction<string>) {
      state.flows = state.flows.filter((f) => f.id !== action.payload);
    },
    addIntegration(state, action: PayloadAction<StudioIntegration>) {
      if (action.payload.isDefault) {
        state.integrations = state.integrations.map((i) => ({ ...i, isDefault: false }));
      }
      state.integrations.unshift(action.payload);
    },
    removeIntegration(state, action: PayloadAction<string>) {
      state.integrations = state.integrations.filter((i) => i.id !== action.payload);
    },
    setDefaultIntegration(state, action: PayloadAction<string>) {
      state.integrations = state.integrations.map((i) => ({
        ...i,
        isDefault: i.id === action.payload,
      }));
    },
    addTool(state, action: PayloadAction<StudioTool>) {
      state.tools.push(action.payload);
    },
    upsertTool(state, action: PayloadAction<StudioTool>) {
      const idx = state.tools.findIndex((t) => t.id === action.payload.id);
      if (idx >= 0) {
        state.tools[idx] = action.payload;
      } else {
        state.tools.push(action.payload);
      }
    },
    removeTool(state, action: PayloadAction<string>) {
      state.tools = state.tools.filter((t) => t.id !== action.payload);
    },
    setRunsPage(
      state,
      action: PayloadAction<{
        workflowRuns: StudioWorkflowRun[];
        sandboxRuns: StudioAgentSandboxLog[];
        wfHasMore?: boolean;
        sbHasMore?: boolean;
        wfTotal?: number | null;
        sbTotal?: number | null;
      }>
    ) {
      const { workflowRuns, sandboxRuns, wfHasMore, sbHasMore, wfTotal, sbTotal } = action.payload;
      if (state.workflowRuns.length <= 15) {
        state.workflowRuns = workflowRuns;
      } else {
        const firstIds = new Set(workflowRuns.map((r) => r.id));
        state.workflowRuns = [
          ...workflowRuns,
          ...state.workflowRuns.filter((r) => !firstIds.has(r.id)),
        ];
      }
      if (state.sandboxRuns.length <= 15) {
        state.sandboxRuns = sandboxRuns;
      } else {
        const firstIds = new Set(sandboxRuns.map((r) => r.id));
        state.sandboxRuns = [
          ...sandboxRuns,
          ...state.sandboxRuns.filter((r) => !firstIds.has(r.id)),
        ];
      }
      if (typeof wfHasMore === "boolean") state.wfHasMore = wfHasMore;
      if (typeof sbHasMore === "boolean") state.sbHasMore = sbHasMore;
      if (wfTotal !== undefined) state.wfTotal = wfTotal;
      if (sbTotal !== undefined) state.sbTotal = sbTotal;
      state.runsHydrated = true;
    },
    appendWorkflowRuns(
      state,
      action: PayloadAction<{
        items: StudioWorkflowRun[];
        wfHasMore: boolean;
        wfTotal?: number | null;
      }>
    ) {
      const seen = new Set(state.workflowRuns.map((r) => r.id));
      state.workflowRuns.push(...action.payload.items.filter((r) => !seen.has(r.id)));
      state.wfHasMore = action.payload.wfHasMore;
      if (action.payload.wfTotal !== undefined) state.wfTotal = action.payload.wfTotal;
    },
    appendSandboxRuns(
      state,
      action: PayloadAction<{
        items: StudioAgentSandboxLog[];
        sbHasMore: boolean;
        sbTotal?: number | null;
      }>
    ) {
      const seen = new Set(state.sandboxRuns.map((r) => r.id));
      state.sandboxRuns.push(...action.payload.items.filter((r) => !seen.has(r.id)));
      state.sbHasMore = action.payload.sbHasMore;
      if (action.payload.sbTotal !== undefined) state.sbTotal = action.payload.sbTotal;
    },
    invalidateRuns(state) {
      state.runsHydrated = false;
    },
    invalidateMarketplace(state) {
      state.marketplaceHydrated = false;
    },
    incrementTemplateCloneCount(state, action: PayloadAction<string>) {
      const target = state.marketplaceTemplates.find((t) => t.id === action.payload);
      if (target) {
        target.cloneCount += 1;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStudioData.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchStudioData.fulfilled, (state, action) => {
        state.user = action.payload.user ?? state.user;
        state.authChecked = true;
        state.agents = action.payload.agents;
        state.flows = action.payload.flows;
        state.tools = action.payload.tools;
        state.integrations = action.payload.integrations;
        // Preserve full hydrated run records (nodeLogs/input/output) so a concurrent
        // bootstrap response never clobbers /api/runs data with slim summary rows.
        if (!state.runsHydrated) {
          state.workflowRuns = action.payload.workflowRuns ?? [];
          state.sandboxRuns = action.payload.sandboxRuns ?? [];
        }
        state.metrics = action.payload.metrics ?? {
          totalRuns: 0,
          successRate: 100,
          avgLatencyMs: 0,
          totalTokens: 0,
        };
        state.status = "ready";
        state.initialized = true;
      })
      .addCase(fetchStudioData.rejected, (state, action) => {
        state.authChecked = true;
        if (action.payload === "UNAUTHENTICATED") {
          state.user = null;
          state.initialized = false;
          state.status = "idle";
        } else {
          state.status = "error";
        }
      })
      .addCase(fetchMarketplaceTemplates.pending, (state) => {
        state.marketplaceStatus = "loading";
        state.marketplaceError = null;
      })
      .addCase(fetchMarketplaceTemplates.fulfilled, (state, action) => {
        state.marketplaceTemplates = action.payload.templates;
        state.marketplaceHasMore = action.payload.hasMore;
        state.marketplaceTotal = action.payload.total;
        state.marketplaceHydrated = true;
        state.marketplaceStatus = "ready";
        state.marketplaceError = null;
      })
      .addCase(fetchMarketplaceTemplates.rejected, (state, action) => {
        state.marketplaceStatus = "error";
        state.marketplaceError =
          action.payload ?? "Network error while loading marketplace templates.";
      })
      .addCase(fetchMoreMarketplaceTemplates.pending, (state) => {
        state.marketplaceLoadingMore = true;
      })
      .addCase(fetchMoreMarketplaceTemplates.fulfilled, (state, action) => {
        const seen = new Set(state.marketplaceTemplates.map((t) => t.id));
        state.marketplaceTemplates.push(
          ...action.payload.templates.filter((t) => !seen.has(t.id))
        );
        state.marketplaceHasMore = action.payload.hasMore;
        state.marketplaceTotal = action.payload.total;
        state.marketplaceLoadingMore = false;
      })
      .addCase(fetchMoreMarketplaceTemplates.rejected, (state, action) => {
        state.marketplaceLoadingMore = false;
        state.marketplaceError =
          action.payload ?? "Network error while loading more templates.";
      });
  },
});

export const {
  setUser,
  logoutStudio,
  upsertAgent,
  removeAgent,
  upsertFlow,
  removeFlow,
  addIntegration,
  removeIntegration,
  setDefaultIntegration,
  addTool,
  upsertTool,
  removeTool,
  setRunsPage,
  appendWorkflowRuns,
  appendSandboxRuns,
  invalidateRuns,
  invalidateMarketplace,
  incrementTemplateCloneCount,
} = studioSlice.actions;

export default studioSlice.reducer;
