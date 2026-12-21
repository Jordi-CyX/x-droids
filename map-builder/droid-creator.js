// X Droids Studio — Tab 3: 32-Bit GBA Modular Droid Creator
// 8 100% original X Droids archetypes rendered strictly from REAL 32-bit GBA pixel-art PNG sprites
// on a shared 128x128 modular anchor grid (HD / LA / RA / LG / CORE + bare-metal Exoskeleton).

export const DROID_ARCHETYPES = [
  {
    id: "crosser",
    name: "Crosser",
    role: "Ranged",
    primary: "#f4b728",
    secondary: "#385c94",
    visor: "#3bf2e6",
    hd: { label: "Forward Crest Visor", hp: 48, atk: 12, spd: 14, move: "Lock-On Burst" },
    la: { label: "Tri-Burst Blaster", hp: 42, atk: 24, spd: 15, move: "Tri-Burst Shot" },
    ra: { label: "Pulse Revolver", hp: 44, atk: 26, spd: 14, move: "Pulse Magnum" },
    lg: { label: "Striker Boots", hp: 52, atk: 6, spd: 20, move: "Sprint Dash" },
  },
  {
    id: "zeta",
    name: "Zeta",
    role: "Melee",
    primary: "#e8eef5",
    secondary: "#253e73",
    visor: "#3bf2e6",
    hd: { label: "Twin V-Antennas", hp: 46, atk: 14, spd: 16, move: "Radar Feint" },
    la: { label: "3-Prong Impact Claw", hp: 44, atk: 27, spd: 16, move: "Rending Claw" },
    ra: { label: "Duelist Sword", hp: 46, atk: 30, spd: 15, move: "Cross Slash" },
    lg: { label: "Dash Greaves", hp: 50, atk: 8, spd: 23, move: "Blink Step" },
  },
  {
    id: "grave",
    name: "Grave",
    role: "Tank",
    primary: "#c84638",
    secondary: "#383e4a",
    visor: "#ffbe3b",
    hd: { label: "Broad Siege Horn", hp: 64, atk: 16, spd: 8, move: "Bastion Charge" },
    la: { label: "Bunker Shield", hp: 68, atk: 14, spd: 7, move: "Aegis Guard" },
    ra: { label: "Siege Rail-Cannon", hp: 60, atk: 34, spd: 8, move: "Rail Barrage" },
    lg: { label: "Fortress Legs", hp: 72, atk: 10, spd: 10, move: "Iron Brace" },
  },
  {
    id: "aries",
    name: "Aries",
    role: "Tank",
    primary: "#e6eaef",
    secondary: "#d89c32",
    visor: "#45f2c8",
    hd: { label: "Curled Ram Horns", hp: 60, atk: 22, spd: 10, move: "Horn Impact" },
    la: { label: "Studded Dome Pauldron", hp: 62, atk: 20, spd: 9, move: "Dome Bash" },
    ra: { label: "Ram Hammer Fist", hp: 58, atk: 31, spd: 10, move: "Quake Knuckle" },
    lg: { label: "Heavy Hoof Legs", hp: 66, atk: 12, spd: 12, move: "Stampede" },
  },
  {
    id: "valkyr",
    name: "Valkyr",
    role: "Ranged",
    primary: "#3b7fe0",
    secondary: "#e2edf7",
    visor: "#ffcf42",
    hd: { label: "Swept Bird Visor", hp: 42, atk: 14, spd: 20, move: "Sky Scan" },
    la: { label: "Twin Jet Wings", hp: 40, atk: 22, spd: 22, move: "Aero Feather" },
    ra: { label: "Sky Lance", hp: 44, atk: 28, spd: 19, move: "Dive Lance" },
    lg: { label: "Hover Thruster Skis", hp: 46, atk: 6, spd: 26, move: "Jet Glide" },
  },
  {
    id: "pincer",
    name: "Pincer",
    role: "Melee",
    primary: "#c9353f",
    secondary: "#2f2a38",
    visor: "#52e5ff",
    hd: { label: "Crustacean Crest", hp: 52, atk: 16, spd: 13, move: "Shell Focus" },
    la: { label: "Giant Pincer Claw", hp: 56, atk: 32, spd: 11, move: "Crush Vice" },
    ra: { label: "Lens-Cannon Claw", hp: 50, atk: 29, spd: 13, move: "Prism Snap" },
    lg: { label: "Spiked Strider Legs", hp: 56, atk: 10, spd: 17, move: "Side Scuttle" },
  },
  {
    id: "flare",
    name: "Flare",
    role: "Ranged",
    primary: "#e86e24",
    secondary: "#4b3869",
    visor: "#fff066",
    hd: { label: "Mane-Antenna Spikes", hp: 54, atk: 20, spd: 13, move: "Solar Roar" },
    la: { label: "Twin Shoulder Mortar", hp: 50, atk: 31, spd: 11, move: "Twin Salvo" },
    ra: { label: "Clawed Cannon Arm", hp: 52, atk: 33, spd: 12, move: "Flare Howitzer" },
    lg: { label: "Lion-Claw Feet", hp: 56, atk: 11, spd: 16, move: "Pounce Leap" },
  },
  {
    id: "pulse_aid",
    name: "Pulse-Aid",
    role: "Support",
    primary: "#f28cb1",
    secondary: "#edf4fa",
    visor: "#34f2b8",
    hd: { label: "Turbine Pigtails", hp: 50, atk: 8, spd: 18, move: "Nano Pulse" },
    la: { label: "Heart-Pulse Emitter", hp: 48, atk: 12, spd: 18, move: "Armor Mend" },
    ra: { label: "Care Repair Wand", hp: 46, atk: 14, spd: 19, move: "System Reboot" },
    lg: { label: "Hover Nurse Boots", hp: 52, atk: 6, spd: 21, move: "Quick Triage" },
  },
];

export const ARCHETYPE_BY_ID = Object.fromEntries(DROID_ARCHETYPES.map((a) => [a.id, a]));

export const DROID_SWATCHES = {
  primary: ["#f4b728", "#e8eef5", "#c84638", "#e86e24", "#3b7fe0", "#d93b48", "#f28cb1", "#3ac27c", "#7f5cd6", "#d89c32"],
  secondary: ["#385c94", "#253e73", "#383e4a", "#4b3869", "#e2edf7", "#2f2a38", "#2d4c3e", "#6e4b3a"],
  visor: ["#3bf2e6", "#ffbe3b", "#f03e5a", "#66f28a", "#fff066", "#b87cff", "#ff66cc", "#ffffff"],
};

// ============================================================
// REAL 32-BIT GBA DROID PNG ASSET PACK PRELOADER
// ============================================================

const DROID_SPRITES = {};
let assetsPromise = null;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load droid PNG: " + src));
    img.src = src;
  });
}

export function loadDroidAssets() {
  if (assetsPromise) return assetsPromise;
  const tasks = [];
  const archIds = DROID_ARCHETYPES.map((a) => a.id);

  for (const id of archIds) {
    DROID_SPRITES[id] = {};
    for (const slot of ["full", "hd", "la", "ra", "lg", "core", "field"]) {
      const url = `./assets/droids/${id}/${slot}.png`;
      tasks.push(
        loadImage(url).then((img) => {
          DROID_SPRITES[id][slot] = img;
        })
      );
    }
  }

  DROID_SPRITES.exo = {};
  for (const slot of ["full", "hd", "la", "ra", "lg", "core"]) {
    const url = `./assets/droids/exo/${slot}.png`;
    tasks.push(
      loadImage(url).then((img) => {
        DROID_SPRITES.exo[slot] = img;
      })
    );
  }

  assetsPromise = Promise.all(tasks).then(() => DROID_SPRITES);
  return assetsPromise;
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

function hueDist(h1, h2) {
  const d = Math.abs(h1 - h2);
  return Math.min(d, 1 - d);
}

// Smoothly recolor a real 32-bit GBA PNG while keeping dark outlines & shading 100% crisp
function applyCustomPaintToCanvas(canvas, droid, refArchetypeId) {
  const arch = ARCHETYPE_BY_ID[refArchetypeId] || DROID_ARCHETYPES[0];
  const ctx = canvas.getContext("2d");
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;

  const [pH, pS] = rgbToHsl(...hexToRgb(droid.primaryColor || arch.primary));
  const [sH, sS] = rgbToHsl(...hexToRgb(droid.secondaryColor || arch.secondary));
  const [vH, vS] = rgbToHsl(...hexToRgb(droid.visorColor || arch.visor));

  const [origVH] = rgbToHsl(...hexToRgb(arch.visor));

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 20) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);

    // Keep dark 1px outlines & near-black gunmetal joints untouched
    if (l < 0.16) continue;

    // Bright glowing visor pixels (high saturation & close to visor hue or bright cyan/yellow/mint glow)
    if (s > 0.52 && l > 0.44 && (hueDist(h, origVH) < 0.12 || (h > 0.42 && h < 0.56))) {
      const [nr, ng, nb] = hslToRgb(vH, Math.min(1, Math.max(vS, 0.72)), Math.min(0.88, l));
      d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
    } else if (s > 0.22) {
      // Primary painted armor plates -> shift hue & blend saturation while preserving 3-tone GBA cel shading
      const targetS = Math.min(0.95, s * 0.45 + pS * 0.55);
      const [nr, ng, nb] = hslToRgb(pH, targetS, l);
      d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
    } else if (l > 0.28 && l < 0.78) {
      // Neutral metallic / secondary trim plates -> subtle secondary tint
      const [nr, ng, nb] = hslToRgb(sH, Math.min(0.42, sS * 0.42), l);
      d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

// ============================================================
// STATS COMPUTATION
// ============================================================

export function computeDroidStats(droid) {
  const hd = ARCHETYPE_BY_ID[droid.parts?.hd] || DROID_ARCHETYPES[0];
  const la = ARCHETYPE_BY_ID[droid.parts?.la] || DROID_ARCHETYPES[0];
  const ra = ARCHETYPE_BY_ID[droid.parts?.ra] || DROID_ARCHETYPES[0];
  const lg = ARCHETYPE_BY_ID[droid.parts?.lg] || DROID_ARCHETYPES[0];
  return {
    hp: {
      hd: hd.hd.hp,
      la: la.la.hp,
      ra: ra.ra.hp,
      lg: lg.lg.hp,
      total: hd.hd.hp + la.la.hp + ra.ra.hp + lg.lg.hp,
    },
    atk: Math.round((hd.hd.atk + la.la.atk + ra.ra.atk + lg.lg.atk) * 0.9),
    spd: Math.round((hd.hd.spd + la.la.spd + ra.ra.spd + lg.lg.spd) * 0.95),
    moves: {
      hd: hd.hd.move,
      la: la.la.move,
      ra: ra.ra.move,
      lg: lg.lg.move,
    },
  };
}

// ============================================================
// REAL 32-BIT GBA BATTLE SPRITE COMPOSITOR (128x128 PNGs)
// ============================================================

export function renderDroidBattleSprite(droid, broken = {}) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const hdId = ARCHETYPE_BY_ID[droid.parts?.hd]?.id || "crosser";
  const laId = ARCHETYPE_BY_ID[droid.parts?.la]?.id || "crosser";
  const raId = ARCHETYPE_BY_ID[droid.parts?.ra]?.id || "crosser";
  const lgId = ARCHETYPE_BY_ID[droid.parts?.lg]?.id || "crosser";

  const anyBroken = Boolean(broken.hd || broken.la || broken.ra || broken.lg);
  const allSame = hdId === laId && hdId === raId && hdId === lgId;

  if (allSame && !anyBroken && DROID_SPRITES[hdId]?.full) {
    ctx.drawImage(DROID_SPRITES[hdId].full, 0, 0, 128, 128);
  } else {
    // Modular real 32-bit GBA PNG part stacking onto shared 128x128 anchor grid:
    // 1) Legs -> 2) Core Torso -> 3) Right Arm (viewer-left) -> 4) Left Arm (viewer-right) -> 5) Head
    const lgSprite = broken.lg ? DROID_SPRITES.exo?.lg : DROID_SPRITES[lgId]?.lg;
    const coreArch = broken.hd && broken.lg ? "exo" : broken.hd ? lgId : hdId;
    const coreSprite = DROID_SPRITES[coreArch]?.core;
    const raSprite = broken.ra ? DROID_SPRITES.exo?.ra : DROID_SPRITES[raId]?.ra;
    const laSprite = broken.la ? DROID_SPRITES.exo?.la : DROID_SPRITES[laId]?.la;
    const hdSprite = broken.hd ? DROID_SPRITES.exo?.hd : DROID_SPRITES[hdId]?.hd;

    if (lgSprite) ctx.drawImage(lgSprite, 0, 0, 128, 128);
    if (coreSprite) ctx.drawImage(coreSprite, 0, 0, 128, 128);
    if (raSprite) ctx.drawImage(raSprite, 0, 0, 128, 128);
    if (laSprite) ctx.drawImage(laSprite, 0, 0, 128, 128);
    if (hdSprite) ctx.drawImage(hdSprite, 0, 0, 128, 128);
  }

  if (droid.colorMode === "custom") {
    applyCustomPaintToCanvas(c, droid, hdId);
  }

  return c;
}

// ============================================================
// REAL 32-BIT GBA OVERWORLD / PLAY-TEST COMPANION SPRITE (32x40)
// ============================================================

export function renderDroidFieldSprite(droid, { dir = "down", step = 0 } = {}) {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 40;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const hdId = ARCHETYPE_BY_ID[droid.parts?.hd]?.id || "crosser";
  const laId = ARCHETYPE_BY_ID[droid.parts?.la]?.id || "crosser";
  const raId = ARCHETYPE_BY_ID[droid.parts?.ra]?.id || "crosser";
  const lgId = ARCHETYPE_BY_ID[droid.parts?.lg]?.id || "crosser";
  const allSame = hdId === laId && hdId === raId && hdId === lgId;

  // Soft GBA ground shadow ellipse
  ctx.fillStyle = "rgba(10, 22, 18, 0.34)";
  ctx.beginPath();
  ctx.ellipse(16, 37, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = step % 2 === 1 ? -1 : 0;
  const flipX = dir === "left";

  ctx.save();
  if (flipX) {
    ctx.translate(32, 0);
    ctx.scale(-1, 1);
  }

  if (allSame && droid.colorMode !== "custom" && DROID_SPRITES[hdId]?.field) {
    ctx.drawImage(DROID_SPRITES[hdId].field, 0, bob, 32, 40);
  } else {
    // Crisp downscaled real 32-bit GBA modular PNG composite so custom mixed droids look awesome on the map too!
    const battle = renderDroidBattleSprite(droid, {});
    ctx.drawImage(battle, 8, 8, 112, 116, 1, 2 + bob, 30, 35);
  }
  ctx.restore();

  return c;
}

export function buildDroidSpriteVariants(droid) {
  const out = {};
  for (const dir of ["down", "up", "left", "right"]) {
    out[dir] = [
      renderDroidFieldSprite(droid, { dir, step: 0 }),
      renderDroidFieldSprite(droid, { dir, step: 1 }),
    ];
  }
  return out;
}

// ============================================================
// TAB 3: DROID CREATOR UI CONTROLLER
// ============================================================

export function initDroidCreator({ getStore, onStudioChange, onUseAsCompanion }) {
  const root = document.getElementById("tab-droid");
  if (!root) return { refresh: () => {} };

  const els = {
    libraryList: document.getElementById("dc-library-list"),
    btnNew: document.getElementById("dc-btn-new"),
    battleCanvas: document.getElementById("dc-battle-canvas"),
    fieldCanvas: document.getElementById("dc-field-canvas"),
    name: document.getElementById("dc-name"),
    role: document.getElementById("dc-role"),
    selHd: document.getElementById("dc-part-hd"),
    selLa: document.getElementById("dc-part-la"),
    selRa: document.getElementById("dc-part-ra"),
    selLg: document.getElementById("dc-part-lg"),
    colorModeOriginal: document.getElementById("dc-color-original"),
    colorModeCustom: document.getElementById("dc-color-custom"),
    customPaintWrap: document.getElementById("dc-custom-paint-wrap"),
    primaryPicker: document.getElementById("dc-primary-color"),
    secondaryPicker: document.getElementById("dc-secondary-color"),
    visorPicker: document.getElementById("dc-visor-color"),
    primarySwatches: document.getElementById("dc-primary-swatches"),
    secondarySwatches: document.getElementById("dc-secondary-swatches"),
    visorSwatches: document.getElementById("dc-visor-swatches"),
    hpBars: document.getElementById("dc-hp-bars"),
    statTotalHp: document.getElementById("dc-stat-hp"),
    statAtk: document.getElementById("dc-stat-atk"),
    statSpd: document.getElementById("dc-stat-spd"),
    movesList: document.getElementById("dc-moves-list"),
    btnRandom: document.getElementById("dc-btn-random"),
    btnSave: document.getElementById("dc-btn-save"),
    btnUseComp: document.getElementById("dc-btn-use-companion"),
    btnExportDroid: document.getElementById("dc-btn-export"),
    btnDelete: document.getElementById("dc-btn-delete"),
    statusBadge: document.getElementById("dc-status-badge"),
    roleBadge: document.getElementById("dc-role-badge"),
  };

  function populatePartSelect(selectEl, slot) {
    selectEl.innerHTML = "";
    for (const arch of DROID_ARCHETYPES) {
      const o = document.createElement("option");
      o.value = arch.id;
      o.textContent = `${arch.name} — ${arch[slot].label} (${arch[slot].hp} HP)`;
      selectEl.appendChild(o);
    }
  }
  populatePartSelect(els.selHd, "hd");
  populatePartSelect(els.selLa, "la");
  populatePartSelect(els.selRa, "ra");
  populatePartSelect(els.selLg, "lg");

  let broken = { hd: false, la: false, ra: false, lg: false };
  let animTick = 0;

  let draft = JSON.parse(JSON.stringify(getStore().droids[0] || {
    id: "droid-crosser",
    name: "Crosser",
    role: "Ranged",
    parts: { hd: "crosser", la: "crosser", ra: "crosser", lg: "crosser" },
    colorMode: "original",
    primaryColor: "#f4b728",
    secondaryColor: "#385c94",
    visorColor: "#3bf2e6",
    isStarter: true,
  }));
  if (!draft.colorMode) draft.colorMode = "original";

  function showStatus(msg) {
    if (!els.statusBadge) return;
    els.statusBadge.textContent = msg;
    els.statusBadge.classList.add("flash");
    setTimeout(() => els.statusBadge.classList.remove("flash"), 1600);
  }

  function renderSwatches(container, colors, current, onPick) {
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
    els.roleBadge.textContent = draft.role.toUpperCase();
    els.selHd.value = draft.parts.hd;
    els.selLa.value = draft.parts.la;
    els.selRa.value = draft.parts.ra;
    els.selLg.value = draft.parts.lg;

    const isCustom = draft.colorMode === "custom";
    els.colorModeOriginal?.classList.toggle("active", !isCustom);
    els.colorModeCustom?.classList.toggle("active", isCustom);
    els.customPaintWrap?.classList.toggle("dimmed", !isCustom);

    els.primaryPicker.value = draft.primaryColor;
    els.secondaryPicker.value = draft.secondaryColor;
    els.visorPicker.value = draft.visorColor;

    renderSwatches(els.primarySwatches, DROID_SWATCHES.primary, draft.primaryColor, (c) => {
      draft.colorMode = "custom";
      draft.primaryColor = c;
      syncForm();
      renderPreviews();
    });
    renderSwatches(els.secondarySwatches, DROID_SWATCHES.secondary, draft.secondaryColor, (c) => {
      draft.colorMode = "custom";
      draft.secondaryColor = c;
      syncForm();
      renderPreviews();
    });
    renderSwatches(els.visorSwatches, DROID_SWATCHES.visor, draft.visorColor, (c) => {
      draft.colorMode = "custom";
      draft.visorColor = c;
      syncForm();
      renderPreviews();
    });

    root.querySelectorAll(".break-btn").forEach((b) => {
      const slot = b.dataset.break;
      b.classList.toggle("active", Boolean(broken[slot]));
    });

    const store = getStore();
    const existing = store.droids.find((d) => d.id === draft.id);
    els.btnDelete.disabled = !existing || Boolean(existing.isStarter);
  }

  function renderStats() {
    const stats = computeDroidStats(draft);
    els.statTotalHp.textContent = String(stats.hp.total);
    els.statAtk.textContent = String(stats.atk);
    els.statSpd.textContent = String(stats.spd);

    const slots = [
      ["HD", stats.hp.hd, 75, broken.hd],
      ["LA", stats.hp.la, 75, broken.la],
      ["RA", stats.hp.ra, 75, broken.ra],
      ["LG", stats.hp.lg, 75, broken.lg],
    ];
    els.hpBars.innerHTML = "";
    for (const [label, hp, maxHp, isBroken] of slots) {
      const cur = isBroken ? 0 : hp;
      const pct = Math.max(0, Math.min(100, Math.round((cur / maxHp) * 100)));
      const row = document.createElement("div");
      row.className = "gba-hp-row" + (isBroken ? " broken" : "");
      row.innerHTML = `
        <span class="hp-slot-tag">${label}</span>
        <div class="hp-tube">
          <div class="hp-tube-fill" style="width:${pct}%"></div>
        </div>
        <span class="hp-val">${cur}/${hp}</span>
      `;
      els.hpBars.appendChild(row);
    }

    els.movesList.innerHTML = "";
    for (const [slot, move] of Object.entries(stats.moves)) {
      const pill = document.createElement("div");
      pill.className = "move-pill" + (broken[slot] ? " broken" : "");
      pill.innerHTML = `<b>${slot.toUpperCase()}</b> <span>${broken[slot] ? "BROKEN" : move}</span>`;
      els.movesList.appendChild(pill);
    }
  }

  function renderPreviews() {
    // 1. Large 32-bit GBA Battle Sprite (128x128 -> 256x256 crisp 2x)
    const bctx = els.battleCanvas.getContext("2d");
    bctx.imageSmoothingEnabled = false;
    bctx.clearRect(0, 0, els.battleCanvas.width, els.battleCanvas.height);

    // Subtle platform shadow ellipse under droid feet
    bctx.fillStyle = "rgba(4, 18, 14, 0.42)";
    bctx.beginPath();
    bctx.ellipse(128, 240, 74, 12, 0, 0, Math.PI * 2);
    bctx.fill();

    const battle = renderDroidBattleSprite(draft, broken);
    const hoverY = animTick % 2 === 1 ? -2 : 0;
    bctx.drawImage(battle, 0, 0, 128, 128, 0, hoverY, 256, 256);

    // 2. Compact 32x40 Overworld Companion Sprite (scaled 2x -> 64x80 centered in 96x96)
    const fctx = els.fieldCanvas.getContext("2d");
    fctx.imageSmoothingEnabled = false;
    fctx.clearRect(0, 0, els.fieldCanvas.width, els.fieldCanvas.height);
    const field = renderDroidFieldSprite(draft, { dir: "right", step: animTick % 2 });
    fctx.drawImage(field, 0, 0, 32, 40, 16, 8, 64, 80);

    renderStats();
  }

  function renderLibrary() {
    const store = getStore();
    els.libraryList.innerHTML = "";
    for (const d of store.droids) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "studio-card" + (d.id === draft.id ? " active" : "");

      const thumb = document.createElement("canvas");
      thumb.width = 48;
      thumb.height = 48;
      const tctx = thumb.getContext("2d");
      tctx.imageSmoothingEnabled = false;
      const b = renderDroidBattleSprite(d, {});
      tctx.drawImage(b, 4, 4, 120, 120, 0, 0, 48, 48);

      const meta = document.createElement("div");
      meta.className = "studio-card-meta";
      const isComp = store.activeCompanionId === d.id;
      meta.innerHTML = `
        <div class="studio-card-name">${d.name}${isComp ? ' <span class="badge-gold">COMPANION</span>' : ""}</div>
        <div class="studio-card-sub">${d.role} · ${computeDroidStats(d).hp.total} HP</div>
      `;

      card.appendChild(thumb);
      card.appendChild(meta);
      card.addEventListener("click", () => {
        draft = JSON.parse(JSON.stringify(d));
        if (!draft.colorMode) draft.colorMode = "original";
        broken = { hd: false, la: false, ra: false, lg: false };
        syncForm();
        renderPreviews();
        renderLibrary();
      });
      els.libraryList.appendChild(card);
    }
  }

  function saveDraft() {
    const store = getStore();
    draft.name = (els.name.value || "Custom Droid").trim().slice(0, 24);
    draft.role = els.role.value;
    const idx = store.droids.findIndex((d) => d.id === draft.id);
    if (idx >= 0) {
      store.droids[idx] = JSON.parse(JSON.stringify(draft));
    } else {
      store.droids.push(JSON.parse(JSON.stringify(draft)));
    }
    onStudioChange();
    renderLibrary();
    syncForm();
    showStatus('Saved "' + draft.name + '"');
    return draft;
  }

  // Event bindings
  els.name.addEventListener("input", () => { draft.name = els.name.value; });
  els.role.addEventListener("change", () => {
    draft.role = els.role.value;
    els.roleBadge.textContent = draft.role.toUpperCase();
  });

  for (const [elSel, slot] of [[els.selHd, "hd"], [els.selLa, "la"], [els.selRa, "ra"], [els.selLg, "lg"]]) {
    elSel.addEventListener("change", () => {
      draft.parts[slot] = elSel.value;
      renderPreviews();
    });
  }

  els.colorModeOriginal?.addEventListener("click", () => {
    draft.colorMode = "original";
    syncForm();
    renderPreviews();
  });
  els.colorModeCustom?.addEventListener("click", () => {
    draft.colorMode = "custom";
    syncForm();
    renderPreviews();
  });

  els.primaryPicker.addEventListener("input", () => {
    draft.colorMode = "custom";
    draft.primaryColor = els.primaryPicker.value;
    syncForm();
    renderPreviews();
  });
  els.secondaryPicker.addEventListener("input", () => {
    draft.colorMode = "custom";
    draft.secondaryColor = els.secondaryPicker.value;
    syncForm();
    renderPreviews();
  });
  els.visorPicker.addEventListener("input", () => {
    draft.colorMode = "custom";
    draft.visorColor = els.visorPicker.value;
    syncForm();
    renderPreviews();
  });

  root.querySelectorAll(".break-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const slot = btn.dataset.break;
      broken[slot] = !broken[slot];
      syncForm();
      renderPreviews();
    });
  });

  root.querySelectorAll("[data-starter-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const presetId = btn.dataset.starterPreset;
      const arch = ARCHETYPE_BY_ID[presetId];
      if (!arch) return;
      draft = {
        id: "droid-" + arch.id,
        name: arch.name,
        role: arch.role,
        parts: { hd: arch.id, la: arch.id, ra: arch.id, lg: arch.id },
        colorMode: "original",
        primaryColor: arch.primary,
        secondaryColor: arch.secondary,
        visorColor: arch.visor,
        isStarter: ["crosser", "zeta", "grave"].includes(arch.id),
      };
      broken = { hd: false, la: false, ra: false, lg: false };
      syncForm();
      renderPreviews();
      renderLibrary();
      showStatus("Loaded " + arch.name + " (32-Bit GBA)");
    });
  });

  els.btnNew.addEventListener("click", () => {
    const id = "droid-" + Date.now().toString(36);
    draft = {
      id,
      name: "Volt-Rex",
      role: "Melee",
      parts: { hd: "aries", la: "pincer", ra: "grave", lg: "valkyr" },
      colorMode: "original",
      primaryColor: "#e86e24",
      secondaryColor: "#253e73",
      visorColor: "#3bf2e6",
      isStarter: false,
    };
    broken = { hd: false, la: false, ra: false, lg: false };
    syncForm();
    renderPreviews();
    renderLibrary();
    showStatus("New Modular Mix Ready");
  });

  els.btnRandom.addEventListener("click", () => {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const prefixes = ["Volt", "Aero", "Pyro", "Iron", "Nova", "Pulse", "Cryo", "Rift"];
    const suffixes = ["Rex", "Fang", "Core", "Wing", "Claw", "Horn", "Guard", "Spark"];
    const roles = ["Ranged", "Melee", "Tank", "Support"];
    draft = {
      ...draft,
      id: draft.isStarter ? "droid-" + Date.now().toString(36) : draft.id,
      isStarter: false,
      name: pick(prefixes) + "-" + pick(suffixes),
      role: pick(roles),
      parts: {
        hd: pick(DROID_ARCHETYPES).id,
        la: pick(DROID_ARCHETYPES).id,
        ra: pick(DROID_ARCHETYPES).id,
        lg: pick(DROID_ARCHETYPES).id,
      },
      colorMode: "original",
      primaryColor: pick(DROID_SWATCHES.primary),
      secondaryColor: pick(DROID_SWATCHES.secondary),
      visorColor: pick(DROID_SWATCHES.visor),
    };
    broken = { hd: false, la: false, ra: false, lg: false };
    syncForm();
    renderPreviews();
    renderLibrary();
  });

  els.btnSave.addEventListener("click", () => saveDraft());

  els.btnUseComp.addEventListener("click", () => {
    const saved = saveDraft();
    onUseAsCompanion(saved.id);
    renderLibrary();
    showStatus('"' + saved.name + '" set as Play-Test Companion!');
  });

  els.btnExportDroid.addEventListener("click", () => {
    const stats = computeDroidStats(draft);
    const payload = { version: "1.1", type: "xdroid", ...draft, computedStats: stats };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = (draft.name || "xdroid").toLowerCase().replace(/[^a-z0-9-_]/g, "-") + ".json";
    a.click();
    URL.revokeObjectURL(url);
    showStatus("Exported Droid JSON!");
  });

  els.btnDelete.addEventListener("click", () => {
    const store = getStore();
    const idx = store.droids.findIndex((d) => d.id === draft.id);
    if (idx === -1 || store.droids[idx].isStarter) return;
    const removed = store.droids.splice(idx, 1)[0];
    if (store.activeCompanionId === removed.id) store.activeCompanionId = "droid-crosser";
    draft = JSON.parse(JSON.stringify(store.droids[0]));
    onStudioChange();
    syncForm();
    renderPreviews();
    renderLibrary();
    showStatus('Deleted "' + removed.name + '"');
  });

  setInterval(() => {
    if (!root.classList.contains("hidden")) {
      animTick++;
      renderPreviews();
    }
  }, 420);

  syncForm();
  renderPreviews();
  renderLibrary();

  return {
    refresh: () => {
      renderLibrary();
      renderPreviews();
    },
    setBroken: (slot, val) => {
      broken[slot] = Boolean(val);
      syncForm();
      renderPreviews();
    },
    setDraft: (nextDraft) => {
      draft = JSON.parse(JSON.stringify(nextDraft));
      if (!draft.colorMode) draft.colorMode = "original";
      syncForm();
      renderPreviews();
      renderLibrary();
    },
  };
}
