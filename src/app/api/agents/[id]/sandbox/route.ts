import { z } from "zod";
import { prisma } from "@/lib/db";
import { runAgentCompletion } from "@/lib/ai/gateway";
import { getCurrentUser } from "@/lib/auth";

const sandboxRequestSchema = z.object({
  input: z.string().trim().min(1, "Input prompt is required"),
  systemPrompt: z.string().optional(),
  model: z.string().min(1).optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(64).max(32000).optional(),
  toolIds: z.array(z.string()).optional(),
  integrationId: z.string().nullable().optional(),
});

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

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON request body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const parsed = sandboxRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({
        error: parsed.error.issues[0]?.message || "Validation failed",
        details: parsed.error.flatten(),
      }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const body = parsed.data;
  const input = body.input;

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

  const systemPrompt = body.systemPrompt ?? agent.systemPrompt;
  const model = body.model ?? agent.model;
  const temperature = body.temperature ?? agent.temperature;
  const maxTokens = body.maxTokens ?? agent.maxTokens;

  let tools = agent.tools.map((at) => at.tool);
  if (body.toolIds !== undefined) {
    tools = await prisma.tool.findMany({
      where: {
        id: { in: body.toolIds },
        OR: [{ userId: null }, { userId: user.id }],
      },
    });
  }

  let integration = agent.integration;
  if (body.integrationId !== undefined) {
    if (body.integrationId === null) {
      integration = null;
    } else if (body.integrationId !== agent.integrationId) {
      integration = await prisma.aiIntegration.findFirst({
        where: { id: body.integrationId, userId: user.id },
      });
      if (!integration) {
        return new Response(
          JSON.stringify({ error: "Selected AI integration not found" }),
          {
            status: 404,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
    }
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
          userId: user.id,
          signal: req.signal,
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
            isSimulated: result.isSimulated,
          },
        });

        send({
          type: "complete",
          run: savedRun,
          output: result.output,
          toolCalls: result.toolCalls,
          tokensUsed: result.tokensUsed,
          durationMs: result.durationMs,
          provider: result.provider,
          isSimulated: result.isSimulated,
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
