"use client";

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

  if (provider === "gemini" || lower.includes("gemini")) {
    slug = "gemini-color";
  } else if (provider === "anthropic" || lower.includes("claude") || lower.includes("anthropic")) {
    slug = "claude-color";
  } else if (lower.includes("groq")) {
    slug = "groq";
  } else if (lower.includes("openrouter")) {
    slug = "openrouter";
  } else if (lower.includes("ollama")) {
    slug = "ollama";
  } else if (provider === "mock") {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-zinc-900 text-[9px] font-bold text-white">
        SIM
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${CDN_BASE}/${slug}.svg`}
      alt={name || provider}
      className={`${className} object-contain`}
    />
  );
}
