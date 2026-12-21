// X Droids Alpha 1.1 — Main Controller, Story Flow, Cutscene, Droid Bay & Save System
import { loadAllAssets, getCompositeDroidCanvas } from "./assets.js";
import {
  ARCHETYPES,
  STARTER_IDS,
  INTRO_CUTSCENE_BEATS,
  COLOSSEUM_ROUNDS,
  getRivalStarter,
  getPartStats,
} from "./data.js";
import { OverworldEngine } from "./overworld.js";
import { BattleEngine } from "./battle.js";

const SAVE_KEY = "xdroids_alpha11_save";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const ui = {
  loading: document.getElementById("loading-screen"),
  title: document.getElementById("title-screen"),
  btnNew: document.getElementById("btn-new-game"),
  btnCont: document.getElementById("btn-continue"),
  hud: document.getElementById("overworld-hud"),
  hudZone: document.getElementById("hud-zone"),
  hudObj: document.getElementById("hud-objective"),
  btnBay: document.getElementById("btn-open-bay"),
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
  touchControls: document.getElementById("touch-controls"),
  touchA: document.getElementById("touch-a"),
  touchBay: document.getElementById("touch-bay"),
};

let assets = null;
let overworld = null;
let battle = null;
let mode = "loading"; // "loading" | "title" | "cutscene" | "overworld" | "battle"
let cutsceneIndex = 0;
let cutsceneTime = 0;
let dialogueQueue = [];
let onDialogueComplete = null;
let activeBattleMeta = null;

const input = { up: false, down: false, left: false, right: false };

function defaultState() {
  return {
    scene: "bedroom",
    mayaCommRead: false,
    starterId: null,
    droidParts: { hd: "crosser", la: "crosser", ra: "crosser", lg: "crosser" },
    inventory: { hd: [], la: [], ra: [], lg: [] },
    rivalDefeated: false,
    colosseumCleared: 0, // 0, 1, 2, 3
  };
}

let state = defaultState();

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, scene: overworld?.scene || state.scene }));
  } catch {}
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    return null;
  }
}

function audioPlay(track) {
  try {
    if (window.AudioEngine) {
      window.AudioEngine.unlock?.();
      window.AudioEngine.playTrack?.(track);
    }
  } catch {}
}

function audioSfx(name) {
  try {
    if (window.AudioEngine && typeof window.AudioEngine.playSfx === "function") {
      window.AudioEngine.playSfx(name);
    }
  } catch {}
}

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(320, Math.round(rect.width));
  canvas.height = Math.max(240, Math.round(rect.height));
  updateTouchVisibility();
}

function updateTouchVisibility() {
  const narrowOrTouch = window.innerWidth <= 820 || ("ontouchstart" in window && window.innerWidth <= 1024);
  const showTouch = narrowOrTouch && mode === "overworld" && !isModalOpen() && dialogueQueue.length === 0;
  ui.touchControls.classList.toggle("hidden", !showTouch);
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
  else if (state.colosseumCleared >= 3) obj = "Colosseum Champion! Customize in Droid Bay or Rematch!";

  ui.hudObj.textContent = obj;
  ui.btnBay.classList.toggle("hidden", !state.starterId);
  updateTouchVisibility();
}

// ============================================================
// DIALOGUE SYSTEM (Golden 32-Bit GBA Box)
// ============================================================
function showDialogue(lines, onDone = null) {
  dialogueQueue = [...lines];
  onDialogueComplete = onDone;
  renderNextDialogue();
  updateTouchVisibility();
}

function renderNextDialogue() {
  if (dialogueQueue.length === 0) {
    ui.dlgBox.classList.add("hidden");
    const cb = onDialogueComplete;
    onDialogueComplete = null;
    updateTouchVisibility();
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
// INTRO CUTSCENE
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
  // Trigger Maya's incoming comm-message in your bedroom!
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
      <div style="font-size:12px;color:#475569;">${a.tagline}</div>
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
  updateTouchVisibility();
}

function chooseStarter(id) {
  state.starterId = id;
  state.droidParts = { hd: id, la: id, ra: id, lg: id };
  for (const slot of ["hd", "la", "ra", "lg"]) {
    if (!state.inventory[slot].includes(id)) state.inventory[slot].push(id);
  }
  saveState();
  ui.starterModal.classList.remove("visible");
  updateHud();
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
        { speaker: "KAI", portrait: "spiky", text: `Ready for a rematch? My ${rivalName} won't go down easy this time!` },
      ]
    : [
        { speaker: "KAI", portrait: "spiky", text: "Hold it! So Maya finally gave you your first X Droid, huh?" },
        { speaker: "KAI", portrait: "spiky", text: `I'm not letting you into the Colosseum without a real test! Let's battle — go, ${rivalName}!` },
      ];

  showDialogue(lines, () => {
    startBattle({
      type: "rival",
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
          <div style="font-size:11px;font-weight:900;color:#b45309;">${r.title}</div>
          <div style="font-size:15px;font-weight:900;">${r.opponentName}</div>
          <div style="font-size:11px;color:${cleared ? "#16a34a" : "#64748b"};font-weight:800;">
            ${cleared ? "CLEARED" : unlocked ? "READY" : "LOCKED"}
          </div>
        </div>
      </div>
      <div style="font-size:12px;color:#334155;">Squad: ${r.enemies.map((e) => e.name).join(" + ")}</div>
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
  updateTouchVisibility();
}

// ============================================================
// MODULAR DROID BAY
// ============================================================
function openDroidBay() {
  if (!state.starterId) return;
  renderDroidBay();
  ui.bayModal.classList.add("visible");
  updateTouchVisibility();
}

function renderDroidBay() {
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
        audioSfx("click");
        renderDroidBay();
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
  ui.hud.classList.add("hidden");
  ui.touchControls.classList.add("hidden");
  ui.battleCmd.classList.add("hidden");
  audioPlay(meta.roundDef?.round === 3 ? "boss" : "battle");

  battle = new BattleEngine(
    assets,
    {
      playerPortrait: "cap",
      enemyPortrait: meta.enemyPortrait,
      enemyTamerName: meta.enemyTamerName,
      playerTeam: meta.playerTeam,
      enemyTeam: meta.enemyTeam,
    },
    {
      onSfx: (s) => audioSfx(s),
      onShowCommand: (droid, foes) => {
        ui.battleCmdTitle.textContent = `${droid.name.toUpperCase()} — CHOOSE PART (1 / 2 / 3)`;
        ui.btnCycleTarget.classList.toggle("hidden", foes.length <= 1);
        ui.battleCmdBtns.innerHTML = "";
        const slots = [
          ["hd", "1 • HEAD"],
          ["la", "2 • LEFT ARM"],
          ["ra", "3 • RIGHT ARM"],
        ];
        for (const [slot, label] of slots) {
          const st = getPartStats(droid.parts[slot], slot);
          const broken = droid.broken[slot];
          const b = document.createElement("button");
          b.className = "cmd-btn";
          b.disabled = broken;
          b.innerHTML = `
            <div class="cmd-slot">${label}</div>
            <div class="cmd-name">${broken ? "BROKEN (EXO)" : st.moveName}</div>
            <div class="cmd-meta">${st.type} • PWR ${st.power}</div>
          `;
          b.addEventListener("click", () => battle.selectPlayerCommand(slot));
          ui.battleCmdBtns.appendChild(b);
        }
        ui.battleCmd.classList.remove("hidden");
      },
      onHideCommand: () => {
        ui.battleCmd.classList.add("hidden");
      },
      onBattleEnd: (won) => handleBattleEnd(won),
    }
  );
}

function handleBattleEnd(won) {
  ui.battleCmd.classList.add("hidden");
  ui.resultLoot.innerHTML = "";

  if (won) {
    ui.resultTitle.textContent = "VICTORY!";
    const lootList = [];
    const pool = activeBattleMeta.lootPool || ["zeta"];
    const slots = ["hd", "la", "ra", "lg"];
    for (let i = 0; i < 2; i++) {
      const arch = pool[i % pool.length];
      const slot = slots[Math.floor(Math.random() * slots.length)];
      if (!state.inventory[slot].includes(arch)) {
        state.inventory[slot].push(arch);
      }
      const st = getPartStats(arch, slot);
      lootList.push(`NEW PART: ${ARCHETYPES[arch].name} ${st.name} (${slot.toUpperCase()})`);
    }

    if (activeBattleMeta.type === "rival") {
      state.rivalDefeated = true;
      ui.resultSub.textContent = "You defeated Rival Kai! The Colosseum Archway north of Droid Plaza is now OPEN!";
    } else if (activeBattleMeta.type === "colosseum") {
      const r = activeBattleMeta.roundDef;
      if (r.round > state.colosseumCleared) state.colosseumCleared = r.round;
      ui.resultSub.textContent = r.victory;
    }

    for (const txt of lootList) {
      const div = document.createElement("div");
      div.className = "loot-item";
      div.textContent = txt;
      ui.resultLoot.appendChild(div);
    }
    saveState();
  } else {
    ui.resultTitle.textContent = "DEFEAT — REGROUP!";
    ui.resultSub.textContent = "Your X Droid was repaired automatically. Swap parts in your Droid Bay and try again!";
  }

  ui.resultModal.classList.add("visible");
}

// ============================================================
// MAIN RENDER & UPDATE LOOP
// ============================================================
let lastTs = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;

  if (mode === "cutscene") {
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
  } else if (mode === "title" && assets) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(assets.backgrounds.battle_meadow, 0, 0, canvas.width, canvas.height);
  }

  requestAnimationFrame(loop);
}

function renderCutscene(ctx, W, H) {
  ctx.imageSmoothingEnabled = false;
  const bg = assets.backgrounds.battle_meadow;
  ctx.drawImage(bg, 0, 0, W, H);

  // Subtle warm sky vignette
  ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
  ctx.fillRect(0, 0, W, H);

  const beat = INTRO_CUTSCENE_BEATS[cutsceneIndex] || INTRO_CUTSCENE_BEATS[0];

  // Top cinematic GBA title banner
  ctx.save();
  const bw = Math.min(W - 40, 560);
  const bx = (W - bw) / 2;
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 3;
  ctx.fillRect(bx, 22, bw, 42);
  ctx.strokeRect(bx, 22, bw, 42);
  ctx.fillStyle = "#fef08a";
  ctx.font = '900 18px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(beat.title, W / 2, 44);
  ctx.restore();

  // Showcase real 32-bit GBA PNG X Droids floating cleanly in the sunlit meadow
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
  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === "arrowup" || k === "w") input.up = true;
    if (k === "arrowdown" || k === "s") input.down = true;
    if (k === "arrowleft" || k === "a") input.left = true;
    if (k === "arrowright" || k === "d") input.right = true;

    if (k === " " || k === "enter" || k === "e") {
      if (mode === "cutscene") {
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

    if (k === "m" && mode === "overworld" && state.starterId && dialogueQueue.length === 0) {
      if (ui.bayModal.classList.contains("visible")) {
        ui.bayModal.classList.remove("visible");
      } else if (!isModalOpen()) {
        openDroidBay();
      }
      updateTouchVisibility();
    }

    if (mode === "battle" && battle && battle.phase === "choose") {
      if (k === "1") battle.selectPlayerCommand("hd");
      if (k === "2") battle.selectPlayerCommand("la");
      if (k === "3") battle.selectPlayerCommand("ra");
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
    if (mode === "cutscene") advanceCutscene();
    else advanceDialogue();
  });

  ui.btnSkip.addEventListener("click", () => finishIntroCutscene());

  ui.btnNew.addEventListener("click", () => {
    state = defaultState();
    saveState();
    startIntroCutscene();
  });

  ui.btnCont.addEventListener("click", () => {
    const saved = loadSavedState();
    if (saved) state = saved;
    enterOverworld(state.scene || "town");
  });

  ui.btnCloseStarter.addEventListener("click", () => {
    ui.starterModal.classList.remove("visible");
    updateTouchVisibility();
  });

  ui.btnBay.addEventListener("click", () => openDroidBay());
  ui.btnCloseBay.addEventListener("click", () => {
    ui.bayModal.classList.remove("visible");
    updateTouchVisibility();
  });

  ui.btnCloseColosseum.addEventListener("click", () => {
    ui.colosseumModal.classList.remove("visible");
    updateTouchVisibility();
  });

  ui.btnCycleTarget.addEventListener("click", () => battle?.cycleTarget(1));

  ui.btnResultContinue.addEventListener("click", () => {
    ui.resultModal.classList.remove("visible");
    const targetScene = activeBattleMeta?.type === "colosseum" ? "colosseum" : "town";
    enterOverworld(targetScene, targetScene === "town" ? { x: 11.5 * 16, y: 8.5 * 16, dir: "down" } : null);
  });

  ui.btnMute.addEventListener("click", () => {
    try {
      if (window.AudioEngine && typeof window.AudioEngine.toggleMute === "function") {
        const muted = window.AudioEngine.toggleMute();
        ui.btnMute.textContent = muted ? "SFX OFF" : "SFX ON";
      }
    } catch {}
  });

  // Mobile touch D-pad
  document.querySelectorAll(".dpad-btn").forEach((btn) => {
    const dir = btn.dataset.dir;
    const set = (v) => { input[dir] = v; };
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); set(true); });
    btn.addEventListener("pointerup", () => set(false));
    btn.addEventListener("pointercancel", () => set(false));
    btn.addEventListener("pointerleave", () => set(false));
  });
  ui.touchA.addEventListener("click", () => {
    if (dialogueQueue.length > 0) advanceDialogue();
    else if (mode === "overworld") overworld.interact(state);
  });
  ui.touchBay.addEventListener("click", () => openDroidBay());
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
      audioSfx("click");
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
            text: "Your X Droid is running at peak efficiency! Remember, you can press M anytime to swap new modular parts in your Droid Bay.",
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
    startIntroCutscene,
    finishIntroCutscene,
    enterOverworld,
    openStarterPicker,
    chooseStarter,
    triggerRivalChallenge,
    openDroidBay,
    openColosseumModal,
  };

  ui.loading.classList.remove("visible");
  const saved = loadSavedState();
  if (saved && saved.starterId) {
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
