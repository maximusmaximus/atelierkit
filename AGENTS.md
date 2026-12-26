# AGENTS.md — Atelier Kit

Golden starter template for standalone apps built from [`maximusmaximus/atelier`](https://github.com/maximusmaximus/atelier).

## Commands
- `npm run check` — hygiene, unit tests, Vite build, and 200 KB gzip bundle budget check.
- `npm run mcp:stdio` — local zero-dep stdio MCP server.
- `npm run smoke -- <worker-url> [pages-url]` — live smoke verification.

## Guardrails
- Keep `src/core/` pure (shared across Browser, Worker, MCP, and tests).
- Never skip, weaken, or delete tests (`TEST-2`).
- Never commit secrets, PII, non-noreply emails, device names, or local paths (`HYG-2`).
