import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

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
            data: { label: "Final Response", promptTemplate: "{{agent-2.output}}" },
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
            reviewPayload: { type: "string", description: "JSON review object" },
          },
          required: ["repo", "pr_number", "reviewPayload"],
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
        'You are a Staff Engineer performing a peer code review on a GitHub Pull Request diff. Return ONLY valid JSON (no markdown fences) matching:\n{"event":"COMMENT","body":"Overall markdown review summary","comments":[{"path":"exact/file/path.ts","line":5,"body":"Specific inline review comment on this added/modified line"}]}\nUse "REQUEST_CHANGES" for event if there are bugs or security risks, otherwise "COMMENT". Ensure every comment path and line number comes directly from the + lines in the unified diff.',
      temperature: 0.2,
      maxTokens: 2048,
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
          position: { x: 40, y: 170 },
          data: { label: "GH PR Webhook" },
        },
        {
          id: "tool-1",
          type: "tool",
          position: { x: 320, y: 170 },
          data: {
            label: "Fetch PR Diff",
            toolId: fetchDiffTool.id,
            toolName: fetchDiffTool.name,
            toolArgsTemplate:
              '{\n  "repo": "{{input.repository.full_name}}",\n  "pr_number": "{{input.pull_request.number}}"\n}',
          },
        },
        {
          id: "agent-1",
          type: "agent",
          position: { x: 610, y: 155 },
          data: {
            label: "PR Code Reviewer",
            agentId: reviewer.id,
            promptTemplate:
              "Review this GitHub Pull Request diff for repo {{input.repository.full_name}} PR #{{input.pull_request.number}}:\n\n{{tool-1.data}}",
          },
        },
        {
          id: "tool-2",
          type: "tool",
          position: { x: 910, y: 170 },
          data: {
            label: "Submit PR Review",
            toolId: postCommentTool.id,
            toolName: postCommentTool.name,
            toolArgsTemplate:
              '{\n  "repo": "{{input.repository.full_name}}",\n  "pr_number": "{{input.pull_request.number}}",\n  "reviewPayload": "{{agent-1.output}}"\n}',
          },
        },
        {
          id: "output-1",
          type: "output",
          position: { x: 1210, y: 170 },
          data: { label: "Review Submitted", promptTemplate: "{{agent-1.output}}" },
        },
      ],
      edges: [
        { id: "e1", source: "trigger-1", target: "tool-1" },
        { id: "e2", source: "tool-1", target: "agent-1" },
        { id: "e3", source: "agent-1", target: "tool-2" },
        { id: "e4", source: "tool-2", target: "output-1" },
      ],
    },
  });

  return NextResponse.json(
    { workflow, createdAgents: [reviewer], createdTools },
    { status: 201 }
  );
}
