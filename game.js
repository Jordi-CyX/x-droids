// X Droids (Alpha) — Main Controller, Overworld Exploration, Garage, Exchange, Deck & Save System
(function (global) {
  'use strict';

  const SAVE_KEY = 'xdroids_alpha_save_v1';
  const { XPARTS, XPARTS_BY_ID, XMEMORIES, SET_SKILLS, OPPONENTS, RANK_LADDER, SKY_TOWER_FLOORS, BOUNTIES, SIDE_QUESTS, STARTERS, MAPS, getUpgradeCost, getUpgradedPart } = global.XD_DATA;
  const { drawDroid, drawPortrait, drawPedestal, WorldRenderer } = global.XD_RENDER;
  const { XClashEngine, computeActiveSet } = global.XD_BATTLE;
  const AUDIO = global.XD_AUDIO;

  function createDefaultState() {
    return {
      version: 1,
      credits: 320,
      scrap: 15,
      partLevels: {},
      towerFloor: 0,
      claimedQuests: {},
      starterPicked: false,
      unlockedSlots: 1,
      currentMap: 'garage',
      player: { x: 6, y: 6, px: 6, py: 6, dir: 'up' },
      walkPath: [],
      walkTarget: null,
      pendingInteract: null,
      defeated: {},
      openedChests: {},
      ownedMemories: ['volt'],
      memories: {
        volt: { meleeLv: 1, meleeXp: 0, rangedLv: 1, rangedXp: 0, supportLv: 1, supportXp: 0 },
        bastion: { meleeLv: 1, meleeXp: 0, rangedLv: 1, rangedXp: 0, supportLv: 1, supportXp: 0 },
        viper: { meleeLv: 1, meleeXp: 0, rangedLv: 1, rangedXp: 0, supportLv: 1, supportXp: 0 },
        phantom: { meleeLv: 1, meleeXp: 0, rangedLv: 1, rangedXp: 0, supportLv: 1, supportXp: 0 }
      },
      // Squad always has 3 slots; slots 2 & 3 unlock via Jax and Torque
      squad: [
        {
          nickname: 'JNK-1 Rustblade',
          memoryId: 'volt',
          parts: { optic: 'rustblade_optic', lArm: 'rustblade_larm', rArm: 'rustblade_rarm', legs: 'rustblade_legs' }
        },
        {
          nickname: 'Unit-02 Bulwark',
          memoryId: 'viper',
          parts: { optic: 'bulwark_optic', lArm: 'bulwark_larm', rArm: 'bulwark_rarm', legs: 'bulwark_legs' }
        },
        {
          nickname: 'Unit-03 Strider',
          memoryId: 'bastion',
          parts: { optic: 'strider_optic', lArm: 'strider_larm', rArm: 'strider_rarm', legs: 'strider_legs' }
        }
      ],
      inventory: [
        'spark_optic', 'spark_larm', 'spark_rarm', 'spark_legs',
        'bulwark_optic', 'bulwark_larm', 'bulwark_rarm', 'bulwark_legs',
        'strider_optic', 'strider_larm', 'strider_rarm', 'strider_legs',
        'rusthound_larm', 'aegis_rarm'
      ],
      presets: [null, null, null],
      settings: {
        atbMode: 'wait', // 'wait' | 'active'
        muted: false,
        dpad: false
      }
    };
  }

  class XDroidsGame {
    constructor() {
      this.state = createDefaultState();
      this.hasSave = this.checkExistingSave();
      this.inGame = false;
      this.time = 0;
      this.lastTs = 0;
      this.keys = {};
      this.moveCooldown = 0;

      // Dialogue state
      this.dialogueQueue = [];
      this.dialogueOnDone = null;
      this.dialogueCurrent = null;
      this.dialogueCharIdx = 0;
      this.dialogueTimer = 0;

      // Garage UI state
      this.garageSquadIdx = 0;
      this.garageSlot = 'optic';
      this.garageHoverPartId = null;

      // Exchange & Deck UI state
      this.exchangeTab = 'buyParts';
      this.deckTab = 'arena';

      this.worldRenderer = new WorldRenderer(
        document.getElementById('worldCanvas'),
        document.getElementById('minimapCanvas')
      );
      this.battle = new XClashEngine(this);

      this.bindUI();
      this.setupTitleScreen();
      requestAnimationFrame(ts => this.loop(ts));
    }

    // ==================== SAVE / LOAD / EXPORT / IMPORT ====================
    checkExistingSave() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        return !!(raw && JSON.parse(raw));
      } catch (e) {
        return false;
      }
    }

    save() {
      try {
        const clean = { ...this.state, walkPath: [], walkTarget: null, pendingInteract: null };
        localStorage.setItem(SAVE_KEY, JSON.stringify(clean));
        this.hasSave = true;
      } catch (e) {
        // Ignore storage quota errors
      }
    }

    loadSave() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        const def = createDefaultState();
        this.state = {
          ...def,
          ...parsed,
          player: { ...def.player, ...(parsed.player || {}) },
          settings: { ...def.settings, ...(parsed.settings || {}) },
          squad: Array.isArray(parsed.squad) && parsed.squad.length ? parsed.squad : def.squad
        };
        this.state.player.px = this.state.player.x;
        this.state.player.py = this.state.player.y;
        this.state.walkPath = [];
        this.state.walkTarget = null;
        this.state.pendingInteract = null;
        return true;
      } catch (e) {
        return false;
      }
    }

    exportSaveCode() {
      const clean = { ...this.state, walkPath: [], walkTarget: null, pendingInteract: null };
      return btoa(unescape(encodeURIComponent(JSON.stringify(clean))));
    }

    importSaveCode(code) {
      try {
        const json = decodeURIComponent(escape(atob(code.trim())));
        const parsed = JSON.parse(json);
        if (!parsed || !Array.isArray(parsed.squad)) throw new Error('Invalid save');
        this.state = {
          ...createDefaultState(),
          ...parsed,
          settings: { ...createDefaultState().settings, ...(parsed.settings || {}) }
        };
        this.state.player.px = this.state.player.x;
        this.state.player.py = this.state.player.y;
        this.save();
        this.applySettings();
        this.updateHUD();
        this.showToast('Save imported successfully!');
        return true;
      } catch (e) {
        this.showToast('Invalid save code.');
        return false;
      }
    }

    // ==================== TITLE & START ====================
    setupTitleScreen() {
      const btnCont = document.getElementById('btnContinue');
      const btnNew = document.getElementById('btnNewGame');
      if (this.hasSave) {
        btnCont.classList.remove('hidden');
      }
      btnCont.addEventListener('click', () => {
        AUDIO.unlock();
        AUDIO.playSfx('click');
        this.loadSave();
        this.enterGame();
      });
      btnNew.addEventListener('click', () => {
        AUDIO.unlock();
        AUDIO.playSfx('click');
        this.state = createDefaultState();
        this.save();
        this.enterGame(true);
      });
    }

    enterGame(isNew = false) {
      this.inGame = true;
      document.getElementById('titleScreen').classList.add('hidden');
      document.getElementById('hud').classList.remove('hidden');
      document.getElementById('minimapWrap').classList.remove('hidden');
      this.applySettings();
      this.updateHUD();
      AUDIO.startMusic('town');

      if (isNew || !this.state.starterPicked) {
        this.startMaraIntro();
      }
    }

    startMaraIntro() {
      this.openDialogue([
        { speaker: 'Mara', portrait: 'mara', text: 'Welcome to Aeria Coast, Kai! Ready to become this harbor\'s top rookie Operator?' },
        { speaker: 'Mara', portrait: 'mara', text: 'I tuned up three K-99 chassis frames for you. Pick your starter X Droid—you can swap any X-Part later in my Garage!' }
      ], () => {
        this.openStarterSelection();
      });
    }

    openStarterSelection() {
      const overlay = document.getElementById('starterOverlay');
      const grid = document.getElementById('starterGrid');
      const btnConfirm = document.getElementById('btnConfirmStarter');
      let selected = null;
      grid.innerHTML = '';
      btnConfirm.disabled = true;

      STARTERS.forEach(st => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'starter-option';
        card.dataset.starterId = st.id;
        const c = document.createElement('canvas');
        c.width = 220;
        c.height = 180;
        c.style.width = '110px';
        c.style.height = '90px';
        drawDroid(c.getContext('2d'), 110, 96, 1.55, st.parts, { facing: 1, memoryId: st.memoryId, time: 0 });

        const info = document.createElement('div');
        info.innerHTML = `
          <div class="starter-role">${st.role} &bull; ${st.drive}</div>
          <div class="starter-name">${st.name}</div>
          <div class="starter-meta">${st.desc}</div>
        `;
        card.appendChild(c);
        card.appendChild(info);

        card.addEventListener('click', () => {
          AUDIO.playSfx('click');
          selected = st;
          grid.querySelectorAll('.starter-option').forEach(el => el.classList.remove('selected'));
          card.classList.add('selected');
          btnConfirm.disabled = false;
          btnConfirm.textContent = `DEPLOY ${st.name.toUpperCase()}`;
        });
        grid.appendChild(card);
      });

      btnConfirm.onclick = () => {
        if (!selected) return;
        AUDIO.playSfx('chest');
        this.state.starterPicked = true;
        this.state.squad[0] = {
          nickname: selected.name,
          memoryId: selected.memoryId,
          parts: { ...selected.parts }
        };
        if (!this.state.ownedMemories.includes(selected.memoryId)) {
          this.state.ownedMemories.push(selected.memoryId);
        }
        this.save();
        overlay.classList.add('hidden');
        this.updateHUD();

        this.openDialogue([
          { speaker: 'Mara', portrait: 'mara', text: `Solid pick! ${selected.name} is synced to your Operator Deck with its ${XMEMORIES[selected.memoryId].name} X-Memory.` },
          { speaker: 'Mara', portrait: 'mara', text: 'Step onto the cyan exit mat below to head into Aeria Coast. Challenge Jax for your first 1v1 X-Clash—and tap anywhere to walk!' }
        ]);
      };

      overlay.classList.remove('hidden');
    }

    // ==================== INPUT & UI BINDING ====================
    bindUI() {
      // HUD buttons
      document.getElementById('btnMute').addEventListener('click', () => this.toggleMute());
      const btnQH = document.getElementById('btnQuickHangar');
      if (btnQH) btnQH.addEventListener('click', () => { AUDIO.playSfx('click'); this.openGarage(); });
      const btnQA = document.getElementById('btnQuickArena');
      if (btnQA) btnQA.addEventListener('click', () => { AUDIO.playSfx('click'); this.deckTab = 'arena'; this.openDeck(); });
      document.getElementById('btnDeck').addEventListener('click', () => {
        AUDIO.playSfx('click');
        this.openDeck();
      });
      document.getElementById('btnInteract').addEventListener('click', () => {
        AUDIO.playSfx('click');
        this.triggerNearbyInteraction();
      });

      // Close modal buttons
      document.querySelectorAll('.close-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          AUDIO.playSfx('click');
          const targetId = btn.dataset.close;
          document.getElementById(targetId).classList.add('hidden');
          if (targetId === 'garageOverlay' || targetId === 'deckOverlay') AUDIO.startMusic('town');
          this.updateHUD();
        });
      });

      // Dialogue click/tap advance
      document.getElementById('dialogueBox').addEventListener('click', () => this.advanceDialogue());

      // World canvas tap-to-walk & tap-to-interact
      const worldCanvas = document.getElementById('worldCanvas');
      worldCanvas.addEventListener('pointerdown', (e) => {
        if (!this.inGame || this.isAnyModalOpen() || this.dialogueCurrent) return;
        AUDIO.unlock();
        const rect = worldCanvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const { tx, ty } = this.worldRenderer.screenToTile(sx, sy, MAPS[this.state.currentMap]);
        this.handleWorldTap(tx, ty);
      });

      // Keyboard WASD / Arrows / Space / Enter
      window.addEventListener('keydown', (e) => {
        if (!this.inGame) return;
        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
          return;
        }
        if (this.dialogueCurrent) {
          if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault();
            this.advanceDialogue();
          }
          return;
        }
        if (this.isAnyModalOpen()) {
          if (e.code === 'Escape') {
            ['garageOverlay', 'exchangeOverlay', 'deckOverlay'].forEach(id => {
              document.getElementById(id).classList.add('hidden');
          if (id === 'garageOverlay' || id === 'deckOverlay') AUDIO.startMusic('town');
            });
          }
          return;
        }
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          this.triggerNearbyInteraction();
          return;
        }
        this.keys[e.code] = true;
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // Virtual D-Pad
      document.querySelectorAll('.dpad-btn').forEach(btn => {
        const dir = btn.dataset.dir;
        const onPress = (e) => {
          e.preventDefault();
          if (dir === 'act') {
            this.triggerNearbyInteraction();
          } else {
            this.keys['DPAD_' + dir] = true;
          }
        };
        const onRelease = () => {
          if (dir !== 'act') this.keys['DPAD_' + dir] = false;
        };
        btn.addEventListener('pointerdown', onPress);
        btn.addEventListener('pointerup', onRelease);
        btn.addEventListener('pointerleave', onRelease);
        btn.addEventListener('pointercancel', onRelease);
      });

      // Garage Slot Tabs & Rename
      document.querySelectorAll('#garageSlotTabs .slot-tab').forEach(tab => {
        tab.addEventListener('click', () => {
          AUDIO.playSfx('click');
          this.garageSlot = tab.dataset.slot;
          this.garageHoverPartId = null;
          this.renderGarage();
        });
      });

      document.getElementById('garagePedestalCanvas').addEventListener('click', (e) => {
        const rect = e.target.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width;
        const idx = relX < 0.33 ? 0 : (relX < 0.66 ? 1 : 2);
        if (idx < this.state.unlockedSlots) {
          AUDIO.playSfx('click');
          this.garageSquadIdx = idx;
          this.garageHoverPartId = null;
          this.renderGarage();
        }
      });

      document.getElementById('btnSaveNickname').addEventListener('click', () => {
        const inp = document.getElementById('garageNickname');
        const val = inp.value.trim();
        if (val) {
          this.state.squad[this.garageSquadIdx].nickname = val.slice(0, 16);
          this.save();
          this.renderGarage();
          this.showToast(`Renamed to ${val}`);
        }
      });

      // Exchange Tabs
      document.querySelectorAll('#exchangeTabs .tab-btn').forEach(tab => {
        tab.addEventListener('click', () => {
          AUDIO.playSfx('click');
          this.exchangeTab = tab.dataset.tab;
          this.renderExchange();
        });
      });

      // Deck Tabs
      document.querySelectorAll('#deckTabs .tab-btn').forEach(tab => {
        tab.addEventListener('click', () => {
          AUDIO.playSfx('click');
          this.deckTab = tab.dataset.tab;
          this.renderDeck();
        });
      });
    }

    isAnyModalOpen() {
      return this.battle.active ||
        !document.getElementById('starterOverlay').classList.contains('hidden') ||
        !document.getElementById('garageOverlay').classList.contains('hidden') ||
        !document.getElementById('exchangeOverlay').classList.contains('hidden') ||
        !document.getElementById('deckOverlay').classList.contains('hidden');
    }

    toggleMute() {
      this.state.settings.muted = !this.state.settings.muted;
      this.applySettings();
      this.save();
    }

    applySettings() {
      AUDIO.setMuted(this.state.settings.muted);
      const icon = this.state.settings.muted ? '🔇' : '🔊';
      document.getElementById('btnMute').textContent = icon;
      document.getElementById('btnBattleMute').textContent = icon;
      document.getElementById('dpad').classList.toggle('hidden', !this.state.settings.dpad);
    }

    showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
    }

    getCurrentObjective() {
      if (!this.state.starterPicked) return 'Talk to Mara to pick your starter X Droid';
      if (!this.state.defeated.jax) return 'Exit Garage & defeat Jax (1v1) in Aeria Coast';
      if (!this.state.defeated.torque) return 'Defeat Torque (2v2) near the Harbor Pier';
      if (!this.state.defeated.vex) return 'Enter Neon Colosseum & defeat Vex (3v3)';
      return 'Aeria Coast Champion! Rematch rivals or collect all 8 X-Part sets';
    }

    updateHUD() {
      const map = MAPS[this.state.currentMap];
      document.getElementById('hudSector').textContent = map.name;
      document.getElementById('minimapLabel').textContent = map.name.toUpperCase();
      document.getElementById('hudCredits').textContent = this.state.credits;
      const scEl = document.getElementById('hudScrap');
      if (scEl) scEl.textContent = this.state.scrap || 0;
      document.getElementById('hudObjective').textContent = this.getCurrentObjective();
    }

    // ==================== DIALOGUE SYSTEM ====================
    openDialogue(lines, onDone = null) {
      this.dialogueQueue = [...lines];
      this.dialogueOnDone = onDone;
      this.state.walkPath = [];
      this.state.walkTarget = null;
      this.nextDialogueLine();
    }

    nextDialogueLine() {
      if (this.dialogueQueue.length === 0) {
        this.dialogueCurrent = null;
        document.getElementById('dialogueBox').classList.add('hidden');
        if (this.dialogueOnDone) {
          const cb = this.dialogueOnDone;
          this.dialogueOnDone = null;
          cb();
        }
        return;
      }
      this.dialogueCurrent = this.dialogueQueue.shift();
      this.dialogueCharIdx = 0;
      this.dialogueTimer = 0;
      document.getElementById('dialogueSpeaker').textContent = this.dialogueCurrent.speaker;
      document.getElementById('dialogueText').textContent = '';
      const pCan = document.getElementById('portraitCanvas'); const pId = this.dialogueCurrent.portrait || 'kai'; drawPortrait(pCan, pId); setTimeout(() => { if (this.dialogueCurrent && (this.dialogueCurrent.portrait || 'kai') === pId) drawPortrait(pCan, pId); }, 120);
      document.getElementById('dialogueBox').classList.remove('hidden');
    }

    advanceDialogue() {
      if (!this.dialogueCurrent) return;
      if (this.dialogueCharIdx < this.dialogueCurrent.text.length) {
        this.dialogueCharIdx = this.dialogueCurrent.text.length;
        document.getElementById('dialogueText').textContent = this.dialogueCurrent.text;
      } else {
        AUDIO.playSfx('click');
        this.nextDialogueLine();
      }
    }

    // ==================== WORLD MOVEMENT, PATHFINDING & INTERACTION ====================
    isWalkable(map, x, y, ignoreEntities = false) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
      const ch = map.grid[y][x];
      if (ch === '#' || ch === 'W' || ch === 'C' || ch === 'T' || ch === 'B' || ch === 'H' || ch === 'R') return false;
      if (!ignoreEntities) {
        if ((map.npcs || []).some(n => n.x === x && n.y === y)) return false;
        if ((map.chests || []).some(c => c.x === x && c.y === y)) return false;
        if ((map.terminals || []).some(t => t.x === x && t.y === y)) return false;
      }
      return true;
    }

    findInteractableAt(map, tx, ty) {
      const npc = (map.npcs || []).find(n => n.x === tx && n.y === ty);
      if (npc) return { kind: 'npc', obj: npc, x: npc.x, y: npc.y, label: npc.label };
      const chest = (map.chests || []).find(c => c.x === tx && c.y === ty);
      if (chest) return { kind: 'chest', obj: chest, x: chest.x, y: chest.y, label: this.state.openedChests[chest.id] ? 'Empty Chest' : 'Open Chest' };
      const term = (map.terminals || []).find(t => t.x === tx && t.y === ty);
      if (term) return { kind: 'terminal', obj: term, x: term.x, y: term.y, label: term.label };
      const door = (map.doors || []).find(d => d.x === tx && d.y === ty);
      if (door) return { kind: 'door', obj: door, x: door.x, y: door.y, label: door.label };
      return null;
    }

    findNearbyInteractable() {
      const map = MAPS[this.state.currentMap];
      const px = this.state.player.x;
      const py = this.state.player.y;
      const offsets = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
      for (const [dx, dy] of offsets) {
        const hit = this.findInteractableAt(map, px + dx, py + dy);
        if (hit) return hit;
      }
      return null;
    }

    bfsPath(map, sx, sy, gx, gy, stopAdjacent = false) {
      const key = (x, y) => `${x},${y}`;
      const open = [{ x: sx, y: sy, g: 0 }];
      const distMap = { [key(sx, sy)]: 0 };
      const prev = { [key(sx, sy)]: null };
      const dirs = [
        [0, -1, 1], [0, 1, 1], [-1, 0, 1], [1, 0, 1],
        [-1, -1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [1, 1, 1.414]
      ];

      while (open.length > 0) {
        let bestIdx = 0;
        for (let i = 1; i < open.length; i++) {
          if (open[i].g < open[bestIdx].g) bestIdx = i;
        }
        const curNode = open.splice(bestIdx, 1)[0];
        const cx = curNode.x, cy = curNode.y;
        const mDist = Math.abs(cx - gx) + Math.abs(cy - gy);
        if ((stopAdjacent && mDist === 1) || (!stopAdjacent && cx === gx && cy === gy)) {
          const path = [];
          let cur = [cx, cy];
          while (cur && !(cur[0] === sx && cur[1] === sy)) {
            path.unshift({ x: cur[0], y: cur[1] });
            cur = prev[key(cur[0], cur[1])];
          }
          return path;
        }
        for (const [dx, dy, cost] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (!this.isWalkable(map, nx, ny)) continue;
          // Prevent diagonal corner-cutting through walls/buildings
          if (dx !== 0 && dy !== 0) {
            if (!this.isWalkable(map, cx + dx, cy) || !this.isWalkable(map, cx, cy + dy)) continue;
          }
          const k = key(nx, ny);
          const ng = curNode.g + cost;
          if (!(k in distMap) || ng < distMap[k]) {
            distMap[k] = ng;
            prev[k] = [cx, cy];
            open.push({ x: nx, y: ny, g: ng });
          }
        }
      }
      return [];
    }

    handleWorldTap(tx, ty) {
      const map = MAPS[this.state.currentMap];
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return;

      // 1. Direct interactable hit, OR head-tap on a 1.5-tile-tall sprite (ty + 1), OR adjacent door tap
      let hit = this.findInteractableAt(map, tx, ty);
      if (!hit && ty + 1 < map.h) {
        const below = this.findInteractableAt(map, tx, ty + 1);
        if (below && below.kind !== 'door') hit = below;
      }
      // Building footprint tap -> route to that building's door!
      if (!hit && map.buildings && map.doors) {
        const bld = map.buildings.find(b => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h);
        if (bld) {
          const bDoor = map.doors.find(d => d.x === bld.doorX);
          if (bDoor) hit = { kind: 'door', obj: bDoor, x: bDoor.x, y: bDoor.y, label: bDoor.label };
        }
      }
      // Generous door hitbox (within 1 tile of a door if tapped tile is unwalkable or adjacent to exit)
      if (!hit && map.doors) {
        const nearDoor = map.doors.find(d => Math.abs(d.x - tx) + Math.abs(d.y - ty) <= 1 && !this.isWalkable(map, tx, ty));
        if (nearDoor) hit = { kind: 'door', obj: nearDoor, x: nearDoor.x, y: nearDoor.y, label: nearDoor.label };
      }

      if (hit) {
        const hx = hit.x;
        const hy = hit.y;
        const dist = Math.abs(this.state.player.x - hx) + Math.abs(this.state.player.y - hy);
        if (hit.kind === 'door') {
          if (dist === 0) {
            this.executeInteraction(hit);
            return;
          }
          const path = this.bfsPath(map, this.state.player.x, this.state.player.y, hx, hy, false);
          if (path.length) {
            this.state.walkPath = path;
            this.state.walkTarget = { x: hx, y: hy };
            this.state.pendingInteract = hit;
          }
          return;
        }
        if (dist <= 1) {
          this.executeInteraction(hit);
          return;
        }
        const path = this.bfsPath(map, this.state.player.x, this.state.player.y, hx, hy, true);
        if (path.length) {
          this.state.walkPath = path;
          this.state.walkTarget = path[path.length - 1];
          this.state.pendingInteract = hit;
        }
        return;
      }

      // 2. Walkable tile or nearest walkable tile within radius 2
      let goalX = tx, goalY = ty;
      if (!this.isWalkable(map, goalX, goalY)) {
        let best = null, bestD = 99;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = tx + dx, ny = ty + dy;
            const d = Math.abs(dx) + Math.abs(dy);
            if (d > 0 && d < bestD && this.isWalkable(map, nx, ny)) {
              bestD = d;
              best = { x: nx, y: ny };
            }
          }
        }
        if (!best) return;
        goalX = best.x;
        goalY = best.y;
      }

      const path = this.bfsPath(map, this.state.player.x, this.state.player.y, goalX, goalY, false);
      if (path.length) {
        this.state.walkPath = path;
        this.state.walkTarget = { x: goalX, y: goalY };
        const endDoor = (map.doors || []).find(d => d.x === goalX && d.y === goalY);
        this.state.pendingInteract = endDoor ? { kind: 'door', obj: endDoor, x: endDoor.x, y: endDoor.y, label: endDoor.label } : null;
      }
    }

    triggerNearbyInteraction() {
      const hit = this.findNearbyInteractable();
      if (hit) this.executeInteraction(hit);
    }

    executeInteraction(hit) {
      this.state.pendingInteract = null;
      if (hit.kind === 'door') {
        const d = hit.obj;
        AUDIO.playSfx('door');
        this.state.currentMap = d.toMap;
        this.state.player.x = d.toX;
        this.state.player.y = d.toY;
        this.state.player.px = d.toX;
        this.state.player.py = d.toY;
        this.state.walkPath = [];
        this.state.walkTarget = null;
        this.save();
        this.updateHUD();
        return;
      }

      if (hit.kind === 'chest') {
        const c = hit.obj;
        if (this.state.openedChests[c.id]) {
          this.showToast('This cache is already empty.');
          return;
        }
        this.state.openedChests[c.id] = true;
        this.state.credits += c.cr;
        this.state.scrap = (this.state.scrap || 0) + 5;
        AUDIO.playSfx('chest');
        this.save();
        this.updateHUD();
        this.showToast(`Found ${c.label}!`);
        return;
      }

      if (hit.kind === 'terminal') {
        const t = hit.obj;
        if (t.action === 'openGarage') {
          this.openGarage();
        } else if (t.lines) {
          this.openDialogue(t.lines);
        }
        return;
      }

      if (hit.kind === 'npc') {
        const npc = hit.obj;
        if (npc.role === 'mara') {
          if (!this.state.starterPicked) {
            this.startMaraIntro();
          } else {
            this.openDialogue([
              { speaker: 'Mara', portrait: 'mara', text: 'Need to swap X-Parts, check Set-Skills, or tune your squad presets? Opening the Assembly Bay!' }
            ], () => this.openGarage());
          }
        } else if (npc.role === 'exchange') {
          this.openDialogue([
            { speaker: 'Exchange Clerk', portrait: 'clerk', text: 'Welcome to The Exchange! Buy fresh X-Parts & X-Memories, or sell spare salvage for 50% CR.' }
          ], () => this.openExchange());
        } else if (npc.role === 'opponent') {
          const opp = OPPONENTS[npc.opponentId];
          const isRematch = !!this.state.defeated[opp.id];
          const lines = isRematch ? opp.rematchLines : opp.introLines;
          this.openDialogue(lines, () => {
            this.battle.start(opp, (outcome) => {
              if (!outcome.victory) {
                // Return to Mara's Garage on loss
                this.state.currentMap = 'garage';
                this.state.player.x = 6;
                this.state.player.y = 6;
                this.state.player.px = 6;
                this.state.player.py = 6;
                this.save();
              }
              this.updateHUD();
              if (outcome.victory && outcome.firstWin && opp.id === 'vex') {
                this.openDialogue([
                  { speaker: 'Vex', portrait: 'vex', text: 'Unbelievable... Your squad actually broke through VX-9 Apex. Aeria Coast has a new Champion, Kai!' },
                  { speaker: 'Mara', portrait: 'mara', text: 'Way to go, Kai! You can keep rematching Jax, Torque, and Vex anytime to collect all 8 X-Part sets!' }
                ]);
              }
            });
          });
        } else if (npc.lines) {
          this.openDialogue(npc.lines);
        }
      }
    }


    startOpponentBattle(oppId) {
      const opp = OPPONENTS[oppId];
      if (!opp) return;
      this.battle.start(opp, (outcome) => {
        if (outcome && outcome.victory) {
          const gainedScrap = opp.rewardScrap || 6;
          this.state.scrap = (this.state.scrap || 0) + gainedScrap;
          if (opp.isTower && opp.floor > (this.state.towerFloor || 0)) {
            this.state.towerFloor = opp.floor;
            if (opp.guaranteedPart && !this.state.inventory.includes(opp.guaranteedPart)) {
              this.state.inventory.push(opp.guaranteedPart);
              this.showToast(`🏆 SKY-TOWER F${opp.floor} CLEARED! Unlocked ${XPARTS_BY_ID[opp.guaranteedPart].name}!`);
            }
          }
          this.save();
        } else {
          this.state.currentMap = 'garage';
          this.state.player.x = 6;
          this.state.player.y = 6;
          this.state.player.px = 6;
          this.state.player.py = 6;
          this.save();
        }
        this.updateHUD();
      });
    }

    // ==================== BATTLE XP HELPER ====================
    awardBattleXp(xpUsed, baseBonus) {
      const lines = [];
      const safeUsed = xpUsed && typeof xpUsed === 'object' ? xpUsed : {};
      const activeMems = new Set(this.state.squad.slice(0, this.state.unlockedSlots).map(d => d.memoryId));
      activeMems.forEach(memId => {
        const prog = this.state.memories[memId];
        if (!prog) return;
        const used = safeUsed[memId] || {
          melee: typeof safeUsed.melee === 'number' ? safeUsed.melee : 10,
          ranged: typeof safeUsed.ranged === 'number' ? safeUsed.ranged : 10,
          support: typeof safeUsed.support === 'number' ? safeUsed.support : 10
        };
        ['melee', 'ranged', 'support'].forEach(cat => {
          const gain = (used[cat] || 0) + Math.round((baseBonus || 15) * 0.35);
          if (gain <= 0) return;
          prog[cat + 'Xp'] = (prog[cat + 'Xp'] || 0) + gain;
          const lvKey = cat + 'Lv';
          let lv = prog[lvKey] || 1;
          while (prog[cat + 'Xp'] >= lv * 60) {
            prog[cat + 'Xp'] -= lv * 60;
            lv++;
            prog[lvKey] = lv;
            const memName = (XMEMORIES[memId] && XMEMORIES[memId].name) || memId;
            lines.push(`<b style="color:#e879f9">${memName} ${cat.toUpperCase()} LV.${lv}!</b>`);
          }
        });
      });
      return lines;
    }

    // ==================== GARAGE UI ====================
    openGarage() {
      AUDIO.startMusic('hangar');
      this.garageSquadIdx = 0;
      this.garageSlot = 'optic';
      this.garageHoverPartId = null;
      document.getElementById('garageOverlay').classList.remove('hidden');
      this.renderGarage();
    }

    computeDroidStats(partsMap) {
      let hp = 0, atk = 0, def = 0, spd = 0, evade = 0;
      ['optic', 'lArm', 'rArm', 'legs'].forEach(s => {
        const p = XPARTS_BY_ID[partsMap[s]];
        if (!p) return;
        hp += p.hp;
        atk += p.atk;
        def += p.def;
        spd += p.spd;
        evade += p.evade;
      });
      return { hp, atk, def, spd, evade };
    }

    renderGarage() {
      const squadBar = document.getElementById('garageSquadBar');
      squadBar.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const unlocked = i < this.state.unlockedSlots;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'squad-tab' + (i === this.garageSquadIdx ? ' active' : '') + (!unlocked ? ' locked' : '');
        btn.textContent = unlocked ? `#${i + 1} ${this.state.squad[i].nickname}` : `Slot #${i + 1} (Locked)`;
        btn.disabled = !unlocked;
        btn.addEventListener('click', () => {
          AUDIO.playSfx('click');
          this.garageSquadIdx = i;
          this.garageHoverPartId = null;
          this.renderGarage();
        });
        squadBar.appendChild(btn);
      }

      const droid = this.state.squad[this.garageSquadIdx];
      document.getElementById('garageNickname').value = droid.nickname;

      // Active slot tab highlight
      document.querySelectorAll('#garageSlotTabs .slot-tab').forEach(t => {
        t.classList.toggle('active', t.dataset.slot === this.garageSlot);
      });

      // Preview parts (with hover diff if hovering a candidate part)
      const previewParts = { ...droid.parts };
      if (this.garageSlot !== 'memory' && this.garageHoverPartId) {
        previewParts[this.garageSlot] = this.garageHoverPartId;
      }

      // Draw live mech preview
      const pCanvas = document.getElementById('garagePreviewCanvas');
      const pCtx = pCanvas.getContext('2d');
      pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
      drawPedestal(pCtx, 210, 272, 2.1, { active: true });
      drawDroid(pCtx, 210, 152, 2.2, previewParts, {
        facing: 1,
        memoryId: droid.memoryId,
        time: this.time
      });

      // Set-Skill badge
      // Render 3 Glowing Squad Pedestals (Ref #3 HD)
      this.renderGaragePedestals();
      const memDefCur = XMEMORIES[droid.memoryId] || XMEMORIES.volt;
      const memBanner = document.getElementById('garageMemBanner');
      if (memBanner) memBanner.textContent = `X-MEMORY: ${memDefCur.name} (${memDefCur.element}) • ULT: ${memDefCur.ultName}`;

      const activeSet = computeActiveSet(previewParts);
      const setEl = document.getElementById('garageSetSkill');
      if (activeSet) {
        setEl.textContent = `4/4 SET-SKILL: ${activeSet.skillName} — ${activeSet.desc}`;
        setEl.classList.add('active');
      } else {
        setEl.textContent = 'Equip 4/4 parts from the same series to unlock a Set-Skill';
        setEl.classList.remove('active');
      }

      // Live Stat Comparison (Green/Red)
      const curStats = this.computeDroidStats(droid.parts);
      const nxtStats = this.computeDroidStats(previewParts);
      const statsBox = document.getElementById('garageStatsBox');
      const statDefs = [
        { k: 'hp', l: 'TOTAL HP' },
        { k: 'atk', l: 'ATTACK' },
        { k: 'def', l: 'DEFENSE' },
        { k: 'spd', l: 'SPEED' },
        { k: 'evade', l: 'EVASION' }
      ];
      statsBox.innerHTML = statDefs.map(sd => {
        const diff = nxtStats[sd.k] - curStats[sd.k];
        const diffHtml = diff > 0 ? `<span class="diff-up">+${diff}</span>` : (diff < 0 ? `<span class="diff-dn">${diff}</span>` : '');
        return `<div class="stat-row"><span class="stat-lbl">${sd.l}</span><span class="stat-val">${curStats[sd.k]}${diffHtml}</span></div>`;
      }).join('') + `<div class="stat-row"><span class="stat-lbl">DRIVE</span><span class="stat-val" style="color:#22d3ee">${XPARTS_BY_ID[previewParts.legs].driveType}</span></div>`;

      // Presets (up to 3 save/load slots)
      const presetsWrap = document.getElementById('garagePresets');
      presetsWrap.innerHTML = '';
      for (let p = 0; p < 3; p++) {
        const hasP = !!this.state.presets[p];
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'chip-btn';
        saveBtn.textContent = `Save P${p + 1}`;
        saveBtn.addEventListener('click', () => {
          AUDIO.playSfx('click');
          this.state.presets[p] = {
            nickname: droid.nickname,
            memoryId: droid.memoryId,
            parts: { ...droid.parts }
          };
          this.save();
          this.renderGarage();
          this.showToast(`Saved Preset P${p + 1}`);
        });
        presetsWrap.appendChild(saveBtn);

        if (hasP) {
          const loadBtn = document.createElement('button');
          loadBtn.type = 'button';
          loadBtn.className = 'chip-btn active';
          loadBtn.textContent = `Load P${p + 1}`;
          loadBtn.addEventListener('click', () => {
            AUDIO.playSfx('click');
            const pr = this.state.presets[p];
            droid.memoryId = pr.memoryId;
            droid.parts = { ...pr.parts };
            this.save();
            this.renderGarage();
            this.showToast(`Loaded Preset P${p + 1}`);
          });
          presetsWrap.appendChild(loadBtn);
        }
      }

      // Equipped Info & Candidate List
      const eqInfo = document.getElementById('garageEquippedInfo');
      const listEl = document.getElementById('garagePartList');
      listEl.innerHTML = '';

      if (this.garageSlot === 'memory') {
        const curMem = XMEMORIES[droid.memoryId];
        const prog = this.state.memories[droid.memoryId];
        eqInfo.innerHTML = `<b>Equipped X-Memory:</b> <span style="color:${curMem.color}">${curMem.name}</span> (${curMem.element}) &bull; Ult: ${curMem.ultName} &bull; Lv M${prog.meleeLv}/R${prog.rangedLv}/S${prog.supportLv}`;

        this.state.ownedMemories.forEach(memId => {
          const m = XMEMORIES[memId];
          const mp = this.state.memories[memId];
          const isEq = droid.memoryId === memId;
          const card = document.createElement('div');
          card.className = 'item-card' + (isEq ? ' equipped' : '');
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title"><span style="color:${m.color}">${m.name}</span> <span class="rarity-badge rarity-Elite">${m.element}</span></div>
              <div class="item-sub">${m.desc}<br>Skill Levels: Melee Lv.${mp.meleeLv} &bull; Ranged Lv.${mp.rangedLv} &bull; Support Lv.${mp.supportLv}</div>
            </div>
            <button type="button" class="chip-btn ${isEq ? 'active' : ''}">${isEq ? 'EQUIPPED' : 'EQUIP'}</button>
          `;
          card.querySelector('button').addEventListener('click', () => {
            AUDIO.playSfx('click');
            droid.memoryId = memId;
            this.save();
            this.renderGarage();
          });
          listEl.appendChild(card);
        });
        return;
      }

      const gCr = document.getElementById('garageCredits');
      if (gCr) gCr.textContent = this.state.credits;
      const gSc = document.getElementById('garageScrap');
      if (gSc) gSc.textContent = this.state.scrap || 0;
      const eqPid = droid.parts[this.garageSlot];
      const eqLv = (this.state.partLevels && this.state.partLevels[eqPid]) || 1;
      const eqPart = getUpgradedPart ? getUpgradedPart(XPARTS_BY_ID[eqPid], eqLv) : XPARTS_BY_ID[eqPid];
      const upCost = getUpgradeCost ? getUpgradeCost(eqLv) : { cr: 120, scrap: 4 };
      const canUp = eqLv < 10 && this.state.credits >= upCost.cr && (this.state.scrap || 0) >= upCost.scrap;
      eqInfo.innerHTML = `
        <div class="forge-bar">
          <div>
            <b>${eqPart.name}</b> <span class="lv-pill">LV.${eqLv}/10</span><br>
            <small>${eqPart.setName} &bull; HP ${eqPart.hp} &bull; PWR ${eqPart.power || eqPart.atk || 0} &bull; DEF ${eqPart.def} &bull; SPD ${eqPart.spd}</small>
          </div>
          ${eqLv < 10
            ? `<button type="button" id="btnForgeUpgrade" class="forge-btn ${canUp ? 'ready' : ''}" ${canUp ? '' : 'disabled'}>⚡ FORGE LV.${eqLv + 1}<small>${upCost.cr} CR · ${upCost.scrap} SCRAP</small></button>`
            : '<span class="lv-max-pill">MAX LV.10</span>'}
        </div>
      `;
      const fBtn = document.getElementById('btnForgeUpgrade');
      if (fBtn) {
        fBtn.addEventListener('click', () => {
          if (eqLv >= 10 || this.state.credits < upCost.cr || (this.state.scrap || 0) < upCost.scrap) return;
          this.state.credits -= upCost.cr;
          this.state.scrap = (this.state.scrap || 0) - upCost.scrap;
          if (!this.state.partLevels) this.state.partLevels = {};
          this.state.partLevels[eqPid] = eqLv + 1;
          AUDIO.playSfx('forge');
          this.save();
          this.updateHUD();
          this.showToast(`⚡ FORGED! ${eqPart.name} upgraded to Lv.${eqLv + 1}!`);
          this.renderGarage();
        });
      }

      // Count owned parts matching this slot
      const counts = {};
      this.state.inventory.forEach(pid => {
        const p = XPARTS_BY_ID[pid];
        if (p && p.slot === this.garageSlot) {
          counts[pid] = (counts[pid] || 0) + 1;
        }
      });

      Object.keys(counts).forEach(pid => {
        const p = XPARTS_BY_ID[pid];
        const isEq = droid.parts[this.garageSlot] === pid;
        const dHp = p.hp - eqPart.hp;
        const dAtk = p.atk - eqPart.atk;
        const dDef = p.def - eqPart.def;
        const dSpd = p.spd - eqPart.spd;
        const fmt = (lbl, v) => v === 0 ? '' : `<span class="${v > 0 ? 'diff-up' : 'diff-dn'}">${lbl}${v > 0 ? '+' : ''}${v}</span>`;

        const card = document.createElement('div');
        card.className = 'item-card' + (isEq ? ' equipped' : '');
        card.innerHTML = `
          <div class="part-thumb" title="${p.name} (${p.setName})">
            <img src="assets/parts/${pid}.webp" alt="${p.name}" decoding="async">
          </div>
          <div class="item-main">
            <div class="item-title">
              ${p.name} <span class="rarity-badge rarity-${p.rarity}">${p.rarity}</span>
              ${counts[pid] > 1 ? `<span style="font-size:11px;color:#94a3b8">x${counts[pid]}</span>` : ''}
            </div>
            <div class="item-sub">
              ${p.setName}${p.actionName ? ` &bull; ${p.actionName} (${p.actionType.toUpperCase()} ${p.actionPower})` : ` &bull; ${p.driveType}`}<br>
              HP ${p.hp} ATK ${p.atk} DEF ${p.def} SPD ${p.spd} ${fmt('HP', dHp)} ${fmt('ATK', dAtk)} ${fmt('DEF', dDef)} ${fmt('SPD', dSpd)}
            </div>
          </div>
          <button type="button" class="chip-btn ${isEq ? 'active' : ''}">${isEq ? 'EQUIPPED' : 'EQUIP'}</button>
        `;
        card.addEventListener('pointerenter', () => {
          this.garageHoverPartId = pid;
          this.renderGaragePreviewOnly();
        });
        card.addEventListener('click', (e) => {
          if (e.target.tagName === 'BUTTON') return;
          this.garageHoverPartId = pid;
          this.renderGaragePreviewOnly();
        });
        card.querySelector('button').addEventListener('click', () => {
          AUDIO.playSfx('snap');
          droid.parts[this.garageSlot] = pid;
          this.garageHoverPartId = null;
          this.save();
          this.renderGarage();
        });
        listEl.appendChild(card);
      });
    }

    renderGaragePreviewOnly() {
      const droid = this.state.squad[this.garageSquadIdx];
      const previewParts = { ...droid.parts };
      if (this.garageSlot !== 'memory' && this.garageHoverPartId) {
        previewParts[this.garageSlot] = this.garageHoverPartId;
      }
      const pCanvas = document.getElementById('garagePreviewCanvas');
      const pCtx = pCanvas.getContext('2d');
      pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
      drawPedestal(pCtx, 210, 272, 2.1, { active: true });
      drawDroid(pCtx, 210, 152, 2.2, previewParts, {
        facing: 1,
        memoryId: droid.memoryId,
        time: this.time
      });
      const activeSet = computeActiveSet(previewParts);
      const setEl = document.getElementById('garageSetSkill');
      if (activeSet) {
        setEl.textContent = `4/4 SET-SKILL: ${activeSet.skillName} — ${activeSet.desc}`;
        setEl.classList.add('active');
      } else {
        setEl.textContent = 'Equip 4/4 parts from the same series to unlock a Set-Skill';
        setEl.classList.remove('active');
      }
      const curStats = this.computeDroidStats(droid.parts);
      const nxtStats = this.computeDroidStats(previewParts);
      const statsBox = document.getElementById('garageStatsBox');
      const statDefs = [
        { k: 'hp', l: 'TOTAL HP' },
        { k: 'atk', l: 'ATTACK' },
        { k: 'def', l: 'DEFENSE' },
        { k: 'spd', l: 'SPEED' },
        { k: 'evade', l: 'EVASION' }
      ];
      statsBox.innerHTML = statDefs.map(sd => {
        const diff = nxtStats[sd.k] - curStats[sd.k];
        const diffHtml = diff > 0 ? `<span class="diff-up">+${diff}</span>` : (diff < 0 ? `<span class="diff-dn">${diff}</span>` : '');
        return `<div class="stat-row"><span class="stat-lbl">${sd.l}</span><span class="stat-val">${curStats[sd.k]}${diffHtml}</span></div>`;
      }).join('') + `<div class="stat-row"><span class="stat-lbl">DRIVE</span><span class="stat-val" style="color:#22d3ee">${XPARTS_BY_ID[previewParts.legs].driveType}</span></div>`;
    }

    renderGaragePedestals() {
      const c = document.getElementById('garagePedestalCanvas');
      if (!c) return;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      const xs = [110, 300, 490];
      const ys = [128, 118, 128];
      for (let i = 0; i < 3; i++) {
        const unlocked = i < this.state.unlockedSlots;
        const active = i === this.garageSquadIdx;
        drawPedestal(ctx, xs[i], ys[i], 1.45, { active, locked: !unlocked });
        if (unlocked) {
          const d = this.state.squad[i];
          drawDroid(ctx, xs[i], ys[i] - 54, 1.02, d.parts, { facing: 1, memoryId: d.memoryId, time: this.time });
        } else {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.7)';
          ctx.font = '800 13px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('LOCKED', xs[i], ys[i] - 32);
        }
      }
    }

    // ==================== EXCHANGE UI ====================
    openExchange() {
      document.getElementById('exchangeOverlay').classList.remove('hidden');
      this.renderExchange();
    }

    countEquippedCopies(partId) {
      let c = 0;
      this.state.squad.forEach(d => {
        Object.values(d.parts).forEach(pid => {
          if (pid === partId) c++;
        });
      });
      return c;
    }

    renderExchange() {
      document.getElementById('exchangeCredits').textContent = this.state.credits;
      document.querySelectorAll('#exchangeTabs .tab-btn').forEach(t => {
        t.classList.toggle('active', t.dataset.tab === this.exchangeTab);
      });

      const listEl = document.getElementById('exchangeList');
      listEl.innerHTML = '';

      if (this.exchangeTab === 'buyParts') {
        XPARTS.forEach(p => {
          const owned = this.state.inventory.filter(id => id === p.id).length;
          const canAfford = this.state.credits >= p.price;
          const card = document.createElement('div');
          card.className = 'item-card';
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title">${p.name} <span class="rarity-badge rarity-${p.rarity}">${p.rarity}</span> <span style="font-size:11px;color:#94a3b8">Owned: ${owned}</span></div>
              <div class="item-sub">${p.setName} &bull; ${p.slot.toUpperCase()} &bull; HP ${p.hp} ATK ${p.atk} DEF ${p.def} SPD ${p.spd}</div>
            </div>
            <button type="button" class="chip-btn ${canAfford ? 'active' : ''}" ${canAfford ? '' : 'disabled'}>BUY ${p.price} CR</button>
          `;
          card.querySelector('button').addEventListener('click', () => {
            if (this.state.credits < p.price) return;
            AUDIO.playSfx('chest');
            this.state.credits -= p.price;
            this.state.inventory.push(p.id);
            this.save();
            this.updateHUD();
            this.renderExchange();
            this.showToast(`Purchased ${p.name}!`);
          });
          listEl.appendChild(card);
        });
      } else if (this.exchangeTab === 'buyMemories') {
        Object.values(XMEMORIES).forEach(m => {
          const owned = this.state.ownedMemories.includes(m.id);
          const canAfford = !owned && this.state.credits >= m.price;
          const card = document.createElement('div');
          card.className = 'item-card' + (owned ? ' equipped' : '');
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title"><span style="color:${m.color}">${m.name}</span> <span class="rarity-badge rarity-Elite">${m.element}</span></div>
              <div class="item-sub">${m.desc}<br>Overdrive Ult: <b>${m.ultName}</b></div>
            </div>
            <button type="button" class="chip-btn ${canAfford ? 'active' : ''}" ${owned || !canAfford ? 'disabled' : ''}>${owned ? 'OWNED' : `BUY ${m.price} CR`}</button>
          `;
          card.querySelector('button').addEventListener('click', () => {
            if (owned || this.state.credits < m.price) return;
            AUDIO.playSfx('chest');
            this.state.credits -= m.price;
            this.state.ownedMemories.push(m.id);
            this.save();
            this.updateHUD();
            this.renderExchange();
            this.showToast(`Acquired ${m.name} X-Memory!`);
          });
          listEl.appendChild(card);
        });
      } else {
        // Sell duplicate / spare parts for 50% CR
        const counts = {};
        this.state.inventory.forEach(pid => { counts[pid] = (counts[pid] || 0) + 1; });
        const sellable = Object.keys(counts).filter(pid => counts[pid] > this.countEquippedCopies(pid));
        if (sellable.length === 0) {
          listEl.innerHTML = '<div class="item-card"><div class="item-sub">No spare unequipped X-Parts available to sell. Win X-Clashes to salvage duplicates!</div></div>';
          return;
        }
        sellable.forEach(pid => {
          const p = XPARTS_BY_ID[pid];
          const spare = counts[pid] - this.countEquippedCopies(pid);
          const sellVal = Math.floor(p.price * 0.5);
          const card = document.createElement('div');
          card.className = 'item-card';
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title">${p.name} <span class="rarity-badge rarity-${p.rarity}">${p.rarity}</span> <span style="font-size:11px;color:#94a3b8">Spare: x${spare}</span></div>
              <div class="item-sub">${p.setName} &bull; ${p.slot.toUpperCase()}</div>
            </div>
            <button type="button" class="chip-btn active">SELL +${sellVal} CR</button>
          `;
          card.querySelector('button').addEventListener('click', () => {
            const idx = this.state.inventory.indexOf(pid);
            if (idx === -1) return;
            AUDIO.playSfx('click');
            this.state.inventory.splice(idx, 1);
            this.state.credits += sellVal;
            this.save();
            this.updateHUD();
            this.renderExchange();
            this.showToast(`Sold ${p.name} for +${sellVal} CR`);
          });
          listEl.appendChild(card);
        });
      }
    }

    // ==================== DECK (MAIN MENU) UI ====================
    openDeck() {
      AUDIO.startMusic('hangar');
      document.getElementById('deckOverlay').classList.remove('hidden');
      this.renderDeck();
    }

    renderDeck() {
      document.querySelectorAll('#deckTabs .tab-btn').forEach(t => {
        t.classList.toggle('active', t.dataset.tab === this.deckTab);
      });
      const content = document.getElementById('deckContent');
      content.innerHTML = '';

      if (this.deckTab === 'arena') {
        const defeatedCount = RANK_LADDER.filter((r) => this.state.defeated && this.state.defeated[r.id]).length;
        const hTower = document.createElement('div');
        hTower.className = 'deck-section-title';
        hTower.textContent = `15-Floor Sky-Tower Gauntlet (Cleared: ${this.state.towerFloor || 0}/15)`;
        content.appendChild(hTower);

        const nextFl = Math.min(15, (this.state.towerFloor || 0) + 1);
        const towerObj = SKY_TOWER_FLOORS[nextFl - 1];
        const tCard = document.createElement('div');
        tCard.className = 'item-card tower-highlight';
        tCard.innerHTML = `
          <div class="item-main">
            <div class="item-title">⚡ ${towerObj.name} <span class="rarity-badge rarity-Elite">${towerObj.title}</span></div>
            <div class="item-sub">Reward: ${towerObj.rewardCR} CR &bull; ${towerObj.rewardScrap} Scrap${towerObj.guaranteedPart ? ` &bull; Guaranteed: ${XPARTS_BY_ID[towerObj.guaranteedPart].name}` : ''}</div>
          </div>
          <button type="button" class="btn-primary btn-sm">CHALLENGE F${nextFl}</button>
        `;
        tCard.querySelector('button').addEventListener('click', () => {
          AUDIO.playSfx('click');
          document.getElementById('deckOverlay').classList.add('hidden');
          this.startOpponentBattle(towerObj.id);
        });
        content.appendChild(tCard);

        const hRank = document.createElement('div');
        hRank.className = 'deck-section-title';
        hRank.textContent = `Aeria Coast Rank Ladder (${defeatedCount}/${RANK_LADDER.length} Rivals Defeated)`;
        content.appendChild(hRank);

        RANK_LADDER.forEach((r) => {
          const beaten = !!(this.state.defeated && this.state.defeated[r.id]);
          const unlocked = r.rank <= defeatedCount + 2 || beaten;
          const card = document.createElement('div');
          card.className = 'item-card' + (beaten ? ' equipped' : '');
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title">#${r.rank} ${r.name} <span class="rarity-badge rarity-${r.tier === 'Apex' || r.tier === 'Secret' ? 'Elite' : r.tier === 'Gold' ? 'Rare' : 'Common'}">${r.tier}</span> ${beaten ? '<span class="diff-up">✓ CLEARED</span>' : ''}</div>
              <div class="item-sub">${r.title} &bull; ${r.squad.length}v${r.squad.length} &bull; +${r.rewardCR} CR &bull; +${r.rewardScrap} Scrap</div>
            </div>
            <button type="button" class="chip-btn ${unlocked ? 'active' : ''}" ${unlocked ? '' : 'disabled'}>${unlocked ? (beaten ? 'REMATCH' : 'BATTLE') : 'LOCKED'}</button>
          `;
          if (unlocked) {
            card.querySelector('button').addEventListener('click', () => {
              AUDIO.playSfx('click');
              document.getElementById('deckOverlay').classList.add('hidden');
              this.startOpponentBattle(r.id);
            });
          }
          content.appendChild(card);
        });
        return;
      } else if (this.deckTab === 'bounties') {
        const hB = document.createElement('div');
        hB.className = 'deck-section-title';
        hB.textContent = 'Repeatable Bounty Contracts (Farm CR & Forge Scrap)';
        content.appendChild(hB);

        BOUNTIES.forEach((b) => {
          const card = document.createElement('div');
          card.className = 'item-card';
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title">${b.name} <span class="rarity-badge rarity-${b.difficulty === 'Apex' || b.difficulty === 'Elite' ? 'Elite' : 'Rare'}">${b.difficulty}</span></div>
              <div class="item-sub">${b.desc}<br>Payout: +${b.rewardCR} CR &bull; +${b.rewardScrap} Scrap</div>
            </div>
            <button type="button" class="chip-btn active">HUNT</button>
          `;
          card.querySelector('button').addEventListener('click', () => {
            AUDIO.playSfx('click');
            document.getElementById('deckOverlay').classList.add('hidden');
            this.startOpponentBattle(b.targetOpp);
          });
          content.appendChild(card);
        });

        const hQ = document.createElement('div');
        hQ.className = 'deck-section-title';
        hQ.textContent = 'Aeria Coast Side Quests';
        content.appendChild(hQ);

        SIDE_QUESTS.forEach((q) => {
          const done = q.check(this.state);
          const claimed = !!(this.state.claimedQuests && this.state.claimedQuests[q.id]);
          const card = document.createElement('div');
          card.className = 'item-card' + (claimed ? ' equipped' : '');
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title">${q.title} ${claimed ? '<span class="diff-up">✓ CLAIMED</span>' : (done ? '<span class="diff-up">READY!</span>' : '')}</div>
              <div class="item-sub">${q.desc}<br>Reward: +${q.rewardCR} CR &bull; +${q.rewardScrap} Scrap</div>
            </div>
            <button type="button" class="chip-btn ${done && !claimed ? 'active' : ''}" ${done && !claimed ? '' : 'disabled'}>${claimed ? 'DONE' : (done ? 'CLAIM' : 'IN PROGRESS')}</button>
          `;
          if (done && !claimed) {
            card.querySelector('button').addEventListener('click', () => {
              AUDIO.playSfx('loot');
              this.state.credits += q.rewardCR;
              this.state.scrap = (this.state.scrap || 0) + q.rewardScrap;
              if (!this.state.claimedQuests) this.state.claimedQuests = {};
              this.state.claimedQuests[q.id] = true;
              this.save();
              this.updateHUD();
              this.showToast(`🎉 Quest Complete! +${q.rewardCR} CR & +${q.rewardScrap} Scrap!`);
              this.renderDeck();
            });
          }
          content.appendChild(card);
        });
        return;
      }

      if (this.deckTab === 'squad') {
        const h1 = document.createElement('div');
        h1.className = 'deck-section-title';
        h1.textContent = `Active Squad (${this.state.unlockedSlots}/3 Slots Unlocked) — Swap X-Memories Freely`;
        content.appendChild(h1);

        for (let i = 0; i < this.state.unlockedSlots; i++) {
          const d = this.state.squad[i];
          const setSkill = computeActiveSet(d.parts);
          const card = document.createElement('div');
          card.className = 'item-card';
          const memOpts = this.state.ownedMemories.map(mid =>
            `<option value="${mid}" ${d.memoryId === mid ? 'selected' : ''}>${XMEMORIES[mid].name} (${XMEMORIES[mid].element})</option>`
          ).join('');
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title">#${i + 1} ${d.nickname} ${setSkill ? `<span class="rarity-badge rarity-Elite">${setSkill.skillName}</span>` : ''}</div>
              <div class="item-sub">Optic: ${XPARTS_BY_ID[d.parts.optic].name} &bull; Drive: ${XPARTS_BY_ID[d.parts.legs].driveType}</div>
            </div>
            <select class="chip-btn" aria-label="X-Memory for ${d.nickname}">${memOpts}</select>
          `;
          card.querySelector('select').addEventListener('change', (e) => {
            AUDIO.playSfx('click');
            d.memoryId = e.target.value;
            this.save();
            this.renderDeck();
          });
          content.appendChild(card);
        }

        const h2 = document.createElement('div');
        h2.className = 'deck-section-title';
        h2.textContent = 'X-Memory Skill-XP Progression';
        content.appendChild(h2);

        this.state.ownedMemories.forEach(mid => {
          const m = XMEMORIES[mid];
          const p = this.state.memories[mid];
          const card = document.createElement('div');
          card.className = 'item-card';
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title"><span style="color:${m.color}">${m.name}</span> (${m.element})</div>
              <div class="item-sub">Melee Lv.${p.meleeLv} (${p.meleeXp}/${p.meleeLv * 60}) &bull; Ranged Lv.${p.rangedLv} (${p.rangedXp}/${p.rangedLv * 60}) &bull; Support Lv.${p.supportLv} (${p.supportXp}/${p.supportLv * 60})</div>
            </div>
          `;
          content.appendChild(card);
        });
      } else if (this.deckTab === 'collection') {
        const ownedSet = new Set(this.state.inventory);
        const h = document.createElement('div');
        h.className = 'deck-section-title';
        h.textContent = `X-Part Set Collection (${ownedSet.size}/${XPARTS.length} Unique X-Parts Owned)`;
        content.appendChild(h);

        Object.values(SET_SKILLS).forEach(sk => {
          const setParts = XPARTS.filter(p => p.setId === sk.id);
          const have = setParts.filter(p => ownedSet.has(p.id)).length;
          const card = document.createElement('div');
          card.className = 'item-card' + (have === 4 ? ' equipped' : '');
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title">${sk.name} <span class="rarity-badge rarity-${have === 4 ? 'Elite' : 'Standard'}">${have}/4</span></div>
              <div class="item-sub"><b>Set-Skill (${sk.skillName}):</b> ${sk.desc}</div>
            </div>
          `;
          content.appendChild(card);
        });
      } else if (this.deckTab === 'missions') {
        const missions = [
          { done: this.state.starterPicked, title: '1. Starter Chassis Briefing', desc: 'Talk to Mara in Garage and choose your K-99 starter X Droid.' },
          { done: !!this.state.defeated.jax, title: '2. Street Rookie — Jax (1v1)', desc: 'Defeat Jax in Aeria Coast to unlock Squad Slot #2 & Viper X-Memory.' },
          { done: !!this.state.defeated.torque, title: '3. Dock Bruiser — Torque (2v2)', desc: 'Defeat Torque by the Harbor Pier to unlock Squad Slot #3 & Bastion X-Memory.' },
          { done: !!this.state.defeated.vex, title: '4. Colosseum Rival — Vex (3v3)', desc: 'Enter Neon Colosseum and defeat Vex\'s VX-9 Apex squad.' },
          { done: Object.keys(this.state.openedChests).length >= 4, title: 'Side Op: Aeria Coast Caches', desc: `Found ${Object.keys(this.state.openedChests).length}/4 hidden Credit caches in Aeria Coast.` }
        ];
        missions.forEach(m => {
          const card = document.createElement('div');
          card.className = 'item-card' + (m.done ? ' equipped' : '');
          card.innerHTML = `
            <div class="item-main">
              <div class="item-title">${m.done ? '✔ ' : '○ '}${m.title}</div>
              <div class="item-sub">${m.desc}</div>
            </div>
          `;
          content.appendChild(card);
        });
      } else {
        // Settings tab
        const atbRow = document.createElement('div');
        atbRow.className = 'setting-row';
        atbRow.innerHTML = `
          <div><b>ATB Combat Mode</b><div class="item-sub">Wait pauses ATB during command choice; Active runs live.</div></div>
          <button type="button" class="chip-btn active" id="setAtbBtn">${this.state.settings.atbMode.toUpperCase()}</button>
        `;
        atbRow.querySelector('button').addEventListener('click', () => {
          AUDIO.playSfx('click');
          this.state.settings.atbMode = this.state.settings.atbMode === 'wait' ? 'active' : 'wait';
          this.save();
          this.renderDeck();
        });
        content.appendChild(atbRow);

        const audioRow = document.createElement('div');
        audioRow.className = 'setting-row';
        audioRow.innerHTML = `
          <div><b>Synth Music &amp; SFX</b><div class="item-sub">Toggle procedural Web Audio soundtrack and effects.</div></div>
          <button type="button" class="chip-btn ${!this.state.settings.muted ? 'active' : ''}">${this.state.settings.muted ? 'MUTED' : 'ON'}</button>
        `;
        audioRow.querySelector('button').addEventListener('click', () => {
          this.toggleMute();
          this.renderDeck();
        });
        content.appendChild(audioRow);

        const dpadRow = document.createElement('div');
        dpadRow.className = 'setting-row';
        dpadRow.innerHTML = `
          <div><b>Virtual D-Pad Overlay</b><div class="item-sub">Show on-screen D-Pad in addition to Tap-to-Walk.</div></div>
          <button type="button" class="chip-btn ${this.state.settings.dpad ? 'active' : ''}">${this.state.settings.dpad ? 'ON' : 'OFF'}</button>
        `;
        dpadRow.querySelector('button').addEventListener('click', () => {
          AUDIO.playSfx('click');
          this.state.settings.dpad = !this.state.settings.dpad;
          this.applySettings();
          this.save();
          this.renderDeck();
        });
        content.appendChild(dpadRow);

        // Save Export / Import
        const saveSec = document.createElement('div');
        saveSec.className = 'item-card';
        saveSec.style.flexDirection = 'column';
        saveSec.style.alignItems = 'stretch';
        saveSec.innerHTML = `
          <div class="item-title">Save Code (Export / Import)</div>
          <textarea id="saveCodeArea" class="save-box" placeholder="Click Export to generate a save code, or paste one here to Import..."></textarea>
          <div style="display:flex;gap:8px;margin-top:6px;">
            <button type="button" class="chip-btn active" id="btnExportSave">EXPORT CODE</button>
            <button type="button" class="chip-btn" id="btnImportSave">IMPORT CODE</button>
            <button type="button" class="chip-btn" id="btnResetSave" style="margin-left:auto;border-color:#f87171;color:#f87171">RESET SAVE</button>
          </div>
        `;
        content.appendChild(saveSec);

        saveSec.querySelector('#btnExportSave').addEventListener('click', () => {
          AUDIO.playSfx('click');
          const code = this.exportSaveCode();
          const area = saveSec.querySelector('#saveCodeArea');
          area.value = code;
          area.select();
          this.showToast('Save code exported!');
        });
        saveSec.querySelector('#btnImportSave').addEventListener('click', () => {
          const area = saveSec.querySelector('#saveCodeArea');
          if (this.importSaveCode(area.value)) {
            this.renderDeck();
          }
        });
        saveSec.querySelector('#btnResetSave').addEventListener('click', () => {
          if (confirm('Reset all X Droids progress and start fresh?')) {
            localStorage.removeItem(SAVE_KEY);
            this.state = createDefaultState();
            this.save();
            document.getElementById('deckOverlay').classList.add('hidden');
            this.updateHUD();
            this.startMaraIntro();
          }
        });
      }
    }

    // ==================== MAIN GAME LOOP ====================
    loop(ts) {
      const dt = Math.min(0.05, (ts - (this.lastTs || ts)) / 1000);
      this.lastTs = ts;
      this.time += dt;

      // Flashy Live Animated Steampunk-Sci-Fi Battle Showcase on Title Screen!
      if (!this.inGame) {
        const tc = document.getElementById('titleDroidCanvas');
        if (tc) {
          const tctx = tc.getContext('2d');
          const W = tc.width, H = tc.height;
          tctx.clearRect(0, 0, W, H);

          // Perspective steel arena deck & glowing clash line
          const floorY = H * 0.68;
          const fg = tctx.createLinearGradient(0, floorY, 0, H);
          fg.addColorStop(0, 'rgba(38, 46, 58, 0.92)');
          fg.addColorStop(1, 'rgba(14, 18, 24, 0.98)');
          tctx.fillStyle = fg;
          tctx.fillRect(0, floorY, W, H - floorY);
          tctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
          tctx.lineWidth = 1.5;
          tctx.beginPath(); tctx.moveTo(0, floorY); tctx.lineTo(W, floorY); tctx.stroke();

          // Live clash cycle (2.4s loop: Hero shoots plasma bolt -> Boss slashes back!)
          const cyc = (this.time % 2.4) / 2.4;
          const heroAttacking = cyc < 0.5;
          const subT = heroAttacking ? (cyc / 0.5) : ((cyc - 0.5) / 0.5);
          const heroAnim = heroAttacking
            ? { type: 'ranged', phase: subT < 0.35 ? 'windup' : subT < 0.78 ? 'strike' : 'recoil', t: subT, slot: 'rArm' }
            : null;
          const bossAnim = !heroAttacking
            ? { type: 'melee', phase: subT < 0.35 ? 'windup' : subT < 0.78 ? 'strike' : 'recoil', t: subT, slot: 'lArm' }
            : null;

          // Left Hero Droid (JNK-1 Rustblade Scrap Striker)
          drawDroid(tctx, W * 0.28, H * 0.56, 1.42, {
            optic: 'rustblade_optic', lArm: 'rustblade_larm', rArm: 'rustblade_rarm', legs: 'rustblade_legs'
          }, {
            facing: 1, memoryId: 'volt', time: this.time,
            attackAnim: heroAnim,
            flinch: (!heroAttacking && subT > 0.45 && subT < 0.8) ? Math.sin(((subT - 0.45) / 0.35) * Math.PI) * 0.7 : 0
          });

          // Right Rival Boss Droid (VX-9 Apex Prototype)
          drawDroid(tctx, W * 0.72, H * 0.56, 1.42, {
            optic: 'apex_optic', lArm: 'apex_larm', rArm: 'apex_rarm', legs: 'apex_legs'
          }, {
            facing: -1, memoryId: 'phantom', time: this.time, overdriveReady: true,
            attackAnim: bossAnim,
            flinch: (heroAttacking && subT > 0.45 && subT < 0.8) ? Math.sin(((subT - 0.45) / 0.35) * Math.PI) * 0.7 : 0
          });

          // Center Clash Plasma Bolts & Sparks
          if (heroAttacking && subT > 0.32 && subT < 0.75) {
            const bp = Math.min(1, (subT - 0.32) / 0.28);
            const bx = W * 0.36 + (W * 0.32) * bp;
            tctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
            tctx.lineWidth = 12;
            tctx.lineCap = 'round';
            tctx.beginPath(); tctx.moveTo(W * 0.36, H * 0.52); tctx.lineTo(bx, H * 0.52); tctx.stroke();
            tctx.strokeStyle = '#ffffff';
            tctx.lineWidth = 4;
            tctx.beginPath(); tctx.moveTo(W * 0.36, H * 0.52); tctx.lineTo(bx, H * 0.52); tctx.stroke();
          } else if (!heroAttacking && subT > 0.38 && subT < 0.78) {
            const sp = (subT - 0.38) / 0.40;
            const alpha = Math.sin(sp * Math.PI);
            tctx.save();
            tctx.globalAlpha = alpha;
            tctx.strokeStyle = '#f43f5e';
            tctx.lineWidth = 10 * alpha;
            tctx.beginPath(); tctx.arc(W * 0.42, H * 0.53, 34, -1.0, 1.0); tctx.stroke();
            tctx.strokeStyle = '#ffffff';
            tctx.lineWidth = 4 * alpha;
            tctx.beginPath(); tctx.arc(W * 0.42, H * 0.53, 32, -0.9, 0.9); tctx.stroke();
            tctx.restore();
          }
        }
        requestAnimationFrame(next => this.loop(next));
        return;
      }

      // Battle Tick
      if (this.battle.active) {
        this.battle.tick(dt);
        requestAnimationFrame(next => this.loop(next));
        return;
      }

      // Dialogue Typewriter
      if (this.dialogueCurrent && this.dialogueCharIdx < this.dialogueCurrent.text.length) {
        this.dialogueTimer += dt;
        const step = Math.floor(this.dialogueTimer * 48);
        if (step > 0) {
          this.dialogueTimer = 0;
          this.dialogueCharIdx = Math.min(this.dialogueCurrent.text.length, this.dialogueCharIdx + step);
          document.getElementById('dialogueText').textContent = this.dialogueCurrent.text.slice(0, this.dialogueCharIdx);
          if (this.dialogueCharIdx % 4 === 0) AUDIO.playSfx('talk');
        }
      }

      // Overworld Movement
      if (!this.isAnyModalOpen() && !this.dialogueCurrent) {
        this.updateWorldMovement(dt);
      }

      // Animate Pedestal Garage preview droid & squad pedestals while Garage is open
      const garageModal = document.getElementById('garageOverlay');
      if (garageModal && !garageModal.classList.contains('hidden')) {
        this.renderGaragePreviewOnly();
        this.renderGaragePedestals();
      }

      // Render 2D World
      const map = MAPS[this.state.currentMap];
      this.worldRenderer.render(this.state, map, this.time);

      // Update Interact FAB
      const nearby = (!this.isAnyModalOpen() && !this.dialogueCurrent) ? this.findNearbyInteractable() : null;
      const fab = document.getElementById('btnInteract');
      if (nearby) {
        document.getElementById('interactLabel').textContent = nearby.label;
        fab.classList.remove('hidden');
      } else {
        fab.classList.add('hidden');
      }

      requestAnimationFrame(next => this.loop(next));
    }

    updateWorldMovement(dt) {
      const map = MAPS[this.state.currentMap];
      const p = this.state.player;

      // Interpolate visual position toward logical tile
      const speed = 7.2;
      const dx = p.x - p.px;
      const dy = p.y - p.py;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.02) {
        const step = Math.min(dist, speed * dt);
        p.px += (dx / dist) * step;
        p.py += (dy / dist) * step;
        return;
      } else {
        p.px = p.x;
        p.py = p.y;
      }

      // Check if standing on a door/exit mat when walking via keyboard or path
      const doorUnder = (map.doors || []).find(d => d.x === p.x && d.y === p.y);
      if (doorUnder && this.state.pendingInteract && this.state.pendingInteract.kind === 'door') {
        this.executeInteraction(this.state.pendingInteract);
        return;
      }

      // Keyboard / D-Pad 8-directional isometric screen-space movement
      let sxIn = 0, syIn = 0;
      if (this.keys.ArrowUp || this.keys.KeyW || this.keys.DPAD_up) syIn -= 1;
      if (this.keys.ArrowDown || this.keys.KeyS || this.keys.DPAD_down) syIn += 1;
      if (this.keys.ArrowLeft || this.keys.KeyA || this.keys.DPAD_left) sxIn -= 1;
      if (this.keys.ArrowRight || this.keys.KeyD || this.keys.DPAD_right) sxIn += 1;

      if (sxIn !== 0 || syIn !== 0) {
        this.state.walkPath = [];
        this.state.walkTarget = null;
        this.state.pendingInteract = null;
        // Map screen-space input to isometric tile delta:
        // Screen UP = (-1,-1), DOWN = (1,1), LEFT = (-1,1), RIGHT = (1,-1)
        const mx = Math.sign(sxIn + syIn);
        const my = Math.sign(syIn - sxIn);
        p.dir = sxIn < 0 ? 'left' : sxIn > 0 ? 'right' : syIn < 0 ? 'up' : 'down';

        let nx = p.x + mx;
        let ny = p.y + my;
        let canStep = this.isWalkable(map, nx, ny) &&
          (mx === 0 || my === 0 || (this.isWalkable(map, p.x + mx, p.y) && this.isWalkable(map, p.x, p.y + my)));

        // Smooth wall-sliding on isometric diagonals
        if (!canStep && mx !== 0 && my !== 0) {
          if (this.isWalkable(map, p.x + mx, p.y)) {
            nx = p.x + mx; ny = p.y; canStep = true;
          } else if (this.isWalkable(map, p.x, p.y + my)) {
            nx = p.x; ny = p.y + my; canStep = true;
          }
        }

        if (canStep) {
          p.x = nx;
          p.y = ny;
          AUDIO.playSfx('step');
          const stepDoor = (map.doors || []).find(d => d.x === nx && d.y === ny);
          if (stepDoor) {
            this.state.pendingInteract = { kind: 'door', obj: stepDoor };
          }
        }
        return;
      }

      // Follow Tap-to-Walk 8-directional path
      if (this.state.walkPath.length > 0) {
        const nextTile = this.state.walkPath.shift();
        if (this.isWalkable(map, nextTile.x, nextTile.y)) {
          const stepDx = nextTile.x - p.x;
          const stepDy = nextTile.y - p.y;
          if (stepDx !== 0 || stepDy !== 0) {
            const isoScreenDx = stepDx - stepDy;
            const isoScreenDy = stepDx + stepDy;
            if (isoScreenDx < 0) p.dir = 'left';
            else if (isoScreenDx > 0) p.dir = 'right';
            else p.dir = isoScreenDy < 0 ? 'up' : 'down';
          }
          p.x = nextTile.x;
          p.y = nextTile.y;
          AUDIO.playSfx('step');
          const stepDoor = (map.doors || []).find(d => d.x === nextTile.x && d.y === nextTile.y);
          if (stepDoor && !this.state.pendingInteract) {
            this.state.pendingInteract = { kind: 'door', obj: stepDoor };
            this.state.walkPath = [];
          }
        } else {
          this.state.walkPath = [];
        }
        if (this.state.walkPath.length === 0) {
          this.state.walkTarget = null;
          if (this.state.pendingInteract && this.state.pendingInteract.kind !== 'door') {
            const pend = this.state.pendingInteract;
            this.state.pendingInteract = null;
            this.executeInteraction(pend);
          }
        }
      }
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.XD_GAME = new XDroidsGame();
  });
})(window);
