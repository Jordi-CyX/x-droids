// X Droids Alpha 1.1 — 100% Real 32-Bit GBA PNG Overworld & Indoor Map Engine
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

export class OverworldEngine {
  constructor(assets, callbacks) {
    this.assets = assets;
    this.cb = callbacks;
    this.townMap = createStarterTownMap();
    this.scene = "bedroom"; // "bedroom" | "town" | "lab" | "colosseum"
    this.player = { x: 136, y: 132, dir: "down", moving: false, stepTimer: 0 };
    this.trail = [];
    this.time = 0;
    this.doorCooldown = 0;
    this.rivalTriggeredThisVisit = false;
  }

  enterScene(sceneId, spawnOverride = null) {
    this.scene = sceneId;
    this.doorCooldown = 0.55;
    this.rivalTriggeredThisVisit = false;
    if (sceneId === "town") {
      const sp = spawnOverride || { x: 20.5 * TILE_SIZE, y: 5.5 * TILE_SIZE, dir: "down" };
      this.player.x = sp.x;
      this.player.y = sp.y;
      this.player.dir = sp.dir || "down";
    } else {
      const im = INDOOR_MAPS[sceneId];
      const sp = spawnOverride || im.spawn;
      this.player.x = sp.x;
      this.player.y = sp.y;
      this.player.dir = sp.dir || "down";
    }
    this.trail = [];
    for (let i = 0; i < 16; i++) {
      this.trail.push({ x: this.player.x, y: this.player.y + 2, dir: this.player.dir });
    }
  }

  update(dt, input, state) {
    this.time += dt;
    if (this.doorCooldown > 0) this.doorCooldown -= dt;

    let dx = 0, dy = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;

    if (dx !== 0 && dy !== 0) {
      dx *= 0.7071;
      dy *= 0.7071;
    }

    const speed = this.scene === "town" ? 66 : 92;
    this.player.moving = dx !== 0 || dy !== 0;

    if (this.player.moving) {
      if (Math.abs(dx) > Math.abs(dy)) this.player.dir = dx < 0 ? "left" : "right";
      else this.player.dir = dy < 0 ? "up" : "down";
      this.player.stepTimer += dt * 7;

      const nx = this.player.x + dx * speed * dt;
      const ny = this.player.y + dy * speed * dt;
      if (this.canMoveTo(nx, this.player.y, state)) this.player.x = nx;
      if (this.canMoveTo(this.player.x, ny, state)) this.player.y = ny;

      const last = this.trail[0];
      if (!last || Math.hypot(this.player.x - last.x, this.player.y - last.y) >= 2.2) {
        this.trail.unshift({ x: this.player.x, y: this.player.y, dir: this.player.dir });
        if (this.trail.length > 18) this.trail.pop();
      }
    } else {
      this.player.stepTimer = 0;
    }

    // Check automatic door / zone transitions
    if (this.doorCooldown <= 0) {
      this.checkZones(state);
    }
  }

  canMoveTo(px, py, state) {
    if (this.scene === "town") {
      const m = this.townMap;
      const rad = 4.5;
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
      // Don't walk straight through Kai or Townsfolk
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
    const list = [
      {
        id: "kai",
        name: "Kai",
        sprite: "spiky",
        portrait: "spiky",
        x: 11.5 * TILE_SIZE,
        y: 6.7 * TILE_SIZE,
      },
      {
        id: "townsfolk",
        name: "Tamer Sam",
        sprite: "headband",
        portrait: "headband",
        x: 15.0 * TILE_SIZE,
        y: 5.2 * TILE_SIZE,
      },
    ];
    return list;
  }

  checkZones(state) {
    const { x, y } = this.player;
    if (this.scene === "bedroom") {
      const ex = INDOOR_MAPS.bedroom.exitZone;
      if (x >= ex.x && x <= ex.x + ex.w && y >= ex.y && y <= ex.y + ex.h) {
        this.cb.onTransition("town", { x: 20.5 * TILE_SIZE, y: 5.4 * TILE_SIZE, dir: "down" });
      }
      return;
    }

    if (this.scene === "lab") {
      const ex = INDOOR_MAPS.lab.exitZone;
      if (x >= ex.x && x <= ex.x + ex.w && y >= ex.y && y <= ex.y + ex.h) {
        this.cb.onTransition("town", { x: 3.5 * TILE_SIZE, y: 5.5 * TILE_SIZE, dir: "down" });
      }
      return;
    }

    if (this.scene === "colosseum") {
      const ex = INDOOR_MAPS.colosseum.exitZone;
      if (x >= ex.x && x <= ex.x + ex.w && y >= ex.y && y <= ex.y + ex.h) {
        this.cb.onTransition("town", { x: 11.5 * TILE_SIZE, y: 2.8 * TILE_SIZE, dir: "down" });
        return;
      }
      const ag = INDOOR_MAPS.colosseum.arenaGateZone;
      if (x >= ag.x && x <= ag.x + ag.w && y >= ag.y && y <= ag.y + ag.h) {
        this.doorCooldown = 1.0;
        this.cb.onOpenColosseum();
      }
      return;
    }

    if (this.scene === "town") {
      const tx = x / TILE_SIZE;
      const ty = y / TILE_SIZE;
      // LAB doorway at (3, 4)
      if (tx >= 2.7 && tx <= 4.3 && ty >= 3.6 && ty <= 4.75) {
        this.cb.onTransition("lab");
        return;
      }
      // Hero House doorway at (20, 4)
      if (tx >= 19.6 && tx <= 21.1 && ty >= 3.6 && ty <= 4.75) {
        this.cb.onTransition("bedroom", { x: 192, y: 214, dir: "up" });
        return;
      }
      // Colosseum Archway at (11, 0..1.7)
      if (tx >= 10.4 && tx <= 12.6 && ty <= 1.75) {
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

      // Auto-trigger Rival Battle when player has starter, hasn't beaten Kai yet, and walks onto Droid Plaza
      if (state.starterId && !state.rivalDefeated && !this.rivalTriggeredThisVisit) {
        const distToKai = Math.hypot(x - 11.5 * TILE_SIZE, y - 6.7 * TILE_SIZE);
        if (distToKai < 56 || (tx >= 7.5 && tx <= 14.5 && ty >= 5.5 && ty <= 9.5)) {
          this.rivalTriggeredThisVisit = true;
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
      // Check nearest pedestal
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
      const dMaya = Math.hypot(x - im.mayaPos.x, y - im.mayaPos.y);
      if (dMaya < 64 || !state.starterId) {
        this.cb.onTalkToMaya();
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
          if (n.id === "kai") {
            this.cb.onRivalChallenge();
          } else {
            this.cb.onDialogue([
              {
                speaker: "TAMER SAM",
                portrait: "headband",
                text: "Tip: Press M (or tap Droid Bay) anytime to swap modular parts you win in battle! Every Head, Arm, and Leg changes your X Droid's look and skills!",
              },
            ]);
          }
          return true;
        }
      }
      // Signpost at (7, 6)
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

  renderTown(ctx, viewW, viewH, state) {
    const m = this.townMap;
    const ts = TILE_SIZE;
    const worldW = m.width * ts;
    const worldH = m.height * ts;

    // Cozy GBA camera zoom (~3.2x on 1280x800 desktop, scaled cleanly on mobile)
    const zoom = Math.max(2.2, Math.min(3.5, Math.min(viewW / 320, viewH / 200)));
    const camW = viewW / zoom;
    const camH = viewH / zoom;

    let camX = this.player.x - camW / 2;
    let camY = this.player.y - camH / 2;
    if (worldW <= camW) camX = (worldW - camW) / 2;
    else camX = Math.max(0, Math.min(worldW - camW, camX));
    if (worldH <= camH) camY = (worldH - camH) / 2;
    else camY = Math.max(0, Math.min(worldH - camH, camY));

    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-Math.round(camX), -Math.round(camY));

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

    // 2. Collect Y-sorted renderables (buildings/objects, NPCs, player, starter follower)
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

    // NPCs
    for (const n of this.getTownNpcs(state)) {
      const spr = this.assets.sprites[n.sprite].down[0];
      drawList.push({
        sortY: n.y + 4,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, n.x - 7, n.y + 1, 14, 5);
          ctx.drawImage(spr, Math.round(n.x - 8), Math.round(n.y - 16), 16, 20);
        },
      });
    }

    // Starter Follower (if starter chosen)
    if (state.starterId && this.trail.length > 0) {
      const fPos = this.trail[Math.min(9, this.trail.length - 1)];
      const leadArch = state.droidParts?.hd || state.starterId;
      const frames = this.assets.droids[leadArch]?.fieldFrames || this.assets.droids.crosser.fieldFrames;
      const fIdx = this.player.moving ? (Math.floor(this.player.stepTimer) % 2) : 0;
      const fSpr = frames[fPos.dir]?.[fIdx] || frames.down[0];
      drawList.push({
        sortY: fPos.y + 4,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, fPos.x - 7, fPos.y + 1, 14, 5);
          ctx.drawImage(fSpr, Math.round(fPos.x - 8), Math.round(fPos.y - 16), 16, 20);
        },
      });
    }

    // Player
    const pFrame = this.player.moving ? (Math.floor(this.player.stepTimer) % 2) : 0;
    const pSpr = this.assets.sprites.cap[this.player.dir][pFrame];
    drawList.push({
      sortY: this.player.y + 4,
      draw: () => {
        ctx.drawImage(this.assets.edges.shadow_ellipse, this.player.x - 7, this.player.y + 1, 14, 5);
        ctx.drawImage(pSpr, Math.round(this.player.x - 8), Math.round(this.player.y - 16), 16, 20);
      },
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    // Subtle floating GBA doorway indicator arrow over LAB when starter not yet chosen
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
    const scale = Math.min(viewW / im.w, viewH / im.h);
    const dw = Math.round(im.w * scale);
    const dh = Math.round(im.h * scale);
    const ox = Math.floor((viewW - dw) / 2);
    const oy = Math.floor((viewH - dh) / 2);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.drawImage(bg, 0, 0, im.w, im.h);

    const drawList = [];

    if (this.scene === "bedroom") {
      // Glowing comm-alert marker over desk PC
      const bob = Math.sin(this.time * 5.5) * 3;
      this.drawGbaMarker(ctx, 312, 34 + bob, state.mayaCommRead ? "PC" : "!");
    }

    if (this.scene === "lab") {
      // Maya sprite
      const mSpr = this.assets.sprites.maya.down[0];
      drawList.push({
        sortY: im.mayaPos.y,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, im.mayaPos.x - 13, im.mayaPos.y + 4, 26, 9);
          ctx.drawImage(mSpr, Math.round(im.mayaPos.x - 16), Math.round(im.mayaPos.y - 30), 32, 40);
        },
      });
      // 3 Starter X Droids on pedestals (real PNG field sprites!)
      for (const p of im.pedestals) {
        if (state.starterId === p.starterId) continue;
        const bob = Math.sin(this.time * 3.8 + p.x) * 2;
        const dSpr = this.assets.droids[p.starterId].field;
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
      const rSpr = this.assets.sprites.bob.down[0];
      drawList.push({
        sortY: im.receptionPos.y,
        draw: () => {
          ctx.drawImage(rSpr, Math.round(im.receptionPos.x - 15), Math.round(im.receptionPos.y - 26), 30, 38);
        },
      });
      const cSpr = this.assets.sprites.hood.down[0];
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
      const frames = this.assets.droids[leadArch]?.fieldFrames || this.assets.droids.crosser.fieldFrames;
      const fIdx = this.player.moving ? (Math.floor(this.player.stepTimer) % 2) : 0;
      const fSpr = frames[fPos.dir]?.[fIdx] || frames.down[0];
      drawList.push({
        sortY: fPos.y + 4,
        draw: () => {
          ctx.drawImage(this.assets.edges.shadow_ellipse, fPos.x - 13, fPos.y + 4, 26, 9);
          ctx.drawImage(fSpr, Math.round(fPos.x - 16), Math.round(fPos.y - 30), 32, 40);
        },
      });
    }

    // Player indoors
    const pFrame = this.player.moving ? (Math.floor(this.player.stepTimer) % 2) : 0;
    const pSpr = this.assets.sprites.cap[this.player.dir][pFrame];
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
