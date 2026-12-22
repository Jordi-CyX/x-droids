// X Droids Alpha 1.2 — Authentic 32-Bit GBA Articulated CrossBattle Engine
// Real modular 32-bit GBA PNG part articulation + pixel-art FX spritesheets:
// 1. 3-lane sunlit meadow running field with 4-frame articulated GBA run cycle for ALL 8 droids + dust puffs
// 2. Midbar freeze + blue 4-corner target reticle + compact part picker + single warm-yellow callout bar
// 3. Fast black horizontal letterbox slit wipe -> 100% UI-free meadow cutover stage
// 4. Articulated attacker wind-up -> fire/slash -> recoil -> pan -> hit-stop + impact boom + flying broken PNG parts!
// 5. Fast slit wipe back to running field cooldown retreat!

import { ARCHETYPES, getPartStats } from "./data.js";

// Archetypes whose raw 128x128 modular PNG art naturally faces LEFT
const COMPOSITE_FACES_LEFT = new Set(["grave", "aries", "valkyr", "pincer", "zeta"]);

// Canonical 128x128 joint pivot coordinates shared by all 8 droid archetypes & exo
const PART_PIVOTS = {
  lg: { x: 64, y: 84 },
  core: { x: 64, y: 72 },
  ra: { x: 50, y: 62 },
  la: { x: 78, y: 60 },
  hd: { x: 64, y: 56 },
};

// Approximate limb impact offsets (relative to droid center, in fraction of spriteSize)
const LIMB_HIT_OFFSETS = {
  hd: { x: 0.0, y: -0.22 },
  la: { x: 0.16, y: 0.02 },
  ra: { x: -0.16, y: 0.04 },
  lg: { x: 0.0, y: 0.28 },
};

function naturalDirFor(parts) {
  return COMPOSITE_FACES_LEFT.has(parts?.hd || "crosser") ? -1 : 1;
}

function shouldFlipComposite(parts, wantFaceRight) {
  const naturalLeft = COMPOSITE_FACES_LEFT.has(parts?.hd || "crosser");
  return wantFaceRight ? naturalLeft : !naturalLeft;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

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
    progress: 0.08 + idx * 0.08,
    state: "advance", // "advance" | "cooldown"
    speed: lg.speed * (side === "player" ? 0.24 : 0.22),
    stepPhase: idx * 1.4,
    dustTimer: idx * 0.09,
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
    this.startBannerTime = 0.85;
    this.fieldDust = []; // { lane, side, progress, age, life, dir, scale }
    const totalDroids = this.droids.length;
    this.paceScale = totalDroids >= 5 ? 0.65 : totalDroids > 2 ? 0.80 : 1.0;
    this.fieldSpeedMult = totalDroids >= 5 ? 1.45 : totalDroids > 2 ? 1.22 : 1.0;
    this.isRivalTutorial = Boolean(config.isRivalTutorial);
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

      // Update running-field dust puffs
      for (let i = this.fieldDust.length - 1; i >= 0; i--) {
        const p = this.fieldDust[i];
        p.age += dt;
        if (p.age >= p.life) this.fieldDust.splice(i, 1);
      }

      for (const d of this.droids) {
        if (d.ko) continue;
        const legMult = d.broken.lg ? 0.58 : 1.0;
        const stepSpeed = d.state === "advance" ? 11.5 : 7.5;
        d.stepPhase += dt * stepSpeed * legMult;

        if (d.state === "advance") {
          d.progress += d.speed * this.fieldSpeedMult * legMult * dt;
          d.dustTimer -= dt;
          if (d.dustTimer <= 0) {
            d.dustTimer = 0.16 + Math.random() * 0.08;
            this.fieldDust.push({
              lane: d.lane,
              side: d.side,
              progress: Math.max(0, d.progress - 0.045),
              age: 0,
              life: 0.40,
              dir: d.side === "player" ? -1 : 1,
              scale: 0.85 + Math.random() * 0.35,
            });
          }
          if (d.progress >= 1.0) {
            d.progress = 1.0;
            this.onReachBarrier(d);
            return;
          }
        } else {
          d.progress -= d.speed * 1.18 * this.fieldSpeedMult * legMult * dt;
          if (d.progress <= 0.04) {
            d.progress = 0.04;
            d.state = "advance";
          }
        }
      }
      return;
    }

    if (this.phase === "choose") return;

    const p = this.paceScale;
    if (this.phase === "callout") {
      if (this.phaseTime >= 0.36 * p) {
        this.phase = "wipe_in";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "wipe_in") {
      if (this.phaseTime >= 0.11 * Math.max(0.75, p)) {
        this.phase = "attack_anim";
        this.phaseTime = 0;
        const st = this.pendingAction.partStats.style;
        this.cb.onSfx?.(st === "slash" || st === "bash" ? "slash" : st === "repair" ? "heal" : "whoosh");
      }
      return;
    }

    if (this.phase === "attack_anim") {
      if (this.phaseTime >= 0.62 * p) {
        this.phase = "pan";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "pan") {
      if (this.phaseTime >= 0.28 * p) {
        this.applyImpact();
        this.phase = "impact";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "impact") {
      const dur = (this.impactResult?.coreOverload ? 1.72 : 1.18) * p;
      if (this.phaseTime >= dur) {
        this.phase = "wipe_out";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "wipe_out") {
      if (this.phaseTime >= 0.11 * Math.max(0.75, p)) {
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
    const preBroken = { ...target.broken };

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
        coreOverload: false,
        preBroken,
        flyingParts: [],
        evaded: false,
        isRepair: true,
      };
      this.cb.onSfx?.("heal");
      return;
    }

    const intactLimbs = ["la", "ra", "lg"].filter((s) => !target.broken[s]);
    let hitSlot = "hd";
    const limbChance =
      target.side === "player"
        ? (this.isRivalTutorial && intactLimbs.length >= 2 ? 0.86 : 0.78)
        : 0.72;
    if (intactLimbs.length > 0 && Math.random() < limbChance) {
      hitSlot = intactLimbs[Math.floor(Math.random() * intactLimbs.length)];
    }

    const legStats = getPartStats(target.parts.lg, "lg");
    const evadeChance = target.broken.lg ? 0.04 : (legStats.evade || 14) / 140;
    const evaded = Math.random() < evadeChance * 0.65;

    if (evaded) {
      this.impactResult = {
        callout: "DODGE!",
        calloutColor: "#38bdf8",
        damage: "MISS",
        dmgColor: "#93c5fd",
        hitSlot,
        brokeLimb: false,
        coreOverload: false,
        preBroken,
        flyingParts: [],
        evaded: true,
        isRepair: false,
      };
      this.cb.onSfx?.("miss");
      return;
    }

    const critChance =
      attacker.side === "enemy"
        ? (this.isRivalTutorial ? 0.14 : 0.22)
        : 0.34;
    const isCrit = Math.random() < critChance;
    const isDefend = !isCrit && Math.random() < 0.20;
    let dmg = Math.round(partStats.power * (isCrit ? 1.55 : isDefend ? 0.68 : 1.08) + (Math.random() * 5 - 2));
    dmg = Math.max(10, dmg);

    const prevHpMap = { ...target.hp };
    const prevHp = target.hp[hitSlot];
    target.hp[hitSlot] = Math.max(0, prevHp - dmg);
    const brokeLimb = prevHp > 0 && target.hp[hitSlot] === 0;
    let coreOverload = false;
    const flyingParts = [];

    if (brokeLimb) {
      target.broken[hitSlot] = true;
      this.partBreakTriggered = true;
      if (hitSlot === "hd") {
        coreOverload = true;
        target.ko = true;
        const trajectories = {
          hd: { vx: 0.35, vy: -1.15, spin: 9.5, delay: 0.0 },
          la: { vx: 0.85, vy: -0.92, spin: 12.0, delay: 0.06 },
          ra: { vx: -0.65, vy: -0.88, spin: -11.0, delay: 0.12 },
          lg: { vx: 0.45, vy: -0.58, spin: 7.5, delay: 0.18 },
        };
        for (const s of ["hd", "ra", "la", "lg"]) {
          if (!preBroken[s]) {
            flyingParts.push({ slot: s, arch: target.parts[s], ...trajectories[s] });
          }
          target.hp[s] = 0;
          target.broken[s] = true;
        }
      } else {
        flyingParts.push({
          slot: hitSlot,
          arch: target.parts[hitSlot],
          vx: hitSlot === "lg" ? 0.55 : 0.78,
          vy: hitSlot === "lg" ? -0.78 : -1.05,
          spin: hitSlot === "ra" ? -11.5 : 12.0,
          delay: 0.0,
        });
      }
    }

    const callout = coreOverload
      ? "CORE OVERLOAD!"
      : brokeLimb
      ? "PART BREAK!"
      : isCrit
      ? "CRITICAL HIT!"
      : isDefend
      ? (hitSlot === "la" ? "LEFT DEFENSE" : "GUARDED!")
      : "DIRECT HIT!";

    this.impactResult = {
      callout,
      calloutColor: coreOverload ? "#facc15" : brokeLimb ? "#f97316" : isCrit ? "#facc15" : isDefend ? "#93c5fd" : "#fb923c",
      damage: `-${dmg}`,
      dmgColor: coreOverload ? "#fb923c" : isCrit ? "#f472b6" : "#fde047",
      hitSlot,
      brokeLimb,
      coreOverload,
      preBroken,
      flyingParts,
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
  // ARTICULATED MODULAR 32-BIT GBA DROID RENDERER
  // Draws real 128x128 PNG parts (lg, core, ra, la, hd) with independent
  // joint pivots, forward-relative angles/offsets, and exo swaps.
  // ============================================================
  drawArticulatedDroid(ctx, parts, broken, cx, topY, size, wantFaceRight, pose = null) {
    const scale = size / 128;
    const flipX = shouldFlipComposite(parts, wantFaceRight);
    const nDir = naturalDirFor(parts);

    const bDx = (pose?.bodyDx || 0) * nDir;
    const bDy = pose?.bodyDy || 0;
    const bRot = (pose?.bodyRot || 0) * nDir;
    const bSx = pose?.bodyScaleX ?? 1;
    const bSy = pose?.bodyScaleY ?? 1;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(cx), Math.round(topY + size * 0.5));
    if (flipX) ctx.scale(-1, 1);
    ctx.scale(scale, scale);

    // Whole-body transform around torso center (64, 72)
    ctx.translate(bDx, bDy);
    ctx.translate(0, 8);
    ctx.rotate(bRot);
    ctx.scale(bSx, bSy);
    ctx.translate(-64, -72);

    const drawPart = (slot, isCore = false) => {
      const arch = isCore ? (parts.hd || "crosser") : (parts[slot] || "crosser");
      const isBroken = !isCore && Boolean(broken?.[slot]);
      const img = isBroken ? this.assets.droids.exo[slot] : this.assets.droids[arch]?.[slot];
      if (!img) return;
      const p = pose?.[slot];
      if (!p) {
        ctx.drawImage(img, 0, 0, 128, 128);
        return;
      }
      const piv = PART_PIVOTS[slot] || { x: 64, y: 72 };
      ctx.save();
      ctx.translate(piv.x + (p.dx || 0) * nDir, piv.y + (p.dy || 0));
      if (p.rot) ctx.rotate(p.rot * nDir);
      if (p.scaleX || p.scaleY) ctx.scale(p.scaleX || 1, p.scaleY || 1);
      ctx.drawImage(img, -piv.x, -piv.y, 128, 128);
      ctx.restore();
    };

    // Layer order: legs -> core -> non-attacking arm -> head -> attacking arm (for crisp pop!)
    const frontSlot = pose?.frontSlot || null;
    const armOrder = frontSlot === "ra" ? ["la", "ra"] : ["ra", "la"];
    drawPart("lg");
    drawPart("core", true);
    drawPart(armOrder[0]);
    if (frontSlot === "hd") {
      drawPart(armOrder[1]);
      drawPart("hd");
    } else {
      drawPart("hd");
      drawPart(armOrder[1]);
    }

    ctx.restore();
  }

  // Compute lively 4-frame GBA running / hover / wheel pose for field droids
  computeFieldPose(d) {
    const legType = getPartStats(d.parts.lg, "lg")?.type || "Biped";
    const isAdv = d.state === "advance";
    const active = this.phase === "field";
    const phase = active ? d.stepPhase : 0;
    const step = Math.floor(phase) % 4;

    if (!isAdv) {
      // Cooldown retreat: upright / slight back-lean recovery hop/glide
      const hop = active ? Math.abs(Math.sin(phase * 0.9)) * -3.5 : 0;
      return {
        bodyRot: -0.07,
        bodyDy: hop,
        hd: { rot: -0.04, dy: hop * 0.3 },
        la: { rot: 0.18 + Math.sin(phase) * 0.12 },
        ra: { rot: -0.14 - Math.sin(phase) * 0.12 },
        lg: { rot: -0.08 + Math.sin(phase) * 0.08 },
      };
    }

    if (legType === "Hover") {
      const glide = active ? Math.sin(phase * 0.85) * 4.5 : 0;
      return {
        bodyRot: 0.16,
        bodyDy: -4 + glide,
        hd: { rot: -0.08, dy: glide * 0.2 },
        la: { rot: -0.25 + Math.sin(phase * 0.85) * 0.12, dx: 2 },
        ra: { rot: 0.22 - Math.sin(phase * 0.85) * 0.12, dx: -2 },
        lg: { rot: -0.16, dy: glide * 0.35 },
      };
    }

    if (legType === "Wheeled") {
      const rumble = active ? (step % 2 === 0 ? -1.8 : 1.4) : 0;
      return {
        bodyRot: 0.09,
        bodyDy: rumble,
        hd: { dy: rumble * 0.6, rot: -0.04 },
        la: { rot: -0.16 + (step % 2 === 0 ? -0.08 : 0.08), dx: 2 },
        ra: { rot: 0.14 + (step % 2 === 0 ? 0.08 : -0.08) },
        lg: { dy: -rumble * 0.4, scaleY: step % 2 === 0 ? 0.97 : 1.03 },
      };
    }

    // Biped / Multi / Heavy: crisp 4-frame GBA sprint stride
    const bob = active ? [0, -5, -1, -5][step] : 0;
    const armSwing = active ? [0.38, 0.08, -0.36, -0.06][step] : 0;
    const legStride = active ? [0.22, -0.04, -0.22, 0.04][step] : 0;
    return {
      bodyRot: active ? 0.14 : 0.04,
      bodyDy: bob,
      hd: { rot: -0.07, dy: bob * 0.25 },
      la: { rot: armSwing, dx: armSwing * 4 },
      ra: { rot: -armSwing, dx: -armSwing * 4 },
      lg: { rot: legStride, dy: bob * -0.25 },
    };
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
      this.phase === "wipe_in" ||
      this.phase === "ended" ||
      !this.pendingAction
    ) {
      this.renderRunningField(ctx, W, H);
      if (this.phase === "wipe_in") {
        this.renderSlitWipe(ctx, W, H, Math.min(1, this.phaseTime / (0.11 * Math.max(0.75, this.paceScale))));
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
    ctx.drawImage(bg, 0, 0, W, H);

    const isNarrow = W <= 600 || H > W * 1.1;
    const laneYs = isNarrow
      ? [H * 0.43, H * 0.55, H * 0.67]
      : [H * 0.52, H * 0.65, H * 0.78];

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = Math.max(1, Math.round(H * 0.004));
    ctx.setLineDash([8, 8]);
    for (const ly of laneYs) {
      ctx.beginPath();
      ctx.moveTo(W * 0.08, ly + H * 0.025);
      ctx.lineTo(W * 0.92, ly + H * 0.025);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Metallic vertical center barrier (Midbar)
    const midX = Math.round(W * 0.5);
    const barTop = Math.round(isNarrow ? H * 0.34 : H * 0.42);
    const barBot = Math.round(isNarrow ? H * 0.73 : H * 0.85);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(midX - 4, barTop, 8, barBot - barTop);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(midX - 2, barTop + 2, 4, barBot - barTop - 4);
    ctx.fillStyle = "#38bdf8";
    for (let y = barTop + 8; y < barBot - 8; y += 18) {
      ctx.fillRect(midX - 1, y, 2, 8);
    }
    ctx.restore();

    const sprSize = Math.round(isNarrow ? Math.min(H * 0.145, W * 0.24) : H * 0.205);

    // Draw running-field pixel dust puffs behind charging feet/wheels
    for (const p of this.fieldDust) {
      const ly = laneYs[p.lane];
      const homeX = p.side === "player" ? W * 0.11 : W * 0.89;
      const barrierX = p.side === "player" ? W * 0.455 : W * 0.545;
      const frac = clamp01(p.age / p.life);
      const px = homeX + (barrierX - homeX) * p.progress + p.dir * frac * sprSize * 0.28;
      const py = ly + sprSize * 0.04 - frac * sprSize * 0.12;
      const dustSz = Math.round(sprSize * 0.36 * p.scale * (0.85 + frac * 0.45));
      this.drawFxFrame(ctx, this.assets.fx.dustPuff, frac, px, py, dustSz, dustSz, p.dir < 0, 1 - frac * 0.55);
    }

    // Render all 8 droids with lively 4-frame articulated modular PNG animation
    const sorted = [...this.droids].sort((a, b) => a.lane - b.lane);
    for (const d of sorted) {
      if (d.ko) continue;
      const ly = laneYs[d.lane];
      const homeX = d.side === "player" ? W * 0.11 : W * 0.89;
      const barrierX = d.side === "player" ? W * 0.455 : W * 0.545;
      const x = homeX + (barrierX - homeX) * d.progress;

      const wantFaceRight =
        (d.side === "player" && d.state === "advance") || (d.side === "enemy" && d.state === "cooldown");
      const pose = this.computeFieldPose(d);

      ctx.drawImage(this.assets.edges.shadow_ellipse, x - sprSize * 0.34, ly + sprSize * 0.01, sprSize * 0.68, sprSize * 0.15);

      ctx.save();
      if (d.state === "cooldown") {
        ctx.filter = "saturate(0.75) brightness(0.92)";
      }
      this.drawArticulatedDroid(
        ctx,
        d.parts,
        d.broken,
        x,
        ly - sprSize * 0.82,
        sprSize,
        wantFaceRight,
        pose
      );
      ctx.restore();

      if (this.phase === "choose" && d.id === this.selectedTargetId) {
        this.drawTargetReticle(ctx, x, ly - sprSize * 0.36, sprSize * 0.58, sprSize * 0.58);
      }
    }

    this.drawFieldTopHud(ctx, W, H);
    if (this.startBannerTime > 0) {
      const bt = this.startBannerTime / 0.85;
      const alpha = bt > 0.25 ? 1 : bt / 0.25;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.fillRect(0, H * 0.40, W, H * 0.18);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(0, H * 0.40, W, 3);
      ctx.fillRect(0, H * 0.58 - 3, W, 3);
      ctx.font = `900 ${Math.round(H * 0.08)}px "Impact", "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText("CROSSBATTLE START!", W / 2, H * 0.49);
      ctx.fillStyle = "#fef08a";
      ctx.fillText("CROSSBATTLE START!", W / 2, H * 0.49);
      ctx.restore();
    }
    if (this.phase === "callout" && this.pendingAction) {
      this.drawWarmCalloutBar(ctx, W, H, this.pendingAction);
    }
  }

  drawTargetReticle(ctx, cx, cy, rw, rh) {
    const pulse = 1 + Math.sin(this.phaseTime * 10) * 0.06;
    const w = rw * pulse;
    const h = rh * pulse;
    const x0 = Math.round(cx - w / 2);
    const y0 = Math.round(cy - h / 2);
    const x1 = Math.round(cx + w / 2);
    const y1 = Math.round(cy + h / 2);
    const L = Math.max(10, Math.round(w * 0.28));

    ctx.save();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 6;
    const drawCorners = () => {
      ctx.beginPath();
      ctx.moveTo(x0, y0 + L); ctx.lineTo(x0, y0); ctx.lineTo(x0 + L, y0);
      ctx.moveTo(x1 - L, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + L);
      ctx.moveTo(x0, y1 - L); ctx.lineTo(x0, y1); ctx.lineTo(x0 + L, y1);
      ctx.moveTo(x1 - L, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - L);
      ctx.stroke();
    };
    drawCorners();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    drawCorners();
    ctx.restore();
  }

  drawWarmCalloutBar(ctx, W, H, action) {
    const bw = Math.min(W - 24, 520);
    const bh = 44;
    const bx = Math.round((W - bw) / 2);
    const by = Math.round(H - bh - 14);

    ctx.save();
    ctx.fillStyle = "#fef3c7";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 4;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);

    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 3, by + 3, bw - 6, bh - 6);

    ctx.fillStyle = "#0f172a";
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = `${action.attacker.name.toUpperCase()} — ${action.partStats.moveName}!`;
    ctx.fillText(text, W / 2, by + bh / 2 + 1, bw - 16);
    ctx.restore();
  }

  drawFieldTopHud(ctx, W, H) {
    const secs = Math.floor(this.elapsed);
    const mm = String(Math.floor(secs / 60)).padStart(2, "0");
    const ss = String(secs % 60).padStart(2, "0");
    const compact = W <= 540;

    const cw = compact ? Math.min(78, Math.max(66, Math.round(W * 0.20))) : 104;
    const ch = compact ? 24 : 26;
    const cx = Math.round((W - cw) / 2);
    const cy = compact ? 8 : 10;
    ctx.save();
    ctx.fillStyle = "#14532d";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = compact ? 2 : 3;
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeRect(cx, cy, cw, ch);
    ctx.fillStyle = "#4ade80";
    ctx.font = compact ? 'bold 10px "Courier New", monospace' : 'bold 13px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(compact ? `${mm}:${ss}` : `TIME ${mm}:${ss}`, cx + cw / 2, cy + ch / 2 + 1, cw - 6);

    const margin = compact ? 6 : 12;
    const gap = compact ? 6 : 12;
    const maxBadgeW = Math.floor((W - cw - margin * 2 - gap * 2) / 2);
    const bw = compact ? Math.max(112, Math.min(144, maxBadgeW)) : Math.min(186, maxBadgeW);
    const bh = compact ? 44 : 48;

    this.drawSideBadge(ctx, margin, cy, bw, bh, this.playerPortrait, "YOU", this.droids.filter((d) => d.side === "player"), false, compact);
    this.drawSideBadge(ctx, W - margin - bw, cy, bw, bh, this.enemyPortrait, this.enemyTamerName, this.droids.filter((d) => d.side === "enemy"), true, compact);
    ctx.restore();
  }

  drawSideBadge(ctx, x, y, bw, bh, portraitKey, name, team, alignRight, compact) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.strokeStyle = alignRight ? "#ef4444" : "#38bdf8";
    ctx.lineWidth = compact ? 2 : 2.5;
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeRect(x, y, bw, bh);

    const pSize = compact ? 32 : 40;
    const pPad = Math.floor((bh - pSize) / 2);
    const pImg = this.assets.portraits[portraitKey] || this.assets.portraits.cap;
    const px = alignRight ? x + bw - pSize - pPad : x + pPad;
    ctx.drawImage(pImg, px, y + pPad, pSize, pSize);

    const tx = alignRight ? x + 6 : x + pSize + pPad + 6;
    const maxTextW = Math.max(40, bw - pSize - pPad - 12);
    const upperName = String(name || "").toUpperCase();
    ctx.fillStyle = "#f8fafc";
    let fontSize = compact ? 10 : 11;
    ctx.font = `bold ${fontSize}px "Courier New", monospace`;
    while (fontSize > 8 && ctx.measureText(upperName).width > maxTextW) {
      fontSize -= 1;
      ctx.font = `bold ${fontSize}px "Courier New", monospace`;
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(upperName, tx, y + (compact ? 5 : 6), maxTextW);

    const pipStep = Math.floor(Math.min(compact ? 15 : 19, maxTextW / 4));
    const pipW = Math.max(7, pipStep - 3);
    const pipH = compact ? 4 : 5;
    const rowStep = compact ? 7 : 8;
    team.forEach((d, idx) => {
      const py = y + (compact ? 19 : 22) + idx * rowStep;
      ["hd", "ra", "la", "lg"].forEach((s, si) => {
        const ratio = d.hp[s] / d.maxHp[s];
        ctx.fillStyle = d.broken[s] ? "#475569" : ratio > 0.5 ? "#22c55e" : ratio > 0.25 ? "#facc15" : "#ef4444";
        ctx.fillRect(tx + si * pipStep, py, pipW, pipH);
      });
    });
  }

  // ============================================================
  // 100% UI-FREE MEADOW CUTOVER STAGE (ARTICULATED + PIXEL FX)
  // ============================================================
  renderCutoverStage(ctx, W, H) {
    const bg = this.assets.backgrounds.battle_meadow;
    const { attacker, slot, target, partStats } = this.pendingAction;
    const fromLeft = attacker.side === "player";
    const dir = fromLeft ? 1 : -1;
    const p = this.paceScale;

    let panFrac = fromLeft ? 0.0 : 1.0;
    if (this.phase === "pan") {
      const t = clamp01(this.phaseTime / (0.28 * p));
      panFrac = fromLeft ? t : 1 - t;
    } else if (this.phase === "impact" || this.phase === "wipe_out") {
      panFrac = fromLeft ? 1.0 : 0.0;
    }

    // Screen shake on impact!
    let shakeX = 0;
    let shakeY = 0;
    if (this.phase === "impact" && this.impactResult && !this.impactResult.evaded && !this.impactResult.isRepair) {
      const res = this.impactResult;
      const impactDur = (res.coreOverload ? 1.72 : 1.18) * p;
      const t = clamp01(this.phaseTime / impactDur);
      if (res.coreOverload && t >= 0.10 && t < 0.85) {
        const mag = 11 * (1 - (t - 0.10) / 0.75);
        shakeX = Math.round(Math.sin(t * 115) * mag);
        shakeY = Math.round(Math.cos(t * 92) * mag * 0.6);
      } else if (t >= 0.13 && t < 0.42) {
        const mag = (res.brokeLimb ? 11 : 7) * (1 - (t - 0.13) / 0.29);
        shakeX = Math.round(Math.sin(t * 95) * mag);
        shakeY = Math.round(Math.cos(t * 78) * mag * 0.5);
      }
    }

    const srcW = bg.width * 0.78;
    const srcX = (bg.width - srcW) * panFrac;
    ctx.drawImage(bg, srcX, 0, srcW, bg.height, shakeX - 8, shakeY - 6, W + 16, H + 12);

    const spriteSize = Math.round(Math.min(W * 0.36, H * 0.58));
    const groundY = Math.round(H * 0.84);

    // ------------------------------------------------------------
    // SHOT 1: ATTACKER (Wind-up -> Fire/Strike -> Recoil)
    // ------------------------------------------------------------
    if (this.phase === "attack_anim") {
      const t = clamp01(this.phaseTime / (0.62 * p));
      const isMelee = partStats.style === "slash" || partStats.style === "bash";
      const isRepair = partStats.style === "repair";
      const baseAx = fromLeft ? W * 0.27 : W * 0.73;
      let ax = baseAx;
      let ay = groundY - spriteSize * 0.90;
      const pose = { frontSlot: slot };

      if (isMelee) {
        // Phase A (0..0.28): deep crouch & wind-up back
        // Phase B (0.28..0.72): explosive dash + speed-lines + afterimages + full forward slash/bash!
        // Phase C (0.72..1.00): landing follow-through
        if (t < 0.28) {
          const wt = t / 0.28;
          pose.bodyDy = wt * 9;
          pose.bodyRot = -0.20 * wt;
          pose.lg = { scaleY: 1 - wt * 0.08, dy: wt * 3 };
          if (slot === "hd") {
            pose.hd = { rot: -0.35 * wt, dx: -5 * wt };
            pose.la = { rot: 0.35 * wt };
            pose.ra = { rot: 0.35 * wt };
          } else {
            pose[slot] = { rot: -1.05 * wt, dx: -8 * wt, dy: -6 * wt };
            const off = slot === "la" ? "ra" : "la";
            pose[off] = { rot: 0.32 * wt };
          }
          // Launch dust behind feet
          this.drawFxFrame(ctx, this.assets.fx.dustPuff, wt, ax - dir * spriteSize * 0.22, groundY - 12, spriteSize * 0.32, spriteSize * 0.32, !fromLeft, 0.9);
        } else if (t < 0.74) {
          const st = (t - 0.28) / 0.46;
          this.drawSpeedLines(ctx, W, H, dir, 0.45 * (1 - st * 0.4));

          const dashDist = Math.sin(Math.min(1, st * 1.15) * (Math.PI / 2)) * W * 0.28;
          const leapY = Math.sin(st * Math.PI) * H * 0.16;
          ax = baseAx + dir * dashDist;
          ay -= leapY;

          const swing = -1.05 + Math.min(1, st * 1.55) * 1.95; // -1.05 -> +0.90 rad!
          pose.bodyRot = 0.22;
          pose.lg = { rot: -0.28, dx: -4 };
          if (slot === "hd") {
            pose.hd = { rot: 0.32, dx: 12 };
            pose.la = { rot: 0.55 };
            pose.ra = { rot: 0.55 };
          } else {
            pose[slot] = { rot: swing, dx: 12 * Math.sin(st * Math.PI), dy: 2 };
            const off = slot === "la" ? "ra" : "la";
            pose[off] = { rot: -0.45 };
          }

          // Translucent pixel afterimages trailing behind dashing melee droid!
          for (let g = 3; g >= 1; g--) {
            const ghostT = Math.max(0, st - g * 0.09);
            const gDash = Math.sin(Math.min(1, ghostT * 1.15) * (Math.PI / 2)) * W * 0.28;
            const gLeap = Math.sin(ghostT * Math.PI) * H * 0.16;
            ctx.save();
            ctx.globalAlpha = 0.26 - g * 0.06;
            ctx.filter = "brightness(1.35) saturate(1.4) hue-rotate(15deg)";
            this.drawArticulatedDroid(ctx, attacker.parts, attacker.broken, baseAx + dir * gDash, groundY - spriteSize * 0.90 - gLeap, spriteSize, fromLeft, pose);
            ctx.restore();
          }

          // Draw real attacker
          ctx.drawImage(this.assets.edges.shadow_ellipse, ax - spriteSize * 0.30, groundY - 12, spriteSize * 0.60, 22);
          this.drawArticulatedDroid(ctx, attacker.parts, attacker.broken, ax, ay, spriteSize, fromLeft, pose);

          // Real 3-frame pixel-art slash_arc.png right across the strike zone!
          if (st > 0.18) {
            const slT = clamp01((st - 0.18) / 0.68);
            const sx = ax + dir * spriteSize * 0.42;
            const sy = ay + spriteSize * 0.44;
            const slSz = Math.round(spriteSize * 0.88);
            this.drawFxFrame(ctx, this.assets.fx.slashArc, slT, sx, sy, slSz, slSz, !fromLeft, 1);
            if (partStats.style === "bash") {
              this.drawFxFrame(ctx, this.assets.fx.hitSparks, slT, sx + dir * spriteSize * 0.08, sy, spriteSize * 0.56, spriteSize * 0.56, !fromLeft, 0.95);
            }
          }
          return;
        } else {
          // Follow-through landing
          const ft = (t - 0.74) / 0.26;
          ax = baseAx + dir * W * 0.28;
          pose.bodyRot = 0.18 * (1 - ft * 0.5);
          pose.bodyDy = 6 * (1 - ft);
          if (slot !== "hd") pose[slot] = { rot: 0.82 * (1 - ft * 0.3), dx: 6 * (1 - ft * 0.5) };
          this.drawFxFrame(ctx, this.assets.fx.dustPuff, ft, ax - dir * spriteSize * 0.18, groundY - 10, spriteSize * 0.34, spriteSize * 0.34, !fromLeft, 0.85);
        }
      } else if (isRepair) {
        // Support / Repair cast
        const pulse = Math.sin(t * Math.PI);
        pose.bodyDy = -pulse * 8;
        pose.bodyRot = -0.06 * pulse;
        if (slot === "hd") pose.hd = { rot: -0.20 * pulse, dy: -4 * pulse };
        else pose[slot] = { rot: -0.58 * pulse, dy: -6 * pulse };
        ctx.drawImage(this.assets.edges.shadow_ellipse, ax - spriteSize * 0.32, groundY - 12, spriteSize * 0.64, 24);
        this.drawArticulatedDroid(ctx, attacker.parts, attacker.broken, ax, ay, spriteSize, fromLeft, pose);
        this.drawFxFrame(ctx, this.assets.fx.repairPulse, t, ax, ay + spriteSize * 0.44, spriteSize * 0.96, spriteSize * 0.96, false, 0.95);
        return;
      } else {
        // Ranged: Brace -> Aim + Charge Glint -> Fire + Muzzle Flash + Recoil Kickback + Projectiles!
        if (t < 0.30) {
          const wt = t / 0.30;
          pose.bodyDy = wt * 4;
          pose.bodyRot = 0.06 * wt;
          pose.lg = { scaleY: 1 - wt * 0.05 };
          if (slot === "hd") pose.hd = { rot: -0.18 * wt, dx: 4 * wt };
          else pose[slot] = { rot: -0.36 * wt, dx: 7 * wt, dy: -3 * wt };
        } else {
          const ft = (t - 0.30) / 0.70;
          const kick = Math.sin(Math.min(1, ft * 2.8) * Math.PI);
          pose.bodyDx = -11 * kick;
          pose.bodyRot = -0.16 * kick;
          pose.bodyDy = 3 * (1 - ft * 0.5);
          if (slot === "hd") {
            pose.hd = { rot: -0.26 * kick, dx: -8 * kick };
          } else {
            pose[slot] = { rot: -0.36 - 0.34 * kick, dx: 6 - 14 * kick, dy: -4 };
          }
        }
      }

      ctx.drawImage(this.assets.edges.shadow_ellipse, ax - spriteSize * 0.32, groundY - 12, spriteSize * 0.64, 24);
      this.drawArticulatedDroid(ctx, attacker.parts, attacker.broken, ax, ay, spriteSize, fromLeft, pose);

      // Muzzle coordinates aligned to attacking slot (hd higher, arms at barrel level)
      const muzzleX = ax + dir * spriteSize * (slot === "hd" ? 0.28 : 0.42);
      const muzzleY = ay + spriteSize * (slot === "hd" ? 0.26 : 0.44);

      if (!isMelee && !isRepair) {
        if (t >= 0.14 && t < 0.31) {
          // Crisp charge glint on weapon barrel/optic before firing
          const gt = (t - 0.14) / 0.17;
          this.drawFxFrame(ctx, this.assets.fx.hitSparks, gt, muzzleX, muzzleY, spriteSize * 0.32, spriteSize * 0.32, !fromLeft, 0.9);
        } else if (t >= 0.30) {
          const ft = (t - 0.30) / 0.70;
          // Braced foot dust from recoil kickback
          if (ft < 0.55) {
            this.drawFxFrame(ctx, this.assets.fx.dustPuff, ft / 0.55, ax - dir * spriteSize * 0.24, groundY - 10, spriteSize * 0.30, spriteSize * 0.30, !fromLeft, 0.85);
          }
          // 3-frame pixel-art muzzle_flash.png!
          if (ft < 0.42) {
            const mfSz = Math.round(spriteSize * 0.44);
            this.drawFxFrame(ctx, this.assets.fx.muzzleFlash, ft / 0.42, muzzleX + dir * mfSz * 0.22, muzzleY, mfSz, mfSz, !fromLeft, 1);
          }
          // Launch real pixel-art projectiles!
          const count = partStats.style === "laser" ? 1 : 3;
          for (let i = 0; i < count; i++) {
            const pt = ft - i * 0.13;
            if (pt > 0) {
              const px = muzzleX + dir * pt * W * 0.92;
              const py = muzzleY + (count > 1 ? (i - 1) * 18 : 0);
              this.drawProjectileSprite(ctx, px, py, partStats.style, dir, spriteSize);
            }
          }
        }
      }
      return;
    }

    // ------------------------------------------------------------
    // CAMERA PAN ACROSS MEADOW
    // ------------------------------------------------------------
    if (this.phase === "pan") {
      const t = clamp01(this.phaseTime / (0.28 * p));
      const isMelee = partStats.style === "slash" || partStats.style === "bash";
      const py = H * 0.50;
      if (isMelee) {
        this.drawSpeedLines(ctx, W, H, dir, 0.42);
        const px = fromLeft ? W * (0.12 + t * 0.76) : W * (0.88 - t * 0.76);
        const slSz = Math.round(spriteSize * 0.75);
        this.drawFxFrame(ctx, this.assets.fx.slashArc, t, px, py, slSz, slSz, !fromLeft, 0.95);
      } else if (partStats.style !== "repair") {
        const count = partStats.style === "laser" ? 1 : 3;
        for (let i = 0; i < count; i++) {
          const px = fromLeft ? W * (0.16 + t * 0.70) - i * 54 : W * (0.84 - t * 0.70) + i * 54;
          const oy = count > 1 ? (i - 1) * 18 : 0;
          if (partStats.style === "missile") {
            this.drawFxFrame(ctx, this.assets.fx.dustPuff, (t * 2 + i * 0.3) % 1, px - dir * 32, py + oy, 30, 30, !fromLeft, 0.75);
          }
          this.drawProjectileSprite(ctx, px, py + oy, partStats.style, dir, spriteSize);
        }
      }
      return;
    }

    // ------------------------------------------------------------
    // SHOT 2: DEFENDER IMPACT (Incoming -> Hit-Stop -> Boom -> Flying Broken Part!)
    // ------------------------------------------------------------
    const res = this.impactResult;
    const impactDur = (res.coreOverload ? 1.72 : 1.18) * p;
    const t = clamp01(this.phaseTime / impactDur);
    const defOnRight = fromLeft;
    const defFaceRight = !defOnRight;
    const hitStart = res.isRepair ? 0.0 : 0.11;
    const hitStopEnd = 0.17; // ~60ms crisp hit-stop freeze!
    const inHitStop = !res.evaded && !res.isRepair && t >= hitStart && t < hitStopEnd;

    let dx = defOnRight ? W * 0.73 : W * 0.27;
    let dy = groundY - spriteSize * 0.90;
    const defPose = {};

    const limbOff = LIMB_HIT_OFFSETS[res.hitSlot] || { x: 0, y: 0 };
    const hitX = dx + limbOff.x * spriteSize * (defOnRight ? -1 : 1);
    const hitY = dy + spriteSize * (0.50 + limbOff.y);

    // Defender knockback / dodge evade / Core Overload shudder
    if (res.evaded) {
      if (t >= 0.06 && t < 0.62) {
        const et = (t - 0.06) / 0.56;
        const evadeCurve = Math.sin(et * Math.PI);
        dx += (defOnRight ? 54 : -54) * evadeCurve;
        defPose.bodyRot = -0.24 * evadeCurve;
        defPose.bodyDy = -10 * evadeCurve;
        defPose.lg = { rot: 0.26 * evadeCurve };
        defPose.la = { rot: -0.35 * evadeCurve };
        defPose.ra = { rot: 0.35 * evadeCurve };
      }
    } else if (!res.isRepair && t >= hitStart) {
      if (res.coreOverload && t < 0.82) {
        const ct = (t - hitStart) / (0.82 - hitStart);
        dx += Math.sin(ct * 92) * 14 * (1 - ct);
        dy += Math.cos(ct * 74) * 6 * (1 - ct);
        defPose.bodyRot = -0.26 * (1 - ct * 0.4);
        defPose.hd = { rot: -0.35 };
        defPose.la = { rot: -0.55 };
        defPose.ra = { rot: 0.55 };
      } else if (t < 0.48) {
        const kt = inHitStop ? 0.15 : (t - hitStart) / (0.48 - hitStart);
        const recoil = Math.sin(Math.min(1, kt * 1.4) * Math.PI);
        dx += (defOnRight ? 18 : -18) * recoil;
        defPose.bodyRot = -0.24 * recoil;
        defPose.hd = { rot: -0.38 * recoil };
        defPose.la = { rot: -0.42 * recoil };
        defPose.ra = { rot: 0.42 * recoil };
      }
    }

    // Shadow
    ctx.drawImage(this.assets.edges.shadow_ellipse, dx - spriteSize * 0.32, groundY - 12, spriteSize * 0.64, 24);

    // Before impact lands (t < hitStart), show pre-break armor; once hit lands, snap immediately to bare exo!
    const activeBroken = t < hitStart && res.preBroken ? res.preBroken : target.broken;

    // Draw articulated defender PNGs with hit-flash
    ctx.save();
    if (res.coreOverload && t >= hitStart && t < 0.80 && Math.floor(t * 24) % 2 === 0) {
      ctx.filter = "brightness(2.2) saturate(2.6) hue-rotate(-22deg)";
    } else if (!res.evaded && !res.isRepair && (inHitStop || (t >= hitStart && t < 0.28 && Math.floor(t * 32) % 2 === 0))) {
      ctx.filter = res.brokeLimb ? "brightness(2.0) saturate(2.4) hue-rotate(-28deg)" : "brightness(2.3)";
    }
    if (res.coreOverload && t > 0.74) {
      ctx.globalAlpha = Math.max(0.28, 1 - (t - 0.74) / 0.26);
    }
    this.drawArticulatedDroid(ctx, target.parts, activeBroken, dx, dy, spriteSize, defFaceRight, defPose);
    ctx.restore();

    // Incoming projectile / melee slash before impact (t: 0..hitStart + 0.05)
    const isMelee = partStats.style === "slash" || partStats.style === "bash";
    if (!res.isRepair && t < hitStart + 0.06) {
      const it = clamp01(t / hitStart);
      if (isMelee) {
        const slSz = Math.round(spriteSize * 0.92);
        this.drawFxFrame(ctx, this.assets.fx.slashArc, clamp01(t / (hitStart + 0.08)), hitX, hitY, slSz, slSz, !fromLeft, 1);
      } else {
        const startX = fromLeft ? -40 : W + 40;
        const px = startX + (hitX - startX) * it;
        const py = hitY + (1 - it) * -14;
        this.drawProjectileSprite(ctx, px, py, partStats.style, dir, spriteSize);
      }
    }

    // Evade dust & graze sparks
    if (res.evaded && t >= 0.06 && t < 0.56) {
      const et = (t - 0.06) / 0.50;
      this.drawFxFrame(ctx, this.assets.fx.dustPuff, et, (defOnRight ? W * 0.73 : W * 0.27), groundY - 12, spriteSize * 0.36, spriteSize * 0.36, defOnRight, 0.9);
      if (et < 0.55) {
        this.drawFxFrame(ctx, this.assets.fx.hitSparks, et / 0.55, hitX - dir * spriteSize * 0.10, hitY, spriteSize * 0.42, spriteSize * 0.42, !fromLeft, 0.85);
      }
    }

    // Repair shimmer over healed droid
    if (res.isRepair && t < 0.75) {
      this.drawFxFrame(ctx, this.assets.fx.repairPulse, t / 0.75, dx, dy + spriteSize * 0.45, spriteSize * 1.0, spriteSize * 1.0, false, 0.95);
    }

    // Real 5-frame pixel-art impact_boom.png + hit_sparks.png!
    if (!res.evaded && !res.isRepair && t >= hitStart) {
      if (res.coreOverload) {
        const blasts = [
          { delay: 0.00, ox: 0.00, oy: 0.24, r: 0.72 },
          { delay: 0.10, ox: -0.22, oy: 0.44, r: 0.66 },
          { delay: 0.20, ox: 0.24, oy: 0.38, r: 0.68 },
          { delay: 0.31, ox: -0.10, oy: 0.62, r: 0.74 },
          { delay: 0.42, ox: 0.02, oy: 0.40, r: 1.02 },
        ];
        for (const b of blasts) {
          const bt = (t - hitStart - b.delay) / 0.44;
          if (bt > 0 && bt < 1) {
            const sz = Math.round(spriteSize * b.r);
            this.drawFxFrame(ctx, this.assets.fx.impactBoom, bt, dx + b.ox * spriteSize, dy + b.oy * spriteSize, sz, sz, false, 1);
          }
        }
      } else if (res.brokeLimb) {
        const bt = (t - hitStart) / 0.62;
        if (bt > 0 && bt < 1) {
          const sz = Math.round(spriteSize * 0.88);
          this.drawFxFrame(ctx, this.assets.fx.impactBoom, bt, hitX, hitY, sz, sz, false, 1);
        }
        const st = (t - hitStart) / 0.34;
        if (st > 0 && st < 1) {
          this.drawFxFrame(ctx, this.assets.fx.hitSparks, st, hitX, hitY, spriteSize * 0.66, spriteSize * 0.66, !fromLeft, 1);
        }
      } else {
        const bt = (t - hitStart) / 0.42;
        if (bt > 0 && bt < 1) {
          const sz = Math.round(spriteSize * 0.62);
          this.drawFxFrame(ctx, this.assets.fx.impactBoom, bt, hitX, hitY, sz, sz, false, 0.96);
        }
        const st = (t - hitStart) / 0.28;
        if (st > 0 && st < 1) {
          this.drawFxFrame(ctx, this.assets.fx.hitSparks, st, hitX, hitY, spriteSize * 0.56, spriteSize * 0.56, !fromLeft, 1);
        }
      }
    }

    // FLYING BROKEN PNG PARTS! Physically blasted spinning through the air on gravity arc!
    if (res.flyingParts && res.flyingParts.length > 0 && t >= hitStart) {
      const flyDir = defOnRight ? 1 : -1;
      for (const fp of res.flyingParts) {
        const ft = (t - hitStart - (fp.delay || 0)) / 0.78;
        if (ft <= 0 || ft >= 1.15) continue;
        const img = this.assets.droids[fp.arch]?.[fp.slot];
        if (!img) continue;
        const piv = PART_PIVOTS[fp.slot] || { x: 64, y: 64 };
        const scale = spriteSize / 128;
        const flipX = shouldFlipComposite(target.parts, defFaceRight);

        const startX = dx + (flipX ? (64 - piv.x) : (piv.x - 64)) * scale;
        const startY = dy + piv.y * scale;
        const fx = startX + flyDir * fp.vx * spriteSize * ft * 1.45;
        const fy = startY + fp.vy * spriteSize * ft + 0.5 * (spriteSize * 3.1) * ft * ft;
        const rot = fp.spin * ft * flyDir;

        // Trailing smoke puff behind spinning broken part
        if (ft < 0.75) {
          this.drawFxFrame(ctx, this.assets.fx.dustPuff, (ft * 2.2) % 1, fx - flyDir * 12, fy + 6, spriteSize * 0.26, spriteSize * 0.26, false, 0.75 * (1 - ft));
        }

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = ft > 0.85 ? Math.max(0, 1 - (ft - 0.85) / 0.30) : 1;
        ctx.translate(Math.round(fx), Math.round(fy));
        ctx.rotate(rot);
        if (flipX) ctx.scale(-1, 1);
        ctx.scale(scale, scale);
        ctx.drawImage(img, -piv.x, -piv.y, 128, 128);
        ctx.restore();
      }
    }

    // Crisp Callout Banner & Limb-Anchored Damage Number (appear right as hit lands!)
    if (t >= hitStart) {
      const ct = clamp01((t - hitStart) / 0.22);
      ctx.save();
      if (res.coreOverload) {
        const pulse = 1 + Math.sin(t * 28) * 0.04;
        ctx.translate(W * 0.5, H * 0.14);
        ctx.scale(pulse, pulse);
        ctx.font = `900 ${Math.round(Math.min(H * 0.095, W * 0.105))}px "Impact", "Arial Black", "Courier New", monospace`;
        ctx.textAlign = "center";
        ctx.lineWidth = Math.max(5, Math.round(Math.min(W, H) * 0.012));
        ctx.strokeStyle = "#0f172a";
        ctx.strokeText("CORE OVERLOAD!", 0, 0, W - 24);
        const grad = ctx.createLinearGradient(0, -34, 0, 14);
        grad.addColorStop(0, "#fef08a");
        grad.addColorStop(0.55, "#facc15");
        grad.addColorStop(1, "#f97316");
        ctx.fillStyle = grad;
        ctx.fillText("CORE OVERLOAD!", 0, 0, W - 24);
      } else {
        const calloutSz = Math.round(Math.min(H * 0.068, W * 0.082));
        const calloutX = Math.max(W * 0.28, Math.min(W * 0.72, dx));
        ctx.font = `900 ${calloutSz}px "Courier New", monospace`;
        ctx.textAlign = "center";
        ctx.lineWidth = Math.max(4, Math.round(calloutSz * 0.14));
        ctx.strokeStyle = "#0f172a";
        ctx.strokeText(res.callout, calloutX, dy - 10, W * 0.56);
        ctx.fillStyle = res.calloutColor;
        ctx.fillText(res.callout, calloutX, dy - 10, W * 0.56);
      }
      ctx.restore();

      ctx.save();
      const popY = dy + spriteSize * 0.48 - ct * 20;
      const dmgX = dx + (defOnRight ? -spriteSize * 0.18 : spriteSize * 0.18);
      ctx.font = `900 ${Math.round(Math.min(H * 0.088, W * 0.115))}px "Courier New", monospace`;
      ctx.textAlign = "center";
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText(res.damage, dmgX, popY);
      ctx.fillStyle = res.dmgColor;
      ctx.fillText(res.damage, dmgX, popY);
      ctx.restore();
    }

    // Smoothly draining HP bars synced to the zip SFX!
    const drainDur = res.coreOverload ? 0.76 : 0.42;
    const drainT = t < hitStart ? 0 : clamp01((this.phaseTime - hitStart * impactDur) / drainDur);
    const displayHp = {};
    for (const s of ["hd", "ra", "la", "lg"]) {
      const fromVal = res.prevHpMap ? res.prevHpMap[s] : target.hp[s];
      const toVal = target.hp[s];
      displayHp[s] = Math.round(fromVal + (toVal - fromVal) * drainT);
    }

    const barsX = defOnRight ? W * 0.06 : W * 0.56;
    this.drawFloatingPartBars(ctx, barsX, H * 0.18, W * 0.38, H * 0.66, target, res.hitSlot, displayHp);
  }

  // ============================================================
  // PIXEL-ART FX SPRITESHEET HELPERS
  // ============================================================
  drawFxFrame(ctx, frames, normT, cx, cy, w, h, flipX = false, alpha = 1) {
    if (!frames || !frames.length) return;
    const idx = Math.min(frames.length - 1, Math.max(0, Math.floor(clamp01(normT) * frames.length)));
    const img = frames[idx];
    if (!img) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp01(alpha);
    ctx.translate(Math.round(cx), Math.round(cy));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, Math.round(-w / 2), Math.round(-h / 2), Math.round(w), Math.round(h));
    ctx.restore();
  }

  drawProjectileSprite(ctx, x, y, style, dir, spriteSize) {
    const fx = this.assets.fx;
    let img = fx.projBolt;
    let w = Math.round(spriteSize * 0.34);
    let h = Math.round(w * (16 / 36));
    if (style === "missile") {
      img = fx.projMissile;
      w = Math.round(spriteSize * 0.38);
      h = Math.round(w * (20 / 40));
    } else if (style === "laser") {
      img = fx.projBeam;
      w = Math.round(spriteSize * 0.68);
      h = Math.round(w * (20 / 64));
    }
    if (!img) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    if (dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(img, Math.round(-w / 2), Math.round(-h / 2), w, h);
    ctx.restore();
  }

  drawSpeedLines(ctx, W, H, dir, alpha = 0.4) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ffffff";
    const tShift = (this.phaseTime * 1400) % W;
    for (let i = 0; i < 12; i++) {
      const ly = Math.round(((i + 0.5) / 12) * H);
      const len = 90 + (i % 3) * 70;
      const lx = dir > 0
        ? ((i * 197 + tShift) % (W + len)) - len
        : W - (((i * 197 + tShift) % (W + len)) - len);
      ctx.fillRect(Math.round(lx), ly, len, i % 2 === 0 ? 3 : 2);
    }
    ctx.restore();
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

      this.drawPartSilhouetteIcon(ctx, x, ry + 2, r.slot, isHit, droid.broken[r.slot]);

      const bx = x + 46;
      const by = ry + 10;
      const bw = Math.max(120, w - 58);
      const bh = 18;

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(bx + 26, by + 2, bw - 28, bh - 4);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(bx + 1, by + 1, 24, bh - 2);
      ctx.fillStyle = "#0f172a";
      ctx.font = '900 11px "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HP", bx + 13, by + bh / 2 + 0.5);

      const fillW = Math.round((bw - 30) * ratio);
      if (fillW > 0) {
        ctx.fillStyle = ratio > 0.5 ? "#22c55e" : ratio > 0.25 ? "#facc15" : "#ef4444";
        ctx.fillRect(bx + 27, by + 3, fillW, bh - 6);
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.fillRect(bx + 27, by + 3, fillW, 3);
      }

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
    const base = isBroken ? "#475569" : "#3b82f6";
    const hi = isBroken ? "#ef4444" : "#38bdf8";
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x + 8, y, 18, 12);
    ctx.fillRect(x + 6, y + 11, 22, 14);
    ctx.fillRect(x, y + 12, 8, 14);
    ctx.fillRect(x + 26, y + 12, 8, 14);
    ctx.fillRect(x + 6, y + 24, 9, 12);
    ctx.fillRect(x + 19, y + 24, 9, 12);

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

  renderSlitWipe(ctx, W, H, progress) {
    const barH = Math.ceil((H / 2) * Math.min(1, progress * 1.15));
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);
  }
}
