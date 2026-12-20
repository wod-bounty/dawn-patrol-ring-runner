// audio.js — all sound is synthesised with WebAudio: a puttering prop
// engine whose pitch follows the throttle, wind that rises with airspeed,
// a chime for a clean ring, a thud for damage and a fanfare for landing.
// No audio files, no network. Starts only after a user gesture.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(ctx.destination);
    // Engine: sawtooth through a low-pass, amplitude-chopped by the prop.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 70;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(lp).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    // Wind: filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    noise.connect(bp).connect(this.windGain).connect(this.master);
    noise.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  /** Continuous engine/wind update from throttle (0..1) and speed (kt). */
  update(throttle, speedKt, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const putter = 55 + throttle * 75;
    this.engineOsc.frequency.setTargetAtTime(putter, t, 0.08);
    this.engineGain.gain.setTargetAtTime(running ? 0.05 + throttle * 0.07 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(running ? Math.min(0.12, speedKt / 1400) : 0, t, 0.15);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, when = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  ringChime(combo) { this.tone(880 + combo * 60, 0.35); this.tone(1320 + combo * 60, 0.45, 'sine', 0.12, 0.07); }
  missBuzz() { this.tone(196, 0.3, 'square', 0.05); }
  thud() { this.tone(64, 0.4, 'sine', 0.3); this.tone(48, 0.5, 'triangle', 0.22, 0.03); }
  stallWarning() { this.tone(1175, 0.12, 'square', 0.045); }
  landingFanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.15, i * 0.13)); }
  crashSting() { [392, 311, 233, 155].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.16, i * 0.16)); }
}
