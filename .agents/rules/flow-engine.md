---
trigger: glob
globs: "src/lib/engine/**/*.ts, src/app/api/flows/**/*.ts, src/app/api/v1/flows/**/*.ts, src/components/FlowCanvas.tsx, src/lib/types.ts, src/lib/sse.ts"
description: "Apply when changing workflow graph shapes, validation, execution, branching, run persistence, or streaming events."
---

# Workflow engine rules

- Treat `FlowNode`, `FlowEdge`, and `SseEvent` in `src/lib/types.ts` as shared contracts for persisted graphs, the canvas, execution, and the SSE client.
- Validate persisted node/edge JSON with `validateWorkflowGraph` before execution. Preserve duplicate-ID, node-type, edge-reference, self-loop, and cycle checks.
- When adding a node type, update the shared types, validator allowlist, canvas node renderer/catalog, and runtime handling together.
- Preserve DAG ordering, condition true/false edge semantics, cancellation, bounded concurrency, and persisted run/node statuses.
- Keep emitted event names and payloads aligned with `SseEvent` and `consumeSseStream`; update both producer and consumer when changing the contract.
- Preserve existing `{{...}}` interpolation and condition-expression behavior unless the task explicitly changes it. Cover changed branches and failure paths with focused tests when a test setup is available.
