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
              this.vfx.push({ kind: 'dust', x: f.x - dir * 18, y: f.y + 24, vx: -dir * (38 + Math.random() * 48), vy: -8 - Math.random() * 14, life: 0.34, maxLife: 0.34, r: 6 + Math.random() * 6 });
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

      const attackerSnapParts = {};
      ['optic', 'lArm', 'rArm', 'legs'].forEach((k) => {
        attackerSnapParts[k] = { hp: attacker.parts[k].hp, maxHp: attacker.parts[k].maxHp };
      });
      const explosionPuffs = [];
      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.4;
        const dist = 10 + Math.random() * 54;
        explosionPuffs.push({
          dx: Math.cos(ang) * dist,
          dy: Math.sin(ang) * dist,
          r: 14 + Math.random() * 20,
          delay: Math.random() * 0.14,
          tone: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fb923c' : '#64748b'
        });
      }

      this.gbaSeq = {
        attacker,
        target: displayTarget,
        attackerSnapParts,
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
        shards,
        explosionPuffs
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
      const isMelee = seq.weaponCat === 'melee';
      const isSelfSupport = seq.outcome.kind === 'support' && seq.attacker === seq.target;

      if (seq.phase === 'wipeIn') {
        if (seq.timer >= seq.dur) {
          seq.phase = 'attacker';
          seq.timer = 0;
          seq.dur = isMelee ? 0.48 : isSelfSupport ? 0.56 : 0.74;
        }
      } else if (seq.phase === 'attacker') {
        if (!seq.lockPlayed && seq.timer >= (isMelee ? 0.14 : 0.24)) {
          seq.lockPlayed = true;
          AUDIO.playSfx('lockon');
        }
        if (!seq.firePlayed && seq.timer >= (isMelee ? 0.26 : 0.42)) {
          seq.firePlayed = true;
          if (seq.weaponCat === 'laser') AUDIO.playSfx('laser');
          else if (seq.weaponCat === 'missile') AUDIO.playSfx('missile');
          else if (seq.weaponCat === 'ballistic') AUDIO.playSfx('ranged');
          else if (seq.weaponCat === 'support') AUDIO.playSfx('support');
          else AUDIO.playSfx('charge');
          this.camera.shake = seq.isUlt ? 12 : isMelee ? 5 : 8;
        }
        if (seq.timer >= seq.dur) {
          seq.phase = 'pan';
          seq.timer = 0;
          seq.dur = isSelfSupport ? 0.12 : isMelee ? 0.58 : 0.54;
        }
      } else if (seq.phase === 'pan') {
        if (seq.timer >= seq.dur) {
          seq.phase = 'defender';
          seq.timer = 0;
          seq.dur = seq.outcome.partBroken
            ? 1.48
            : (seq.outcome.kind === 'support' || seq.outcome.evaded ? 0.82 : 1.08);
        }
      } else if (seq.phase === 'defender') {
        if (!seq.impactApplied && seq.timer >= 0.20) {
          seq.impactApplied = true;
          if (isMelee) AUDIO.playSfx('melee');
          this.applyGbaOutcome(seq);
          if (seq.outcome.partBroken && !seq.breakPlayed) {
            seq.breakPlayed = true;
            this.camera.shake = 22;
            AUDIO.playSfx('explosion');
            AUDIO.playSfx('break');
            this.triggerCallout('PART BROKEN!', '#fb7185', 0.90);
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
              <img class="b-bust" src="assets/parts/${opticId}.webp?v=9" alt="" loading="eager">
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
            <img class="cmd-thumb" src="assets/parts/${pid}.webp?v=9" alt="">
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

      // 1. Bright Sunlit 45-Degree Half Top-Down GBA Tiled Stadium Court (Sketch 1)
      const cx = W * 0.5;
      const linePulse = 0.72 + 0.28 * Math.sin(this.time * 5.2);
      const courtTop = H * 0.13;
      const courtBot = H * 0.93;
      const courtH = courtBot - courtTop;

      // Upper stadium dark-navy rim / stands
      const topWallGrad = ctx.createLinearGradient(0, 0, 0, courtTop);
      topWallGrad.addColorStop(0, '#1e293b');
      topWallGrad.addColorStop(0.75, '#334155');
      topWallGrad.addColorStop(1, '#475569');
      ctx.fillStyle = topWallGrad;
      ctx.fillRect(0, 0, W, courtTop);

      // Stadium spectator bay trim panels along top wall
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, courtTop * 0.35);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.5;
      for (let bx = 0; bx <= W; bx += Math.max(64, W / 10)) {
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx, courtTop);
        ctx.stroke();
      }
      // Crisp top stadium bumper rail
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, courtTop - 5, W, 5);
      ctx.fillStyle = '#0b1224';
      ctx.fillRect(0, courtTop, W, 2);

      // Bright sunlit cool-grey tiled arena floor
      const floorGrad = ctx.createLinearGradient(0, courtTop, 0, courtBot);
      floorGrad.addColorStop(0, '#cbd5e1');
      floorGrad.addColorStop(0.45, '#e2e8f0');
      floorGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, courtTop, W, courtH);

      // Subtle sunlit center sheen
      const sunGrad = ctx.createRadialGradient(cx, courtTop + courtH * 0.42, 10, cx, courtTop + courtH * 0.42, W * 0.55);
      sunGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, courtTop, W, courtH);

      // Perspective 45-degree tiled grid lines
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
      ctx.lineWidth = 1.4;
      const rows = 8;
      for (let r = 1; r < rows; r++) {
        const frac = r / rows;
        const gy = courtTop + Math.pow(frac, 1.12) * courtH;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }
      const cols = 14;
      for (let c = 0; c <= cols; c++) {
        const tCol = (c / cols) - 0.5;
        const topX = cx + tCol * W * 0.92;
        const botX = cx + tCol * W * 1.16;
        ctx.beginPath();
        ctx.moveTo(topX, courtTop);
        ctx.lineTo(botX, courtBot);
        ctx.stroke();
      }
      ctx.restore();

      // Lower stadium curved rim wall
      const botWallGrad = ctx.createLinearGradient(0, courtBot, 0, H);
      botWallGrad.addColorStop(0, '#64748b');
      botWallGrad.addColorStop(0.28, '#334155');
      botWallGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = botWallGrad;
      ctx.fillRect(0, courtBot, W, H - courtBot);
      ctx.fillStyle = '#0b1224';
      ctx.fillRect(0, courtBot, W, 2.5);

      // 2. Glowing Cyan Left Court Box, Red Right Court Box, and Gold Center Action Line
      const padTop = courtTop + courtH * 0.10;
      const padBot = courtBot - courtH * 0.11;
      const leftTopX = W * 0.08;
      const leftBotX = W * 0.03;
      const rightTopX = W * 0.92;
      const rightBotX = W * 0.97;

      ctx.save();
      // Left (Player) glowing cyan perimeter
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 2, padTop);
      ctx.lineTo(leftTopX, padTop);
      ctx.lineTo(leftBotX, padBot);
      ctx.lineTo(cx - 2, padBot);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Right (Enemy) glowing red perimeter
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx + 2, padTop);
      ctx.lineTo(rightTopX, padTop);
      ctx.lineTo(rightBotX, padBot);
      ctx.lineTo(cx + 2, padBot);
      ctx.stroke();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#ffe4e6';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Subtle lane progress rails for each fighter
      const drawCleanLane = (f) => {
        const isPlayer = f.team === 'player';
        const railColor = isPlayer ? '#0284c7' : '#e11d48';
        const endX = isPlayer ? cx - 36 : cx + 36;
        const ry = f.homeY + 26;
        const isActive = f.phase === 'charging' || f.id === this.selectedTargetId;

        ctx.strokeStyle = isActive ? hexToRgba(railColor, 0.38) : 'rgba(51, 65, 85, 0.16)';
        ctx.lineWidth = isActive ? 4.5 : 2;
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

      // Vertical Glowing Gold CENTER ACTION LINE
      const goldGlow = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);
      goldGlow.addColorStop(0, 'rgba(250, 204, 21, 0)');
      goldGlow.addColorStop(0.5, 'rgba(250, 204, 21, ' + (0.62 * linePulse) + ')');
      goldGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = goldGlow;
      ctx.fillRect(cx - 12, courtTop, 24, courtH);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 2.4, courtTop, 4.8, courtH);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(cx - 1, courtTop, 2, courtH);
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

    // =========================================================================
    // v9 MODERN HD GBA BATTLE STADIUM & 4-PHASE PANNING CAMERA CUTOVER
    // Matches Sketch 2B + Jordi's exact spec:
    //   1) Start on Attacker's side (aim/fire ranged OR sprint forward melee)
    //   2) Smooth horizontal camera pan across wide sunlit GBA stadium
    //   3) Defender impact: glowing cyan crosshair, damage points, knockback,
    //      smooth HD/LA/RA/LG part-HP bar drop, and explosion -> bare exoskeleton!
    //   4) Clean cut back to the half top-down running field.
    // =========================================================================
    drawGbaStageBackground(ctx, W, H, worldW, camX, time) {
      const horizonY = H * 0.54;

      // 1. Bright blue GBA sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, '#0ea5e9');
      skyGrad.addColorStop(0.55, '#38bdf8');
      skyGrad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, horizonY);

      // Soft cel-shaded GBA clouds (subtle parallax)
      ctx.save();
      const cloudShift = -camX * 0.16;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      const clouds = [
        [0.10, 0.36, 56], [0.22, 0.31, 42], [0.38, 0.38, 64],
        [0.56, 0.33, 52], [0.74, 0.37, 60], [0.92, 0.32, 48],
        [1.12, 0.36, 58], [1.30, 0.33, 46]
      ];
      clouds.forEach(([fx, fy, r]) => {
        const cx = fx * W + cloudShift;
        const cy = fy * H;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.42, cy - r * 0.15, r * 0.46, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.85, cy + r * 0.04, r * 0.42, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.38, cy + r * 0.08, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // 2. Curved GBA Stadium Stands & Upper Rim (mid parallax)
      const standTop = H * 0.37;
      const standShift = -camX * 0.45;
      ctx.save();
      const standGrad = ctx.createLinearGradient(0, standTop, 0, horizonY);
      standGrad.addColorStop(0, '#cbd5e1');
      standGrad.addColorStop(0.22, '#94a3b8');
      standGrad.addColorStop(1, '#475569');
      ctx.fillStyle = standGrad;
      ctx.fillRect(0, standTop, W, horizonY - standTop);

      // Horizontal tiered seating lines
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.32)';
      ctx.lineWidth = 2;
      for (let tier = 1; tier <= 4; tier++) {
        const ty = standTop + ((horizonY - standTop) * tier) / 5;
        ctx.beginPath();
        ctx.moveTo(0, ty);
        ctx.lineTo(W, ty);
        ctx.stroke();
      }
      // Vertical stadium concrete pillars scrolling with parallax
      const pillarSpacing = 115;
      const startPillar = Math.floor(-standShift / pillarSpacing) - 1;
      for (let i = startPillar; i < startPillar + Math.ceil(W / pillarSpacing) + 3; i++) {
        const px = i * pillarSpacing + standShift;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(px - 5, standTop, 10, horizonY - standTop);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px - 5, standTop, 10, horizonY - standTop);
      }
      // Crisp top roof lip & stadium railing
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, standTop - 6, W, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, standTop + 2, W, 2.5);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, horizonY - 8, W, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, horizonY - 8, W, 2);
      ctx.fillRect(0, horizonY - 1, W, 2.5);
      ctx.restore();

      // 3. Sunlit Light-Grey Tiled GBA Stadium Floor (1:1 world scroll!)
      const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H);
      floorGrad.addColorStop(0, '#cbd5e1');
      floorGrad.addColorStop(0.35, '#e2e8f0');
      floorGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, horizonY, W, H - horizonY);

      // Perspective tiled floor lines scrolling cleanly with camX
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.34)';
      ctx.lineWidth = 1.6;
      const floorH = H - horizonY;
      for (let r = 1; r <= 5; r++) {
        const frac = r / 5;
        const gy = horizonY + Math.pow(frac, 1.38) * floorH;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }
      // World-anchored vertical perspective tile seams so camera pan is crystal-clear!
      const tileW = 110;
      const centerWorldX = worldW * 0.5;
      for (let wx = -tileW * 2; wx <= worldW + tileW * 2; wx += tileW) {
        const topX = wx - camX;
        const botX = topX + (wx - (camX + W * 0.5)) * 0.42;
        if (Math.max(topX, botX) < -80 || Math.min(topX, botX) > W + 80) continue;
        ctx.beginPath();
        ctx.moveTo(topX, horizonY);
        ctx.lineTo(botX, H);
        ctx.stroke();
      }
      // Subtle center stadium gold stripe on the floor
      const midTopX = centerWorldX - camX;
      const midBotX = midTopX + (centerWorldX - (camX + W * 0.5)) * 0.42;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(midTopX, horizonY);
      ctx.lineTo(midBotX, H);
      ctx.stroke();
      ctx.restore();
    }

    drawGbaArmorPanel(ctx, x, y, panelW, fighter, snapParts, hitSlot, drainP, isHitSide, nameTag) {
      const slots = [
        { k: 'optic', lbl: 'HD' },
        { k: 'lArm', lbl: 'LA' },
        { k: 'rArm', lbl: 'RA' },
        { k: 'legs', lbl: 'LG' }
      ];
      const rowH = 15;
      const pad = 10;
      const panelH = pad * 2 + 16 + slots.length * rowH;

      ctx.save();
      // Classic GBA dark-navy double-bordered HUD panel (Sketch 2B)
      ctx.fillStyle = 'rgba(9, 22, 46, 0.94)';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(x, y, panelW, panelH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#0b1224';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x + 2.5, y + 2.5, panelW - 5, panelH - 5, 6);
      ctx.stroke();

      // Unit name header
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = fighter.team === 'player' ? '#38bdf8' : '#fb7185';
      ctx.fillText((nameTag || fighter.name).toUpperCase(), x + pad, y + pad + 8);

      // 4 part bars: HD / LA / RA / LG
      slots.forEach((s, i) => {
        const ry = y + pad + 18 + i * rowH;
        const snap = (snapParts && snapParts[s.k]) || { hp: fighter.parts[s.k].hp, maxHp: fighter.parts[s.k].maxHp };
        const finalHp = fighter.parts[s.k].hp;
        const isHitBar = isHitSide && hitSlot === s.k;
        const dispHp = isHitBar
          ? Math.max(0, Math.round(snap.hp + (finalHp - snap.hp) * drainP))
          : (isHitSide ? finalHp : snap.hp);
        const maxHp = Math.max(1, snap.maxHp);
        const pct = Math.max(0, Math.min(1, dispHp / maxHp));
        const prePct = Math.max(0, Math.min(1, snap.hp / maxHp));
        const broken = dispHp <= 0;

        ctx.font = '900 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = broken ? '#fb7185' : isHitBar ? '#fde047' : '#ffffff';
        ctx.fillText(s.lbl, x + pad, ry + 8);

        const bx = x + pad + 24;
        const bw = panelW - pad * 2 - 24;
        const bh = 9;

        // Track
        ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
        ctx.fillRect(bx, ry, bw, bh);
        ctx.strokeStyle = isHitBar ? '#facc15' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = isHitBar ? 1.5 : 1;
        ctx.strokeRect(bx, ry, bw, bh);

        // Classic GBA yellow/white drain trail when dropping HP!
        if (isHitBar && prePct > pct) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(bx + 1, ry + 1, (bw - 2) * prePct, bh - 2);
        }

        // Fill color: green/cyan/amber/red like Sketch 2B
        let fillCol = '#22c55e';
        if (broken) fillCol = '#ef4444';
        else if (s.k === 'rArm' || s.k === 'legs') fillCol = pct > 0.35 ? '#0ea5e9' : '#f59e0b';
        else if (pct <= 0.3) fillCol = '#ef4444';
        else if (pct <= 0.6) fillCol = '#f59e0b';
        else fillCol = '#65a30d';

        ctx.fillStyle = fillCol;
        ctx.fillRect(bx + 1, ry + 1, Math.max(0, (bw - 2) * pct), bh - 2);
      });

      ctx.restore();
    }

    drawGbaDialogueBox(ctx, W, H, lineText, accent) {
      const margin = Math.max(12, W * 0.025);
      const boxH = Math.max(54, Math.min(72, H * 0.145));
      const boxW = W - margin * 2;
      const bx = margin;
      const by = H - boxH - 10;

      ctx.save();
      ctx.fillStyle = 'rgba(7, 20, 46, 0.96)';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 9);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx + 4, by + 4, boxW - 8, boxH - 8, 6);
      ctx.stroke();

      ctx.font = '900 ' + Math.round(Math.max(14, Math.min(22, W * 0.022))) + 'px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accent || '#ffffff';
      ctx.fillText(lineText, bx + 20, by + boxH * 0.52);
      ctx.restore();
    }

    drawGbaCrosshair(ctx, x, y, t, color) {
      ctx.save();
      ctx.translate(x, y);
      const pulse = 1 + Math.sin(t * 28) * 0.08;
      const r = 30 * pulse;
      ctx.strokeStyle = color || '#38bdf8';
      ctx.lineWidth = 4;
      ctx.shadowColor = color || '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Cross ticks extending out (matching Sketch 2B glowing cyan reticle)
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
        ctx.lineTo(Math.cos(a) * (r + 18), Math.sin(a) * (r + 18));
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawGbaSequence(ctx, W, H) {
      const seq = this.gbaSeq;
      if (!seq) return;
      const t = Math.max(0, Math.min(1, seq.timer / Math.max(0.01, seq.dur)));
      const dir = seq.attacker.team === 'player' ? 1 : -1;
      const accent = seq.color;
      const out = seq.outcome;
      const isMelee = seq.weaponCat === 'melee';
      const isSupport = out.kind === 'support';
      const isSelfSupport = isSupport && seq.attacker === seq.target;

      // ==================== WIPE IN / WIPE OUT (Crisp GBA Diagonal Cutover) ====================
      if (seq.phase === 'wipeIn' || seq.phase === 'wipeOut') {
        const p = seq.phase === 'wipeIn' ? t : 1 - t;
        ctx.save();
        ctx.fillStyle = '#07142e';
        const bandW = W * 1.38 * p;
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

      // Wide GBA Stadium World Coordinates
      const worldW = W * 2.2;
      const maxCamX = worldW - W;
      const stageY = H * 0.60;
      const unitScale = Math.max(1.22, Math.min(2.05, Math.min(W / 440, H / 260)));

      // Player side is ALWAYS on the left, Enemy side ALWAYS on the right (Sketch 2B!)
      const leftUnitX = W * 0.42;
      const rightUnitX = worldW - W * 0.42;
      const atkStartWorldX = seq.attacker.team === 'player' ? leftUnitX : rightUnitX;
      const defWorldX = seq.target.team === 'player' ? leftUnitX : rightUnitX;
      const startCamX = seq.attacker.team === 'player' ? 0 : maxCamX;
      const endCamX = seq.target.team === 'player' ? 0 : maxCamX;

      // Compute smooth horizontal camera pan across phases
      let camX = startCamX;
      if (seq.phase === 'attacker') {
        camX = startCamX;
      } else if (seq.phase === 'pan') {
        const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        camX = startCamX + (endCamX - startCamX) * ease;
      } else if (seq.phase === 'defender') {
        camX = endCamX;
      }

      // 1. Draw Bright Sunlit GBA Stadium Stage scrolling with camX
      this.drawGbaStageBackground(ctx, W, H, worldW, camX, this.time);

      // Compute Attacker world position & pose
      const meleeEngageX = defWorldX - dir * (118 * (unitScale / 1.6));
      let atkWorldX = atkStartWorldX;
      let atkAnimState = 'idle';
      let atkAimP = 0;
      let atkFireP = 0;

      if (seq.phase === 'attacker') {
        if (isMelee) {
          if (t < 0.36) {
            atkAnimState = 'aim';
            atkAimP = t / 0.36;
          } else {
            const sp = (t - 0.36) / 0.64;
            atkAnimState = 'charge';
            atkWorldX = atkStartWorldX + dir * (W * 0.24 * sp);
          }
        } else if (isSupport) {
          atkAnimState = 'aim';
          atkAimP = Math.min(1, t * 1.4);
        } else {
          if (t < 0.54) {
            atkAnimState = 'aim';
            atkAimP = Math.min(1, t / 0.54);
          } else {
            atkAnimState = 'fire';
            atkFireP = (t - 0.54) / 0.46;
          }
        }
      } else if (seq.phase === 'pan') {
        if (isMelee) {
          const runStart = atkStartWorldX + dir * (W * 0.24);
          atkWorldX = runStart + (meleeEngageX - runStart) * t;
          atkAnimState = 'charge';
        } else {
          atkWorldX = atkStartWorldX;
          atkAnimState = 'fire';
          atkFireP = 1;
        }
      } else if (seq.phase === 'defender') {
        if (isMelee) {
          atkWorldX = meleeEngageX;
          atkAnimState = t < 0.16 ? 'aim' : 'melee';
          atkAimP = Math.min(1, t / 0.16);
          atkFireP = Math.max(0, Math.min(1, (t - 0.14) / 0.42));
        } else {
          atkWorldX = atkStartWorldX;
          atkAnimState = 'idle';
        }
      }

      // Compute Defender pose, broken parts (pre-impact vs post-impact!), and hit-part target offset
      const impactMoment = seq.phase === 'defender' && seq.timer >= 0.20;
      const hitT = impactMoment ? Math.min(1, (seq.timer - 0.20) / Math.max(0.01, seq.dur - 0.20)) : 0;

      const defBroken = {
        optic: (out.snapParts.optic && out.snapParts.optic.hp <= 0) || (impactMoment && seq.target.parts.optic.hp <= 0),
        lArm: (out.snapParts.lArm && out.snapParts.lArm.hp <= 0) || (impactMoment && seq.target.parts.lArm.hp <= 0),
        rArm: (out.snapParts.rArm && out.snapParts.rArm.hp <= 0) || (impactMoment && seq.target.parts.rArm.hp <= 0),
        legs: (out.snapParts.legs && out.snapParts.legs.hp <= 0) || (impactMoment && seq.target.parts.legs.hp <= 0)
      };
      const atkBroken = {
        optic: seq.attacker.parts.optic.hp <= 0,
        lArm: seq.attacker.parts.lArm.hp <= 0,
        rArm: seq.attacker.parts.rArm.hp <= 0,
        legs: seq.attacker.parts.legs.hp <= 0
      };

      let defShiftX = 0;
      let defShiftY = 0;
      let defFlinch = 0;
      let defHitFlash = 0;
      if (impactMoment) {
        if (out.evaded) {
          // Crisp GBA evade hop!
          defShiftX = dir * Math.sin(Math.min(1, hitT * 2.2) * Math.PI) * 52;
          defShiftY = -Math.sin(Math.min(1, hitT * 2.2) * Math.PI) * 28;
        } else if (out.kind === 'damage') {
          const knock = Math.exp(-hitT * 5.2);
          defShiftX = dir * 24 * knock + (hitT < 0.14 ? (Math.random() - 0.5) * 14 : 0);
          defFlinch = Math.max(0, 1 - hitT * 2.1);
          defHitFlash = hitT < 0.24 ? (1 - hitT / 0.24) : 0;
        }
      }

      const defScreenX = defWorldX - camX + defShiftX;
      const defScreenY = stageY + defShiftY;
      const atkScreenX = atkWorldX - camX;
      const atkScreenY = stageY;

      // Hit-part local offsets on the defender for crosshair + explosion
      const defFacing = seq.target.team === 'player' ? 1 : -1;
      const partOffsets = {
        optic: { dx: 0, dy: -40 * unitScale },
        lArm: { dx: defFacing * 24 * unitScale, dy: -12 * unitScale },
        rArm: { dx: -defFacing * 24 * unitScale, dy: -8 * unitScale },
        legs: { dx: 0, dy: 28 * unitScale }
      };
      const hitOff = partOffsets[out.hitSlot] || partOffsets.optic;
      const targetPartX = defScreenX + hitOff.dx;
      const targetPartY = defScreenY + hitOff.dy;

      // Speedlines when sprinting in melee or firing ultimate
      if ((isMelee && (seq.phase === 'pan' || (seq.phase === 'attacker' && t > 0.36))) || (seq.isUlt && seq.phase === 'attacker' && t > 0.45)) {
        this.drawSpeedlines(ctx, W, H, accent, dir, this.time, 22);
      }

      // 2. Draw Defender (if visible in current viewport)
      if (!isSelfSupport && defScreenX > -180 && defScreenX < W + 180) {
        drawDroid(ctx, defScreenX, defScreenY, unitScale, seq.target.partIds, {
          memoryId: seq.target.memoryId,
          facing: defFacing,
          team: seq.target.team,
          time: this.time,
          animState: impactMoment && out.kind === 'damage' && !out.evaded ? (seq.target.ko ? 'ko' : 'hit') : 'idle',
          flinch: defFlinch,
          hitFlash: defHitFlash,
          broken: defBroken,
          brokenParts: defBroken,
          ko: impactMoment && seq.target.ko,
          shield: seq.target.shield
        });
      }

      // 3. Draw Attacker (if visible in current viewport)
      if (atkScreenX > -180 && atkScreenX < W + 180) {
        // Sprinting dust puffs behind melee charger!
        if (isMelee && atkAnimState === 'charge') {
          ctx.save();
          for (let d = 0; d < 4; d++) {
            const dp = ((this.time * 4.5 + d * 0.25) % 1);
            ctx.fillStyle = 'rgba(241, 245, 249, ' + (0.78 * (1 - dp)) + ')';
            ctx.beginPath();
            ctx.arc(atkScreenX - dir * (28 + dp * 68), atkScreenY + 42 * unitScale * 0.65 - dp * 14, 10 + dp * 14, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        drawDroid(ctx, atkScreenX, atkScreenY, unitScale, seq.attacker.partIds, {
          memoryId: seq.attacker.memoryId,
          facing: dir,
          team: seq.attacker.team,
          time: this.time,
          animState: atkAnimState,
          aimSlot: seq.slot,
          aimProgress: atkAimP,
          fireProgress: atkFireP,
          aimAngle: -0.10,
          broken: atkBroken,
          brokenParts: atkBroken,
          shield: seq.attacker.shield,
          overdriveReady: seq.isUlt
        });

        // Crisp GBA muzzle blast star right when ranged fires (matching Sketch 2B!)
        if (!isMelee && !isSupport && seq.phase === 'attacker' && t >= 0.54) {
          const fp = (t - 0.54) / 0.46;
          const mx = atkScreenX + dir * (62 * unitScale);
          const my = atkScreenY - 12 * unitScale;
          ctx.save();
          ctx.translate(mx, my);
          ctx.scale(dir, 1);
          const starScale = Math.max(0.2, 1 - fp * 0.55);
          ctx.fillStyle = '#fef08a';
          ctx.strokeStyle = '#ea580c';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-8, 0);
          ctx.lineTo(14 * starScale, -26 * starScale);
          ctx.lineTo(22 * starScale, -8 * starScale);
          ctx.lineTo(96 * starScale, 0);
          ctx.lineTo(22 * starScale, 8 * starScale);
          ctx.lineTo(14 * starScale, 26 * starScale);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(10 * starScale, 0, 11 * starScale, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 4. Flying Ranged Projectile / Energy Beam / Missiles tracked across the Stadium!
      if (!isMelee && !isSupport) {
        const muzzleWorldX = atkStartWorldX + dir * (64 * unitScale);
        const targetWorldX = defWorldX + hitOff.dx;
        let projProgress = -1;
        if (seq.phase === 'attacker' && t >= 0.54) {
          projProgress = ((t - 0.54) / 0.46) * 0.16;
        } else if (seq.phase === 'pan') {
          projProgress = 0.16 + t * 0.68;
        } else if (seq.phase === 'defender' && seq.timer < 0.22) {
          projProgress = 0.84 + (seq.timer / 0.22) * 0.16;
        }

        if (projProgress >= 0) {
          const px = muzzleWorldX + (targetWorldX - muzzleWorldX) * projProgress - camX;
          const py = stageY - 12 * unitScale + (hitOff.dy + 12 * unitScale) * Math.max(0, (projProgress - 0.5) * 2);
          ctx.save();
          if (seq.weaponCat === 'laser' || seq.isUlt) {
            const beamLen = seq.isUlt ? 240 : 170;
            const bGrad = ctx.createLinearGradient(px - dir * beamLen, py, px + dir * 24, py);
            bGrad.addColorStop(0, 'rgba(255,255,255,0)');
            bGrad.addColorStop(0.55, accent);
            bGrad.addColorStop(1, '#ffffff');
            ctx.strokeStyle = bGrad;
            ctx.lineWidth = seq.isUlt ? 26 : 16;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px - dir * beamLen, py);
            ctx.lineTo(px + dir * 18, py);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = seq.isUlt ? 10 : 6;
            ctx.stroke();
          } else if (seq.weaponCat === 'missile') {
            [-24, 0, 24].forEach((offY, mi) => {
              const my = py + offY + Math.sin(projProgress * 14 + mi * 2) * 8;
              const mx = px - dir * mi * 22;
              ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.moveTo(mx - dir * 56, my);
              ctx.lineTo(mx, my);
              ctx.stroke();
              ctx.fillStyle = '#fb923c';
              ctx.strokeStyle = '#0b1224';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.roundRect(mx - 14, my - 6, 28, 12, 5);
              ctx.fill();
              ctx.stroke();
            });
          } else {
            // Crisp GBA solar/plasma energy shot (Sketch 2B!)
            ctx.fillStyle = '#f97316';
            ctx.strokeStyle = '#0b1224';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(px + dir * 32, py);
            ctx.lineTo(px - dir * 48, py - 11);
            ctx.lineTo(px - dir * 36, py);
            ctx.lineTo(px - dir * 48, py + 11);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.ellipse(px + dir * 4, py, 20, 6, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 5. Glowing Cyan GBA Targeting Crosshair on Target Part right before & at impact!
      if (seq.phase === 'defender' && !isSupport && seq.timer < 0.34) {
        this.drawGbaCrosshair(ctx, targetPartX, targetPartY, this.time, '#38bdf8');
      }

      // 6. Impact VFX: Hit Flash, Sparks, Melee Slash, Damage Points, and Part-Break Explosion!
      if (impactMoment) {
        if (isSupport) {
          const sx = isSelfSupport ? atkScreenX : defScreenX;
          ctx.save();
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 5;
          ctx.globalAlpha = Math.max(0, 1 - hitT);
          ctx.beginPath();
          ctx.ellipse(sx, stageY + 12, 48 + hitT * 70, 18 + hitT * 24, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (!out.evaded) {
          // Brief white/red GBA hit-flash
          if (hitT < 0.16) {
            ctx.fillStyle = out.partBroken ? 'rgba(254, 202, 202, 0.48)' : 'rgba(255, 255, 255, 0.36)';
            ctx.fillRect(0, 0, W, H);
          }
          // Crisp melee slash arc across defender
          if (isMelee && hitT < 0.38) {
            ctx.save();
            ctx.globalAlpha = 1 - hitT / 0.38;
            ctx.strokeStyle = accent;
            ctx.lineWidth = 14;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(targetPartX - dir * 56, targetPartY - 52);
            ctx.quadraticCurveTo(targetPartX + dir * 18, targetPartY, targetPartX + dir * 64, targetPartY + 54);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.restore();
          }
          // Impact spark burst
          if (hitT < 0.45) {
            const sp = hitT / 0.45;
            ctx.save();
            ctx.globalAlpha = 1 - sp;
            for (let i = 0; i < 10; i++) {
              const ang = (i * Math.PI * 2) / 10 + 0.3;
              const r1 = 10 + sp * 36;
              const r2 = 28 + sp * 78;
              ctx.strokeStyle = i % 2 === 0 ? '#fef08a' : '#ffffff';
              ctx.lineWidth = 3.2;
              ctx.beginPath();
              ctx.moveTo(targetPartX + Math.cos(ang) * r1, targetPartY + Math.sin(ang) * r1);
              ctx.lineTo(targetPartX + Math.cos(ang) * r2, targetPartY + Math.sin(ang) * r2);
              ctx.stroke();
            }
            ctx.restore();
          }

          // PART DESTRUCTION: Multi-puff GBA Explosion + Smoke + Flying Armor Shards centered on destroyed part!
          if (out.partBroken) {
            ctx.save();
            (seq.explosionPuffs || []).forEach((pf) => {
              const pt = Math.max(0, Math.min(1, (hitT - pf.delay) / 0.72));
              if (pt <= 0 || pt >= 1) return;
              ctx.globalAlpha = (1 - pt) * 0.92;
              ctx.fillStyle = pt < 0.4 ? pf.tone : '#475569';
              ctx.strokeStyle = '#0b1224';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(targetPartX + pf.dx * pt, targetPartY + pf.dy * pt - pt * 18, pf.r * (0.6 + pt * 0.95), 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            });
            seq.shards.forEach((sh) => {
              const sx = targetPartX + sh.vx * hitT * 0.72;
              const sy = targetPartY + sh.vy * hitT * 0.72 + 240 * hitT * hitT;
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
        }

        // Bold floating GBA Damage Points / MISS / SHIELD popup!
        const popY = targetPartY - 46 - Math.min(34, hitT * 52);
        let popTxt = '';
        let popCol = '#ffffff';
        if (isSupport) {
          popTxt = out.effect === 'shield' ? '+' + out.amt + ' SHIELD' : out.effect === 'heal' ? '+' + out.amt + ' HP' : seq.moveName.toUpperCase();
          popCol = '#4ade80';
        } else if (out.evaded) {
          popTxt = 'MISS!';
          popCol = '#e2e8f0';
        } else if (out.shieldAbsorbed > 0 && out.dmg <= 0) {
          popTxt = 'GUARD!';
          popCol = '#38bdf8';
        } else {
          popTxt = (out.isCrit ? 'CRIT! ' : '') + '-' + out.dmg;
          popCol = out.partBroken ? '#fb7185' : out.isCrit ? '#fde047' : '#ffffff';
        }
        ctx.save();
        ctx.font = '900 ' + Math.round(Math.max(24, Math.min(38, W * 0.036))) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#0b1224';
        ctx.strokeText(popTxt, defScreenX, popY);
        ctx.fillStyle = popCol;
        ctx.fillText(popTxt, defScreenX, popY);
        ctx.restore();
      }

      // 7. Top-Left (Player) & Top-Right (Enemy) Classic GBA HD/LA/RA/LG Armor Panels (Sketch 2B!)
      const drainP = impactMoment ? Math.min(1, hitT * 1.85) : 0;
      const panelW = Math.max(150, Math.min(230, W * 0.25));
      const playerUnit = seq.attacker.team === 'player' ? seq.attacker : seq.target;
      const enemyUnit = seq.attacker.team === 'enemy' ? seq.attacker : seq.target;
      const playerSnap = seq.attacker.team === 'player' ? seq.attackerSnapParts : out.snapParts;
      const enemySnap = seq.attacker.team === 'enemy' ? seq.attackerSnapParts : out.snapParts;
      const playerIsDef = !isSupport && seq.target.team === 'player';
      const enemyIsDef = !isSupport && seq.target.team === 'enemy';

      if (playerUnit) {
        this.drawGbaArmorPanel(ctx, 14, 12, panelW, playerUnit, playerSnap, out.hitSlot, drainP, playerIsDef && impactMoment, playerUnit.name);
      }
      if (enemyUnit && enemyUnit !== playerUnit) {
        this.drawGbaArmorPanel(ctx, W - panelW - 14, 12, panelW, enemyUnit, enemySnap, out.hitSlot, drainP, enemyIsDef && impactMoment, enemyUnit.name);
      }

      // 8. Classic Dark-Navy GBA Battle Dialogue Box along the Bottom (Sketch 2B!)
      const slotName = out.hitSlot === 'optic' ? 'HEAD' : out.hitSlot === 'lArm' ? 'L-ARM' : out.hitSlot === 'rArm' ? 'R-ARM' : 'LEGS';
      const tgtUpper = seq.target.name.toUpperCase();
      const atkUpper = seq.attacker.name.toUpperCase();
      const mvUpper = seq.moveName.toUpperCase();
      let boxText = '';
      let boxAccent = '#ffffff';
      if (impactMoment && out.partBroken) {
        boxText = seq.target.ko
          ? tgtUpper + "'s " + slotName + ' DESTROYED! UNIT KO!'
          : tgtUpper + "'s " + slotName + ' DESTROYED!';
        boxAccent = '#fda4af';
      } else if (impactMoment && out.evaded) {
        boxText = tgtUpper + ' dodged ' + mvUpper + '!';
        boxAccent = '#e2e8f0';
      } else if (impactMoment && isSupport) {
        boxText = atkUpper + ' activates ' + mvUpper + '!';
        boxAccent = '#86efac';
      } else if (impactMoment) {
        boxText = tgtUpper + "'s " + slotName + ' takes ' + out.dmg + ' DMG!' + (out.isCrit ? ' CRITICAL!' : '');
        boxAccent = out.isCrit ? '#fde047' : '#ffffff';
      } else {
        const verb = isMelee ? 'charges with' : isSupport ? 'activates' : 'fires';
        boxText = atkUpper + ' ' + verb + ' ' + mvUpper + '!';
        boxAccent = '#ffffff';
      }
      this.drawGbaDialogueBox(ctx, W, H, boxText, boxAccent);

      ctx.restore();
    }

  }

  global.XD_BATTLE = { XClashEngine, computeActiveSet };
})(window);
