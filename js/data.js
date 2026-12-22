// X Droids Alpha 1.1 — 100% Original X Droids Data, Archetypes, Story & Maps
import { GROUND_BY_ID, OBJECT_BY_ID } from "./assets.js";

export const ARCHETYPES = {
  crosser: {
    id: "crosser",
    name: "Crosser",
    role: "Fast Ranged Marksman",
    tagline: "Blazing-fast ranged specialist with twin-burst rifle & precision sniper carbine.",
    starter: true,
    accent: "#eab308",
    parts: {
      hd: { name: "Optic Laser", hp: 56, power: 28, acc: 93, style: "laser", moveName: "OPTIC LASER", type: "Ranged", speedTier: "SLOW", chargeMult: 0.80, coolMult: 0.74, aim: true, maxAmmo: 3 },
      la: { name: "Twin Rifle", hp: 48, power: 23, acc: 95, style: "rifle", moveName: "TWIN BURST", type: "Ranged", speedTier: "FAST", chargeMult: 1.32, coolMult: 1.30, aim: false },
      ra: { name: "Sniper Carbine", hp: 48, power: 25, acc: 96, style: "rifle", moveName: "SNIPER SHOT", type: "Ranged", speedTier: "MED", chargeMult: 1.00, coolMult: 0.98, aim: true },
      lg: { name: "Strider Greaves", hp: 54, speed: 1.24, evade: 20, type: "Biped" },
    },
  },
  zeta: {
    id: "zeta",
    name: "Zeta",
    role: "Fast Melee Striker",
    tagline: "High-speed melee duelist delivering rapid plasma blade strikes.",
    starter: true,
    accent: "#2563eb",
    parts: {
      hd: { name: "Aero Visor", hp: 54, power: 27, acc: 94, style: "slash", moveName: "BLADE DIVE", type: "Melee", speedTier: "MED", chargeMult: 0.96, coolMult: 0.90, aim: true, maxAmmo: 3 },
      la: { name: "Plasma Saber", hp: 48, power: 30, acc: 92, style: "slash", moveName: "ARC SLASH", type: "Melee", speedTier: "MED", chargeMult: 0.98, coolMult: 0.94, aim: true },
      ra: { name: "Viper Edge", hp: 48, power: 24, acc: 94, style: "slash", moveName: "CROSS CUT", type: "Melee", speedTier: "FAST", chargeMult: 1.36, coolMult: 1.32, aim: false },
      lg: { name: "Dash Thrusters", hp: 50, speed: 1.28, evade: 25, type: "Biped" },
    },
  },
  grave: {
    id: "grave",
    name: "Grave",
    role: "Heavy Tank",
    tagline: "Armored juggernaut on heavy wheels — shield guard & devastating artillery.",
    starter: true,
    accent: "#dc2626",
    parts: {
      hd: { name: "Horned Mortar", hp: 78, power: 40, acc: 88, style: "missile", moveName: "MORTAR SALVO", type: "Ranged", speedTier: "SLOW", chargeMult: 0.74, coolMult: 0.70, aim: true, maxAmmo: 2 },
      la: { name: "Tower Buckler", hp: 70, power: 0, acc: 100, style: "shield", moveName: "AEGIS GUARD", type: "Shield", speedTier: "FAST", chargeMult: 1.38, coolMult: 1.35, aim: false },
      ra: { name: "Heavy Gatling", hp: 66, power: 38, acc: 89, style: "rifle", moveName: "GATLING STORM", type: "Ranged", speedTier: "SLOW", chargeMult: 0.80, coolMult: 0.75, aim: false },
      lg: { name: "Fortress Wheels", hp: 76, speed: 0.86, evade: 10, type: "Wheeled" },
    },
  },
  valkyr: {
    id: "valkyr",
    name: "Valkyr",
    role: "Aerial Duelist",
    tagline: "Graceful wing-frame striker with piercing precision lance thrusts.",
    starter: false,
    accent: "#06b6d4",
    parts: {
      hd: { name: "Plume Sensor", hp: 52, power: 26, acc: 95, style: "laser", moveName: "SOLAR RAY", type: "Ranged", speedTier: "MED", chargeMult: 1.00, coolMult: 0.96, aim: true, maxAmmo: 3 },
      la: { name: "Gale Lance", hp: 48, power: 29, acc: 93, style: "slash", moveName: "SKY PIERCE", type: "Melee", speedTier: "MED", chargeMult: 1.02, coolMult: 0.98, aim: true },
      ra: { name: "Feather Guard", hp: 48, power: 21, acc: 95, style: "slash", moveName: "WING SWEEP", type: "Melee", speedTier: "FAST", chargeMult: 1.35, coolMult: 1.32, aim: false },
      lg: { name: "Aero Pinions", hp: 48, speed: 1.26, evade: 26, type: "Hover" },
    },
  },
  pincer: {
    id: "pincer",
    name: "Pincer",
    role: "Grappler",
    tagline: "Crushing twin-claw chassis built for close-range armor breaks.",
    starter: false,
    accent: "#f97316",
    parts: {
      hd: { name: "Carapace Dome", hp: 58, power: 25, acc: 90, style: "bash", moveName: "SHELL RAM", type: "Melee", speedTier: "MED", chargeMult: 0.94, coolMult: 0.90, aim: false, maxAmmo: 3 },
      la: { name: "Crush Claw", hp: 54, power: 32, acc: 89, style: "bash", moveName: "VISE CRUSH", type: "Melee", speedTier: "SLOW", chargeMult: 0.80, coolMult: 0.76, aim: true },
      ra: { name: "Snap Pincer", hp: 52, power: 25, acc: 92, style: "slash", moveName: "SCISSOR SNAP", type: "Melee", speedTier: "FAST", chargeMult: 1.26, coolMult: 1.22, aim: false },
      lg: { name: "Crawler Struts", hp: 56, speed: 1.02, evade: 14, type: "Multi" },
    },
  },
  aries: {
    id: "aries",
    name: "Aries",
    role: "Siege Ram",
    tagline: "Horned shock-trooper combining heavy shield defense with siege fire.",
    starter: false,
    accent: "#9333ea",
    parts: {
      hd: { name: "Ram Horns", hp: 64, power: 34, acc: 88, style: "bash", moveName: "HORN CHARGE", type: "Melee", speedTier: "SLOW", chargeMult: 0.78, coolMult: 0.74, aim: true, maxAmmo: 2 },
      la: { name: "Ram Shield", hp: 60, power: 0, acc: 100, style: "shield", moveName: "IRON GUARD", type: "Shield", speedTier: "FAST", chargeMult: 1.30, coolMult: 1.28, aim: false },
      ra: { name: "Pulse Cannon", hp: 56, power: 29, acc: 90, style: "rifle", moveName: "SIEGE SHOT", type: "Ranged", speedTier: "MED", chargeMult: 0.96, coolMult: 0.92, aim: false },
      lg: { name: "Hoof Boosters", hp: 60, speed: 1.04, evade: 15, type: "Heavy" },
    },
  },
  flare: {
    id: "flare",
    name: "Flare",
    role: "Thermal Artillery",
    tagline: "High-heat plasma barrage unit that melts through armor plating.",
    starter: false,
    accent: "#ef4444",
    parts: {
      hd: { name: "Solar Crown", hp: 56, power: 34, acc: 90, style: "laser", moveName: "NOVA BEAM", type: "Ranged", speedTier: "SLOW", chargeMult: 0.76, coolMult: 0.70, aim: true, maxAmmo: 2 },
      la: { name: "Blaze Cannon", hp: 52, power: 32, acc: 89, style: "missile", moveName: "IGNITE VOLLEY", type: "Ranged", speedTier: "SLOW", chargeMult: 0.80, coolMult: 0.76, aim: false },
      ra: { name: "Ember Repeater", hp: 50, power: 25, acc: 93, style: "rifle", moveName: "SCORCH BURST", type: "Ranged", speedTier: "FAST", chargeMult: 1.26, coolMult: 1.22, aim: false },
      lg: { name: "Jet Skids", hp: 52, speed: 1.12, evade: 19, type: "Hover" },
    },
  },
  pulse_aid: {
    id: "pulse_aid",
    name: "Pulse Aid",
    role: "Field Support",
    tagline: "Nano-repair support droid that restores damaged teammate limbs.",
    starter: false,
    accent: "#426FC1",
    parts: {
      hd: { name: "Medic Halo", hp: 58, power: 28, acc: 100, style: "repair", moveName: "NANO MEND", type: "Repair", speedTier: "MED", chargeMult: 1.00, coolMult: 0.98, aim: false, maxAmmo: 3 },
      la: { name: "Repair Emitter", hp: 52, power: 22, acc: 100, style: "repair", moveName: "PATCH PULSE", type: "Repair", speedTier: "FAST", chargeMult: 1.28, coolMult: 1.25, aim: false },
      ra: { name: "Stun Rod", hp: 48, power: 21, acc: 94, style: "laser", moveName: "SPARK ZAP", type: "Ranged", speedTier: "FAST", chargeMult: 1.26, coolMult: 1.24, aim: true },
      lg: { name: "Glide Rollers", hp: 54, speed: 1.14, evade: 20, type: "Hover" },
    },
  },
};

export const STARTER_IDS = ["crosser", "zeta", "grave"];

export function getRivalStarter(playerStarterId) {
  if (playerStarterId === "crosser") return "zeta";
  if (playerStarterId === "zeta") return "grave";
  return "crosser";
}

export function getPartStats(archetypeId, slot) {
  const arch = ARCHETYPES[archetypeId] || ARCHETYPES.crosser;
  return arch.parts[slot];
}

export const INTRO_CUTSCENE_BEATS = [
  {
    speaker: "NARRATOR",
    portrait: null,
    showcase: ["crosser", "zeta", "grave"],
    title: "X DROIDS & CROSSBATTLES",
    text: "Autonomous modular battle droids powered by golden AI Cores — X DROIDS clash in high-speed CrossBattles where winning earns swappable Head, Arm, and Leg parts!",
  },
  {
    speaker: "MAYA",
    portrait: "maya",
    showcase: ["crosser", "zeta", "grave"],
    title: "STARTER TOWN — YOUR DREAM",
    text: "You're a rookie Droid Tamer in Starter Town dreaming of the Colosseum CrossBattle Circuit. Wake up — your first X Droid is waiting!",
  },
];

export const COLOSSEUM_ROUNDS = [
  {
    round: 1,
    title: "Round 1 — Quarterfinal",
    opponentName: "Scout Lena",
    portrait: "bob",
    sprite: "bob",
    intro: "Welcome to the Colosseum! Let's see if your rookie X Droid can survive a real CrossBattle against Valkyr and Pincer!",
    victory: "Whoa, sharp tactics! You earned your spot in Round 2 — take these modular parts!",
    enemies: [
      { name: "Valkyr", parts: { hd: "valkyr", la: "valkyr", ra: "valkyr", lg: "valkyr" }, scale: 0.92 },
      { name: "Pincer", parts: { hd: "pincer", la: "pincer", ra: "pincer", lg: "pincer" }, scale: 0.92 },
    ],
    allyLoaners: [
      { name: "Crosser-B", parts: { hd: "crosser", la: "crosser", ra: "crosser", lg: "crosser" }, scale: 0.9 },
    ],
    lootPool: ["valkyr", "pincer"],
  },
  {
    round: 2,
    title: "Round 2 — Semifinal",
    opponentName: "Heavy Ace Bram",
    portrait: "goggles",
    sprite: "goggles",
    intro: "Not bad, rookie! Now face my heavy siege duo — Aries and Flare will test your armor!",
    victory: "Incredible firepower! You're heading to the Colosseum Championship match!",
    enemies: [
      { name: "Aries", parts: { hd: "aries", la: "aries", ra: "aries", lg: "aries" }, scale: 1.0 },
      { name: "Flare", parts: { hd: "flare", la: "flare", ra: "flare", lg: "flare" }, scale: 1.0 },
    ],
    allyLoaners: [
      { name: "Zeta-B", parts: { hd: "zeta", la: "zeta", ra: "zeta", lg: "zeta" }, scale: 0.96 },
    ],
    lootPool: ["aries", "flare"],
  },
  {
    round: 3,
    title: "Round 3 — Colosseum Final (3v3)",
    opponentName: "Champion Vance",
    portrait: "hood",
    sprite: "hood",
    intro: "You made it to the Final! Show Starter Town your best in a full 3-on-3 Colosseum CrossBattle!",
    victory: "Unbelievable! A new Colosseum Champion is crowned in Starter Town! Every X Droid Tamer will know your name!",
    enemies: [
      { name: "Grave-X", parts: { hd: "grave", la: "grave", ra: "grave", lg: "grave" }, scale: 1.06 },
      { name: "Valkyr-X", parts: { hd: "valkyr", la: "valkyr", ra: "valkyr", lg: "valkyr" }, scale: 1.02 },
      { name: "Pulse Aid", parts: { hd: "pulse_aid", la: "pulse_aid", ra: "pulse_aid", lg: "pulse_aid" }, scale: 1.0 },
    ],
    allyLoaners: [
      { name: "Aries-Ally", parts: { hd: "aries", la: "aries", ra: "aries", lg: "aries" }, scale: 1.0 },
      { name: "Pulse Aid", parts: { hd: "pulse_aid", la: "pulse_aid", ra: "pulse_aid", lg: "pulse_aid" }, scale: 0.98 },
    ],
    lootPool: ["pulse_aid", "grave", "valkyr"],
  },
];

// ============================================================
// STARTER TOWN MAP (Exact polished 32-bit GBA PNG layout)
// ============================================================
function makeGrid(w, h, fill) {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

export function createStarterTownMap() {
  const width = 24;
  const height = 16;
  const ground = makeGrid(width, height, "grass");
  const objects = makeGrid(width, height, "");

  const fill = (x0, y0, w, h, tile) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (x >= 0 && y >= 0 && x < width && y < height) ground[y][x] = tile;
      }
    }
  };

  const flowers = [
    [2, 6], [6, 5], [7, 5], [15, 3], [17, 5], [22, 4],
    [4, 10], [7, 11], [9, 13], [14, 11], [15, 13], [20, 10], [6, 14], [18, 14],
  ];
  for (const [x, y] of flowers) ground[y][x] = "grass_flower";

  fill(1, 10, 3, 3, "water");
  fill(10, 0, 3, 16, "cobble");
  fill(0, 7, 24, 3, "cobble");
  fill(8, 6, 7, 5, "cobble");
  fill(3, 5, 2, 2, "cobble");
  fill(19, 5, 2, 2, "cobble");

  ground[0][10] = "arena_sand";
  ground[0][11] = "arena_sand";
  ground[0][12] = "arena_sand";

  objects[0][10] = "arena_arch";
  objects[2][2] = "lab_building";
  objects[2][18] = "town_house";

  objects[0][0] = "tree";
  objects[0][14] = "tree";
  objects[0][22] = "tree";
  objects[11][5] = "tree";
  objects[11][19] = "tree";
  objects[11][22] = "tree";
  objects[13][0] = "tree";
  objects[14][21] = "tree";

  objects[11][16] = "fountain";

  for (const x of [6, 7, 8, 9]) objects[2][x] = "brick_wall";
  for (const x of [13, 14, 15, 16, 17]) objects[2][x] = "brick_wall";
  for (const x of [3, 4, 5, 6, 7, 8]) objects[13][x] = "brick_wall";
  for (const x of [14, 15, 16, 17, 18, 19]) objects[13][x] = "brick_wall";

  objects[4][14] = "bench";
  objects[4][8] = "lamp";
  objects[10][14] = "lamp";
  objects[6][7] = "sign";
  objects[4][1] = "bush";
  objects[4][6] = "bush";
  objects[4][22] = "bush";
  objects[10][4] = "bush";
  objects[10][18] = "bush";

  const collision = makeGrid(width, height, 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (GROUND_BY_ID[ground[y][x]]?.solid) collision[y][x] = 1;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const objId = objects[y][x];
      if (!objId) continue;
      const meta = OBJECT_BY_ID[objId];
      if (!meta) continue;
      for (let dy = 0; dy < meta.h; dy++) {
        for (let dx = 0; dx < meta.w; dx++) {
          if (meta.solidMask?.[dy]?.[dx] && y + dy < height && x + dx < width) {
            collision[y + dy][x + dx] = 1;
          }
        }
      }
    }
  }

  return { width, height, ground, objects, collision };
}

// ============================================================
// INDOOR MAP DEFINITIONS (384x288 native GBA pixel-art PNGs)
// ============================================================
export const INDOOR_MAPS = {
  bedroom: {
    id: "bedroom",
    name: "Your Bedroom",
    bgKey: "bedroom",
    w: 384,
    h: 288,
    walkBounds: { minX: 54, maxX: 332, minY: 84, maxY: 254 },
    obstacles: [
      { x: 22, y: 24, w: 78, h: 124 },  // Bed
      { x: 8, y: 122, w: 48, h: 130 },  // Bookshelf
      { x: 258, y: 24, w: 102, h: 78 }, // Desk & Comm Terminal
    ],
    spawn: { x: 136, y: 132, dir: "down" },
    exitZone: { x: 162, y: 234, w: 60, h: 30 },
    hotspots: [
      {
        id: "comm_desk",
        x: 262, y: 88, w: 94, h: 36,
        label: "Comm-Terminal",
      },
    ],
  },
  lab: {
    id: "lab",
    name: "Maya's Robotics Lab",
    bgKey: "lab",
    w: 384,
    h: 288,
    walkBounds: { minX: 38, maxX: 346, minY: 74, maxY: 254 },
    obstacles: [
      { x: 78, y: 104, w: 48, h: 48 },   // Left pedestal (Crosser)
      { x: 168, y: 104, w: 48, h: 48 },  // Center pedestal (Zeta)
      { x: 258, y: 104, w: 48, h: 48 },  // Right pedestal (Grave)
    ],
    spawn: { x: 192, y: 226, dir: "up" },
    exitZone: { x: 166, y: 238, w: 52, h: 28 },
    pedestals: [
      { starterId: "crosser", x: 102, y: 126 },
      { starterId: "zeta", x: 192, y: 126 },
      { starterId: "grave", x: 282, y: 126 },
    ],
    mayaPos: { x: 192, y: 84 },
  },
  colosseum: {
    id: "colosseum",
    name: "Colosseum Lobby",
    bgKey: "colosseum",
    w: 384,
    h: 288,
    walkBounds: { minX: 44, maxX: 340, minY: 66, maxY: 256 },
    obstacles: [
      { x: 34, y: 42, w: 86, h: 52 }, // Reception counter
    ],
    spawn: { x: 192, y: 230, dir: "up" },
    exitZone: { x: 166, y: 240, w: 52, h: 28 },
    arenaGateZone: { x: 160, y: 58, w: 64, h: 32 },
    receptionPos: { x: 78, y: 66 },
    championPos: { x: 192, y: 92 },
  },
};
