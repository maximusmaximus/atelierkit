# Atelier Kit

Golden starter template for applications built from [`maximusmaximus/atelier`](https://github.com/maximusmaximus/atelier).

Includes out of the box:
- Shared pure domain core (`src/core/`) used identically by Browser, Cloudflare Worker, MCP, and tests.
- Real **1200 × 630 PNG** encoder (`src/core/png.js`) using built-in `CompressionStream('deflate')` with zero native/WASM dependencies.
- Remote **Streamable HTTP MCP** (`/mcp`), discovery card (`/.well-known/mcp.json`), `/llms.txt`, offline stdio MCP (`scripts/mcp-stdio.mjs`), `server.json`, `glama.json`, and `gemini-extension.json`.
- Transparent, non-fingerprinting agent identification (`actor_kind: "agent" | "human"`) and `Accept: text/markdown` / `application/json` content negotiation.
- Responsive WCAG 2.2 AA web UI shell with `"i"` info popovers, reduced-motion animated logo, Privacy & Terms pages, and GitHub Pages static demo banner.
- Cloudflare `wrangler.jsonc` (`preview`, `staging`, `production`) + Durable Objects (`PairingRoom`) + `scripts/provision-cf.mjs`.
- GitHub Actions: `ci.yml`, `pages.yml`, `deploy.yml`, and `sync-hub.yml`.

## For Humans

```sh
npm install
npm run check
npm run dev
```

## For AI Agents (MCP & CLI)

```sh
# Offline stdio MCP
node scripts/mcp-stdio.mjs

# Post-deploy smoke verification
node scripts/smoke.mjs https://<app>.workers.dev https://maximusmaximus.github.io/<app>/
```

## License

MIT — see [LICENSE](LICENSE).
