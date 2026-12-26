import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPlanLimits } from "@/lib/plans";
import { executeWorkflowDag } from "@/lib/engine/dag-runner";
import type { SseEvent } from "@/lib/types";

function safeTokenEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const url = new URL(req.url);

  const authHeader = req.headers.get("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerKey = req.headers.get("x-api-key")?.trim() ?? "";
  const queryToken = url.searchParams.get("token")?.trim() ?? "";
  const providedToken = bearerToken || headerKey || queryToken;

  const wf = await prisma.workflow.findUnique({
    where: { id },
    select: {
      id: true,
      apiToken: true,
      user: { select: { email: true, plan: true } },
    },
  });
  if (!wf) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }

  const expectedToken = wf.apiToken || process.env.FLOWFORGE_API_KEY || "";
  if (!expectedToken) {
    return NextResponse.json(
      { error: "No API token configured for this flow. Generate one in the Flow Canvas API tab." },
      { status: 401 }
    );
  }
  if (!providedToken || !safeTokenEqual(providedToken, expectedToken)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limits = getPlanLimits(wf.user?.plan, wf.user?.email);
  if (!limits.canUseRestApiInvoke) {
    return NextResponse.json(
      {
        error: "REST API workflow invocation requires a Pro plan.",
        code: "PLAN_LIMIT_REACHED",
      },
      { status: 402 }
    );
  }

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
