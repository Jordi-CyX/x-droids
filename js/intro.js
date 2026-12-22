// X-Droids - Battle of Neopolis — 32-Bit GBA Parallelogram & Electric Core Opening Cutscene Engine
// Choreography:
// 1. The Hook (0.0s - 2.6s): Midnight-blue (#01031A) sweeping diagonal parallelograms, metallic gold (#FCC43C) stripes,
//    electric crimson (#DA3124) X-core lightning flash revealing the official X-Droids - Battle of Neopolis logo!
// 2. Rapid-Fire 8-Droid Roster Montage (2.6s - 16.2s, 1.7s per droid):
//    - Deep midnight-blue & royal-blue slanted parallelogram backdrop with digital scanlines
//    - Massive blocky scrolling royal-blue & metallic-gold typography repeating each droid's name
//    - Electric crimson core slash band + real 128x128 full.png X-Droid snapping in with white-gold silhouette flash
//    - Crisp angled deep-blue parallelogram unit tag with crimson core accent & gold trim
// 3. Electric Core Logo Climax (16.2s - 17.2s): Logo impact + crimson lightning + bright white-gold flash -> Title Screen!

import { ARCHETYPES } from "./data.js";

export const MONTAGE_ROSTER = [
  { id: "crosser", label: "CROSSER", unit: "UNIT 01" },
  { id: "zeta", label: "ZETA", unit: "UNIT 02" },
  { id: "grave", label: "GRAVE", unit: "UNIT 03" },
  { id: "aries", label: "ARIES", unit: "UNIT 04" },
  { id: "valkyr", label: "VALKYR", unit: "UNIT 05" },
  { id: "pincer", label: "PINCER", unit: "UNIT 06" },
  { id: "flare", label: "FLARE", unit: "UNIT 07" },
  { id: "pulse_aid", label: "PULSE AID", unit: "UNIT 08" },
];

const HOOK_END = 2.6;
const SLIDE_DUR = 1.7;
const MONTAGE_END = HOOK_END + MONTAGE_ROSTER.length * SLIDE_DUR; // 16.2s
const FLASH_DUR = 1.0;
export const HYPE_INTRO_TOTAL = MONTAGE_END + FLASH_DUR; // 17.2s

export class IntroCutsceneEngine {
  constructor(assets, callbacks = {}) {
    this.assets = assets;
    this.cb = callbacks;
    this.time = 0;
    this.done = false;
    this.lastSlideIndex = -1;
    this.hookChimed = false;
    this.flashFired = false;
    this.silhouettes = new Map();
    this._buildWhiteSilhouettes();
  }

  _buildWhiteSilhouettes() {
    for (const item of MONTAGE_ROSTER) {
      const img = this.assets.droids[item.id]?.full;
      if (!img) continue;
      const w = img.naturalWidth || img.width || 128;
      const h = img.naturalHeight || img.height || 128;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, w, h);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = "#E2DBC8";
      g.fillRect(0, 0, w, h);
      this.silhouettes.set(item.id, c);
    }
  }

  reset() {
    this.time = 0;
    this.done = false;
    this.lastSlideIndex = -1;
    this.hookChimed = false;
    this.flashFired = false;
  }

  seek(t) {
    this.time = Math.max(0, Math.min(HYPE_INTRO_TOTAL - 0.01, t));
    this.done = false;
    if (this.time >= HOOK_END && this.time < MONTAGE_END) {
      this.lastSlideIndex = Math.floor((this.time - HOOK_END) / SLIDE_DUR);
    }
  }

  update(dt) {
    if (this.done) return;
    if (!this.hookChimed) {
      this.hookChimed = true;
      this.cb.onSfx?.("introHit");
    }
    this.time += dt;

    if (this.time >= HOOK_END && this.time < MONTAGE_END) {
      const idx = Math.floor((this.time - HOOK_END) / SLIDE_DUR);
      if (idx !== this.lastSlideIndex && idx < MONTAGE_ROSTER.length) {
        this.lastSlideIndex = idx;
        this.cb.onSfx?.("montageCut");
      }
    } else if (this.time >= MONTAGE_END && !this.flashFired) {
      this.flashFired = true;
      this.cb.onSfx?.("whiteFlash");
    }

    if (this.time >= HYPE_INTRO_TOTAL) {
      this.done = true;
      this.cb.onComplete?.();
    }
  }

  _drawParallelogram(ctx, x, y, w, h, slant) {
    ctx.beginPath();
    ctx.moveTo(x + slant, y);
    ctx.lineTo(x + w + slant, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  }

  _drawLightningBolt(ctx, x1, y1, x2, y2, seed, color, width = 3) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const jitter = Math.sin(seed * 19.7 + i * 7.3) * 18 + Math.cos(seed * 31.1 + i * 11.7) * 9;
      const px = x1 + (x2 - x1) * f + jitter;
      const py = y1 + (y2 - y1) * f - jitter * 0.35;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = "#DA3124";
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();
  }

  _renderParallelogramBackdrop(ctx, W, H, t, intensity = 1.0) {
    // Deep midnight-blue Neopolis backdrop (#00000D -> #01031A -> #000B31)
    const grad = ctx.createLinearGradient(0, 0, W * 0.3, H);
    grad.addColorStop(0, "#00000D");
    grad.addColorStop(0.45, "#01031A");
    grad.addColorStop(1, "#000B31");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Sweeping angled deep-blue & royal-blue parallelograms
    const tileW = Math.max(76, Math.round(Math.min(W, H) * 0.16));
    const tileH = Math.max(54, Math.round(tileW * 0.68));
    const slant = Math.round(tileH * 0.62);
    const scrollX = (t * 68) % (tileW + 18);
    const scrollY = (t * 34) % (tileH + 14);

    ctx.save();
    for (let row = -2; row < H / (tileH + 14) + 3; row++) {
      for (let col = -3; col < W / (tileW + 18) + 4; col++) {
        const px = col * (tileW + 18) + (row % 2 === 0 ? 0 : tileW * 0.45) - scrollX;
        const py = row * (tileH + 14) - scrollY;
        const hash = Math.abs(Math.sin(row * 12.9898 + col * 78.233) * 43758.5453) % 1;
        const isGold = hash > 0.89;
        const isRoyal = !isGold && hash > 0.56;

        this._drawParallelogram(ctx, px, py, tileW, tileH, slant);
        if (isGold) {
          const pulse = 0.65 + 0.35 * Math.sin(t * 5 + row + col);
          ctx.fillStyle = `rgba(252, 196, 60, ${(0.18 + pulse * 0.18) * intensity})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(252, 196, 60, ${(0.55 + pulse * 0.35) * intensity})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (isRoyal) {
          ctx.fillStyle = `rgba(11, 59, 153, ${0.28 * intensity})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(66, 111, 193, ${0.42 * intensity})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(1, 19, 71, ${0.48 * intensity})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(19, 45, 107, ${0.5 * intensity})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    // Center crimson-blue energy vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.46, 10, W * 0.5, H * 0.46, Math.max(W, H) * 0.62);
    vig.addColorStop(0, `rgba(218, 49, 36, ${0.20 * intensity})`);
    vig.addColorStop(0.45, `rgba(11, 59, 153, ${0.18 * intensity})`);
    vig.addColorStop(1, "rgba(0, 0, 13, 0.72)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  render(ctx, W, H) {
    ctx.imageSmoothingEnabled = false;
    const t = this.time;

    if (t < HOOK_END) {
      this._renderHook(ctx, W, H, t);
      return;
    }

    if (t < MONTAGE_END) {
      const rel = t - HOOK_END;
      const idx = Math.min(MONTAGE_ROSTER.length - 1, Math.floor(rel / SLIDE_DUR));
      const slideT = rel - idx * SLIDE_DUR;
      this._renderMontageSlide(ctx, W, H, idx, slideT);
      return;
    }

    // Electric Core Logo Climax -> Flash to Title Screen
    const ft = Math.min(1, (t - MONTAGE_END) / FLASH_DUR);
    this._renderParallelogramBackdrop(ctx, W, H, t, 1.15);

    // Draw official logo at full punch before the white-gold flash
    this._drawOfficialLogo(ctx, W, H, 1.0 + ft * 0.08, 1.0);

    // Crimson X-lightning crossing behind flash
    if (ft < 0.45) {
      this._drawLightningBolt(ctx, W * 0.15, H * 0.15, W * 0.85, H * 0.85, t * 8, "#DA3124", 4);
      this._drawLightningBolt(ctx, W * 0.85, H * 0.15, W * 0.15, H * 0.85, t * 8 + 3, "#FCC43C", 3);
    }

    const alpha = ft < 0.30 ? ft / 0.30 : Math.max(0, 1 - (ft - 0.30) / 0.70);
    ctx.fillStyle = `rgba(255, 248, 224, ${Math.min(1, alpha).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }

  _drawOfficialLogo(ctx, W, H, scale = 1.0, alpha = 1.0) {
    const logo = this.assets.ui?.logo;
    if (!logo) return;
    const maxW = Math.min(W * 0.88, 660);
    const maxH = H * 0.44;
    const ratio = (logo.naturalWidth || 1280) / (logo.naturalHeight || 720);
    let dw = maxW;
    let dh = dw / ratio;
    if (dh > maxH) {
      dh = maxH;
      dw = dh * ratio;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W * 0.5, H * 0.45);
    ctx.scale(scale, scale);

    // Subtle crimson/gold energy aura behind logo
    const aura = ctx.createRadialGradient(0, 0, dw * 0.08, 0, 0, dw * 0.62);
    aura.addColorStop(0, "rgba(218, 49, 36, 0.48)");
    aura.addColorStop(0.55, "rgba(252, 196, 60, 0.16)");
    aura.addColorStop(1, "rgba(0, 0, 13, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(-dw * 0.65, -dh * 0.75, dw * 1.3, dh * 1.5);

    ctx.drawImage(logo, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  _renderHook(ctx, W, H, t) {
    this._renderParallelogramBackdrop(ctx, W, H, t, 1.0);

    // Diagonal high-speed metallic gold & crimson accent streaks
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const prog = ((t * 1.45 + i * 0.25) % 1);
      const sx = -W * 0.3 + prog * W * 1.6;
      const sy = H * (0.18 + i * 0.20);
      const sw = Math.max(120, W * 0.28);
      const sh = i % 2 === 0 ? 6 : 3;
      this._drawParallelogram(ctx, sx, sy, sw, sh, 22);
      ctx.fillStyle = i % 2 === 0 ? "rgba(252, 196, 60, 0.75)" : "rgba(218, 49, 36, 0.85)";
      ctx.fill();
    }
    ctx.restore();

    // Electric crimson X-core lightning crackling behind the logo
    const cx = W * 0.5;
    const cy = H * 0.45;
    const boltSpread = Math.min(W, H) * 0.36;
    if (Math.sin(t * 24) > -0.35) {
      this._drawLightningBolt(ctx, cx - boltSpread, cy - boltSpread * 0.55, cx + boltSpread, cy + boltSpread * 0.55, Math.floor(t * 16), "#DA3124", 4);
      this._drawLightningBolt(ctx, cx + boltSpread, cy - boltSpread * 0.55, cx - boltSpread, cy + boltSpread * 0.55, Math.floor(t * 16) + 5, "#9B0002", 5);
      this._drawLightningBolt(ctx, cx - boltSpread * 0.85, cy - boltSpread * 0.45, cx + boltSpread * 0.85, cy + boltSpread * 0.45, Math.floor(t * 16) + 9, "#FCC43C", 1.8);
    }

    // Pop-in scale for the official X-Droids - Battle of Neopolis logo
    const popScale = t < 0.24
      ? 1.55 - (t / 0.24) * 0.62
      : t < 0.38
      ? 0.93 + ((t - 0.24) / 0.14) * 0.07
      : 1.0 + Math.sin(t * 3.5) * 0.012;
    this._drawOfficialLogo(ctx, W, H, popScale, Math.min(1, t / 0.14));

    // Crisp angled deep-blue parallelogram status bar below logo
    ctx.save();
    const label = t < 1.35 ? "NEOPOLIS X-CORE // ONLINE" : "CROSSBATTLE SYSTEMS READY";
    const fontSize = Math.max(12, Math.round(Math.min(W, H) * 0.034));
    const barW = Math.min(W - 36, Math.max(260, label.length * fontSize * 0.72 + 44));
    const barH = Math.max(34, fontSize + 18);
    const bx = (W - barW) / 2;
    const by = H * 0.76;

    this._drawParallelogram(ctx, bx, by, barW, barH, 14);
    ctx.fillStyle = "rgba(0, 11, 49, 0.94)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#FCC43C";
    ctx.stroke();

    // Left crimson energy slash inside bar
    this._drawParallelogram(ctx, bx + 4, by + 3, 8, barH - 6, 12);
    ctx.fillStyle = "#DA3124";
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${fontSize}px "Silkscreen", "Courier New", monospace`;
    ctx.fillStyle = "#E2DBC8";
    ctx.fillText(label, W * 0.5 + 8, by + barH / 2 + 1, barW - 34);
    ctx.restore();

    // Crisp CRT scanlines
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 13, 0.22)";
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
    ctx.restore();

    // Sharp opening hit flash & transition flash
    if (t < 0.20) {
      ctx.fillStyle = `rgba(252, 196, 60, ${(1 - t / 0.20) * 0.75})`;
      ctx.fillRect(0, 0, W, H);
    } else if (t > HOOK_END - 0.14) {
      const f = (t - (HOOK_END - 0.14)) / 0.14;
      ctx.fillStyle = `rgba(255, 248, 224, ${f * 0.90})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  _renderMontageSlide(ctx, W, H, idx, slideT) {
    const item = MONTAGE_ROSTER[idx];
    const arch = ARCHETYPES[item.id] || ARCHETYPES.crosser;
    const img = this.assets.droids[item.id]?.full;
    const sil = this.silhouettes.get(item.id);
    const fromRight = idx % 2 === 0;

    // 1. Deep midnight-blue Neopolis parallelogram backdrop
    this._renderParallelogramBackdrop(ctx, W, H, HOOK_END + idx * SLIDE_DUR + slideT, 0.75);

    // 2. Massive blocky scrolling Royal-Blue & Metallic-Gold typography (ZERO green!)
    const bigFont = Math.max(48, Math.round(Math.min(W * 0.20, H * 0.22)));
    const token = `${item.label} // `;
    const repeatStr = token.repeat(6);

    ctx.save();
    ctx.font = `900 ${bigFont}px "Impact", "Arial Black", "Courier New", monospace`;
    ctx.textBaseline = "middle";
    const tokenW = Math.max(220, ctx.measureText(token).width);

    // Top row scrolling left -> right (Bright Royal Blue #426FC1)
    const x1 = ((slideT * 240) % tokenW) - tokenW;
    ctx.fillStyle = "rgba(11, 59, 153, 0.34)";
    ctx.fillText(repeatStr, x1, H * 0.27);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(66, 111, 193, 0.78)";
    ctx.strokeText(repeatStr, x1, H * 0.27);

    // Bottom row scrolling right -> left (Metallic Gold #FCC43C)
    const x2 = -((slideT * 300) % tokenW);
    ctx.fillStyle = "rgba(217, 155, 37, 0.24)";
    ctx.fillText(repeatStr, x2, H * 0.73);
    ctx.strokeStyle = "rgba(252, 196, 60, 0.80)";
    ctx.strokeText(repeatStr, x2, H * 0.73);

    // Center angled Crimson Electric Core energy slash band with metallic gold trim
    ctx.fillStyle = "rgba(155, 0, 2, 0.28)";
    ctx.fillRect(0, H * 0.44, W, H * 0.13);
    ctx.fillStyle = "#DA3124";
    ctx.fillRect(0, H * 0.44, W, 3);
    ctx.fillStyle = "#FCC43C";
    ctx.fillRect(0, H * 0.57, W, 3);
    ctx.restore();

    // 3. Kinetic Entrance: Real 128x128 X-Droid PNG + Warm Brushed-Steel Silhouette Flash
    const enterT = Math.min(1, slideT / 0.20);
    const ease = 1 - Math.pow(1 - enterT, 3);
    const dir = fromRight ? 1 : -1;
    const spriteSize = Math.round(Math.min(W * 0.68, H * 0.58));

    const shakeX = slideT < 0.24 ? Math.sin(slideT * 95) * (1 - slideT / 0.24) * 8 : 0;
    const shakeY = slideT < 0.24 ? Math.cos(slideT * 82) * (1 - slideT / 0.24) * 5 : 0;

    const targetX = W * 0.5 + shakeX;
    const targetY = H * 0.49 + shakeY;
    const slideOffset = (1 - ease) * W * 0.48 * dir;
    const driftX = -dir * slideT * 14;
    const drawX = targetX + slideOffset + driftX;
    const drawY = targetY;

    if (sil) {
      const silOffset = (1 - ease) * W * 0.65 * dir + dir * (18 + Math.sin(slideT * 10) * 4);
      const silAlpha = slideT < 0.35 ? 0.92 : Math.max(0.45, 0.85 - (slideT - 0.35) * 0.25);
      ctx.save();
      ctx.globalAlpha = silAlpha;
      ctx.drawImage(sil, drawX - spriteSize / 2 + silOffset, drawY - spriteSize / 2 - 6, spriteSize, spriteSize);
      ctx.restore();
    }

    if (img) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 13, 0.82)";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = -dir * 6;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(img, drawX - spriteSize / 2, drawY - spriteSize / 2, spriteSize, spriteSize);
      ctx.restore();
    }

    // 4. Angled Deep-Blue Parallelogram Lower-Left Unit Tag
    ctx.save();
    const pad = Math.max(14, Math.round(W * 0.035));
    const tagH = Math.max(50, Math.round(H * 0.082));
    const tagW = Math.min(W - pad * 2 - 16, 400);
    const tagY = H - tagH - pad - 8;
    const slant = 16;

    this._drawParallelogram(ctx, pad, tagY, tagW, tagH, slant);
    ctx.fillStyle = "rgba(0, 11, 49, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#FCC43C";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Left Crimson Electric Core accent stripe
    this._drawParallelogram(ctx, pad + 3, tagY + 3, 9, tagH - 6, slant - 2);
    ctx.fillStyle = "#DA3124";
    ctx.fill();

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `700 ${Math.max(14, Math.round(tagH * 0.36))}px "Silkscreen", "Courier New", monospace`;
    ctx.fillStyle = "#FCC43C";
    ctx.fillText(`${item.unit} // ${item.label}`, pad + 26, tagY + 8, tagW - 36);

    ctx.font = `700 ${Math.max(10, Math.round(tagH * 0.24))}px "Courier New", monospace`;
    ctx.fillStyle = "#E2DBC8";
    ctx.fillText(arch.role.toUpperCase(), pad + 26, tagY + Math.round(tagH * 0.56), tagW - 36);
    ctx.restore();

    // 5. Faint digital CRT scanlines
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 13, 0.24)";
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
    ctx.restore();

    // 6. Crisp white-gold hard-cut flash on entry (first 0.11s)
    if (slideT < 0.11) {
      ctx.fillStyle = `rgba(255, 248, 224, ${(1 - slideT / 0.11) * 0.72})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}
