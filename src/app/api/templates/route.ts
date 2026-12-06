import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const templateId = String(body.templateId ?? "");

  const defaultInt = await prisma.aiIntegration.findFirst({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });

  const model = defaultInt?.defaultModel || "gemini-2.5-flash";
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

  // Default: "code-review"
  const reviewer = await prisma.agent.create({
    data: {
      userId: user.id,
      name: "PR Code Reviewer",
      description: "Audits code snippets for security, performance, and edge cases.",
      integrationId,
      model,
      systemPrompt:
        "You are a Staff Engineer reviewing code. List bugs, security risks, and concrete refactoring suggestions.",
      temperature: 0.3,
      maxTokens: 2048,
    },
    include: { tools: { include: { tool: true } } },
  });

  const workflow = await prisma.workflow.create({
    data: {
      userId: user.id,
      name: "Automated PR Reviewer",
      description: "Analyzes code diffs and outputs structured review comments.",
      nodes: [
        {
          id: "trigger-1",
          type: "trigger",
          position: { x: 60, y: 160 },
          data: { label: "Code Diff Input" },
        },
        {
          id: "agent-1",
          type: "agent",
          position: { x: 360, y: 145 },
          data: {
            label: "PR Code Reviewer",
            agentId: reviewer.id,
            promptTemplate: "Review the following code:\n\n{{trigger-1.output}}",
          },
        },
        {
          id: "output-1",
          type: "output",
          position: { x: 680, y: 160 },
          data: { label: "Review Report", promptTemplate: "{{agent-1.output}}" },
        },
      ],
      edges: [
        { id: "e1", source: "trigger-1", target: "agent-1" },
        { id: "e2", source: "agent-1", target: "output-1" },
      ],
    },
  });

  return NextResponse.json({ workflow, createdAgents: [reviewer] }, { status: 201 });
}
