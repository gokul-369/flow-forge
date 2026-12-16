import { NextResponse } from "next/server";
import { executeWorkflowDag } from "@/lib/engine/dag-runner";
import type { SseEvent } from "@/lib/types";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const expectedKey = process.env.FLOWFORGE_API_KEY;
  if (!expectedKey) {
    return NextResponse.json(
      { error: "Public workflow invocation is disabled: FLOWFORGE_API_KEY is not configured." },
      { status: 503 }
    );
  }

  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${expectedKey}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const wantStream = url.searchParams.get("stream") === "true";
  const body = await req.json().catch(() => ({}));
  const input =
    typeof body.input === "string"
      ? body.input
      : body.input !== undefined
      ? JSON.stringify(body.input)
      : Object.keys(body).length > 0
      ? JSON.stringify(body)
      : "";

  if (wantStream) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: unknown) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        };
        try {
          await executeWorkflowDag({
            workflowId: id,
            input,
            signal: req.signal,
            emit: send,
          });
        } catch (err) {
          send({
            type: "run:complete",
            runId: "",
            status: "FAILED",
            output: { error: err instanceof Error ? err.message : String(err) },
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  const startedAt = Date.now();
  let runId = "";
  let status: "COMPLETED" | "FAILED" = "COMPLETED";
  let output: unknown = null;
  const nodeTraces: Array<{
    nodeId: string;
    durationMs?: number;
    tokensUsed?: number;
    error?: string;
  }> = [];

  try {
    await executeWorkflowDag({
      workflowId: id,
      input,
      signal: req.signal,
      emit: (evt: SseEvent) => {
        if (evt.type === "run:start") runId = evt.runId;
        if (evt.type === "node:complete") {
          nodeTraces.push({
            nodeId: evt.nodeId,
            durationMs: evt.durationMs,
            tokensUsed: evt.tokensUsed,
          });
        }
        if (evt.type === "node:error") {
          nodeTraces.push({ nodeId: evt.nodeId, error: evt.error });
        }
        if (evt.type === "run:complete") {
          status = evt.status;
          output = evt.output;
        }
      },
    });

    return NextResponse.json(
      {
        runId,
        workflowId: id,
        status,
        output,
        durationMs: Date.now() - startedAt,
        nodeTraces,
      },
      { status: status === "COMPLETED" ? 200 : 500 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 400 }
    );
  }
}
