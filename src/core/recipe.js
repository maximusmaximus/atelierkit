// Pure domain recipe validation, presets, share encoding, and pairing TTL helpers.

export const APP_META = {
  project: "atelierkit",
  title: "Atelier Kit",
  specRepo: "maximusmaximus/atelier",
  schemaVersion: "1.0.0",
};

export const PRESETS = [
  {
    id: "starter",
    title: "Evening Study",
    seed: "atelier-01",
    palette: ["#151a28", "#eef2ff", "#ff5a3c", "#4b7bff"],
    note: "Balanced contrast starter preset.",
  },
  {
    id: "paper",
    title: "Warm Paper",
    seed: "atelier-02",
    palette: ["#f4efe4", "#1b1d24", "#c8412b", "#2855c9"],
    note: "High-contrast light editorial preset.",
  },
];

export function validateRecipe(recipe) {
  const errors = [];
  if (!recipe || typeof recipe !== "object") {
    return { valid: false, errors: ["Recipe must be a JSON object"] };
  }
  if (!recipe.title || typeof recipe.title !== "string" || recipe.title.length > 80) {
    errors.push("title must be a non-empty string (<= 80 chars)");
  }
  if (!recipe.seed || typeof recipe.seed !== "string" || recipe.seed.length > 64) {
    errors.push("seed must be a non-empty string (<= 64 chars)");
  }
  if (!Array.isArray(recipe.palette) || recipe.palette.length < 2) {
    errors.push("palette must include at least 2 hex colors");
  } else {
    for (const c of recipe.palette) {
      if (!/^#[0-9a-f]{6}$/i.test(String(c))) errors.push(`invalid hex color: ${c}`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function encodeSharePayload(recipe) {
  const json = JSON.stringify(recipe);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeSharePayload(token) {
  const b64 = String(token || "").replaceAll("-", "+").replaceAll("_", "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function createPairingCode(nowMs = Date.now(), ttlMs = 15 * 60 * 1000) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  const code = Array.from(arr, (b) => alphabet[b % alphabet.length]).join("");
  return { code, createdAt: nowMs, expiresAt: nowMs + ttlMs };
}

export function isPairingActive(session, nowMs = Date.now()) {
  return Boolean(session && !session.ended && typeof session.expiresAt === "number" && nowMs < session.expiresAt);
}
