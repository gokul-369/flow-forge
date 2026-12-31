import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

class CookieJar {
  cookies = new Map<string, string>();

  capture(res: Response) {
    const getSetCookie = (res.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
    const setCookies: string[] =
      typeof getSetCookie === "function"
        ? getSetCookie.call(res.headers)
        : res.headers.get("set-cookie")
          ? [res.headers.get("set-cookie") as string]
          : [];
    for (const raw of setCookies) {
      if (!raw) continue;
      const firstPart = raw.split(";")[0];
      const eq = firstPart.indexOf("=");
      if (eq === -1) continue;
      const name = firstPart.slice(0, eq).trim();
      const val = firstPart.slice(eq + 1).trim();
      if (val === "" || raw.toLowerCase().includes("max-age=0")) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
  }

  header(): string {
    if (this.cookies.size === 0) return "";
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  clear() {
    this.cookies.clear();
  }
}

interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  redirect?: RequestRedirect;
}

async function request(jar: CookieJar | null, pathname: string, options: RequestOptions = {}) {
  const headers = new Headers(options.headers || {});
  if (jar) {
    const cookieHeader = jar.header();
    if (cookieHeader) headers.set("cookie", cookieHeader);
  }
  let body = options.body;
  if (
    body !== undefined &&
    body !== null &&
    typeof body === "object" &&
    !(body instanceof Uint8Array) &&
    typeof body !== "string"
  ) {
    if (!headers.has("content-type")) headers.set("content-type", "application/json");
    body = JSON.stringify(body);
  }

  const res = await fetch(`${BASE_URL}${pathname}`, {
    method: options.method,
    headers,
    body: body as BodyInit | undefined,
    redirect: options.redirect || "manual",
  });

  if (jar) jar.capture(res);
  return res;
}

async function jsonRequest(jar: CookieJar | null, pathname: string, options: RequestOptions = {}) {
  const res = await request(jar, pathname, options);
  const text = await res.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return { res, status: res.status, data, text };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readSseEvents(res: Response): Promise<Array<Record<string, any>>> {
  const text = await res.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const events: Array<Record<string, any>> = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("data:")) {
      const payload = line.slice(5).trim();
      if (!payload) continue;
      try {
        events.push(JSON.parse(payload));
      } catch {
        events.push({ raw: payload });
      }
    }
  }
  return events;
}

function buildDodoWebhookHeaders(rawBody: string, secret: string) {
  const webhookId = `msg_e2e_${crypto.randomBytes(8).toString("hex")}`;
  const webhookTs = String(Math.floor(Date.now() / 1000));
  const cleanSecret = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const key = Buffer.from(cleanSecret, "base64");
  const signedContent = `${webhookId}.${webhookTs}.${rawBody}`;
  const sig = crypto.createHmac("sha256", key).update(signedContent).digest("base64");
  return {
    "content-type": "application/json",
    "webhook-id": webhookId,
    "webhook-timestamp": webhookTs,
    "webhook-signature": `v1,${sig}`,
  };
}

test.describe.serial("FlowForge API & Engine E2E Suite", () => {
  const ts = Date.now();
  const rand = crypto.randomBytes(3).toString("hex");
  const runId = `${ts}-${rand}`;
  const mainEmail = `e2e-${ts}-${rand}-a@flowforge.test`;
  const clonerEmail = `e2e-${ts}-${rand}-b@flowforge.test`;
  const initialPassword = "E2ePassword!123";
  const resetPassword = "E2eResetPassword!456";
  const updatedPassword = "E2eUpdatedPassword!789";
  let activeMainPassword = initialPassword;

  const mainJar = new CookieJar();
  const clonerJar = new CookieJar();
  const anonJar = new CookieJar();

  const createdAgents: string[] = [];
  const createdFlows: string[] = [];
  const createdTools: string[] = [];
  const createdIntegrations: string[] = [];
  const clonerFlows: string[] = [];

  let mockIntegrationId: string | null = null;
  let primaryAgentId: string | null = null;
  let primaryFlowId: string | null = null;
  let primaryFlowToken: string | null = null;

  let openaiIntegrationId: string | null = null;
  let geminiIntegrationId: string | null = null;
  let anthropicIntegrationId: string | null = null;
  let multiFlowId: string | null = null;
  let multiFlowToken: string | null = null;
  let mathToolId: string | null = null;

  test.beforeAll(async () => {
    // Warm up server & DB connection (handles serverless DB cold start)
    await fetch(`${BASE_URL}/api/auth/me`).catch(() => null);
  });

  test.afterAll(async () => {
    // 1. Best-effort API cleanup
    for (const id of clonerFlows) {
      await jsonRequest(clonerJar, `/api/flows/${id}`, { method: "DELETE" }).catch(() => null);
    }
    for (const id of createdFlows) {
      await jsonRequest(mainJar, `/api/flows/${id}`, { method: "DELETE" }).catch(() => null);
    }
    for (const id of createdAgents) {
      await jsonRequest(mainJar, `/api/agents/${id}`, { method: "DELETE" }).catch(() => null);
    }
    for (const id of createdTools) {
      await jsonRequest(mainJar, `/api/tools/${id}`, { method: "DELETE" }).catch(() => null);
    }
    for (const id of createdIntegrations) {
      await jsonRequest(mainJar, `/api/integrations/${id}`, { method: "DELETE" }).catch(() => null);
    }

    // 2. Guaranteed PostgreSQL pruning via Prisma
    const prisma = new PrismaClient();
    try {
      await prisma.supportTicket.deleteMany({
        where: {
          OR: [
            { email: { in: [mainEmail, clonerEmail] } },
            { email: { startsWith: "e2e-" } },
          ],
        },
      });
      await prisma.user.deleteMany({
        where: {
          OR: [
            { email: { in: [mainEmail, clonerEmail] } },
            { email: { startsWith: "e2e-" } },
          ],
        },
      });
      const remainingE2eUsers = await prisma.user.count({
        where: { email: { startsWith: "e2e-" } },
      });
      const remainingE2eTickets = await prisma.supportTicket.count({
        where: { email: { startsWith: "e2e-" } },
      });
      expect(remainingE2eUsers).toBe(0);
      expect(remainingE2eTickets).toBe(0);
    } finally {
      await prisma.$disconnect();
    }
  });

  // -------------------------------------------------------------------------
  // 1. Auth / Session / OAuth / Forgot & Reset Password
  // -------------------------------------------------------------------------
  test.describe("Auth & OAuth", () => {
    test("1. GET /api/bootstrap unauthenticated returns 401", async () => {
      const { status } = await jsonRequest(anonJar, "/api/bootstrap");
      expect(status).toBe(401);
    });

    test("2. GET /api/auth/me unauthenticated returns { user: null }", async () => {
      const { status, data } = await jsonRequest(anonJar, "/api/auth/me");
      expect(status).toBe(200);
      expect(data.user).toBeNull();
    });

    test("3. GET /api/auth/oauth/google redirects with state cookie", async () => {
      const res = await request(anonJar, "/api/auth/oauth/google");
      expect(res.status).toBe(307);
      const loc = res.headers.get("location") || "";
      expect(loc.includes("accounts.google.com") || loc.includes("authError=")).toBeTruthy();
    });

    test("4. GET /api/auth/oauth/github redirects with state cookie", async () => {
      const res = await request(anonJar, "/api/auth/oauth/github");
      expect(res.status).toBe(307);
      const loc = res.headers.get("location") || "";
      expect(loc.includes("github.com") || loc.includes("authError=")).toBeTruthy();
    });

    test("5. POST /api/auth/register rejects invalid email/password (400)", async () => {
      const { status } = await jsonRequest(mainJar, "/api/auth/register", {
        method: "POST",
        body: { name: "Bad", email: "not-an-email", password: "short" },
      });
      expect(status).toBe(400);
    });

    test("6. POST /api/auth/register creates fresh account A and sets session (201)", async () => {
      const { status, data } = await jsonRequest(mainJar, "/api/auth/register", {
        method: "POST",
        body: { name: "E2E Main User", email: mainEmail, password: initialPassword },
      });
      expect(status).toBe(201);
      expect(data.user.email).toBe(mainEmail);
      expect(mainJar.cookies.has("ff_session")).toBe(true);
    });

    test("7. POST /api/auth/register rejects duplicate email (409)", async () => {
      const dupJar = new CookieJar();
      const { status } = await jsonRequest(dupJar, "/api/auth/register", {
        method: "POST",
        body: { name: "Dup", email: mainEmail, password: initialPassword },
      });
      expect(status).toBe(409);
    });

    test("8. POST /api/auth/logout clears session and re-login succeeds", async () => {
      const logoutRes = await jsonRequest(mainJar, "/api/auth/logout", { method: "POST" });
      expect(logoutRes.status).toBe(200);
      const meAfterLogout = await jsonRequest(mainJar, "/api/auth/me");
      expect(meAfterLogout.data.user).toBeNull();

      const badLogin = await jsonRequest(mainJar, "/api/auth/login", {
        method: "POST",
        body: { email: mainEmail, password: "wrong-password" },
      });
      expect(badLogin.status).toBe(401);

      const goodLogin = await jsonRequest(mainJar, "/api/auth/login", {
        method: "POST",
        body: { email: mainEmail, password: activeMainPassword },
      });
      expect(goodLogin.status).toBe(200);
      expect(goodLogin.data.user.email).toBe(mainEmail);
    });

    test("9. POST /api/auth/forgot-password & /api/auth/reset-password flow", async () => {
      const badEmail = await jsonRequest(anonJar, "/api/auth/forgot-password", {
        method: "POST",
        body: { email: "invalid" },
      });
      expect(badEmail.status).toBe(400);

      const forgotRes = await jsonRequest(anonJar, "/api/auth/forgot-password", {
        method: "POST",
        body: { email: mainEmail },
      });
      expect(forgotRes.status).toBe(200);
      expect(forgotRes.data.ok).toBe(true);
      expect(typeof forgotRes.data.resetToken).toBe("string");
      expect(forgotRes.data.resetToken.length).toBeGreaterThan(10);

      // Invalid code must fail with 400
      const badReset = await jsonRequest(anonJar, "/api/auth/reset-password", {
        method: "POST",
        body: {
          resetToken: forgotRes.data.resetToken,
          code: "000000",
          newPassword: resetPassword,
        },
      });
      expect(badReset.status).toBe(400);

      if (forgotRes.data.devCode) {
        const resetJar = new CookieJar();
        const okReset = await jsonRequest(resetJar, "/api/auth/reset-password", {
          method: "POST",
          body: {
            resetToken: forgotRes.data.resetToken,
            code: forgotRes.data.devCode,
            newPassword: resetPassword,
          },
        });
        expect(okReset.status).toBe(200);
        expect(okReset.data.ok).toBe(true);
        activeMainPassword = resetPassword;

        const loginAfterReset = await jsonRequest(mainJar, "/api/auth/login", {
          method: "POST",
          body: { email: mainEmail, password: activeMainPassword },
        });
        expect(loginAfterReset.status).toBe(200);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 2. Bootstrap & Quickstart Templates
  // -------------------------------------------------------------------------
  test.describe("Bootstrap & Templates", () => {
    test("10. GET /api/bootstrap returns seeded integration, metrics, and free plan", async () => {
      const { status, data } = await jsonRequest(mainJar, "/api/bootstrap");
      expect(status).toBe(200);
      expect(data.user.email).toBe(mainEmail);
      expect(data.user.plan).toBe("free");
      expect(Array.isArray(data.agents)).toBe(true);
      expect(Array.isArray(data.flows)).toBe(true);
      expect(Array.isArray(data.tools)).toBe(true);
      expect(Array.isArray(data.integrations)).toBe(true);
      expect(data.integrations.length).toBeGreaterThanOrEqual(1);
      mockIntegrationId = data.integrations[0].id;
    });

    test("11. POST /api/templates deploys quickstart blueprint (code-review)", async () => {
      const badTpl = await jsonRequest(mainJar, "/api/templates", {
        method: "POST",
        body: { templateId: "non-existent" },
      });
      expect(badTpl.status).toBe(400);

      const res = await jsonRequest(mainJar, "/api/templates", {
        method: "POST",
        body: { templateId: "code-review" },
      });
      expect(res.status).toBe(201);
      expect(res.data.workflow?.id).toBeTruthy();
      expect(Array.isArray(res.data.createdAgents)).toBe(true);
      expect(res.data.createdAgents.length).toBe(1);
      createdFlows.push(res.data.workflow.id);
      createdAgents.push(res.data.createdAgents[0].id);
      for (const t of res.data.createdTools || []) createdTools.push(t.id);
    });
  });

  // -------------------------------------------------------------------------
  // 3. Free Plan Limits + Agent Studio & Sandbox SSE
  // -------------------------------------------------------------------------
  test.describe("Agents & Free Limits", () => {
    test("12. Reach 3 agents on Free plan (201) and GET /api/agents at limit returns 200", async () => {
      // 1 agent already created by code-review template; create 2 more to reach Free limit (3)
      for (let i = 2; i <= 3; i++) {
        const { status, data } = await jsonRequest(mainJar, "/api/agents", {
          method: "POST",
          body: {
            name: `E2E Agent ${i}`,
            role: "Tester",
            systemPrompt: "Respond concisely with E2E_OK.",
            model: "flowforge-sim-1",
            integrationId: mockIntegrationId,
          },
        });
        expect(status).toBe(201);
        createdAgents.push(data.id);
      }
      primaryAgentId = createdAgents[1];

      const listRes = await jsonRequest(mainJar, "/api/agents");
      expect(listRes.status).toBe(200);
      expect(listRes.data.length).toBe(3);
    });

    test("13. POST /api/agents 4th agent on Free plan returns 402 PLAN_LIMIT_REACHED", async () => {
      const { status, data } = await jsonRequest(mainJar, "/api/agents", {
        method: "POST",
        body: {
          name: "E2E Agent 4 Blocked",
          role: "Tester",
          systemPrompt: "Blocked",
          model: "flowforge-sim-1",
          integrationId: mockIntegrationId,
        },
      });
      expect(status).toBe(402);
      expect(data.code).toBe("PLAN_LIMIT_REACHED");
    });

    test("14. PATCH /api/agents/:id updates agent config (200)", async () => {
      const { status, data } = await jsonRequest(mainJar, `/api/agents/${primaryAgentId}`, {
        method: "PATCH",
        body: { description: "Updated by E2E suite" },
      });
      expect(status).toBe(200);
      expect(data.description).toBe("Updated by E2E suite");
    });

    test("15. POST /api/agents/:id/sandbox streams SSE completion", async () => {
      const res = await request(mainJar, `/api/agents/${primaryAgentId}/sandbox`, {
        method: "POST",
        body: { input: "Ping from E2E sandbox test" },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type") || "").toContain("text/event-stream");
      const events = await readSseEvents(res);
      expect(events.length).toBeGreaterThan(0);
      const doneEvt = events.find((e) => e.type === "complete");
      expect(doneEvt).toBeTruthy();
      expect(typeof doneEvt?.output).toBe("string");
      expect((doneEvt?.output as string).length).toBeGreaterThan(0);
    });
  });

  // -------------------------------------------------------------------------
  // 4. Flow Canvas, DAG Run SSE, Free Flow Limits & Invoke Gate
  // -------------------------------------------------------------------------
  test.describe("Flows & Free Limits", () => {
    const makeSimpleDag = (agentId: string | null) => ({
      nodes: [
        { id: "trigger-1", type: "trigger", position: { x: 0, y: 0 }, data: { label: "Trigger" } },
        { id: "agent-1", type: "agent", position: { x: 250, y: 0 }, data: { label: "Agent", agentId } },
        { id: "output-1", type: "output", position: { x: 500, y: 0 }, data: { label: "Output" } },
      ],
      edges: [
        { id: "e-1", source: "trigger-1", target: "agent-1" },
        { id: "e-2", source: "agent-1", target: "output-1" },
      ],
    });

    test("16. Reach 2 flows on Free plan (201) and GET /api/flows at limit returns 200", async () => {
      // 1 flow already created by code-review template; create 1 more to reach Free limit (2)
      const dag = makeSimpleDag(primaryAgentId);
      const { status, data } = await jsonRequest(mainJar, "/api/flows", {
        method: "POST",
        body: {
          name: `E2E Free Flow 2 (${runId})`,
          description: "E2E Free DAG workflow",
          ...dag,
        },
      });
      expect(status).toBe(201);
      createdFlows.push(data.id);
      primaryFlowId = data.id;

      const listRes = await jsonRequest(mainJar, "/api/flows");
      expect(listRes.status).toBe(200);
      expect(listRes.data.length).toBe(2);
    });

    test("17. POST /api/flows 3rd flow on Free plan returns 402 PLAN_LIMIT_REACHED", async () => {
      const dag = makeSimpleDag(primaryAgentId);
      const { status, data } = await jsonRequest(mainJar, "/api/flows", {
        method: "POST",
        body: { name: "E2E Flow 3 Blocked", description: "Blocked", ...dag },
      });
      expect(status).toBe(402);
      expect(data.code).toBe("PLAN_LIMIT_REACHED");
    });

    test("18. PATCH /api/flows/:id updates flow metadata (200)", async () => {
      const { status, data } = await jsonRequest(mainJar, `/api/flows/${primaryFlowId}`, {
        method: "PATCH",
        body: { description: "Updated E2E DAG workflow" },
      });
      expect(status).toBe(200);
      expect(data.description).toBe("Updated E2E DAG workflow");
    });

    test("19. POST /api/flows/:id/run executes Free DAG and streams SSE run:complete", async () => {
      const res = await request(mainJar, `/api/flows/${primaryFlowId}/run`, {
        method: "POST",
        body: { input: "Hello from E2E Free DAG run" },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type") || "").toContain("text/event-stream");
      const events = await readSseEvents(res);
      const complete = events.find((e) => e.type === "run:complete");
      expect(complete).toBeTruthy();
      expect(complete?.status).toBe("COMPLETED");
    });

    test("20. POST /api/flows/:id/token generates API token (200)", async () => {
      const { status, data } = await jsonRequest(mainJar, `/api/flows/${primaryFlowId}/token`, {
        method: "POST",
      });
      expect(status).toBe(200);
      expect(typeof data.apiToken).toBe("string");
      expect(data.apiToken.startsWith("ff_flow_")).toBe(true);
      primaryFlowToken = data.apiToken;
    });

    test("21. POST /api/v1/flows/:id/invoke returns 402 on Free plan", async () => {
      const { status, data } = await jsonRequest(anonJar, `/api/v1/flows/${primaryFlowId}/invoke`, {
        method: "POST",
        headers: { Authorization: `Bearer ${primaryFlowToken}` },
        body: { input: "Should be gated on Free" },
      });
      expect(status).toBe(402);
      expect(data.code).toBe("PLAN_LIMIT_REACHED");
    });

    test("22. POST /api/flows/:id/publish returns 402 on Free plan", async () => {
      const { status, data } = await jsonRequest(mainJar, `/api/flows/${primaryFlowId}/publish`, {
        method: "POST",
        body: { isPublic: true, templateCategory: "Engineering", templateSummary: "E2E Template" },
      });
      expect(status).toBe(402);
      expect(data.code).toBe("PLAN_LIMIT_REACHED");
    });
  });

  // -------------------------------------------------------------------------
  // 5. Payment / Billing Scenarios + Pro Upgrade
  // -------------------------------------------------------------------------
  test.describe("Billing & Pro Upgrade", () => {
    test("23. POST /api/billing/checkout unauthenticated returns 401 and team returns 400", async () => {
      const unauth = await jsonRequest(anonJar, "/api/billing/checkout", {
        method: "POST",
        body: { plan: "pro", interval: "yearly" },
      });
      expect(unauth.status).toBe(401);

      const team = await jsonRequest(mainJar, "/api/billing/checkout", {
        method: "POST",
        body: { plan: "team", interval: "yearly" },
      });
      expect(team.status).toBe(400);
    });

    test("24. POST /api/billing/checkout for Pro creates Dodo checkoutUrl (or 503 if unconfigured)", async () => {
      const { status, data } = await jsonRequest(mainJar, "/api/billing/checkout", {
        method: "POST",
        body: { plan: "pro", interval: "yearly" },
      });
      if (process.env.DODO_PAYMENTS_API_KEY && process.env.DODO_PRO_YEARLY_PRODUCT_ID) {
        expect(status).toBe(200);
        expect(data.checkoutUrl).toBeTruthy();
        expect(data.provider).toBe("dodo");
      } else {
        expect(status).toBe(503);
      }
    });

    test("25. POST /api/billing/webhook rejects invalid signature (401)", async () => {
      const { status } = await jsonRequest(anonJar, "/api/billing/webhook", {
        method: "POST",
        headers: {
          "webhook-id": "msg_bad",
          "webhook-timestamp": String(Math.floor(Date.now() / 1000)),
          "webhook-signature": "v1,aW52YWxpZA==",
        },
        body: JSON.stringify({ type: "subscription.active" }),
      });
      expect(status).toBe(401);
    });

    test("26. POST /api/billing/webhook valid Dodo signature upgrades user to Pro", async () => {
      const secret = process.env.DODO_PAYMENTS_WEBHOOK_SECRET;
      expect(secret).toBeTruthy();

      const payload = JSON.stringify({
        type: "subscription.active",
        data: {
          subscription_id: `sub_e2e_${runId}`,
          status: "active",
          cancel_at_next_billing_date: false,
          next_billing_date: new Date(Date.now() + 365 * 86_400_000).toISOString(),
          metadata: { interval: "yearly" },
          customer: {
            customer_id: `cus_e2e_${runId}`,
            email: mainEmail,
          },
        },
      });

      const headers = buildDodoWebhookHeaders(payload, secret as string);
      const { status, data } = await jsonRequest(anonJar, "/api/billing/webhook", {
        method: "POST",
        headers,
        body: payload,
      });
      expect(status).toBe(200);
      expect(data.received).toBe(true);
      expect(data.provider).toBe("dodo");

      const meRes = await jsonRequest(mainJar, "/api/auth/me");
      expect(meRes.status).toBe(200);
      expect(meRes.data.user.plan).toBe("pro");
      expect(meRes.data.user.subscriptionStatus).toBe("active");
    });

    test("27. POST /api/billing/checkout returns 409 when already active Pro", async () => {
      const { status } = await jsonRequest(mainJar, "/api/billing/checkout", {
        method: "POST",
        body: { plan: "pro", interval: "yearly" },
      });
      expect(status).toBe(409);
    });

    test("28. POST /api/billing/sync rejects unconfirmed paymentId (400)", async () => {
      const { status, data } = await jsonRequest(mainJar, "/api/billing/sync", {
        method: "POST",
        body: { paymentId: "pay_nonexistent_e2e" },
      });
      expect(status).toBe(400);
      expect(data.synced).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // 6. Multi-Integration AI Providers, Tools & MCP SSRF (Pro)
  // -------------------------------------------------------------------------
  test.describe("Integrations, Tools & SSRF", () => {
    test("29. Create multiple AI integrations (OpenAI, Gemini, Anthropic) on Pro", async () => {
      const modelsRes = await jsonRequest(mainJar, "/api/integrations/models", {
        method: "POST",
        body: { provider: "mock" },
      });
      expect(modelsRes.status).toBe(200);
      expect(Array.isArray(modelsRes.data.models)).toBe(true);

      const specs = [
        {
          name: `E2E OpenAI (${runId})`,
          provider: "openai-compatible",
          baseUrl: "https://api.openai.com/v1",
          defaultModel: "gpt-4o-mini",
          isDefault: false,
        },
        {
          name: `E2E Gemini (${runId})`,
          provider: "gemini",
          baseUrl: "https://generativelanguage.googleapis.com/v1beta",
          defaultModel: "gemini-2.5-flash",
          isDefault: false,
        },
        {
          name: `E2E Anthropic (${runId})`,
          provider: "anthropic",
          baseUrl: "https://api.anthropic.com/v1",
          defaultModel: "claude-3-5-sonnet-latest",
          isDefault: false,
        },
      ];

      for (const spec of specs) {
        const res = await jsonRequest(mainJar, "/api/integrations", {
          method: "POST",
          body: { ...spec, apiKey: "" },
        });
        expect(res.status).toBe(201);
        createdIntegrations.push(res.data.id);
        if (spec.provider === "openai-compatible") openaiIntegrationId = res.data.id;
        if (spec.provider === "gemini") geminiIntegrationId = res.data.id;
        if (spec.provider === "anthropic") anthropicIntegrationId = res.data.id;
      }

      const listRes = await jsonRequest(mainJar, "/api/integrations");
      expect(listRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(listRes.data.some((i: any) => i.id === openaiIntegrationId)).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(listRes.data.some((i: any) => i.id === geminiIntegrationId)).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(listRes.data.some((i: any) => i.id === anthropicIntegrationId)).toBe(true);
    });

    test("30. Create multiple custom tools and locate built-in math tool", async () => {
      const slug = runId.replace(/[^a-zA-Z0-9]/g, "_");
      const tool1 = await jsonRequest(mainJar, "/api/tools", {
        method: "POST",
        body: {
          name: `e2e_webhook_${slug}`,
          description: "E2E custom webhook tool",
          type: "HTTP_WEBHOOK",
          config: { method: "POST", url: "https://example.com/webhook" },
        },
      });
      expect(tool1.status).toBe(201);
      createdTools.push(tool1.data.id);

      const tool2 = await jsonRequest(mainJar, "/api/tools", {
        method: "POST",
        body: {
          name: `e2e_notifier_${slug}`,
          description: "E2E secondary notification webhook tool",
          type: "HTTP_WEBHOOK",
          config: { method: "POST", url: "https://example.com/notify" },
        },
      });
      expect(tool2.status).toBe(201);
      createdTools.push(tool2.data.id);

      const toolsRes = await jsonRequest(mainJar, "/api/tools");
      expect(toolsRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mathTool = toolsRes.data.find((t: any) => t.name === "calculate_math");
      expect(mathTool).toBeTruthy();
      mathToolId = mathTool.id;
    });

    test("31. POST /api/tools/mcp-discover blocks private/SSRF URLs (400)", async () => {
      const ssrfLoopback = await jsonRequest(mainJar, "/api/tools/mcp-discover", {
        method: "POST",
        body: { url: "http://127.0.0.1:8080/mcp" },
      });
      expect(ssrfLoopback.status).toBe(400);

      const ssrfMeta = await jsonRequest(mainJar, "/api/tools/mcp-discover", {
        method: "POST",
        body: { url: "http://169.254.169.254/latest/meta-data" },
      });
      expect(ssrfMeta.status).toBe(400);

      const invalidUrl = await jsonRequest(mainJar, "/api/tools/mcp-discover", {
        method: "POST",
        body: { url: "not-a-valid-url" },
      });
      expect(invalidUrl.status).toBe(400);
    });
  });

  // -------------------------------------------------------------------------
  // 7. Multi-Node, Multi-Integration Visual Workflow (Pro)
  // -------------------------------------------------------------------------
  test.describe("Multi-Integration DAG (Pro)", () => {
    test("32. Pro plan unlocks 4th+ agents (OpenAI & Gemini) and multi-node DAG workflow", async () => {
      const agentOpenAi = await jsonRequest(mainJar, "/api/agents", {
        method: "POST",
        body: {
          name: `E2E OpenAI Analyst (${runId})`,
          role: "Analyst",
          systemPrompt: "Analyze incoming payload and produce a structured summary.",
          model: "gpt-4o-mini",
          integrationId: openaiIntegrationId,
        },
      });
      expect(agentOpenAi.status).toBe(201);
      createdAgents.push(agentOpenAi.data.id);

      const agentGemini = await jsonRequest(mainJar, "/api/agents", {
        method: "POST",
        body: {
          name: `E2E Gemini Reviewer (${runId})`,
          role: "Reviewer",
          systemPrompt: "Refine the OpenAI analysis for final tool computation.",
          model: "gemini-2.5-flash",
          integrationId: geminiIntegrationId,
        },
      });
      expect(agentGemini.status).toBe(201);
      createdAgents.push(agentGemini.data.id);

      // Visual DAG: Trigger -> Agent A (OpenAI) -> Condition -> Agent B (Gemini) -> Tool -> Output
      const multiDag = {
        nodes: [
          { id: "trigger-1", type: "trigger", position: { x: 40, y: 180 }, data: { label: "Trigger" } },
          {
            id: "agent-openai",
            type: "agent",
            position: { x: 260, y: 180 },
            data: {
              label: "Agent A (OpenAI)",
              agentId: agentOpenAi.data.id,
              promptTemplate: "Analyze: {{trigger-1.output}}",
            },
          },
          {
            id: "cond-1",
            type: "condition",
            position: { x: 500, y: 180 },
            data: { label: "Has Structured Output?", conditionExpr: "contains:Structured" },
          },
          {
            id: "agent-gemini",
            type: "agent",
            position: { x: 740, y: 100 },
            data: {
              label: "Agent B (Gemini)",
              agentId: agentGemini.data.id,
              promptTemplate: "Review: {{agent-openai.output}}",
            },
          },
          {
            id: "tool-math",
            type: "tool",
            position: { x: 980, y: 100 },
            data: {
              label: "Compute Score",
              toolId: mathToolId,
              toolArgsTemplate: '{"expression": "21 * 2"}',
            },
          },
          {
            id: "output-1",
            type: "output",
            position: { x: 1220, y: 180 },
            data: {
              label: "Final Output",
              promptTemplate: "Score={{tool-math.value}} | Review={{agent-gemini.output}}",
            },
          },
        ],
        edges: [
          { id: "e-1", source: "trigger-1", target: "agent-openai" },
          { id: "e-2", source: "agent-openai", target: "cond-1" },
          { id: "e-3", source: "cond-1", sourceHandle: "true", target: "agent-gemini", label: "true" },
          { id: "e-4", source: "cond-1", sourceHandle: "false", target: "output-1", label: "false" },
          { id: "e-5", source: "agent-gemini", target: "tool-math" },
          { id: "e-6", source: "tool-math", target: "output-1" },
        ],
      };

      const flowRes = await jsonRequest(mainJar, "/api/flows", {
        method: "POST",
        body: {
          name: `E2E Multi-Integration Flow (${runId})`,
          description: "Trigger -> OpenAI Agent -> Condition -> Gemini Agent -> Tool -> Output",
          ...multiDag,
        },
      });
      expect(flowRes.status).toBe(201);
      multiFlowId = flowRes.data.id;
      createdFlows.push(multiFlowId as string);
    });

    test("33. Execute multi-node, multi-integration DAG SSE to COMPLETED", async () => {
      const res = await request(mainJar, `/api/flows/${multiFlowId}/run`, {
        method: "POST",
        body: { input: "Evaluate multi-integration pipeline" },
      });
      expect(res.status).toBe(200);
      const events = await readSseEvents(res);

      const startOpenAi = events.find((e) => e.type === "node:start" && e.nodeId === "agent-openai");
      const startGemini = events.find((e) => e.type === "node:start" && e.nodeId === "agent-gemini");
      const startCond = events.find((e) => e.type === "node:start" && e.nodeId === "cond-1");
      const startTool = events.find((e) => e.type === "node:start" && e.nodeId === "tool-math");
      const completeTool = events.find((e) => e.type === "node:complete" && e.nodeId === "tool-math");
      const runComplete = events.find((e) => e.type === "run:complete");

      expect(startOpenAi?.provider).toBe("openai-compatible");
      expect(startCond).toBeTruthy();
      expect(startGemini?.provider).toBe("gemini");
      expect(startTool).toBeTruthy();
      expect(completeTool?.output?.value).toBe(42);
      expect(runComplete?.status).toBe("COMPLETED");
    });

    test("34. Pro REST API v1/flows/:id/invoke executes multi-integration flow (200)", async () => {
      const tokRes = await jsonRequest(mainJar, `/api/flows/${multiFlowId}/token`, { method: "POST" });
      expect(tokRes.status).toBe(200);
      multiFlowToken = tokRes.data.apiToken;

      const invokeRes = await jsonRequest(anonJar, `/api/v1/flows/${multiFlowId}/invoke`, {
        method: "POST",
        headers: { Authorization: `Bearer ${multiFlowToken}` },
        body: { input: "Pro REST invoke multi-integration test" },
      });
      expect(invokeRes.status).toBe(200);
      expect(invokeRes.data.status).toBe("COMPLETED");
    });
  });

  // -------------------------------------------------------------------------
  // 8. Marketplace Publish / Filter / Pagination / Cross-User Clone
  // -------------------------------------------------------------------------
  test.describe("Marketplace", () => {
    test("35. Pro user publishes template, Marketplace filters & paginates (200)", async () => {
      const pubRes = await jsonRequest(mainJar, `/api/flows/${multiFlowId}/publish`, {
        method: "POST",
        body: {
          isPublic: true,
          templateCategory: "Engineering",
          templateSummary: `E2E Multi-Integration Template ${runId}`,
        },
      });
      expect(pubRes.status).toBe(200);
      expect(pubRes.data.isPublic).toBe(true);

      const searchRes = await jsonRequest(
        mainJar,
        `/api/marketplace?q=${encodeURIComponent(runId)}&category=Engineering&limit=10&offset=0`
      );
      expect(searchRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(searchRes.data.templates.some((t: any) => t.id === multiFlowId)).toBe(true);
      expect(searchRes.data.pagination.limit).toBe(10);

      const pageRes = await jsonRequest(mainJar, "/api/marketplace?limit=1&offset=0");
      expect(pageRes.status).toBe(200);
      expect(pageRes.data.templates.length).toBeLessThanOrEqual(1);
      expect(pageRes.data.pagination.limit).toBe(1);
    });

    test("36. Fresh user B clones Marketplace template (201) and user A unpublishes", async () => {
      const regRes = await jsonRequest(clonerJar, "/api/auth/register", {
        method: "POST",
        body: { name: "E2E Cloner B", email: clonerEmail, password: initialPassword },
      });
      expect(regRes.status).toBe(201);

      const cloneRes = await jsonRequest(clonerJar, `/api/marketplace/${multiFlowId}/clone`, {
        method: "POST",
      });
      expect(cloneRes.status).toBe(201);
      expect(cloneRes.data.flow?.id).toBeTruthy();
      clonerFlows.push(cloneRes.data.flow.id);

      const unpubRes = await jsonRequest(mainJar, `/api/flows/${multiFlowId}/publish`, {
        method: "POST",
        body: { isPublic: false },
      });
      expect(unpubRes.status).toBe(200);
      expect(unpubRes.data.isPublic).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // 9. Runs Telemetry
  // -------------------------------------------------------------------------
  test.describe("Runs Telemetry", () => {
    test("37. GET /api/runs returns workflowRuns, sandboxRuns, pagination, and metrics", async () => {
      const { status, data } = await jsonRequest(mainJar, "/api/runs?type=all&limit=10");
      expect(status).toBe(200);
      expect(data.workflowRuns.length).toBeGreaterThanOrEqual(2);
      expect(data.sandboxRuns.length).toBeGreaterThanOrEqual(1);
      expect(data.metrics.totalRuns).toBeGreaterThanOrEqual(3);
      expect(data.pagination.limit).toBe(10);
    });
  });

  // -------------------------------------------------------------------------
  // 10. Settings / Profile / Change Password
  // -------------------------------------------------------------------------
  test.describe("Settings & Password", () => {
    test("38. PATCH /api/auth/me updates profile name and POST /api/auth/change-password works", async () => {
      const patchRes = await jsonRequest(mainJar, "/api/auth/me", {
        method: "PATCH",
        body: { name: "E2E Updated Name" },
      });
      expect(patchRes.status).toBe(200);
      expect(patchRes.data.user.name).toBe("E2E Updated Name");

      const badPw = await jsonRequest(mainJar, "/api/auth/change-password", {
        method: "POST",
        body: { currentPassword: "wrong-password", newPassword: updatedPassword },
      });
      expect(badPw.status).toBe(400);

      const okPw = await jsonRequest(mainJar, "/api/auth/change-password", {
        method: "POST",
        body: { currentPassword: activeMainPassword, newPassword: updatedPassword },
      });
      expect(okPw.status).toBe(200);
      activeMainPassword = updatedPassword;

      const verifyJar = new CookieJar();
      const loginNew = await jsonRequest(verifyJar, "/api/auth/login", {
        method: "POST",
        body: { email: mainEmail, password: updatedPassword },
      });
      expect(loginNew.status).toBe(200);
    });
  });

  // -------------------------------------------------------------------------
  // 11. Support & Admin
  // -------------------------------------------------------------------------
  test.describe("Support & Admin", () => {
    test("39. POST/GET /api/support creates ticket and /api/admin/support blocks non-admin (403)", async () => {
      const badTicket = await jsonRequest(mainJar, "/api/support", {
        method: "POST",
        body: { category: "BUG", subject: "Hi", message: "Too short" },
      });
      expect(badTicket.status).toBe(400);

      const ticketRes = await jsonRequest(mainJar, "/api/support", {
        method: "POST",
        body: {
          category: "BUG",
          subject: `E2E Ticket ${runId}`,
          message: "Automated E2E verification support ticket payload.",
          pagePath: "/help",
        },
      });
      expect(ticketRes.status).toBe(201);

      const listTickets = await jsonRequest(mainJar, "/api/support");
      expect(listTickets.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(listTickets.data.tickets.some((t: any) => t.subject === `E2E Ticket ${runId}`)).toBe(true);

      const adminRes = await jsonRequest(mainJar, "/api/admin/support");
      expect(adminRes.status).toBe(403);
    });
  });

  // -------------------------------------------------------------------------
  // 12. DELETE Endpoints (Flows, Agents, Tools, Integrations)
  // -------------------------------------------------------------------------
  test.describe("Resource Deletion", () => {
    test("40. DELETE endpoints remove flows, agents, tools, and integrations (200)", async () => {
      const flowToDelete = createdFlows.pop();
      const agentToDelete = createdAgents.pop();
      const toolToDelete = createdTools.pop();
      const intToDelete = createdIntegrations.pop();

      const delFlow = await jsonRequest(mainJar, `/api/flows/${flowToDelete}`, { method: "DELETE" });
      expect(delFlow.status).toBe(200);

      const delAgent = await jsonRequest(mainJar, `/api/agents/${agentToDelete}`, { method: "DELETE" });
      expect(delAgent.status).toBe(200);

      const delTool = await jsonRequest(mainJar, `/api/tools/${toolToDelete}`, { method: "DELETE" });
      expect(delTool.status).toBe(200);

      const delInt = await jsonRequest(mainJar, `/api/integrations/${intToDelete}`, { method: "DELETE" });
      expect(delInt.status).toBe(200);
    });
  });

  // -------------------------------------------------------------------------
  // 13. Billing Interval Switch, Stale Webhook Guard & Cancel Edge Cases
  // -------------------------------------------------------------------------
  test.describe("Billing Change-Plan & Edge Cases", () => {
    test("41. POST /api/billing/change-plan validates auth, interval, and no-op same interval", async () => {
      const unauth = await jsonRequest(anonJar, "/api/billing/change-plan", {
        method: "POST",
        body: { interval: "monthly" },
      });
      expect(unauth.status).toBe(401);

      const badInterval = await jsonRequest(mainJar, "/api/billing/change-plan", {
        method: "POST",
        body: { interval: "weekly" },
      });
      expect(badInterval.status).toBe(400);

      const meBefore = await jsonRequest(mainJar, "/api/auth/me");
      const currentInterval = meBefore.data.user.planInterval || "yearly";
      const sameRes = await jsonRequest(mainJar, "/api/billing/change-plan", {
        method: "POST",
        body: { interval: currentInterval },
      });
      expect(sameRes.status).toBe(200);
      expect(sameRes.data.changed).toBe(false);
    });

    test("42. Dodo webhook ignores stale cancelled sub & downgrades on matching on_hold sub", async () => {
      const secret = process.env.DODO_PAYMENTS_WEBHOOK_SECRET;
      test.skip(!secret, "DODO_PAYMENTS_WEBHOOK_SECRET not configured");

      const meRes = await jsonRequest(mainJar, "/api/auth/me");
      const uid = meRes.data.user.id;
      const newSubId = `sub_new_${runId}`;
      const staleSubId = `sub_stale_${runId}`;

      const activatePayload = JSON.stringify({
        type: "subscription.active",
        data: {
          subscription_id: newSubId,
          status: "active",
          next_billing_date: new Date(Date.now() + 365 * 86_400_000).toISOString(),
          customer: { customer_id: `cus_${runId}`, email: mainEmail },
          metadata: { user_id: uid, interval: "yearly" },
        },
      });
      const activateRes = await jsonRequest(anonJar, "/api/billing/webhook", {
        method: "POST",
        body: activatePayload,
        headers: buildDodoWebhookHeaders(activatePayload, secret!),
      });
      expect(activateRes.status).toBe(200);

      // Stale cancellation for a different subscription_id must NOT downgrade active Pro user
      const stalePayload = JSON.stringify({
        type: "subscription.cancelled",
        data: {
          subscription_id: staleSubId,
          status: "cancelled",
          customer: { customer_id: `cus_${runId}`, email: mainEmail },
          metadata: { user_id: uid, interval: "monthly" },
        },
      });
      const staleRes = await jsonRequest(anonJar, "/api/billing/webhook", {
        method: "POST",
        body: stalePayload,
        headers: buildDodoWebhookHeaders(stalePayload, secret!),
      });
      expect(staleRes.status).toBe(200);
      expect(staleRes.data.ignoredStaleSub).toBe(true);

      const stillPro = await jsonRequest(mainJar, "/api/auth/me");
      expect(stillPro.data.user.plan).toBe("pro");

      // Matching subscription.on_hold downgrades cleanly to Free without deleting resources
      const holdPayload = JSON.stringify({
        type: "subscription.on_hold",
        data: {
          subscription_id: newSubId,
          status: "on_hold",
          customer: { customer_id: `cus_${runId}`, email: mainEmail },
          metadata: { user_id: uid, interval: "yearly" },
        },
      });
      const holdRes = await jsonRequest(anonJar, "/api/billing/webhook", {
        method: "POST",
        body: holdPayload,
        headers: buildDodoWebhookHeaders(holdPayload, secret!),
      });
      expect(holdRes.status).toBe(200);

      const afterHold = await jsonRequest(mainJar, "/api/auth/me");
      expect(afterHold.data.user.plan).toBe("free");

      // Re-activate Pro briefly to verify POST /api/billing/cancel flow
      const reactivateRes = await jsonRequest(anonJar, "/api/billing/webhook", {
        method: "POST",
        body: activatePayload,
        headers: buildDodoWebhookHeaders(activatePayload, secret!),
      });
      expect(reactivateRes.status).toBe(200);
    });

    test("43. POST /api/billing/cancel sets canceling at period end, then immediate downgrades to Free", async () => {
      const cancelPeriod = await jsonRequest(mainJar, "/api/billing/cancel", {
        method: "POST",
        body: { immediate: false },
      });
      expect(cancelPeriod.status).toBe(200);
      expect(cancelPeriod.data.canceling).toBe(true);
      expect(cancelPeriod.data.user.subscriptionStatus).toBe("canceling");

      const cancelNow = await jsonRequest(mainJar, "/api/billing/cancel", {
        method: "POST",
        body: { immediate: true },
      });
      expect(cancelNow.status).toBe(200);
      expect(cancelNow.data.downgraded).toBe(true);
      expect(cancelNow.data.user.plan).toBe("free");
      expect(cancelNow.data.user.subscriptionStatus).toBe("canceled");

      const meRes = await jsonRequest(mainJar, "/api/auth/me");
      expect(meRes.data.user.plan).toBe("free");
    });

    test("44. Free user cannot call change-plan (400) and keeps existing agents/flows after downgrade", async () => {
      const switchFree = await jsonRequest(mainJar, "/api/billing/change-plan", {
        method: "POST",
        body: { interval: "yearly" },
      });
      expect(switchFree.status).toBe(400);

      const agentsRes = await jsonRequest(mainJar, "/api/agents");
      expect(agentsRes.status).toBe(200);
      expect(Array.isArray(agentsRes.data)).toBe(true);

      const flowsRes = await jsonRequest(mainJar, "/api/flows");
      expect(flowsRes.status).toBe(200);
      expect(Array.isArray(flowsRes.data)).toBe(true);
    });

    test("45. GET /api/runs returns workflowRuns with nodeLogs and legal pages respond 200", async () => {
      const runsRes = await jsonRequest(mainJar, "/api/runs?limit=5");
      expect(runsRes.status).toBe(200);
      expect(Array.isArray(runsRes.data.workflowRuns)).toBe(true);

      for (const route of ["/terms", "/privacy", "/refund", "/pricing"]) {
        const res = await request(anonJar, route, { method: "GET" });
        expect(res.status, `${route} should return 200`).toBe(200);
      }
    });

    test("46. Tool headers are encrypted at rest, masked on read, and preserved on PATCH", async () => {
      const secretVal = `Bearer ff_e2e_secret_${ts}_9999`;
      const createRes = await jsonRequest(mainJar, "/api/tools", {
        method: "POST",
        body: {
          name: `e2e_secret_tool_${ts}`,
          description: "Verifies secret encryption, masking, and custom headers.",
          type: "HTTP_WEBHOOK",
          parameters: {
            type: "object",
            properties: {
              parent: { type: "object" },
            },
            required: ["parent"],
          },
          config: {
            url: "https://httpbin.org/post",
            method: "POST",
            headers: {
              Authorization: secretVal,
              "Notion-Version": "2022-06-28",
            },
          },
        },
      });
      expect(createRes.status).toBe(201);
      const toolId: string = createRes.data.id;
      const returnedAuth: string = createRes.data.config?.headers?.Authorization ?? "";
      expect(returnedAuth).toContain("••••");
      expect(returnedAuth).not.toBe(secretVal);
      expect(createRes.data.config?.headers?.["Notion-Version"]).toBe("2022-06-28");

      // PATCH with masked Authorization preserves the underlying encrypted secret
      const patchRes = await jsonRequest(mainJar, `/api/tools/${toolId}`, {
        method: "PATCH",
        body: {
          description: "Updated description while keeping secret.",
          config: {
            url: "https://httpbin.org/post",
            method: "POST",
            headers: {
              Authorization: returnedAuth,
              "Notion-Version": "2022-06-28",
            },
          },
        },
      });
      expect(patchRes.status).toBe(200);
      expect(patchRes.data.config?.headers?.Authorization).toContain("••••");
      expect(patchRes.data.config?.headers?.["Notion-Version"]).toBe("2022-06-28");

      // Verify raw DB row does not store plaintext secret
      const db = new PrismaClient();
      try {
        const rawRow = await db.tool.findUnique({
          where: { id: toolId },
          select: { config: true },
        });
        const dbHeaders = (rawRow?.config as { headers?: Record<string, string> } | null)?.headers;
        expect(dbHeaders?.Authorization).toBeTruthy();
        expect(dbHeaders?.Authorization).not.toContain(secretVal);
      } finally {
        await db.$disconnect();
      }

      // Cleanup created test tool
      const delRes = await jsonRequest(mainJar, `/api/tools/${toolId}`, { method: "DELETE" });
      expect(delRes.status).toBe(200);
    });
  });
});
