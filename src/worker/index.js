// Cloudflare Worker template for Atelier apps:
// /healthz, /mcp, /.well-known/mcp.json, /llms.txt, /s/<id>, /og/<id>.png, /privacy, /terms, /ws/pair/<code>
import { classifyActor } from "../core/actor.js";
import { APP_META, PRESETS, decodeSharePayload, validateRecipe, createPairingCode, isPairingActive } from "../core/recipe.js";
import { renderOgCardPng } from "../core/png.js";
import { buildTools, handleMcpRpc } from "../mcp/server.js";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, x-atelier-actor, x-agent-client, authorization",
};

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Durable Object with WebSocket Hibernation API for short-lived phone-to-desktop pairing (SENS-4..5)
export class PairingRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get("upgrade")?.toLowerCase() === "websocket") {
      const meta = (await this.state.storage.get("session")) || createPairingCode();
      if (!isPairingActive(meta)) {
        return new Response("Pairing session expired or ended", { status: 410 });
      }
      await this.state.storage.put("session", meta);
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.state.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (url.pathname.endsWith("/end") && request.method === "POST") {
      const meta = (await this.state.storage.get("session")) || {};
      meta.ended = true;
      await this.state.storage.put("session", meta);
      for (const ws of this.state.getWebSockets()) {
        try { ws.close(1000, "ended"); } catch {}
      }
      return new Response(JSON.stringify({ ok: true, ended: true }), {
        headers: { "content-type": "application/json" },
      });
    }
    const meta = (await this.state.storage.get("session")) || null;
    return new Response(JSON.stringify({ active: isPairingActive(meta), session: meta }), {
      headers: { "content-type": "application/json" },
    });
  }
  async webSocketMessage(ws, message) {
    for (const peer of this.state.getWebSockets()) {
      if (peer !== ws) {
        try { peer.send(message); } catch {}
      }
    }
  }
  async webSocketClose() {}
}

function renderLlmsTxt(baseUrl, env) {
  const name = env.APP_NAME || APP_META.project;
  const title = env.APP_TITLE || APP_META.title;
  const tools = buildTools(name);
  return [
    `# ${title}`,
    "",
    `Built from https://github.com/${env.SPEC_REPO || APP_META.specRepo}.`,
    "",
    `- **Live App:** ${baseUrl}`,
    `- **GitHub Pages Demo:** ${env.PAGES_URL || "See README"}`,
    `- **MCP Endpoint:** ${baseUrl}/mcp (Streamable HTTP, JSON-RPC 2.0)`,
    `- **Discovery:** ${baseUrl}/.well-known/mcp.json`,
    `- **Share Format:** ${baseUrl}/s/<id>?d=<base64url-recipe>`,
    `- **OG Image:** ${baseUrl}/og/<id>.png (1200x630 PNG)`,
    "",
    "## MCP Tools",
    "",
    ...tools.map((t) => `- \`${t.name}\`: ${t.description}`),
    "",
  ].join("\n");
}

function renderLegalPage(kind, env) {
  const title = env.APP_TITLE || APP_META.title;
  const isPrivacy = kind === "privacy";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${isPrivacy ? "Privacy" : "Terms"} — ${esc(title)}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:72ch;margin:2rem auto;padding:0 1rem;color:#1b1d24;background:#fafbfe}@media(prefers-color-scheme:dark){body{color:#eef2ff;background:#10131b}a{color:#8ab0ff}}</style></head>
<body><main><h1>${isPrivacy ? "Privacy & Cookies" : "Terms of Use"} — ${esc(title)}</h1>
${isPrivacy ? `
<p><strong>Local-first by default.</strong> Drafts stay in your browser IndexedDB unless you sign in with Google to save to the cloud or publish a share link.</p>
<p><strong>Optional Google Login:</strong> Stores only your Google subject ID, display name, email, and avatar URL to attribute and sync saved creations. Delete your creations or account data anytime from the Library panel.</p>
<p><strong>Cookies:</strong> Essential <code>HttpOnly</code>, <code>Secure</code>, <code>SameSite=Lax</code> session cookie only after sign-in, plus local preferences for theme and audio mute. Zero advertising or cross-site tracking cookies.</p>
<p><strong>Sensors:</strong> Camera, microphone, and motion permissions are strictly opt-in, processed on-device, and never uploaded unless you explicitly publish a creation.</p>
<p><strong>Agent Identification:</strong> Requests to <code>/mcp</code>, <code>/.well-known/mcp.json</code>, <code>/llms.txt</code>, or with explicit headers (<code>X-Atelier-Actor: agent</code>, <code>Accept: text/markdown</code>) are tagged with aggregate <code>actor_kind: "agent"</code> counters. Human browsers are never fingerprinted.</p>
<p><strong>Telemetry:</strong> Anonymous Web Vitals and error counts only—no personal data or creation content. Do Not Track and Global Privacy Control are respected.</p>
<p><strong>Infrastructure:</strong> Hosted on Cloudflare Workers (optional D1, R2, KV, Durable Objects, Turnstile) and optional Google Identity Services.</p>
` : `
<p>${esc(title)} is an open-source creative studio built from the Atelier specification. You retain ownership of the original creations you make and export.</p>
<p>Do not upload unlawful content or abuse public share/pairing endpoints. Shared links are public and remixable; private drafts stay in your browser.</p>
<p>Provided "as is" without warranty under the MIT license.</p>
`}
<p><a href="/">Back to ${esc(title)}</a></p></main></body></html>`;
}

function renderShareHtml(id, recipe, baseUrl, env) {
  const title = env.APP_TITLE || APP_META.title;
  const shareUrl = `${baseUrl}/s/${encodeURIComponent(id)}`;
  const ogUrl = `${baseUrl}/og/${encodeURIComponent(id)}.png`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${esc(recipe.title)} — ${esc(title)}</title>
  <meta property="og:title" content="${esc(recipe.title)} — ${esc(title)}" />
  <meta property="og:description" content="Shared creation in ${esc(title)}. Open to inspect or remix locally." />
  <meta property="og:image" content="${esc(ogUrl)}" />
  <meta property="og:url" content="${esc(shareUrl)}" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(recipe.title)} — ${esc(title)}" />
  <meta name="twitter:image" content="${esc(ogUrl)}" />
  <link rel="mcp" href="/mcp" />
  <link rel="alternate" type="text/markdown" href="/llms.txt" />
  <style>body{font:16px/1.6 system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;background:#0f1219;color:#eef2ff}img{width:100%;height:auto;border-radius:12px;border:1px solid #2a3142}a.btn{display:inline-block;padding:.75rem 1.25rem;background:#4b7bff;color:#fff;text-decoration:none;border-radius:8px;min-height:44px;box-sizing:border-box}</style>
</head>
<body>
  <main>
    <h1>${esc(recipe.title)}</h1>
    <img src="${esc(ogUrl)}" width="1200" height="630" alt="${esc(recipe.title)} preview" />
    <p>Seed: <code>${esc(recipe.seed)}</code></p>
    <p><a class="btn" href="/?remix=${encodeURIComponent(id)}">Remix in ${esc(title)}</a></p>
    <p><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/llms.txt">llms.txt</a></p>
  </main>
</body>
</html>`;
}

export async function handleRequest(request, env = {}) {
  const url = new URL(request.url);
  const baseUrl = `${url.protocol}//${url.host}`;
  const actor = classifyActor(request, url);
  const headers = { ...CORS, "x-atelier-detected-actor": actor };
  const appName = env.APP_NAME || APP_META.project;

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

  if (url.pathname === "/healthz") {
    return new Response(JSON.stringify({ ok: true, app: appName, actor }), {
      status: 200,
      headers: { ...headers, "content-type": "application/json; charset=utf-8" },
    });
  }
  if (url.pathname === "/privacy") {
    return new Response(renderLegalPage("privacy", env), { status: 200, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  }
  if (url.pathname === "/terms") {
    return new Response(renderLegalPage("terms", env), { status: 200, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  }
  if (url.pathname === "/llms.txt") {
    return new Response(renderLlmsTxt(baseUrl, env), { status: 200, headers: { ...headers, "content-type": "text/markdown; charset=utf-8" } });
  }
  if (url.pathname === "/.well-known/mcp.json") {
    return new Response(JSON.stringify({
      name: appName,
      version: APP_META.schemaVersion,
      transport: "streamable-http",
      endpoint: `${baseUrl}/mcp`,
      auth: "none (read/validate/draft); scoped bearer for cloud persistence",
      tools: buildTools(appName).map((t) => ({ name: t.name, description: t.description })),
    }, null, 2), { status: 200, headers: { ...headers, "content-type": "application/json; charset=utf-8" } });
  }
  if (url.pathname === "/mcp") {
    if (request.method === "GET") {
      return new Response(JSON.stringify({ endpoint: `${baseUrl}/mcp`, tools: buildTools(appName).map((t) => t.name) }), {
        status: 200,
        headers: { ...headers, "content-type": "application/json; charset=utf-8" },
      });
    }
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers });
    try {
      const body = await request.json();
      const result = await handleMcpRpc(body, { baseUrl, prefix: appName });
      return new Response(JSON.stringify(result), { status: 200, headers: { ...headers, "content-type": "application/json; charset=utf-8" } });
    } catch (e) {
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: String(e.message || e) } }), {
        status: 400,
        headers: { ...headers, "content-type": "application/json; charset=utf-8" },
      });
    }
  }
  if (url.pathname.startsWith("/api/v1/pairing") && request.method === "POST") {
    const session = createPairingCode();
    return new Response(JSON.stringify({ ...session, wsPath: `/ws/pair/${session.code}` }), {
      status: 200,
      headers: { ...headers, "content-type": "application/json; charset=utf-8" },
    });
  }
  if (url.pathname.startsWith("/ws/pair/") && env.PAIRING_ROOM) {
    const code = url.pathname.slice("/ws/pair/".length).toUpperCase();
    const id = env.PAIRING_ROOM.idFromName(code);
    return env.PAIRING_ROOM.get(id).fetch(request);
  }
  if (url.pathname.startsWith("/og/") && url.pathname.endsWith(".png")) {
    const id = url.pathname.slice(4, -4);
    let recipe = PRESETS.find((p) => p.id === id) || PRESETS[0];
    const encoded = url.searchParams.get("d");
    if (encoded) {
      try {
        const candidate = decodeSharePayload(encoded);
        if (validateRecipe(candidate).valid) recipe = candidate;
      } catch {}
    }
    const png = await renderOgCardPng({ title: recipe.title, palette: recipe.palette });
    return new Response(png, {
      status: 200,
      headers: { ...headers, "content-type": "image/png", "cache-control": "public, max-age=300" },
    });
  }
  if (url.pathname.startsWith("/s/")) {
    const id = url.pathname.slice(3).replace(/\/$/, "") || "starter";
    let recipe = PRESETS.find((p) => p.id === id) || PRESETS[0];
    const encoded = url.searchParams.get("d");
    if (encoded) {
      try {
        const candidate = decodeSharePayload(encoded);
        if (validateRecipe(candidate).valid) recipe = candidate;
      } catch {}
    }
    const accept = (request.headers.get("accept") || "").toLowerCase();
    if (accept.includes("application/json") && !accept.includes("text/html")) {
      return new Response(JSON.stringify({ id, actor, recipe, ogImage: `${baseUrl}/og/${id}.png` }), {
        status: 200,
        headers: { ...headers, "content-type": "application/json; charset=utf-8" },
      });
    }
    if (accept.includes("text/markdown")) {
      return new Response(`# ${recipe.title}\n\n- Seed: \`${recipe.seed}\`\n- OG Image: ${baseUrl}/og/${id}.png\n- MCP: ${baseUrl}/mcp\n`, {
        status: 200,
        headers: { ...headers, "content-type": "text/markdown; charset=utf-8" },
      });
    }
    return new Response(renderShareHtml(id, recipe, baseUrl, env), {
      status: 200,
      headers: { ...headers, "content-type": "text/html; charset=utf-8" },
    });
  }
  if (url.pathname === "/") {
    const accept = (request.headers.get("accept") || "").toLowerCase();
    if (accept.includes("text/markdown")) {
      return new Response(renderLlmsTxt(baseUrl, env), { status: 200, headers: { ...headers, "content-type": "text/markdown; charset=utf-8" } });
    }
    if (accept.includes("application/json") && !accept.includes("text/html")) {
      return new Response(JSON.stringify({ ...APP_META, mcpUrl: `${baseUrl}/mcp`, presets: PRESETS, actor }), {
        status: 200,
        headers: { ...headers, "content-type": "application/json; charset=utf-8" },
      });
    }
  }
  if (env.ASSETS) return env.ASSETS.fetch(request);
  return new Response("Not Found", { status: 404, headers });
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  },
};
