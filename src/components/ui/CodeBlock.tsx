"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

export function parsePayload(raw: unknown): { formatted: string; isJson: boolean } {
  let val = raw;
  if (
    val &&
    typeof val === "object" &&
    !Array.isArray(val) &&
    "text" in (val as Record<string, unknown>) &&
    Object.keys(val as Record<string, unknown>).length === 1
  ) {
    val = (val as Record<string, unknown>).text;
  }

  if (val === null || val === undefined || val === "") {
    return { formatted: "No data", isJson: false };
  }

  if (typeof val === "string") {
    const trimmed = val.trim();
    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        const parsed = JSON.parse(trimmed);
        return { formatted: JSON.stringify(parsed, null, 2), isJson: true };
      } catch {
        return { formatted: val, isJson: false };
      }
    }
    return { formatted: val, isJson: false };
  }

  return { formatted: JSON.stringify(val, null, 2), isJson: true };
}

function highlightCodeLine(line: string, language: string): ReactNode {
  const lang = language.toLowerCase();

  if (lang === "json") {
    const keyMatch = line.match(/^(\s*)"([^"]+)":(.*)$/);
    if (keyMatch) {
      const [, indent, key, rest] = keyMatch;
      return (
        <>
          <span>{indent}</span>
          <span className="text-indigo-600 dark:text-indigo-400">&quot;{key}&quot;</span>
          <span className="text-zinc-400">:</span>
          <span className="text-emerald-700 dark:text-emerald-300">{rest}</span>
        </>
      );
    }
    return <span className="text-zinc-700 dark:text-zinc-300">{line}</span>;
  }

  // Highlight strings, keywords, and flags for bash / ts / js
  const tokenRegex =
    /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b(?:const|let|var|await|async|function|return|import|export|from|if|else|curl|POST|GET|PUT|DELETE)\b|\s-[A-Za-z]+)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith("`")
    ) {
      parts.push(
        <span key={keyIdx++} className="text-emerald-700 dark:text-emerald-300">
          {token}
        </span>
      );
    } else if (/^\s-[A-Za-z]+$/.test(token)) {
      parts.push(
        <span key={keyIdx++} className="text-sky-600 dark:text-sky-400">
          {token}
        </span>
      );
    } else {
      parts.push(
        <span key={keyIdx++} className="font-medium text-indigo-600 dark:text-indigo-400">
          {token}
        </span>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }
  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts.length > 0 ? parts : line;
}

export function CodeBlock({
  code,
  language = "text",
  title,
  copyable = false,
  wrap = true,
  className = "",
}: {
  code: string;
  language?: string;
  title?: string;
  copyable?: boolean;
  wrap?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const lines = code.split("\n");

  function handleCopy() {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div
      className={`overflow-hidden rounded-xl border border-[#E4E2DA] bg-zinc-50/80 dark:border-[#2C2C38] dark:bg-[#111218] ${className}`}
    >
      {(title || language !== "text" || copyable) && (
        <div className="flex items-center justify-between border-b border-[#EFECE6] bg-white/70 px-3 py-1.5 dark:border-[#2C2C38] dark:bg-[#16171F]">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {title || language}
          </span>
          {copyable && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600 transition hover:text-indigo-600 dark:text-zinc-300 dark:hover:text-indigo-400"
            >
              {copied ? (
                <Check className="h-3 w-3 text-emerald-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
      )}
      <pre
        className={`overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-zinc-800 dark:text-zinc-200 ${
          wrap ? "whitespace-pre-wrap break-words" : "whitespace-pre"
        }`}
      >
        {lines.map((line, i) => (
          <div key={i}>{highlightCodeLine(line, language)}</div>
        ))}
      </pre>
    </div>
  );
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-zinc-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[11px] text-indigo-700 dark:bg-white/10 dark:text-indigo-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function FormattedMarkdown({ text }: { text: string }) {
  const segments = text.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2.5 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
      {segments.map((seg, idx) => {
        if (seg.startsWith("```") && seg.endsWith("```")) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf("\n");
          const lang = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : "code";
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={idx} code={code.trimEnd()} language={lang || "code"} copyable />;
        }

        const lines = seg.split("\n");
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              if (trimmed.startsWith("### ")) {
                return (
                  <h4
                    key={lIdx}
                    className="pt-1.5 font-display text-sm font-semibold text-zinc-900 dark:text-white"
                  >
                    {renderInlineMarkdown(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
                const content = trimmed.replace(/^#+\s+/, "");
                return (
                  <h3
                    key={lIdx}
                    className="pt-1.5 font-display text-base font-semibold text-zinc-900 dark:text-white"
                  >
                    {renderInlineMarkdown(content)}
                  </h3>
                );
              }
              if (trimmed.startsWith("* ") || trimmed.startsWith("- ")) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                    <span className="flex-1">{renderInlineMarkdown(trimmed.slice(2))}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInlineMarkdown(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export function FormattedOutput({ value, error }: { value: unknown; error?: string | null }) {
  if (error) {
    return (
      <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-red-700 dark:text-red-300">
        {error}
      </pre>
    );
  }
  const { formatted, isJson } = parsePayload(value);
  if (isJson) {
    return <CodeBlock code={formatted} language="json" className="border-0 bg-transparent p-0" />;
  }
  return <FormattedMarkdown text={formatted} />;
}
