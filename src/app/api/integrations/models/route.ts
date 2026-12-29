import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { getModelsForProvider } from "@/lib/models";
import { assertSafeExternalUrl } from "@/lib/ai/tools-runtime";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  let provider = String(body.provider ?? "");
  let baseUrl = String(body.baseUrl ?? "");
  let apiKey = String(body.apiKey ?? "");

  if (typeof body.integrationId === "string" && body.integrationId) {
    const intg = await prisma.aiIntegration.findFirst({
      where: { id: body.integrationId, userId: user.id },
    });
    if (intg) {
      provider = intg.provider;
      baseUrl = intg.baseUrl;
      apiKey = intg.apiKey ? decryptSecret(intg.apiKey) : "";
    }
  }

  const isOllama = /11434|ollama/i.test(baseUrl);
  const fallback = isOllama
    ? [
        { value: "llama3.2", label: "llama3.2", sublabel: "Ollama Local" },
        { value: "qwen2.5-coder", label: "qwen2.5-coder", sublabel: "Ollama Coding" },
        { value: "mistral", label: "mistral", sublabel: "Ollama Local" },
        { value: "deepseek-r1", label: "deepseek-r1", sublabel: "Ollama Reasoning" },
      ]
    : getModelsForProvider(provider || undefined);

  if (
    provider === "mock" ||
    provider === "anthropic" ||
    (provider !== "openai-compatible" && !apiKey)
  ) {
    return NextResponse.json({ models: fallback, source: "curated" });
  }

  if (provider === "gemini") {
    const cleanBase = (baseUrl || "https://generativelanguage.googleapis.com/v1beta").replace(
      /\/$/,
      ""
    );
    try {
      await assertSafeExternalUrl(cleanBase);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid base URL" },
        { status: 400 }
      );
    }
    try {
      const res = await fetch(`${cleanBase}/models?key=${encodeURIComponent(apiKey)}`, {
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        return NextResponse.json({ models: fallback, source: "curated" });
      }
      const data = await res.json();
      const live = (data.models ?? [])
        .filter(
          (m: { name?: string; supportedGenerationMethods?: string[] }) =>
            m.name?.includes("gemini") &&
            m.supportedGenerationMethods?.includes("generateContent")
        )
        .map((m: { name: string; displayName?: string }) => {
          const id = m.name.replace(/^models\//, "");
          return {
            value: id,
            label: id,
            sublabel: m.displayName || "Google Gemini",
          };
        });
      return NextResponse.json({
        models: live.length > 0 ? live : fallback,
        source: live.length > 0 ? "live" : "curated",
      });
    } catch {
      // fall back to curated list on timeout/network error
    }
  }

  if (provider === "openai-compatible" && baseUrl) {
    const cleanBase = baseUrl.replace(/\/$/, "");
    try {
      await assertSafeExternalUrl(cleanBase);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid base URL" },
        { status: 400 }
      );
    }
    try {
      const res = await fetch(`${cleanBase}/models`, {
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        return NextResponse.json({ models: fallback, source: "curated" });
      }
      const data = await res.json();
      const live = (data.data ?? [])
        .slice(0, 40)
        .map((m: { id: string; owned_by?: string }) => ({
          value: m.id,
          label: m.id,
          sublabel: m.owned_by || "Live API model",
        }));
      return NextResponse.json({
        models: live.length > 0 ? live : fallback,
        source: live.length > 0 ? "live" : "curated",
      });
    } catch {
      // fall back to curated list on timeout/network error
    }
  }

  return NextResponse.json({ models: fallback, source: "curated" });
}
