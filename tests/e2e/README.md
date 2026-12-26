# FlowForge Unified Playwright E2E Test Suite

Unified `@playwright/test` E2E suite covering **API & Engine** (`tests/e2e/api.spec.ts`), **Browser UI** (`tests/e2e/ui.spec.ts`), and **Mock/Auth/Provider Flows** (`tests/e2e/mocks.spec.ts`) in a single command with one unified HTML report (`playwright-report/index.html`).

## Running the Suite

1. Ensure PostgreSQL is running and `.env` is configured.
2. Start the FlowForge server (e.g. `npm run dev` or `npm run start`) on `http://localhost:3000`.
3. Run the entire unified E2E suite:

```bash
npm run test:e2e
```

(Or `npm test` / `npx playwright test`.)

To open the unified Playwright HTML report (`playwright-report/index.html`):

```bash
npm run test:e2e:report
```

To target a custom URL:

```bash
BASE_URL=http://localhost:3001 npm run test:e2e
```

## Spec Files

- **`tests/e2e/api.spec.ts` (41 tests)**:
  - **Auth & OAuth**: Unauthenticated gating (`401`/`null`), Google & GitHub OAuth redirects, Register validation (`400`/`409`/`201`), Login/Logout, `forgot-password` & `reset-password`.
  - **Bootstrap & Templates**: Initial workspace payload, seeded simulator integration, and `POST /api/templates` quickstart blueprint (`code-review`).
  - **Agents & Free Limits**: Reach 3 agents (`201`), `GET /api/agents` at limit (`200`), 4th agent blocked (`402 PLAN_LIMIT_REACHED`), update, Sandbox SSE stream.
  - **Flows & Free Limits**: Reach 2 flows (`201`), `GET /api/flows` at limit (`200`), 3rd flow blocked (`402 PLAN_LIMIT_REACHED`), DAG Run SSE (`COMPLETED`), flow API token, Free plan gates on `/api/v1/flows/:id/invoke` and `/api/flows/:id/publish` (`402`).
  - **Billing & Pro Upgrade**: Checkout (`401`/`400`/`200`), webhook signature verification (`401` invalid / `200` valid Dodo Standard Webhook), `409` active Pro checkout guard, `sync` validation (`400`).
  - **Integrations, Tools & SSRF**: Create multiple AI integrations (`openai-compatible`, `gemini`, `anthropic`), create multiple custom tools, and verify SSRF blocks on loopback/metadata/invalid URLs (`400`).
  - **Multi-Integration DAG (Pro)**: Pro unlocks 4th+ agents and 3rd+ flows; wires `Trigger -> Agent A (OpenAI) -> Condition -> Agent B (Gemini) -> Tool (calculate_math) -> Output`, executes DAG SSE to `COMPLETED`, and tests `POST /api/v1/flows/:id/invoke`.
  - **Marketplace**: Publish template, search/category/pagination, cross-user clone (`201`), unpublish.
  - **Runs Telemetry**: Workflow & sandbox run logs, pagination, and metrics.
  - **Settings & Password**: Profile name update (`PATCH /api/auth/me`) and password change (`POST /api/auth/change-password`).
  - **Support & Admin**: Support ticket validation/creation (`400`/`201`/`200`) and non-admin `/api/admin/support` guard (`403`).
  - **Resource Deletion**: `DELETE` endpoints for flows, agents, tools, and integrations (`200`).
  - **Billing Cancel**: Period-end `canceling` & immediate `canceled` downgrade back to `free`.
- **`tests/e2e/ui.spec.ts`**: Real Chromium browser UI E2E tests (registration, dashboard, agents, flows, billing, marketplace, settings, support).
- **`tests/e2e/mocks.spec.ts`**: Browser & API mock provider/OAuth/checkout/email flows.

## Execution & DB Safety

- `playwright.config.ts` runs with `workers: 1` and `fullyParallel: false` so `api.spec.ts`, `ui.spec.ts`, and `mocks.spec.ts` execute serially without racing on PostgreSQL or the dev server.
- Every spec uses fresh per-run accounts (`e2e-*@flowforge.test`) and guarantees Prisma DB pruning in `test.afterAll`, asserting `0` leftover `e2e-` rows.
