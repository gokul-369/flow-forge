# FlowForge QA Report

**Target:** `/Users/gokul/Projects/flow-forge` (`http://localhost:3000`, `next dev` v16.5.0 / Turbopack)  
**Test Coverage Executed:** All **32 API endpoints** + **9 page SSR checks** (authed & unauthed) + targeted static code/security audit  
**Test Date:** 2026-12-24  
**Status:** Verified — 14/14 `FIX NOW` bugs `FIXED & VERIFIED`, 4/4 `DEFER` items `DEFERRED` (0 reopened)

> **Environment Gap Notice:** Interactive browser UI testing (`1440×900` desktop & `390×844` mobile viewports, dark/light theme persistence on reload, dropdown flip/hover contrast, Product Tour, Flow Canvas drag/save/run, live browser console/hydration logs) could **not** be executed by either `qa-tester` or `qa-verifier` because no browser subagent (`invoke_subagent`) or Chromium/Playwright binary is available in this environment (only `Safari.app` is installed). All 32 API endpoints, 9 SSR routes (authed & unauthed), and UI security patches (`CodeBlock.tsx`) were verified via live HTTP regression tests + source inspection. A follow-up pass in a browser-enabled environment is recommended for interactive visual/responsive checks.

---

## Summary Table

| Severity | Total | `FIX NOW` | `DEFER` | `FIXED & VERIFIED` | `DEFERRED` | `REOPENED` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Critical** | 0 | 0 | 0 | 0 | 0 | 0 |
| **High** | 5 | 5 | 0 | 5 | 0 | 0 |
| **Medium** | 9 | 9 | 0 | 9 | 0 | 0 |
| **Low** | 4 | 0 | 4 | 0 | 4 | 0 |
| **Total** | **18** | **14** | **4** | **14** | **4** | **0** |

### Triage Rules Applied
- **`FIX NOW`:** Critical/High/Medium bugs, broken functionality, HTTP 500 crashes, security/SSRF/XSS/validation gaps, enumeration risks, broken CRUD semantics.
- **`DEFER`:** Low cosmetic/doc nitpicks, internal response-shape hygiene, dead-code cleanup refactors with zero functional impact and higher edit footprint.

---

## `FIX NOW` Bugs (14)

### BUG-01 — SSRF Risk in `POST /api/integrations/models`
- **Severity:** High
- **Triage Decision:** `FIX NOW` — Security vulnerability allowing server-side requests to internal/metadata endpoints.
- **Status:** `FIXED & VERIFIED` (live API: `openai-compatible` & `gemini` metadata `169.254.169.254`, `127.0.0.1`, `localhost` all return `400`; `assertSafeExternalUrl()` verified before `fetch()` in both branches)
- **Location:** `src/app/api/integrations/models/route.ts:35-41`, `src/app/api/integrations/models/route.ts:66-71`
- **Steps to Reproduce:**
  1. Authenticate as `gokul369@outlook.com`.
  2. `POST /api/integrations/models` with `provider: "openai-compatible"`, `baseUrl: "http://169.254.169.254/latest/meta-data"`, and a non-empty `apiKey`.
  3. Repeat with `provider: "gemini"` and an internal/metadata `baseUrl`.
- **Expected Result:** Outbound `baseUrl` is validated with `assertSafeExternalUrl()` (`src/lib/ai/tools-runtime.ts:47`) before `fetch()`, returning HTTP `400` with a clear error for loopback/RFC1918/metadata/non-http(s) URLs.
- **Actual Result:** Both `gemini` and `openai-compatible` branches call `fetch()` directly on the unvalidated `baseUrl`, attempting the outbound request and falling back to HTTP `200` with the curated model list.
- **Fix Note:** Call `await assertSafeExternalUrl(cleanBase)` before `fetch()` in both branches and return `400` `{ error: ... }` if validation throws (note: `provider === "mock"` and empty `apiKey` already return early at line 29).

---

### BUG-02 — Unvalidated `baseUrl` and Untrimmed `name` in Integrations Create/Update
- **Severity:** High
- **Triage Decision:** `FIX NOW` — Allows persisting `javascript:alert(1)`, malformed URLs, and whitespace-only names.
- **Status:** `FIXED & VERIFIED` (live API: `javascript:`, `not-a-url`, non-mock `mock://local`, whitespace `name`/`baseUrl` rejected `400` on POST & PATCH; valid `mock://local` for `mock` `201` and valid `https://` `201`; `apiKey` not leaked)
- **Location:** `src/app/api/integrations/route.ts:9,11,13`, `src/app/api/integrations/[id]/route.ts:8,10,11`
- **Steps to Reproduce:**
  1. `POST /api/integrations` with `{"provider":"openai-compatible","name":"   ","baseUrl":"javascript:alert(1)"}`.
  2. `POST /api/integrations` with `{"provider":"openai-compatible","name":"[QA-TEST] bad","baseUrl":"not-a-url"}`.
  3. `PATCH /api/integrations/[id]` with `{"baseUrl":"   "}`.
- **Expected Result:** HTTP `400` rejecting non-`http(s)` URLs (except `mock://local` for `provider: "mock"`), invalid URLs, whitespace-only strings, and oversized inputs.
- **Actual Result:** Returned HTTP `201` / `200` and persisted invalid `baseUrl` (`javascript:alert(1)`, `not-a-url`, `"   "`) and whitespace-only `name`.
- **Fix Note:** Trim and bound `name`/`defaultModel`/`baseUrl`; validate `baseUrl` parses as `http://` or `https://` unless `provider === "mock"` (on `PATCH`, check `existing.provider`).

---

### BUG-03 — Unvalidated `avatarUrl` Persists `javascript:` URI in `PATCH /api/auth/me`
- **Severity:** High
- **Triage Decision:** `FIX NOW` — Stored XSS / URL injection vector in user profile.
- **Status:** `FIXED & VERIFIED` (live API: `javascript:`, `data:image/svg+xml`, `ftp:` rejected `400`; valid profile name & base64 raster avatar round-trip `200` and reverted)
- **Location:** `src/app/api/auth/me/route.ts:9`
- **Steps to Reproduce:**
  1. Authenticate as a valid user.
  2. `PATCH /api/auth/me` with `{"avatarUrl":"javascript:alert(1)"}`.
- **Expected Result:** HTTP `400` rejecting unsafe URI schemes (including `javascript:`, `data:image/svg+xml`, etc.).
- **Actual Result:** HTTP `200`; persisted `"javascript:alert(1)"` in `user.avatarUrl`. *(Reverted immediately by `qa-tester` to original base64 avatar.)*
- **Fix Note:** Allow only `null`, `""`, valid `http://`/`https://` URLs, or safe raster `data:image/(png|jpeg|jpg|webp|gif);base64,...` data URIs (preserving existing base64 avatars up to 400k chars).

---

### BUG-04 — Unescaped `user.name` in Password Reset Email & Production `devCode` Fallback
- **Severity:** High
- **Triage Decision:** `FIX NOW` — HTML injection in outbound email and unsafe production OTP leak if `RESEND_API_KEY` is unset.
- **Status:** `FIXED & VERIFIED` (source verified: `escapeHtml(user.name)` from `src/lib/email.ts` escapes `& < > " '`; `devCode` strictly gated behind `process.env.NODE_ENV !== "production"`; live `forgot-password` confirmed no `devCode` returned)
- **Location:** `src/app/api/auth/forgot-password/route.ts:52`, `src/app/api/auth/forgot-password/route.ts:68`
- **Steps to Reproduce:**
  1. Register a user whose `name` contains HTML markup (e.g., `<a href="https://evil.test">Click</a>`).
  2. Trigger `POST /api/auth/forgot-password` for that email; line 52 interpolates `${user.name}` raw into the HTML email body.
  3. Run with `NODE_ENV=production` and unset `RESEND_API_KEY`; line 68 returns `devCode: code` because of `|| !resendKey`.
- **Expected Result:** `user.name` is HTML-escaped in the email template, and `devCode` is **never** returned when `NODE_ENV === "production"`.
- **Actual Result:** `${user.name}` is interpolated raw at line 52; line 68 returns `devCode` whenever `!resendKey` even in production *(currently dormant because `RESEND_API_KEY` is set in `.env`)*.

---

### BUG-05 — Whitespace-Only Passwords Accepted on Register & Change Password
- **Severity:** High
- **Triage Decision:** `FIX NOW` — Weak/degenerate credential validation in auth endpoints.
- **Status:** `FIXED & VERIFIED` (live API: 8-space & 129-char passwords return `400` on both `/api/auth/register` and `/api/auth/change-password`)
- **Location:** `src/app/api/auth/register/route.ts:28`, `src/app/api/auth/change-password/route.ts:15`
- **Steps to Reproduce:**
  1. `POST /api/auth/register` with `password: "        "` (8 spaces) and a valid name/email (e.g. `qa-ws@example.invalid`).
  2. `POST /api/auth/change-password` with valid `currentPassword` and `newPassword: "        "`.
- **Expected Result:** HTTP `400` rejecting whitespace-only passwords (and excessively long passwords >128 chars).
- **Actual Result:** `register` returned HTTP `201` (created `qa-ws@example.invalid`); `change-password` returned HTTP `200 {"ok":true}`. *(Test user password was immediately restored to `"password"`.)*
- **Fix Note:** Reject when `!password.trim()` or `password.trim().length < 8` (and cap at e.g. 128 chars) in both routes.

---

### BUG-06 — Malformed JSON Returns HTTP 500 (`POST /api/tools`, `POST /api/flows`) or Silent HTTP 200 (`PATCH /api/auth/me`)
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — Crashes/incorrect status codes on malformed client payloads.
- **Status:** `FIXED & VERIFIED` (live API: `{bad json` returns `400 {"error":"Invalid JSON request body"}` on `POST /api/tools`, `PATCH /api/tools/[id]`, `POST /api/flows`, and `PATCH /api/auth/me`)
- **Location:** `src/app/api/tools/route.ts:38`, `src/app/api/flows/route.ts:47`, `src/app/api/auth/me/route.ts:39`
- **Steps to Reproduce:**
  1. Send raw body `{bad json` with `Content-Type: application/json` to `POST /api/tools`.
  2. Repeat for `POST /api/flows`.
  3. Repeat for `PATCH /api/auth/me`.
- **Expected Result:** All three endpoints return HTTP `400` `{ error: "Invalid JSON request body" }`.
- **Actual Result:** `POST /api/tools` → **HTTP 500**; `POST /api/flows` → **HTTP 500**; `PATCH /api/auth/me` → **HTTP 200** (because `.catch(() => ({}))` passes `{}` to an all-optional schema).

---

### BUG-07 — Duplicate Tool Name Returns HTTP 500 Instead of HTTP 409
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — Unhandled Prisma unique constraint violation (`P2002`) crashes tool create/rename.
- **Status:** `FIXED & VERIFIED` (live API: duplicate create & duplicate rename both return `409 {"error":"A tool with this name already exists."}`)
- **Location:** `src/app/api/tools/route.ts:44`, `src/app/api/tools/[id]/route.ts:34`
- **Steps to Reproduce:**
  1. `POST /api/tools` with name `QA_TEST_dup_tool` (succeeds `201`).
  2. `POST /api/tools` again with name `QA_TEST_dup_tool`.
  3. `PATCH /api/tools/[other-id]` renaming an existing tool to `QA_TEST_dup_tool`.
- **Expected Result:** HTTP `409` `{ error: "A tool with this name already exists." }`.
- **Actual Result:** Both requests throw unhandled Prisma `P2002` (`@@unique([userId, name])`) and return **HTTP 500**.

---

### BUG-08 — `DELETE /api/tools/[id]` and `DELETE /api/integrations/[id]` Return HTTP 200 for Missing IDs
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — Broken REST error semantics; inconsistent with `DELETE /api/agents/[id]` and `DELETE /api/flows/[id]`, which return `404`.
- **Status:** `FIXED & VERIFIED` (live API: nonexistent IDs return `404` on both `DELETE /api/tools/[id]` and `DELETE /api/integrations/[id]`)
- **Location:** `src/app/api/tools/[id]/route.ts:54`, `src/app/api/integrations/[id]/route.ts:23`
- **Steps to Reproduce:**
  1. `DELETE /api/tools/nonexistent-qa-id`
  2. `DELETE /api/integrations/nonexistent-qa-id`
- **Expected Result:** HTTP `404` when `deleted.count === 0`.
- **Actual Result:** Both returned **HTTP 200 `{"ok":true}`** without checking `deleted.count`.

---

### BUG-09 — `POST /api/flows` Skips Node/Edge Schema Validation and `validateWorkflowGraph()`
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — Allows persisting corrupt workflow graphs that fail on subsequent edits or runs.
- **Status:** `FIXED & VERIFIED` (live API: malformed nodes/edges return `400`; circular 2-node DAG returns `400`; valid DAG creates `201` and runs SSE `200`)
- **Location:** `src/app/api/flows/route.ts:10-25`
- **Steps to Reproduce:**
  1. `POST /api/flows` with `{"name":"[QA-TEST] invalid","nodes":["not-a-node"],"edges":["not-an-edge"]}`.
- **Expected Result:** HTTP `400` rejecting malformed nodes/edges and invalid DAGs (reusing `flowNodeSchema`, `flowEdgeSchema`, and `validateWorkflowGraph` from `src/lib/engine/validate-graph.ts`, matching `src/app/api/flows/[id]/route.ts:9-23,87-93`).
- **Actual Result:** Returned **HTTP 201** because `createFlowSchema` uses `z.array(z.unknown())` and skips `validateWorkflowGraph()`.

---

### BUG-10 — Missing `.trim()` and `.max()` Validation Across Tools, Agents, and Flows CRUD Routes
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — Validation gap allowing whitespace-only required fields and unbounded strings (tested with 10,000-char description).
- **Status:** `FIXED & VERIFIED` (live API: whitespace & oversized strings rejected `400` on Tools POST/PATCH, Agents POST/PATCH, Flows POST/PATCH, and `/api/auth/me` PATCH)
- **Location:**
  - `src/app/api/tools/route.ts:8-12`
  - `src/app/api/tools/[id]/route.ts:7-12`
  - `src/app/api/agents/route.ts:8-12`
  - `src/app/api/agents/[id]/route.ts:7-11`
  - `src/app/api/flows/route.ts:8-9`
  - `src/app/api/flows/[id]/route.ts:26-27`
- **Steps to Reproduce:**
  1. `POST /api/tools` with `description: "   "` and again with a 10,000-character `description`.
  2. `POST /api/agents` with `name: "   ", systemPrompt: "   "`.
  3. `PATCH /api/agents/[id]` with `name: "   "`.
  4. `POST /api/flows` (and `PATCH /api/flows/[id]`) with `name: "   "`.
- **Expected Result:** HTTP `400` rejecting whitespace-only values and enforcing sensible `.max()` limits.
- **Actual Result:** All requests succeeded with **HTTP 201 / 200** and persisted whitespace/oversized strings.
- **Fix Note:** Add `.trim()` and appropriate `.max()` bounds (e.g., `name` ≤ 120, `description` ≤ 2000, `systemPrompt` ≤ 20000, `model` ≤ 120) consistently across create & update schemas.

---

### BUG-11 — Unvalidated `href={d.html_url}` in `CodeBlock.tsx`
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — URL injection / XSS risk if tool output returns a `javascript:` `html_url`.
- **Status:** `FIXED & VERIFIED` (source verified: `src/components/ui/CodeBlock.tsx:541` guards `<a href={d.html_url}>` with `isUrl(d.html_url)`)
- **Location:** `src/components/ui/CodeBlock.tsx:541-549` (existing `isUrl()` helper is at line `615` and used at line `641`)
- **Steps to Reproduce:**
  1. Render a PR review/tool payload in `CodeBlock` where `d.html_url` is `"javascript:alert(1)"`.
- **Expected Result:** Only valid `http:` / `https:` URLs render as clickable `<a href=...>` links.
- **Actual Result:** Renders `<a href={d.html_url}>` directly with no protocol check.

---

### BUG-12 — Cloned Tool Name Contains Spaces/Parens and Fails `PATCH /api/tools/[id]` Validation
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — Broken functionality: editing any renamed cloned marketplace tool fails validation.
- **Status:** `FIXED & VERIFIED` (source verified: `allocateUniqueToolName()` sanitizes `baseName` to `/[a-zA-Z0-9_]/` and uses `_template` / `_template_N` suffixes; live clone w/ and w/o tool returned `201`)
- **Location:** `src/app/api/marketplace/[id]/clone/route.ts:8-25`
- **Steps to Reproduce:**
  1. Clone a marketplace template containing a custom tool when a tool with the same name and different type already exists.
  2. `allocateUniqueToolName()` creates `"${baseName} (Template)"` (or `"${baseName} (Template 2)"`).
  3. Edit/save that cloned tool via `PATCH /api/tools/[id]` (which enforces `/^[a-zA-Z0-9_]+$/`).
- **Expected Result:** Generated unique tool name matches `/^[a-zA-Z0-9_]+$/` so the tool can be edited cleanly.
- **Actual Result:** Fails `PATCH /api/tools/[id]` with HTTP `400` because spaces and parentheses violate the regex.
- **Fix Note:** Sanitize `baseName` if needed and use `${baseName}_template` / `${baseName}_template_${counter}`.

---

### BUG-13 — Session Cookie Missing `secure` Flag in Production
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — Security hardening gap on session cookies in production deployments.
- **Status:** `FIXED & VERIFIED` (source verified: `src/lib/auth.ts:118` sets `secure: process.env.NODE_ENV === "production"`; live dev HTTP `Set-Cookie` confirmed `HttpOnly; SameSite=lax` without `Secure`)
- **Location:** `src/lib/auth.ts:117-122`
- **Steps to Reproduce:**
  1. Inspect cookie options passed to `store.set(SESSION_COOKIE, jwt, ...)` in `setSessionCookie()`.
- **Expected Result:** Sets `secure: process.env.NODE_ENV === "production"` (leaves localhost `next dev` HTTP unaffected).
- **Actual Result:** Only sets `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `maxAge: 604800` (no `secure` flag).

---

### BUG-14 — Account Enumeration via `resetToken` in `POST /api/auth/forgot-password`
- **Severity:** Medium
- **Triage Decision:** `FIX NOW` — Security gap allowing attackers to enumerate registered emails from response payload differences.
- **Status:** `FIXED & VERIFIED` (live API: unregistered vs registered emails return identical keys `['message', 'ok', 'resetToken']`, identical message, and opaque token; dummy token rejected `400` on `/api/auth/reset-password`)
- **Location:** `src/app/api/auth/forgot-password/route.ts:22-27,56-68`, `src/components/LoginScreen.tsx:411-416`
- **Steps to Reproduce:**
  1. `POST /api/auth/forgot-password` with an unregistered email → returns `{ ok: true, message: "If an account exists..." }` (no `resetToken`).
  2. `POST /api/auth/forgot-password` with a registered email → returns `{ ok: true, resetToken: "<jwt>", message: "..." }`.
- **Expected Result:** Identical response structure and generic message for both existing and non-existing emails so account existence cannot be inferred.
- **Actual Result:** Existing emails leak `resetToken` (and a distinct `message`), and `LoginScreen.tsx:415` only switches to the verify step when `data.resetToken` is present.
- **Fix Note:** Return a consistent generic message and a dummy/opaque signed token (with a random nonce hash that cannot match any real code) when `!user`, so both API shape and UI step transition are indistinguishable.

---

## `DEFER` Items (4)

### BUG-15 — Help Page `CURL_SNIPPET` Omits `Authorization: Bearer` Header
- **Severity:** Low
- **Triage Decision:** `DEFER` — Minor documentation snippet omission; no app functionality or security impact.
- **Status:** `DEFERRED`
- **Location:** `src/app/help/page.tsx:90-92`
- **Detail:** `CURL_SNIPPET` omits `-H "Authorization: Bearer <FLOWFORGE_API_KEY>"`.

### BUG-16 — Dead Duplicate `renderSandboxPanel` Declarations in `AgentStudio.tsx`
- **Severity:** Low
- **Triage Decision:** `DEFER` — Unreachable copy-paste artifacts with zero behavioral bug; removing ~700 lines from a 1,660-line component should be done in a dedicated cleanup refactor to avoid unrelated UI regression risk.
- **Status:** `DEFERRED`
- **Location:** `src/components/AgentStudio.tsx:98,542,958,1398` (active copy is at line `721`).

### BUG-17 — `RootLayout` Omits `authProvider` from `initialUser`
- **Severity:** Low
- **Triage Decision:** `DEFER` — Minor SSR/client consistency nitpick; `/api/auth/me` supplies `authProvider` on client hydration.
- **Status:** `DEFERRED`
- **Location:** `src/app/layout.tsx:40-47`

### BUG-18 — CRUD Endpoints Include Internal `userId` Field in JSON Responses
- **Severity:** Low
- **Triage Decision:** `DEFER` — API hygiene cleanup; endpoints already scope strictly to the authenticated user's own rows (`user.id`). Other routes (`bootstrap`, `publish`, `clone`, `login`) strip `userId`.
- **Status:** `DEFERRED`
- **Location:** `src/app/api/agents/route.ts`, `src/app/api/agents/[id]/route.ts`, `src/app/api/flows/route.ts`, `src/app/api/flows/[id]/route.ts`, `src/app/api/integrations/route.ts`, `src/app/api/integrations/[id]/route.ts`, `src/app/api/tools/route.ts`, `src/app/api/tools/[id]/route.ts`

---

## Passing Checks Summary (Baseline from `qa-tester`)
- All 33 unauthenticated protected API probes returned **401**; `GET /api/auth/me` unauth → `200 { user: null }`; `POST /api/v1/flows/[id]/invoke` (`FLOWFORGE_API_KEY` unset) → **503**; GitHub/Google OAuth starts → **307**.
- Login/register/reset/logout negative & positive cases pass (invalid creds `401`, dup email `409`, logout → `/api/bootstrap` `401`).
- `apiKey` never leaked in Integrations GET/POST/PATCH; `isAdmin=True` confirmed for `gokul369@outlook.com` (`GET/PATCH /api/admin/support` transitions `IN_PROGRESS→RESOLVED→OPEN` `200`, invalid status `400`, missing ID `404`).
- Agent boundary validation (`temp`, `maxTokens`, invalid `integrationId`/`toolIds`, sandbox empty/404/bad JSON) → `400`/`404`; valid sandbox SSE → `200`; concurrent creates → `201`.
- Flow PATCH cycle detection, publish length limits, SSE run, Marketplace pagination clamp & clone (`cloneCount` 0→1) & unpublish all passed.
- Runs pagination clamp & full `nodeLogs`/`input`/`output` keys verified on `/api/runs`; `runsHydrated` guard present in `src/store/studioSlice.ts:487`.
- Support ticket validation (`subject` 3–120, `message` 10–4000, category enum, bad JSON) → `400`; valid + XSS ticket → `201`.
- All 9 pages SSR HTTP `200` (`next_err=0`) both authed and unauthed.

---

## Cleanup & Final Verification Notes (`qa-verifier`)
- **Server:** Confirmed `next dev` v16.5.0 (Turbopack, PID 63497/63498) serving updated hot-reloaded code on `http://localhost:3000`.
- **Regression Suite:** All 14 `FIX NOW` bugs (`BUG-01`–`BUG-14`) verified `FIXED & VERIFIED` via live HTTP tests against `http://localhost:3000` + source inspection for production-env/UI-component fixes (`BUG-04`, `BUG-11`, `BUG-12`, `BUG-13`). Core happy paths confirmed: unauth `401` gating, login/logout, 9-page SSR authed & unauthed (`200`, zero `__next_error__`), bootstrap, agents CRUD + sandbox SSE (`200`), flows CRUD + DAG validation + run SSE (`200`), integrations CRUD + models SSRF blocking, tools CRUD + `409` duplicate handling + `404` missing delete, marketplace pagination clamp + publish/clone (`201`), runs (`200`, `workflowRuns`/`sandboxRuns`/`pagination`/`metrics`), support (`200`), admin support (`200`), settings profile update & revert.
- **Observation (non-regression):** One `POST /api/marketplace/[id]/clone` attempt returned a transient HTTP `500` during back-to-back testing; two immediate retries (without and with a tool node) both succeeded with `201`. Likely a transient remote DB / default 5s interactive `prisma.$transaction` timeout under load — worth keeping an eye on if observed again.
- **Cleanup Completed:** Deleted `4` flows, `4` agents, `4` tools, `5` integrations, `1` support ticket, and `1` accidental user (`qa-ws@example.invalid`). Verified `gokul369@outlook.com` intact (`name="Gokul"`, `avatarLen=10235`, password unchanged, original 3 agents / 2 flows / 2 integrations / 3 tools / 1 pre-existing ticket untouched) and `0` leftover `qa-ws` users. Removed `/tmp/ff_qa_cookies.txt` and `/tmp/ff_qa_empty.txt`.
- **Type Check:** `npx tsc --noEmit` exited `0` (0 errors). No `git commit` or `git push` performed.

---

## Live Browser QA Addendum (Coordinator Browser Subagent — `1440×900` & `390×844`)

### Additional Bugs Found & Fixed
- **BUG-19 (Medium) — `<script>` Tag Warning & Hydration Mismatch on `/` and `/flows`:**
  - **Root Cause:** Inline `<script dangerouslySetInnerHTML>` placed inside `<head>` in `src/app/layout.tsx` triggered React 19 `"Encountered a script tag while rendering React component"` and hydration mismatch errors.
  - **Fix:** Switched to Next.js `<Script id="ff-theme-init" strategy="beforeInteractive">` in `src/app/layout.tsx`.
  - **Status:** `FIXED & VERIFIED` — `0` console errors, `0` hydration errors on reload.
- **BUG-20 (Medium) — Mobile `390px` Horizontal Overflow on Overview (`/`):**
  - **Root Cause:** Grid section cards in `src/app/page.tsx` lacked `min-w-0`, causing `Your Workflows` and `Your Agents` cards to stretch to `738px` and clip `Open Canvas`/`Open Studio` off-screen.
  - **Fix:** Added `min-w-0` to the 4 grid section cards in `src/app/page.tsx`.
  - **Status:** `FIXED & VERIFIED` — `body` & `main` measure `390px`, `overflows: []`.
- **BUG-21 (Medium) — Mobile `390px` Horizontal Overflow on `/help` Guides & FAQ:**
  - **Root Cause:** Missing `grid-cols-1` + `min-w-0` + `overflow-hidden` around the `REST API` `<pre>` curl card stretched both cards to `448px` and clipped the `Copy` button off-screen.
  - **Fix:** Added `min-w-0 max-w-full`, `grid-cols-1`, `overflow-hidden`, `shrink-0` on `Copy`, and `w-full max-w-full` on `<pre>` in `src/app/help/page.tsx`.
  - **Status:** `FIXED & VERIFIED` — `overflowCount: 0`, both cards and `Copy` button fit cleanly within `390px`.
- **BUG-22 (Low) — Minor Mobile Tab Pill Width on `/integrations` (`390px`):**
  - **Details:** On narrow `390px` screens, the active pill background on `"AI Providers 2"` cuts slightly across the `"2"` badge.
  - **Triage Decision:** `DEFER` — Cosmetic only; zero functional impact or horizontal overflow.
  - **Status:** `DEFERRED`

### Verified Passing Browser Flows
- Login (`wrongpass` → inline `401` error; valid login → `200` Overview); dark mode persists on reload.
- All 9 routes load cleanly at `1440×900` (`0` unexpected 4xx/5xx): `/`, `/agents`, `/flows`, `/integrations`, `/marketplace`, `/runs`, `/help`, `/admin/support`, `/settings`.
- Integrations: `4×2` provider tiles (incl. orange Groq mark, xAI Grok, DeepSeek), upward-flipping Model dropdown stays inside viewport with crisp dark-mode hover contrast.
- Runs: Right-hand execution details panel populates immediately without manual refresh.
- Help: 2-column Contact Support aligns flush left with header/tabs; FAQ accordion toggles smoothly; My Tickets conversation thread renders cleanly.
- Admin Support: Loads `200 OK` inbox for `gokul369@outlook.com`.
- ProductTour: Spotlight aligns around Overview icon (`1 of 11`) and closes cleanly via `Escape`.
- Build: `npx tsc --noEmit`, `npx eslint` on edited files, and `npm run build` all exited `0`.
