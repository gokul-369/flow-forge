import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { executeWorkflowDag } from "@/lib/engine/dag-runner";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { id } = await params;
  const owned = await prisma.workflow.findFirst({ where: { id, userId: user.id } });
  if (!owned) {
    return new Response(JSON.stringify({ error: "Workflow not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const body = await req.json().catch(() => ({}));
  const input = String(body.input ?? "");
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
