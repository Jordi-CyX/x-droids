// X Droids Alpha 1.1 — 2000s Anime-Arcade Hype Opening Cutscene Engine
// Choreography:
// 1. The Hook (0.0s - 2.5s): Spinning 32-bit GBA golden hexagonal AI Core PNG over bright glowing emerald/teal hex-grid + punchy intro chime
// 2. Rapid-Fire 8-Droid Roster Montage (2.5s - 16.1s, 1.7s per droid):
//    - Stark dark/black retro-tech backdrop with digital CRT scanlines
//    - Massive blocky scrolling neon-green / electric-lime typography repeating each droid's name across two offset rows
//    - Real 128x128 full.png X Droid sliding/snapping in with a stark solid-white silhouette flash offset behind it
// 3. White-Flash Title Reveal (16.1s - 17.2s): Sharp full-screen white anime flash -> clears to X DROIDS Hex-Grid Title Screen!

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

const HOOK_END = 2.5;
const SLIDE_DUR = 1.7;
const MONTAGE_END = HOOK_END + MONTAGE_ROSTER.length * SLIDE_DUR; // 16.1s
const FLASH_DUR = 0.85;
export const HYPE_INTRO_TOTAL = MONTAGE_END + FLASH_DUR; // 16.95s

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
      g.fillStyle = "#ffffff";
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

    // White-Flash Climax -> Title Reveal
    const ft = Math.min(1, (t - MONTAGE_END) / FLASH_DUR);
    this._renderHexBackdrop(ctx, W, H, t, 1.0);
    const alpha = ft < 0.25 ? ft / 0.25 : Math.max(0, 1 - (ft - 0.25) / 0.75);
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }

  _renderHexBackdrop(ctx, W, H, t, brightness = 1.0) {
    // Bright textured emerald/teal glowing hex-grid backdrop
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.48, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    grad.addColorStop(0, "#10b981");
    grad.addColorStop(0.42, "#065f46");
    grad.addColorStop(1, "#042f2e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Scrolling hexagonal grid cells
    const r = Math.max(24, Math.round(Math.min(W, H) * 0.055));
    const dx = r * 1.732;
    const dy = r * 1.5;
    const scrollX = (t * 28) % dx;
    const scrollY = (t * 16) % dy;

    ctx.save();
    ctx.lineWidth = 2;
    for (let row = -2; row < H / dy + 3; row++) {
      for (let col = -2; col < W / dx + 3; col++) {
        const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5) - scrollX;
        const cy = row * dy - scrollY;
        const dist = Math.hypot(cx - W * 0.5, cy - H * 0.5) / (Math.max(W, H) * 0.55);
        const pulse = 0.5 + 0.5 * Math.sin(t * 4.5 - dist * 5.0);
        ctx.strokeStyle = `rgba(110, 231, 183, ${(0.16 + pulse * 0.24) * brightness})`;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k - Math.PI / 6;
          const hx = cx + Math.cos(ang) * (r - 2);
          const hy = cy + Math.sin(ang) * (r - 2);
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _renderHook(ctx, W, H, t) {
    this._renderHexBackdrop(ctx, W, H, t, 1.0);

    // Expanding golden energy rings
    const cx = W * 0.5;
    const cy = H * 0.46;
    const baseR = Math.min(W, H) * 0.22;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const rt = ((t * 1.15 + i * 0.33) % 1);
      ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - rt) * 0.65})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * (0.55 + rt * 1.45), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Spinning 32-bit GBA Golden Hexagonal AI Core PNG!
    const coreImg = this.assets.emblems?.aiCore;
    const size = Math.round(Math.min(W, H) * 0.34);
    const spinScaleX = Math.cos(t * 5.6);
    const drawW = Math.max(8, Math.abs(spinScaleX) * size);
    const popScale = t < 0.22 ? 0.4 + (t / 0.22) * 0.72 : t < 0.34 ? 1.12 - ((t - 0.22) / 0.12) * 0.12 : 1.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    // Warm golden back-glow
    const glow = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.72);
    glow.addColorStop(0, "rgba(254, 240, 138, 0.72)");
    glow.addColorStop(0.55, "rgba(52, 211, 153, 0.28)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.fill();

    if (coreImg) {
      ctx.drawImage(coreImg, -drawW / 2, -size / 2, drawW, size);
    }
    ctx.restore();

    // Crisp retro-tech caption
    ctx.save();
    ctx.textAlign = "center";
    const fontSize = Math.max(16, Math.round(Math.min(W, H) * 0.042));
    ctx.font = `900 ${fontSize}px "Courier New", monospace`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#042f2e";
    const label = t < 1.3 ? "AI CORE // ONLINE" : "CROSSBATTLE SYSTEMS READY";
    ctx.strokeText(label, cx, H * 0.78);
    ctx.fillStyle = "#fef08a";
    ctx.fillText(label, cx, H * 0.78);
    ctx.restore();

    // Sharp opening white hit flash (first 0.22s) and transition flash (last 0.15s)
    if (t < 0.22) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(1 - t / 0.22) * 0.85})`;
      ctx.fillRect(0, 0, W, H);
    } else if (t > HOOK_END - 0.14) {
      const f = (t - (HOOK_END - 0.14)) / 0.14;
      ctx.fillStyle = `rgba(255, 255, 255, ${f * 0.92})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  _renderMontageSlide(ctx, W, H, idx, slideT) {
    const item = MONTAGE_ROSTER[idx];
    const arch = ARCHETYPES[item.id] || ARCHETYPES.crosser;
    const img = this.assets.droids[item.id]?.full;
    const sil = this.silhouettes.get(item.id);
    const fromRight = idx % 2 === 0;

    // 1. Stark dark/black high-contrast background
    ctx.fillStyle = "#05080d";
    ctx.fillRect(0, 0, W, H);

    // Subtle emerald-lime tech vignette & diagonal speedlines
    const bgGlow = ctx.createRadialGradient(W * 0.5, H * 0.52, 20, W * 0.5, H * 0.52, Math.max(W, H) * 0.65);
    bgGlow.addColorStop(0, "rgba(34, 197, 94, 0.22)");
    bgGlow.addColorStop(0.55, "rgba(16, 185, 129, 0.08)");
    bgGlow.addColorStop(1, "rgba(5, 8, 13, 0)");
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, W, H);

    // 2. Massive blocky scrolling neon-green / electric-lime retro-tech typography (2 offset rows!)
    const bigFont = Math.max(54, Math.round(Math.min(W * 0.22, H * 0.26)));
    const token = `${item.label} // `;
    const repeatStr = token.repeat(6);

    ctx.save();
    ctx.font = `900 ${bigFont}px "Impact", "Arial Black", "Courier New", monospace`;
    ctx.textBaseline = "middle";
    const tokenW = Math.max(220, ctx.measureText(token).width);

    // Top row scrolling left -> right (electric lime)
    const x1 = ((slideT * 240) % tokenW) - tokenW;
    ctx.fillStyle = "rgba(163, 230, 53, 0.24)";
    ctx.fillText(repeatStr, x1, H * 0.28);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(74, 222, 128, 0.72)";
    ctx.strokeText(repeatStr, x1, H * 0.28);

    // Bottom row scrolling right -> left (vibrant neon green)
    const x2 = -((slideT * 310) % tokenW);
    ctx.fillStyle = "rgba(74, 222, 128, 0.30)";
    ctx.fillText(repeatStr, x2, H * 0.72);
    ctx.strokeStyle = "rgba(163, 230, 53, 0.80)";
    ctx.strokeText(repeatStr, x2, H * 0.72);

    // Center ultra-crisp neon-green accent stripe
    ctx.fillStyle = "rgba(74, 222, 128, 0.14)";
    ctx.fillRect(0, H * 0.45, W, H * 0.12);
    ctx.fillStyle = "#4ade80";
    ctx.fillRect(0, H * 0.45, W, 3);
    ctx.fillRect(0, H * 0.57, W, 3);
    ctx.restore();

    // 3. Kinetic Entrance: Real 128x128 X Droid PNG + Stark Solid-White Silhouette Flash offset behind it!
    const enterT = Math.min(1, slideT / 0.20);
    // Fast cubic ease-out snap
    const ease = 1 - Math.pow(1 - enterT, 3);
    const dir = fromRight ? 1 : -1;
    const spriteSize = Math.round(Math.min(W * 0.68, H * 0.62));

    // Micro screen-impact shake on snap-in
    const shakeX = slideT < 0.24 ? Math.sin(slideT * 95) * (1 - slideT / 0.24) * 8 : 0;
    const shakeY = slideT < 0.24 ? Math.cos(slideT * 82) * (1 - slideT / 0.24) * 5 : 0;

    const targetX = W * 0.5 + shakeX;
    const targetY = H * 0.49 + shakeY;
    const slideOffset = (1 - ease) * W * 0.48 * dir;
    const driftX = -dir * slideT * 14;
    const drawX = targetX + slideOffset + driftX;
    const drawY = targetY;

    // Stark solid-white silhouette flash offset behind the droid!
    if (sil) {
      const silOffset = (1 - ease) * W * 0.65 * dir + dir * (18 + Math.sin(slideT * 10) * 4);
      const silAlpha = slideT < 0.35 ? 0.96 : Math.max(0.55, 0.92 - (slideT - 0.35) * 0.25);
      ctx.save();
      ctx.globalAlpha = silAlpha;
      ctx.drawImage(sil, drawX - spriteSize / 2 + silOffset, drawY - spriteSize / 2 - 6, spriteSize, spriteSize);
      ctx.restore();
    }

    // Real 32-bit GBA X Droid full.png
    if (img) {
      ctx.save();
      // Subtle crisp dark drop-shadow so droid pops off the white silhouette
      ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = -dir * 6;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(img, drawX - spriteSize / 2, drawY - spriteSize / 2, spriteSize, spriteSize);
      ctx.restore();
    }

    // 4. Compact Retro-Tech Lower-Left Unit Tag
    ctx.save();
    const pad = Math.max(14, Math.round(W * 0.03));
    const tagH = Math.max(46, Math.round(H * 0.085));
    const tagY = H - tagH - pad;
    ctx.fillStyle = "rgba(5, 12, 18, 0.88)";
    ctx.fillRect(pad, tagY, Math.min(W - pad * 2, 420), tagH);
    ctx.fillStyle = "#4ade80";
    ctx.fillRect(pad, tagY, 7, tagH);
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, tagY, Math.min(W - pad * 2, 420), tagH);

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `900 ${Math.max(16, Math.round(tagH * 0.40))}px "Courier New", monospace`;
    ctx.fillStyle = "#fef08a";
    ctx.fillText(`${item.unit} // ${item.label}`, pad + 16, tagY + 7);

    ctx.font = `800 ${Math.max(11, Math.round(tagH * 0.26))}px "Courier New", monospace`;
    ctx.fillStyle = "#86efac";
    ctx.fillText(arch.role.toUpperCase(), pad + 16, tagY + Math.round(tagH * 0.56));
    ctx.restore();

    // 5. Faint digital CRT scanlines
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    for (let y = 0; y < H; y += 4) {
      ctx.fillRect(0, y, W, 1);
    }
    ctx.restore();

    // 6. Crisp white hard-cut flash on entry (first 0.11s)
    if (slideT < 0.11) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(1 - slideT / 0.11) * 0.78})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}
