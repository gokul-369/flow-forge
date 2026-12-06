import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";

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
