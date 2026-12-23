// X Droids Alpha 1.1 — 100% Original X Droids Data, Archetypes, Story & Maps
import { GROUND_BY_ID, OBJECT_BY_ID } from "./assets.js";


export const TERRAINS = {
  MEADOW: {
    id: "MEADOW",
    label: "MEADOW",
    accent: "#FCC43C",
    desc: "Open grass favors Hover & Multi legs",
    mods: {
      Hover:   { spd: 1.16, eva: 8,  grade: "S" },
      Multi:   { spd: 1.08, eva: 4,  grade: "A" },
      Biped:   { spd: 1.04, eva: 2,  grade: "B" },
      Roller:  { spd: 0.96, eva: -1, grade: "C" },
      Wheeled: { spd: 0.94, eva: -2, grade: "C" },
      Heavy:   { spd: 0.92, eva: -2, grade: "C" },
    },
  },
  STREET: {
    id: "STREET",
    label: "STREET",
    accent: "#426FC1",
    desc: "Paved plaza boosts Wheeled, Roller & Biped",
    mods: {
      Wheeled: { spd: 1.16, eva: 6, grade: "S" },
      Roller:  { spd: 1.16, eva: 6, grade: "S" },
      Biped:   { spd: 1.12, eva: 5, grade: "A" },
      Hover:   { spd: 1.08, eva: 4, grade: "A" },
      Heavy:   { spd: 1.06, eva: 2, grade: "B" },
      Multi:   { spd: 1.02, eva: 1, grade: "B" },
    },
  },
  COLOSSEUM: {
    id: "COLOSSEUM",
    label: "COLOSSEUM",
    accent: "#FCC43C",
    desc: "Arena stone rewards Biped & Heavy footing",
    mods: {
      Biped:   { spd: 1.14, eva: 6, grade: "S" },
      Heavy:   { spd: 1.12, eva: 4, grade: "A" },
      Wheeled: { spd: 1.10, eva: 4, grade: "A" },
      Roller:  { spd: 1.10, eva: 4, grade: "A" },
      Hover:   { spd: 1.08, eva: 4, grade: "A" },
      Multi:   { spd: 1.04, eva: 2, grade: "B" },
    },
  },
  CYBER: {
    id: "CYBER",
    label: "CYBER",
    accent: "#426FC1",
    desc: "Mag-grid supercharges Hover & Multi chassis",
    mods: {
      Hover:   { spd: 1.18, eva: 8, grade: "S" },
      Multi:   { spd: 1.14, eva: 6, grade: "S" },
      Biped:   { spd: 1.06, eva: 3, grade: "A" },
      Roller:  { spd: 1.08, eva: 3, grade: "A" },
      Wheeled: { spd: 1.04, eva: 2, grade: "B" },
      Heavy:   { spd: 1.00, eva: 0, grade: "B" },
    },
  },
};

export function getTerrainBonus(terrainId, legType) {
  const t = TERRAINS[terrainId] || TERRAINS.MEADOW;
  const m = t.mods[legType] || { spd: 1.0, eva: 0, grade: "B" };
  return { terrain: t, spd: m.spd, eva: m.eva, grade: m.grade };
}

export const ARCHETYPES = {
  crosser: {
    id: "crosser",
    name: "Crosser",
    role: "Fast Ranged Marksman",
    tagline: "Blazing-fast ranged specialist with twin-burst rifle & piercing sniper carbine.",
    starter: true,
    accent: "#FCC43C",
    parts: {
      hd: { name: "Optic Laser", hp: 56, power: 28, acc: 93, style: "laser", moveName: "OPTIC LASER", type: "Ranged", tacTag: "AIM / PIERCE", pierce: true, speedTier: "SLOW", chargeMult: 0.80, coolMult: 0.74, aim: true, maxAmmo: 3 },
      la: { name: "Twin Rifle", hp: 48, power: 23, acc: 95, style: "rifle", moveName: "TWIN BURST", type: "Ranged", tacTag: "SHOOT", speedTier: "FAST", chargeMult: 1.32, coolMult: 1.30, aim: false },
      ra: { name: "Sniper Carbine", hp: 48, power: 25, acc: 96, style: "rifle", moveName: "SNIPER SHOT", type: "Ranged", tacTag: "AIM / PIERCE", pierce: true, speedTier: "MED", chargeMult: 1.00, coolMult: 0.98, aim: true },
      lg: { name: "Strider Greaves", hp: 54, speed: 1.24, evade: 20, type: "Biped" },
    },
  },
  zeta: {
    id: "zeta",
    name: "Zeta",
    role: "Fast Melee Striker",
    tagline: "High-speed melee duelist delivering high-risk Berserk plasma blade strikes.",
    starter: true,
    accent: "#426FC1",
    parts: {
      hd: { name: "Aero Visor", hp: 54, power: 30, acc: 94, style: "slash", moveName: "BLADE DIVE", type: "Melee", tacTag: "BERSERK", berserk: true, speedTier: "MED", chargeMult: 0.96, coolMult: 0.86, aim: true, maxAmmo: 3 },
      la: { name: "Plasma Saber", hp: 48, power: 33, acc: 92, style: "slash", moveName: "ARC SLASH", type: "Melee", tacTag: "BERSERK", berserk: true, speedTier: "MED", chargeMult: 0.98, coolMult: 0.88, aim: true },
      ra: { name: "Viper Edge", hp: 48, power: 24, acc: 94, style: "slash", moveName: "CROSS CUT", type: "Melee", tacTag: "STRIKE", speedTier: "FAST", chargeMult: 1.36, coolMult: 1.32, aim: false },
      lg: { name: "Dash Thrusters", hp: 50, speed: 1.28, evade: 25, type: "Biped" },
    },
  },
  grave: {
    id: "grave",
    name: "Grave",
    role: "Heavy Tank Guardian",
    tagline: "Armored juggernaut on heavy wheels — intercepts ally hits & fires piercing artillery.",
    starter: true,
    accent: "#DA3124",
    parts: {
      hd: { name: "Horned Mortar", hp: 78, power: 40, acc: 88, style: "missile", moveName: "MORTAR SALVO", type: "Ranged", tacTag: "AIM / PIERCE", pierce: true, speedTier: "SLOW", chargeMult: 0.74, coolMult: 0.70, aim: true, maxAmmo: 2 },
      la: { name: "Tower Buckler", hp: 70, power: 0, acc: 100, style: "shield", moveName: "AEGIS GUARD", type: "Shield", tacTag: "GUARD", guard: true, guardCharges: 2, speedTier: "FAST", chargeMult: 1.38, coolMult: 1.35, aim: false },
      ra: { name: "Heavy Gatling", hp: 66, power: 36, acc: 89, style: "rifle", moveName: "GATLING STORM", type: "Ranged", tacTag: "SHOOT", speedTier: "SLOW", chargeMult: 0.80, coolMult: 0.75, aim: false },
      lg: { name: "Fortress Wheels", hp: 76, speed: 0.86, evade: 10, type: "Wheeled" },
    },
  },
  valkyr: {
    id: "valkyr",
    name: "Valkyr",
    role: "Aerial Scout Duelist",
    tagline: "Graceful wing-frame striker with tactical Scan radar & piercing lance thrusts.",
    starter: false,
    accent: "#426FC1",
    parts: {
      hd: { name: "Plume Sensor", hp: 52, power: 0, acc: 100, style: "scan", moveName: "TACTICAL SCAN", type: "Scan", tacTag: "SCAN", scan: true, speedTier: "FAST", chargeMult: 1.24, coolMult: 1.22, aim: false, maxAmmo: 3 },
      la: { name: "Gale Lance", hp: 48, power: 31, acc: 93, style: "slash", moveName: "SKY PIERCE", type: "Melee", tacTag: "BERSERK", berserk: true, pierce: true, speedTier: "MED", chargeMult: 1.02, coolMult: 0.92, aim: true },
      ra: { name: "Feather Guard", hp: 48, power: 21, acc: 95, style: "slash", moveName: "WING SWEEP", type: "Melee", tacTag: "STRIKE", speedTier: "FAST", chargeMult: 1.35, coolMult: 1.32, aim: false },
      lg: { name: "Aero Pinions", hp: 48, speed: 1.26, evade: 26, type: "Hover" },
    },
  },
  pincer: {
    id: "pincer",
    name: "Pincer",
    role: "Grappler",
    tagline: "Crushing twin-claw chassis built for high-risk Berserk armor breaks.",
    starter: false,
    accent: "#D99B25",
    parts: {
      hd: { name: "Carapace Dome", hp: 58, power: 25, acc: 90, style: "bash", moveName: "SHELL RAM", type: "Melee", tacTag: "STRIKE", speedTier: "MED", chargeMult: 0.94, coolMult: 0.90, aim: false, maxAmmo: 3 },
      la: { name: "Crush Claw", hp: 54, power: 34, acc: 89, style: "bash", moveName: "VISE CRUSH", type: "Melee", tacTag: "BERSERK", berserk: true, speedTier: "SLOW", chargeMult: 0.80, coolMult: 0.74, aim: true },
      ra: { name: "Snap Pincer", hp: 52, power: 25, acc: 92, style: "slash", moveName: "SCISSOR SNAP", type: "Melee", tacTag: "STRIKE", speedTier: "FAST", chargeMult: 1.26, coolMult: 1.22, aim: false },
      lg: { name: "Crawler Struts", hp: 56, speed: 1.02, evade: 14, type: "Multi" },
    },
  },
  aries: {
    id: "aries",
    name: "Aries",
    role: "Siege Guardian",
    tagline: "Horned shock-trooper combining ally Guard interception with Berserk ram charges.",
    starter: false,
    accent: "#0B3B99",
    parts: {
      hd: { name: "Ram Horns", hp: 64, power: 36, acc: 88, style: "bash", moveName: "HORN CHARGE", type: "Melee", tacTag: "BERSERK", berserk: true, speedTier: "SLOW", chargeMult: 0.78, coolMult: 0.72, aim: true, maxAmmo: 2 },
      la: { name: "Ram Shield", hp: 60, power: 0, acc: 100, style: "shield", moveName: "IRON GUARD", type: "Shield", tacTag: "GUARD", guard: true, guardCharges: 2, speedTier: "FAST", chargeMult: 1.30, coolMult: 1.28, aim: false },
      ra: { name: "Pulse Cannon", hp: 56, power: 29, acc: 90, style: "rifle", moveName: "SIEGE SHOT", type: "Ranged", tacTag: "SHOOT", speedTier: "MED", chargeMult: 0.96, coolMult: 0.92, aim: false },
      lg: { name: "Hoof Boosters", hp: 60, speed: 1.04, evade: 15, type: "Heavy" },
    },
  },
  flare: {
    id: "flare",
    name: "Flare",
    role: "Thermal Artillery",
    tagline: "High-heat piercing plasma barrage unit that melts through armored squads.",
    starter: false,
    accent: "#DA3124",
    parts: {
      hd: { name: "Solar Crown", hp: 56, power: 34, acc: 90, style: "laser", moveName: "NOVA BEAM", type: "Ranged", tacTag: "AIM / PIERCE", pierce: true, speedTier: "SLOW", chargeMult: 0.76, coolMult: 0.70, aim: true, maxAmmo: 2 },
      la: { name: "Blaze Cannon", hp: 52, power: 32, acc: 89, style: "missile", moveName: "IGNITE VOLLEY", type: "Ranged", tacTag: "PIERCE", pierce: true, speedTier: "SLOW", chargeMult: 0.80, coolMult: 0.76, aim: false },
      ra: { name: "Ember Repeater", hp: 50, power: 25, acc: 93, style: "rifle", moveName: "SCORCH BURST", type: "Ranged", tacTag: "SHOOT", speedTier: "FAST", chargeMult: 1.26, coolMult: 1.22, aim: false },
      lg: { name: "Jet Skids", hp: 52, speed: 1.12, evade: 19, type: "Hover" },
    },
  },
  pulse_aid: {
    id: "pulse_aid",
    name: "Pulse Aid",
    role: "Field Support",
    tagline: "Nano-repair & EMP disruptor droid that restores limbs and freezes enemies mid-track.",
    starter: false,
    accent: "#426FC1",
    parts: {
      hd: { name: "Medic Halo", hp: 58, power: 30, acc: 100, style: "repair", moveName: "NANO MEND", type: "Repair", tacTag: "REPAIR", repair: true, speedTier: "MED", chargeMult: 1.00, coolMult: 0.98, aim: false, maxAmmo: 3 },
      la: { name: "Repair Emitter", hp: 52, power: 24, acc: 100, style: "repair", moveName: "PATCH PULSE", type: "Repair", tacTag: "REPAIR", repair: true, speedTier: "FAST", chargeMult: 1.28, coolMult: 1.25, aim: false },
      ra: { name: "Stun Rod", hp: 48, power: 19, acc: 95, style: "laser", moveName: "EMP ZAP", type: "EMP", tacTag: "EMP / STUN", emp: true, stunDur: 3.5, speedTier: "FAST", chargeMult: 1.26, coolMult: 1.24, aim: true },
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
    terrain: "COLOSSEUM",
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
    terrain: "STREET",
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
    terrain: "CYBER",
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
  // 24x18 tiles (384x288 world units, exact 4:3 match with town_bg.png 768x576)
  const width = 24;
  const height = 18;
  const ground = makeGrid(width, height, "grass");
  const objects = makeGrid(width, height, "");
  const collision = makeGrid(width, height, 0);

  const blockRect = (x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x >= 0 && y >= 0 && x < width && y < height) collision[y][x] = 1;
      }
    }
  };

  // Top-left & upper border trees
  blockRect(0, 0, 1, 2);
  blockRect(6, 0, 7, 1);
  // Maya's / Dr. Lin's Robotics Lab (x 1..6, y 0..5) — doorway open at x 3..4, y 5
  blockRect(1, 0, 6, 4);
  blockRect(1, 5, 2, 5);
  blockRect(5, 5, 6, 5);

  // Colosseum Entrance Arch pillars (x 8..9 and x 13..14, y 0..4) — arch road open at x 10..12
  blockRect(8, 0, 9, 4);
  blockRect(13, 0, 14, 4);
  // Top border trees between Colosseum & House and far upper-right
  blockRect(15, 0, 17, 1);
  blockRect(22, 0, 23, 2);

  // Hero's 2-Story House (x 16..22, y 0..5) — doorway open at x 19..20, y 5
  blockRect(17, 0, 22, 4);
  blockRect(17, 5, 18, 5);
  blockRect(21, 5, 22, 5);

  // Upper street furniture: lamps, benches, signpost, garden tree
  blockRect(0, 5, 0, 6);    // West street lamp
  blockRect(1, 6, 2, 6);    // West bench
  blockRect(7, 5, 7, 6);    // Town signpost
  blockRect(9, 6, 9, 6);    // Plaza NW lamp
  blockRect(13, 6, 13, 6);  // Plaza NE lamp
  blockRect(14, 5, 15, 6);  // Garden tree east of plaza
  blockRect(21, 6, 22, 6);  // East bench
  blockRect(23, 5, 23, 6);  // East street lamp

  // Lower-left walled garden & sparkling pond
  blockRect(0, 10, 9, 10);  // North garden wall
  blockRect(9, 10, 9, 17);  // East garden wall bordering south avenue
  blockRect(0, 10, 1, 17);  // West trees & edge
  blockRect(2, 12, 7, 15);  // Sparkling pond
  blockRect(0, 16, 9, 17);  // South garden wall

  // Lower-right walled courtyard & stone fountain (open archway path at x 13, y 13)
  blockRect(13, 10, 23, 10); // North courtyard wall
  blockRect(13, 10, 13, 12); // West courtyard wall (north segment)
  blockRect(13, 14, 13, 17); // West courtyard wall (south segment)
  blockRect(14, 10, 15, 11); // Courtyard NW tree
  blockRect(17, 11, 19, 11); // Courtyard bench
  blockRect(17, 12, 19, 14); // Ornate stone fountain basin
  blockRect(21, 10, 23, 12); // Courtyard east tree
  blockRect(21, 14, 23, 17); // Courtyard SE tree
  blockRect(14, 14, 15, 15); // Courtyard SW tree
  blockRect(13, 16, 23, 17); // South courtyard wall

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
    walkBounds: { minX: 38, maxX: 346, minY: 82, maxY: 256 },
    obstacles: [
      { x: 88, y: 128, w: 46, h: 48 },   // Left pedestal (Crosser)
      { x: 167, y: 128, w: 46, h: 48 },  // Center pedestal (Zeta)
      { x: 250, y: 128, w: 46, h: 48 },  // Right pedestal (Grave)
    ],
    spawn: { x: 192, y: 226, dir: "up" },
    exitZone: { x: 166, y: 238, w: 52, h: 28 },
    pedestals: [
      { starterId: "crosser", x: 111, y: 146 },
      { starterId: "zeta", x: 190, y: 146 },
      { starterId: "grave", x: 273, y: 146 },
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
