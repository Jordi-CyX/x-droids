// X Droids — Alpha 1.1 Map Schema & Built-In Presets
import { GROUND_BY_ID, OBJECT_BY_ID } from "./tileset.js";

export const SCHEMA_VERSION = "1.1";

export function makeGrid(w, h, fillValue) {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fillValue));
}

export function recomputeAutoCollision(map) {
  const { width, height, layers } = map;
  const col = makeGrid(width, height, 0);

  // 1. Ground solids (e.g., water)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const g = GROUND_BY_ID[layers.ground[y]?.[x]];
      if (g && g.solid) col[y][x] = 1;
    }
  }

  // 2. Object & multi-tile stamp solids
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const objId = layers.objects[y]?.[x];
      if (!objId) continue;
      const meta = OBJECT_BY_ID[objId];
      if (!meta) continue;
      for (let dy = 0; dy < meta.h; dy++) {
        for (let dx = 0; dx < meta.w; dx++) {
          const tx = x + dx;
          const ty = y + dy;
          if (tx < width && ty < height && meta.solidMask?.[dy]?.[dx]) {
            col[ty][tx] = 1;
          }
        }
      }
    }
  }

  return col;
}

export function createBlankMap({
  id = "custom-map",
  name = "New X Droids Map",
  theme = "town-day",
  width = 20,
  height = 14,
  fillTile = "grass",
} = {}) {
  const w = Math.max(8, Math.min(48, Math.floor(width)));
  const h = Math.max(8, Math.min(36, Math.floor(height)));
  const ground = makeGrid(w, h, GROUND_BY_ID[fillTile] ? fillTile : "grass");
  const objects = makeGrid(w, h, "");
  const map = {
    version: SCHEMA_VERSION,
    id: String(id || "custom-map").trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-") || "custom-map",
    name: String(name || "Untitled Map").trim(),
    theme,
    width: w,
    height: h,
    tileSize: 16,
    layers: {
      ground,
      objects,
      collision: makeGrid(w, h, 0),
    },
    entities: [
      {
        id: "ent-spawn",
        type: "spawn",
        x: Math.floor(w / 2),
        y: Math.floor(h / 2),
        name: "Player Spawn",
      },
    ],
  };
  map.layers.collision = recomputeAutoCollision(map);
  return map;
}

export function createStarterTownPreset() {
  const width = 24;
  const height = 16;
  const ground = makeGrid(width, height, "grass");
  const objects = makeGrid(width, height, "");

  const fillRect = (x0, y0, w, h, tile) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (x >= 0 && y >= 0 && x < width && y < height) ground[y][x] = tile;
      }
    }
  };

  // Extra wildflower clusters near lawns, pond & trees (deterministic grass variation fills the rest organically)
  const flowers = [
    [2, 6], [6, 5], [7, 5], [15, 3], [17, 5], [22, 4],
    [4, 10], [7, 11], [9, 13], [14, 11], [15, 13], [20, 10], [6, 14], [18, 14],
  ];
  for (const [x, y] of flowers) ground[y][x] = "grass_flower";

  // Natural rounded pond in southwest garden nook (rendered with organic PNG shorelines)
  fillRect(1, 10, 3, 3, "water");

  // Main cobblestone cross-plaza & avenues (matching approved 32-bit GBA Overworld proportions)
  fillRect(10, 0, 3, 16, "cobble"); // North-South Colosseum avenue
  fillRect(0, 7, 24, 3, "cobble");  // East-West town street
  fillRect(8, 6, 7, 5, "cobble");   // Widened central Droid Plaza

  // Cozy walkways from Maya's Lab door (3,4) & Hero's House door (20,4) to the main street
  fillRect(3, 5, 2, 2, "cobble");
  fillRect(19, 5, 2, 2, "cobble");

  // Arena sand pad just behind the Colosseum archway
  ground[0][10] = "arena_sand";
  ground[0][11] = "arena_sand";
  ground[0][12] = "arena_sand";

  // Buildings & Multi-Tile Stamps (anchored at top-left cell)
  objects[0][10] = "arena_arch";   // 3x2 Colosseum / Arena Archway top-center
  objects[2][2] = "lab_building";  // 4x3 Maya's LAB top-left (door at 3,4)
  objects[2][18] = "town_house";   // 4x3 Hero's Terracotta House top-right (door at 20,4)

  // Lush GBA trees framing the town perimeter & cozy lawns
  objects[0][0] = "tree";
  objects[0][14] = "tree";
  objects[0][22] = "tree";
  objects[11][5] = "tree";
  objects[11][19] = "tree";
  objects[11][22] = "tree";
  objects[13][0] = "tree";
  objects[14][21] = "tree";

  // Plaza Fountain in southeast lawn
  objects[11][16] = "fountain";

  // Connected brick garden walls framing the plaza & lawns (no floating 2-tile wall islands!)
  for (const x of [6, 7, 8, 9]) objects[2][x] = "brick_wall";
  for (const x of [13, 14, 15, 16, 17]) objects[2][x] = "brick_wall";
  for (const x of [3, 4, 5, 6, 7, 8]) objects[13][x] = "brick_wall";
  for (const x of [14, 15, 16, 17, 18, 19]) objects[13][x] = "brick_wall";

  // Park bench, streetlamps, bushes & plaza sign
  objects[4][14] = "bench"; // 2x1 wooden bench on northeast lawn
  objects[4][8] = "lamp";   // 1x2 streetlamp near LAB/Plaza
  objects[10][14] = "lamp"; // 1x2 streetlamp at SE plaza
  objects[6][7] = "sign";   // Plaza directional sign
  objects[4][1] = "bush";
  objects[4][6] = "bush";
  objects[4][22] = "bush";
  objects[10][4] = "bush";
  objects[10][18] = "bush";

  const map = {
    version: SCHEMA_VERSION,
    id: "starter-town",
    name: "Starter Town — Droid Plaza",
    theme: "town-day",
    width,
    height,
    tileSize: 16,
    layers: {
      ground,
      objects,
      collision: makeGrid(width, height, 0),
    },
    entities: [
      {
        id: "ent-spawn",
        type: "spawn",
        x: 11,
        y: 8,
        name: "Player Spawn",
      },
      {
        id: "ent-kai",
        type: "npc",
        x: 11,
        y: 6,
        name: "Kai (Rival)",
        sprite: "rival",
        facing: "down",
        dialogue: "Picked your X Droid yet? Let's test Crosser in a rival battle right here on Droid Plaza!",
        startsBattle: true,
        enemySquad: "Zeta & Scout-01",
      },
      {
        id: "ent-maya",
        type: "npc",
        x: 5,
        y: 5,
        name: "Maya (Researcher)",
        sprite: "researcher",
        facing: "down",
        dialogue: "Welcome to my Lab! Come inside to choose your first X Droid before heading north to the Colosseum.",
        startsBattle: false,
        enemySquad: "",
      },
      {
        id: "ent-mina",
        type: "npc",
        x: 16,
        y: 5,
        name: "Mina",
        sprite: "townsfolk",
        facing: "down",
        dialogue: "Crosser looks sharp today! Head north through the Stone Archway to reach the Colosseum.",
        startsBattle: false,
        enemySquad: "",
      },
      {
        id: "ent-warp-lab",
        type: "warp",
        x: 3,
        y: 4,
        name: "Maya's LAB Entrance",
        targetMap: "lab-interior",
        targetX: 6,
        targetY: 9,
      },
      {
        id: "ent-warp-home",
        type: "warp",
        x: 20,
        y: 4,
        name: "Hero's House",
        targetMap: "home-interior",
        targetX: 4,
        targetY: 7,
      },
      {
        id: "ent-warp-south",
        type: "warp",
        x: 11,
        y: 15,
        name: "To Sunlit Meadow",
        targetMap: "sunlit-meadow",
        targetX: 11,
        targetY: 1,
      },
      {
        id: "ent-arena-north",
        type: "arena",
        x: 11,
        y: 1,
        name: "Colosseum Gate",
        enemySquad: "Zeta, Grave & Crosser-B",
      },
    ],
  };

  map.layers.collision = recomputeAutoCollision(map);
  return map;
}

export function createSunlitMeadowPreset() {
  const width = 24;
  const height = 16;
  const ground = makeGrid(width, height, "grass");
  const objects = makeGrid(width, height, "");

  const fillRect = (x0, y0, w, h, tile) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (x >= 0 && y >= 0 && x < width && y < height) ground[y][x] = tile;
      }
    }
  };

  // Winding sandstone route
  fillRect(10, 0, 3, 7, "sandstone");
  fillRect(5, 6, 8, 3, "sandstone");
  fillRect(5, 8, 3, 8, "sandstone");
  fillRect(8, 10, 11, 3, "sandstone");
  fillRect(16, 4, 5, 6, "arena_sand"); // Outdoor meadow battle ring

  // Pond
  fillRect(1, 3, 4, 3, "water");
  fillRect(19, 12, 4, 3, "water");

  // Flowers & tufts
  for (const [x, y] of [[6, 2], [7, 3], [14, 3], [15, 4], [2, 8], [10, 9], [14, 14], [11, 13]]) {
    ground[y][x] = "grass_flower";
  }
  for (const [x, y] of [[8, 1], [15, 1], [3, 11], [9, 14], [18, 2]]) {
    ground[y][x] = "grass_tuft";
  }

  // Trees & fences
  objects[0][0] = "tree";
  objects[0][6] = "tree";
  objects[0][14] = "tree";
  objects[0][21] = "tree";
  objects[12][0] = "tree";
  objects[13][11] = "tree";

  for (let x = 15; x <= 21; x++) objects[3][x] = "fence";
  for (let x = 9; x <= 14; x++) objects[8][x] = "fence";
  objects[5][9] = "sign";
  objects[7][14] = "bush";
  objects[10][4] = "bush";

  const map = {
    version: SCHEMA_VERSION,
    id: "sunlit-meadow",
    name: "Sunlit Meadow Route",
    theme: "meadow-day",
    width,
    height,
    tileSize: 16,
    layers: {
      ground,
      objects,
      collision: makeGrid(width, height, 0),
    },
    entities: [
      { id: "ent-spawn", type: "spawn", x: 11, y: 2, name: "Player Spawn" },
      {
        id: "ent-rival",
        type: "npc",
        x: 17,
        y: 6,
        name: "Reno (Field Rival)",
        sprite: "rival",
        facing: "left",
        dialogue: "Want a quick 3v3 warm-up on the meadow sand?",
        startsBattle: true,
        enemySquad: "Grave & Striker-02",
      },
      {
        id: "ent-arena-ring",
        type: "arena",
        x: 18,
        y: 7,
        name: "Meadow Sparring Ring",
        enemySquad: "Grave, Zeta & Scout-04",
      },
      {
        id: "ent-warp-north",
        type: "warp",
        x: 11,
        y: 0,
        name: "Back to Starter Town",
        targetMap: "starter-town",
        targetX: 11,
        targetY: 14,
      },
    ],
  };

  map.layers.collision = recomputeAutoCollision(map);
  return map;
}

export function normalizeMapData(raw) {
  if (!raw || typeof raw !== "object") throw new Error("Invalid map JSON object.");
  const width = Math.max(8, Math.min(48, Number(raw.width) || 24));
  const height = Math.max(8, Math.min(36, Number(raw.height) || 16));
  const ground = makeGrid(width, height, "grass");
  const objects = makeGrid(width, height, "");

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const g = raw.layers?.ground?.[y]?.[x];
      if (g && GROUND_BY_ID[g]) ground[y][x] = g;
      const o = raw.layers?.objects?.[y]?.[x];
      if (o && OBJECT_BY_ID[o]) objects[y][x] = o;
    }
  }

  const map = {
    version: SCHEMA_VERSION,
    id: String(raw.id || "imported-map").trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-") || "imported-map",
    name: String(raw.name || "Imported Map").trim(),
    theme: String(raw.theme || "town-day"),
    width,
    height,
    tileSize: 16,
    layers: { ground, objects, collision: makeGrid(width, height, 0) },
    entities: Array.isArray(raw.entities)
      ? raw.entities
          .filter((e) => e && typeof e === "object" && Number.isFinite(e.x) && Number.isFinite(e.y))
          .map((e, i) => ({
            id: String(e.id || `ent-${Date.now()}-${i}`),
            type: ["spawn", "npc", "warp", "arena"].includes(e.type) ? e.type : "npc",
            x: Math.max(0, Math.min(width - 1, Math.floor(e.x))),
            y: Math.max(0, Math.min(height - 1, Math.floor(e.y))),
            name: String(e.name || "Entity"),
            sprite: e.sprite || "mechanic",
            facing: e.facing || "down",
            dialogue: String(e.dialogue || ""),
            startsBattle: Boolean(e.startsBattle),
            enemySquad: String(e.enemySquad || ""),
            targetMap: String(e.targetMap || ""),
            targetX: Number.isFinite(e.targetX) ? Math.floor(e.targetX) : 0,
            targetY: Number.isFinite(e.targetY) ? Math.floor(e.targetY) : 0,
          }))
      : [],
  };

  if (Array.isArray(raw.layers?.collision)) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        map.layers.collision[y][x] = raw.layers.collision?.[y]?.[x] ? 1 : 0;
      }
    }
  } else {
    map.layers.collision = recomputeAutoCollision(map);
  }

  return map;
}
