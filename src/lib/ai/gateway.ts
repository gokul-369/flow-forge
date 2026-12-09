import type { AiIntegration, Tool } from "@prisma/client";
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
  onToken?: (token: string) => void;
  onToolCall?: (record: ToolCallRecord) => void;
}

export interface RunAgentResult {
  output: string;
  toolCalls: ToolCallRecord[];
  tokensUsed: number;
  durationMs: number;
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

async function runMockAgent(opts: RunAgentOptions): Promise<RunAgentResult> {
  const start = Date.now();
  const toolCalls: ToolCallRecord[] = [];

  const lower = opts.userPrompt.toLowerCase();
  if (opts.tools && opts.tools.length > 0) {
    const timeTool = opts.tools.find((t) => t.name === "get_current_time");
    const mathTool = opts.tools.find((t) => t.name === "calculate_math");

    if (timeTool && (lower.includes("time") || lower.includes("date") || lower.includes("today"))) {
      const exec = await executeTool(timeTool, { timezone: "UTC" });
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
      const exec = await executeTool(mathTool, { expression: expr });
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

  const toolSummary =
    toolCalls.length > 0
      ? `\n\n[Executed ${toolCalls.length} tool(s): ${toolCalls
          .map((t) => `${t.name} -> ${JSON.stringify(t.result)}`)
          .join("; ")}]`
      : "";

  const simulated =
    `[FlowForge Simulator · ${opts.model}]\n` +
    `System Role: ${opts.systemPrompt.slice(0, 120)}${opts.systemPrompt.length > 120 ? "..." : ""}\n\n` +
    `Processed Input:\n"${opts.userPrompt.slice(0, 260)}${opts.userPrompt.length > 260 ? "..." : ""}"` +
    toolSummary +
    `\n\nStructured Output:\n• Key insight synthesized for downstream nodes.\n• Ready for handoff. (Add a Gemini, OpenAI, or Anthropic key in AI & Tools for live LLM responses.)`;

  const words = simulated.split(/(\s+)/);
  for (const w of words) {
    opts.onToken?.(w);
    await new Promise((r) => setTimeout(r, 12));
  }

  return {
    output: simulated,
    toolCalls,
    tokensUsed: Math.ceil(simulated.length / 4),
    durationMs: Date.now() - start,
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

    const res = await fetch(url, {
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
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    if (canStream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalText = "";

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
              totalTokens = json.usageMetadata.totalTokenCount;
            }
          } catch {
            // ignore partial SSE chunk
          }
        }
      }

      return {
        output: finalText,
        toolCalls: allToolCalls,
        tokensUsed: totalTokens || Math.ceil(finalText.length / 4),
        durationMs: Date.now() - start,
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
          const exec = await executeTool(toolDef, fc.args ?? {});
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
    };
  }

  return {
    output: "Max tool-calling iterations reached.",
    toolCalls: allToolCalls,
    tokensUsed: totalTokens,
    durationMs: Date.now() - start,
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

  const res = await fetch(`${cleanBase}/messages`, {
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
      messages: [{ role: "user", content: opts.userPrompt }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const text = (data.content ?? [])
    .filter((c: { type: string }) => c.type === "text")
    .map((c: { text: string }) => c.text)
    .join("");
  if (text) opts.onToken?.(text);

  return {
    output: text,
    toolCalls: [],
    tokensUsed: (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0),
    durationMs: Date.now() - start,
  };
}

export async function runAgentCompletion(opts: RunAgentOptions): Promise<RunAgentResult> {
  const start = Date.now();
  const baseUrl = (opts.integration?.baseUrl || process.env.AI_BASE_URL || "").replace(/\/$/, "");
  const apiKey = opts.integration?.apiKey || process.env.AI_API_KEY || "";
  const provider = opts.integration?.provider || (apiKey ? "openai-compatible" : "mock");

  if (provider === "mock" || !apiKey) {
    return runMockAgent(opts);
  }

  if (provider === "gemini") {
    return runGeminiAgent(opts, apiKey, baseUrl);
  }

  if (provider === "anthropic") {
    return runAnthropicAgent(opts, apiKey, baseUrl);
  }

  if (!baseUrl) {
    return runMockAgent(opts);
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
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: opts.model || opts.integration?.defaultModel || "gpt-4o-mini",
        messages,
        temperature: opts.temperature ?? 0.7,
        max_tokens: opts.maxTokens ?? 2048,
        ...(openAiTools.length > 0 ? { tools: openAiTools, tool_choice: "auto" } : {}),
        stream: isFinalStreamCandidate,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`AI Gateway error (${res.status}): ${errText}`);
    }

    if (isFinalStreamCandidate && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalText = "";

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
              totalTokens = json.usage.total_tokens;
            }
          } catch {
            // ignore partial SSE chunk
          }
        }
      }

      return {
        output: finalText,
        toolCalls: allToolCalls,
        tokensUsed: totalTokens || Math.ceil(finalText.length / 4),
        durationMs: Date.now() - start,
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
          const exec = await executeTool(toolDef, parsedArgs);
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
    };
  }

  return {
    output: "Max tool-calling iterations reached.",
    toolCalls: allToolCalls,
    tokensUsed: totalTokens,
    durationMs: Date.now() - start,
  };
}
