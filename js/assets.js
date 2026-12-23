// X Droids Alpha 1.2 — 100% Real 32-Bit GBA Pixel-Art PNG Asset Loader
// Loads verified map-builder PNGs + indoor/battle/Maya PNGs + true 8-dir walk & NPC idle PNG sheets.

export const TILE_SIZE = 16;

export const DIR8_ORDER = ["s", "se", "e", "ne", "n", "nw", "w", "sw"];

export const GROUND_TILES = [
  { id: "grass", name: "Sunlit Grass", solid: false },
  { id: "grass_tuft", name: "Textured Grass", solid: false },
  { id: "grass_flower", name: "Flower Grass", solid: false },
  { id: "cobble", name: "Cobble Plaza", solid: false },
  { id: "cobble_curb", name: "Plaza Curb", solid: false },
  { id: "sandstone", name: "Sandstone Path", solid: false },
  { id: "arena_sand", name: "Arena Sand", solid: false },
  { id: "water", name: "Water Pond", solid: true, animated: true },
];

export const GROUND_BY_ID = Object.fromEntries(GROUND_TILES.map((t) => [t.id, t]));

export const OBJECT_STAMPS = [
  { id: "bush", w: 1, h: 1, solidMask: [[1]] },
  { id: "brick_wall", w: 1, h: 1, solidMask: [[1]] },
  { id: "fence", w: 1, h: 1, solidMask: [[1]] },
  { id: "bench", w: 2, h: 1, solidMask: [[1, 1]] },
  { id: "lamp", w: 1, h: 2, solidMask: [[0], [1]] },
  { id: "sign", w: 1, h: 1, solidMask: [[1]] },
  { id: "tree", w: 2, h: 2, solidMask: [[1, 1], [1, 1]] },
  { id: "fountain", w: 2, h: 2, solidMask: [[1, 1], [1, 1]] },
  { id: "arena_arch", w: 3, h: 2, solidMask: [[1, 0, 1], [1, 0, 1]] },
  { id: "lab_building", w: 4, h: 3, solidMask: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 0, 1, 1]] },
  { id: "town_house", w: 4, h: 3, solidMask: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 0, 1]] },
];

export const OBJECT_BY_ID = Object.fromEntries(OBJECT_STAMPS.map((s) => [s.id, s]));

const EDGE_KEYS = [
  "cobble_n", "cobble_s", "cobble_e", "cobble_w",
  "cobble_outer_nw", "cobble_outer_ne", "cobble_outer_sw", "cobble_outer_se",
  "cobble_inner_nw", "cobble_inner_ne", "cobble_inner_sw", "cobble_inner_se",
  "sand_n", "sand_s", "sand_e", "sand_w",
  "sand_outer_nw", "sand_outer_ne", "sand_outer_sw", "sand_outer_se",
  "sand_inner_nw", "sand_inner_ne", "sand_inner_sw", "sand_inner_se",
  "water_n", "water_s", "water_e", "water_w",
  "water_outer_nw", "water_outer_ne", "water_outer_sw", "water_outer_se",
  "water_inner_nw", "water_inner_ne", "water_inner_sw", "water_inner_se",
  "shadow_rect", "shadow_ellipse",
];

export const DROID_ARCHETYPE_IDS = [
  "crosser", "zeta", "grave", "aries", "valkyr", "pincer", "flare", "pulse_aid"
];

const CHAR_STYLES = ["cap", "spiky", "goggles", "headband", "bob", "hood"];

const NPC_IDLE_MAP = {
  maya: "npc_maya_idle.png",
  spiky: "npc_kai_idle.png",
  headband: "npc_headband_idle.png",
  bob: "npc_bob_idle.png",
  goggles: "npc_goggles_idle.png",
  hood: "npc_hood_idle.png",
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load PNG: ${src}`));
    img.src = src;
  });
}

function sliceCell(img, sx, sy, sw, sh) {
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}

function slice8DirSheet(img, cw = 32, ch = 40) {
  const anim8 = {};
  DIR8_ORDER.forEach((dir, rowIdx) => {
    const f0 = sliceCell(img, 0, rowIdx * ch, cw, ch);
    const f1 = sliceCell(img, cw, rowIdx * ch, cw, ch);
    const w1 = sliceCell(img, cw * 2, rowIdx * ch, cw, ch);
    const w2 = sliceCell(img, cw * 3, rowIdx * ch, cw, ch);
    anim8[dir] = {
      idle: [f0, f1],
      walk: [f0, w1, f0, w2],
    };
  });
  // Cardinal aliases for backwards-compatibility
  anim8.down = anim8.s;
  anim8.up = anim8.n;
  anim8.left = anim8.w;
  anim8.right = anim8.e;
  return anim8;
}

function sliceIdleSheet(img, count = 3, cw = 32, ch = 40) {
  const frames = [];
  for (let i = 0; i < count; i++) {
    frames.push(sliceCell(img, i * cw, 0, cw, ch));
  }
  return frames;
}

function makeSpriteFlip(img, flipX = false, bobY = 0) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (flipX) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, 0, bobY, w, h);
  ctx.restore();
  return c;
}

function makeFallbackAnim8(baseImg) {
  const r0 = makeSpriteFlip(baseImg, false, 0);
  const r1 = makeSpriteFlip(baseImg, false, -1);
  const r2 = makeSpriteFlip(baseImg, false, -2);
  const l0 = makeSpriteFlip(baseImg, true, 0);
  const l1 = makeSpriteFlip(baseImg, true, -1);
  const l2 = makeSpriteFlip(baseImg, true, -2);
  const rightSet = { idle: [r0, r1], walk: [r0, r2, r0, r1] };
  const leftSet = { idle: [l0, l1], walk: [l0, l2, l0, l1] };
  return {
    s: rightSet, se: rightSet, e: rightSet, ne: rightSet,
    n: rightSet, nw: leftSet, w: leftSet, sw: leftSet,
    down: rightSet, up: rightSet, left: leftSet, right: rightSet,
  };
}

export async function loadAllAssets() {
  const manifest = [];
  const add = (key, path) => manifest.push([key, path]);

  const MB = "map-builder/assets";
  const GM = "assets/game";
  const AN = "assets/game/anim";

  // Ground tiles
  for (const t of ["grass", "grass_v2", "grass_tuft", "grass_flower", "grass_flower_pink", "cobble", "cobble_curb", "sandstone", "arena_sand", "water_1", "water_2"]) {
    add(`g:${t}`, `${MB}/tiles/${t}.png`);
  }

  // 38 PNG organic edges & shadows
  for (const ek of EDGE_KEYS) {
    add(`e:${ek}`, `${MB}/tiles/edges/${ek}.png`);
  }

  // 11 Objects & Buildings
  for (const o of OBJECT_STAMPS) {
    add(`o:${o.id}`, `${MB}/objects/${o.id}.png`);
  }

  // Characters (6 styles from Character Creator + Maya)
  for (const st of CHAR_STYLES) {
    add(`cp:${st}`, `${MB}/characters/portrait_${st}.png`);
    add(`cs:${st}`, `${MB}/characters/sprite_${st}.png`);
  }
  add("cp:maya", `${GM}/portrait_maya.png`);
  add("cs:maya", `${GM}/sprite_maya.png`);

  // True 8-directional walk & idle PNG sheets
  add("anim:hero", `${AN}/hero_sheet.png`);
  add("anim:droid_crosser", `${AN}/droid_crosser_sheet.png`);
  add("anim:droid_zeta", `${AN}/droid_zeta_sheet.png`);
  add("anim:droid_grave", `${AN}/droid_grave_sheet.png`);

  // NPC 3-frame breathing/blink idle PNG sheets
  for (const [key, fname] of Object.entries(NPC_IDLE_MAP)) {
    add(`idle:${key}`, `${AN}/${fname}`);
  }

  // Backgrounds (Battle meadow + 3 Indoor GBA maps)
  add("bg:battle_meadow", `${GM}/battle_meadow_bg.png`);
  add("bg:field_2d_track", `${GM}/field_2d_track.png`);
  add("bg:bedroom", `${GM}/bedroom_bg.png`);
  add("bg:lab", `${GM}/lab_bg.png`);
  add("bg:colosseum", `${GM}/colosseum_bg.png`);
  add("bg:town", `${GM}/town_bg.png`);
  add("emblem:ai_core", `${GM}/ai_core_emblem.png`);
  add("ui:logo", "assets/ui/logo.png");
  add("ui:title_screen", "assets/ui/title-screen.png");

  // 8 Modular X Droid Archetypes (full, field, core, hd, la, ra, lg)
  for (const id of DROID_ARCHETYPE_IDS) {
    for (const slot of ["full", "field", "core", "hd", "la", "ra", "lg"]) {
      add(`d:${id}:${slot}`, `${MB}/droids/${id}/${slot}.png`);
    }
  }
  // Bare inner exoskeleton PNGs for broken limbs
  for (const slot of ["full", "core", "hd", "la", "ra", "lg"]) {
    add(`d:exo:${slot}`, `${MB}/droids/exo/${slot}.png`);
  }

  // True 2D Side-View Profile 4-Frame Run Spritesheets (ALL 8 Droids)
  for (const id of DROID_ARCHETYPE_IDS) {
    add(`run2d:${id}`, `${GM}/run_2d/${id}_run.png`);
  }

  // 32-Bit GBA Pixel-Art Battle FX Spritesheets
  const FX = "assets/game/fx";
  add("fx:muzzle_flash", `${FX}/muzzle_flash.png`);
  add("fx:proj_bolt", `${FX}/proj_bolt.png`);
  add("fx:proj_missile", `${FX}/proj_missile.png`);
  add("fx:proj_beam", `${FX}/proj_beam.png`);
  add("fx:slash_arc", `${FX}/slash_arc.png`);
  add("fx:impact_boom", `${FX}/impact_boom.png`);
  add("fx:hit_sparks", `${FX}/hit_sparks.png`);
  add("fx:dust_puff", `${FX}/dust_puff.png`);
  add("fx:repair_pulse", `${FX}/repair_pulse.png`);

  // 32-Bit GBA Pixel-Art Cutscene Part HP Icons
  const UI_ICONS = "assets/game/ui";
  add("uiicon:hd", `${UI_ICONS}/icon_head.png`);
  add("uiicon:ra", `${UI_ICONS}/icon_rarm.png`);
  add("uiicon:la", `${UI_ICONS}/icon_larm.png`);
  add("uiicon:lg", `${UI_ICONS}/icon_legs.png`);

  const entries = await Promise.all(
    manifest.map(async ([k, p]) => [k, await loadImage(p)])
  );
  const raw = Object.fromEntries(entries);

  const ground = {
    grass: [raw["g:grass"]],
    grassVariants: [
      raw["g:grass"], raw["g:grass"], raw["g:grass"],
      raw["g:grass_v2"], raw["g:grass_v2"], raw["g:grass_v2"],
      raw["g:grass_tuft"], raw["g:grass_flower"], raw["g:grass_flower_pink"],
    ],
    grass_tuft: [raw["g:grass_tuft"]],
    grass_flower: [raw["g:grass_flower"], raw["g:grass_flower_pink"]],
    cobble: [raw["g:cobble"]],
    cobble_curb: [raw["g:cobble_curb"]],
    sandstone: [raw["g:sandstone"]],
    arena_sand: [raw["g:arena_sand"]],
    water: [raw["g:water_1"], raw["g:water_2"]],
  };

  const edges = {};
  for (const ek of EDGE_KEYS) edges[ek] = raw[`e:${ek}`];

  const objects = {};
  for (const o of OBJECT_STAMPS) objects[o.id] = raw[`o:${o.id}`];

  const portraits = {};
  const sprites = {};
  for (const st of [...CHAR_STYLES, "maya"]) {
    portraits[st] = raw[`cp:${st}`];
    const base = raw[`cs:${st}`];
    sprites[st] = {
      down: [makeSpriteFlip(base, false, 0), makeSpriteFlip(base, false, -2)],
      up: [makeSpriteFlip(base, false, 0), makeSpriteFlip(base, false, -2)],
      right: [makeSpriteFlip(base, false, 0), makeSpriteFlip(base, false, -2)],
      left: [makeSpriteFlip(base, true, 0), makeSpriteFlip(base, true, -2)],
      idleFrames: raw[`idle:${st}`] ? sliceIdleSheet(raw[`idle:${st}`], 3, 32, 40) : [base, base, base],
      raw: base,
    };
  }
  // Wire true 8-dir walk & idle sheet onto Hero ("cap")
  sprites.cap.anim8 = slice8DirSheet(raw["anim:hero"], 32, 40);

  const droids = { exo: {} };
  for (const slot of ["full", "core", "hd", "la", "ra", "lg"]) {
    droids.exo[slot] = raw[`d:exo:${slot}`];
  }
  for (const id of DROID_ARCHETYPE_IDS) {
    droids[id] = {};
    for (const slot of ["full", "field", "core", "hd", "la", "ra", "lg"]) {
      droids[id][slot] = raw[`d:${id}:${slot}`];
    }
    const f = droids[id].field;
    droids[id].fieldFrames = {
      right: [makeSpriteFlip(f, false, 0), makeSpriteFlip(f, false, -2)],
      left: [makeSpriteFlip(f, true, 0), makeSpriteFlip(f, true, -2)],
      down: [makeSpriteFlip(f, false, 0), makeSpriteFlip(f, false, -2)],
      up: [makeSpriteFlip(f, false, 0), makeSpriteFlip(f, false, -2)],
    };
    const sheetKey = `anim:droid_${id}`;
    droids[id].anim8 = raw[sheetKey] ? slice8DirSheet(raw[sheetKey], 32, 40) : makeFallbackAnim8(f);
  }

  const backgrounds = {
    battle_meadow: raw["bg:battle_meadow"],
      field_2d_track: raw["bg:field_2d_track"],
    bedroom: raw["bg:bedroom"],
    lab: raw["bg:lab"],
    colosseum: raw["bg:colosseum"],
    town: raw["bg:town"],
  };

  const fx = {
    muzzleFlash: sliceIdleSheet(raw["fx:muzzle_flash"], 3, 48, 48),
    projBolt: raw["fx:proj_bolt"],
    projMissile: raw["fx:proj_missile"],
    projBeam: raw["fx:proj_beam"],
    slashArc: sliceIdleSheet(raw["fx:slash_arc"], 3, 64, 64),
    impactBoom: sliceIdleSheet(raw["fx:impact_boom"], 5, 64, 64),
    hitSparks: sliceIdleSheet(raw["fx:hit_sparks"], 3, 48, 48),
    dustPuff: sliceIdleSheet(raw["fx:dust_puff"], 3, 32, 32),
    repairPulse: sliceIdleSheet(raw["fx:repair_pulse"], 3, 64, 64),
  };

  const run2d = {};
  for (const id of DROID_ARCHETYPE_IDS) {
    const sheet = raw[`run2d:${id}`];
    const fw = Math.round((sheet.naturalWidth || sheet.width) / 4);
    const fh = sheet.naturalHeight || sheet.height;
    run2d[id] = sliceIdleSheet(sheet, 4, fw, fh);
  }

  const emblems = { aiCore: raw["emblem:ai_core"] };
  const ui = { logo: raw["ui:logo"], titleScreen: raw["ui:title_screen"] };
  const uiIcons = {
    hd: raw["uiicon:hd"],
    ra: raw["uiicon:ra"],
    la: raw["uiicon:la"],
    lg: raw["uiicon:lg"],
  };
  return { ground, edges, objects, portraits, sprites, droids, backgrounds, emblems, ui, uiIcons, fx, run2d };
}

// Cache composited 128x128 modular droid PNGs for crisp 60fps battle & deck rendering
const compositeCache = new Map();

export function getCompositeDroidCanvas(assets, parts, broken = {}) {
  const hd = parts.hd || "crosser";
  const la = parts.la || "crosser";
  const ra = parts.ra || "crosser";
  const lg = parts.lg || "crosser";
  const key = `${hd}:${la}:${ra}:${lg}:${broken.hd ? 1 : 0}${broken.la ? 1 : 0}${broken.ra ? 1 : 0}${broken.lg ? 1 : 0}`;
  if (compositeCache.has(key)) return compositeCache.get(key);

  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const drawSlot = (arch, slot, isBroken) => {
    const img = isBroken ? assets.droids.exo[slot] : assets.droids[arch]?.[slot];
    if (img) ctx.drawImage(img, 0, 0, 128, 128);
  };

  // Layer order: legs -> core -> right arm -> left arm -> head
  drawSlot(lg, "lg", broken.lg);
  drawSlot(hd, "core", false);
  drawSlot(ra, "ra", broken.ra);
  drawSlot(la, "la", broken.la);
  drawSlot(hd, "hd", broken.hd);

  compositeCache.set(key, c);
  return c;
}
