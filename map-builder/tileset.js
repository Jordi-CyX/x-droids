// X Droids — Real 32-Bit GBA Pixel-Art PNG Tileset & Sprite Loader
// 100% original X Droids assets, preloaded from ./assets/ with crisp pixel-art rendering.

export const TILE_SIZE = 16;

export const GROUND_TILES = [
  { id: "grass", name: "Sunlit Grass", solid: false, category: "ground" },
  { id: "grass_tuft", name: "Textured Grass", solid: false, category: "ground" },
  { id: "grass_flower", name: "Flower Grass", solid: false, category: "ground" },
  { id: "cobble", name: "Cobble Plaza", solid: false, category: "ground" },
  { id: "cobble_curb", name: "Plaza Curb", solid: false, category: "ground" },
  { id: "sandstone", name: "Sandstone Path", solid: false, category: "ground" },
  { id: "arena_sand", name: "Arena Sand", solid: false, category: "ground" },
  { id: "water", name: "Water Pond", solid: true, animated: true, category: "ground" },
];

export const GROUND_BY_ID = Object.fromEntries(GROUND_TILES.map((t) => [t.id, t]));

export const OBJECT_STAMPS = [
  { id: "bush", name: "Hedge Bush", w: 1, h: 1, solidMask: [[1]] },
  { id: "brick_wall", name: "Garden Wall", w: 1, h: 1, solidMask: [[1]] },
  { id: "fence", name: "Wood Fence", w: 1, h: 1, solidMask: [[1]] },
  { id: "bench", name: "Park Bench", w: 2, h: 1, solidMask: [[1, 1]] },
  { id: "lamp", name: "Streetlamp", w: 1, h: 2, solidMask: [[0], [1]] },
  { id: "sign", name: "Signpost", w: 1, h: 1, solidMask: [[1]] },
  { id: "tree", name: "GBA Tree", w: 2, h: 2, solidMask: [[1, 1], [1, 1]] },
  { id: "fountain", name: "Plaza Fountain", w: 2, h: 2, solidMask: [[1, 1], [1, 1]] },
  {
    id: "arena_arch",
    name: "Arena Archway",
    w: 3,
    h: 2,
    solidMask: [
      [1, 0, 1],
      [1, 0, 1],
    ],
  },
  {
    id: "lab_building",
    name: "LAB Building",
    w: 4,
    h: 3,
    solidMask: [
      [1, 1, 1, 1],
      [1, 1, 1, 1],
      [1, 0, 1, 1],
    ],
  },
  {
    id: "town_house",
    name: "Terracotta House",
    w: 4,
    h: 3,
    solidMask: [
      [1, 1, 1, 1],
      [1, 1, 1, 1],
      [1, 1, 0, 1],
    ],
  },
];

export const OBJECT_BY_ID = Object.fromEntries(OBJECT_STAMPS.map((s) => [s.id, s]));

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load asset: ${src}`));
    img.src = src;
  });
}

function makeSpriteVariant(img, { flipX = false, bobY = 0 } = {}) {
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

export async function loadTileset() {
  const manifest = [];
  const add = (key, path) => manifest.push([key, path]);

  // Ground tiles & organic grass variants
  add("g:grass", "./assets/tiles/grass.png");
  add("g:grass_v2", "./assets/tiles/grass_v2.png");
  add("g:grass_tuft", "./assets/tiles/grass_tuft.png");
  add("g:grass_flower", "./assets/tiles/grass_flower.png");
  add("g:grass_flower_pink", "./assets/tiles/grass_flower_pink.png");
  add("g:cobble", "./assets/tiles/cobble.png");
  add("g:cobble_curb", "./assets/tiles/cobble_curb.png");
  add("g:sandstone", "./assets/tiles/sandstone.png");
  add("g:arena_sand", "./assets/tiles/arena_sand.png");
  add("g:water_1", "./assets/tiles/water_1.png");
  add("g:water_2", "./assets/tiles/water_2.png");

  // Real 32-bit GBA PNG auto-tile edge, corner & shadow overlays
  for (const ek of EDGE_KEYS) {
    add(`e:${ek}`, `./assets/tiles/edges/${ek}.png`);
  }

  // Objects & multi-tile buildings
  for (const s of OBJECT_STAMPS) {
    add(`o:${s.id}`, `./assets/objects/${s.id}.png`);
  }

  // Hero & Crosser
  add("s:hero", "./assets/sprites/hero.png");
  add("s:crosser", "./assets/sprites/crosser.png");

  // NPCs & Portraits
  const npcStyles = ["mechanic", "researcher", "rival", "townsfolk"];
  for (const style of npcStyles) {
    add(`n:${style}`, `./assets/sprites/npc_${style}.png`);
    add(`p:${style}`, `./assets/portraits/portrait_${style}.png`);
  }

  const loadedEntries = await Promise.all(
    manifest.map(async ([key, path]) => [key, await loadImage(path)])
  );
  const byKey = Object.fromEntries(loadedEntries);

  const ground = {
    grass: [byKey["g:grass"]],
    grassVariants: [
      byKey["g:grass"],
      byKey["g:grass"],
      byKey["g:grass"],
      byKey["g:grass_v2"],
      byKey["g:grass_v2"],
      byKey["g:grass_v2"],
      byKey["g:grass_tuft"],
      byKey["g:grass_flower"],
      byKey["g:grass_flower_pink"],
    ],
    grass_tuft: [byKey["g:grass_tuft"]],
    grass_flower: [byKey["g:grass_flower"], byKey["g:grass_flower_pink"]],
    cobble: [byKey["g:cobble"]],
    cobble_curb: [byKey["g:cobble_curb"]],
    sandstone: [byKey["g:sandstone"]],
    arena_sand: [byKey["g:arena_sand"]],
    water: [byKey["g:water_1"], byKey["g:water_2"]],
  };

  const edges = {};
  for (const ek of EDGE_KEYS) {
    edges[ek] = byKey[`e:${ek}`];
  }

  const objects = {};
  for (const s of OBJECT_STAMPS) {
    objects[s.id] = byKey[`o:${s.id}`];
  }

  const heroImg = byKey["s:hero"];
  const crosserImg = byKey["s:crosser"];
  const dirs = ["down", "up", "left", "right"];
  const hero = {};
  const crosser = {};
  for (const d of dirs) {
    const flipHero = d === "left";
    const flipCrosser = d === "left";
    hero[d] = [
      makeSpriteVariant(heroImg, { flipX: flipHero, bobY: 0 }),
      makeSpriteVariant(heroImg, { flipX: flipHero, bobY: -2 }),
    ];
    crosser[d] = [
      makeSpriteVariant(crosserImg, { flipX: flipCrosser, bobY: 0 }),
      makeSpriteVariant(crosserImg, { flipX: flipCrosser, bobY: -2 }),
    ];
  }

  const npcs = {};
  const portraits = {};
  for (const style of npcStyles) {
    const nImg = byKey[`n:${style}`];
    npcs[style] = {
      down: makeSpriteVariant(nImg, { flipX: false }),
      up: makeSpriteVariant(nImg, { flipX: false }),
      right: makeSpriteVariant(nImg, { flipX: false }),
      left: makeSpriteVariant(nImg, { flipX: true }),
    };
    portraits[style] = byKey[`p:${style}`];
  }

  return { ground, edges, objects, hero, crosser, npcs, portraits };
}
