import assert from "node:assert/strict";
import test from "node:test";
import { validateRecipe, encodeSharePayload, decodeSharePayload, createPairingCode, isPairingActive, PRESETS } from "../../src/core/recipe.js";
import { classifyActor } from "../../src/core/actor.js";
import { renderOgCardPng } from "../../src/core/png.js";
import { handleMcpRpc } from "../../src/mcp/server.js";
import { handleRequest } from "../../src/worker/index.js";

test("recipe validation and share payload round-trip", () => {
  assert.equal(validateRecipe(PRESETS[0]).valid, true);
  assert.equal(validateRecipe({ title: "" }).valid, false);
  const encoded = encodeSharePayload(PRESETS[0]);
  assert.deepEqual(decodeSharePayload(encoded), PRESETS[0]);
});

test("pairing code expiration", () => {
  const s = createPairingCode(1000, 5000);
  assert.equal(s.code.length, 6);
  assert.equal(isPairingActive(s, 2000), true);
  assert.equal(isPairingActive(s, 7000), false);
  assert.equal(isPairingActive({ ...s, ended: true }, 2000), false);
});

test("actor classification uses explicit signals only", () => {
  assert.equal(classifyActor(new Request("https://a.test/mcp"), new URL("https://a.test/mcp")), "agent");
  assert.equal(classifyActor(new Request("https://a.test/", { headers: { accept: "text/html" } }), new URL("https://a.test/")), "human");
  assert.equal(classifyActor(new Request("https://a.test/", { headers: { "x-atelier-actor": "agent" } }), new URL("https://a.test/")), "agent");
});

test("PNG encoder outputs valid 1200x630 PNG", async () => {
  const bytes = await renderOgCardPng({ title: "Test", palette: PRESETS[0].palette });
  const buf = Buffer.from(bytes);
  assert.equal(buf[0], 0x89);
  assert.equal(buf[1], 0x50);
  assert.equal(buf.readUInt32BE(16), 1200);
  assert.equal(buf.readUInt32BE(20), 630);
});

test("MCP JSON-RPC and Worker endpoints work end-to-end", async () => {
  const rpc = await handleMcpRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { prefix: "atelierkit" });
  assert.ok(rpc.result.tools.length >= 5);

  const share = await handleRequest(new Request("https://a.test/s/starter"));
  assert.equal(share.status, 200);
  assert.match(await share.text(), /og:image/);

  const md = await handleRequest(new Request("https://a.test/s/starter", { headers: { accept: "text/markdown" } }));
  assert.match(md.headers.get("content-type"), /text\/markdown/);

  const og = await handleRequest(new Request("https://a.test/og/starter.png"));
  assert.equal(og.status, 200);
  assert.equal(og.headers.get("content-type"), "image/png");
});
