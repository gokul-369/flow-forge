---
trigger: glob
globs: "src/app/api/**/*.ts, src/lib/auth.ts, src/lib/ai/tools-runtime.ts"
description: "Apply when changing API routes, authentication, user-owned data access, secrets, or outbound HTTP and tool execution."
---

# API and security rules

- Authenticate protected requests with `getCurrentUser()` and scope every user-owned read and write by the authenticated user's ID. Verify ownership of referenced integrations, agents, workflows, and tools before using them.
- Validate request bodies with Zod `safeParse`; return the established 400 response shape for invalid JSON or input. Do not trust client-supplied IDs or cast unvalidated input to domain types.
- Keep secrets server-side. Reuse crypto helpers, never return or log raw API keys, and preserve the existing masked-key response behavior.
- Route outbound webhook and fetch URLs through `assertSafeExternalUrl` in `src/lib/ai/tools-runtime.ts`. Preserve protocol, DNS/IP checks, timeouts, and abort signals.
- Return only fields the caller needs; do not leak ownership IDs or secret-bearing database fields in API responses.
- Surface actionable errors using the surrounding route's response conventions. Avoid broad catches, silent fallbacks, and success-shaped error responses.
