# FlowForge — Core Rules

Stack: Next.js 16 App Router, React 19, TypeScript (strict), Tailwind 4, Redux Toolkit, Prisma 6, PostgreSQL. Use `@/*` imports for `src/`.

## Hard Rules

- Keep investigations task-scoped: open only the named route/component and its direct dependencies. Never reread the whole repo.
- Reuse existing helpers in `src/lib/` and shared controls in `src/components/ui/` before writing new code. Prefer stdlib/installed deps; make the smallest complete change.
- Keep server-only work (Prisma, secrets, provider calls) in route handlers or `src/lib/`. Use `"use client"` for hooks, browser APIs, or Redux.
- Never commit or run `git push` unless explicitly asked.
- Never leave `npm run dev` or long-running watchers running as background agent tasks; run finite checks (`npx tsc --noEmit`, `npm run lint`, `npm run build`).
- Treat `README.md` as default Next.js starter text, not product docs.

## Response & Token Discipline

- Skip preamble, narration, and summaries of unchanged code.
- Report only: changed file paths, exact checks run (and results), and any blockers.
- Ask before multi-file refactors or reading unrelated directories.
