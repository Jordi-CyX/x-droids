/* ==========================================================================
   X Droids — Center-Line Running 3v3 ATB Battle Engine (Articulated Combat)
   - Droids physically charge toward the glowing brass/cyan center command line
   - Full visible attack phases: windup -> strike -> recoil -> return
   - Melee lunge & slash arc, Ranged muzzle flash & bolt, Optic visor beam,
     Support shield/repair rings, Overdrive cut-in banner, & target flinch/sparks
   ========================================================================== */
(function (global) {
  const { XPARTS_BY_ID: XPART_BY_ID, XMEMORIES: MEMORY_BY_ID, ARENAS, SET_SKILLS, XPARTS } = global.XD_DATA;
  const ELEMENT_ADV = { volt: 'viper', viper: 'phantom', phantom: 'bastion', bastion: 'volt' };
  const { drawDroid, drawBodySilhouette, getAsset } = global.XD_RENDER;
  const AUDIO = global.XD_AUDIO;

  function computeActiveSet(partsMap) {
    if (!partsMap) return null;
    const ids = ['optic', 'lArm', 'rArm', 'legs'].map((s) => {
      const p = XPART_BY_ID[partsMap[s]];
      return p ? p.setId : null;
    });
    if (ids[0] && ids.every((id) => id === ids[0])) {
      return SET_SKILLS[ids[0]] || null;
    }
    return null;
  }

  class XClashEngine {
    constructor(game) {
      this.game = game;
      this.active = false;
      this.time = 0;
      this.speedMult = 1;
      this.autoBattle = false;
      this.selectedTargetId = null;
      this.pendingFighter = null;
      this.camera = { zoom: 1, tx: 0, ty: 0, targetZoom: 1, targetTx: 0, targetTy: 0, shake: 0 };
      this.vfx = [];
      this.floaties = [];
      this.cutin = null;
      this.result = null;
      this.hitStop = 0;
      this.onFinish = null;
      this.xpUsed = { melee: 0, ranged: 0, support: 0 };

      this.el = {
        overlay: document.getElementById('battleOverlay'),
        canvas: document.getElementById('battleCanvas'),
        oppName: document.getElementById('battleOpponentName'),
        terrainBadge: document.getElementById('battleTerrainBadge'),
        btnSpeed: document.getElementById('btnBattleSpeed'),
        btnAuto: document.getElementById('btnBattleAuto'),
        btnMute: document.getElementById('btnBattleMute'),
        banner: document.getElementById('battleBanner'),
        allyCol: document.getElementById('allyStatusCol'),
        enemyCol: document.getElementById('enemyStatusCol'),
        log: document.getElementById('battleLog'),
        cmdHeader: document.getElementById('commandHeader'),
        cmdButtons: document.getElementById('commandButtons'),
        resModal: document.getElementById('battleResultModal'),
        resKicker: document.getElementById('resultKicker'),
        resTitle: document.getElementById('resultTitle'),
        resSummary: document.getElementById('resultSummary'),
        dropSection: document.getElementById('dropSection'),
        dropChoices: document.getElementById('dropChoices'),
        btnContinue: document.getElementById('btnResultContinue')
      };
      this.ctx = this.el.canvas.getContext('2d');

      this.el.btnSpeed.addEventListener('click', () => {
        this.speedMult = this.speedMult === 1 ? 2 : 1;
        this.el.btnSpeed.textContent = `${this.speedMult}x`;
        AUDIO.playSfx('click');
      });
      this.el.btnAuto.addEventListener('click', () => {
        this.autoBattle = !this.autoBattle;
        this.el.btnAuto.textContent = `AUTO: ${this.autoBattle ? 'ON' : 'OFF'}`;
        this.el.btnAuto.classList.toggle('active', this.autoBattle);
        if (this.autoBattle && this.pendingFighter) {
          const f = this.pendingFighter;
          this.pendingFighter = null;
          this.dispatchCharge(f, this.chooseAutoAction(f));
        }
        AUDIO.playSfx('click');
      });
      this.el.btnMute.addEventListener('click', () => {
        this.game.toggleMute();
      });
      this.el.canvas.addEventListener('pointerdown', (ev) => this.onCanvasTap(ev));
      this.el.btnContinue.addEventListener('click', () => this.closeBattle());
    }

    start(opponent, onFinish) {
      this.opponent = opponent;
      this.onFinish = onFinish;
      this.arena = ARENAS[opponent.arena] || ARENAS.street;
      this.active = true;
      this.result = null;
      this.time = 0;
      this.vfx = [];
      this.floaties = [];
      this.cutin = null;
      this.hitStop = 0;
      this.pendingFighter = null;
      this.xpUsed = { melee: 0, ranged: 0, support: 0 };
      this.camera = { zoom: 1, tx: 0, ty: 0, targetZoom: 1, targetTx: 0, targetTy: 0, shake: 0 };

      const st = this.game.state;
      const teamCount = Math.min(st.unlockedSlots || 1, (opponent.squad || opponent.droids || opponent.team).length, st.squad.length);
      const playerSquad = st.squad.slice(0, teamCount);

      this.playerTeam = playerSquad.map((d, i) => this.makeFighter(d, 'player', i));
      this.enemyTeam = (opponent.squad || opponent.droids || opponent.team).map((d, i) => this.makeFighter(d, 'enemy', i));
      this.allFighters = [...this.playerTeam, ...this.enemyTeam];
      this.layoutFighters();
      this.selectedTargetId = this.enemyTeam[0] ? this.enemyTeam[0].id : null;

      this.el.oppName.textContent = `VS ${opponent.name.toUpperCase()}`;
      this.el.terrainBadge.textContent = this.arena.name;
      this.el.resModal.classList.add('hidden');
      this.el.overlay.classList.remove('hidden');
      this.layoutFighters();
      this.el.btnSpeed.textContent = `${this.speedMult}x`;
      this.el.btnAuto.textContent = `AUTO: ${this.autoBattle ? 'ON' : 'OFF'}`;

      AUDIO.startMusic((opponent.arena === 'colosseum' || opponent.tier === 'Apex' || opponent.tier === 'Secret' || (opponent.floor && opponent.floor % 5 === 0)) ? 'boss' : 'battle');
      this.log(`X-CLASH STARTED — ${this.arena.name} (${this.arena.desc})`);
      this.renderStatusCards();
      this.renderCommandBar();
      this.renderCanvas();
    }

    makeFighter(cfg, team, idx) {
      const mem = MEMORY_BY_ID[cfg.memoryId] || MEMORY_BY_ID.volt;
      const parts = {};
      const partIds = cfg.parts;
      ['optic', 'lArm', 'rArm', 'legs'].forEach((slot) => {
        const def = XPART_BY_ID[partIds[slot]];
        parts[slot] = {
          def,
          hp: def ? def.hp : 45,
          maxHp: def ? def.hp : 45,
          charges: def && def.charges ? def.charges : null
        };
      });

      const setSkill = computeActiveSet(partIds);
      const legsDef = parts.legs.def;
      const driveType = legsDef ? legsDef.driveType : 'Bipedal';
      const terrain = (this.arena.bonuses && this.arena.bonuses[driveType]) || { spd: 1, def: 1, evade: 0 };

      const baseSpd = ['optic', 'lArm', 'rArm', 'legs'].reduce((s, k) => s + (parts[k].def ? parts[k].def.spd : 0), 0);
      const baseDef = ['optic', 'lArm', 'rArm', 'legs'].reduce((s, k) => s + (parts[k].def ? parts[k].def.def : 0), 0);
      const baseEvade = ['optic', 'lArm', 'rArm', 'legs'].reduce((s, k) => s + (parts[k].def ? parts[k].def.evade : 0), 0);

      const memRecord = team === 'player' && this.game.state.memories[mem.id];
      const lvl = memRecord ? Math.max(1, Math.floor((memRecord.meleeLv + memRecord.rangedLv + memRecord.supportLv) / 3)) : (cfg.level || 1);

      return {
        id: `${team}_${idx}`,
        team,
        idx,
        name: cfg.nickname || cfg.name || 'X-Droid',
        memoryId: mem.id,
        memory: mem,
        level: lvl,
        parts,
        partIds,
        setSkill,
        driveType,
        spd: Math.round(baseSpd * (terrain.spd || 1) * (setSkill && setSkill.bonus.spdMult ? setSkill.bonus.spdMult : 1)),
        def: Math.round(baseDef * (terrain.def || 1)),
        evade: baseEvade + (terrain.evade || 0) + (setSkill && setSkill.bonus.evadeAdd ? setSkill.bonus.evadeAdd : 0),
        atb: team === 'player' ? 38 + idx * 14 : 26 + idx * 12,
        overdrive: 0,
        shield: 0,
        scanned: 0,
        ko: false,
        hitFlash: 0,
        flinch: 0,
        phase: 'idle',
        progress: 0,
        pendingAction: null,
        attackState: null,
        homeX: 0,
        homeY: 0,
        x: 0,
        y: 0
      };
    }

    syncCanvasSize() {
      const wrap = document.getElementById('battleArenaWrap');
      if (!wrap || !this.el.canvas) return;
      const rect = wrap.getBoundingClientRect();
      const targetW = Math.max(360, Math.round(rect.width));
      const targetH = Math.max(240, Math.round(rect.height));
      if (this.el.canvas.width !== targetW || this.el.canvas.height !== targetH) {
        this.el.canvas.width = targetW;
        this.el.canvas.height = targetH;
      }
    }

    layoutFighters() {
      this.syncCanvasSize();
      const W = this.el.canvas.width;
      const H = this.el.canvas.height;
      const pYs = this.playerTeam.length === 1 ? [H * 0.54] : this.playerTeam.length === 2 ? [H * 0.38, H * 0.69] : [H * 0.24, H * 0.50, H * 0.76];
      const eYs = this.enemyTeam.length === 1 ? [H * 0.54] : this.enemyTeam.length === 2 ? [H * 0.38, H * 0.69] : [H * 0.24, H * 0.50, H * 0.76];
      const sidePad = W < 520 ? 0.17 : 0.19;

      this.playerTeam.forEach((f, i) => {
        f.homeX = W * sidePad;
        f.homeY = pYs[i];
        f.x = f.homeX;
        f.y = f.homeY;
      });
      this.enemyTeam.forEach((f, i) => {
        f.homeX = W * (1 - sidePad);
        f.homeY = eYs[i];
        f.x = f.homeX;
        f.y = f.homeY;
      });
    }

    getTotalHP(f) {
      return ['optic', 'lArm', 'rArm', 'legs'].reduce((s, k) => s + Math.max(0, f.parts[k].hp), 0);
    }

    getMaxHP(f) {
      return ['optic', 'lArm', 'rArm', 'legs'].reduce((s, k) => s + f.parts[k].maxHp, 0);
    }

    getEffectiveSpd(f) {
      let spd = f.spd;
      if (f.parts.legs.hp <= 0) spd *= 0.55;
      return Math.max(12, spd);
    }

    log(msg) {
      this.el.log.textContent = msg;
    }

    onCanvasTap(ev) {
      if (!this.active) return;
      const rect = this.el.canvas.getBoundingClientRect();
      const sx = (ev.clientX - rect.left) * (this.el.canvas.width / rect.width);
      const sy = (ev.clientY - rect.top) * (this.el.canvas.height / rect.height);
      let best = null;
      let bestDist = 78;
      this.enemyTeam.forEach((e) => {
        if (e.ko) return;
        const d = Math.hypot(e.x - sx, e.y - sy);
        if (d < bestDist) { bestDist = d; best = e; }
      });
      if (best) {
        this.selectedTargetId = best.id;
        AUDIO.playSfx('click');
        this.renderStatusCards();
      }
    }

    tick(rawDt) {
      if (!this.active) return;
      const dt = Math.min(rawDt, 0.05) * this.speedMult;
      this.time += dt;

      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - rawDt);
        this.camera.shake = Math.max(0, this.camera.shake - rawDt * 24);
        this.renderCanvas();
        return;
      }

      this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * Math.min(1, rawDt * 7.5);
      this.camera.tx += (this.camera.targetTx - this.camera.tx) * Math.min(1, rawDt * 7.5);
      this.camera.ty += (this.camera.targetTy - this.camera.ty) * Math.min(1, rawDt * 7.5);
      this.camera.shake = Math.max(0, this.camera.shake - rawDt * 28);

      if (this.cutin) {
        this.cutin.life -= rawDt;
        if (this.cutin.life <= 0) this.cutin = null;
      }

      if (this.cutaway) {
        this.cutaway.timer += dt;
        if (this.cutaway.timer >= this.cutaway.dur) this.cutaway = null;
      }

      this.allFighters.forEach((f) => {
        if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - rawDt * 3.8);
        if (f.flinch > 0) f.flinch = Math.max(0, f.flinch - rawDt * 3.2);
      });

      this.vfx = this.vfx.filter((v) => {
        v.life -= dt;
        if (v.vx) { v.x += v.vx * dt; v.y += v.vy * dt; }
        return v.life > 0;
      });
      this.floaties = this.floaties.filter((fl) => {
        fl.life -= dt;
        fl.y -= 28 * dt;
        return fl.life > 0;
      });

      const someoneActing = this.allFighters.some((f) => !f.ko && f.phase === 'executing');
      const atbMode = (this.game.state.settings && this.game.state.settings.atbMode) || 'wait';
      const waitingForPlayer = !!(this.pendingFighter && atbMode === 'wait');

      // Advance articulated attack phases (windup -> strike -> recoil)
      this.allFighters.forEach((f) => {
        if (f.ko || f.phase !== 'executing' || !f.attackState) return;
        this.advanceAttackState(f, dt);
      });

      // Advance ATB & Center-Line Running
      if (!waitingForPlayer && !someoneActing && !this.result) {
        const centerLineX = this.el.canvas.width * 0.5;
        for (const f of this.allFighters) {
          if (f.ko) continue;

          if (f.phase === 'idle') {
            f.atb += this.getEffectiveSpd(f) * dt * 0.65;
            if (f.atb >= 100) {
              f.atb = 100;
              this.handleReadyFighter(f);
              if (this.pendingFighter && atbMode === 'wait') break;
            }
          } else if (f.phase === 'charging') {
            const runSpeed = 0.72 + (this.getEffectiveSpd(f) / 140);
            f.progress = Math.min(1, f.progress + dt * runSpeed);
            const targetX = f.team === 'player' ? centerLineX - 42 : centerLineX + 42;
            f.x = f.homeX + (targetX - f.homeX) * f.progress;
            f.y = f.homeY;
            if (f.progress >= 1) {
              this.beginAttackSequence(f);
              break;
            }
          } else if (f.phase === 'returning') {
            const backSpeed = 0.90 + (this.getEffectiveSpd(f) / 140);
            f.progress = Math.max(0, f.progress - dt * backSpeed);
            const targetX = f.team === 'player' ? centerLineX - 42 : centerLineX + 42;
            f.x = f.homeX + (targetX - f.homeX) * f.progress;
            f.y = f.homeY;
            if (f.progress <= 0) {
              f.phase = 'idle';
              f.atb = 0;
              f.x = f.homeX;
              f.y = f.homeY;
            }
          }
        }
      }

      this.renderCanvas();
      this.renderStatusCards();
    }

    handleReadyFighter(f) {
      if (f.team === 'player') {
        if (this.autoBattle) {
          this.dispatchCharge(f, this.chooseAutoAction(f));
        } else {
          this.pendingFighter = f;
          const aliveEnemy = this.enemyTeam.find((e) => !e.ko && e.id === this.selectedTargetId) || this.enemyTeam.find((e) => !e.ko);
          this.selectedTargetId = aliveEnemy ? aliveEnemy.id : null;
          this.renderCommandBar();
        }
      } else {
        this.dispatchCharge(f, this.chooseEnemyAction(f));
      }
    }

    dispatchCharge(f, action) {
      f.pendingAction = action;
      f.phase = 'charging';
      f.progress = 0;
      this.log(`${f.name} charges toward the Clash Line!`);
      this.renderCommandBar();
    }

    chooseAutoAction(f) {
      const target = this.enemyTeam.find((e) => !e.ko && e.id === this.selectedTargetId) || this.enemyTeam.find((e) => !e.ko);
      if (f.overdrive >= 100) return { kind: 'overdrive', targetId: target && target.id };
      const usable = ['rArm', 'lArm', 'optic'].filter((slot) => {
        const p = f.parts[slot];
        if (!p || p.hp <= 0) return false;
        if (slot === 'optic' && p.charges !== null && p.charges <= 0) return false;
        return true;
      });
      if (usable.length === 0) return { kind: 'tackle', targetId: target && target.id };
      const best = usable.sort((a, b) => (f.parts[b].def.actionPower || 0) - (f.parts[a].def.actionPower || 0))[0];
      return { kind: best, targetId: target && target.id };
    }

    chooseEnemyAction(f) {
      const alivePlayers = this.playerTeam.filter((p) => !p.ko);
      if (alivePlayers.length === 0) return { kind: 'tackle', targetId: null };
      const aiLvl = (this.opponent.ai === 'boss' ? 3 : this.opponent.ai === 'bruiser' ? 2 : 1);
      let target = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
      if (aiLvl >= 2) target = [...alivePlayers].sort((a, b) => this.getTotalHP(a) - this.getTotalHP(b))[0];
      if (f.overdrive >= 100) return { kind: 'overdrive', targetId: target.id };

      const usable = ['rArm', 'lArm', 'optic'].filter((slot) => {
        const p = f.parts[slot];
        if (!p || p.hp <= 0) return false;
        if (slot === 'optic' && p.charges !== null && p.charges <= 0) return false;
        return true;
      });
      if (usable.length === 0) return { kind: 'tackle', targetId: target.id };
      const pick = aiLvl >= 2
        ? usable.sort((a, b) => (f.parts[b].def.actionPower || 0) - (f.parts[a].def.actionPower || 0))[0]
        : usable[Math.floor(Math.random() * usable.length)];
      return { kind: pick, targetId: target.id };
    }

    beginAttackSequence(attacker) {
      attacker.phase = 'executing';
      const action = attacker.pendingAction || { kind: 'tackle', targetId: null };
      const enemyList = attacker.team === 'player' ? this.enemyTeam : this.playerTeam;
      let target = enemyList.find((e) => !e.ko && e.id === action.targetId) || enemyList.find((e) => !e.ko);
      if (!target) {
        attacker.phase = 'returning';
        return;
      }

      const isUlt = action.kind === 'overdrive';
      const isTackle = action.kind === 'tackle';
      const partObj = !isUlt && !isTackle ? attacker.parts[action.kind] : null;
      const def = partObj ? partObj.def : null;

      let animType = 'melee';
      if (isUlt) animType = 'overdrive';
      else if (action.kind === 'optic' && def && def.actionType !== 'support') animType = 'optic';
      else if (def && def.actionType === 'support') animType = 'support';
      else if (def && def.actionType === 'ranged') animType = 'ranged';
      else animType = 'melee';

      if (action.kind === 'optic' && partObj && partObj.charges !== null) {
        partObj.charges = Math.max(0, partObj.charges - 1);
      }

      attacker.attackState = {
        kind: action.kind,
        type: animType,
        phase: 'windup',
        timer: 0,
        dur: isUlt ? 0.36 : 0.24,
        slot: isTackle || isUlt ? 'rArm' : action.kind,
        target,
        def,
        isUlt,
        isTackle,
        applied: false
      };

      const midX = (attacker.x + target.x) * 0.5;
      const midY = (attacker.y + target.y) * 0.5;
      this.camera.targetZoom = isUlt ? 1.18 : 1.09;
      this.camera.targetTx = (this.el.canvas.width * 0.5 - midX) * 0.26;
      this.camera.targetTy = (this.el.canvas.height * 0.5 - midY) * 0.22;

      if (animType !== 'support' && target && target !== attacker) {
        const moveName = isUlt
          ? attacker.memory.ultName
          : (def && def.actionName ? def.actionName : 'Scrap Tackle');
        const moveColor = (def && def.visual && def.visual.accent) || attacker.memory.color || '#38bdf8';
        AUDIO.playSfx('cutin');
      this.cutaway = {
          attacker,
          target,
          type: animType,
          slot: isTackle || isUlt ? 'rArm' : action.kind,
          actionName: moveName,
          color: moveColor,
          timer: 0,
          dur: isUlt ? 0.85 : 0.72
        };
      }

      if (isUlt) {
        attacker.overdrive = 0;
        AUDIO.playSfx('overdrive');
        this.cutin = { name: attacker.name, ultName: attacker.memory.ultName, color: attacker.memory.color, life: 1.05 };
        this.log(`⚡ ${attacker.name} UNLEASHES ${attacker.memory.ultName.toUpperCase()}!`);
      }
    }

    advanceAttackState(f, dt) {
      const st = f.attackState;
      st.timer += dt;
      if (st.phase === 'windup') {
        if (st.timer >= st.dur) {
          st.phase = 'strike';
          st.timer = 0;
          st.dur = st.isUlt ? 0.44 : 0.32;
          if (!st.applied) {
            st.applied = true;
            this.resolveStrikeImpact(f, st);
          }
        }
      } else if (st.phase === 'strike') {
        if (st.timer >= st.dur) {
          st.phase = 'recoil';
          st.timer = 0;
          st.dur = 0.22;
        }
      } else if (st.phase === 'recoil') {
        if (st.timer >= st.dur) {
          f.attackState = null;
          f.phase = 'returning';
          this.camera.targetZoom = 1;
          this.camera.targetTx = 0;
          this.camera.targetTy = 0;
          this.checkBattleEnd();
        }
      }
    }

    resolveStrikeImpact(attacker, st) {
      const target = st.target;
      const def = st.def;

      if (def && def.actionType === 'support') {
        AUDIO.playSfx('support');
        if (attacker.team === 'player') this.xpUsed.support += 12;
        const allies = attacker.team === 'player' ? this.playerTeam.filter((a) => !a.ko) : this.enemyTeam.filter((a) => !a.ko);

        if (def.effect === 'shield') {
          const amt = def.actionPower + attacker.level * 4;
          attacker.shield += amt;
          this.spawnFloat(attacker.x, attacker.y - 54, `+${amt} SHIELD`, '#38bdf8');
          this.spawnRing(attacker.x, attacker.y, '#38bdf8', 58);
          this.log(`${attacker.name} activates ${def.actionName} (+${amt} Shield).`);
        } else if (def.effect === 'heal') {
          const amt = def.actionPower + attacker.level * 4;
          const lowest = allies.sort((a, b) => this.getTotalHP(a) - this.getTotalHP(b))[0] || attacker;
          ['optic', 'lArm', 'rArm', 'legs'].forEach((k) => {
            if (lowest.parts[k].hp > 0) lowest.parts[k].hp = Math.min(lowest.parts[k].maxHp, lowest.parts[k].hp + Math.round(amt * 0.6));
          });
          this.spawnFloat(lowest.x, lowest.y - 54, `+${amt} REPAIR`, '#4ade80');
          this.spawnRing(lowest.x, lowest.y, '#4ade80', 58);
          this.log(`${attacker.name} repairs ${lowest.name} with ${def.actionName}!`);
        } else if (def.effect === 'scan') {
          target.scanned = 2;
          this.spawnBeam(attacker.x, attacker.y - 34, target.x, target.y - 10, '#22d3ee', 5, 0.36);
          this.spawnFloat(target.x, target.y - 56, 'SCANNED -30% DEF', '#fbbf24');
          this.log(`${attacker.name} scans ${target.name} with ${def.actionName}!`);
        } else if (def.effect === 'hack') {
          target.atb = Math.max(0, target.atb - 45);
          this.spawnBeam(attacker.x, attacker.y - 20, target.x, target.y - 10, '#c084fc', 6, 0.36);
          this.spawnFloat(target.x, target.y - 56, 'HACKED -45% ATB', '#c084fc');
          this.log(`${attacker.name} jams ${target.name}'s ATB!`);
        }
        attacker.overdrive = Math.min(100, attacker.overdrive + 16);
        return;
      }

      const atkType = st.isUlt ? 'ranged' : def ? def.actionType : 'melee';
      const label = st.isUlt ? attacker.memory.ultName : def ? def.actionName : 'Scrap Tackle';
      const power = st.isUlt ? attacker.memory.ultPower : def ? def.actionPower : 14;

      if (st.type === 'melee') AUDIO.playSfx('melee');
      else if (st.type === 'ranged' || st.type === 'optic') AUDIO.playSfx('ranged');
      if (attacker.team === 'player') this.xpUsed[atkType === 'melee' ? 'melee' : 'ranged'] += st.isUlt ? 18 : 10;

      const color = st.isUlt ? attacker.memory.color : (def && def.visual.accent) || '#f59e0b';
      const faceDir = attacker.team === 'player' ? 1 : -1;
      if (st.type === 'optic' || st.isUlt) {
        this.spawnBeam(attacker.x + faceDir * 14, attacker.y - 34, target.x, target.y - 6, color, st.isUlt ? 16 : 9, st.isUlt ? 0.48 : 0.34);
      } else if (st.type === 'ranged') {
        this.spawnBolt(attacker.x + faceDir * 36, attacker.y - 10, target.x, target.y - 6, color);
        this.spawnBeam(attacker.x + faceDir * 36, attacker.y - 10, target.x, target.y - 6, color, 4, 0.20);
      } else {
        this.spawnSlash(target.x, target.y - 6, color, faceDir);
      }

      const partMatch = def && attacker.memory.favType === def.actionType ? 1.15 : 1.0;
      const elemMult = ELEMENT_ADV[attacker.memoryId] === target.memoryId ? 1.25 : ELEMENT_ADV[target.memoryId] === attacker.memoryId ? 0.85 : 1.0;
      const setDmg = attacker.setSkill && attacker.setSkill.bonus.dmgMult ? attacker.setSkill.bonus.dmgMult : 1.0;
      const targetSetDef = target.setSkill && target.setSkill.bonus.dmgTakenMult ? target.setSkill.bonus.dmgTakenMult : 1.0;
      const scanMult = target.scanned > 0 ? 1.30 : 1.0;
      if (target.scanned > 0) target.scanned -= 1;

      const evadeChance = st.isUlt || (def && def.effect === 'pierce') ? 0 : Math.max(0.03, Math.min(0.28, target.evade * 0.0045));
      if (Math.random() < evadeChance) {
        this.spawnFloat(target.x, target.y - 54, 'EVADE!', '#e2e8f0');
        this.log(`${target.name} evaded ${attacker.name}'s ${label}!`);
        return;
      }

      const rawAtk = def ? def.atk : 10;
      const mitigation = Math.max(0.45, 1 - target.def * 0.0075);
      let dmg = Math.max(7, Math.round((power + rawAtk * 0.6 + attacker.level * 2.2) * partMatch * elemMult * setDmg * targetSetDef * scanMult * mitigation));

      if (target.shield > 0) {
        const absorbed = Math.min(target.shield, dmg);
        target.shield -= absorbed;
        dmg -= absorbed;
        if (absorbed > 0) this.spawnFloat(target.x, target.y - 74, `SHIELD -${absorbed}`, '#38bdf8');
      }

      const intactSlots = ['optic', 'lArm', 'rArm', 'legs'].filter((k) => target.parts[k].hp > 0);
      if (intactSlots.length > 0 && dmg > 0) {
        const hitSlot = intactSlots[Math.floor(Math.random() * intactSlots.length)];
        target.parts[hitSlot].hp = Math.max(0, target.parts[hitSlot].hp - dmg);
        target.hitFlash = 1.0;
        target.flinch = 1.0;
        this.camera.shake = st.isUlt ? 16 : 9;
        this.hitStop = st.isUlt ? 0.08 : 0.045;
        this.spawnSparks(target.x, target.y - 8, color, st.isUlt ? 24 : 14);
        this.spawnRing(target.x, target.y - 8, color, st.isUlt ? 76 : 44);

        const slotLabel = hitSlot === 'optic' ? 'OPTIC' : hitSlot === 'lArm' ? 'L-ARM' : hitSlot === 'rArm' ? 'R-ARM' : 'LEGS';
        const elemTag = elemMult > 1 ? ' SUPER!' : '';
        this.spawnFloat(target.x, target.y - 52, `-${dmg} ${slotLabel}${elemTag}`, elemMult > 1 ? '#fbbf24' : '#ffffff');

        if (target.parts[hitSlot].hp <= 0) {
          AUDIO.playSfx('break');
          this.spawnFloat(target.x, target.y - 76, `${slotLabel} BROKEN!`, '#fb7185');
          this.log(`${attacker.name}'s ${label} smashed ${target.name}'s ${slotLabel}!`);
        } else {
          this.log(`${attacker.name} hits ${target.name}'s ${slotLabel} with ${label} for ${dmg} DMG!`);
        }

        if (this.getTotalHP(target) <= 0) {
          target.ko = true;
          target.atb = 0;
          target.phase = 'idle';
          this.spawnRing(target.x, target.y, '#ef4444', 86);
          this.spawnFloat(target.x, target.y - 96, 'SYSTEM KO!', '#ef4444');
          this.log(`${target.name} is offline!`);
        }
      }

      const odGain = attacker.setSkill && attacker.setSkill.bonus.odGainMult ? attacker.setSkill.bonus.odGainMult : 1;
      if (!st.isUlt) attacker.overdrive = Math.min(100, attacker.overdrive + Math.round(22 * odGain));
      if (!target.ko) target.overdrive = Math.min(100, target.overdrive + 16);
    }

    checkBattleEnd() {
      const pAlive = this.playerTeam.some((f) => !f.ko);
      const eAlive = this.enemyTeam.some((f) => !f.ko);
      if (!eAlive) {
        this.finishBattle(true);
      } else if (!pAlive) {
        this.finishBattle(false);
      }
    }

    finishBattle(victory) {
      this.active = false;
      this.result = { victory, firstWin: false };
      AUDIO.playSfx(victory ? 'victory' : 'defeat');

      const st = this.game.state;
      const opp = this.opponent;

      if (victory) {
        const firstWin = !st.defeated[opp.id];
        this.result.firstWin = firstWin;
        st.defeated[opp.id] = true;
        const rewardCr = (opp.rewardCR || opp.rewardCr) || 120;
        st.credits += rewardCr;
        if (opp.unlockSlot && st.unlockedSlots < opp.unlockSlot) {
          st.unlockedSlots = opp.unlockSlot;
        }
        const xpLines = this.game.awardBattleXp ? this.game.awardBattleXp(this.xpUsed, 15) : [];

        this.el.resKicker.textContent = 'X-CLASH COMPLETE';
        this.el.resTitle.textContent = 'VICTORY!';
        this.el.resSummary.innerHTML = `<p>+${rewardCr} CR earned!${firstWin && opp.unlockSlot ? ` Squad Slot #${opp.unlockSlot} unlocked!` : ''}</p>${xpLines.map((l) => `<p>${l}</p>`).join('')}`;

        // Salvage Protocol: pick 1 of 3 X-Parts
        const pool = opp.dropPool && opp.dropPool.length ? opp.dropPool.map((id) => XPART_BY_ID[id]).filter(Boolean) : XPARTS;
        const picks = [];
        const copy = [...pool];
        while (picks.length < 3 && copy.length > 0) {
          const i = Math.floor(Math.random() * copy.length);
          picks.push(copy.splice(i, 1)[0]);
        }

        this.el.dropSection.classList.remove('hidden');
        this.el.btnContinue.classList.add('hidden');
        this.el.dropChoices.innerHTML = picks.map((p) => `
          <button class="drop-card" data-part="${p.id}" type="button">
            <span class="rarity-tag rarity-${p.rarity.toLowerCase()}">${p.rarity}</span>
            <strong>${p.name}</strong>
            <small>${p.setName} · ${p.slot.toUpperCase()}</small>
          </button>
        `).join('');
        this.el.dropChoices.querySelectorAll('.drop-card').forEach((btn) => {
          btn.addEventListener('click', () => {
            const pid = btn.getAttribute('data-part');
            st.inventory.push(pid);
            this.game.save();
            AUDIO.playSfx('click');
            this.el.dropSection.classList.add('hidden');
            this.el.btnContinue.classList.remove('hidden');
          });
        });
      } else {
        const lossCr = Math.min(st.credits, Math.round(((opp.rewardCR || opp.rewardCr) || 80) * 0.2));
        st.credits = Math.max(0, st.credits - lossCr);
        this.game.save();
        this.el.resKicker.textContent = 'SYSTEM OFFLINE';
        this.el.resTitle.textContent = 'DEFEAT';
        this.el.resSummary.innerHTML = `<p>Retreated to Mara's Workshop (-${lossCr} CR). All X-Parts remain safe!</p>`;
        this.el.dropSection.classList.add('hidden');
        this.el.btnContinue.classList.remove('hidden');
      }

      this.el.resModal.classList.remove('hidden');
    }

    closeBattle() {
      this.el.resModal.classList.add('hidden');
      this.el.overlay.classList.add('hidden');
      AUDIO.startMusic('town');
      if (this.onFinish) this.onFinish(this.result || { victory: false, firstWin: false });
    }

    renderStatusCards() {
      const renderCol = (team, container, isEnemy) => {
        container.innerHTML = team.map((f) => {
          const hp = this.getTotalHP(f);
          const max = this.getMaxHP(f);
          const pct = Math.max(0, Math.min(100, Math.round((hp / max) * 100)));
          const sel = isEnemy && f.id === this.selectedTargetId ? ' selected' : '';
          const active = this.pendingFighter && this.pendingFighter.id === f.id ? ' ready-active' : '';
          const opticId = f.partIds && f.partIds.optic ? f.partIds.optic : 'spark_optic';
          const pPct = (k) => {
            const pt = f.parts[k];
            return pt && pt.maxHp > 0 ? Math.max(0, Math.round((pt.hp / pt.maxHp) * 100)) : 0;
          };
          const pBadge = (lbl, k) => {
            const v = pPct(k);
            const cls = v <= 0 ? 'broken' : v < 40 ? 'low' : 'ok';
            return `<span class="part-chip ${cls}">${lbl} <b>${v}%</b></span>`;
          };
          return `
            <div class="b-card${f.ko ? ' ko' : ''}${sel}${active}" data-id="${f.id}">
              <img class="b-bust" src="assets/parts/${opticId}.webp" alt="" loading="eager">
              <div class="b-card-main">
                <div class="b-card-top">
                  <span class="b-name">${f.name}</span>
                  <span class="b-hp">${hp}/${max}</span>
                </div>
                <div class="b-bars">
                  <div class="b-bar hp"><span style="width:${pct}%"></span></div>
                  <div class="b-bar atb"><span style="width:${Math.min(100, Math.round(f.atb))}%"></span></div>
                  <div class="b-bar od"><span style="width:${Math.min(100, Math.round(f.overdrive))}%"></span></div>
                </div>
                <div class="b-integrity">
                  ${pBadge('HD', 'optic')}${pBadge('LA', 'lArm')}${pBadge('RA', 'rArm')}${pBadge('LG', 'legs')}
                </div>
              </div>
            </div>
          `;
        }).join('');
        if (isEnemy) {
          container.querySelectorAll('.b-card').forEach((card) => {
            card.addEventListener('click', () => {
              const id = card.getAttribute('data-id');
              const target = this.enemyTeam.find((e) => e.id === id && !e.ko);
              if (target) {
                this.selectedTargetId = target.id;
                AUDIO.playSfx('click');
                this.renderStatusCards();
              }
            });
          });
        }
      };
      renderCol(this.playerTeam, this.el.allyCol, false);
      renderCol(this.enemyTeam, this.el.enemyCol, true);
    }

    renderCommandBar() {
      const f = this.pendingFighter;
      if (!f) {
        this.el.cmdHeader.innerHTML = '<span class="cmd-charging">Charging ATB gauges...</span>';
        this.el.cmdButtons.innerHTML = '';
        return;
      }

      const tgt = this.enemyTeam.find((e) => !e.ko && e.id === this.selectedTargetId) || this.enemyTeam.find((e) => !e.ko);
      this.el.cmdHeader.innerHTML = `<span><b>${f.name}</b> READY</span><span class="cmd-target">TARGET: ${tgt ? tgt.name : 'ENEMY'}</span>`;

      const btns = [];
      ['rArm', 'lArm', 'optic'].forEach((slot) => {
        const p = f.parts[slot];
        if (!p || !p.def) return;
        const broken = p.hp <= 0;
        const noCharge = slot === 'optic' && p.charges !== null && p.charges <= 0;
        const chargeTag = slot === 'optic' && p.charges !== null ? ` · ${p.charges}x` : '';
        const typeCls = (p.def.actionType || 'melee').toLowerCase();
        const pid = f.partIds[slot];
        btns.push(`
          <button class="cmd-btn type-${typeCls}" data-act="${slot}" ${broken || noCharge ? 'disabled' : ''} type="button">
            <img class="cmd-thumb" src="assets/parts/${pid}.webp" alt="">
            <div class="cmd-info">
              <strong>${p.def.actionName}</strong>
              <small>${p.def.actionType.toUpperCase()} · PWR ${p.def.actionPower || p.def.power || 0}${chargeTag}</small>
            </div>
          </button>
        `);
      });

      if (f.overdrive >= 100) {
        btns.push(`
          <button class="cmd-btn overdrive-btn" data-act="overdrive" type="button">
            <div class="cmd-od-icon">⚡</div>
            <div class="cmd-info">
              <strong>${f.memory.ultName}</strong>
              <small>OVERDRIVE 100%</small>
            </div>
          </button>
        `);
      }

      this.el.cmdButtons.innerHTML = btns.join('');
      this.el.cmdButtons.querySelectorAll('.cmd-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-act');
          const fighter = this.pendingFighter;
          if (!fighter) return;
          this.pendingFighter = null;
          AUDIO.playSfx('click');
          this.dispatchCharge(fighter, { kind: act, targetId: this.selectedTargetId });
        });
      });
    }

    spawnBeam(x1, y1, x2, y2, color, width, life) {
      this.vfx.push({ kind: 'beam', x1, y1, x2, y2, color, width, life, maxLife: life });
    }
    spawnBolt(x1, y1, x2, y2, color) {
      this.vfx.push({ kind: 'bolt', x1, y1, x2, y2, color, life: 0.28, maxLife: 0.28 });
    }
    spawnSlash(x, y, color, dir) {
      this.vfx.push({ kind: 'slash', x, y, color, dir, life: 0.32, maxLife: 0.32 });
    }
    spawnRing(x, y, color, radius) {
      this.vfx.push({ kind: 'ring', x, y, color, radius, life: 0.38, maxLife: 0.38 });
    }
    spawnSparks(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 95 + Math.random() * 195;
        this.vfx.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 0.34 + Math.random() * 0.22 });
      }
    }
    spawnFloat(x, y, text, color) {
      this.floaties.push({ x, y, text, color, life: 1.25 });
    }

    renderCanvas() {
      const wrap = document.getElementById('battleArenaWrap');
      if (wrap) {
        const r = wrap.getBoundingClientRect();
        if (r.width > 100 && r.height > 100 && (Math.abs(this.el.canvas.width - Math.round(r.width)) > 4 || Math.abs(this.el.canvas.height - Math.round(r.height)) > 4)) {
          this.layoutFighters();
        }
      }
      const ctx = this.ctx;
      const W = this.el.canvas.width;
      const H = this.el.canvas.height;
      ctx.clearRect(0, 0, W, H);

      ctx.save();
      const sx = (Math.random() - 0.5) * this.camera.shake;
      const sy = (Math.random() - 0.5) * this.camera.shake;
      ctx.translate(W / 2 + this.camera.tx + sx, H / 2 + this.camera.ty + sy);
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-W / 2, -H / 2);

      // 1. HD Steampunk-Sci-Fi Battlefield Backdrop
      const bgImg = this.arena && this.arena.fieldAsset ? getAsset(this.arena.fieldAsset) : null;
      if (bgImg) {
        const ir = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight);
        const cr = W / Math.max(1, H);
        let sx = 0, sy = 0, sw = bgImg.naturalWidth, sh = bgImg.naturalHeight;
        if (ir > cr) { sw = bgImg.naturalHeight * cr; sx = (bgImg.naturalWidth - sw) / 2; }
        else { sh = bgImg.naturalWidth / cr; sy = (bgImg.naturalHeight - sh) / 2; }
        ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, W, H);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#475569');
        g.addColorStop(1, '#1e293b');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Sleek Glowing Cyan Anime Energy Clash Line (North Star #2)
      const cx = W * 0.5;
      const linePulse = 0.65 + 0.35 * Math.sin(this.time * 5.5);
      ctx.save();
      const lg = ctx.createLinearGradient(cx, H * 0.28, cx, H * 0.95);
      lg.addColorStop(0, 'rgba(56, 189, 248, 0)');
      lg.addColorStop(0.2, `rgba(56, 189, 248, ${0.75 * linePulse})`);
      lg.addColorStop(0.85, `rgba(186, 230, 253, ${0.95 * linePulse})`);
      lg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(cx - 3, H * 0.28, 6, H * 0.67);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.88 * linePulse})`;
      ctx.fillRect(cx - 1, H * 0.32, 2, H * 0.58);
      ctx.restore();

      // 3. Draw Fighters with Articulated Attack Animations & Target Flinch
      const drawOrder = [...this.allFighters].sort((a, b) => a.y - b.y);
      drawOrder.forEach((f) => {
        if (f.ko) {
          ctx.save();
          ctx.globalAlpha = 0.24;
          drawDroid(ctx, f.x, f.y, 0.88, f.partIds, {
            memoryId: f.memoryId, facing: f.team === 'player' ? 1 : -1, time: 0,
            broken: { optic: true, lArm: true, rArm: true, legs: true }
          });
          ctx.restore();
          return;
        }

        if (f.team === 'enemy' && f.id === this.selectedTargetId) {
          ctx.save();
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.ellipse(f.x, f.y + 42, 46, 13, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const broken = {
          optic: f.parts.optic.hp <= 0,
          lArm: f.parts.lArm.hp <= 0,
          rArm: f.parts.rArm.hp <= 0,
          legs: f.parts.legs.hp <= 0
        };

        const attackAnim = f.attackState ? {
          type: f.attackState.type,
          phase: f.attackState.phase,
          t: Math.min(1, f.attackState.timer / Math.max(0.01, f.attackState.dur)),
          slot: f.attackState.slot
        } : null;

        const fScale = Math.max(0.68, Math.min(1.02, Math.min(W / 540, H / 410)));
        drawDroid(ctx, f.x, f.y, fScale, f.partIds, {
          memoryId: f.memoryId,
          facing: f.team === 'player' ? 1 : -1,
          time: this.time,
          running: f.phase === 'charging' || f.phase === 'returning',
          attackAnim,
          flinch: f.flinch,
          broken,
          shield: f.shield,
          hitFlash: f.hitFlash,
          overdriveReady: f.overdrive >= 100
        });

        const hpPct = this.getTotalHP(f) / this.getMaxHP(f);
        ctx.save();
        ctx.font = '800 9.5px system-ui';
        const label = f.name;
        const pillW = Math.max(94, Math.ceil(ctx.measureText(label).width) + 18);
        const barW = pillW - 16;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
        ctx.beginPath();
        ctx.roundRect(f.x - pillW / 2, f.y + 50, pillW, 22, 6);
        ctx.fill();
        ctx.strokeStyle = f.team === 'player' ? '#38bdf8' : '#d97706';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.fillText(label, f.x, f.y + 61);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(f.x - barW / 2, f.y + 65, barW, 4);
        ctx.fillStyle = hpPct > 0.45 ? '#38bdf8' : hpPct > 0.2 ? '#f59e0b' : '#ef4444';
        ctx.fillRect(f.x - barW / 2, f.y + 65, barW * hpPct, 4);
        ctx.restore();
      });

      // 4. VFX (Beams, Bolts, Slashes, Rings, Sparks)
      this.vfx.forEach((v) => {
        ctx.save();
        if (v.kind === 'beam') {
          const alpha = Math.max(0, v.life / v.maxLife);
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = v.color;
          ctx.lineWidth = v.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(v.x1, v.y1);
          ctx.lineTo(v.x2, v.y2);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(2, v.width * 0.36);
          ctx.stroke();
        } else if (v.kind === 'bolt') {
          const p = 1 - Math.max(0, v.life / v.maxLife);
          const bx = v.x1 + (v.x2 - v.x1) * p;
          const by = v.y1 + (v.y2 - v.y1) * p;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(bx, by, 16, 6, Math.atan2(v.y2 - v.y1, v.x2 - v.x1), 0, Math.PI * 2);
          ctx.fill();
        } else if (v.kind === 'slash') {
          const alpha = Math.max(0, v.life / v.maxLife);
          ctx.globalAlpha = alpha;
          ctx.translate(v.x, v.y);
          ctx.scale(v.dir || 1, 1);
          ctx.strokeStyle = v.color;
          ctx.lineWidth = 10 * alpha;
          ctx.beginPath();
          ctx.arc(-10, 0, 42, -1.1, 1.1);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4 * alpha;
          ctx.beginPath();
          ctx.arc(-10, 0, 40, -1.0, 1.0);
          ctx.stroke();
        } else if (v.kind === 'ring') {
          const p = 1 - v.life / v.maxLife;
          ctx.globalAlpha = 1 - p;
          ctx.strokeStyle = v.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(v.x, v.y, 12 + v.radius * p, 0, Math.PI * 2);
          ctx.stroke();
        } else if (v.kind === 'spark') {
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(v.x, v.y, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // 5. Floating Damage / Status Numbers
      this.floaties.forEach((fl) => {
        ctx.save();
        ctx.font = '900 17px system-ui';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      });

      ctx.restore();

      // 6. Side Body-Silhouette Status Panels
      // Side status shown cleanly in Anime Battle HUD cards

      // 6b. Snappy 2.5D Attack Cutaway Overlay (~0.72s, scales with 2x speed)
      if (this.cutaway) {
        this.drawAttackCutaway(ctx, W, H);
      }

      // 7. Overdrive Cut-In Banner
      if (this.cutin) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
        ctx.fillRect(0, H * 0.14, W, 62);
        ctx.fillStyle = this.cutin.color;
        ctx.fillRect(0, H * 0.14, W, 4);
        ctx.fillRect(0, H * 0.14 + 58, W, 4);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 22px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(`⚡ OVERDRIVE: ${this.cutin.name.toUpperCase()} — ${this.cutin.ultName.toUpperCase()}!`, W / 2, H * 0.14 + 39);
        ctx.restore();
      }
    }


    drawAttackCutaway(ctx, W, H) {
      const ca = this.cutaway;
      if (!ca) return;
      const p = Math.max(0, Math.min(1, ca.timer / Math.max(0.01, ca.dur)));
      const fade = p < 0.06 ? p / 0.06 : (p > 0.90 ? (1 - p) / 0.10 : 1);
      const dir = ca.attacker.team === 'player' ? 1 : -1;
      const accent = ca.color || (ca.attacker.memory && ca.attacker.memory.color) || '#38bdf8';
      const isMelee = ca.type === 'melee';
      const isSupport = ca.type === 'support';
      const isOverdrive = ca.type === 'overdrive';
      const impactX = W * (dir === 1 ? 0.60 : 0.40);
      const impactY = H * 0.48;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fade));

      // 1. Full-Bleed Dramatic Anime Action Backdrop (ZERO wireframe grid, ZERO floating dark box!)
      const bg = ctx.createRadialGradient(impactX, impactY, 24, impactX, impactY, Math.max(W, H) * 0.85);
      if (isOverdrive) {
        bg.addColorStop(0, '#fef08a');
        bg.addColorStop(0.28, '#ec4899');
        bg.addColorStop(0.68, '#3b0764');
        bg.addColorStop(1, '#09061a');
      } else if (isSupport) {
        bg.addColorStop(0, '#ecfeff');
        bg.addColorStop(0.32, '#14b8a6');
        bg.addColorStop(0.72, '#0f3d56');
        bg.addColorStop(1, '#071b2c');
      } else if (isMelee) {
        bg.addColorStop(0, '#e0f2fe');
        bg.addColorStop(0.28, '#0284c7');
        bg.addColorStop(0.68, '#0c234d');
        bg.addColorStop(1, '#050b1f');
      } else {
        bg.addColorStop(0, '#fef9c3');
        bg.addColorStop(0.28, '#f97316');
        bg.addColorStop(0.68, '#7f1d1d');
        bg.addColorStop(1, '#120714');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 2. Explosive Radiating Manga Speedlines (64 crisp tapered rays!)
      ctx.save();
      ctx.translate(impactX, impactY);
      const maxR = Math.hypot(W, H);
      for (let i = 0; i < 64; i++) {
        const ang = (i / 64) * Math.PI * 2 + p * 0.22;
        const inner = (i % 3 === 0 ? 55 : 110) + ((i * 29) % 70);
        const spread = (i % 4 === 0 ? 0.032 : 0.015);
        ctx.fillStyle = i % 5 === 0
          ? 'rgba(255, 255, 255, 0.72)'
          : i % 3 === 0
            ? 'rgba(250, 204, 21, 0.42)'
            : 'rgba(15, 23, 42, 0.42)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
        ctx.lineTo(Math.cos(ang - spread) * maxR, Math.sin(ang - spread) * maxR);
        ctx.lineTo(Math.cos(ang + spread) * maxR, Math.sin(ang + spread) * maxR);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. Dramatic Close-Up of Attacker & Target Clashing!
      const lunge = p < 0.35 ? (p / 0.35) : 1;
      const shakeAmt = (p > 0.30 && p < 0.75) ? (1 - (p - 0.30) / 0.45) * 14 : 0;
      const shx = (Math.random() - 0.5) * shakeAmt;
      const shy = (Math.random() - 0.5) * shakeAmt;

      const attX = W * (dir === 1 ? (0.20 + 0.16 * lunge) : (0.80 - 0.16 * lunge)) + shx * 0.4;
      const attY = H * 0.53 + shy * 0.4;
      const tgtX = W * (dir === 1 ? (0.76 + (p > 0.34 ? 0.05 : 0)) : (0.24 - (p > 0.34 ? 0.05 : 0))) + shx;
      const tgtY = H * 0.51 + shy;

      const droidScale = Math.max(1.15, Math.min(1.95, Math.min(W / 320, H / 260)));

      // Target Droid (recoiling in anime impact flash!)
      if (ca.target && !isSupport) {
        const hitFlinch = p > 0.32 ? Math.min(1, (p - 0.32) * 3.5) : 0;
        drawDroid(ctx, tgtX, tgtY, droidScale * 0.96, ca.target.partIds, {
          memoryId: ca.target.memoryId,
          facing: -dir,
          time: this.time,
          flinch: hitFlinch,
          hitFlash: p > 0.32 && p < 0.56 ? 1 : 0,
          broken: {
            optic: ca.target.parts.optic.hp <= 0,
            lArm: ca.target.parts.lArm.hp <= 0,
            rArm: ca.target.parts.rArm.hp <= 0,
            legs: ca.target.parts.legs.hp <= 0
          }
        });
      }

      // Attacking Droid (heroic close-up lunge!)
      drawDroid(ctx, attX, attY, droidScale * 1.06, ca.attacker.partIds, {
        memoryId: ca.attacker.memoryId,
        facing: dir,
        time: this.time,
        attackAnim: {
          type: ca.type,
          phase: p < 0.25 ? 'windup' : p < 0.72 ? 'strike' : 'recoil',
          t: p,
          slot: ca.slot || 'rArm'
        },
        overdriveReady: isOverdrive
      });

      // 4. Blazing Cel-Shaded Anime Energy Slash Arcs / Laser Beam / Impact Starburst!
      if (p > 0.22) {
        const ep = Math.min(1, (p - 0.22) / 0.55);
        ctx.save();
        if (isMelee || isOverdrive) {
          // Sweeping crescent plasma slash arcs (inspired directly by VOLT SLASH! North Star #2)
          ctx.translate(impactX, impactY);
          ctx.scale(dir, 1);
          for (let k = 0; k < 3; k++) {
            const r = 95 + k * 42 + ep * 35;
            ctx.strokeStyle = k === 1 ? '#ffffff' : (k === 0 ? accent : '#facc15');
            ctx.lineWidth = (18 - k * 4) * (1 - ep * 0.45);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(-60, 10, r, -1.35 + k * 0.12, 1.15 - k * 0.1);
            ctx.stroke();
          }
        } else if (isSupport) {
          // Glowing hexagonal energy barrier ripples
          for (let k = 0; k < 3; k++) {
            const r = 45 + ep * (95 + k * 48);
            ctx.strokeStyle = k === 1 ? '#ffffff' : '#38bdf8';
            ctx.lineWidth = (7 - k * 1.8) * (1 - ep * 0.5);
            ctx.beginPath();
            ctx.arc(attX, attY - 12, r, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          // Blazing anime plasma cannon beam
          const bx1 = attX + dir * 65;
          const by1 = attY - 18;
          ctx.lineCap = 'round';
          ctx.strokeStyle = accent;
          ctx.lineWidth = 44 * (1 - ep * 0.35);
          ctx.beginPath(); ctx.moveTo(bx1, by1); ctx.lineTo(tgtX, tgtY - 10); ctx.stroke();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 24 * (1 - ep * 0.35);
          ctx.beginPath(); ctx.moveTo(bx1, by1); ctx.lineTo(tgtX, tgtY - 10); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 10 * (1 - ep * 0.35);
          ctx.beginPath(); ctx.moveTo(bx1, by1); ctx.lineTo(tgtX, tgtY - 10); ctx.stroke();
        }
        ctx.restore();

        // Explosive 12-point Comic Impact Starburst + Flying Gold Sparks
        if (!isSupport && p > 0.30) {
          const sp = Math.min(1, (p - 0.30) / 0.45);
          ctx.save();
          ctx.translate(impactX, impactY);
          const starR = 52 + sp * 46;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            const r = i % 2 === 0 ? starR : starR * 0.38;
            if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Flying sparks & debris shards
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2 + 0.3;
            const d = 35 + sp * (110 + (i % 4) * 45);
            ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#38bdf8';
            ctx.beginPath();
            ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, 11, 3.2, a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 5. Bold Slanted Comic-Anime Move Title (North Star #2: "VOLT SLASH!")
      const moveText = ((ca.actionName || ca.label || ca.moveName || 'STRIKE') + '!').toUpperCase();
      ctx.save();
      ctx.translate(W * 0.06, H * 0.88);
      ctx.rotate(-0.06);
      const fontSize = Math.max(26, Math.min(52, Math.round(W * 0.088)));
      ctx.font = `italic 900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // Thick black ink comic shadow
      ctx.lineWidth = 11;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#090d1a';
      ctx.strokeText(moveText, 5, 6);
      ctx.strokeText(moveText, 0, 0);

      // Vibrant white-to-gold anime gradient fill
      const tg = ctx.createLinearGradient(0, -fontSize, 0, 6);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.52, '#fef08a');
      tg.addColorStop(1, '#f97316');
      ctx.fillStyle = tg;
      ctx.fillText(moveText, 0, 0);

      // Attacker subtitle tag
      ctx.font = `800 ${Math.max(12, Math.round(fontSize * 0.28))}px system-ui`;
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#090d1a';
      ctx.lineWidth = 4;
      const sub = `${ca.attacker.name.toUpperCase()} // ${(ca.type || 'ACTION').toUpperCase()}`;
      ctx.strokeText(sub, 4, -fontSize - 4);
      ctx.fillText(sub, 4, -fontSize - 4);
      ctx.restore();

      // Comic Damage Burst Number on impact!
      if (ca.dmgText && p > 0.36) {
        ctx.save();
        const dp = Math.min(1, (p - 0.36) / 0.20);
        const sc = 0.7 + dp * 0.45;
        ctx.translate(tgtX, tgtY - 72);
        ctx.scale(sc, sc);
        ctx.font = 'italic 900 38px system-ui';
        ctx.textAlign = 'center';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#090d1a';
        ctx.strokeText(ca.dmgText, 0, 0);
        ctx.fillStyle = ca.isCrit ? '#facc15' : '#ffffff';
        ctx.fillText(ca.dmgText, 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  global.XD_BATTLE = { XClashEngine, computeActiveSet };
})(window);
