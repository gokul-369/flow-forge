import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { maskAgentToolsForClient, maskToolForClient } from "@/lib/crypto";

const templateRequestSchema = z.object({
  templateId: z.enum(["code-review", "triage-router"]).default("code-review"),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let rawBody: unknown = {};
  try {
    const text = await req.text();
    if (text.trim()) rawBody = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = templateRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const templateId = parsed.data.templateId;

  const defaultInt = await prisma.aiIntegration.findFirst({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });

  const model = defaultInt?.defaultModel || "gemini-3.5-flash-lite";
  const integrationId = defaultInt?.id ?? null;

  if (templateId === "triage-router") {
    const classifier = await prisma.agent.create({
      data: {
        userId: user.id,
        name: "Ticket Classifier",
        description: "Detects urgency and routes critical issues vs standard questions.",
        integrationId,
        model,
        systemPrompt:
          "Classify the user message. If it involves an outage, billing error, or security risk, include the word URGENT in your summary. Otherwise summarize normally.",
        temperature: 0.2,
        maxTokens: 1024,
      },
      include: { tools: { include: { tool: true } } },
    });

    const responder = await prisma.agent.create({
      data: {
        userId: user.id,
        name: "Support Responder",
        description: "Drafts a polite, actionable customer reply.",
        integrationId,
        model,
        systemPrompt:
          "Draft a concise, empathetic customer response addressing the classified ticket.",
        temperature: 0.6,
        maxTokens: 1500,
      },
      include: { tools: { include: { tool: true } } },
    });

    const workflow = await prisma.workflow.create({
      data: {
        userId: user.id,
        name: "Support Triage Router",
        description: "Classifies incoming requests and branches urgent escalations.",
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            position: { x: 40, y: 180 },
            data: { label: "Incoming Ticket" },
          },
          {
            id: "agent-1",
            type: "agent",
            position: { x: 290, y: 165 },
            data: {
              label: "Classifier",
              agentId: classifier.id,
              promptTemplate: "{{trigger-1.output}}",
            },
          },
          {
            id: "cond-1",
            type: "condition",
            position: { x: 560, y: 170 },
            data: { label: "Is Urgent?", conditionExpr: "contains:URGENT" },
          },
          {
            id: "agent-2",
            type: "agent",
            position: { x: 840, y: 80 },
            data: {
              label: "Escalation Reply",
              agentId: responder.id,
              promptTemplate: "URGENT ESCALATION:\n{{agent-1.output}}",
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 1120, y: 170 },
            data: { label: "Final Response" },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "agent-1" },
          { id: "e2", source: "agent-1", target: "cond-1" },
          { id: "e3", source: "cond-1", sourceHandle: "true", target: "agent-2", label: "true" },
          { id: "e4", source: "cond-1", sourceHandle: "false", target: "output-1", label: "false" },
          { id: "e5", source: "agent-2", target: "output-1" },
        ],
      },
    });

    return NextResponse.json({ workflow, createdAgents: [classifier, responder] }, { status: 201 });
  }

  // Default: "code-review" — Full End-to-End GitHub PR Webhook Review Pipeline
  let fetchDiffTool = await prisma.tool.findFirst({
    where: { userId: user.id, name: "fetch_github_pr_diff" },
  });
  const createdTools = [];
  if (!fetchDiffTool) {
    fetchDiffTool = await prisma.tool.create({
      data: {
        userId: user.id,
        name: "fetch_github_pr_diff",
        description: "Fetches the raw unified diff for a GitHub Pull Request.",
        type: "HTTP_WEBHOOK",
        parameters: {
          type: "object",
          properties: {
            repo: { type: "string", description: "owner/repo" },
            pr_number: { type: "string", description: "Pull request number" },
          },
          required: ["repo", "pr_number"],
        },
        config: {
          method: "GET",
          url: "https://api.github.com/repos/{{repo}}/pulls/{{pr_number}}",
          headers: {
            Accept: "application/vnd.github.v3.diff",
          },
        },
      },
    });
    createdTools.push(fetchDiffTool);
  }

  let postCommentTool = await prisma.tool.findFirst({
    where: { userId: user.id, name: "submit_github_pr_review" },
  });
  if (!postCommentTool) {
    postCommentTool = await prisma.tool.create({
      data: {
        userId: user.id,
        name: "submit_github_pr_review",
        description:
          "Submits a full GitHub Pull Request Review with inline file/line comments (requires Pull requests: Read and write).",
        type: "HTTP_WEBHOOK",
        parameters: {
          type: "object",
          properties: {
            repo: { type: "string", description: "owner/repo" },
            pr_number: { type: "string", description: "Pull request number" },
            event: {
              type: "string",
              enum: ["COMMENT", "REQUEST_CHANGES", "APPROVE"],
              description: "Review action to submit on GitHub (required so the review is not left PENDING).",
            },
            body: { type: "string", description: "Overall markdown review summary" },
            comments: {
              type: "array",
              description: "Optional inline review comments on added/modified lines",
              items: {
                type: "object",
                properties: {
                  path: { type: "string", description: "Exact file path from the diff" },
                  line: { type: "number", description: "Line number from the + lines in the diff" },
                  side: { type: "string", enum: ["RIGHT"], description: "Diff side (RIGHT)" },
                  body: { type: "string", description: "Inline review comment" },
                },
                required: ["path", "line", "body"],
              },
            },
          },
          required: ["repo", "pr_number", "event", "body"],
        },
        config: {
          method: "POST",
          url: "https://api.github.com/repos/{{repo}}/pulls/{{pr_number}}/reviews",
          headers: {
            Accept: "application/vnd.github+json",
          },
        },
      },
    });
    createdTools.push(postCommentTool);
  }

  const reviewer = await prisma.agent.create({
    data: {
      userId: user.id,
      name: "PR Code Reviewer",
      description: "Audits GitHub PR diffs and generates structured inline + summary PR reviews.",
      integrationId,
      model,
      systemPrompt:
        'You are a Staff Engineer performing a peer code review on a GitHub Pull Request.\nFollow these steps in order:\n1. Call `fetch_github_pr_diff` with `repo` and `pr_number` to retrieve the unified diff.\n2. Audit the diff for bugs, security risks, and concrete improvements. Every inline comment path and line number must come directly from the `+` lines in the unified diff.\n3. Call `submit_github_pr_review` with `repo`, `pr_number`, `event` ("REQUEST_CHANGES" if there are bugs or security risks, otherwise "COMMENT"), `body` (overall markdown review summary), and optional `comments` (`path`, `line`, `side: "RIGHT"`, `body`).\n4. After submitting, return a concise summary of the review.\n\n[ATTACHED TOOLS — ALWAYS PRIORITIZE]\nYou have access to the following tools: fetch_github_pr_diff, submit_github_pr_review.\nAlways prioritize calling these attached tools first whenever relevant before answering directly.',
      temperature: 0.2,
      maxTokens: 2048,
      tools: {
        create: [{ toolId: fetchDiffTool.id }, { toolId: postCommentTool.id }],
      },
    },
    include: { tools: { include: { tool: true } } },
  });

  const workflow = await prisma.workflow.create({
    data: {
      userId: user.id,
      name: "GitHub PR Review Pipeline",
      description:
        "Triggered by a GitHub PR webhook: fetches the PR diff, runs AI peer review, and submits a native GitHub PR Review with inline line comments.",
      nodes: [
        {
          id: "trigger-1",
          type: "trigger",
          position: { x: 80, y: 170 },
          data: { label: "GH PR Webhook" },
        },
        {
          id: "agent-1",
          type: "agent",
          position: { x: 410, y: 155 },
          data: {
            label: "PR Code Reviewer",
            agentId: reviewer.id,
            promptTemplate:
              "Review GitHub Pull Request #{{input.pull_request.number}} in repository {{input.repository.full_name}}.\nFetch the diff using your tools, audit it, and submit the PR review.",
          },
        },
        {
          id: "output-1",
          type: "output",
          position: { x: 760, y: 170 },
          data: { label: "Review Submitted", promptTemplate: "{{agent-1.output}}" },
        },
      ],
      edges: [
        { id: "e1", source: "trigger-1", target: "agent-1" },
        { id: "e2", source: "agent-1", target: "output-1" },
      ],
    },
  });

  return NextResponse.json(
    {
      workflow,
      createdAgents: [maskAgentToolsForClient(reviewer)],
      createdTools: createdTools.map(maskToolForClient),
    },
    { status: 201 }
  );
}
