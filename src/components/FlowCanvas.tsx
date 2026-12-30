"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  addEdge,
  reconnectEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";
import { animated, useTransition } from "@react-spring/web";
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  GitFork,
  Globe,
  Loader2,
  Lock,
  ShieldCheck,
  Pencil,
  Play,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  SlidersHorizontal,
  TerminalSquare,
  Trash2,
  Webhook,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { FlowNodeCard, type RuntimeNodeStatus } from "./FlowNodeCard";
import { consumeSseStream } from "@/lib/sse";
import { APP_CONNECTOR_TILES, type AppConnectorTile } from "@/lib/connectors";
import {
  buildToolArgsTemplate,
  getToolSchemaFields,
  isToolMissingAuth,
} from "@/lib/tool-schema";
import type { FlowNodeData, FlowNodeType, SseEvent } from "@/lib/types";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CustomTextarea } from "@/components/ui/CustomTextarea";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SpringCollapse, SpringHeight, SpringModal } from "@/components/ui/SpringMotion";
import { AgentModelIcon } from "@/components/icons/BrandIcons";
import { Skeleton } from "@/components/ui/Skeleton";
import { InfiniteScrollList } from "@/components/ui/InfiniteScrollList";
import { CodeBlock, FormattedOutput } from "@/components/ui/CodeBlock";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  addTool,
  invalidateMarketplace,
  invalidateRuns,
  removeFlow,
  upsertFlow,
  type StudioWorkflow,
  type StudioWorkflowRun,
} from "@/store/studioSlice";

type NodeRuntimeState = {
  status: RuntimeNodeStatus;
  output: string;
  durationMs?: number;
  error?: string;
};

const nodeTypes = {
  trigger: FlowNodeCard,
  agent: FlowNodeCard,
  condition: FlowNodeCard,
  tool: FlowNodeCard,
  output: FlowNodeCard,
};

const NODE_CATALOG: Array<{
  type: FlowNodeType;
  name: string;
  description: string;
  category: string;
  icon: typeof Bot;
  color: string;
}> = [
  {
    type: "trigger",
    name: "Trigger Input",
    description: "Entry point for user or webhook payload.",
    category: "Entry",
    icon: PlayCircle,
    color: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400",
  },
  {
    type: "agent",
    name: "AI Agent",
    description: "LLM agent with prompt, model & tools.",
    category: "AI",
    icon: Bot,
    color: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400",
  },
  {
    type: "condition",
    name: "Condition Branch",
    description: "Routes True / False branches.",
    category: "Logic",
    icon: GitFork,
    color: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400",
  },
  {
    type: "tool",
    name: "Tool Execution",
    description: "Built-in utility or HTTP webhook.",
    category: "Action",
    icon: Wrench,
    color: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-400",
  },
  {
    type: "output",
    name: "Final Output",
    description: "Formats final workflow response.",
    category: "Exit",
    icon: TerminalSquare,
    color: "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-400",
  },
];

const TEMPLATE_CATEGORIES = [
  "Engineering",
  "Support",
  "Research",
  "Marketing",
  "Operations",
  "General",
] as const;

export function FlowCanvas() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const lastSyncedUrlFlowIdRef = useRef<string | null>(null);
  const { flows, agents, tools, integrations, workflowRuns, initialized } = useAppSelector(
    (s) => s.studio
  );

  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(null);
  const [flowName, setFlowName] = useState("");
  const [editingFlowName, setEditingFlowName] = useState(false);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  // Bottom-up Genie Portal attached to the bottom dock
  const [activeDockPortal, setActiveDockPortal] = useState<
    "nodes" | "runner" | "inspector" | "api" | "runs" | null
  >(null);
  const [flowRunsList, setFlowRunsList] = useState<StudioWorkflowRun[] | null>(null);
  const [loadingFlowRuns, setLoadingFlowRuns] = useState(false);

  // Action loaders
  const [saving, setSaving] = useState(false);
  const [creatingFlow, setCreatingFlow] = useState(false);
  const [deletingFlow, setDeletingFlow] = useState(false);
  const [addingConnector, setAddingConnector] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [nodeMenu, setNodeMenu] = useState<{
    x: number;
    y: number;
    node: Node;
  } | null>(null);
  const [edgeMenu, setEdgeMenu] = useState<{
    x: number;
    y: number;
    edge: Edge;
  } | null>(null);
  const [confirmDeleteFlow, setConfirmDeleteFlow] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingSwitchFlowId, setPendingSwitchFlowId] = useState<string | null>(null);
  const [flowError, setFlowError] = useState<string | null>(null);

  // Public Template modal & irreversible warning state
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [draftIsPublic, setDraftIsPublic] = useState(false);
  const [draftCategory, setDraftCategory] = useState<string>("General");
  const [draftSummary, setDraftSummary] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [confirmMakePrivate, setConfirmMakePrivate] = useState(false);

  // Runner state
  const [runInput, setRunInput] = useState(
    "Design a rollout plan for an internal AI code review assistant."
  );
  const runInputDirtyRef = useRef(false);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [cloneBannerDismissed, setCloneBannerDismissed] = useState(false);
  const isJustCloned = searchParams.get("cloned") === "1" && !cloneBannerDismissed;
  const clonedAgentsCount = Number(searchParams.get("clonedAgents") || 0);
  const clonedToolsCount = Number(searchParams.get("clonedTools") || 0);
  const needsWebhookSetup = searchParams.get("needsWebhookSetup") === "1";
  const [runtimeByNode, setRuntimeByNode] = useState<Record<string, NodeRuntimeState>>({});
  const [finalRunOutput, setFinalRunOutput] = useState<string>("");

  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const toolMap = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);
  const selectedFlow = useMemo(
    () => flows.find((f) => f.id === selectedFlowId) ?? null,
    [flows, selectedFlowId]
  );

  const derivedPrerequisites = useMemo(() => {
    const models = new Set<string>();
    const toolEntries = new Map<string, { name: string; type: string }>();
    const webhooks = new Set<string>();

    for (const node of nodes) {
      const data = node.data as FlowNodeData | undefined;
      if (node.type === "agent" && data?.agentId) {
        const agent = agentMap.get(data.agentId);
        if (agent) {
          const integration = integrations.find((i) => i.id === agent.integrationId);
          const prov = (integration?.provider || "").toLowerCase();
          const mod = (agent.model || "").toLowerCase();
          const label =
            prov === "gemini" || mod.includes("gemini")
              ? "Gemini"
              : prov === "anthropic" || mod.includes("claude")
              ? "Anthropic"
              : prov === "mock" || mod.includes("simulator") || mod.includes("mock")
              ? "FlowForge Simulator"
              : prov === "openai-compatible" || prov === "openai" || /^(gpt|o1|o3|o4)/.test(mod)
              ? "OpenAI"
              : integration?.provider || "AI Provider";
          models.add(label);
          for (const attached of agent.tools ?? []) {
            const t = attached.tool;
            if (t) {
              toolEntries.set(t.name, { name: t.name, type: t.type });
              if (t.type === "HTTP_WEBHOOK") webhooks.add(t.name);
            }
          }
        }
      } else if (node.type === "tool" && data?.toolId) {
        const t = toolMap.get(data.toolId);
        if (t) {
          toolEntries.set(t.name, { name: t.name, type: t.type });
          if (t.type === "HTTP_WEBHOOK") webhooks.add(t.name);
        }
      }
    }

    return {
      models: Array.from(models),
      tools: Array.from(toolEntries.values()),
      webhooks: Array.from(webhooks),
    };
  }, [nodes, agentMap, toolMap]);

  const loadFlowIntoCanvas = useCallback(
    (flow: StudioWorkflow) => {
      setSelectedFlowId(flow.id);
      setFlowName(flow.name);
      setSelectedNodeId(null);
      setRuntimeByNode({});
      setFinalRunOutput("");
      setRunError(null);
      setFlowError(null);
      setIsDirty(false);

      setNodes(
        (flow.nodes ?? []).map((n) => ({
          id: n.id,
          type: n.type,
          position: n.position,
          data: {
            ...n.data,
            nodeType: n.type,
            agentName: n.data.agentId ? agentMap.get(n.data.agentId)?.name : undefined,
            agentModel: n.data.agentId ? agentMap.get(n.data.agentId)?.model : undefined,
            toolName: n.data.toolId ? toolMap.get(n.data.toolId)?.name : undefined,
            toolMissingAuth: n.data.toolId
              ? isToolMissingAuth(toolMap.get(n.data.toolId))
              : false,
            status: "idle",
          },
        }))
      );

      setEdges(
        (flow.edges ?? []).map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle ?? undefined,
          targetHandle: e.targetHandle ?? undefined,
          label:
            e.label ??
            (e.sourceHandle === "true" || e.sourceHandle === "false" || e.sourceHandle === "error"
              ? e.sourceHandle
              : undefined),
          animated: true,
          style: {
            stroke: e.sourceHandle === "error" ? "#f43f5e" : "#52525b",
            strokeWidth: 2,
          },
        }))
      );
    },
    [agentMap, setEdges, setNodes, toolMap]
  );

  useEffect(() => {
    if (!initialized || flows.length === 0) return;
    const requestedId = searchParams.get("flowId");
    if (requestedId && requestedId !== lastSyncedUrlFlowIdRef.current) {
      const target = flows.find((f) => f.id === requestedId);
      if (target) {
        lastSyncedUrlFlowIdRef.current = requestedId;
        if (target.id !== selectedFlowId) {
          loadFlowIntoCanvas(target);
        }
        return;
      }
    }
    if (!selectedFlowId) {
      loadFlowIntoCanvas(flows[0]);
    }
  }, [flows, initialized, loadFlowIntoCanvas, searchParams, selectedFlowId]);

  useEffect(() => {
    setNodes((nds) =>
      nds.map((n) => {
        const rt = runtimeByNode[n.id];
        return {
          ...n,
          data: {
            ...n.data,
            status: rt?.status ?? "idle",
            durationMs: rt?.durationMs,
            streamPreview: rt?.output ? rt.output.slice(-140) : undefined,
          },
        };
      })
    );
  }, [runtimeByNode, setNodes]);

  const onConnect = useCallback(
    (connection: Connection) => {
      setIsDirty(true);
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            animated: true,
            label:
              connection.sourceHandle === "true" ||
              connection.sourceHandle === "false" ||
              connection.sourceHandle === "error"
                ? connection.sourceHandle
                : undefined,
            style: {
              stroke: connection.sourceHandle === "error" ? "#f43f5e" : "#52525b",
              strokeWidth: 2,
            },
          },
          eds
        )
      );
    },
    [setEdges]
  );

  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      setIsDirty(true);
      setEdges((eds) =>
        reconnectEdge(
          oldEdge,
          newConnection,
          eds
        ).map((e) =>
          e.id === oldEdge.id
            ? {
                ...e,
                label:
                  newConnection.sourceHandle === "true" ||
                  newConnection.sourceHandle === "false" ||
                  newConnection.sourceHandle === "error"
                    ? newConnection.sourceHandle
                    : e.label,
                style: {
                  stroke: newConnection.sourceHandle === "error" ? "#f43f5e" : "#52525b",
                  strokeWidth: 2,
                },
              }
            : e
        )
      );
    },
    [setEdges]
  );

  function addNode(type: FlowNodeType) {
    const id = `${type}-${Date.now().toString().slice(-4)}`;
    const defaultLabel =
      type === "trigger"
        ? "Trigger Input"
        : type === "agent"
        ? agents[0]?.name ?? "AI Agent"
        : type === "condition"
        ? "Condition"
        : type === "tool"
        ? tools[0]?.name ?? "Tool Call"
        : "Final Output";

    const newNode: Node = {
      id,
      type,
      position: { x: 260 + Math.random() * 160, y: 140 + Math.random() * 140 },
      data: {
        label: defaultLabel,
        nodeType: type,
        agentId: type === "agent" ? agents[0]?.id : undefined,
        agentName: type === "agent" ? agents[0]?.name : undefined,
        toolId: type === "tool" ? tools[0]?.id : undefined,
        toolName: type === "tool" ? tools[0]?.name : undefined,
        toolMissingAuth: type === "tool" ? isToolMissingAuth(tools[0]) : false,
        toolArgsTemplate:
          type === "tool" ? buildToolArgsTemplate(tools[0]?.parameters) : undefined,
        conditionExpr: type === "condition" ? "contains:risk" : undefined,
        promptTemplate: type === "agent" ? "{{input}}" : undefined,
        status: "idle",
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
    setActiveDockPortal("inspector");
    setIsDirty(true);
  }

  async function addConnectorNode(tile: AppConnectorTile) {
    if (addingConnector) return;
    setAddingConnector(tile.toolName);
    try {
      let existing = tools.find((t) => t.name === tile.toolName);
      if (!existing) {
        let parsedParams: Record<string, unknown> = { type: "object", properties: {} };
        try {
          parsedParams = JSON.parse(tile.params);
        } catch {
          // ignore
        }
        const res = await fetch("/api/tools", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: tile.toolName,
            description: tile.toolDesc,
            type: "HTTP_WEBHOOK",
            parameters: parsedParams,
            config: { method: tile.method, url: tile.url, headers: {} },
          }),
        });
        if (res.ok) {
          existing = await res.json();
          if (existing) dispatch(addTool(existing));
        }
      }

      const id = `tool-${Date.now().toString().slice(-4)}`;
      const newNode: Node = {
        id,
        type: "tool",
        position: { x: 280 + Math.random() * 140, y: 150 + Math.random() * 120 },
        data: {
          label: tile.label,
          nodeType: "tool",
          toolId: existing?.id,
          toolName: tile.toolName,
          toolIconUrl: tile.iconUrl,
          toolMissingAuth: isToolMissingAuth(existing),
          toolArgsTemplate: buildToolArgsTemplate(existing?.parameters),
          status: "idle",
        },
      };
      setNodes((nds) => [...nds, newNode]);
      setSelectedNodeId(id);
      setActiveDockPortal("inspector");
      setIsDirty(true);
    } finally {
      setAddingConnector(null);
    }
  }

  function duplicateNode(node: Node) {
    const id = `${node.type ?? "node"}-${Date.now().toString().slice(-4)}`;
    const cloned: Node = {
      ...node,
      id,
      position: { x: node.position.x + 40, y: node.position.y + 40 },
      selected: false,
      data: { ...node.data, label: `${String(node.data.label ?? "Node")} (Copy)` },
    };
    setNodes((nds) => [...nds, cloned]);
    setSelectedNodeId(id);
    setIsDirty(true);
  }

  function deleteNodeById(nodeId: string) {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setIsDirty(true);
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
      if (activeDockPortal === "inspector") setActiveDockPortal(null);
    }
  }

  function deleteEdgeById(edgeId: string) {
    setEdges((eds) => eds.filter((e) => e.id !== edgeId));
    setIsDirty(true);
    if (selectedEdgeId === edgeId) {
      setSelectedEdgeId(null);
      if (activeDockPortal === "inspector") setActiveDockPortal(null);
    }
  }

  function updateEdgeById(edgeId: string, patch: Partial<Edge>) {
    setEdges((eds) => eds.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)));
    setIsDirty(true);
  }

  async function handleSaveFlow(overrideName?: string): Promise<boolean> {
    if (!selectedFlowId) return false;
    setSaving(true);
    setSaveNotice(null);
    setFlowError(null);

    try {
      const payloadNodes = nodes.map((n) => ({
        id: n.id,
        type: (n.type ?? "agent") as FlowNodeType,
        position: n.position,
        data: {
          label: String(n.data.label ?? n.type),
          agentId: n.data.agentId as string | undefined,
          promptTemplate: n.data.promptTemplate as string | undefined,
          conditionExpr: n.data.conditionExpr as string | undefined,
          toolId: n.data.toolId as string | undefined,
          toolArgsTemplate: n.data.toolArgsTemplate as string | undefined,
        } satisfies FlowNodeData,
      }));

      const payloadEdges = edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? null,
        targetHandle: e.targetHandle ?? null,
        label: typeof e.label === "string" ? e.label : undefined,
      }));

      const res = await fetch(`/api/flows/${selectedFlowId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: overrideName ?? flowName,
          nodes: payloadNodes,
          edges: payloadEdges,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFlowError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to save workflow (${res.status}).`
        );
        return false;
      }

      const updated: StudioWorkflow = await res.json();
      dispatch(upsertFlow(updated));
      setIsDirty(false);
      setSaveNotice("Saved");
      setTimeout(() => setSaveNotice(null), 2000);
      return true;
    } catch {
      setFlowError("Network error while saving workflow.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateFlow() {
    setCreatingFlow(true);
    setFlowError(null);
    try {
      const res = await fetch("/api/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Workflow ${flows.length + 1}` }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFlowError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to create workflow (${res.status}).`
        );
        return;
      }
      const created: StudioWorkflow = await res.json();
      dispatch(upsertFlow(created));
      lastSyncedUrlFlowIdRef.current = created.id;
      loadFlowIntoCanvas(created);
      router.replace(`/flows?flowId=${encodeURIComponent(created.id)}`, { scroll: false });
    } catch {
      setFlowError("Network error while creating workflow.");
    } finally {
      setCreatingFlow(false);
    }
  }

  async function confirmDeleteCurrentFlow() {
    if (!selectedFlowId) return;
    setDeletingFlow(true);
    setFlowError(null);
    try {
      const res = await fetch(`/api/flows/${selectedFlowId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFlowError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to delete workflow (${res.status}).`
        );
        return;
      }
      const wasPublic = Boolean(selectedFlow?.isPublic);
      const remaining = flows.filter((f) => f.id !== selectedFlowId);
      dispatch(removeFlow(selectedFlowId));
      if (wasPublic) dispatch(invalidateMarketplace());
      setIsDirty(false);
      if (remaining[0]) {
        lastSyncedUrlFlowIdRef.current = remaining[0].id;
        loadFlowIntoCanvas(remaining[0]);
        router.replace(`/flows?flowId=${encodeURIComponent(remaining[0].id)}`, { scroll: false });
      } else {
        lastSyncedUrlFlowIdRef.current = null;
        setSelectedFlowId(null);
        setNodes([]);
        setEdges([]);
        router.replace("/flows", { scroll: false });
      }
    } catch {
      setFlowError("Network error while deleting workflow.");
    } finally {
      setDeletingFlow(false);
    }
  }

  function openPublishModal() {
    if (!selectedFlow) return;
    setDraftIsPublic(Boolean(selectedFlow.isPublic));
    setDraftCategory(selectedFlow.templateCategory || "General");
    setDraftSummary(selectedFlow.templateSummary ?? selectedFlow.description ?? "");
    setPublishError(null);
    setPublishModalOpen(true);
  }

  async function executePublish(targetIsPublic: boolean) {
    if (!selectedFlowId) return;
    setPublishing(true);
    setPublishError(null);
    try {
      if (isDirty) {
        const saved = await handleSaveFlow();
        if (!saved) {
          setPublishError("Save your workflow changes before updating visibility.");
          return;
        }
      }
      const res = await fetch(`/api/flows/${selectedFlowId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isPublic: targetIsPublic,
          templateCategory: draftCategory,
          templateSummary: draftSummary.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPublishError(
          typeof data?.error === "string"
            ? data.error
            : `Failed to update template visibility (${res.status}).`
        );
        return;
      }
      dispatch(upsertFlow(data as StudioWorkflow));
      dispatch(invalidateMarketplace());
      setPublishModalOpen(false);
    } catch {
      setPublishError("Network error while updating template visibility.");
    } finally {
      setPublishing(false);
    }
  }

  function handlePublishSubmit() {
    if (selectedFlow?.isPublic && !draftIsPublic) {
      setConfirmMakePrivate(true);
      return;
    }
    executePublish(draftIsPublic);
  }

  function validateFlowBeforeRun(): string | null {
    if (nodes.length === 0) {
      return "Add at least a Trigger node and an Agent or Tool node before running.";
    }
    const hasTrigger = nodes.some((n) => n.type === "trigger");
    if (!hasTrigger) {
      return "Workflow must include at least one Trigger node.";
    }
    const missingAgent = nodes.find((n) => n.type === "agent" && !n.data?.agentId);
    if (missingAgent) {
      return `Agent node "${String(missingAgent.data?.label ?? missingAgent.id)}" has no assigned agent. Select one in the Inspector.`;
    }
    const missingTool = nodes.find((n) => n.type === "tool" && !n.data?.toolId);
    if (missingTool) {
      return `Tool node "${String(missingTool.data?.label ?? missingTool.id)}" has no assigned tool. Select one in the Inspector.`;
    }
    return null;
  }

  async function handleRunFlow() {
    if (!selectedFlowId || running) return;
    const validationErr = validateFlowBeforeRun();
    if (validationErr) {
      setRunError(validationErr);
      return;
    }
    setRunError(null);
    if (isDirty) {
      const saved = await handleSaveFlow();
      if (!saved) return;
    }

    setRunning(true);
    setFinalRunOutput("");
    setRuntimeByNode({});

    try {
      await consumeSseStream<SseEvent>(
        `/api/flows/${selectedFlowId}/run`,
        { input: runInput },
        (evt) => {
          if (evt.type === "node:start") {
            setRuntimeByNode((prev) => ({
              ...prev,
              [evt.nodeId]: { status: "running", output: "" },
            }));
          } else if (evt.type === "node:token") {
            setRuntimeByNode((prev) => ({
              ...prev,
              [evt.nodeId]: {
                status: "running",
                output: (prev[evt.nodeId]?.output ?? "") + evt.token,
              },
            }));
          } else if (evt.type === "node:complete") {
            const text =
              typeof evt.output === "string"
                ? evt.output
                : JSON.stringify(evt.output, null, 2);
            setRuntimeByNode((prev) => ({
              ...prev,
              [evt.nodeId]: {
                status: "completed",
                output: text,
                durationMs: evt.durationMs,
              },
            }));
          } else if (evt.type === "node:skipped") {
            setRuntimeByNode((prev) => ({
              ...prev,
              [evt.nodeId]: { status: "skipped", output: evt.reason },
            }));
          } else if (evt.type === "node:error") {
            setRuntimeByNode((prev) => ({
              ...prev,
              [evt.nodeId]: { status: "error", output: "", error: evt.error },
            }));
          } else if (evt.type === "run:complete") {
            if (evt.status === "FAILED") {
              const errMsg =
                typeof evt.output === "string"
                  ? evt.output
                  : typeof (evt.output as { error?: unknown } | null)?.error === "string"
                  ? (evt.output as { error: string }).error
                  : JSON.stringify(evt.output);
              setRunError(errMsg || "Workflow execution failed.");
            } else {
              setFinalRunOutput(
                typeof evt.output === "string"
                  ? evt.output
                  : JSON.stringify(evt.output, null, 2)
              );
            }
            fetchSelectedFlowRuns(selectedFlowId);
            dispatch(invalidateRuns());
          }
        }
      );
    } catch (err) {
      setRunError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  const geniePortalTransition = useTransition(activeDockPortal, {
    keys: (portal) => portal ?? "closed",
    exitBeforeEnter: true,
    from: { opacity: 0, x: 36, y: 20, scaleX: 0.86, scaleY: 0.6 },
    enter: { opacity: 1, x: 0, y: 0, scaleX: 1, scaleY: 1 },
    leave: { opacity: 0, x: -36, y: 14, scaleX: 0.88, scaleY: 0.65 },
    config: { mass: 0.65, tension: 380, friction: 26 },
  });

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId);

  const renderedEdges = useMemo(
    () =>
      edges.map((e) =>
        e.id === selectedEdgeId
          ? {
              ...e,
              style: { ...(e.style ?? {}), stroke: "#6366f1", strokeWidth: 3 },
            }
          : e
      ),
    [edges, selectedEdgeId]
  );

  function getNodeDisplayLabel(nodeId: string) {
    const n = nodes.find((item) => item.id === nodeId);
    return n ? `${String(n.data?.label || n.id)} (${n.id})` : nodeId;
  }

  function updateSelectedNodeData(patch: Record<string, unknown>) {
    if (!selectedNodeId) return;
    setIsDirty(true);
    setNodes((nds) =>
      nds.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n))
    );
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const invokeEndpoint = `${origin}/api/v1/flows/${selectedFlowId ?? "<flow-id>"}/invoke`;

  const { samplePayload, inputFields } = useMemo(() => {
    const triggerIds = new Set(
      nodes.filter((n) => n.type === "trigger").map((n) => n.id)
    );
    const structured: Record<string, unknown> = {};
    const fields = new Set<string>();

    const placeholderForKey = (key: string): unknown => {
      const lower = key.toLowerCase();
      if (lower === "full_name" || lower === "repo") return "owner/repo";
      if (lower === "number" || lower === "pr_number") return 123;
      if (lower === "email") return "user@example.com";
      if (lower === "url") return "https://example.com";
      if (lower === "title") return "Example title";
      if (lower === "body" || lower === "description" || lower === "text" || lower === "message") {
        return "Example text";
      }
      return `<${key}>`;
    };

    const setNestedPath = (segments: string[]) => {
      if (segments.length === 0) return;
      fields.add(segments.join("."));
      let cursor: Record<string, unknown> = structured;
      for (let i = 0; i < segments.length - 1; i++) {
        const seg = segments[i];
        const existing = cursor[seg];
        if (!existing || typeof existing !== "object" || Array.isArray(existing)) {
          cursor[seg] = {};
        }
        cursor = cursor[seg] as Record<string, unknown>;
      }
      const leaf = segments[segments.length - 1];
      if (cursor[leaf] === undefined) {
        cursor[leaf] = placeholderForKey(leaf);
      }
    };

    for (const node of nodes) {
      const templates = [node.data.promptTemplate, node.data.toolArgsTemplate];
      for (const tpl of templates) {
        if (typeof tpl !== "string" || !tpl) continue;
        for (const match of tpl.matchAll(/\{\{([^}]+)\}\}/g)) {
          const expr = match[1].trim();
          if (expr.startsWith("input.")) {
            const path = expr
              .slice("input.".length)
              .split(".")
              .map((s) => s.trim())
              .filter(Boolean);
            setNestedPath(path);
          } else if (expr.includes(".")) {
            const [nodeId, ...rest] = expr
              .split(".")
              .map((s) => s.trim())
              .filter(Boolean);
            if (
              triggerIds.has(nodeId) &&
              rest.length > 0 &&
              !(rest.length === 1 && rest[0] === "output")
            ) {
              const path = rest[0] === "output" ? rest.slice(1) : rest;
              setNestedPath(path);
            }
          }
        }
      }
    }

    if (Object.keys(structured).length > 0) {
      return { samplePayload: structured, inputFields: Array.from(fields) };
    }
    return {
      samplePayload: { input: "Summarize Q4 AI roadmap" },
      inputFields: ["input"],
    };
  }, [nodes]);

  const isStructuredRunInput = !(inputFields.length === 1 && inputFields[0] === "input");
  const defaultRunInput = useMemo(
    () =>
      isStructuredRunInput
        ? JSON.stringify(samplePayload, null, 2)
        : "Design a rollout plan for an internal AI code review assistant.",
    [isStructuredRunInput, samplePayload]
  );

  useEffect(() => {
    runInputDirtyRef.current = false;
  }, [selectedFlowId]);

  useEffect(() => {
    if (!runInputDirtyRef.current) {
      setRunInput(defaultRunInput);
    }
  }, [defaultRunInput]);

  const curlPayloadJson = JSON.stringify(samplePayload, null, 2);
  const curlSnippet = `curl -X POST "${invokeEndpoint}" \\
  -H "Content-Type: application/json" \\
  -d '${curlPayloadJson}'`;

  const jsPayloadJson = curlPayloadJson.replace(/\n/g, "\n  ");
  const jsSnippet = `const res = await fetch("${invokeEndpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(${jsPayloadJson}),
});
const data = await res.json();
console.log(data.output);`;

  function copySnippet(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  const [flowRunsHasMore, setFlowRunsHasMore] = useState(false);
  const [flowRunsLoadingMore, setFlowRunsLoadingMore] = useState(false);

  async function fetchSelectedFlowRuns(flowId: string) {
    setLoadingFlowRuns(true);
    try {
      const res = await fetch(
        `/api/runs?type=workflows&limit=15&wfOffset=0&workflowId=${encodeURIComponent(flowId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setFlowRunsList(data.workflowRuns ?? []);
        setFlowRunsHasMore(Boolean(data.pagination?.wfHasMore));
      }
    } finally {
      setLoadingFlowRuns(false);
    }
  }

  async function loadMoreSelectedFlowRuns() {
    if (!selectedFlowId || flowRunsLoadingMore || !flowRunsHasMore) return;
    setFlowRunsLoadingMore(true);
    try {
      const res = await fetch(
        `/api/runs?type=workflows&limit=15&wfOffset=${displayedFlowRuns.length}&workflowId=${encodeURIComponent(selectedFlowId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        const nextItems: StudioWorkflowRun[] = data.workflowRuns ?? [];
        setFlowRunsList((prev) => {
          const base = prev ?? [];
          const seen = new Set(base.map((r) => r.id));
          return [...base, ...nextItems.filter((r) => !seen.has(r.id))];
        });
        setFlowRunsHasMore(Boolean(data.pagination?.wfHasMore) && nextItems.length > 0);
      }
    } finally {
      setFlowRunsLoadingMore(false);
    }
  }

  const displayedFlowRuns = useMemo(() => {
    if (!selectedFlowId) return [];
    const base = flowRunsList ?? workflowRuns;
    return base.filter((r) => r.workflowId === selectedFlowId);
  }, [flowRunsList, workflowRuns, selectedFlowId]);

  return (
    <div className="relative flex flex-1 p-3 lg:pl-0">
      <div className="canvas-surface relative flex-1 overflow-hidden rounded-2xl">
        {/* Top-Left Floating Flow Switcher Pill */}
        <div className="canvas-card absolute top-3.5 left-3.5 z-20 flex flex-wrap items-center gap-2 rounded-2xl p-1.5 shadow-md">
          {editingFlowName ? (
            <div className="flex items-center gap-1.5 pl-1">
              <div className="w-52">
                <CustomInput
                  value={flowName}
                  onChange={(val) => {
                    setFlowName(val);
                    setIsDirty(true);
                  }}
                  placeholder="Workflow name"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingFlowName(false);
                  handleSaveFlow();
                }}
                title="Done renaming & save"
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-indigo-600 px-2.5 text-xs font-medium text-white transition hover:bg-indigo-700"
              >
                <Check className="h-3.5 w-3.5" />
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="w-56">
                <CustomSelect
                  value={selectedFlowId ?? ""}
                  onChange={(val) => {
                    if (val === selectedFlowId) return;
                    if (isDirty) {
                      setPendingSwitchFlowId(val);
                      return;
                    }
                    const found = flows.find((f) => f.id === val);
                    if (found) {
                      lastSyncedUrlFlowIdRef.current = found.id;
                      loadFlowIntoCanvas(found);
                      router.replace(`/flows?flowId=${encodeURIComponent(found.id)}`, {
                        scroll: false,
                      });
                    }
                  }}
                  options={flows.map((f) => ({
                    value: f.id,
                    label: f.id === selectedFlowId && flowName ? flowName : f.name,
                    sublabel: `${f.nodes?.length ?? 0} nodes · ${f.edges?.length ?? 0} edges`,
                  }))}
                  placeholder="Select flow..."
                />
              </div>
              {isDirty && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                  Unsaved
                </span>
              )}
              <button
                type="button"
                onClick={() => setEditingFlowName(true)}
                disabled={!selectedFlowId}
                title="Rename current flow"
                className="canvas-subcard inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-zinc-600 transition hover:border-indigo-400 hover:text-indigo-600 disabled:opacity-40 dark:text-zinc-300 dark:hover:text-indigo-400"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Rename</span>
              </button>
            </>
          )}
          <div className="h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
          <button
            type="button"
            data-tour="flows-new"
            onClick={handleCreateFlow}
            disabled={creatingFlow}
            title="Create New Flow"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {creatingFlow ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>New Flow</span>
          </button>
        </div>

        <SpringCollapse
          open={Boolean(flowError)}
          unmountOnExit
          className="absolute top-20 left-3.5 z-20 max-w-md"
        >
          {flowError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 shadow-md dark:border-red-500/30 dark:bg-red-950/80 dark:text-red-300">
              <span>{flowError}</span>
              <div className="flex shrink-0 items-center gap-2.5">
                {/upgrade to pro|free plan|limit/i.test(flowError) && (
                  <Link
                    href="/settings#billing"
                    className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Upgrade to Pro →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setFlowError(null)}
                  className="font-semibold underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </SpringCollapse>

        <SpringCollapse
          open={isJustCloned}
          unmountOnExit
          className="absolute top-20 right-3.5 z-20 max-w-md"
        >
          {isJustCloned && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs shadow-lg backdrop-blur-md ${
                needsWebhookSetup
                  ? "border-amber-200 bg-amber-50/95 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/90 dark:text-amber-200"
                  : "border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/90 dark:text-emerald-200"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-semibold">
                    Template cloned into your workspace
                    {clonedAgentsCount > 0 || clonedToolsCount > 0
                      ? ` (${clonedAgentsCount} agent${clonedAgentsCount === 1 ? "" : "s"}, ${clonedToolsCount} tool${clonedToolsCount === 1 ? "" : "s"})`
                      : ""}
                  </p>
                  <p className="leading-relaxed opacity-90">
                    {needsWebhookSetup
                      ? "Webhook secret headers were stripped for security. Update your API keys in AI & Tools before running this flow."
                      : "All referenced agents and tools were copied to your workspace. You can customize prompts or run the flow right away."}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 font-semibold">
                    {needsWebhookSetup && (
                      <Link href="/integrations" className="underline hover:opacity-80">
                        Configure AI &amp; Tools →
                      </Link>
                    )}
                    <Link href="/agents" className="underline hover:opacity-80">
                      Review Cloned Agents →
                    </Link>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCloneBannerDismissed(true)}
                  aria-label="Dismiss clone notice"
                  className="shrink-0 rounded-md p-1 opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </SpringCollapse>

        {/* Full-Bleed Artist Canvas */}
        <div className="h-[calc(100vh-76px)] w-full lg:h-[calc(100vh-24px)]">
          {!initialized ? (
            <div className="h-full p-16">
              <Skeleton className="h-full w-full rounded-2xl" />
            </div>
          ) : (
            <ReactFlow
              style={{ backgroundColor: "var(--canvas-surface)" }}
              proOptions={{ hideAttribution: true }}
              nodes={nodes}
              edges={renderedEdges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeDragStop={() => setIsDirty(true)}
              onNodesDelete={() => setIsDirty(true)}
              onEdgesDelete={(deleted) => {
                setIsDirty(true);
                if (selectedEdgeId && deleted.some((e) => e.id === selectedEdgeId)) {
                  setSelectedEdgeId(null);
                }
              }}
              onConnect={onConnect}
              edgesReconnectable
              reconnectRadius={20}
              onReconnect={onReconnect}
              deleteKeyCode={["Backspace", "Delete"]}
              onNodeClick={(_e, node) => {
                setSelectedEdgeId(null);
                setSelectedNodeId(node.id);
                setActiveDockPortal("inspector");
              }}
              onEdgeClick={(_e, edge) => {
                setSelectedNodeId(null);
                setSelectedEdgeId(edge.id);
                setActiveDockPortal("inspector");
              }}
              onNodeContextMenu={(e, node) => {
                e.preventDefault();
                setEdgeMenu(null);
                setNodeMenu({ x: e.clientX, y: e.clientY, node });
              }}
              onEdgeContextMenu={(e, edge) => {
                e.preventDefault();
                setNodeMenu(null);
                setEdgeMenu({ x: e.clientX, y: e.clientY, edge });
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
                setActiveDockPortal((p) => (p === "inspector" ? null : p));
              }}
              fitView
            >
              <Background
                id="major-grid"
                variant={BackgroundVariant.Lines}
                bgColor="var(--canvas-surface)"
                color="var(--canvas-grid)"
                gap={100}
                lineWidth={1}
              />
              <Background
                id="studio-dots"
                variant={BackgroundVariant.Dots}
                color="var(--canvas-dot)"
                gap={20}
                size={1.6}
              />
              <Controls position="bottom-left" />
              <MiniMap
                position="bottom-right"
                className="hidden sm:block"
                nodeColor="#4f46e5"
                maskColor="rgba(120, 120, 130, 0.14)"
              />
            </ReactFlow>
          )}

          {initialized && flows.length === 0 && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
              <div className="canvas-card pointer-events-auto flex max-w-sm flex-col items-center gap-3 rounded-2xl p-6 text-center shadow-xl">
                <div className="canvas-subcard flex h-12 w-12 items-center justify-center rounded-2xl text-indigo-600 dark:text-indigo-400">
                  <GitFork className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Create Your First Workflow
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Wire triggers, AI agents, conditional routers, and HTTP tools into a visual DAG.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCreateFlow}
                    disabled={creatingFlow}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create Workflow
                  </button>
                  <Link
                    href="/dashboard"
                    className="canvas-subcard rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:border-indigo-400 dark:text-zinc-200"
                  >
                    Deploy Blueprint
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Unified Bottom-Up Mac Genie Portal attached to Bottom Dock */}
        {geniePortalTransition((style, portal) =>
          portal ? (
            <animated.div
              style={{
                opacity: style.opacity,
                transformOrigin: "bottom center",
                transform: style.y.to(
                  (y) =>
                    `translateX(calc(-50% + ${style.x.get()}px)) translateY(${y}px) scale(${style.scaleX.get()}, ${style.scaleY.get()})`
                ),
              }}
              className="canvas-card absolute bottom-20 left-1/2 z-30 flex max-h-[min(520px,calc(100vh-140px))] w-[460px] max-w-[calc(100%-28px)] flex-col rounded-2xl p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3.5 dark:border-[#2C2C38]">
                <div className="flex items-center gap-2">
                  {portal === "nodes" && (
                    <Plus className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  )}
                  {portal === "runner" && (
                    <Play className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                  {portal === "inspector" && (
                    <SlidersHorizontal className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
                  )}
                  {portal === "api" && (
                    <Code2 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  )}
                  {portal === "runs" && (
                    <Activity className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  )}
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {portal === "nodes"
                      ? "Add Node onto Canvas"
                      : portal === "runner"
                      ? "DAG Runner (SSE)"
                      : portal === "inspector"
                      ? selectedNode
                        ? `Inspector · ${selectedNode.id}`
                        : selectedEdge
                        ? "Connection Inspector"
                        : "Inspector"
                      : portal === "runs"
                      ? `Runs · ${flowName || "Current Flow"}`
                      : "REST & SSE API"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDockPortal(null)}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-[#22222C] dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="no-scrollbar mt-4 flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto pr-1">
                {portal === "nodes" && (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Core Nodes
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {NODE_CATALOG.map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              type="button"
                              key={item.type}
                              onClick={() => addNode(item.type)}
                              className="flex items-start gap-3 rounded-xl border border-[#E4E2DA] bg-white p-3 text-left transition hover:border-indigo-400 dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-indigo-500"
                            >
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${item.color}`}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                                    {item.name}
                                  </span>
                                </div>
                                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                                  {item.description}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                          App Integrations (Slack, GitHub, n8n &amp; more)
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {APP_CONNECTOR_TILES.map((tile) => {
                          const busy = addingConnector === tile.toolName;
                          return (
                            <button
                              type="button"
                              key={tile.toolName}
                              disabled={Boolean(addingConnector)}
                              onClick={() => addConnectorNode(tile)}
                              className="flex items-center gap-2.5 rounded-xl border border-[#E4E2DA] bg-white p-2.5 text-left transition hover:border-indigo-400 disabled:opacity-60 dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-indigo-500"
                            >
                              <span className="canvas-card flex h-7 w-7 shrink-0 items-center justify-center rounded-lg p-1.5">
                                {busy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                                ) : (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={tile.iconUrl}
                                    alt={tile.label}
                                    className={`h-full w-full object-contain ${
                                      tile.invertOnDark ? "dark:invert" : ""
                                    }`}
                                  />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                                  {tile.label}
                                </div>
                                <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                                  {tile.subtitle}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {portal === "inspector" && (
                  <SpringHeight>
                    {selectedEdge ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                            {getNodeDisplayLabel(selectedEdge.source)} →{" "}
                            {getNodeDisplayLabel(selectedEdge.target)}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteEdgeById(selectedEdge.id)}
                            className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                          >
                            Remove Line
                          </button>
                        </div>
                        <CustomSelect
                          label="From (Source Node)"
                          value={selectedEdge.source}
                          onChange={(val) => {
                            const srcNode = nodes.find((n) => n.id === val);
                            const nextHandle =
                              srcNode?.type === "condition"
                                ? selectedEdge.sourceHandle === "false"
                                  ? "false"
                                  : "true"
                                : undefined;
                            updateEdgeById(selectedEdge.id, {
                              source: val,
                              sourceHandle: nextHandle,
                            });
                          }}
                          options={nodes
                            .filter((n) => n.type !== "output" && n.id !== selectedEdge.target)
                            .map((n) => ({
                              value: n.id,
                              label: String(n.data?.label || n.id),
                              sublabel: `${n.type} · ${n.id}`,
                            }))}
                        />
                        {nodes.find((n) => n.id === selectedEdge.source)?.type === "condition" && (
                          <CustomSelect
                            label="Condition Branch"
                            value={selectedEdge.sourceHandle === "false" ? "false" : "true"}
                            onChange={(val) =>
                              updateEdgeById(selectedEdge.id, {
                                sourceHandle: val,
                                label: val,
                              })
                            }
                            options={[
                              { value: "true", label: "true", sublabel: "When condition matches" },
                              { value: "false", label: "false", sublabel: "When condition does not match" },
                            ]}
                          />
                        )}
                        {nodes.find((n) => n.id === selectedEdge.source)?.type === "tool" && (
                          <CustomSelect
                            label="Tool Outcome Branch"
                            value={selectedEdge.sourceHandle === "error" ? "error" : "success"}
                            onChange={(val) =>
                              updateEdgeById(selectedEdge.id, {
                                sourceHandle: val === "error" ? "error" : undefined,
                                label: val === "error" ? "error" : undefined,
                                style: {
                                  stroke: val === "error" ? "#f43f5e" : "#52525b",
                                  strokeWidth: 2,
                                },
                              })
                            }
                            options={[
                              { value: "success", label: "Success (default)", sublabel: "When tool completes without error" },
                              { value: "error", label: "On Error (fallback)", sublabel: "When tool fails or returns HTTP 4xx/5xx" },
                            ]}
                          />
                        )}
                        <CustomSelect
                          label="To (Target Node)"
                          value={selectedEdge.target}
                          onChange={(val) => updateEdgeById(selectedEdge.id, { target: val })}
                          options={nodes
                            .filter((n) => n.type !== "trigger" && n.id !== selectedEdge.source)
                            .map((n) => ({
                              value: n.id,
                              label: String(n.data?.label || n.id),
                              sublabel: `${n.type} · ${n.id}`,
                            }))}
                        />
                        <CustomInput
                          label="Label (Optional)"
                          value={typeof selectedEdge.label === "string" ? selectedEdge.label : ""}
                          onChange={(val) =>
                            updateEdgeById(selectedEdge.id, { label: val || undefined })
                          }
                          placeholder="e.g. approved, fallback..."
                        />
                        <p className="text-[11px] text-zinc-400">
                          Tip: You can also drag a line&apos;s endpoint on the canvas to reroute it, or press Delete to remove it.
                        </p>
                      </div>
                    ) : !selectedNode ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Click any node or connection line on the canvas to edit or reroute it.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => deleteNodeById(selectedNode.id)}
                            className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                          >
                            Remove Node
                          </button>
                        </div>
                        <CustomInput
                          label="Label"
                          value={String(selectedNode.data.label ?? "")}
                          onChange={(val) => updateSelectedNodeData({ label: val })}
                        />
                        {selectedNode.type === "agent" && (
                          <>
                            <CustomSelect
                              label="Assigned Agent"
                              value={String(selectedNode.data.agentId ?? "")}
                              onChange={(val) => {
                                const ag = agentMap.get(val);
                                updateSelectedNodeData({
                                  agentId: val,
                                  agentName: ag?.name,
                                  agentModel: ag?.model,
                                });
                              }}
                              options={agents.map((a) => ({
                                value: a.id,
                                label: a.name,
                                sublabel: a.model,
                              }))}
                              placeholder="Select an agent..."
                            />
                            <CustomTextarea
                              label="Prompt Template ({{nodeId.output}})"
                              rows={4}
                              value={String(selectedNode.data.promptTemplate ?? "")}
                              onChange={(val) => updateSelectedNodeData({ promptTemplate: val })}
                              mono
                            />
                          </>
                        )}
                        {selectedNode.type === "condition" && (
                          <CustomInput
                            label="Condition (e.g. contains:risk)"
                            value={String(selectedNode.data.conditionExpr ?? "")}
                            onChange={(val) => updateSelectedNodeData({ conditionExpr: val })}
                            mono
                          />
                        )}
                        {selectedNode.type === "tool" && (() => {
                          const selectedTool = selectedNode.data.toolId
                            ? toolMap.get(String(selectedNode.data.toolId))
                            : undefined;
                          const schemaFields = getToolSchemaFields(selectedTool?.parameters);
                          const missingAuth = isToolMissingAuth(selectedTool);
                          return (
                            <>
                              <CustomSelect
                                label="Tool"
                                value={String(selectedNode.data.toolId ?? "")}
                                onChange={(val) => {
                                  const tl = toolMap.get(val);
                                  updateSelectedNodeData({
                                    toolId: val,
                                    toolName: tl?.name,
                                    toolMissingAuth: isToolMissingAuth(tl),
                                    toolArgsTemplate: buildToolArgsTemplate(tl?.parameters),
                                  });
                                }}
                                options={tools.map((t) => ({
                                  value: t.id,
                                  label: t.name,
                                  sublabel: t.description,
                                }))}
                                placeholder="Select a tool..."
                              />
                              {missingAuth && (
                                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                  <div>
                                    <span className="font-semibold">Auth token not configured.</span>{" "}
                                    This tool needs an Authorization header or it may fail when executed.{" "}
                                    <Link
                                      href="/integrations"
                                      className="font-medium underline hover:text-amber-950 dark:hover:text-amber-100"
                                    >
                                      Add token in Integrations
                                    </Link>
                                  </div>
                                </div>
                              )}
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                    JSON Arguments Template
                                  </span>
                                  {schemaFields.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateSelectedNodeData({
                                          toolArgsTemplate: buildToolArgsTemplate(
                                            selectedTool?.parameters
                                          ),
                                        })
                                      }
                                      className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                                    >
                                      Use schema template
                                    </button>
                                  )}
                                </div>
                                <CustomTextarea
                                  rows={5}
                                  value={String(selectedNode.data.toolArgsTemplate ?? "{}")}
                                  onChange={(val) =>
                                    updateSelectedNodeData({ toolArgsTemplate: val })
                                  }
                                  mono
                                />
                              </div>
                              {schemaFields.length > 0 && (
                                <div className="canvas-subcard space-y-2 rounded-xl p-3">
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                    Input Schema
                                  </div>
                                  <div className="space-y-2">
                                    {schemaFields.map((field) => (
                                      <div
                                        key={field.name}
                                        className="text-xs leading-snug text-zinc-600 dark:text-zinc-300"
                                      >
                                        <code className="text-[13px] font-semibold text-zinc-900 dark:text-white">
                                          {field.name}
                                        </code>
                                        {field.required && (
                                          <span className="ml-0.5 text-red-500">*</span>
                                        )}
                                        <span className="ml-1.5 rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                                          {field.type}
                                        </span>
                                        {field.description && (
                                          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                            {field.description}
                                          </p>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </>
                          );
                        })()}
                        {selectedNode.type === "output" && (
                          <CustomTextarea
                            label="Output Template (leave empty to pass through upstream)"
                            rows={3}
                            value={String(selectedNode.data.promptTemplate ?? "")}
                            onChange={(val) => updateSelectedNodeData({ promptTemplate: val })}
                            mono
                          />
                        )}
                        {(selectedNode.type === "condition" || selectedNode.type === "tool") && (
                          <div className="canvas-subcard space-y-2 rounded-xl p-3">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                              Outgoing Dots
                            </div>
                            {selectedNode.type === "condition" ? (
                              <div className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                                <div className="flex items-center gap-2">
                                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
                                  <span>Top — runs when condition matches</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500" />
                                  <span>Bottom — runs when condition fails</span>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                                <div className="flex items-center gap-2">
                                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-600" />
                                  <span>Top — success path (default)</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" />
                                  <span>Bottom — optional error fallback</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                        <SpringCollapse open={Boolean(runtimeByNode[selectedNode.id])} unmountOnExit>
                          {runtimeByNode[selectedNode.id] && (
                            <div className="canvas-subcard rounded-xl p-3">
                              <div className="mb-1.5 text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                Output ({runtimeByNode[selectedNode.id].status})
                              </div>
                              <div className="max-h-48 overflow-y-auto">
                                <FormattedOutput
                                  value={runtimeByNode[selectedNode.id].output}
                                  error={runtimeByNode[selectedNode.id].error}
                                />
                              </div>
                            </div>
                          )}
                        </SpringCollapse>
                        {(() => {
                          const outgoing = edges.filter((e) => e.source === selectedNode.id);
                          if (outgoing.length === 0) return null;
                          return (
                            <div className="canvas-subcard space-y-2 rounded-xl p-3">
                              <div className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                                Outgoing Lines ({outgoing.length})
                              </div>
                              {outgoing.map((edge) => (
                                <div
                                  key={edge.id}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E2DA] bg-white/70 px-2.5 py-1.5 text-xs dark:border-[#2C2C38] dark:bg-[#14141A]"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedNodeId(null);
                                      setSelectedEdgeId(edge.id);
                                    }}
                                    className="min-w-0 flex-1 truncate text-left font-medium text-zinc-700 hover:text-indigo-600 dark:text-zinc-200 dark:hover:text-indigo-400"
                                  >
                                    → {getNodeDisplayLabel(edge.target)}
                                    {edge.label ? ` (${String(edge.label)})` : ""}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteEdgeById(edge.id)}
                                    aria-label="Remove connection"
                                    className="shrink-0 text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
                                  >
                                    Remove
                                  </button>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </SpringHeight>
                )}

                {portal === "runner" && (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          Trigger Input
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            runInputDirtyRef.current = false;
                            setRunInput(defaultRunInput);
                          }}
                          className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          Reset sample
                        </button>
                      </div>
                      <CustomTextarea
                        rows={isStructuredRunInput ? 6 : 3}
                        value={runInput}
                        onChange={(val) => {
                          runInputDirtyRef.current = true;
                          setRunInput(val);
                        }}
                        mono={isStructuredRunInput}
                        placeholder="Enter workflow trigger input..."
                      />
                    </div>
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                      <strong>Note:</strong> Replace the sample{" "}
                      {inputFields.length === 1 ? "value" : "values"} (
                      {inputFields.map((field, idx) => (
                        <span key={field}>
                          {idx > 0 ? ", " : ""}
                          <code className="font-mono">{field}</code>
                        </span>
                      ))}
                      ) with your actual flow input before running.
                    </div>
                    <button
                      type="button"
                      onClick={handleRunFlow}
                      disabled={!selectedFlowId || running}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {running ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Executing DAG...
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" />
                          Run Workflow
                        </>
                      )}
                    </button>

                    <SpringCollapse open={Boolean(runError)} unmountOnExit>
                      {runError && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                          {runError}
                        </div>
                      )}
                    </SpringCollapse>

                    <div className="canvas-subcard flex-1 overflow-y-auto rounded-xl p-3.5">
                      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Final Workflow Output
                      </div>
                      {finalRunOutput ? (
                        <FormattedOutput value={finalRunOutput} />
                      ) : (
                        <p className="text-xs text-zinc-400">
                          Run the workflow to watch each node execute and stream output here.
                        </p>
                      )}
                    </div>
                  </>
                )}

                {portal === "runs" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        Showing runs for <strong className="text-zinc-900 dark:text-white">{flowName}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => selectedFlowId && fetchSelectedFlowRuns(selectedFlowId)}
                          disabled={loadingFlowRuns}
                          className="canvas-subcard inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-indigo-400 disabled:opacity-50 dark:text-zinc-200"
                        >
                          <RefreshCw className={`h-3 w-3 ${loadingFlowRuns ? "animate-spin" : ""}`} />
                          Refresh
                        </button>
                        {selectedFlowId && (
                          <Link
                            href={`/runs?flowId=${selectedFlowId}`}
                            className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Full Traces →
                          </Link>
                        )}
                      </div>
                    </div>

                    <InfiniteScrollList
                      items={displayedFlowRuns}
                      keyExtractor={(run) => run.id}
                      hasMore={flowRunsHasMore}
                      loadingMore={flowRunsLoadingMore}
                      onLoadMore={loadMoreSelectedFlowRuns}
                      loading={loadingFlowRuns}
                      skeletonCount={2}
                      className="space-y-2"
                      renderSkeleton={() => <Skeleton className="h-14 w-full rounded-xl" />}
                      emptyState={
                        <div className="canvas-subcard rounded-xl p-6 text-center text-xs text-zinc-400">
                          No runs yet for this workflow. Click <strong>Run</strong> or invoke its API endpoint.
                        </div>
                      }
                      renderItem={(run) => {
                        const dur =
                          run.completedAt && run.startedAt
                            ? new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()
                            : (run.nodeLogs ?? []).reduce((a, n) => a + (n.durationMs ?? 0), 0);
                        return (
                          <Link
                            href={`/runs?flowId=${selectedFlowId ?? ""}`}
                            className="canvas-subcard flex items-center justify-between rounded-xl p-3 transition hover:border-indigo-400"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {run.status === "COMPLETED" ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              ) : run.status === "RUNNING" ? (
                                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-600 dark:text-indigo-400" />
                              ) : (
                                <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-white">
                                  <span>{run.status}</span>
                                  <span className="font-mono text-[10px] font-normal text-zinc-500">
                                    {dur}ms · {run.nodeLogs?.length ?? 0} steps
                                  </span>
                                </div>
                                <div className="mt-0.5 flex items-center gap-1 text-[10px] text-zinc-400">
                                  <Clock className="h-2.5 w-2.5" />
                                  {new Date(run.startedAt).toLocaleString()}
                                </div>
                              </div>
                            </div>
                          </Link>
                        );
                      }}
                    />
                  </div>
                )}

                {portal === "api" && (
                  <div className="space-y-4">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Invoke <strong className="text-zinc-900 dark:text-white">{flowName}</strong> from any app or webhook.
                      Add <code className="text-sky-700 dark:text-sky-400">?stream=true</code> for SSE streaming.
                    </p>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        <span>Endpoint URL (POST)</span>
                        <button
                          type="button"
                          onClick={() => copySnippet("url", invokeEndpoint)}
                          className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          {copiedKey === "url" ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {copiedKey === "url" ? "Copied URL" : "Copy URL"}
                        </button>
                      </div>
                      <div className="canvas-subcard flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                        <span className="truncate select-all">{invokeEndpoint}</span>
                      </div>
                    </div>
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                      <strong>Note:</strong> Replace the sample{" "}
                      {inputFields.length === 1 ? "value" : "values"} (
                      {inputFields.map((field, idx) => (
                        <span key={field}>
                          {idx > 0 ? ", " : ""}
                          <code className="font-mono">{field}</code>
                        </span>
                      ))}
                      ) with your actual flow input before invoking.
                    </div>
                    <CodeBlock
                      code={curlSnippet}
                      language="bash"
                      title="cURL"
                      copyable
                      wrap={false}
                      preClassName="max-h-44"
                    />
                    <CodeBlock
                      code={jsSnippet}
                      language="typescript"
                      title="TypeScript / JavaScript"
                      copyable
                      wrap={false}
                      preClassName="max-h-44"
                    />
                  </div>
                )}
              </div>
            </animated.div>
          ) : null
        )}

        {/* Bottom-Center Figma/Canvas Action Dock */}
        <div className="canvas-card absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-2xl p-1.5 shadow-lg">
          <button
            type="button"
            data-tour="flows-add-node"
            onClick={() => setActiveDockPortal((p) => (p === "nodes" ? null : "nodes"))}
            aria-label="Add Node"
            aria-pressed={activeDockPortal === "nodes"}
            title="Add Node"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
              activeDockPortal === "nodes"
                ? "bg-indigo-600 text-white"
                : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-200 dark:hover:bg-white/[0.06] dark:hover:text-white"
            }`}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add Node</span>
          </button>

          <button
            type="button"
            data-tour="flows-run"
            onClick={() => setActiveDockPortal((p) => (p === "runner" ? null : "runner"))}
            aria-label="Run Workflow"
            aria-pressed={activeDockPortal === "runner"}
            title="Run Workflow"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
              activeDockPortal === "runner"
                ? "bg-emerald-600 text-white"
                : "text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
            }`}
          >
            <Play className="h-4 w-4" />
            <span className="hidden sm:inline">Run</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeDockPortal === "inspector") {
                setActiveDockPortal(null);
              } else {
                if (!selectedNodeId && nodes[0]) {
                  setSelectedNodeId(nodes[0].id);
                }
                if (selectedNodeId || nodes[0]) {
                  setActiveDockPortal("inspector");
                }
              }
            }}
            disabled={nodes.length === 0}
            aria-label="Node Inspector"
            aria-pressed={activeDockPortal === "inspector"}
            title="Node Inspector"
            className={`rounded-xl p-2 transition disabled:opacity-40 ${
              activeDockPortal === "inspector"
                ? "bg-indigo-600 text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveDockPortal((p) => (p === "api" ? null : "api"))}
            disabled={!selectedFlowId}
            aria-label="REST and SSE API"
            aria-pressed={activeDockPortal === "api"}
            title="REST & SSE API"
            className={`rounded-xl p-2 transition disabled:opacity-40 ${
              activeDockPortal === "api"
                ? "bg-sky-600 text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
            }`}
          >
            <Code2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeDockPortal === "runs") {
                setActiveDockPortal(null);
              } else {
                setActiveDockPortal("runs");
                if (selectedFlowId) fetchSelectedFlowRuns(selectedFlowId);
              }
            }}
            disabled={!selectedFlowId}
            aria-label="Flow Runs"
            aria-pressed={activeDockPortal === "runs"}
            title="Flow Runs"
            className={`rounded-xl p-2 transition disabled:opacity-40 ${
              activeDockPortal === "runs"
                ? "bg-indigo-600 text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
            }`}
          >
            <Activity className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={openPublishModal}
            disabled={!selectedFlowId}
            aria-label={selectedFlow?.isPublic ? "Public Template Settings" : "Template Visibility"}
            title={selectedFlow?.isPublic ? "Public Template — Click to manage" : "Private Flow — Click to publish as template"}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition disabled:opacity-40 ${
              selectedFlow?.isPublic
                ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                : "canvas-subcard text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
            }`}
          >
            {selectedFlow?.isPublic ? (
              <Globe className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Lock className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="hidden md:inline">
              {selectedFlow?.isPublic ? "Public Template" : "Private"}
            </span>
          </button>

          <div className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />

          <button
            type="button"
            onClick={() => handleSaveFlow()}
            disabled={saving}
            aria-label="Save Workflow"
            title="Save Workflow"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-white transition disabled:opacity-50 ${
              isDirty
                ? "bg-indigo-600 ring-2 ring-indigo-500/35 hover:bg-indigo-700"
                : "bg-indigo-600 hover:bg-indigo-700"
            }`}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : saveNotice ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{saveNotice || (saving ? "Saving" : "Save")}</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteFlow(true)}
            disabled={!selectedFlowId || deletingFlow}
            aria-label="Delete Workflow"
            title="Delete Workflow"
            className="rounded-xl p-2 text-zinc-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
          >
            {deletingFlow ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Node Right-Click Context Menu */}
      {nodeMenu && (
        <ContextMenu
          x={nodeMenu.x}
          y={nodeMenu.y}
          onClose={() => setNodeMenu(null)}
          items={[
            {
              label: "Inspect Node",
              icon: <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-700" />,
              onClick: () => {
                setSelectedNodeId(nodeMenu.node.id);
                setActiveDockPortal("inspector");
              },
            },
            {
              label: "Duplicate Node",
              icon: <Copy className="h-3.5 w-3.5 text-sky-600" />,
              onClick: () => duplicateNode(nodeMenu.node),
            },
            {
              label: "Delete Node",
              icon: <Trash2 className="h-3.5 w-3.5" />,
              danger: true,
              onClick: () => deleteNodeById(nodeMenu.node.id),
            },
          ]}
        />
      )}

      {/* Edge Right-Click Context Menu */}
      {edgeMenu && (
        <ContextMenu
          x={edgeMenu.x}
          y={edgeMenu.y}
          onClose={() => setEdgeMenu(null)}
          items={[
            {
              label: "Edit / Reroute Line",
              icon: <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-700" />,
              onClick: () => {
                setSelectedNodeId(null);
                setSelectedEdgeId(edgeMenu.edge.id);
                setActiveDockPortal("inspector");
              },
            },
            {
              label: "Delete Line",
              icon: <Trash2 className="h-3.5 w-3.5" />,
              danger: true,
              onClick: () => deleteEdgeById(edgeMenu.edge.id),
            },
          ]}
        />
      )}

      {/* Delete Workflow Confirmation */}
      <ConfirmDialog
        open={confirmDeleteFlow}
        title={`Delete workflow "${flowName}"?`}
        description={
          selectedFlow?.isPublic
            ? "This permanently removes the workflow graph, its execution logs, and removes it from the Marketplace. People may have already cloned this template, and their existing copies cannot be undone."
            : "This permanently removes the workflow graph and its execution logs."
        }
        confirmLabel="Delete Workflow"
        onConfirm={confirmDeleteCurrentFlow}
        onCancel={() => setConfirmDeleteFlow(false)}
      />

      {/* Template Visibility & Publish Modal */}
      <SpringModal
        open={publishModalOpen}
        onClose={() => !publishing && setPublishModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
              Template Visibility
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Control whether other FlowForge users can discover and clone this workflow in the Marketplace.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !publishing && setPublishModalOpen(false)}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <SpringCollapse open={Boolean(publishError)} unmountOnExit innerClassName="pb-4">
            {publishError && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                <span>{publishError}</span>
                {/upgrade to pro|free plan|limit/i.test(publishError) && (
                  <Link
                    href="/settings#billing"
                    className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Upgrade to Pro →
                  </Link>
                )}
              </div>
            )}
          </SpringCollapse>

          {/* Two-card tactile visibility selector */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDraftIsPublic(false)}
              className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition ${
                !draftIsPublic
                  ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600/20 dark:border-indigo-400 dark:bg-indigo-500/15"
                  : "border-[#E4E2DA] bg-white hover:border-zinc-300 dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-zinc-700"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-white">
                <Lock className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" />
                Private Flow
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Only visible in your personal workspace.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDraftIsPublic(true)}
              className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition ${
                draftIsPublic
                  ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600/20 dark:border-emerald-400 dark:bg-emerald-500/15"
                  : "border-[#E4E2DA] bg-white hover:border-zinc-300 dark:border-[#2C2C38] dark:bg-[#14141A] dark:hover:border-zinc-700"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-white">
                <Globe className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Public Template
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Listed in the Marketplace for anyone to clone.
              </p>
            </button>
          </div>

          <SpringCollapse open={draftIsPublic} innerClassName="pt-4">
            <div className="space-y-3.5 rounded-xl border border-[#EFECE6] bg-[#FAF9F5] p-3.5 dark:border-[#2C2C38] dark:bg-[#111116]">
              <CustomSelect
                label="Category"
                value={draftCategory}
                onChange={setDraftCategory}
                options={TEMPLATE_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />

              <CustomTextarea
                label="Template Summary"
                value={draftSummary}
                onChange={setDraftSummary}
                rows={3}
                placeholder="Describe what this workflow does and what users can expect..."
              />

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Prerequisites Preview
                </div>
                {derivedPrerequisites.models.length === 0 &&
                derivedPrerequisites.tools.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    No external AI providers or tools required.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {derivedPrerequisites.models.map((m) => (
                      <span
                        key={`model-${m}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E4E2DA] bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-[#2C2C38] dark:bg-[#191922] dark:text-zinc-200"
                      >
                        <AgentModelIcon model={m} className="h-3 w-3 shrink-0" />
                        {m}
                      </span>
                    ))}
                    {derivedPrerequisites.tools.map((t) => (
                      <span
                        key={`tool-${t.name}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E4E2DA] bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-[#2C2C38] dark:bg-[#191922] dark:text-zinc-200"
                      >
                        {t.type === "HTTP_WEBHOOK" ? (
                          <Webhook className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <Wrench className="h-3 w-3 shrink-0 text-sky-600 dark:text-sky-400" />
                        )}
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2.5 text-[11px] text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="space-y-0.5 leading-relaxed">
                    <p className="font-semibold text-emerald-950 dark:text-emerald-100">
                      Your API keys &amp; secrets stay 100% private
                    </p>
                    <p className="text-emerald-800/90 dark:text-emerald-200/85">
                      Others only receive the workflow layout, agent prompts, and tool schemas. Your
                      AI provider API keys and webhook secret headers are automatically stripped and
                      never shared.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </SpringCollapse>

          <div className="flex items-center justify-end gap-2.5 pt-4">
            <button
              type="button"
              disabled={publishing}
              onClick={() => setPublishModalOpen(false)}
              className="rounded-xl border border-[#E4E2DA] bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-[#2C2C38] dark:bg-[#14141A] dark:text-zinc-200 dark:hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={publishing}
              onClick={handlePublishSubmit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {publishing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {draftIsPublic
                ? selectedFlow?.isPublic
                  ? "Save Template"
                  : "Publish Template"
                : "Save Visibility"}
            </button>
          </div>
        </div>
      </SpringModal>

      {/* Irreversible Warning when switching Public -> Private */}
      <ConfirmDialog
        open={confirmMakePrivate}
        variant="warning"
        title="Make this template private?"
        description="People may have already used or cloned this template, and their existing copies cannot be undone. Making it private only removes it from the Marketplace for new users."
        confirmLabel="Make Private"
        onConfirm={() => executePublish(false)}
        onCancel={() => setConfirmMakePrivate(false)}
      />

      {/* Discard Unsaved Workflow Edits Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingSwitchFlowId)}
        title="Discard unsaved workflow edits?"
        description="You have unsaved changes on the current workflow. Switching flows will discard them."
        confirmLabel="Discard & Switch"
        onConfirm={() => {
          if (pendingSwitchFlowId) {
            const found = flows.find((f) => f.id === pendingSwitchFlowId);
            if (found) loadFlowIntoCanvas(found);
          }
          setPendingSwitchFlowId(null);
        }}
        onCancel={() => setPendingSwitchFlowId(null)}
      />
    </div>
  );
}
