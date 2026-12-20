// X Droids — Studio-Sampled MP3 Music Engine + Punchy Layered SFX
(function (global) {
  'use strict';

  const TRACK_URLS = {
    town: 'assets/audio/town.mp3',
    world: 'assets/audio/town.mp3',
    hangar: 'assets/audio/hangar.mp3',
    battle: 'assets/audio/battle.mp3',
    boss: 'assets/audio/boss.mp3'
  };

  class ModernAnimeAudio {
    constructor() {
      this.ctx = null;
      this.sfxGain = null;
      this.muted = false;
      this.currentTrack = null;
      this.players = {};
      this.activeAudio = null;
      this.bgmVolume = 0.46;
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
            this.sfxGain.gain.value = this.muted ? 0 : 0.72;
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
        this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
      }
      Object.values(this.players).forEach((el) => {
        el.muted = this.muted;
        if (!this.muted && el === this.activeAudio && el.paused) {
          try { const p = el.play(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) {}
        }
      });
    }

    startMusic(track = 'town') {
      const key = TRACK_URLS[track] ? track : 'town';
      const canonical = key === 'world' ? 'town' : key;
      if (this.currentTrack === canonical && this.activeAudio) {
        if (!this.muted && this.activeAudio.paused && this.unlocked) {
          try { const p = this.activeAudio.play(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) {}
        }
        return;
      }
      this.currentTrack = canonical;

      // Fade out previous track smoothly
      if (this.activeAudio) {
        const prev = this.activeAudio;
        try {
          prev.pause();
          prev.currentTime = 0;
        } catch (e) {}
      }

      if (!this.players[canonical]) {
        const el = new Audio(TRACK_URLS[canonical]);
        el.loop = true;
        el.preload = 'auto';
        el.volume = this.bgmVolume;
        el.muted = this.muted;
        this.players[canonical] = el;
      }
      const next = this.players[canonical];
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
        g.gain.linearRampToValueAtTime(vol, now + Math.min(0.012, dur * 0.2));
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

    playSfx(name) {
      this.unlock();
      if (this.muted || !this.ctx) return;
      switch (name) {
        case 'click':
        case 'ui':
          this.tone(760, 0.048, 'sine', 0.16, 0, 1140);
          break;
        case 'snap':
        case 'equip':
          this.tone(420, 0.055, 'triangle', 0.18, 0, 740);
          this.tone(980, 0.11, 'sine', 0.22, 0.04, 1480);
          this.noise(0.032, 0.12, 0.015, 2600);
          break;
        case 'forge':
        case 'upgrade':
          this.noise(0.05, 0.18, 0, 3200);
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.2, i * 0.05, f * 1.03));
          this.tone(1567.98, 0.28, 'sine', 0.18, 0.26);
          break;
        case 'ready':
        case 'atb':
          this.tone(880, 0.08, 'sine', 0.16, 0);
          this.tone(1318.5, 0.14, 'triangle', 0.2, 0.06);
          break;
        case 'charge':
          this.tone(240, 0.16, 'triangle', 0.18, 0, 720);
          this.tone(480, 0.2, 'sine', 0.14, 0.04, 1280);
          break;
        case 'lockon':
          this.tone(1320, 0.055, 'square', 0.12, 0, 1320);
          this.tone(1760, 0.09, 'square', 0.14, 0.065, 1980);
          break;
        case 'laser':
          this.tone(1480, 0.26, 'sawtooth', 0.16, 0, 320);
          this.tone(920, 0.24, 'sine', 0.16, 0.03, 180);
          this.noise(0.18, 0.14, 0.02, 2400);
          break;
        case 'missile':
          this.noise(0.18, 0.16, 0, 1400);
          this.tone(360, 0.14, 'sawtooth', 0.14, 0, 140);
          this.tone(130, 0.16, 'triangle', 0.24, 0.14, 48);
          this.noise(0.14, 0.24, 0.14, 650);
          break;
        case 'explosion':
          this.noise(0.32, 0.34, 0, 420);
          this.tone(180, 0.28, 'sawtooth', 0.28, 0, 36);
          this.tone(92, 0.32, 'triangle', 0.3, 0.03, 28);
          break;
        case 'cutin':
          this.noise(0.14, 0.24, 0, 3200);
          this.tone(1100, 0.16, 'sawtooth', 0.16, 0, 2600);
          this.tone(180, 0.18, 'triangle', 0.28, 0.02, 72);
          break;
        case 'slash':
        case 'melee':
          this.noise(0.12, 0.24, 0, 1800);
          this.tone(920, 0.11, 'sawtooth', 0.18, 0, 210);
          this.tone(150, 0.14, 'triangle', 0.22, 0.03, 58);
          break;
        case 'beam':
        case 'ranged':
        case 'cannon':
          this.tone(680, 0.18, 'sawtooth', 0.18, 0, 180);
          this.tone(1240, 0.14, 'sine', 0.15, 0.02, 420);
          this.noise(0.14, 0.18, 0.02, 1100);
          break;
        case 'shield':
        case 'support':
        case 'heal':
          this.tone(523.25, 0.14, 'sine', 0.18, 0);
          this.tone(659.25, 0.16, 'sine', 0.18, 0.06);
          this.tone(1046.5, 0.22, 'triangle', 0.2, 0.12);
          break;
        case 'crit':
          this.tone(128, 0.26, 'sawtooth', 0.32, 0, 38);
          this.noise(0.16, 0.28, 0, 700);
          this.tone(1568, 0.18, 'triangle', 0.2, 0.02, 2093);
          break;
        case 'partBreak':
        case 'break':
          this.noise(0.24, 0.3, 0, 500);
          this.tone(340, 0.18, 'sawtooth', 0.24, 0, 74);
          break;
        case 'hit':
          this.tone(165, 0.1, 'triangle', 0.24, 0, 55);
          this.noise(0.08, 0.18, 0, 850);
          break;
        case 'overdrive':
          [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.16, 'sawtooth', 0.16, i * 0.045, f * 1.06));
          this.noise(0.2, 0.22, 0.16, 1600);
          break;
        case 'loot':
        case 'chest':
          [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, i * 0.07));
          this.tone(1760, 0.32, 'sine', 0.18, 0.28);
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
