// X Droids Alpha 1.1 — 100% Real 32-Bit GBA PNG Overworld & Indoor Map Engine
// True 8-directional A* Tap-to-Walk + Keyboard Movement + 8-Dir PNG Walk/Idle + NPC Idle Animations
import { TILE_SIZE, OBJECT_BY_ID } from "./assets.js";
import { createStarterTownMap, INDOOR_MAPS } from "./data.js";

function isGrassTile(id) {
  return id === "grass" || id === "grass_tuft" || id === "grass_flower";
}
function isPathTile(id) {
  return id === "cobble" || id === "cobble_curb" || id === "sandstone" || id === "arena_sand";
}
function isWaterTile(id) {
  return id === "water";
}
function tileAt(ground, x, y, w, h) {
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  return ground[y][x] || "grass";
}

function dirTo8(dx, dy, fallback = "s") {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return fallback;
  const ang = Math.atan2(dy, dx); // -PI..PI, 0 = East, PI/2 = South
  const oct = Math.round(ang / (Math.PI / 4));
  const map = {
    0: "e",
    1: "se",
    2: "s",
    3: "sw",
    4: "w",
    "-4": "w",
    "-3": "nw",
    "-2": "n",
    "-1": "ne",
  };
  return map[oct] || fallback;
}

function normalizeDir(d) {
  if (d === "down") return "s";
  if (d === "up") return "n";
  if (d === "left") return "w";
  if (d === "right") return "e";
  return d || "s";
}

function drawGroundAutoTile(ctx, assets, ground, x, y, w, h, ts) {
  const edges = assets.edges;
  if (!edges) return;
  const gId = ground[y][x] || "grass";
  const px = x * ts;
  const py = y * ts;
  const n = tileAt(ground, x, y - 1, w, h);
  const s = tileAt(ground, x, y + 1, w, h);
  const e = tileAt(ground, x + 1, y, w, h);
  const wT = tileAt(ground, x - 1, y, w, h);
  const nw = tileAt(ground, x - 1, y - 1, w, h);
  const ne = tileAt(ground, x + 1, y - 1, w, h);
  const sw = tileAt(ground, x - 1, y + 1, w, h);
  const se = tileAt(ground, x + 1, y + 1, w, h);

  if (isPathTile(gId)) {
    const prefix = (gId === "sandstone" || gId === "arena_sand") ? "sand" : "cobble";
    const gN = isGrassTile(n), gS = isGrassTile(s), gE = isGrassTile(e), gW = isGrassTile(wT);
    if (gN) ctx.drawImage(edges[`${prefix}_n`], px, py, ts, ts);
    if (gS) ctx.drawImage(edges[`${prefix}_s`], px, py, ts, ts);
    if (gW) ctx.drawImage(edges[`${prefix}_w`], px, py, ts, ts);
    if (gE) ctx.drawImage(edges[`${prefix}_e`], px, py, ts, ts);
    if (gN && gW) ctx.drawImage(edges[`${prefix}_outer_nw`], px, py, ts, ts);
    if (gN && gE) ctx.drawImage(edges[`${prefix}_outer_ne`], px, py, ts, ts);
    if (gS && gW) ctx.drawImage(edges[`${prefix}_outer_sw`], px, py, ts, ts);
    if (gS && gE) ctx.drawImage(edges[`${prefix}_outer_se`], px, py, ts, ts);
    if (!gN && !gW && isGrassTile(nw)) ctx.drawImage(edges[`${prefix}_inner_nw`], px, py, ts, ts);
    if (!gN && !gE && isGrassTile(ne)) ctx.drawImage(edges[`${prefix}_inner_ne`], px, py, ts, ts);
    if (!gS && !gW && isGrassTile(sw)) ctx.drawImage(edges[`${prefix}_inner_sw`], px, py, ts, ts);
    if (!gS && !gE && isGrassTile(se)) ctx.drawImage(edges[`${prefix}_inner_se`], px, py, ts, ts);
  } else if (isWaterTile(gId)) {
    const lN = !isWaterTile(n), lS = !isWaterTile(s), lE = !isWaterTile(e), lW = !isWaterTile(wT);
    if (lN) ctx.drawImage(edges.water_n, px, py, ts, ts);
    if (lS) ctx.drawImage(edges.water_s, px, py, ts, ts);
    if (lW) ctx.drawImage(edges.water_w, px, py, ts, ts);
    if (lE) ctx.drawImage(edges.water_e, px, py, ts, ts);
    if (lN && lW) ctx.drawImage(edges.water_outer_nw, px, py, ts, ts);
    if (lN && lE) ctx.drawImage(edges.water_outer_ne, px, py, ts, ts);
    if (lS && lW) ctx.drawImage(edges.water_outer_sw, px, py, ts, ts);
    if (lS && lE) ctx.drawImage(edges.water_outer_se, px, py, ts, ts);
    if (!lN && !lW && !isWaterTile(nw)) ctx.drawImage(edges.water_inner_nw, px, py, ts, ts);
    if (!lN && !lE && !isWaterTile(ne)) ctx.drawImage(edges.water_inner_ne, px, py, ts, ts);
    if (!lS && !lW && !isWaterTile(sw)) ctx.drawImage(edges.water_inner_sw, px, py, ts, ts);
    if (!lS && !lE && !isWaterTile(se)) ctx.drawImage(edges.water_inner_se, px, py, ts, ts);
  }
}

// 8-directional A* with octile heuristic & strict corner-cutting prevention
function findPath8(startX, startY, goalX, goalY, gridW, gridH, isWalkable) {
  const key = (x, y) => y * gridW + x;
  if (startX === goalX && startY === goalY) return [];

  const open = [{ x: startX, y: startY, g: 0, f: 0 }];
  const gScore = new Map([[key(startX, startY), 0]]);
  const cameFrom = new Map();
  const closed = new Set();

  const h = (x, y) => {
    const dx = Math.abs(x - goalX);
    const dy = Math.abs(y - goalY);
    return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
  };

  const dirs = [
    [0, -1, 1], [1, 0, 1], [0, 1, 1], [-1, 0, 1],
    [1, -1, Math.SQRT2], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
  ];

  let iter = 0;
  while (open.length > 0 && iter++ < 900) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const cur = open.splice(bestIdx, 1)[0];
    const ck = key(cur.x, cur.y);
    if (closed.has(ck)) continue;
    closed.add(ck);

    if (cur.x === goalX && cur.y === goalY) {
      const path = [];
      let trace = ck;
      while (cameFrom.has(trace)) {
        const py = Math.floor(trace / gridW);
        const px = trace % gridW;
        path.push({ gx: px, gy: py });
        trace = cameFrom.get(trace);
      }
      path.reverse();
      return path;
    }

    for (const [ox, oy, cost] of dirs) {
      const nx = cur.x + ox;
      const ny = cur.y + oy;
      if (nx < 0 || ny < 0 || nx >= gridW || ny >= gridH) continue;
      if (!isWalkable(nx, ny)) continue;
      // Never clip corners on diagonal steps!
      if (ox !== 0 && oy !== 0) {
        if (!isWalkable(cur.x + ox, cur.y) || !isWalkable(cur.x, cur.y + oy)) continue;
      }
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      const ng = cur.g + cost;
      const prev = gScore.get(nk);
      if (prev === undefined || ng < prev) {
        gScore.set(nk, ng);
        cameFrom.set(nk, ck);
        open.push({ x: nx, y: ny, g: ng, f: ng + h(nx, ny) });
      }
    }
  }
  return null;
}

export class OverworldEngine {
  constructor(assets, callbacks) {
    this.assets = assets;
    this.cb = callbacks;
    this.townMap = createStarterTownMap();
    this.scene = "bedroom"; // "bedroom" | "town" | "lab" | "colosseum"
    this.player = { x: 136, y: 132, dir: "s", moving: false, stepTimer: 0 };
    this.trail = [];
    this.time = 0;
    this.doorCooldown = 0;
    this.rivalTriggeredThisVisit = false;

    // Tap-to-walk state
    this.path = [];
    this.tapMarker = null; // { x, y, ttl }
    this.pendingAction = null;
    this.lastView = { scene: "bedroom", scale: 1, ox: 0, oy: 0, zoom: 3, camX: 0, camY: 0 };
  }

  enterScene(sceneId, spawnOverride = null) {
    this.scene = sceneId;
    this.doorCooldown = 0.55;
    this.rivalTriggeredThisVisit = false;
    this.clearTapPath();
    if (sceneId === "town") {
      const sp = spawnOverride || { x: 20.5 * TILE_SIZE, y: 5.5 * TILE_SIZE, dir: "s" };
      this.player.x = sp.x;
      this.player.y = sp.y;
      this.player.dir = normalizeDir(sp.dir);
    } else {
      const im = INDOOR_MAPS[sceneId];
      const sp = spawnOverride || im.spawn;
      this.player.x = sp.x;
      this.player.y = sp.y;
      this.player.dir = normalizeDir(sp.dir);
    }
    const behindVec = {
      s: [0, -1], n: [0, 1], e: [-1, 0], w: [1, 0],
      se: [-0.7, -0.7], sw: [0.7, -0.7], ne: [-0.7, 0.7], nw: [0.7, 0.7],
    };
    const dist = sceneId === "town" ? TILE_SIZE : 20;
    const primary = behindVec[this.player.dir] || [0, -1];
    const candidates = [primary, [0, -1], [0, 1], [-1, 0], [1, 0]];
    let fx = this.player.x + primary[0] * dist;
    let fy = this.player.y + primary[1] * dist;
    for (const [vx, vy] of candidates) {
      const tx = this.player.x + vx * dist;
      const ty = this.player.y + vy * dist;
      if (sceneId === "town") {
        const gx = Math.floor(tx / TILE_SIZE);
        const gy = Math.floor(ty / TILE_SIZE);
        const m = this.townMap;
        if (gx >= 0 && gy >= 0 && gx < m.width && gy < m.height && !m.collision[gy][gx]) {
          fx = tx;
          fy = ty;
          break;
        }
      } else {
        const im = INDOOR_MAPS[sceneId];
        const b = im.walkBounds;
        if (b && tx >= b.minX && tx <= b.maxX && ty >= b.minY && ty <= b.maxY) {
          fx = tx;
          fy = ty;
          break;
        }
      }
    }
    this.trail = [];
    for (let i = 0; i < 16; i++) {
      const frac = i / 11;
      const clamped = Math.min(1, frac);
      this.trail.push({
        x: this.player.x + (fx - this.player.x) * clamped,
        y: this.player.y + (fy - this.player.y) * clamped,
        dir: this.player.dir,
      });
    }
  }

  clearTapPath() {
    this.path = [];
    this.tapMarker = null;
    this.pendingAction = null;
  }

  screenToWorld(sx, sy) {
    const v = this.lastView;
    if (this.scene === "town") {
      return {
        x: sx / v.zoom + v.camX,
        y: sy / v.zoom + v.camY,
      };
    }
    return {
      x: (sx - v.ox) / v.scale,
      y: (sy - v.oy) / v.scale,
    };
  }

  detectTapTarget(wx, wy, state) {
    if (this.scene === "town") {
      for (const n of this.getTownNpcs(state)) {
        if (Math.hypot(wx - n.x, wy - (n.y - 6)) <= 16) {
          return { kind: "npc", id: n.id, targetX: n.x, targetY: n.y };
        }
      }
      if (Math.hypot(wx - 7.5 * TILE_SIZE, wy - 6.5 * TILE_SIZE) <= 14) {
        return { kind: "sign", targetX: 7.5 * TILE_SIZE, targetY: 6.5 * TILE_SIZE };
      }
      if (wx >= 2.2 * TILE_SIZE && wx <= 4.8 * TILE_SIZE && wy >= 2.5 * TILE_SIZE && wy <= 4.8 * TILE_SIZE) {
        return { kind: "door", targetX: 3.5 * TILE_SIZE, targetY: 4.2 * TILE_SIZE };
      }
      if (wx >= 19.2 * TILE_SIZE && wx <= 21.8 * TILE_SIZE && wy >= 2.5 * TILE_SIZE && wy <= 4.8 * TILE_SIZE) {
        return { kind: "door", targetX: 20.5 * TILE_SIZE, targetY: 4.2 * TILE_SIZE };
      }
      if (wx >= 10.0 * TILE_SIZE && wx <= 13.0 * TILE_SIZE && wy <= 2.2 * TILE_SIZE) {
        return { kind: "door", targetX: 11.5 * TILE_SIZE, targetY: 1.5 * TILE_SIZE };
      }
      return null;
    }

    const im = INDOOR_MAPS[this.scene];
    if (this.scene === "bedroom") {
      const desk = im.hotspots[0];
      if (wx >= 252 && wx <= 366 && wy >= 18 && wy <= 132) {
        return { kind: "comm_desk", targetX: desk.x + desk.w / 2, targetY: desk.y + desk.h / 2 };
      }
      const ex = im.exitZone;
      if (wx >= ex.x - 10 && wx <= ex.x + ex.w + 10 && wy >= ex.y - 10 && wy <= ex.y + ex.h + 16) {
        return { kind: "exit", targetX: ex.x + ex.w / 2, targetY: ex.y + ex.h / 2 };
      }
    } else if (this.scene === "lab") {
      if (Math.hypot(wx - im.mayaPos.x, wy - (im.mayaPos.y - 12)) <= 26) {
        return { kind: "maya", targetX: im.mayaPos.x, targetY: im.mayaPos.y };
      }
      for (const p of im.pedestals) {
        if (Math.hypot(wx - p.x, wy - (p.y - 12)) <= 28) {
          return { kind: "pedestal", starterId: p.starterId, targetX: p.x, targetY: p.y };
        }
      }
      const ex = im.exitZone;
      if (wx >= ex.x - 10 && wx <= ex.x + ex.w + 10 && wy >= ex.y - 10 && wy <= ex.y + ex.h + 16) {
        return { kind: "exit", targetX: ex.x + ex.w / 2, targetY: ex.y + ex.h / 2 };
      }
    } else if (this.scene === "colosseum") {
      if (Math.hypot(wx - im.championPos.x, wy - (im.championPos.y - 12)) <= 28 ||
          Math.hypot(wx - im.receptionPos.x, wy - (im.receptionPos.y - 10)) <= 28) {
        return { kind: "colosseum", targetX: im.championPos.x, targetY: im.championPos.y };
      }
      const ag = im.arenaGateZone;
      if (wx >= ag.x - 10 && wx <= ag.x + ag.w + 10 && wy >= ag.y - 20 && wy <= ag.y + ag.h + 10) {
        return { kind: "colosseum", targetX: ag.x + ag.w / 2, targetY: ag.y + ag.h / 2 };
      }
      const ex = im.exitZone;
      if (wx >= ex.x - 10 && wx <= ex.x + ex.w + 10 && wy >= ex.y - 10 && wy <= ex.y + ex.h + 16) {
        return { kind: "exit", targetX: ex.x + ex.w / 2, targetY: ex.y + ex.h / 2 };
      }
    }
    return null;
  }

  handleTap(sx, sy, state) {
    const { x: wx, y: wy } = this.screenToWorld(sx, sy);
    const hit = this.detectTapTarget(wx, wy, state);
    const destX = hit ? hit.targetX : wx;
    const destY = hit ? hit.targetY : wy;

    const cellSize = TILE_SIZE;
    const gridW = this.scene === "town" ? this.townMap.width : Math.floor(INDOOR_MAPS[this.scene].w / cellSize);
    const gridH = this.scene === "town" ? this.townMap.height : Math.floor(INDOOR_MAPS[this.scene].h / cellSize);

    const startGx = Math.max(0, Math.min(gridW - 1, Math.floor(this.player.x / cellSize)));
    const startGy = Math.max(0, Math.min(gridH - 1, Math.floor(this.player.y / cellSize)));
    let goalGx = Math.max(0, Math.min(gridW - 1, Math.floor(destX / cellSize)));
    let goalGy = Math.max(0, Math.min(gridH - 1, Math.floor(destY / cellSize)));

    const isWalkable = (gx, gy) => {
      if (gx === startGx && gy === startGy) return true;
      const cx = gx * cellSize + cellSize / 2;
      const cy = gy * cellSize + cellSize / 2;
      return this.canMoveTo(cx, cy, state);
    };

    // If tapped cell is solid (e.g. NPC, pedestal, desk, wall), find nearest walkable neighbor!
    if (!isWalkable(goalGx, goalGy)) {
      let best = null;
      let bestScore = Infinity;
      for (let rad = 1; rad <= 4 && !best; rad++) {
        for (let oy = -rad; oy <= rad; oy++) {
          for (let ox = -rad; ox <= rad; ox++) {
            const nx = goalGx + ox;
            const ny = goalGy + oy;
            if (nx < 0 || ny < 0 || nx >= gridW || ny >= gridH) continue;
            if (!isWalkable(nx, ny)) continue;
            const dGoal = Math.hypot(ox, oy);
            const dPlayer = Math.hypot(nx - startGx, ny - startGy) * 0.12;
            const score = dGoal + dPlayer;
            if (score < bestScore) {
              bestScore = score;
              best = { gx: nx, gy: ny };
            }
          }
        }
      }
      if (!best) return false;
      goalGx = best.gx;
      goalGy = best.gy;
    }

    const rawPath = findPath8(startGx, startGy, goalGx, goalGy, gridW, gridH, isWalkable);
    if (!rawPath) return false;

    this.path = rawPath.map((node) => ({
      x: node.gx * cellSize + cellSize / 2,
      y: node.gy * cellSize + cellSize / 2,
    }));
    this.tapMarker = {
      x: goalGx * cellSize + cellSize / 2,
      y: goalGy * cellSize + cellSize / 2,
      ttl: 1.8,
    };
    this.pendingAction = hit;

    // If already standing right next to the tapped NPC/object, trigger immediately!
    if (this.path.length === 0 && hit) {
      this.executePendingAction(state);
    }
    return true;
  }

  executePendingAction(state) {
    const act = this.pendingAction;
    this.pendingAction = null;
    if (!act) return;
    this.player.dir = dirTo8(act.targetX - this.player.x, act.targetY - this.player.y, this.player.dir);
    if (act.kind === "comm_desk") {
      this.cb.onReadMayaComm();
    } else if (act.kind === "maya") {
      this.cb.onTalkToMaya();
    } else if (act.kind === "pedestal") {
      if (!state.starterId) this.cb.onOpenStarterPicker(act.starterId);
      else this.cb.onTalkToMaya();
    } else if (act.kind === "colosseum") {
      this.cb.onOpenColosseum();
    } else if (act.kind === "npc") {
      if (act.id === "kai") this.cb.onRivalChallenge();
      else {
        this.cb.onDialogue([
          {
            speaker: "TAMER SAM",
            portrait: "headband",
            text: "Tip: Tap DECK anytime after Maya gives you your Droid Deck to swap modular parts you win in battle!",
          },
        ]);
      }
    } else if (act.kind === "sign") {
      this.cb.onDialogue([
        { speaker: "TOWN SIGN", portrait: null, text: "WEST: Maya's Robotics LAB  |  NORTH: X Droid Colosseum  |  EAST: Your House" },
      ]);
    }
  }

  update(dt, input, state) {
    this.time += dt;
    if (this.doorCooldown > 0) this.doorCooldown -= dt;
    if (this.tapMarker) {
      this.tapMarker.ttl -= dt;
      if (this.tapMarker.ttl <= 0 && this.path.length === 0) {
        this.tapMarker = null;
      }
    }

    let dx = 0, dy = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;

    const speed = this.scene === "town" ? 68 : 96;

    if (dx !== 0 || dy !== 0) {
      // Manual keyboard input overrides any tap path cleanly
      this.clearTapPath();
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      this.player.moving = true;
      this.player.dir = dirTo8(dx, dy, this.player.dir);
      this.player.stepTimer += dt * 8.2;

      const nx = this.player.x + dx * speed * dt;
      const ny = this.player.y + dy * speed * dt;
      if (this.canMoveTo(nx, this.player.y, state)) this.player.x = nx;
      if (this.canMoveTo(this.player.x, ny, state)) this.player.y = ny;

      this.recordTrail();
    } else if (this.path.length > 0) {
      // Smooth 8-directional A* path following (normalized speed on diagonals!)
      const next = this.path[0];
      const vx = next.x - this.player.x;
      const vy = next.y - this.player.y;
      const dist = Math.hypot(vx, vy);
      const stepDist = speed * dt;

      if (dist <= stepDist + 0.5) {
        this.player.x = next.x;
        this.player.y = next.y;
        this.path.shift();
        if (dist > 0.2) this.player.dir = dirTo8(vx, vy, this.player.dir);
        this.player.stepTimer += dt * 8.2;
        this.player.moving = this.path.length > 0;
        this.recordTrail();
        if (this.path.length === 0) {
          this.tapMarker = null;
          if (this.pendingAction) this.executePendingAction(state);
        }
      } else {
        const ux = vx / dist;
        const uy = vy / dist;
        this.player.dir = dirTo8(ux, uy, this.player.dir);
        this.player.x += ux * stepDist;
        this.player.y += uy * stepDist;
        this.player.moving = true;
        this.player.stepTimer += dt * 8.2;
        this.recordTrail();
      }
    } else {
      this.player.moving = false;
      this.player.stepTimer = 0;
    }

    if (this.doorCooldown <= 0) {
      this.checkZones(state);
    }
  }

  recordTrail() {
    const last = this.trail[0];
    if (!last || Math.hypot(this.player.x - last.x, this.player.y - last.y) >= 2.2) {
      this.trail.unshift({ x: this.player.x, y: this.player.y, dir: this.player.dir });
      if (this.trail.length > 18) this.trail.pop();
    }
  }

  canMoveTo(px, py, state) {
    if (this.scene === "town") {
      const m = this.townMap;
      const rad = 4.2;
      const pts = [
        [px - rad, py - 2],
        [px + rad, py - 2],
        [px - rad, py + 4],
        [px + rad, py + 4],
      ];
      for (const [cx, cy] of pts) {
        const tx = Math.floor(cx / TILE_SIZE);
        const ty = Math.floor(cy / TILE_SIZE);
        if (tx < 0 || ty < 0 || tx >= m.width || ty >= m.height) return false;
        if (m.collision[ty][tx]) return false;
      }
      const npcs = this.getTownNpcs(state);
      for (const n of npcs) {
        if (Math.hypot(px - n.x, py - n.y) < 11) return false;
      }
      return true;
    } else {
      const im = INDOOR_MAPS[this.scene];
      const b = im.walkBounds;
      if (px < b.minX || px > b.maxX || py < b.minY || py > b.maxY) return false;
      for (const o of im.obstacles) {
        if (px + 8 > o.x && px - 8 < o.x + o.w && py + 6 > o.y && py - 6 < o.y + o.h) {
          return false;
        }
      }
      if (this.scene === "lab") {
        if (Math.hypot(px - im.mayaPos.x, py - im.mayaPos.y) < 18) return false;
      }
      if (this.scene === "colosseum") {
        if (Math.hypot(px - im.championPos.x, py - im.championPos.y) < 18) return false;
      }
      return true;
    }
  }

  getTownNpcs(state) {
    return [
      { id: "kai", name: "Kai", sprite: "spiky", portrait: "spiky", x: 11.5 * TILE_SIZE, y: 6.7 * TILE_SIZE, seed: 0.4 },
      { id: "townsfolk", name: "Tamer Sam", sprite: "headband", portrait: "headband", x: 15.0 * TILE_SIZE, y: 5.2 * TILE_SIZE, seed: 1.9 },
    ];
  }

  getNpcIdleSprite(spriteKey, seed = 0) {
    const frames = this.assets.sprites[spriteKey]?.idleFrames;
    if (!frames || frames.length < 3) return this.assets.sprites[spriteKey].down[0];
    // Natural staggered breathing (~1.2s cycle) + occasional eye-blink every ~3.6s
    const t = this.time + seed * 1.7;
    const blinkPhase = t % 3.7;
    if (blinkPhase > 3.52) return frames[2];
    const breathIdx = Math.floor(t / 0.65) % 2;
    return frames[breathIdx];
  }

  getHeroSprite() {
    const anim = this.assets.sprites.cap.anim8;
    const set = anim[this.player.dir] || anim.s;
    if (this.player.moving) {
      const idx = Math.floor(this.player.stepTimer) % 4;
      return set.walk[idx];
    }
    // Natural idle breath / blink when standing still
    const blinkCycle = this.time % 3.4;
    if (blinkCycle > 3.22 || (Math.floor(this.time / 0.7) % 2 === 1 && this.player.dir !== "s")) {
      return set.idle[1];
    }
    return set.idle[0];
  }

  getDroidSprite(archId, dir, moving) {
    const anim = this.assets.droids[archId]?.anim8 || this.assets.droids.crosser.anim8;
    const set = anim[normalizeDir(dir)] || anim.s;
    if (moving) {
      const idx = Math.floor(this.player.stepTimer) % 4;
      return set.walk[idx];
    }
    const idleIdx = Math.floor((this.time + 0.35) / 0.6) % 2;
    return set.idle[idleIdx];
  }

  checkZones(state) {
    const { x, y } = this.player;
    if (this.scene === "bedroom") {
      const ex = INDOOR_MAPS.bedroom.exitZone;
      if (x >= ex.x && x <= ex.x + ex.w && y >= ex.y && y <= ex.y + ex.h) {
        this.cb.onTransition("town", { x: 20.5 * TILE_SIZE, y: 5.4 * TILE_SIZE, dir: "s" });
      }
      return;
    }

    if (this.scene === "lab") {
      const ex = INDOOR_MAPS.lab.exitZone;
      if (x >= ex.x && x <= ex.x + ex.w && y >= ex.y && y <= ex.y + ex.h) {
        this.cb.onTransition("town", { x: 3.5 * TILE_SIZE, y: 5.5 * TILE_SIZE, dir: "s" });
      }
      return;
    }

    if (this.scene === "colosseum") {
      const ex = INDOOR_MAPS.colosseum.exitZone;
      if (x >= ex.x && x <= ex.x + ex.w && y >= ex.y && y <= ex.y + ex.h) {
        this.cb.onTransition("town", { x: 11.5 * TILE_SIZE, y: 2.8 * TILE_SIZE, dir: "s" });
        return;
      }
      const ag = INDOOR_MAPS.colosseum.arenaGateZone;
      if (x >= ag.x && x <= ag.x + ag.w && y >= ag.y && y <= ag.y + ag.h) {
        this.doorCooldown = 1.0;
        this.clearTapPath();
        this.cb.onOpenColosseum();
      }
      return;
    }

    if (this.scene === "town") {
      const tx = x / TILE_SIZE;
      const ty = y / TILE_SIZE;
      if (tx >= 2.7 && tx <= 4.3 && ty >= 3.6 && ty <= 4.75) {
        this.cb.onTransition("lab");
        return;
      }
      if (tx >= 19.6 && tx <= 21.1 && ty >= 3.6 && ty <= 4.75) {
        this.cb.onTransition("bedroom", { x: 192, y: 214, dir: "n" });
        return;
      }
      if (tx >= 10.4 && tx <= 12.6 && ty <= 1.75) {
        this.clearTapPath();
        if (!state.starterId) {
          this.doorCooldown = 1.0;
          this.player.y = 2.5 * TILE_SIZE;
          this.cb.onDialogue([
            { speaker: "MAYA'S NOTE", portrait: "maya", text: "You need an X Droid first! Head to Maya's LAB on the west side of Starter Town." },
          ]);
        } else if (!state.rivalDefeated) {
          this.doorCooldown = 1.0;
          this.player.y = 2.5 * TILE_SIZE;
          this.cb.onDialogue([
            { speaker: "KAI", portrait: "spiky", text: "Hey! Not so fast! You have to beat me on Droid Plaza before stepping into the Colosseum!" },
          ]);
        } else {
          this.cb.onTransition("colosseum");
        }
        return;
      }

      if (state.starterId && !state.rivalDefeated && !this.rivalTriggeredThisVisit) {
        const distToKai = Math.hypot(x - 11.5 * TILE_SIZE, y - 6.7 * TILE_SIZE);
        if (distToKai < 56 || (tx >= 7.5 && tx <= 14.5 && ty >= 5.5 && ty <= 9.5)) {
          this.rivalTriggeredThisVisit = true;
          this.clearTapPath();
          this.cb.onRivalChallenge();
        }
      }
    }
  }

  interact(state) {
    const { x, y } = this.player;
    if (this.scene === "bedroom") {
      const desk = INDOOR_MAPS.bedroom.hotspots[0];
      if (x >= desk.x - 36 && x <= desk.x + desk.w + 24 && y <= desk.y + desk.h + 44) {
        this.cb.onReadMayaComm();
        return true;
      }
      this.cb.onDialogue([
        { speaker: "YOU", portrait: "cap", text: "Maya's message is waiting on the comm-terminal! Let's head out the door to her Lab in Starter Town." },
      ]);
      return true;
    }

    if (this.scene === "lab") {
      const im = INDOOR_MAPS.lab;
      let bestPed = null;
      let bestDist = 52;
      for (const p of im.pedestals) {
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < bestDist) {
          bestDist = d;
          bestPed = p;
        }
      }
      if (bestPed && !state.starterId) {
        this.cb.onOpenStarterPicker(bestPed.starterId);
        return true;
      }
      this.cb.onTalkToMaya();
      return true;
    }

    if (this.scene === "colosseum") {
      this.cb.onOpenColosseum();
      return true;
    }

    if (this.scene === "town") {
      const npcs = this.getTownNpcs(state);
      for (const n of npcs) {
        if (Math.hypot(x - n.x, y - n.y) < 30) {
          if (n.id === "kai") this.cb.onRivalChallenge();
          else {
            this.cb.onDialogue([
              {
                speaker: "TAMER SAM",
                portrait: "headband",
                text: "Tip: Tap DECK anytime after Maya gives you your Droid Deck to swap modular parts you win in battle!",
              },
            ]);
          }
          return true;
        }
      }
      if (Math.hypot(x - 7.5 * TILE_SIZE, y - 6.5 * TILE_SIZE) < 26) {
        this.cb.onDialogue([
          { speaker: "TOWN SIGN", portrait: null, text: "WEST: Maya's Robotics LAB  |  NORTH: X Droid Colosseum  |  EAST: Your House" },
        ]);
        return true;
      }
    }
    return false;
  }

  render(ctx, viewW, viewH, state) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#16202a";
    ctx.fillRect(0, 0, viewW, viewH);

    if (this.scene === "town") {
      this.renderTown(ctx, viewW, viewH, state);
    } else {
      this.renderIndoor(ctx, viewW, viewH, state);
    }
  }

  drawTapMarker(ctx, cx, cy, half = 7) {
    const pulse = Math.sin(this.time * 10) * 1.2;
    const r = Math.round(half + pulse);
    const x0 = Math.round(cx - r);
    const y0 = Math.round(cy - r);
    const x1 = Math.round(cx + r);
    const y1 = Math.round(cy + r);
    const arm = 4;

    ctx.save();
    ctx.fillStyle = "rgba(254, 240, 138, 0.22)";
    ctx.fillRect(x0 + 1, y0 + 1, r * 2 - 2, r * 2 - 2);

    ctx.fillStyle = "#1e293b";
    // Subtle dark outer corner shadow
    ctx.fillRect(x0 - 1, y0 - 1, arm + 2, 3);
    ctx.fillRect(x0 - 1, y0 - 1, 3, arm + 2);
    ctx.fillRect(x1 - arm - 1, y0 - 1, arm + 2, 3);
    ctx.fillRect(x1 - 2, y0 - 1, 3, arm + 2);
    ctx.fillRect(x0 - 1, y1 - 2, arm + 2, 3);
    ctx.fillRect(x0 - 1, y1 - arm - 1, 3, arm + 2);
    ctx.fillRect(x1 - arm - 1, y1 - 2, arm + 2, 3);
    ctx.fillRect(x1 - 2, y1 - arm - 1, 3, arm + 2);

    ctx.fillStyle = "#fef08a";
    ctx.fillRect(x0, y0, arm, 2);
    ctx.fillRect(x0, y0, 2, arm);
    ctx.fillRect(x1 - arm, y0, arm, 2);
    ctx.fillRect(x1 - 2, y0, 2, arm);
    ctx.fillRect(x0, y1 - 2, arm, 2);
    ctx.fillRect(x0, y1 - arm, 2, arm);
    ctx.fillRect(x1 - arm, y1 - 2, arm, 2);
    ctx.fillRect(x1 - 2, y1 - arm, 2, arm);
    ctx.restore();
  }

  renderTown(ctx, viewW, viewH, state) {
    const m = this.townMap;
    const ts = TILE_SIZE;
    const worldW = m.width * ts;
    const worldH = m.height * ts;

    const isPortraitMobile = viewH > viewW * 1.15 && viewW <= 540;
    const zoom = isPortraitMobile
      ? Math.max(2.6, Math.min(3.5, viewW / 160))
      : Math.max(2.2, Math.min(3.5, Math.min(viewW / 320, viewH / 200)));
    const camW = viewW / zoom;
    const camH = viewH / zoom;

    let camX = this.player.x - camW / 2;
    let camY = this.player.y - camH / 2;
    if (worldW <= camW) camX = (worldW - camW) / 2;
    else camX = Math.max(0, Math.min(worldW - camW, camX));
    if (worldH <= camH) camY = (worldH - camH) / 2;
    else camY = Math.max(0, Math.min(worldH - camH, camY));

    const rCamX = Math.round(camX);
    const rCamY = Math.round(camY);
    this.lastView = { scene: "town", zoom, camX: rCamX, camY: rCamY, scale: zoom, ox: -rCamX * zoom, oy: -rCamY * zoom };

    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-rCamX, -rCamY);

    // 1. Ground tiles + 38 PNG organic edges
    const waterFrame = Math.floor(this.time * 2) % 2;
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        const gId = m.ground[y][x];
        let img;
        if (gId === "grass") {
          const hash = ((x * 37 + y * 17) ^ (x * y * 13)) >>> 0;
          const vars = this.assets.ground.grassVariants;
          img = vars[hash % vars.length];
        } else if (gId === "water") {
          img = this.assets.ground.water[waterFrame];
        } else if (gId === "grass_flower") {
          const arr = this.assets.ground.grass_flower;
          img = arr[(x + y) % arr.length];
        } else {
          img = (this.assets.ground[gId] || this.assets.ground.grass)[0];
        }
        ctx.drawImage(img, x * ts, y * ts, ts, ts);
        drawGroundAutoTile(ctx, this.assets, m.ground, x, y, m.width, m.height, ts);
      }
    }

    // Subtle GBA pixel tap-marker on destination tile while walking
    if (this.tapMarker) {
      this.drawTapMarker(ctx, this.tapMarker.x, this.tapMarker.y, 7);
    }

    // 2. Collect Y-sorted renderables
    const drawList = [];

    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        const objId = m.objects[y][x];
        if (!objId) continue;
        const meta = OBJECT_BY_ID[objId];
        const img = this.assets.objects[objId];
        if (!meta || !img) continue;
        const px = x * ts;
        const py = y * ts;
        const pw = meta.w * ts;
        const ph = meta.h * ts;
        const sortY = (y + meta.h) * ts - (objId === "arena_arch" ? 18 : 2);
        drawList.push({
          sortY,
          draw: () => {
            if (objId === "lab_building" || objId === "town_house") {
              ctx.drawImage(this.assets.edges.shadow_rect, px - 2, py + ph - 5, pw + 4, 8);
            } else if (objId === "tree" || objId === "fountain" || objId === "bush") {
              ctx.drawImage(this.assets.edges.shadow_ellipse, px + 1, py + ph - 6, pw - 2, 7);
            }
            ctx.drawImage(img, px, py, pw, ph);
          },
        });
      }
    }

    // Animated NPCs (real 3-frame breathing + blink PNG idle sheets)
    for (const n of this.getTownNpcs(state)) {
      const spr = this.getNpcIdleSprite(n.sprite, n.seed);
      drawList.push({
        sortY: n.y + 4,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, n.x - 7, n.y + 1, 14, 5);
          ctx.drawImage(spr, Math.round(n.x - 8), Math.round(n.y - 16), 16, 20);
        },
      });
    }

    // Starter Follower (true 8-directional walk & idle PNG!)
    if (state.starterId && this.trail.length > 0) {
      const fPos = this.trail[Math.min(9, this.trail.length - 1)];
      const leadArch = state.droidParts?.hd || state.starterId;
      const fSpr = this.getDroidSprite(leadArch, fPos.dir, this.player.moving);
      drawList.push({
        sortY: fPos.y + 4,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, fPos.x - 7, fPos.y + 1, 14, 5);
          ctx.drawImage(fSpr, Math.round(fPos.x - 8), Math.round(fPos.y - 16), 16, 20);
        },
      });
    }

    // Player (true 8-directional walk & idle PNG!)
    const pSpr = this.getHeroSprite();
    drawList.push({
      sortY: this.player.y + 4,
      draw: () => {
        ctx.drawImage(this.assets.edges.shadow_ellipse, this.player.x - 7, this.player.y + 1, 14, 5);
        ctx.drawImage(pSpr, Math.round(this.player.x - 8), Math.round(this.player.y - 16), 16, 20);
      },
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    if (!state.starterId) {
      const bob = Math.sin(this.time * 5) * 2;
      this.drawGbaMarker(ctx, 3.5 * ts, 1.4 * ts + bob, "LAB");
    } else if (!state.rivalDefeated) {
      const bob = Math.sin(this.time * 5) * 2;
      this.drawGbaMarker(ctx, 11.5 * ts, 5.2 * ts + bob, "!");
    } else {
      const bob = Math.sin(this.time * 5) * 2;
      this.drawGbaMarker(ctx, 11.5 * ts, 0.3 * ts + bob, "ARENA");
    }

    ctx.restore();
  }

  renderIndoor(ctx, viewW, viewH, state) {
    const im = INDOOR_MAPS[this.scene];
    const bg = this.assets.backgrounds[im.bgKey];
    const fitScale = Math.min(viewW / im.w, viewH / im.h);
    const isPortraitMobile = viewH > viewW * 1.15 && viewW <= 540;
    const scale = isPortraitMobile
      ? Math.max(fitScale, Math.min(viewH / (im.h * 1.32), fitScale * 1.65))
      : fitScale;
    const dw = Math.round(im.w * scale);
    const dh = Math.round(im.h * scale);
    let ox = Math.floor((viewW - dw) / 2);
    let oy = Math.floor((viewH - dh) / 2);
    if (dw > viewW) {
      const targetOx = Math.round(viewW / 2 - this.player.x * scale);
      ox = Math.max(viewW - dw, Math.min(0, targetOx));
    }
    if (dh > viewH) {
      const targetOy = Math.round(viewH / 2 - this.player.y * scale);
      oy = Math.max(viewH - dh, Math.min(0, targetOy));
    }
    this.lastView = { scene: this.scene, scale, ox, oy, zoom: scale, camX: -ox / scale, camY: -oy / scale };

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.drawImage(bg, 0, 0, im.w, im.h);

    if (this.tapMarker) {
      this.drawTapMarker(ctx, this.tapMarker.x, this.tapMarker.y, 10);
    }

    const drawList = [];

    if (this.scene === "bedroom") {
      const bob = Math.sin(this.time * 5.5) * 3;
      this.drawGbaMarker(ctx, 312, 34 + bob, state.mayaCommRead ? "PC" : "!");
    }

    if (this.scene === "lab") {
      const mSpr = this.getNpcIdleSprite("maya", 0.2);
      drawList.push({
        sortY: im.mayaPos.y,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, im.mayaPos.x - 13, im.mayaPos.y + 4, 26, 9);
          ctx.drawImage(mSpr, Math.round(im.mayaPos.x - 16), Math.round(im.mayaPos.y - 30), 32, 40);
        },
      });
      for (const p of im.pedestals) {
        if (state.starterId === p.starterId) continue;
        const bob = Math.sin(this.time * 3.8 + p.x) * 2;
        const dSpr = this.getDroidSprite(p.starterId, "s", false);
        drawList.push({
          sortY: p.y + 6,
          draw: () => {
            ctx.drawImage(this.assets.edges.shadow_ellipse, p.x - 12, p.y - 2, 24, 8);
            ctx.drawImage(dSpr, Math.round(p.x - 16), Math.round(p.y - 36 + bob), 32, 40);
          },
        });
      }
    }

    if (this.scene === "colosseum") {
      const rSpr = this.getNpcIdleSprite("bob", 0.8);
      drawList.push({
        sortY: im.receptionPos.y,
        draw: () => {
          ctx.drawImage(rSpr, Math.round(im.receptionPos.x - 15), Math.round(im.receptionPos.y - 26), 30, 38);
        },
      });
      const cSpr = this.getNpcIdleSprite("hood", 2.1);
      drawList.push({
        sortY: im.championPos.y,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, im.championPos.x - 13, im.championPos.y + 4, 26, 9);
          ctx.drawImage(cSpr, Math.round(im.championPos.x - 16), Math.round(im.championPos.y - 30), 32, 40);
        },
      });
    }

    // Starter Follower indoors (Lab & Colosseum)
    if (state.starterId && this.scene !== "bedroom" && this.trail.length > 0) {
      const fPos = this.trail[Math.min(11, this.trail.length - 1)];
      const leadArch = state.droidParts?.hd || state.starterId;
      const fSpr = this.getDroidSprite(leadArch, fPos.dir, this.player.moving);
      drawList.push({
        sortY: fPos.y + 4,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, fPos.x - 13, fPos.y + 4, 26, 9);
          ctx.drawImage(fSpr, Math.round(fPos.x - 16), Math.round(fPos.y - 30), 32, 40);
        },
      });
    }

    // Player indoors
    const pSpr = this.getHeroSprite();
    drawList.push({
      sortY: this.player.y + 4,
      draw: () => {
        ctx.drawImage(this.assets.edges.shadow_ellipse, this.player.x - 13, this.player.y + 4, 26, 9);
        ctx.drawImage(pSpr, Math.round(this.player.x - 16), Math.round(this.player.y - 30), 32, 40);
      },
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    if (this.scene === "lab" && !state.starterId) {
      const bob = Math.sin(this.time * 5) * 3;
      this.drawGbaMarker(ctx, 192, 46 + bob, "CHOOSE");
    }
    if (this.scene === "colosseum") {
      const bob = Math.sin(this.time * 5) * 3;
      this.drawGbaMarker(ctx, 192, 44 + bob, "BATTLE");
    }

    ctx.restore();
  }

  drawGbaMarker(ctx, cx, cy, label) {
    ctx.save();
    ctx.font = "bold 7px monospace";
    const w = Math.max(14, ctx.measureText(label).width + 8);
    const h = 11;
    ctx.fillStyle = "#fef08a";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.4;
    ctx.fillRect(Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), h);
    ctx.strokeRect(Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), h);
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, Math.round(cx), Math.round(cy + 0.5));
    ctx.restore();
  }
}
