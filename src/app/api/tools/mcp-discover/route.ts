import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { assertSafeExternalUrl } from "@/lib/ai/tools-runtime";

const discoverSchema = z.object({
  url: z.string().url(),
  authHeader: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = discoverSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid MCP server URL is required." }, { status: 400 });
  }

  try {
    await assertSafeExternalUrl(parsed.data.url);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "User-Agent": "FlowForge-MCP/1.0",
    };
    const rawAuth = parsed.data.authHeader?.trim();
    if (rawAuth) {
      headers.Authorization = rawAuth.includes(" ") ? rawAuth : `Bearer ${rawAuth}`;
    }

    const res = await fetch(parsed.data.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      }),
      signal: AbortSignal.timeout(10000),
    });

    const text = await res.text();
    if (!res.ok) {
      return NextResponse.json(
        { error: `MCP server returned HTTP ${res.status}` },
        { status: 502 },
      );
    }

    let payload: Record<string, unknown> | null = null;
    if (text.includes("data:")) {
      const lines = text
        .split("\n")
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trim())
        .filter(Boolean);
      for (let i = lines.length - 1; i >= 0; i--) {
        try {
          payload = JSON.parse(lines[i]) as Record<string, unknown>;
          break;
        } catch {
          // continue
        }
      }
    } else {
      payload = JSON.parse(text) as Record<string, unknown>;
    }

    const resultObj = (payload?.result ?? {}) as { tools?: unknown[] };
    const tools = Array.isArray(resultObj.tools) ? resultObj.tools : [];
    return NextResponse.json({ tools });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to connect to MCP server." },
      { status: 400 },
    );
  }
}
