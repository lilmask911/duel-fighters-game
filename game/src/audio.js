// Synthesised sound effects only: every sound is built from oscillators
// and filtered noise at run time. No audio files, no network, nothing to
// load. The AudioContext is created lazily on the first user gesture so
// browsers' autoplay rules never block the game.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
      return this.muted;
    },
    // A short burst of white noise through a band-pass filter.
    noise(when, dur, freq, q, gain) {
      const ctx = this.ctx;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);
      src.connect(filter).connect(g).connect(this.master);
      src.start(when);
      src.stop(when + dur);
    },
    // A sine/triangle tone that slides from one pitch to another.
    tone(when, dur, from, to, type, gain) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, when);
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);
      osc.connect(g).connect(this.master);
      osc.start(when);
      osc.stop(when + dur + 0.02);
    },
    play(name) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      switch (name) {
        case 'light':
          this.noise(now, 0.09, 1800, 1.2, 0.5);
          this.tone(now, 0.08, 220, 110, 'sine', 0.45);
          break;
        case 'heavy':
          this.noise(now, 0.16, 900, 1, 0.7);
          this.tone(now, 0.16, 160, 55, 'sine', 0.7);
          break;
        case 'whoosh':
          this.noise(now, 0.14, 2600, 2.5, 0.22);
          break;
        case 'block':
          this.tone(now, 0.07, 620, 520, 'square', 0.22);
          this.noise(now, 0.05, 3200, 3, 0.2);
          break;
        case 'special':
          this.tone(now, 0.28, 300, 900, 'sawtooth', 0.16);
          this.noise(now, 0.22, 1400, 1.5, 0.3);
          break;
        case 'projectileHit':
          this.noise(now, 0.12, 1200, 1, 0.5);
          this.tone(now, 0.12, 320, 90, 'triangle', 0.4);
          break;
        case 'jump':
          this.tone(now, 0.12, 280, 520, 'sine', 0.14);
          break;
        case 'ko':
          this.tone(now, 0.5, 110, 40, 'sawtooth', 0.5);
          this.tone(now, 0.7, 440, 440, 'triangle', 0.25);
          this.tone(now, 0.7, 554, 554, 'triangle', 0.25);
          this.noise(now, 0.4, 500, 0.8, 0.5);
          break;
        case 'round':
          this.tone(now, 0.12, 523, 523, 'triangle', 0.3);
          this.tone(now + 0.12, 0.12, 659, 659, 'triangle', 0.3);
          this.tone(now + 0.24, 0.22, 784, 784, 'triangle', 0.35);
          break;
        case 'fight':
          this.tone(now, 0.1, 784, 784, 'square', 0.22);
          this.tone(now + 0.1, 0.2, 1046, 1046, 'square', 0.28);
          break;
        case 'win':
          [523, 659, 784, 1046].forEach((f, i) => this.tone(now + i * 0.13, 0.18, f, f, 'triangle', 0.3));
          break;
        case 'click':
          this.tone(now, 0.05, 880, 880, 'sine', 0.25);
          break;
        default:
          break;
      }
    },
  };
  return audio;
}
