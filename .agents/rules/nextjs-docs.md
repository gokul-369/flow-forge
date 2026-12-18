---
trigger: glob
globs: "src/app/**/*.ts, src/app/**/*.tsx, src/components/**/*.tsx"
description: "Apply when changing Next.js App Router pages, layouts, route handlers, rendering boundaries, or framework configuration."
---

# Next.js 16.5.0 guidance

- This repository uses Next.js 16.5.0; do not assume APIs from other versions.
- Keep pages and layouts server-rendered by default. Add `"use client"` only where hooks, browser APIs, event handling, or client state require it; keep server-only imports out of client modules.
- Check the installed docs for route-handler signatures, async request APIs, caching, and rendering behavior before changing them.
