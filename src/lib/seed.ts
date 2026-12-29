import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { extractWorkflowPrerequisites } from "@/lib/marketplace";
import type { FlowNode } from "@/lib/types";

let seededPromise: Promise<void> | null = null;

async function runSeed() {
  const seedEmail = (process.env.SEED_USER_EMAIL || "admin@flowforge.local").toLowerCase();
  const seedPassword = process.env.SEED_USER_PASSWORD || "changeme";
  const seedName = process.env.SEED_USER_NAME || "FlowForge Admin";

  // 1. Ensure primary user exists
  let primaryUser = await prisma.user.findUnique({
    where: { email: seedEmail },
  });

  if (!primaryUser) {
    primaryUser = await prisma.user.create({
      data: {
        email: seedEmail,
        name: seedName,
        passwordHash: hashPassword(seedPassword),
      },
    });
  }

  // 2. Backfill any legacy unowned records to primaryUser
  await Promise.all([
    prisma.aiIntegration.updateMany({
      where: { userId: null },
      data: { userId: primaryUser.id },
    }),
    prisma.agent.updateMany({
      where: { userId: null },
      data: { userId: primaryUser.id },
    }),
    prisma.workflow.updateMany({
      where: { userId: null },
      data: { userId: primaryUser.id },
    }),
  ]);

  // 3. Ensure global built-in tools exist (userId = null)
  const builtinCount = await prisma.tool.count({ where: { type: "BUILTIN" } });
  let timeToolId: string | undefined;
  let mathToolId: string | undefined;

  if (builtinCount === 0) {
    const timeTool = await prisma.tool.create({
      data: {
        userId: null,
        name: "get_current_time",
        description: "Get the current date and time in a specified IANA timezone.",
        type: "BUILTIN",
        parameters: {
          type: "object",
          properties: {
            timezone: {
              type: "string",
              description: "IANA timezone such as UTC, America/New_York, Asia/Kolkata",
            },
          },
        },
        config: {},
      },
    });
    const mathTool = await prisma.tool.create({
      data: {
        userId: null,
        name: "calculate_math",
        description: "Safely evaluate a mathematical arithmetic expression.",
        type: "BUILTIN",
        parameters: {
          type: "object",
          properties: {
            expression: {
              type: "string",
              description: "Arithmetic expression like (125 * 4) / 2",
            },
          },
          required: ["expression"],
        },
        config: {},
      },
    });
    await prisma.tool.create({
      data: {
        userId: null,
        name: "fetch_json",
        description: "Fetch JSON data from a public HTTP/HTTPS API endpoint.",
        type: "BUILTIN",
        parameters: {
          type: "object",
          properties: {
            url: { type: "string", description: "The HTTP/HTTPS URL to fetch" },
          },
          required: ["url"],
        },
        config: {},
      },
    });
    timeToolId = timeTool.id;
    mathToolId = mathTool.id;
  }

  // 4. Seed starter workspace for primaryUser if empty
  const userIntegrations = await prisma.aiIntegration.count({
    where: { userId: primaryUser.id },
  });
  let defaultIntegrationId: string | null = null;

  if (userIntegrations === 0) {
    const sim = await prisma.aiIntegration.create({
      data: {
        userId: primaryUser.id,
        name: "FlowForge Simulator (No API Key)",
        provider: "mock",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "",
        defaultModel: "flowforge-sim-1",
        isDefault: true,
      },
    });
    defaultIntegrationId = sim.id;
  } else {
    const def = await prisma.aiIntegration.findFirst({
      where: { userId: primaryUser.id, isDefault: true },
    });
    defaultIntegrationId = def?.id ?? null;
  }

  const userAgents = await prisma.agent.count({ where: { userId: primaryUser.id } });
  let researcherId: string | undefined;
  let writerId: string | undefined;

  if (userAgents === 0) {
    const researcher = await prisma.agent.create({
      data: {
        userId: primaryUser.id,
        name: "Research Analyst",
        description: "Breaks down a topic into structured facts, risks, and key takeaways.",
        integrationId: defaultIntegrationId,
        model: "gpt-4o-mini",
        systemPrompt:
          "You are a sharp Research Analyst. Given a topic or question, extract 3-5 concrete facts, edge cases, and actionable insights in crisp bullet points.",
        temperature: 0.4,
        maxTokens: 1500,
        tools:
          timeToolId && mathToolId
            ? { create: [{ toolId: timeToolId }, { toolId: mathToolId }] }
            : undefined,
      },
    });

    const writer = await prisma.agent.create({
      data: {
        userId: primaryUser.id,
        name: "Technical Writer",
        description: "Transforms research notes into a polished executive brief.",
        integrationId: defaultIntegrationId,
        model: "gpt-4o-mini",
        systemPrompt:
          "You are a Technical Writer. Convert raw research notes into a clear, concise executive summary with a headline, 3 key points, and recommended next steps.",
        temperature: 0.7,
        maxTokens: 1500,
      },
    });

    researcherId = researcher.id;
    writerId = writer.id;
  }

  const userFlows = await prisma.workflow.count({ where: { userId: primaryUser.id } });
  if (userFlows === 0 && researcherId && writerId) {
    await prisma.workflow.create({
      data: {
        userId: primaryUser.id,
        name: "Research → Executive Brief",
        description: "Multi-agent pipeline: Trigger -> Research Analyst -> Technical Writer -> Output",
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            position: { x: 60, y: 160 },
            data: { label: "User Input", description: "Entry point for workflow payload" },
          },
          {
            id: "agent-1",
            type: "agent",
            position: { x: 340, y: 140 },
            data: {
              label: "Research Analyst",
              agentId: researcherId,
              promptTemplate: "Analyze the following topic in detail:\n\n{{trigger-1.output}}",
            },
          },
          {
            id: "agent-2",
            type: "agent",
            position: { x: 660, y: 140 },
            data: {
              label: "Technical Writer",
              agentId: writerId,
              promptTemplate:
                "Turn these research findings into an executive brief:\n\n{{agent-1.output}}",
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 980, y: 160 },
            data: {
              label: "Final Output",
              promptTemplate: "{{agent-2.output}}",
            },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "agent-1" },
          { id: "e2", source: "agent-1", target: "agent-2" },
          { id: "e3", source: "agent-2", target: "output-1" },
        ],
      },
    });
  }

  // 5. Seed public Marketplace presets if any are missing
  const existingPublicWorkflows = await prisma.workflow.findMany({
    where: { isPublic: true },
    select: { name: true },
  });
  const existingPublicNames = new Set(existingPublicWorkflows.map((w) => w.name));
  const presetNames = [
    "Customer Support Triage & Routing",
    "Content Repurposing & Social Pack",
    "Incident Root-Cause & Postmortem",
    "Weekly Ops KPI Digest",
    "Bug Report Triage & QA Spec",
    "Deep Research & Executive Brief",
  ];
  if (presetNames.some((name) => !existingPublicNames.has(name))) {
    const ensurePresetAgent = async (
      name: string,
      description: string,
      systemPrompt: string,
      temperature = 0.4
    ) => {
      const existing = await prisma.agent.findFirst({
        where: { userId: primaryUser.id, name },
        select: { id: true },
      });
      if (existing) return existing.id;
      const created = await prisma.agent.create({
        data: {
          userId: primaryUser.id,
          name,
          description,
          integrationId: defaultIntegrationId,
          model: "gpt-4o-mini",
          systemPrompt,
          temperature,
          maxTokens: 1500,
        },
        select: { id: true },
      });
      return created.id;
    };

    const [
      triageAgentId,
      escalationAgentId,
      responderAgentId,
      seoAgentId,
      copywriterAgentId,
      incidentAnalystId,
      postmortemAgentId,
      opsAnalystId,
      bugTriageId,
      qaSpecId,
    ] = await Promise.all([
      ensurePresetAgent(
        "Support Triage Classifier",
        "Classifies incoming support tickets by urgency, category, and sentiment.",
        "You are a Support Triage Classifier. Analyze the ticket subject and message. Start with 'URGENT:' if there is a production outage, billing failure, or security risk; otherwise start with 'STANDARD:'. Summarize the core issue in 2 sentences."
      ),
      ensurePresetAgent(
        "Incident Escalation Lead",
        "Drafts internal escalation briefs and immediate customer reassurance.",
        "You are an Escalation Lead. Produce an internal Slack-ready escalation summary (impact, owner needed, immediate mitigation) and a calm customer acknowledgment."
      ),
      ensurePresetAgent(
        "Helpdesk Responder",
        "Writes clear, empathetic customer support replies with step-by-step guidance.",
        "You are a helpful Customer Support Specialist. Draft a friendly, concise reply addressing the user's question with clear next steps.",
        0.6
      ),
      ensurePresetAgent(
        "Content Strategist",
        "Extracts key hooks, audience angles, and takeaways from long-form articles.",
        "You are a Content Strategist. Extract the core thesis, 3 compelling hooks, and key takeaways from the provided article.",
        0.6
      ),
      ensurePresetAgent(
        "Social Copywriter",
        "Turns strategic angles into ready-to-publish LinkedIn, X, and newsletter copy.",
        "You are a Social Copywriter. Using the brief, write: 1) a LinkedIn post, 2) a 3-post X thread, and 3) a 2-sentence newsletter blurb.",
        0.7
      ),
      ensurePresetAgent(
        "Incident Log Analyst",
        "Inspects error logs and incident timelines to pinpoint root causes.",
        "You are a Site Reliability Engineer. Inspect the incident title and logs. If severity is critical or customer-facing, include 'CRITICAL' in your assessment and list probable root causes."
      ),
      ensurePresetAgent(
        "Postmortem Author",
        "Writes blameless engineering postmortems with action items.",
        "You are an Engineering Lead. Turn the incident analysis into a structured blameless postmortem: Summary, Root Cause, Impact, and Preventative Action Items."
      ),
      ensurePresetAgent(
        "Operations KPI Analyst",
        "Synthesizes operational metrics into weekly highlights and risks.",
        "You are an Operations Analyst. Summarize the provided metrics into Wins, Bottlenecks, and 3 prioritized recommendations for next week."
      ),
      ensurePresetAgent(
        "Bug Triage Engineer",
        "Reconstructs reproduction steps and severity from raw bug reports.",
        "You are a Bug Triage Engineer. Extract expected vs. actual behavior, reproduction steps, and affected components from the bug report."
      ),
      ensurePresetAgent(
        "QA Spec Writer",
        "Creates acceptance criteria and regression test cases for bug fixes.",
        "You are a QA Engineer. Based on the triage report, write concise acceptance criteria and 3 regression test cases."
      ),
    ]);

    const presets: Array<{
      name: string;
      description: string;
      templateCategory: string;
      templateSummary: string;
      cloneCount: number;
      nodes: FlowNode[];
      edges: Array<{ id: string; source: string; target: string; sourceHandle?: string; label?: string }>;
    }> = [
      {
        name: "Customer Support Triage & Routing",
        description:
          "Automatically classifies incoming support tickets, routes urgent issues to escalation, and drafts standard replies.",
        templateCategory: "Support",
        templateSummary:
          "Conditional ticket router: classifies urgency and branches between escalation briefs and customer-ready helpdesk replies.",
        cloneCount: 0,
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            position: { x: 40, y: 180 },
            data: { label: "Ticket Payload", description: "Incoming support ticket JSON" },
          },
          {
            id: "agent-1",
            type: "agent",
            position: { x: 300, y: 180 },
            data: {
              label: "Support Triage Classifier",
              agentId: triageAgentId,
              promptTemplate:
                "Classify this support ticket:\nSubject: {{input.ticket.subject}}\nMessage: {{input.ticket.message}}",
            },
          },
          {
            id: "condition-1",
            type: "condition",
            position: { x: 580, y: 180 },
            data: { label: "Is Urgent?", conditionExpr: "contains:urgent" },
          },
          {
            id: "agent-2",
            type: "agent",
            position: { x: 860, y: 70 },
            data: {
              label: "Escalation Lead",
              agentId: escalationAgentId,
              promptTemplate: "Draft an escalation brief for:\n\n{{agent-1.output}}",
            },
          },
          {
            id: "agent-3",
            type: "agent",
            position: { x: 860, y: 290 },
            data: {
              label: "Helpdesk Responder",
              agentId: responderAgentId,
              promptTemplate: "Draft a customer reply for:\n\n{{agent-1.output}}",
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 1140, y: 180 },
            data: { label: "Final Response", promptTemplate: "{{input}}" },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "agent-1" },
          { id: "e2", source: "agent-1", target: "condition-1" },
          { id: "e3", source: "condition-1", target: "agent-2", sourceHandle: "true", label: "true" },
          { id: "e4", source: "condition-1", target: "agent-3", sourceHandle: "false", label: "false" },
          { id: "e5", source: "agent-2", target: "output-1" },
          { id: "e6", source: "agent-3", target: "output-1" },
        ],
      },
      {
        name: "Content Repurposing & Social Pack",
        description:
          "Turns any blog post or product update into multi-channel social copy and newsletter blurbs.",
        templateCategory: "Marketing",
        templateSummary:
          "Two-stage editorial pipeline: extracts core angles and generates LinkedIn, X thread, and newsletter copy.",
        cloneCount: 0,
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            position: { x: 60, y: 160 },
            data: { label: "Article Input" },
          },
          {
            id: "agent-1",
            type: "agent",
            position: { x: 340, y: 160 },
            data: {
              label: "Content Strategist",
              agentId: seoAgentId,
              promptTemplate:
                "Title: {{input.article.title}}\n\nBody:\n{{input.article.body}}",
            },
          },
          {
            id: "agent-2",
            type: "agent",
            position: { x: 640, y: 160 },
            data: {
              label: "Social Copywriter",
              agentId: copywriterAgentId,
              promptTemplate: "Create social posts from this brief:\n\n{{agent-1.output}}",
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 940, y: 160 },
            data: { label: "Social Pack", promptTemplate: "{{agent-2.output}}" },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "agent-1" },
          { id: "e2", source: "agent-1", target: "agent-2" },
          { id: "e3", source: "agent-2", target: "output-1" },
        ],
      },
      {
        name: "Incident Root-Cause & Postmortem",
        description:
          "Analyzes incident logs, checks severity, and generates a structured blameless postmortem.",
        templateCategory: "Engineering",
        templateSummary:
          "SRE triage workflow: diagnoses log traces and generates a blameless postmortem with action items.",
        cloneCount: 0,
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            position: { x: 60, y: 160 },
            data: { label: "Incident Alert" },
          },
          {
            id: "agent-1",
            type: "agent",
            position: { x: 340, y: 160 },
            data: {
              label: "Incident Log Analyst",
              agentId: incidentAnalystId,
              promptTemplate:
                "Incident: {{input.incident.title}}\n\nLogs:\n{{input.incident.logs}}",
            },
          },
          {
            id: "agent-2",
            type: "agent",
            position: { x: 640, y: 160 },
            data: {
              label: "Postmortem Author",
              agentId: postmortemAgentId,
              promptTemplate: "Write a blameless postmortem from:\n\n{{agent-1.output}}",
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 940, y: 160 },
            data: { label: "Postmortem Doc", promptTemplate: "{{agent-2.output}}" },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "agent-1" },
          { id: "e2", source: "agent-1", target: "agent-2" },
          { id: "e3", source: "agent-2", target: "output-1" },
        ],
      },
      {
        name: "Weekly Ops KPI Digest",
        description:
          "Transforms raw operational metrics and notes into an executive-ready weekly digest.",
        templateCategory: "Operations",
        templateSummary:
          "Turns weekly metrics into wins, bottlenecks, and prioritized operational recommendations.",
        cloneCount: 0,
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            position: { x: 60, y: 160 },
            data: { label: "Weekly Metrics" },
          },
          {
            id: "agent-1",
            type: "agent",
            position: { x: 360, y: 160 },
            data: {
              label: "Operations KPI Analyst",
              agentId: opsAnalystId,
              promptTemplate: "Analyze these weekly ops metrics:\n\n{{trigger-1.output}}",
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 680, y: 160 },
            data: { label: "KPI Digest", promptTemplate: "{{agent-1.output}}" },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "agent-1" },
          { id: "e2", source: "agent-1", target: "output-1" },
        ],
      },
      {
        name: "Bug Report Triage & QA Spec",
        description:
          "Converts messy user bug reports into clean reproduction steps and QA regression test cases.",
        templateCategory: "Engineering",
        templateSummary:
          "Two-agent engineering pipeline: structures bug reports and outputs QA acceptance criteria.",
        cloneCount: 0,
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            position: { x: 60, y: 160 },
            data: { label: "Bug Report" },
          },
          {
            id: "agent-1",
            type: "agent",
            position: { x: 340, y: 160 },
            data: {
              label: "Bug Triage Engineer",
              agentId: bugTriageId,
              promptTemplate:
                "Bug: {{input.bug.title}}\n\nDetails:\n{{input.bug.description}}",
            },
          },
          {
            id: "agent-2",
            type: "agent",
            position: { x: 640, y: 160 },
            data: {
              label: "QA Spec Writer",
              agentId: qaSpecId,
              promptTemplate: "Write QA test cases for:\n\n{{agent-1.output}}",
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 940, y: 160 },
            data: { label: "Triage & QA Spec", promptTemplate: "{{agent-2.output}}" },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "agent-1" },
          { id: "e2", source: "agent-1", target: "agent-2" },
          { id: "e3", source: "agent-2", target: "output-1" },
        ],
      },
      {
        name: "Deep Research & Executive Brief",
        description:
          "Researches any topic in depth and synthesizes a concise executive summary with next steps.",
        templateCategory: "Research",
        templateSummary:
          "Multi-agent research pipeline: Research Analyst extracts facts and Technical Writer crafts an executive brief.",
        cloneCount: 0,
        nodes: [
          {
            id: "trigger-1",
            type: "trigger",
            position: { x: 60, y: 160 },
            data: { label: "Topic Input" },
          },
          {
            id: "agent-1",
            type: "agent",
            position: { x: 340, y: 160 },
            data: {
              label: "Research Analyst",
              agentId: researcherId ?? triageAgentId,
              promptTemplate: "Analyze the following topic in detail:\n\n{{trigger-1.output}}",
            },
          },
          {
            id: "agent-2",
            type: "agent",
            position: { x: 640, y: 160 },
            data: {
              label: "Technical Writer",
              agentId: writerId ?? responderAgentId,
              promptTemplate:
                "Turn these research findings into an executive brief:\n\n{{agent-1.output}}",
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 940, y: 160 },
            data: { label: "Executive Brief", promptTemplate: "{{agent-2.output}}" },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "agent-1" },
          { id: "e2", source: "agent-1", target: "agent-2" },
          { id: "e3", source: "agent-2", target: "output-1" },
        ],
      },
    ];

    for (const preset of presets) {
      if (existingPublicNames.has(preset.name)) continue;
      const prerequisites = await extractWorkflowPrerequisites(preset.nodes);
      await prisma.workflow.create({
        data: {
          userId: primaryUser.id,
          name: preset.name,
          description: preset.description,
          isPublic: true,
          templateCategory: preset.templateCategory,
          templateSummary: preset.templateSummary,
          prerequisites,
          cloneCount: preset.cloneCount,
          publishedAt: new Date(),
          nodes: preset.nodes,
          edges: preset.edges,
        },
      });
    }
  }
}

export function ensureSeeded(): Promise<void> {
  if (!seededPromise) {
    seededPromise = runSeed().catch((err) => {
      seededPromise = null;
      throw err;
    });
  }
  return seededPromise;
}
