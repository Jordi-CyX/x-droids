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
    'iso-town': 'assets/iso-town.webp',
    'iso-workshop': 'assets/iso-workshop.webp',
    'iso-exchange': 'assets/iso-exchange.webp',
    'iso-colosseum': 'assets/iso-colosseum.webp',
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
      img.src = ASSET_MANIFEST[key] + '?v=9';
      ASSETS[key] = img;
    });
    const partKeys = ['chassis_pro', 'chassis_scrap', ...Object.keys(XPART_BY_ID)];
    partKeys.forEach((pid) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = 'assets/parts/' + pid + '.webp?v=9';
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
    return 'assets/parts/' + pid + '.webp?v=9';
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

  // =========================================================================
  // BARE METALLIC INNER EXOSKELETON / FRAME RENDERERS (v9 Part Destruction)
  // Shown immediately whenever any part (head/lArm/rArm/legs) reaches 0 HP,
  // both on the GBA cutover stage and on the half top-down running field.
  // =========================================================================
  function drawExoSparks(ctx, x, y, t, seed, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Subtle dark smoke wisp
    const sp = (t * 1.9 + seed) % 1;
    ctx.fillStyle = 'rgba(30, 41, 59, ' + (0.48 * (1 - sp)) + ')';
    ctx.beginPath();
    ctx.arc(Math.sin(t * 4.5 + seed * 3) * 4, -4 - sp * 18, 3.5 + sp * 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Intermittent crisp electric spark arc
    if (Math.sin(t * 21 + seed * 9.3) > 0.35) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(-1, -8);
      ctx.lineTo(3, -3);
      ctx.lineTo(8, -9);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(3, -3, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawExoHead(ctx, x, y, rot, t, s = 1, seed = 3.7) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.scale(s, s);
    const INK = '#0b1224';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Exposed neck hydraulic pistons
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#475569';
    ctx.fillRect(-6, -6, 4, 9);
    ctx.strokeRect(-6, -6, 4, 9);
    ctx.fillRect(2, -6, 4, 9);
    ctx.strokeRect(2, -6, 4, 9);

    // Bare metallic inner skull frame (no helmet armor)
    const skullGrad = ctx.createLinearGradient(-12, -26, 12, -4);
    skullGrad.addColorStop(0, '#64748b');
    skullGrad.addColorStop(0.5, '#334155');
    skullGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = skullGrad;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(-12, -19);
    ctx.lineTo(-6, -26);
    ctx.lineTo(7, -26);
    ctx.lineTo(13, -18);
    ctx.lineTo(11, -8);
    ctx.lineTo(6, -5);
    ctx.lineTo(-6, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner steel rib & bolt details
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-7, -22);
    ctx.lineTo(6, -22);
    ctx.stroke();

    // Hollow dark optic socket + bare sensor lens
    ctx.fillStyle = '#090f1d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-2, -20, 13, 8, 2.5);
    ctx.fill();
    ctx.stroke();

    // Faint flickering damaged sensor LED
    const blink = Math.sin(t * 16 + seed) > 0.1;
    ctx.fillStyle = blink ? '#ef4444' : '#450a0a';
    ctx.beginPath();
    ctx.arc(6.5, -16, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Exposed mechanical jaw strut
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-4, -10, 12, 5, 2);
    ctx.fill();
    ctx.stroke();

    // Side ear-servo bolt
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(-5, -15, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawExoSparks(ctx, 2, -16, t, seed, 0.9);
    ctx.restore();
  }

  function drawExoArm(ctx, x, y, rot, t, s = 1, seed = 1.9) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.scale(s, s);
    const INK = '#0b1224';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Bare shoulder ball-joint socket
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Upper-arm twin hydraulic steel rods
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(4, -4, 18, 8, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(7, -1.8, 12, 2.2);

    // Elbow servo hinge
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(23, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(23, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Bare skeletal forearm frame (angled slightly limp)
    ctx.save();
    ctx.translate(23, 0);
    ctx.rotate(0.28);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(3, -3.5, 16, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(5, -1.2, 11, 2);
    // Skeletal manipulator clamp
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(19, -4); ctx.lineTo(26, -6); ctx.lineTo(24, -1); ctx.lineTo(19, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(19, 4); ctx.lineTo(26, 6); ctx.lineTo(24, 1); ctx.lineTo(19, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawExoSparks(ctx, 14, -2, t, seed, 0.85);
    ctx.restore();
  }

  function drawExoLegs(ctx, x, y, strideSin, strideAmp, t, s = 1, seed = 2.3) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const INK = '#0b1224';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const swing = strideAmp ? strideSin * 0.28 * strideAmp : 0;
    const drawSingleExoLeg = (hipX, angle, isFront) => {
      ctx.save();
      ctx.translate(hipX, 0);
      ctx.rotate(angle);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;

      // Bare thigh piston strut
      ctx.fillStyle = isFront ? '#475569' : '#334155';
      ctx.beginPath();
      ctx.roundRect(-3.5, 0, 7, 17, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-1.2, 3, 2.2, 10);

      // Bare knee servo joint
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 17, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(0, 17, 2, 0, Math.PI * 2);
      ctx.fill();

      // Bare shin frame
      ctx.fillStyle = isFront ? '#334155' : '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-3, 20, 6, 15, 2);
      ctx.fill();
      ctx.stroke();

      // Bare mechanical foot frame
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-5, 34);
      ctx.lineTo(10, 34);
      ctx.lineTo(12, 39);
      ctx.lineTo(-6, 39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    drawSingleExoLeg(6, -swing + 0.08, false);
    drawSingleExoLeg(-6, swing - 0.08, true);

    // Bare pelvis cross-bar
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-10, -3, 20, 7, 3);
    ctx.fill();
    ctx.stroke();

    drawExoSparks(ctx, 0, 14, t, seed, 0.9);
    ctx.restore();
  }

  function drawDroid(ctx, cx, cy, scale, partsMap, opts = {}) {
    const optic = XPART_BY_ID[partsMap.optic];
    const lArm = XPART_BY_ID[partsMap.lArm];
    const rArm = XPART_BY_ID[partsMap.rArm];
    const legs = XPART_BY_ID[partsMap.legs];
    const mem = MEMORY_BY_ID[opts.memoryId || 'volt'] || { color: '#38bdf8' };
    const facing = opts.facing === -1 ? -1 : 1;
    const t = opts.time || 0;
    const phaseOff = opts.phaseOffset || 0;
    const broken = opts.broken || {};
    const anim = opts.attackAnim || null;
    const flinch = opts.flinch || 0;
    const isKO = !!opts.ko;

    // Resolve unified skeletal state machine:
    // 'idle' | 'charge' | 'aim' | 'fire' | 'melee' | 'cooldown' | 'hit' | 'ko'
    let state = opts.animState || null;
    if (!state) {
      if (isKO) state = 'ko';
      else if (flinch > 0.12) state = 'hit';
      else if (anim) {
        if (anim.phase === 'windup') state = 'aim';
        else if (anim.phase === 'strike') state = anim.type === 'melee' ? 'melee' : 'fire';
        else state = 'fire';
      } else if (opts.returning) state = 'cooldown';
      else if (opts.running) state = 'charge';
      else state = 'idle';
    }

    const coreColor = mem.color || '#38bdf8';
    const teamColor = opts.team === 'enemy' ? '#fb7185' : '#38bdf8';
    const activeSlot = opts.aimSlot || (anim && anim.slot) || 'rArm';

    // Multi-bone skeletal pose parameters
    const breath = Math.sin(t * 3.2 + phaseOff);
    const stridePhase = t * 18 + phaseOff;
    let bob = 0;
    let chestBreathY = 0;
    let chestScaleY = 1;
    let kneeSquash = 1;
    let bodyTilt = 0;
    let bodyOffsetX = 0;
    let lArmRot = 0;
    let rArmRot = 0;
    let lArmLiftY = 0;
    let rArmLiftY = 0;
    let headTilt = 0;
    let muzzleGlow = 0;
    let muzzleStar = 0;
    let meleeArc = 0;
    let opticFlare = 0;
    let supportRing = 0;
    let thrusterPower = 0.55;
    let strideAmp = 0;
    let aimCharge = 0;

    if (state === 'ko') {
      bob = 13;
      bodyTilt = 0.34;
      lArmRot = 0.65;
      rArmRot = 0.62;
      headTilt = 0.38;
      thrusterPower = 0;
    } else if (state === 'charge') {
      bob = -Math.abs(Math.sin(stridePhase)) * 6.2;
      bodyTilt = 0.22;
      kneeSquash = 0.94 + Math.abs(Math.sin(stridePhase)) * 0.08;
      strideAmp = 1.0;
      lArmRot = -0.34 + Math.sin(stridePhase) * 0.26;
      rArmRot = 0.14 - Math.sin(stridePhase) * 0.22;
      headTilt = -0.08;
      thrusterPower = 1.45;
    } else if (state === 'cooldown') {
      bob = -Math.abs(Math.sin(t * 14 + phaseOff)) * 6.5;
      bodyTilt = -0.15;
      kneeSquash = 0.95;
      strideAmp = -0.7;
      lArmRot = -0.25;
      rArmRot = 0.18;
      headTilt = 0.06;
      thrusterPower = 1.15;
    } else if (state === 'aim') {
      const ap = Math.min(1, opts.aimProgress !== undefined ? opts.aimProgress : (anim ? (anim.t || 0.7) : 0.85));
      const ease = 1 - Math.pow(1 - ap, 2);
      const aimA = opts.aimAngle !== undefined ? opts.aimAngle : -0.46;
      bodyOffsetX = -5 * ease;
      bodyTilt = -0.08 * ease;
      kneeSquash = 0.95;
      chestBreathY = -1.5 * ease;
      thrusterPower = 0.95;
      aimCharge = 0.45 + 0.55 * ease;
      if (activeSlot === 'optic') {
        headTilt = 0.14 * ease;
        opticFlare = 0.55 + 0.75 * ease;
        lArmRot = -0.32 * ease;
        rArmRot = 0.12 * ease;
      } else if (activeSlot === 'lArm') {
        lArmRot = aimA * ease - 0.18 * ease;
        lArmLiftY = -4.5 * ease;
        rArmRot = 0.22 * ease;
        muzzleGlow = 0.45 + 0.65 * ease;
      } else {
        rArmRot = aimA * ease - 0.16 * ease;
        rArmLiftY = -4.5 * ease;
        lArmRot = -0.38 * ease;
        muzzleGlow = 0.45 + 0.65 * ease;
      }
    } else if (state === 'fire') {
      const p = anim ? (anim.t || 0) : (opts.fireProgress || 0.4);
      const kick = Math.sin(Math.min(1, p * 1.35) * Math.PI);
      const aimA = opts.aimAngle !== undefined ? opts.aimAngle : -0.46;
      bodyOffsetX = -5 - 12 * kick;
      bodyTilt = -0.08 - 0.16 * kick;
      kneeSquash = 0.92;
      thrusterPower = 1.25;
      if (activeSlot === 'optic') {
        headTilt = 0.12 - 0.16 * kick;
        opticFlare = 1.55 * (1 - p * 0.35);
      } else if (activeSlot === 'lArm') {
        lArmRot = aimA - 0.18 - 0.38 * kick;
        lArmLiftY = -4.5 - 3 * kick;
        muzzleGlow = 1.45 * (1 - p * 0.45);
        muzzleStar = Math.max(0, 1 - p * 1.4);
      } else {
        rArmRot = aimA - 0.16 - 0.38 * kick;
        rArmLiftY = -4.5 - 3 * kick;
        muzzleGlow = 1.45 * (1 - p * 0.45);
        muzzleStar = Math.max(0, 1 - p * 1.4);
      }
    } else if (state === 'melee') {
      const p = anim ? (anim.t || 0) : (opts.fireProgress || 0.5);
      const swing = Math.min(1, p * 1.55);
      bodyOffsetX = -10 + 30 * swing;
      bodyTilt = -0.16 + 0.46 * swing;
      kneeSquash = 0.92;
      thrusterPower = 1.5;
      meleeArc = Math.sin(Math.min(1, p) * Math.PI);
      if (activeSlot === 'lArm') {
        lArmRot = -1.45 + 2.75 * swing;
        lArmLiftY = -5 * (1 - swing);
      } else {
        rArmRot = -1.48 + 2.80 * swing;
        rArmLiftY = -5 * (1 - swing);
      }
    } else {
      // Living Idle Combat Stance: breathing chest, flexing knees, active arm guard, scanning visor
      bob = breath * -2.2;
      chestBreathY = breath * -2.4;
      chestScaleY = 1 + breath * 0.026;
      kneeSquash = 1 - breath * 0.032;
      headTilt = Math.sin(t * 1.8 + phaseOff * 1.7) * 0.068;
      lArmRot = -0.22 + Math.sin(t * 3.2 + phaseOff + 0.9) * 0.075;
      rArmRot = -0.12 + Math.sin(t * 3.2 + phaseOff - 0.5) * 0.07;
      thrusterPower = 0.58 + 0.25 * Math.sin(t * 9 + phaseOff);
    }

    // Legacy support/overdrive anim overrides
    if (anim && anim.type === 'support') {
      const p = anim.t || 0;
      const lift = anim.phase === 'windup' ? p : anim.phase === 'strike' ? 1 : 1 - p;
      lArmRot = -0.88 * lift;
      rArmRot = -0.88 * lift;
      bob -= 4.5 * lift;
      supportRing = lift;
    } else if (anim && anim.type === 'overdrive') {
      const p = anim.t || 0;
      const lift = anim.phase === 'windup' ? p : anim.phase === 'strike' ? 1 : 1 - p;
      bodyOffsetX = anim.phase === 'strike' ? 14 : -8 * p;
      bodyTilt = anim.phase === 'strike' ? 0.16 : -0.15 * p;
      lArmRot = -1.05 * lift;
      rArmRot = -1.05 * lift;
      opticFlare = 1.35 * lift;
      muzzleGlow = 1.2 * lift;
      bob -= 6 * lift;
      thrusterPower = 1.65;
    }

    // Target hit flinch / knockback!
    if (flinch > 0) {
      bodyOffsetX -= 15 * flinch;
      bodyTilt -= 0.25 * flinch;
      bob -= 3 * flinch;
      headTilt -= 0.18 * flinch;
    }

    ctx.save();
    ctx.translate(cx, cy);

    // Ground Contact Shadow + Colored Under-Glow Ring (anchored on floor)
    ctx.save();
    ctx.scale(scale, scale);
    if (!isKO) {
      const ringPulse = 0.55 + 0.35 * Math.sin(t * 4.8 + phaseOff);
      const underGrad = ctx.createRadialGradient(bodyOffsetX * facing * 0.35, 50, 4, bodyOffsetX * facing * 0.35, 50, 44);
      underGrad.addColorStop(0, hexToRgba(teamColor, 0.34 * ringPulse));
      underGrad.addColorStop(0.65, hexToRgba(teamColor, 0.12 * ringPulse));
      underGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = underGrad;
      ctx.beginPath();
      ctx.ellipse(bodyOffsetX * facing * 0.35, 50, 44, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(7, 13, 28, 0.58)';
    ctx.beginPath();
    ctx.ellipse(bodyOffsetX * facing * 0.4, 50, 38, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.translate(bodyOffsetX * scale * facing, bob * scale);
    ctx.rotate(facing * bodyTilt);
    ctx.scale(scale * facing, scale);

    // Overdrive Aura
    if (opts.overdriveReady || (anim && anim.type === 'overdrive')) {
      const pulse = 0.58 + 0.42 * Math.sin(t * 7.5);
      const aura = ctx.createRadialGradient(0, -4, 10, 0, -4, 68);
      aura.addColorStop(0, hexToRgba(coreColor, 0.42 * pulse));
      aura.addColorStop(0.58, hexToRgba(coreColor, 0.18 * pulse));
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -4, 68, 0, Math.PI * 2);
      ctx.fill();
    }

    // Support Brass-and-Cyan Pulse Rings
    if (supportRing > 0.05) {
      ctx.save();
      ctx.strokeStyle = hexToRgba(coreColor, 0.82 * supportRing);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 12 - supportRing * 18, 36 + supportRing * 14, 13 + supportRing * 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(245, 158, 11, ' + (0.7 * supportRing) + ')';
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

    // Helper: draw cel-shaded anime muzzle blast star
    const drawMuzzleBlast = (mx, my, acc, glow, star) => {
      if (glow > 0.05) {
        const mg = ctx.createRadialGradient(mx, my, 1, mx, my, 22 * glow);
        mg.addColorStop(0, '#ffffff');
        mg.addColorStop(0.38, hexToRgba(acc, 0.96));
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, 22 * glow, 0, Math.PI * 2);
        ctx.fill();
      }
      if (star > 0.05) {
        ctx.save();
        ctx.translate(mx, my);
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#0c162b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const spikes = 8;
        for (let i = 0; i < spikes * 2; i++) {
          const ang = (i * Math.PI) / spikes;
          const r = (i % 2 === 0 ? 25 : 9) * star;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 7 * star, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    // Helper: draw weapon charge aura rings during aim
    const drawChargeAura = (mx, my, acc, amt) => {
      if (amt <= 0.05) return;
      ctx.save();
      ctx.translate(mx, my);
      const rPulse = 10 + Math.sin(t * 24) * 3.5;
      ctx.strokeStyle = hexToRgba(acc, 0.92 * amt);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, rPulse * amt, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rPulse * 0.52 * amt, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = t * 14 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (13 * amt), Math.sin(a) * (13 * amt), 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Helper: draw articulated mechanical leg piston + knee guard
    const drawArticulatedLegBone = (hipX, hipY, swingAngle, kneeBend, isFront, accentHex) => {
      ctx.save();
      ctx.translate(hipX, hipY);
      ctx.rotate(swingAngle);
      ctx.strokeStyle = '#0c162b';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.fillStyle = isFront ? '#334155' : '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-5, 0, 10, 19, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isFront ? '#94a3b8' : '#475569';
      ctx.fillRect(-2.5, 3, 2.5, 12);

      ctx.translate(0, 17);
      ctx.rotate(kneeBend);
      ctx.fillStyle = isFront ? '#475569' : '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-6, -3);
      ctx.lineTo(7, -1);
      ctx.lineTo(5, 7);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentHex;
      ctx.fillRect(-1, 0, 5, 2.2);

      ctx.fillStyle = isFront ? '#334155' : '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-4.5, 4, 9, 17, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isFront ? '#1e293b' : '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-6, 19);
      ctx.lineTo(10, 19);
      ctx.lineTo(12, 24);
      ctx.lineTo(-7, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    let localMuzzleX = 48;
    let localMuzzleY = -8;

    if (imgLArm && imgRArm && imgLegs && imgOptic && imgChassis) {
      const RIG = 0.54;
      const drawModularPart = (img, ax, ay, pxFrac, pyFrac, partScale, rot, isBroken, damageSeed, castShadow = true) => {
        const w = img.naturalWidth * RIG * partScale;
        const h = img.naturalHeight * RIG * partScale;
        ctx.save();
        ctx.translate(ax, ay);
        if (rot) ctx.rotate(rot);
        if (isBroken) {
          ctx.filter = 'brightness(0.36) saturate(0.22)';
          ctx.globalAlpha = 0.88;
        } else if (castShadow) {
          ctx.shadowColor = 'rgba(7, 16, 36, 0.58)';
          ctx.shadowBlur = 5;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 2.5;
        }
        ctx.drawImage(img, -w * pxFrac, -h * pyFrac, w, h);
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.filter = 'none';
        ctx.globalAlpha = 1;
        if (isBroken) {
          const sp = (t * 2.4 + damageSeed) % 1;
          ctx.fillStyle = 'rgba(20, 24, 32, ' + (0.58 * (1 - sp)) + ')';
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
      const pulse = 0.62 + 0.38 * Math.sin(t * 5.6 + phaseOff);
      const legAccent = (legs && legs.visual && legs.visual.accent) || coreColor;

      // 0. Animated Flickering Back Thruster Plasma Jets
      if (!legsBroken && !isKO && thrusterPower > 0.05) {
        ctx.save();
        const flicker = 0.8 + 0.25 * Math.sin(t * 32 + phaseOff * 3);
        const jetLen = (18 + 20 * thrusterPower) * flicker;
        const jetAngle = state === 'charge' ? 0.32 : state === 'cooldown' ? -0.25 : 0.42;
        [-14, -18].forEach((tx, idx) => {
          const ty = -8 + idx * 7 + chestBreathY;
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(jetAngle);
          const jg = ctx.createLinearGradient(0, 0, -jetLen, 0);
          jg.addColorStop(0, '#ffffff');
          jg.addColorStop(0.28, hexToRgba(coreColor, 0.92));
          jg.addColorStop(0.7, hexToRgba('#f97316', 0.55));
          jg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = jg;
          ctx.beginPath();
          ctx.moveTo(0, -4.5);
          ctx.lineTo(-jetLen, 0);
          ctx.lineTo(0, 4.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
        ctx.restore();
      }

      // 1. Back Arm (L-Arm) socketed into rear shoulder (or bare exoskeleton when broken!)
      const lArmAngle = lArmBroken ? 0.52 : (-0.14 + lArmRot);
      const lArmPivotX = 10;
      const lArmPivotY = -15 + chestBreathY + lArmLiftY;
      if (lArmBroken) {
        drawExoArm(ctx, lArmPivotX, lArmPivotY, lArmAngle, t, 0.96, 1.1);
      } else {
        drawModularPart(imgLArm, lArmPivotX, lArmPivotY, 0.22, 0.24, 0.92, lArmAngle, false, 1.1, false);
      }
      if (activeSlot === 'lArm' && !lArmBroken) {
        const acc = (lArm.visual && lArm.visual.accent) || coreColor;
        const mx = lArmPivotX + Math.cos(lArmAngle) * 54 - Math.sin(lArmAngle) * 14;
        const my = lArmPivotY + Math.sin(lArmAngle) * 54 + Math.cos(lArmAngle) * 14;
        localMuzzleX = mx;
        localMuzzleY = my;
        if (aimCharge > 0.05) drawChargeAura(mx, my, acc, aimCharge);
        if (muzzleGlow > 0.05 || muzzleStar > 0.05) drawMuzzleBlast(mx, my, acc, muzzleGlow, muzzleStar);
        if (meleeArc > 0.05) {
          ctx.save();
          ctx.translate(lArmPivotX, lArmPivotY);
          ctx.rotate(lArmAngle);
          ctx.strokeStyle = hexToRgba(acc, 0.94 * meleeArc);
          ctx.lineWidth = 9 * meleeArc;
          ctx.beginPath();
          ctx.arc(30, 12, 38, -1.0, 0.95);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.5 * meleeArc;
          ctx.beginPath();
          ctx.arc(30, 12, 36, -0.9, 0.85);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Articulated Two-Segment Mechanical Legs & Pelvis Hydraulics
      const strideSin = Math.sin(stridePhase);
      const backLegSwing = !legsBroken && strideAmp !== 0 ? -strideSin * 0.48 * strideAmp : 0.10;
      const frontLegSwing = !legsBroken && strideAmp !== 0 ? strideSin * 0.48 * strideAmp : -0.10;
      const backKnee = !legsBroken && strideAmp !== 0 ? Math.max(0.05, -Math.cos(stridePhase) * 0.42) : 0.16;
      const frontKnee = !legsBroken && strideAmp !== 0 ? Math.max(0.05, Math.cos(stridePhase) * 0.42) : 0.14;

      if (!legsBroken && lStyle !== 'treads' && lStyle !== 'hover') {
        ctx.save();
        ctx.scale(1, kneeSquash);
        drawArticulatedLegBone(6, 10, backLegSwing, backKnee, false, legAccent);
        ctx.restore();
      }

      // Armored Waist / Pelvis Hydraulic Core
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0c162b';
      ctx.lineWidth = 2.2;
      const waistGrad = ctx.createLinearGradient(-13, 2, 13, 17);
      waistGrad.addColorStop(0, '#64748b');
      waistGrad.addColorStop(0.5, '#1e293b');
      waistGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = waistGrad;
      ctx.beginPath();
      ctx.roundRect(-13, 2 + chestBreathY * 0.4, 26, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-8, 6 + chestBreathY * 0.4, 16, 2.8);
      ctx.fillStyle = hexToRgba(coreColor, 0.9 * pulse);
      ctx.fillRect(-5, 10.5 + chestBreathY * 0.4, 10, 2.8);

      // Rear Shoulder Ball-Joint
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(10, -14 + chestBreathY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(coreColor, 0.78 * pulse);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(10, -14 + chestBreathY, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Legs / Drive Armor Sprite + Hover Twin Exhausts
      ctx.save();
      ctx.scale(1, kneeSquash);
      const legStrideY = !legsBroken && strideAmp !== 0 ? strideSin * 3.2 : 0;
      const legTilt = !legsBroken && strideAmp !== 0 ? strideSin * 0.16 * Math.sign(strideAmp) : 0;
      if (lStyle === 'hover' && !legsBroken) {
        const hoverPulse = 0.72 + 0.28 * Math.sin(t * 11 + phaseOff);
        const hg = ctx.createRadialGradient(0, 45, 2, 0, 45, 28 * hoverPulse);
        hg.addColorStop(0, hexToRgba(legAccent, 0.72 * hoverPulse));
        hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.ellipse(0, 45, 26 * hoverPulse, 9 * hoverPulse, 0, 0, Math.PI * 2);
        ctx.fill();
        if (state === 'charge' || state === 'cooldown') {
          [-8, 8].forEach((jx) => {
            const pLen = 24 + 10 * Math.sin(t * 28 + jx);
            const pg = ctx.createLinearGradient(jx, 34, jx - pLen, 34);
            pg.addColorStop(0, '#ffffff');
            pg.addColorStop(0.35, hexToRgba(legAccent, 0.92));
            pg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.moveTo(jx, 30);
            ctx.lineTo(jx - pLen, 34);
            ctx.lineTo(jx, 38);
            ctx.closePath();
            ctx.fill();
          });
        }
      }
      if (legsBroken) {
        drawExoLegs(ctx, 0, 11, strideSin, strideAmp, t, 1.0, 2.3);
      } else if (lStyle === 'treads') {
        drawModularPart(imgLegs, 0, 11 + legStrideY * 0.35, 0.50, 0.14, 0.98, 0, false, 2.3);
      } else if (lStyle === 'hover') {
        drawModularPart(imgLegs, 0, 12 + Math.sin(t * 6 + phaseOff) * 1.8, 0.50, 0.16, 0.97, state === 'charge' ? 0.14 : 0, false, 2.3);
      } else {
        drawModularPart(imgLegs, 0, 9 + legStrideY, 0.50, 0.10, 0.97, legTilt, false, 2.3);
        drawArticulatedLegBone(-6, 12, frontLegSwing, frontKnee, true, legAccent);
      }
      ctx.restore();

      // 4. Articulated Gunmetal Neck Collar
      ctx.save();
      ctx.translate(0, chestBreathY);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0c162b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-8.5, -31, 17, 13, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-5, -28, 3, 6.5);
      ctx.fillRect(2, -28, 3, 6.5);
      ctx.restore();

      // 5. Bold Faceted Cel-Shaded Chassis Core + Glowing X-Core Reactor + Specular Band
      ctx.save();
      ctx.translate(0, chestBreathY);
      ctx.scale(1, chestScaleY);
      drawModularPart(imgChassis, 0, -5, 0.50, 0.50, 1.0, 0, false, 0);
      ctx.strokeStyle = '#0c162b';
      ctx.lineWidth = 1.8;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(2, -13); ctx.lineTo(8, -10); ctx.lineTo(8, -4);
      ctx.lineTo(2, -1); ctx.lineTo(-4, -4); ctx.lineTo(-4, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const cg = ctx.createRadialGradient(2, -7, 1, 2, -7, 15);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.32, hexToRgba(coreColor, 0.88 * pulse));
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(2, -7, 15, 0, Math.PI * 2);
      ctx.fill();
      const sheen = 0.34 + 0.20 * Math.sin(t * 2.8 + phaseOff);
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + sheen + ')';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-11, -16);
      ctx.lineTo(11, -20);
      ctx.stroke();
      ctx.restore();

      // 6. Optic / Head with subtle visor scan & optic flare (or bare skull exoskeleton!)
      const opticY = -28 + chestBreathY;
      if (opticBroken) {
        drawExoHead(ctx, 1, opticY + 2, headTilt + 0.16, t, 1.02, 3.7);
      } else {
        drawModularPart(imgOptic, 1, opticY, 0.50, 0.80, 0.90, headTilt, false, 3.7);
      }
      if (!opticBroken && !isKO) {
        const acc = (optic && optic.visual && optic.visual.accent) || coreColor;
        const visorG = ctx.createRadialGradient(10, opticY - 13, 1, 10, opticY - 13, 9 + 14 * opticFlare);
        visorG.addColorStop(0, '#ffffff');
        visorG.addColorStop(0.38, hexToRgba(acc, opticFlare > 0.05 ? 0.95 : 0.45 * pulse));
        visorG.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = visorG;
        ctx.beginPath();
        ctx.arc(10, opticY - 13, 9 + 14 * opticFlare, 0, Math.PI * 2);
        ctx.fill();
        if (activeSlot === 'optic') {
          localMuzzleX = 12;
          localMuzzleY = opticY - 13;
          if (aimCharge > 0.05) drawChargeAura(localMuzzleX, localMuzzleY, acc, aimCharge);
        }
      }

      // 7. Front Shoulder Pauldron Armor Cap + Front Arm (R-Arm) (or bare exoskeleton!)
      const rArmAngle = rArmBroken ? 0.58 : (0.04 + rArmRot);
      const rArmPivotX = -11;
      const rArmPivotY = -11 + chestBreathY + rArmLiftY;
      if (rArmBroken) {
        drawExoArm(ctx, rArmPivotX, rArmPivotY, rArmAngle, t, 1.02, 4.9);
      } else {
        ctx.save();
        ctx.translate(rArmPivotX, rArmPivotY);
        ctx.rotate(rArmAngle * 0.45);
        ctx.fillStyle = (rArm && rArm.visual && rArm.visual.primary) || '#334155';
        ctx.strokeStyle = '#0c162b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-10, -8);
        ctx.lineTo(7, -9);
        ctx.lineTo(9, 2);
        ctx.lineTo(-8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-6, -5, 10, 2.4);
        ctx.restore();
        drawModularPart(imgRArm, rArmPivotX, rArmPivotY, 0.20, 0.28, 0.98, rArmAngle, false, 4.9);
      }
      if (activeSlot === 'rArm' && !rArmBroken) {
        const acc = (rArm.visual && rArm.visual.accent) || coreColor;
        const mx = rArmPivotX + Math.cos(rArmAngle) * 58 - Math.sin(rArmAngle) * 10;
        const my = rArmPivotY + Math.sin(rArmAngle) * 58 + Math.cos(rArmAngle) * 10;
        localMuzzleX = mx;
        localMuzzleY = my;
        if (aimCharge > 0.05) drawChargeAura(mx, my, acc, aimCharge);
        if (muzzleGlow > 0.05 || muzzleStar > 0.05) drawMuzzleBlast(mx, my, acc, muzzleGlow, muzzleStar);
        if (meleeArc > 0.05) {
          ctx.save();
          ctx.translate(rArmPivotX, rArmPivotY);
          ctx.rotate(rArmAngle);
          ctx.strokeStyle = hexToRgba(acc, 0.95 * meleeArc);
          ctx.lineWidth = 9.5 * meleeArc;
          ctx.beginPath();
          ctx.arc(34, 10, 38, -0.95, 0.95);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.6 * meleeArc;
          ctx.beginPath();
          ctx.arc(34, 10, 36, -0.85, 0.85);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 8. Pulsing Red/Cyan Anime Laser Sightline from Weapon Muzzle to Target!
      if ((state === 'aim' || opts.showLaser) && opts.laserTarget && !isKO) {
        const tx = opts.laserTarget.dx;
        const ty = opts.laserTarget.dy;
        const laserColor = opts.team === 'enemy' ? '#fb7185' : '#38bdf8';
        const lPulse = 0.65 + 0.35 * Math.sin(t * 28);
        ctx.save();
        ctx.strokeStyle = hexToRgba(laserColor, 0.42 * lPulse);
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(localMuzzleX, localMuzzleY);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.strokeStyle = hexToRgba('#ef4444', 0.92 * lPulse);
        ctx.lineWidth = 2.4;
        ctx.setLineDash([10, 6]);
        ctx.lineDashOffset = -t * 90;
        ctx.beginPath();
        ctx.moveTo(localMuzzleX, localMuzzleY);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(localMuzzleX, localMuzzleY);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.translate(tx, ty);
        ctx.rotate(t * 4.5);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 14 + Math.sin(t * 18) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(20, 0);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      if (broken.lArm) drawExoArm(ctx, 10, -14, 0.52, t, 0.95, 1.1);
      else drawArmHD(ctx, lArm, -23, -12, false, -1, t, lArmRot, activeSlot === 'lArm' ? muzzleGlow : 0, activeSlot === 'lArm' ? meleeArc : 0, mem.color);
      if (broken.legs) drawExoLegs(ctx, 0, 12, Math.sin(stridePhase), strideAmp, t, 1.0, 2.3);
      else drawLegsHD(ctx, legs, false, t, state === 'charge' || state === 'cooldown');
      drawChassisHD(ctx, optic, mem, t);
      ctx.save();
      ctx.rotate(headTilt);
      if (broken.optic) drawExoHead(ctx, 1, -26, 0.14, t, 1.0, 3.7);
      else drawOpticHD(ctx, optic, false, t, opticFlare, mem.color);
      ctx.restore();
      if (broken.rArm) drawExoArm(ctx, -11, -10, 0.58, t, 1.0, 4.9);
      else drawArmHD(ctx, rArm, 22, -10, false, 1, t, rArmRot, activeSlot === 'rArm' ? muzzleGlow : 0, activeSlot === 'rArm' ? meleeArc : 0, mem.color);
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
          ctx.globalAlpha = (1 - prog) * 0.58;
          ctx.fillStyle = s % 2 === 0 ? '#334155' : '#64748b';
          ctx.beginPath();
          ctx.arc(zx + Math.sin(tm * 3 + s * 2) * 5, zy - prog * 26, 4 + prog * 6.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (Math.sin(tm * 18 + zi * 3.1) > 0.3) {
          ctx.globalAlpha = 0.94;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.2;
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
      ctx.globalAlpha = Math.min(0.84, opts.hitFlash);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(0, -4, 46, 52, 0, 0, Math.PI * 2);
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
      this.isoW = 64;
      this.isoH = 32;
      this.camX = 0;
      this.camY = 0;
      this.zoom = 1;
      this._hitboxes = [];
      this._lastMapId = null;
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

    tileToIso(tx, ty) {
      return {
        x: (tx - ty) * (this.isoW * 0.5),
        y: (tx + ty) * (this.isoH * 0.5)
      };
    }

    isoToTile(wx, wy) {
      const u = wx / (this.isoW * 0.5);
      const v = wy / (this.isoH * 0.5);
      return {
        tx: Math.round((u + v) * 0.5),
        ty: Math.round((v - u) * 0.5)
      };
    }

    screenToTile(sx, sy, map) {
      const z = this.zoom || 1;
      const wx = (sx - (this.viewW || 390) * 0.5) / z + this.camX;
      const wy = (sy - (this.viewH || 700) * 0.5) / z + this.camY;

      // Priority hitbox picking in reverse draw order (front-most first):
      // 1. NPCs, Doors/Badges, Terminals, Chests
      const priority = ['door', 'npc', 'terminal', 'chest'];
      for (const kind of priority) {
        for (let i = this._hitboxes.length - 1; i >= 0; i--) {
          const hb = this._hitboxes[i];
          if (hb.kind === kind && wx >= hb.x0 && wx <= hb.x1 && wy >= hb.y0 && wy <= hb.y1) {
            return { tx: hb.tx, ty: hb.ty };
          }
        }
      }

      // 2. Extruded 3D buildings (tapping roof/wall routes to building door)
      for (let i = this._hitboxes.length - 1; i >= 0; i--) {
        const hb = this._hitboxes[i];
        if (hb.kind === 'building' && wx >= hb.x0 && wx <= hb.x1 && wy >= hb.y0 && wy <= hb.y1) {
          return { tx: hb.tx, ty: hb.ty };
        }
      }

      // 3. Exact 2:1 isometric ground diamond inverse
      return this.isoToTile(wx, wy);
    }

    isoDiamondPath(ctx, cx, cy, w, h) {
      const hw = w * 0.5;
      const hh = h * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - hh);
      ctx.lineTo(cx + hw, cy);
      ctx.lineTo(cx, cy + hh);
      ctx.lineTo(cx - hw, cy);
      ctx.closePath();
    }

    drawIsoPrism(ctx, x0, y0, tw, th, height, colors, outline = '#162844', lineW = 1.8) {
      const N = this.tileToIso(x0 - 0.5, y0 - 0.5);
      const E = this.tileToIso(x0 + tw - 0.5, y0 - 0.5);
      const S = this.tileToIso(x0 + tw - 0.5, y0 + th - 0.5);
      const W = this.tileToIso(x0 - 0.5, y0 + th - 0.5);

      // Left / South-West face (W -> S)
      ctx.fillStyle = colors.left;
      ctx.beginPath();
      ctx.moveTo(W.x, W.y - height);
      ctx.lineTo(S.x, S.y - height);
      ctx.lineTo(S.x, S.y);
      ctx.lineTo(W.x, W.y);
      ctx.closePath();
      ctx.fill();
      if (outline) {
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // Right / South-East face (S -> E)
      ctx.fillStyle = colors.right;
      ctx.beginPath();
      ctx.moveTo(S.x, S.y - height);
      ctx.lineTo(E.x, E.y - height);
      ctx.lineTo(E.x, E.y);
      ctx.lineTo(S.x, S.y);
      ctx.closePath();
      ctx.fill();
      if (outline) {
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // Top face (N -> E -> S -> W lifted by height)
      ctx.fillStyle = colors.top;
      ctx.beginPath();
      ctx.moveTo(N.x, N.y - height);
      ctx.lineTo(E.x, E.y - height);
      ctx.lineTo(S.x, S.y - height);
      ctx.lineTo(W.x, W.y - height);
      ctx.closePath();
      ctx.fill();
      if (outline) {
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      return { N, E, S, W, height };
    }

    render(state, map, time) {
      if (!this.viewW || !this.viewH) this.resize();
      const ctx = this.ctx;
      const cols = map.w || map.width || map.grid[0].length;
      const rows = map.h || map.height || map.grid.length;
      const isIndoor = map.id !== 'neon_docks';
      this._hitboxes = [];

      // Crisp GBA isometric zoom tuned for iPhone 390x844 portrait & desktop
      if (this.viewW < 520) {
        this.zoom = isIndoor ? 0.84 : 0.88;
      } else if (this.viewW < 900) {
        this.zoom = isIndoor ? 0.98 : 0.96;
      } else {
        this.zoom = isIndoor ? 1.15 : 1.08;
      }

      const p = state.player;
      const pIso = this.tileToIso(p.px, p.py);
      const targetCamX = pIso.x;
      const targetCamY = pIso.y - (isIndoor ? 12 : 16);

      if (this._lastMapId !== map.id) {
        this.camX = targetCamX;
        this.camY = targetCamY;
        this._lastMapId = map.id;
      } else {
        this.camX += (targetCamX - this.camX) * 0.2;
        this.camY += (targetCamY - this.camY) * 0.2;
      }

      // Soft-clamp camera to isometric map bounds with comfortable sky padding
      const minIsoX = this.tileToIso(0, rows - 1).x - 80;
      const maxIsoX = this.tileToIso(cols - 1, 0).x + 80;
      const minIsoY = this.tileToIso(0, 0).y - 100;
      const maxIsoY = this.tileToIso(cols - 1, rows - 1).y + 90;
      const halfVW = (this.viewW * 0.5) / this.zoom;
      const halfVH = (this.viewH * 0.5) / this.zoom;
      if (maxIsoX - minIsoX > halfVW * 2) {
        this.camX = Math.max(minIsoX + halfVW * 0.75, Math.min(maxIsoX - halfVW * 0.75, this.camX));
      } else {
        this.camX = (minIsoX + maxIsoX) * 0.5;
      }
      if (maxIsoY - minIsoY > halfVH * 2) {
        this.camY = Math.max(minIsoY + halfVH * 0.7, Math.min(maxIsoY - halfVH * 0.7, this.camY));
      } else {
        this.camY = (minIsoY + maxIsoY) * 0.5;
      }

      // 1. Bright Sunlit GBA Sky / Studio Backdrop
      this.drawBackdrop(ctx, map.id, isIndoor, time);

      ctx.save();
      ctx.translate(this.viewW * 0.5, this.viewH * 0.5);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

      // 2. Hand-Drawn 2.5D Isometric Anime Map Artwork (with graceful procedural fallback)
      const isoKeyMap = {
        neon_docks: 'iso-town',
        garage: 'iso-workshop',
        exchange: 'iso-exchange',
        colosseum: 'iso-colosseum'
      };
      const isoArt = getAsset(isoKeyMap[map.id] || 'iso-town');
      const useHandDrawnIso = !!isoArt;

      if (useHandDrawnIso) {
        const leftX = this.tileToIso(0, rows - 1).x - this.isoW * 0.5;
        const rightX = this.tileToIso(cols - 1, 0).x + this.isoW * 0.5;
        const topY = this.tileToIso(0, 0).y - this.isoH * 0.5;
        const botY = this.tileToIso(cols - 1, rows - 1).y + this.isoH * 0.5;
        const diamondW = rightX - leftX;
        const diamondH = botY - topY;
        const padX = isIndoor ? diamondW * 0.08 : diamondW * 0.05;
        const padTop = isIndoor ? diamondH * 0.28 : diamondH * 0.14;
        const padBot = isIndoor ? diamondH * 0.06 : diamondH * 0.08;
        const drawX = leftX - padX;
        const drawY = topY - padTop;
        const drawW = diamondW + padX * 2;
        const drawH = diamondH + padTop + padBot;

        // Soft ambient drop shadow beneath floating isometric diorama
        ctx.save();
        ctx.shadowColor = 'rgba(11, 29, 58, 0.26)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        ctx.drawImage(isoArt, drawX, drawY, drawW, drawH);
        ctx.restore();
      } else {
        this.drawMapSlabEdge(ctx, cols, rows, isIndoor, map.id);
        const doorSet = new Set((map.doors || []).map(d => d.x + ',' + d.y));
        for (let sum = 0; sum <= cols + rows - 2; sum++) {
          for (let tx = 0; tx < cols; tx++) {
            const ty = sum - tx;
            if (ty < 0 || ty >= rows) continue;
            const ch = map.grid[ty][tx];
            this.drawIsoGroundTile(ctx, ch, tx, ty, time, isIndoor, map, doorSet.has(tx + ',' + ty));
          }
        }
        if (!isIndoor) {
          this.drawTownCrosswalksAndPier(ctx, map, time);
        } else {
          this.drawIndoorFloorDetails(ctx, map, time);
          this.drawIndoorBackWalls(ctx, map, cols, rows, time);
        }
      }

      // 5. Glowing Door / Portal Mats (on ground, under characters)
      (map.doors || []).forEach((d) => {
        this.drawIsoDoorMat(ctx, d, time);
      });

      // 6. Glowing Terminal Floor Rings
      (map.terminals || []).forEach((t) => {
        const tc = this.tileToIso(t.x, t.y);
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
        ctx.save();
        this.isoDiamondPath(ctx, tc.x, tc.y, this.isoW * (0.82 + pulse * 0.12), this.isoH * (0.82 + pulse * 0.12));
        ctx.fillStyle = `rgba(56, 189, 248, ${0.18 + pulse * 0.14})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(14, 165, 233, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });

      // 7. Tap-to-walk Glowing Isometric Diamond Destination Ring
      if (state.walkTarget) {
        const wt = this.tileToIso(state.walkTarget.x, state.walkTarget.y);
        const pulse = 0.5 + 0.5 * Math.sin(time * 9);
        ctx.save();
        this.isoDiamondPath(ctx, wt.x, wt.y, this.isoW * (0.62 + pulse * 0.24), this.isoH * (0.62 + pulse * 0.24));
        ctx.fillStyle = `rgba(56, 189, 248, ${0.18 + pulse * 0.16})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(14, 165, 233, ${0.7 + pulse * 0.3})`;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        this.isoDiamondPath(ctx, wt.x, wt.y, this.isoW * 0.34, this.isoH * 0.34);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // 8. Build Depth-Sorted 3D World Objects (Buildings, Trees, Workbenches, Terminals, Crates, NPCs, Kai)
      const drawList = [];

      // Outdoor Buildings & Trees (only when procedural fallback is active)
      if (!useHandDrawnIso && !isIndoor) {
        (map.buildings || []).forEach((b) => {
          drawList.push({
            kind: 'building',
            x0: b.x - 0.45,
            y0: b.y - 0.45,
            x1: b.x + b.w - 0.55,
            y1: b.y + b.h - 1.15,
            obj: b
          });
        });

        for (let ty = 0; ty < rows; ty++) {
          for (let tx = 0; tx < cols; tx++) {
            const ch = map.grid[ty][tx];
            if (ch === 'H' || ch === 'R') {
              drawList.push({
                kind: 'tree',
                x0: tx - 0.38,
                y0: ty - 0.38,
                x1: tx + 0.38,
                y1: ty + 0.38,
                obj: { tx, ty, variant: ch }
              });
            }
          }
        }
      } else if (!useHandDrawnIso) {
        // Group contiguous 'T' tiles into crisp 3D workbenches/counters
        const benchBlocks = this.extractFurnitureBlocks(map);
        benchBlocks.forEach((blk) => {
          drawList.push({
            kind: 'furniture',
            x0: blk.x - 0.45,
            y0: blk.y - 0.45,
            x1: blk.x + blk.w - 0.55,
            y1: blk.y + blk.h - 0.55,
            obj: blk
          });
        });
      }

      // Terminals (3D glowing street/lab kiosks)
      (map.terminals || []).forEach((t) => {
        drawList.push({
          kind: 'terminal',
          x0: t.x - 0.36,
          y0: t.y - 0.36,
          x1: t.x + 0.36,
          y1: t.y + 0.36,
          obj: t
        });
      });

      // Supply Caches
      const crates = (map.chests || []).map((c) => ({ ...c, opened: !!(state.openedChests && state.openedChests[c.id]) }));
      crates.forEach((c) => {
        drawList.push({
          kind: 'crate',
          x0: c.x - 0.34,
          y0: c.y - 0.34,
          x1: c.x + 0.34,
          y1: c.y + 0.34,
          obj: c
        });
      });

      // NPCs
      const npcs = map.npcs || [];
      npcs.forEach((n) => {
        drawList.push({
          kind: 'npc',
          x0: n.x - 0.32,
          y0: n.y - 0.32,
          x1: n.x + 0.32,
          y1: n.y + 0.32,
          obj: n
        });
      });

      // Player (Kai)
      drawList.push({
        kind: 'player',
        x0: p.px - 0.32,
        y0: p.py - 0.32,
        x1: p.px + 0.32,
        y1: p.py + 0.32,
        obj: p
      });

      // Topological isometric depth sort (handles multi-tile buildings + single-tile characters cleanly)
      const sorted = this.topoSortIso(drawList);
      const walkPhase = (Math.hypot(p.x - p.px, p.y - p.py) > 0.02) ? time * 14 : 0;

      for (const item of sorted) {
        if (item.kind === 'building') {
          this.drawIsoBuilding(ctx, item.obj, time);
        } else if (item.kind === 'tree') {
          this.drawIsoTree(ctx, item.obj.tx, item.obj.ty, item.obj.variant, time);
        } else if (item.kind === 'furniture') {
          this.drawIsoFurniture(ctx, item.obj, map.id, time);
        } else if (item.kind === 'terminal') {
          this.drawIsoTerminal(ctx, item.obj, time);
        } else if (item.kind === 'crate') {
          this.drawIsoCrate(ctx, item.obj, time);
        } else if (item.kind === 'npc') {
          const n = item.obj;
          const pos = this.tileToIso(n.x, n.y);
          const badge = n.role === 'opponent' ? 'VS' : n.role === 'exchange' ? 'SHOP' : n.role === 'mara' ? 'GARAGE' : '!';
          this.drawRPGCharacter(ctx, pos.x, pos.y, n.color || '#0284c7', n.name, badge, 'down', 0, false, n.portrait, time);
          this._hitboxes.push({ kind: 'npc', tx: n.x, ty: n.y, x0: pos.x - 26, y0: pos.y - 78, x1: pos.x + 26, y1: pos.y + 16 });
        } else if (item.kind === 'player') {
          this.drawRPGCharacter(ctx, pIso.x, pIso.y, '#0284c7', 'Kai', null, p.dir || 'down', walkPhase, true, 'kai', time);
        }
      }

      // 9. Floating Door Badges on top so ENTER ▲ / EXIT ▼ are always crystal clear & tappable
      (map.doors || []).forEach((d) => {
        this.drawIsoDoorBadge(ctx, d, time);
      });

      ctx.restore();
      this.renderMinimap(map, { px: p.px, py: p.py }, npcs, crates);
    }

    topoSortIso(items) {
      const n = items.length;
      const inDeg = new Int32Array(n);
      const edges = Array.from({ length: n }, () => []);
      const score = items.map(it => (it.x0 + it.x1) * 0.5 + (it.y0 + it.y1) * 0.5);

      for (let i = 0; i < n; i++) {
        const a = items[i];
        for (let j = i + 1; j < n; j++) {
          const b = items[j];
          // A is strictly behind B in iso if A.x1 <= B.x0 or A.y1 <= B.y0 (without opposite overlap)
          const aBehindB = (a.x1 <= b.x0 + 0.02 && a.y0 < b.y1 - 0.02) || (a.y1 <= b.y0 + 0.02 && a.x0 < b.x1 - 0.02);
          const bBehindA = (b.x1 <= a.x0 + 0.02 && b.y0 < a.y1 - 0.02) || (b.y1 <= a.y0 + 0.02 && b.x0 < a.x1 - 0.02);
          if (aBehindB && !bBehindA) {
            edges[i].push(j);
            inDeg[j]++;
          } else if (bBehindA && !aBehindB) {
            edges[j].push(i);
            inDeg[i]++;
          }
        }
      }

      const ready = [];
      for (let i = 0; i < n; i++) {
        if (inDeg[i] === 0) ready.push(i);
      }
      const out = [];
      while (ready.length > 0) {
        ready.sort((a, b) => score[a] - score[b]);
        const u = ready.shift();
        out.push(items[u]);
        for (const v of edges[u]) {
          inDeg[v]--;
          if (inDeg[v] === 0) ready.push(v);
        }
      }
      if (out.length < n) {
        const seen = new Set(out);
        const rest = items.filter(it => !seen.has(it)).sort((a, b) => ((a.x0 + a.x1 + a.y0 + a.y1) - (b.x0 + b.x1 + b.y0 + b.y1)));
        out.push(...rest);
      }
      return out;
    }

    drawBackdrop(ctx, mapId, isIndoor, time) {
      const g = ctx.createLinearGradient(0, 0, 0, this.viewH);
      if (!isIndoor) {
        g.addColorStop(0, '#52b8ff');
        g.addColorStop(0.52, '#9ce0ff');
        g.addColorStop(1, '#dcf4ff');
      } else if (mapId === 'garage') {
        g.addColorStop(0, '#b8dcf2');
        g.addColorStop(1, '#84b5d6');
      } else if (mapId === 'exchange') {
        g.addColorStop(0, '#cbece8');
        g.addColorStop(1, '#8dc8c7');
      } else {
        g.addColorStop(0, '#6ec8ff');
        g.addColorStop(1, '#c4ebff');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Soft sunlit GBA clouds outdoors or blueprint grid indoors
      ctx.save();
      if (!isIndoor || mapId === 'colosseum') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        for (let i = 0; i < 5; i++) {
          const cx = ((i * 190 + time * (8 + (i % 3) * 3)) % (this.viewW + 180)) - 90;
          const cy = 54 + (i % 3) * 72;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 56 + (i % 2) * 18, 16, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 26, cy - 8, 32, 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        const step = 36;
        for (let x = -this.viewH; x < this.viewW + this.viewH; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + this.viewH * 0.5, this.viewH);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    drawMapSlabEdge(ctx, cols, rows, isIndoor, mapId) {
      const E = this.tileToIso(cols - 0.5, -0.5);
      const S = this.tileToIso(cols - 0.5, rows - 0.5);
      const W = this.tileToIso(-0.5, rows - 0.5);
      const thick = isIndoor ? 18 : 22;

      // Left / SW slab skirt
      ctx.fillStyle = isIndoor ? '#476b8a' : '#0b5c8a';
      ctx.beginPath();
      ctx.moveTo(W.x, W.y);
      ctx.lineTo(S.x, S.y);
      ctx.lineTo(S.x, S.y + thick);
      ctx.lineTo(W.x, W.y + thick);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#162844';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Right / SE slab skirt
      ctx.fillStyle = isIndoor ? '#34526e' : '#08476e';
      ctx.beginPath();
      ctx.moveTo(S.x, S.y);
      ctx.lineTo(E.x, E.y);
      ctx.lineTo(E.x, E.y + thick);
      ctx.lineTo(S.x, S.y + thick);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    drawIsoGroundTile(ctx, ch, tx, ty, time, isIndoor, map, isDoor) {
      const c = this.tileToIso(tx, ty);
      const w = this.isoW;
      const h = this.isoH;
      const alt = (tx + ty) % 2 === 0;

      if (ch === 'W') {
        // Sparkling sunlit ocean harbor
        const wave = Math.sin(time * 2.8 + tx * 0.7 + ty * 0.9);
        this.isoDiamondPath(ctx, c.x, c.y + 4, w + 0.8, h + 0.8);
        ctx.fillStyle = wave > 0.2 ? '#29b6f6' : alt ? '#1ca3e3' : '#1696d6';
        ctx.fill();

        // Crisp white animated wave glint
        if (((tx * 7 + ty * 13) % 5) === 0 || wave > 0.75) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          const ox = Math.sin(time * 2 + tx) * 4;
          ctx.beginPath();
          ctx.moveTo(c.x - 8 + ox, c.y + 4);
          ctx.lineTo(c.x + 8 + ox, c.y + 4);
          ctx.stroke();
        }
        // Shoreline foam along y === 15
        if (ty === 15) {
          const nw = this.tileToIso(tx - 0.5, ty - 0.5);
          const ne = this.tileToIso(tx + 0.5, ty - 0.5);
          ctx.strokeStyle = 'rgba(235, 250, 255, 0.85)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(nw.x, nw.y + 3);
          ctx.lineTo(ne.x, ne.y + 3);
          ctx.stroke();
        }
        return;
      }

      this.isoDiamondPath(ctx, c.x, c.y, w + 0.6, h + 0.6);

      if (isIndoor) {
        if (ch === '#') {
          ctx.fillStyle = map.id === 'garage' ? '#94b2cc' : map.id === 'exchange' ? '#8abdb8' : '#7ea8d4';
          ctx.fill();
          ctx.strokeStyle = 'rgba(22, 40, 68, 0.28)';
          ctx.lineWidth = 1;
          ctx.stroke();
          return;
        }
        if (map.id === 'garage') {
          ctx.fillStyle = alt ? '#e9f2f8' : '#dce9f2';
        } else if (map.id === 'exchange') {
          ctx.fillStyle = alt ? '#f5f2e8' : '#e6f2ef';
        } else {
          // Sky Colosseum gleaming court
          const inCourt = tx >= 3 && tx <= 11 && ty >= 3 && ty <= 8;
          ctx.fillStyle = inCourt ? (alt ? '#e0f2fe' : '#bae6fd') : (alt ? '#f1f5f9' : '#e2e8f0');
        }
        ctx.fill();
        ctx.strokeStyle = 'rgba(30, 58, 95, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        return;
      }

      // Outdoor Aeria Coast tiles
      if (ch === 'P' || ch === 'D') {
        // Warm sunlit cream & cool light-slate GBA sidewalk pavers
        ctx.fillStyle = alt ? '#f2f5f9' : '#e5ecf4';
        ctx.fill();
        ctx.strokeStyle = '#bac9da';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Subtle paver joint line
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.beginPath();
        ctx.moveTo(c.x - w * 0.25, c.y - h * 0.25);
        ctx.lineTo(c.x + w * 0.25, c.y + h * 0.25);
        ctx.stroke();
      } else if (ch === 'S') {
        // Sunlit golden courtyard stone
        ctx.fillStyle = alt ? '#fae4a8' : '#f2d68d';
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 130, 50, 0.24)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (ch === 'B') {
        // Concrete foundation pad beneath building
        ctx.fillStyle = '#cbd5e1';
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        // Bright sunny GBA meadow grass (G, H, R)
        ctx.fillStyle = alt ? '#66cc5c' : '#58c14e';
        ctx.fill();
        ctx.strokeStyle = 'rgba(34, 110, 42, 0.14)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Crisp grass tufts & occasional tiny flowers on open grass
        if (ch === 'G' && ((tx * 11 + ty * 17) % 7 === 0)) {
          ctx.fillStyle = '#8be07e';
          ctx.fillRect(c.x - 4, c.y - 2, 3, 2);
          ctx.fillRect(c.x + 2, c.y + 1, 3, 2);
        }
        if (ch === 'G' && ((tx * 19 + ty * 23) % 13 === 0)) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(c.x + 5, c.y - 1, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawTownCrosswalksAndPier(ctx, map, time) {
      // Crisp painted white zebra crosswalks at main avenue intersections
      const crosswalkTiles = [
        [3, 5], [12, 5], [19, 5],
        [3, 11], [12, 11], [19, 11]
      ];
      ctx.save();
      ctx.fillStyle = '#ffffff';
      for (const [cx, cy] of crosswalkTiles) {
        const p = this.tileToIso(cx, cy);
        for (let s = -1; s <= 1; s++) {
          const ox = s * 7;
          const oy = s * 3.5;
          ctx.beginPath();
          ctx.moveTo(p.x - 10 + ox, p.y + 2 + oy);
          ctx.lineTo(p.x + 2 + ox, p.y - 4 + oy);
          ctx.lineTo(p.x + 6 + ox, p.y - 2 + oy);
          ctx.lineTo(p.x - 6 + ox, p.y + 4 + oy);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Crisp Harbor Pier Edge & White-Steel Railing along y = 14 (overlooking water at y = 15)
      const cols = map.w || 24;
      for (let tx = 0; tx < cols; tx++) {
        const left = this.tileToIso(tx - 0.5, 14.5);
        const right = this.tileToIso(tx + 0.5, 14.5);
        // Stone quay curb drop into water
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.moveTo(left.x, left.y);
        ctx.lineTo(right.x, right.y);
        ctx.lineTo(right.x, right.y + 6);
        ctx.lineTo(left.x, left.y + 6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Pier railing posts & cyan handrail on the sidewalk pier section (tx 3..20)
        if (tx >= 3 && tx <= 20) {
          ctx.strokeStyle = '#162844';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(left.x, left.y - 10);
          ctx.lineTo(right.x, right.y - 10);
          ctx.stroke();

          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(left.x, left.y - 10);
          ctx.lineTo(right.x, right.y - 10);
          ctx.stroke();

          if (tx % 2 === 1) {
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(left.x, left.y);
            ctx.lineTo(left.x, left.y - 11);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    drawIndoorFloorDetails(ctx, map, time) {
      ctx.save();
      if (map.id === 'garage') {
        // Central cyan-lit Repair Bay Pad around (6, 6)
        const c = this.tileToIso(6, 6);
        const pulse = 0.5 + 0.5 * Math.sin(time * 3);
        this.isoDiamondPath(ctx, c.x, c.y, this.isoW * 2.1, this.isoH * 2.1);
        ctx.fillStyle = `rgba(56, 189, 248, ${0.12 + pulse * 0.06})`;
        ctx.fill();
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.stroke();

        this.isoDiamondPath(ctx, c.x, c.y, this.isoW * 1.4, this.isoH * 1.4);
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (map.id === 'colosseum') {
        // Championship X-Arena Center Circle around (7, 5.5)
        const c = this.tileToIso(7, 5.5);
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 82, 41, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 64, 32, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Bold golden X in isometric perspective
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(c.x - 36, c.y - 18); ctx.lineTo(c.x + 36, c.y + 18);
        ctx.moveTo(c.x + 36, c.y - 18); ctx.lineTo(c.x - 36, c.y + 18);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawIndoorBackWalls(ctx, map, cols, rows, time) {
      // Crisp cutaway walls ONLY along back-left (x=0) and back-right (y=0) so front is 100% open!
      const wallH = 54;
      const topCol = map.id === 'garage' ? '#cbd5e1' : map.id === 'exchange' ? '#d1fae5' : '#dbeafe';
      const rightCol = map.id === 'garage' ? '#eef5fb' : map.id === 'exchange' ? '#f0fdf4' : '#eff6ff';
      const leftCol = map.id === 'garage' ? '#d5e4f0' : map.id === 'exchange' ? '#d5ede8' : '#dbeafe';

      // Back-right wall along y = 0 (x = 0..cols-1)
      this.drawIsoPrism(ctx, 0, 0, cols, 1, wallH, {
        top: topCol,
        left: rightCol,
        right: leftCol
      }, '#162844', 2);

      // Back-left wall along x = 0 (y = 1..rows-1)
      this.drawIsoPrism(ctx, 0, 1, 1, rows - 1, wallH, {
        top: topCol,
        left: leftCol,
        right: rightCol
      }, '#162844', 2);

      // Accent stripe + glowing windows/monitors along back-right wall (y=0.5)
      const wStart = this.tileToIso(1, 0.5);
      const wEnd = this.tileToIso(cols - 1.2, 0.5);
      ctx.strokeStyle = map.id === 'garage' ? '#0ea5e9' : map.id === 'exchange' ? '#14b8a6' : '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(wStart.x, wStart.y - 12);
      ctx.lineTo(wEnd.x, wEnd.y - 12);
      ctx.stroke();

      // Sunlit sky windows / holo screens on back-right wall
      for (let wx = 2; wx < cols - 2; wx += 3) {
        const p1 = this.tileToIso(wx, 0.5);
        const p2 = this.tileToIso(wx + 1.6, 0.5);
        ctx.fillStyle = map.id === 'garage' ? '#38bdf8' : '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y - wallH + 10);
        ctx.lineTo(p2.x, p2.y - wallH + 10);
        ctx.lineTo(p2.x, p2.y - 20);
        ctx.lineTo(p1.x, p1.y - 20);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Glass glint
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p1.x + 6, p1.y - wallH + 16);
        ctx.lineTo(p1.x + 16, p1.y - 26);
        ctx.stroke();
      }
    }

    extractFurnitureBlocks(map) {
      const rows = map.h || map.grid.length;
      const cols = map.w || map.grid[0].length;
      const vis = Array.from({ length: rows }, () => new Uint8Array(cols));
      const blocks = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (map.grid[y][x] === 'T' && !vis[y][x]) {
            let w = 1;
            while (x + w < cols && map.grid[y][x + w] === 'T' && !vis[y][x + w]) w++;
            let h = 1;
            let ok = true;
            while (y + h < rows && ok) {
              for (let k = 0; k < w; k++) {
                if (map.grid[y + h][x + k] !== 'T' || vis[y + h][x + k]) { ok = false; break; }
              }
              if (ok) h++;
            }
            for (let dy = 0; dy < h; dy++) {
              for (let dx = 0; dx < w; dx++) vis[y + dy][x + dx] = 1;
            }
            blocks.push({ x, y, w, h });
          }
        }
      }
      return blocks;
    }

    drawIsoFurniture(ctx, blk, mapId, time) {
      const isGarage = mapId === 'garage';
      const height = 22;
      const colors = isGarage
        ? { top: '#e2eef8', left: '#64748b', right: '#475569' }
        : { top: '#fef3c7', left: '#0d9488', right: '#0f766e' };

      const geom = this.drawIsoPrism(ctx, blk.x, blk.y, blk.w, blk.h, height, colors, '#162844', 1.8);
      const cx = (geom.N.x + geom.S.x) * 0.5;
      const cy = (geom.N.y + geom.S.y) * 0.5 - height;

      // Glowing cyan holographic schematic monitor / droid parts display on top of workbench
      const pulse = 0.55 + 0.45 * Math.sin(time * 3.4 + blk.x);
      ctx.save();
      this.isoDiamondPath(ctx, cx, cy, Math.min(blk.w, blk.h) * 26, Math.min(blk.w, blk.h) * 13);
      ctx.fillStyle = isGarage ? '#0ea5e9' : '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#162844';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Floating holo-schematic projection above garage workbenches
      if (isGarage) {
        ctx.fillStyle = `rgba(56, 189, 248, ${0.28 + pulse * 0.2})`;
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.65 + pulse * 0.3})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(cx - 14, cy - 22, 28, 16, 4);
        ctx.fill();
        ctx.stroke();
        // Tiny schematic lines
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(cx - 9, cy - 17, 12, 2);
        ctx.fillRect(cx - 9, cy - 12, 18, 2);
      }
      ctx.restore();
    }

    drawIsoBuilding(ctx, b, time) {
      const label = (b.label || '').toUpperCase();
      const isWorkshop = label.includes('WORKSHOP');
      const isShop = label.includes('PARTS');
      const isStadium = label.includes('STADIUM');
      const isCafe = label.includes('CAFE');

      // Extrude building body slightly behind the front door row so doorway recesses cleanly
      const height = isStadium ? 78 : (isWorkshop || isShop) ? 62 : 46;
      const palette = isWorkshop
        ? { top: '#fb923c', left: '#fff7ed', right: '#e2e8f0', trim: '#0284c7', roofEdge: '#ea580c', signBg: '#0c2348' }
        : isShop
        ? { top: '#2dd4bf', left: '#f0fdfa', right: '#cbd5e1', trim: '#0d9488', roofEdge: '#0f766e', signBg: '#0f4c5c' }
        : isStadium
        ? { top: '#f8fafc', left: '#e0f2fe', right: '#bfdbfe', trim: '#f59e0b', roofEdge: '#0284c7', signBg: '#7f1d1d' }
        : isCafe
        ? { top: '#f87171', left: '#fffbeb', right: '#e7e5e4', trim: '#dc2626', roofEdge: '#b91c1c', signBg: '#7c2d12' }
        : { top: '#60a5fa', left: '#e2e8f0', right: '#cbd5e1', trim: '#f59e0b', roofEdge: '#2563eb', signBg: '#1e3a5f' };

      // Ground contact shadow
      const shW = this.tileToIso(b.x - 0.5, b.y + b.h - 0.5);
      const shS = this.tileToIso(b.x + b.w - 0.5, b.y + b.h - 0.5);
      const shE = this.tileToIso(b.x + b.w - 0.5, b.y - 0.5);
      ctx.save();
      ctx.fillStyle = 'rgba(15, 28, 56, 0.22)';
      ctx.beginPath();
      ctx.moveTo(shW.x - 8, shW.y + 6);
      ctx.lineTo(shS.x, shS.y + 12);
      ctx.lineTo(shE.x + 10, shE.y + 6);
      ctx.lineTo(shS.x, shS.y - 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Main 3D cel-shaded isometric body
      const bodyH = b.h > 2 ? b.h - 0.35 : b.h;
      const geom = this.drawIsoPrism(ctx, b.x, b.y, b.w, bodyH, height, {
        top: palette.top,
        left: palette.left,
        right: palette.right
      }, '#162844', 2.2);

      // Crisp GBA Roof Parapet / Trim Band
      const roofRim = 9;
      ctx.fillStyle = palette.roofEdge;
      // SW rim
      ctx.beginPath();
      ctx.moveTo(geom.W.x, geom.W.y - height);
      ctx.lineTo(geom.S.x, geom.S.y - height);
      ctx.lineTo(geom.S.x, geom.S.y - height + roofRim);
      ctx.lineTo(geom.W.x, geom.W.y - height + roofRim);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#162844';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // SE rim
      ctx.fillStyle = palette.trim;
      ctx.beginPath();
      ctx.moveTo(geom.S.x, geom.S.y - height);
      ctx.lineTo(geom.E.x, geom.E.y - height);
      ctx.lineTo(geom.E.x, geom.E.y - height + roofRim);
      ctx.lineTo(geom.S.x, geom.S.y - height + roofRim);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Angled sunlit GBA Windows on SW front wall (W -> S)
      const winCount = Math.max(2, b.w - 1);
      for (let i = 0; i < winCount; i++) {
        const t1 = (i + 0.22) / winCount;
        const t2 = (i + 0.78) / winCount;
        const wx1 = geom.W.x + (geom.S.x - geom.W.x) * t1;
        const wy1 = geom.W.y + (geom.S.y - geom.W.y) * t1;
        const wx2 = geom.W.x + (geom.S.x - geom.W.x) * t2;
        const wy2 = geom.W.y + (geom.S.y - geom.W.y) * t2;

        // Skip lower window where the doorway sits
        const winTop = height - 16;
        const winBot = height - 34;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(wx1, wy1 - winTop);
        ctx.lineTo(wx2, wy2 - winTop);
        ctx.lineTo(wx2, wy2 - winBot);
        ctx.lineTo(wx1, wy1 - winBot);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Diagonal white reflection
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(wx1 + 4, wy1 - winTop + 4);
        ctx.lineTo(wx1 + 10, wy1 - winBot - 3);
        ctx.stroke();
      }

      // Glowing Recessed Doorway on SW front wall at b.doorX
      if (b.doorX !== undefined) {
        const dt = (b.doorX - b.x + 0.5) / b.w;
        const d1 = Math.max(0.08, dt - 0.14);
        const d2 = Math.min(0.92, dt + 0.14);
        const dx1 = geom.W.x + (geom.S.x - geom.W.x) * d1;
        const dy1 = geom.W.y + (geom.S.y - geom.W.y) * d1;
        const dx2 = geom.W.x + (geom.S.x - geom.W.x) * d2;
        const dy2 = geom.W.y + (geom.S.y - geom.W.y) * d2;
        const doorH = 26;
        const pulse = 0.55 + 0.45 * Math.sin(time * 4.5);

        ctx.fillStyle = `rgba(56, 189, 248, ${0.75 + pulse * 0.25})`;
        ctx.beginPath();
        ctx.moveTo(dx1, dy1 - doorH);
        ctx.lineTo(dx2, dy2 - doorH);
        ctx.lineTo(dx2, dy2);
        ctx.lineTo(dx1, dy1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crisp awning over doorway
        ctx.fillStyle = palette.trim;
        ctx.beginPath();
        ctx.moveTo(dx1 - 4, dy1 - doorH - 2);
        ctx.lineTo(dx2 + 4, dy2 - doorH - 2);
        ctx.lineTo(dx2 + 8, dy2 - doorH + 5);
        ctx.lineTo(dx1, dy1 - doorH + 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Roof Features: Antenna (Workshop), Holo-Sign (Shop), Dome & Sky-Tower Spire (Stadium)
      const roofCx = (geom.N.x + geom.S.x) * 0.5;
      const roofCy = (geom.N.y + geom.S.y) * 0.5 - height;

      if (isWorkshop) {
        // Rooftop antenna + solar panel
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(roofCx + 24, roofCy - 2);
        ctx.lineTo(roofCx + 24, roofCy - 28);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(roofCx + 24, roofCy - 30, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (isStadium) {
        // Gleaming white & gold dome + Sky-Tower spire + X-emblem
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.ellipse(roofCx, roofCy - 4, 48, 22, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Golden Spire
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(roofCx, roofCy - 26);
        ctx.lineTo(roofCx, roofCy - 52);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(roofCx, roofCy - 54, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Bold GBA Roof Signage Pill
      const signText = isWorkshop ? "MARA'S WORKSHOP" : b.label;
      ctx.save();
      ctx.font = '900 10px system-ui';
      const sw = Math.ceil(ctx.measureText(signText).width) + 18;
      const sx = roofCx;
      const sy = roofCy - (isStadium ? 22 : 12);
      ctx.fillStyle = palette.signBg;
      ctx.beginPath();
      ctx.roundRect(sx - sw * 0.5, sy - 10, sw, 20, 10);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(signText, sx, sy + 0.5);
      ctx.restore();

      // Register building hitbox so tapping any roof/wall routes straight to its door!
      const minX = Math.min(geom.N.x, geom.W.x, geom.S.x, geom.E.x);
      const maxX = Math.max(geom.N.x, geom.W.x, geom.S.x, geom.E.x);
      const minY = geom.N.y - height - 18;
      const maxY = geom.S.y;
      this._hitboxes.push({
        kind: 'building',
        tx: b.doorX !== undefined ? b.doorX : Math.floor(b.x + b.w * 0.5),
        ty: b.y + b.h - 1,
        x0: minX,
        y0: minY,
        x1: maxX,
        y1: maxY
      });
    }

    drawIsoTree(ctx, tx, ty, variant, time) {
      const c = this.tileToIso(tx, ty);
      const sway = Math.sin(time * 2.1 + tx * 0.9 + ty * 0.6) * 1.4;
      ctx.save();
      ctx.translate(c.x, c.y);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(15, 42, 28, 0.24)';
      ctx.beginPath();
      ctx.ellipse(2, 3, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      if (variant === 'H') {
        // Manicured cel-shaded park hedge / shrub
        ctx.fillStyle = '#228b3c';
        ctx.beginPath();
        ctx.ellipse(0, -6, 20, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.ellipse(-4, -11, 13, 8, -0.15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Crisp cel-shaded GBA coastal tree
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.roundRect(-4.5, -14, 9, 17, 3);
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Layered foliage crown
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.arc(sway, -24, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#162844';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(-5 + sway, -28, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#bbf7d0';
        ctx.beginPath();
        ctx.arc(-8 + sway, -31, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawIsoTerminal(ctx, t, time) {
      const c = this.tileToIso(t.x, t.y);
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
      ctx.save();
      ctx.translate(c.x, c.y);

      // Shadow
      ctx.fillStyle = 'rgba(15, 28, 56, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sleek white & navy Battle/Info Terminal pedestal
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(-12, -32, 24, 34, 5);
      ctx.fill();
      ctx.strokeStyle = '#162844';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing cyan screen
      ctx.fillStyle = `rgba(14, 165, 233, ${0.8 + pulse * 0.2})`;
      ctx.fillRect(-8, -27, 16, 14);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-6, -24, 11, 2.5);
      ctx.fillRect(-6, -19, 8, 2.5);

      // Floating holographic label pill
      const shortLabel = (t.action === 'openGarage') ? 'GARAGE' : 'INFO';
      ctx.font = '900 9px system-ui';
      const lw = Math.ceil(ctx.measureText(shortLabel).width) + 12;
      const ly = -44 + Math.sin(time * 4) * 2.5;
      ctx.fillStyle = 'rgba(12, 35, 72, 0.94)';
      ctx.beginPath();
      ctx.roundRect(-lw * 0.5, ly - 8, lw, 16, 8);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shortLabel, 0, ly + 0.5);
      ctx.restore();

      this._hitboxes.push({ kind: 'terminal', tx: t.x, ty: t.y, x0: c.x - 24, y0: c.y - 54, x1: c.x + 24, y1: c.y + 12 });
    }

    drawIsoCrate(ctx, crate, time) {
      const c = this.tileToIso(crate.x, crate.y);
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.5);
      const colors = crate.opened
        ? { top: '#94a3b8', left: '#64748b', right: '#475569' }
        : { top: '#fde047', left: '#f59e0b', right: '#d97706' };

      this.drawIsoPrism(ctx, crate.x + 0.12, crate.y + 0.12, 0.72, 0.72, 16, colors, '#162844', 1.8);
      if (!crate.opened) {
        ctx.save();
        ctx.fillStyle = `rgba(56, 189, 248, ${0.75 + pulse * 0.25})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 16, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      this._hitboxes.push({ kind: 'chest', tx: crate.x, ty: crate.y, x0: c.x - 22, y0: c.y - 30, x1: c.x + 22, y1: c.y + 12 });
    }

    drawIsoDoorMat(ctx, d, time) {
      const c = this.tileToIso(d.x, d.y);
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.8);
      const isExit = (d.label || '').toLowerCase().includes('exit');

      ctx.save();
      this.isoDiamondPath(ctx, c.x, c.y, this.isoW * 0.88, this.isoH * 0.88);
      ctx.fillStyle = isExit
        ? `rgba(250, 204, 21, ${0.36 + pulse * 0.24})`
        : `rgba(56, 189, 248, ${0.36 + pulse * 0.24})`;
      ctx.fill();
      ctx.strokeStyle = isExit ? '#facc15' : '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Inner pulsing diamond
      this.isoDiamondPath(ctx, c.x, c.y, this.isoW * (0.48 + pulse * 0.14), this.isoH * (0.48 + pulse * 0.14));
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    drawIsoDoorBadge(ctx, d, time) {
      const c = this.tileToIso(d.x, d.y);
      const isExit = (d.label || '').toLowerCase().includes('exit');
      const bob = Math.sin(time * 5.2) * 3;
      const badgeText = isExit ? 'EXIT ▼' : 'ENTER ▲';

      ctx.save();
      ctx.font = '900 10px system-ui';
      const bw = Math.ceil(ctx.measureText(badgeText).width) + 14;
      const bx = c.x;
      const by = c.y + (isExit ? 22 : -22) + bob;

      ctx.fillStyle = isExit ? 'rgba(146, 64, 14, 0.96)' : 'rgba(12, 35, 72, 0.96)';
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - 10, bw, 20, 10);
      ctx.fill();
      ctx.strokeStyle = isExit ? '#fde047' : '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx, by + 0.5);
      ctx.restore();

      // Generous hitbox covering both the glowing mat AND the bouncing badge!
      this._hitboxes.push({
        kind: 'door',
        tx: d.x,
        ty: d.y,
        x0: Math.min(c.x - 34, bx - bw * 0.5 - 6),
        y0: Math.min(c.y - 20, by - 14),
        x1: Math.max(c.x + 34, bx + bw * 0.5 + 6),
        y1: Math.max(c.y + 20, by + 14)
      });
    }

    drawRPGCharacter(ctx, x, y, jacketColor, name, roleBadge, dir, walkPhase, isPlayer, portraitId, time) {
      const spriteKey = isPlayer
        ? 'char-kai'
        : ('char-' + (portraitId === 'labtech' ? 'drlin' : (portraitId || 'clerk')));
      const sprite = getAsset(spriteKey) || getAsset('char-kai');
      const moving = walkPhase > 0.01;
      const bob = moving ? Math.abs(Math.sin(walkPhase)) * -5.2 : Math.sin((time || 0) * 3.2 + x * 0.05) * 1.4;
      const tilt = moving ? Math.sin(walkPhase) * 0.07 : 0;
      const flipX = dir === 'left' ? -1 : 1;

      ctx.save();
      ctx.translate(x, y);

      // Isometric ground contact shadow
      ctx.fillStyle = 'rgba(15, 28, 56, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 17, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp anime character sprite anchored to tile center feet
      ctx.save();
      ctx.translate(0, bob);
      ctx.rotate(tilt);
      ctx.scale(flipX, 1);
      if (sprite) {
        const targetH = isPlayer ? 68 : 64;
        const aspect = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
        const drawW = targetH * aspect;
        ctx.drawImage(sprite, -drawW * 0.5, 8 - targetH, drawW, targetH);
      } else {
        ctx.fillStyle = jacketColor || '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -16, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Floating GBA speech/action bubble above interactive NPCs (!, VS, SHOP, GARAGE)
      if (!isPlayer && roleBadge) {
        const bbBob = Math.sin((time || 0) * 4.8 + x * 0.1) * 2.5;
        const isVS = roleBadge === 'VS';
        ctx.font = '900 9.5px system-ui';
        const bw = Math.max(22, Math.ceil(ctx.measureText(roleBadge).width) + 12);
        const by = -84 + bbBob;
        ctx.fillStyle = isVS ? '#dc2626' : '#0284c7';
        ctx.beginPath();
        ctx.roundRect(-bw * 0.5, by - 9, bw, 18, 9);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Tiny speech pointer
        ctx.fillStyle = isVS ? '#dc2626' : '#0284c7';
        ctx.beginPath();
        ctx.moveTo(-4, by + 8);
        ctx.lineTo(4, by + 8);
        ctx.lineTo(0, by + 13);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(roleBadge, 0, by + 0.5);
      }

      // Clean Name Pill
      if (name) {
        ctx.font = '800 9.5px system-ui';
        const tw = Math.ceil(ctx.measureText(name).width) + 14;
        const py = isPlayer ? -72 : -66;
        ctx.fillStyle = isPlayer ? 'rgba(14, 116, 144, 0.94)' : 'rgba(15, 28, 56, 0.92)';
        ctx.beginPath();
        ctx.roundRect(-tw * 0.5, py - 8.5, tw, 17, 8.5);
        ctx.fill();
        ctx.strokeStyle = isPlayer ? '#38bdf8' : '#fbbf24';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, 0, py + 0.5);
      }
      ctx.restore();
    }

    renderMinimap(map, player, npcs, crates) {
      if (!this.mmCtx || !this.minimapCanvas) return;
      const ctx = this.mmCtx;
      const w = this.minimapCanvas.width;
      const h = this.minimapCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const cols = map.w || map.width || map.grid[0].length;
      const rows = map.h || map.height || map.grid.length;
      const sx = w / cols;
      const sy = h / rows;

      // Crisp live tile-grid minimap
      ctx.fillStyle = '#0f2544';
      ctx.fillRect(0, 0, w, h);

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const ch = map.grid[y][x];
          if (ch === 'W') ctx.fillStyle = '#1ca3e3';
          else if (ch === 'P' || ch === 'F') ctx.fillStyle = '#cbd5e1';
          else if (ch === 'S') ctx.fillStyle = '#f2d68d';
          else if (ch === 'B' || ch === 'T') ctx.fillStyle = '#f59e0b';
          else if (ch === 'D' || ch === 'E') ctx.fillStyle = '#38bdf8';
          else if (ch === '#') ctx.fillStyle = '#334155';
          else ctx.fillStyle = '#4ade80';
          ctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
        }
      }

      // Unopened treasure caches
      crates.filter((c) => !c.opened).forEach((c) => {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc((c.x + 0.5) * sx, (c.y + 0.5) * sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // NPCs
      npcs.forEach((n) => {
        ctx.fillStyle = n.opponentId ? '#fb7185' : '#38bdf8';
        ctx.beginPath();
        ctx.arc((n.x + 0.5) * sx, (n.y + 0.5) * sy, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Player glowing cyan marker
      const px = (player.px + 0.5) * sx;
      const py = (player.py + 0.5) * sy;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }


  // =========================================================================
  // COMPACT GBA MINI-DROID RENDERER (Overview Run Field — High Readability)
  // Crisp cel-shaded chibi-mecha proportions with bold dark ink outlines,
  // recognizable part silhouettes, bouncy stride, and team trim.
  // =========================================================================
  function drawMiniDroid(ctx, cx, cy, scale, partsMap, opts = {}) {
    const optic = XPART_BY_ID[partsMap && partsMap.optic] || null;
    const lArm = XPART_BY_ID[partsMap && partsMap.lArm] || null;
    const rArm = XPART_BY_ID[partsMap && partsMap.rArm] || null;
    const legs = XPART_BY_ID[partsMap && partsMap.legs] || null;
    const mem = MEMORY_BY_ID[opts.memoryId || 'volt'] || { color: '#38bdf8' };

    const facing = opts.facing === -1 ? -1 : 1;
    const t = opts.time || 0;
    const phase = opts.phaseOffset || 0;
    const running = !!opts.running;
    const returning = !!opts.returning;
    const ko = !!opts.ko;
    const flinch = opts.flinch || 0;
    const hitFlash = opts.hitFlash || 0;
    const broken = opts.broken || {};
    const teamColor = opts.team === 'enemy' ? '#fb7185' : '#38bdf8';

    // Bouncy GBA chibi kinematics
    const speed = running ? 19 : returning ? 15 : 4.2;
    const stride = (running || returning) ? Math.sin(t * speed + phase) : 0;
    const bounce = ko ? 12 : (running ? Math.abs(Math.sin(t * speed + phase)) * -6.5 : returning ? Math.abs(Math.sin(t * speed + phase)) * -4.2 : Math.sin(t * 4.2 + phase) * 1.8);
    const lean = ko ? -0.35 : (running ? 0.17 : returning ? -0.11 : flinch > 0.1 ? -0.22 * flinch : 0);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Crisp oval ground shadow
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 27, ko ? 24 : 21, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.scale(facing, 1);
    ctx.translate(flinch > 0.05 ? -flinch * 7 : 0, bounce);
    ctx.rotate(lean);

    // Check if modular HD .webp part sprites are loaded so every droid clearly shows its equipped parts!
    const scrapCount = [optic, lArm, rArm, legs].filter(p => p && (p.rarity === 'Scrap' || (p.visual && p.visual.salvage))).length;
    const chassisKey = scrapCount >= 2 ? 'chassis_scrap' : 'chassis_pro';
    const imgLArm = lArm ? getPartAsset(lArm.id) : null;
    const imgRArm = rArm ? getPartAsset(rArm.id) : null;
    const imgLegs = legs ? getPartAsset(legs.id) : null;
    const imgOptic = optic ? getPartAsset(optic.id) : null;
    const imgChassis = getPartAsset(chassisKey);

    if (imgLArm && imgRArm && imgLegs && imgOptic && imgChassis) {
      // Chunky GBA Chibi-Mecha rig using actual equipped modular part sprites!
      const RIG = 0.29;
      const drawChibiSprite = (img, ax, ay, pxFrac, pyFrac, partScale, rot) => {
        const w = img.naturalWidth * RIG * partScale;
        const h = img.naturalHeight * RIG * partScale;
        ctx.save();
        ctx.translate(ax, ay);
        if (rot) ctx.rotate(rot);
        ctx.shadowColor = 'rgba(11, 18, 36, 0.55)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1.5;
        ctx.drawImage(img, -w * pxFrac, -h * pyFrac, w, h);
        ctx.restore();
      };

      const lStyle = (legs && legs.visual && legs.visual.style) || 'bipedal';

      // 1. Back Arm (L-Arm) — equipped sprite or bare metallic exoskeleton
      if (broken.lArm) {
        drawExoArm(ctx, 6, -8, 0.52, t, 0.52, 1.1);
      } else {
        drawChibiSprite(imgLArm, 6, -8, 0.22, 0.24, 0.96, -0.14 - stride * 0.42);
      }

      // 2. Legs / Drive — equipped sprite or bare metallic exoskeleton
      if (broken.legs) {
        drawExoLegs(ctx, 0, 5, stride, running || returning ? 1 : 0, t, 0.56, 2.3);
      } else if (lStyle === 'treads') {
        drawChibiSprite(imgLegs, 0, 5, 0.50, 0.14, 1.02, 0);
      } else if (lStyle === 'hover') {
        drawChibiSprite(imgLegs, 0, 5 + Math.sin(t * 7 + phase) * 1.4, 0.50, 0.16, 0.98, running ? 0.14 : 0);
      } else {
        drawChibiSprite(imgLegs, 0, 4 + Math.abs(stride) * 1.5, 0.50, 0.10, 0.98, stride * 0.22);
      }

      // 3. Compact Chibi Chassis Core
      drawChibiSprite(imgChassis, 0, -3, 0.50, 0.50, 0.88, 0);

      // Team trim core dot on chest
      ctx.fillStyle = teamColor;
      ctx.strokeStyle = '#0b1224';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(1.5, -4, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4. Oversized Chibi Head / Optic — equipped sprite or bare skull exoskeleton
      if (broken.optic) {
        drawExoHead(ctx, 1, -14, 0.16, t, 0.62, 3.7);
      } else {
        drawChibiSprite(imgOptic, 1, -14, 0.50, 0.80, 1.12, Math.sin(t * 3 + phase) * 0.04);
      }

      // 5. Front Arm (R-Arm) — equipped sprite or bare metallic exoskeleton
      if (broken.rArm) {
        drawExoArm(ctx, -6, -6, 0.58, t, 0.56, 4.9);
      } else {
        drawChibiSprite(imgRArm, -6, -6, 0.20, 0.28, 1.02, 0.06 + stride * 0.44);
      }
    } else {
      // Crisp procedural GBA fallback (if part sprites are still loading)
      const headPri = (optic && optic.visual && optic.visual.primary) || '#e2e8f0';
      const headAcc = (optic && optic.visual && optic.visual.accent) || mem.color || '#38bdf8';
      const lPri = (lArm && lArm.visual && lArm.visual.primary) || headPri;
      const lAcc = (lArm && lArm.visual && lArm.visual.accent) || headAcc;
      const rPri = (rArm && rArm.visual && rArm.visual.primary) || headPri;
      const rAcc = (rArm && rArm.visual && rArm.visual.accent) || headAcc;
      const legPri = (legs && legs.visual && legs.visual.primary) || '#475569';
      const legAcc = (legs && legs.visual && legs.visual.accent) || teamColor;
      const INK = '#0b1224';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (broken.lArm) drawExoArm(ctx, -7, -2, 0.5, t, 0.5, 1.1);
      else {
        ctx.fillStyle = lPri; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(-12, -6, 15, 9, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = lAcc; ctx.fillRect(-10, -3, 5, 4);
      }

      if (broken.legs) drawExoLegs(ctx, 0, 8, stride, running || returning ? 1 : 0, t, 0.52, 2.3);
      else {
        ctx.fillStyle = legPri; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(-10 + stride * 5, 10, 9, 13, 3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(1 - stride * 5, 10, 9, 13, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = legAcc; ctx.fillRect(-8 + stride * 5, 19, 6, 3);
      }

      ctx.fillStyle = headPri; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(-11, -9, 22, 20, 6); ctx.fill(); ctx.stroke();

      if (broken.optic) drawExoHead(ctx, 0, -14, 0.14, t, 0.62, 3.7);
      else {
        ctx.fillStyle = headPri; ctx.beginPath(); ctx.roundRect(-12, -28, 24, 19, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#091124'; ctx.beginPath(); ctx.roundRect(-2, -23, 13, 9, 3); ctx.fill();
        ctx.fillStyle = headAcc; ctx.fillRect(1, -21, 8, 4);
      }

      if (broken.rArm) drawExoArm(ctx, 7, -2, 0.55, t, 0.52, 4.9);
      else {
        ctx.fillStyle = rPri; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(3, -5, 16, 10, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = rAcc; ctx.fillRect(7, -2, 6, 4);
      }
    }

    // Shield bubble if active
    if (opts.shield > 0 && !ko) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -2, 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Overdrive golden aura pip
    if (opts.overdriveReady && !ko) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, -4, 31 + Math.sin(t * 10) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Hit flash overlay
    if (hitFlash > 0.08) {
      ctx.fillStyle = 'rgba(255, 255, 255, ' + Math.min(0.85, hitFlash * 0.8) + ')';
      ctx.beginPath();
      ctx.arc(0, -4, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  window.XD_RENDER = {
    drawDroid,
    drawMiniDroid,
    drawPortrait,
    drawPedestal,
    drawBodySilhouette,
    WorldRenderer,
    getAsset,
    getPartAsset,
    getPartAssetPath
  };
})();
