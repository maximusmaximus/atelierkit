# Traceability Matrix

| Family | Implementation | Test / Gate |
| --- | --- | --- |
| `NAME` | `README.md`, `.atelier.json` | `scripts/check-hygiene.mjs` |
| `UI` | `src/web/index.html`, `src/web/styles.css` | E2E viewports + manual keyboard |
| `INFO` | `src/web/index.html`, `src/web/app.js` (`.info-btn`) | E2E popover check |
| `DATA` | `src/core/recipe.js`, `src/web/app.js` | `tests/unit/core.test.mjs` |
| `SHARE` | `src/worker/index.js` (`/s/*`, `/og/*.png`), `src/core/png.js` | `tests/unit/core.test.mjs`, `scripts/smoke.mjs` |
| `PAGES` | `.github/workflows/pages.yml`, `src/web/index.html` banner | GH Pages workflow |
| `SENS` | `src/core/recipe.js`, `src/worker/index.js` (`PairingRoom` DO) | `tests/unit/core.test.mjs` |
| `LOGO` | `src/web/index.html`, `src/web/styles.css` (`prefers-reduced-motion`) | CSS visual check |
| `PERF` | `scripts/check-bundle-budget.mjs` | `npm run check:budget` |
| `CF` | `wrangler.jsonc`, `scripts/provision-cf.mjs`, `src/worker/index.js` | `scripts/smoke.mjs` |
| `PRIV` | `src/worker/index.js` (`/privacy`, `/terms`) | Route check |
| `TEST` | `tests/unit/core.test.mjs`, `scripts/smoke.mjs`, `.github/workflows/ci.yml` | `npm run check` |
| `HYG` | `scripts/check-hygiene.mjs`, `.gitignore`, `LICENSE` | `npm run check:hygiene` |
| `MCP` | `src/mcp/server.js`, `scripts/mcp-stdio.mjs`, `server.json`, `glama.json`, `gemini-extension.json`, `llms.txt` | `tests/unit/core.test.mjs`, `scripts/smoke.mjs` |
| `AGENT` | `src/core/actor.js`, `src/worker/index.js` (`Accept` negotiation + `<link rel="mcp">`) | `tests/unit/core.test.mjs`, `scripts/smoke.mjs` |
