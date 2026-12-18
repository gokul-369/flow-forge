---
name: minimal-review
description: Performs a focused, read-only review of a requested diff or implementation for concrete correctness and regression risks. Use when asked to review changes. Don't use to implement a feature or conduct a full security audit unless requested.
---

# Minimal review workflow

1. Read the staged and unstaged diff, then inspect only the directly affected code and call sites needed to verify behavior.
2. Prioritize concrete bugs, regressions, authorization or data-safety problems, and missing error handling. Check changed edge cases and relevant tests; skip stylistic preferences and speculative concerns.
3. Verify each finding against the implementation. Do not report a concern that depends on an unsupported assumption.
4. Do not modify files. Report only actionable findings, highest severity first, with file and line references and a concise explanation of impact. If no findings are supported, say so and note any important validation not performed.
