// X Droids Studio — Tab 2: 32-Bit GBA Character Creator
// Renders every 96x96 anime dialogue portrait and 32x40 overworld sprite strictly from
// real 32-bit GBA pixel-art PNGs (zero code-drawn faces or bodies), with optional Custom Paint.

export const CHARACTER_ROLES = ["Hero", "Rival", "Mechanic", "Researcher", "Townsfolk"];

export const HEADGEAR_STYLES = [
  { id: "cap", name: "Tactical Cap Hero" },
  { id: "goggles", name: "Pilot Goggles Mechanic" },
  { id: "spiky", name: "Spiky Rival" },
  { id: "bob", name: "Sleek Bob Trainer" },
  { id: "headband", name: "Lab Researcher" },
  { id: "hood", name: "Street Hood Scout" },
];

export const EXPRESSIONS = [
  { id: "smile", name: "Warm Smile" },
  { id: "smirk", name: "Confident Smirk" },
  { id: "focused", name: "Focused" },
  { id: "surprised", name: "Surprised" },
];

export const SWATCHES = {
  hair: ["#24344d", "#463124", "#7c4724", "#c95b2b", "#d9a226", "#a8324c", "#326d78", "#d9e2ec"],
  skin: ["#fce0c5", "#f4c9a1", "#e6ac7c", "#c98657", "#995e3a", "#6e4028"],
  jacket: ["#2b6fd6", "#c84638", "#2d936c", "#e5a624", "#6b46b8", "#354152", "#e7edf5", "#d95b8c"],
  trim: ["#f5bd2e", "#e87822", "#34d399", "#38bdf8", "#f03e5a", "#ffffff", "#253e73", "#c084fc"],
};

const RANDOM_NAMES = ["Riku", "Sora", "Tessa", "Vance", "Nora", "Dax", "Kira", "Bram", "Yuki", "Leo"];
const RANDOM_QUOTES = [
  "My custom X Droid is tuned and ready for the Arena!",
  "Have you tried mixing heavy legs with a ranged arm?",
  "Nothing beats a sunlit morning in Starter Town.",
  "Watch out — my squad hits hard on the first sprint!",
  "The LAB just unlocked a fresh batch of modular frames.",
];

// ============================================================
// REAL 32-BIT GBA CHARACTER PNG ASSET LOADER
// ============================================================

const CHARACTER_SPRITES = {};
let charAssetsPromise = null;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load character asset: " + src));
    img.src = src;
  });
}

export function loadCharacterAssets() {
  if (charAssetsPromise) return charAssetsPromise;
  const tasks = [];
  for (const style of HEADGEAR_STYLES) {
    CHARACTER_SPRITES[style.id] = {};
    tasks.push(
      loadImage(`./assets/characters/portrait_${style.id}.png`).then((img) => {
        CHARACTER_SPRITES[style.id].portrait = img;
      }),
      loadImage(`./assets/characters/sprite_${style.id}.png`).then((img) => {
        CHARACTER_SPRITES[style.id].sprite = img;
      })
    );
  }
  charAssetsPromise = Promise.all(tasks).then(() => CHARACTER_SPRITES);
  return charAssetsPromise;
}

function getStyleKey(char) {
  const key = char?.headgear || "cap";
  return CHARACTER_SPRITES[key] ? key : "cap";
}

// ============================================================
// COLOR HELPERS (FOR OPTIONAL CUSTOM PAINT MODE ON REAL PNGs)
// ============================================================

function hexToRgb(hex) {
  const clean = (hex || "#888888").replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

// Smoothly recolor a real 32-bit GBA character PNG on an offscreen canvas
// while keeping dark 1px outlines, eye whites, and natural skin tones 100% crisp.
function applyCustomPaintToCanvas(canvas, char) {
  const ctx = canvas.getContext("2d");
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;

  const [jH, jS] = rgbToHsl(...hexToRgb(char.jacketColor || "#2b6fd6"));
  const [tH, tS] = rgbToHsl(...hexToRgb(char.trimColor || "#f5bd2e"));

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 20) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);

    // Keep dark 1px outlines & crisp pupils untouched
    if (l < 0.16) continue;
    // Keep bright eye whites & crisp highlights untouched
    if (s < 0.16 && l > 0.80) continue;
    // Keep warm anime skin tones crisp (peach/tan hues)
    if (h >= 0.045 && h <= 0.115 && s >= 0.22 && s <= 0.82 && l >= 0.44 && l <= 0.88) continue;

    if (s > 0.22) {
      // Painted outfit / headwear -> shift hue & blend saturation while preserving 3-tone GBA cel shading
      const targetS = Math.min(0.95, s * 0.42 + jS * 0.58);
      const [nr, ng, nb] = hslToRgb(jH, targetS, l);
      d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
    } else if (l > 0.24 && l < 0.78) {
      // Neutral trim / collars / lab fabric -> subtle accent tint
      const [nr, ng, nb] = hslToRgb(tH, Math.min(0.38, tS * 0.38), l);
      d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

// ============================================================
// PUBLIC RENDERERS (100% REAL 32-BIT GBA PNGs)
// ============================================================

export function renderCharacterPortrait(char) {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const entry = CHARACTER_SPRITES[getStyleKey(char)];
  if (entry?.portrait) {
    ctx.drawImage(entry.portrait, 0, 0, 96, 96);
    if (char?.useCustomPaint) {
      applyCustomPaintToCanvas(c, char);
    }
  }
  return c;
}

export function renderCharacterSprite(char, { dir = "down", step = 0 } = {}) {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 40;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const entry = CHARACTER_SPRITES[getStyleKey(char)];
  if (entry?.sprite) {
    const bobY = step % 2 === 1 ? -1 : 0;
    ctx.save();
    if (dir === "left") {
      ctx.translate(32, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(entry.sprite, 0, bobY, 32, 40);
    ctx.restore();

    if (char?.useCustomPaint) {
      applyCustomPaintToCanvas(c, char);
    }
  }
  return c;
}

export function buildCharacterSpriteVariants(char) {
  return {
    down: [renderCharacterSprite(char, { dir: "down", step: 0 }), renderCharacterSprite(char, { dir: "down", step: 1 })],
    up: [renderCharacterSprite(char, { dir: "up", step: 0 }), renderCharacterSprite(char, { dir: "up", step: 1 })],
    left: [renderCharacterSprite(char, { dir: "left", step: 0 }), renderCharacterSprite(char, { dir: "left", step: 1 })],
    right: [renderCharacterSprite(char, { dir: "right", step: 0 }), renderCharacterSprite(char, { dir: "right", step: 1 })],
    npc: {
      down: renderCharacterSprite(char, { dir: "down", step: 0 }),
      up: renderCharacterSprite(char, { dir: "up", step: 0 }),
      left: renderCharacterSprite(char, { dir: "left", step: 0 }),
      right: renderCharacterSprite(char, { dir: "right", step: 0 }),
    },
    portrait: renderCharacterPortrait(char),
  };
}

// ============================================================
// TAB 2 CONTROLLER
// ============================================================

export function initCharacterCreator({ getStore, onStudioChange, onPlaceOnMap, onUseAsHero, getGrassTile }) {
  const root = document.getElementById("tab-character");
  if (!root) return null;

  const initialStore = getStore();
  let draft = initialStore?.characters?.[0]
    ? { useCustomPaint: false, ...JSON.parse(JSON.stringify(initialStore.characters[0])) }
    : {
        id: null,
        name: "Hero",
        role: "Hero",
        headgear: "cap",
        expression: "smile",
        hairColor: "#463124",
        skinColor: "#f3c59b",
        jacketColor: "#2b6fd6",
        trimColor: "#f5bd2e",
        useCustomPaint: false,
        dialogue: "Ready to explore Starter Town with my X Droid!",
      };
  let walking = true;
  let animTick = 0;

  const els = {
    list: root.querySelector("#cc-library-list"),
    portraitCanvas: root.querySelector("#cc-portrait-canvas"),
    dialogueSpeaker: root.querySelector("#cc-dialogue-speaker"),
    dialogueText: root.querySelector("#cc-dialogue-text"),
    spriteCanvas: root.querySelector("#cc-sprite-canvas"),
    btnWalkToggle: root.querySelector("#cc-walk-toggle"),
    name: root.querySelector("#cc-name"),
    role: root.querySelector("#cc-role"),
    headgear: root.querySelector("#cc-headgear"),
    expression: root.querySelector("#cc-expression"),
    dialogue: root.querySelector("#cc-dialogue"),
    btnColorOrig: root.querySelector("#cc-color-original"),
    btnColorCustom: root.querySelector("#cc-color-custom"),
    customPaintWrap: root.querySelector("#cc-custom-paint-wrap"),
    hairPicker: root.querySelector("#cc-hair-color"),
    skinPicker: root.querySelector("#cc-skin-color"),
    jacketPicker: root.querySelector("#cc-jacket-color"),
    trimPicker: root.querySelector("#cc-trim-color"),
    hairSwatches: root.querySelector("#cc-hair-swatches"),
    skinSwatches: root.querySelector("#cc-skin-swatches"),
    jacketSwatches: root.querySelector("#cc-jacket-swatches"),
    trimSwatches: root.querySelector("#cc-trim-swatches"),
    btnNew: root.querySelector("#cc-btn-new"),
    btnRandom: root.querySelector("#cc-btn-random"),
    btnSave: root.querySelector("#cc-btn-save"),
    btnUseHero: root.querySelector("#cc-btn-use-hero"),
    btnPlace: root.querySelector("#cc-btn-place"),
    btnDelete: root.querySelector("#cc-btn-delete"),
    status: root.querySelector("#cc-status-badge"),
  };

  function showStatus(msg) {
    if (!els.status) return;
    els.status.textContent = msg;
    els.status.classList.add("flash");
    setTimeout(() => els.status.classList.remove("flash"), 1400);
  }

  function renderSwatches(container, colors, current, onPick) {
    if (!container) return;
    container.innerHTML = "";
    for (const c of colors) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch-btn" + (c.toLowerCase() === (current || "").toLowerCase() ? " active" : "");
      btn.style.background = c;
      btn.title = c;
      btn.addEventListener("click", () => onPick(c));
      container.appendChild(btn);
    }
  }

  function syncForm() {
    els.name.value = draft.name;
    els.role.value = draft.role;
    els.headgear.value = draft.headgear || "cap";
    if (els.expression) els.expression.value = draft.expression || "smile";
    els.dialogue.value = draft.dialogue;

    const custom = Boolean(draft.useCustomPaint);
    els.btnColorOrig?.classList.toggle("active", !custom);
    els.btnColorCustom?.classList.toggle("active", custom);
    els.customPaintWrap?.classList.toggle("dimmed", !custom);

    if (els.hairPicker) els.hairPicker.value = draft.hairColor || "#463124";
    if (els.skinPicker) els.skinPicker.value = draft.skinColor || "#f4c9a1";
    if (els.jacketPicker) els.jacketPicker.value = draft.jacketColor || "#2b6fd6";
    if (els.trimPicker) els.trimPicker.value = draft.trimColor || "#f5bd2e";

    renderSwatches(els.hairSwatches, SWATCHES.hair, draft.hairColor, (c) => {
      draft.hairColor = c; draft.useCustomPaint = true; syncForm(); renderPreviews();
    });
    renderSwatches(els.skinSwatches, SWATCHES.skin, draft.skinColor, (c) => {
      draft.skinColor = c; draft.useCustomPaint = true; syncForm(); renderPreviews();
    });
    renderSwatches(els.jacketSwatches, SWATCHES.jacket, draft.jacketColor, (c) => {
      draft.jacketColor = c; draft.useCustomPaint = true; syncForm(); renderPreviews();
    });
    renderSwatches(els.trimSwatches, SWATCHES.trim, draft.trimColor, (c) => {
      draft.trimColor = c; draft.useCustomPaint = true; syncForm(); renderPreviews();
    });

    const store = getStore();
    const existing = store.characters.find((c) => c.id === draft.id);
    els.btnDelete.disabled = !existing || Boolean(existing.isStarter);
  }

  function renderPreviews() {
    const pCanvas = renderCharacterPortrait(draft);
    const pctx = els.portraitCanvas.getContext("2d");
    pctx.imageSmoothingEnabled = false;
    pctx.clearRect(0, 0, els.portraitCanvas.width, els.portraitCanvas.height);
    pctx.drawImage(pCanvas, 0, 0, els.portraitCanvas.width, els.portraitCanvas.height);

    els.dialogueSpeaker.textContent = (draft.name || "Trainer") + " · " + draft.role;
    els.dialogueText.textContent = draft.dialogue || "...";

    const sctx = els.spriteCanvas.getContext("2d");
    sctx.imageSmoothingEnabled = false;
    const w = els.spriteCanvas.width, h = els.spriteCanvas.height;
    sctx.clearRect(0, 0, w, h);

    const grassTile = getGrassTile ? getGrassTile() : null;
    if (grassTile) {
      for (let ty = 0; ty < h; ty += 32) {
        for (let tx = 0; tx < w; tx += 32) {
          sctx.drawImage(grassTile, tx, ty, 32, 32);
        }
      }
    }

    sctx.fillStyle = "rgba(22, 46, 14, 0.34)";
    sctx.beginPath();
    sctx.ellipse(w / 2, h - 20, 22, 7, 0, 0, Math.PI * 2);
    sctx.fill();

    const step = walking ? animTick % 2 : 0;
    const spr = renderCharacterSprite(draft, { dir: "down", step });
    sctx.drawImage(spr, Math.round((w - 64) / 2), Math.round((h - 80) / 2) - 4, 64, 80);
  }

  function renderLibrary() {
    const store = getStore();
    els.list.innerHTML = "";
    for (const ch of store.characters) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "studio-card" + (ch.id === draft.id ? " active" : "");

      const thumb = renderCharacterPortrait(ch);
      thumb.className = "studio-card-thumb";
      card.appendChild(thumb);

      const meta = document.createElement("div");
      meta.className = "studio-card-meta";
      const isHero = store.activeHeroId === ch.id;
      const hgName = HEADGEAR_STYLES.find((h) => h.id === ch.headgear)?.name || ch.headgear;
      meta.innerHTML =
        '<div class="studio-card-name">' + ch.name + (isHero ? ' <span class="mini-pill emerald">HERO</span>' : "") + "</div>" +
        '<div class="studio-card-sub">' + ch.role + " · " + hgName + "</div>";
      card.appendChild(meta);

      card.addEventListener("click", () => {
        draft = { useCustomPaint: false, ...JSON.parse(JSON.stringify(ch)) };
        syncForm();
        renderPreviews();
        renderLibrary();
      });
      els.list.appendChild(card);
    }
  }

  function saveDraft() {
    const store = getStore();
    const id = draft.id || ("char-" + Date.now().toString(36));
    const clean = {
      ...JSON.parse(JSON.stringify(draft)),
      id,
      name: (draft.name || "Custom Trainer").trim(),
      useCustomPaint: Boolean(draft.useCustomPaint),
      builtinPortrait: null,
      builtinSprite: null,
    };
    const idx = store.characters.findIndex((c) => c.id === id);
    if (idx >= 0) {
      clean.isStarter = Boolean(store.characters[idx].isStarter);
      store.characters[idx] = clean;
    } else {
      clean.isStarter = false;
      store.characters.push(clean);
    }
    draft = JSON.parse(JSON.stringify(clean));
    onStudioChange();
    renderLibrary();
    syncForm();
    showStatus('Saved "' + clean.name + '"!');
    return clean;
  }

  els.name.addEventListener("input", () => { draft.name = els.name.value; renderPreviews(); });
  els.role.addEventListener("change", () => { draft.role = els.role.value; renderPreviews(); });
  els.headgear.addEventListener("change", () => { draft.headgear = els.headgear.value; renderPreviews(); });
  els.expression?.addEventListener("change", () => { draft.expression = els.expression.value; renderPreviews(); });
  els.dialogue.addEventListener("input", () => { draft.dialogue = els.dialogue.value; renderPreviews(); });

  els.btnColorOrig?.addEventListener("click", () => {
    draft.useCustomPaint = false;
    syncForm();
    renderPreviews();
  });
  els.btnColorCustom?.addEventListener("click", () => {
    draft.useCustomPaint = true;
    syncForm();
    renderPreviews();
  });

  els.hairPicker?.addEventListener("input", () => { draft.hairColor = els.hairPicker.value; draft.useCustomPaint = true; syncForm(); renderPreviews(); });
  els.skinPicker?.addEventListener("input", () => { draft.skinColor = els.skinPicker.value; draft.useCustomPaint = true; syncForm(); renderPreviews(); });
  els.jacketPicker?.addEventListener("input", () => { draft.jacketColor = els.jacketPicker.value; draft.useCustomPaint = true; syncForm(); renderPreviews(); });
  els.trimPicker?.addEventListener("input", () => { draft.trimColor = els.trimPicker.value; draft.useCustomPaint = true; syncForm(); renderPreviews(); });

  els.btnWalkToggle.addEventListener("click", () => {
    walking = !walking;
    els.btnWalkToggle.textContent = walking ? "Walk: ON" : "Walk: OFF";
    els.btnWalkToggle.classList.toggle("active", walking);
    renderPreviews();
  });

  els.btnNew.addEventListener("click", () => {
    draft = {
      id: null,
      name: "New Trainer",
      role: "Rival",
      headgear: "spiky",
      expression: "smile",
      hairColor: "#24344d",
      skinColor: "#f4c9a1",
      jacketColor: "#2d936c",
      trimColor: "#f5bd2e",
      useCustomPaint: false,
      dialogue: "Let's test our X Droids in a friendly match!",
    };
    syncForm();
    renderPreviews();
    renderLibrary();
  });

  els.btnRandom.addEventListener("click", () => {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    draft = {
      id: null,
      name: pick(RANDOM_NAMES),
      role: pick(CHARACTER_ROLES),
      headgear: pick(HEADGEAR_STYLES).id,
      expression: pick(EXPRESSIONS).id,
      hairColor: pick(SWATCHES.hair),
      skinColor: pick(SWATCHES.skin),
      jacketColor: pick(SWATCHES.jacket),
      trimColor: pick(SWATCHES.trim),
      useCustomPaint: false,
      dialogue: pick(RANDOM_QUOTES),
    };
    syncForm();
    renderPreviews();
    renderLibrary();
  });

  els.btnSave.addEventListener("click", () => saveDraft());

  els.btnUseHero.addEventListener("click", () => {
    const saved = saveDraft();
    onUseAsHero(saved.id);
    renderLibrary();
    showStatus('"' + saved.name + '" set as Play-Test Hero!');
  });

  els.btnPlace.addEventListener("click", () => {
    const saved = saveDraft();
    onPlaceOnMap(saved);
  });

  els.btnDelete.addEventListener("click", () => {
    const store = getStore();
    const idx = store.characters.findIndex((c) => c.id === draft.id);
    if (idx === -1 || store.characters[idx].isStarter) return;
    const removed = store.characters.splice(idx, 1)[0];
    if (store.activeHeroId === removed.id) store.activeHeroId = "char-hero";
    draft = { useCustomPaint: false, ...JSON.parse(JSON.stringify(store.characters[0])) };
    onStudioChange();
    syncForm();
    renderPreviews();
    renderLibrary();
    showStatus('Deleted "' + removed.name + '"');
  });

  setInterval(() => {
    if (!root.classList.contains("hidden") && walking) {
      animTick++;
      renderPreviews();
    }
  }, 380);

  syncForm();
  renderPreviews();
  renderLibrary();

  return {
    refresh: () => {
      renderLibrary();
      renderPreviews();
    },
    loadCharacter: (ch) => {
      draft = { useCustomPaint: false, ...JSON.parse(JSON.stringify(ch)) };
      syncForm();
      renderPreviews();
      renderLibrary();
    },
  };
}
