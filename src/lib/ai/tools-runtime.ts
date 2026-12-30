import dns from "node:dns/promises";
import net from "node:net";
import type { Tool } from "@prisma/client";
import { decryptToolConfig } from "@/lib/crypto";

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  return false;
}

function isBlockedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (net.isIPv4(normalized)) {
    return isBlockedIpv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) {
      return true;
    }
    const v4Mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4Mapped) return isBlockedIpv4(v4Mapped[1]);
    return false;
  }
  return true;
}

/**
 * Validates that an outbound URL targets a public http(s) host and not localhost,
 * loopback, link-local metadata, or private RFC1918 networks.
 */
export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are allowed");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname) {
    throw new Error("URL must include a hostname");
  }

  const allowLocalhostForTests =
    process.env.NODE_ENV !== "production" &&
    (process.env.FLOWFORGE_ALLOW_LOCALHOST_FOR_TESTS === "1" ||
      process.env.FLOWFORGE_ALLOW_LOCAL_URLS === "1");

  if (
    allowLocalhostForTests &&
    (hostname === "127.0.0.1" || hostname === "::1" || hostname === "localhost")
  ) {
    return parsed;
  }

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata.google.internal"
  ) {
    throw new Error(`Blocked internal or local hostname: ${hostname}`);
  }

  if (net.isIP(hostname) !== 0) {
    if (isBlockedIp(hostname)) {
      throw new Error(`Blocked private or loopback IP address: ${hostname}`);
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    for (const rec of records) {
      if (isBlockedIp(rec.address)) {
        throw new Error(`Hostname "${hostname}" resolved to blocked IP ${rec.address}`);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("blocked IP")) {
      throw err;
    }
    // Allow fetch to surface DNS resolution errors naturally if lookup fails
  }

  return parsed;
}

function combineTimeoutSignal(signal: AbortSignal | undefined, ms: number): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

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
  args: Record<string, unknown>,
  signal?: AbortSignal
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
        const safeUrl = await assertSafeExternalUrl(url);
        const res = await fetch(safeUrl.toString(), {
          signal: combineTimeoutSignal(signal, 8000),
        });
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
      const cfg = decryptToolConfig(tool.config) as {
        url?: string;
        method?: string;
        headers?: Record<string, string>;
        bodyTemplate?: unknown;
      };
      if (!cfg.url) {
        throw new Error(`HTTP_WEBHOOK tool "${tool.name}" is missing config.url`);
      }
      const consumedArgKeys = new Set<string>();
      const interpolateText = (raw: string, jsonEscape = false) =>
        raw.replace(/\{\{([^}]+)\}\}/g, (_, k: string) => {
          const key = k.trim();
          consumedArgKeys.add(key);
          const val = args[key];
          if (val === undefined || val === null) return "";
          const str = typeof val === "string" ? val : JSON.stringify(val);
          return jsonEscape ? JSON.stringify(str).slice(1, -1) : str;
        });

      const resolvedUrl = interpolateText(cfg.url);
      await assertSafeExternalUrl(resolvedUrl);

      const method = (cfg.method ?? "POST").toUpperCase();
      const normalizedHeaders: Record<string, string> = {};
      for (const [key, val] of Object.entries(cfg.headers ?? {})) {
        let resolvedVal = typeof val === "string" ? interpolateText(val) : String(val ?? "");
        if (key.toLowerCase() === "authorization") {
          const trimmed = resolvedVal.trim();
          if (trimmed && !trimmed.includes(" ")) {
            resolvedVal = `Bearer ${trimmed}`;
          }
        }
        normalizedHeaders[key] = resolvedVal;
      }

      const hasBody = method !== "GET" && method !== "HEAD";
      let requestBody: string | undefined;
      if (hasBody) {
        if (typeof cfg.bodyTemplate === "string" && cfg.bodyTemplate.trim()) {
          requestBody = interpolateText(cfg.bodyTemplate, true);
        } else if (
          cfg.bodyTemplate &&
          typeof cfg.bodyTemplate === "object"
        ) {
          requestBody = interpolateText(JSON.stringify(cfg.bodyTemplate), true);
        } else {
          const bodyPayload: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(args)) {
            if (!consumedArgKeys.has(k)) bodyPayload[k] = v;
          }
          requestBody = JSON.stringify(bodyPayload);
        }
      }

      const fetchHeaders = {
        ...(hasBody ? { "Content-Type": "application/json" } : {}),
        "User-Agent": "FlowForge-Agent/1.0",
        ...normalizedHeaders,
      };

      const reqSignal = combineTimeoutSignal(signal, 10000);
      const res = await fetch(resolvedUrl, {
        method,
        headers: fetchHeaders,
        body: requestBody,
        signal: reqSignal,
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

    if (tool.type === "MCP_SERVER") {
      const cfg = decryptToolConfig(tool.config) as {
        url?: string;
        toolName?: string;
        headers?: Record<string, string>;
      };
      if (!cfg.url) {
        throw new Error(`MCP_SERVER tool "${tool.name}" is missing config.url`);
      }
      await assertSafeExternalUrl(cfg.url);

      const normalizedHeaders: Record<string, string> = { ...(cfg.headers ?? {}) };
      for (const key of Object.keys(normalizedHeaders)) {
        if (key.toLowerCase() === "authorization") {
          const val = normalizedHeaders[key].trim();
          if (val && !val.includes(" ")) {
            normalizedHeaders[key] = `Bearer ${val}`;
          }
        }
      }

      const rpcBody = {
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: {
          name: cfg.toolName || tool.name,
          arguments: args,
        },
      };

      const res = await fetch(cfg.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          "User-Agent": "FlowForge-MCP/1.0",
          ...normalizedHeaders,
        },
        body: JSON.stringify(rpcBody),
        signal: combineTimeoutSignal(signal, 15000),
      });

      const rawText = await res.text();
      if (!res.ok) {
        throw new Error(`MCP server returned HTTP ${res.status}: ${rawText.slice(0, 300)}`);
      }

      let rpcPayload: Record<string, unknown> | null = null;
      const contentType = res.headers.get("content-type") ?? "";
      if (contentType.includes("text/event-stream") || rawText.startsWith("event:") || rawText.startsWith("data:")) {
        const dataLines = rawText
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trim())
          .filter(Boolean);
        for (let i = dataLines.length - 1; i >= 0; i--) {
          try {
            rpcPayload = JSON.parse(dataLines[i]) as Record<string, unknown>;
            break;
          } catch {
            // continue searching
          }
        }
      } else {
        try {
          rpcPayload = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          return { result: { status: res.status, data: rawText }, durationMs: Date.now() - start };
        }
      }

      if (rpcPayload?.error) {
        const errObj = rpcPayload.error as { message?: string };
        throw new Error(errObj?.message || "MCP tools/call returned an error");
      }

      return {
        result: { status: res.status, data: rpcPayload?.result ?? rpcPayload ?? rawText },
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
