import { spawn, type ChildProcess } from "child_process";
import crypto from "crypto";
import fs from "fs";
import http, { type IncomingMessage, type Server, type ServerResponse } from "http";
import net from "net";
import path from "path";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const RUN_TS = Date.now();
const USER_EMAIL = `e2e-mocks-${RUN_TS}@flowforge.test`;
const ADMIN_EMAIL = `e2e-admin-${RUN_TS}@flowforge.test`;
const TEST_PASSWORD = "PlaywrightMockPass!2026";
const DIST_DIR = `.next-e2e-mocks-${RUN_TS}`;

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") {
        srv.close(() => reject(new Error("Failed to allocate free port")));
        return;
      }
      const port = addr.port;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function listenServer(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Failed to bind mock HTTP server"));
        return;
      }
      resolve(addr.port);
    });
  });
}

function closeServer(server: Server | null): Promise<void> {
  if (!server) return Promise.resolve();
  return new Promise((resolve) => {
    server.close(() => resolve());
  });
}

async function waitForServerReady(
  url: string,
  proc: ChildProcess,
  getLogs: () => string,
  timeoutMs = 90_000
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(
        `Next.js test server exited early with code ${proc.exitCode}.\nLogs:\n${getLogs()}`
      );
    }
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok || res.status === 401) return;
    } catch {
      // server not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for Next.js test server at ${url}.\nLogs:\n${getLogs()}`);
}

function parseSseEvents(raw: string): Array<Record<string, unknown>> {
  const events: Array<Record<string, unknown>> = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") continue;
    try {
      events.push(JSON.parse(payload) as Record<string, unknown>);
    } catch {
      // ignore non-JSON chunks
    }
  }
  return events;
}

test.describe.serial("FlowForge Mock Servers & Admin Support E2E Suite", () => {
  test.describe.configure({ timeout: 120_000 });

  let appProc: ChildProcess | null = null;
  let appBaseUrl = "";

  let llmServer: Server | null = null;
  let llmBaseUrl = "";
  const llmRequests: Array<{ path: string; body?: Record<string, unknown> }> = [];

  let mcpServer: Server | null = null;
  let mcpUrl = "";
  const mcpCalls: Array<{ method: string; params?: Record<string, unknown>; auth?: string }> = [];

  let webhookServer: Server | null = null;
  let webhookBaseUrl = "";
  const webhookRequests: Array<{
    method: string;
    url: string;
    headers: http.IncomingHttpHeaders;
    body: Record<string, unknown>;
  }> = [];

  let userContext: BrowserContext | null = null;
  let userPage: Page;
  let adminContext: BrowserContext | null = null;
  let adminPage: Page;

  let regularUserId = "";
  let adminUserId = "";
  let integrationId = "";
  let mcpToolId = "";
  let webhookToolId = "";
  let agentId = "";
  let ticketId = "";

  test.beforeAll(async ({ browser }, testInfo) => {
    testInfo.setTimeout(120_000);
    // 1. Start Mock OpenAI-Compatible LLM Server (/v1/models, /v1/chat/completions)
    llmServer = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
      const reqUrl = req.url || "/";
      if (req.method === "GET" && reqUrl === "/v1/models") {
        llmRequests.push({ path: reqUrl });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            object: "list",
            data: [
              { id: "mock-gpt-4o", object: "model", owned_by: "mock-openai" },
              { id: "mock-reasoning-1", object: "model", owned_by: "mock-openai" },
            ],
          })
        );
        return;
      }

      if (req.method === "POST" && reqUrl === "/v1/chat/completions") {
        const body = await readJsonBody(req);
        llmRequests.push({ path: reqUrl, body });

        const messages = Array.isArray(body.messages)
          ? (body.messages as Array<{ role?: string; content?: string }>)
          : [];
        const tools = Array.isArray(body.tools)
          ? (body.tools as Array<{ function?: { name?: string } }>)
          : [];
        const hasToolResult = messages.some((m) => m.role === "tool");

        // If tools are available and not yet called, return tool_calls (non-streaming turn)
        if (!body.stream && tools.length > 0 && !hasToolResult) {
          const toolCalls = tools.map((t, idx) => {
            const name = t.function?.name || "unknown_tool";
            const args =
              name.includes("slack") || name.includes("webhook")
                ? { channel: "#deployments", text: "Deploy v2.4 succeeded from FlowForge E2E" }
                : { query: "status-check" };
            return {
              id: `call_mock_${idx + 1}`,
              type: "function",
              function: {
                name,
                arguments: JSON.stringify(args),
              },
            };
          });

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              id: "chatcmpl-mock-tool",
              object: "chat.completion",
              choices: [
                {
                  index: 0,
                  message: {
                    role: "assistant",
                    content: null,
                    tool_calls: toolCalls,
                  },
                  finish_reason: "tool_calls",
                },
              ],
              usage: { prompt_tokens: 42, completion_tokens: 18, total_tokens: 60 },
            })
          );
          return;
        }

        const toolMessages = messages
          .filter((m) => m.role === "tool")
          .map((m) => m.content || "")
          .join(" | ");
        const finalAnswer = toolMessages
          ? `Mock LLM verified tool outputs: ${toolMessages}`
          : "Mock LLM direct streaming response OK.";

        if (body.stream) {
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
          });
          const mid = Math.ceil(finalAnswer.length / 2);
          const chunk1 = finalAnswer.slice(0, mid);
          const chunk2 = finalAnswer.slice(mid);
          res.write(
            `data: ${JSON.stringify({
              id: "chatcmpl-mock-stream",
              object: "chat.completion.chunk",
              choices: [{ index: 0, delta: { content: chunk1 } }],
            })}\n\n`
          );
          res.write(
            `data: ${JSON.stringify({
              id: "chatcmpl-mock-stream",
              object: "chat.completion.chunk",
              choices: [{ index: 0, delta: { content: chunk2 } }],
              usage: { prompt_tokens: 50, completion_tokens: 25, total_tokens: 75 },
            })}\n\n`
          );
          res.write("data: [DONE]\n\n");
          res.end();
          return;
        }

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            id: "chatcmpl-mock-final",
            object: "chat.completion",
            choices: [
              {
                index: 0,
                message: { role: "assistant", content: finalAnswer },
                finish_reason: "stop",
              },
            ],
            usage: { prompt_tokens: 50, completion_tokens: 25, total_tokens: 75 },
          })
        );
        return;
      }

      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
    });
    const llmPort = await listenServer(llmServer);
    llmBaseUrl = `http://127.0.0.1:${llmPort}/v1`;

    // 2. Start Mock MCP Server (JSON-RPC: initialize, tools/list, tools/call)
    mcpServer = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
      if (req.method !== "POST") {
        res.writeHead(405).end();
        return;
      }
      const rpc = await readJsonBody(req);
      const id = rpc.id ?? 1;
      const method = String(rpc.method ?? "");
      const params = (rpc.params ?? {}) as Record<string, unknown>;
      mcpCalls.push({
        method,
        params,
        auth: typeof req.headers.authorization === "string" ? req.headers.authorization : undefined,
      });

      if (method === "initialize") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion: "2024-11-05",
              capabilities: { tools: {} },
              serverInfo: { name: "flowforge-mock-mcp", version: "1.0.0" },
            },
          })
        );
        return;
      }

      if (method === "tools/list") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              tools: [
                {
                  name: "mock_mcp_lookup",
                  description: "Looks up mock deployment status via MCP JSON-RPC",
                  inputSchema: {
                    type: "object",
                    properties: {
                      query: { type: "string", description: "Lookup query" },
                    },
                    required: ["query"],
                  },
                },
              ],
            },
          })
        );
        return;
      }

      if (method === "tools/call") {
        const toolName = String(params.name ?? "unknown");
        const args = (params.arguments ?? {}) as Record<string, unknown>;
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    mcpOk: true,
                    tool: toolName,
                    echoedArgs: args,
                  }),
                },
              ],
            },
          })
        );
        return;
      }

      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Method not found: ${method}` },
        })
      );
    });
    const mcpPort = await listenServer(mcpServer);
    mcpUrl = `http://127.0.0.1:${mcpPort}/mcp`;

    // 3. Start Mock App Connector Webhook Server (Slack / GitHub outbound payloads)
    webhookServer = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
      const body = await readJsonBody(req);
      webhookRequests.push({
        method: req.method || "POST",
        url: req.url || "/",
        headers: req.headers,
        body,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, deliveredTo: req.url, ts: "1700000000.0001" }));
    });
    const webhookPort = await listenServer(webhookServer);
    webhookBaseUrl = `http://127.0.0.1:${webhookPort}`;

    // 4. Start isolated Next.js dev server with explicit test-only env guards
    const appPort = await getFreePort();
    appBaseUrl = `http://127.0.0.1:${appPort}`;
    const nextBin = path.resolve(process.cwd(), "node_modules/.bin/next");

    const appLogs: string[] = [];
    appProc = spawn(nextBin, ["dev", "-p", String(appPort), "-H", "127.0.0.1"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "development",
        NEXT_DIST_DIR: DIST_DIR,
        FLOWFORGE_ALLOW_LOCALHOST_FOR_TESTS: "1",
        ADMIN_EMAILS: ADMIN_EMAIL,
      },
      stdio: "pipe",
    });
    appProc.stdout?.on("data", (d) => appLogs.push(d.toString()));
    appProc.stderr?.on("data", (d) => appLogs.push(d.toString()));

    await waitForServerReady(
      `${appBaseUrl}/api/auth/me`,
      appProc,
      () => appLogs.join("").slice(-3000),
      90_000
    );

    // 5. Create isolated browser contexts for regular user and ephemeral admin
    userContext = await browser.newContext({ baseURL: appBaseUrl });
    userPage = await userContext.newPage();

    adminContext = await browser.newContext({ baseURL: appBaseUrl });
    adminPage = await adminContext.newPage();
  });

  test.afterAll(async () => {
    try {
      // Prune all test rows from DB (including any leftovers from interrupted runs)
      const testUsers = await prisma.user.findMany({
        where: {
          OR: [
            { email: { startsWith: "e2e-mocks-" } },
            { email: { startsWith: "e2e-admin-" } },
          ],
        },
        select: { id: true },
      });
      const testUserIds = testUsers.map((u) => u.id);

      await prisma.supportTicket.deleteMany({
        where: {
          OR: [
            { email: { startsWith: "e2e-mocks-" } },
            { email: { startsWith: "e2e-admin-" } },
            ...(testUserIds.length > 0 ? [{ userId: { in: testUserIds } }] : []),
          ],
        },
      });

      if (testUserIds.length > 0) {
        await prisma.sandboxRun.deleteMany({
          where: { agent: { userId: { in: testUserIds } } },
        });
        await prisma.agent.deleteMany({ where: { userId: { in: testUserIds } } });
        await prisma.tool.deleteMany({ where: { userId: { in: testUserIds } } });
        await prisma.aiIntegration.deleteMany({ where: { userId: { in: testUserIds } } });
        await prisma.workflow.deleteMany({ where: { userId: { in: testUserIds } } });
      }

      await prisma.user.deleteMany({
        where: {
          OR: [
            { email: { startsWith: "e2e-mocks-" } },
            { email: { startsWith: "e2e-admin-" } },
          ],
        },
      });

      const remainingUsers = await prisma.user.count({
        where: {
          OR: [
            { email: { startsWith: "e2e-mocks-" } },
            { email: { startsWith: "e2e-admin-" } },
          ],
        },
      });
      const remainingTickets = await prisma.supportTicket.count({
        where: {
          OR: [
            { email: { startsWith: "e2e-mocks-" } },
            { email: { startsWith: "e2e-admin-" } },
          ],
        },
      });
      expect(remainingUsers).toBe(0);
      expect(remainingTickets).toBe(0);
    } finally {
      await userContext?.close();
      await adminContext?.close();
      await closeServer(llmServer);
      await closeServer(mcpServer);
      await closeServer(webhookServer);
      if (appProc && !appProc.killed) {
        appProc.kill("SIGTERM");
        await new Promise((r) => setTimeout(r, 500));
        if (!appProc.killed) appProc.kill("SIGKILL");
      }
      fs.rmSync(path.resolve(process.cwd(), DIST_DIR), { recursive: true, force: true });
      await prisma.$disconnect();
    }
  });

  test("1. Register test user & connect Mock OpenAI-Compatible LLM (/v1/models)", async () => {
    const regRes = await userPage.request.post("/api/auth/register", {
      data: {
        name: "Mock E2E Tester",
        email: USER_EMAIL,
        password: TEST_PASSWORD,
      },
    });
    expect(regRes.status()).toBe(201);

    const dbUser = await prisma.user.findUnique({
      where: { email: USER_EMAIL },
      select: { id: true },
    });
    expect(dbUser?.id).toBeTruthy();
    regularUserId = dbUser!.id;

    // Create OpenAI-compatible integration pointing to Mock LLM Server
    const intRes = await userPage.request.post("/api/integrations", {
      data: {
        name: `Mock OpenAI ${RUN_TS}`,
        provider: "openai-compatible",
        baseUrl: llmBaseUrl,
        apiKey: "sk-mock-openai-key-123",
        defaultModel: "mock-gpt-4o",
        isDefault: true,
      },
    });
    expect(intRes.status()).toBe(201);
    const createdInt = await intRes.json();
    integrationId = createdInt.id;
    expect(integrationId).toBeTruthy();

    // Fetch live models via /api/integrations/models -> hits Mock LLM /v1/models
    const modelsRes = await userPage.request.post("/api/integrations/models", {
      data: { integrationId },
    });
    expect(modelsRes.ok()).toBeTruthy();
    const modelsData = await modelsRes.json();
    expect(modelsData.source).toBe("live");
    expect(modelsData.models.map((m: { value: string }) => m.value)).toEqual([
      "mock-gpt-4o",
      "mock-reasoning-1",
    ]);
    expect(llmRequests.some((r) => r.path === "/v1/models")).toBe(true);
  });

  test("2. Mock MCP Server: initialize, tools/list via /api/tools/mcp-discover, and register MCP tool", async () => {
    // Direct JSON-RPC initialize check against mock MCP server
    const initRes = await fetch(mcpUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "e2e", version: "1.0" } },
      }),
    });
    expect(initRes.ok).toBe(true);
    const initJson = (await initRes.json()) as { result?: { serverInfo?: { name?: string } } };
    expect(initJson.result?.serverInfo?.name).toBe("flowforge-mock-mcp");

    // Discover MCP tools through FlowForge API (/api/tools/mcp-discover)
    const discoverRes = await userPage.request.post("/api/tools/mcp-discover", {
      data: { url: mcpUrl, authHeader: "mcp-secret-token" },
    });
    expect(discoverRes.ok()).toBeTruthy();
    const discoverData = await discoverRes.json();
    expect(discoverData.tools).toHaveLength(1);
    expect(discoverData.tools[0].name).toBe("mock_mcp_lookup");
    expect(
      mcpCalls.some((c) => c.method === "tools/list" && c.auth === "Bearer mcp-secret-token")
    ).toBe(true);

    // Register the discovered MCP tool
    const mcpToolRes = await userPage.request.post("/api/tools", {
      data: {
        name: `mock_mcp_lookup_${RUN_TS}`,
        description: "Mock MCP lookup tool",
        type: "MCP_SERVER",
        parameters: discoverData.tools[0].inputSchema,
        config: {
          url: mcpUrl,
          toolName: "mock_mcp_lookup",
          headers: { Authorization: "mcp-secret-token" },
        },
      },
    });
    expect(mcpToolRes.status()).toBe(201);
    const mcpTool = await mcpToolRes.json();
    mcpToolId = mcpTool.id;
    expect(mcpToolId).toBeTruthy();
  });

  test("3. Mock App Connector Webhook & Agent Sandbox SSE (LLM tool_calls -> MCP tools/call + HTTP Webhook)", async () => {
    // Register an HTTP_WEBHOOK Slack app connector tool pointing to Mock Webhook Server
    const webhookToolRes = await userPage.request.post("/api/tools", {
      data: {
        name: `mock_slack_webhook_${RUN_TS}`,
        description: "Send Slack deployment notification",
        type: "HTTP_WEBHOOK",
        parameters: {
          type: "object",
          properties: {
            channel: { type: "string" },
            text: { type: "string" },
          },
          required: ["channel", "text"],
        },
        config: {
          url: `${webhookBaseUrl}/slack/webhook`,
          method: "POST",
          headers: { Authorization: "slack-bot-token-xyz" },
        },
      },
    });
    expect(webhookToolRes.status()).toBe(201);
    const webhookTool = await webhookToolRes.json();
    webhookToolId = webhookTool.id;
    expect(webhookToolId).toBeTruthy();

    // Create an Agent wired to Mock LLM + Mock MCP Tool + Mock Slack Webhook Tool
    const agentRes = await userPage.request.post("/api/agents", {
      data: {
        name: `Mock Tool Agent ${RUN_TS}`,
        description: "E2E agent exercising mock LLM, MCP, and webhook tools",
        integrationId,
        model: "mock-gpt-4o",
        systemPrompt: "You are a deployment assistant. Use your tools and summarize.",
        toolIds: [mcpToolId, webhookToolId],
      },
    });
    expect(agentRes.status()).toBe(201);
    const agent = await agentRes.json();
    agentId = agent.id;
    expect(agentId).toBeTruthy();

    // Run Agent Sandbox SSE -> Mock LLM issues tool_calls -> FlowForge executes MCP tools/call & Webhook POST -> Mock LLM streams final response
    const sandboxRes = await userPage.request.post(`/api/agents/${agentId}/sandbox`, {
      data: {
        input: "Check deployment status via MCP and notify Slack.",
      },
    });
    expect(sandboxRes.ok()).toBeTruthy();
    const sseRaw = await sandboxRes.text();
    const events = parseSseEvents(sseRaw);

    const completeEvent = events.find((e) => e.type === "complete");
    expect(completeEvent).toBeTruthy();
    expect(completeEvent?.isSimulated).toBe(false);
    expect(completeEvent?.provider).toBe("openai-compatible");
    expect(String(completeEvent?.output ?? "")).toContain("Mock LLM verified tool outputs:");

    // Verify Mock MCP Server received tools/call
    const mcpToolCall = mcpCalls.find((c) => c.method === "tools/call");
    expect(mcpToolCall).toBeTruthy();
    expect(mcpToolCall?.params?.name).toBe("mock_mcp_lookup");
    expect(mcpToolCall?.auth).toBe("Bearer mcp-secret-token");

    // Verify Mock App Connector Webhook Server received outbound Slack payload
    expect(webhookRequests.length).toBeGreaterThanOrEqual(1);
    const slackReq = webhookRequests.find((r) => r.url === "/slack/webhook");
    expect(slackReq).toBeTruthy();
    expect(slackReq?.method).toBe("POST");
    expect(slackReq?.headers.authorization).toBe("Bearer slack-bot-token-xyz");
    expect(slackReq?.headers["user-agent"]).toBe("FlowForge-Agent/1.0");
    expect(slackReq?.body).toEqual({
      channel: "#deployments",
      text: "Deploy v2.4 succeeded from FlowForge E2E",
    });
  });

  test("4. Admin Support: GET /api/admin/support & PATCH /api/admin/support/[id] with ephemeral admin user", async () => {
    // 1. Regular user creates a support ticket
    const ticketRes = await userPage.request.post("/api/support", {
      data: {
        category: "BUG",
        subject: `Mock E2E Support Ticket ${RUN_TS}`,
        message: "Testing admin support triage workflow via Playwright E2E.",
        pagePath: "/integrations",
      },
    });
    expect(ticketRes.status()).toBe(201);
    const ticketData = await ticketRes.json();
    ticketId = ticketData.ticket.id;
    expect(ticketId).toBeTruthy();

    // 2. Non-admin receives 403 on GET and PATCH
    const nonAdminGet = await userPage.request.get("/api/admin/support");
    expect(nonAdminGet.status()).toBe(403);
    const nonAdminPatch = await userPage.request.patch(`/api/admin/support/${ticketId}`, {
      data: { status: "IN_PROGRESS" },
    });
    expect(nonAdminPatch.status()).toBe(403);

    // 3. Create ephemeral admin user via Prisma and sign in
    const adminUser = await prisma.user.create({
      data: {
        email: ADMIN_EMAIL,
        name: "Ephemeral E2E Admin",
        passwordHash: hashPassword(TEST_PASSWORD),
        plan: "pro",
      },
      select: { id: true },
    });
    adminUserId = adminUser.id;
    expect(adminUserId).toBeTruthy();

    const adminLoginRes = await adminPage.request.post("/api/auth/login", {
      data: {
        email: ADMIN_EMAIL,
        password: TEST_PASSWORD,
      },
    });
    expect(adminLoginRes.ok()).toBeTruthy();

    // 4. GET /api/admin/support returns tickets and counts
    const adminGetRes = await adminPage.request.get("/api/admin/support");
    expect(adminGetRes.ok()).toBeTruthy();
    const adminGetData = await adminGetRes.json();
    const foundTicket = (adminGetData.tickets as Array<{ id: string; status: string }>).find(
      (t) => t.id === ticketId
    );
    expect(foundTicket).toBeTruthy();
    expect(foundTicket?.status).toBe("OPEN");
    expect(adminGetData.counts.ALL).toBeGreaterThanOrEqual(1);

    // 5. PATCH /api/admin/support/[id] -> IN_PROGRESS, then RESOLVED
    const patchInProgress = await adminPage.request.patch(`/api/admin/support/${ticketId}`, {
      data: {
        status: "IN_PROGRESS",
        adminNote: "Investigating in E2E suite",
        notifyUser: false,
      },
    });
    expect(patchInProgress.ok()).toBeTruthy();
    const inProgData = await patchInProgress.json();
    expect(inProgData.ticket.status).toBe("IN_PROGRESS");
    expect(inProgData.ticket.adminNote).toBe("Investigating in E2E suite");
    expect(inProgData.ticket.resolvedAt).toBeNull();

    const patchResolved = await adminPage.request.patch(`/api/admin/support/${ticketId}`, {
      data: {
        status: "RESOLVED",
        adminNote: "Resolved in E2E suite",
        notifyUser: false,
      },
    });
    expect(patchResolved.ok()).toBeTruthy();
    const resolvedData = await patchResolved.json();
    expect(resolvedData.ticket.status).toBe("RESOLVED");
    expect(resolvedData.ticket.resolvedAt).toBeTruthy();

    // 6. Verify /admin/support UI renders the triaged ticket for the ephemeral admin
    await adminPage.goto("/admin/support");
    await expect(adminPage.getByText(`Mock E2E Support Ticket ${RUN_TS}`).first()).toBeVisible({
      timeout: 15_000,
    });
  });
});
