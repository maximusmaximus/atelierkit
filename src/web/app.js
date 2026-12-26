import { PRESETS, encodeSharePayload, validateRecipe } from "../core/recipe.js";

const loader = document.getElementById("boot-loader");
const canvas = document.getElementById("stage-canvas");
const ctx = canvas.getContext("2d");
const titleInput = document.getElementById("title-input");
const seedInput = document.getElementById("seed-input");
const statusEl = document.getElementById("status");
const pagesBanner = document.getElementById("pages-banner");

if (location.hostname.endsWith(".github.io")) {
  pagesBanner.hidden = false;
}

const current = { ...PRESETS[0] };

function draw() {
  const [bg, ink, accent, secondary] = current.palette;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 11;
  for (let i = 0; i < current.seed.length; i++) seed = (seed * 33 + current.seed.charCodeAt(i)) >>> 0;
  for (let i = 0; i < 6; i++) {
    const w = 80 + ((seed >>> (i * 3)) & 255) % 180;
    const x = 40 + (i % 3) * 240;
    const y = 40 + Math.floor(i / 3) * 160;
    ctx.fillStyle = i % 2 === 0 ? secondary : accent;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(x, y, w, 120);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = ink;
  ctx.font = "600 32px system-ui, sans-serif";
  ctx.fillText(current.title, 48, canvas.height - 40);
}

function saveLocal() {
  try {
    localStorage.setItem("atelierkit_draft", JSON.stringify(current));
  } catch {}
}

try {
  const saved = JSON.parse(localStorage.getItem("atelierkit_draft") || "null");
  if (saved && validateRecipe(saved).valid) {
    Object.assign(current, saved);
    titleInput.value = current.title;
    seedInput.value = current.seed;
  }
} catch {}

titleInput.addEventListener("input", () => {
  current.title = titleInput.value.trim() || "Untitled";
  saveLocal();
  draw();
});
seedInput.addEventListener("input", () => {
  current.seed = seedInput.value.trim() || "atelier-01";
  saveLocal();
  draw();
});

document.querySelectorAll(".info-btn").forEach((btn) => {
  const panel = document.getElementById(btn.getAttribute("aria-controls"));
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open));
    panel.hidden = open;
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document.querySelectorAll(".info-btn").forEach((b) => {
      b.setAttribute("aria-expanded", "false");
      document.getElementById(b.getAttribute("aria-controls")).hidden = true;
    });
  }
});

document.getElementById("export-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "creation.atelierkit.json";
  a.click();
  statusEl.textContent = "Exported creation.atelierkit.json";
});

document.getElementById("share-btn").addEventListener("click", async () => {
  const url = `${location.origin}/s/starter?d=${encodeSharePayload(current)}`;
  try { await navigator.clipboard.writeText(url); } catch {}
  statusEl.textContent = `Share link ready: ${url}`;
});

draw();
setTimeout(() => loader.classList.add("hidden"), 250);
