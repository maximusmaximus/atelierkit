import { APP_META, PRESETS, validateRecipe, encodeSharePayload } from "../core/recipe.js";

export function buildTools(prefix = APP_META.project) {
  return [
    {
      name: `${prefix}_info`,
      description: `Return metadata, URLs, and capabilities for ${APP_META.title}.`,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
    },
    {
      name: `${prefix}_list_presets`,
      description: "List curated starter presets.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
    },
    {
      name: `${prefix}_validate_recipe`,
      description: `Validate a .${prefix}.json recipe and return errors.`,
      inputSchema: {
        type: "object",
        required: ["recipe"],
        properties: { recipe: { type: "object" } },
        additionalProperties: false,
      },
    },
    {
      name: `${prefix}_create_draft`,
      description: "Encode a validated recipe into a shareable remix draft URL (actor_kind=agent).",
      inputSchema: {
        type: "object",
        required: ["recipe"],
        properties: { recipe: { type: "object" } },
        additionalProperties: false,
      },
    },
    {
      name: `${prefix}_export_spec`,
      description: "Export a documented JSON recipe bundle without a browser.",
      inputSchema: {
        type: "object",
        properties: { presetId: { type: "string" } },
        additionalProperties: false,
      },
    },
  ];
}

export async function handleMcpRpc(body, { baseUrl = "https://example.workers.dev", prefix = APP_META.project } = {}) {
  const id = body?.id ?? null;
  const method = body?.method;
  const params = body?.params || {};
  const tools = buildTools(prefix);
  const ok = (result) => ({ jsonrpc: "2.0", id, result });
  const err = (code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

  if (method === "initialize") {
    return ok({
      protocolVersion: "2025-11-25",
      capabilities: { tools: {} },
      serverInfo: { name: prefix, version: APP_META.schemaVersion },
    });
  }
  if (method === "notifications/initialized") return ok({});
  if (method === "tools/list") return ok({ tools });
  if (method === "tools/call") {
    const name = params.name;
    const args = params.arguments || {};
    const wrap = (payload) => ok({
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
    });
    if (name === `${prefix}_info`) {
      return wrap({ ...APP_META, mcpUrl: `${baseUrl}/mcp`, llmsUrl: `${baseUrl}/llms.txt`, actorKind: "agent" });
    }
    if (name === `${prefix}_list_presets`) return wrap({ presets: PRESETS });
    if (name === `${prefix}_validate_recipe`) return wrap(validateRecipe(args.recipe));
    if (name === `${prefix}_create_draft`) {
      const check = validateRecipe(args.recipe);
      if (!check.valid) return err(-32602, check.errors.join("; "));
      const token = encodeSharePayload(args.recipe);
      return wrap({ actorKind: "agent", draftToken: token, shareUrl: `${baseUrl}/s/starter?d=${token}` });
    }
    if (name === `${prefix}_export_spec`) {
      const preset = PRESETS.find((p) => p.id === args.presetId) || PRESETS[0];
      return wrap({ schemaVersion: APP_META.schemaVersion, actorKind: "agent", recipe: preset });
    }
    return err(-32601, `Unknown tool: ${name}`);
  }
  return err(-32601, `Unsupported method: ${method}`);
}
