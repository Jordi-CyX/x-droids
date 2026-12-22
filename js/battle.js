// X Droids Alpha 1.1 — Authentic Locked-In 32-Bit GBA Battle Engine
// Strict choreography:
// 1. 3-lane sunlit meadow running field (zero charge bars, zero bottom HUD while running)
// 2. Midbar freeze + blue 4-corner target reticle + compact part picker + single warm-yellow callout bar
// 3. Fast black horizontal letterbox slit wipe -> 100% UI-free meadow cutover stage
// 4. Multi-pose PNG attacker animation -> wide empty-meadow camera pan -> simultaneous impact pop:
//    - CRITICAL HIT! / DIRECT HIT! / EVADE callout + limb-anchored damage number
//    - 4 boxless floating metallic-capped green tube HP bars with cyan part silhouettes & XX/XX digits
//    - Uninterrupted part-break (red flash + comic explosion + smoke ring + instant exo inner frame PNG swap!)
// 5. Fast slit wipe back to running field cooldown walk!

import { getCompositeDroidCanvas } from "./assets.js";
import { ARCHETYPES, getPartStats } from "./data.js";

function makeCombatant(def, side, lane, idx) {
  const parts = { ...def.parts };
  const scale = def.scale || 1.0;
  const hd = getPartStats(parts.hd, "hd");
  const la = getPartStats(parts.la, "la");
  const ra = getPartStats(parts.ra, "ra");
  const lg = getPartStats(parts.lg, "lg");

  return {
    id: `${side}-${idx}`,
    name: def.name || ARCHETYPES[parts.hd]?.name || "X Droid",
    side, // "player" | "enemy"
    lane, // 0, 1, 2
    parts,
    hp: {
      hd: Math.round(hd.hp * scale),
      ra: Math.round(ra.hp * scale),
      la: Math.round(la.hp * scale),
      lg: Math.round(lg.hp * scale),
    },
    maxHp: {
      hd: Math.round(hd.hp * scale),
      ra: Math.round(ra.hp * scale),
      la: Math.round(la.hp * scale),
      lg: Math.round(lg.hp * scale),
    },
    broken: { hd: false, ra: false, la: false, lg: false },
    ko: false,
    // Field progress: 0 = home line, 1 = center barrier
    progress: 0.08 + idx * 0.08,
    state: "advance", // "advance" | "cooldown"
    speed: lg.speed * (side === "player" ? 0.24 : 0.22),
    stepPhase: idx * 1.4,
    isPlayerControlled: side === "player" && idx === 0,
  };
}

export class BattleEngine {
  constructor(assets, config, callbacks) {
    this.assets = assets;
    this.config = config;
    this.cb = callbacks;

    this.playerPortrait = config.playerPortrait || "cap";
    this.enemyPortrait = config.enemyPortrait || "spiky";
    this.enemyTamerName = config.enemyTamerName || "Rival Kai";

    const lanesForCount = (n) => (n === 1 ? [1] : n === 2 ? [0, 2] : [0, 1, 2]);
    const pLanes = lanesForCount(config.playerTeam.length);
    const eLanes = lanesForCount(config.enemyTeam.length);

    this.droids = [
      ...config.playerTeam.map((d, i) => makeCombatant(d, "player", pLanes[i], i)),
      ...config.enemyTeam.map((d, i) => makeCombatant(d, "enemy", eLanes[i], i)),
    ];

    this.elapsed = 0;
    this.phase = "field"; // "field" | "choose" | "callout" | "wipe_in" | "attack_anim" | "pan" | "impact" | "wipe_out" | "ended"
    this.phaseTime = 0;
    this.activeAttacker = null;
    this.selectedTargetId = null;
    this.pendingAction = null;
    this.impactResult = null;
    this.partBreakTriggered = false;
    this.startBannerTime = 0.85; // Crisp "CROSSBATTLE START!" flash
  }

  getLiving(side) {
    return this.droids.filter((d) => d.side === side && !d.ko);
  }

  getDroidById(id) {
    return this.droids.find((d) => d.id === id);
  }

  update(dt) {
    this.phaseTime += dt;

    if (this.phase === "field") {
      this.elapsed += dt;
      if (this.startBannerTime > 0) this.startBannerTime = Math.max(0, this.startBannerTime - dt);
      for (const d of this.droids) {
        if (d.ko) continue;
        const legMult = d.broken.lg ? 0.58 : 1.0;
        d.stepPhase += dt * 10 * legMult;
        if (d.state === "advance") {
          d.progress += d.speed * legMult * dt;
          if (d.progress >= 1.0) {
            d.progress = 1.0;
            this.onReachBarrier(d);
            return;
          }
        } else {
          d.progress -= d.speed * 1.18 * legMult * dt;
          if (d.progress <= 0.04) {
            d.progress = 0.04;
            d.state = "advance";
          }
        }
      }
      return;
    }

    if (this.phase === "choose") {
      // Waiting for player to pick part (1/2/3 or click)
      return;
    }

    if (this.phase === "callout") {
      if (this.phaseTime >= 0.36) {
        this.phase = "wipe_in";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "wipe_in") {
      if (this.phaseTime >= 0.11) {
        this.phase = "attack_anim";
        this.phaseTime = 0;
        const st = this.pendingAction.partStats.style;
        this.cb.onSfx?.(st === "slash" || st === "bash" ? "slash" : st === "repair" ? "heal" : "whoosh");
      }
      return;
    }

    if (this.phase === "attack_anim") {
      if (this.phaseTime >= 0.48) {
        this.phase = "pan";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "pan") {
      if (this.phaseTime >= 0.30) {
        this.applyImpact();
        this.phase = "impact";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "impact") {
      const dur = this.impactResult?.coreOverload ? 1.75 : 1.15;
      if (this.phaseTime >= dur) {
        this.phase = "wipe_out";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "wipe_out") {
      if (this.phaseTime >= 0.11) {
        this.finishTurn();
      }
      return;
    }
  }

  onReachBarrier(droid) {
    this.activeAttacker = droid;
    const foes = this.getLiving(droid.side === "player" ? "enemy" : "player");
    if (foes.length === 0) return;

    if (droid.isPlayerControlled) {
      this.selectedTargetId = foes[0].id;
      this.phase = "choose";
      this.phaseTime = 0;
      this.cb.onSfx?.("reticle");
      this.cb.onShowCommand?.(droid, foes, this.selectedTargetId);
    } else {
      // AI ally or enemy picks a living part and target
      const usable = ["la", "ra", "hd"].filter((s) => !droid.broken[s]);
      const slot = usable.length ? usable[Math.floor(Math.random() * usable.length)] : "hd";
      const stats = getPartStats(droid.parts[slot], slot);
      let target = foes[Math.floor(Math.random() * foes.length)];
      if (stats.type === "Repair") {
        const allies = this.getLiving(droid.side);
        target = allies.sort((a, b) => (a.hp.hd / a.maxHp.hd) - (b.hp.hd / b.maxHp.hd))[0] || droid;
      }
      this.commitAction(droid, slot, target);
    }
  }

  selectPlayerCommand(slot) {
    if (this.phase !== "choose" || !this.activeAttacker) return;
    if (this.activeAttacker.broken[slot]) return;
    const stats = getPartStats(this.activeAttacker.parts[slot], slot);
    let target = this.getDroidById(this.selectedTargetId);
    if (stats.type === "Repair") {
      target = this.activeAttacker;
    } else if (!target || target.ko) {
      target = this.getLiving("enemy")[0];
    }
    if (!target) return;
    this.cb.onSfx?.("reticle");
    this.cb.onHideCommand?.();
    this.commitAction(this.activeAttacker, slot, target);
  }

  cycleTarget(dir = 1) {
    if (this.phase !== "choose") return;
    const foes = this.getLiving("enemy");
    if (foes.length <= 1) return;
    const idx = Math.max(0, foes.findIndex((f) => f.id === this.selectedTargetId));
    this.selectedTargetId = foes[(idx + dir + foes.length) % foes.length].id;
    this.cb.onSfx?.("reticle");
    this.cb.onTargetChanged?.(this.selectedTargetId);
  }

  commitAction(attacker, slot, target) {
    const partStats = getPartStats(attacker.parts[slot], slot);
    this.pendingAction = { attacker, slot, target, partStats };
    this.phase = "callout";
    this.phaseTime = 0;
  }

  applyImpact() {
    const { attacker, target, partStats } = this.pendingAction;
    this.partBreakTriggered = false;

    if (partStats.type === "Repair") {
      const heal = Math.round(partStats.power * 0.9);
      const slots = ["hd", "la", "ra", "lg"].filter((s) => !target.broken[s]);
      const chosen = slots[0] || "hd";
      target.hp[chosen] = Math.min(target.maxHp[chosen], target.hp[chosen] + heal);
      this.impactResult = {
        callout: "NANO REPAIR!",
        calloutColor: "#34d399",
        damage: `+${heal}`,
        dmgColor: "#4ade80",
        hitSlot: chosen,
        brokeLimb: false,
        evaded: false,
        isRepair: true,
      };
      this.cb.onSfx?.("heal");
      return;
    }

    // Pick struck limb (prefer intact arms/legs first, then head; weighted so part-breaks happen satisfyingly!)
    const intactLimbs = ["la", "ra", "lg"].filter((s) => !target.broken[s]);
    let hitSlot = "hd";
    if (intactLimbs.length > 0 && Math.random() < 0.72) {
      hitSlot = intactLimbs[Math.floor(Math.random() * intactLimbs.length)];
    }

    const legStats = getPartStats(target.parts.lg, "lg");
    const evadeChance = target.broken.lg ? 0.04 : (legStats.evade || 14) / 140;
    const evaded = Math.random() < evadeChance * 0.65;

    if (evaded) {
      this.impactResult = {
        callout: "EVADE!",
        calloutColor: "#38bdf8",
        damage: "MISS",
        dmgColor: "#93c5fd",
        hitSlot,
        brokeLimb: false,
        evaded: true,
        isRepair: false,
      };
      this.cb.onSfx?.("miss");
      return;
    }

    const isCrit = Math.random() < 0.34;
    const isDefend = !isCrit && Math.random() < 0.20;
    let dmg = Math.round(partStats.power * (isCrit ? 1.55 : isDefend ? 0.68 : 1.08) + (Math.random() * 5 - 2));
    dmg = Math.max(10, dmg);

    const prevHpMap = { ...target.hp };
    const prevHp = target.hp[hitSlot];
    target.hp[hitSlot] = Math.max(0, prevHp - dmg);
    const brokeLimb = prevHp > 0 && target.hp[hitSlot] === 0;
    let coreOverload = false;
    if (brokeLimb) {
      target.broken[hitSlot] = true;
      this.partBreakTriggered = true;
      if (hitSlot === "hd") {
        // CORE OVERLOAD! Chain-reaction KO drains all remaining parts to 0!
        coreOverload = true;
        target.ko = true;
        for (const s of ["hd", "ra", "la", "lg"]) {
          target.hp[s] = 0;
          target.broken[s] = true;
        }
      }
    }

    const callout = coreOverload
      ? "CORE OVERLOAD!"
      : isCrit
      ? "CRITICAL HIT!"
      : isDefend
      ? (hitSlot === "la" ? "LEFT DEFENSE" : "GUARDED!")
      : "DIRECT HIT!";

    this.impactResult = {
      callout,
      calloutColor: coreOverload ? "#facc15" : isCrit ? "#facc15" : isDefend ? "#93c5fd" : "#fb923c",
      damage: `-${dmg}`,
      dmgColor: coreOverload ? "#fb923c" : isCrit ? "#f472b6" : "#fde047",
      hitSlot,
      brokeLimb,
      coreOverload,
      prevHpMap,
      evaded: false,
      isRepair: false,
    };

    if (coreOverload) {
      this.cb.onSfx?.("coreOverload");
      this.cb.onHpDrain?.(760);
    } else {
      this.cb.onSfx?.(brokeLimb ? "partBreak" : isCrit ? "crit" : "crunch");
      this.cb.onHpDrain?.(420);
    }
  }

  finishTurn() {
    if (this.activeAttacker && !this.activeAttacker.ko) {
      this.activeAttacker.state = "cooldown";
    }
    this.activeAttacker = null;
    this.pendingAction = null;
    this.impactResult = null;

    const pAlive = this.getLiving("player");
    const eAlive = this.getLiving("enemy");
    if (eAlive.length === 0) {
      this.phase = "ended";
      this.cb.onBattleEnd(true);
      return;
    }
    if (pAlive.length === 0) {
      this.phase = "ended";
      this.cb.onBattleEnd(false);
      return;
    }

    this.phase = "field";
    this.phaseTime = 0;
  }

  // ============================================================
  // RENDERER — 100% REAL 32-BIT GBA PNGs
  // ============================================================
  render(ctx, W, H) {
    ctx.imageSmoothingEnabled = false;

    if (
      this.phase === "field" ||
      this.phase === "choose" ||
      this.phase === "callout" ||
      this.phase === "wipe_in"
    ) {
      this.renderRunningField(ctx, W, H);
      if (this.phase === "wipe_in") {
        this.renderSlitWipe(ctx, W, H, Math.min(1, this.phaseTime / 0.11));
      }
      return;
    }

    // 100% UI-FREE CUTOVER STAGE (attack_anim, pan, impact, wipe_out)
    this.renderCutoverStage(ctx, W, H);
    if (this.phase === "wipe_out") {
      this.renderSlitWipe(ctx, W, H, Math.min(1, this.phaseTime / 0.11));
    }
  }

  renderRunningField(ctx, W, H) {
    const bg = this.assets.backgrounds.battle_meadow;
    // Draw sunlit 32-bit GBA meadow full-bleed
    ctx.drawImage(bg, 0, 0, W, H);

    // Subtle 3-lane track markers across open sunlit meadow
    const laneYs = [H * 0.56, H * 0.70, H * 0.84];
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = Math.max(1, Math.round(H * 0.004));
    ctx.setLineDash([8, 8]);
    for (const ly of laneYs) {
      ctx.beginPath();
      ctx.moveTo(W * 0.08, ly + H * 0.03);
      ctx.lineTo(W * 0.92, ly + H * 0.03);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Metallic vertical center barrier (Midbar)
    const midX = Math.round(W * 0.5);
    const barTop = Math.round(H * 0.45);
    const barBot = Math.round(H * 0.92);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(midX - 4, barTop, 8, barBot - barTop);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(midX - 2, barTop + 2, 4, barBot - barTop - 4);
    ctx.fillStyle = "#38bdf8";
    for (let y = barTop + 8; y < barBot - 8; y += 18) {
      ctx.fillRect(midX - 1, y, 2, 8);
    }
    ctx.restore();

    // Render compact (~17% height) real PNG droids on 3 lanes
    const sprH = Math.round(H * 0.175);
    const sprW = Math.round(sprH * 0.8);

    const sorted = [...this.droids].sort((a, b) => a.lane - b.lane);
    for (const d of sorted) {
      if (d.ko) continue;
      const ly = laneYs[d.lane];
      const homeX = d.side === "player" ? W * 0.11 : W * 0.89;
      const barrierX = d.side === "player" ? W * 0.455 : W * 0.545;
      const x = homeX + (barrierX - homeX) * d.progress;

      const arch = d.parts.hd || "crosser";
      const facing =
        (d.side === "player" && d.state === "advance") || (d.side === "enemy" && d.state === "cooldown")
          ? "right"
          : "left";
      const frameIdx = this.phase === "field" ? (Math.floor(d.stepPhase) % 2) : 0;
      const spr = this.assets.droids[arch].fieldFrames[facing][frameIdx];

      ctx.drawImage(this.assets.edges.shadow_ellipse, x - sprW * 0.42, ly + sprH * 0.04, sprW * 0.84, sprH * 0.18);
      ctx.drawImage(spr, Math.round(x - sprW / 2), Math.round(ly - sprH * 0.82), sprW, sprH);

      // Blue 4-corner target reticle when choosing target!
      if (this.phase === "choose" && d.id === this.selectedTargetId) {
        this.drawTargetReticle(ctx, x, ly - sprH * 0.36, sprW * 0.65, sprH * 0.62);
      }
    }

    // Top-center tiny green GBA TIME clock (ONLY HUD element on field besides side portrait badges)
    this.drawFieldTopHud(ctx, W, H);
    if (this.startBannerTime > 0) {
      const bt = this.startBannerTime / 0.85;
      const alpha = bt > 0.25 ? 1 : bt / 0.25;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.fillRect(0, H * 0.40, W, H * 0.18);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(0, H * 0.40, W, 4);
      ctx.fillRect(0, H * 0.58 - 4, W, 4);
      ctx.font = `900 ${Math.round(H * 0.082)}px "Impact", "Arial Black", "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText("CROSSBATTLE START!", W * 0.5, H * 0.49);
      ctx.fillStyle = "#fef08a";
      ctx.fillText("CROSSBATTLE START!", W * 0.5, H * 0.49);
      ctx.restore();
    }

    // Single warm-yellow move callout bar during callout phase
    if (this.phase === "callout" && this.pendingAction) {
      const { attacker, partStats } = this.pendingAction;
      const label = `${attacker.name.toUpperCase()}: ${partStats.moveName}!`;
      const bw = Math.min(W * 0.72, Math.max(260, label.length * 14 + 48));
      const bh = Math.round(H * 0.095);
      const bx = Math.round((W - bw) / 2);
      const by = Math.round(H * 0.20);
      ctx.save();
      ctx.fillStyle = "#fef08a";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 4;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.strokeStyle = "#ca8a04";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 3, by + 3, bw - 6, bh - 6);
      ctx.fillStyle = "#0f172a";
      ctx.font = `900 ${Math.round(bh * 0.48)}px "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, W / 2, by + bh / 2 + 1);
      ctx.restore();
    }
  }

  drawTargetReticle(ctx, cx, cy, rw, rh) {
    const pulse = 1 + Math.sin(this.phaseTime * 10) * 0.08;
    const hw = (rw / 2) * pulse;
    const hh = (rh / 2) * pulse;
    const len = Math.max(10, Math.round(hw * 0.42));
    ctx.save();
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 5;
    const corners = [
      [-1, -1], [1, -1], [-1, 1], [1, 1],
    ];
    for (const [sx, sy] of corners) {
      const x = cx + sx * hw;
      const y = cy + sy * hh;
      ctx.beginPath();
      ctx.moveTo(x, y - sy * len);
      ctx.lineTo(x, y);
      ctx.lineTo(x - sx * len, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    for (const [sx, sy] of corners) {
      const x = cx + sx * hw;
      const y = cy + sy * hh;
      ctx.beginPath();
      ctx.moveTo(x, y - sy * len);
      ctx.lineTo(x, y);
      ctx.lineTo(x - sx * len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFieldTopHud(ctx, W, H) {
    const secs = Math.floor(this.elapsed);
    const mm = String(Math.floor(secs / 60)).padStart(2, "0");
    const ss = String(secs % 60).padStart(2, "0");

    // Tiny green TIME clock top-center
    const cw = 98, ch = 26;
    const cx = Math.round((W - cw) / 2);
    const cy = 10;
    ctx.save();
    ctx.fillStyle = "#14532d";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeRect(cx, cy, cw, ch);
    ctx.fillStyle = "#4ade80";
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`TIME ${mm}:${ss}`, cx + cw / 2, cy + ch / 2 + 1);

    // Compact left & right portrait badges with 4 part-HP pips
    this.drawSideBadge(ctx, 12, 10, this.playerPortrait, "YOU", this.droids.filter((d) => d.side === "player"), false);
    this.drawSideBadge(ctx, W - 166, 10, this.enemyPortrait, this.enemyTamerName, this.droids.filter((d) => d.side === "enemy"), true);
    ctx.restore();
  }

  drawSideBadge(ctx, x, y, portraitKey, name, team, alignRight) {
    const bw = 154, bh = 48;
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    ctx.strokeStyle = alignRight ? "#ef4444" : "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeRect(x, y, bw, bh);

    const pImg = this.assets.portraits[portraitKey] || this.assets.portraits.cap;
    const px = alignRight ? x + bw - 44 : x + 4;
    ctx.drawImage(pImg, px, y + 4, 40, 40);

    const tx = alignRight ? x + 8 : x + 50;
    ctx.fillStyle = "#f8fafc";
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(name.slice(0, 12).toUpperCase(), tx, y + 6);

    // Tiny HP pips per droid (4 parts)
    team.forEach((d, idx) => {
      const py = y + 22 + idx * 8;
      ["hd", "ra", "la", "lg"].forEach((s, si) => {
        const ratio = d.hp[s] / d.maxHp[s];
        ctx.fillStyle = d.broken[s] ? "#475569" : ratio > 0.5 ? "#22c55e" : ratio > 0.25 ? "#facc15" : "#ef4444";
        ctx.fillRect(tx + si * 18, py, 14, 5);
      });
    });
  }

  // ============================================================
  // 100% UI-FREE MEADOW CUTOVER STAGE
  // ============================================================
  renderCutoverStage(ctx, W, H) {
    const bg = this.assets.backgrounds.battle_meadow;
    const { attacker, target, partStats } = this.pendingAction;
    const fromLeft = attacker.side === "player";

    // Camera pan across wide sunlit meadow
    let panFrac = fromLeft ? 0.0 : 1.0;
    if (this.phase === "pan") {
      const t = Math.min(1, this.phaseTime / 0.30);
      panFrac = fromLeft ? t : 1 - t;
    } else if (this.phase === "impact" || this.phase === "wipe_out") {
      panFrac = fromLeft ? 1.0 : 0.0;
    }

    // Draw zoomed panoramic slice of battle_meadow_bg.png
    const srcW = bg.width * 0.78;
    const srcX = (bg.width - srcW) * panFrac;
    ctx.drawImage(bg, srcX, 0, srcW, bg.height, 0, 0, W, H);

    const spriteSize = Math.round(Math.min(W * 0.34, H * 0.56));
    const groundY = Math.round(H * 0.84);

    if (this.phase === "attack_anim") {
      const t = Math.min(1, this.phaseTime / 0.48);
      const comp = getCompositeDroidCanvas(this.assets, attacker.parts, attacker.broken);
      const isMelee = partStats.style === "slash" || partStats.style === "bash";
      const isRepair = partStats.style === "repair";

      let ax = fromLeft ? W * 0.26 : W * 0.74;
      let ay = groundY - spriteSize * 0.92;

      if (isMelee) {
        // Sprint + high air leap!
        const dash = t * W * 0.26 * (fromLeft ? 1 : -1);
        const arc = Math.sin(t * Math.PI) * H * 0.26;
        ax += dash;
        ay -= arc;
      } else if (!isRepair) {
        // Ranged recoil kick on fire
        if (t > 0.35 && t < 0.55) {
          ax += (fromLeft ? -14 : 14);
        }
      }

      ctx.drawImage(this.assets.edges.shadow_ellipse, ax - spriteSize * 0.32, groundY - 12, spriteSize * 0.64, 24);
      this.drawFlippedSprite(ctx, comp, ax - spriteSize / 2, ay, spriteSize, spriteSize, !fromLeft);

      // Muzzle flash & projectiles
      if (!isMelee && !isRepair && t > 0.32) {
        const ft = (t - 0.32) / 0.68;
        const muzzleX = ax + (fromLeft ? spriteSize * 0.38 : -spriteSize * 0.38);
        const muzzleY = ay + spriteSize * 0.44;
        if (ft < 0.35) {
          this.drawMuzzleFlash(ctx, muzzleX, muzzleY, fromLeft ? 1 : -1, spriteSize * 0.28);
        }
        for (let i = 0; i < 3; i++) {
          const pt = ft - i * 0.14;
          if (pt > 0) {
            const px = muzzleX + (fromLeft ? 1 : -1) * pt * W * 0.75;
            const py = muzzleY + (i - 1) * 18;
            this.drawProjectile(ctx, px, py, partStats.style, fromLeft ? 1 : -1);
          }
        }
      }

      // Melee energy slash arc
      if (isMelee && t > 0.45) {
        this.drawSlashArc(ctx, ax + (fromLeft ? spriteSize * 0.3 : -spriteSize * 0.3), ay + spriteSize * 0.45, fromLeft ? 1 : -1, spriteSize * 0.42);
      }

      // Repair healing rings
      if (isRepair) {
        ctx.save();
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(ax, ay + spriteSize * 0.45, spriteSize * (0.2 + t * 0.45), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (this.phase === "pan") {
      // Wide empty-meadow camera pan tracking projectiles or rushing striker!
      const t = Math.min(1, this.phaseTime / 0.30);
      const isMelee = partStats.style === "slash" || partStats.style === "bash";
      const py = H * 0.52;
      if (isMelee) {
        const px = fromLeft ? W * (0.15 + t * 0.7) : W * (0.85 - t * 0.7);
        this.drawSlashArc(ctx, px, py, fromLeft ? 1 : -1, 54);
      } else if (partStats.style !== "repair") {
        for (let i = 0; i < 3; i++) {
          const px = fromLeft ? W * (0.18 + t * 0.65) - i * 48 : W * (0.82 - t * 0.65) + i * 48;
          this.drawProjectile(ctx, px, py + (i - 1) * 16, partStats.style, fromLeft ? 1 : -1);
        }
      }
      return;
    }

    // IMPACT PHASE (100% UI-free meadow + Defender + Callout + Damage + 4 Boxless Floating Green Tube HP Bars!)
    const res = this.impactResult;
    const impactDur = res.coreOverload ? 1.75 : 1.15;
    const t = Math.min(1, this.phaseTime / impactDur);
    const defOnRight = fromLeft;
    let dx = defOnRight ? W * 0.73 : W * 0.27;
    let dy = groundY - spriteSize * 0.92;

    // Recoil / Core Overload chain shake
    if (res.coreOverload && t < 0.78) {
      const shake = Math.sin(t * 95) * 14 * (1 - t / 0.78);
      dx += shake;
      dy += Math.cos(t * 78) * 6 * (1 - t / 0.78);
    } else if (!res.evaded && !res.isRepair && t < 0.35) {
      const shake = Math.sin(t * 58) * 10 * (1 - t / 0.35);
      dx += shake + (defOnRight ? 10 : -10);
    } else if (res.evaded && t < 0.5) {
      dx += (defOnRight ? 36 : -36) * Math.sin((t / 0.5) * Math.PI);
    }

    ctx.drawImage(this.assets.edges.shadow_ellipse, dx - spriteSize * 0.32, groundY - 12, spriteSize * 0.64, 24);
    const defComp = getCompositeDroidCanvas(this.assets, target.parts, target.broken);

    // Hit flash on defender (or rapid orange-red flicker on Core Overload!)
    ctx.save();
    if (res.coreOverload && t < 0.78 && Math.floor(t * 24) % 2 === 0) {
      ctx.filter = "brightness(2.1) saturate(2.8) hue-rotate(-22deg)";
    } else if (!res.evaded && !res.isRepair && t < 0.18 && Math.floor(t * 30) % 2 === 0) {
      ctx.filter = res.brokeLimb ? "brightness(1.8) saturate(2.5) hue-rotate(-30deg)" : "brightness(2.2)";
    }
    if (res.coreOverload && t > 0.72) {
      ctx.globalAlpha = Math.max(0.25, 1 - (t - 0.72) / 0.28);
    }
    this.drawFlippedSprite(ctx, defComp, dx - spriteSize / 2, dy, spriteSize, spriteSize, defOnRight);
    ctx.restore();

    // CORE OVERLOAD! Rapid 5-explosion chain-reaction over defeated droid!
    if (res.coreOverload) {
      const blasts = [
        { delay: 0.00, ox: 0.00, oy: 0.22, r: 0.42 },
        { delay: 0.11, ox: -0.22, oy: 0.44, r: 0.38 },
        { delay: 0.22, ox: 0.24, oy: 0.38, r: 0.40 },
        { delay: 0.34, ox: -0.10, oy: 0.64, r: 0.44 },
        { delay: 0.46, ox: 0.02, oy: 0.40, r: 0.62 },
      ];
      for (const b of blasts) {
        const bt = (t - b.delay) / 0.42;
        if (bt > 0 && bt < 1) {
          this.drawPartBreakExplosion(ctx, dx + b.ox * spriteSize, dy + b.oy * spriteSize, bt, spriteSize * b.r);
        }
      }
    } else if (res.brokeLimb && t < 0.65) {
      const et = t / 0.65;
      this.drawPartBreakExplosion(ctx, dx, dy + spriteSize * 0.42, et, spriteSize * 0.46);
    } else if (!res.evaded && !res.isRepair && t < 0.32) {
      this.drawImpactSpark(ctx, dx + (defOnRight ? -spriteSize * 0.18 : spriteSize * 0.18), dy + spriteSize * 0.42, t / 0.32);
    }

    // Crisp Callout Banner ("CORE OVERLOAD!" across screen, or "CRITICAL HIT!" / "DIRECT HIT!")
    ctx.save();
    if (res.coreOverload) {
      const pulse = 1 + Math.sin(t * 28) * 0.04;
      ctx.translate(W * 0.5, H * 0.14);
      ctx.scale(pulse, pulse);
      ctx.font = `900 ${Math.round(H * 0.095)}px "Impact", "Arial Black", "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText("CORE OVERLOAD!", 0, 0);
      const grad = ctx.createLinearGradient(0, -34, 0, 14);
      grad.addColorStop(0, "#fef08a");
      grad.addColorStop(0.55, "#facc15");
      grad.addColorStop(1, "#f97316");
      ctx.fillStyle = grad;
      ctx.fillText("CORE OVERLOAD!", 0, 0);
    } else {
      ctx.font = `900 ${Math.round(H * 0.068)}px "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText(res.callout, dx, dy - 10);
      ctx.fillStyle = res.calloutColor;
      ctx.fillText(res.callout, dx, dy - 10);
    }
    ctx.restore();

    // Limb-anchored damage number (-45)
    ctx.save();
    const popY = dy + spriteSize * 0.48 - Math.min(1, t * 3) * 18;
    const dmgX = dx + (defOnRight ? -spriteSize * 0.18 : spriteSize * 0.18);
    ctx.font = `900 ${Math.round(H * 0.088)}px "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#0f172a";
    ctx.strokeText(res.damage, dmgX, popY);
    ctx.fillStyle = res.dmgColor;
    ctx.fillText(res.damage, dmgX, popY);
    ctx.restore();

    // Compute smoothly draining HP values synced to the iconic HP-drain zip SFX!
    const drainDur = res.coreOverload ? 0.76 : 0.42;
    const drainT = Math.min(1, this.phaseTime / drainDur);
    const displayHp = {};
    for (const s of ["hd", "ra", "la", "lg"]) {
      const fromVal = res.prevHpMap ? res.prevHpMap[s] : target.hp[s];
      const toVal = target.hp[s];
      displayHp[s] = Math.round(fromVal + (toVal - fromVal) * drainT);
    }

    // 4 Boxless Floating Metallic-Capped Green Tube HP Bars on the OPPOSITE empty half of the meadow!
    const barsX = defOnRight ? W * 0.06 : W * 0.56;
    this.drawFloatingPartBars(ctx, barsX, H * 0.18, W * 0.38, H * 0.66, target, res.hitSlot, displayHp);
  }

  drawFloatingPartBars(ctx, x, y, w, h, droid, highlightSlot, displayHp = null) {
    const rows = [
      { slot: "hd", label: "HD" },
      { slot: "ra", label: "RA" },
      { slot: "la", label: "LA" },
      { slot: "lg", label: "LG" },
    ];
    const rowH = h / 4;
    ctx.save();
    rows.forEach((r, idx) => {
      const ry = y + idx * rowH;
      const cur = displayHp ? displayHp[r.slot] : droid.hp[r.slot];
      const max = droid.maxHp[r.slot];
      const ratio = max > 0 ? cur / max : 0;
      const isHit = r.slot === highlightSlot;

      // Mini cyan-highlighted robot part silhouette icon
      this.drawPartSilhouetteIcon(ctx, x, ry + 2, r.slot, isHit, droid.broken[r.slot]);

      // Boxless floating metallic-capped green tube HP bar
      const bx = x + 46;
      const by = ry + 10;
      const bw = Math.max(120, w - 58);
      const bh = 18;

      // Outer dark pixel outline
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
      // Metallic silver tube bezel
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      // Inner dark track
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(bx + 26, by + 2, bw - 28, bh - 4);
      // Gold HP badge cap on left
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(bx + 1, by + 1, 24, bh - 2);
      ctx.fillStyle = "#0f172a";
      ctx.font = '900 11px "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HP", bx + 13, by + bh / 2 + 0.5);

      // Green (or amber/red) glossy tube fill
      const fillW = Math.round((bw - 30) * ratio);
      if (fillW > 0) {
        ctx.fillStyle = ratio > 0.5 ? "#22c55e" : ratio > 0.25 ? "#facc15" : "#ef4444";
        ctx.fillRect(bx + 27, by + 3, fillW, bh - 6);
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.fillRect(bx + 27, by + 3, fillW, 3);
      }

      // Crisp cyan XX/XX digits floating right below bar (matching reference!)
      const txt = `${cur}/${max}`;
      ctx.font = '900 18px "Courier New", monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText(txt, bx + bw, by + bh + 4);
      ctx.fillStyle = droid.broken[r.slot] ? "#f87171" : "#38bdf8";
      ctx.fillText(txt, bx + bw, by + bh + 4);
    });
    ctx.restore();
  }

  drawPartSilhouetteIcon(ctx, x, y, slot, isHit, isBroken) {
    // Tiny chunky GBA robot silhouette with the active part highlighted in bright cyan
    const base = isBroken ? "#475569" : "#3b82f6";
    const hi = isBroken ? "#ef4444" : "#38bdf8";
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x + 8, y, 18, 12);     // head outline
    ctx.fillRect(x + 6, y + 11, 22, 14); // torso outline
    ctx.fillRect(x, y + 12, 8, 14);     // ra outline
    ctx.fillRect(x + 26, y + 12, 8, 14); // la outline
    ctx.fillRect(x + 6, y + 24, 9, 12);  // leg L
    ctx.fillRect(x + 19, y + 24, 9, 12); // leg R

    ctx.fillStyle = slot === "hd" ? hi : base;
    ctx.fillRect(x + 10, y + 2, 14, 8);
    ctx.fillStyle = base;
    ctx.fillRect(x + 8, y + 13, 18, 10);
    ctx.fillStyle = slot === "ra" ? hi : base;
    ctx.fillRect(x + 2, y + 14, 4, 10);
    ctx.fillStyle = slot === "la" ? hi : base;
    ctx.fillRect(x + 28, y + 14, 4, 10);
    ctx.fillStyle = slot === "lg" ? hi : base;
    ctx.fillRect(x + 8, y + 26, 5, 8);
    ctx.fillRect(x + 21, y + 26, 5, 8);
  }

  drawFlippedSprite(ctx, img, x, y, w, h, flipX) {
    ctx.save();
    if (flipX) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, w, h);
    } else {
      ctx.drawImage(img, x, y, w, h);
    }
    ctx.restore();
  }

  drawMuzzleFlash(ctx, x, y, dir, size) {
    ctx.save();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.moveTo(x, y - size * 0.45);
    ctx.lineTo(x + dir * size * 1.4, y);
    ctx.lineTo(x, y + size * 0.45);
    ctx.lineTo(x - dir * size * 0.25, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x + dir * size * 0.2, y, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawProjectile(ctx, x, y, style, dir) {
    ctx.save();
    if (style === "laser") {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(x - 28, y - 5, 56, 10);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - 24, y - 2, 48, 4);
    } else {
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.ellipse(x, y, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.ellipse(x + dir * 4, y, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x + dir * 8, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSlashArc(ctx, x, y, dir, r) {
    ctx.save();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(x, y, r, dir > 0 ? -1.1 : Math.PI - 1.1, dir > 0 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    ctx.restore();
  }

  drawImpactSpark(ctx, x, y, t) {
    ctx.save();
    const r = 18 + t * 44;
    ctx.fillStyle = "#fef08a";
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillRect(Math.round(x + Math.cos(a) * r - 5), Math.round(y + Math.sin(a) * r - 5), 10, 10);
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, 22 * (1 - t * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPartBreakExplosion(ctx, x, y, t, maxR) {
    ctx.save();
    // Expanding white smoke ring
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - t) * 0.9})`;
    ctx.lineWidth = Math.max(4, 14 * (1 - t));
    ctx.beginPath();
    ctx.arc(x, y, maxR * (0.3 + t * 1.1), 0, Math.PI * 2);
    ctx.stroke();

    // Chunky comic pixel explosion puffs
    const colors = ["#ef4444", "#f97316", "#facc15", "#ffffff"];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const dist = maxR * t * (0.6 + (i % 3) * 0.25);
      const sz = Math.round(22 * (1 - t * 0.6));
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(Math.round(x + Math.cos(a) * dist - sz / 2), Math.round(y + Math.sin(a) * dist - sz / 2), sz, sz);
    }
    ctx.restore();
  }

  renderSlitWipe(ctx, W, H, progress) {
    // Fast black horizontal letterbox slit wipe closing to center
    const barH = Math.ceil((H / 2) * Math.min(1, progress * 1.15));
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);
  }
}
