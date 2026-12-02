// EMBER LANTERN — synthesized sound.
// One job: every sound the game makes, built from WebAudio oscillators so
// the game ships no audio files and makes no network request. The context
// is created lazily on the first user gesture, and M toggles mute.

// A gentle pentatonic ladder; pickups climb it as the combo grows.
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class SoundEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this._resume = () => this.ensureContext();
    window.addEventListener('pointerdown', this._resume);
    window.addEventListener('keydown', this._resume);
  }

  ensureContext() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return this.context;
    }
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
    this.musicGain = this.context.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    return this.context;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.5,
        this.context.currentTime,
        0.02,
      );
    }
  }

  // One oscillator note with an exponential decay envelope.
  playTone({ frequency, endFrequency = null, duration = 0.18, type = 'sine', volume = 0.5, delay = 0, music = false }) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFrequency),
        start + duration,
      );
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(music ? this.musicGain : this.master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  // A soft filtered-noise hush (wind, pulse whoosh) from a noise buffer.
  playNoise({ duration = 0.3, volume = 0.3, fromFrequency = 2400, toFrequency = 300, delay = 0 }) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(fromFrequency, start);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, toFrequency),
      start + duration,
    );
    filter.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
    source.stop(start + duration);
  }

  pickup(combo) {
    const step = Math.min(combo, PENTATONIC.length) - 1;
    const base = PENTATONIC[Math.max(0, step)];
    this.playTone({ frequency: base, duration: 0.22, type: 'sine', volume: 0.42 });
    this.playTone({ frequency: base * 2, duration: 0.16, type: 'triangle', volume: 0.16 });
  }

  nearMiss() {
    this.playTone({ frequency: 1567.98, duration: 0.12, type: 'sine', volume: 0.2 });
    this.playTone({ frequency: 2093.0, duration: 0.1, type: 'sine', volume: 0.12, delay: 0.05 });
  }

  pulse() {
    this.playNoise({ duration: 0.35, volume: 0.35, fromFrequency: 3000, toFrequency: 240 });
    this.playTone({ frequency: 392, endFrequency: 1568, duration: 0.28, type: 'triangle', volume: 0.3 });
  }

  banish() {
    this.playTone({ frequency: 1046.5, endFrequency: 2093, duration: 0.2, type: 'sine', volume: 0.3 });
  }

  hit() {
    this.playTone({ frequency: 220, endFrequency: 55, duration: 0.4, type: 'sawtooth', volume: 0.5 });
    this.playNoise({ duration: 0.25, volume: 0.4, fromFrequency: 900, toFrequency: 120 });
  }

  powerup() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.playTone({ frequency: freq, duration: 0.2, type: 'triangle', volume: 0.32, delay: i * 0.07 });
    });
  }

  waveClear() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
      this.playTone({ frequency: freq, duration: 0.3, type: 'sine', volume: 0.34, delay: i * 0.09 });
    });
  }

  waveStart() {
    this.playTone({ frequency: 392, duration: 0.25, type: 'triangle', volume: 0.3 });
    this.playTone({ frequency: 587.33, duration: 0.3, type: 'triangle', volume: 0.3, delay: 0.12 });
  }

  gameOver() {
    [392, 349.23, 311.13, 261.63].forEach((freq, i) => {
      this.playTone({ frequency: freq, duration: 0.5, type: 'triangle', volume: 0.32, delay: i * 0.22 });
    });
  }

  click() {
    this.playTone({ frequency: 880, duration: 0.06, type: 'sine', volume: 0.2 });
  }

  // A slow music-box loop: sparse pentatonic plucks over a low pad.
  startMusic() {
    if (this.musicTimer !== null) return;
    this.ensureContext();
    const melody = [0, 2, 4, 3, 1, 2, 4, 7, 6, 4, 2, 1];
    this.musicTimer = window.setInterval(() => {
      if (this.muted) return;
      const step = melody[this.musicStep % melody.length];
      this.musicStep += 1;
      const freq = PENTATONIC[step % PENTATONIC.length] / 2;
      this.playTone({ frequency: freq, duration: 1.4, type: 'sine', volume: 0.5, music: true });
      if (this.musicStep % 8 === 1) {
        this.playTone({ frequency: 130.81, duration: 3.2, type: 'triangle', volume: 0.5, music: true });
        this.playTone({ frequency: 196.0, duration: 3.2, type: 'triangle', volume: 0.32, music: true });
      }
    }, 620);
  }
}
