// X Droids — Authentic 32-Bit GBA CrossBattles MP3 Music Engine + Signature SFX
(function (global) {
  'use strict';

  const TRACK_URLS = {
    intro_hype: 'assets/audio/intro_hype.mp3',
    town: 'assets/audio/town.mp3',
    world: 'assets/audio/town.mp3',
    hangar: 'assets/audio/hangar.mp3',
    crossbattle: 'assets/audio/crossbattle.mp3',
    battle: 'assets/audio/crossbattle.mp3',
    boss: 'assets/audio/crossbattle.mp3'
  };

  class ModernAnimeAudio {
    constructor() {
      this.ctx = null;
      this.sfxGain = null;
      this.muted = false;
      this.currentTrack = null;
      this.players = {};
      this.activeAudio = null;
      this.bgmVolume = 0.48;
      this.unlocked = false;
    }

    unlock() {
      this.unlocked = true;
      try {
        if (!this.ctx) {
          const AC = global.AudioContext || global.webkitAudioContext;
          if (AC) {
            this.ctx = new AC();
            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = this.muted ? 0 : 0.76;
            this.sfxGain.connect(this.ctx.destination);
          }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          try { const r = this.ctx.resume(); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch (e) {}
        }
        if (this.activeAudio && this.activeAudio.paused && !this.muted) {
          try { const p = this.activeAudio.play(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) {}
        }
      } catch (e) {}
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : 0.76, this.ctx.currentTime, 0.02);
      }
      Object.values(this.players).forEach((el) => {
        el.muted = this.muted;
        if (!this.muted && el === this.activeAudio && el.paused) {
          try { const p = el.play(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) {}
        }
      });
    }

    startMusic(track = 'town', restart = false) {
      const key = TRACK_URLS[track] ? track : 'town';
      const canonical =
        key === 'world' ? 'town' :
        (key === 'battle' || key === 'boss') ? 'crossbattle' :
        key;

      if (!restart && this.currentTrack === canonical && this.activeAudio) {
        if (!this.muted && this.activeAudio.paused && this.unlocked) {
          try { const p = this.activeAudio.play(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) {}
        }
        return;
      }
      this.currentTrack = canonical;

      if (this.activeAudio) {
        try {
          this.activeAudio.pause();
          this.activeAudio.currentTime = 0;
        } catch (e) {}
      }

      if (!this.players[canonical]) {
        const el = new Audio(TRACK_URLS[canonical]);
        el.loop = canonical !== 'intro_hype';
        el.preload = 'auto';
        el.volume = this.bgmVolume;
        el.muted = this.muted;
        this.players[canonical] = el;
      }
      const next = this.players[canonical];
      try { next.currentTime = 0; } catch (e) {}
      next.volume = this.bgmVolume;
      next.muted = this.muted;
      this.activeAudio = next;
      if (!this.muted && this.unlocked) {
        try { const p = next.play(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) {}
      }
    }

    stopMusic() {
      if (this.activeAudio) {
        try { this.activeAudio.pause(); } catch (e) {}
      }
      this.currentTrack = null;
    }

    tone(freq, dur, type = 'triangle', vol = 0.2, delay = 0, slideTo = null) {
      if (this.muted || !this.ctx || !this.sfxGain) return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(30, freq), now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(vol, now + Math.min(0.008, dur * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (e) {}
    }

    noise(dur, vol = 0.16, delay = 0, hpFreq = 900) {
      if (this.muted || !this.ctx || !this.sfxGain) return;
      try {
        const sr = this.ctx.sampleRate;
        const len = Math.max(1, Math.floor(sr * dur));
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.35);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'highpass';
        filt.frequency.value = hpFreq;
        const g = this.ctx.createGain();
        const now = this.ctx.currentTime + delay;
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(filt);
        filt.connect(g);
        g.connect(this.sfxGain);
        src.start(now);
      } catch (e) {}
    }

    // Iconic 32-bit GBA CrossBattle HP-tube drain pitch-down zip/tick SFX
    playHpDrainSfx(durationMs = 420) {
      this.unlock();
      if (this.muted || !this.ctx || !this.sfxGain) return;
      const durSec = Math.max(0.18, Math.min(1.1, durationMs / 1000));
      const ticks = Math.max(7, Math.min(20, Math.round(durSec / 0.032)));
      const step = durSec / ticks;
      for (let i = 0; i < ticks; i++) {
        const frac = i / Math.max(1, ticks - 1);
        const freq = 1240 * Math.pow(0.28, frac);
        this.tone(freq, step * 0.72, 'square', 0.11, i * step, freq * 0.86);
        this.tone(freq * 0.5, step * 0.65, 'triangle', 0.08, i * step);
      }
    }

    playSfx(name) {
      this.unlock();
      if (this.muted || !this.ctx) return;
      switch (name) {
        case 'reticle':
        case 'chirp':
          // Crisp high-pitched electronic GBA targeting reticle chirp
          this.tone(1540, 0.032, 'square', 0.13, 0, 2240);
          this.tone(2240, 0.036, 'triangle', 0.11, 0.024, 2680);
          break;
        case 'whoosh':
        case 'pew':
          // Punchy short synth shot SFX when firing
          this.tone(1280, 0.11, 'sawtooth', 0.17, 0, 260);
          this.tone(860, 0.09, 'square', 0.12, 0.015, 190);
          this.noise(0.085, 0.15, 0, 1900);
          break;
        case 'introHit':
          // Golden AI Core arcade intro chime + punchy hit
          this.tone(140, 0.22, 'triangle', 0.30, 0, 52);
          this.noise(0.09, 0.20, 0, 2200);
          [587.33, 880, 1174.66, 1760].forEach((f, i) => {
            this.tone(f, 0.24, 'triangle', 0.16, i * 0.035, f * 1.02);
          });
          break;
        case 'montageCut':
          // Kinetic white-silhouette snap cut
          this.noise(0.075, 0.20, 0, 2400);
          this.tone(920, 0.065, 'square', 0.13, 0, 340);
          this.tone(160, 0.09, 'triangle', 0.22, 0.01, 64);
          break;
        case 'whiteFlash':
          // Sharp anime white-flash climax crash
          this.noise(0.42, 0.26, 0, 1400);
          [587.33, 739.99, 880, 1174.66, 1760].forEach((f) => {
            this.tone(f, 0.48, 'triangle', 0.13, 0);
          });
          break;
        case 'click':
        case 'ui':
          this.tone(820, 0.042, 'square', 0.11, 0, 1280);
          break;
        case 'snap':
        case 'equip':
          this.tone(420, 0.055, 'triangle', 0.18, 0, 740);
          this.tone(980, 0.11, 'sine', 0.22, 0.04, 1480);
          this.noise(0.032, 0.12, 0.015, 2600);
          break;
        case 'ready':
        case 'atb':
          this.tone(980, 0.065, 'square', 0.12, 0);
          this.tone(1480, 0.11, 'triangle', 0.18, 0.05);
          break;
        case 'lockon':
          this.tone(1480, 0.045, 'square', 0.12, 0, 1480);
          this.tone(1980, 0.075, 'square', 0.14, 0.055, 2240);
          break;
        case 'laser':
          this.tone(1520, 0.18, 'sawtooth', 0.16, 0, 320);
          this.tone(940, 0.16, 'square', 0.13, 0.02, 190);
          this.noise(0.12, 0.14, 0.01, 2200);
          break;
        case 'missile':
          this.noise(0.15, 0.18, 0, 1400);
          this.tone(420, 0.12, 'sawtooth', 0.15, 0, 140);
          this.tone(140, 0.14, 'triangle', 0.24, 0.11, 48);
          break;
        case 'slash':
        case 'melee':
          this.noise(0.10, 0.24, 0, 1900);
          this.tone(1040, 0.095, 'sawtooth', 0.18, 0, 220);
          this.tone(160, 0.12, 'triangle', 0.22, 0.025, 58);
          break;
        case 'crunch':
        case 'hit':
          // Crunchy lo-fi GBA impact burst
          this.noise(0.11, 0.26, 0, 620);
          this.tone(195, 0.095, 'sawtooth', 0.24, 0, 52);
          this.tone(110, 0.12, 'triangle', 0.26, 0.01, 38);
          break;
        case 'crit':
          this.noise(0.16, 0.30, 0, 580);
          this.tone(150, 0.22, 'sawtooth', 0.32, 0, 38);
          this.tone(1760, 0.14, 'square', 0.16, 0.015, 2349);
          break;
        case 'partBreak':
        case 'break':
        case 'explosion':
          // Chunky retro POOF / part-break explosion burst
          this.noise(0.28, 0.34, 0, 380);
          this.tone(240, 0.22, 'sawtooth', 0.28, 0, 42);
          this.tone(105, 0.28, 'triangle', 0.30, 0.02, 28);
          break;
        case 'coreOverload':
        case 'overload':
          // Rapid chain-reaction Core Overload explosions!
          [0, 0.14, 0.28, 0.42, 0.58].forEach((d, idx) => {
            const isFinal = idx === 4;
            this.noise(isFinal ? 0.44 : 0.18, isFinal ? 0.38 : 0.28, d, isFinal ? 280 : 480 + idx * 90);
            this.tone(isFinal ? 165 : 260 - idx * 25, isFinal ? 0.38 : 0.16, 'sawtooth', isFinal ? 0.34 : 0.24, d, 32);
            this.tone(isFinal ? 82 : 120, isFinal ? 0.42 : 0.18, 'triangle', 0.30, d + 0.015, 24);
          });
          break;
        case 'shield':
        case 'support':
        case 'heal':
          this.tone(523.25, 0.12, 'sine', 0.18, 0);
          this.tone(659.25, 0.14, 'sine', 0.18, 0.05);
          this.tone(1046.5, 0.18, 'triangle', 0.2, 0.10);
          break;
        case 'miss':
          this.tone(620, 0.07, 'triangle', 0.13, 0, 980);
          break;
        case 'victory':
          [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5].forEach((f, i) => {
            this.tone(f, i === 5 ? 0.42 : 0.14, 'triangle', 0.22, i * 0.11);
            this.tone(f * 0.5, i === 5 ? 0.42 : 0.14, 'sine', 0.14, i * 0.11);
          });
          break;
        case 'defeat':
          [392, 349.23, 311.13, 261.63].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.18, i * 0.16));
          break;
        case 'door':
          this.tone(330, 0.08, 'sine', 0.15, 0, 520);
          this.tone(520, 0.1, 'sine', 0.14, 0.06, 660);
          break;
        case 'step':
          this.tone(170, 0.024, 'sine', 0.05, 0, 115);
          break;
        default:
          this.tone(600, 0.055, 'sine', 0.13);
      }
    }
  }

  global.XD_AUDIO = new ModernAnimeAudio();
})(window);
