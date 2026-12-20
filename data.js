// X Droids (Alpha) — Game Data & World Definitions (100% Original IP)
(function (global) {
  'use strict';

  const RARITY_COLOR = {
    Scrap: '#9ca3af',
    Standard: '#e2e8f0',
    Elite: '#22d3ee',
    Prototype: '#f43f5e'
  };

  const SET_SKILLS = {
    rustblade: {
      id: 'rustblade',
      name: 'JNK-1 Rustblade',
      skillName: 'Jury-Rigged Edge',
      desc: '+12% Melee & Ranged damage from overclocked scrap wiring.',
      bonus: { dmgMult: 1.12 }
    },
    tinshield: {
      id: 'tinshield',
      name: 'JNK-2 Tinshield',
      skillName: 'Welded Bulkhead',
      desc: '-12% incoming damage from double-bolted salvage armor.',
      bonus: { dmgTakenMult: 0.88 }
    },
    sparkleg: {
      id: 'sparkleg',
      name: 'JNK-3 Sparkleg',
      skillName: 'Leaky Thruster',
      desc: '+12% ATB & run speed from volatile steam-plasma vents.',
      bonus: { spdMult: 1.12, evadeAdd: 6 }
    },
    spark: {
      id: 'spark',
      name: 'K-99 Spark',
      skillName: 'Arc Surge',
      desc: '+15% Melee & Ranged damage when all 4 K-99 Spark parts are equipped.',
      bonus: { dmgMult: 1.15 }
    },
    bulwark: {
      id: 'bulwark',
      name: 'K-99 Bulwark',
      skillName: 'Bastion Plating',
      desc: '-15% incoming damage & +15% Shield strength on 4/4 set.',
      bonus: { dmgTakenMult: 0.85, shieldMult: 1.15 }
    },
    strider: {
      id: 'strider',
      name: 'K-99 Strider',
      skillName: 'Slipstream',
      desc: '+15% ATB charge speed & +10% Evasion on 4/4 set.',
      bonus: { spdMult: 1.15, evadeAdd: 10 }
    },
    rusthound: {
      id: 'rusthound',
      name: 'SCR-4 Rusthound',
      skillName: 'Scrapyard Grit',
      desc: '+22% Critical chance whenever any X-Part is below 50% HP.',
      bonus: { gritCrit: 22 }
    },
    ironcrane: {
      id: 'ironcrane',
      name: 'DK-7 Ironcrane',
      skillName: 'Hydraulic Crush',
      desc: '+20% Armor-Piercing Melee damage on 4/4 set.',
      bonus: { meleeMult: 1.2, pierce: 0.2 }
    },
    aegis: {
      id: 'aegis',
      name: 'MED-3 Aegis',
      skillName: 'Nano-Field',
      desc: '+25% Repair & Shield power + restores 5% HP on each turn.',
      bonus: { supportMult: 1.25, regenPct: 0.05 }
    },
    specter: {
      id: 'specter',
      name: 'NV-8 Specter',
      skillName: 'Ghost Protocol',
      desc: '+16% Evasion & +20% Critical/Hack power on 4/4 set.',
      bonus: { evadeAdd: 16, critBonus: 20 }
    },
    apex: {
      id: 'apex',
      name: 'VX-9 Apex',
      skillName: 'Apex Protocol',
      desc: '+15% All combat stats & +25% Overdrive charge rate.',
      bonus: { dmgMult: 1.15, spdMult: 1.15, odMult: 1.25 }
    }
  };

  // 8 Complete Sets = 32 Unique X-Parts
  const XPARTS = [
    // 0a. JNK-1 Rustblade (Scrap Striker Sloopbot — Bipedal)
    {
      id: 'rustblade_optic', setId: 'rustblade', setName: 'JNK-1 Rustblade', slot: 'optic',
      name: 'Welded Visor', rarity: 'Scrap', price: 60,
      hp: 52, atk: 10, def: 6, spd: 9, evade: 5,
      actionType: 'ranged', actionName: 'Arc Flare', actionPower: 28, charges: 3, effect: 'pierce',
      visual: { primary: '#8b5a2b', accent: '#38bdf8', style: 'visor', salvage: true }
    },
    {
      id: 'rustblade_larm', setId: 'rustblade', setName: 'JNK-1 Rustblade', slot: 'lArm',
      name: 'Scrap Machete', rarity: 'Scrap', price: 55,
      hp: 48, atk: 18, def: 6, spd: 8, evade: 4,
      actionType: 'melee', actionName: 'Rust Cleave', actionPower: 23, effect: 'damage',
      visual: { primary: '#6b7280', accent: '#f59e0b', style: 'blade', salvage: true }
    },
    {
      id: 'rustblade_rarm', setId: 'rustblade', setName: 'JNK-1 Rustblade', slot: 'rArm',
      name: 'Pipe Repeater', rarity: 'Scrap', price: 55,
      hp: 46, atk: 18, def: 5, spd: 9, evade: 4,
      actionType: 'ranged', actionName: 'Bolt Pop', actionPower: 22, effect: 'damage',
      visual: { primary: '#78716c', accent: '#38bdf8', style: 'rifle', salvage: true }
    },
    {
      id: 'rustblade_legs', setId: 'rustblade', setName: 'JNK-1 Rustblade', slot: 'legs',
      name: 'Patched Pistons', rarity: 'Scrap', price: 60,
      hp: 58, atk: 5, def: 8, spd: 18, evade: 8, driveType: 'Bipedal',
      visual: { primary: '#57534e', accent: '#d97706', style: 'bipedal', salvage: true }
    },

    // 0b. JNK-2 Tinshield (Scrap Tank Sloopbot — Treads)
    {
      id: 'tinshield_optic', setId: 'tinshield', setName: 'JNK-2 Tinshield', slot: 'optic',
      name: 'Boiler Dome', rarity: 'Scrap', price: 62,
      hp: 66, atk: 8, def: 12, spd: 6, evade: 3,
      actionType: 'support', actionName: 'Steam Ward', actionPower: 26, charges: 3, effect: 'shield',
      visual: { primary: '#7c5c3e', accent: '#f59e0b', style: 'dome', salvage: true }
    },
    {
      id: 'tinshield_larm', setId: 'tinshield', setName: 'JNK-2 Tinshield', slot: 'lArm',
      name: 'Hatch Door Shield', rarity: 'Scrap', price: 58,
      hp: 62, atk: 10, def: 14, spd: 5, evade: 2,
      actionType: 'support', actionName: 'Bulkhead Guard', actionPower: 22, effect: 'shield',
      visual: { primary: '#64748b', accent: '#d97706', style: 'shield', salvage: true }
    },
    {
      id: 'tinshield_rarm', setId: 'tinshield', setName: 'JNK-2 Tinshield', slot: 'rArm',
      name: 'Boiler Slammer', rarity: 'Scrap', price: 60,
      hp: 60, atk: 23, def: 10, spd: 5, evade: 2,
      actionType: 'melee', actionName: 'Scrap Smash', actionPower: 28, effect: 'damage',
      visual: { primary: '#52525b', accent: '#ea580c', style: 'claw', salvage: true }
    },
    {
      id: 'tinshield_legs', setId: 'tinshield', setName: 'JNK-2 Tinshield', slot: 'legs',
      name: 'Rusted Tracks', rarity: 'Scrap', price: 62,
      hp: 74, atk: 4, def: 14, spd: 12, evade: 3, driveType: 'Treads',
      visual: { primary: '#44403c', accent: '#d97706', style: 'treads', salvage: true }
    },

    // 0c. JNK-3 Sparkleg (Scrap Speedster Sloopbot — Hover)
    {
      id: 'sparkleg_optic', setId: 'sparkleg', setName: 'JNK-3 Sparkleg', slot: 'optic',
      name: 'Brass Periscope', rarity: 'Scrap', price: 62,
      hp: 48, atk: 9, def: 6, spd: 13, evade: 9,
      actionType: 'support', actionName: 'Jury Scan', actionPower: 22, charges: 3, effect: 'scan',
      visual: { primary: '#a16207', accent: '#22d3ee', style: 'twin', salvage: true }
    },
    {
      id: 'sparkleg_larm', setId: 'sparkleg', setName: 'JNK-3 Sparkleg', slot: 'lArm',
      name: 'Arc Pistol', rarity: 'Scrap', price: 58,
      hp: 44, atk: 18, def: 5, spd: 13, evade: 8,
      actionType: 'ranged', actionName: 'Quick Snap', actionPower: 21, effect: 'damage',
      visual: { primary: '#78716c', accent: '#22d3ee', style: 'rifle', salvage: true }
    },
    {
      id: 'sparkleg_rarm', setId: 'sparkleg', setName: 'JNK-3 Sparkleg', slot: 'rArm',
      name: 'Steam Nailer', rarity: 'Scrap', price: 58,
      hp: 44, atk: 17, def: 5, spd: 12, evade: 7,
      actionType: 'ranged', actionName: 'Rivet Burst', actionPower: 21, effect: 'damage',
      visual: { primary: '#64748b', accent: '#f59e0b', style: 'rifle', salvage: true }
    },
    {
      id: 'sparkleg_legs', setId: 'sparkleg', setName: 'JNK-3 Sparkleg', slot: 'legs',
      name: 'Sputter Hover-Ring', rarity: 'Scrap', price: 62,
      hp: 50, atk: 4, def: 7, spd: 23, evade: 12, driveType: 'Hover',
      visual: { primary: '#713f12', accent: '#22d3ee', style: 'hover', salvage: true }
    },
    // 1. K-99 Spark (Striker Starter — Standard, Bipedal)
    {
      id: 'spark_optic', setId: 'spark', setName: 'K-99 Spark', slot: 'optic',
      name: 'Spark Visor Mk.I', rarity: 'Standard', price: 110,
      hp: 62, atk: 12, def: 8, spd: 10, evade: 6,
      actionType: 'ranged', actionName: 'Pulse Beam', actionPower: 34, charges: 3, effect: 'pierce',
      visual: { primary: '#38bdf8', accent: '#e879f9', style: 'visor' }
    },
    {
      id: 'spark_larm', setId: 'spark', setName: 'K-99 Spark', slot: 'lArm',
      name: 'Volt Saber', rarity: 'Standard', price: 105,
      hp: 56, atk: 20, def: 7, spd: 9, evade: 4,
      actionType: 'melee', actionName: 'Plasma Slash', actionPower: 26, effect: 'damage',
      visual: { primary: '#cbd5e1', accent: '#38bdf8', style: 'blade' }
    },
    {
      id: 'spark_rarm', setId: 'spark', setName: 'K-99 Spark', slot: 'rArm',
      name: 'Arc Carbine', rarity: 'Standard', price: 105,
      hp: 54, atk: 21, def: 6, spd: 10, evade: 5,
      actionType: 'ranged', actionName: 'Bolt Burst', actionPower: 25, effect: 'damage',
      visual: { primary: '#94a3b8', accent: '#a855f7', style: 'rifle' }
    },
    {
      id: 'spark_legs', setId: 'spark', setName: 'K-99 Spark', slot: 'legs',
      name: 'K-99 Strut Drive', rarity: 'Standard', price: 110,
      hp: 68, atk: 6, def: 10, spd: 20, evade: 10, driveType: 'Bipedal',
      visual: { primary: '#475569', accent: '#38bdf8', style: 'bipedal' }
    },

    // 2. K-99 Bulwark (Tank Starter — Standard, Treads)
    {
      id: 'bulwark_optic', setId: 'bulwark', setName: 'K-99 Bulwark', slot: 'optic',
      name: 'Bulwark Dome', rarity: 'Standard', price: 115,
      hp: 78, atk: 9, def: 14, spd: 7, evade: 3,
      actionType: 'support', actionName: 'Aegis Dome', actionPower: 30, charges: 3, effect: 'shield',
      visual: { primary: '#64748b', accent: '#fbbf24', style: 'dome' }
    },
    {
      id: 'bulwark_larm', setId: 'bulwark', setName: 'K-99 Bulwark', slot: 'lArm',
      name: 'Riot Buckler', rarity: 'Standard', price: 110,
      hp: 74, atk: 12, def: 16, spd: 6, evade: 2,
      actionType: 'support', actionName: 'Guard Matrix', actionPower: 24, effect: 'shield',
      visual: { primary: '#475569', accent: '#fbbf24', style: 'shield' }
    },
    {
      id: 'bulwark_rarm', setId: 'bulwark', setName: 'K-99 Bulwark', slot: 'rArm',
      name: 'Siege Cannon', rarity: 'Standard', price: 115,
      hp: 68, atk: 24, def: 11, spd: 6, evade: 2,
      actionType: 'ranged', actionName: 'Heavy Shell', actionPower: 29, effect: 'damage',
      visual: { primary: '#334155', accent: '#f59e0b', style: 'cannon' }
    },
    {
      id: 'bulwark_legs', setId: 'bulwark', setName: 'K-99 Bulwark', slot: 'legs',
      name: 'Titan Treads', rarity: 'Standard', price: 115,
      hp: 86, atk: 5, def: 17, spd: 13, evade: 4, driveType: 'Treads',
      visual: { primary: '#334155', accent: '#fbbf24', style: 'treads' }
    },

    // 3. K-99 Strider (Speedster Starter — Standard, Hover)
    {
      id: 'strider_optic', setId: 'strider', setName: 'K-99 Strider', slot: 'optic',
      name: 'Strider Recon', rarity: 'Standard', price: 115,
      hp: 56, atk: 11, def: 7, spd: 15, evade: 11,
      actionType: 'support', actionName: 'Tactical Scan', actionPower: 25, charges: 3, effect: 'scan',
      visual: { primary: '#e2e8f0', accent: '#22d3ee', style: 'twin' }
    },
    {
      id: 'strider_larm', setId: 'strider', setName: 'K-99 Strider', slot: 'lArm',
      name: 'Sonic Edge', rarity: 'Standard', price: 110,
      hp: 50, atk: 21, def: 6, spd: 14, evade: 8,
      actionType: 'melee', actionName: 'Flash Cut', actionPower: 24, effect: 'damage',
      visual: { primary: '#cbd5e1', accent: '#22d3ee', style: 'blade' }
    },
    {
      id: 'strider_rarm', setId: 'strider', setName: 'K-99 Strider', slot: 'rArm',
      name: 'Dart Repeater', rarity: 'Standard', price: 110,
      hp: 50, atk: 19, def: 6, spd: 14, evade: 8,
      actionType: 'ranged', actionName: 'Rapid Volley', actionPower: 23, effect: 'damage',
      visual: { primary: '#94a3b8', accent: '#e879f9', style: 'rifle' }
    },
    {
      id: 'strider_legs', setId: 'strider', setName: 'K-99 Strider', slot: 'legs',
      name: 'Aero Hover-Skids', rarity: 'Standard', price: 115,
      hp: 58, atk: 5, def: 8, spd: 27, evade: 15, driveType: 'Hover',
      visual: { primary: '#64748b', accent: '#22d3ee', style: 'hover' }
    },

    // 4. SCR-4 Rusthound (Scrap Tier — Jax's Set, Bipedal)
    {
      id: 'rusthound_optic', setId: 'rusthound', setName: 'SCR-4 Rusthound', slot: 'optic',
      name: 'Rusthound Scanner', rarity: 'Scrap', price: 70,
      hp: 50, atk: 9, def: 6, spd: 9, evade: 5,
      actionType: 'ranged', actionName: 'Scrap Flare', actionPower: 26, charges: 2, effect: 'damage',
      visual: { primary: '#92400e', accent: '#f97316', style: 'visor' }
    },
    {
      id: 'rusthound_larm', setId: 'rusthound', setName: 'SCR-4 Rusthound', slot: 'lArm',
      name: 'Riveted Claw', rarity: 'Scrap', price: 65,
      hp: 46, atk: 17, def: 6, spd: 8, evade: 3,
      actionType: 'melee', actionName: 'Rusted Rip', actionPower: 21, effect: 'damage',
      visual: { primary: '#78350f', accent: '#fb923c', style: 'claw' }
    },
    {
      id: 'rusthound_rarm', setId: 'rusthound', setName: 'SCR-4 Rusthound', slot: 'rArm',
      name: 'Nailgun Rig', rarity: 'Scrap', price: 65,
      hp: 45, atk: 16, def: 5, spd: 9, evade: 4,
      actionType: 'ranged', actionName: 'Rivet Spray', actionPower: 20, effect: 'damage',
      visual: { primary: '#71717a', accent: '#f97316', style: 'rifle' }
    },
    {
      id: 'rusthound_legs', setId: 'rusthound', setName: 'SCR-4 Rusthound', slot: 'legs',
      name: 'Junkyard Striders', rarity: 'Scrap', price: 70,
      hp: 56, atk: 4, def: 8, spd: 18, evade: 8, driveType: 'Bipedal',
      visual: { primary: '#52525b', accent: '#f97316', style: 'bipedal' }
    },

    // 5. DK-7 Ironcrane (Elite — Torque's Heavy Set, Treads)
    {
      id: 'ironcrane_optic', setId: 'ironcrane', setName: 'DK-7 Ironcrane', slot: 'optic',
      name: 'Crane Lock-Optic', rarity: 'Elite', price: 185,
      hp: 86, atk: 15, def: 15, spd: 8, evade: 4,
      actionType: 'ranged', actionName: 'Thermal Beam', actionPower: 40, charges: 2, effect: 'pierce',
      visual: { primary: '#475569', accent: '#f43f5e', style: 'dome' }
    },
    {
      id: 'ironcrane_larm', setId: 'ironcrane', setName: 'DK-7 Ironcrane', slot: 'lArm',
      name: 'Pilebunker Fist', rarity: 'Elite', price: 180,
      hp: 80, atk: 29, def: 13, spd: 7, evade: 2,
      actionType: 'melee', actionName: 'Hydraulic Slam', actionPower: 34, effect: 'pierce',
      visual: { primary: '#334155', accent: '#f43f5e', style: 'claw' }
    },
    {
      id: 'ironcrane_rarm', setId: 'ironcrane', setName: 'DK-7 Ironcrane', slot: 'rArm',
      name: 'Cargo Rail-Arm', rarity: 'Elite', price: 180,
      hp: 76, atk: 26, def: 12, spd: 8, evade: 3,
      actionType: 'ranged', actionName: 'Slug Driver', actionPower: 31, effect: 'damage',
      visual: { primary: '#475569', accent: '#fb7185', style: 'cannon' }
    },
    {
      id: 'ironcrane_legs', setId: 'ironcrane', setName: 'DK-7 Ironcrane', slot: 'legs',
      name: 'Harbor Crawler', rarity: 'Elite', price: 190,
      hp: 98, atk: 8, def: 20, spd: 15, evade: 4, driveType: 'Treads',
      visual: { primary: '#1e293b', accent: '#f43f5e', style: 'treads' }
    },

    // 6. MED-3 Aegis (Elite — Support/Repair/Shield Set, Hover)
    {
      id: 'aegis_optic', setId: 'aegis', setName: 'MED-3 Aegis', slot: 'optic',
      name: 'Aegis Halo', rarity: 'Elite', price: 180,
      hp: 74, atk: 10, def: 13, spd: 13, evade: 9,
      actionType: 'support', actionName: 'Nano-Repair', actionPower: 38, charges: 3, effect: 'heal',
      visual: { primary: '#e2e8f0', accent: '#4ade80', style: 'dome' }
    },
    {
      id: 'aegis_larm', setId: 'aegis', setName: 'MED-3 Aegis', slot: 'lArm',
      name: 'Barrier Projector', rarity: 'Elite', price: 175,
      hp: 70, atk: 11, def: 16, spd: 11, evade: 7,
      actionType: 'support', actionName: 'Holo-Barrier', actionPower: 30, effect: 'shield',
      visual: { primary: '#cbd5e1', accent: '#4ade80', style: 'shield' }
    },
    {
      id: 'aegis_rarm', setId: 'aegis', setName: 'MED-3 Aegis', slot: 'rArm',
      name: 'Pulse Mender', rarity: 'Elite', price: 175,
      hp: 66, atk: 16, def: 12, spd: 12, evade: 7,
      actionType: 'support', actionName: 'Field Patch', actionPower: 28, effect: 'heal',
      visual: { primary: '#94a3b8', accent: '#34d399', style: 'emitter' }
    },
    {
      id: 'aegis_legs', setId: 'aegis', setName: 'MED-3 Aegis', slot: 'legs',
      name: 'Aegis Float-Ring', rarity: 'Elite', price: 180,
      hp: 76, atk: 5, def: 14, spd: 24, evade: 13, driveType: 'Hover',
      visual: { primary: '#cbd5e1', accent: '#4ade80', style: 'hover' }
    },

    // 7. NV-8 Specter (Elite — Hack/Crit Stealth Set, Hover)
    {
      id: 'specter_optic', setId: 'specter', setName: 'NV-8 Specter', slot: 'optic',
      name: 'Specter Array', rarity: 'Elite', price: 195,
      hp: 64, atk: 16, def: 9, spd: 17, evade: 14,
      actionType: 'support', actionName: 'EMP Disrupt', actionPower: 32, charges: 3, effect: 'emp',
      visual: { primary: '#312e81', accent: '#e879f9', style: 'twin' }
    },
    {
      id: 'specter_larm', setId: 'specter', setName: 'NV-8 Specter', slot: 'lArm',
      name: 'Phase Dagger', rarity: 'Elite', price: 190,
      hp: 58, atk: 27, def: 8, spd: 16, evade: 11,
      actionType: 'melee', actionName: 'Shadow Strike', actionPower: 31, effect: 'crit',
      visual: { primary: '#1e1b4b', accent: '#e879f9', style: 'blade' }
    },
    {
      id: 'specter_rarm', setId: 'specter', setName: 'NV-8 Specter', slot: 'rArm',
      name: 'Cipher Needle', rarity: 'Elite', price: 190,
      hp: 56, atk: 24, def: 8, spd: 16, evade: 11,
      actionType: 'support', actionName: 'Logic Hack', actionPower: 26, effect: 'hack',
      visual: { primary: '#312e81', accent: '#c084fc', style: 'emitter' }
    },
    {
      id: 'specter_legs', setId: 'specter', setName: 'NV-8 Specter', slot: 'legs',
      name: 'Phantom Thrusters', rarity: 'Elite', price: 195,
      hp: 64, atk: 7, def: 9, spd: 31, evade: 18, driveType: 'Hover',
      visual: { primary: '#1e1b4b', accent: '#e879f9', style: 'hover' }
    },

    // 8. VX-9 Apex (Prototype — Vex's Boss Set, Hover)
    {
      id: 'apex_optic', setId: 'apex', setName: 'VX-9 Apex', slot: 'optic',
      name: 'Apex Crown', rarity: 'Prototype', price: 290,
      hp: 84, atk: 20, def: 14, spd: 18, evade: 13,
      actionType: 'ranged', actionName: 'Omega Rail-Beam', actionPower: 48, charges: 3, effect: 'pierce',
      visual: { primary: '#0f172a', accent: '#f43f5e', style: 'crest' }
    },
    {
      id: 'apex_larm', setId: 'apex', setName: 'VX-9 Apex', slot: 'lArm',
      name: 'Nova Reaver', rarity: 'Prototype', price: 280,
      hp: 78, atk: 34, def: 12, spd: 16, evade: 10,
      actionType: 'melee', actionName: 'Crimson Cleave', actionPower: 38, effect: 'crit',
      visual: { primary: '#1e293b', accent: '#f43f5e', style: 'blade' }
    },
    {
      id: 'apex_rarm', setId: 'apex', setName: 'VX-9 Apex', slot: 'rArm',
      name: 'Hyperion Lance', rarity: 'Prototype', price: 280,
      hp: 76, atk: 35, def: 12, spd: 16, evade: 10,
      actionType: 'ranged', actionName: 'Plasma Lance', actionPower: 39, effect: 'pierce',
      visual: { primary: '#0f172a', accent: '#e879f9', style: 'cannon' }
    },
    {
      id: 'apex_legs', setId: 'apex', setName: 'VX-9 Apex', slot: 'legs',
      name: 'Apex Vector-Drive', rarity: 'Prototype', price: 290,
      hp: 88, atk: 10, def: 15, spd: 34, evade: 17, driveType: 'Hover',
      visual: { primary: '#0f172a', accent: '#f43f5e', style: 'hover' }
    }
  ];

  const XPARTS_BY_ID = {};
  XPARTS.forEach(p => { XPARTS_BY_ID[p.id] = p; });

  // 4 Elemental X-Memories
  // Elemental Cycle: Volt > Bastion > Viper > Phantom > Volt
  const XMEMORIES = {
    volt: {
      id: 'volt',
      name: 'Volt',
      element: 'Electric',
      color: '#38bdf8',
      preferredStyle: 'ranged',
      strongAgainst: 'bastion',
      weakAgainst: 'phantom',
      price: 220,
      ultName: 'Thunderstorm Barrage',
      ultDesc: 'Unleashes high-voltage orbital arcs across the target for massive Electric damage.',
      desc: 'Precision ballistic X-Memory. +15% Ranged power. Strong vs Bastion.'
    },
    bastion: {
      id: 'bastion',
      name: 'Bastion',
      element: 'Steel',
      color: '#fbbf24',
      preferredStyle: 'support',
      strongAgainst: 'viper',
      weakAgainst: 'volt',
      price: 220,
      ultName: 'Orbital Hammer',
      ultDesc: 'Drops a gravitic alloy shockwave dealing massive heavy damage.',
      desc: 'Fortress defense X-Memory. +15% Support power. Strong vs Viper.'
    },
    viper: {
      id: 'viper',
      name: 'Viper',
      element: 'Venom',
      color: '#4ade80',
      preferredStyle: 'melee',
      strongAgainst: 'phantom',
      weakAgainst: 'bastion',
      price: 220,
      ultName: 'Acidic Fang Flurry',
      ultDesc: 'High-speed corrosive melee combo shredding armor and parts.',
      desc: 'Aggressive close-quarters X-Memory. +15% Melee power. Strong vs Phantom.'
    },
    phantom: {
      id: 'phantom',
      name: 'Phantom',
      element: 'Void',
      color: '#e879f9',
      preferredStyle: 'ranged',
      strongAgainst: 'volt',
      weakAgainst: 'viper',
      price: 260,
      ultName: 'Void Singularity',
      ultDesc: 'Collapses a magenta rift onto the target for devastating Void damage.',
      desc: 'Stealth disruptor X-Memory. +15% Ranged power. Strong vs Volt.'
    }
  };

  // Battle Arenas & Terrain Bonuses
  const ARENAS = {
    street: {
      id: 'street',
      fieldAsset: 'field-park',
      name: 'Scrapyard Foundry',
      floorA: '#65a30d',
      floorB: '#4d7c0f',
      gridColor: 'rgba(255, 255, 255, 0.28)',
      bonuses: { Bipedal: { spd: 1.15, evade: 8 }, Hover: { spd: 1.0, evade: 0 }, Treads: { spd: 1.0, def: 1.05 } },
      desc: 'Bipedal +15% SPD & +8% Evade'
    },
    harbor: {
      id: 'harbor',
      fieldAsset: 'field-harbor',
      name: 'Azure Harbor Deck',
      floorA: '#eab308',
      floorB: '#ca8a04',
      gridColor: 'rgba(14, 165, 233, 0.3)',
      bonuses: { Treads: { spd: 1.15, def: 1.15 }, Hover: { spd: 1.12, evade: 5 }, Bipedal: { spd: 1.0, evade: 0 } },
      desc: 'Treads +15% DEF/SPD, Hover +12% SPD'
    },
    colosseum: {
      id: 'colosseum',
      fieldAsset: 'field-colosseum',
      name: 'Grand Sky Colosseum',
      floorA: '#e0f2fe',
      floorB: '#bae6fd',
      gridColor: 'rgba(56, 189, 248, 0.4)',
      bonuses: { Hover: { spd: 1.15, evade: 10 }, Bipedal: { spd: 1.10, evade: 5 }, Treads: { spd: 1.0, def: 1.10 } },
      desc: 'Hover +15% SPD/Evade, Bipedal +10% SPD'
    }
  };

  // Opponents (Storyline + Unlimited Rematches)
  const OPPONENTS = {
    jax: {
      id: 'jax',
      name: 'Jax',
      title: 'Street Rookie',
      portrait: 'jax',
      arena: 'street',
      ai: 'rookie',
      rewardCR: 160,
      xpReward: 35,
      unlockSlot: 2,
      unlockMemory: 'viper',
      introLines: [
        { speaker: 'Jax', portrait: 'jax', text: 'Hey, new face! Mara let you out of the Garage with a shiny K-99?' },
        { speaker: 'Jax', portrait: 'jax', text: 'Nobody walks Neon Docks without surviving a 1v1 X-Clash against my Rusthound. Let\'s roll!' }
      ],
      rematchLines: [
        { speaker: 'Jax', portrait: 'jax', text: 'Back for more practice, Kai? My Rusthound is tuned and ready for a rematch!' }
      ],
      squad: [
        {
          nickname: 'SCR-4 Hound',
          memoryId: 'viper',
          memoryLvl: 1,
          parts: { optic: 'rusthound_optic', lArm: 'rusthound_larm', rArm: 'rusthound_rarm', legs: 'rusthound_legs' }
        }
      ]
    },
    torque: {
      id: 'torque',
      name: 'Torque',
      title: 'Dock Bruiser',
      portrait: 'torque',
      arena: 'harbor',
      ai: 'bruiser',
      rewardCR: 280,
      xpReward: 55,
      unlockSlot: 3,
      unlockMemory: 'bastion',
      introLines: [
        { speaker: 'Torque', portrait: 'torque', text: 'Heard you scrapped Jax down the pier. Cute warm-up, kid.' },
        { speaker: 'Torque', portrait: 'torque', text: 'Out here by the harbor cranes we run 2v2 heavy metal. Let\'s see if your chassis holds up!' }
      ],
      rematchLines: [
        { speaker: 'Torque', portrait: 'torque', text: 'Want to test your squad against Ironcrane steel again? Step onto the dock!' }
      ],
      squad: [
        {
          nickname: 'DK-7 Crusher',
          memoryId: 'bastion',
          memoryLvl: 2,
          parts: { optic: 'ironcrane_optic', lArm: 'ironcrane_larm', rArm: 'ironcrane_rarm', legs: 'ironcrane_legs' }
        },
        {
          nickname: 'MED-3 Patch',
          memoryId: 'volt',
          memoryLvl: 2,
          parts: { optic: 'aegis_optic', lArm: 'aegis_larm', rArm: 'aegis_rarm', legs: 'aegis_legs' }
        }
      ]
    },
    vex: {
      id: 'vex',
      name: 'Vex',
      title: 'Colosseum Rival',
      portrait: 'vex',
      arena: 'colosseum',
      ai: 'rival',
      rewardCR: 450,
      xpReward: 85,
      unlockSlot: 3,
      unlockMemory: 'phantom',
      introLines: [
        { speaker: 'Vex', portrait: 'vex', text: 'So you\'re Kai—the rookie making noise across Neon Docks.' },
        { speaker: 'Vex', portrait: 'vex', text: 'This Colosseum belongs to my VX-9 Apex squad. Full 3v3 X-Clash. Show me what you\'ve got!' }
      ],
      rematchLines: [
        { speaker: 'Vex', portrait: 'vex', text: 'Champion or not, my VX-9 Apex never backs down from a 3v3 rematch. Engage!' }
      ],
      squad: [
        {
          nickname: 'VX-9 Apex',
          memoryId: 'phantom',
          memoryLvl: 3,
          parts: { optic: 'apex_optic', lArm: 'apex_larm', rArm: 'apex_rarm', legs: 'apex_legs' }
        },
        {
          nickname: 'NV-8 Shade',
          memoryId: 'viper',
          memoryLvl: 3,
          parts: { optic: 'specter_optic', lArm: 'specter_larm', rArm: 'specter_rarm', legs: 'specter_legs' }
        },
        {
          nickname: 'MED-3 Guard',
          memoryId: 'bastion',
          memoryLvl: 3,
          parts: { optic: 'aegis_optic', lArm: 'aegis_larm', rArm: 'aegis_rarm', legs: 'aegis_legs' }
        }
      ]
    }
  };

  // Starter presets offered by Mara (3 Scrap-tier salvage sloopbots)
  const STARTERS = [
    {
      id: 'striker',
      role: 'Hybrid Striker',
      name: 'JNK-1 Rustblade',
      memoryId: 'volt',
      drive: 'Bipedal',
      desc: 'Versatile salvage hybrid mixing Scrap Machete melee slashes & Pipe Repeater shots.',
      parts: { optic: 'rustblade_optic', lArm: 'rustblade_larm', rArm: 'rustblade_rarm', legs: 'rustblade_legs' }
    },
    {
      id: 'tank',
      role: 'Tanky Brawler',
      name: 'JNK-2 Tinshield',
      memoryId: 'bastion',
      drive: 'Treads',
      desc: 'Armored close-range brawler with Hatch Door Shield, heavy Boiler Slammer claw & Rusted Tracks.',
      parts: { optic: 'tinshield_optic', lArm: 'tinshield_larm', rArm: 'tinshield_rarm', legs: 'tinshield_legs' }
    },
    {
      id: 'speedster',
      role: 'Fast Shooter',
      name: 'JNK-3 Sparkleg',
      memoryId: 'volt',
      drive: 'Hover',
      desc: 'Rapid hover gunner dual-wielding Arc Pistol & Steam Nailer with Brass Periscope.',
      parts: { optic: 'sparkleg_optic', lArm: 'sparkleg_larm', rArm: 'sparkleg_rarm', legs: 'sparkleg_legs' }
    }
  ];

  // Tile legend:
  // G = lush sunlit grass   S = warm dirt/sand clearing   P = cobblestone/brick walkway
  // B = building footprint  H = round trimmed hedge       R = lush tree
  // W = sunny harbor water  D = building door             E = interior exit mat
  // F = bright interior floor  T = desk/console/counter   # = interior wall
  const MAPS = {
    neon_docks: {
      id: 'neon_docks',
      name: 'Aeria Coast',
      w: 24,
      h: 18,
      grid: [
        'RGGGGGGGGGGGGGGGGGGGGGGR',
        'RBBBBBGHHGBBBBBGGBBBBBBR',
        'RBBBBBGHHGBBBBBGGBBBBBBR',
        'RBBDBBGGGGGBDBBGGBBDBGGR',
        'GGGPGGGGGGGGPGGGGGGPGGGG',
        'PPPPPPPPPPPPPPPPPPPPPPPP',
        'GGGPGGSSGGGGPGGSSGGPGGGG',
        'RGGPGGSSSGGGPGGSSGGPGGGR',
        'GGGPGGSSGGGGPGGGGGGPGGGG',
        'GGBBBBGHHGGGPGGGGGBBBBGG',
        'GGBBBBGHHGGGPGGGGGBBBBGG',
        'PPPPPPPPPPPPPPPPPPPPPPPP',
        'GGGPGGGGGGSSSGGGGGGPGGGG',
        'RGGPGGGGGGSSSGGGGGGPGGGR',
        'GGGPPPPPPPPPPPPPPPPPPGGG',
        'WWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWW'
      ],
      buildings: [
        { x: 1, y: 1, w: 5, h: 3, doorX: 3, label: 'WORKSHOP', roof: '#92400e', roofHi: '#d97706', wall: '#cbd5e1', awning: '#0284c7', mailbox: true },
        { x: 10, y: 1, w: 5, h: 3, doorX: 12, label: 'PARTS SHOP', roof: '#78350f', roofHi: '#b45309', wall: '#d6d3d1', awning: '#d97706', mailbox: false },
        { x: 17, y: 1, w: 6, h: 3, doorX: 19, label: 'BATTLE STADIUM', roof: '#155e75', roofHi: '#0891b2', wall: '#cbd5e1', awning: '#06b6d4', mailbox: false },
        { x: 2, y: 9, w: 4, h: 2, doorX: 3, label: 'SALVAGE BAY', roof: '#57534e', roofHi: '#78716c', wall: '#a8a29e', awning: '#b45309', mailbox: true },
        { x: 18, y: 9, w: 4, h: 2, doorX: 19, label: 'HARBOR CAFE', roof: '#7f1d1d', roofHi: '#b91c1c', wall: '#d6d3d1', awning: '#d97706', mailbox: false }
      ],
      doors: [
        { x: 3, y: 3, toMap: 'garage', toX: 6, toY: 8, label: 'Enter Lab / Garage' },
        { x: 12, y: 3, toMap: 'exchange', toX: 6, toY: 8, label: 'Enter Exchange' },
        { x: 19, y: 3, toMap: 'colosseum', toX: 7, toY: 10, label: 'Enter Colosseum' }
      ],
      chests: [
        { id: 'chest_alley', x: 1, y: 6, cr: 90, label: 'Supply Cache (+90 CR)' },
        { id: 'chest_mid', x: 15, y: 6, cr: 110, label: 'Tech Crate (+110 CR)' },
        { id: 'chest_east', x: 22, y: 8, cr: 125, label: 'Garden Box (+125 CR)' },
        { id: 'chest_pier', x: 21, y: 14, cr: 150, label: 'Harbor Stash (+150 CR)' }
      ],
      terminals: [
        {
          id: 'term_parts', x: 6, y: 4, label: 'Info Kiosk',
          lines: [
            { speaker: 'INFO KIOSK', portrait: 'terminal', text: 'TIP: Equipping all 4 X-Parts from the same series activates a passive 4/4 Set-Skill in X-Clash!' },
            { speaker: 'INFO KIOSK', portrait: 'terminal', text: 'In X-Clash, droids run to the Center Line to strike! Faster Legs & matching terrain get you there first.' }
          ]
        },
        {
          id: 'term_elem', x: 15, y: 4, label: 'Tactics Board',
          lines: [
            { speaker: 'TACTICS BOARD', portrait: 'terminal', text: 'X-MEMORY CYCLE: Volt > Bastion > Viper > Phantom > Volt (+25% elemental advantage).' },
            { speaker: 'TACTICS BOARD', portrait: 'terminal', text: 'Each X-Memory also grants +15% power to its preferred style and levels up Melee/Ranged/Support Skill-XP!' }
          ]
        }
      ],
      npcs: [
        { id: 'jax', name: 'Jax', role: 'opponent', opponentId: 'jax', x: 8, y: 7, color: '#f97316', portrait: 'jax', label: 'Challenge Jax (1v1)' },
        { id: 'torque', name: 'Torque', role: 'opponent', opponentId: 'torque', x: 13, y: 12, color: '#f43f5e', portrait: 'torque', label: 'Challenge Torque (2v2)' },
        {
          id: 'dockhand', name: 'Rico', role: 'talk', x: 6, y: 12, color: '#38bdf8', portrait: 'rico', sprite: 'rico', label: 'Talk to Rico',
          lines: [
            { speaker: 'Rico', portrait: 'rico', text: 'What a sunny day in Neon Docks! Check around the town hedges and harbor pier for unclaimed Credit caches.' },
            { speaker: 'Rico', portrait: 'rico', text: 'Beat Jax in the town park clearing to unlock Squad Slot #2, then challenge Torque down by the beach!' }
          ]
        }
      ]
    },

    garage: {
      id: 'garage',
      name: "Mara's Workshop",
      w: 13,
      h: 10,
      grid: [
        '#############',
        '#TTTTFFTTTTF#',
        '#TTTTFFTTTTF#',
        '#TTTTFFFFFFF#',
        '#TTTTFFTTTTF#',
        '#FFFFFFTTTTF#',
        '#FFFFFFFFFFF#',
        '#FFFFFFFFFFF#',
        '#FFFFFEFFFFF#',
        '#############'
      ],
      doors: [
        { x: 6, y: 8, toMap: 'neon_docks', toX: 3, toY: 4, label: 'Exit to Neon Docks' }
      ],
      chests: [],
      terminals: [
        { id: 'garage_bay', x: 4, y: 5, label: 'Open Pedestal Garage', action: 'openGarage' }
      ],
      npcs: [
        { id: 'mara', name: 'Mara', role: 'mara', x: 6, y: 3, color: '#a855f7', portrait: 'mara', label: 'Talk to Mara / Garage' },
        {
          id: 'tech1', name: 'Dr. Lin', role: 'talk', x: 9, y: 3, color: '#e2e8f0', portrait: 'drlin', sprite: 'drlin', label: 'Talk to Dr. Lin',
          lines: [
            { speaker: 'Dr. Lin', portrait: 'drlin', text: 'All telemetry on the K-99 chassis line is green! Use Mara\'s Pedestal Garage anytime to mix X-Parts.' }
          ]
        }
      ]
    },

    exchange: {
      id: 'exchange',
      name: 'The Exchange',
      w: 13,
      h: 10,
      grid: [
        '#############',
        '#FFFFFFFFFFF#',
        '#FFTTTTTTTFF#',
        '#FFFFFFFFFFF#',
        '#FFFFFFFFFFF#',
        '#FFTTFFFTTFF#',
        '#FFFFFFFFFFF#',
        '#FFFFFFFFFFF#',
        '#FFFFFEFFFFF#',
        '#############'
      ],
      doors: [
        { x: 6, y: 8, toMap: 'neon_docks', toX: 12, toY: 4, label: 'Exit to Neon Docks' }
      ],
      chests: [],
      terminals: [],
      npcs: [
        { id: 'clerk', name: 'Exchange Clerk', role: 'exchange', x: 6, y: 3, color: '#fbbf24', portrait: 'clerk', label: 'Open Exchange Shop' }
      ]
    },

    colosseum: {
      id: 'colosseum',
      name: 'Sky Colosseum',
      w: 15,
      h: 12,
      grid: [
        '###############',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFFFFFFFF#',
        '#FFFFFFEFFFFFF#',
        '###############'
      ],
      doors: [
        { x: 7, y: 10, toMap: 'neon_docks', toX: 19, toY: 4, label: 'Exit to Neon Docks' }
      ],
      chests: [],
      terminals: [
        {
          id: 'colo_desk', x: 4, y: 8, label: 'Tournament Desk',
          lines: [
            { speaker: 'TOURNAMENT DESK', portrait: 'terminal', text: 'Welcome to Sky Colosseum! Step up to Vex at center court for the 3v3 Championship X-Clash.' }
          ]
        }
      ],
      npcs: [
        { id: 'vex', name: 'Vex', role: 'opponent', opponentId: 'vex', x: 7, y: 4, color: '#ec4899', portrait: 'vex', label: 'Challenge Vex (3v3)' }
      ]
    }
  };


  // =========================================================================
  // PART UPGRADE FORGE (Lv.1 -> Lv.10) + 6+ HOURS RPG CONTENT
  // =========================================================================
  function getUpgradeCost(currentLv) {
    const lv = Math.max(1, Math.min(9, currentLv || 1));
    return { cr: 70 + lv * 55, scrap: 2 + lv * 2 };
  }

  function getUpgradedPart(part, level) {
    if (!part) return null;
    const lv = Math.max(1, Math.min(10, level || 1));
    if (lv <= 1) return { ...part, level: 1 };
    const bonus = lv - 1;
    return {
      ...part,
      level: lv,
      hp: Math.round((part.hp || 40) * (1 + bonus * 0.09)),
      power: part.power ? Math.round(part.power * (1 + bonus * 0.08)) : 0,
      spd: part.spd ? part.spd + Math.floor(bonus * 0.65) : 0,
      def: part.def ? part.def + Math.floor(bonus * 0.8) : 0
    };
  }

  // Helper to build enemy droids concisely
  function mkUnit(nickname, series, memoryId, memoryLvl, mix) {
    const p = {
      optic: series + '_optic',
      lArm: series + '_larm',
      rArm: series + '_rarm',
      legs: series + '_legs',
      ...(mix || {})
    };
    return { nickname, memoryId, memoryLvl, parts: p };
  }

  // 22 Distinct Rivals across 5 Rank Tiers + Post-Game Secret Bosses
  const RANK_LADDER = [
    // TIER 1: ROOKIE CIRCUIT (1v1 -> 2v2)
    { id: 'jax', tier: 'Rookie', rank: 1, name: 'Jax', title: 'Park Striker', portrait: 'jax', arena: 'street', ai: 'rookie', rewardCR: 160, rewardScrap: 4, xpReward: 35, unlockSlot: 2, unlockMemory: 'viper', squad: [mkUnit('SCR-4 Hound', 'rusthound', 'viper', 1)] },
    { id: 'milo', tier: 'Rookie', rank: 2, name: 'Milo', title: 'Scrap Tinkerer', portrait: 'rico', arena: 'street', ai: 'rookie', rewardCR: 190, rewardScrap: 5, xpReward: 42, squad: [mkUnit('JNK-2 Wall', 'tinshield', 'bastion', 1), mkUnit('JNK-3 Dart', 'sparkleg', 'volt', 1)] },
    { id: 'hana', tier: 'Rookie', rank: 3, name: 'Hana', title: 'Harbor Cadet', portrait: 'clerk', arena: 'harbor', ai: 'rookie', rewardCR: 220, rewardScrap: 6, xpReward: 48, squad: [mkUnit('K-99 Spark', 'spark', 'volt', 2), mkUnit('MED-3 Aide', 'aegis', 'bastion', 1)] },
    { id: 'ren', tier: 'Rookie', rank: 4, name: 'Ren', title: 'Pier Sprinter', portrait: 'kai', arena: 'harbor', ai: 'bruiser', rewardCR: 250, rewardScrap: 6, xpReward: 54, squad: [mkUnit('K-99 Wind', 'strider', 'viper', 2), mkUnit('SCR-4 Fang', 'rusthound', 'volt', 2)] },

    // TIER 2: BRONZE CIRCUIT (2v2 -> 3v3)
    { id: 'torque', tier: 'Bronze', rank: 5, name: 'Torque', title: 'Harbor Bruiser', portrait: 'torque', arena: 'harbor', ai: 'bruiser', rewardCR: 300, rewardScrap: 8, xpReward: 62, unlockSlot: 3, unlockMemory: 'bastion', squad: [mkUnit('DK-7 Crusher', 'ironcrane', 'bastion', 2), mkUnit('MED-3 Patch', 'aegis', 'volt', 2)] },
    { id: 'sora', tier: 'Bronze', rank: 6, name: 'Sora', title: 'Sky Duelist', portrait: 'mara', arena: 'street', ai: 'bruiser', rewardCR: 340, rewardScrap: 9, xpReward: 68, squad: [mkUnit('K-99 Volt', 'spark', 'volt', 3), mkUnit('K-99 Glide', 'strider', 'phantom', 2)] },
    { id: 'kane', tier: 'Bronze', rank: 7, name: 'Kane', title: 'Iron Warden', portrait: 'torque', arena: 'harbor', ai: 'bruiser', rewardCR: 380, rewardScrap: 10, xpReward: 74, squad: [mkUnit('K-99 Knight', 'bulwark', 'bastion', 3), mkUnit('DK-7 Crane', 'ironcrane', 'bastion', 3), mkUnit('JNK-1 Edge', 'rustblade', 'viper', 2)] },
    { id: 'yumi', tier: 'Bronze', rank: 8, name: 'Yumi', title: 'Aegis Medic', portrait: 'clerk', arena: 'colosseum', ai: 'rival', rewardCR: 410, rewardScrap: 11, xpReward: 80, squad: [mkUnit('MED-3 Prime', 'aegis', 'volt', 3), mkUnit('K-99 Lance', 'spark', 'volt', 3), mkUnit('K-99 Guard', 'bulwark', 'bastion', 3)] },

    // TIER 3: SILVER CIRCUIT (3v3 Tactical)
    { id: 'dante', tier: 'Silver', rank: 9, name: 'Dante', title: 'Crimson Gunner', portrait: 'jax', arena: 'street', ai: 'rival', rewardCR: 460, rewardScrap: 12, xpReward: 88, squad: [mkUnit('K-99 Red', 'bulwark', 'viper', 4, { rArm: 'apex_rarm' }), mkUnit('SCR-4 Blaze', 'rusthound', 'viper', 4), mkUnit('K-99 Dash', 'strider', 'volt', 3)] },
    { id: 'nina', tier: 'Silver', rank: 10, name: 'Nina', title: 'Phantom Ace', portrait: 'vex', arena: 'colosseum', ai: 'rival', rewardCR: 510, rewardScrap: 14, xpReward: 95, squad: [mkUnit('NV-8 Wisp', 'specter', 'phantom', 4), mkUnit('K-99 Aero', 'strider', 'phantom', 4), mkUnit('MED-3 Halo', 'aegis', 'volt', 4)] },
    { id: 'goro', tier: 'Silver', rank: 11, name: 'Goro', title: 'Dock Foreman', portrait: 'torque', arena: 'harbor', ai: 'rival', rewardCR: 560, rewardScrap: 15, xpReward: 102, squad: [mkUnit('DK-7 Titan', 'ironcrane', 'bastion', 5), mkUnit('K-99 Fort', 'bulwark', 'bastion', 4), mkUnit('DK-7 Rig', 'ironcrane', 'viper', 4)] },
    { id: 'lyra', tier: 'Silver', rank: 12, name: 'Lyra', title: 'Volt Strategist', portrait: 'mara', arena: 'colosseum', ai: 'rival', rewardCR: 620, rewardScrap: 16, xpReward: 112, squad: [mkUnit('K-99 Storm', 'spark', 'volt', 5, { lArm: 'apex_larm' }), mkUnit('NV-8 Pulse', 'specter', 'volt', 5), mkUnit('MED-3 Care', 'aegis', 'bastion', 4)] },

    // TIER 4: GOLD CIRCUIT (3v3 Elite)
    { id: 'zero_k', tier: 'Gold', rank: 13, name: 'Kuro', title: 'Shadow Tactician', portrait: 'torque', arena: 'colosseum', ai: 'rival', rewardCR: 680, rewardScrap: 18, xpReward: 122, squad: [mkUnit('NV-8 Eclipse', 'specter', 'phantom', 6), mkUnit('NV-8 Mirage', 'specter', 'viper', 5), mkUnit('VX-9 Edge', 'apex', 'phantom', 5)] },
    { id: 'elena', tier: 'Gold', rank: 14, name: 'Elena', title: 'Harbor Admiral', portrait: 'clerk', arena: 'harbor', ai: 'rival', rewardCR: 740, rewardScrap: 20, xpReward: 132, squad: [mkUnit('K-99 Dread', 'bulwark', 'bastion', 6), mkUnit('DK-7 Anchor', 'ironcrane', 'bastion', 6), mkUnit('MED-3 Siren', 'aegis', 'volt', 6)] },
    { id: 'ryo', tier: 'Gold', rank: 15, name: 'Ryo', title: 'Thunder Striker', portrait: 'jax', arena: 'street', ai: 'rival', rewardCR: 800, rewardScrap: 22, xpReward: 145, squad: [mkUnit('K-99 Flash', 'spark', 'volt', 6, { legs: 'strider_legs' }), mkUnit('K-99 Gale', 'strider', 'volt', 6), mkUnit('VX-9 Volt', 'apex', 'volt', 6)] },
    { id: 'drlin_ex', tier: 'Gold', rank: 16, name: 'Dr. Lin', title: 'Chief Engineer', portrait: 'drlin', arena: 'colosseum', ai: 'rival', rewardCR: 880, rewardScrap: 24, xpReward: 160, squad: [mkUnit('K-99 Proto-A', 'spark', 'volt', 7, { optic: 'apex_optic' }), mkUnit('K-99 Proto-B', 'bulwark', 'bastion', 7), mkUnit('MED-3 Lab', 'aegis', 'phantom', 7)] },

    // TIER 5: APEX CHAMPIONSHIP
    { id: 'mara_ex', tier: 'Apex', rank: 17, name: 'Mara', title: 'Master Mechanic', portrait: 'mara', arena: 'street', ai: 'rival', rewardCR: 960, rewardScrap: 26, xpReward: 175, squad: [mkUnit('Custom-X1', 'spark', 'volt', 7, { lArm: 'apex_larm', legs: 'strider_legs' }), mkUnit('Custom-X2', 'bulwark', 'bastion', 7, { rArm: 'ironcrane_rarm' }), mkUnit('Custom-X3', 'aegis', 'phantom', 7)] },
    { id: 'vex', tier: 'Apex', rank: 18, name: 'Vex', title: 'Colosseum Champion', portrait: 'vex', arena: 'colosseum', ai: 'rival', rewardCR: 1100, rewardScrap: 30, xpReward: 200, unlockSlot: 3, unlockMemory: 'phantom', squad: [mkUnit('VX-9 Apex', 'apex', 'phantom', 8), mkUnit('NV-8 Shade', 'specter', 'viper', 7), mkUnit('MED-3 Guard', 'aegis', 'bastion', 7)] },
    { id: 'vex_crown', tier: 'Apex', rank: 19, name: 'Champion Vex', title: 'Grand Finals', portrait: 'vex', arena: 'colosseum', ai: 'rival', rewardCR: 1350, rewardScrap: 35, xpReward: 240, squad: [mkUnit('VX-9 Crown', 'apex', 'phantom', 9), mkUnit('VX-9 Nova', 'apex', 'volt', 8, { rArm: 'spark_rarm' }), mkUnit('NV-8 Phantom', 'specter', 'phantom', 8)] },

    // POST-GAME SECRET BOSSES
    { id: 'boss_aegis', tier: 'Secret', rank: 20, name: 'Aegis Protocol', title: 'Secret Boss I', portrait: 'drlin', arena: 'harbor', ai: 'rival', rewardCR: 1600, rewardScrap: 45, xpReward: 280, squad: [mkUnit('AEGIS-OMEGA', 'aegis', 'bastion', 9, { rArm: 'apex_rarm' }), mkUnit('BULWARK-X', 'bulwark', 'bastion', 9), mkUnit('IRON-PRIME', 'ironcrane', 'bastion', 9)] },
    { id: 'boss_volt', tier: 'Secret', rank: 21, name: 'Azure Overlord', title: 'Secret Boss II', portrait: 'kai', arena: 'street', ai: 'rival', rewardCR: 1850, rewardScrap: 55, xpReward: 320, squad: [mkUnit('AZURE ECLIPSE', 'spark', 'volt', 10, { lArm: 'apex_larm', legs: 'strider_legs' }), mkUnit('STRIDER-Z', 'strider', 'volt', 10), mkUnit('SPECTER-Z', 'specter', 'phantom', 9)] },
    { id: 'boss_apex', tier: 'Secret', rank: 22, name: 'Apex Sovereign', title: 'True Final Boss', portrait: 'vex', arena: 'colosseum', ai: 'rival', rewardCR: 2500, rewardScrap: 80, xpReward: 420, squad: [mkUnit('VX-9 SOVEREIGN', 'apex', 'phantom', 10), mkUnit('VX-9 VALKYRIE', 'apex', 'volt', 10, { lArm: 'spark_larm' }), mkUnit('NV-8 ZERO', 'specter', 'viper', 10)] }
  ];

  // Register all 22 rivals inside OPPONENTS so battle engine can launch any of them seamlessly!
  RANK_LADDER.forEach((r) => {
    if (!OPPONENTS[r.id]) {
      OPPONENTS[r.id] = {
        ...r,
        introLines: [
          { speaker: r.name, portrait: r.portrait, text: `Rank #${r.rank} (${r.tier} Circuit) — ${r.title}! Ready your X Droids, Kai!` }
        ],
        rematchLines: [
          { speaker: r.name, portrait: r.portrait, text: `Back for another ${r.tier} Circuit X-Clash? Let's fire up the arena!` }
        ]
      };
    } else {
      OPPONENTS[r.id].tier = r.tier;
      OPPONENTS[r.id].rank = r.rank;
      OPPONENTS[r.id].rewardScrap = r.rewardScrap;
    }
  });

  // 15-Floor Sky-Tower Gauntlet
  const SKY_TOWER_FLOORS = Array.from({ length: 15 }, (_, idx) => {
    const fl = idx + 1;
    const arenas = ['street', 'harbor', 'colosseum'];
    const seriesPool = ['rusthound', 'spark', 'bulwark', 'strider', 'ironcrane', 'aegis', 'specter', 'apex'];
    const memPool = ['volt', 'bastion', 'viper', 'phantom'];
    const count = fl <= 2 ? 1 : fl <= 5 ? 2 : 3;
    const squad = Array.from({ length: count }, (__, u) => {
      const s = seriesPool[Math.min(seriesPool.length - 1, Math.floor((fl + u * 2) / 2))];
      const m = memPool[(fl + u) % memPool.length];
      return mkUnit(`Tower-${fl}${String.fromCharCode(65 + u)}`, s, m, Math.min(10, Math.ceil(fl * 0.7)));
    });
    const isBoss = fl % 5 === 0;
    const id = 'tower_' + fl;
    const opp = {
      id,
      floor: fl,
      isTower: true,
      name: isBoss ? `Tower Guardian F${fl}` : `Sky-Tower F${fl}`,
      title: isBoss ? 'Apex Floor Boss' : `Floor ${fl} Gauntlet`,
      portrait: isBoss ? 'vex' : (fl % 2 === 0 ? 'torque' : 'jax'),
      arena: arenas[(fl - 1) % 3],
      ai: fl >= 6 ? 'rival' : 'bruiser',
      rewardCR: 180 + fl * 95 + (isBoss ? 300 : 0),
      rewardScrap: 5 + fl * 3 + (isBoss ? 12 : 0),
      xpReward: 40 + fl * 20,
      guaranteedPart: fl === 5 ? 'strider_legs' : fl === 10 ? 'specter_optic' : fl === 15 ? 'apex_larm' : null,
      squad
    };
    OPPONENTS[id] = opp;
    return opp;
  });

  // 6 Repeatable Bounty Contracts
  const BOUNTIES = [
    { id: 'bounty_park', name: 'Park Rogue Patrol', arena: 'street', difficulty: 'Easy', rewardCR: 240, rewardScrap: 8, targetOpp: 'milo', desc: 'Clear rogue scrap bots on Sky-Park Court.' },
    { id: 'bounty_harbor', name: 'Harbor Heavy Crane', arena: 'harbor', difficulty: 'Medium', rewardCR: 380, rewardScrap: 12, targetOpp: 'torque', desc: 'Defeat heavy Treads squad at Azure Harbor.' },
    { id: 'bounty_speed', name: 'Jetstream Intercept', arena: 'street', difficulty: 'Medium', rewardCR: 440, rewardScrap: 14, targetOpp: 'sora', desc: 'Outpace high-speed Hover frames in 2v2.' },
    { id: 'bounty_medic', name: 'Aegis Shield Breaker', arena: 'colosseum', difficulty: 'Hard', rewardCR: 580, rewardScrap: 18, targetOpp: 'yumi', desc: 'Break through an Aegis repair-wall squad.' },
    { id: 'bounty_phantom', name: 'Phantom Syndicate', arena: 'colosseum', difficulty: 'Elite', rewardCR: 760, rewardScrap: 24, targetOpp: 'zero_k', desc: 'Shut down a full Specter/Apex stealth team.' },
    { id: 'bounty_apex', name: 'Grand Champion Rematch', arena: 'colosseum', difficulty: 'Apex', rewardCR: 1150, rewardScrap: 35, targetOpp: 'vex_crown', desc: 'Best Champion Vex in a full-power 3v3 clash.' }
  ];

  // 5 Exploration & Progression Side Quests
  const SIDE_QUESTS = [
    { id: 'q_caches', title: 'Aeria Coast Scavenger', desc: 'Open all 4 hidden Credit caches in Aeria Coast.', rewardCR: 300, rewardScrap: 12, check: (st) => Object.keys(st.openedChests || {}).length >= 4 },
    { id: 'q_forge', title: 'First Forge Tune-Up', desc: 'Upgrade any X-Part to Lv.3 in Mara\'s Hangar.', rewardCR: 250, rewardScrap: 10, check: (st) => Object.values(st.partLevels || {}).some((lv) => lv >= 3) },
    { id: 'q_silver', title: 'Silver Circuit Contender', desc: 'Defeat at least 8 rivals on the Rank Ladder.', rewardCR: 500, rewardScrap: 20, check: (st) => RANK_LADDER.filter((r) => st.defeated && st.defeated[r.id]).length >= 8 },
    { id: 'q_tower5', title: 'Sky-Tower Climber', desc: 'Clear Floor 5 of the 15-Floor Sky-Tower.', rewardCR: 600, rewardScrap: 25, check: (st) => (st.towerFloor || 0) >= 5 },
    { id: 'q_champion', title: 'Apex Legend', desc: 'Defeat Champion Vex & clear Sky-Tower Floor 10.', rewardCR: 1500, rewardScrap: 60, check: (st) => !!(st.defeated && st.defeated.vex) && (st.towerFloor || 0) >= 10 }
  ];

  global.XD_DATA = {
    RARITY_COLOR,
    SET_SKILLS,
    XPARTS,
    XPARTS_BY_ID,
    XMEMORIES,
    ARENAS,
    OPPONENTS,
    RANK_LADDER,
    SKY_TOWER_FLOORS,
    BOUNTIES,
    SIDE_QUESTS,
    STARTERS,
    MAPS,
    getUpgradeCost,
    getUpgradedPart
  };
})(window);
