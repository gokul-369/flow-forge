import type { Tool } from "@prisma/client";

function evaluateSimpleMath(expression: string): number {
  const sanitized = expression.replace(/[^0-9+\-*/().\s]/g, "");
  if (!sanitized || sanitized !== expression.trim()) {
    throw new Error("Invalid math expression: only numbers and + - * / ( ) are allowed.");
  }
  const fn = new Function(`"use strict"; return (${sanitized});`);
  const result = fn();
  if (typeof result !== "number" || !Number.isFinite(result)) {
    throw new Error("Expression did not evaluate to a finite number.");
  }
  return result;
}

export async function executeTool(
  tool: Tool,
  args: Record<string, unknown>
): Promise<{ result: unknown; durationMs: number }> {
  const start = Date.now();

  try {
    if (tool.type === "BUILTIN") {
      if (tool.name === "get_current_time") {
        const tz = typeof args.timezone === "string" ? args.timezone : "UTC";
        const now = new Date();
        return {
          result: {
            iso: now.toISOString(),
            formatted: now.toLocaleString("en-US", { timeZone: tz }),
            timezone: tz,
          },
          durationMs: Date.now() - start,
        };
      }

      if (tool.name === "calculate_math") {
        const expr = String(args.expression ?? "");
        return {
          result: { expression: expr, value: evaluateSimpleMath(expr) },
          durationMs: Date.now() - start,
        };
      }

      if (tool.name === "fetch_json") {
        const url = String(args.url ?? "");
        if (!url.startsWith("https://") && !url.startsWith("http://")) {
          throw new Error("URL must start with http:// or https://");
        }
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        const text = await res.text();
        let data: unknown = text;
        try {
          data = JSON.parse(text);
        } catch {
          // keep text
        }
        return {
          result: { status: res.status, data },
          durationMs: Date.now() - start,
        };
      }

      throw new Error(`Unknown built-in tool: ${tool.name}`);
    }

    if (tool.type === "HTTP_WEBHOOK") {
      const cfg = (tool.config ?? {}) as {
        url?: string;
        method?: string;
        headers?: Record<string, string>;
      };
      if (!cfg.url) {
        throw new Error(`HTTP_WEBHOOK tool "${tool.name}" is missing config.url`);
      }
      const method = (cfg.method ?? "POST").toUpperCase();
      const res = await fetch(cfg.url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(cfg.headers ?? {}),
        },
        body: method === "GET" ? undefined : JSON.stringify(args),
        signal: AbortSignal.timeout(10000),
      });
      const text = await res.text();
      let parsed: unknown = text;
      try {
        parsed = JSON.parse(text);
      } catch {
        // keep text
      }
      return {
        result: { status: res.status, data: parsed },
        durationMs: Date.now() - start,
      };
    }

    throw new Error(`Unsupported tool type: ${tool.type}`);
  } catch (err) {
    return {
      result: { error: err instanceof Error ? err.message : String(err) },
      durationMs: Date.now() - start,
    };
  }
}
