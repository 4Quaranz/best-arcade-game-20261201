// Neon Harvest — synthesized sound. One job: every blip and boom, made with
// WebAudio oscillators and filtered noise. No audio files, nothing fetched.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.enabled = false;
  }

  // Call from a user gesture (or a test that tolerates failure): creating an
  // AudioContext outside a gesture may stay suspended, and headless runs
  // may have no audio device at all.
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.22;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.enabled = true;
    } catch {
      this.enabled = false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.enabled || this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  _noise(dur, vol, lowpass) {
    if (!this.enabled || this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t);
    } catch { /* sound is decoration; never break the game */ }
  }

  shoot() { this._tone(720, 0.07, 'square', 0.10, 240); }
  boom(big) {
    this._noise(big ? 0.35 : 0.18, big ? 0.5 : 0.3, big ? 900 : 1600);
    this._tone(big ? 160 : 220, 0.22, 'sine', 0.25, 40);
  }
  pickup() { this._tone(880, 0.09, 'sine', 0.16, 1320); }
  power() {
    this._tone(523, 0.1, 'triangle', 0.18, 523);
    setTimeout(() => this._tone(784, 0.14, 'triangle', 0.18, 784), 70);
  }
  hit() {
    this._tone(140, 0.3, 'sawtooth', 0.3, 50);
    this._noise(0.25, 0.4, 700);
  }
  wave() {
    this._tone(330, 0.16, 'triangle', 0.2, 495);
    setTimeout(() => this._tone(495, 0.2, 'triangle', 0.2, 660), 120);
  }
  overdrive() {
    this._tone(220, 0.4, 'sawtooth', 0.16, 880);
    this._noise(0.3, 0.12, 4000);
  }
  gameover() {
    const notes = [392, 311, 262, 196];
    notes.forEach((n, i) => setTimeout(() => this._tone(n, 0.35, 'triangle', 0.2, n), i * 170));
  }
  click() { this._tone(660, 0.05, 'sine', 0.12, 660); }
}
