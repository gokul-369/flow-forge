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
      const usedUrlKeys = new Set<string>();
      const resolvedUrl = cfg.url.replace(/\{\{([^}]+)\}\}/g, (_, k: string) => {
        const key = k.trim();
        usedUrlKeys.add(key);
        const val = args[key];
        return val !== undefined && val !== null ? String(val) : "";
      });
      const method = (cfg.method ?? "POST").toUpperCase();
      const normalizedHeaders: Record<string, string> = { ...(cfg.headers ?? {}) };
      if (normalizedHeaders.Authorization && !normalizedHeaders.Authorization.includes(" ")) {
        normalizedHeaders.Authorization = `Bearer ${normalizedHeaders.Authorization}`;
      }

      let bodyPayload: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(args)) {
        if (!usedUrlKeys.has(k)) bodyPayload[k] = v;
      }

      // Support structured GitHub PR Review payload from an upstream AI agent
      if (typeof bodyPayload.reviewPayload === "string") {
        const raw = bodyPayload.reviewPayload.trim();
        const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
        const jsonCandidate = fenced ? fenced[1].trim() : raw;
        let parsedReview: Record<string, unknown> | null = null;
        try {
          parsedReview = JSON.parse(jsonCandidate) as Record<string, unknown>;
        } catch {
          parsedReview = null;
        }
        if (parsedReview && typeof parsedReview.body === "string") {
          const validComments = Array.isArray(parsedReview.comments)
            ? parsedReview.comments
                .filter(
                  (c): c is { path: string; line: number; body: string } =>
                    Boolean(c) &&
                    typeof (c as Record<string, unknown>).path === "string" &&
                    typeof (c as Record<string, unknown>).line === "number" &&
                    typeof (c as Record<string, unknown>).body === "string"
                )
                .map((c) => ({
                  path: c.path,
                  line: c.line,
                  side: "RIGHT",
                  body: c.body,
                }))
            : [];
          bodyPayload = {
            event:
              parsedReview.event === "APPROVE" ||
              parsedReview.event === "REQUEST_CHANGES" ||
              parsedReview.event === "COMMENT"
                ? parsedReview.event
                : "COMMENT",
            body: parsedReview.body,
            ...(validComments.length > 0 ? { comments: validComments } : {}),
          };
        } else {
          bodyPayload = {
            event: "COMMENT",
            body: raw,
          };
        }
      }

      const fetchHeaders = {
        "Content-Type": "application/json",
        "User-Agent": "FlowForge-Agent/1.0",
        ...normalizedHeaders,
      };

      let res = await fetch(resolvedUrl, {
        method,
        headers: fetchHeaders,
        body: method === "GET" ? undefined : JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(10000),
      });

      // Handle GitHub PR Review 422 gracefully:
      // 1) Cannot APPROVE or REQUEST_CHANGES on your own PR -> retry as COMMENT (keeping inline comments!)
      // 2) Invalid inline line/path -> retry without inline comments
      if (
        res.status === 422 &&
        method === "POST" &&
        resolvedUrl.includes("/pulls/") &&
        resolvedUrl.endsWith("/reviews")
      ) {
        const errText = await res.text();
        if (
          errText.toLowerCase().includes("own pull request") &&
          bodyPayload.event !== "COMMENT"
        ) {
          bodyPayload = { ...bodyPayload, event: "COMMENT" };
          res = await fetch(resolvedUrl, {
            method,
            headers: fetchHeaders,
            body: JSON.stringify(bodyPayload),
            signal: AbortSignal.timeout(10000),
          });
        }
        if (res.status === 422 && Array.isArray(bodyPayload.comments)) {
          res = await fetch(resolvedUrl, {
            method,
            headers: fetchHeaders,
            body: JSON.stringify({
              event: bodyPayload.event ?? "COMMENT",
              body: bodyPayload.body,
            }),
            signal: AbortSignal.timeout(10000),
          });
        }
      }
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
