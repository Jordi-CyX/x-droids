// X Droids Alpha 1.3 — Tactical 2D Side-View CrossBattle Engine
// 1. Clean, calm, low-detail 2D side-view running track with true 4-frame 2D side-profile sprites
// 2. Choose part at START line -> part speed (FAST/MED/SLOW) + Legs determine run & cooldown time
// 3. 05:00 countdown timer ticks ONLY while droids are running; ZERO health bars outside attack cutover
// 4. AIM parts pick enemy bot + target part (with ARMOR GUARD Head-snipe nerf while arms are intact)
// 5. Cooldown vulnerability (0% evade +25% dmg), limited Head ammo, real Repair & Shield roles!

import { ARCHETYPES, TERRAINS, getPartStats, getTerrainBonus } from "./data.js";

const PIXEL_FONT = '"Silkscreen", "Pixelify Sans", "Courier New", monospace';

// Archetypes whose raw 128x128 modular cutover PNG art naturally faces LEFT
const COMPOSITE_FACES_LEFT = new Set(["grave", "aries", "valkyr", "pincer", "zeta"]);

// Canonical 128x128 joint pivot coordinates shared by all 8 droid archetypes & exo (for cutover)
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

function makeCombatant(def, side, lane, idx, terrainId = "MEADOW", isLeader = false) {
  const parts = { ...def.parts };
  const scale = def.scale || 1.0;
  const hd = getPartStats(parts.hd, "hd");
  const la = getPartStats(parts.la, "la");
  const ra = getPartStats(parts.ra, "ra");
  const lg = getPartStats(parts.lg, "lg");
  const maxHeadAmmo = hd.maxAmmo || 3;
  const legType = lg.type || "Biped";
  const terrainMod = getTerrainBonus(terrainId, legType);

  return {
    id: `${side}-${idx}`,
    name: def.name || ARCHETYPES[parts.hd]?.name || "X Droid",
    side, // "player" | "enemy"
    lane, // 0, 1, 2
    isLeader: Boolean(def.isLeader ?? isLeader),
    parts,
    legType,
    terrainMod,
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
    progress: 0.0, // 0.0 = COMMAND line, 1.0 = CENTER ACTION LINE
    state: "ready", // "ready" | "advance" | "cooldown"
    baseSpeed: lg.speed * terrainMod.spd * (side === "player" ? 0.27 : 0.25),
    coolMult: 1.0,
    queuedAction: null, // { slot, targetId, aimSlot, partStats }
    headAmmo: maxHeadAmmo,
    maxHeadAmmo,
    guardActive: false,
    guardCharges: 0,
    guardSlot: null,
    shieldBannerTime: 0,
    berserkCooldown: false,
    empTimer: 0,
    scanBannerTime: 0,
    overdrive: 0,
    chargeAuraTime: 0,
    chargeBannerTime: 0,
    chargeBannerText: "",
    sparkPhase: idx * 2.1,
    startDelay: side === "enemy" ? idx * 0.22 : 0,
    stepPhase: idx * 1.3,
    lastRunFrame: -1,
    dustTimer: idx * 0.09,
    isPlayerControlled: side === "player",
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
    this.terrainId = config.terrain && TERRAINS[config.terrain] ? config.terrain : "MEADOW";
    this.terrain = TERRAINS[this.terrainId];

    const lanesForCount = (n) => (n === 1 ? [1] : n === 2 ? [0, 2] : [0, 1, 2]);
    const pLanes = lanesForCount(config.playerTeam.length);
    const eLanes = lanesForCount(config.enemyTeam.length);

    const enemyLeaderIdx =
      config.enemyTeam.findIndex((d) => d.isLeader) >= 0
        ? config.enemyTeam.findIndex((d) => d.isLeader)
        : config.enemyTeam.length > 1
        ? Math.floor(Math.random() * config.enemyTeam.length)
        : 0;

    this.droids = [
      ...config.playerTeam.map((d, i) => makeCombatant(d, "player", pLanes[i], i, this.terrainId, i === 0)),
      ...config.enemyTeam.map((d, i) => makeCombatant(d, "enemy", eLanes[i], i, this.terrainId, i === enemyLeaderIdx)),
    ];

    this.enemyLeaderRevealed = config.enemyTeam.length <= 1;
    this.teamScanBuff = { player: 0, enemy: 0 };
    this.gbaLog = {
      speaker: "CROSSBATTLE",
      text: `TERRAIN: ${this.terrain.label}! ${this.terrain.desc}.`,
    };
    this.cb.onCombatLog?.(this.gbaLog.speaker, this.gbaLog.text, this.terrain.label);

    this.timeLeft = 300.0; // 05:00 countdown (ticks ONLY during "running"!)
    this.phase = "running"; // "running" | "choose" | "callout" | "wipe_in" | "attack_anim" | "pan" | "impact" | "wipe_out" | "time_up" | "ended"
    this.phaseTime = 0;
    this.activeChooser = null;
    this.activeAttacker = null;
    this.selectedTargetId = null;
    this.pendingAction = null;
    this.impactResult = null;
    this.partBreakTriggered = false;
    this.startBannerTime = 0.72;
    this.fieldDust = []; // { lane, side, progress, age, life, dir, scale }
    const totalDroids = this.droids.length;
    this.paceScale = totalDroids >= 5 ? 0.68 : totalDroids > 2 ? 0.82 : 1.0;
    this.fieldSpeedMult = totalDroids >= 5 ? 1.32 : totalDroids > 2 ? 1.16 : 1.0;
    this.isRivalTutorial = Boolean(config.isRivalTutorial);
  }

  getLiving(side) {
    return this.droids.filter((d) => d.side === side && !d.ko);
  }

  getEnemies() {
    return this.droids.filter((d) => d.side === "enemy");
  }

  getDroidById(id) {
    return this.droids.find((d) => d.id === id);
  }

  getLeader(side) {
    return this.droids.find((d) => d.side === side && d.isLeader) || this.droids.find((d) => d.side === side);
  }

  setGbaLog(text, speaker = "CROSSBATTLE") {
    this.gbaLog = { speaker, text };
    this.cb.onCombatLog?.(speaker, text, this.terrain.label);
  }

  revealEnemyLeader(source = "analyse") {
    const leader = this.getLeader("enemy");
    if (!leader) return leader;
    const wasHidden = !this.enemyLeaderRevealed;
    this.enemyLeaderRevealed = true;
    if (wasHidden) {
      this.setGbaLog(
        source === "scan"
          ? `TACTICAL SCAN locked! Enemy LEADER is ${leader.name.toUpperCase()} — destroy its HEAD to win!`
          : `ANALYSE complete! Enemy LEADER revealed: ${leader.name.toUpperCase()}!`,
        source === "scan" ? "TACTICAL SCAN" : "ANALYSE"
      );
    }
    return leader;
  }

  getUsableSlots(droid) {
    return ["hd", "la", "ra"].filter((s) => {
      if (droid.broken[s]) return false;
      if (s === "hd" && droid.headAmmo <= 0) return false;
      return true;
    });
  }

  isHeadGuarded(target) {
    if (!target) return false;
    return !target.broken.la || !target.broken.ra;
  }

  update(dt) {
    this.phaseTime += dt;

    if (this.phase === "time_up") {
      if (this.phaseTime >= 1.35) {
        this.resolveTimeUp();
      }
      return;
    }

    if (this.phase === "ended") return;

    if (this.phase === "running") {
      if (this.startBannerTime > 0) {
        this.startBannerTime = Math.max(0, this.startBannerTime - dt);
        return;
      }

      // Check if any player droid is waiting at START line to pick an action
      const readyPlayer = this.droids.find((d) => !d.ko && d.isPlayerControlled && d.state === "ready");
      if (readyPlayer) {
        this.openCommandFor(readyPlayer);
        return;
      }

      // Assign AI actions immediately for any ready enemy/AI droid
      for (const d of this.droids) {
        if (d.ko || d.isPlayerControlled || d.state !== "ready") continue;
        if (d.startDelay > 0) {
          d.startDelay = Math.max(0, d.startDelay - dt);
          continue;
        }
        this.pickAiAction(d);
      }

      // Countdown timer ticks ONLY while droids are actively running!
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.phase = "time_up";
        this.phaseTime = 0;
        this.cb.onHideCommand?.();
        this.cb.onSfx?.("reticle");
        return;
      }

      // Tick team SCAN buffs
      if (this.teamScanBuff.player > 0) this.teamScanBuff.player = Math.max(0, this.teamScanBuff.player - dt);
      if (this.teamScanBuff.enemy > 0) this.teamScanBuff.enemy = Math.max(0, this.teamScanBuff.enemy - dt);

      // Update running-field dust puffs
      for (let i = this.fieldDust.length - 1; i >= 0; i--) {
        const p = this.fieldDust[i];
        p.age += dt;
        if (p.age >= p.life) this.fieldDust.splice(i, 1);
      }

      for (const d of this.droids) {
        if (d.ko) continue;
        if (d.shieldBannerTime > 0) d.shieldBannerTime = Math.max(0, d.shieldBannerTime - dt);
        if (d.scanBannerTime > 0) d.scanBannerTime = Math.max(0, d.scanBannerTime - dt);
        if (d.chargeAuraTime > 0) d.chargeAuraTime = Math.max(0, d.chargeAuraTime - dt);
        if (d.chargeBannerTime > 0) d.chargeBannerTime = Math.max(0, d.chargeBannerTime - dt);
        d.sparkPhase += dt * 4.5;
        if (d.empTimer > 0) {
          d.empTimer = Math.max(0, d.empTimer - dt);
          continue; // Frozen on track while EMP-stunned!
        }
        if (d.state === "ready") continue;

        const legMult = d.broken.lg ? 0.55 : 1.0;
        const archId = d.parts.hd || "crosser";
        const isTank = archId === "grave";
        const isHover = archId === "valkyr";

        if (d.state === "advance") {
          const partStats = d.queuedAction?.partStats;
          const chargeMult = partStats?.chargeMult || 1.0;
          const speedTier = partStats?.speedTier || "MED";
          const tierBoost = speedTier === "FAST" ? 1.24 : speedTier === "SLOW" ? 0.84 : 1.0;
          const runRate = d.baseSpeed * chargeMult * this.fieldSpeedMult * legMult;

          // Tie 4-frame animation speed dynamically to real velocity, speedTier & leg damage
          const velNorm = Math.max(0.45, Math.min(2.1, runRate / 0.28));
          const limpFactor = d.broken.lg ? 0.78 : 1.0;
          const animFps = (6.8 + velNorm * 5.2) * tierBoost * limpFactor;
          d.stepPhase += dt * animFps;
          d.progress += runRate * dt;

          // Stride-synced dust puffs on authentic contact / exhaust frames
          const curFrame = Math.floor(d.stepPhase) % 4;
          if (curFrame !== d.lastRunFrame) {
            d.lastRunFrame = curFrame;
            const isContactFrame = isTank || isHover
              ? (curFrame === 1 || curFrame === 3)
              : (curFrame === 0 || curFrame === 2);
            if (isContactFrame) {
              this.fieldDust.push({
                lane: d.lane,
                side: d.side,
                progress: Math.max(0, d.progress - (isTank ? 0.048 : 0.032)),
                age: 0,
                life: isHover ? 0.26 : isTank ? 0.42 : 0.34,
                dir: d.side === "player" ? -1 : 1,
                scale: isHover
                  ? 0.52 + Math.random() * 0.16
                  : isTank
                    ? 0.92 + Math.random() * 0.24
                    : (speedTier === "FAST" ? 0.84 : 0.72) + Math.random() * 0.22,
                alphaMult: isHover ? 0.58 : 0.95,
              });
            }
          }

          if (d.progress >= 1.0) {
            d.progress = 1.0;
            this.executeQueuedAtCenter(d);
            return;
          }
        } else if (d.state === "cooldown") {
          const coolMult = d.coolMult || 1.0;
          const backRate = d.baseSpeed * coolMult * 1.12 * this.fieldSpeedMult * legMult;
          const velNorm = Math.max(0.45, Math.min(1.9, backRate / 0.28));
          const limpFactor = d.broken.lg ? 0.75 : 1.0;
          d.stepPhase += dt * (6.0 + velNorm * 4.4) * limpFactor;
          d.progress -= backRate * dt;

          // Subtle light stride dust while retreating on cooldown
          const curFrame = Math.floor(d.stepPhase) % 4;
          if (curFrame !== d.lastRunFrame) {
            d.lastRunFrame = curFrame;
            if (curFrame === 0 || (isTank && curFrame === 2)) {
              this.fieldDust.push({
                lane: d.lane,
                side: d.side,
                progress: Math.min(1, d.progress + 0.025),
                age: 0,
                life: 0.26,
                dir: d.side === "player" ? 1 : -1,
                scale: isHover ? 0.42 : 0.58 + Math.random() * 0.14,
                alphaMult: 0.55,
              });
            }
          }

          if (d.progress <= 0.0) {
            d.progress = 0.0;
            d.state = "ready";
            d.berserkCooldown = false;
            d.lastRunFrame = -1;
            if (d.isPlayerControlled) {
              this.openCommandFor(d);
              return;
            } else {
              this.pickAiAction(d);
            }
          }
        }
      }
      return;
    }

    // Timer stays completely PAUSED during choose & all cutover phases!
    if (this.phase === "choose") return;

    const p = this.paceScale;
    if (this.phase === "callout") {
      if (this.phaseTime >= 0.38 * p) {
        this.phase = "wipe_in";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "wipe_in") {
      if (this.phaseTime >= 0.11 * Math.max(0.75, p)) {
        this.phase = "attack_anim";
        this.phaseTime = 0;
        const { attacker, partStats } = this.pendingAction;
        const moveLbl = (partStats.moveName || partStats.name || "STRIKE").toUpperCase();
        const tagNote = partStats.isOverdrive
          ? " [OVERDRIVE]"
          : partStats.berserk
          ? " [BERSERK]"
          : partStats.pierce
          ? " [PIERCE]"
          : partStats.emp
          ? " [EMP]"
          : "";
        const verb = partStats.type === "Repair" ? "activates" : partStats.style === "slash" || partStats.style === "bash" ? "charges" : "fires";
        this.setGbaLog(`${attacker.name.toUpperCase()} ${verb} ${moveLbl}!${tagNote}`, attacker.name.toUpperCase());
        const st = partStats.style;
        this.cb.onSfx?.(st === "slash" || st === "bash" ? "slash" : st === "repair" ? "heal" : "whoosh");
      }
      return;
    }

    if (this.phase === "attack_anim") {
      if (this.phaseTime >= 0.60 * p) {
        this.phase = "pan";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "pan") {
      if (this.phaseTime >= 0.26 * p) {
        this.applyImpact();
        this.phase = "impact";
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === "impact") {
      const dur = (this.impactResult?.coreOverload ? 1.65 : 1.15) * p;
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

  openCommandFor(droid) {
    const foes = this.getLiving("enemy");
    const allies = this.getLiving("player");
    if (foes.length === 0) return;

    // If all 3 attack/support slots are broken or out of ammo, auto-struggle with Head or Arm
    const usable = this.getUsableSlots(droid);
    if (usable.length === 0) {
      const fallback = ["la", "ra", "hd"].find((s) => !droid.broken[s]) || "hd";
      const stats = getPartStats(droid.parts[fallback], fallback);
      droid.queuedAction = { slot: fallback, targetId: foes[0].id, aimSlot: null, partStats: stats };
      droid.state = "advance";
      return;
    }

    this.activeChooser = droid;
    if (!this.selectedTargetId || !foes.some((f) => f.id === this.selectedTargetId)) {
      this.selectedTargetId = foes[0].id;
    }
    this.phase = "choose";
    this.phaseTime = 0;
    this.setGbaLog(
      `${droid.name.toUpperCase()} ready at COMMAND! (${droid.legType} Grade ${droid.terrainMod.grade}) Choose ATTACK, CHARGE, or ANALYSE.`,
      droid.name.toUpperCase()
    );
    this.cb.onSfx?.("reticle");
    this.cb.onShowCommand?.(droid, foes, allies, this.selectedTargetId);
  }

  pickAiAction(droid) {
    const foes = this.getLiving(droid.side === "player" ? "enemy" : "player");
    const allies = this.getLiving(droid.side);
    if (foes.length === 0) return;

    const usable = this.getUsableSlots(droid);
    const pool = usable.length ? usable : ["la", "ra", "hd"].filter((s) => !droid.broken[s]);
    const slot = pool.length ? pool[Math.floor(Math.random() * pool.length)] : "hd";
    const partStats = getPartStats(droid.parts[slot], slot);

    let target = foes[Math.floor(Math.random() * foes.length)];
    let aimSlot = null;

    if (partStats.type === "Repair") {
      // Heal the ally with lowest intact HP ratio
      const injured = [...allies].sort((a, b) => {
        const ra = (a.hp.hd + a.hp.la + a.hp.ra + a.hp.lg) / (a.maxHp.hd + a.maxHp.la + a.maxHp.ra + a.maxHp.lg);
        const rb = (b.hp.hd + b.hp.la + b.hp.ra + b.hp.lg) / (b.maxHp.hd + b.maxHp.la + b.maxHp.ra + b.maxHp.lg);
        return ra - rb;
      });
      target = injured[0] || droid;
    } else if (partStats.type === "Shield" || partStats.type === "Scan" || partStats.scan) {
      target = droid;
    } else if (partStats.aim) {
      // Smart AI: if enemy still has arms intact, prefer aiming at LA/RA/LG rather than guarded HD
      const intactArms = ["la", "ra", "lg"].filter((s) => !target.broken[s]);
      if (intactArms.length > 0 && Math.random() < 0.85) {
        aimSlot = intactArms[Math.floor(Math.random() * intactArms.length)];
      } else {
        aimSlot = "hd";
      }
    }

    droid.queuedAction = { slot, targetId: target.id, aimSlot, partStats };
    droid.state = "advance";
  }

  setSelectedTarget(targetId) {
    if (this.phase !== "choose") return;
    this.selectedTargetId = targetId;
    this.cb.onSfx?.("reticle");
    this.cb.onTargetChanged?.(this.selectedTargetId);
  }

  selectPlayerCommand(slot, targetId = null, aimSlot = null) {
    if (this.phase !== "choose" || !this.activeChooser) return;
    const droid = this.activeChooser;
    if (droid.broken[slot]) return;
    if (slot === "hd" && droid.headAmmo <= 0) return;

    const partStats = getPartStats(droid.parts[slot], slot);
    let resolvedTargetId = targetId || this.selectedTargetId;

    if (partStats.type === "Shield" || partStats.type === "Scan" || partStats.scan) {
      resolvedTargetId = droid.id;
    } else if (partStats.type === "Repair") {
      const ally = this.getDroidById(resolvedTargetId);
      if (!ally || ally.ko || ally.side !== "player") {
        const allies = this.getLiving("player");
        resolvedTargetId = (allies[0] || droid).id;
      }
    } else {
      const foe = this.getDroidById(resolvedTargetId);
      if (!foe || foe.ko || foe.side !== "enemy") {
        const foes = this.getLiving("enemy");
        if (!foes.length) return;
        resolvedTargetId = foes[0].id;
      }
    }

    const resolvedAim = partStats.aim && partStats.type !== "Repair" && partStats.type !== "Shield" && partStats.type !== "Scan" && !partStats.scan ? aimSlot : null;
    droid.queuedAction = {
      slot,
      targetId: resolvedTargetId,
      aimSlot: resolvedAim,
      partStats,
    };
    droid.state = "advance";
    this.activeChooser = null;
    this.cb.onSfx?.("snap");
    this.cb.onHideCommand?.();
    this.phase = "running";
    this.phaseTime = 0;
  }

  selectChargeCommand() {
    if (this.phase !== "choose" || !this.activeChooser) return;
    const droid = this.activeChooser;
    if (droid.overdrive >= 100) return;

    const partStats = {
      name: "OVERDRIVE CHARGE",
      type: "Charge",
      style: "repair",
      power: 0,
      speedTier: "FAST",
      chargeMult: 1.52,
      coolMult: 1.48,
      aim: false,
    };
    droid.queuedAction = {
      type: "charge",
      slot: "core",
      targetId: droid.id,
      aimSlot: null,
      partStats,
    };
    droid.chargeAuraTime = 2.6;
    droid.state = "advance";
    this.activeChooser = null;
    this.cb.onSfx?.("snap");
    this.cb.onHideCommand?.();
    this.phase = "running";
    this.phaseTime = 0;
  }

  selectOverdriveCommand(targetId = null) {
    if (this.phase !== "choose" || !this.activeChooser) return;
    const droid = this.activeChooser;
    if (droid.overdrive < 100) return;

    const foes = this.getLiving("enemy");
    if (!foes.length) return;
    let foe = this.getDroidById(targetId || this.selectedTargetId);
    if (!foe || foe.ko || foe.side !== "enemy") foe = foes[0];

    const hdP = getPartStats(droid.parts.hd, "hd").power || 24;
    const laP = getPartStats(droid.parts.la, "la").power || 24;
    const raP = getPartStats(droid.parts.ra, "ra").power || 24;
    const bestPower = Math.max(hdP, laP, raP, 28);
    const meleeArch = ["pincer", "aries", "zeta"].includes(droid.parts.hd);
    const partStats = {
      name: `${droid.name.toUpperCase()} OVERDRIVE`,
      type: "Overdrive",
      style: meleeArch ? "slash" : "laser",
      power: Math.round(bestPower * 1.55),
      speedTier: "FAST",
      chargeMult: 1.42,
      coolMult: 0.92,
      aim: false,
      isOverdrive: true,
    };

    droid.overdrive = 0;
    droid.chargeAuraTime = 2.6;
    droid.queuedAction = {
      type: "overdrive",
      slot: "hd",
      targetId: foe.id,
      aimSlot: null,
      partStats,
    };
    droid.state = "advance";
    this.activeChooser = null;
    this.cb.onSfx?.("snap");
    this.cb.onHideCommand?.();
    this.phase = "running";
    this.phaseTime = 0;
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

  executeQueuedAtCenter(droid) {
    const q = droid.queuedAction;
    if (!q) {
      droid.state = "cooldown";
      return;
    }
    const { slot, partStats } = q;
    this.activeAttacker = droid;

    // CHARGE: Fast Overdrive boost on the field (+50% OD), then rapid cooldown back!
    if (q.type === "charge" || partStats.type === "Charge") {
      droid.overdrive = Math.min(100, (droid.overdrive || 0) + 50);
      droid.chargeBannerTime = 1.15;
      droid.chargeBannerText = droid.overdrive >= 100 ? "OVERDRIVE MAX!" : "OVERDRIVE +50%";
      droid.chargeAuraTime = 1.15;
      droid.coolMult = partStats.coolMult || 1.48;
      droid.queuedAction = null;
      droid.state = "cooldown";
      this.activeAttacker = null;
      this.setGbaLog(
        droid.overdrive >= 100
          ? `${droid.name.toUpperCase()} reaches 100% OVERDRIVE! X-Core Strike unlocked!`
          : `${droid.name.toUpperCase()} charges X-Core! Overdrive at ${droid.overdrive}%.`,
        droid.name.toUpperCase()
      );
      this.cb.onSfx?.("heal");
      return;
    }

    // GUARD / SHIELD: Tactical Guard Stance intercepts incoming attacks aimed at allies!
    if (partStats.type === "Shield" || partStats.guard) {
      droid.guardActive = true;
      droid.guardCharges = partStats.guardCharges || 2;
      droid.guardSlot = slot;
      droid.shieldBannerTime = 1.15;
      droid.coolMult = partStats.coolMult || 1.3;
      droid.queuedAction = null;
      droid.state = "cooldown";
      this.activeAttacker = null;
      this.setGbaLog(
        `${droid.name.toUpperCase()} raises ${(partStats.moveName || partStats.name).toUpperCase()}! Ready to intercept ${droid.guardCharges} ally hits.`,
        droid.name.toUpperCase()
      );
      this.cb.onSfx?.("snap");
      return;
    }

    // TACTICAL SCAN: Boosts team accuracy & reveals the Enemy Hidden Leader!
    if (partStats.type === "Scan" || partStats.scan) {
      if (slot === "hd" && droid.headAmmo > 0) droid.headAmmo = Math.max(0, droid.headAmmo - 1);
      this.teamScanBuff[droid.side] = 15.0;
      droid.scanBannerTime = 1.25;
      droid.coolMult = partStats.coolMult || 1.22;
      droid.queuedAction = null;
      droid.state = "cooldown";
      this.activeAttacker = null;
      if (droid.side === "player") {
        const hadHidden = !this.enemyLeaderRevealed;
        const leader = this.revealEnemyLeader("scan");
        if (!hadHidden) {
          this.setGbaLog(
            `${droid.name.toUpperCase()} runs TACTICAL SCAN! Team ACC boosted vs ${leader ? leader.name.toUpperCase() : "enemy squad"}!`,
            droid.name.toUpperCase()
          );
        }
      } else {
        this.setGbaLog(`${droid.name.toUpperCase()} runs TACTICAL SCAN! Enemy squad ACC boosted!`, droid.name.toUpperCase());
      }
      this.cb.onSfx?.("reticle");
      return;
    }

    // Consume Head ammo charge when executing normal Head move (Overdrive does NOT consume ammo)
    if (slot === "hd" && !partStats.isOverdrive && droid.headAmmo > 0) {
      droid.headAmmo = Math.max(0, droid.headAmmo - 1);
    }

    // Resolve target (in case original target was KO'd while running)
    let target = this.getDroidById(q.targetId);
    if (partStats.type === "Repair") {
      if (!target || target.ko || target.side !== droid.side) {
        const allies = this.getLiving(droid.side);
        target = allies[0] || droid;
      }
    } else {
      const oppSide = droid.side === "player" ? "enemy" : "player";
      if (!target || target.ko || target.side !== oppSide) {
        const foes = this.getLiving(oppSide);
        if (!foes.length) {
          this.finishTurn();
          return;
        }
        target = foes[0];
      }
    }

    let aimSlot = q.aimSlot;
    if (aimSlot && target.broken[aimSlot]) {
      const intact = ["la", "ra", "lg", "hd"].filter((s) => !target.broken[s]);
      aimSlot = intact[0] || "hd";
    }

    this.commitAction(droid, slot, target, aimSlot, partStats.isOverdrive ? partStats : null);
  }

  commitAction(attacker, slot, target, aimSlot = null, overrideStats = null) {
    const partStats = overrideStats || getPartStats(attacker.parts[slot], slot);
    this.pendingAction = { attacker, slot, target, aimSlot, partStats };
    this.phase = "callout";
    this.phaseTime = 0;
  }

  applyImpact() {
    const { attacker, aimSlot, partStats } = this.pendingAction;
    let target = this.pendingAction.target;
    this.partBreakTriggered = false;
    const slotLabels = { hd: "HEAD", la: "L-ARM", ra: "R-ARM", lg: "LEGS" };

    // 1. REAL REPAIR ROLE (Pulse Aid) — heals most damaged intact limb(s)
    if (partStats.type === "Repair") {
      const preBroken = { ...target.broken };
      const prevHpMap = { ...target.hp };
      const healAmount = Math.round(partStats.power * 1.15);
      const intactSlots = ["hd", "la", "ra", "lg"].filter((s) => !target.broken[s]);
      intactSlots.sort((a, b) => (target.maxHp[b] - target.hp[b]) - (target.maxHp[a] - target.hp[a]));
      const chosen = intactSlots[0] || "hd";
      let remaining = healAmount;
      let totalHealed = 0;
      for (const s of intactSlots) {
        if (remaining <= 0) break;
        const missing = target.maxHp[s] - target.hp[s];
        if (missing <= 0) continue;
        const add = Math.min(missing, remaining);
        target.hp[s] += add;
        remaining -= add;
        totalHealed += add;
      }
      this.impactResult = {
        callout: totalHealed > 0 ? "NANO REPAIR!" : "ARMOR FULL!",
        calloutColor: "#FCC43C",
        damage: totalHealed > 0 ? `+${totalHealed}` : "MAX",
        dmgColor: "#426FC1",
        hitSlot: chosen,
        pierceSlot: null,
        brokeLimb: false,
        coreOverload: false,
        preBroken,
        prevHpMap,
        flyingParts: [],
        evaded: false,
        isRepair: true,
      };
      this.setGbaLog(
        totalHealed > 0
          ? `${target.name.toUpperCase()}'s armor repaired by +${totalHealed} HP!`
          : `${target.name.toUpperCase()}'s armor is already at full integrity!`,
        "REPAIR"
      );
      this.cb.onSfx?.("heal");
      if (totalHealed > 0) this.cb.onHpDrain?.(420);
      return;
    }

    // 2. GUARD / INTERCEPT CHECK — Ally tank with GUARD active jumps in front!
    let guardIntercepted = false;
    let shieldBlocked = false;
    let originalTargetName = target.name;
    let guardMoveName = "GUARD";

    const canGuard = (d) =>
      !d.ko &&
      d.guardActive &&
      d.guardCharges > 0 &&
      d.guardSlot &&
      !d.broken[d.guardSlot];

    let guardian = null;
    if (canGuard(target)) {
      guardian = target;
    } else {
      guardian = this.droids.find((d) => d.side === target.side && d.id !== target.id && canGuard(d)) || null;
    }

    if (guardian) {
      const gStats = getPartStats(guardian.parts[guardian.guardSlot], guardian.guardSlot);
      guardMoveName = (gStats.moveName || gStats.name || "AEGIS GUARD").toUpperCase();
      if (guardian.id !== target.id) {
        guardIntercepted = true;
        target = guardian;
        this.pendingAction.target = guardian;
      }
      shieldBlocked = true;
      guardian.guardCharges = Math.max(0, guardian.guardCharges - 1);
      if (guardian.guardCharges <= 0) guardian.guardActive = false;
    }

    const preBroken = { ...target.broken };
    const prevHpMap = { ...target.hp };

    // 3. DETERMINE TARGET PART (GUARD ARM vs AIM vs RANDOM HIT)
    const intactLimbs = ["la", "ra", "lg"].filter((s) => !target.broken[s]);
    let hitSlot = "hd";
    const isAimed = Boolean(!shieldBlocked && aimSlot && !target.broken[aimSlot]);
    if (shieldBlocked && guardian?.guardSlot && !target.broken[guardian.guardSlot]) {
      hitSlot = guardian.guardSlot;
    } else if (isAimed) {
      hitSlot = aimSlot;
    } else {
      const limbChance =
        target.side === "player"
          ? (this.isRivalTutorial && intactLimbs.length >= 2 ? 0.85 : 0.76)
          : 0.74;
      if (intactLimbs.length > 0 && Math.random() < limbChance) {
        hitSlot = intactLimbs[Math.floor(Math.random() * intactLimbs.length)];
      }
    }

    // 4. COOLDOWN & BERSERK VULNERABILITY + TERRAIN EVADE + SCAN BUFF + HEAD-SNIPE NERF
    const targetInCooldown = target.state === "cooldown";
    const targetBerserkVuln = Boolean(target.berserkCooldown);
    const isAimedHead = isAimed && hitSlot === "hd";
    const headGuarded = isAimedHead && this.isHeadGuarded(target);

    const legStats = getPartStats(target.parts.lg, "lg");
    const terrainEva = target.terrainMod?.eva || 0;
    let evadeChance = target.broken.lg ? 0.03 : Math.max(0.03, ((legStats.evade || 14) + terrainEva) / 148);
    evadeChance *= 0.65;
    if (this.teamScanBuff[attacker.side] > 0) evadeChance *= 0.52;
    if (headGuarded) evadeChance += 0.20;
    if (targetInCooldown || targetBerserkVuln || shieldBlocked || partStats.isOverdrive || target.empTimer > 0) {
      evadeChance = 0; // 0% EVADE during Cooldown, Berserk Cooldown, EMP Stun, Guard Block, or Overdrive!
    }

    const evaded = Math.random() < evadeChance;
    if (evaded) {
      this.impactResult = {
        callout: headGuarded ? "HEAD GUARDED!" : "EVADE!",
        calloutColor: "#426FC1",
        damage: "MISS",
        dmgColor: "#E2DBC8",
        hitSlot,
        pierceSlot: null,
        brokeLimb: false,
        coreOverload: false,
        preBroken,
        prevHpMap,
        flyingParts: [],
        evaded: true,
        isRepair: false,
      };
      this.setGbaLog(
        headGuarded
          ? `${target.name.toUpperCase()} deflects the Head snipe — break its arms first!`
          : `${target.name.toUpperCase()} evades the attack! (${target.legType} Grade ${target.terrainMod.grade})`,
        "EVADE"
      );
      this.cb.onSfx?.("miss");
      return;
    }

    // 5. DAMAGE CALCULATION (BERSERK +35% & HIGH CRIT, COOLDOWN +25%, GUARD -50%)
    let critChance =
      attacker.side === "enemy"
        ? (this.isRivalTutorial ? 0.12 : 0.18)
        : (headGuarded ? 0.05 : 0.24);
    if (partStats.berserk) critChance += 0.22;
    if (this.teamScanBuff[attacker.side] > 0) critChance += 0.10;
    const isCrit = Math.random() < Math.min(0.65, critChance);

    let dmg = partStats.power * (isCrit ? 1.46 : 1.04) + (Math.random() * 4 - 2);
    if (partStats.berserk) dmg *= 1.35; // Berserk massive power bonus!
    if (targetBerserkVuln) dmg *= 1.35; // Punish Berserk vulnerability!
    else if (targetInCooldown) dmg *= 1.25; // Cooldown vulnerability!
    if (headGuarded) dmg *= 0.50;
    if (shieldBlocked) dmg *= 0.50;

    const rawDmg = Math.max(6, Math.round(dmg));
    let appliedDmg = rawDmg;

    const prevHp = target.hp[hitSlot];
    let newHp = Math.max(0, prevHp - appliedDmg);
    if (shieldBlocked && prevHp > 0 && newHp === 0) {
      newHp = 1; // Guard stance absorbs fatal blow on the shield arm!
      appliedDmg = Math.max(1, prevHp - 1);
    }
    target.hp[hitSlot] = newHp;

    const brokeLimb = prevHp > 0 && target.hp[hitSlot] === 0;
    let coreOverload = false;
    const flyingParts = [];

    const trajectories = {
      hd: { vx: 0.35, vy: -1.15, spin: 9.5, delay: 0.0 },
      la: { vx: 0.85, vy: -0.92, spin: 12.0, delay: 0.06 },
      ra: { vx: -0.65, vy: -0.88, spin: -11.0, delay: 0.12 },
      lg: { vx: 0.45, vy: -0.58, spin: 7.5, delay: 0.18 },
    };

    const triggerCoreOverload = () => {
      coreOverload = true;
      target.ko = true;
      if (target.side === "enemy" && target.isLeader) {
        this.enemyLeaderRevealed = true;
      }
      for (const s of ["hd", "ra", "la", "lg"]) {
        if (!preBroken[s] && !flyingParts.some((fp) => fp.slot === s)) {
          flyingParts.push({ slot: s, arch: target.parts[s], ...trajectories[s] });
        }
        target.hp[s] = 0;
        target.broken[s] = true;
      }
    };

    if (brokeLimb) {
      target.broken[hitSlot] = true;
      if (target.guardSlot === hitSlot) target.guardActive = false;
      this.partBreakTriggered = true;
      if (hitSlot === "hd") {
        triggerCoreOverload();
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

    // 6. PIERCE OVERFLOW — remaining damage spills into next intact limb, then HEAD!
    let pierceSlot = null;
    let pierceDmg = 0;
    let pierceBroke = false;
    if (partStats.pierce && brokeLimb && !coreOverload && rawDmg > prevHp) {
      const overflow = rawDmg - prevHp;
      const nextLimbs = ["la", "ra", "lg"].filter((s) => s !== hitSlot && !target.broken[s] && target.hp[s] > 0);
      pierceSlot = nextLimbs.length > 0 ? nextLimbs[0] : (!target.broken.hd && target.hp.hd > 0 ? "hd" : null);
      if (pierceSlot && overflow > 0) {
        const pPrev = target.hp[pierceSlot];
        pierceDmg = overflow;
        target.hp[pierceSlot] = Math.max(0, pPrev - overflow);
        if (pPrev > 0 && target.hp[pierceSlot] === 0) {
          pierceBroke = true;
          target.broken[pierceSlot] = true;
          if (pierceSlot === "hd") {
            triggerCoreOverload();
          } else {
            flyingParts.push({
              slot: pierceSlot,
              arch: target.parts[pierceSlot],
              ...trajectories[pierceSlot],
            });
          }
        }
      }
    }

    // 7. EMP / STUN DISRUPTION
    let appliedEmp = false;
    if (partStats.emp && !target.ko) {
      target.empTimer = Math.max(target.empTimer, partStats.stunDur || 3.5);
      target.progress = Math.max(0, target.progress - 0.12);
      appliedEmp = true;
    }

    // Passive Overdrive gain on dealing/taking combat hits
    if (!partStats.isOverdrive) {
      attacker.overdrive = Math.min(100, (attacker.overdrive || 0) + 10);
    }
    if (!target.ko) {
      target.overdrive = Math.min(100, (target.overdrive || 0) + 12);
    }

    const callout = coreOverload
      ? (target.isLeader ? "LEADER KO!" : "CORE OVERLOAD!")
      : guardIntercepted
      ? "GUARD INTERCEPT!"
      : pierceSlot
      ? "PIERCE OVERFLOW!"
      : appliedEmp
      ? "EMP STUN!"
      : partStats.isOverdrive && brokeLimb
      ? "OVERDRIVE BREAK!"
      : partStats.isOverdrive
      ? "OVERDRIVE STRIKE!"
      : brokeLimb
      ? "PART DESTROYED!"
      : shieldBlocked
      ? "AEGIS BLOCK!"
      : headGuarded
      ? "GUARDED -50%"
      : targetBerserkVuln
      ? "BERSERK PUNISH!"
      : targetInCooldown
      ? "COOLDOWN HIT!"
      : isCrit
      ? "CRITICAL HIT!"
      : "DIRECT HIT!";

    this.impactResult = {
      callout,
      calloutColor: coreOverload
        ? "#FCC43C"
        : guardIntercepted || shieldBlocked
        ? "#426FC1"
        : brokeLimb || pierceSlot || targetInCooldown || targetBerserkVuln
        ? "#DA3124"
        : appliedEmp
        ? "#426FC1"
        : isCrit
        ? "#FCC43C"
        : "#F7B662",
      damage: pierceSlot ? `-${appliedDmg} +${pierceDmg}` : `-${appliedDmg}`,
      dmgColor: coreOverload || brokeLimb ? "#DA3124" : shieldBlocked || headGuarded ? "#426FC1" : "#FCC43C",
      hitSlot,
      pierceSlot,
      pierceDmg,
      brokeLimb,
      coreOverload,
      preBroken,
      prevHpMap,
      flyingParts,
      evaded: false,
      isRepair: false,
      headGuarded,
      shieldBlocked,
      guardIntercepted,
      targetInCooldown,
      appliedEmp,
      isOverdrive: Boolean(partStats.isOverdrive),
    };

    // Classic Step-2 GBA Combat Text Box Message
    const tName = target.name.toUpperCase();
    const hLbl = slotLabels[hitSlot] || hitSlot.toUpperCase();
    if (coreOverload && target.isLeader) {
      this.setGbaLog(`CORE OVERLOAD! Leader ${tName}'s HEAD is destroyed!`, "LEADER KO");
    } else if (coreOverload) {
      this.setGbaLog(`CORE OVERLOAD! ${tName} is knocked out of the CrossBattle!`, "KNOCKOUT");
    } else if (guardIntercepted) {
      this.setGbaLog(`${tName} intercepts for ${originalTargetName.toUpperCase()} with ${guardMoveName}! (-${appliedDmg} DMG)`, "INTERCEPT");
    } else if (pierceSlot) {
      const pLbl = slotLabels[pierceSlot] || pierceSlot.toUpperCase();
      this.setGbaLog(
        `${isCrit ? "CRITICAL! " : ""}${tName}'s ${hLbl} destroyed! PIERCE overflows -${pierceDmg} DMG to ${pLbl}${pierceBroke ? " (DESTROYED!)" : ""}!`,
        "PIERCE"
      );
    } else if (appliedEmp) {
      this.setGbaLog(`${tName}'s ${hLbl} takes -${appliedDmg} DMG! EMP freezes track systems!`, "EMP STUN");
    } else if (brokeLimb) {
      this.setGbaLog(`${isCrit ? "CRITICAL! " : ""}${tName}'s ${hLbl} DESTROYED! (-${appliedDmg} DMG)`, "PART BREAK");
    } else if (shieldBlocked) {
      this.setGbaLog(`${tName} blocks with ${guardMoveName}! Damage halved to -${appliedDmg}.`, "GUARD");
    } else if (targetBerserkVuln || targetInCooldown) {
      this.setGbaLog(`VULNERABLE COOLDOWN HIT! ${tName}'s ${hLbl} takes -${appliedDmg} DMG (0% EVA)!`, "COUNTER");
    } else {
      this.setGbaLog(`${isCrit ? "CRITICAL HIT! " : ""}${tName}'s ${hLbl} takes -${appliedDmg} DMG!`, "IMPACT");
    }

    if (coreOverload) {
      this.cb.onSfx?.("coreOverload");
      this.cb.onHpDrain?.(760);
    } else if (shieldBlocked) {
      this.cb.onSfx?.("snap");
      this.cb.onHpDrain?.(340);
    } else {
      this.cb.onSfx?.(brokeLimb ? "partBreak" : isCrit ? "crit" : "crunch");
      this.cb.onHpDrain?.(420);
    }
  }

  resolveTimeUp() {
    const pAlive = this.getLiving("player");
    const eAlive = this.getLiving("enemy");

    const countParts = (list) =>
      list.reduce((sum, d) => sum + ["hd", "la", "ra", "lg"].filter((s) => !d.broken[s] && d.hp[s] > 0).length, 0);
    const hpRatio = (list) => {
      let cur = 0, max = 0;
      for (const d of list) {
        for (const s of ["hd", "la", "ra", "lg"]) {
          cur += d.hp[s];
          max += d.maxHp[s];
        }
      }
      return max > 0 ? cur / max : 0;
    };

    let playerWon = false;
    if (pAlive.length !== eAlive.length) {
      playerWon = pAlive.length > eAlive.length;
    } else {
      const pParts = countParts(pAlive);
      const eParts = countParts(eAlive);
      if (pParts !== eParts) {
        playerWon = pParts > eParts;
      } else {
        playerWon = hpRatio(pAlive) >= hpRatio(eAlive);
      }
    }

    this.phase = "ended";
    this.cb.onBattleEnd(playerWon, {
      reason: "time_up",
      pAlive: pAlive.length,
      eAlive: eAlive.length,
      pParts: countParts(pAlive),
      eParts: countParts(eAlive),
    });
  }

  finishTurn() {
    if (this.activeAttacker && !this.activeAttacker.ko) {
      const qStats = this.activeAttacker.queuedAction?.partStats;
      this.activeAttacker.coolMult = qStats?.coolMult || 1.0;
      this.activeAttacker.berserkCooldown = Boolean(qStats?.berserk);
      this.activeAttacker.queuedAction = null;
      this.activeAttacker.state = "cooldown";
    }
    this.activeAttacker = null;
    this.pendingAction = null;
    this.impactResult = null;

    // Classic Hidden Leader Rule: Destroying the Leader's HEAD ends the CrossBattle immediately!
    const eLeader = this.getLeader("enemy");
    const pLeader = this.getLeader("player");
    if (eLeader && eLeader.ko) {
      this.enemyLeaderRevealed = true;
      this.phase = "ended";
      this.setGbaLog(`ENEMY LEADER ${eLeader.name.toUpperCase()} DEFEATED! CROSSBATTLE VICTORY!`, "VICTORY");
      this.cb.onBattleEnd(true, { reason: "leader_ko", leaderName: eLeader.name });
      return;
    }
    if (pLeader && pLeader.ko) {
      this.phase = "ended";
      this.setGbaLog(`YOUR LEADER ${pLeader.name.toUpperCase()} FELL! CROSSBATTLE LOST!`, "DEFEAT");
      this.cb.onBattleEnd(false, { reason: "leader_ko", leaderName: pLeader.name });
      return;
    }

    const pAlive = this.getLiving("player");
    const eAlive = this.getLiving("enemy");
    if (eAlive.length === 0) {
      this.phase = "ended";
      this.cb.onBattleEnd(true, { reason: "ko" });
      return;
    }
    if (pAlive.length === 0) {
      this.phase = "ended";
      this.cb.onBattleEnd(false, { reason: "ko" });
      return;
    }

    this.phase = "running";
    this.phaseTime = 0;
  }

  drawArticulatedDroid(ctx, parts, broken, cx, topY, size, wantFaceRight, pose = null, opts = null) {
    const scale = size / 128;
    const flipX = shouldFlipComposite(parts, wantFaceRight);
    const nDir = naturalDirFor(parts);
    const runningMode = Boolean(opts?.runningMode);

    // Heroic slightly taller & sleeker 32-bit GBA proportions (~16% taller, crisp pixel art)
    const heroScaleX = opts?.heroScaleX ?? 0.97;
    const heroScaleY = opts?.heroScaleY ?? 1.16;

    const bDx = (pose?.bodyDx || 0) * nDir;
    const bDy = pose?.bodyDy || 0;
    const bRot = (pose?.bodyRot || 0) * nDir;
    const bSx = (pose?.bodyScaleX ?? 1) * heroScaleX;
    const bSy = (pose?.bodyScaleY ?? 1) * heroScaleY;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(cx), Math.round(topY + size * 0.5));
    if (flipX) ctx.scale(-1, 1);
    ctx.scale(scale, scale);

    // Whole-body transform around torso center (64, 72)
    ctx.translate(bDx, bDy);
    ctx.translate(0, 6);
    ctx.rotate(bRot);
    ctx.scale(bSx, bSy);
    ctx.translate(-64, -72);

    // Subtle vertical spacing offsets for heroic stance without breaking joint alignment
    const heroOff = {
      hd: { dy: -2.2, sy: 0.96 },
      la: { dy: -0.6, sy: 1.0 },
      ra: { dy: -0.6, sy: 1.0 },
      core: { dy: 0, sy: 1.02 },
      lg: { dy: 1.6, sy: 1.06 },
    };

    const drawPart = (slot, isCore = false) => {
      const arch = isCore ? (parts.hd || "crosser") : (parts[slot] || "crosser");
      const isBroken = !isCore && Boolean(broken?.[slot]);
      // While running on the 2D track: omit broken arms completely so bare exo shoulder socket is unmistakably exposed!
      if (runningMode && isBroken && (slot === "la" || slot === "ra")) {
        return;
      }
      const img = isBroken ? this.assets.droids.exo[slot] : this.assets.droids[arch]?.[slot];
      if (!img) return;
      const p = pose?.[slot];
      const ho = heroOff[slot] || { dy: 0, sy: 1 };
      const piv = PART_PIVOTS[slot] || { x: 64, y: 72 };
      ctx.save();
      ctx.translate(piv.x + ((p?.dx || 0) * nDir), piv.y + (p?.dy || 0) + ho.dy);
      if (p?.rot) ctx.rotate(p.rot * nDir);
      const sx = p?.scaleX || 1;
      const sy = (p?.scaleY || 1) * ho.sy;
      if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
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

  // Compute silky-smooth sinusoidal multi-joint 32-bit GBA run / hover / tank / limp kinematics
  computeRunPose(d, isFastSprint) {
    const archId = d.parts.hd || "crosser";
    const legType = getPartStats(d.parts.lg, "lg")?.type || "Biped";
    const isTank = archId === "grave" || legType === "Wheeled";
    const isHover = archId === "valkyr" || legType === "Hover";
    const isMoving = d.state === "advance" || d.state === "cooldown";
    const isAdv = d.state === "advance";
    const rad = d.stepPhase * (Math.PI * 0.5);

    // Ready at START line: lively breathing idle
    if (!isMoving) {
      const idle = Math.sin(this.phaseTime * 4.4 + d.lane * 1.7);
      if (isHover) {
        return {
          bodyRot: 0.04,
          bodyDy: -5 + idle * 2.8,
          hd: { rot: -0.02, dy: idle * 0.4 },
          la: { rot: -0.10 + idle * 0.06 },
          ra: { rot: 0.10 - idle * 0.06 },
          lg: { rot: -0.06, dy: idle * 0.6 },
        };
      }
      return {
        bodyRot: 0.02,
        bodyDy: idle * 1.1,
        hd: { dy: idle * 0.5 },
        la: { rot: idle * 0.07 },
        ra: { rot: -idle * 0.07 },
        lg: { scaleY: 1 - idle * 0.015 },
      };
    }

    // Broken legs: uneven staggered limping hobble on bare exo lower frame!
    if (d.broken.lg && !isHover) {
      const limp = Math.sin(rad * 0.95) + 0.45 * Math.sin(rad * 1.9);
      const drop = Math.max(0, limp * 3.8);
      return {
        bodyRot: (isAdv ? 0.09 : -0.04) + limp * 0.08,
        bodyDy: 2.2 - drop,
        hd: { rot: -0.06 - limp * 0.06, dy: drop * 0.25 },
        la: { rot: 0.22 + limp * 0.34, dx: limp * 2.5 },
        ra: { rot: -0.18 - limp * 0.30, dx: -limp * 2.5 },
        lg: { rot: limp * 0.22 - 0.08, dy: drop * 0.4, scaleY: 0.94 + Math.abs(limp) * 0.05 },
      };
    }

    // Hover / Flight (Valkyr): sleek forward dive-glide + thruster hover wave
    if (isHover) {
      const wave = Math.sin(rad * 0.72 + d.lane * 1.3);
      return {
        bodyRot: isAdv ? (isFastSprint ? 0.28 : 0.22) : -0.09,
        bodyDy: -7 + wave * 4.5,
        hd: { rot: isAdv ? -0.14 : 0.05, dy: wave * 0.6 },
        la: { rot: (isAdv ? -0.34 : 0.16) + wave * 0.14, dx: isAdv ? -3 : 2 },
        ra: { rot: (isAdv ? 0.28 : -0.14) - wave * 0.14, dx: isAdv ? -2 : 1 },
        lg: { rot: isAdv ? -0.24 : 0.12, dy: wave * 1.2 },
      };
    }

    // Tank / Wheeled (Grave): heavy suspension pitch, chassis rumble & stabilized cannon sway
    if (isTank) {
      const rumble = Math.sin(rad * 2.2);
      const pitch = Math.sin(rad * 1.1) * 0.032;
      return {
        bodyRot: (isAdv ? 0.095 : -0.045) + pitch,
        bodyDy: rumble * 1.5,
        hd: { dy: rumble * 0.7, rot: -0.04 - pitch * 0.5 },
        la: { rot: (isAdv ? -0.14 : 0.10) + Math.sin(rad) * 0.14, dx: isAdv ? 2.5 : -1 },
        ra: { rot: (isAdv ? 0.12 : -0.10) - Math.sin(rad) * 0.14 },
        lg: { dy: -rumble * 0.6, scaleY: 1 + rumble * 0.038, rot: isAdv ? 0.03 : -0.03 },
      };
    }

    // Cooldown retreat for runners: slight braking/recoil lean + lighter jog back
    if (!isAdv) {
      const swing = Math.sin(rad * 0.9);
      const hop = -Math.abs(swing) * 3.8 + 0.8;
      return {
        bodyRot: -0.085,
        bodyDy: hop,
        bodyScaleY: 1 + Math.abs(swing) * 0.025,
        hd: { rot: 0.05, dy: hop * 0.2 },
        la: { rot: 0.12 + swing * 0.34, dx: swing * 2.8 },
        ra: { rot: -0.10 - swing * 0.34, dx: -swing * 2.8 },
        lg: { rot: -0.06 + swing * 0.22, dy: -hop * 0.15 },
      };
    }

    // Full athletic sprint for Biped / Roller / Ram / Jet-Skid runners!
    const swing = Math.sin(rad);
    const hop = -Math.abs(swing) * (isFastSprint ? 7.2 : 5.4) + 1.4;
    const armAmp = isFastSprint ? 0.68 : 0.54;
    const legAmp = isFastSprint ? 0.38 : 0.30;
    return {
      bodyRot: isFastSprint ? 0.21 : 0.155,
      bodyDy: hop,
      bodyScaleY: 1 + Math.abs(swing) * 0.048 - 0.022,
      hd: { rot: -0.10 + Math.cos(rad * 2) * 0.03, dy: Math.cos(rad * 2) * 1.1 },
      la: { rot: swing * armAmp, dx: swing * 4.8, dy: Math.abs(swing) * -1.4 },
      ra: { rot: -swing * armAmp, dx: -swing * 4.8, dy: Math.abs(swing) * -1.4 },
      lg: { rot: swing * legAmp, dx: swing * 2.4, dy: -hop * 0.22 },
    };
  }

  // ============================================================
  // RENDERER — 100% REAL 32-BIT GBA PNGs
  // ============================================================

  // ============================================================
  // RENDERER — CLEAN 2D RUNNING FIELD + DETAILED MEADOW CUTOVER
  // ============================================================
  render(ctx, W, H) {
    ctx.imageSmoothingEnabled = false;

    if (
      this.phase === "running" ||
      this.phase === "choose" ||
      this.phase === "callout" ||
      this.phase === "wipe_in" ||
      this.phase === "time_up" ||
      this.phase === "ended"
    ) {
      this.renderRunningField(ctx, W, H);
    } else if (this.pendingAction) {
      this.renderCutoverStage(ctx, W, H);
    } else {
      this.renderRunningField(ctx, W, H);
    }

    if (this.phase === "wipe_in") {
      this.renderSlitWipe(ctx, W, H, Math.min(1, this.phaseTime / 0.11));
    } else if (this.phase === "wipe_out") {
      this.renderSlitWipe(ctx, W, H, 1 - Math.min(1, this.phaseTime / 0.11));
    }
  }

  getSafeAreaInset(varName) {
    if (typeof window === "undefined" || !window.getComputedStyle) return 0;
    const raw = getComputedStyle(document.documentElement).getPropertyValue(varName);
    const val = parseFloat(raw);
    return Number.isFinite(val) && val > 0 ? Math.min(80, Math.round(val)) : 0;
  }

  renderRunningField(ctx, W, H) {
    const safeTop = this.getSafeAreaInset("--sat");
    const safeBot = this.getSafeAreaInset("--sab");
    const hudH = (W <= 540 ? 54 : 60) + safeTop;
    const trackH = H - hudH;
    const isNarrow = W <= 600 || H > W * 1.1;

    // Draw clean, calm, low-detail 2D side-view track below the dark navy top HUD
    // Preserve crisp unstretched sky/trees on both Desktop landscape & iPhone portrait!
    const bg = this.assets.backgrounds.field_2d_track || this.assets.backgrounds.battle_meadow;
    const bgW = bg.naturalWidth || bg.width || 640;
    const bgH = bg.naturalHeight || bg.height || 360;
    const srcHorizon = Math.round(bgH * 0.367); // horizon where trees meet mowed grass
    const skyH = isNarrow ? Math.round(Math.min(trackH * 0.24, W * 0.36)) : Math.round(trackH * 0.367);
    const turfTop = hudH + skyH;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (isNarrow) {
      // Aspect-preserving center crop for sky + trees
      const cropW = Math.min(bgW, Math.round(srcHorizon * (W / skyH)));
      const sx = Math.round((bgW - cropW) / 2);
      ctx.drawImage(bg, sx, 0, cropW, srcHorizon, 0, hudH, W, skyH);
      ctx.drawImage(bg, 0, srcHorizon, bgW, bgH - srcHorizon, 0, turfTop, W, H - turfTop);
    } else {
      ctx.drawImage(bg, 0, hudH, W, trackH);
    }
    ctx.restore();
    const gbaBoxReserve = isNarrow ? 74 : 86;
    const turfBot = this.phase === "choose"
      ? Math.round(H - (isNarrow ? 242 : 226) - safeBot)
      : Math.round(H - gbaBoxReserve - safeBot);
    const usableTurfH = Math.max(120, turfBot - turfTop);

    // 3 evenly spaced horizontal lanes on the calm green track
    const laneYs = [
      Math.round(turfTop + usableTurfH * 0.22),
      Math.round(turfTop + usableTurfH * 0.52),
      Math.round(turfTop + usableTurfH * 0.82),
    ];

    const startLeftX = Math.round(W * (isNarrow ? 0.085 : 0.065));
    const startRightX = Math.round(W * (isNarrow ? 0.915 : 0.935));
    const midX = Math.round(W * 0.5);
    const lineTop = turfTop + 4;
    const lineBot = Math.min(H - 8, laneYs[2] + Math.round(usableTurfH * 0.14));

    ctx.save();
    // Dashed crisp white horizontal lane dividers
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = isNarrow ? 2 : 3;
    ctx.setLineDash([12, 10]);
    const divYs = [
      Math.round((laneYs[0] + laneYs[1]) / 2),
      Math.round((laneYs[1] + laneYs[2]) / 2),
      lineTop + 4,
      lineBot - 4,
    ];
    for (const dy of divYs) {
      ctx.beginPath();
      ctx.moveTo(startLeftX + 4, dy);
      ctx.lineTo(startRightX - 4, dy);
      ctx.stroke();
    }

    // Crisp vertical white START lines on far left & far right
    ctx.setLineDash([10, 6]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.90)";
    ctx.lineWidth = isNarrow ? 3 : 4;
    ctx.beginPath();
    ctx.moveTo(startLeftX, lineTop);
    ctx.lineTo(startLeftX, lineBot);
    ctx.moveTo(startRightX, lineTop);
    ctx.lineTo(startRightX, lineBot);
    ctx.stroke();
    ctx.setLineDash([]);

    // Clean Classic GBA Active-Time Track surface tint (no text labels on grass)
    ctx.save();
    ctx.fillStyle = "rgba(1, 19, 71, 0.14)";
    ctx.fillRect(startLeftX, lineTop, midX - startLeftX, lineBot - lineTop);
    ctx.fillRect(midX, lineTop, startRightX - midX, lineBot - lineTop);
    ctx.restore();

    // Glowing cyan-white vertical CENTER ACTION LINE + center target ring
    const gradGlow = ctx.createLinearGradient(midX - 10, 0, midX + 10, 0);
    gradGlow.addColorStop(0, "rgba(56, 189, 248, 0)");
    gradGlow.addColorStop(0.5, "rgba(56, 189, 248, 0.55)");
    gradGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = gradGlow;
    ctx.fillRect(midX - 10, hudH, 20, H - hudH);

    ctx.fillStyle = "#426FC1";
    ctx.fillRect(midX - 3, hudH, 6, H - hudH);
    ctx.fillStyle = "#f0f9ff";
    ctx.fillRect(midX - 1, hudH, 2, H - hudH);

    // Center glowing action ring
    const ringY = laneYs[1];
    const ringR = isNarrow ? 12 : 16;
    ctx.beginPath();
    ctx.arc(midX, ringY, ringR + 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(midX, ringY, ringR, 0, Math.PI * 2);
    ctx.fillStyle = "#0ea5e9";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, ringY, Math.round(ringR * 0.42), 0, Math.PI * 2);
    ctx.fillStyle = "#e0f2fe";
    ctx.fill();
    ctx.restore();

    // Miniature classic GBA-scale running droids on the 3v3 track (crisp pixel art, spacious lanes)
    const sprSize = Math.round(
      isNarrow
        ? Math.min(usableTurfH * 0.165, W * 0.105, 40)
        : Math.min(usableTurfH * 0.175, 60)
    );
    const homeLeftX = startLeftX + Math.round(sprSize * 0.45);
    const homeRightX = startRightX - Math.round(sprSize * 0.45);
    const barrierLeftX = midX - Math.round(sprSize * 0.42);
    const barrierRightX = midX + Math.round(sprSize * 0.42);

    // Running-field pixel dust puffs behind charging feet/wheels
    for (const p of this.fieldDust) {
      const ly = laneYs[p.lane];
      const homeX = p.side === "player" ? homeLeftX : homeRightX;
      const barrierX = p.side === "player" ? barrierLeftX : barrierRightX;
      const frac = clamp01(p.age / p.life);
      const px = homeX + (barrierX - homeX) * p.progress + p.dir * frac * sprSize * 0.32;
      const py = ly + sprSize * 0.08 - frac * sprSize * 0.10;
      const dustSz = Math.round(sprSize * 0.36 * p.scale * (0.85 + frac * 0.40));
      const dustAlpha = (1 - frac * 0.60) * (p.alphaMult ?? 1.0);
      this.drawFxFrame(ctx, this.assets.fx.dustPuff, frac, px, py, dustSz, dustSz, p.dir < 0, dustAlpha);
    }

    // Render all living droids using their TRUE 2D side-view 4-frame profile PNG sheets!
    const sorted = [...this.droids].sort((a, b) => a.lane - b.lane);
    for (const d of sorted) {
      if (d.ko) continue;
      const ly = laneYs[d.lane];
      const homeX = d.side === "player" ? homeLeftX : homeRightX;
      const barrierX = d.side === "player" ? barrierLeftX : barrierRightX;
      const x = Math.round(homeX + (barrierX - homeX) * d.progress);

      // Heen en weer facing:
      // Player advances RIGHT -> flips LEFT on cooldown return!
      // Enemy advances LEFT -> flips RIGHT on cooldown return!
      const wantFaceRight =
        (d.side === "player" && d.state !== "cooldown") ||
        (d.side === "enemy" && d.state === "cooldown");

      const archId = d.parts.hd || "crosser";
      const isTank = archId === "grave";
      const isHover = archId === "valkyr";
      const speedTier = d.queuedAction?.partStats?.speedTier || "MED";
      const chargeMult = d.queuedAction?.partStats?.chargeMult || 1.0;
      const isFastSprint = d.state === "advance" && !d.broken.lg && (speedTier === "FAST" || chargeMult >= 1.2);
      const isChargingOd = d.chargeAuraTime > 0 || d.queuedAction?.type === "charge" || d.queuedAction?.type === "overdrive";

      // Silky-smooth multi-joint modular pose
      const runPose = this.computeRunPose(d, isFastSprint);
      const bobY = (runPose.bodyDy || 0) * (sprSize / 128);
      const liftFactor = clamp01(-bobY / (sprSize * 0.085));

      // Grounded oval shadow that narrows slightly on airborne push-off / hover
      const shadowScale = Math.max(0.68, Math.min(1.06, 1.0 - liftFactor * 0.28));
      const shadowW = sprSize * 0.68 * shadowScale;
      const shadowH = sprSize * 0.14 * shadowScale;
      ctx.save();
      ctx.globalAlpha = Math.max(0.50, 0.92 - liftFactor * 0.34);
      ctx.drawImage(
        this.assets.edges.shadow_ellipse,
        x - shadowW * 0.5,
        ly + sprSize * 0.06 + (sprSize * 0.14 - shadowH) * 0.5,
        shadowW,
        shadowH
      );
      ctx.restore();

      // Pulsing cyan/blue thruster flare behind Valkyr hover droids
      if (isHover) {
        const backDir = wantFaceRight ? -1 : 1;
        const flarePulse = 0.72 + Math.sin(this.phaseTime * 22 + d.lane) * 0.28;
        const fx = Math.round(x + backDir * sprSize * 0.28);
        const fy = Math.round(ly - sprSize * 0.36 + bobY);
        ctx.save();
        const fGrad = ctx.createRadialGradient(fx, fy, 1, fx + backDir * 8, fy, sprSize * 0.28 * flarePulse);
        fGrad.addColorStop(0, "rgba(224, 242, 254, 0.95)");
        fGrad.addColorStop(0.45, "rgba(66, 111, 193, 0.75)");
        fGrad.addColorStop(1, "rgba(11, 59, 153, 0)");
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.ellipse(fx + backDir * 6, fy, sprSize * 0.26 * flarePulse, sprSize * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Crisp pixel speed-lines behind FAST droids during sprint bursts
      if (isFastSprint) {
        const trailDir = wantFaceRight ? -1 : 1;
        const accent = isChargingOd ? "#FCC43C" : (ARCHETYPES[archId]?.accent || "#426FC1");
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        const lineYs = [-sprSize * 0.66, -sprSize * 0.44, -sprSize * 0.22];
        for (let li = 0; li < lineYs.length; li++) {
          const pulse = ((this.phaseTime * 18 + li * 0.37 + d.lane * 0.2) % 1);
          const len = Math.round(sprSize * (0.22 + (1 - pulse) * 0.20));
          const startX = Math.round(x + trailDir * (sprSize * 0.36 + pulse * sprSize * 0.20));
          const lineY = Math.round(ly + lineYs[li] + bobY);
          ctx.globalAlpha = (1 - pulse) * 0.65;
          ctx.fillStyle = li === 1 ? "#E2DBC8" : accent;
          ctx.fillRect(trailDir < 0 ? startX - len : startX, lineY, len, 2);
        }
        ctx.restore();
      }

      // Crimson-Gold Overdrive Charge / Ready Aura on the running field
      if (isChargingOd || d.overdrive >= 100) {
        ctx.save();
        const pulse = 0.50 + Math.sin(this.phaseTime * 12 + d.lane) * 0.28;
        ctx.strokeStyle = d.overdrive >= 100 ? `rgba(252, 196, 60, ${pulse})` : `rgba(218, 49, 36, ${pulse})`;
        ctx.fillStyle = d.overdrive >= 100 ? "rgba(252, 196, 60, 0.14)" : "rgba(218, 49, 36, 0.16)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(x, ly - sprSize * 0.42 + bobY, sprSize * 0.46, sprSize * 0.50, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Active Shield Guard aura on the running field
      if (d.guardActive) {
        ctx.save();
        const pulse = 0.55 + Math.sin(this.phaseTime * 8) * 0.20;
        ctx.strokeStyle = `rgba(66, 111, 193, ${pulse})`;
        ctx.fillStyle = "rgba(66, 111, 193, 0.18)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, ly - sprSize * 0.40 + bobY, sprSize * 0.46, sprSize * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw authentic 4-frame 2D side-view running profile PNG spritesheet (naturally faces RIGHT)
      const runFrames = this.assets.run2d?.[archId];
      const isMoving = (d.state === "advance" || d.state === "cooldown") && d.empTimer <= 0;
      const frameIdx = isMoving ? Math.floor(d.stepPhase * 1.45) % 4 : 0;
      const limpBob = d.broken.lg && isMoving ? Math.abs(Math.sin(d.stepPhase * 2.2)) * 4 : 0;
      const drawY = Math.round(ly - sprSize * 0.86 + bobY * 0.45 + limpBob);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (d.empTimer > 0) {
        ctx.filter = Math.floor(this.phaseTime * 18) % 2 === 0 ? "brightness(1.45) saturate(1.4)" : "brightness(0.85)";
      } else if (d.state === "cooldown") {
        ctx.filter = "saturate(0.72) brightness(0.88)";
      }
      if (runFrames && runFrames[frameIdx]) {
        const rf = runFrames[frameIdx];
        const drawW = Math.round(sprSize * 1.04);
        const drawH = Math.round(sprSize * 1.04);
        ctx.translate(x, drawY + Math.round(drawH * 0.5));
        if (!wantFaceRight) ctx.scale(-1, 1);
        ctx.drawImage(rf, -Math.round(drawW * 0.5), -Math.round(drawH * 0.5), drawW, drawH);
      } else {
        this.drawArticulatedDroid(ctx, d.parts, d.broken, x, drawY, sprSize, wantFaceRight, runPose, {
          runningMode: true,
          heroScaleX: 0.96,
          heroScaleY: 1.15,
        });
      }
      ctx.restore();

      // Rising damage smoke when any limb is broken on the track
      if (d.broken.la || d.broken.ra || d.broken.lg) {
        const smT = (d.sparkPhase * 0.45) % 1.0;
        const smY = Math.round(ly - sprSize * 0.58 - smT * sprSize * 0.34);
        const smSz = Math.round(sprSize * (0.28 + smT * 0.22));
        this.drawFxFrame(ctx, this.assets.fx.dustPuff, smT, x + (wantFaceRight ? -6 : 6), smY, smSz, smSz, !wantFaceRight, (1 - smT) * 0.68);
      }

      // Electric EMP stun arcs around frozen droid
      if (d.empTimer > 0) {
        ctx.save();
        ctx.strokeStyle = "#FCC43C";
        ctx.lineWidth = 2;
        for (let ei = 0; ei < 3; ei++) {
          const ang = this.phaseTime * 9 + ei * 2.1;
          const ex = x + Math.cos(ang) * sprSize * 0.32;
          const ey = ly - sprSize * 0.40 + Math.sin(ang) * sprSize * 0.24;
          ctx.beginPath();
          ctx.moveTo(ex - 5, ey - 3);
          ctx.lineTo(ex + 1, ey);
          ctx.lineTo(ex - 2, ey + 5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Classic Track Status & Leader Badges (★ LDR / ?, EMP, GUARD, 0% EVA / VULNERABLE)
      {
        const badgeY = Math.round(ly - sprSize * 0.98);
        const statusTxt =
          d.empTimer > 0
            ? "EMP STUN"
            : d.guardActive
            ? `GUARD x${d.guardCharges || 1}`
            : d.berserkCooldown
            ? "BERSERK 0%"
            : d.state === "cooldown"
            ? "0% EVA"
            : null;

        if (statusTxt) {
          ctx.save();
          ctx.font = `700 ${isNarrow ? 6.5 : 8}px ${PIXEL_FONT}`;
          const tw = Math.ceil(ctx.measureText(statusTxt).width) + 6;
          const bh = isNarrow ? 10 : 12;
          const bx = Math.round(x - tw / 2);
          const by = badgeY - bh;
          ctx.fillStyle = d.state === "cooldown" || d.berserkCooldown ? "#9B0002" : "#000B31";
          ctx.fillRect(bx, by, tw, bh);
          ctx.strokeStyle = d.empTimer > 0 || d.guardActive ? "#426FC1" : "#FCC43C";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(bx, by, tw, bh);
          ctx.fillStyle = "#E2DBC8";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(statusTxt, x, by + bh / 2 + 0.5);
          ctx.restore();
        }

        // Compact Leader badge (player ★ LDR; enemy ? until revealed, then crimson/gold ★ LDR)
        const showPlayerLdr = d.side === "player" && d.isLeader;
        const showEnemyHidden = d.side === "enemy" && !this.enemyLeaderRevealed && this.getEnemies().length > 1;
        const showEnemyLdr = d.side === "enemy" && this.enemyLeaderRevealed && d.isLeader;
        if (showPlayerLdr || showEnemyHidden || showEnemyLdr) {
          const lTxt = showEnemyHidden ? "?" : "★ LDR";
          ctx.save();
          ctx.font = `700 ${isNarrow ? 6.5 : 7.5}px ${PIXEL_FONT}`;
          const lw = Math.ceil(ctx.measureText(lTxt).width) + 6;
          const lh = isNarrow ? 10 : 11;
          const lx = Math.round(x - lw / 2);
          const lyBadge = Math.round(ly + sprSize * 0.16);
          ctx.fillStyle = showEnemyLdr ? "#9B0002" : "#000B31";
          ctx.fillRect(lx, lyBadge, lw, lh);
          ctx.strokeStyle = showEnemyHidden ? "#426FC1" : "#FCC43C";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(lx, lyBadge, lw, lh);
          ctx.fillStyle = showEnemyHidden ? "#E2DBC8" : "#FCC43C";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(lTxt, x, lyBadge + lh / 2 + 0.5);
          ctx.restore();
        }
      }

      // Periodic crimson & metallic-gold damage sparks on broken parts while running!
      const brokenSlots = [];
      if (d.broken.la) brokenSlots.push({ ox: wantFaceRight ? 0.14 : -0.14, oy: -0.46 });
      if (d.broken.ra) brokenSlots.push({ ox: wantFaceRight ? -0.14 : 0.14, oy: -0.44 });
      if (d.broken.lg) brokenSlots.push({ ox: 0.0, oy: -0.14 });
      if (brokenSlots.length > 0) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        brokenSlots.forEach((bs, bi) => {
          const cycle = (d.sparkPhase + bi * 0.63) % 1.0;
          if (cycle < 0.55) {
            const st = cycle / 0.55;
            const sx = Math.round(x + bs.ox * sprSize);
            const sy = Math.round(ly + bs.oy * sprSize + bobY);
            for (let k = 0; k < 4; k++) {
              const ang = (k * 1.57) + st * 2.2 + bi;
              const dist = (3 + st * sprSize * 0.18);
              const px = Math.round(sx + Math.cos(ang) * dist);
              const py = Math.round(sy + Math.sin(ang) * dist - st * 4);
              ctx.globalAlpha = 1 - st * 0.85;
              ctx.fillStyle = k % 2 === 0 ? "#FCC43C" : "#DA3124";
              ctx.fillRect(px, py, 3, 3);
            }
          }
        });
        ctx.restore();
      }

      // Brief "OVERDRIVE +50%" / "OVERDRIVE MAX!" banner on the field
      if (d.chargeBannerTime > 0 && d.chargeBannerText) {
        ctx.save();
        ctx.font = `700 ${isNarrow ? 9.5 : 12}px ${PIXEL_FONT}`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#00000D";
        ctx.fillStyle = d.overdrive >= 100 ? "#DA3124" : "#FCC43C";
        const cy = Math.round(ly - sprSize * 1.04);
        ctx.strokeText(d.chargeBannerText, x, cy);
        ctx.fillText(d.chargeBannerText, x, cy);
        ctx.restore();
      }

      // Active chooser indicator ("READY" golden highlight arrow above player droid at START)
      if (this.phase === "choose" && this.activeChooser?.id === d.id) {
        const bob = Math.round(Math.sin(this.phaseTime * 10) * 3);
        const ay = Math.round(ly - sprSize * 0.96 + bob);
        ctx.save();
        ctx.fillStyle = "#FCC43C";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 7, ay - 8);
        ctx.lineTo(x + 7, ay - 8);
        ctx.lineTo(x, ay);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Brief "GUARD UP!" callout when Shield activates at center line
      if (d.shieldBannerTime > 0) {
        ctx.save();
        ctx.font = `700 ${isNarrow ? 10 : 12}px ${PIXEL_FONT}`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#0f172a";
        ctx.fillStyle = "#426FC1";
        const gy = Math.round(ly - sprSize * 0.96);
        ctx.strokeText("GUARD UP!", x, gy);
        ctx.fillText("GUARD UP!", x, gy);
        ctx.restore();
      }

      // Crisp 4-corner target reticle on selected target during command selection
      if (this.phase === "choose" && d.id === this.selectedTargetId) {
        const isAlly = d.side === "player";
        this.drawTargetReticle(ctx, x, ly - sprSize * 0.38, sprSize * 0.72, sprSize * 0.72, isAlly ? "#FCC43C" : "#DA3124");
      }
    }

    // Dark-navy retro GBA Top HUD (ZERO health bars!)
    this.drawFieldTopHud(ctx, W, H, hudH, safeTop);

    // Classic TERRAIN + LEGS COMPATIBILITY strip right below Top HUD
    {
      const activeP = this.activeChooser || this.getLiving("player")[0];
      const legInfo = activeP ? ` · ${activeP.legType.toUpperCase()} [${activeP.terrainMod.grade}]` : "";
      const scanTag = this.teamScanBuff.player > 0 ? " · SCAN+" : "";
      const stripTxt = `TERRAIN: ${this.terrain.label}${legInfo}${scanTag}`;
      ctx.save();
      ctx.font = `700 ${isNarrow ? 8.5 : 10}px ${PIXEL_FONT}`;
      const tw = Math.ceil(ctx.measureText(stripTxt).width) + 22;
      const sh = isNarrow ? 17 : 20;
      const sx = Math.round((W - tw) / 2);
      const sy = hudH + 4;
      const sl = 6;
      const pts = [[sx + sl, sy], [sx + tw, sy], [sx + tw - sl, sy + sh], [sx, sy + sh]];
      this.tracePoly(ctx, pts);
      ctx.fillStyle = "rgba(0, 11, 49, 0.90)";
      ctx.fill();
      ctx.strokeStyle = "#D99B25";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#FCC43C";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(stripTxt, Math.round(W / 2), sy + sh / 2 + 0.5);
      ctx.restore();
    }

    // CROSSBATTLE START! banner
    if (this.startBannerTime > 0) {
      const bt = this.startBannerTime / 0.72;
      const alpha = bt > 0.25 ? 1 : bt / 0.25;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(11, 21, 40, 0.88)";
      ctx.fillRect(0, H * 0.40, W, H * 0.16);
      ctx.fillStyle = "#eab308";
      ctx.fillRect(0, H * 0.40, W, 3);
      ctx.fillRect(0, H * 0.56 - 3, W, 3);
      ctx.font = `700 ${Math.round(Math.min(H * 0.064, W * 0.062))}px ${PIXEL_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText("CROSSBATTLE START!", W / 2, H * 0.48, W - 24);
      ctx.fillStyle = "#fef08a";
      ctx.fillText("CROSSBATTLE START!", W / 2, H * 0.48, W - 24);
      ctx.restore();
    }

    // TIME UP! banner when 05:00 countdown hits 00:00
    if (this.phase === "time_up") {
      ctx.save();
      ctx.fillStyle = "rgba(11, 21, 40, 0.90)";
      ctx.fillRect(0, H * 0.39, W, H * 0.18);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(0, H * 0.39, W, 4);
      ctx.fillRect(0, H * 0.57 - 4, W, 4);
      ctx.font = `700 ${Math.round(Math.min(H * 0.075, W * 0.085))}px ${PIXEL_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText("TIME UP!", W / 2, H * 0.48, W - 24);
      ctx.fillStyle = "#fef08a";
      ctx.fillText("TIME UP!", W / 2, H * 0.48, W - 24);
      ctx.restore();
    }

    if (this.phase === "callout" && this.pendingAction) {
      this.drawWarmCalloutBar(ctx, W, H, this.pendingAction);
    }
  }

  drawTargetReticle(ctx, cx, cy, rw, rh, color = "#426FC1") {
    const pulse = 1 + Math.sin(this.phaseTime * 10) * 0.06;
    const w = rw * pulse;
    const h = rh * pulse;
    const x0 = Math.round(cx - w / 2);
    const y0 = Math.round(cy - h / 2);
    const x1 = Math.round(cx + w / 2);
    const y1 = Math.round(cy + h / 2);
    const L = Math.max(9, Math.round(w * 0.28));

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
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    drawCorners();
    ctx.restore();
  }

  drawWarmCalloutBar(ctx, W, H, action) {
    const bw = Math.min(W - 36, 540);
    const bh = 44;
    const bx = Math.round((W - bw) / 2);
    const by = Math.round(H - bh - 14);
    const sl = 12;

    ctx.save();
    const pts = [
      [bx + sl, by],
      [bx + bw + sl, by],
      [bx + bw, by + bh],
      [bx, by + bh],
    ];
    this.tracePoly(ctx, pts);
    ctx.fillStyle = "#000B31";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#FCC43C";
    ctx.stroke();

    // Left crimson electric core accent slash
    const accentPts = [
      [bx + sl + 3, by + 3],
      [bx + sl + 11, by + 3],
      [bx + 11, by + bh - 3],
      [bx + 3, by + bh - 3],
    ];
    this.tracePoly(ctx, accentPts);
    ctx.fillStyle = "#DA3124";
    ctx.fill();

    ctx.fillStyle = "#E2DBC8";
    ctx.font = `700 ${W <= 540 ? 11 : 14}px ${PIXEL_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const aimTag = action.aimSlot ? ` [${action.aimSlot.toUpperCase()}]` : "";
    const text = `${action.attacker.name.toUpperCase()} — ${action.partStats.moveName}${aimTag}!`;
    ctx.fillText(text, W / 2 + 6, by + bh / 2 + 1, bw - 28);
    ctx.restore();
  }

  makeMetallicBlueGrad(ctx, y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0.0, "#426FC1");
    g.addColorStop(0.18, "#0B3B99");
    g.addColorStop(0.48, "#132D6B");
    g.addColorStop(0.54, "#011347");
    g.addColorStop(0.88, "#000B31");
    g.addColorStop(1.0, "#011347");
    return g;
  }

  tracePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  drawMetallicPlate(ctx, pts, y0, y1, rivets = []) {
    ctx.save();
    // Outer dark drop contour for crisp separation
    this.tracePoly(ctx, pts);
    ctx.fillStyle = this.makeMetallicBlueGrad(ctx, y0, y1);
    ctx.fill();

    // Brushed steel micro-lines + diagonal metallic reflection sheen inside plate
    ctx.save();
    this.tracePoly(ctx, pts);
    ctx.clip();
    const minX = Math.min(...pts.map((p) => p[0]));
    const maxX = Math.max(...pts.map((p) => p[0]));
    ctx.fillStyle = "rgba(220, 245, 255, 0.045)";
    for (let sy = y0 + 2; sy < y1; sy += 3) {
      ctx.fillRect(minX, sy, maxX - minX, 1);
    }
    const span = maxX - minX;
    ctx.fillStyle = "rgba(218, 244, 255, 0.14)";
    ctx.beginPath();
    ctx.moveTo(minX + span * 0.16, y0);
    ctx.lineTo(minX + span * 0.30, y0);
    ctx.lineTo(minX + span * 0.18, y1);
    ctx.lineTo(minX + span * 0.04, y1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(180, 228, 255, 0.08)";
    ctx.beginPath();
    ctx.moveTo(minX + span * 0.68, y0);
    ctx.lineTo(minX + span * 0.77, y0);
    ctx.lineTo(minX + span * 0.65, y1);
    ctx.lineTo(minX + span * 0.56, y1);
    ctx.closePath();
    ctx.fill();

    // Top specular catch-light & bottom shadow bevel
    ctx.fillStyle = "rgba(228, 246, 255, 0.55)";
    ctx.fillRect(minX, y0, maxX - minX, 2);
    ctx.fillStyle = "rgba(4, 14, 30, 0.62)";
    ctx.fillRect(minX, y1 - 2, maxX - minX, 2);
    ctx.restore();

    // Crisp outer void rim + metallic gold bevel
    this.tracePoly(ctx, pts);
    ctx.lineJoin = "miter";
    ctx.strokeStyle = "#00000D";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = "#FCC43C";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Metallic gold corner rivets
    for (const [rx, ry] of rivets) {
      ctx.fillStyle = "#00000D";
      ctx.fillRect(Math.round(rx) - 1, Math.round(ry) - 1, 3, 3);
      ctx.fillStyle = "#F7B662";
      ctx.fillRect(Math.round(rx) - 1, Math.round(ry) - 1, 2, 2);
    }
    ctx.restore();
  }

  drawSevenSegBar(ctx, x, y, len, thick, horiz) {
    const r = thick * 0.5;
    ctx.beginPath();
    if (horiz) {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + len - r, y);
      ctx.lineTo(x + len, y + r);
      ctx.lineTo(x + len - r, y + thick);
      ctx.lineTo(x + r, y + thick);
      ctx.lineTo(x, y + r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + thick, y + r);
      ctx.lineTo(x + thick, y + len - r);
      ctx.lineTo(x + r, y + len);
      ctx.lineTo(x, y + len - r);
      ctx.lineTo(x, y + r);
    }
    ctx.closePath();
    ctx.fill();
  }

  drawSevenSegmentDigit(ctx, ch, x, y, w, h, t, litColor, ghostColor) {
    const MAP = {
      "0": [1, 1, 1, 1, 1, 1, 0],
      "1": [0, 1, 1, 0, 0, 0, 0],
      "2": [1, 1, 0, 1, 1, 0, 1],
      "3": [1, 1, 1, 1, 0, 0, 1],
      "4": [0, 1, 1, 0, 0, 1, 1],
      "5": [1, 0, 1, 1, 0, 1, 1],
      "6": [1, 0, 1, 1, 1, 1, 1],
      "7": [1, 1, 1, 0, 0, 0, 0],
      "8": [1, 1, 1, 1, 1, 1, 1],
      "9": [1, 1, 1, 1, 0, 1, 1],
    };
    const bits = MAP[ch] || MAP["0"];
    const g = Math.max(0.8, t * 0.24);
    const hLen = w - t - g * 2;
    const vLen = (h - t * 1.5) * 0.5 - g;
    const midY = y + (h - t) * 0.5;
    const segs = [
      [x + t * 0.5 + g, y, hLen, t, true],                      // a (top)
      [x + w - t, y + t * 0.5 + g, vLen, t, false],             // b (top-right)
      [x + w - t, midY + t * 0.5 + g * 0.5, vLen, t, false],    // c (bot-right)
      [x + t * 0.5 + g, y + h - t, hLen, t, true],              // d (bottom)
      [x, midY + t * 0.5 + g * 0.5, vLen, t, false],            // e (bot-left)
      [x, y + t * 0.5 + g, vLen, t, false],                     // f (top-left)
      [x + t * 0.5 + g, midY, hLen, t, true],                   // g (middle)
    ];

    // Dim unlit ghost segments behind every digit
    ctx.save();
    ctx.fillStyle = ghostColor;
    for (let i = 0; i < 7; i++) {
      const [sx, sy, slen, st, horiz] = segs[i];
      this.drawSevenSegBar(ctx, sx, sy, slen, st, horiz);
    }

    // Bright glowing green active segments
    ctx.fillStyle = litColor;
    ctx.shadowColor = litColor;
    ctx.shadowBlur = Math.max(4, t * 1.8);
    for (let i = 0; i < 7; i++) {
      if (!bits[i]) continue;
      const [sx, sy, slen, st, horiz] = segs[i];
      this.drawSevenSegBar(ctx, sx, sy, slen, st, horiz);
    }
    ctx.restore();
  }

  drawSevenSegmentTime(ctx, mm, ss, cx, cy, digitW, digitH, segT, litColor, ghostColor, colonOn) {
    const gap = Math.max(3, Math.round(digitW * 0.28));
    const colonW = Math.max(5, Math.round(segT * 2.2));
    const totalW = digitW * 4 + gap * 2 + colonW + gap * 1.4;
    let x = Math.round(cx - totalW / 2);
    const y = Math.round(cy - digitH / 2);

    this.drawSevenSegmentDigit(ctx, mm[0], x, y, digitW, digitH, segT, litColor, ghostColor);
    x += digitW + gap;
    this.drawSevenSegmentDigit(ctx, mm[1], x, y, digitW, digitH, segT, litColor, ghostColor);
    x += digitW + gap * 0.7;

    // LED Colon dots (ghost + glowing lit)
    const dotSz = Math.max(2.2, segT * 0.95);
    const dotX = x + (colonW - dotSz) * 0.5;
    const dotY1 = y + digitH * 0.30 - dotSz * 0.5;
    const dotY2 = y + digitH * 0.70 - dotSz * 0.5;
    ctx.save();
    ctx.fillStyle = ghostColor;
    ctx.fillRect(dotX, dotY1, dotSz, dotSz);
    ctx.fillRect(dotX, dotY2, dotSz, dotSz);
    if (colonOn) {
      ctx.fillStyle = litColor;
      ctx.shadowColor = litColor;
      ctx.shadowBlur = Math.max(4, segT * 1.6);
      ctx.fillRect(dotX, dotY1, dotSz, dotSz);
      ctx.fillRect(dotX, dotY2, dotSz, dotSz);
    }
    ctx.restore();

    x += colonW + gap * 0.7;
    this.drawSevenSegmentDigit(ctx, ss[0], x, y, digitW, digitH, segT, litColor, ghostColor);
    x += digitW + gap;
    this.drawSevenSegmentDigit(ctx, ss[1], x, y, digitW, digitH, segT, litColor, ghostColor);
  }

  drawFieldTopHud(ctx, W, H, hudH = 60, safeTop = 0) {
    const secs = Math.ceil(this.timeLeft);
    const mm = String(Math.floor(secs / 60)).padStart(2, "0");
    const ss = String(secs % 60).padStart(2, "0");
    const compact = W <= 540;

    ctx.save();
    // Midnight-blue Neopolis visor backdrop behind top HUD plates
    const bgGrad = ctx.createLinearGradient(0, 0, 0, hudH);
    bgGrad.addColorStop(0, "#00000D");
    bgGrad.addColorStop(1, "#01031A");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, hudH);
    ctx.fillStyle = "#D99B25";
    ctx.fillRect(0, hudH - 2, W, 2);

    // Center TIME Trapezoid dimensions (wider at top, angling symmetrically inward)
    const trapTopW = compact ? 122 : 196;
    const slant = compact ? 11 : 18;
    const trapY0 = safeTop + 2;
    const trapY1 = hudH + (compact ? 4 : 6);
    const trapTopL = Math.round((W - trapTopW) / 2);
    const trapTopR = trapTopL + trapTopW;
    const trapBotL = trapTopL + slant;
    const trapBotR = trapTopR - slant;

    // Left (YOU) & Right (OPPONENT) metallic-blue parallelograms angling inward toward trapezoid
    const margin = compact ? 3 : 10;
    const gap = compact ? 5 : 12;
    const py0 = safeTop + 4;
    const py1 = hudH - 5;
    const pSlant = Math.round(slant * ((py1 - py0) / (trapY1 - trapY0)));

    const leftTopR = trapTopL - gap;
    const leftPts = [
      [margin, py0],
      [leftTopR, py0],
      [leftTopR + pSlant, py1],
      [margin + pSlant, py1],
    ];
    const rightTopL = trapTopR + gap;
    const rightPts = [
      [rightTopL, py0],
      [W - margin, py0],
      [W - margin - pSlant, py1],
      [rightTopL - pSlant, py1],
    ];

    this.drawSideBadge(ctx, leftPts, py0, py1, pSlant, this.playerPortrait, "YOU", false, compact);
    this.drawSideBadge(ctx, rightPts, py0, py1, pSlant, this.enemyPortrait, this.enemyTamerName, true, compact);

    // Center Metallic-Blue TRAPEZOID TIME Module
    const trapPts = [
      [trapTopL, trapY0],
      [trapTopR, trapY0],
      [trapBotR, trapY1],
      [trapBotL, trapY1],
    ];
    this.drawMetallicPlate(ctx, trapPts, trapY0, trapY1, [
      [trapTopL + 7, trapY0 + 6],
      [trapTopR - 8, trapY0 + 6],
    ]);

    // Recessed dark glass LCD screen inside the trapezoid
    const lcdPadX = compact ? 8 : 13;
    const lcdPadTop = compact ? 5 : 6;
    const lcdPadBot = compact ? 5 : 6;
    const lcdY0 = trapY0 + lcdPadTop;
    const lcdY1 = trapY1 - lcdPadBot;
    const topFrac = lcdPadTop / (trapY1 - trapY0);
    const botFrac = (trapY1 - trapY0 - lcdPadBot) / (trapY1 - trapY0);
    const lcdPts = [
      [trapTopL + slant * topFrac + lcdPadX, lcdY0],
      [trapTopR - slant * topFrac - lcdPadX, lcdY0],
      [trapTopR - slant * botFrac - lcdPadX, lcdY1],
      [trapTopL + slant * botFrac + lcdPadX, lcdY1],
    ];
    ctx.save();
    this.tracePoly(ctx, lcdPts);
    const lcdGrad = ctx.createLinearGradient(0, lcdY0, 0, lcdY1);
    lcdGrad.addColorStop(0, "#00000D");
    lcdGrad.addColorStop(0.55, "#000B31");
    lcdGrad.addColorStop(1, "#00000D");
    ctx.fillStyle = lcdGrad;
    ctx.fill();

    // Subtle royal-blue LCD scanlines + faint diagonal glass reflection
    ctx.save();
    this.tracePoly(ctx, lcdPts);
    ctx.clip();
    ctx.fillStyle = "rgba(66, 111, 193, 0.08)";
    for (let sy = lcdY0 + 1; sy < lcdY1; sy += 2) {
      ctx.fillRect(trapTopL, sy, trapTopW, 1);
    }
    ctx.fillStyle = "rgba(252, 196, 60, 0.08)";
    ctx.beginPath();
    ctx.moveTo(lcdPts[0][0], lcdY0);
    ctx.lineTo(lcdPts[0][0] + (compact ? 26 : 44), lcdY0);
    ctx.lineTo(lcdPts[0][0] + (compact ? 10 : 18), lcdY1);
    ctx.lineTo(lcdPts[0][0], lcdY1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Recessed LCD bezel rim
    this.tracePoly(ctx, lcdPts);
    ctx.strokeStyle = "#00000D";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "rgba(217, 155, 37, 0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Glowing Metallic Gold (#FCC43C) 7-segment timer with #132D6B ghost segments, Red Electric Core (#DA3124) when < 30s
    const isCritical = this.timeLeft < 30;
    const litColor = isCritical ? "#DA3124" : "#FCC43C";
    const ghostColor = isCritical ? "rgba(132, 35, 17, 0.42)" : "rgba(19, 45, 107, 0.42)";

    ctx.fillStyle = isCritical ? "#DA3124" : "#F7B662";
    ctx.font = `700 ${compact ? 7 : 9}px ${PIXEL_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("TIME", W / 2, lcdY0 + (compact ? 2 : 3));

    // Authentic glowing green 7-segment digital clock digits (MM:SS)
    const digitW = compact ? 11.5 : 17.5;
    const digitH = compact ? 19.5 : 27;
    const segT = compact ? 2.4 : 3.5;
    const clockCenterY = lcdY0 + (lcdY1 - lcdY0) * (compact ? 0.63 : 0.61);
    const colonOn = this.phase !== "running" || Math.floor(this.timeLeft * 2) % 2 === 0;
    this.drawSevenSegmentTime(ctx, mm, ss, W / 2, clockCenterY, digitW, digitH, segT, litColor, ghostColor, colonOn);
    ctx.restore();

    ctx.restore();
  }

  drawSideBadge(ctx, pts, y0, y1, pSlant, portraitKey, name, alignRight, compact) {
    const bh = y1 - y0;
    const rivets = alignRight
      ? [[pts[0][0] + 6, y0 + 5], [pts[1][0] - 8, y0 + 5]]
      : [[pts[0][0] + 7, y0 + 5], [pts[1][0] - 7, y0 + 5]];
    this.drawMetallicPlate(ctx, pts, y0, y1, rivets);

    // Chamfered metallic portrait frame inside safe zone of the parallelogram
    const pSize = bh - (compact ? 8 : 9);
    const py = Math.round(y0 + (bh - pSize) / 2);
    const px = alignRight
      ? Math.round(pts[2][0] - pSize - (compact ? 3 : 7))
      : Math.round(pts[3][0] + (compact ? 3 : 7));

    const pImg = this.assets.portraits[portraitKey] || this.assets.portraits.cap;
    const ch = compact ? 3 : 4;
    const pPoly = [
      [px + ch, py],
      [px + pSize - ch, py],
      [px + pSize, py + ch],
      [px + pSize, py + pSize - ch],
      [px + pSize - ch, py + pSize],
      [px + ch, py + pSize],
      [px, py + pSize - ch],
      [px, py + ch],
    ];
    ctx.save();
    this.tracePoly(ctx, pPoly);
    ctx.fillStyle = "#00000D";
    ctx.fill();
    ctx.save();
    this.tracePoly(ctx, pPoly);
    ctx.clip();
    ctx.drawImage(pImg, px + 2, py + 2, pSize - 4, pSize - 4);
    ctx.restore();
    this.tracePoly(ctx, pPoly);
    ctx.strokeStyle = "#FCC43C";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Crisp fighter name (NO HP pips, NO HP bars!)
    const textGap = compact ? 5 : 10;
    const midEdgeL = (pts[0][0] + pts[3][0]) * 0.5;
    const midEdgeR = (pts[1][0] + pts[2][0]) * 0.5;
    const maxTextW = alignRight
      ? Math.max(46, px - textGap - (midEdgeL + (compact ? 5 : 9)))
      : Math.max(46, (midEdgeR - (compact ? 5 : 9)) - (px + pSize + textGap));

    const upperName = String(name || "").toUpperCase();
    let fontSize = compact ? 10 : 15;
    ctx.font = `700 ${fontSize}px ${PIXEL_FONT}`;
    while (fontSize > 7 && ctx.measureText(upperName).width > maxTextW) {
      fontSize -= 0.5;
      ctx.font = `700 ${fontSize}px ${PIXEL_FONT}`;
    }
    ctx.textBaseline = "middle";
    const textY = y0 + bh / 2 + 1;
    const textX = alignRight ? px - textGap : px + pSize + textGap;
    ctx.textAlign = alignRight ? "right" : "left";

    ctx.fillStyle = "#00000D";
    ctx.fillText(upperName, textX + 1, textY + 1.5, maxTextW);
    ctx.fillStyle = "#E2DBC8";
    ctx.fillText(upperName, textX, textY, maxTextW);
  }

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

    const isNarrowCut = W <= 600 || H > W * 1.1;
    const spriteSize = isNarrowCut
      ? Math.round(Math.min(W * 0.50, H * 0.34))
      : Math.round(Math.min(W * 0.34, H * 0.58));
    const groundY = Math.round(isNarrowCut ? H * 0.72 : H * 0.84);

    // Dramatic Crimson-Gold X-Core Overdrive energy backdrop streaks
    if (partStats.isOverdrive) {
      ctx.save();
      const pulse = 0.24 + Math.sin(this.phaseTime * 22) * 0.10;
      const odGrad = ctx.createLinearGradient(0, 0, W, H);
      odGrad.addColorStop(0, `rgba(155, 0, 2, ${pulse})`);
      odGrad.addColorStop(0.5, `rgba(252, 196, 60, ${pulse * 0.65})`);
      odGrad.addColorStop(1, `rgba(218, 49, 36, ${pulse})`);
      ctx.fillStyle = odGrad;
      ctx.fillRect(0, 0, W, H);

      // Angled crimson-gold X-Core banner at top center
      const bw = Math.min(W * 0.72, 300);
      const bh = isNarrowCut ? 26 : 32;
      const bx = Math.round((W - bw) / 2);
      const by = isNarrowCut ? 16 : 20;
      const sl = 12;
      ctx.beginPath();
      ctx.moveTo(bx + sl, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw - sl, by + bh);
      ctx.lineTo(bx, by + bh);
      ctx.closePath();
      ctx.fillStyle = "#9B0002";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#FCC43C";
      ctx.stroke();
      ctx.font = `700 ${isNarrowCut ? 12 : 15}px ${PIXEL_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FCC43C";
      ctx.fillText("OVERDRIVE!", W / 2, by + bh / 2 + 1);
      ctx.restore();
    }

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

    let dx = isNarrowCut ? W * 0.50 : (defOnRight ? W * 0.54 : W * 0.46);
    let dy = groundY - spriteSize * 0.94;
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
        ctx.font = `700 ${Math.round(Math.min(H * 0.088, W * 0.092))}px ${PIXEL_FONT}`;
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
        ctx.font = `700 ${Math.round(calloutSz * 0.88)}px ${PIXEL_FONT}`;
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
      ctx.font = `700 ${Math.round(Math.min(H * 0.082, W * 0.105))}px ${PIXEL_FONT}`;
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

    this.drawFloatingPartBars(ctx, W, H, target, res.hitSlot, displayHp, res.pierceSlot || null);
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

  drawFloatingPartBars(ctx, W, H, droid, highlightSlot, displayHp = null, pierceSlot = null) {
    const isNarrow = W <= 600 || H > W * 1.1;
    const safeTop = this.getSafeAreaInset("--sat");

    // Classic GBA vertically stacked 4-part HP HUD (top-left corner — zero overlap with center droid or bottom GBA box)
    const padX = isNarrow ? 10 : 24;
    const topY = isNarrow ? safeTop + 16 : 22;
    const cardW = isNarrow ? Math.min(242, Math.round(W * 0.63)) : Math.min(292, Math.round(W * 0.26));
    const rowH = isNarrow ? 34 : 42;
    const gapY = isNarrow ? 5 : 7;
    const slant = isNarrow ? 6 : 8;
    const iconBoxSz = isNarrow ? 26 : 32;
    const hitPulse = 0.5 + 0.5 * Math.sin(this.phaseTime * 24);

    const rows = [
      { slot: "hd", label: "HEAD" },
      { slot: "ra", label: "R-ARM" },
      { slot: "la", label: "L-ARM" },
      { slot: "lg", label: "LEGS" },
    ];

    ctx.save();
    rows.forEach((r, idx) => {
      const cur = displayHp ? displayHp[r.slot] : droid.hp[r.slot];
      const max = droid.maxHp[r.slot];
      const ratio = max > 0 ? clamp01(cur / max) : 0;
      const isBroken = Boolean(droid.broken[r.slot]) || cur <= 0;
      const isPrimaryHit = r.slot === highlightSlot;
      const isPierceHit = Boolean(pierceSlot && r.slot === pierceSlot);
      const isHit = isPrimaryHit || isPierceHit;

      const x0 = padX;
      const y0 = topY + idx * (rowH + gapY);
      const x1 = x0 + cardW;
      const y1 = y0 + rowH;

      // Neopolis angled deep-blue parallelogram plate
      const pts = [
        [x0 + slant, y0],
        [x1, y0],
        [x1 - slant, y1],
        [x0, y1],
      ];
      this.tracePoly(ctx, pts);
      const plateGrad = ctx.createLinearGradient(0, y0, 0, y1);
      if (isHit) {
        plateGrad.addColorStop(0, hitPulse > 0.5 ? "#1D3E8A" : "#132D6B");
        plateGrad.addColorStop(1, "#000B31");
      } else if (isBroken) {
        plateGrad.addColorStop(0, "#1A0A1A");
        plateGrad.addColorStop(1, "#000824");
      } else {
        plateGrad.addColorStop(0, "#011347");
        plateGrad.addColorStop(1, "#000B31");
      }
      ctx.fillStyle = plateGrad;
      ctx.fill();

      // Crisp outer shadow + metallic gold (or crimson on broken, pulsing gold on hit) border
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = "#00000D";
      ctx.stroke();
      ctx.lineWidth = isHit ? 2.2 : 1.6;
      ctx.strokeStyle = isBroken ? "#DA3124" : isHit ? (hitPulse > 0.5 ? "#FFF1B8" : "#FCC43C") : "#D99B25";
      ctx.stroke();

      // Left icon slot with real generated 32-bit GBA pixel-art PNG icon
      const iconX = x0 + slant + (isNarrow ? 4 : 6);
      const iconY = y0 + Math.round((rowH - iconBoxSz) / 2);

      ctx.fillStyle = "#00061F";
      ctx.fillRect(iconX, iconY, iconBoxSz, iconBoxSz);
      ctx.strokeStyle = isBroken ? "#DA3124" : isHit ? "#FCC43C" : "#0B3B99";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(iconX + 0.5, iconY + 0.5, iconBoxSz - 1, iconBoxSz - 1);

      const iconImg = this.assets?.uiIcons?.[r.slot];
      if (iconImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (isBroken) ctx.globalAlpha = 0.38;
        ctx.drawImage(iconImg, iconX + 1, iconY + 1, iconBoxSz - 2, iconBoxSz - 2);
        ctx.restore();
      }

      // Crimson X badge over broken part icon
      if (isBroken) {
        ctx.save();
        ctx.strokeStyle = "#DA3124";
        ctx.lineWidth = isNarrow ? 2.2 : 2.6;
        const m = 5;
        ctx.beginPath();
        ctx.moveTo(iconX + m, iconY + m);
        ctx.lineTo(iconX + iconBoxSz - m, iconY + iconBoxSz - m);
        ctx.moveTo(iconX + iconBoxSz - m, iconY + m);
        ctx.lineTo(iconX + m, iconY + iconBoxSz - m);
        ctx.stroke();
        ctx.restore();
      }

      // Right column: Part label + exact HP readout (top), metallic-gold -> crimson HP tube (bottom)
      const contentL = iconX + iconBoxSz + (isNarrow ? 7 : 9);
      const contentR = x1 - slant - (isNarrow ? 5 : 8);
      const textY = y0 + (isNarrow ? 10 : 12);

      ctx.font = `700 ${isNarrow ? 8.5 : 10}px ${PIXEL_FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isBroken ? "#8B95B2" : isHit ? "#FCC43C" : "#E2DBC8";
      ctx.fillText(r.label, contentL, textY);

      const valTxt = isBroken ? "BROKEN" : `${cur}/${max}`;
      ctx.font = `700 ${isNarrow ? 9 : 11}px ${PIXEL_FONT}`;
      ctx.textAlign = "right";
      ctx.fillStyle = isBroken ? "#DA3124" : ratio <= 0.25 ? "#DA3124" : "#FCC43C";
      ctx.fillText(valTxt, contentR, textY);

      // Metallic-gold -> Crimson HP Tube (ZERO green!)
      const barX = contentL;
      const barW = Math.max(56, contentR - contentL);
      const barY = y0 + (isNarrow ? 19 : 23);
      const barH = isNarrow ? 10 : 12;

      ctx.fillStyle = "#00000D";
      ctx.fillRect(barX - 1.5, barY - 1.5, barW + 3, barH + 3);
      ctx.fillStyle = isBroken ? "#4A1525" : "#0B3B99";
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
      ctx.fillStyle = isBroken ? "#0C0618" : "#01031A";
      ctx.fillRect(barX, barY, barW, barH);

      const fillW = isBroken ? 0 : Math.round(barW * ratio);
      if (fillW > 0) {
        const hpGrad = ctx.createLinearGradient(0, barY, 0, barY + barH);
        if (ratio > 0.5) {
          hpGrad.addColorStop(0, "#FCC43C");
          hpGrad.addColorStop(1, "#D99B25");
        } else if (ratio > 0.25) {
          hpGrad.addColorStop(0, "#F7B662");
          hpGrad.addColorStop(1, "#A97F3A");
        } else {
          hpGrad.addColorStop(0, "#DA3124");
          hpGrad.addColorStop(1, "#9B0002");
        }
        ctx.fillStyle = hpGrad;
        ctx.fillRect(barX, barY, fillW, barH);
        ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
        ctx.fillRect(barX, barY, fillW, 2);
      }
    });
    ctx.restore();
  }

  renderSlitWipe(ctx, W, H, progress) {
    const barH = Math.ceil((H / 2) * Math.min(1, progress * 1.15));
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);
  }
}
