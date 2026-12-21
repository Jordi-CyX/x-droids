// X Droids Studio — Shared Store & Unified Alpha 1.1 JSON Schema
// 100% original X Droids IP.

export const STUDIO_STORAGE_KEY = "xdroids_studio_v1_1";
export const LEGACY_MAP_KEY = "xdroids_map_builder_v1";

export const DEFAULT_CHARACTERS = [
  {
    id: "char-hero",
    name: "Hero",
    role: "Hero",
    headgear: "cap",
    expression: "smile",
    hairColor: "#463124",
    skinColor: "#f3c59b",
    jacketColor: "#2b6fd6",
    trimColor: "#f5bd2e",
    dialogue: "Ready to explore Starter Town with my X Droid!",
    builtinPortrait: null,
    builtinSprite: "hero",
    isStarter: true,
  },
  {
    id: "char-kai",
    name: "Kai",
    role: "Mechanic",
    headgear: "goggles",
    expression: "smirk",
    hairColor: "#7c4724",
    skinColor: "#f2c195",
    jacketColor: "#2b64be",
    trimColor: "#e87822",
    dialogue: "Ready to test Crosser at the Arena?",
    builtinPortrait: "mechanic",
    builtinSprite: "mechanic",
    isStarter: true,
  },
  {
    id: "char-voss",
    name: "Dr. Voss",
    role: "Researcher",
    headgear: "headband",
    expression: "focused",
    hairColor: "#24344d",
    skinColor: "#f4cca5",
    jacketColor: "#e7edf5",
    trimColor: "#3578d4",
    dialogue: "Welcome to the X Droids LAB! Mix modular parts anytime.",
    builtinPortrait: "researcher",
    builtinSprite: "researcher",
    isStarter: true,
  },
  {
    id: "char-mina",
    name: "Mina",
    role: "Townsfolk",
    headgear: "bob",
    expression: "smile",
    hairColor: "#8b4a2b",
    skinColor: "#f5cba3",
    jacketColor: "#e5a624",
    trimColor: "#2d64b8",
    dialogue: "The plaza fountain sparkles in the sun today!",
    builtinPortrait: "townsfolk",
    builtinSprite: "townsfolk",
    isStarter: true,
  },
];

export const DEFAULT_DROIDS = [
  {
    id: "droid-crosser",
    name: "Crosser",
    role: "Ranged",
    parts: { hd: "crosser", la: "crosser", ra: "crosser", lg: "crosser" },
    primaryColor: "#f4b728",
    secondaryColor: "#385c94",
    visorColor: "#3bf2e6",
    isStarter: true,
  },
  {
    id: "droid-zeta",
    name: "Zeta",
    role: "Melee",
    parts: { hd: "zeta", la: "zeta", ra: "zeta", lg: "zeta" },
    primaryColor: "#e8eef5",
    secondaryColor: "#253e73",
    visorColor: "#f03e5a",
    isStarter: true,
  },
  {
    id: "droid-grave",
    name: "Grave",
    role: "Tank",
    parts: { hd: "grave", la: "grave", ra: "grave", lg: "grave" },
    primaryColor: "#c84638",
    secondaryColor: "#383e4a",
    visorColor: "#ffbe3b",
    isStarter: true,
  },
];

export function cloneObj(o) {
  return JSON.parse(JSON.stringify(o));
}

export function loadStudioStore() {
  try {
    const raw = localStorage.getItem(STUDIO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        map: parsed.map || null,
        characters: Array.isArray(parsed.characters) && parsed.characters.length ? parsed.characters : cloneObj(DEFAULT_CHARACTERS),
        droids: Array.isArray(parsed.droids) && parsed.droids.length ? parsed.droids : cloneObj(DEFAULT_DROIDS),
        activeHeroId: parsed.activeHeroId || "char-hero",
        activeCompanionId: parsed.activeCompanionId || "droid-crosser",
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    map: null,
    characters: cloneObj(DEFAULT_CHARACTERS),
    droids: cloneObj(DEFAULT_DROIDS),
    activeHeroId: "char-hero",
    activeCompanionId: "droid-crosser",
  };
}

export function saveStudioStore(store) {
  try {
    localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify({
      version: "1.1",
      map: store.map,
      characters: store.characters,
      droids: store.droids,
      activeHeroId: store.activeHeroId,
      activeCompanionId: store.activeCompanionId,
    }));
    return true;
  } catch {
    return false;
  }
}

export function buildStudioExportJSON(store) {
  return {
    version: "1.1",
    studio: "X Droids Studio",
    map: store.map,
    characters: store.characters,
    droids: store.droids,
    activeHeroId: store.activeHeroId,
    activeCompanionId: store.activeCompanionId,
  };
}

export function parseStudioImportJSON(rawObj, normalizeMapData) {
  if (!rawObj || typeof rawObj !== "object") {
    throw new Error("Invalid JSON object");
  }
  if (rawObj.map && typeof rawObj.map === "object") {
    const map = normalizeMapData(rawObj.map);
    const characters = Array.isArray(rawObj.characters) && rawObj.characters.length ? rawObj.characters : null;
    const droids = Array.isArray(rawObj.droids) && rawObj.droids.length ? rawObj.droids : null;
    return {
      isUnified: true,
      map,
      characters,
      droids,
      activeHeroId: rawObj.activeHeroId || null,
      activeCompanionId: rawObj.activeCompanionId || null,
    };
  }
  return {
    isUnified: false,
    map: normalizeMapData(rawObj),
    characters: null,
    droids: null,
    activeHeroId: null,
    activeCompanionId: null,
  };
}
