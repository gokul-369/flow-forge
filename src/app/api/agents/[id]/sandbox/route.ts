import { prisma } from "@/lib/db";
import { runAgentCompletion } from "@/lib/ai/gateway";
import { getCurrentUser } from "@/lib/auth";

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
  const body = await req.json();
  const input = String(body.input ?? "").trim();

  if (!input) {
    return new Response(JSON.stringify({ error: "Input prompt is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const agent = await prisma.agent.findFirst({
    where: { id, userId: user.id },
    include: {
      integration: true,
      tools: { include: { tool: true } },
    },
  });

  if (!agent) {
    return new Response(JSON.stringify({ error: "Agent not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Allow live testing unsaved editor overrides
  const systemPrompt =
    typeof body.systemPrompt === "string" ? body.systemPrompt : agent.systemPrompt;
  const model = typeof body.model === "string" ? body.model : agent.model;
  const temperature =
    typeof body.temperature === "number" ? body.temperature : agent.temperature;
  const maxTokens =
    typeof body.maxTokens === "number" ? body.maxTokens : agent.maxTokens;

  let tools = agent.tools.map((at) => at.tool);
  if (Array.isArray(body.toolIds)) {
    tools = await prisma.tool.findMany({ where: { id: { in: body.toolIds } } });
  }

  let integration = agent.integration;
  if (typeof body.integrationId === "string" && body.integrationId !== agent.integrationId) {
    integration = await prisma.aiIntegration.findUnique({
      where: { id: body.integrationId },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        const result = await runAgentCompletion({
          systemPrompt,
          userPrompt: input,
          model,
          temperature,
          maxTokens,
          tools,
          integration,
          onToken: (token) => send({ type: "token", token }),
          onToolCall: (toolCall) => send({ type: "tool_call", toolCall }),
        });

        const savedRun = await prisma.sandboxRun.create({
          data: {
            agentId: agent.id,
            input,
            output: result.output,
            toolCalls: result.toolCalls as object,
            tokensUsed: result.tokensUsed,
            durationMs: result.durationMs,
            status: "COMPLETED",
          },
        });

        send({
          type: "complete",
          run: savedRun,
          output: result.output,
          toolCalls: result.toolCalls,
          tokensUsed: result.tokensUsed,
          durationMs: result.durationMs,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await prisma.sandboxRun.create({
          data: {
            agentId: agent.id,
            input,
            status: "FAILED",
            error: message,
          },
        });
        send({ type: "error", error: message });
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
