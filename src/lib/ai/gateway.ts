import type { AiIntegration, Tool } from "@prisma/client";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import type { ToolCallRecord } from "@/lib/types";
import { executeTool } from "./tools-runtime";

export interface RunAgentOptions {
  systemPrompt: string;
  userPrompt: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
  tools?: Tool[];
  integration?: AiIntegration | null;
  userId?: string;
  signal?: AbortSignal;
  onToken?: (token: string) => void;
  onToolCall?: (record: ToolCallRecord) => void;
}

export interface RunAgentResult {
  output: string;
  toolCalls: ToolCallRecord[];
  tokensUsed: number;
  durationMs: number;
  provider: string;
  isSimulated: boolean;
}

type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
};

type AnthropicContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string };

type AnthropicMessage = {
  role: "user" | "assistant";
  content: string | AnthropicContentBlock[];
};

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

function combineSignals(parentSignal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return parentSignal ? AbortSignal.any([parentSignal, timeout]) : timeout;
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw signal.reason instanceof Error ? signal.reason : new Error("Aborted");
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason instanceof Error ? signal.reason : new Error("Aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  parentSignal?: AbortSignal,
  timeoutMs = 45_000,
  maxRetries = 2
): Promise<Response> {
  let lastRes: Response | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (parentSignal?.aborted) {
      throw parentSignal.reason instanceof Error ? parentSignal.reason : new Error("Aborted");
    }
    const res = await fetch(url, {
      ...init,
      signal: combineSignals(parentSignal, timeoutMs),
    });
    if (!RETRYABLE_STATUSES.has(res.status) || attempt === maxRetries) {
      return res;
    }
    lastRes = res;
    await res.body?.cancel().catch(() => {});
    const backoffMs = 500 * Math.pow(2, attempt) + Math.floor(Math.random() * 200);
    await sleepWithAbort(backoffMs, parentSignal);
  }
  return lastRes!;
}

async function runMockAgent(opts: RunAgentOptions): Promise<RunAgentResult> {
  const start = Date.now();
  const toolCalls: ToolCallRecord[] = [];

  const lower = opts.userPrompt.toLowerCase();
  if (opts.tools && opts.tools.length > 0) {
    const timeTool = opts.tools.find((t) => t.name === "get_current_time");
    const mathTool = opts.tools.find((t) => t.name === "calculate_math");

    if (timeTool && (lower.includes("time") || lower.includes("date") || lower.includes("today"))) {
      const exec = await executeTool(timeTool, { timezone: "UTC" }, opts.signal);
      const rec: ToolCallRecord = {
        id: `call_${Date.now()}`,
        name: timeTool.name,
        arguments: { timezone: "UTC" },
        result: exec.result,
        durationMs: exec.durationMs,
      };
      toolCalls.push(rec);
      opts.onToolCall?.(rec);
    } else if (mathTool && /\d+\s*[+\-*/]\s*\d+/.test(opts.userPrompt)) {
      const match = opts.userPrompt.match(/[\d+\-*/().\s]{3,}/);
      const expr = match ? match[0].trim() : "2 + 2";
      const exec = await executeTool(mathTool, { expression: expr }, opts.signal);
      const rec: ToolCallRecord = {
        id: `call_${Date.now()}`,
        name: mathTool.name,
        arguments: { expression: expr },
        result: exec.result,
        durationMs: exec.durationMs,
      };
      toolCalls.push(rec);
      opts.onToolCall?.(rec);
    }
  }

  const attachedToolNames = (opts.tools ?? []).map((t) => t.name);
  const toolSummary =
    toolCalls.length > 0
      ? `\n\n[Executed ${toolCalls.length} tool(s): ${toolCalls
          .map((t) => `${t.name} -> ${JSON.stringify(t.result)}`)
          .join("; ")}]`
      : attachedToolNames.length > 0
      ? `\n\n[Attached tools (${attachedToolNames.join(", ")}) require a live LLM provider integration (OpenAI-compatible / Ollama / Gemini / Anthropic) to invoke dynamically with arguments.]`
      : "";

  const simulated =
    `[FlowForge Simulator · ${opts.model}]\n` +
    `System Role: ${opts.systemPrompt.slice(0, 120)}${opts.systemPrompt.length > 120 ? "..." : ""}\n\n` +
    `Processed Input:\n"${opts.userPrompt.slice(0, 260)}${opts.userPrompt.length > 260 ? "..." : ""}"` +
    toolSummary +
    `\n\nStructured Output:\n• Key insight synthesized for downstream nodes.\n• Ready for handoff. (Add a Gemini, OpenAI, or Anthropic key in Integrations & Tools for live LLM responses.)`;

  const words = simulated.split(/(\s+)/);
  for (const w of words) {
    if (opts.signal?.aborted) {
      throw opts.signal.reason instanceof Error ? opts.signal.reason : new Error("Aborted");
    }
    opts.onToken?.(w);
    await sleepWithAbort(12, opts.signal);
  }

  return {
    output: simulated,
    toolCalls,
    tokensUsed: Math.ceil(simulated.length / 4),
    durationMs: Date.now() - start,
    provider: "mock",
    isSimulated: true,
  };
}

async function runGeminiAgent(
  opts: RunAgentOptions,
  apiKey: string,
  baseUrl: string
): Promise<RunAgentResult> {
  const start = Date.now();
  const model = opts.model || opts.integration?.defaultModel || "gemini-3.5-flash-lite";
  const cleanBase = (baseUrl || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");
  const toolsByName = new Map((opts.tools ?? []).map((t) => [t.name, t]));

  const functionDeclarations = (opts.tools ?? []).map((t) => {
    const params = t.parameters as Record<string, unknown> | null;
    const props = (params?.properties ?? {}) as Record<string, unknown>;
    return {
      name: t.name,
      description: t.description,
      ...(Object.keys(props).length > 0 ? { parameters: params } : {}),
    };
  });

  const contents: Array<{ role: "user" | "model"; parts: Array<Record<string, unknown>> }> = [
    { role: "user", parts: [{ text: opts.userPrompt }] },
  ];

  const allToolCalls: ToolCallRecord[] = [];
  let totalTokens = 0;

  for (let turn = 0; turn < 5; turn++) {
    const canStream = turn === 4 || functionDeclarations.length === 0;
    const action = canStream ? "streamGenerateContent?alt=sse&" : "generateContent?";
    const url = `${cleanBase}/models/${encodeURIComponent(model)}:${action}key=${encodeURIComponent(apiKey)}`;

    const res = await fetchWithRetry(
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: opts.systemPrompt }] },
          contents,
          generationConfig: {
            temperature: opts.temperature ?? 0.7,
            maxOutputTokens: opts.maxTokens ?? 2048,
          },
          ...(functionDeclarations.length > 0
            ? { tools: [{ functionDeclarations }] }
            : {}),
        }),
      },
      opts.signal
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    if (canStream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalText = "";
      let streamTokens = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            const parts = json.candidates?.[0]?.content?.parts ?? [];
            for (const part of parts) {
              if (typeof part.text === "string" && part.text.length > 0) {
                finalText += part.text;
                opts.onToken?.(part.text);
              }
            }
            if (json.usageMetadata?.totalTokenCount) {
              streamTokens = json.usageMetadata.totalTokenCount;
            }
          } catch {
            // ignore partial SSE chunk
          }
        }
      }

      totalTokens += streamTokens;

      return {
        output: finalText,
        toolCalls: allToolCalls,
        tokensUsed: totalTokens || Math.ceil(finalText.length / 4),
        durationMs: Date.now() - start,
        provider: "gemini",
        isSimulated: false,
      };
    }

    const data = await res.json();
    if (data.usageMetadata?.totalTokenCount) {
      totalTokens += data.usageMetadata.totalTokenCount;
    }

    const parts: Array<Record<string, unknown>> =
      data.candidates?.[0]?.content?.parts ?? [];
    const fnCalls = parts.filter((p) => p.functionCall);

    if (fnCalls.length > 0) {
      contents.push({ role: "model", parts });
      const responseParts: Array<Record<string, unknown>> = [];

      for (const part of fnCalls) {
        const fc = part.functionCall as { name: string; args?: Record<string, unknown> };
        const toolDef = toolsByName.get(fc.name);
        let result: unknown = { error: `Tool "${fc.name}" not found` };
        let durationMs = 0;

        if (toolDef) {
          const exec = await executeTool(toolDef, fc.args ?? {}, opts.signal);
          result = exec.result;
          durationMs = exec.durationMs;
        }

        const record: ToolCallRecord = {
          id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: fc.name,
          arguments: fc.args ?? {},
          result,
          durationMs,
        };
        allToolCalls.push(record);
        opts.onToolCall?.(record);

        responseParts.push({
          functionResponse: {
            name: fc.name,
            response: { result },
          },
        });
      }

      contents.push({ role: "user", parts: responseParts });
      continue;
    }

    const text = parts
      .map((p) => (typeof p.text === "string" ? p.text : ""))
      .join("");
    if (text) opts.onToken?.(text);

    return {
      output: text,
      toolCalls: allToolCalls,
      tokensUsed: totalTokens || Math.ceil(text.length / 4),
      durationMs: Date.now() - start,
      provider: "gemini",
      isSimulated: false,
    };
  }

  return {
    output: "Max tool-calling iterations reached.",
    toolCalls: allToolCalls,
    tokensUsed: totalTokens,
    durationMs: Date.now() - start,
    provider: "gemini",
    isSimulated: false,
  };
}

async function runAnthropicAgent(
  opts: RunAgentOptions,
  apiKey: string,
  baseUrl: string
): Promise<RunAgentResult> {
  const start = Date.now();
  const cleanBase = (baseUrl || "https://api.anthropic.com/v1").replace(/\/$/, "");
  const model = opts.model || opts.integration?.defaultModel || "claude-3-5-sonnet-latest";
  const toolsByName = new Map((opts.tools ?? []).map((t) => [t.name, t]));

  const anthropicTools = (opts.tools ?? []).map((t) => ({
    name: t.name,
    description: t.description,
    input_schema:
      t.parameters && typeof t.parameters === "object"
        ? t.parameters
        : { type: "object", properties: {} },
  }));

  const messages: AnthropicMessage[] = [{ role: "user", content: opts.userPrompt }];
  const allToolCalls: ToolCallRecord[] = [];
  let totalTokens = 0;

  for (let turn = 0; turn < 5; turn++) {
    const canStream = turn === 4 || anthropicTools.length === 0;
    const res = await fetchWithRetry(
      `${cleanBase}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          system: opts.systemPrompt,
          max_tokens: opts.maxTokens ?? 2048,
          temperature: opts.temperature ?? 0.7,
          messages,
          ...(anthropicTools.length > 0 ? { tools: anthropicTools } : {}),
          stream: canStream,
        }),
      },
      opts.signal
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${errText}`);
    }

    if (canStream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalText = "";
      let inputTokens = 0;
      let outputTokens = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            if (json.type === "content_block_delta" && json.delta?.type === "text_delta") {
              const deltaText = json.delta.text;
              if (typeof deltaText === "string" && deltaText.length > 0) {
                finalText += deltaText;
                opts.onToken?.(deltaText);
              }
            } else if (json.type === "message_start" && json.message?.usage?.input_tokens) {
              inputTokens = json.message.usage.input_tokens;
            } else if (json.type === "message_delta" && json.usage?.output_tokens) {
              outputTokens = json.usage.output_tokens;
            }
          } catch {
            // ignore partial SSE chunk
          }
        }
      }

      totalTokens += inputTokens + outputTokens;

      return {
        output: finalText,
        toolCalls: allToolCalls,
        tokensUsed: totalTokens || Math.ceil(finalText.length / 4),
        durationMs: Date.now() - start,
        provider: "anthropic",
        isSimulated: false,
      };
    }

    const data = await res.json();
    totalTokens += (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0);

    const contentBlocks: AnthropicContentBlock[] = Array.isArray(data.content) ? data.content : [];
    const toolUses = contentBlocks.filter(
      (b): b is Extract<AnthropicContentBlock, { type: "tool_use" }> => b.type === "tool_use"
    );

    if (toolUses.length > 0) {
      messages.push({ role: "assistant", content: contentBlocks });
      const toolResults: AnthropicContentBlock[] = [];

      for (const tu of toolUses) {
        const toolDef = toolsByName.get(tu.name);
        let result: unknown = { error: `Tool "${tu.name}" not found` };
        let durationMs = 0;

        if (toolDef) {
          const exec = await executeTool(toolDef, tu.input ?? {}, opts.signal);
          result = exec.result;
          durationMs = exec.durationMs;
        }

        const record: ToolCallRecord = {
          id: tu.id || `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: tu.name,
          arguments: tu.input ?? {},
          result,
          durationMs,
        };
        allToolCalls.push(record);
        opts.onToolCall?.(record);

        toolResults.push({
          type: "tool_result",
          tool_use_id: tu.id,
          content: JSON.stringify(result),
        });
      }

      messages.push({ role: "user", content: toolResults });
      continue;
    }

    const text = contentBlocks
      .filter((c): c is Extract<AnthropicContentBlock, { type: "text" }> => c.type === "text")
      .map((c) => c.text)
      .join("");
    if (text) opts.onToken?.(text);

    return {
      output: text,
      toolCalls: allToolCalls,
      tokensUsed: totalTokens || Math.ceil(text.length / 4),
      durationMs: Date.now() - start,
      provider: "anthropic",
      isSimulated: false,
    };
  }

  return {
    output: "Max tool-calling iterations reached.",
    toolCalls: allToolCalls,
    tokensUsed: totalTokens,
    durationMs: Date.now() - start,
    provider: "anthropic",
    isSimulated: false,
  };
}

export async function runAgentCompletion(opts: RunAgentOptions): Promise<RunAgentResult> {
  const start = Date.now();

  let integration = opts.integration ?? null;
  if (!integration && opts.userId) {
    integration = await prisma.aiIntegration.findFirst({
      where: { userId: opts.userId, isDefault: true },
    });
  }

  const baseUrl = (integration?.baseUrl || process.env.AI_BASE_URL || "").replace(/\/$/, "");
  const rawStoredKey = integration?.apiKey || process.env.AI_API_KEY || "";
  const apiKey = rawStoredKey ? decryptSecret(rawStoredKey) : "";
  const provider = integration?.provider || (apiKey || baseUrl ? "openai-compatible" : "mock");

  if (provider === "mock") {
    return runMockAgent(opts);
  }

  const effectiveOpts: RunAgentOptions = { ...opts, integration };

  if (provider === "gemini") {
    if (!apiKey) return runMockAgent(effectiveOpts);
    return runGeminiAgent(effectiveOpts, apiKey, baseUrl);
  }

  if (provider === "anthropic") {
    if (!apiKey) return runMockAgent(effectiveOpts);
    return runAnthropicAgent(effectiveOpts, apiKey, baseUrl);
  }

  if (!baseUrl) {
    return runMockAgent(effectiveOpts);
  }

  let isLocalEndpoint = false;
  try {
    const parsedHost = new URL(baseUrl).hostname.toLowerCase();
    isLocalEndpoint =
      parsedHost === "localhost" ||
      parsedHost === "127.0.0.1" ||
      parsedHost === "::1" ||
      parsedHost === "0.0.0.0" ||
      parsedHost === "host.docker.internal" ||
      parsedHost.endsWith(".local");
  } catch {
    isLocalEndpoint = false;
  }

  if (!apiKey && !isLocalEndpoint) {
    return runMockAgent(effectiveOpts);
  }

  const toolsByName = new Map((opts.tools ?? []).map((t) => [t.name, t]));
  const openAiTools = (opts.tools ?? []).map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters:
        t.parameters && typeof t.parameters === "object"
          ? t.parameters
          : { type: "object", properties: {} },
    },
  }));

  const messages: ChatMessage[] = [
    { role: "system", content: opts.systemPrompt },
    { role: "user", content: opts.userPrompt },
  ];

  const allToolCalls: ToolCallRecord[] = [];
  let totalTokens = 0;

  for (let turn = 0; turn < 5; turn++) {
    const isFinalStreamCandidate = turn === 4 || openAiTools.length === 0;
    const res = await fetchWithRetry(
      `${baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: opts.model || integration?.defaultModel || "gpt-4o-mini",
          messages,
          temperature: opts.temperature ?? 0.7,
          max_tokens: opts.maxTokens ?? 2048,
          ...(openAiTools.length > 0 ? { tools: openAiTools, tool_choice: "auto" } : {}),
          stream: isFinalStreamCandidate,
          ...(isFinalStreamCandidate ? { stream_options: { include_usage: true } } : {}),
        }),
      },
      opts.signal
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`AI Gateway error (${res.status}): ${errText}`);
    }

    if (isFinalStreamCandidate && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalText = "";
      let streamTokens = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            const delta = json.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta.length > 0) {
              finalText += delta;
              opts.onToken?.(delta);
            }
            if (json.usage?.total_tokens) {
              streamTokens = json.usage.total_tokens;
            }
          } catch {
            // ignore partial SSE chunk
          }
        }
      }

      totalTokens += streamTokens;

      return {
        output: finalText,
        toolCalls: allToolCalls,
        tokensUsed: totalTokens || Math.ceil(finalText.length / 4),
        durationMs: Date.now() - start,
        provider,
        isSimulated: false,
      };
    }

    const data = await res.json();
    const choice = data.choices?.[0];
    totalTokens += data.usage?.total_tokens ?? 0;
    const msg = choice?.message;

    if (msg?.tool_calls && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
      messages.push({
        role: "assistant",
        content: msg.content ?? null,
        tool_calls: msg.tool_calls,
      });

      for (const tc of msg.tool_calls) {
        const fnName = tc.function?.name;
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(tc.function?.arguments || "{}");
        } catch {
          parsedArgs = {};
        }

        const toolDef = toolsByName.get(fnName);
        let result: unknown = { error: `Tool "${fnName}" not found` };
        let durationMs = 0;

        if (toolDef) {
          const exec = await executeTool(toolDef, parsedArgs, opts.signal);
          result = exec.result;
          durationMs = exec.durationMs;
        }

        const record: ToolCallRecord = {
          id: tc.id || `call_${Date.now()}`,
          name: fnName,
          arguments: parsedArgs,
          result,
          durationMs,
        };
        allToolCalls.push(record);
        opts.onToolCall?.(record);

        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      }
      continue;
    }

    const content = msg?.content ?? "";
    if (content) {
      opts.onToken?.(content);
    }
    return {
      output: content,
      toolCalls: allToolCalls,
      tokensUsed: totalTokens || Math.ceil(content.length / 4),
      durationMs: Date.now() - start,
      provider,
      isSimulated: false,
    };
  }

  return {
    output: "Max tool-calling iterations reached.",
    toolCalls: allToolCalls,
    tokensUsed: totalTokens,
    durationMs: Date.now() - start,
    provider,
    isSimulated: false,
  };
}
