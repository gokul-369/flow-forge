"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  Bot,
  Check,
  Code2,
  Copy,
  GitFork,
  Loader2,
  Play,
  PlayCircle,
  Plus,
  Save,
  SlidersHorizontal,
  TerminalSquare,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { FlowNodeCard, type RuntimeNodeStatus } from "./FlowNodeCard";
import { consumeSseStream } from "@/lib/sse";
import type { FlowNodeData, FlowNodeType, SseEvent } from "@/lib/types";
import { CustomInput } from "@/components/ui/CustomInput";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CustomTextarea } from "@/components/ui/CustomTextarea";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { animated, useTransition } from "@react-spring/web";
import { useAppDispatch, useAppSelector } from "@/store";
import { removeFlow, upsertFlow, type StudioWorkflow } from "@/store/studioSlice";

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
    description: "Entry point that receives the initial user or webhook payload.",
    category: "Entry",
    icon: PlayCircle,
    color: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  },
  {
    type: "agent",
    name: "AI Agent",
    description: "Runs an LLM agent with its system prompt, model, and attached tools.",
    category: "Intelligence",
    icon: Bot,
    color: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  },
  {
    type: "condition",
    name: "Condition Branch",
    description: "Routes execution along True or False handles based on upstream output.",
    category: "Logic",
    icon: GitFork,
    color: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  },
  {
    type: "tool",
    name: "Tool Execution",
    description: "Directly invokes a built-in utility or HTTP webhook with JSON args.",
    category: "Action",
    icon: Wrench,
    color: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  },
  {
    type: "output",
    name: "Final Output",
    description: "Formats and emits the final response returned by the workflow API.",
    category: "Exit",
    icon: TerminalSquare,
    color: "border-purple-500/30 bg-purple-500/10 text-purple-300",
  },
];

export function FlowCanvas() {
  const dispatch = useAppDispatch();
  const { flows, agents, tools, initialized } = useAppSelector((s) => s.studio);

  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(null);
  const [flowName, setFlowName] = useState("");

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Action loaders & modals
  const [saving, setSaving] = useState(false);
  const [creatingFlow, setCreatingFlow] = useState(false);
  const [deletingFlow, setDeletingFlow] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [addNodeModalOpen, setAddNodeModalOpen] = useState(false);

  const [nodeMenu, setNodeMenu] = useState<{
    x: number;
    y: number;
    node: Node;
  } | null>(null);
  const [confirmDeleteFlow, setConfirmDeleteFlow] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Runner state
  const [runInput, setRunInput] = useState(
    "Design a rollout plan for an internal AI code review assistant."
  );
  const [running, setRunning] = useState(false);
  const [runtimeByNode, setRuntimeByNode] = useState<Record<string, NodeRuntimeState>>({});
  const [finalRunOutput, setFinalRunOutput] = useState<string>("");

  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const toolMap = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);

  const loadFlowIntoCanvas = useCallback(
    (flow: StudioWorkflow) => {
      setSelectedFlowId(flow.id);
      setFlowName(flow.name);
      setSelectedNodeId(null);
      setRuntimeByNode({});
      setFinalRunOutput("");

      setNodes(
        (flow.nodes ?? []).map((n) => ({
          id: n.id,
          type: n.type,
          position: n.position,
          data: {
            ...n.data,
            nodeType: n.type,
            agentName: n.data.agentId ? agentMap.get(n.data.agentId)?.name : undefined,
            toolName: n.data.toolId ? toolMap.get(n.data.toolId)?.name : undefined,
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
            (e.sourceHandle === "true" || e.sourceHandle === "false"
              ? e.sourceHandle
              : undefined),
          animated: true,
          style: { stroke: "#818cf8", strokeWidth: 2 },
        }))
      );
    },
    [agentMap, setEdges, setNodes, toolMap]
  );

  useEffect(() => {
    if (initialized && flows.length > 0 && !selectedFlowId) {
      loadFlowIntoCanvas(flows[0]);
    }
  }, [flows, initialized, loadFlowIntoCanvas, selectedFlowId]);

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
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            animated: true,
            label:
              connection.sourceHandle === "true" || connection.sourceHandle === "false"
                ? connection.sourceHandle
                : undefined,
            style: { stroke: "#818cf8", strokeWidth: 2 },
          },
          eds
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
      position: { x: 240 + Math.random() * 180, y: 120 + Math.random() * 140 },
      data: {
        label: defaultLabel,
        nodeType: type,
        agentId: type === "agent" ? agents[0]?.id : undefined,
        agentName: type === "agent" ? agents[0]?.name : undefined,
        toolId: type === "tool" ? tools[0]?.id : undefined,
        toolName: type === "tool" ? tools[0]?.name : undefined,
        conditionExpr: type === "condition" ? "contains:risk" : undefined,
        promptTemplate: type === "agent" || type === "output" ? "{{input}}" : undefined,
        status: "idle",
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
    setAddNodeModalOpen(false);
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
  }

  function deleteNodeById(nodeId: string) {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  }

  async function handleSaveFlow() {
    if (!selectedFlowId) return;
    setSaving(true);
    setSaveNotice(null);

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
          name: flowName,
          nodes: payloadNodes,
          edges: payloadEdges,
        }),
      });

      if (res.ok) {
        const updated: StudioWorkflow = await res.json();
        dispatch(upsertFlow(updated));
        setSaveNotice("Saved");
        setTimeout(() => setSaveNotice(null), 2000);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateFlow() {
    setCreatingFlow(true);
    try {
      const res = await fetch("/api/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Workflow ${flows.length + 1}` }),
      });
      if (res.ok) {
        const created: StudioWorkflow = await res.json();
        dispatch(upsertFlow(created));
        loadFlowIntoCanvas(created);
      }
    } finally {
      setCreatingFlow(false);
    }
  }

  async function confirmDeleteCurrentFlow() {
    if (!selectedFlowId) return;
    setDeletingFlow(true);
    try {
      const res = await fetch(`/api/flows/${selectedFlowId}`, { method: "DELETE" });
      if (res.ok) {
        const remaining = flows.filter((f) => f.id !== selectedFlowId);
        dispatch(removeFlow(selectedFlowId));
        if (remaining[0]) {
          loadFlowIntoCanvas(remaining[0]);
        } else {
          setSelectedFlowId(null);
          setNodes([]);
          setEdges([]);
        }
      }
    } finally {
      setDeletingFlow(false);
    }
  }

  async function handleRunFlow() {
    if (!selectedFlowId || running) return;
    await handleSaveFlow();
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
            setFinalRunOutput(
              typeof evt.output === "string"
                ? evt.output
                : JSON.stringify(evt.output, null, 2)
            );
          }
        }
      );
    } finally {
      setRunning(false);
    }
  }

  const nodeTrayTransition = useTransition(addNodeModalOpen, {
    from: { opacity: 0, x: -24 },
    enter: { opacity: 1, x: 0 },
    leave: { opacity: 0, x: -24 },
    config: { tension: 360, friction: 28 },
  });

  const apiTrayTransition = useTransition(apiModalOpen, {
    from: { opacity: 0, x: 24 },
    enter: { opacity: 1, x: 0 },
    leave: { opacity: 0, x: 24 },
    config: { tension: 360, friction: 28 },
  });

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  function updateSelectedNodeData(patch: Record<string, unknown>) {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n))
    );
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const invokeEndpoint = `${origin}/api/v1/flows/${selectedFlowId ?? "<flow-id>"}/invoke`;

  const curlSnippet = `curl -X POST "${invokeEndpoint}" \\
  -H "Content-Type: application/json" \\
  -d '{"input": "Summarize Q4 AI roadmap"}'`;

  const jsSnippet = `const res = await fetch("${invokeEndpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ input: "Summarize Q4 AI roadmap" }),
});
const data = await res.json();
console.log(data.output);`;

  function copySnippet(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Top Toolbar */}
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#0d0d13] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-56">
            <CustomSelect
              value={selectedFlowId ?? ""}
              onChange={(val) => {
                const found = flows.find((f) => f.id === val);
                if (found) loadFlowIntoCanvas(found);
              }}
              options={flows.map((f) => ({ value: f.id, label: f.name }))}
              placeholder="Select workflow..."
            />
          </div>

          <div className="w-48">
            <CustomInput
              value={flowName}
              onChange={setFlowName}
              placeholder="Workflow name"
            />
          </div>

          <button
            type="button"
            onClick={handleCreateFlow}
            disabled={creatingFlow}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
          >
            {creatingFlow ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {creatingFlow ? "Creating..." : "New Flow"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {saveNotice && (
            <span className="text-xs font-medium text-emerald-400">{saveNotice}</span>
          )}
          <button
            type="button"
            onClick={() => setAddNodeModalOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              addNodeModalOpen
                ? "border-[#7C5CFF] bg-[#7C5CFF]/25 text-white"
                : "border-indigo-500/30 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Node
          </button>
          <button
            type="button"
            onClick={() => setApiModalOpen((o) => !o)}
            disabled={!selectedFlowId}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition disabled:opacity-40 ${
              apiModalOpen
                ? "border-cyan-400 bg-cyan-500/25 text-white"
                : "border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            API Endpoint
          </button>
          <button
            type="button"
            onClick={handleSaveFlow}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {saving ? "Saving..." : "Save"}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteFlow(true)}
            disabled={!selectedFlowId || deletingFlow}
            className="rounded-xl border border-zinc-800 p-2 text-zinc-400 hover:border-red-500/40 hover:text-red-400 disabled:opacity-40"
            title="Delete Workflow"
          >
            {deletingFlow ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main Split: Canvas + Right Runner/Inspector */}
      <div className="flex flex-1 flex-col lg:flex-row" style={{ minHeight: "calc(100vh - 115px)" }}>
        <div className="relative flex-1 bg-[#09090d]" style={{ minHeight: "480px" }}>
          {!initialized ? (
            <div className="h-full p-8">
              <Skeleton className="h-full min-h-[420px] w-full rounded-2xl" />
            </div>
          ) : (
            <>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
                onNodeContextMenu={(e, node) => {
                  e.preventDefault();
                  setNodeMenu({ x: e.clientX, y: e.clientY, node });
                }}
                onPaneClick={() => setSelectedNodeId(null)}
                fitView
              >
                <Background color="#222230" gap={22} />
                <Controls />
                <MiniMap nodeColor="#6366f1" maskColor="rgba(9, 9, 13, 0.78)" />
              </ReactFlow>

              {/* Inline Non-Blocking Add Node Slider Panel */}
              {nodeTrayTransition((style, isOpen) =>
                isOpen ? (
                  <animated.div
                    style={{
                      opacity: style.opacity,
                      transform: style.x.to((x) => `translateX(${x}px)`),
                    }}
                    className="glass-panel absolute top-3 left-3 bottom-3 z-20 flex w-72 flex-col rounded-2xl p-4 shadow-2xl"
                  >
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                      <div>
                        <h3 className="text-sm font-semibold text-white">Node Palette</h3>
                        <p className="text-[11px] text-zinc-400">Click to insert onto canvas</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAddNodeModalOpen(false)}
                        className="rounded-lg p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
                      {NODE_CATALOG.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            type="button"
                            key={item.type}
                            onClick={() => addNode(item.type)}
                            className="flex w-full items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-left transition hover:border-[#7C5CFF]/60 hover:bg-white/[0.07]"
                          >
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${item.color}`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-semibold text-white">
                                  {item.name}
                                </span>
                                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] text-zinc-400">
                                  {item.category}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                                {item.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </animated.div>
                ) : null
              )}

              {/* Inline Non-Blocking API Endpoint Slider Panel */}
              {apiTrayTransition((style, isOpen) =>
                isOpen ? (
                  <animated.div
                    style={{
                      opacity: style.opacity,
                      transform: style.x.to((x) => `translateX(${x}px)`),
                    }}
                    className="glass-panel absolute top-3 right-3 bottom-3 z-20 flex w-[440px] max-w-[calc(100%-24px)] flex-col rounded-2xl p-5 shadow-2xl"
                  >
                    <div className="flex items-start justify-between border-b border-white/[0.08] pb-3.5">
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          Invoke &ldquo;{flowName}&rdquo; via REST API
                        </h3>
                        <p className="mt-1 text-[11px] text-zinc-400">
                          Add <code className="text-cyan-300">?stream=true</code> for SSE streaming.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setApiModalOpen(false)}
                        className="rounded-lg p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-300">
                          <span>cURL</span>
                          <button
                            type="button"
                            onClick={() => copySnippet("curl", curlSnippet)}
                            className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
                          >
                            {copiedKey === "curl" ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedKey === "curl" ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-black/50 p-3 font-mono text-[11px] text-zinc-200">
                          {curlSnippet}
                        </pre>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-300">
                          <span>TypeScript / JavaScript</span>
                          <button
                            type="button"
                            onClick={() => copySnippet("js", jsSnippet)}
                            className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
                          >
                            {copiedKey === "js" ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedKey === "js" ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-black/50 p-3 font-mono text-[11px] text-zinc-200">
                          {jsSnippet}
                        </pre>
                      </div>
                    </div>
                  </animated.div>
                ) : null
              )}
            </>
          )}
        </div>

        {/* Right Panel: Node Inspector + Live DAG Runner */}
        <aside className="flex w-full flex-col border-t border-zinc-800/80 bg-[#0d0d13] p-4 lg:w-[410px] lg:border-t-0 lg:border-l">
          {selectedNode ? (
            <div className="mb-6 space-y-3.5 border-b border-zinc-800 pb-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  Node Inspector ({selectedNode.id})
                </h3>
                <button
                  type="button"
                  onClick={() => deleteNodeById(selectedNode.id)}
                  className="text-xs text-red-400 hover:underline"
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
                    rows={3}
                    value={String(selectedNode.data.promptTemplate ?? "")}
                    onChange={(val) => updateSelectedNodeData({ promptTemplate: val })}
                    mono
                  />
                </>
              )}

              {selectedNode.type === "condition" && (
                <CustomInput
                  label="Condition (e.g. contains:risk, length>100)"
                  value={String(selectedNode.data.conditionExpr ?? "")}
                  onChange={(val) => updateSelectedNodeData({ conditionExpr: val })}
                  mono
                />
              )}

              {selectedNode.type === "tool" && (
                <>
                  <CustomSelect
                    label="Tool"
                    value={String(selectedNode.data.toolId ?? "")}
                    onChange={(val) => {
                      const tl = toolMap.get(val);
                      updateSelectedNodeData({
                        toolId: val,
                        toolName: tl?.name,
                      });
                    }}
                    options={tools.map((t) => ({
                      value: t.id,
                      label: t.name,
                      sublabel: t.description,
                    }))}
                    placeholder="Select a tool..."
                  />
                  <CustomTextarea
                    label="JSON Arguments Template"
                    rows={3}
                    value={String(selectedNode.data.toolArgsTemplate ?? "{}")}
                    onChange={(val) => updateSelectedNodeData({ toolArgsTemplate: val })}
                    mono
                  />
                </>
              )}

              {selectedNode.type === "output" && (
                <CustomTextarea
                  label="Output Template ({{agent-2.output}})"
                  rows={2}
                  value={String(selectedNode.data.promptTemplate ?? "")}
                  onChange={(val) => updateSelectedNodeData({ promptTemplate: val })}
                  mono
                />
              )}

              {runtimeByNode[selectedNode.id] && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3">
                  <div className="mb-1 text-[11px] font-semibold uppercase text-zinc-400">
                    Node Output ({runtimeByNode[selectedNode.id].status})
                  </div>
                  <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] text-zinc-200">
                    {runtimeByNode[selectedNode.id].error ||
                      runtimeByNode[selectedNode.id].output}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="mb-4 rounded-xl border border-dashed border-zinc-800 p-3 text-xs text-zinc-500">
              Click any node to inspect, or <strong className="text-zinc-300">right-click</strong>{" "}
              any node for context actions.
            </div>
          )}

          {/* DAG Runner */}
          <div className="flex flex-1 flex-col space-y-3">
            <h3 className="text-sm font-semibold text-white">DAG Runner (SSE)</h3>
            <CustomTextarea
              rows={3}
              value={runInput}
              onChange={setRunInput}
              placeholder="Enter workflow trigger input..."
            />
            <button
              type="button"
              onClick={handleRunFlow}
              disabled={!selectedFlowId || running}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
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

            <div className="flex-1 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Final Workflow Output
              </div>
              {finalRunOutput ? (
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-100">
                  {finalRunOutput}
                </pre>
              ) : (
                <p className="text-xs text-zinc-500">
                  Run the workflow to watch each node execute and stream its output here.
                </p>
              )}
            </div>
          </div>
        </aside>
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
              icon: <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-400" />,
              onClick: () => setSelectedNodeId(nodeMenu.node.id),
            },
            {
              label: "Duplicate Node",
              icon: <Copy className="h-3.5 w-3.5 text-sky-400" />,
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

      {/* Delete Workflow Confirmation */}
      <ConfirmDialog
        open={confirmDeleteFlow}
        title={`Delete workflow "${flowName}"?`}
        description="This permanently removes the workflow graph and its execution logs from Neon PostgreSQL."
        confirmLabel="Delete Workflow"
        onConfirm={confirmDeleteCurrentFlow}
        onCancel={() => setConfirmDeleteFlow(false)}
      />

    </div>
  );
}
