"use client";

import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileCode2,
  GitPullRequest,
  MessageSquare,
} from "lucide-react";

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

interface PrReviewComment {
  path?: string;
  line?: number;
  position?: number;
  body?: string;
}

interface PrReviewPayload {
  event: string;
  body?: string;
  comments?: PrReviewComment[];
}

function tryParseObject(raw: unknown): Record<string, unknown> | null {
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
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
    return null;
  }
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return null;
}

function isPrReviewPayload(obj: Record<string, unknown>): obj is Record<string, unknown> & PrReviewPayload {
  return (
    typeof obj.event === "string" &&
    ["REQUEST_CHANGES", "APPROVE", "COMMENT"].includes(obj.event.toUpperCase()) &&
    (typeof obj.body === "string" || Array.isArray(obj.comments))
  );
}

function ViewModeToggle({
  rawMode,
  onToggle,
}: {
  rawMode: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2DA] bg-white px-2 py-1 text-[10px] font-semibold text-zinc-600 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-[#2C2C38] dark:bg-[#16171F] dark:text-zinc-300 dark:hover:border-indigo-500/40 dark:hover:text-indigo-400 cursor-pointer"
    >
      {rawMode ? <Eye className="h-3 w-3" /> : <Code2 className="h-3 w-3" />}
      {rawMode ? "Visual" : "Raw JSON"}
    </button>
  );
}

function PrReviewVisualCard({
  review,
  formattedJson,
}: {
  review: PrReviewPayload;
  formattedJson: string;
}) {
  const [rawMode, setRawMode] = useState(false);
  const verdict = review.event.toUpperCase();
  const comments = Array.isArray(review.comments) ? review.comments : [];

  const verdictStyle =
    verdict === "APPROVE"
      ? {
          badge:
            "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
          icon: <CheckCircle2 className="h-3.5 w-3.5" />,
          label: "Approved",
        }
      : verdict === "REQUEST_CHANGES"
        ? {
            badge:
              "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
            icon: <AlertTriangle className="h-3.5 w-3.5" />,
            label: "Changes Requested",
          }
        : {
            badge:
              "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
            icon: <MessageSquare className="h-3.5 w-3.5" />,
            label: "Review Comment",
          };

  if (rawMode) {
    return (
      <div className="space-y-2">
        <div className="flex justify-end">
          <ViewModeToggle rawMode={rawMode} onToggle={() => setRawMode(false)} />
        </div>
        <CodeBlock code={formattedJson} language="json" className="border-0 bg-transparent p-0" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${verdictStyle.badge}`}
          >
            {verdictStyle.icon}
            {verdictStyle.label}
          </span>
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-white/[0.06] dark:text-zinc-300">
            {comments.length} inline {comments.length === 1 ? "comment" : "comments"}
          </span>
        </div>
        <ViewModeToggle rawMode={rawMode} onToggle={() => setRawMode(true)} />
      </div>

      {review.body && (
        <div className="rounded-xl border border-[#E4E2DA] bg-white/80 p-3.5 dark:border-[#2C2C38] dark:bg-[#16171F]">
          <FormattedMarkdown text={review.body} />
        </div>
      )}

      {comments.length > 0 && (
        <div className="space-y-2">
          {comments.map((c, idx) => (
            <div
              key={`${c.path ?? "file"}-${c.line ?? idx}-${idx}`}
              className="overflow-hidden rounded-xl border border-[#E4E2DA] bg-white/80 dark:border-[#2C2C38] dark:bg-[#16171F]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#EFECE6] bg-zinc-50/80 px-3 py-1.5 dark:border-[#2C2C38] dark:bg-[#12131A]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                  <span className="truncate font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                    {c.path || "unknown file"}
                  </span>
                </div>
                {(c.line !== undefined || c.position !== undefined) && (
                  <span className="shrink-0 rounded-md bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    Line {c.line ?? c.position}
                  </span>
                )}
              </div>
              <div className="p-3">
                <FormattedMarkdown text={c.body || ""} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HttpToolVisualCard({
  payload,
  formattedJson,
}: {
  payload: Record<string, unknown>;
  formattedJson: string;
}) {
  const [rawMode, setRawMode] = useState(false);
  const status = typeof payload.status === "number" ? payload.status : null;
  const data = payload.data;

  if (rawMode) {
    return (
      <div className="space-y-2">
        <div className="flex justify-end">
          <ViewModeToggle rawMode={rawMode} onToggle={() => setRawMode(false)} />
        </div>
        <CodeBlock code={formattedJson} language="json" className="border-0 bg-transparent p-0" />
      </div>
    );
  }

  // Diff string response
  if (typeof data === "string" && (data.includes("diff --git") || data.includes("@@ "))) {
    const diffLines = data.split("\n");
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {status !== null && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                HTTP {status}
              </span>
            )}
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Unified Diff ({diffLines.length} lines)
            </span>
          </div>
          <ViewModeToggle rawMode={rawMode} onToggle={() => setRawMode(true)} />
        </div>
        <div className="max-h-80 overflow-auto rounded-xl border border-[#E4E2DA] bg-zinc-50/90 p-2 font-mono text-[11px] leading-relaxed dark:border-[#2C2C38] dark:bg-[#111218]">
          {diffLines.map((line, i) => {
            const cls = line.startsWith("+") && !line.startsWith("+++")
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : line.startsWith("-") && !line.startsWith("---")
                ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : line.startsWith("@@")
                  ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                  : line.startsWith("diff --git")
                    ? "text-zinc-900 dark:text-white font-semibold pt-1"
                    : "text-zinc-600 dark:text-zinc-400";
            return (
              <div key={i} className={`whitespace-pre-wrap break-words px-1.5 rounded ${cls}`}>
                {line || " "}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // GitHub Review / PR API response object
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const d = data as Record<string, unknown>;
    if (typeof d.html_url === "string" || typeof d.state === "string") {
      return (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {status !== null && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  HTTP {status}
                </span>
              )}
              {typeof d.state === "string" && (
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                  {d.state}
                </span>
              )}
            </div>
            <ViewModeToggle rawMode={rawMode} onToggle={() => setRawMode(true)} />
          </div>

          <div className="rounded-xl border border-[#E4E2DA] bg-white/80 p-3 space-y-2 dark:border-[#2C2C38] dark:bg-[#16171F]">
            {typeof d.body === "string" && d.body && <FormattedMarkdown text={d.body} />}
            {typeof d.html_url === "string" && (
              <a
                href={d.html_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                <GitPullRequest className="h-3.5 w-3.5" />
                View on GitHub
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      );
    }
  }

  return <CodeBlock code={formattedJson} language="json" className="border-0 bg-transparent p-0" />;
}

export function FormattedOutput({ value, error }: { value: unknown; error?: string | null }) {
  if (error) {
    return (
      <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-red-700 dark:text-red-300">
        {error}
      </pre>
    );
  }

  const obj = tryParseObject(value);
  const { formatted, isJson } = parsePayload(value);

  if (obj && isPrReviewPayload(obj)) {
    return <PrReviewVisualCard review={obj} formattedJson={formatted} />;
  }

  if (obj && typeof obj.status === "number" && "data" in obj) {
    return <HttpToolVisualCard payload={obj} formattedJson={formatted} />;
  }

  if (isJson) {
    return <CodeBlock code={formatted} language="json" className="border-0 bg-transparent p-0" />;
  }
  return <FormattedMarkdown text={formatted} />;
}
