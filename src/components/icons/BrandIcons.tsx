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
  let monochromeInvert = true;

  if (provider === "gemini" || lower.includes("gemini")) {
    slug = "gemini-color";
    monochromeInvert = false;
  } else if (provider === "anthropic" || lower.includes("claude") || lower.includes("anthropic")) {
    slug = "claude-color";
    monochromeInvert = false;
  } else if (lower.includes("groq")) {
    slug = "groq";
    monochromeInvert = true;
  } else if (lower.includes("openrouter")) {
    slug = "openrouter";
    monochromeInvert = true;
  } else if (lower.includes("ollama")) {
    slug = "ollama";
    monochromeInvert = true;
  } else if (provider === "mock") {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br from-violet-500 to-indigo-600 text-[9px] font-bold text-white">
        SIM
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${CDN_BASE}/${slug}.svg`}
      alt={name || provider}
      className={`${className} object-contain ${monochromeInvert ? "invert" : ""}`}
    />
  );
}
