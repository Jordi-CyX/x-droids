/* ==========================================================================
   X Droids — Center-Line Running 3v3 ATB Battle Engine (Articulated Combat)
   - Droids physically charge toward the glowing brass/cyan center command line
   - Full visible attack phases: windup -> strike -> recoil -> return
   - Melee lunge & slash arc, Ranged muzzle flash & bolt, Optic visor beam,
     Support shield/repair rings, Overdrive cut-in banner, & target flinch/sparks
   ========================================================================== */
(function (global) {
  function hexToRgba(hex, alpha) {
    const h = (hex || '#38bdf8').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }

  const { XPARTS_BY_ID: XPART_BY_ID, XMEMORIES: MEMORY_BY_ID, ARENAS, SET_SKILLS, XPARTS } = global.XD_DATA;
  const ELEMENT_ADV = { volt: 'viper', viper: 'phantom', phantom: 'bastion', bastion: 'volt' };
  const { drawDroid, drawMiniDroid, drawBodySilhouette, getAsset, getPartAsset } = global.XD_RENDER;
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
      this.afterimages = [];
      this.callout = null;
      this.motes = Array.from({ length: 28 }, (_, i) => ({
        x: (i * 0.371) % 1,
        y: (i * 0.619) % 1,
        r: 1.5 + (i % 4) * 0.85,
        spdX: (i % 2 === 0 ? 1 : -1) * (0.008 + (i % 5) * 0.003),
        spdY: -(0.012 + (i % 4) * 0.005),
        hue: i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#fef08a' : '#fb923c',
        phase: i * 0.7
      }));
      this.cutin = null;
      this.gbaSeq = null;
      this.result = null;
      this.finished = false;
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
      this.el.enemyCol.addEventListener('click', (ev) => {
        const card = ev.target && ev.target.closest ? ev.target.closest('.b-card') : null;
        if (!card) return;
        const id = card.getAttribute('data-id');
        const target = this.enemyTeam.find((e) => e.id === id && !e.ko);
        if (target) {
          this.selectedTargetId = target.id;
          AUDIO.playSfx('click');
          this.updateStatusCards();
          if (this.pendingFighter) this.renderCommandBar();
        }
      });
      this.el.btnContinue.addEventListener('click', () => this.closeBattle());

      // Modern GBA 4-Way Command Pad Keyboard Shortcuts (W/A/D/S, Arrows, 1-4, Tab to cycle target)
      window.addEventListener('keydown', (e) => {
        if (!this.active || this.finished || this.result) return;
        if (this.gbaSeq && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          this.gbaSeq.fastForward = true;
          return;
        }
        if (!this.pendingFighter) return;
        if (e.code === 'Tab') {
          e.preventDefault();
          this.cycleTarget();
          return;
        }
        let act = null;
        if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Digit1') act = 'optic';
        else if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'Digit2') act = 'lArm';
        else if (e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'Digit3') act = 'rArm';
        else if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'Digit4') {
          const btn = this.el.cmdButtons.querySelector('[data-pos="bottom"]');
          if (btn && !btn.disabled) act = btn.getAttribute('data-act');
        }
        if (act) {
          const btn = this.el.cmdButtons.querySelector(`.cmd-btn[data-act="${act}"]`);
          if (btn && !btn.disabled) {
            e.preventDefault();
            this.executePlayerAction(act);
          }
        }
      });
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
      this.cutaway = null;
      this.gbaSeq = null;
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
      this.buildStatusCards();
      this.updateStatusCards();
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
        aimTimer: 0,
        aimDur: 0.44,
        afterimageCd: 0,
        phaseOffset: idx * 1.45 + (team === 'enemy' ? 2.1 : 0),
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
      const pYs = this.playerTeam.length === 1 ? [H * 0.62] : this.playerTeam.length === 2 ? [H * 0.49, H * 0.73] : [H * 0.40, H * 0.59, H * 0.78];
      const eYs = this.enemyTeam.length === 1 ? [H * 0.62] : this.enemyTeam.length === 2 ? [H * 0.49, H * 0.73] : [H * 0.40, H * 0.59, H * 0.78];
      const sidePad = W < 520 ? 0.19 : 0.22;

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

    triggerCallout(text, color = '#38bdf8', dur = 0.62) {
      this.callout = { text, color, life: dur, maxLife: dur };
    }

    onCanvasTap(ev) {
      if (!this.active) return;
      if (this.gbaSeq) {
        this.gbaSeq.fastForward = true;
        return;
      }
      const rect = this.el.canvas.getBoundingClientRect();
      const sx = (ev.clientX - rect.left) * (this.el.canvas.width / rect.width);
      const sy = (ev.clientY - rect.top) * (this.el.canvas.height / rect.height);
      let best = null;
      let bestDist = 92;
      this.enemyTeam.forEach((e) => {
        if (e.ko) return;
        const d = Math.hypot(e.x - sx, e.y - sy);
        if (d < bestDist) { bestDist = d; best = e; }
      });
      if (best) {
        this.selectedTargetId = best.id;
        AUDIO.playSfx('click');
        this.updateStatusCards();
        if (this.pendingFighter) this.renderCommandBar();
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

      if (this.gbaSeq) {
        this.advanceGbaSequence(dt);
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
      this.afterimages = (this.afterimages || []).filter((a) => {
        a.life -= dt;
        return a.life > 0;
      });
      if (this.callout) {
        this.callout.life -= rawDt;
        if (this.callout.life <= 0) this.callout = null;
      }

      const someoneActing = !!this.gbaSeq || this.allFighters.some((f) => !f.ko && f.phase === 'executing');
      const aimingFighter = this.allFighters.find((f) => !f.ko && f.phase === 'aiming');
      const atbMode = (this.game.state.settings && this.game.state.settings.atbMode) || 'wait';
      const waitingForPlayer = !!(this.pendingFighter && atbMode === 'wait');

      // Advance articulated attack phases (windup -> strike -> recoil)
      this.allFighters.forEach((f) => {
        if (f.ko || f.phase !== 'executing' || !f.attackState) return;
        this.advanceAttackState(f, dt);
      });

      // Advance On-Arena Weapon Aiming & Laser Lock-On before GBA Cut-In
      if (aimingFighter && !this.gbaSeq && !this.result) {
        const W = this.el.canvas.width;
        const H = this.el.canvas.height;
        aimingFighter.aimTimer += dt;
        this.camera.targetZoom = 1.11;
        this.camera.targetTx = (W * 0.5 - aimingFighter.x) * 0.16;
        this.camera.targetTy = (H * 0.58 - aimingFighter.y) * 0.12;
        if (aimingFighter.aimTimer >= aimingFighter.aimDur) {
          this.triggerCallout('STRIKE!', '#facc15', 0.52);
          this.beginAttackSequence(aimingFighter);
        }
      } else if (!waitingForPlayer && !someoneActing && !this.result) {
        // Advance ATB & Center-Line Running
        const W = this.el.canvas.width;
        const H = this.el.canvas.height;
        const centerLineX = W * 0.5;
        let activeMover = null;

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
            activeMover = f;
            const runSpeed = 0.78 + (this.getEffectiveSpd(f) / 140);
            f.progress = Math.min(1, f.progress + dt * runSpeed);
            const targetX = f.team === 'player' ? centerLineX - 48 : centerLineX + 48;
            f.x = f.homeX + (targetX - f.homeX) * f.progress;
            f.y = f.homeY + Math.sin(this.time * 24) * 2.5;
            f.afterimageCd -= dt;
            if (f.afterimageCd <= 0) {
              f.afterimageCd = 0.055;
              this.afterimages.push({
                x: f.x, y: f.y, partIds: f.partIds, memoryId: f.memoryId,
                facing: f.team === 'player' ? 1 : -1, team: f.team,
                animState: 'charge', time: this.time, life: 0.22, maxLife: 0.22
              });
            }
            if (Math.random() < 0.52) {
              const dir = f.team === 'player' ? 1 : -1;
              this.vfx.push({ kind: 'dust', x: f.x - dir * 20, y: f.y + 42, vx: -dir * (45 + Math.random() * 55), vy: -12 - Math.random() * 18, life: 0.30, maxLife: 0.30, r: 6 + Math.random() * 6 });
              if (Math.random() < 0.45) {
                this.vfx.push({ kind: 'spark', x: f.x - dir * 16, y: f.y + 44, vx: -dir * (80 + Math.random() * 90), vy: -30 - Math.random() * 45, life: 0.20, maxLife: 0.20 });
              }
            }
            if (f.progress >= 1) {
              this.beginAttackSequence(f);
              break;
            }
          } else if (f.phase === 'returning') {
            activeMover = activeMover || f;
            const backSpeed = 0.96 + (this.getEffectiveSpd(f) / 140);
            f.progress = Math.max(0, f.progress - dt * backSpeed);
            const targetX = f.team === 'player' ? centerLineX - 48 : centerLineX + 48;
            f.x = f.homeX + (targetX - f.homeX) * f.progress;
            f.y = f.homeY;
            f.afterimageCd -= dt;
            if (f.afterimageCd <= 0) {
              f.afterimageCd = 0.07;
              this.afterimages.push({
                x: f.x, y: f.y, partIds: f.partIds, memoryId: f.memoryId,
                facing: f.team === 'player' ? 1 : -1, team: f.team,
                animState: 'cooldown', time: this.time, life: 0.16, maxLife: 0.16
              });
            }
            if (f.progress <= 0) {
              f.phase = 'idle';
              f.atb = 0;
              f.x = f.homeX;
              f.y = f.homeY;
              // Landing dust puff!
              for (let d = 0; d < 4; d++) {
                this.vfx.push({ kind: 'dust', x: f.x + (d - 1.5) * 14, y: f.y + 44, vx: (d - 1.5) * 28, vy: -14 - Math.random() * 12, life: 0.28, maxLife: 0.28, r: 6 + Math.random() * 4 });
              }
            }
          }
        }

        // Dynamic anime camera smoothly tracks charging droid or returns to wide establishing view
        if (activeMover && activeMover.phase === 'charging') {
          this.camera.targetZoom = 1.07;
          this.camera.targetTx = (W * 0.5 - activeMover.x) * 0.14;
          this.camera.targetTy = (H * 0.58 - activeMover.y) * 0.08;
        } else {
          this.camera.targetZoom = 1;
          this.camera.targetTx = 0;
          this.camera.targetTy = 0;
        }
      }

      this.renderCanvas();
      this.updateStatusCards();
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
      this.triggerCallout('CHARGE!', f.team === 'player' ? '#38bdf8' : '#f97316', 0.52);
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

    classifyWeapon(def, slot, isUlt) {
      if (def && def.actionType === 'support') return 'support';
      if (isUlt) return 'laser';
      const name = ((def && def.actionName) || '').toLowerCase();
      if (/missile|rocket|barrage|salvo|mortar|bomb|shell/.test(name)) return 'missile';
      if (/beam|rail|flare|laser|plasma|optic|pulse|ion|arc/.test(name) || slot === 'optic') return 'laser';
      if (def && def.actionType === 'ranged') return 'ballistic';
      return 'melee';
    }

    beginAttackSequence(attacker) {
      const action = attacker.pendingAction || { kind: 'tackle', targetId: null };
      attacker.phase = 'executing';

      const enemies = attacker.team === 'player' ? this.enemyTeam : this.playerTeam;
      const allies = attacker.team === 'player' ? this.playerTeam : this.enemyTeam;
      let target = enemies.find((e) => !e.ko && e.id === action.targetId) || enemies.find((e) => !e.ko);
      if (!target) {
        attacker.phase = 'returning';
        return;
      }

      const isUlt = action.kind === 'overdrive';
      const isTackle = action.kind === 'tackle';
      const isGuard = action.kind === 'guard';
      const slot = isTackle || isUlt || isGuard ? 'rArm' : action.kind;
      const partObj = !isUlt && !isTackle && !isGuard ? attacker.parts[slot] : null;
      const def = isGuard
        ? { actionName: 'Aegis Guard', actionType: 'support', actionPower: 22, effect: 'shield', visual: { accent: '#38bdf8' } }
        : (partObj ? partObj.def : null);
      const partId = !isTackle && attacker.partIds && attacker.partIds[slot] ? attacker.partIds[slot] : (attacker.partIds && attacker.partIds.rArm) || 'spark_rarm';

      if (slot === 'optic' && partObj && partObj.charges !== null && partObj.charges > 0) {
        partObj.charges -= 1;
      }

      const weaponCat = this.classifyWeapon(def, slot, isUlt);
      const isSupportSelf = weaponCat === 'support' && def && (def.effect === 'shield' || def.effect === 'heal');
      let displayTarget = target;
      if (isSupportSelf) {
        if (def.effect === 'heal') {
          displayTarget = allies.filter(a => !a.ko).sort((a, b) => this.getTotalHP(a) - this.getTotalHP(b))[0] || attacker;
        } else {
          displayTarget = attacker;
        }
      }

      const outcome = this.computeAttackOutcome(attacker, displayTarget, { def, slot, isUlt, isTackle, weaponCat });

      const moveName = isUlt
        ? attacker.memory.ultName
        : (def && def.actionName ? def.actionName : 'Scrap Tackle');
      const paletteByCat = {
        laser: '#38bdf8',
        ballistic: '#f97316',
        missile: '#fb923c',
        melee: '#f43f5e',
        support: '#10b981'
      };
      const moveColor = isUlt
        ? (attacker.memory.color || '#38bdf8')
        : (paletteByCat[weaponCat] || (def && def.visual && def.visual.accent) || '#38bdf8');

      const slotTitle = isUlt ? 'OVERDRIVE' : isGuard ? 'GUARD' : isTackle ? 'CHASSIS' : (slot === 'optic' ? 'HEAD' : slot === 'lArm' ? 'L-ARM' : 'R-ARM');

      if (isUlt) {
        attacker.overdrive = 0;
        AUDIO.playSfx('overdrive');
        this.cutin = { name: attacker.name, ultName: attacker.memory.ultName, color: attacker.memory.color, life: 1.05 };
        this.log(`⚡ ${attacker.name} UNLEASHES ${attacker.memory.ultName.toUpperCase()}!`);
      } else {
        AUDIO.playSfx('charge');
        AUDIO.playSfx('cutin');
      }

      attacker.attackState = {
        kind: action.kind,
        type: weaponCat === 'melee' ? 'melee' : weaponCat === 'support' ? 'support' : 'ranged',
        phase: 'windup',
        timer: 0,
        dur: 0.45,
        slot
      };

      const shards = [];
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.35;
        const spd = 120 + Math.random() * 260;
        shards.push({
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          size: 7 + Math.random() * 11,
          color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fb7185' : '#e2e8f0'
        });
      }

      this.gbaSeq = {
        attacker,
        target: displayTarget,
        slot,
        slotTitle,
        partId,
        def,
        isUlt,
        isTackle,
        isGuard,
        weaponCat,
        moveName,
        color: moveColor,
        outcome,
        phase: 'wipeIn',
        timer: 0,
        dur: 0.11,
        lockPlayed: false,
        firePlayed: false,
        impactApplied: false,
        breakPlayed: false,
        fastForward: false,
        shards
      };
      this.renderCommandBar();
    }

    computeAttackOutcome(attacker, target, info) {
      const { def, isUlt, weaponCat } = info;
      const snapParts = {};
      ['optic', 'lArm', 'rArm', 'legs'].forEach((k) => {
        snapParts[k] = { hp: target.parts[k].hp, maxHp: target.parts[k].maxHp };
      });

      if (weaponCat === 'support' && def) {
        const amt = (def.actionPower || 24) + attacker.level * 4;
        return {
          kind: 'support',
          effect: def.effect || 'shield',
          amt,
          hitSlot: 'optic',
          evaded: false,
          isCrit: false,
          dmg: 0,
          partBroken: false,
          elemMult: 1,
          snapParts
        };
      }

      const power = isUlt ? attacker.memory.ultPower : def ? (def.actionPower || 18) : 14;
      const partMatch = def && attacker.memory.favType === def.actionType ? 1.15 : 1.0;
      const elemMult = ELEMENT_ADV[attacker.memoryId] === target.memoryId ? 1.25 : ELEMENT_ADV[target.memoryId] === attacker.memoryId ? 0.85 : 1.0;
      const setDmg = attacker.setSkill && attacker.setSkill.bonus.dmgMult ? attacker.setSkill.bonus.dmgMult : 1.0;
      const targetSetDef = target.setSkill && target.setSkill.bonus.dmgTakenMult ? target.setSkill.bonus.dmgTakenMult : 1.0;
      const scanMult = target.scanned > 0 ? 1.30 : 1.0;

      const evadeChance = isUlt || (def && def.effect === 'pierce') ? 0 : Math.max(0.03, Math.min(0.24, target.evade * 0.004));
      const evaded = Math.random() < evadeChance;

      const intactSlots = ['optic', 'lArm', 'rArm', 'legs'].filter((k) => target.parts[k].hp > 0);
      const hitSlot = intactSlots.length > 0 ? intactSlots[Math.floor(Math.random() * intactSlots.length)] : 'optic';

      if (evaded) {
        return { kind: 'damage', hitSlot, evaded: true, isCrit: false, dmg: 0, shieldAbsorbed: 0, partBroken: false, elemMult, snapParts };
      }

      const critChance = (def && def.effect === 'crit' ? 0.30 : 0.14) + (isUlt ? 0.15 : 0);
      const isCrit = Math.random() < critChance;
      const rawAtk = def ? def.atk : 10;
      const mitigation = Math.max(0.45, 1 - target.def * 0.0075);
      let dmg = Math.max(8, Math.round((power + rawAtk * 0.6 + attacker.level * 2.2) * partMatch * elemMult * setDmg * targetSetDef * scanMult * mitigation * (isCrit ? 1.45 : 1.0)));

      let shieldAbsorbed = 0;
      if (target.shield > 0) {
        shieldAbsorbed = Math.min(target.shield, dmg);
        dmg -= shieldAbsorbed;
      }

      const prevHp = target.parts[hitSlot].hp;
      const newHp = Math.max(0, prevHp - dmg);
      const partBroken = prevHp > 0 && newHp <= 0;

      return {
        kind: 'damage',
        hitSlot,
        evaded: false,
        isCrit,
        dmg,
        shieldAbsorbed,
        prevHp,
        newHp,
        partBroken,
        elemMult,
        snapParts
      };
    }

    applyGbaOutcome(seq) {
      const { attacker, target, def, isUlt, weaponCat, moveName, outcome, color } = seq;

      if (outcome.kind === 'support' && def) {
        AUDIO.playSfx('support');
        if (attacker.team === 'player') this.xpUsed.support += 12;
        if (outcome.effect === 'shield') {
          target.shield += outcome.amt;
          this.spawnFloat(target.x, target.y - 54, `+${outcome.amt} SHIELD`, '#38bdf8');
          this.spawnRing(target.x, target.y, '#38bdf8', 58);
          this.log(`${attacker.name} activates ${moveName} (+${outcome.amt} Shield).`);
        } else if (outcome.effect === 'heal') {
          ['optic', 'lArm', 'rArm', 'legs'].forEach((k) => {
            if (target.parts[k].hp > 0) target.parts[k].hp = Math.min(target.parts[k].maxHp, target.parts[k].hp + Math.round(outcome.amt * 0.6));
          });
          this.spawnFloat(target.x, target.y - 54, `+${outcome.amt} REPAIR`, '#4ade80');
          this.spawnRing(target.x, target.y, '#4ade80', 58);
          this.log(`${attacker.name} repairs ${target.name} with ${moveName}!`);
        } else if (outcome.effect === 'scan') {
          target.scanned = 2;
          this.spawnFloat(target.x, target.y - 56, 'SCANNED -30% DEF', '#fbbf24');
          this.log(`${attacker.name} scans ${target.name} with ${moveName}!`);
        } else if (outcome.effect === 'hack' || outcome.effect === 'emp') {
          target.atb = Math.max(0, target.atb - 45);
          this.spawnFloat(target.x, target.y - 56, 'JAMMED -45% ATB', '#c084fc');
          this.log(`${attacker.name} jams ${target.name}'s ATB!`);
        }
        attacker.overdrive = Math.min(100, attacker.overdrive + 16);
        return;
      }

      if (weaponCat === 'laser') AUDIO.playSfx('laser');
      else if (weaponCat === 'missile') AUDIO.playSfx('missile');
      else if (weaponCat === 'ballistic') AUDIO.playSfx('ranged');
      else AUDIO.playSfx('melee');

      const atkType = isUlt ? 'ranged' : def ? def.actionType : 'melee';
      if (attacker.team === 'player') this.xpUsed[atkType === 'melee' ? 'melee' : 'ranged'] += isUlt ? 18 : 10;
      if (target.scanned > 0) target.scanned -= 1;

      if (outcome.evaded) {
        this.spawnFloat(target.x, target.y - 54, 'EVADED!', '#e2e8f0');
        this.log(`${target.name} evaded ${attacker.name}'s ${moveName}!`);
        return;
      }

      if (outcome.shieldAbsorbed > 0) {
        target.shield = Math.max(0, target.shield - outcome.shieldAbsorbed);
        this.spawnFloat(target.x, target.y - 74, `SHIELD -${outcome.shieldAbsorbed}`, '#38bdf8');
      }

      const hitSlot = outcome.hitSlot;
      if (outcome.dmg > 0) {
        target.parts[hitSlot].hp = outcome.newHp;
        target.hitFlash = 1.0;
        target.flinch = 1.0;
        this.camera.shake = isUlt || outcome.isCrit ? 18 : 11;
        this.hitStop = isUlt || outcome.isCrit ? 0.08 : 0.06;
        if (outcome.isCrit) AUDIO.playSfx('crit');
        this.spawnSparks(target.x, target.y - 8, color, isUlt ? 24 : 14);
        this.spawnRing(target.x, target.y - 8, color, isUlt ? 76 : 44);

        const slotLabel = hitSlot === 'optic' ? 'HEAD' : hitSlot === 'lArm' ? 'L-ARM' : hitSlot === 'rArm' ? 'R-ARM' : 'LEGS';
        const elemTag = outcome.elemMult > 1 ? ' SUPER!' : '';
        this.spawnFloat(target.x, target.y - 52, `-${outcome.dmg} ${slotLabel}${elemTag}`, outcome.isCrit || outcome.elemMult > 1 ? '#fbbf24' : '#ffffff');

        if (outcome.partBroken) {
          this.spawnFloat(target.x, target.y - 76, `${slotLabel} DESTROYED!`, '#fb7185');
          this.log(`💥 ${attacker.name}'s ${moveName} DESTROYED ${target.name}'s ${slotLabel}!`);
        } else {
          this.log(`${attacker.name} used ${moveName} → ${target.name} ${slotLabel} (-${outcome.dmg}).`);
        }
      }

      attacker.overdrive = Math.min(100, attacker.overdrive + (isUlt ? 0 : 22));
      target.overdrive = Math.min(100, target.overdrive + 15);

      if (this.getTotalHP(target) <= 0 || target.parts.optic.hp <= 0) {
        target.ko = true;
        target.atb = 0;
        target.phase = 'idle';
        AUDIO.playSfx('explosion');
        this.spawnSparks(target.x, target.y, '#fb7185', 28);
        this.spawnFloat(target.x, target.y - 96, 'UNIT KO!', '#fb7185');
        this.log(`💥 ${target.name} was knocked out!`);
        if (this.selectedTargetId === target.id) {
          const next = this.enemyTeam.find((e) => !e.ko);
          this.selectedTargetId = next ? next.id : null;
        }
      }
    }

    advanceGbaSequence(dt) {
      const seq = this.gbaSeq;
      if (!seq) return;
      const effDt = dt * (seq.fastForward ? 2.4 : 1.0);
      seq.timer += effDt;

      if (seq.phase === 'wipeIn') {
        if (seq.timer >= seq.dur) {
          seq.phase = 'attacker';
          seq.timer = 0;
          seq.dur = 0.78;
        }
      } else if (seq.phase === 'attacker') {
        if (!seq.lockPlayed && seq.timer >= 0.28) {
          seq.lockPlayed = true;
          AUDIO.playSfx('lockon');
        }
        if (!seq.firePlayed && seq.timer >= 0.48) {
          seq.firePlayed = true;
          if (seq.weaponCat === 'laser') AUDIO.playSfx('laser');
          else if (seq.weaponCat === 'missile') AUDIO.playSfx('missile');
          else if (seq.weaponCat === 'ballistic') AUDIO.playSfx('ranged');
          else if (seq.weaponCat === 'support') AUDIO.playSfx('support');
          else AUDIO.playSfx('melee');
          this.camera.shake = seq.isUlt ? 14 : 8;
        }
        if (seq.timer >= seq.dur) {
          seq.phase = 'defender';
          seq.timer = 0;
          seq.dur = seq.outcome.partBroken ? 1.05 : (seq.outcome.kind === 'support' || seq.outcome.evaded ? 0.65 : 0.84);
        }
      } else if (seq.phase === 'defender') {
        if (!seq.impactApplied && seq.timer >= 0.16) {
          seq.impactApplied = true;
          this.applyGbaOutcome(seq);
          if (seq.outcome.partBroken && !seq.breakPlayed) {
            seq.breakPlayed = true;
            this.camera.shake = 22;
            AUDIO.playSfx('explosion');
            AUDIO.playSfx('break');
            this.triggerCallout('PART BROKEN!', '#fb7185', 0.85);
          }
        }
        if (seq.timer >= seq.dur) {
          seq.phase = 'wipeOut';
          seq.timer = 0;
          seq.dur = 0.11;
        }
      } else if (seq.phase === 'wipeOut') {
        if (seq.timer >= seq.dur) {
          const f = seq.attacker;
          f.attackState = null;
          f.phase = 'returning';
          this.gbaSeq = null;
          this.camera.targetZoom = 1;
          this.camera.targetTx = 0;
          this.camera.targetTy = 0;
          this.renderCommandBar();
          this.checkBattleEnd();
        }
      }
    }

    advanceAttackState(f, dt) {
      if (this.gbaSeq && this.gbaSeq.attacker === f) return;
      f.attackState = null;
      f.phase = 'returning';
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
      if (this.finished) return;
      this.finished = true;
      this.active = false;
      this.gbaSeq = null;
      this.pendingFighter = null;
      this.result = { victory, firstWin: false };
      this.renderCommandBar();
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
        const rawXp = this.game.awardBattleXp ? this.game.awardBattleXp(this.xpUsed, 15) : [];
        const xpLines = Array.isArray(rawXp) ? rawXp : (rawXp ? [String(rawXp)] : []);
        this.game.save();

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

        if (picks.length > 0) {
          this.el.dropSection.classList.remove('hidden');
          this.el.btnContinue.classList.add('hidden');
          this.el.dropChoices.innerHTML = picks.map((p) => `
            <button class="drop-card" data-part="${p.id}" type="button">
              <span class="rarity-badge rarity-${p.rarity}">${p.rarity}</span>
              <strong>${p.name}</strong>
              <small>${p.setName} · ${p.slot.toUpperCase()}</small>
            </button>
          `).join('');
          this.el.dropChoices.querySelectorAll('.drop-card').forEach((btn) => {
            btn.addEventListener('click', () => {
              const pid = btn.getAttribute('data-part');
              if (pid) st.inventory.push(pid);
              this.game.save();
              AUDIO.playSfx('click');
              this.el.dropSection.classList.add('hidden');
              this.el.btnContinue.classList.remove('hidden');
            });
          });
        } else {
          this.el.dropSection.classList.add('hidden');
          this.el.btnContinue.classList.remove('hidden');
        }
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
      this.active = false;
      this.finished = false;
      this.gbaSeq = null;
      this.pendingFighter = null;
      this.el.resModal.classList.add('hidden');
      this.el.overlay.classList.add('hidden');
      AUDIO.startMusic('town');
      const cb = this.onFinish;
      this.onFinish = null;
      if (cb) cb(this.result || { victory: false, firstWin: false });
    }

    buildStatusCards() {
      const renderCol = (team, container) => {
        container.innerHTML = team.map((f) => {
          const opticId = f.partIds && f.partIds.optic ? f.partIds.optic : 'spark_optic';
          return `
            <div class="b-card" data-id="${f.id}">
              <img class="b-bust" src="assets/parts/${opticId}.webp?v=8" alt="" loading="eager">
              <div class="b-card-main">
                <div class="b-card-top">
                  <span class="b-name">${f.name}</span>
                  <span class="b-phase-badge" data-phase>WAIT</span>
                </div>
                <div class="b-bars-mini">
                  <div class="b-bar atb" title="ATB"><span data-bar-atb style="width:0%"></span></div>
                  <div class="b-bar od" title="Overdrive"><span data-bar-od style="width:0%"></span></div>
                </div>
                <div class="b-parts-grid">
                  <div class="b-part-meter ok" data-part="optic">
                    <div class="b-part-hdr"><span>HD</span><b data-p-val>0</b></div>
                    <div class="b-part-track"><span class="b-part-fill" data-p-bar style="width:100%"></span></div>
                  </div>
                  <div class="b-part-meter ok" data-part="lArm">
                    <div class="b-part-hdr"><span>LA</span><b data-p-val>0</b></div>
                    <div class="b-part-track"><span class="b-part-fill" data-p-bar style="width:100%"></span></div>
                  </div>
                  <div class="b-part-meter ok" data-part="rArm">
                    <div class="b-part-hdr"><span>RA</span><b data-p-val>0</b></div>
                    <div class="b-part-track"><span class="b-part-fill" data-p-bar style="width:100%"></span></div>
                  </div>
                  <div class="b-part-meter ok" data-part="legs">
                    <div class="b-part-hdr"><span>LG</span><b data-p-val>0</b></div>
                    <div class="b-part-track"><span class="b-part-fill" data-p-bar style="width:100%"></span></div>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('');
      };
      renderCol(this.playerTeam, this.el.allyCol);
      renderCol(this.enemyTeam, this.el.enemyCol);
    }

    updateStatusCards() {
      const updateCol = (team, container, isEnemy) => {
        team.forEach((f) => {
          const card = container.querySelector(`.b-card[data-id="${f.id}"]`);
          if (!card) return;
          const isReady = !!(this.pendingFighter && this.pendingFighter.id === f.id);
          card.classList.toggle('ko', !!f.ko);
          card.classList.toggle('selected', !!(isEnemy && f.id === this.selectedTargetId));
          card.classList.toggle('ready-active', isReady);

          const phaseEl = card.querySelector('[data-phase]');
          if (phaseEl) {
            let pTxt = 'WAIT';
            let pCls = 'wait';
            if (f.ko) { pTxt = 'KO'; pCls = 'ko'; }
            else if (isReady) { pTxt = 'READY'; pCls = 'ready'; }
            else if (f.phase === 'charging' || f.phase === 'executing') { pTxt = 'RUN'; pCls = 'run'; }
            else if (f.phase === 'returning') { pTxt = 'COOL'; pCls = 'cool'; }
            phaseEl.textContent = pTxt;
            phaseEl.className = 'b-phase-badge ph-' + pCls;
          }

          const barAtb = card.querySelector('[data-bar-atb]');
          if (barAtb) barAtb.style.width = Math.min(100, Math.round(f.atb)) + '%';
          const barOd = card.querySelector('[data-bar-od]');
          if (barOd) barOd.style.width = Math.min(100, Math.round(f.overdrive)) + '%';

          ['optic', 'lArm', 'rArm', 'legs'].forEach((k) => {
            const meter = card.querySelector(`[data-part="${k}"]`);
            if (!meter) return;
            const pt = f.parts[k];
            const cur = pt ? Math.max(0, Math.round(pt.hp)) : 0;
            const max = pt && pt.maxHp > 0 ? pt.maxHp : 1;
            const pct = Math.max(0, Math.min(100, Math.round((cur / max) * 100)));
            const stCls = cur <= 0 ? 'broken' : pct < 40 ? 'low' : 'ok';
            meter.className = 'b-part-meter ' + stCls;
            const valEl = meter.querySelector('[data-p-val]');
            if (valEl) valEl.textContent = cur <= 0 ? '×' : String(cur);
            const fillEl = meter.querySelector('[data-p-bar]');
            if (fillEl) fillEl.style.width = pct + '%';
          });
        });
      };
      updateCol(this.playerTeam, this.el.allyCol, false);
      updateCol(this.enemyTeam, this.el.enemyCol, true);
    }

    renderStatusCards() {
      this.updateStatusCards();
    }

    cycleTarget() {
      const alive = this.enemyTeam.filter((e) => !e.ko);
      if (alive.length === 0) return;
      const idx = alive.findIndex((e) => e.id === this.selectedTargetId);
      const next = alive[(idx + 1) % alive.length];
      this.selectedTargetId = next.id;
      AUDIO.playSfx('click');
      this.updateStatusCards();
      this.renderCommandBar();
    }

    executePlayerAction(act) {
      const fighter = this.pendingFighter;
      if (!fighter || !act) return;
      this.pendingFighter = null;
      AUDIO.playSfx('click');
      this.dispatchCharge(fighter, { kind: act, targetId: this.selectedTargetId });
    }

    renderCommandBar() {
      const f = this.pendingFighter;
      if (!f) {
        this.el.cmdHeader.innerHTML = this.gbaSeq
          ? `<span class="cmd-charging">⚡ ${this.gbaSeq.attacker.name}: ${this.gbaSeq.moveName} (Tap / Space for 2x)</span>`
          : '<span class="cmd-charging">Running ATB Timeline...</span>';
        this.el.cmdButtons.innerHTML = '';
        return;
      }

      const tgt = this.enemyTeam.find((e) => !e.ko && e.id === this.selectedTargetId) || this.enemyTeam.find((e) => !e.ko);
      this.el.cmdHeader.innerHTML = `<span><b>${f.name}</b> — SELECT PART</span><span class="cmd-target" id="cmdTargetBtn" title="Click or press Tab to switch target">🎯 ${tgt ? tgt.name : 'ENEMY'} <kbd>TAB</kbd></span>`;
      const tBtn = document.getElementById('cmdTargetBtn');
      if (tBtn) tBtn.addEventListener('click', () => this.cycleTarget());

      const makePartBtn = (slot, pos, keyHint, slotLbl) => {
        const p = f.parts[slot];
        if (!p || !p.def) return '';
        const broken = p.hp <= 0;
        const noCharge = slot === 'optic' && p.charges !== null && p.charges <= 0;
        const disabled = broken || noCharge;
        const chargeTag = slot === 'optic' && p.charges !== null ? ` · ${p.charges}x` : '';
        const typeCls = (p.def.actionType || 'melee').toLowerCase();
        const typeIcon = typeCls === 'melee' ? '⚔' : typeCls === 'support' ? '✦' : '◎';
        const pid = f.partIds[slot];
        const statusSub = broken
          ? '<small class="cmd-broken-badge">BROKEN</small>'
          : noCharge
            ? '<small class="cmd-broken-badge">EMPTY</small>'
            : `<small>${typeIcon} PWR ${p.def.actionPower || p.def.power || 0}${chargeTag}</small>`;
        return `
          <button class="cmd-btn cmd-pos-${pos} type-${typeCls}" data-act="${slot}" data-pos="${pos}" ${disabled ? 'disabled' : ''} type="button">
            <span class="cmd-key-hint">${keyHint}</span>
            <img class="cmd-thumb" src="assets/parts/${pid}.webp?v=8" alt="">
            <div class="cmd-info">
              <span class="cmd-slot-tag">${slotLbl}</span>
              <strong>${p.def.actionName}</strong>
              ${statusSub}
            </div>
          </button>
        `;
      };

      const anyPartUsable = ['optic', 'lArm', 'rArm'].some((s) => {
        const p = f.parts[s];
        return p && p.def && p.hp > 0 && !(s === 'optic' && p.charges !== null && p.charges <= 0);
      });

      let bottomBtn = '';
      if (f.overdrive >= 100) {
        bottomBtn = `
          <button class="cmd-btn cmd-pos-bottom overdrive-btn" data-act="overdrive" data-pos="bottom" type="button">
            <span class="cmd-key-hint">S / ↓</span>
            <div class="cmd-od-icon">⚡</div>
            <div class="cmd-info">
              <span class="cmd-slot-tag">OVERDRIVE 100%</span>
              <strong>${f.memory.ultName}</strong>
              <small>SPECIAL CORE BURST</small>
            </div>
          </button>
        `;
      } else if (!anyPartUsable) {
        bottomBtn = `
          <button class="cmd-btn cmd-pos-bottom type-melee" data-act="tackle" data-pos="bottom" type="button">
            <span class="cmd-key-hint">S / ↓</span>
            <div class="cmd-od-icon">💥</div>
            <div class="cmd-info">
              <span class="cmd-slot-tag">EMERGENCY</span>
              <strong>Scrap Tackle</strong>
              <small>⚔ PWR 14</small>
            </div>
          </button>
        `;
      } else {
        bottomBtn = `
          <button class="cmd-btn cmd-pos-bottom cmd-guard-btn" data-act="guard" data-pos="bottom" type="button">
            <span class="cmd-key-hint">S / ↓</span>
            <div class="cmd-od-icon">🛡</div>
            <div class="cmd-info">
              <span class="cmd-slot-tag">DEFEND · OD ${Math.round(f.overdrive)}%</span>
              <strong>Aegis Guard</strong>
              <small>✦ +SHIELD &amp; CHARGE</small>
            </div>
          </button>
        `;
      }

      this.el.cmdButtons.innerHTML =
        makePartBtn('optic', 'top', 'W / ↑', 'HEAD') +
        makePartBtn('lArm', 'left', 'A / ←', 'L-ARM') +
        makePartBtn('rArm', 'right', 'D / →', 'R-ARM') +
        bottomBtn;

      this.el.cmdButtons.querySelectorAll('.cmd-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          this.executePlayerAction(btn.getAttribute('data-act'));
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

      // 1b. Living Arena Atmosphere: Sweeping Stadium Spotlights / Sunlit God-Rays & Drifting Energy Motes
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const sweep = Math.sin(this.time * (0.45 + i * 0.17) + i * 2.1) * (W * 0.08);
        const bx = W * (0.18 + i * 0.32) + sweep;
        const beamGrad = ctx.createLinearGradient(bx, 0, bx + W * 0.16, H * 0.85);
        beamGrad.addColorStop(0, i === 1 ? 'rgba(254, 249, 195, 0.18)' : 'rgba(56, 189, 248, 0.13)');
        beamGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.04)');
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bx - W * 0.045, 0);
        ctx.lineTo(bx + W * 0.045, 0);
        ctx.lineTo(bx + W * 0.22, H * 0.92);
        ctx.lineTo(bx + W * 0.04, H * 0.92);
        ctx.closePath();
        ctx.fill();
      }
      if (this.motes) {
        this.motes.forEach((m) => {
          const mx = ((m.x + this.time * m.spdX) % 1 + 1) % 1 * W;
          const my = ((m.y + this.time * m.spdY) % 1 + 1) % 1 * H;
          const ma = 0.28 + 0.32 * Math.sin(this.time * 3.4 + m.phase);
          ctx.globalAlpha = ma;
          ctx.fillStyle = m.hue;
          ctx.beginPath();
          ctx.arc(mx, my, m.r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      // 2. Clean, Readable GBA Battle Court (Home Lines, Subtle Lane Guides, Center Action Line)
      const cx = W * 0.5;
      const linePulse = 0.68 + 0.32 * Math.sin(this.time * 5.2);

      // Subtle sunlit court brighten wash for crisp mini-droid readability
      ctx.save();
      const courtWash = ctx.createLinearGradient(0, H * 0.28, 0, H * 0.96);
      courtWash.addColorStop(0, 'rgba(248, 250, 252, 0.08)');
      courtWash.addColorStop(1, 'rgba(15, 23, 42, 0.16)');
      ctx.fillStyle = courtWash;
      ctx.fillRect(0, H * 0.28, W, H * 0.68);

      // Crisp Left & Right Home Start Lines
      const leftHome = this.playerTeam[0] ? this.playerTeam[0].homeX : W * 0.16;
      const rightHome = this.enemyTeam[0] ? this.enemyTeam[0].homeX : W * 0.84;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(leftHome, H * 0.34);
      ctx.lineTo(leftHome, H * 0.90);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath();
      ctx.moveTo(rightHome, H * 0.34);
      ctx.lineTo(rightHome, H * 0.90);
      ctx.stroke();
      ctx.setLineDash([]);

      // Clean subtle lane tracks
      const drawCleanLane = (f) => {
        const isPlayer = f.team === 'player';
        const railColor = isPlayer ? '#38bdf8' : '#fb7185';
        const endX = isPlayer ? cx - 34 : cx + 34;
        const ry = f.homeY + 26;
        const isActive = f.phase === 'charging' || f.id === this.selectedTargetId;

        ctx.strokeStyle = isActive ? hexToRgba(railColor, 0.45) : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = isActive ? 5 : 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(f.homeX, ry);
        ctx.lineTo(endX, ry);
        ctx.stroke();

        const fillPct = f.phase === 'idle' ? Math.min(1, f.atb / 100) * 0.25 : Math.max(0.25, f.progress);
        ctx.strokeStyle = railColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(f.homeX, ry);
        ctx.lineTo(f.homeX + (endX - f.homeX) * fillPct, ry);
        ctx.stroke();
      };
      this.playerTeam.forEach(drawCleanLane);
      this.enemyTeam.forEach(drawCleanLane);

      // Crisp Glowing CENTER ACTION LINE
      const lg = ctx.createLinearGradient(cx, H * 0.28, cx, H * 0.94);
      lg.addColorStop(0, 'rgba(56, 189, 248, 0)');
      lg.addColorStop(0.2, 'rgba(56, 189, 248, ' + (0.78 * linePulse) + ')');
      lg.addColorStop(0.5, 'rgba(250, 204, 21, ' + (0.95 * linePulse) + ')');
      lg.addColorStop(0.8, 'rgba(56, 189, 248, ' + (0.85 * linePulse) + ')');
      lg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(cx - 4, H * 0.28, 8, H * 0.66);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(cx - 1.2, H * 0.30, 2.4, H * 0.60);
      ctx.restore();

      // 2b. Compact Mini-Droid Speed Afterimages
      const miniScale = Math.max(0.95, Math.min(1.42, Math.min(W / 540, H / 300)));
      if (this.afterimages && this.afterimages.length > 0) {
        this.afterimages.forEach((a) => {
          const alpha = Math.max(0, a.life / a.maxLife) * 0.28;
          ctx.save();
          ctx.globalAlpha = alpha;
          drawMiniDroid(ctx, a.x, a.y, miniScale, a.partIds, {
            memoryId: a.memoryId,
            facing: a.facing,
            team: a.team,
            time: a.time,
            running: a.animState === 'charge',
            returning: a.animState === 'cooldown'
          });
          ctx.restore();
        });
      }

      // 3. Draw Compact Chibi Mini-Droids on the Clean Overview Run Field
      const drawOrder = [...this.allFighters].sort((a, b) => a.y - b.y);
      drawOrder.forEach((f) => {
        const broken = {
          optic: f.parts.optic.hp <= 0,
          lArm: f.parts.lArm.hp <= 0,
          rArm: f.parts.rArm.hp <= 0,
          legs: f.parts.legs.hp <= 0
        };

        if (f.ko) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          drawMiniDroid(ctx, f.x, f.y, miniScale * 0.9, f.partIds, {
            memoryId: f.memoryId,
            facing: f.team === 'player' ? 1 : -1,
            team: f.team,
            time: 0,
            ko: true,
            broken: { optic: true, lArm: true, rArm: true, legs: true }
          });
          ctx.restore();
          return;
        }

        // Crisp golden target reticle on selected enemy
        if (f.team === 'enemy' && f.id === this.selectedTargetId) {
          ctx.save();
          ctx.translate(f.x, f.y + 26 * miniScale);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -this.time * 32;
          ctx.beginPath();
          ctx.ellipse(0, 0, 28 * miniScale, 9 * miniScale, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Ready indicator ring on active player droid
        if (this.pendingFighter && this.pendingFighter.id === f.id) {
          ctx.save();
          ctx.translate(f.x, f.y + 26 * miniScale);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 28 * miniScale, 9 * miniScale, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        drawMiniDroid(ctx, f.x, f.y, miniScale, f.partIds, {
          memoryId: f.memoryId,
          facing: f.team === 'player' ? 1 : -1,
          team: f.team,
          time: this.time,
          phaseOffset: f.phaseOffset || 0,
          running: f.phase === 'charging',
          returning: f.phase === 'returning',
          flinch: f.flinch,
          broken,
          shield: f.shield,
          hitFlash: f.hitFlash,
          overdriveReady: f.overdrive >= 100
        });

        // Compact GBA mini HP bar pill above head
        const hp = this.getTotalHP(f);
        const max = Math.max(1, this.getMaxHP(f));
        const pct = Math.max(0, Math.min(1, hp / max));
        const barW = 46;
        const bx = f.x - barW / 2;
        const by = f.y - 44 * miniScale;
        ctx.save();
        ctx.fillStyle = 'rgba(7, 15, 32, 0.82)';
        ctx.beginPath();
        ctx.roundRect(bx - 3, by - 2, barW + 6, 9, 4);
        ctx.fill();
        ctx.fillStyle = f.team === 'player' ? '#38bdf8' : '#fb7185';
        ctx.fillRect(bx, by, barW * pct, 5);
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
        } else if (v.kind === 'dust') {
          const alpha = Math.max(0, v.life / v.maxLife) * 0.55;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(v.x, v.y, v.r * (1.3 - alpha * 0.5), 0, Math.PI * 2);
          ctx.fill();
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

      // 6b. Full-Screen 4-Phase GBA-RPG Anime Attack Sequence
      if (this.gbaSeq) {
        this.drawGbaSequence(ctx, W, H);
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

      // 8. Bold Anime Action Callout Banner (CHARGE! / LOCK-ON! / STRIKE! / PART BROKEN!)
      if (this.callout && !this.cutin) {
        const c = this.callout;
        const p = 1 - Math.max(0, c.life / c.maxLife);
        const alpha = p < 0.15 ? p / 0.15 : p > 0.78 ? (1 - p) / 0.22 : 1;
        const slideX = p < 0.18 ? (1 - p / 0.18) * -45 : 0;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        const bw = Math.min(280, W * 0.44);
        const bh = 38;
        const bx = W * 0.5 - bw / 2 + slideX;
        const by = 18;
        ctx.fillStyle = 'rgba(12, 22, 43, 0.90)';
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(bx + 14, by);
        ctx.lineTo(bx + bw, by);
        ctx.lineTo(bx + bw - 14, by + bh);
        ctx.lineTo(bx, by + bh);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = c.color;
        ctx.font = 'italic 900 18px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(c.text, W * 0.5 + slideX, by + 25);
        ctx.restore();
      }
    }


    drawSpeedlines(ctx, W, H, color, dir, time, count = 28) {
      ctx.save();
      for (let i = 0; i < count; i++) {
        const y = ((i * 37.3 + time * 520 * (i % 2 ? 1.3 : 0.9)) % (H + 80)) - 40;
        const len = W * (0.28 + ((i * 19) % 10) * 0.06);
        const x = ((i * 131 + time * 1100 * dir) % (W + len) + (W + len)) % (W + len) - len;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.42)' : color;
        ctx.globalAlpha = i % 3 === 0 ? 0.45 : 0.28;
        ctx.lineWidth = i % 4 === 0 ? 3.5 : 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len * dir, y - len * 0.08 * dir);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawGbaBanner(ctx, W, H, mainText, subText, accent, yPos) {
      ctx.save();
      ctx.translate(W * 0.5, yPos);
      ctx.rotate(-0.025);
      const fontSize = Math.max(17, Math.min(28, Math.round(W * 0.056)));
      ctx.font = `italic 900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      const tw = ctx.measureText(mainText).width;
      const boxW = Math.min(W - 20, Math.max(220, tw + 44));
      const boxH = fontSize + 24;

      ctx.fillStyle = 'rgba(7, 15, 33, 0.92)';
      ctx.beginPath();
      ctx.moveTo(-boxW / 2 - 12, -boxH / 2);
      ctx.lineTo(boxW / 2 + 16, -boxH / 2);
      ctx.lineTo(boxW / 2 + 4, boxH / 2);
      ctx.lineTo(-boxW / 2 - 24, boxH / 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      if (subText) {
        ctx.font = '900 10px system-ui';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-95, -boxH / 2 - 13, 190, 15);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-95, -boxH / 2 - 13, 190, 15);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(subText, 0, -boxH / 2 - 2);
      }

      ctx.font = `italic 900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#090d1a';
      ctx.strokeText(mainText, 0, 2);
      const tg = ctx.createLinearGradient(0, -fontSize * 0.5, 0, fontSize * 0.5);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.55, '#fef08a');
      tg.addColorStop(1, accent);
      ctx.fillStyle = tg;
      ctx.fillText(mainText, 0, 2);
      ctx.restore();
    }

    drawPartArmorStrip(ctx, W, H, seq, drainProgress) {
      const target = seq.target;
      const out = seq.outcome;
      const slots = [
        { k: 'optic', lbl: 'HEAD' },
        { k: 'lArm', lbl: 'L-ARM' },
        { k: 'rArm', lbl: 'R-ARM' },
        { k: 'legs', lbl: 'LEGS' }
      ];
      const pad = 10;
      const stripW = Math.min(W - pad * 2, 460);
      const x0 = (W - stripW) / 2;
      const y0 = H - 56;
      const cellW = (stripW - 18) / 4;

      ctx.save();
      ctx.fillStyle = 'rgba(7, 16, 36, 0.92)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x0 - 6, y0 - 8, stripW + 12, 52, 10);
      ctx.fill();
      ctx.stroke();

      slots.forEach((s, i) => {
        const cx = x0 + i * (cellW + 6);
        const snap = out.snapParts[s.k] || { hp: target.parts[s.k].hp, maxHp: target.parts[s.k].maxHp };
        const isHit = out.kind === 'damage' && !out.evaded && out.hitSlot === s.k;
        const curHp = isHit
          ? Math.round(snap.hp + (target.parts[s.k].hp - snap.hp) * drainProgress)
          : target.parts[s.k].hp;
        const maxHp = Math.max(1, snap.maxHp);
        const pct = Math.max(0, Math.min(1, curHp / maxHp));
        const broken = curHp <= 0;

        ctx.fillStyle = isHit ? 'rgba(244, 63, 94, 0.25)' : 'rgba(15, 34, 68, 0.85)';
        ctx.strokeStyle = broken ? '#fb7185' : isHit ? '#facc15' : 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = isHit ? 2 : 1.2;
        ctx.beginPath();
        ctx.roundRect(cx, y0, cellW, 36, 6);
        ctx.fill();
        ctx.stroke();

        ctx.font = '900 9.5px system-ui';
        ctx.textAlign = 'left';
        ctx.fillStyle = broken ? '#fda4af' : isHit ? '#fef08a' : '#bae6fd';
        ctx.fillText(s.lbl, cx + 6, y0 + 13);

        ctx.textAlign = 'right';
        ctx.fillStyle = broken ? '#fb7185' : '#ffffff';
        ctx.fillText(broken ? 'BRK' : `${curHp}`, cx + cellW - 6, y0 + 13);

        const bx = cx + 6, by = y0 + 21, bw = cellW - 12, bh = 8;
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(bx, by, bw, bh);
        if (isHit && snap.hp > curHp) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, snap.hp / maxHp)), bh);
        }
        ctx.fillStyle = broken ? '#ef4444' : pct > 0.45 ? '#38bdf8' : pct > 0.2 ? '#f59e0b' : '#f43f5e';
        ctx.fillRect(bx, by, bw * pct, bh);
      });
      ctx.restore();
    }

    drawGbaSequence(ctx, W, H) {
      const seq = this.gbaSeq;
      if (!seq) return;
      const t = Math.max(0, Math.min(1, seq.timer / Math.max(0.01, seq.dur)));
      const dir = seq.attacker.team === 'player' ? 1 : -1;
      const accent = seq.color;

      // ==================== WIPE IN / WIPE OUT (Crisp GBA Diagonal Cutover) ====================
      if (seq.phase === 'wipeIn' || seq.phase === 'wipeOut') {
        const p = seq.phase === 'wipeIn' ? t : 1 - t;
        ctx.save();
        ctx.fillStyle = '#050b18';
        const bandW = W * 1.35 * p;
        ctx.beginPath();
        ctx.moveTo(-W * 0.2, 0);
        ctx.lineTo(-W * 0.2 + bandW, 0);
        ctx.lineTo(-W * 0.2 + bandW - H * 0.35, H);
        ctx.lineTo(-W * 0.2 - H * 0.35, H);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(-W * 0.2 + bandW, 0);
        ctx.lineTo(-W * 0.2 + bandW - H * 0.35, H);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
        return;
      }

      ctx.save();
      const shX = (Math.random() - 0.5) * this.camera.shake * 0.85;
      const shY = (Math.random() - 0.5) * this.camera.shake * 0.85;
      ctx.translate(shX, shY);

      const bgColors = {
        laser: ['#061938', '#0284c7'],
        ballistic: ['#241108', '#c2410c'],
        missile: ['#29100a', '#ea580c'],
        melee: ['#260918', '#be123c'],
        support: ['#05241b', '#059669']
      };
      const [c1, c2] = bgColors[seq.weaponCat] || ['#091730', '#1d4ed8'];
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, c1);
      bg.addColorStop(1, c2);
      ctx.fillStyle = bg;
      ctx.fillRect(-20, -20, W + 40, H + 40);

      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.14);
      ctx.lineTo(W, H * 0.02);
      ctx.lineTo(W, H * 0.80);
      ctx.lineTo(0, H * 0.92);
      ctx.closePath();
      ctx.fill();

      this.drawSpeedlines(ctx, W, H, accent, seq.phase === 'attacker' ? dir : -dir, this.time, 36);

      ctx.fillStyle = '#050b18';
      ctx.fillRect(-20, -20, W + 40, 34);
      ctx.fillRect(-20, H - 14, W + 40, 34);

      const heroScale = Math.max(1.45, Math.min(2.35, Math.min(W / 215, H / 185)));

      // ==================== SHOT 1: HIGH-DETAIL ATTACKER CUTOVER ====================
      if (seq.phase === 'attacker') {
        const slideIn = 1 - Math.pow(1 - Math.min(1, t * 3.2), 3);
        const firing = t >= 0.56;
        const fireT = firing ? Math.min(1, (t - 0.56) / 0.44) : 0;
        const recoil = firing ? -dir * Math.sin(fireT * Math.PI) * 26 : 0;
        const lunge = firing && seq.weaponCat === 'melee' ? dir * Math.sin(fireT * Math.PI) * 70 : 0;

        const atkX = (dir === 1 ? W * 0.36 : W * 0.64) - dir * (1 - slideIn) * 140 + recoil + lunge;
        const atkY = H * 0.55;

        const gg = ctx.createRadialGradient(atkX, atkY + 65, 10, atkX, atkY + 65, 150);
        gg.addColorStop(0, hexToRgba(accent, 0.48));
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.ellipse(atkX, atkY + 65, 150, 36, 0, 0, Math.PI * 2);
        ctx.fill();

        const atkAnimState = firing ? (seq.weaponCat === 'melee' ? 'melee' : 'fire') : 'aim';
        const atkBroken = {
          optic: seq.attacker.parts.optic.hp <= 0,
          lArm: seq.attacker.parts.lArm.hp <= 0,
          rArm: seq.attacker.parts.rArm.hp <= 0,
          legs: seq.attacker.parts.legs.hp <= 0
        };

        drawDroid(ctx, atkX, atkY, heroScale, seq.attacker.partIds, {
          memoryId: seq.attacker.memoryId,
          facing: dir,
          team: seq.attacker.team,
          time: this.time,
          animState: atkAnimState,
          aimSlot: seq.slot,
          aimAngle: -0.14,
          aimProgress: Math.min(1, t * 1.8),
          broken: atkBroken,
          brokenParts: atkBroken,
          attackAnim: {
            type: seq.weaponCat === 'melee' ? 'melee' : seq.weaponCat === 'support' ? 'support' : 'ranged',
            phase: firing ? 'strike' : 'windup',
            t: firing ? fireT : Math.min(1, t * 1.8),
            slot: seq.slot
          },
          overdriveReady: seq.isUlt
        });

        // Weapon Part HUD Ring + Lock-On Indicator
        const hudX = dir === 1 ? W * 0.74 : W * 0.26;
        const hudY = H * 0.47;
        const ringR = Math.min(W, H) * 0.19;

        ctx.save();
        ctx.translate(hudX, hudY);
        ctx.strokeStyle = hexToRgba(accent, 0.85);
        ctx.lineWidth = 3.5;
        ctx.setLineDash([16, 10]);
        ctx.rotate(this.time * 3.8);
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        const pImg = getPartAsset(seq.partId);
        if (pImg && !seq.isGuard) {
          const sz = ringR * 1.42 * (0.85 + 0.15 * slideIn);
          ctx.drawImage(pImg, hudX - sz / 2, hudY - sz / 2, sz, sz);
        }

        if (firing) {
          const srcX = atkX + dir * 72;
          const srcY = atkY - 12;
          const edgeX = dir === 1 ? W + 30 : -30;
          ctx.save();
          if (seq.weaponCat === 'laser' || seq.isUlt) {
            const bw = (seq.isUlt ? 54 : 34) * (1 - fireT * 0.35);
            ctx.strokeStyle = accent;
            ctx.lineWidth = bw;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(srcX, srcY);
            ctx.lineTo(srcX + (edgeX - srcX) * Math.min(1, fireT * 2.2), srcY);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = bw * 0.42;
            ctx.stroke();
          } else if (seq.weaponCat === 'melee') {
            ctx.translate(srcX + dir * 24, srcY);
            ctx.scale(dir, 1);
            ctx.strokeStyle = accent;
            ctx.lineWidth = 22 * (1 - fireT * 0.4);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(-20, 0, 110, -1.1, -1.1 + 2.2 * Math.min(1, fireT * 1.8));
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 9 * (1 - fireT * 0.4);
            ctx.stroke();
          } else if (seq.weaponCat === 'support') {
            const rr = 30 + fireT * 130;
            ctx.strokeStyle = accent;
            ctx.lineWidth = 8 * (1 - fireT * 0.6);
            ctx.beginPath();
            ctx.arc(atkX, atkY - 10, rr, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            for (let k = 0; k < 4; k++) {
              const kt = Math.max(0, Math.min(1, (fireT - k * 0.08) * 2.1));
              const bx = srcX + (edgeX - srcX) * kt;
              const by = srcY + (k - 1.5) * 18;
              ctx.strokeStyle = '#fb923c';
              ctx.lineWidth = 10;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(bx - dir * 68, by);
              ctx.lineTo(bx, by);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 4;
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        this.drawGbaBanner(ctx, W, H, seq.moveName.toUpperCase(), `${seq.attacker.name.toUpperCase()} // ${seq.slotTitle}`, accent, H * 0.87);
      }

      // ==================== SHOT 2: HIGH-DETAIL DEFENDER IMPACT & PART-BREAK ====================
      else if (seq.phase === 'defender') {
        const out = seq.outcome;
        const tgtDir = seq.target.team === 'player' ? 1 : -1;
        const hitMoment = t >= 0.16;
        const hitT = hitMoment ? Math.min(1, (t - 0.16) / 0.84) : 0;
        const dodgeOff = out.evaded && hitMoment ? -dir * Math.sin(hitT * Math.PI) * 95 : 0;
        const flinchOff = !out.evaded && out.kind === 'damage' && hitMoment ? dir * Math.sin(Math.min(1, hitT * 2.6) * Math.PI) * 32 : 0;

        const defX = W * 0.50 + dodgeOff + flinchOff;
        const defY = H * 0.48;

        if (t < 0.09) {
          ctx.fillStyle = 'rgba(255,255,255,' + ((1 - t / 0.09) * 0.72) + ')';
          ctx.fillRect(-20, -20, W + 40, H + 40);
        }

        const defBroken = {
          optic: seq.target.parts.optic.hp <= 0,
          lArm: seq.target.parts.lArm.hp <= 0,
          rArm: seq.target.parts.rArm.hp <= 0,
          legs: seq.target.parts.legs.hp <= 0
        };

        drawDroid(ctx, defX, defY, heroScale * 1.04, seq.target.partIds, {
          memoryId: seq.target.memoryId,
          facing: tgtDir,
          team: seq.target.team,
          time: this.time,
          animState: !out.evaded && out.kind === 'damage' && hitMoment ? 'hit' : 'idle',
          flinch: !out.evaded && out.kind === 'damage' && hitMoment ? Math.max(0, 1 - hitT * 1.4) : 0,
          hitFlash: !out.evaded && out.kind === 'damage' && hitMoment && hitT < 0.35 ? 1 - hitT / 0.35 : 0,
          broken: defBroken,
          brokenParts: defBroken,
          shield: seq.target.shield
        });

        if (hitMoment && out.kind === 'damage' && !out.evaded) {
          ctx.save();
          if (seq.weaponCat === 'melee') {
            const sp = Math.min(1, hitT * 2.5);
            ctx.translate(defX, defY - 12);
            ctx.rotate(dir * -0.55);
            ctx.strokeStyle = accent;
            ctx.lineWidth = 22 * (1 - hitT * 0.55);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-140, -85);
            ctx.lineTo(-140 + 280 * sp, -85 + 170 * sp);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 9 * (1 - hitT * 0.55);
            ctx.stroke();
          } else {
            const blastR = 26 + hitT * 125;
            const eg = ctx.createRadialGradient(defX, defY - 12, 4, defX, defY - 12, blastR);
            eg.addColorStop(0, '#ffffff');
            eg.addColorStop(0.35, '#fef08a');
            eg.addColorStop(0.7, accent);
            eg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = Math.max(0, 1 - hitT * 0.9);
            ctx.fillStyle = eg;
            ctx.beginPath();
            ctx.arc(defX, defY - 12, blastR, 0, Math.PI * 2);
            ctx.fill();
          }
          for (let s = 0; s < 14; s++) {
            const ang = (s / 14) * Math.PI * 2 + hitT * 2.5;
            const dist = 22 + hitT * 165;
            ctx.globalAlpha = Math.max(0, 1 - hitT);
            ctx.fillStyle = s % 2 === 0 ? '#fef08a' : accent;
            ctx.beginPath();
            ctx.arc(defX + Math.cos(ang) * dist, defY - 12 + Math.sin(ang) * dist, 5.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (hitMoment && out.kind === 'support') {
          ctx.save();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 8 * (1 - hitT * 0.6);
          ctx.beginPath();
          ctx.arc(defX, defY - 8, 42 + hitT * 90, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (out.partBroken && hitMoment) {
          ctx.save();
          seq.shards.forEach((sh) => {
            const sx = defX + sh.vx * hitT * 0.85;
            const sy = defY - 10 + sh.vy * hitT * 0.85 + 220 * hitT * hitT;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(sh.rot + sh.vrot * hitT);
            ctx.globalAlpha = Math.max(0, 1 - hitT * 0.95);
            ctx.fillStyle = sh.color;
            ctx.strokeStyle = '#0b1224';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-sh.size * 0.6, -sh.size * 0.4);
            ctx.lineTo(sh.size * 0.7, -sh.size * 0.1);
            ctx.lineTo(0, sh.size * 0.6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          });
          ctx.restore();
        }

        if (hitMoment) {
          const hitLbl = out.hitSlot === 'optic' ? 'HEAD' : out.hitSlot === 'lArm' ? 'LEFT ARM' : out.hitSlot === 'rArm' ? 'RIGHT ARM' : 'LEGS';
          if (out.kind === 'support') {
            this.drawGbaBanner(ctx, W, H, out.effect === 'shield' ? `+${out.amt} SHIELD` : out.effect === 'heal' ? `+${out.amt} REPAIR` : seq.moveName.toUpperCase(), seq.target.name.toUpperCase(), '#10b981', H * 0.16);
          } else if (out.evaded) {
            this.drawGbaBanner(ctx, W, H, 'EVADED!', `${seq.target.name.toUpperCase()} DODGED`, '#e2e8f0', H * 0.16);
          } else if (out.partBroken) {
            this.drawGbaBanner(ctx, W, H, `${hitLbl} DESTROYED!`, `-${out.dmg} DMG · PART BREAK`, '#fb7185', H * 0.16);
          } else {
            this.drawGbaBanner(ctx, W, H, `-${out.dmg} DMG${out.isCrit ? ' CRIT!' : ''}`, `${seq.target.name.toUpperCase()} // ${hitLbl}`, out.isCrit ? '#facc15' : accent, H * 0.16);
          }
        }

        const drainP = hitMoment ? Math.min(1, hitT * 1.65) : 0;
        this.drawPartArmorStrip(ctx, W, H, seq, drainP);
      }

      ctx.restore();
    }

  }

  global.XD_BATTLE = { XClashEngine, computeActiveSet };
})(window);
