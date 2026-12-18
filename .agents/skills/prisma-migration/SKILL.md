---
name: prisma-migration
description: Guides safe PostgreSQL schema changes and Prisma migration creation, review, and application. Use when changing prisma/schema.prisma or migration SQL. Don't use for ordinary Prisma queries, seed changes, or unrelated database debugging.
---

# Prisma migration workflow

1. Inspect `prisma/schema.prisma`, the installed Prisma version in `package.json`, and `prisma/migrations/` if present. Trace affected API and application call sites. Do not read or print `.env`.
2. Keep the schema change minimal. Check relation cardinality, optionality, defaults, indexes, unique constraints, and `onDelete` behavior. For populated tables, preserve data and use an expand-and-contract approach for breaking changes.
3. Generate a migration for the project's PostgreSQL provider; do not use `prisma db push` as a substitute for a committed migration:

   ```bash
   npx prisma migrate dev --create-only --name descriptive_name
   ```

4. Inspect the generated SQL for unintended drops, table rebuilds, data loss, lock-heavy operations, and missing backfills. Ask before destructive changes or when the target database/environment is unclear.
5. Validate and format with `npx prisma validate` and `npx prisma format`. After SQL review, apply only to the intended local development database with `npx prisma migrate dev --name descriptive_name`, when applying was requested; regenerate the client with `npx prisma generate` if needed.
6. Never run `migrate reset` or `migrate deploy` unless explicitly requested for the intended environment. Production deployments should apply reviewed, committed migrations through the deployment process.
7. Check the schema and migration diff, then run `npm run lint` and `npm run build` when practical. Report commands that could not run, including missing database configuration, without exposing credentials.

This repository currently has no checked-in `prisma/migrations/` history; verify that is still true before creating an initial migration. Do not infer the state of any database from the files alone.
