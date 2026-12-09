"use client";

import { Bot } from "lucide-react";

const CDN_BASE = "https://unpkg.com/@lobehub/icons-static-svg@latest/icons";

export function ProviderBrandIcon({
  provider,
  name = "",
  className = "h-5 w-5",
}: {
  provider: string;
  name?: string;
  className?: string;
}) {
  const lower = name.toLowerCase();

  let slug = "openai";
  let monochrome = true;

  if (provider === "gemini" || lower.includes("gemini")) {
    slug = "gemini-color";
    monochrome = false;
  } else if (provider === "anthropic" || lower.includes("claude") || lower.includes("anthropic")) {
    slug = "claude-color";
    monochrome = false;
  } else if (lower.includes("groq")) {
    slug = "groq";
  } else if (lower.includes("openrouter")) {
    slug = "openrouter";
  } else if (lower.includes("ollama")) {
    slug = "ollama";
  } else if (provider === "mock") {
    return <Bot className={`${className} text-indigo-600 dark:text-indigo-400`} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${CDN_BASE}/${slug}.svg`}
      alt={name || provider}
      className={`${className} object-contain ${monochrome ? "dark:invert" : ""}`}
    />
  );
}

export function AgentModelIcon({
  model = "",
  className = "h-4 w-4",
}: {
  model?: string;
  className?: string;
}) {
  const lower = model.toLowerCase();
  if (lower.includes("gemini")) {
    return <ProviderBrandIcon provider="gemini" name="Gemini" className={className} />;
  }
  if (lower.includes("claude")) {
    return <ProviderBrandIcon provider="anthropic" name="Claude" className={className} />;
  }
  if (lower.includes("gpt") || lower.includes("o3") || lower.includes("o1")) {
    return <ProviderBrandIcon provider="openai-compatible" name="OpenAI" className={className} />;
  }
  if (lower.includes("llama") || lower.includes("mixtral")) {
    return <ProviderBrandIcon provider="openai-compatible" name="Groq" className={className} />;
  }
  return <Bot className={`${className} text-indigo-600 dark:text-indigo-400`} />;
}

export function FlowForgeLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/flowforge-icon.png"
      alt="FlowForge"
      className={`${className} rounded-xl object-cover`}
    />
  );
}
