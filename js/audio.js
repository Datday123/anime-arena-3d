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
    this.sampleUrls = {
      odm_zip: 'assets/sound/Recording%202026-12-27%20225047.mp3?v=71',
      thunder_spear_boom: 'assets/sound/Recording%202026-12-27%20225149.mp3?v=71'
    };
    this.sampleBuffers = {};
    this.sampleRaw = {};
    this.sampleFallbackAudio = {};
    this.preloadSamples();
  }

  preloadSamples() {
    if (typeof window === 'undefined') return;
    Object.keys(this.sampleUrls).forEach((key) => {
      const url = this.sampleUrls[key];
      if (typeof Audio !== 'undefined') {
        try {
          const el = new Audio(url);
          el.preload = 'auto';
          this.sampleFallbackAudio[key] = el;
        } catch (e) {}
      }
      if (typeof fetch === 'function') {
        fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((ab) => {
            if (!ab) return;
            this.sampleRaw[key] = ab;
            if (this.ctx) this.decodeSample(key, ab);
          })
          .catch(() => {});
      }
    });
  }

  decodeSample(key, arrayBuf) {
    if (!this.ctx || !arrayBuf || this.sampleBuffers[key]) return;
    try {
      const copy = arrayBuf.slice(0);
      this.ctx.decodeAudioData(
        copy,
        (decoded) => {
          this.sampleBuffers[key] = decoded;
          delete this.sampleRaw[key];
        },
        () => {}
      );
    } catch (e) {}
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      // Gentle limiter/compressor prevents clipping on layered explosions & ODM gas jets
      if (this.ctx.createDynamicsCompressor) {
        this.master = this.ctx.createDynamicsCompressor();
        this.master.threshold.value = -10;
        this.master.knee.value = 18;
        this.master.ratio.value = 6;
        this.master.attack.value = 0.004;
        this.master.release.value = 0.16;
        this.master.connect(this.ctx.destination);
      } else {
        this.master = this.ctx.destination;
      }
      Object.keys(this.sampleRaw).forEach((k) => this.decodeSample(k, this.sampleRaw[k]));
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  getOut(ctx) {
    return this.master || ctx.destination;
  }

  playSample(key, gainVal = 1.0) {
    if (this.muted) return true;
    const ctx = this.ensure();
    const buf = this.sampleBuffers[key];
    if (ctx && buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.min(1.5, gainVal * this.volume * 1.45), ctx.currentTime);
      src.connect(gain);
      gain.connect(this.getOut(ctx));
      src.start(ctx.currentTime);
      return true;
    }
    const baseEl = this.sampleFallbackAudio[key];
    if (baseEl && baseEl.readyState >= 2) {
      try {
        const inst = baseEl.cloneNode();
        inst.volume = Math.min(1, Math.max(0, gainVal * this.volume * 1.35));
        const p = inst.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return true;
      } catch (e) {}
    }
    return false;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  noiseBuffer(ctx, duration = 0.3) {
    const length = Math.max(64, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 1.35);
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
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal * this.volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.getOut(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  playNoise(duration = 0.2, filterFreq = 1200, filterType = 'bandpass', gainVal = 0.3, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, duration);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, filterFreq), now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOut(ctx));
    src.start(now);
    src.stop(now + duration + 0.025);
  }

  playSweepNoise(duration = 0.3, fStart = 3200, fEnd = 900, filterType = 'bandpass', gainVal = 0.35, delay = 0, q = 1.4) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, duration);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(Math.max(40, fStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal * this.volume, now + Math.min(0.018, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOut(ctx));
    src.start(now);
    src.stop(now + duration + 0.03);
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
      // --- ATTACK ON TITAN: ODM GRAPPLE WIRE + GAS SPOOL + ANCHOR CLINK ---
      case 'odm_zip':
        if (this.playSample('odm_zip', 1.0)) break;
        // Fallback WebAudio synth if MP3 still decoding
        // 1. Pneumatic waist-trigger clack + metallic wire eject
        this.playSweepNoise(0.055, 4800, 2200, 'bandpass', 0.34, 0, 3.2);
        this.playTone(1850, 620, 0.048, 'square', 0.14, 0);
        // 2. Twin steel anchor hooks latching (staggered metallic clink!)
        this.playTone(2780, 3420, 0.06, 'triangle', 0.13, 0.055);
        this.playTone(4120, 3150, 0.055, 'sine', 0.10, 0.072);
        // 3. Spinning steel wire spool whir (distinct ODM zip whine!)
        this.playTone(540, 2150, 0.11, 'sawtooth', 0.13, 0.02);
        this.playTone(2150, 760, 0.19, 'triangle', 0.16, 0.11);
        // 4. Pressurized white steam burst & high-speed air cut
        this.playSweepNoise(0.34, 3900, 980, 'bandpass', 0.44, 0.02, 1.5);
        this.playSweepNoise(0.28, 5600, 2400, 'highpass', 0.28, 0.015, 0.9);
        break;
      case 'odm_gas_boost':
        this.playSweepNoise(0.30, 3100, 640, 'bandpass', 0.42, 0, 1.7);
        this.playSweepNoise(0.24, 4800, 1900, 'highpass', 0.25, 0.01, 0.8);
        this.playTone(1580, 320, 0.24, 'sawtooth', 0.15, 0);
        break;
      // --- ATTACK ON TITAN: THUNDER SPEAR LAUNCH & COLOSSAL EXPLOSION ---
      case 'thunder_spear_launch':
        // Tube kick-thump + black-powder fuse screech
        this.playTone(220, 68, 0.14, 'sine', 0.34, 0);
        this.playSweepNoise(0.28, 950, 3800, 'bandpass', 0.38, 0.01, 1.8);
        this.playTone(300, 1480, 0.22, 'sawtooth', 0.18, 0.02);
        this.playSweepNoise(0.34, 4200, 1600, 'highpass', 0.22, 0.04, 0.9);
        break;
      case 'thunder_spear_boom':
        if (this.playSample('thunder_spear_boom', 1.15)) break;
        // Fallback WebAudio synth if MP3 still decoding
        // 1. Sharp blinding ignition snap
        this.playNoise(0.065, 3200, 'highpass', 0.50, 0);
        this.playTone(1080, 160, 0.09, 'sawtooth', 0.28, 0);
        // 2. Massive concussive sub-bass drop
        this.playTone(155, 24, 0.78, 'sine', 0.70, 0);
        this.playTone(96, 28, 0.62, 'triangle', 0.46, 0.01);
        // 3. Expanding fireball roar
        this.playSweepNoise(0.95, 1650, 175, 'lowpass', 0.68, 0.015, 1.1);
        this.playSweepNoise(0.72, 2400, 420, 'bandpass', 0.44, 0.03, 1.3);
        // 4. Electric thunder-spear lightning crackles!
        this.playSweepNoise(0.08, 5600, 2200, 'bandpass', 0.32, 0.055, 3.5);
        this.playSweepNoise(0.09, 4900, 1800, 'bandpass', 0.28, 0.145, 3.2);
        this.playSweepNoise(0.08, 5900, 2600, 'bandpass', 0.24, 0.24, 3.6);
        this.playSweepNoise(0.11, 4200, 1500, 'bandpass', 0.20, 0.36, 2.8);
        // 5. Secondary shockwave echo & falling rock debris scatter
        this.playTone(72, 22, 0.52, 'sine', 0.32, 0.22);
        this.playSweepNoise(0.68, 720, 240, 'bandpass', 0.30, 0.26, 1.0);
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
