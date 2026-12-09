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
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="FlowForge"
    >
      <defs>
        <linearGradient id="ff-bg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="36" height="36" rx="11" fill="url(#ff-bg)" />
      <rect
        x="2.75"
        y="2.75"
        width="34.5"
        height="34.5"
        rx="10.25"
        stroke="white"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />
      {/* Flow curve connecting source node to forge spark */}
      <path
        d="M12.5 27C12.5 21.5 16 19 20 19C24 19 26.5 16.5 26.5 12.5"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M12.5 27H22.5"
        stroke="white"
        strokeOpacity="0.65"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Origin node */}
      <circle cx="12.5" cy="27" r="3" fill="white" />
      {/* Secondary node */}
      <circle cx="25.5" cy="27" r="2.3" fill="white" fillOpacity="0.85" />
      {/* AI Forge 4-point spark */}
      <path
        d="M26.5 8.5L27.9 11.6L31 13L27.9 14.4L26.5 17.5L25.1 14.4L22 13L25.1 11.6L26.5 8.5Z"
        fill="white"
      />
    </svg>
  );
}
