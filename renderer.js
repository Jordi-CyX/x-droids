/* ==========================================================================
   X Droids — HD Illustrated Steampunk-Sci-Fi Renderer
   - WebP asset loader (portraits + raw metallic steampunk-sci-fi battlefields)
   - Articulated HD mech sprites with salvage/sloopbot patchwork & attack poses
   - Raw metallic steampunk-sci-fi Neon Docks overworld & Mara's Workshop
   - Brushed-steel & brass Pedestal Garage + Battle Body-Silhouette diagrams
   ========================================================================== */
(function () {
  const { XPARTS_BY_ID: XPART_BY_ID, XMEMORIES: MEMORY_BY_ID } = window.XD_DATA;

  const ASSET_MANIFEST = {
    'title-keyart': 'assets/title-keyart.webp',
    'field-park': 'assets/field-park.webp',
    'field-harbor': 'assets/field-harbor.webp',
    'field-colosseum': 'assets/field-colosseum.webp',
    'map-town': 'assets/map-town.webp',
    'map-lab': 'assets/map-lab.webp',
    'portrait-kai': 'assets/portrait-kai.webp',
    'portrait-mara': 'assets/portrait-mara.webp',
    'portrait-jax': 'assets/portrait-jax.webp',
    'portrait-torque': 'assets/portrait-torque.webp',
    'portrait-vex': 'assets/portrait-vex.webp',
    'portrait-drlin': 'assets/portrait-drlin.webp',
    'portrait-rico': 'assets/portrait-rico.webp',
    'portrait-clerk': 'assets/portrait-clerk.webp',
    'char-kai': 'assets/chars/kai.webp',
    'char-mara': 'assets/chars/mara.webp',
    'char-jax': 'assets/chars/jax.webp',
    'char-torque': 'assets/chars/torque.webp',
    'char-vex': 'assets/chars/vex.webp',
    'char-drlin': 'assets/chars/drlin.webp',
    'char-rico': 'assets/chars/rico.webp',
    'char-clerk': 'assets/chars/clerk.webp'
  };

  const ASSETS = {};
  const PART_ASSETS = {};
  function preloadAssets() {
    Object.keys(ASSET_MANIFEST).forEach((key) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = ASSET_MANIFEST[key];
      ASSETS[key] = img;
    });
    const partKeys = ['chassis_pro', 'chassis_scrap', ...Object.keys(XPART_BY_ID)];
    partKeys.forEach((pid) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = 'assets/parts/' + pid + '.webp';
      PART_ASSETS[pid] = img;
    });
  }
  preloadAssets();

  function getAsset(key) {
    const img = ASSETS[key];
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  function getPartAsset(pid) {
    const img = PART_ASSETS[pid];
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  function getPartAssetPath(pid) {
    return 'assets/parts/' + pid + '.webp';
  }

  function hexToRgba(hex, alpha) {
    const h = (hex || '#38bdf8').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return `rgba(56,189,248,${alpha})`;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }

  function shadeHex(hex, factor) {
    const h = (hex || '#64748b').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return '#475569';
    const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
    const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
    return `rgb(${r},${g},${b})`;
  }

  function armorGrad(ctx, x1, y1, x2, y2, baseHex) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, shadeHex(baseHex, 1.38));
    g.addColorStop(0.45, baseHex);
    g.addColorStop(1, shadeHex(baseHex, 0.50));
    return g;
  }

  function poly(ctx, pts) {
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.closePath();
  }

  // Helper: welded patch-metal rivets & seam marks for Scrap-tier sloopbots
  function drawSalvageMarks(ctx, x, y, w, h) {
    ctx.save();
    // Welded diagonal patch plate
    ctx.fillStyle = 'rgba(180, 120, 55, 0.35)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(30, 24, 20, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.stroke();
    // Rivet dots
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.arc(x + 2, y + 2, 1.1, 0, Math.PI * 2);
    ctx.arc(x + w - 2, y + h - 2, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGearShape(ctx, cx, cy, outerR, innerR, teeth, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    const step = (Math.PI * 2) / (teeth * 2);
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = i * step;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.beginPath();
    ctx.arc(cx, cy, innerR * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fill();
    ctx.restore();
  }

  // =========================================================================
  // HD ARTICULATED MECH SPRITE RENDERER (with Attack Phases & Salvage Look)
  // =========================================================================
  function drawDroid(ctx, cx, cy, scale, partsMap, opts = {}) {
    const optic = XPART_BY_ID[partsMap.optic];
    const lArm = XPART_BY_ID[partsMap.lArm];
    const rArm = XPART_BY_ID[partsMap.rArm];
    const legs = XPART_BY_ID[partsMap.legs];
    const mem = MEMORY_BY_ID[opts.memoryId || 'volt'] || { color: '#38bdf8' };
    const facing = opts.facing === -1 ? -1 : 1;
    const t = opts.time || 0;
    const broken = opts.broken || {};
    const anim = opts.attackAnim || null;
    const flinch = opts.flinch || 0;

    // Compute dynamic body pose from running, attackAnim, and flinch
    let bob = opts.running ? Math.abs(Math.sin(t * 14)) * -4.5 : Math.sin(t * 3.1) * 2.2;
    let bodyTilt = opts.running ? 0.10 : 0;
    let bodyOffsetX = 0;
    let lArmRot = 0;
    let rArmRot = 0;
    let headTilt = 0;
    let muzzleGlow = 0;
    let meleeArc = 0;
    let opticFlare = 0;
    let supportRing = 0;
    let activeSlot = (anim && anim.slot) || 'rArm';

    if (anim) {
      const p = anim.t || 0;
      if (anim.type === 'melee') {
        if (anim.phase === 'windup') {
          bodyOffsetX = -10 * p;
          bodyTilt = -0.18 * p;
          if (activeSlot === 'lArm') lArmRot = -1.35 * p;
          else rArmRot = -1.40 * p;
        } else if (anim.phase === 'strike') {
          const swing = Math.min(1, p * 1.4);
          bodyOffsetX = -10 + 28 * swing;
          bodyTilt = -0.18 + 0.42 * swing;
          if (activeSlot === 'lArm') lArmRot = -1.35 + 2.55 * swing;
          else rArmRot = -1.40 + 2.60 * swing;
          meleeArc = Math.sin(Math.min(1, p) * Math.PI);
        } else if (anim.phase === 'recoil') {
          bodyOffsetX = 18 * (1 - p);
          bodyTilt = 0.24 * (1 - p);
          if (activeSlot === 'lArm') lArmRot = 1.2 * (1 - p);
          else rArmRot = 1.2 * (1 - p);
        }
      } else if (anim.type === 'ranged') {
        if (anim.phase === 'windup') {
          bodyOffsetX = -4 * p;
          bodyTilt = -0.06 * p;
          if (activeSlot === 'lArm') lArmRot = -0.82 * p;
          else rArmRot = -0.88 * p;
          muzzleGlow = 0.35 + 0.65 * p;
        } else if (anim.phase === 'strike') {
          bodyOffsetX = -4 - 9 * Math.sin(p * Math.PI);
          bodyTilt = -0.14 * Math.sin(p * Math.PI);
          if (activeSlot === 'lArm') lArmRot = -0.82 - 0.28 * Math.sin(p * Math.PI);
          else rArmRot = -0.88 - 0.30 * Math.sin(p * Math.PI);
          muzzleGlow = 1.4 * (1 - p * 0.45);
        } else if (anim.phase === 'recoil') {
          bodyOffsetX = -6 * (1 - p);
          if (activeSlot === 'lArm') lArmRot = -0.82 * (1 - p);
          else rArmRot = -0.88 * (1 - p);
        }
      } else if (anim.type === 'optic') {
        if (anim.phase === 'windup') {
          bodyOffsetX = -5 * p;
          headTilt = 0.10 * p;
          opticFlare = 0.4 + 0.6 * p;
        } else if (anim.phase === 'strike') {
          bodyOffsetX = 5;
          headTilt = 0.15;
          opticFlare = 1.5;
        } else if (anim.phase === 'recoil') {
          bodyOffsetX = 5 * (1 - p);
          opticFlare = (1 - p) * 0.8;
        }
      } else if (anim.type === 'support') {
        const lift = anim.phase === 'windup' ? p : anim.phase === 'strike' ? 1 : 1 - p;
        lArmRot = -0.85 * lift;
        rArmRot = -0.85 * lift;
        bob -= 3.5 * lift;
        supportRing = lift;
      } else if (anim.type === 'overdrive') {
        const lift = anim.phase === 'windup' ? p : anim.phase === 'strike' ? 1 : 1 - p;
        bodyOffsetX = anim.phase === 'strike' ? 14 : -8 * p;
        bodyTilt = anim.phase === 'strike' ? 0.16 : -0.15 * p;
        lArmRot = -1.05 * lift;
        rArmRot = -1.05 * lift;
        opticFlare = 1.3 * lift;
        muzzleGlow = 1.1 * lift;
        bob -= 5 * lift;
      }
    }

    // Target hit flinch / recoil!
    if (flinch > 0) {
      bodyOffsetX -= 13 * flinch;
      bodyTilt -= 0.22 * flinch;
      bob -= 2 * flinch;
    }

    ctx.save();
    ctx.translate(cx, cy);

    // Ground Contact Shadow (anchored on floor)
    ctx.save();
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.48)';
    ctx.beginPath();
    ctx.ellipse(bodyOffsetX * facing * 0.4, 49, 36, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.translate(bodyOffsetX * scale * facing, bob * scale);
    ctx.rotate(facing * bodyTilt);
    ctx.scale(scale * facing, scale);

    // Overdrive Aura
    if (opts.overdriveReady || (anim && anim.type === 'overdrive')) {
      const pulse = 0.55 + 0.45 * Math.sin(t * 7);
      const aura = ctx.createRadialGradient(0, -4, 10, 0, -4, 62);
      aura.addColorStop(0, hexToRgba(mem.color, 0.36 * pulse));
      aura.addColorStop(0.6, hexToRgba(mem.color, 0.14 * pulse));
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -4, 62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Support Brass-and-Cyan Pulse Rings
    if (supportRing > 0.05) {
      ctx.save();
      ctx.strokeStyle = hexToRgba(mem.color, 0.78 * supportRing);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 12 - supportRing * 18, 36 + supportRing * 14, 13 + supportRing * 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.65 * supportRing})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -6 - supportRing * 10, 28 + supportRing * 12, 10 + supportRing * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Check if modular HD .webp part sprites are loaded
    const scrapCount = [optic, lArm, rArm, legs].filter(p => p && (p.rarity === 'Scrap' || (p.visual && p.visual.salvage))).length;
    const chassisKey = scrapCount >= 2 ? 'chassis_scrap' : 'chassis_pro';
    const imgLArm = lArm ? getPartAsset(lArm.id) : null;
    const imgRArm = rArm ? getPartAsset(rArm.id) : null;
    const imgLegs = legs ? getPartAsset(legs.id) : null;
    const imgOptic = optic ? getPartAsset(optic.id) : null;
    const imgChassis = getPartAsset(chassisKey);

    if (imgLArm && imgRArm && imgLegs && imgOptic && imgChassis) {
      const RIG = 0.48;
      const drawModularPart = (img, ax, ay, pxFrac, pyFrac, partScale, rot, isBroken, damageSeed) => {
        const w = img.naturalWidth * RIG * partScale;
        const h = img.naturalHeight * RIG * partScale;
        ctx.save();
        ctx.translate(ax, ay);
        if (rot) ctx.rotate(rot);
        if (isBroken) {
          ctx.filter = 'brightness(0.36) saturate(0.22)';
          ctx.globalAlpha = 0.88;
        }
        ctx.drawImage(img, -w * pxFrac, -h * pyFrac, w, h);
        ctx.filter = 'none';
        ctx.globalAlpha = 1;
        if (isBroken) {
          const sp = (t * 2.4 + damageSeed) % 1;
          ctx.fillStyle = `rgba(20, 24, 32, ${0.58 * (1 - sp)})`;
          ctx.beginPath();
          ctx.arc(Math.sin(t * 5 + damageSeed) * 4, -4 - sp * 16, 4.5 + sp * 6, 0, Math.PI * 2);
          ctx.fill();
          if (Math.sin(t * 22 + damageSeed * 7) > 0.25) {
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-4, -2);
            ctx.lineTo(2, -7);
            ctx.lineTo(6, -1);
            ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(2, -5, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      };

      const lStyle = (legs && legs.visual && legs.visual.style) || 'bipedal';
      const lArmBroken = !!broken.lArm;
      const rArmBroken = !!broken.rArm;
      const legsBroken = !!broken.legs;
      const opticBroken = !!broken.optic;

      // 1. Back Arm (L-Arm)
      const lArmAngle = lArmBroken ? 0.52 : (-0.22 + lArmRot);
      drawModularPart(imgLArm, 11, -18, 0.20, 0.22, 0.88, lArmAngle, lArmBroken, 1.1);
      if (activeSlot === 'lArm' && !lArmBroken && (meleeArc > 0.05 || muzzleGlow > 0.05)) {
        ctx.save();
        ctx.translate(11, -18);
        ctx.rotate(lArmAngle);
        const acc = (lArm.visual && lArm.visual.accent) || mem.color;
        if (meleeArc > 0.05) {
          ctx.strokeStyle = hexToRgba(acc, 0.9 * meleeArc);
          ctx.lineWidth = 7 * meleeArc;
          ctx.beginPath();
          ctx.arc(28, 12, 34, -0.9, 0.85);
          ctx.stroke();
        }
        if (muzzleGlow > 0.05) {
          const mg = ctx.createRadialGradient(54, 18, 1, 54, 18, 16 * muzzleGlow);
          mg.addColorStop(0, '#ffffff');
          mg.addColorStop(0.45, hexToRgba(acc, 0.9));
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(54, 18, 16 * muzzleGlow, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Glowing Cyan Magnetic Core Socket Rings (100% original X Droids modular tech)
      ctx.save();
      const ringPulse = 0.65 + 0.35 * Math.sin(t * 5.2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.72 * ringPulse})`;
      ctx.lineWidth = 2.2;
      [[0, -24, 9], [-12, -14, 7], [11, -15, 7], [0, 8, 10]].forEach(([sx, sy, sr]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();

      // 2. Legs / Drive
      const legStrideY = opts.running && !legsBroken ? Math.sin(t * 16) * 2.2 : 0;
      const legTilt = opts.running && !legsBroken ? Math.sin(t * 16) * 0.07 : 0;
      if (lStyle === 'hover' && !legsBroken) {
        const hoverPulse = 0.72 + 0.28 * Math.sin(t * 11);
        const acc = (legs.visual && legs.visual.accent) || mem.color;
        const hg = ctx.createRadialGradient(0, 44, 2, 0, 44, 26 * hoverPulse);
        hg.addColorStop(0, hexToRgba(acc, 0.62 * hoverPulse));
        hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.ellipse(0, 44, 24 * hoverPulse, 8 * hoverPulse, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (lStyle === 'treads') {
        drawModularPart(imgLegs, 0, 12 + legStrideY * 0.4, 0.50, 0.14, 0.96, 0, legsBroken, 2.3);
      } else if (lStyle === 'hover') {
        drawModularPart(imgLegs, 0, 13 + Math.sin(t * 6) * 1.4, 0.50, 0.16, 0.94, 0, legsBroken, 2.3);
      } else {
        drawModularPart(imgLegs, 0, 10 + legStrideY, 0.50, 0.10, 0.94, legTilt, legsBroken, 2.3);
      }

      // 3. Chassis Core
      drawModularPart(imgChassis, 0, -4, 0.50, 0.50, 0.95, 0, false, 0);
      const corePulse = 0.45 + 0.35 * Math.sin(t * 5.2);
      const cg = ctx.createRadialGradient(2, -7, 1, 2, -7, 12);
      cg.addColorStop(0, hexToRgba(mem.color, 0.55 * corePulse));
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(2, -7, 12, 0, Math.PI * 2);
      ctx.fill();

      // 4. Optic / Head
      drawModularPart(imgOptic, 1, -29, 0.50, 0.82, 0.84, headTilt + (opticBroken ? 0.25 : 0), opticBroken, 3.7);
      if (opticFlare > 0.05 && !opticBroken) {
        const acc = (optic.visual && optic.visual.accent) || mem.color;
        const fg = ctx.createRadialGradient(10, -43, 1, 10, -43, 20 * opticFlare);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.4, hexToRgba(acc, 0.9));
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(10, -43, 20 * opticFlare, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Front Arm (R-Arm)
      const rArmAngle = rArmBroken ? 0.58 : (0.06 + rArmRot);
      drawModularPart(imgRArm, -13, -10, 0.18, 0.28, 0.94, rArmAngle, rArmBroken, 4.9);
      if (activeSlot === 'rArm' && !rArmBroken && (meleeArc > 0.05 || muzzleGlow > 0.05)) {
        ctx.save();
        ctx.translate(-13, -10);
        ctx.rotate(rArmAngle);
        const acc = (rArm.visual && rArm.visual.accent) || mem.color;
        if (muzzleGlow > 0.05) {
          const mg = ctx.createRadialGradient(58, 12, 1, 58, 12, 18 * muzzleGlow);
          mg.addColorStop(0, '#ffffff');
          mg.addColorStop(0.4, hexToRgba(acc, 0.95));
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(58, 12, 18 * muzzleGlow, 0, Math.PI * 2);
          ctx.fill();
        }
        if (meleeArc > 0.05) {
          ctx.strokeStyle = hexToRgba(acc, 0.9 * meleeArc);
          ctx.lineWidth = 7 * meleeArc;
          ctx.beginPath();
          ctx.arc(32, 10, 32, -0.85, 0.85);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      drawArmHD(ctx, lArm, -23, -12, !!broken.lArm, -1, t, lArmRot, activeSlot === 'lArm' ? muzzleGlow : 0, activeSlot === 'lArm' ? meleeArc : 0, mem.color);
      drawLegsHD(ctx, legs, !!broken.legs, t, !!opts.running);
      drawChassisHD(ctx, optic, mem, t);
      ctx.save();
      ctx.rotate(headTilt);
      drawOpticHD(ctx, optic, !!broken.optic, t, opticFlare, mem.color);
      ctx.restore();
      drawArmHD(ctx, rArm, 22, -10, !!broken.rArm, 1, t, rArmRot, activeSlot === 'rArm' ? muzzleGlow : 0, activeSlot === 'rArm' ? meleeArc : 0, mem.color);
    }

    // Shield Hex-Dome
    if (opts.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -4, 48, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Broken Part Smoke & Electric Sparks
    if (opts.brokenParts) {
      const zones = [
        ['optic', 0, -34],
        ['lArm', -24, -4],
        ['rArm', 24, -4],
        ['legs', 0, 26]
      ];
      const tm = opts.time || 0;
      zones.forEach(([slot, zx, zy], zi) => {
        if (!opts.brokenParts[slot]) return;
        ctx.save();
        for (let s = 0; s < 3; s++) {
          const prog = (tm * 0.9 + s * 0.33 + zi * 0.19) % 1;
          ctx.globalAlpha = (1 - prog) * 0.55;
          ctx.fillStyle = s % 2 === 0 ? '#334155' : '#64748b';
          ctx.beginPath();
          ctx.arc(zx + Math.sin(tm * 3 + s * 2) * 5, zy - prog * 24, 4 + prog * 6, 0, Math.PI * 2);
          ctx.fill();
        }
        // Flickering orange-yellow spark
        if (Math.sin(tm * 18 + zi * 3.1) > 0.35) {
          ctx.globalAlpha = 0.92;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(zx - 6, zy - 4);
          ctx.lineTo(zx + 2, zy + 1);
          ctx.lineTo(zx + 7, zy - 6);
          ctx.stroke();
        }
        ctx.restore();
      });
    }

    // Hit Flash
    if (opts.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.82, opts.hitFlash);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(0, -4, 44, 50, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawChassisHD(ctx, optic, mem, t) {
    const primary = optic ? optic.visual.primary : '#64748b';
    const accent = optic ? optic.visual.accent : '#38bdf8';
    const salvage = !!(optic && optic.visual.salvage);

    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, 8, 20, 11);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-10, 8, 20, 11);

    ctx.fillStyle = armorGrad(ctx, -22, -24, 22, 12, primary);
    poly(ctx, [
      [-16, -24], [16, -24], [22, -13], [17, 9], [-17, 9], [-22, -13]
    ]);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner beveled chest plate
    ctx.fillStyle = armorGrad(ctx, -13, -18, 13, 4, shadeHex(primary, 1.18));
    poly(ctx, [[-12, -18], [12, -18], [14, -7], [8, 3], [-8, 3], [-14, -7]]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Salvage patched plate & weld seams on Scrap sloopbots
    if (salvage) {
      drawSalvageMarks(ctx, -11, -15, 9, 10);
      drawSalvageMarks(ctx, 3, -6, 9, 7);
    }

    // Glowing X-Memory Core Gem (brass-rimmed!)
    const pulse = 0.78 + 0.22 * Math.sin(t * 5);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -8, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = salvage ? '#d97706' : '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();

    const coreGrad = ctx.createRadialGradient(-2, -10, 1, 0, -8, 7.5);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.45, mem.color);
    coreGrad.addColorStop(1, hexToRgba(mem.color, 0.25));
    ctx.fillStyle = coreGrad;
    ctx.shadowColor = mem.color;
    ctx.shadowBlur = 12 * pulse;
    ctx.beginPath();
    ctx.arc(0, -8, 6.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Collar vents
    ctx.fillStyle = accent;
    ctx.fillRect(-13, -21, 5, 2.5);
    ctx.fillRect(8, -21, 5, 2.5);
    ctx.restore();
  }

  function drawOpticHD(ctx, part, isBroken, t, opticFlare, memColor) {
    const primary = part ? part.visual.primary : '#94a3b8';
    const accent = part ? part.visual.accent : '#38bdf8';
    const style = part ? part.visual.style : 'visor';
    const salvage = !!(part && part.visual.salvage);

    ctx.save();
    ctx.translate(0, -34);
    if (isBroken) ctx.globalAlpha = 0.42;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-5, 7, 10, 6);

    ctx.fillStyle = armorGrad(ctx, -16, -15, 16, 10, primary);
    if (style === 'dome') {
      ctx.beginPath();
      ctx.arc(0, -1, 14, Math.PI, 0);
      ctx.lineTo(14, 9);
      ctx.lineTo(-14, 9);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'stealth') {
      poly(ctx, [[-15, 6], [-11, -13], [4, -15], [16, -3], [12, 9], [-12, 9]]);
      ctx.fill();
    } else if (style === 'crown') {
      poly(ctx, [[-14, 9], [-15, -7], [-7, -17], [0, -10], [7, -17], [15, -7], [14, 9]]);
      ctx.fill();
    } else {
      poly(ctx, [[-14, 9], [-15, -6], [-9, -13], [9, -13], [15, -6], [14, 9]]);
      ctx.fill();
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    if (salvage) {
      drawSalvageMarks(ctx, -11, -10, 8, 7);
    }

    // Antenna / Brass Periscope
    ctx.strokeStyle = isBroken ? '#475569' : (salvage ? '#d97706' : accent);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -11);
    ctx.lineTo(-14, -22);
    if (style === 'twin' || style === 'crown') {
      ctx.moveTo(8, -11);
      ctx.lineTo(14, -22);
    }
    ctx.stroke();

    // Glowing Visor
    ctx.fillStyle = isBroken ? '#1f2937' : accent;
    if (!isBroken) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 10 + (opticFlare || 0) * 14;
    }
    if (style === 'twin') {
      ctx.fillRect(-10, -4, 7, 5);
      ctx.fillRect(3, -4, 7, 5);
    } else {
      poly(ctx, [[-10, -5], [11, -5], [9, 2], [-8, 2]]);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Optic Charging Reticle / Flare
    if (!isBroken && opticFlare > 0.1) {
      ctx.save();
      ctx.translate(8, -1.5);
      const r = 8 + opticFlare * 8;
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, accent);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.7, t * 5, t * 5 + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    }

    if (isBroken) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(2, 0);
      ctx.lineTo(-2, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawArmHD(ctx, part, ox, oy, isBroken, side, t, rot, muzzleGlow, meleeArc, memColor) {
    const primary = part ? part.visual.primary : '#64748b';
    const accent = part ? part.visual.accent : '#38bdf8';
    const style = part ? part.visual.style : 'rifle';
    const salvage = !!(part && part.visual.salvage);

    ctx.save();
    ctx.translate(ox, oy);
    if (isBroken) {
      ctx.globalAlpha = 0.36;
      ctx.rotate(side * 0.32);
    } else if (rot) {
      ctx.rotate(rot);
    }

    // Shoulder pauldron
    ctx.fillStyle = armorGrad(ctx, -10, -10, 10, 10, primary);
    poly(ctx, [[-10, -7], [0, -12], [11, -7], [9, 6], [-9, 6]]);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (salvage) {
      drawSalvageMarks(ctx, -6, -6, 8, 6);
    }

    // Upper joint
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, 5, 8, 8);

    // Forearm weapon
    ctx.fillStyle = armorGrad(ctx, -9, 10, 18, 28, primary);
    let tipX = 16;
    let tipY = 17;

    if (style === 'blade') {
      ctx.fillRect(-6, 11, 12, 13);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-6, 11, 12, 13);
      // Blade / Scrap Machete
      ctx.fillStyle = salvage ? '#cbd5e1' : accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 10 + meleeArc * 14;
      poly(ctx, [[-3, 24], [6, 24], [14, 48], [-1, 41]]);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.shadowBlur = 0;
      tipX = 12;
      tipY = 44;
    } else if (style === 'shield') {
      poly(ctx, [[-13, 6], [13, 6], [16, 26], [0, 38], [-16, 26]]);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.1;
      ctx.stroke();
      ctx.strokeStyle = salvage ? '#d97706' : accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.lineTo(0, 32);
      ctx.moveTo(-9, 19);
      ctx.lineTo(9, 19);
      ctx.stroke();
    } else if (style === 'cannon') {
      ctx.fillRect(-7, 10, 18, 16);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-7, 10, 18, 16);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(9, 12, 16, 12);
      ctx.strokeRect(9, 12, 16, 12);
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 8;
      ctx.fillRect(23, 14, 4, 8);
      ctx.shadowBlur = 0;
      tipX = 27;
      tipY = 18;
    } else if (style === 'claw') {
      ctx.fillRect(-6, 11, 13, 13);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-6, 11, 13, 13);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-4, 24); ctx.lineTo(-9, 36);
      ctx.moveTo(0, 24); ctx.lineTo(0, 39);
      ctx.moveTo(5, 24); ctx.lineTo(10, 36);
      ctx.stroke();
      tipX = 6;
      tipY = 38;
    } else if (style === 'beacon') {
      ctx.fillRect(-6, 11, 12, 14);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-6, 11, 12, 14);
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 11;
      ctx.beginPath();
      ctx.arc(0, 31, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      tipX = 4;
      tipY = 31;
    } else {
      // Rifle / Pipe Repeater
      ctx.fillRect(-6, 11, 13, 13);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-6, 11, 13, 13);
      ctx.fillStyle = '#334155';
      ctx.fillRect(6, 14, 18, 7);
      ctx.strokeRect(6, 14, 18, 7);
      ctx.fillStyle = accent;
      ctx.fillRect(22, 15, 4, 5);
      tipX = 26;
      tipY = 17.5;
    }

    // Muzzle Charge & Fire Flash!
    if (!isBroken && muzzleGlow > 0.1) {
      ctx.save();
      ctx.translate(tipX, tipY);
      const r = 10 + muzzleGlow * 14;
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, accent);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      if (muzzleGlow > 0.85) {
        // Spiky blast star
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const rad = i % 2 === 0 ? r * 1.15 : r * 0.35;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Wide Melee Slash Crescent!
    if (!isBroken && meleeArc > 0.08) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = accent || memColor || '#f59e0b';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 7 * meleeArc;
      ctx.beginPath();
      ctx.arc(6, 14, 38, -1.1, 1.35);
      ctx.stroke();
      ctx.strokeStyle = accent || '#f59e0b';
      ctx.lineWidth = 12 * meleeArc;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(6, 14, 42, -1.0, 1.25);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawLegsHD(ctx, part, isBroken, t, running) {
    const primary = part ? part.visual.primary : '#475569';
    const accent = part ? part.visual.accent : '#38bdf8';
    const drive = part ? part.driveType : 'Bipedal';
    const salvage = !!(part && part.visual.salvage);

    ctx.save();
    ctx.translate(0, 17);
    if (isBroken) ctx.globalAlpha = 0.42;

    if (drive === 'Treads') {
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.roundRect(-27, 8, 54, 21, 10);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = armorGrad(ctx, -23, 0, 23, 14, primary);
      poly(ctx, [[-21, 0], [21, 0], [25, 11], [-25, 11]]);
      ctx.fill();
      ctx.stroke();

      if (salvage) drawSalvageMarks(ctx, -15, 2, 11, 7);

      const roll = running ? (t * 14) % 10 : 0;
      for (let i = -18; i <= 18; i += 9) {
        ctx.fillStyle = salvage ? '#b45309' : '#64748b';
        ctx.beginPath();
        ctx.arc(i + (roll > 5 ? 1 : -1), 19, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(i, 19, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (drive === 'Hover') {
      ctx.fillStyle = armorGrad(ctx, -23, 0, 23, 18, primary);
      poly(ctx, [[-17, 0], [17, 0], [26, 14], [14, 21], [-14, 21], [-26, 14]]);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.1;
      ctx.stroke();

      if (salvage) drawSalvageMarks(ctx, -12, 4, 10, 7);

      const glow = 0.65 + 0.35 * Math.sin(t * 12);
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 14 * glow;
      ctx.beginPath();
      ctx.ellipse(0, 24, 21, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      const stride = running ? Math.sin(t * 16) * 8 : 0;
      [-12, 12].forEach((lx, idx) => {
        const off = idx === 0 ? stride : -stride;
        ctx.fillStyle = armorGrad(ctx, lx - 6, 0, lx + 6, 16, primary);
        ctx.fillRect(lx - 6, 0, 12, 15);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.9;
        ctx.strokeRect(lx - 6, 0, 12, 15);
        ctx.fillStyle = '#334155';
        ctx.fillRect(lx - 5 + off * 0.3, 15, 10, 11);
        ctx.strokeRect(lx - 5 + off * 0.3, 15, 10, 11);
        ctx.fillStyle = armorGrad(ctx, lx - 9, 25, lx + 12, 33, primary);
        poly(ctx, [[lx - 9 + off * 0.4, 25], [lx + 11 + off * 0.4, 25], [lx + 13 + off * 0.4, 32], [lx - 9 + off * 0.4, 32]]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.fillRect(lx - 3, 5, 6, 3);
      });
    }
    ctx.restore();
  }

  // =========================================================================
  // HD PORTRAIT RENDERER
  // =========================================================================
  function drawPortrait(ctxOrCanvas, who, w, h) {
    let ctx = ctxOrCanvas;
    if (ctxOrCanvas && typeof ctxOrCanvas.getContext === 'function') {
      ctx = ctxOrCanvas.getContext('2d');
      w = ctxOrCanvas.width;
      h = ctxOrCanvas.height;
    }
    ctx.clearRect(0, 0, w, h);
    const key = `portrait-${who}`;
    const img = getAsset(key);

    if (img) {
      ctx.save();
      const ir = img.naturalWidth / img.naturalHeight;
      const cr = w / h;
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (ir > cr) { sw = img.naturalHeight * cr; sx = (img.naturalWidth - sw) / 2; }
      else { sh = img.naturalWidth / cr; sy = (img.naturalHeight - sh) / 2; }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(1.75, 1.75, w - 3.5, h - 3.5);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.restore();
      return;
    }

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#334155');
    g.addColorStop(1, '#1e293b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 28px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText((who || 'K')[0].toUpperCase(), w / 2, h / 2 + 10);
  }

  // =========================================================================
  // STEAMPUNK-SCI-FI PEDESTAL & BODY SILHOUETTE HELPERS
  // =========================================================================
  function drawPedestal(ctx, cx, cy, scaleOrR, optsOrAccent, selected, time) {
    const r = scaleOrR < 10 ? scaleOrR * 38 : scaleOrR;
    let accentColor = '#38bdf8';
    if (optsOrAccent && typeof optsOrAccent === 'object') {
      selected = !!optsOrAccent.active;
      accentColor = optsOrAccent.locked ? '#64748b' : '#38bdf8';
    } else if (typeof optsOrAccent === 'string') {
      accentColor = optsOrAccent;
    }
    ctx.save();
    // Base drop shadow
    ctx.fillStyle = 'rgba(8, 12, 18, 0.62)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, r * 1.16, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Riveted Gunmetal & Brass Cylinder Base
    const bodyG = ctx.createLinearGradient(cx - r, cy - 10, cx + r, cy + 10);
    bodyG.addColorStop(0, '#334155');
    bodyG.addColorStop(0.35, '#92400e');
    bodyG.addColorStop(0.65, '#475569');
    bodyG.addColorStop(1, '#1e293b');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6, r, r * 0.36, 0, 0, Math.PI);
    ctx.lineTo(cx - r, cy - 3);
    ctx.ellipse(cx, cy - 3, r, r * 0.36, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Brushed Steel Top Plate
    const topG = ctx.createRadialGradient(cx, cy - 5, 4, cx, cy - 3, r);
    topG.addColorStop(0, selected ? '#e2e8f0' : '#94a3b8');
    topG.addColorStop(0.75, '#475569');
    topG.addColorStop(1, '#334155');
    ctx.fillStyle = topG;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3, r, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing Cyan/Amber Holographic Inner Ring
    const pulse = 0.65 + 0.35 * Math.sin((time || 0) * 5);
    ctx.strokeStyle = selected ? (accentColor || '#38bdf8') : 'rgba(56, 189, 248, 0.50)';
    ctx.lineWidth = selected ? 3.2 : 1.8;
    ctx.shadowColor = accentColor || '#38bdf8';
    ctx.shadowBlur = selected ? 14 * pulse : 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3, r * 0.72, r * 0.25, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Brass bolts around rim
    ctx.fillStyle = '#fbbf24';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.88, cy - 3 + Math.sin(a) * r * 0.31, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBodySilhouette(ctx, x, y, w, h, fighter) {
    ctx.save();
    ctx.translate(x, y);
    const col = (slot) => {
      const p = fighter.parts[slot];
      if (!p || p.hp <= 0) return '#ef4444';
      const pct = p.hp / p.maxHp;
      if (pct > 0.55) return '#38bdf8';
      if (pct > 0.25) return '#f59e0b';
      return '#fb7185';
    };
    const cx = w * 0.5;
    // Head / Optic
    ctx.fillStyle = col('optic');
    ctx.fillRect(cx - 5, 2, 10, 8);
    // Torso
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(cx - 6, 11, 12, 12);
    // L-Arm
    ctx.fillStyle = col('lArm');
    ctx.fillRect(cx - 13, 11, 6, 13);
    // R-Arm
    ctx.fillStyle = col('rArm');
    ctx.fillRect(cx + 7, 11, 6, 13);
    // Legs
    ctx.fillStyle = col('legs');
    ctx.fillRect(cx - 6, 24, 5, 11);
    ctx.fillRect(cx + 1, 24, 5, 11);
    ctx.restore();
  }

  // =========================================================================
  // RAW METALLIC STEAMPUNK-SCI-FI 2D WORLD & WORKSHOP RENDERER
  // =========================================================================
  function bakeTileTextures() {
    const cache = {};
    const mk = (fn) => {
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 48;
      fn(c.getContext('2d'));
      return c;
    };

    // Weathered Cobblestone & Bolted Steel Yard (replaces cartoon green grass — well-lit!)
    cache.yard = mk((g) => {
      g.fillStyle = '#64748b';
      g.fillRect(0, 0, 48, 48);
      // Warm weathered stone/iron blocks
      g.fillStyle = '#738296';
      g.fillRect(2, 2, 21, 20);
      g.fillRect(25, 2, 21, 20);
      g.fillRect(2, 25, 21, 21);
      g.fillRect(25, 25, 21, 21);
      // Subtle weathered mortar & rust patina
      g.strokeStyle = 'rgba(30, 41, 59, 0.42)';
      g.lineWidth = 1.5;
      g.strokeRect(1, 1, 22, 22);
      g.strokeRect(25, 1, 22, 22);
      g.strokeRect(1, 25, 22, 22);
      g.strokeRect(25, 25, 22, 22);
      // Rivets & tiny hardy moss tuft
      g.fillStyle = 'rgba(180, 120, 60, 0.25)';
      g.fillRect(5, 5, 6, 4);
      g.fillStyle = 'rgba(74, 124, 89, 0.55)';
      g.beginPath();
      g.arc(24, 24, 2.8, 0, Math.PI * 2);
      g.fill();
    });

    // Riveted Brushed-Steel Walkway with Brass Trim
    cache.path = mk((g) => {
      const grad = g.createLinearGradient(0, 0, 48, 48);
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(1, '#7c8b9e');
      g.fillStyle = grad;
      g.fillRect(0, 0, 48, 48);
      g.strokeStyle = '#334155';
      g.lineWidth = 1.5;
      g.strokeRect(1, 1, 46, 46);
      // Tread-plate diagonal lines
      g.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      g.lineWidth = 1.2;
      for (let i = 8; i <= 40; i += 16) {
        g.beginPath(); g.moveTo(i - 3, i + 3); g.lineTo(i + 3, i - 3); g.stroke();
      }
      // Corner brass rivets
      g.fillStyle = '#d97706';
      [[5, 5], [43, 5], [5, 43], [43, 43]].forEach(([rx, ry]) => {
        g.beginPath(); g.arc(rx, ry, 2, 0, Math.PI * 2); g.fill();
      });
    });

    // Bolted Iron Foundry Plaza (center town square)
    cache.plaza = mk((g) => {
      g.fillStyle = '#8592a6';
      g.fillRect(0, 0, 48, 48);
      g.strokeStyle = '#475569';
      g.lineWidth = 1.4;
      g.strokeRect(2, 2, 44, 44);
      // Brass inlay border
      g.strokeStyle = 'rgba(217, 119, 6, 0.48)';
      g.lineWidth = 1.5;
      g.strokeRect(6, 6, 36, 36);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(7, 7, 34, 4);
    });

    // Mara's Workshop: Bolted Brushed-Steel Diamond-Plate Floor
    cache.labFloor = mk((g) => {
      g.fillStyle = '#526071';
      g.fillRect(0, 0, 48, 48);
      g.fillStyle = '#5e6d80';
      g.fillRect(2, 2, 44, 44);
      g.strokeStyle = '#334155';
      g.lineWidth = 1.6;
      g.strokeRect(1, 1, 46, 46);
      // Diamond plate ticks
      g.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      g.lineWidth = 1.3;
      for (let y = 10; y <= 38; y += 14) {
        for (let x = 10; x <= 38; x += 14) {
          g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.stroke();
        }
      }
      // Corner rivets
      g.fillStyle = '#b45309';
      [[5, 5], [43, 5], [5, 43], [43, 43]].forEach(([rx, ry]) => {
        g.beginPath(); g.arc(rx, ry, 1.8, 0, Math.PI * 2); g.fill();
      });
    });

    // Riveted Gunmetal & Copper Workshop Wall
    cache.intWall = mk((g) => {
      const grad = g.createLinearGradient(0, 0, 0, 48);
      grad.addColorStop(0, '#3b4758');
      grad.addColorStop(1, '#26303d');
      g.fillStyle = grad;
      g.fillRect(0, 0, 48, 48);
      g.strokeStyle = '#1e293b';
      g.lineWidth = 1.6;
      g.strokeRect(1, 1, 46, 46);
      // Horizontal copper pipe across wall
      g.fillStyle = '#b45309';
      g.fillRect(0, 18, 48, 7);
      g.fillStyle = '#f59e0b';
      g.fillRect(0, 19, 48, 2);
      // Cyan conduit line
      g.fillStyle = 'rgba(56, 189, 248, 0.55)';
      g.fillRect(0, 38, 48, 3);
    });

    return cache;
  }

  class WorldRenderer {
    constructor(canvas, minimapCanvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.minimapCanvas = minimapCanvas;
      this.mmCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
      this.tileSize = 48;
      this.camX = 0;
      this.camY = 0;
      this.tiles = bakeTileTextures();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      this.canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      this.canvas.height = Math.max(300, Math.floor(rect.height * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.viewW = rect.width;
      this.viewH = rect.height;
    }

    screenToTile(sx, sy) {
      const T = this.tileSize;
      const z = this.zoom || 1;
      return {
        tx: Math.floor((sx / z + this.camX) / T),
        ty: Math.floor((sy / z + this.camY) / T)
      };
    }

    render(state, map, time) {
      if (!this.viewW || !this.viewH) this.resize();
      const ctx = this.ctx;
      const T = this.tileSize;
      const mapPxW = (map.width || map.cols || map.grid[0].length) * T;
      const mapPxH = (map.height || map.rows || map.grid.length) * T;

      // Dynamic cover zoom so ZERO empty black/dark bars ever appear on iPhone portrait or desktop!
      const minCoverZoom = Math.max(this.viewW / mapPxW, this.viewH / mapPxH);
      const isIndoor = (map.indoor !== undefined ? map.indoor : map.id !== 'neon_docks');
      const desiredZoom = isIndoor
        ? Math.max(minCoverZoom, 1.05)
        : Math.max(minCoverZoom, this.viewW < 640 ? 1.08 : 1.0);
      this.zoom = desiredZoom;

      const viewWorldW = this.viewW / this.zoom;
      const viewWorldH = this.viewH / this.zoom;

      const p = state.player;
      const pPx = (p.px + 0.5) * T;
      const pPy = (p.py + 0.5) * T;

      const targetCamX = pPx - viewWorldW / 2;
      const targetCamY = pPy - viewWorldH / 2;
      if (this._lastMapId !== map.id) {
        this.camX = targetCamX;
        this.camY = targetCamY;
        this._lastMapId = map.id;
      } else {
        this.camX += (targetCamX - this.camX) * 0.22;
        this.camY += (targetCamY - this.camY) * 0.22;
      }

      if (mapPxW > viewWorldW) this.camX = Math.max(0, Math.min(mapPxW - viewWorldW, this.camX));
      else this.camX = (mapPxW - viewWorldW) / 2;
      if (mapPxH > viewWorldH) this.camY = Math.max(0, Math.min(mapPxH - viewWorldH, this.camY));
      else this.camY = (mapPxH - viewWorldH) / 2;

      ctx.fillStyle = isIndoor ? '#d6b88e' : '#2596be';
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      ctx.save();
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

      // 1 & 2. HD Painted Steampunk-Sci-Fi Map Backdrops (with procedural tile fallback)
      const townBg = map.id === 'neon_docks' ? getAsset('map-town') : null;
      const labBg = map.id === 'garage' ? getAsset('map-lab') : null;

      if (townBg) {
        ctx.drawImage(townBg, 0, 0, mapPxW, mapPxH);
        ctx.save();
        // Sparkling sunlit water glints
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const wy = 15.5 * T + (i % 3) * 32;
          const wx = ((i * 155 + time * 20) % (mapPxW - 90)) + 20;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 32 + (i % 2) * 14, wy);
          ctx.stroke();
        }
        // Sleek Navy-and-Gold Anime RPG Building Signs (matching North Star #3)
        (map.buildings || []).slice(0, 3).forEach((b) => {
          const bx = (b.x + b.w / 2) * T;
          const by = (b.y + b.h) * T - 6;
          ctx.font = '800 10.5px system-ui';
          const pw = Math.ceil(ctx.measureText(b.label).width) + 22;
          const isArena = b.label.includes('STADIUM');
          ctx.fillStyle = isArena ? 'rgba(127, 29, 29, 0.92)' : 'rgba(15, 38, 76, 0.92)';
          ctx.beginPath();
          ctx.roundRect(bx - pw / 2, by - 11, pw, 22, 11);
          ctx.fill();
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.label, bx, by + 0.5);
        });
        ctx.restore();
      } else if (labBg) {
        ctx.drawImage(labBg, 0, 0, mapPxW, mapPxH);
        // Animated shimmering cyan holographic rings over the painted workshop display chamber
        const podCx = 9.35 * T;
        const podCy = 2.45 * T;
        const pulse = 0.55 + 0.45 * Math.sin(time * 3.8);
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 * pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(podCx, podCy + 28, 56 + pulse * 6, 20 + pulse * 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const prog = (time * 0.45 + i * 0.25) % 1;
          ctx.fillStyle = `rgba(186, 230, 253, ${0.7 * (1 - prog)})`;
          ctx.beginPath();
          ctx.arc(podCx + Math.sin(time * 2 + i * 1.7) * 34, podCy + 26 - prog * 78, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        for (let y = 0; y < (map.height || map.rows || map.grid.length); y++) {
          const row = map.grid[y];
          for (let x = 0; x < (map.width || map.cols || map.grid[0].length); x++) {
            this.drawTileIndustrial(ctx, row[x], x * T, y * T, T, time, (map.indoor !== undefined ? map.indoor : map.id !== 'neon_docks'), x, y);
          }
        }
        if (!(map.indoor !== undefined ? map.indoor : map.id !== 'neon_docks')) {
          this.drawIronHarborPier(ctx, map, T, time);
          ctx.save();
          ctx.globalAlpha = 0.28;
          drawGearShape(ctx, 11.5 * T, 7.5 * T, 68, 56, 12, '#b45309', '#f59e0b');
          ctx.restore();
          (map.buildings || []).forEach((b) => this.drawSteampunkBuilding(ctx, b, T, time));
        } else {
          this.drawInteriorWorkshop(ctx, map, T, time);
        }
      }

      // 2.5 Always draw visible animated Door / Portal Mats & Terminal pads (even over painted maps!)
      (map.doors || []).forEach((d) => {
        const dx = d.x * T;
        const dy = d.y * T;
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
        const isExit = (d.label || '').toLowerCase().includes('exit');
        ctx.save();
        // Glowing floor portal pad
        ctx.fillStyle = isExit ? `rgba(250, 204, 21, ${0.26 + pulse * 0.22})` : `rgba(56, 189, 248, ${0.26 + pulse * 0.22})`;
        ctx.strokeStyle = isExit ? '#facc15' : '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(dx + 4, dy + 6, T - 8, T - 12, 8);
        ctx.fill();
        ctx.stroke();

        // Bouncing directional chevron & pill badge
        const bob = Math.sin(time * 5.2) * 3;
        const badgeText = isExit ? 'EXIT ▼' : 'ENTER ▲';
        ctx.font = '900 9.5px system-ui';
        const bw = Math.ceil(ctx.measureText(badgeText).width) + 12;
        const bx = dx + T / 2;
        const by = dy + (isExit ? -4 : T + 6) + bob;
        ctx.fillStyle = isExit ? 'rgba(120, 53, 15, 0.94)' : 'rgba(12, 34, 68, 0.94)';
        ctx.beginPath();
        ctx.roundRect(bx - bw / 2, by - 9, bw, 18, 9);
        ctx.fill();
        ctx.strokeStyle = isExit ? '#fde047' : '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, bx, by + 0.5);
        ctx.restore();
      });

      (map.terminals || []).forEach((t) => {
        const tx = t.x * T + T / 2;
        const ty = t.y * T + T / 2;
        const pulse = 0.5 + 0.5 * Math.sin(time * 3.6);
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + pulse * 0.4})`;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, ty, 15 + pulse * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      // 3. Tap-to-walk target indicator
      if (state.walkTarget) {
        const tx = state.walkTarget.x * T + T / 2;
        const ty = state.walkTarget.y * T + T / 2;
        const pulse = 0.5 + 0.5 * Math.sin(time * 9);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.55 + 0.45 * pulse})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(tx, ty, 11 + pulse * 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 4. Depth-sorted entities
      const npcs = map.npcs || [];
      const crates = (map.chests || []).map((c) => ({ ...c, opened: !!(state.openedChests && state.openedChests[c.id]) }));
      const entities = [];
      crates.forEach((c) => entities.push({ kind: 'crate', y: c.y * T + T * 0.5, obj: c }));
      npcs.forEach((n) => entities.push({ kind: 'npc', y: n.y * T + T * 0.5, obj: n }));
      entities.push({ kind: 'player', y: pPy, obj: p });
      entities.sort((a, b) => a.y - b.y);

      const walkPhase = (Math.hypot(p.x - p.px, p.y - p.py) > 0.02) ? time * 14 : 0;

      entities.forEach((e) => {
        if (e.kind === 'crate') {
          this.drawSupplyCrate(ctx, e.obj.x * T + T / 2, e.obj.y * T + T / 2, e.obj.opened, time);
        } else if (e.kind === 'npc') {
          if (e.obj.role === 'kiosk' || e.obj.kind === 'kiosk') {
            this.drawKiosk(ctx, e.obj.x * T + T / 2, e.obj.y * T + T / 2, e.obj.name, time);
          } else {
            this.drawRPGCharacter(ctx, e.obj.x * T + T / 2, e.obj.y * T + T / 2, e.obj.color || '#d97706', e.obj.name, e.obj.roleTag || e.obj.tag, 'down', 0, false, e.obj.portrait);
          }
        } else {
          this.drawRPGCharacter(ctx, pPx, pPy, '#0284c7', 'Kai', null, p.dir || 'down', walkPhase, true, 'kai');
        }
      });

      if (!(map.indoor !== undefined ? map.indoor : map.id !== 'neon_docks')) {
        const sun = ctx.createLinearGradient(0, 0, mapPxW * 0.5, mapPxH * 0.5);
        sun.addColorStop(0, 'rgba(251, 191, 36, 0.08)');
        sun.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = sun;
        ctx.fillRect(0, 0, mapPxW, mapPxH);
      }

      ctx.restore();
      this.renderMinimap(map, { px: pPx, py: pPy }, npcs, crates);
    }

    drawTileIndustrial(ctx, ch, px, py, T, time, indoor, gx, gy) {
      if (ch === 'W') {
        // Murky Industrial Harbor Water with metallic ripple highlights
        const wg = ctx.createLinearGradient(px, py, px, py + T);
        wg.addColorStop(0, '#2c4c5e');
        wg.addColorStop(1, '#1e3a4c');
        ctx.fillStyle = wg;
        ctx.fillRect(px, py, T, T);
        const wave = Math.sin(time * 2.4 + gx * 0.8 + gy) * 4;
        ctx.strokeStyle = 'rgba(148, 210, 235, 0.35)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px + 6 + wave, py + 15);
        ctx.lineTo(px + 28 + wave, py + 15);
        ctx.moveTo(px + 16 - wave, py + 34);
        ctx.lineTo(px + 40 - wave, py + 34);
        ctx.stroke();
        return;
      }

      if (indoor) {
        if (ch === '#') {
          ctx.drawImage(this.tiles.intWall, px, py, T, T);
        } else if (ch === 'D') {
          ctx.drawImage(this.tiles.labFloor, px, py, T, T);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.fillRect(px + 4, py + 6, T - 8, T - 12);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 5, py + 7, T - 10, T - 14);
          ctx.fillStyle = '#e0f2fe';
          ctx.font = 'bold 10px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('EXIT', px + T / 2, py + T / 2 + 4);
        } else {
          ctx.drawImage(this.tiles.labFloor, px, py, T, T);
        }
        return;
      }

      // Outdoor industrial steampunk-sci-fi ground
      if (ch === '.') {
        ctx.drawImage(this.tiles.path, px, py, T, T);
      } else if (ch === 'P') {
        ctx.drawImage(this.tiles.plaza, px, py, T, T);
      } else if (ch === 'D') {
        ctx.drawImage(this.tiles.path, px, py, T, T);
        // Illuminated brass & cyan entry mat
        ctx.fillStyle = '#d97706';
        ctx.fillRect(px + 8, py + 14, T - 16, T - 20);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px + 12, py + 18, T - 24, T - 28);
      } else {
        ctx.drawImage(this.tiles.yard, px, py, T, T);
      }

      // Industrial Props (replaces cartoon trees/hedges/flowers!)
      if (ch === 'H') {
        // Steam Conduit Pipe / Brass Lantern Post / Scrap Tank
        ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
        ctx.beginPath();
        ctx.ellipse(px + T / 2, py + T - 7, 17, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        if ((gx + gy) % 2 === 0) {
          // Brass Steam Vent & Copper Tank
          ctx.fillStyle = armorGrad(ctx, px + 10, py + 10, px + 38, py + 40, '#92400e');
          ctx.beginPath();
          ctx.roundRect(px + 11, py + 12, 26, 28, 7);
          ctx.fill();
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Pressure gauge
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(px + 24, py + 24, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px + 24, py + 24);
          ctx.lineTo(px + 27, py + 21);
          ctx.stroke();
          // Subtle rising steam wisp
          const puff = (time * 12 + gx * 7) % 14;
          ctx.fillStyle = `rgba(226, 232, 240, ${0.38 * (1 - puff / 14)})`;
          ctx.beginPath();
          ctx.arc(px + 24, py + 10 - puff * 0.6, 4 + puff * 0.25, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Brass & Cyan Sci-Fi Street Lamp + Hardy Moss Base
          ctx.fillStyle = '#4d7c0f';
          ctx.beginPath();
          ctx.arc(px + 16, py + 38, 5, 0, Math.PI * 2);
          ctx.arc(px + 32, py + 37, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 21, py + 12, 6, 28);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(px + 18, py + 34, 12, 6);
          // Glowing cyan plasma lantern head
          ctx.fillStyle = '#38bdf8';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(px + 24, py + 11, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      } else if (ch === 'F') {
        // Copper Pipe Vent & Hardy Dockside Weeds
        ctx.fillStyle = '#78350f';
        ctx.fillRect(px + 6, py + 20, T - 12, 8);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(px + 6, py + 21, T - 12, 2.5);
        ctx.fillStyle = '#3f6212';
        ctx.beginPath();
        ctx.arc(px + 16, py + 32, 4, 0, Math.PI * 2);
        ctx.arc(px + 32, py + 16, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (ch === 'R') {
        // Riveted Iron Railing Fence with Brass Caps
        ctx.fillStyle = '#334155';
        ctx.fillRect(px + 2, py + 16, T - 4, 12);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(px + 2, py + 17, T - 4, 4);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(px + 6, py + 10, 6, 24);
        ctx.fillRect(px + T - 12, py + 10, 6, 24);
      }
    }

    drawIronHarborPier(ctx, map, T, time) {
      const yPier = ((map.height || map.rows || map.grid.length) - 2) * T;
      // Heavy riveted iron seawall
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, yPier - 10, (map.width || map.cols || map.grid[0].length) * T, 14);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, yPier + 2, (map.width || map.cols || map.grid[0].length) * T, 6);
      // Brass bollards & glowing cyan dock beacons
      for (let x = 2; x < (map.width || map.cols || map.grid[0].length) - 1; x += 4) {
        const bx = x * T + 24;
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.arc(bx, yPier - 3, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (x % 8 === 2) {
          ctx.fillStyle = '#38bdf8';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(bx, yPier - 3, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
    }

    drawSteampunkBuilding(ctx, b, T, time) {
      const x = b.x * T;
      const y = b.y * T;
      const w = b.w * T;
      const h = b.h * T;
      const roofH = Math.round(h * 0.48);

      // Drop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.roundRect(x + 6, y + 10, w, h, 8);
      ctx.fill();

      // Brushed iron/stone wall body
      const wg = ctx.createLinearGradient(x, y + roofH, x, y + h);
      wg.addColorStop(0, b.wall);
      wg.addColorStop(1, shadeHex(b.wall, 0.78));
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + roofH - 4, w - 4, h - roofH + 6, 6);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Steel foundation trim & rivets
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 4, y + h - 8, w - 8, 8);

      // Corrugated Copper / Patina / Iron Roof
      const rg = ctx.createLinearGradient(x, y - 6, x, y + roofH + 4);
      rg.addColorStop(0, b.roofHi);
      rg.addColorStop(1, b.roof);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(x - 6, y + roofH + 2);
      ctx.lineTo(x + 12, y - 8);
      ctx.lineTo(x + w - 12, y - 8);
      ctx.lineTo(x + w + 6, y + roofH + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Corrugated roof ribs
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = 1.4;
      for (let rx = x + 16; rx < x + w - 14; rx += 16) {
        ctx.beginPath();
        ctx.moveTo(rx, y - 6);
        ctx.lineTo(rx - 4, y + roofH);
        ctx.stroke();
      }

      // Brass Roof Exhaust Chimney + Gear Emblem
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + w - 34, y - 16, 14, 16);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x + w - 34, y - 16, 14, 16);
      drawGearShape(ctx, x + 22, y + 14, 10, 7, 8, '#d97706', '#1e293b');

      // Glowing Industrial Windows
      const doorPx = b.doorX * T + 6;
      for (let wx = x + 14; wx < x + w - 32; wx += 42) {
        if (Math.abs(wx - doorPx) < 32) continue;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(wx, y + roofH + 10, 26, 22);
        const winG = ctx.createLinearGradient(wx, y + roofH + 10, wx, y + roofH + 32);
        winG.addColorStop(0, '#fef08a');
        winG.addColorStop(1, '#f59e0b');
        ctx.fillStyle = winG;
        ctx.fillRect(wx + 3, y + roofH + 13, 20, 16);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx + 3, y + roofH + 13, 20, 16);
      }

      // Heavy Sliding Metal Door + Brass Frame
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(doorPx, y + h - 38, 36, 38);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(doorPx + 5, y + h - 33, 26, 28);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(doorPx, y + h - 38, 36, 38);

      // Glowing Sci-Fi Holographic Signboard on Roof
      ctx.save();
      ctx.font = '800 11px system-ui';
      const tw = ctx.measureText(b.label).width + 20;
      const sx = x + w / 2 - tw / 2;
      const sy = y + roofH - 22;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.beginPath();
      ctx.roundRect(sx, sy, tw, 20, 5);
      ctx.fill();
      ctx.strokeStyle = b.awning || '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, x + w / 2, sy + 14);
      ctx.restore();
    }

    drawInteriorWorkshop(ctx, map, T, time) {
      if (map.id === 'garage') {
        // Brass Pressure Gauges & Pipes on back wall
        for (let gx = 2; gx <= 9; gx += 3) {
          const px = gx * T + 24;
          const py = 26;
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(time + gx) * 5, py - 4); ctx.stroke();
        }

        // Cluttered Industrial Console Desk (left)
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(1.2 * T, 1.3 * T, 3.2 * T, 1.45 * T, 8);
        ctx.fill();
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Amber & Cyan Monitors
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(1.45 * T, 1.55 * T, 58, 30);
        ctx.fillRect(2.9 * T, 1.55 * T, 58, 30);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(1.52 * T, 1.65 * T, 44, 6);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(1.52 * T, 1.85 * T, 32, 6);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(2.98 * T, 1.65 * T, 42, 16);

        // Iconic Brass-Collared Plasma Salvage Pod (right) with Sloopbot inside!
        const podX = 7.4 * T;
        const podY = 1.15 * T;
        // Copper feed pipes
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(podX + 12, podY + 6); ctx.lineTo(podX - 18, podY + 6);
        ctx.moveTo(podX + 86, podY + 6); ctx.lineTo(podX + 116, podY + 6);
        ctx.stroke();

        const pg = ctx.createLinearGradient(podX, podY, podX + 98, podY + 112);
        pg.addColorStop(0, 'rgba(34, 211, 238, 0.38)');
        pg.addColorStop(1, 'rgba(245, 158, 11, 0.16)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.roundRect(podX, podY, 98, 108, 18);
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        // Brass top & bottom collars
        ctx.fillStyle = '#78350f';
        ctx.fillRect(podX - 4, podY - 2, 106, 12);
        ctx.fillRect(podX - 4, podY + 98, 106, 14);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.strokeRect(podX - 4, podY - 2, 106, 12);
        ctx.strokeRect(podX - 4, podY + 98, 106, 14);

        // Draw a Scrap-tier sloopbot suspended inside the pod!
        drawDroid(ctx, podX + 49, podY + 56, 0.56, {
          optic: 'rustblade_optic', lArm: 'rustblade_larm', rArm: 'rustblade_rarm', legs: 'rustblade_legs'
        }, { memoryId: 'volt', time });

        // Floor Gear Inlay
        ctx.save();
        ctx.globalAlpha = 0.25;
        drawGearShape(ctx, 5.5 * T, 4.8 * T, 52, 42, 10, '#d97706', '#fbbf24');
        ctx.restore();
      } else if (map.id === 'exchange') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(2.2 * T, 1.8 * T, 6.6 * T, 1.2 * T, 8);
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.font = '800 13px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('SALVAGE & X-PART EXCHANGE', 5.5 * T, 2.5 * T);
      } else if (map.id === 'colosseum') {
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.strokeRect(2 * T, 2 * T, 9 * T, 5.5 * T);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.beginPath();
        ctx.arc(6.5 * T, 4.75 * T, 62, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawSupplyCrate(ctx, x, y, opened, time) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.beginPath(); ctx.ellipse(0, 14, 17, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = opened ? '#475569' : armorGrad(ctx, -15, -14, 15, 14, '#b45309');
      ctx.beginPath();
      ctx.roundRect(-15, -13, 30, 25, 5);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = opened ? '#64748b' : '#38bdf8';
      ctx.fillRect(-15, -3, 30, 5);
      if (!opened) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 6);
        ctx.fillStyle = `rgba(254, 243, 199, ${0.7 + 0.3 * pulse})`;
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    drawKiosk(ctx, x, y, label, time) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.beginPath(); ctx.ellipse(0, 16, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = armorGrad(ctx, -16, -24, 16, 16, '#475569');
      ctx.beginPath(); ctx.roundRect(-16, -22, 32, 36, 6); ctx.fill();
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(-11, -17, 22, 16);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-8, -14, 16, 3);
      ctx.fillRect(-8, -8, 12, 3);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.beginPath(); ctx.roundRect(-34, -40, 68, 15, 5); ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.font = '800 9.5px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, -29);
      ctx.restore();
    }

    drawRPGCharacter(ctx, x, y, jacketColor, name, roleTag, dir, walkPhase, isPlayer, portraitId) {
      const spriteKey = isPlayer
        ? 'char-kai'
        : ('char-' + (portraitId === 'labtech' ? 'drlin' : (portraitId || 'clerk')));
      const sprite = getAsset(spriteKey) || getAsset('char-kai');
      const moving = walkPhase > 0.01;
      const bob = moving ? Math.abs(Math.sin(walkPhase)) * -5.2 : Math.sin(performance.now() * 0.0032 + x * 0.05) * 1.4;
      const tilt = moving ? Math.sin(walkPhase) * 0.075 : 0;
      const flipX = dir === 'left' ? -1 : 1;

      ctx.save();
      ctx.translate(x, y);

      // Soft warm ground contact shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 15, 16, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw crisp hand-drawn cel-shaded anime chibi sprite!
      ctx.save();
      ctx.translate(0, bob);
      ctx.rotate(tilt);
      ctx.scale(flipX, 1);
      if (sprite) {
        const targetH = isPlayer ? 78 : 74;
        const aspect = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
        const drawW = targetH * aspect;
        ctx.drawImage(sprite, -drawW / 2, 16 - targetH, drawW, targetH);
      } else {
        ctx.fillStyle = jacketColor || '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -8, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Sleek Anime RPG Name Pill
      if (name) {
        const tagText = roleTag ? `${name} • ${roleTag}` : name;
        ctx.font = '800 10px system-ui';
        const tw = Math.ceil(ctx.measureText(tagText).width) + 14;
        const py = isPlayer ? -70 : -66;
        ctx.fillStyle = isPlayer ? 'rgba(14, 116, 144, 0.92)' : 'rgba(15, 28, 56, 0.90)';
        ctx.beginPath();
        ctx.roundRect(-tw / 2, py - 9, tw, 17, 8.5);
        ctx.fill();
        ctx.strokeStyle = isPlayer ? '#38bdf8' : '#fbbf24';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tagText, 0, py);
      }
      ctx.restore();
    }

    renderMinimap(map, player, npcs, crates) {
      if (!this.mmCtx || !this.minimapCanvas) return;
      const ctx = this.mmCtx;
      const w = this.minimapCanvas.width;
      const h = this.minimapCanvas.height;
      ctx.clearRect(0, 0, w, h);

      // Draw actual painted anime map artwork as minimap backdrop (matching North Star #3!)
      const bg = map.id === 'neon_docks' ? getAsset('map-town') : map.id === 'garage' ? getAsset('map-lab') : null;
      if (bg) {
        ctx.drawImage(bg, 0, 0, w, h);
        ctx.fillStyle = 'rgba(10, 22, 46, 0.18)';
        ctx.fillRect(0, 0, w, h);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#1e3a5f');
        g.addColorStop(1, '#0f2544');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      const cols = map.width || map.cols || map.grid[0].length;
      const rows = map.height || map.rows || map.grid.length;
      const sx = w / cols;
      const sy = h / rows;

      // Unopened treasure caches (golden diamonds)
      crates.filter((c) => !c.opened).forEach((c) => {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc((c.x + 0.5) * sx, (c.y + 0.5) * sy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // NPCs (crimson for rivals, cyan for allies)
      npcs.forEach((n) => {
        ctx.fillStyle = n.opponentId ? '#fb7185' : '#38bdf8';
        ctx.beginPath();
        ctx.arc((n.x + 0.5) * sx, (n.y + 0.5) * sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Player glowing cyan directional triangle
      const px = (player.px + 0.5) * sx;
      const py = (player.py + 0.5) * sy;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px + 4.2, py + 4);
      ctx.lineTo(px - 4.2, py + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  window.XD_RENDER = {
    drawDroid,
    drawPortrait,
    drawPedestal,
    drawBodySilhouette,
    WorldRenderer,
    getAsset,
    getPartAsset,
    getPartAssetPath
  };
})();
