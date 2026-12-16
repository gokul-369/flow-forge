export interface GitHubReviewPayload {
  event: "APPROVE" | "REQUEST_CHANGES" | "COMMENT";
  body: string;
  comments?: Array<{
    path: string;
    line: number;
    side: "RIGHT";
    body: string;
  }>;
}

/**
 * Parses a raw AI-generated `reviewPayload` string (optionally fenced in markdown)
 * into a structured GitHub Pull Request review request body.
 */
export function buildGitHubReviewPayload(rawReviewPayload: string): GitHubReviewPayload {
  const raw = rawReviewPayload.trim();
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
            side: "RIGHT" as const,
            body: c.body,
          }))
      : [];

    const event =
      parsedReview.event === "APPROVE" ||
      parsedReview.event === "REQUEST_CHANGES" ||
      parsedReview.event === "COMMENT"
        ? parsedReview.event
        : "COMMENT";

    return {
      event,
      body: parsedReview.body,
      ...(validComments.length > 0 ? { comments: validComments } : {}),
    };
  }

  return {
    event: "COMMENT",
    body: raw,
  };
}

export function isGitHubPrReviewEndpoint(method: string, url: string): boolean {
  return method === "POST" && url.includes("/pulls/") && url.endsWith("/reviews");
}

/**
 * Retries GitHub PR Review 422 responses gracefully:
 * 1) Cannot APPROVE/REQUEST_CHANGES on your own PR -> retry as COMMENT.
 * 2) Invalid inline line/path -> retry without inline comments.
 */
export async function handleGitHubReview422(
  res: Response,
  url: string,
  headers: Record<string, string>,
  payload: Record<string, unknown>,
  signal: AbortSignal
): Promise<Response> {
  if (res.status !== 422) return res;

  let currentRes = res;
  let currentPayload = { ...payload };
  const errText = await currentRes.text();

  if (
    errText.toLowerCase().includes("own pull request") &&
    currentPayload.event !== "COMMENT"
  ) {
    currentPayload = { ...currentPayload, event: "COMMENT" };
    currentRes = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(currentPayload),
      signal,
    });
  }

  if (currentRes.status === 422 && Array.isArray(currentPayload.comments)) {
    currentRes = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        event: currentPayload.event ?? "COMMENT",
        body: currentPayload.body,
      }),
      signal,
    });
  }

  return currentRes;
}
