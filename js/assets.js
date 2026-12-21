// X Droids Alpha 1.1 — 100% Real 32-Bit GBA Pixel-Art PNG Asset Loader
// Reuses all verified PNGs from map-builder/assets/ + new indoor/battle/Maya PNGs in assets/game/.

export const TILE_SIZE = 16;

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

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load PNG: ${src}`));
    img.src = src;
  });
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

export async function loadAllAssets() {
  const manifest = [];
  const add = (key, path) => manifest.push([key, path]);

  const MB = "map-builder/assets";
  const GM = "assets/game";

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

  // Backgrounds (Battle meadow + 3 Indoor GBA maps)
  add("bg:battle_meadow", `${GM}/battle_meadow_bg.png`);
  add("bg:bedroom", `${GM}/bedroom_bg.png`);
  add("bg:lab", `${GM}/lab_bg.png`);
  add("bg:colosseum", `${GM}/colosseum_bg.png`);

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
      raw: base,
    };
  }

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
  }

  const backgrounds = {
    battle_meadow: raw["bg:battle_meadow"],
    bedroom: raw["bg:bedroom"],
    lab: raw["bg:lab"],
    colosseum: raw["bg:colosseum"],
  };

  return { ground, edges, objects, portraits, sprites, droids, backgrounds };
}

// Cache composited 128x128 modular droid PNGs for crisp 60fps battle & bay rendering
const compositeCache = new Map();

export function getCompositeDroidCanvas(assets, parts, broken = {}) {
  const hd = parts.hd || "crosser";
  const la = parts.la || "crosser";
  const ra = parts.ra || "crosser";
  const lg = parts.lg || "crosser";
  const bKey = `${broken.hd ? 1 : 0}${broken.la ? 1 : 0}${broken.ra ? 1 : 0}${broken.lg ? 1 : 0}`;
  const key = `${hd}|${la}|${ra}|${lg}|${bKey}`;
  if (compositeCache.has(key)) return compositeCache.get(key);

  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const anyBroken = Boolean(broken.hd || broken.la || broken.ra || broken.lg);
  const allSame = hd === la && hd === ra && hd === lg;

  if (allSame && !anyBroken && assets.droids[hd]?.full) {
    ctx.drawImage(assets.droids[hd].full, 0, 0, 128, 128);
  } else {
    const lgImg = broken.lg ? assets.droids.exo.lg : assets.droids[lg]?.lg;
    const coreId = (broken.hd && broken.lg) ? "exo" : (broken.hd ? lg : hd);
    const coreImg = assets.droids[coreId]?.core;
    const raImg = broken.ra ? assets.droids.exo.ra : assets.droids[ra]?.ra;
    const laImg = broken.la ? assets.droids.exo.la : assets.droids[la]?.la;
    const hdImg = broken.hd ? assets.droids.exo.hd : assets.droids[hd]?.hd;

    if (lgImg) ctx.drawImage(lgImg, 0, 0, 128, 128);
    if (coreImg) ctx.drawImage(coreImg, 0, 0, 128, 128);
    if (raImg) ctx.drawImage(raImg, 0, 0, 128, 128);
    if (laImg) ctx.drawImage(laImg, 0, 0, 128, 128);
    if (hdImg) ctx.drawImage(hdImg, 0, 0, 128, 128);
  }

  compositeCache.set(key, c);
  return c;
}
