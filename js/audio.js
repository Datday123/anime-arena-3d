// ============================================================
// ANIME MULTIVERSE CLASH 3D — Procedural Web Audio Sound Engine
// Synthesizes punchy anime SFX: sword slashes, Kamehameha beams,
// Rasengan swirls, Shadow Arise bass drops, teleports & hits.
// ============================================================
window.AnimeArena = window.AnimeArena || {};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.42;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  noiseBuffer(ctx, duration = 0.3) {
    const length = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 1.5);
    }
    return buf;
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.25, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal * this.volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration = 0.2, filterFreq = 1200, filterType = 'bandpass', gainVal = 0.3, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, duration);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  play(sfxName) {
    if (this.muted) return;
    switch (sfxName) {
      case 'swing':
        this.playNoise(0.14, 1800, 'bandpass', 0.26);
        this.playTone(360, 140, 0.12, 'triangle', 0.16);
        break;
      case 'slash':
        this.playNoise(0.18, 3200, 'highpass', 0.32);
        this.playTone(950, 260, 0.15, 'sawtooth', 0.15);
        break;
      case 'hit':
        this.playTone(170, 42, 0.16, 'sine', 0.5);
        this.playNoise(0.12, 900, 'lowpass', 0.38);
        break;
      case 'heavy_hit':
        this.playTone(130, 28, 0.32, 'sawtooth', 0.45);
        this.playTone(220, 55, 0.26, 'sine', 0.42);
        this.playNoise(0.28, 650, 'lowpass', 0.48);
        break;
      case 'block':
        this.playTone(720, 1280, 0.12, 'triangle', 0.26);
        this.playTone(460, 320, 0.14, 'sine', 0.22);
        break;
      case 'teleport':
        this.playTone(980, 220, 0.14, 'sine', 0.28);
        this.playTone(260, 1400, 0.14, 'triangle', 0.2, 0.05);
        break;
      case 'beam':
        this.playTone(180, 740, 0.35, 'sawtooth', 0.28);
        this.playTone(110, 60, 0.95, 'sawtooth', 0.35, 0.15);
        this.playNoise(1.0, 1400, 'bandpass', 0.36, 0.12);
        break;
      case 'barrage':
        this.playTone(680, 220, 0.12, 'square', 0.18);
        this.playNoise(0.08, 2200, 'highpass', 0.18);
        break;
      case 'rasengan':
        this.playTone(320, 1180, 0.45, 'sine', 0.26);
        this.playNoise(0.55, 2400, 'bandpass', 0.32);
        break;
      case 'arise':
        this.playTone(92, 34, 0.95, 'sawtooth', 0.48);
        this.playTone(185, 72, 0.85, 'triangle', 0.32, 0.08);
        this.playNoise(0.75, 420, 'lowpass', 0.42);
        break;
      case 'excalibur':
        this.playTone(440, 880, 0.45, 'triangle', 0.3);
        this.playTone(660, 1320, 0.55, 'sine', 0.28, 0.1);
        this.playTone(140, 58, 1.25, 'sawtooth', 0.42, 0.25);
        this.playNoise(1.2, 1800, 'bandpass', 0.4, 0.25);
        break;
      case 'explosion':
        this.playTone(115, 24, 0.58, 'sine', 0.55);
        this.playNoise(0.55, 480, 'lowpass', 0.58);
        break;
      case 'heal':
        this.playTone(523, 659, 0.22, 'sine', 0.24, 0);
        this.playTone(659, 784, 0.22, 'sine', 0.24, 0.1);
        this.playTone(784, 1046, 0.35, 'sine', 0.26, 0.2);
        break;
      case 'transform':
        this.playTone(160, 680, 0.6, 'sawtooth', 0.28);
        this.playTone(320, 960, 0.6, 'triangle', 0.25, 0.12);
        this.playNoise(0.65, 1600, 'bandpass', 0.35);
        break;
      case 'jump':
        this.playTone(210, 480, 0.14, 'sine', 0.18);
        break;
      case 'ui':
        this.playTone(620, 860, 0.08, 'sine', 0.16);
        break;
      case 'ko':
        this.playTone(280, 70, 0.8, 'sawtooth', 0.42);
        this.playTone(440, 110, 0.9, 'triangle', 0.32, 0.15);
        this.playNoise(0.6, 520, 'lowpass', 0.45);
        break;
    }
  }
}

window.AnimeArena.sound = new SoundEngine();
