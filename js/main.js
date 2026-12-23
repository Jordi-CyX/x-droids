// X Droids Alpha 1.1 — Main Controller, Story Flow, Cutscene, Droid Deck, Overworld BGM & Save System
import { loadAllAssets, getCompositeDroidCanvas } from "./assets.js";
import {
  ARCHETYPES,
  TERRAINS,
  STARTER_IDS,
  INTRO_CUTSCENE_BEATS,
  COLOSSEUM_ROUNDS,
  getRivalStarter,
  getPartStats,
  getTerrainBonus,
} from "./data.js";
import { OverworldEngine } from "./overworld.js";
import { BattleEngine } from "./battle.js";
import { IntroCutsceneEngine } from "./intro.js";

const SAVE_KEY = "xdroids_alpha11_save";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const ui = {
  loading: document.getElementById("loading-screen"),
  title: document.getElementById("title-screen"),
  btnNew: document.getElementById("btn-new-game"),
  btnCont: document.getElementById("btn-continue"),
  btnWatchIntro: document.getElementById("btn-watch-intro"),
  hud: document.getElementById("overworld-hud"),
  hudZone: document.getElementById("hud-zone"),
  hudObj: document.getElementById("hud-objective"),
  btnDeck: document.getElementById("btn-open-deck"),
  btnMute: document.getElementById("btn-mute"),
  btnSkip: document.getElementById("btn-skip-cutscene"),
  dlgBox: document.getElementById("dialogue-box"),
  dlgPortrait: document.getElementById("dlg-portrait"),
  dlgSpeaker: document.getElementById("dlg-speaker"),
  dlgText: document.getElementById("dlg-text"),
  starterModal: document.getElementById("starter-modal"),
  starterGrid: document.getElementById("starter-grid"),
  btnCloseStarter: document.getElementById("btn-close-starter"),
  battleCmd: document.getElementById("battle-cmd"),
  battleCmdTitle: document.getElementById("battle-cmd-title"),
  battleCmdBtns: document.getElementById("battle-cmd-buttons"),
  battleCmdSub: document.getElementById("battle-cmd-sub"),
  battleCmdAnalyse: document.getElementById("battle-cmd-analyse"),
  battleGbaBox: document.getElementById("battle-gba-box"),
  battleGbaSpeaker: document.getElementById("battle-gba-speaker"),
  battleGbaTerrain: document.getElementById("battle-gba-terrain"),
  battleGbaText: document.getElementById("battle-gba-text"),
  btnCmdBack: document.getElementById("btn-cmd-back"),
  cmdOdWrap: document.getElementById("cmd-od-wrap"),
  cmdOdFill: document.getElementById("cmd-od-fill"),
  cmdOdVal: document.getElementById("cmd-od-val"),
  btnCycleTarget: document.getElementById("btn-cycle-target"),
  resultModal: document.getElementById("battle-result-modal"),
  resultTitle: document.getElementById("result-title"),
  resultSub: document.getElementById("result-sub"),
  resultLoot: document.getElementById("result-loot"),
  btnResultContinue: document.getElementById("btn-result-continue"),
  bayModal: document.getElementById("bay-modal"),
  bayPreview: document.getElementById("bay-preview-canvas"),
  bayStats: document.getElementById("bay-stats"),
  baySlots: document.getElementById("bay-slots"),
  btnCloseBay: document.getElementById("btn-close-bay"),
  colosseumModal: document.getElementById("colosseum-modal"),
  colosseumRounds: document.getElementById("colosseum-rounds"),
  btnCloseColosseum: document.getElementById("btn-close-colosseum"),
};

let assets = null;
let overworld = null;
let battle = null;
let introEngine = null;
let introReturnTo = "title"; // "title" | "story"
let mode = "loading"; // "loading" | "hype_intro" | "title" | "cutscene" | "overworld" | "battle"
let cutsceneIndex = 0;
let cutsceneTime = 0;
let dialogueQueue = [];
let onDialogueComplete = null;
let activeBattleMeta = null;
let desiredTrack = "town";

const input = { up: false, down: false, left: false, right: false };

function defaultState() {
  return {
    scene: "bedroom",
    mayaCommRead: false,
    starterId: null,
    hasDeck: false,
    droidParts: { hd: "crosser", la: "crosser", ra: "crosser", lg: "crosser" },
    inventory: { hd: [], la: [], ra: [], lg: [] },
    rivalDefeated: false,
    colosseumCleared: 0, // 0, 1, 2, 3
  };
}

let state = defaultState();

function saveState() {
  try {
    const playerPos = overworld
      ? { x: Math.round(overworld.player.x), y: Math.round(overworld.player.y), dir: overworld.player.dir }
      : state.playerPos || null;
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, scene: overworld?.scene || state.scene, playerPos }));
  } catch {}
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = { ...defaultState(), ...JSON.parse(raw) };
    if (parsed.starterId && parsed.hasDeck === undefined) parsed.hasDeck = true;
    return parsed;
  } catch {
    return null;
  }
}

function unlockAudioNow() {
  try {
    const a = window.XD_AUDIO;
    if (!a) return;
    a.unlock();
    if (desiredTrack && !a.muted) {
      a.startMusic(desiredTrack);
    }
  } catch {}
}

function audioPlay(track, restart = false) {
  desiredTrack = track;
  try {
    const a = window.XD_AUDIO;
    if (a) {
      a.unlock();
      a.startMusic(track, restart);
    }
  } catch {}
}

function audioSfx(name) {
  try {
    const a = window.XD_AUDIO;
    if (a && typeof a.playSfx === "function") {
      a.playSfx(name);
    }
  } catch {}
}

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(320, Math.round(rect.width));
  canvas.height = Math.max(240, Math.round(rect.height));
}

function isModalOpen() {
  return (
    ui.starterModal.classList.contains("visible") ||
    ui.bayModal.classList.contains("visible") ||
    ui.colosseumModal.classList.contains("visible") ||
    ui.resultModal.classList.contains("visible")
  );
}

function updateHud() {
  const showHud = mode === "overworld";
  ui.hud.classList.toggle("hidden", !showHud);
  if (!showHud) return;

  const zoneNames = {
    bedroom: "YOUR BEDROOM",
    town: "STARTER TOWN",
    lab: "MAYA'S LAB",
    colosseum: "COLOSSEUM LOBBY",
  };
  ui.hudZone.textContent = zoneNames[overworld.scene] || "STARTER TOWN";

  let obj = "Read Maya's message on your Comm-Terminal";
  if (state.mayaCommRead && !state.starterId) obj = "Visit Maya in her LAB (West Starter Town)";
  else if (state.starterId && !state.rivalDefeated) obj = "Meet Rival Kai on Droid Plaza for your 1st Battle!";
  else if (state.rivalDefeated && state.colosseumCleared < 3) obj = `Enter the Colosseum Archway (Round ${state.colosseumCleared + 1}/3)`;
  else if (state.colosseumCleared >= 3) obj = "Colosseum Champion! Customize in your Droid Deck or Rematch!";

  ui.hudObj.textContent = obj;
  // DECK button ONLY appears after Maya hands you your Droid Deck!
  ui.btnDeck.classList.toggle("hidden", !state.hasDeck);
}

// ============================================================
// DIALOGUE SYSTEM (Golden 32-Bit GBA Box)
// ============================================================
function showDialogue(lines, onDone = null) {
  dialogueQueue = [...lines];
  onDialogueComplete = onDone;
  renderNextDialogue();
}

function renderNextDialogue() {
  if (dialogueQueue.length === 0) {
    ui.dlgBox.classList.add("hidden");
    const cb = onDialogueComplete;
    onDialogueComplete = null;
    if (cb) cb();
    return;
  }
  const line = dialogueQueue[0];
  ui.dlgBox.classList.remove("hidden");
  ui.dlgSpeaker.textContent = line.speaker || "";
  ui.dlgText.textContent = line.text || "";

  if (line.portrait && assets.portraits[line.portrait]) {
    ui.dlgPortrait.src = assets.portraits[line.portrait].src;
    ui.dlgPortrait.classList.remove("hidden");
  } else {
    ui.dlgPortrait.classList.add("hidden");
  }
}

function advanceDialogue() {
  if (dialogueQueue.length === 0) return false;
  audioSfx("click");
  dialogueQueue.shift();
  renderNextDialogue();
  return true;
}

// ============================================================
// HYPE OPENING CUTSCENE (2000s Anime-Arcade Attract + Roster Montage)
// ============================================================
function startHypeIntro(returnTo = "title") {
  introReturnTo = returnTo;
  mode = "hype_intro";
  ui.title.classList.remove("visible", "flash-reveal");
  ui.hud.classList.add("hidden");
  ui.dlgBox.classList.add("hidden");
  ui.btnSkip.classList.remove("hidden");
  if (!introEngine) {
    introEngine = new IntroCutsceneEngine(assets, {
      onSfx: (s) => audioSfx(s),
      onHpDrain: (ms) => { try { window.XD_AUDIO?.playHpDrainSfx(ms); } catch {} },
      onComplete: () => finishHypeIntro(),
    });
  } else {
    introEngine.reset();
  }
  audioPlay("intro_hype", true);
}

function finishHypeIntro() {
  if (mode !== "hype_intro") return;
  ui.btnSkip.classList.add("hidden");
  if (introReturnTo === "story") {
    startIntroCutscene();
  } else {
    mode = "title";
    ui.title.classList.add("visible", "flash-reveal");
    audioPlay("town");
  }
}

// ============================================================
// STORY INTRO BEATS (2-beat concise setup before Bedroom)
// ============================================================
function startIntroCutscene() {
  mode = "cutscene";
  cutsceneIndex = 0;
  cutsceneTime = 0;
  ui.title.classList.remove("visible");
  ui.btnSkip.classList.remove("hidden");
  audioPlay("town");
  showCutsceneBeat();
}

function showCutsceneBeat() {
  const beat = INTRO_CUTSCENE_BEATS[cutsceneIndex];
  if (!beat) {
    finishIntroCutscene();
    return;
  }
  ui.dlgBox.classList.remove("hidden");
  ui.dlgSpeaker.textContent = beat.speaker;
  ui.dlgText.textContent = beat.text;
  if (beat.portrait && assets.portraits[beat.portrait]) {
    ui.dlgPortrait.src = assets.portraits[beat.portrait].src;
    ui.dlgPortrait.classList.remove("hidden");
  } else {
    ui.dlgPortrait.classList.add("hidden");
  }
}

function advanceCutscene() {
  if (mode !== "cutscene") return;
  audioSfx("click");
  cutsceneIndex++;
  cutsceneTime = 0;
  showCutsceneBeat();
}

function finishIntroCutscene() {
  ui.btnSkip.classList.add("hidden");
  ui.dlgBox.classList.add("hidden");
  enterOverworld("bedroom");
  setTimeout(() => {
    if (mode === "overworld" && overworld.scene === "bedroom" && !state.mayaCommRead) {
      triggerMayaBedroomComm();
    }
  }, 350);
}

function triggerMayaBedroomComm() {
  state.mayaCommRead = true;
  saveState();
  updateHud();
  showDialogue([
    {
      speaker: "COMM-TERMINAL — MAYA",
      portrait: "maya",
      text: "Hey! Good morning! Your brand-new X Droid AI Core just finished calibrating here at my Lab!",
    },
    {
      speaker: "COMM-TERMINAL — MAYA",
      portrait: "maya",
      text: "Head downstairs into Starter Town and come straight to my LAB on the west side of Droid Plaza. You get to pick your first X Droid!",
    },
  ]);
}

// ============================================================
// OVERWORLD & STORY FLOW
// ============================================================
function enterOverworld(sceneId, spawnOverride = null) {
  mode = "overworld";
  battle = null;
  ui.title.classList.remove("visible");
  ui.battleCmd.classList.add("hidden");
  ui.battleGbaBox?.classList.add("hidden");
  overworld.enterScene(sceneId, spawnOverride);
  state.scene = sceneId;
  saveState();
  updateHud();
  audioPlay("town");
}

function openStarterPicker(highlightId = "crosser") {
  ui.starterGrid.innerHTML = "";
  for (const id of STARTER_IDS) {
    const a = ARCHETYPES[id];
    const card = document.createElement("div");
    card.className = "starter-card" + (id === highlightId ? " highlighted" : "");
    card.innerHTML = `
      <img src="map-builder/assets/droids/${id}/full.png" alt="${a.name}" class="pixel-art" />
      <h3>${a.name.toUpperCase()}</h3>
      <div class="starter-role">${a.role}</div>
      <div style="font-size:12px;color:#D6D5DB;">${a.tagline}</div>
      <div class="starter-stats">
        <div><b>HD:</b> ${a.parts.hd.name} (HP ${a.parts.hd.hp}, PWR ${a.parts.hd.power})</div>
        <div><b>LA:</b> ${a.parts.la.name} (HP ${a.parts.la.hp}, PWR ${a.parts.la.power})</div>
        <div><b>RA:</b> ${a.parts.ra.name} (HP ${a.parts.ra.hp}, PWR ${a.parts.ra.power})</div>
        <div><b>LG:</b> ${a.parts.lg.name} (HP ${a.parts.lg.hp}, SPD ${Math.round(a.parts.lg.speed * 100)})</div>
      </div>
      <button class="gba-btn primary" data-pick="${id}">CHOOSE ${a.name.toUpperCase()}</button>
    `;
    card.querySelector("button").addEventListener("click", () => chooseStarter(id));
    ui.starterGrid.appendChild(card);
  }
  ui.starterModal.classList.add("visible");
}

function chooseStarter(id) {
  state.starterId = id;
  state.hasDeck = true;
  state.droidParts = { hd: id, la: id, ra: id, lg: id };
  for (const slot of ["hd", "la", "ra", "lg"]) {
    if (!state.inventory[slot].includes(id)) state.inventory[slot].push(id);
  }
  saveState();
  ui.starterModal.classList.remove("visible");
  updateHud();
  audioSfx("loot");
  const a = ARCHETYPES[id];
  showDialogue([
    {
      speaker: "MAYA",
      portrait: "maya",
      text: `Awesome choice! ${a.name} is now linked to your AI Core and will walk right beside you!`,
    },
    {
      speaker: "MAYA",
      portrait: "maya",
      text: "Here's your Droid Deck too—tap DECK anytime to inspect your squad or swap X Droid parts!",
    },
    {
      speaker: "MAYA",
      portrait: "maya",
      text: "Step outside onto Droid Plaza — I bet your rival Kai is already waiting to challenge you to your first X Droid Battle!",
    },
  ]);
}

function triggerRivalChallenge() {
  if (!state.starterId) {
    showDialogue([
      {
        speaker: "KAI",
        portrait: "spiky",
        text: "Yo! Don't tell me you haven't picked your X Droid yet! Go see Maya in her LAB first, then come face me on Droid Plaza!",
      },
    ]);
    return;
  }
  const rivalArch = getRivalStarter(state.starterId);
  const rivalName = ARCHETYPES[rivalArch].name;
  const lines = state.rivalDefeated
    ? [
        { speaker: "KAI", portrait: "spiky", text: `Ready for a CrossBattle rematch? My ${rivalName} won't go down easy this time!` },
      ]
    : [
        { speaker: "KAI", portrait: "spiky", text: "Hold it! So Maya finally gave you your first X Droid, huh?" },
        { speaker: "KAI", portrait: "spiky", text: `I'm not letting you into the Colosseum without a real test! CrossBattle time — go, ${rivalName}!` },
      ];

  showDialogue(lines, () => {
    startBattle({
      type: "rival",
      terrain: "STREET",
      enemyTamerName: "Rival Kai",
      enemyPortrait: "spiky",
      playerTeam: [
        { name: ARCHETYPES[state.droidParts.hd].name, parts: { ...state.droidParts }, scale: 1.0 },
      ],
      enemyTeam: [
        { name: rivalName, parts: { hd: rivalArch, la: rivalArch, ra: rivalArch, lg: rivalArch }, scale: 0.88 },
      ],
      lootPool: [rivalArch],
    });
  });
}

// ============================================================
// COLOSSEUM CIRCUIT
// ============================================================
function openColosseumModal() {
  ui.colosseumRounds.innerHTML = "";
  for (const r of COLOSSEUM_ROUNDS) {
    const unlocked = r.round <= state.colosseumCleared + 1;
    const cleared = r.round <= state.colosseumCleared;
    const card = document.createElement("div");
    card.className = "round-card" + (cleared ? " cleared" : "");
    card.innerHTML = `
      <div class="round-head">
        <img src="map-builder/assets/characters/portrait_${r.portrait}.png" alt="${r.opponentName}" class="pixel-art" />
        <div>
          <div style="font-size:11px;font-weight:900;color:#FCC43C;">${r.title}</div>
          <div style="font-size:15px;font-weight:900;">${r.opponentName}</div>
          <div style="font-size:11px;color:${cleared ? "#FCC43C" : "#426FC1"};font-weight:800;">
            ${cleared ? "CLEARED" : unlocked ? "READY" : "LOCKED"}
          </div>
        </div>
      </div>
      <div style="font-size:12px;color:#D6D5DB;">Squad: ${r.enemies.map((e) => e.name).join(" + ")}</div>
      <button class="gba-btn ${unlocked ? "primary" : "secondary"}" ${unlocked ? "" : "disabled"}>
        ${cleared ? "REMATCH" : unlocked ? "ENTER ARENA" : "LOCKED"}
      </button>
    `;
    if (unlocked) {
      card.querySelector("button").addEventListener("click", () => {
        ui.colosseumModal.classList.remove("visible");
        showDialogue([{ speaker: r.opponentName.toUpperCase(), portrait: r.portrait, text: r.intro }], () => {
          startBattle({
            type: "colosseum",
            terrain: r.terrain || "COLOSSEUM",
            roundDef: r,
            enemyTamerName: r.opponentName,
            enemyPortrait: r.portrait,
            playerTeam: [
              { name: ARCHETYPES[state.droidParts.hd].name, parts: { ...state.droidParts }, scale: 1.04 },
              ...(r.allyLoaners || []),
            ],
            enemyTeam: r.enemies,
            lootPool: r.lootPool,
          });
        });
      });
    }
    ui.colosseumRounds.appendChild(card);
  }
  ui.colosseumModal.classList.add("visible");
}

// ============================================================
// DROID DECK (Modular Part Swapper)
// ============================================================
function openDroidDeck() {
  if (!state.hasDeck) return;
  renderDroidDeck();
  ui.bayModal.classList.add("visible");
}

function renderDroidDeck() {
  const pCtx = ui.bayPreview.getContext("2d");
  pCtx.imageSmoothingEnabled = false;
  pCtx.clearRect(0, 0, 128, 128);
  const comp = getCompositeDroidCanvas(assets, state.droidParts, {});
  pCtx.drawImage(comp, 0, 0, 128, 128);

  const hd = getPartStats(state.droidParts.hd, "hd");
  const la = getPartStats(state.droidParts.la, "la");
  const ra = getPartStats(state.droidParts.ra, "ra");
  const lg = getPartStats(state.droidParts.lg, "lg");
  const totalHp = hd.hp + la.hp + ra.hp + lg.hp;

  ui.bayStats.innerHTML = `
    <div><b>TOTAL ARMOR HP:</b> ${totalHp}</div>
    <div><b>HEAD:</b> ${hd.name} (PWR ${hd.power})</div>
    <div><b>L-ARM:</b> ${la.name} (PWR ${la.power})</div>
    <div><b>R-ARM:</b> ${ra.name} (PWR ${ra.power})</div>
    <div><b>LEGS:</b> ${lg.name} (SPD ${Math.round(lg.speed * 100)})</div>
  `;

  ui.baySlots.innerHTML = "";
  const slotLabels = [
    ["hd", "HEAD PART"],
    ["la", "LEFT ARM PART"],
    ["ra", "RIGHT ARM PART"],
    ["lg", "LEGS PART"],
  ];
  for (const [slot, title] of slotLabels) {
    const owned = state.inventory[slot].length ? state.inventory[slot] : [state.droidParts[slot]];
    const grp = document.createElement("div");
    grp.className = "bay-slot-group";
    grp.innerHTML = `<div class="bay-slot-title">${title}</div><div class="bay-part-pills"></div>`;
    const pills = grp.querySelector(".bay-part-pills");
    for (const archId of owned) {
      const st = getPartStats(archId, slot);
      const btn = document.createElement("button");
      btn.className = "part-pill" + (state.droidParts[slot] === archId ? " active" : "");
      btn.textContent = `${ARCHETYPES[archId].name} — ${st.name}`;
      btn.addEventListener("click", () => {
        state.droidParts[slot] = archId;
        saveState();
        audioSfx("snap");
        renderDroidDeck();
      });
      pills.appendChild(btn);
    }
    ui.baySlots.appendChild(grp);
  }
}

// ============================================================
// BATTLE LAUNCH & RESULT
// ============================================================
function startBattle(meta) {
  mode = "battle";
  activeBattleMeta = meta;
  ui.title.classList.remove("visible");
  ui.hud.classList.add("hidden");
  ui.battleCmd.classList.add("hidden");
  ui.battleCmdSub.classList.add("hidden");
  ui.battleGbaBox?.classList.remove("hidden");
  audioPlay("crossbattle", true);

  let cmdState = { droid: null, foes: [], allies: [], selectedSlot: null, targetId: null, view: "root" };

  const updateTargetBtn = (foes, selectedId) => {
    const showCycle = foes.length > 1 && cmdState.view !== "analyse";
    ui.btnCycleTarget.classList.toggle("hidden", !showCycle);
    if (!showCycle) return;
    const idx = Math.max(0, foes.findIndex((f) => f.id === selectedId)) + 1;
    const isTouchOrNarrow =
      window.innerWidth <= 640 || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    ui.btnCycleTarget.textContent = isTouchOrNarrow
      ? `TARGET: ${idx}/${foes.length} ▸`
      : `TARGET ${idx}/${foes.length} (TAB) ▸`;
  };

  const updateOverdriveMeter = (droid) => {
    if (!droid || !ui.cmdOdWrap) return;
    const od = Math.max(0, Math.min(100, Math.round(droid.overdrive || 0)));
    ui.cmdOdFill.style.width = `${od}%`;
    ui.cmdOdVal.textContent = `${od}%`;
    ui.cmdOdWrap.classList.toggle("od-ready", od >= 100);
  };

  const renderAnalysePanel = () => {
    if (!battle) return;
    battle.revealEnemyLeader("analyse");
    const enemies = battle.getEnemies();
    ui.battleCmdAnalyse.innerHTML = "";

    const banner = document.createElement("div");
    banner.className = "analyse-banner";
    banner.innerHTML = `<span>ENEMY ANALYSIS · TERRAIN: ${battle.terrain.label} (${enemies.filter((e) => !e.ko).length}/${enemies.length} ACTIVE)</span><span class="analyse-free-tag">LEADER REVEALED · FREE</span>`;
    ui.battleCmdAnalyse.appendChild(banner);

    const grid = document.createElement("div");
    grid.className = "analyse-grid";

    for (const enemy of enemies) {
      const isLeader = Boolean(enemy.isLeader);
      const card = document.createElement("div");
      card.className = "analyse-card" + (enemy.ko ? " is-ko" : "") + (isLeader ? " is-leader" : "");

      const sprCanvas = getCompositeDroidCanvas(assets, enemy.parts, enemy.broken);
      const sprUrl = sprCanvas.toDataURL();

      const partDefs = [
        ["hd", "HEAD"],
        ["la", "L-ARM"],
        ["ra", "R-ARM"],
        ["lg", "LEGS"],
      ];
      const partsHtml = partDefs
        .map(([slot, lbl]) => {
          const cur = enemy.hp[slot];
          const max = enemy.maxHp[slot];
          const broken = enemy.broken[slot] || cur <= 0;
          const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((cur / max) * 100))) : 0;
          const lowCls = broken || pct <= 25 ? " low" : "";
          return `
            <div class="analyse-part-row">
              <div class="analyse-part-top">
                <span class="analyse-part-lbl">${lbl}</span>
                <span class="analyse-part-hp ${broken ? "broken" : ""}">${broken ? "BROKEN" : `${cur}/${max}`}</span>
              </div>
              <div class="analyse-bar-track">
                <div class="analyse-bar-fill${lowCls}" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join("");

      const grade = enemy.terrainMod?.grade || "B";
      const gradeCls = grade === "S" ? " grade-s" : grade === "C" ? " grade-c" : "";
      const leaderHtml = isLeader ? '<span class="analyse-leader-badge">★ LEADER</span>' : "";
      card.innerHTML = `
        <div class="analyse-card-head">
          <img class="analyse-sprite" src="${sprUrl}" alt="${enemy.name}" />
          <div class="analyse-meta">
            <div class="analyse-name-row">
              <div class="analyse-name">${enemy.name.toUpperCase()}</div>
              ${leaderHtml}
            </div>
            <div class="analyse-sub-row">
              <div class="analyse-status ${enemy.ko ? "ko" : ""}">${enemy.ko ? "DEFEATED (KO)" : isLeader ? "LEADER — KO TO WIN" : "SQUAD UNIT"}</div>
              <span class="analyse-terrain-badge${gradeCls}">${(enemy.legType || "Biped").toUpperCase()} [${grade}]</span>
            </div>
          </div>
        </div>
        <div class="analyse-parts">${partsHtml}</div>
      `;
      grid.appendChild(card);
    }

    ui.battleCmdAnalyse.appendChild(grid);
  };

  const renderSubPicker = () => {
    const { droid, foes, allies, selectedSlot, view } = cmdState;
    if (!droid) {
      ui.battleCmdSub.classList.add("hidden");
      ui.battleCmdSub.innerHTML = "";
      return;
    }

    if (view === "overdrive_target") {
      ui.battleCmdSub.innerHTML = "";
      ui.battleCmdSub.classList.remove("hidden");
      const lbl = document.createElement("span");
      lbl.className = "cmd-sub-label";
      lbl.textContent = "OVERDRIVE TARGET:";
      ui.battleCmdSub.appendChild(lbl);
      for (const foe of foes) {
        const b = document.createElement("button");
        b.className = "cmd-sub-btn" + (foe.id === cmdState.targetId ? " active" : "");
        b.innerHTML = `<span class="cmd-sub-txt">${foe.name.toUpperCase()}</span>`;
        b.addEventListener("click", () => battle.selectOverdriveCommand(foe.id));
        ui.battleCmdSub.appendChild(b);
      }
      return;
    }

    if (view !== "attack" || !selectedSlot) {
      ui.battleCmdSub.classList.add("hidden");
      ui.battleCmdSub.innerHTML = "";
      return;
    }

    const st = getPartStats(droid.parts[selectedSlot], selectedSlot);
    ui.battleCmdSub.innerHTML = "";
    ui.battleCmdSub.classList.remove("hidden");

    // 1. REPAIR -> pick ally bot
    if (st.type === "Repair") {
      const lbl = document.createElement("span");
      lbl.className = "cmd-sub-label";
      lbl.textContent = "REPAIR ALLY:";
      ui.battleCmdSub.appendChild(lbl);
      for (const ally of allies) {
        const b = document.createElement("button");
        b.className = "cmd-sub-btn repair-pick";
        b.innerHTML = `<span class="cmd-sub-txt">${ally.name.toUpperCase()}</span>`;
        b.addEventListener("click", () => battle.selectPlayerCommand(selectedSlot, ally.id, null));
        ui.battleCmdSub.appendChild(b);
      }
      return;
    }

    // 2. RANDOM HIT with 2+ enemies -> pick enemy bot
    if (!st.aim) {
      const lbl = document.createElement("span");
      lbl.className = "cmd-sub-label";
      lbl.textContent = "TARGET BOT:";
      ui.battleCmdSub.appendChild(lbl);
      for (const foe of foes) {
        const b = document.createElement("button");
        b.className = "cmd-sub-btn" + (foe.id === cmdState.targetId ? " active" : "");
        b.innerHTML = `<span class="cmd-sub-txt">${foe.name.toUpperCase()}</span>`;
        b.addEventListener("click", () => battle.selectPlayerCommand(selectedSlot, foe.id, null));
        ui.battleCmdSub.appendChild(b);
      }
      return;
    }

    // 3. AIM PART -> pick enemy bot (if 2+) AND pick target part (HD / LA / RA / LG) with ARMOR GUARD nerf!
    if (foes.length > 1) {
      const botWrap = document.createElement("div");
      botWrap.className = "cmd-sub-row";
      const botLbl = document.createElement("span");
      botLbl.className = "cmd-sub-label";
      botLbl.textContent = "BOT:";
      botWrap.appendChild(botLbl);
      for (const foe of foes) {
        const b = document.createElement("button");
        b.className = "cmd-sub-btn bot-tab" + (foe.id === cmdState.targetId ? " active" : "");
        b.innerHTML = `<span class="cmd-sub-txt">${foe.name.toUpperCase()}</span>`;
        b.addEventListener("click", () => {
          cmdState.targetId = foe.id;
          battle.setSelectedTarget(foe.id);
          renderSubPicker();
        });
        botWrap.appendChild(b);
      }
      ui.battleCmdSub.appendChild(botWrap);
    }

    const activeFoe = foes.find((f) => f.id === cmdState.targetId) || foes[0];
    const headGuarded = battle.isHeadGuarded(activeFoe);

    const partRow = document.createElement("div");
    partRow.className = "cmd-sub-row";
    const lbl = document.createElement("span");
    lbl.className = "cmd-sub-label";
    lbl.textContent = "AIM TARGET:";
    partRow.appendChild(lbl);

    for (const [pslot, plabel] of [["hd", "HD"], ["la", "LA"], ["ra", "RA"], ["lg", "LG"]]) {
      const isBroken = activeFoe.broken[pslot];
      const b = document.createElement("button");
      b.className = "cmd-sub-btn part-pick" + (pslot === "hd" && headGuarded && !isBroken ? " guarded" : "");
      b.disabled = isBroken;
      if (isBroken) {
        b.innerHTML = `<span class="cmd-sub-txt">${plabel} X</span>`;
      } else if (pslot === "hd" && headGuarded) {
        b.innerHTML = `<span class="cmd-sub-txt">HD -50%</span>`;
        b.title = "ARMOR GUARD: Break enemy arms first for full Head damage!";
      } else {
        b.innerHTML = `<span class="cmd-sub-txt">${plabel}</span>`;
      }
      b.addEventListener("click", () => battle.selectPlayerCommand(selectedSlot, activeFoe.id, pslot));
      partRow.appendChild(b);
    }
    ui.battleCmdSub.appendChild(partRow);
  };

  const handlePartClick = (slot) => {
    const { droid, foes, allies } = cmdState;
    if (!droid) return;
    if (droid.broken[slot]) return;
    if (slot === "hd" && droid.headAmmo <= 0) return;

    const st = getPartStats(droid.parts[slot], slot);

    // GUARD / SHIELD or TACTICAL SCAN: instant launch!
    if (st.type === "Shield" || st.guard || st.type === "Scan" || st.scan) {
      battle.selectPlayerCommand(slot, droid.id, null);
      return;
    }

    // REPAIR: instant launch if solo, else pick ally
    if (st.type === "Repair") {
      if (allies.length <= 1) {
        battle.selectPlayerCommand(slot, droid.id, null);
        return;
      }
      cmdState.selectedSlot = slot;
      renderCommandView();
      return;
    }

    // RANDOM HIT: instant launch in 1v1, else pick enemy bot
    if (!st.aim) {
      if (foes.length <= 1) {
        battle.selectPlayerCommand(slot, foes[0].id, null);
        return;
      }
      cmdState.selectedSlot = slot;
      renderCommandView();
      return;
    }

    // AIM PART: always open inline AIM TARGET (HD / LA / RA / LG + enemy bot if 2+)
    cmdState.selectedSlot = slot;
    renderCommandView();
  };

  const renderRootButtons = () => {
    const { droid, foes } = cmdState;
    if (!droid) return;
    const od = Math.max(0, Math.min(100, Math.round(droid.overdrive || 0)));
    const odReady = od >= 100;
    ui.battleCmdBtns.innerHTML = "";

    const btnAttack = document.createElement("button");
    btnAttack.className = "cmd-root-btn root-attack";
    btnAttack.dataset.action = "attack";
    btnAttack.innerHTML = `
      <span class="cmd-root-title">ATTACK</span>
      <span class="cmd-root-sub">SELECT PART</span>
    `;
    btnAttack.addEventListener("click", () => {
      audioSfx("reticle");
      cmdState.view = "attack";
      cmdState.selectedSlot = null;
      renderCommandView();
    });

    const btnCharge = document.createElement("button");
    btnCharge.className = "cmd-root-btn " + (odReady ? "root-overdrive" : "root-charge");
    btnCharge.dataset.action = odReady ? "overdrive" : "charge";
    btnCharge.innerHTML = odReady
      ? `<span class="cmd-root-title">OVERDRIVE!</span><span class="cmd-root-sub">X-CORE STRIKE</span>`
      : `<span class="cmd-root-title">CHARGE</span><span class="cmd-root-sub">+50% OVERDRIVE</span>`;
    btnCharge.addEventListener("click", () => {
      if (odReady) {
        if (foes.length <= 1) {
          battle.selectOverdriveCommand(foes[0]?.id || null);
        } else {
          audioSfx("reticle");
          cmdState.view = "overdrive_target";
          renderCommandView();
        }
      } else {
        battle.selectChargeCommand();
      }
    });

    const btnAnalyse = document.createElement("button");
    btnAnalyse.className = "cmd-root-btn root-analyse";
    btnAnalyse.dataset.action = "analyse";
    btnAnalyse.innerHTML = `
      <span class="cmd-root-title">ANALYSE</span>
      <span class="cmd-root-sub">ENEMY HP · FREE</span>
    `;
    btnAnalyse.addEventListener("click", () => {
      audioSfx("reticle");
      cmdState.view = "analyse";
      cmdState.selectedSlot = null;
      renderCommandView();
    });

    ui.battleCmdBtns.appendChild(btnAttack);
    ui.battleCmdBtns.appendChild(btnCharge);
    ui.battleCmdBtns.appendChild(btnAnalyse);
  };

  const renderPartButtons = () => {
    const { droid, selectedSlot } = cmdState;
    if (!droid) return;
    ui.battleCmdBtns.innerHTML = "";
    const slots = [
      ["hd", "HEAD"],
      ["la", "LEFT ARM"],
      ["ra", "RIGHT ARM"],
    ];
    for (const [slot, label] of slots) {
      const st = getPartStats(droid.parts[slot], slot);
      const broken = droid.broken[slot];
      const outOfAmmo = slot === "hd" && droid.headAmmo <= 0;
      const disabled = broken || outOfAmmo;
      const speedTier = st.speedTier || "MED";
      const speedCls = speedTier === "FAST" ? "spd-fast" : speedTier === "SLOW" ? "spd-slow" : "spd-med";
      const tacLabel = (st.tacTag || (st.type === "Repair" ? "REPAIR" : st.type === "Shield" ? "GUARD" : st.aim ? "AIM" : "SHOOT")).toUpperCase();
      const tagCls =
        st.berserk
          ? "tag-berserk"
          : st.pierce
          ? "tag-pierce"
          : st.guard || st.type === "Shield"
          ? "tag-guard"
          : st.emp || st.type === "EMP"
          ? "tag-emp"
          : st.scan || st.type === "Scan"
          ? "tag-scan"
          : st.repair || st.type === "Repair"
          ? "tag-repair"
          : st.aim
          ? "tag-aim"
          : "tag-shoot";
      const tagHtml = `<span class="cmd-tag ${tagCls}">${tacLabel}</span>`;
      const ammoHtml =
        slot === "hd"
          ? `<span class="cmd-ammo ${outOfAmmo ? "empty" : ""}">${droid.headAmmo}/${droid.maxHeadAmmo}</span>`
          : "";

      const b = document.createElement("button");
      b.className = "cmd-btn" + (selectedSlot === slot ? " selected" : "");
      b.dataset.slot = slot;
      b.disabled = disabled;
      b.innerHTML = `
        <div class="cmd-card-head">
          <span class="cmd-slot">${label}</span>
          ${ammoHtml}
        </div>
        <div class="cmd-name">${broken ? "BROKEN" : outOfAmmo ? "NO AMMO" : st.name}</div>
        <div class="cmd-card-foot">
          <span class="cmd-speed ${speedCls}">${speedTier}</span>
          ${tagHtml}
        </div>
      `;
      b.addEventListener("click", () => handlePartClick(slot));
      ui.battleCmdBtns.appendChild(b);
    }
  };

  const renderCommandView = () => {
    const { droid, foes, targetId, view } = cmdState;
    if (!droid) return;
    updateOverdriveMeter(droid);
    updateTargetBtn(foes, targetId);
    ui.btnCmdBack.classList.toggle("hidden", view === "root");
    ui.battleCmd.classList.toggle("analyse-open", view === "analyse");

    if (view === "analyse") {
      ui.battleCmdBtns.classList.add("hidden");
      ui.battleCmdSub.classList.add("hidden");
      ui.battleCmdAnalyse.classList.remove("hidden");
      renderAnalysePanel();
      return;
    }

    ui.battleCmdAnalyse.classList.add("hidden");
    ui.battleCmdBtns.classList.remove("hidden");
    if (view === "root" || view === "overdrive_target") {
      renderRootButtons();
    } else {
      renderPartButtons();
    }
    renderSubPicker();
  };

  ui.btnCmdBack.onclick = () => {
    if (cmdState.view === "root") return;
    audioSfx("reticle");
    cmdState.view = "root";
    cmdState.selectedSlot = null;
    renderCommandView();
  };

  battle = new BattleEngine(
    assets,
    {
      playerPortrait: "cap",
      enemyPortrait: meta.enemyPortrait,
      enemyTamerName: meta.enemyTamerName,
      terrain: meta.terrain || "MEADOW",
      playerTeam: meta.playerTeam,
      enemyTeam: meta.enemyTeam,
      isRivalTutorial: meta.type === "rival",
    },
    {
      onCombatLog: (speaker, text, terrainLabel) => {
        if (ui.battleGbaSpeaker) ui.battleGbaSpeaker.textContent = speaker || "CROSSBATTLE";
        if (ui.battleGbaTerrain && terrainLabel) ui.battleGbaTerrain.textContent = `TERRAIN: ${terrainLabel}`;
        if (ui.battleGbaText) ui.battleGbaText.textContent = text || "";
      },
      onSfx: (s) => audioSfx(s),
      onHpDrain: (ms) => {
        try { window.XD_AUDIO?.playHpDrainSfx(ms); } catch {}
      },
      onTargetChanged: (selectedId) => {
        if (!battle) return;
        cmdState.targetId = selectedId;
        updateTargetBtn(battle.getLiving("enemy"), selectedId);
        if (cmdState.selectedSlot) renderSubPicker();
      },
      onShowCommand: (droid, foes, allies, selectedId) => {
        cmdState = { droid, foes, allies, selectedSlot: null, targetId: selectedId, view: "root" };
        ui.battleCmdTitle.textContent = droid.name.toUpperCase();
        renderCommandView();
        ui.battleCmd.classList.remove("hidden");
      },
      onHideCommand: () => {
        cmdState.selectedSlot = null;
        cmdState.view = "root";
        ui.battleCmdSub.classList.add("hidden");
        ui.battleCmdSub.innerHTML = "";
        ui.battleCmdAnalyse.classList.add("hidden");
        ui.battleCmdAnalyse.innerHTML = "";
        ui.btnCmdBack.classList.add("hidden");
        ui.battleCmd.classList.remove("analyse-open");
        ui.battleCmd.classList.add("hidden");
      },
      onBattleEnd: (won, info) => handleBattleEnd(won, info),
    }
  );
  window.__xdDebug = { getBattle: () => battle };
}

function handleBattleEnd(won, info = {}) {
  ui.battleCmd.classList.add("hidden");
  ui.battleGbaBox?.classList.add("hidden");
  ui.resultLoot.innerHTML = "";

  if (won) {
    audioSfx("victory");
    ui.resultTitle.textContent =
      info?.reason === "leader_ko"
        ? "LEADER KO — VICTORY!"
        : info?.reason === "time_up"
        ? "TIME UP — VICTORY!"
        : "CROSSBATTLE VICTORY!";

    // Classic Winner-Takes-1-Part Loot from the defeated enemy squad!
    const enemyArchs = [
      ...new Set([
        ...(activeBattleMeta.enemyTeam || []).flatMap((e) => Object.values(e.parts || {})),
        ...(activeBattleMeta.lootPool || ["zeta"]),
      ]),
    ].filter((id) => Boolean(ARCHETYPES[id]));
    const slots = ["hd", "la", "ra", "lg"];
    const slotNames = { hd: "HEAD", la: "LEFT ARM", ra: "RIGHT ARM", lg: "LEGS" };

    const unowned = [];
    const owned = [];
    for (const arch of enemyArchs) {
      for (const slot of slots) {
        if (!state.inventory[slot].includes(arch)) unowned.push({ arch, slot, isNew: true });
        else owned.push({ arch, slot, isNew: false });
      }
    }

    const pool = unowned.length > 0 ? unowned : owned;
    const reward = pool[Math.floor(Math.random() * pool.length)] || { arch: enemyArchs[0] || "zeta", slot: "ra", isNew: false };
    const st = getPartStats(reward.arch, reward.slot);
    if (reward.isNew && !state.inventory[reward.slot].includes(reward.arch)) {
      state.inventory[reward.slot].push(reward.arch);
    }

    const statNote =
      reward.slot === "lg"
        ? `${(st.type || "Biped").toUpperCase()} · SPD ${Math.round((st.speed || 1) * 100)} · EVA ${st.evade || 15}`
        : `${(st.tacTag || st.type || "ATTACK").toUpperCase()} · PWR ${st.power || 0} · ${st.speedTier || "MED"}`;

    const lootCard = document.createElement("div");
    lootCard.className = "loot-item loot-featured";
    lootCard.innerHTML = `
      <div class="loot-badge">WINNER-TAKES-1-PART · ${reward.isNew ? "NEW PART ACQUIRED" : "SPARE PART (IN DECK)"}</div>
      <div class="loot-part-name">${ARCHETYPES[reward.arch].name.toUpperCase()} — ${st.name} (${slotNames[reward.slot]})</div>
      <div class="loot-part-meta">${statNote} · Equip in Droid Deck</div>
    `;
    ui.resultLoot.appendChild(lootCard);

    if (activeBattleMeta.type === "rival") {
      state.rivalDefeated = true;
      ui.resultSub.textContent = "You defeated Rival Kai! The Colosseum Archway north of Droid Plaza is now OPEN!";
    } else if (activeBattleMeta.type === "colosseum") {
      const r = activeBattleMeta.roundDef;
      if (r.round > state.colosseumCleared) state.colosseumCleared = r.round;
      ui.resultSub.textContent = r.victory;
    }

    saveState();
  } else {
    audioSfx("defeat");
    ui.resultTitle.textContent =
      info?.reason === "leader_ko"
        ? "LEADER KO — DEFEAT!"
        : info?.reason === "time_up"
        ? "TIME UP — DEFEAT!"
        : "DEFEAT — REGROUP!";
    ui.resultSub.textContent = "Your X Droid was repaired automatically. Swap parts in your Droid Deck and try again!";
  }

  ui.resultModal.classList.add("visible");
}

// ============================================================
// MAIN GAME LOOP
// ============================================================
let lastTs = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;

  if (mode === "hype_intro" && introEngine) {
    introEngine.update(dt);
    introEngine.render(ctx, canvas.width, canvas.height);
  } else if (mode === "cutscene") {
    cutsceneTime += dt;
    renderCutscene(ctx, canvas.width, canvas.height);
  } else if (mode === "overworld") {
    if (dialogueQueue.length === 0 && !isModalOpen()) {
      overworld.update(dt, input, state);
    }
    overworld.render(ctx, canvas.width, canvas.height, state);
  } else if (mode === "battle" && battle) {
    battle.update(dt);
    battle.render(ctx, canvas.width, canvas.height);
  } else if (mode === "title") {
    ctx.fillStyle = "#01031A";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  requestAnimationFrame(loop);
}

function renderCutscene(ctx, W, H) {
  ctx.imageSmoothingEnabled = false;
  const bg = assets.backgrounds.battle_meadow;
  ctx.drawImage(bg, 0, 0, W, H);

  ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
  ctx.fillRect(0, 0, W, H);

  const beat = INTRO_CUTSCENE_BEATS[cutsceneIndex] || INTRO_CUTSCENE_BEATS[0];

  ctx.save();
  const isNarrow = W <= 540;
  const bw = Math.min(W - (isNarrow ? 24 : 40), 560);
  const bx = (W - bw) / 2;
  const by = isNarrow ? 52 : 22;
  const bh = isNarrow ? 38 : 42;
  ctx.beginPath();
  ctx.moveTo(bx + 12, by);
  ctx.lineTo(bx + bw + 12, by);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx, by + bh);
  ctx.closePath();
  ctx.fillStyle = "rgba(0, 11, 49, 0.94)";
  ctx.fill();
  ctx.strokeStyle = "#FCC43C";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#FCC43C";
  ctx.font = isNarrow ? '900 14px "Courier New", monospace' : '900 18px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(beat.title, W / 2, by + bh / 2 + 1, bw - 16);
  ctx.restore();

  const ids = beat.showcase || ["crosser", "zeta", "grave"];
  const sprSize = Math.round(Math.min(W * 0.24, H * 0.38));
  const spacing = sprSize * 1.15;
  const startX = W / 2 - ((ids.length - 1) * spacing) / 2;
  const baseY = H * 0.44;

  ids.forEach((id, i) => {
    const bob = Math.sin(cutsceneTime * 3.2 + i * 1.1) * 7;
    const cx = startX + i * spacing;
    const cy = baseY + bob;
    ctx.drawImage(assets.edges.shadow_ellipse, cx - sprSize * 0.34, baseY + sprSize * 0.42, sprSize * 0.68, 22);
    ctx.drawImage(assets.droids[id].full, Math.round(cx - sprSize / 2), Math.round(cy - sprSize / 2), sprSize, sprSize);
  });
}

// ============================================================
// INPUT & EVENT BINDING
// ============================================================
function bindEvents() {
  const lockViewport = () => {
    if (window.scrollX !== 0 || window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    resizeCanvas();
  };
  window.addEventListener("resize", lockViewport);
  window.addEventListener("orientationchange", () => {
    lockViewport();
    setTimeout(lockViewport, 120);
  });
  window.addEventListener("scroll", () => {
    if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
  }, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", lockViewport);
    window.visualViewport.addEventListener("scroll", () => {
      if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
    });
  }

  // iOS anti-shift / scroll-lock: prevent page drag & rubber-banding outside scrollable modals
  document.addEventListener("touchmove", (e) => {
    const target = e.target;
    const allowScroll = target && target.closest && target.closest(
      ".scrollable, .modal-wide, .modal-body, #bay-modal .modal-wide, #colosseum-modal .modal-wide, #starter-modal .modal-wide"
    );
    if (!allowScroll) {
      e.preventDefault();
    }
  }, { passive: false });

  // Prevent iOS Safari pinch / gesture zoom
  const preventGesture = (e) => e.preventDefault();
  document.addEventListener("gesturestart", preventGesture, { passive: false });
  document.addEventListener("gesturechange", preventGesture, { passive: false });
  document.addEventListener("gestureend", preventGesture, { passive: false });

  // iPhone Safari & desktop first-interaction audio unlock
  const firstUnlock = () => {
    unlockAudioNow();
  };
  window.addEventListener("pointerdown", firstUnlock, { passive: true });
  window.addEventListener("touchstart", firstUnlock, { passive: true });
  window.addEventListener("keydown", firstUnlock, { passive: true });

  // Tap / Click-to-Walk on canvas (plus tap-anywhere to advance dialogue or cutscene)
  canvas.addEventListener("pointerdown", (e) => {
    unlockAudioNow();
    if (mode === "hype_intro") {
      finishHypeIntro();
      return;
    }
    if (mode === "cutscene") {
      advanceCutscene();
      return;
    }
    if (dialogueQueue.length > 0) {
      advanceDialogue();
      return;
    }
    if (mode === "overworld" && !isModalOpen()) {
      const rect = canvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
      const moved = overworld.handleTap(sx, sy, state);
      if (moved) audioSfx("step");
    }
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === "arrowup" || k === "w") input.up = true;
    if (k === "arrowdown" || k === "s") input.down = true;
    if (k === "arrowleft" || k === "a") input.left = true;
    if (k === "arrowright" || k === "d") input.right = true;

    if (k === "escape" && mode === "hype_intro") {
      e.preventDefault();
      finishHypeIntro();
      return;
    }
    if (k === " " || k === "enter" || k === "e") {
      if (mode === "hype_intro") {
        e.preventDefault();
        finishHypeIntro();
      } else if (mode === "cutscene") {
        e.preventDefault();
        advanceCutscene();
      } else if (dialogueQueue.length > 0) {
        e.preventDefault();
        advanceDialogue();
      } else if (mode === "overworld" && !isModalOpen()) {
        e.preventDefault();
        overworld.interact(state);
      }
    }

    if (k === "m" && mode === "overworld" && state.hasDeck && dialogueQueue.length === 0) {
      if (ui.bayModal.classList.contains("visible")) {
        ui.bayModal.classList.remove("visible");
      } else if (!isModalOpen()) {
        openDroidDeck();
      }
    }

    if (mode === "battle" && battle && battle.phase === "choose") {
      if (k === "1") ui.battleCmdBtns.querySelector('[data-slot="hd"]')?.click();
      if (k === "2") ui.battleCmdBtns.querySelector('[data-slot="la"]')?.click();
      if (k === "3") ui.battleCmdBtns.querySelector('[data-slot="ra"]')?.click();
      if (k === "tab" || k === "arrowup" || k === "arrowdown") {
        e.preventDefault();
        battle.cycleTarget(1);
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (k === "arrowup" || k === "w") input.up = false;
    if (k === "arrowdown" || k === "s") input.down = false;
    if (k === "arrowleft" || k === "a") input.left = false;
    if (k === "arrowright" || k === "d") input.right = false;
  });

  ui.dlgBox.addEventListener("click", () => {
    unlockAudioNow();
    if (mode === "cutscene") advanceCutscene();
    else advanceDialogue();
  });

  ui.btnSkip.addEventListener("click", () => {
    unlockAudioNow();
    if (mode === "hype_intro") finishHypeIntro();
    else finishIntroCutscene();
  });

  ui.btnNew.addEventListener("click", () => {
    unlockAudioNow();
    state = defaultState();
    saveState();
    startHypeIntro("story");
  });

  ui.btnWatchIntro?.addEventListener("click", () => {
    unlockAudioNow();
    startHypeIntro("title");
  });

  ui.btnCont.addEventListener("click", () => {
    unlockAudioNow();
    const saved = loadSavedState();
    if (saved) state = saved;
    enterOverworld(state.scene || "bedroom", state.playerPos || null);
  });

  ui.btnCloseStarter.addEventListener("click", () => {
    ui.starterModal.classList.remove("visible");
  });

  ui.btnDeck.addEventListener("click", () => {
    audioSfx("click");
    openDroidDeck();
  });
  ui.btnCloseBay.addEventListener("click", () => {
    ui.bayModal.classList.remove("visible");
  });

  ui.btnCloseColosseum.addEventListener("click", () => {
    ui.colosseumModal.classList.remove("visible");
  });

  ui.btnCycleTarget.addEventListener("click", () => battle?.cycleTarget(1));

  ui.btnResultContinue.addEventListener("click", () => {
    ui.resultModal.classList.remove("visible");
    const targetScene = activeBattleMeta?.type === "colosseum" ? "colosseum" : "town";
    enterOverworld(targetScene, targetScene === "town" ? { x: 11.5 * 16, y: 8.5 * 16, dir: "s" } : null);
  });

  ui.btnMute.addEventListener("click", () => {
    try {
      const a = window.XD_AUDIO;
      if (a) {
        a.unlock();
        const nextMuted = !a.muted;
        a.setMuted(nextMuted);
        if (!nextMuted && desiredTrack) a.startMusic(desiredTrack);
        ui.btnMute.textContent = nextMuted ? "AUDIO OFF" : "AUDIO ON";
      }
    } catch {}
  });
}

// ============================================================
// BOOTSTRAP
// ============================================================
async function init() {
  resizeCanvas();
  bindEvents();
  assets = await loadAllAssets();

  overworld = new OverworldEngine(assets, {
    onTransition: (sceneId, sp) => {
      audioSfx("door");
      enterOverworld(sceneId, sp);
    },
    onDialogue: (lines, cb) => showDialogue(lines, cb),
    onReadMayaComm: () => triggerMayaBedroomComm(),
    onTalkToMaya: () => {
      if (!state.starterId) {
        showDialogue(
          [
            {
              speaker: "MAYA",
              portrait: "maya",
              text: "Welcome to my Robotics Lab! On those three pedestals are Crosser, Zeta, and Grave. Go ahead and pick your first X Droid!",
            },
          ],
          () => openStarterPicker("crosser")
        );
      } else {
        showDialogue([
          {
            speaker: "MAYA",
            portrait: "maya",
            text: "Your X Droid is running at peak efficiency! Tap DECK anytime to swap new modular parts you win in battle.",
          },
        ]);
      }
    },
    onOpenStarterPicker: (id) => openStarterPicker(id),
    onRivalChallenge: () => triggerRivalChallenge(),
    onOpenColosseum: () => openColosseumModal(),
  });

  // Expose clean inspection/test hooks
  window.__XDROIDS__ = {
    getMode: () => mode,
    getState: () => state,
    getBattle: () => battle,
    getOverworld: () => overworld,
    getIntro: () => introEngine,
    startHypeIntro,
    seekHypeIntro: (t) => { if (introEngine) { introEngine.seek(t); introEngine.render(ctx, canvas.width, canvas.height); } },
    finishHypeIntro,
    startIntroCutscene,
    finishIntroCutscene,
    enterOverworld,
    openStarterPicker,
    chooseStarter,
    triggerRivalChallenge,
    openDroidDeck,
    openColosseumModal,
  };

  ui.loading.classList.remove("visible");
  const saved = loadSavedState();
  if (saved && typeof saved.scene === "string") {
    ui.btnCont.classList.remove("hidden");
  }
  mode = "title";
  ui.title.classList.add("visible");
  requestAnimationFrame(loop);
}

init().catch((err) => {
  console.error("X Droids boot error:", err);
  ui.loading.querySelector(".loading-sub").textContent = "Asset error: " + err.message;
});
