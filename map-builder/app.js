// X Droids — 32-Bit GBA Map-Builder & Live Play-Test Engine (Alpha 1.1)
import {
  TILE_SIZE,
  GROUND_TILES,
  GROUND_BY_ID,
  OBJECT_STAMPS,
  OBJECT_BY_ID,
  loadTileset,
} from "./tileset.js";
import {
  SCHEMA_VERSION,
  makeGrid,
  recomputeAutoCollision,
  createBlankMap,
  createStarterTownPreset,
  createSunlitMeadowPreset,
  normalizeMapData,
} from "./presets.js";
import {
  loadStudioStore,
  saveStudioStore,
  buildStudioExportJSON,
  parseStudioImportJSON,
} from "./studio-store.js";
import {
  drawGroundAutoTile,
  drawObjectGroundShadow,
  drawActorGroundShadow,
} from "./autotile.js";
import {
  loadCharacterAssets,
  buildCharacterSpriteVariants,
  initCharacterCreator,
} from "./character-creator.js";
import {
  loadDroidAssets,
  buildDroidSpriteVariants,
  initDroidCreator,
} from "./droid-creator.js";

const STORAGE_KEY = "xdroids_map_builder_v1_1";
const MAX_HISTORY = 50;

const ENTITY_PALETTE = [
  { id: "spawn", name: "Player Spawn", desc: "Start point" },
  { id: "npc", name: "NPC / Rival", desc: "Dialogue & battle" },
  { id: "warp", name: "Warp / Door", desc: "Map transition" },
  { id: "arena", name: "Arena Trigger", desc: "3v3 encounter" },
];

const COLLISION_PALETTE = [
  { id: "block", name: "Solid Block", desc: "Blocks walking" },
  { id: "open", name: "Walkable Open", desc: "Clears collision" },
];

// ============================================================
// STATE
// ============================================================

let tileset = null;
let studioStore = loadStudioStore();
let charCreatorApi = null;
let droidCreatorApi = null;
const customCharSprites = new Map();
const customDroidSprites = new Map();

const state = {
  activeTab: "map", // "map" | "character" | "droid"
  map: null,
  mode: "edit", // "edit" | "play"
  tool: "paint", // "paint" | "rect" | "fill" | "pick" | "erase" | "select"
  layer: "ground", // "ground" | "objects" | "entities" | "collision"
  selectedGround: "grass",
  selectedObject: "tree",
  selectedEntityType: "npc",
  selectedCollision: "block",
  selectedEntityId: null,
  zoom: 3,
  showGrid: false,
  showCollision: false,
  hoverTile: null,
  isPointerDown: false,
  rectStart: null,
  undoStack: [],
  redoStack: [],
  animFrame: 0,
  lastAnimTick: 0,

  // Play-Test runtime state
  play: {
    x: 11,
    y: 8,
    fromX: 11,
    fromY: 8,
    dir: "down",
    moving: false,
    moveStart: 0,
    moveDuration: 140,
    stepToggle: 0,
    crosser: { x: 11, y: 9, fromX: 11, fromY: 9, dir: "down" },
    heldDirs: [],
    dialogue: null, // { speaker, sprite, text, startsBattle, enemySquad }
    toastTimer: null,
    lastTriggerKey: "",
  },
};

// ============================================================
// DOM REFERENCES
// ============================================================

const el = {
  canvas: document.getElementById("map-canvas"),
  presetSelect: document.getElementById("preset-select"),
  btnModeEdit: document.getElementById("btn-mode-edit"),
  btnModePlay: document.getElementById("btn-mode-play"),
  btnUndo: document.getElementById("btn-undo"),
  btnRedo: document.getElementById("btn-redo"),
  btnToggleGrid: document.getElementById("btn-toggle-grid"),
  btnToggleCol: document.getElementById("btn-toggle-col"),
  btnImport: document.getElementById("btn-import"),
  btnCopy: document.getElementById("btn-copy"),
  btnExport: document.getElementById("btn-export"),
  autosave: document.getElementById("autosave-status"),
  workspace: document.querySelector(".workspace"),
  paletteHeading: document.getElementById("palette-heading"),
  paletteGrid: document.getElementById("palette-grid"),
  btnAutoCol: document.getElementById("btn-auto-col"),
  statusCoords: document.getElementById("status-coords"),
  statusSelection: document.getElementById("status-selection"),
  statusMapSize: document.getElementById("status-mapsize"),

  // Metadata
  metaId: document.getElementById("meta-id"),
  metaName: document.getElementById("meta-name"),
  metaTheme: document.getElementById("meta-theme"),
  metaWidth: document.getElementById("meta-width"),
  metaHeight: document.getElementById("meta-height"),
  btnResize: document.getElementById("btn-resize"),

  // Entity Inspector
  entityCount: document.getElementById("entity-count"),
  entityEmpty: document.getElementById("entity-empty"),
  entityForm: document.getElementById("entity-form"),
  entityList: document.getElementById("entity-list"),
  entTypeBadge: document.getElementById("ent-type-badge"),
  entCoordsBadge: document.getElementById("ent-coords-badge"),
  entName: document.getElementById("ent-name"),
  entNpcFields: document.getElementById("ent-npc-fields"),
  entSprite: document.getElementById("ent-sprite"),
  entFacing: document.getElementById("ent-facing"),
  entDialogue: document.getElementById("ent-dialogue"),
  entBattle: document.getElementById("ent-battle"),
  entSquadWrap: document.getElementById("ent-squad-wrap"),
  entSquad: document.getElementById("ent-squad"),
  entSquadPicker: document.getElementById("ent-squad-picker"),
  entSquadAdd: document.getElementById("ent-squad-add"),
  entWarpFields: document.getElementById("ent-warp-fields"),
  entTargetMap: document.getElementById("ent-target-map"),
  entTargetX: document.getElementById("ent-target-x"),
  entTargetY: document.getElementById("ent-target-y"),
  entArenaFields: document.getElementById("ent-arena-fields"),
  entArenaSquad: document.getElementById("ent-arena-squad"),
  btnDeleteEntity: document.getElementById("btn-delete-entity"),

  // Play-Test HUD & Dialogue
  playHud: document.getElementById("play-hud"),
  playHeroSelect: document.getElementById("play-hero-select"),
  playCompanionSelect: document.getElementById("play-companion-select"),
  gbaDialogue: document.getElementById("gba-dialogue"),
  gbaPortrait: document.getElementById("gba-portrait-canvas"),
  gbaSpeaker: document.getElementById("gba-dialogue-speaker"),
  gbaBattleBadge: document.getElementById("gba-dialogue-battle"),
  gbaText: document.getElementById("gba-dialogue-text"),
  playToast: document.getElementById("play-toast"),
  btnTouchA: document.getElementById("btn-touch-a"),

  // Modals
  modalNew: document.getElementById("modal-new"),
  newId: document.getElementById("new-id"),
  newName: document.getElementById("new-name"),
  newWidth: document.getElementById("new-width"),
  newHeight: document.getElementById("new-height"),
  newFill: document.getElementById("new-fill"),
  btnConfirmNew: document.getElementById("btn-confirm-new"),

  modalImport: document.getElementById("modal-import"),
  importFile: document.getElementById("import-file"),
  importTextarea: document.getElementById("import-textarea"),
  importError: document.getElementById("import-error"),
  btnConfirmImport: document.getElementById("btn-confirm-import"),
};

const ctx = el.canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

// ============================================================
// HISTORY & AUTOSAVE
// ============================================================

function pushHistory() {
  state.undoStack.push(structuredClone(state.map));
  if (state.undoStack.length > MAX_HISTORY) state.undoStack.shift();
  state.redoStack.length = 0;
  updateHistoryButtons();
}

function undo() {
  if (!state.undoStack.length) return;
  state.redoStack.push(structuredClone(state.map));
  state.map = state.undoStack.pop();
  syncAllUI();
  saveAutosave();
}

function redo() {
  if (!state.redoStack.length) return;
  state.undoStack.push(structuredClone(state.map));
  state.map = state.redoStack.pop();
  syncAllUI();
  saveAutosave();
}

function updateHistoryButtons() {
  el.btnUndo.disabled = state.undoStack.length === 0;
  el.btnRedo.disabled = state.redoStack.length === 0;
}

function saveAutosave() {
  studioStore.map = state.map;
  const ok = saveStudioStore(studioStore);
  el.autosave.textContent = ok ? "Saved" : "Local";
}

function loadInitialMap() {
  if (studioStore.map) {
    try {
      return normalizeMapData(studioStore.map);
    } catch {
      // fallback
    }
  }
  return createStarterTownPreset();
}

function rebuildStudioAssetCaches() {
  customCharSprites.clear();
  for (const ch of studioStore.characters) {
    customCharSprites.set(ch.id, buildCharacterSpriteVariants(ch));
  }
  customDroidSprites.clear();
  for (const d of studioStore.droids) {
    customDroidSprites.set(d.id, buildDroidSpriteVariants(d));
  }
  populateStudioSelectors();
}

function populateStudioSelectors() {
  if (el.entSprite) {
    const prev = el.entSprite.value;
    el.entSprite.innerHTML = "";
    const grpBuilt = document.createElement("optgroup");
    grpBuilt.label = "Built-In 32-Bit Cast";
    for (const [val, label] of [
      ["mechanic", "Mechanic (Kai)"],
      ["researcher", "Researcher (Dr. Voss)"],
      ["rival", "Rival (Reno)"],
      ["townsfolk", "Townsfolk (Mina)"],
    ]) {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = label;
      grpBuilt.appendChild(o);
    }
    el.entSprite.appendChild(grpBuilt);

    const grpCustom = document.createElement("optgroup");
    grpCustom.label = "Studio Characters";
    for (const ch of studioStore.characters) {
      const o = document.createElement("option");
      o.value = "custom:" + ch.id;
      o.textContent = ch.name + " (" + ch.role + ")";
      grpCustom.appendChild(o);
    }
    el.entSprite.appendChild(grpCustom);
    if (prev) el.entSprite.value = prev;
  }

  if (el.entSquadPicker) {
    el.entSquadPicker.innerHTML = "";
    for (const d of studioStore.droids) {
      const o = document.createElement("option");
      o.value = d.name;
      o.textContent = d.name + " (" + d.role + ")";
      el.entSquadPicker.appendChild(o);
    }
  }

  if (el.playHeroSelect) {
    el.playHeroSelect.innerHTML = "";
    for (const ch of studioStore.characters) {
      const o = document.createElement("option");
      o.value = ch.id;
      o.textContent = ch.name;
      el.playHeroSelect.appendChild(o);
    }
    el.playHeroSelect.value = studioStore.activeHeroId || "char-hero";
  }
  if (el.playCompanionSelect) {
    el.playCompanionSelect.innerHTML = "";
    for (const d of studioStore.droids) {
      const o = document.createElement("option");
      o.value = d.id;
      o.textContent = d.name;
      el.playCompanionSelect.appendChild(o);
    }
    el.playCompanionSelect.value = studioStore.activeCompanionId || "droid-crosser";
  }
}

function resolveNpcSprite(spriteKey, facing = "down") {
  if (spriteKey && spriteKey.startsWith("custom:")) {
    const cid = spriteKey.slice(7);
    const cached = customCharSprites.get(cid);
    if (cached) return cached.npc[facing] || cached.npc.down;
  }
  const built = tileset.npcs[spriteKey] || tileset.npcs.mechanic;
  return built[facing] || built.down;
}

function resolveNpcPortrait(spriteKey) {
  if (spriteKey && spriteKey.startsWith("custom:")) {
    const cid = spriteKey.slice(7);
    const cached = customCharSprites.get(cid);
    if (cached) return cached.portrait;
  }
  return tileset.portraits[spriteKey] || tileset.portraits.mechanic;
}

function resolveActiveHeroSprite(dir, step) {
  const cached = customCharSprites.get(studioStore.activeHeroId);
  if (cached) return cached[dir][step];
  return tileset.hero[dir][step];
}

function resolveActiveCompanionSprite(dir, step) {
  const d = studioStore.droids.find((x) => x.id === studioStore.activeCompanionId);
  if (d && d.id === "droid-crosser" && d.primaryColor === "#f4b728" && d.parts?.hd === "crosser") {
    return tileset.crosser[dir][step];
  }
  const cached = customDroidSprites.get(studioStore.activeCompanionId);
  if (cached) return cached[dir][step];
  return tileset.crosser[dir][step];
}

// ============================================================
// CANVAS DIMENSIONS & COORDINATE HELPERS
// ============================================================

function resizeCanvas() {
  const w = state.map.width * TILE_SIZE * state.zoom;
  const h = state.map.height * TILE_SIZE * state.zoom;
  if (el.canvas.width !== w || el.canvas.height !== h) {
    el.canvas.width = w;
    el.canvas.height = h;
    ctx.imageSmoothingEnabled = false;
  }
  el.statusMapSize.textContent = `${state.map.width}×${state.map.height} (16px · ${state.zoom}×)`;
}

function getTileFromEvent(ev) {
  const rect = el.canvas.getBoundingClientRect();
  const scaleX = el.canvas.width / rect.width;
  const scaleY = el.canvas.height / rect.height;
  const pxX = (ev.clientX - rect.left) * scaleX;
  const pxY = (ev.clientY - rect.top) * scaleY;
  const tx = Math.floor(pxX / (TILE_SIZE * state.zoom));
  const ty = Math.floor(pxY / (TILE_SIZE * state.zoom));
  if (tx < 0 || ty < 0 || tx >= state.map.width || ty >= state.map.height) return null;
  return { x: tx, y: ty };
}

function findObjectCovering(tx, ty) {
  const { width, height, layers } = state.map;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const id = layers.objects[y][x];
      if (!id) continue;
      const meta = OBJECT_BY_ID[id];
      if (!meta) continue;
      if (tx >= x && tx < x + meta.w && ty >= y && ty < y + meta.h) {
        return { x, y, id, meta };
      }
    }
  }
  return null;
}

function applyAutoCollisionForCell(x, y) {
  const g = GROUND_BY_ID[state.map.layers.ground[y][x]];
  let solid = g && g.solid ? 1 : 0;
  const cover = findObjectCovering(x, y);
  if (cover && cover.meta.solidMask?.[y - cover.y]?.[x - cover.x]) {
    solid = 1;
  }
  state.map.layers.collision[y][x] = solid;
}

function applyAutoCollisionRect(x0, y0, w, h) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (x >= 0 && y >= 0 && x < state.map.width && y < state.map.height) {
        applyAutoCollisionForCell(x, y);
      }
    }
  }
}

// ============================================================
// EDITING OPERATIONS
// ============================================================

function paintAt(tx, ty) {
  const { map, layer, tool } = state;

  if (tool === "pick") {
    const ent = map.entities.find((e) => e.x === tx && e.y === ty);
    if (ent) {
      selectEntity(ent.id);
      setTool("select");
      return;
    }
    const obj = findObjectCovering(tx, ty);
    if (obj) {
      state.selectedObject = obj.id;
      setLayer("objects");
      setTool("paint");
      return;
    }
    state.selectedGround = map.layers.ground[ty][tx];
    setLayer("ground");
    setTool("paint");
    return;
  }

  if (tool === "select") {
    const ent = map.entities.find((e) => e.x === tx && e.y === ty);
    selectEntity(ent ? ent.id : null);
    return;
  }

  if (tool === "erase") {
    if (layer === "entities") {
      const idx = map.entities.findIndex((e) => e.x === tx && e.y === ty);
      if (idx !== -1) {
        const [removed] = map.entities.splice(idx, 1);
        if (state.selectedEntityId === removed.id) selectEntity(null);
        renderEntityList();
      }
    } else if (layer === "objects") {
      const cover = findObjectCovering(tx, ty);
      if (cover) {
        map.layers.objects[cover.y][cover.x] = "";
        applyAutoCollisionRect(cover.x, cover.y, cover.meta.w, cover.meta.h);
      }
    } else if (layer === "collision") {
      map.layers.collision[ty][tx] = 0;
    } else {
      map.layers.ground[ty][tx] = "grass";
      applyAutoCollisionForCell(tx, ty);
    }
    return;
  }

  // Paint tool
  if (layer === "ground") {
    map.layers.ground[ty][tx] = state.selectedGround;
    applyAutoCollisionForCell(tx, ty);
  } else if (layer === "collision") {
    map.layers.collision[ty][tx] = state.selectedCollision === "block" ? 1 : 0;
  } else if (layer === "objects") {
    const meta = OBJECT_BY_ID[state.selectedObject];
    if (!meta) return;
    // Ensure stamp fits within map bounds
    const ax = Math.min(tx, map.width - meta.w);
    const ay = Math.min(ty, map.height - meta.h);
    if (ax < 0 || ay < 0) return;
    map.layers.objects[ay][ax] = meta.id;
    applyAutoCollisionRect(ax, ay, meta.w, meta.h);
  } else if (layer === "entities") {
    const existing = map.entities.find((e) => e.x === tx && e.y === ty);
    if (existing) {
      selectEntity(existing.id);
      return;
    }
    const type = state.selectedEntityType;
    if (type === "spawn") {
      let sp = map.entities.find((e) => e.type === "spawn");
      if (sp) {
        sp.x = tx;
        sp.y = ty;
      } else {
        sp = { id: "ent-spawn", type: "spawn", x: tx, y: ty, name: "Player Spawn" };
        map.entities.push(sp);
      }
      selectEntity(sp.id);
    } else {
      const id = `ent-${type}-${Date.now().toString(36)}`;
      const ent =
        type === "npc"
          ? {
              id,
              type: "npc",
              x: tx,
              y: ty,
              name: "Town Mechanic",
              sprite: "mechanic",
              facing: "down",
              dialogue: "Nice X Droid! Want to test your build?",
              startsBattle: false,
              enemySquad: "",
            }
          : type === "warp"
          ? {
              id,
              type: "warp",
              x: tx,
              y: ty,
              name: "Door Warp",
              targetMap: "starter-town",
              targetX: 11,
              targetY: 8,
            }
          : {
              id,
              type: "arena",
              x: tx,
              y: ty,
              name: "Arena Encounter",
              enemySquad: "Zeta & Scout-01",
            };
      map.entities.push(ent);
      selectEntity(ent.id);
    }
    renderEntityList();
  }
}

function floodFillAt(startX, startY) {
  const { map, layer } = state;
  if (layer !== "ground" && layer !== "collision") return;

  const grid = layer === "ground" ? map.layers.ground : map.layers.collision;
  const targetVal = grid[startY][startX];
  const fillVal =
    layer === "ground"
      ? state.selectedGround
      : state.selectedCollision === "block"
      ? 1
      : 0;
  if (targetVal === fillVal) return;

  const stack = [[startX, startY]];
  const visited = new Set();
  while (stack.length) {
    const [x, y] = stack.pop();
    const key = `${x},${y}`;
    if (visited.has(key)) continue;
    visited.add(key);
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
    if (grid[y][x] !== targetVal) continue;
    grid[y][x] = fillVal;
    if (layer === "ground") applyAutoCollisionForCell(x, y);
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
}

function rectFill(a, b) {
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (state.layer === "ground") {
        state.map.layers.ground[y][x] = state.selectedGround;
        applyAutoCollisionForCell(x, y);
      } else if (state.layer === "collision") {
        state.map.layers.collision[y][x] = state.selectedCollision === "block" ? 1 : 0;
      }
    }
  }
}

// ============================================================
// PALETTE & INSPECTOR UI
// ============================================================

function makePaletteCanvas(sourceCanvas) {
  const c = document.createElement("canvas");
  c.width = sourceCanvas.naturalWidth || sourceCanvas.width;
  c.height = sourceCanvas.naturalHeight || sourceCanvas.height;
  const cctx = c.getContext("2d");
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(sourceCanvas, 0, 0);
  return c;
}

function renderPalette() {
  el.paletteGrid.innerHTML = "";
  el.btnAutoCol.classList.toggle("hidden", state.layer !== "collision");

  if (state.layer === "ground") {
    el.paletteHeading.textContent = "Ground Tiles (32-Bit GBA)";
    for (const t of GROUND_TILES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-item" + (state.selectedGround === t.id ? " active" : "");
      const thumb = document.createElement("div");
      thumb.className = "palette-thumb";
      const c = makePaletteCanvas(tileset.ground[t.id][0]);
      c.style.width = "36px";
      c.style.height = "36px";
      thumb.appendChild(c);
      btn.appendChild(thumb);
      const lbl = document.createElement("span"); lbl.className = "palette-label"; lbl.textContent = t.name; btn.appendChild(lbl);
      btn.addEventListener("click", () => {
        state.selectedGround = t.id;
        renderPalette();
        updateStatusBar();
      });
      el.paletteGrid.appendChild(btn);
    }
  } else if (state.layer === "objects") {
    el.paletteHeading.textContent = "Objects & Stamps";
    for (const s of OBJECT_STAMPS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-item" + (state.selectedObject === s.id ? " active" : "");
      const thumb = document.createElement("div");
      thumb.className = "palette-thumb";
      const c = makePaletteCanvas(tileset.objects[s.id]);
      const scale = Math.min(44 / c.width, 44 / c.height);
      c.style.width = `${Math.round(c.width * scale)}px`;
      c.style.height = `${Math.round(c.height * scale)}px`;
      thumb.appendChild(c);
      btn.appendChild(thumb);
      const lbl = document.createElement("span"); lbl.className = "palette-label"; lbl.textContent = s.name; const sz = document.createElement("span"); sz.className = "palette-size"; sz.textContent = `${s.w}×${s.h}`; btn.append(lbl, sz);
      btn.addEventListener("click", () => {
        state.selectedObject = s.id;
        renderPalette();
        updateStatusBar();
      });
      el.paletteGrid.appendChild(btn);
    }
  } else if (state.layer === "entities") {
    el.paletteHeading.textContent = "Entities & Triggers";
    for (const ent of ENTITY_PALETTE) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-item" + (state.selectedEntityType === ent.id ? " active" : "");
      const thumb = document.createElement("div");
      thumb.className = "palette-thumb";
      if (ent.id === "spawn") {
        const c = makePaletteCanvas(tileset.hero.down[0]);
        c.style.width = "32px";
        c.style.height = "40px";
        thumb.appendChild(c);
      } else if (ent.id === "npc") {
        const c = makePaletteCanvas(tileset.npcs.mechanic.down);
        c.style.width = "32px";
        c.style.height = "40px";
        thumb.appendChild(c);
      } else if (ent.id === "warp") {
        thumb.innerHTML = '<span style="font-size:20px;color:#38bdf8;font-weight:800;">⇢</span>';
      } else {
        thumb.innerHTML = '<span style="font-size:20px;color:#f5bd2e;font-weight:800;">⚔</span>';
      }
      btn.appendChild(thumb);
      const lbl = document.createElement("span"); lbl.className = "palette-label"; lbl.textContent = ent.name; const sz = document.createElement("span"); sz.className = "palette-size"; sz.textContent = ent.desc; btn.append(lbl, sz);
      btn.addEventListener("click", () => {
        state.selectedEntityType = ent.id;
        renderPalette();
        updateStatusBar();
      });
      el.paletteGrid.appendChild(btn);
    }
  } else if (state.layer === "collision") {
    el.paletteHeading.textContent = "Collision Override";
    for (const col of COLLISION_PALETTE) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-item" + (state.selectedCollision === col.id ? " active" : "");
      const thumb = document.createElement("div");
      thumb.className = "palette-thumb";
      thumb.innerHTML =
        col.id === "block"
          ? '<span style="width:28px;height:28px;background:rgba(239,68,68,0.45);border:2px solid #ef4444;border-radius:4px;display:block;"></span>'
          : '<span style="width:28px;height:28px;background:rgba(52,211,153,0.2);border:2px dashed #34d399;border-radius:4px;display:block;"></span>';
      btn.appendChild(thumb);
      const lbl = document.createElement("span"); lbl.className = "palette-label"; lbl.textContent = col.name; const sz = document.createElement("span"); sz.className = "palette-size"; sz.textContent = col.desc; btn.append(lbl, sz);
      btn.addEventListener("click", () => {
        state.selectedCollision = col.id;
        renderPalette();
        updateStatusBar();
      });
      el.paletteGrid.appendChild(btn);
    }
  }
}

function selectEntity(id) {
  state.selectedEntityId = id;
  renderEntityInspector();
  renderEntityList();
}

function renderEntityInspector() {
  const ent = state.map.entities.find((e) => e.id === state.selectedEntityId);
  el.entityCount.textContent = String(state.map.entities.length);

  if (!ent) {
    el.entityEmpty.classList.remove("hidden");
    el.entityForm.classList.add("hidden");
    return;
  }

  el.entityEmpty.classList.add("hidden");
  el.entityForm.classList.remove("hidden");
  el.entTypeBadge.textContent = ent.type.toUpperCase();
  el.entCoordsBadge.textContent = `(${ent.x}, ${ent.y})`;
  el.entName.value = ent.name || "";

  el.entNpcFields.classList.toggle("hidden", ent.type !== "npc");
  el.entWarpFields.classList.toggle("hidden", ent.type !== "warp");
  el.entArenaFields.classList.toggle("hidden", ent.type !== "arena");
  el.btnDeleteEntity.classList.toggle("hidden", ent.type === "spawn");

  if (ent.type === "npc") {
    el.entSprite.value = ent.sprite || "mechanic";
    el.entFacing.value = ent.facing || "down";
    el.entDialogue.value = ent.dialogue || "";
    el.entBattle.checked = Boolean(ent.startsBattle);
    el.entSquad.value = ent.enemySquad || "";
    el.entSquadWrap.classList.toggle("hidden", !ent.startsBattle);
  } else if (ent.type === "warp") {
    el.entTargetMap.value = ent.targetMap || "";
    el.entTargetX.value = ent.targetX ?? 0;
    el.entTargetY.value = ent.targetY ?? 0;
  } else if (ent.type === "arena") {
    el.entArenaSquad.value = ent.enemySquad || "";
  }
}

function renderEntityList() {
  el.entityList.innerHTML = "";
  el.entityCount.textContent = String(state.map.entities.length);
  for (const ent of state.map.entities) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "entity-row" + (ent.id === state.selectedEntityId ? " active" : "");
    btn.innerHTML = `<span>${ent.name || ent.type}</span><span class="etype">${ent.type} (${ent.x},${ent.y})</span>`;
    btn.addEventListener("click", () => selectEntity(ent.id));
    el.entityList.appendChild(btn);
  }
}

function syncMetaFields() {
  el.metaId.value = state.map.id;
  el.metaName.value = state.map.name;
  el.metaTheme.value = state.map.theme || "town-day";
  el.metaWidth.value = state.map.width;
  el.metaHeight.value = state.map.height;
}

function updateStatusBar() {
  if (state.mode === "play") {
    el.statusCoords.textContent = `Hero: (${state.play.x}, ${state.play.y})`;
    el.statusSelection.textContent = "PLAY TEST · Crosser following";
    return;
  }
  const h = state.hoverTile;
  el.statusCoords.textContent = h ? `Tile: (${h.x}, ${h.y})` : "Tile: —";
  let label = "";
  if (state.layer === "ground") label = GROUND_BY_ID[state.selectedGround]?.name || state.selectedGround;
  else if (state.layer === "objects") label = OBJECT_BY_ID[state.selectedObject]?.name || state.selectedObject;
  else if (state.layer === "entities") label = state.selectedEntityType.toUpperCase();
  else label = state.selectedCollision === "block" ? "Solid Block" : "Walkable Open";
  el.statusSelection.textContent = `Layer: ${state.layer.toUpperCase()} · ${label}`;
}

function syncAllUI() {
  resizeCanvas();
  syncMetaFields();
  renderPalette();
  renderEntityInspector();
  renderEntityList();
  updateHistoryButtons();
  updateStatusBar();
}

// ============================================================
// PLAY-TEST ENGINE
// ============================================================

function isTileBlockedForWalk(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= state.map.width || ty >= state.map.height) return true;
  if (state.map.layers.collision[ty][tx]) return true;
  if (state.map.entities.some((e) => e.type === "npc" && e.x === tx && e.y === ty)) return true;
  return false;
}

function startPlayTest() {
  state.mode = "play";
  el.btnModeEdit.classList.remove("active");
  el.btnModePlay.classList.add("active");
  el.playHud.classList.remove("hidden");
  closeDialogue();
  hideToast();

  // Switch mobile view to canvas automatically
  el.workspace.dataset.mobilePanel = "canvas";
  document.querySelectorAll(".mobile-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.panel === "canvas");
  });

  const sp = state.map.entities.find((e) => e.type === "spawn") || { x: Math.floor(state.map.width / 2), y: Math.floor(state.map.height / 2) };
  const p = state.play;
  p.x = sp.x;
  p.y = sp.y;
  p.fromX = sp.x;
  p.fromY = sp.y;
  p.dir = "down";
  p.moving = false;
  p.heldDirs = [];
  p.lastTriggerKey = "";

  // Place Crosser 1 tile behind Hero on a walkable neighbor
  const candidates = [
    { x: sp.x, y: sp.y + 1 },
    { x: sp.x, y: sp.y - 1 },
    { x: sp.x - 1, y: sp.y },
    { x: sp.x + 1, y: sp.y },
  ];
  const cSpot = candidates.find((c) => !isTileBlockedForWalk(c.x, c.y)) || { x: sp.x, y: sp.y };
  p.crosser = { x: cSpot.x, y: cSpot.y, fromX: cSpot.x, fromY: cSpot.y, dir: "down" };

  updateStatusBar();
}

function stopPlayTest() {
  state.mode = "edit";
  el.btnModeEdit.classList.add("active");
  el.btnModePlay.classList.remove("active");
  el.playHud.classList.add("hidden");
  state.play.heldDirs = [];
  closeDialogue();
  hideToast();
  updateStatusBar();
}

function showToast(msg) {
  el.playToast.textContent = msg;
  el.playToast.classList.remove("hidden");
  if (state.play.toastTimer) clearTimeout(state.play.toastTimer);
  state.play.toastTimer = setTimeout(() => hideToast(), 3200);
}

function hideToast() {
  el.playToast.classList.add("hidden");
}

function openDialogue(npc) {
  state.play.dialogue = npc;
  el.gbaSpeaker.textContent = npc.name || "NPC";
  el.gbaText.textContent = npc.dialogue || "...";
  el.gbaBattleBadge.classList.toggle("hidden", !npc.startsBattle);
  if (npc.startsBattle && npc.enemySquad) {
    el.gbaBattleBadge.textContent = `⚔ ${npc.enemySquad}`;
  } else {
    el.gbaBattleBadge.textContent = "⚔ X DROID BATTLE";
  }

  const pctx = el.gbaPortrait.getContext("2d");
  pctx.imageSmoothingEnabled = false;
  pctx.clearRect(0, 0, el.gbaPortrait.width, el.gbaPortrait.height);
  const portrait = resolveNpcPortrait(npc.sprite);
  pctx.drawImage(portrait, 0, 0, el.gbaPortrait.width, el.gbaPortrait.height);

  el.gbaDialogue.classList.remove("hidden");
}

function closeDialogue() {
  state.play.dialogue = null;
  el.gbaDialogue.classList.add("hidden");
}

function interactInPlayTest() {
  if (state.mode !== "play") return;
  if (state.play.dialogue) {
    closeDialogue();
    return;
  }
  const p = state.play;
  const delta = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[p.dir];
  const fx = p.x + delta[0];
  const fy = p.y + delta[1];
  const npc = state.map.entities.find((e) => e.type === "npc" && e.x === fx && e.y === fy);
  if (npc) {
    const opposite = { up: "down", down: "up", left: "right", right: "left" }[p.dir];
    npc.facing = opposite;
    openDialogue(npc);
  }
}

function tryStep(dir, now) {
  const p = state.play;
  if (p.moving || p.dialogue) return;
  p.dir = dir;
  const delta = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  const nx = p.x + delta[0];
  const ny = p.y + delta[1];
  if (isTileBlockedForWalk(nx, ny)) return;

  // Move Crosser smoothly into Hero's previous tile
  p.crosser.fromX = p.crosser.x;
  p.crosser.fromY = p.crosser.y;
  p.crosser.x = p.x;
  p.crosser.y = p.y;
  const cdx = p.crosser.x - p.crosser.fromX;
  const cdy = p.crosser.y - p.crosser.fromY;
  if (cdx > 0) p.crosser.dir = "right";
  else if (cdx < 0) p.crosser.dir = "left";
  else if (cdy > 0) p.crosser.dir = "down";
  else if (cdy < 0) p.crosser.dir = "up";

  p.fromX = p.x;
  p.fromY = p.y;
  p.x = nx;
  p.y = ny;
  p.moving = true;
  p.moveStart = now;
  p.stepToggle = 1 - p.stepToggle;
  updateStatusBar();
}

function checkTileTriggers() {
  const p = state.play;
  const key = `${p.x},${p.y}`;
  if (key === p.lastTriggerKey) return;
  p.lastTriggerKey = key;

  const warp = state.map.entities.find((e) => e.type === "warp" && e.x === p.x && e.y === p.y);
  if (warp) {
    showToast(`WARP → ${warp.name || warp.targetMap} (${warp.targetMap || "map"} @ ${warp.targetX}, ${warp.targetY})`);
    return;
  }
  const arena = state.map.entities.find((e) => e.type === "arena" && e.x === p.x && e.y === p.y);
  if (arena) {
    showToast(`⚔ BATTLE ARENA → ${arena.name}${arena.enemySquad ? ` [${arena.enemySquad}]` : ""}`);
  }
}

// ============================================================
// RENDER LOOP (60fps crisp pixel art)
// ============================================================

function renderFrame(now) {
  if (now - state.lastAnimTick > 460) {
    state.animFrame = (state.animFrame + 1) % 4;
    state.lastAnimTick = now;
  }

  // Advance Play-Test movement
  let moveT = 1;
  if (state.mode === "play") {
    const p = state.play;
    if (p.moving) {
      moveT = Math.min(1, (now - p.moveStart) / p.moveDuration);
      if (moveT >= 1) {
        p.moving = false;
        checkTileTriggers();
      }
    }
    if (!p.moving && !p.dialogue && p.heldDirs.length > 0) {
      tryStep(p.heldDirs[p.heldDirs.length - 1], now);
      if (p.moving) moveT = 0;
    }
  }

  if (!tileset) { requestAnimationFrame(renderFrame); return; }
  const z = state.zoom;
  const ts = TILE_SIZE * z;
  const { width, height, layers, entities } = state.map;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);

  // 1. GROUND LAYER (seamless 32-bit GBA PNG tiles with deterministic organic grass variation)
  const grassVariants = tileset.ground.grassVariants || tileset.ground.grass;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gId = layers.ground[y][x] || "grass";
      let sprite;
      if (gId === "grass") {
        sprite = grassVariants[(x * 37 + y * 17) % grassVariants.length];
      } else if (gId === "grass_flower") {
        const frames = tileset.ground.grass_flower;
        sprite = frames[(x * 13 + y * 7) % frames.length];
      } else {
        const frames = tileset.ground[gId] || tileset.ground.grass;
        sprite = frames[state.animFrame % frames.length];
      }
      ctx.drawImage(sprite, x * ts, y * ts, ts, ts);
    }
  }

  // 1b. SEAMLESS 32-BIT GBA PNG NEIGHBOR AUTO-TILING (zero code-drawn borders)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      drawGroundAutoTile(ctx, tileset, layers.ground, x, y, width, height, ts);
    }
  }

  // 2. AMBIENT PNG GROUND SHADOWS + OBJECTS & BUILDING STAMPS LAYER
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const objId = layers.objects[y][x];
      if (!objId) continue;
      const meta = OBJECT_BY_ID[objId];
      if (!meta) continue;
      drawObjectGroundShadow(ctx, tileset, objId, x, y, meta, ts, z);
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const objId = layers.objects[y][x];
      if (!objId) continue;
      const sprite = tileset.objects[objId];
      const meta = OBJECT_BY_ID[objId];
      if (!sprite || !meta) continue;
      ctx.drawImage(sprite, x * ts, y * ts, meta.w * ts, meta.h * ts);
    }
  }

  // 3. ENTITIES / ACTORS (depth sorted by y)
  if (state.mode === "play") {
    const p = state.play;
    const heroX = p.moving ? p.fromX + (p.x - p.fromX) * moveT : p.x;
    const heroY = p.moving ? p.fromY + (p.y - p.fromY) * moveT : p.y;
    const crX = p.moving ? p.crosser.fromX + (p.crosser.x - p.crosser.fromX) * moveT : p.crosser.x;
    const crY = p.moving ? p.crosser.fromY + (p.crosser.y - p.crosser.fromY) * moveT : p.crosser.y;

    const actors = [];
    for (const e of entities) {
      if (e.type === "npc") {
        actors.push({
          sortY: e.y,
          draw: () => {
            drawActorGroundShadow(ctx, tileset, e.x, e.y, ts, z);
            const spr = resolveNpcSprite(e.sprite, e.facing || "down");
            ctx.drawImage(spr, e.x * ts - 1 * z, e.y * ts - 7 * z, 18 * z, 23 * z);
          },
        });
      }
    }
    actors.push({
      sortY: crY,
      draw: () => {
        drawActorGroundShadow(ctx, tileset, crX, crY, ts, z);
        const step = p.moving ? p.stepToggle : 0;
        const spr = resolveActiveCompanionSprite(p.crosser.dir, step);
        ctx.drawImage(spr, crX * ts - 1 * z, crY * ts - 7 * z, 18 * z, 23 * z);
      },
    });
    actors.push({
      sortY: heroY,
      draw: () => {
        drawActorGroundShadow(ctx, tileset, heroX, heroY, ts, z);
        const step = p.moving ? p.stepToggle : 0;
        const spr = resolveActiveHeroSprite(p.dir, step);
        ctx.drawImage(spr, heroX * ts - 1 * z, heroY * ts - 7 * z, 18 * z, 23 * z);
      },
    });

    actors.sort((a, b) => a.sortY - b.sortY);
    for (const a of actors) a.draw();
  } else {
    // EDIT MODE ENTITIES
    for (const e of entities) {
      const ex = e.x * ts;
      const ey = e.y * ts;

      if (e.type === "npc") {
        drawActorGroundShadow(ctx, tileset, e.x, e.y, ts, z);
        const spr = resolveNpcSprite(e.sprite, e.facing || "down");
        ctx.drawImage(spr, ex - 1 * z, ey - 7 * z, 18 * z, 23 * z);
      } else if (e.type === "spawn") {
        drawActorGroundShadow(ctx, tileset, e.x, e.y, ts, z);
        ctx.drawImage(resolveActiveHeroSprite("down", 0), ex - 1 * z, ey - 7 * z, 18 * z, 23 * z);
        // Subtle emerald spawn ring
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2;
        ctx.strokeRect(ex + 2, ey + 2, ts - 4, ts - 4);
      } else if (e.type === "warp") {
        ctx.fillStyle = "rgba(56, 189, 248, 0.32)";
        ctx.fillRect(ex + 2, ey + 2, ts - 4, ts - 4);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.strokeRect(ex + 2, ey + 2, ts - 4, ts - 4);
        ctx.fillStyle = "#ffffff";
        ctx.font = `bold ${Math.max(10, 5 * z)}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("W", ex + ts / 2, ey + ts / 2);
      } else if (e.type === "arena") {
        ctx.fillStyle = "rgba(245, 189, 46, 0.34)";
        ctx.fillRect(ex + 2, ey + 2, ts - 4, ts - 4);
        ctx.strokeStyle = "#f5bd2e";
        ctx.lineWidth = 2;
        ctx.strokeRect(ex + 2, ey + 2, ts - 4, ts - 4);
        ctx.fillStyle = "#181410";
        ctx.font = `bold ${Math.max(10, 5 * z)}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("⚔", ex + ts / 2, ey + ts / 2);
      }

      if (e.id === state.selectedEntityId) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.strokeRect(ex + 1, ey + 1, ts - 2, ts - 2);
      }
    }

    // 4. COLLISION OVERLAY (Edit Mode)
    if (state.showCollision || state.layer === "collision") {
      ctx.fillStyle = "rgba(239, 68, 68, 0.32)";
      ctx.strokeStyle = "rgba(248, 113, 113, 0.7)";
      ctx.lineWidth = 1;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (layers.collision[y][x]) {
            ctx.fillRect(x * ts + 1, y * ts + 1, ts - 2, ts - 2);
            ctx.strokeRect(x * ts + 1.5, y * ts + 1.5, ts - 3, ts - 3);
          }
        }
      }
    }

    // 5. TILE GRID OVERLAY
    if (state.showGrid) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < width; x++) {
        ctx.moveTo(x * ts + 0.5, 0);
        ctx.lineTo(x * ts + 0.5, height * ts);
      }
      for (let y = 1; y < height; y++) {
        ctx.moveTo(0, y * ts + 0.5);
        ctx.lineTo(width * ts, y * ts + 0.5);
      }
      ctx.stroke();
    }

    // 6. HOVER & RECT PREVIEW
    if (state.rectStart && state.hoverTile && state.tool === "rect") {
      const x0 = Math.min(state.rectStart.x, state.hoverTile.x);
      const y0 = Math.min(state.rectStart.y, state.hoverTile.y);
      const rw = Math.abs(state.hoverTile.x - state.rectStart.x) + 1;
      const rh = Math.abs(state.hoverTile.y - state.rectStart.y) + 1;
      ctx.fillStyle = "rgba(52, 211, 153, 0.25)";
      ctx.fillRect(x0 * ts, y0 * ts, rw * ts, rh * ts);
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 * ts + 1, y0 * ts + 1, rw * ts - 2, rh * ts - 2);
    } else if (state.hoverTile) {
      const { x, y } = state.hoverTile;
      if (state.layer === "objects" && state.tool === "paint") {
        const meta = OBJECT_BY_ID[state.selectedObject];
        if (meta) {
          const ax = Math.min(x, width - meta.w);
          const ay = Math.min(y, height - meta.h);
          ctx.save();
          ctx.globalAlpha = 0.65;
          ctx.drawImage(tileset.objects[meta.id], ax * ts, ay * ts, meta.w * ts, meta.h * ts);
          ctx.restore();
          ctx.strokeStyle = "#f5bd2e";
          ctx.lineWidth = 2;
          ctx.strokeRect(ax * ts + 1, ay * ts + 1, meta.w * ts - 2, meta.h * ts - 2);
        }
      } else {
        ctx.strokeStyle = state.tool === "erase" ? "#ef4444" : "#34d399";
        ctx.lineWidth = 2;
        ctx.strokeRect(x * ts + 1, y * ts + 1, ts - 2, ts - 2);
      }
    }
  }

  requestAnimationFrame(renderFrame);
}

// ============================================================
// EVENT WIRING
// ============================================================

function setTool(tool) {
  state.tool = tool;
  document.querySelectorAll(".tool-btn").forEach((b) => b.classList.toggle("active", b.dataset.tool === tool));
}

function setLayer(layer) {
  state.layer = layer;
  document.querySelectorAll(".layer-btn").forEach((b) => b.classList.toggle("active", b.dataset.layer === layer));
  renderPalette();
  updateStatusBar();
}

function setupEvents() {
  // Tools & Layers
  document.querySelectorAll(".tool-btn").forEach((b) => {
    b.addEventListener("click", () => setTool(b.dataset.tool));
  });
  document.querySelectorAll(".layer-btn").forEach((b) => {
    b.addEventListener("click", () => setLayer(b.dataset.layer));
  });

  // Mobile tabs
  document.querySelectorAll(".mobile-tab").forEach((b) => {
    b.addEventListener("click", () => {
      el.workspace.dataset.mobilePanel = b.dataset.panel;
      document.querySelectorAll(".mobile-tab").forEach((t) => t.classList.toggle("active", t === b));
    });
  });

  // Mode toggle
  el.btnModeEdit.addEventListener("click", stopPlayTest);
  el.btnModePlay.addEventListener("click", startPlayTest);

  // Undo/Redo
  el.btnUndo.addEventListener("click", undo);
  el.btnRedo.addEventListener("click", redo);

  // Zoom
  document.querySelectorAll(".zoom-btn").forEach((b) => {
    b.addEventListener("click", () => {
      state.zoom = Number(b.dataset.zoom);
      document.querySelectorAll(".zoom-btn").forEach((z) => z.classList.toggle("active", z === b));
      resizeCanvas();
    });
  });

  // Grid & Collision toggles
  el.btnToggleGrid.addEventListener("click", () => {
    state.showGrid = !state.showGrid;
    el.btnToggleGrid.classList.toggle("active", state.showGrid);
  });
  el.btnToggleCol.addEventListener("click", () => {
    state.showCollision = !state.showCollision;
    el.btnToggleCol.classList.toggle("active", state.showCollision);
  });
  el.btnAutoCol.addEventListener("click", () => {
    pushHistory();
    state.map.layers.collision = recomputeAutoCollision(state.map);
    saveAutosave();
  });

  // Presets & New Blank Map
  el.presetSelect.addEventListener("change", () => {
    const val = el.presetSelect.value;
    if (val === "__new__") {
      el.modalNew.classList.remove("hidden");
      el.presetSelect.value = state.map.id === "sunlit-meadow" ? "sunlit-meadow" : "starter-town";
      return;
    }
    if (state.mode === "play") stopPlayTest();
    pushHistory();
    state.map = val === "sunlit-meadow" ? createSunlitMeadowPreset() : createStarterTownPreset();
    state.selectedEntityId = null;
    syncAllUI();
    saveAutosave();
  });

  el.btnConfirmNew.addEventListener("click", () => {
    if (state.mode === "play") stopPlayTest();
    pushHistory();
    state.map = createBlankMap({
      id: el.newId.value,
      name: el.newName.value,
      width: Number(el.newWidth.value),
      height: Number(el.newHeight.value),
      fillTile: el.newFill.value,
    });
    state.selectedEntityId = null;
    el.modalNew.classList.add("hidden");
    syncAllUI();
    saveAutosave();
  });

  // Export / Copy / Import Unified Alpha 1.1 Studio JSON
  el.btnExport.addEventListener("click", () => {
    studioStore.map = state.map;
    const json = JSON.stringify(buildStudioExportJSON(studioStore), null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.map.id || "xdroids-studio"}-v1.1.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  el.btnCopy.addEventListener("click", async () => {
    studioStore.map = state.map;
    const json = JSON.stringify(buildStudioExportJSON(studioStore), null, 2);
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = json;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    const prev = el.btnCopy.textContent;
    el.btnCopy.textContent = "Copied!";
    setTimeout(() => (el.btnCopy.textContent = prev), 1400);
  });

  el.btnImport.addEventListener("click", () => {
    el.importError.classList.add("hidden");
    el.importTextarea.value = "";
    el.importFile.value = "";
    el.modalImport.classList.remove("hidden");
  });

  el.importFile.addEventListener("change", () => {
    const file = el.importFile.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      el.importTextarea.value = String(reader.result || "");
    };
    reader.readAsText(file);
  });

  el.btnConfirmImport.addEventListener("click", () => {
    try {
      const parsed = JSON.parse(el.importTextarea.value);
      const imported = parseStudioImportJSON(parsed, normalizeMapData);
      if (state.mode === "play") stopPlayTest();
      pushHistory();
      state.map = imported.map;
      if (imported.characters) studioStore.characters = imported.characters;
      if (imported.droids) studioStore.droids = imported.droids;
      if (imported.activeHeroId) studioStore.activeHeroId = imported.activeHeroId;
      if (imported.activeCompanionId) studioStore.activeCompanionId = imported.activeCompanionId;
      rebuildStudioAssetCaches();
      charCreatorApi?.refresh();
      droidCreatorApi?.refresh();
      state.selectedEntityId = null;
      el.modalImport.classList.add("hidden");
      syncAllUI();
      saveAutosave();
    } catch (err) {
      el.importError.textContent = `Import failed: ${err.message}`;
      el.importError.classList.remove("hidden");
    }
  });

  // Modal close buttons
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close)?.classList.add("hidden");
    });
  });

  // Metadata edits
  el.metaId.addEventListener("input", () => {
    state.map.id = el.metaId.value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-") || "custom-map";
    saveAutosave();
  });
  el.metaName.addEventListener("input", () => {
    state.map.name = el.metaName.value;
    saveAutosave();
  });
  el.metaTheme.addEventListener("change", () => {
    state.map.theme = el.metaTheme.value;
    saveAutosave();
  });

  el.btnResize.addEventListener("click", () => {
    const nw = Math.max(8, Math.min(48, Number(el.metaWidth.value) || state.map.width));
    const nh = Math.max(8, Math.min(36, Number(el.metaHeight.value) || state.map.height));
    if (nw === state.map.width && nh === state.map.height) return;
    pushHistory();
    const ng = makeGrid(nw, nh, "grass");
    const no = makeGrid(nw, nh, "");
    const nc = makeGrid(nw, nh, 0);
    for (let y = 0; y < Math.min(nh, state.map.height); y++) {
      for (let x = 0; x < Math.min(nw, state.map.width); x++) {
        ng[y][x] = state.map.layers.ground[y][x];
        no[y][x] = state.map.layers.objects[y][x];
        nc[y][x] = state.map.layers.collision[y][x];
      }
    }
    state.map.width = nw;
    state.map.height = nh;
    state.map.layers = { ground: ng, objects: no, collision: nc };
    state.map.entities = state.map.entities.filter((e) => e.x < nw && e.y < nh);
    syncAllUI();
    saveAutosave();
  });

  // Entity Inspector edits
  const updateSelectedEntity = (fn) => {
    const ent = state.map.entities.find((e) => e.id === state.selectedEntityId);
    if (!ent) return;
    fn(ent);
    renderEntityList();
    saveAutosave();
  };

  el.entName.addEventListener("input", () => updateSelectedEntity((e) => (e.name = el.entName.value)));
  el.entSprite.addEventListener("change", () => updateSelectedEntity((e) => (e.sprite = el.entSprite.value)));
  el.entFacing.addEventListener("change", () => updateSelectedEntity((e) => (e.facing = el.entFacing.value)));
  el.entDialogue.addEventListener("input", () => updateSelectedEntity((e) => (e.dialogue = el.entDialogue.value)));
  el.entBattle.addEventListener("change", () => {
    el.entSquadWrap.classList.toggle("hidden", !el.entBattle.checked);
    updateSelectedEntity((e) => (e.startsBattle = el.entBattle.checked));
  });
  el.entSquad.addEventListener("input", () => updateSelectedEntity((e) => (e.enemySquad = el.entSquad.value)));
  el.entTargetMap.addEventListener("input", () => updateSelectedEntity((e) => (e.targetMap = el.entTargetMap.value)));
  el.entTargetX.addEventListener("input", () => updateSelectedEntity((e) => (e.targetX = Number(el.entTargetX.value) || 0)));
  el.entTargetY.addEventListener("input", () => updateSelectedEntity((e) => (e.targetY = Number(el.entTargetY.value) || 0)));
  el.entArenaSquad.addEventListener("input", () => updateSelectedEntity((e) => (e.enemySquad = el.entArenaSquad.value)));

  el.btnDeleteEntity.addEventListener("click", () => {
    const idx = state.map.entities.findIndex((e) => e.id === state.selectedEntityId);
    if (idx === -1 || state.map.entities[idx].type === "spawn") return;
    pushHistory();
    state.map.entities.splice(idx, 1);
    selectEntity(null);
    saveAutosave();
  });

  // Canvas pointer events (Edit Mode)
  el.canvas.addEventListener("pointerdown", (ev) => {
    if (state.mode !== "edit") return;
    const tile = getTileFromEvent(ev);
    if (!tile) return;
    el.canvas.setPointerCapture(ev.pointerId);
    state.isPointerDown = true;
    state.hoverTile = tile;

    if (state.tool === "rect") {
      state.rectStart = tile;
      return;
    }
    if (state.tool === "fill") {
      pushHistory();
      floodFillAt(tile.x, tile.y);
      saveAutosave();
      return;
    }
    if (state.tool === "paint" || state.tool === "erase") {
      pushHistory();
    }
    paintAt(tile.x, tile.y);
    saveAutosave();
  });

  el.canvas.addEventListener("pointermove", (ev) => {
    if (state.mode !== "edit") return;
    const tile = getTileFromEvent(ev);
    state.hoverTile = tile;
    updateStatusBar();
    if (!state.isPointerDown || !tile) return;

    if ((state.tool === "paint" || state.tool === "erase") && (state.layer === "ground" || state.layer === "collision")) {
      paintAt(tile.x, tile.y);
    }
  });

  const endPointer = () => {
    if (state.isPointerDown && state.tool === "rect" && state.rectStart && state.hoverTile) {
      pushHistory();
      rectFill(state.rectStart, state.hoverTile);
      saveAutosave();
    }
    state.isPointerDown = false;
    state.rectStart = null;
  };
  el.canvas.addEventListener("pointerup", endPointer);
  el.canvas.addEventListener("pointercancel", endPointer);
  el.canvas.addEventListener("pointerleave", () => {
    state.hoverTile = null;
    updateStatusBar();
  });

  // Keyboard shortcuts (Editor + Play-Test)
  const keyToDir = {
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
  };

  window.addEventListener("keydown", (ev) => {
    const tag = document.activeElement?.tagName;
    const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

    if (state.mode === "play") {
      if (ev.code === "Escape") {
        if (state.play.dialogue) closeDialogue();
        else stopPlayTest();
        ev.preventDefault();
        return;
      }
      if (ev.code === "Space" || ev.code === "Enter" || ev.code === "KeyE") {
        interactInPlayTest();
        ev.preventDefault();
        return;
      }
      const dir = keyToDir[ev.code];
      if (dir) {
        if (!state.play.heldDirs.includes(dir)) state.play.heldDirs.push(dir);
        ev.preventDefault();
      }
      return;
    }

    if (inInput) return;

    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
      ev.preventDefault();
      if (ev.shiftKey) redo();
      else undo();
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y") {
      ev.preventDefault();
      redo();
      return;
    }

    const toolMap = { b: "paint", r: "rect", g: "fill", i: "pick", e: "erase", v: "select" };
    const t = toolMap[ev.key.toLowerCase()];
    if (t) setTool(t);
  });

  window.addEventListener("keyup", (ev) => {
    const dir = keyToDir[ev.code];
    if (dir) {
      state.play.heldDirs = state.play.heldDirs.filter((d) => d !== dir);
    }
  });

  // Touch D-Pad & A button (Mobile Play-Test)
  document.querySelectorAll(".dpad-btn").forEach((btn) => {
    const dir = btn.dataset.dir;
    const start = (e) => {
      e.preventDefault();
      if (!state.play.heldDirs.includes(dir)) state.play.heldDirs.push(dir);
    };
    const stop = (e) => {
      e.preventDefault();
      state.play.heldDirs = state.play.heldDirs.filter((d) => d !== dir);
    };
    btn.addEventListener("pointerdown", start);
    btn.addEventListener("pointerup", stop);
    btn.addEventListener("pointerleave", stop);
    btn.addEventListener("pointercancel", stop);
  });

  el.btnTouchA.addEventListener("click", interactInPlayTest);
  el.gbaDialogue.addEventListener("click", closeDialogue);
}

// ============================================================
// BOOTSTRAP
// ============================================================

function switchStudioTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".studio-tab").forEach((b) => {
    const active = b.dataset.studioTab === tabName;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.getElementById("tab-map")?.classList.toggle("hidden", tabName !== "map");
  document.getElementById("tab-character")?.classList.toggle("hidden", tabName !== "character");
  document.getElementById("tab-droid")?.classList.toggle("hidden", tabName !== "droid");
  if (tabName === "character") charCreatorApi?.refresh();
  if (tabName === "droid") droidCreatorApi?.refresh();
}

function placeCustomCharacterOnMap(ch) {
  switchStudioTab("map");
  if (state.mode === "play") stopPlayTest();
  let tx = 12, ty = 8;
  const candidates = [[12, 8], [10, 8], [12, 7], [10, 7], [11, 9], [9, 8], [13, 8]];
  for (const [cx, cy] of candidates) {
    if (!state.map.layers.collision[cy]?.[cx] && !state.map.entities.some((e) => e.x === cx && e.y === cy)) {
      tx = cx; ty = cy; break;
    }
  }
  pushHistory();
  const ent = {
    id: "ent-custom-" + Date.now().toString(36),
    type: "npc",
    x: tx,
    y: ty,
    name: ch.name,
    sprite: "custom:" + ch.id,
    facing: "down",
    dialogue: ch.dialogue || "Ready for an X Droid match!",
    startsBattle: ch.role === "Rival",
    enemySquad: ch.role === "Rival" ? (studioStore.droids[0]?.name || "Crosser") : "",
  };
  state.map.entities.push(ent);
  selectEntity(ent.id);
  renderEntityList();
  saveAutosave();
}

async function boot() {
  state.map = loadInitialMap();
  studioStore.map = state.map;
  const defaultKai = state.map.entities.find((e) => e.id === "ent-kai");
  if (defaultKai) state.selectedEntityId = defaultKai.id;

  [tileset] = await Promise.all([loadTileset(), loadCharacterAssets(), loadDroidAssets()]);
  rebuildStudioAssetCaches();

  document.querySelectorAll(".studio-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchStudioTab(btn.dataset.studioTab));
  });

  el.playHeroSelect?.addEventListener("change", () => {
    studioStore.activeHeroId = el.playHeroSelect.value;
    saveAutosave();
    charCreatorApi?.refresh();
  });
  el.playCompanionSelect?.addEventListener("change", () => {
    studioStore.activeCompanionId = el.playCompanionSelect.value;
    saveAutosave();
    droidCreatorApi?.refresh();
  });

  el.entSquadAdd?.addEventListener("click", () => {
    const picked = el.entSquadPicker?.value;
    if (!picked) return;
    const cur = el.entSquad.value.trim();
    el.entSquad.value = cur ? cur + ", " + picked : picked;
    el.entSquad.dispatchEvent(new Event("input"));
  });

  charCreatorApi = initCharacterCreator({
    getStore: () => studioStore,
    onStudioChange: () => {
      rebuildStudioAssetCaches();
      saveAutosave();
    },
    onUseAsHero: (charId) => {
      studioStore.activeHeroId = charId;
      populateStudioSelectors();
      saveAutosave();
    },
    onPlaceOnMap: (ch) => placeCustomCharacterOnMap(ch),
    getGrassTile: () => tileset?.ground?.grass?.[0] || null,
  });

  droidCreatorApi = initDroidCreator({
    getStore: () => studioStore,
    onStudioChange: () => {
      rebuildStudioAssetCaches();
      saveAutosave();
    },
    onUseAsCompanion: (droidId) => {
      studioStore.activeCompanionId = droidId;
      populateStudioSelectors();
      saveAutosave();
    },
  });

  setupEvents();
  el.btnToggleGrid.classList.toggle("active", state.showGrid);
  syncAllUI();
  requestAnimationFrame(renderFrame);

  window.xdroidsStudio = {
    ready: true,
    state,
    studioStore,
    tileset,
    switchTab: switchStudioTab,
    startPlayTest,
    stopPlayTest,
    interactInPlayTest,
    tryStep: (dir) => tryStep(dir, performance.now()),
    openDialogue,
    closeDialogue,
    setDroidBroken: (slot, val) => droidCreatorApi?.setBroken(slot, val),
  };
  window.xdroidsBuilder = window.xdroidsStudio;
}

boot().catch((err) => console.error("X Droids Map-Builder failed to boot:", err));
