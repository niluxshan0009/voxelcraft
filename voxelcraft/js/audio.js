/* ==========================================================================
   audio.js – all sound effects synthesised live with the Web Audio API
              (no external files): blocks, bullet impacts, footsteps, water,
              6 weapons, explosions, thunder, cooking sizzle, aircraft & mobs
   ========================================================================== */
'use strict';

const MATERIAL_SOUNDS = Object.freeze({
  grass:  { type: 'bandpass', freq: 1300, q: 0.7, dur: 0.12, gain: 0.9 },
  dirt:   { type: 'bandpass', freq: 800,  q: 0.8, dur: 0.12, gain: 0.9 },
  leaves: { type: 'highpass', freq: 1500, q: 0.6, dur: 0.14, gain: 0.7 },
  stone:  { type: 'bandpass', freq: 2600, q: 1.8, dur: 0.07, gain: 1.0, thump: 180 },
  wood:   { type: 'lowpass',  freq: 1000, q: 2.0, dur: 0.09, gain: 1.0, thump: 140 },
  sand:   { type: 'highpass', freq: 2200, q: 0.5, dur: 0.16, gain: 0.6 },
  glass:  { type: 'highpass', freq: 3500, q: 1.0, dur: 0.06, gain: 0.7, thump: 600 },
  water:  { type: 'lowpass',  freq: 900,  q: 1.0, dur: 0.25, gain: 0.8 },
});

const HEARING_DISTANCE = 36;
const MASTER_VOLUME = 0.6;

class SoundManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.listener = { x: 0, y: 0, z: 0, yaw: 0 };
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.connect(this.ctx.destination);
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
    this.master.connect(compressor);

    const length = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
    return this.muted;
  }

  setListener(position, yaw) {
    this.listener.x = position.x;
    this.listener.y = position.y;
    this.listener.z = position.z;
    this.listener.yaw = yaw;
  }

  output(position, volume = 1) {
    if (!this.ctx || this.muted) return null;
    const gain = this.ctx.createGain();
    let g = volume;

    if (position) {
      const L = this.listener;
      const dx = position.x - L.x, dy = position.y - L.y, dz = position.z - L.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > HEARING_DISTANCE) return null;
      g *= Math.pow(1 - dist / HEARING_DISTANCE, 1.5);

      if (this.ctx.createStereoPanner && dist > 0.5) {
        const panner = this.ctx.createStereoPanner();
        const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw);
        panner.pan.value = Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist)) * 0.8;
        gain.connect(panner);
        panner.connect(this.master);
      } else {
        gain.connect(this.master);
      }
    } else {
      gain.connect(this.master);
    }
    gain.gain.value = g;
    return gain;
  }

  /* ------------------------------------------------------------ primitives */

  noiseBurst(dest, { type, freq, freqEnd, q = 1, dur, gain, delay = 0, attack = 0.004 }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter).connect(env).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  tone(dest, { type = 'sine', freq, freqEnd, dur, gain, delay = 0, attack = 0.004 }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(env).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  material(blockId) {
    const def = BLOCK_DEFS[blockId];
    return MATERIAL_SOUNDS[(def && def.sound) || 'stone'];
  }

  /* ------------------------------------------------- block & player sounds */

  playBreak(blockId, position) {
    const out = this.output(position, 0.9);
    if (!out) return;
    const m = this.material(blockId);
    const j = 0.85 + Math.random() * 0.3;
    this.noiseBurst(out, { type: m.type, freq: m.freq * j, q: m.q, dur: m.dur * 2.2, gain: m.gain });
    this.noiseBurst(out, { type: m.type, freq: m.freq * j * 0.7, q: m.q, dur: m.dur * 1.5, gain: m.gain * 0.6, delay: 0.05 });
    if (m.thump) this.tone(out, { type: 'triangle', freq: m.thump * j, freqEnd: m.thump * 0.5, dur: 0.12, gain: 0.5 });
    if (blockId === BLOCK.GLASS) {
      for (let i = 0; i < 6; i++) {
        this.tone(out, { freq: 2500 + Math.random() * 3000, dur: 0.15 + Math.random() * 0.2, gain: 0.12, delay: i * 0.03 });
      }
    }
  }

  playBulletImpact(blockId, position) {
    const out = this.output(position, 0.62);
    if (!out) return;
    const def = BLOCK_DEFS[blockId];
    const sndType = (def && def.sound) || 'stone';
    const m = this.material(blockId);

    this.noiseBurst(out, { type: m.type, freq: m.freq * (1.1 + Math.random() * 0.3), q: m.q, dur: 0.08, gain: 0.88, attack: 0.001 });
    this.tone(out, { type: 'triangle', freq: 320 + Math.random() * 140, freqEnd: 95, dur: 0.055, gain: 0.45, attack: 0.001 });

    // Surface-specific impact layer: ricochet whine on stone/metal, splash on water, shatter on glass
    if (sndType === 'stone' && Math.random() < 0.55) {
      const ricF = 2400 + Math.random() * 1600;
      this.tone(out, { type: 'sine', freq: ricF, freqEnd: ricF * 0.38, dur: 0.14, gain: 0.22, delay: 0.01 });
    } else if (sndType === 'glass') {
      this.tone(out, { type: 'sine', freq: 4200, freqEnd: 2600, dur: 0.12, gain: 0.28, attack: 0.001 });
    } else if (sndType === 'water') {
      this.noiseBurst(out, { type: 'lowpass', freq: 1400, freqEnd: 350, q: 1.0, dur: 0.18, gain: 0.65 });
    }
  }

  playPlace(blockId, position) {
    const out = this.output(position, 0.8);
    if (!out) return;
    const m = this.material(blockId);
    this.noiseBurst(out, { type: m.type, freq: m.freq * (0.9 + Math.random() * 0.2), q: m.q, dur: m.dur * 1.2, gain: m.gain * 0.8 });
    this.tone(out, { type: 'triangle', freq: 160, freqEnd: 70, dur: 0.1, gain: 0.45 });
  }

  playStep(blockId) {
    const out = this.output(null, 0.22);
    if (!out) return;
    const m = this.material(blockId);
    this.noiseBurst(out, { type: m.type, freq: m.freq * (0.8 + Math.random() * 0.4), q: m.q, dur: m.dur, gain: m.gain });
  }

  playJump() {
    const out = this.output(null, 0.22);
    if (!out) return;
    this.noiseBurst(out, { type: 'bandpass', freq: 500, freqEnd: 1400, q: 1.2, dur: 0.12, gain: 0.6 });
  }

  playLand(blockId) {
    const out = this.output(null, 0.52);
    if (!out) return;
    const m = this.material(blockId);
    this.noiseBurst(out, { type: m.type, freq: m.freq * 0.8, q: m.q, dur: m.dur * 1.5, gain: m.gain });
    this.tone(out, { type: 'sine', freq: 125, freqEnd: 46, dur: 0.16, gain: 0.68 });
  }

  playSplash(big) {
    const out = this.output(null, big ? 0.7 : 0.3);
    if (!out) return;
    this.noiseBurst(out, { type: 'lowpass', freq: 2000, freqEnd: 300, q: 1, dur: big ? 0.5 : 0.3, gain: 1 });
    this.noiseBurst(out, { type: 'highpass', freq: 3000, q: 0.7, dur: 0.2, gain: 0.3, delay: 0.03 });
  }

  playPlayerHurt() {
    const out = this.output(null, 0.75);
    if (!out) return;
    this.tone(out, { type: 'sawtooth', freq: 210, freqEnd: 95, dur: 0.18, gain: 0.55 });
    this.noiseBurst(out, { type: 'lowpass', freq: 900, freqEnd: 250, q: 1.2, dur: 0.16, gain: 0.7 });
  }

  playEnginePulse(vehicleType) {
    const out = this.output(null, 0.22);
    if (!out) return;
    if (vehicleType === 'helicopter') {
      this.noiseBurst(out, { type: 'lowpass', freq: 240, freqEnd: 95, q: 1.5, dur: 0.11, gain: 0.8, attack: 0.01 });
    } else {
      this.tone(out, { type: 'sawtooth', freq: 105, freqEnd: 112, dur: 0.13, gain: 0.35, attack: 0.02 });
    }
  }

  playLootCrate() {
    const out = this.output(null, 0.55);
    if (!out) return;
    this.tone(out, { type: 'triangle', freq: 520, freqEnd: 780, dur: 0.12, gain: 0.5 });
    this.tone(out, { type: 'triangle', freq: 780, freqEnd: 1170, dur: 0.18, gain: 0.55, delay: 0.09 });
  }

  playSizzle() {
    const out = this.output(null, 0.5);
    if (!out) return;
    this.noiseBurst(out, { type: 'bandpass', freq: 3600, freqEnd: 2200, q: 0.9, dur: 0.55, gain: 0.75, attack: 0.04 });
    this.tone(out, { type: 'triangle', freq: 660, freqEnd: 990, dur: 0.16, gain: 0.4, delay: 0.35 });
  }

  playThunder() {
    const out = this.output(null, 0.85);
    if (!out) return;
    this.noiseBurst(out, { type: 'lowpass', freq: 380, freqEnd: 65, q: 0.9, dur: 1.8, gain: 1.2, attack: 0.02 });
    this.noiseBurst(out, { type: 'bandpass', freq: 900, freqEnd: 140, q: 1.2, dur: 0.9, gain: 0.65, delay: 0.12 });
    this.tone(out, { type: 'sawtooth', freq: 68, freqEnd: 28, dur: 1.4, gain: 0.6, attack: 0.04 });
  }

  playExplosion(position) {
    const out = this.output(position, 1.0);
    if (!out) return;
    this.noiseBurst(out, { type: 'lowpass', freq: 1400, freqEnd: 85, q: 0.8, dur: 0.85, gain: 1.4, attack: 0.002 });
    this.tone(out, { type: 'sine', freq: 115, freqEnd: 26, dur: 0.65, gain: 1.1, attack: 0.002 });
    this.noiseBurst(out, { type: 'bandpass', freq: 2200, freqEnd: 420, q: 1.1, dur: 0.45, gain: 0.7, delay: 0.05 });
  }

  /* --------------------------------------------------- gun & combat sounds */

  playGunshot(weaponId, position = null) {
    const out = this.output(position, 0.95);
    if (!out) return;
    const j = 0.94 + Math.random() * 0.12;

    // 1. Universal deep sub-bass chest punch + mechanical transient click
    this.tone(out, { type: 'sine', freq: 118 * j, freqEnd: 34, dur: 0.13, gain: 0.85, attack: 0.001 });
    this.noiseBurst(out, { type: 'highpass', freq: 3400, q: 1.6, dur: 0.025, gain: 0.48, attack: 0.001 });

    if (weaponId === 'pistol') {
      this.noiseBurst(out, { type: 'bandpass', freq: 1850 * j, freqEnd: 420, q: 0.75, dur: 0.18, gain: 1.15, attack: 0.001 });
      this.tone(out, { type: 'triangle', freq: 270 * j, freqEnd: 58, dur: 0.11, gain: 0.82, attack: 0.001 });
      // Outdoor echo tail
      this.noiseBurst(out, { type: 'lowpass', freq: 950, freqEnd: 260, q: 0.7, dur: 0.24, gain: 0.28, delay: 0.085 });
      this.playShellClink(0.18);
    } else if (weaponId === 'smg') {
      this.noiseBurst(out, { type: 'bandpass', freq: 2500 * j, freqEnd: 680, q: 0.95, dur: 0.11, gain: 0.96, attack: 0.001 });
      this.tone(out, { type: 'triangle', freq: 350 * j, freqEnd: 90, dur: 0.075, gain: 0.7, attack: 0.001 });
      this.noiseBurst(out, { type: 'lowpass', freq: 1100, freqEnd: 300, q: 0.7, dur: 0.18, gain: 0.22, delay: 0.07 });
      this.playShellClink(0.14);
    } else if (weaponId === 'minigun') {
      this.noiseBurst(out, { type: 'bandpass', freq: 2750 * j, freqEnd: 560, q: 0.85, dur: 0.095, gain: 1.05, attack: 0.001 });
      this.tone(out, { type: 'sawtooth', freq: 380 * j, freqEnd: 78, dur: 0.08, gain: 0.78, attack: 0.001 });
      this.tone(out, { type: 'sawtooth', freq: 145, freqEnd: 138, dur: 0.07, gain: 0.35 }); // rotary motor hum
      this.playShellClink(0.12);
    } else if (weaponId === 'shotgun') {
      this.noiseBurst(out, { type: 'lowpass', freq: 2400 * j, freqEnd: 210, q: 0.8, dur: 0.40, gain: 1.45, attack: 0.001 });
      this.tone(out, { type: 'sawtooth', freq: 165 * j, freqEnd: 34, dur: 0.24, gain: 1.05, attack: 0.001 });
      // Outdoor boom echo + pump-action rack chuk-chuk
      this.noiseBurst(out, { type: 'lowpass', freq: 720, freqEnd: 160, q: 0.7, dur: 0.35, gain: 0.42, delay: 0.11 });
      this.noiseBurst(out, { type: 'bandpass', freq: 2600, q: 2.2, dur: 0.06, gain: 0.5, delay: 0.28 });
      this.noiseBurst(out, { type: 'bandpass', freq: 3100, q: 2.2, dur: 0.06, gain: 0.55, delay: 0.36 });
      this.playShellClink(0.40);
    } else if (weaponId === 'sniper' || weaponId === 'goldsniper') {
      const gold = weaponId === 'goldsniper';
      this.noiseBurst(out, { type: 'bandpass', freq: (gold ? 3300 : 2900) * j, freqEnd: 190, q: 0.7, dur: 0.46, gain: 1.5, attack: 0.001 });
      this.tone(out, { type: 'sawtooth', freq: 230 * j, freqEnd: 36, dur: 0.30, gain: 1.15, attack: 0.001 });
      if (gold) {
        this.tone(out, { type: 'sine', freq: 1760, freqEnd: 880, dur: 0.22, gain: 0.35, attack: 0.002 });
      }
      // Canyon echo tail + bolt-action cycle
      this.noiseBurst(out, { type: 'lowpass', freq: 850, freqEnd: 150, q: 0.8, dur: 0.45, gain: 0.45, delay: 0.12 });
      this.noiseBurst(out, { type: 'highpass', freq: 3200, q: 2.0, dur: 0.07, gain: 0.55, delay: 0.42 });
      this.playShellClink(0.48);
    } else if (weaponId === 'rpg') {
      this.noiseBurst(out, { type: 'bandpass', freq: 950 * j, freqEnd: 240, q: 0.8, dur: 0.52, gain: 1.35, attack: 0.008 });
      this.tone(out, { type: 'sawtooth', freq: 145, freqEnd: 48, dur: 0.40, gain: 0.9, attack: 0.008 });
      this.noiseBurst(out, { type: 'highpass', freq: 1800, freqEnd: 600, q: 1.0, dur: 0.45, gain: 0.55, delay: 0.04 });
    } else {
      // Assault rifle
      this.noiseBurst(out, { type: 'bandpass', freq: 2250 * j, freqEnd: 480, q: 0.85, dur: 0.15, gain: 1.15, attack: 0.001 });
      this.tone(out, { type: 'sawtooth', freq: 315 * j, freqEnd: 65, dur: 0.095, gain: 0.82, attack: 0.001 });
      this.noiseBurst(out, { type: 'lowpass', freq: 920, freqEnd: 220, q: 0.7, dur: 0.24, gain: 0.30, delay: 0.08 });
      this.playShellClink(0.16);
    }
  }

  /** Metallic brass shell casing clink as it hits the ground. */
  playShellClink(delay = 0.16) {
    const out = this.output(null, 0.24);
    if (!out) return;
    const f = 4100 + Math.random() * 1100;
    this.tone(out, { type: 'sine', freq: f, freqEnd: f * 0.82, dur: 0.045, gain: 0.42, delay, attack: 0.001 });
    this.tone(out, { type: 'triangle', freq: f * 1.36, freqEnd: f * 1.1, dur: 0.035, gain: 0.28, delay: delay + 0.055, attack: 0.001 });
  }

  playReload() {
    const out = this.output(null, 0.62);
    if (!out) return;
    // 1. Magazine release button + slide out
    this.noiseBurst(out, { type: 'bandpass', freq: 2400, q: 2.5, dur: 0.06, gain: 0.75, delay: 0.04 });
    this.tone(out, { type: 'triangle', freq: 520, freqEnd: 290, dur: 0.08, gain: 0.45, delay: 0.05 });
    // 2. Fresh magazine slap in
    this.noiseBurst(out, { type: 'bandpass', freq: 2900, q: 2.5, dur: 0.07, gain: 0.85, delay: 0.46 });
    this.tone(out, { type: 'triangle', freq: 360, freqEnd: 700, dur: 0.08, gain: 0.5, delay: 0.47 });
    // 3. Bolt / charging handle rack click-clack
    this.noiseBurst(out, { type: 'highpass', freq: 3400, q: 2.2, dur: 0.05, gain: 0.7, delay: 0.78 });
    this.tone(out, { type: 'sine', freq: 820, freqEnd: 1240, dur: 0.045, gain: 0.38, delay: 0.80 });
  }

  playDryFire() {
    const out = this.output(null, 0.45);
    if (!out) return;
    this.noiseBurst(out, { type: 'highpass', freq: 3600, q: 2, dur: 0.03, gain: 0.7 });
  }

  playHitMarker(killed = false, headshot = false) {
    const out = this.output(null, 0.58);
    if (!out) return;
    this.tone(out, { type: 'triangle', freq: 1900, freqEnd: 1250, dur: 0.045, gain: 0.6, attack: 0.001 });
    if (headshot) {
      this.playHeadshotDing();
    } else if (killed) {
      this.tone(out, { type: 'sine', freq: 880, freqEnd: 1320, dur: 0.11, gain: 0.55, delay: 0.03 });
    }
  }

  /** Satisfying metallic "DING!" helmet/bell chime on Headshot or Critical hit. */
  playHeadshotDing() {
    const out = this.output(null, 0.72);
    if (!out) return;
    this.tone(out, { type: 'sine', freq: 2350, freqEnd: 2320, dur: 0.24, gain: 0.68, attack: 0.001 });
    this.tone(out, { type: 'triangle', freq: 3520, freqEnd: 3480, dur: 0.16, gain: 0.42, attack: 0.001 });
  }

  /** Crisp 3D Tactical Sonar Ping sound (Z key). */
  playPing() {
    const out = this.output(null, 0.6);
    if (!out) return;
    this.tone(out, { type: 'sine', freq: 1320, freqEnd: 1760, dur: 0.11, gain: 0.55, attack: 0.002 });
    this.tone(out, { type: 'sine', freq: 1760, freqEnd: 2093, dur: 0.22, gain: 0.48, delay: 0.08, attack: 0.002 });
  }

  /** Sticky C4 placement beep & Detonator clacker click. */
  playC4Beep(detonating = false) {
    const out = this.output(null, 0.62);
    if (!out) return;
    if (detonating) {
      this.noiseBurst(out, { type: 'highpass', freq: 3200, q: 2.2, dur: 0.04, gain: 0.75 });
      this.tone(out, { type: 'square', freq: 1950, freqEnd: 2400, dur: 0.08, gain: 0.55, delay: 0.03 });
    } else {
      this.tone(out, { type: 'square', freq: 1480, freqEnd: 1480, dur: 0.065, gain: 0.45, attack: 0.001 });
    }
  }

  /** Spider-Man Grappling Hook launch & zip sound. */
  playGrapple() {
    const out = this.output(null, 0.65);
    if (!out) return;
    this.noiseBurst(out, { type: 'bandpass', freq: 1800, freqEnd: 3600, q: 1.5, dur: 0.18, gain: 0.85, attack: 0.002 });
    this.tone(out, { type: 'sawtooth', freq: 380, freqEnd: 920, dur: 0.16, gain: 0.5, attack: 0.002 });
  }

  /** Rechargeable Jetpack thruster burst. */
  playJetpackPulse() {
    const out = this.output(null, 0.28);
    if (!out) return;
    this.noiseBurst(out, { type: 'bandpass', freq: 620, freqEnd: 320, q: 0.9, dur: 0.11, gain: 0.85, attack: 0.01 });
    this.tone(out, { type: 'sawtooth', freq: 115, freqEnd: 140, dur: 0.09, gain: 0.35, attack: 0.01 });
  }

  /** Celebratory emote chord chime. */
  playEmote() {
    const out = this.output(null, 0.45);
    if (!out) return;
    this.tone(out, { type: 'triangle', freq: 523.25, freqEnd: 659.25, dur: 0.12, gain: 0.42 });
    this.tone(out, { type: 'triangle', freq: 659.25, freqEnd: 783.99, dur: 0.16, gain: 0.45, delay: 0.09 });
  }

  /** Prop Hunt wrong-prop penalty buzzer ("BZZZT!"). */
  playBuzzer() {
    const out = this.output(null, 0.65);
    if (!out) return;
    this.tone(out, { type: 'sawtooth', freq: 145, freqEnd: 130, dur: 0.28, gain: 0.65 });
    this.tone(out, { type: 'square', freq: 152, freqEnd: 136, dur: 0.28, gain: 0.5 });
  }

  /** Portal Gun placement & teleportation warp swirl. */
  playPortalWarp(isTeleport = false) {
    const out = this.output(null, 0.65);
    if (!out) return;
    if (isTeleport) {
      this.tone(out, { type: 'sine', freq: 280, freqEnd: 1420, dur: 0.26, gain: 0.65, attack: 0.01 });
      this.noiseBurst(out, { type: 'bandpass', freq: 1600, freqEnd: 600, q: 1.5, dur: 0.28, gain: 0.55 });
    } else {
      this.tone(out, { type: 'triangle', freq: 920, freqEnd: 380, dur: 0.18, gain: 0.55, attack: 0.002 });
      this.tone(out, { type: 'sine', freq: 1480, freqEnd: 740, dur: 0.14, gain: 0.4, delay: 0.03 });
    }
  }

  /** 5-Second Time-Rewind Device reverse-tape warp sweep (X key). */
  playTimeRewind() {
    const out = this.output(null, 0.72);
    if (!out) return;
    this.tone(out, { type: 'sawtooth', freq: 1280, freqEnd: 220, dur: 0.35, gain: 0.5, attack: 0.01 });
    this.tone(out, { type: 'sine', freq: 340, freqEnd: 1560, dur: 0.38, gain: 0.55, delay: 0.25, attack: 0.01 });
    this.noiseBurst(out, { type: 'bandpass', freq: 2400, freqEnd: 480, q: 1.8, dur: 0.55, gain: 0.45 });
  }

  /** Titan Mech orbital drop slam & heavy servo stomp. */
  playMechStomp(isDropSlam = false) {
    const out = this.output(null, isDropSlam ? 0.95 : 0.55);
    if (!out) return;
    if (isDropSlam) {
      this.tone(out, { type: 'sine', freq: 140, freqEnd: 28, dur: 0.65, gain: 1.2, attack: 0.002 });
      this.noiseBurst(out, { type: 'lowpass', freq: 1200, freqEnd: 90, q: 0.9, dur: 0.75, gain: 1.3 });
    } else {
      this.tone(out, { type: 'sine', freq: 110, freqEnd: 42, dur: 0.18, gain: 0.75, attack: 0.002 });
      this.tone(out, { type: 'sawtooth', freq: 260, freqEnd: 180, dur: 0.11, gain: 0.32 });
    }
  }

  /** Bank Vault Heist alarm siren wail. */
  playAlarmSiren() {
    const out = this.output(null, 0.55);
    if (!out) return;
    this.tone(out, { type: 'sawtooth', freq: 580, freqEnd: 920, dur: 0.38, gain: 0.48, attack: 0.02 });
    this.tone(out, { type: 'sawtooth', freq: 920, freqEnd: 580, dur: 0.38, gain: 0.45, delay: 0.38, attack: 0.02 });
  }

  /** Virus Infection Survival nearby Mutant double-thump heartbeat. */
  playHeartbeat() {
    const out = this.output(null, 0.7);
    if (!out) return;
    this.tone(out, { type: 'sine', freq: 72, freqEnd: 38, dur: 0.12, gain: 0.85, attack: 0.005 });
    this.tone(out, { type: 'sine', freq: 64, freqEnd: 34, dur: 0.14, gain: 0.68, delay: 0.16, attack: 0.005 });
  }

  /** Mythic Plasma Railgun electromagnetic discharge & laser blast. */
  playRailgun() {
    const out = this.output(null, 0.95);
    if (!out) return;
    this.tone(out, { type: 'sawtooth', freq: 420, freqEnd: 2400, dur: 0.09, gain: 0.65, attack: 0.001 });
    this.noiseBurst(out, { type: 'bandpass', freq: 3200, freqEnd: 320, q: 0.8, dur: 0.48, gain: 1.4, delay: 0.05 });
    this.tone(out, { type: 'sine', freq: 165, freqEnd: 32, dur: 0.42, gain: 1.1, delay: 0.05 });
  }

  /** Mythic Energy Katana plasma slash & dash whoosh. */
  playKatanaSlash(isDash = false) {
    const out = this.output(null, 0.75);
    if (!out) return;
    this.noiseBurst(out, { type: 'bandpass', freq: isDash ? 2800 : 2100, freqEnd: 520, q: 1.4, dur: isDash ? 0.28 : 0.16, gain: 0.95, attack: 0.002 });
    this.tone(out, { type: 'triangle', freq: isDash ? 1320 : 880, freqEnd: 290, dur: 0.18, gain: 0.55, attack: 0.002 });
  }

  /** Walkie-Talkie Team Radio PTT squelch beep. */
  playRadioSquelch(open = true) {
    const out = this.output(null, 0.38);
    if (!out) return;
    this.noiseBurst(out, { type: 'bandpass', freq: 2200, q: 1.8, dur: 0.045, gain: 0.55 });
    this.tone(out, { type: 'sine', freq: open ? 1560 : 1180, freqEnd: open ? 1720 : 980, dur: 0.055, gain: 0.4, delay: 0.02 });
  }

  /* ---------------------------------------------- animal, bird & zombie voices */

  playMob(type, position, hurt = false) {
    const out = this.output(position, 0.8);
    if (!out) return;
    switch (type) {
      case 'cow':     this.moo(out, hurt); break;
      case 'sheep':   this.baa(out, hurt); break;
      case 'pig':     this.oink(out, hurt); break;
      case 'chicken': this.cluck(out, hurt); break;
      case 'deer':    this.bleat(out, hurt); break;
      case 'wolf':    this.bark(out, hurt); break;
      case 'bear':    this.roar(out, hurt); break;
      case 'zombie':  this.groan(out, hurt); break;
      case 'eagle':
      case 'crow':
      case 'parrot':  this.birdCall(out, type, hurt); break;
      default:        this.baa(out, hurt); break;
    }
  }

  moo(out, hurt) {
    const base = (hurt ? 195 : 135) * (0.92 + Math.random() * 0.16);
    const dur = hurt ? 0.4 : 0.85;
    this.tone(out, { type: 'sawtooth', freq: base, freqEnd: base * 0.82, dur, gain: 0.45, attack: 0.05 });
    this.tone(out, { type: 'triangle', freq: base * 1.5, freqEnd: base * 1.2, dur, gain: 0.25, attack: 0.05 });
  }

  baa(out, hurt) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const base = (hurt ? 520 : 360) * (0.9 + Math.random() * 0.2);
    const dur = hurt ? 0.35 : 0.72;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.linearRampToValueAtTime(base * 0.88, t + dur);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 9;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = base * 0.05;
    lfo.connect(lfoDepth).connect(osc.frequency);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.48, t + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    env.connect(out);

    for (const [f, q] of [[1100, 2], [2600, 3]]) {
      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.value = f;
      formant.Q.value = q;
      osc.connect(formant).connect(env);
    }

    osc.start(t); lfo.start(t);
    osc.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  oink(out, hurt) {
    const grunts = hurt ? 1 : 2;
    for (let i = 0; i < grunts; i++) {
      const base = (hurt ? 280 : 175) * (0.9 + Math.random() * 0.2);
      this.tone(out, { type: 'square', freq: base, freqEnd: base * 0.62, dur: 0.16, gain: 0.38, delay: i * 0.2 });
      this.noiseBurst(out, { type: 'lowpass', freq: 650, q: 1.5, dur: 0.14, gain: 0.28, delay: i * 0.2 });
    }
  }

  cluck(out, hurt) {
    const notes = hurt ? 3 : 2;
    for (let i = 0; i < notes; i++) {
      const f = (hurt ? 780 : 560) * (0.9 + Math.random() * 0.25);
      this.tone(out, { type: 'triangle', freq: f, freqEnd: f * 1.25, dur: 0.075, gain: 0.42, delay: i * 0.1 });
    }
  }

  bleat(out, hurt) {
    const f = (hurt ? 640 : 470) * (0.92 + Math.random() * 0.16);
    this.tone(out, { type: 'triangle', freq: f, freqEnd: f * 0.85, dur: 0.28, gain: 0.4, attack: 0.02 });
  }

  bark(out, hurt) {
    const f = hurt ? 460 : 280;
    this.noiseBurst(out, { type: 'bandpass', freq: 900, freqEnd: 350, q: 1.4, dur: 0.22, gain: 0.75 });
    this.tone(out, { type: 'sawtooth', freq: f, freqEnd: f * 0.55, dur: 0.2, gain: 0.5 });
  }

  roar(out, hurt) {
    const f = hurt ? 170 : 115;
    this.noiseBurst(out, { type: 'lowpass', freq: 650, freqEnd: 180, q: 1.6, dur: 0.55, gain: 0.95, attack: 0.03 });
    this.tone(out, { type: 'sawtooth', freq: f, freqEnd: f * 0.65, dur: 0.52, gain: 0.6, attack: 0.03 });
  }

  groan(out, hurt) {
    const f = (hurt ? 185 : 118) * (0.9 + Math.random() * 0.18);
    const dur = hurt ? 0.35 : 0.75;
    this.tone(out, { type: 'sawtooth', freq: f, freqEnd: f * 0.72, dur, gain: 0.5, attack: 0.04 });
    this.noiseBurst(out, { type: 'bandpass', freq: 420, freqEnd: 240, q: 2.0, dur, gain: 0.55, attack: 0.04 });
  }

  birdCall(out, type, hurt) {
    const base = type === 'eagle' ? 1450 : type === 'parrot' ? 1150 : 680;
    const f = (hurt ? base * 1.25 : base) * (0.92 + Math.random() * 0.16);
    this.tone(out, { type: type === 'crow' ? 'sawtooth' : 'sine', freq: f, freqEnd: f * 0.72, dur: 0.18, gain: 0.36, attack: 0.01 });
  }
}
