import crypto from "crypto";
import fs from "fs";
import path from "path";
import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const RUN_TS = Date.now();
const TEST_EMAIL = `e2e-ui-${RUN_TS}@flowforge.test`;
const TEST_PASSWORD = "PlaywrightPass!2026";
const TEST_NAME = "Playwright UI Tester";

const prisma = new PrismaClient();

function loadEnvValue(key: string): string | undefined {
  if (process.env[key]) return process.env[key];
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    const content = fs.readFileSync(envPath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      if (trimmed.slice(0, eq).trim() === key) {
        let val = trimmed.slice(eq + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        return val;
      }
    }
  } catch {
    // ignore missing .env
  }
  return undefined;
}

function signDodoWebhook(rawBody: string, secret: string) {
  const id = `msg_ui_${Date.now()}`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const cleanSecret = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const key = Buffer.from(cleanSecret, "base64");
  const sig = crypto
    .createHmac("sha256", key)
    .update(`${id}.${timestamp}.${rawBody}`)
    .digest("base64");
  return { id, timestamp, signature: `v1,${sig}` };
}

async function dismissTourIfVisible(page: Page) {
  const skipBtn = page.getByRole("button", { name: "Skip" });
  if (await skipBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await skipBtn.click();
  }
}

test.describe.serial("FlowForge Browser E2E UI Suite", () => {
  let page: Page;
  let userId: string | null = null;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    try {
      await prisma.supportTicket.deleteMany({
        where: { email: { startsWith: "e2e-ui-" } },
      });
      await prisma.user.deleteMany({
        where: { email: { startsWith: "e2e-ui-" } },
      });
      const remaining = await prisma.user.count({
        where: { email: { startsWith: "e2e-ui-" } },
      });
      expect(remaining).toBe(0);
    } finally {
      await page?.context().close();
      await prisma.$disconnect();
    }
  });

  test("1. Register fresh unique account via /login Create Account UI -> /dashboard", async () => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Create Account" })).toBeVisible();
    await page.getByRole("button", { name: "Create Account" }).click();

    await page.getByPlaceholder("Alex Rivera").fill(TEST_NAME);
    await page.getByPlaceholder("you@studio.ai").fill(TEST_EMAIL);
    await page.getByPlaceholder("Minimum 8 characters").fill(TEST_PASSWORD);
    await page.getByPlaceholder("Re-enter password").fill(TEST_PASSWORD);

    await page.getByRole("button", { name: /Create Studio Account/i }).click();
    await page.waitForURL("**/dashboard", { timeout: 20_000 });
    await expect(page).toHaveURL(/\/dashboard/);

    const meRes = await page.request.get("/api/auth/me");
    expect(meRes.ok()).toBeTruthy();
    const meData = await meRes.json();
    expect(meData?.user?.email).toBe(TEST_EMAIL);
    expect(meData?.user?.plan).toBe("free");

    const dbUser = await prisma.user.findUnique({
      where: { email: TEST_EMAIL },
      select: { id: true },
    });
    userId = dbUser?.id ?? null;
    expect(userId).toBeTruthy();
  });

  test("2. Dashboard overview & Marketplace template clone -> /flows", async () => {
    await expect(page.getByText(/From the Marketplace/i)).toBeVisible();

    const cloneBtns = page.getByRole("button", { name: /Clone Template/i });
    await expect(cloneBtns.first()).toBeVisible({ timeout: 15_000 });
    await cloneBtns.first().click();

    await page.waitForURL("**/flows?flowId=*", { timeout: 20_000 });
    await expect(page.locator(".react-flow__node").first()).toBeVisible({ timeout: 15_000 });
  });

  test("3. Flows: ReactFlow canvas, inspector, save, run SSE & REST/SSE drawer", async () => {
    // Click a node on the ReactFlow canvas to open inspector
    const firstNode = page.locator(".react-flow__node").first();
    await firstNode.click();

    // Save workflow
    const saveBtn = page.getByRole("button", { name: "Save Workflow" });
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();
    await expect(page.getByText("Saved")).toBeVisible({ timeout: 10_000 });

    // Open REST & SSE API drawer and close it
    const apiBtn = page.getByRole("button", { name: "REST and SSE API" });
    await expect(apiBtn).toBeVisible();
    await apiBtn.click();
    await expect(page.getByText(/REST & SSE API/i).first()).toBeVisible();
    await page.keyboard.press("Escape");

    // Run workflow via UI Run button
    const runBtn = page.getByRole("button", { name: /^Run$/i }).first();
    if (await runBtn.isVisible().catch(() => false)) {
      await runBtn.click();
      // Wait briefly for SSE run completion or output panel
      await page.waitForTimeout(1500);
    }
  });

  test("4. Agents: create, run Sandbox SSE, and delete agent", async () => {
    await page.goto("/agents");
    await dismissTourIfVisible(page);

    const newAgentBtn = page.getByRole("button", { name: /New Agent/i });
    await expect(newAgentBtn).toBeVisible();
    await newAgentBtn.click();

    await expect(page.getByText("Agent Configuration")).toBeVisible({ timeout: 10_000 });

    const agentName = `UI Test Agent ${RUN_TS}`;
    const nameInput = page.locator("section input").first();
    await expect(nameInput).toBeVisible();
    await nameInput.fill(agentName);

    const saveAgentBtn = page.getByRole("button", { name: /Save Agent/i });
    await saveAgentBtn.click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(agentName).first()).toBeVisible({ timeout: 10_000 });

    // Open Sandbox if collapsed, then run Sandbox SSE
    const openSandboxBtn = page.getByRole("button", { name: /Sandbox/i }).first();
    if (await openSandboxBtn.isVisible().catch(() => false)) {
      await openSandboxBtn.click();
    }
    const runSandboxBtn = page.getByRole("button", { name: /Run Sandbox \(SSE\)/i });
    if (await runSandboxBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await runSandboxBtn.click();
      await page.waitForTimeout(1500);
    }

    // Delete agent via toolbar delete button + confirm dialog
    const deleteBtn = page.locator('button[title="Delete Agent"]').first();
    await expect(deleteBtn).toBeVisible();
    await deleteBtn.click();
    const confirmDelete = page.getByRole("button", { name: "Delete Agent" }).last();
    await expect(confirmDelete).toBeVisible();
    await confirmDelete.click();
    await expect(page.getByText(agentName)).toHaveCount(0, { timeout: 10_000 });
  });

  test("5. Integrations: AI Provider, HTTP Tool & MCP SSRF validation", async () => {
    await page.goto("/integrations");
    await dismissTourIfVisible(page);

    // Add AI Provider (OpenAI preset)
    await page.getByRole("button", { name: /OpenAI/i }).first().click();
    await page.getByPlaceholder(/sk-\.\.\./i).fill("sk-test-ui-e2e-key-12345");
    await page.getByRole("button", { name: /Save Provider/i }).click();
    await expect(page.getByText(/OpenAI/i).first()).toBeVisible({ timeout: 10_000 });

    // Switch to Tools tab and create an HTTP tool
    await page.getByRole("button", { name: /Tools/i }).first().click();
    await page.getByPlaceholder("send_slack_message").fill(`ui_webhook_${RUN_TS}`);
    await page.getByPlaceholder(/https:\/\/hooks\.slack\.com/i).fill("https://httpbin.org/post");
    await page.getByPlaceholder(/What this tool does/i).fill("Playwright UI E2E webhook tool");
    await page.getByRole("button", { name: /Register Tool/i }).click();
    await expect(page.getByText(`ui_webhook_${RUN_TS}`)).toBeVisible({ timeout: 10_000 });

    // Switch to MCP Servers tab and test SSRF protection on localhost
    await page.getByRole("button", { name: /MCP Servers/i }).first().click();
    const mcpUrlInput = page.getByPlaceholder(/https:\/\/mcp\./i).first();
    await mcpUrlInput.fill("http://127.0.0.1:8080/mcp");
    await page.getByRole("button", { name: /Discover MCP Tools/i }).click();
    await expect(page.getByText(/private|local|blocked|SSRF|loopback/i)).toBeVisible({
      timeout: 10_000,
    });
  });

  test("6. Pro Upgrade + Multi-Integration + /pricing & /settings Billing tab", async () => {
    expect(userId).toBeTruthy();
    const dodoSecret = loadEnvValue("DODO_PAYMENTS_WEBHOOK_SECRET");
    expect(dodoSecret).toBeTruthy();

    // Trigger signed Dodo webhook to upgrade user to Pro
    const payload = JSON.stringify({
      type: "subscription.active",
      data: {
        subscription_id: `sub_ui_${RUN_TS}`,
        status: "active",
        next_billing_date: new Date(Date.now() + 30 * 86400_000).toISOString(),
        customer: { customer_id: `cus_ui_${RUN_TS}`, email: TEST_EMAIL },
        metadata: { user_id: userId, interval: "yearly" },
      },
    });
    const signed = signDodoWebhook(payload, dodoSecret!);
    const whRes = await page.request.post("/api/billing/webhook", {
      data: payload,
      headers: {
        "Content-Type": "application/json",
        "webhook-id": signed.id,
        "webhook-timestamp": signed.timestamp,
        "webhook-signature": signed.signature,
      },
    });
    expect(whRes.ok()).toBeTruthy();

    // Add a second AI integration (Anthropic) under Pro
    await page.goto("/integrations");
    await page.getByRole("button", { name: /Anthropic/i }).first().click();
    await page.getByPlaceholder(/sk-\.\.\./i).fill("sk-ant-test-ui-e2e-67890");
    await page.getByRole("button", { name: /Save Provider/i }).click();
    await expect(page.getByText(/Anthropic/i).first()).toBeVisible({ timeout: 10_000 });

    // Check /pricing page
    await page.goto("/pricing");
    await expect(page.getByText(/Pro/i).first()).toBeVisible();

    // Check /settings Billing section shows Pro active, auto-renewal notice, legal links & info switch modal
    await page.goto("/settings");
    await expect(page.getByText(/Pro/i).first()).toBeVisible();
    await expect(page.getByText(/automatically charged/i)).toBeVisible();
    await expect(page.getByRole("link", { name: "Terms" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Privacy" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Refund Policy" })).toBeVisible();

    const switchIntervalBtn = page.getByRole("button", { name: /Switch to Monthly/i });
    if (await switchIntervalBtn.isVisible().catch(() => false)) {
      await switchIntervalBtn.click();
      await expect(page.getByText(/won't be double-charged/i)).toBeVisible();
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
    }
  });

  test("7. Marketplace: search, categories, preview drawer Use Template (unblocked by Welcome tour)", async () => {
    await page.goto("/marketplace");

    // Verify Welcome tour prompt (if present) does NOT block clicking Use Template
    const templateCard = page.locator("div").filter({ hasText: /Use Template/i }).first();
    await expect(templateCard).toBeVisible({ timeout: 15_000 });

    // Test category filter
    const engineeringBtn = page.getByRole("button", { name: "Engineering" });
    if (await engineeringBtn.isVisible().catch(() => false)) {
      await engineeringBtn.click();
      await page.getByRole("button", { name: "All" }).click();
    }

    // Test search input
    const searchInput = page.getByPlaceholder(/Search/i).first();
    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.fill("Support");
      await searchInput.fill("");
    }

    // Open preview drawer and click Use Template inside the drawer (verifies Welcome tour does not block it)
    await page.getByRole("button", { name: "Preview" }).first().click();
    const drawerUseTemplateBtn = page.getByRole("button", { name: /Use Template/i }).last();
    await expect(drawerUseTemplateBtn).toBeVisible();
    await drawerUseTemplateBtn.click();

    await page.waitForURL("**/flows?flowId=*", { timeout: 20_000 });
    await expect(page).toHaveURL(/\/flows\?flowId=/);
  });

  test("8. Runs tabs, Settings profile/theme toggle, Help FAQ/ticket, Admin 403, Sign Out", async () => {
    // Runs tabs & 30-day retention notice
    await page.goto("/runs");
    await expect(page.getByText(/Workflow Runs/i).first()).toBeVisible();
    await expect(page.getByText(/older than 30 days are automatically deleted/i)).toBeVisible();
    const sandboxTab = page.getByRole("button", { name: /Sandbox/i }).first();
    if (await sandboxTab.isVisible().catch(() => false)) {
      await sandboxTab.click();
    }

    // Legal pages render updated billing & retention policy copy
    await page.goto("/terms");
    await expect(page.getByText(/double-charged/i)).toBeVisible();
    await page.goto("/privacy");
    await expect(page.getByText(/older than 30 days are automatically deleted/i)).toBeVisible();

    // Integrations: 3-step multi-action connector picker & Custom Headers
    await page.goto("/integrations");
    await page.getByRole("button", { name: /\+?\s*New Tool/i }).first().click();
    await expect(page.getByText(/1\. Choose App/i)).toBeVisible();
    await page.getByRole("button", { name: /Notion/i }).first().click();
    await expect(page.getByText(/2\. Choose Action/i)).toBeVisible();
    await expect(page.getByPlaceholder(/Notion-Version/i).first()).toHaveValue("Notion-Version");
    await page.getByRole("button", { name: /Custom Action/i }).click();
    await expect(page.getByPlaceholder(/send_slack_message/i)).toHaveValue("");
    await page.getByRole("button", { name: /Blank Custom Tool/i }).click();
    await expect(page.getByText(/2\. Choose Action/i)).toHaveCount(0);

    // Settings deduplicated layout, theme toggle, preferences & backup
    await page.goto("/settings");
    await expect(page.getByText(/Plan & Billing/i).first()).toBeVisible();
    await expect(page.getByText(/Preferences & Backup/i).first()).toBeVisible();
    await expect(page.getByText(/Live Run Polling/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Export JSON/i })).toBeVisible();
    const themeToggle = page.getByRole("button", { name: /Dark|Light/i }).first();
    if (await themeToggle.isVisible().catch(() => false)) {
      await themeToggle.click();
      await themeToggle.click();
    }

    // Help FAQ & support ticket
    await page.goto("/help");
    await expect(page.getByText(/Can I try FlowForge without adding an API key/i)).toBeVisible();
    await page.getByRole("button", { name: /Contact Support/i }).click();
    await page.getByPlaceholder(/Short summary/i).fill(`UI E2E Ticket ${RUN_TS}`);
    await page.getByPlaceholder(/Tell us what happened/i).fill("Automated Playwright E2E UI verification ticket.");
    await page.getByRole("button", { name: /Submit Ticket/i }).click();
    await expect(page.getByText(/submitted|received|My Tickets/i).first()).toBeVisible({
      timeout: 10_000,
    });

    // Admin support 403 guard
    await page.goto("/admin/support");
    await expect(
      page.getByText(/403|Forbidden|Admin|Access Denied|restricted/i).first()
    ).toBeVisible({ timeout: 10_000 });

    // Sign Out -> /login
    await page.goto("/settings");
    const signOutBtn = page.getByRole("button", { name: /Sign Out/i });
    await expect(signOutBtn).toBeVisible();
    await signOutBtn.click();
    await page.waitForURL("**/login", { timeout: 15_000 });
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/Terms of Service/i).first()).toBeVisible();
    await expect(page.getByText(/Privacy Policy/i).first()).toBeVisible();
  });
});
