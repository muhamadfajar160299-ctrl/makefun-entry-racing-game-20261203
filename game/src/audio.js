// audio.js — every sound is synthesized with WebAudio. No audio files.
// One job: make the race sound like a race (engine, skid, beeps, fanfare).

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidGain = null;
    this.muted = false;
    this._started = false;
  }

  // Call from a user gesture. Safe to call in headless mode: it just no-ops.
  ensure() {
    if (this._started) return;
    this._started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // Engine: a sawtooth whose pitch follows speed, through a lowpass.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = "sawtooth";
      this.engineOsc.frequency.value = 60;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.value = 900;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      this.engineOsc.connect(filt);
      filt.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      // Skid: looped noise, gain follows slide amount.
      const len = this.ctx.sampleRate * 0.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 800;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      noise.connect(bp);
      bp.connect(this.skidGain);
      this.skidGain.connect(this.ctx.destination);
      noise.start();
    } catch (err) {
      this.ctx = null;
    }
  }

  engine(speed, topSpeed, boosting) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const rpm = 55 + (Math.abs(speed) / topSpeed) * 165 + (boosting ? 30 : 0);
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.05, t, 0.1);
  }

  skid(amount) {
    if (!this.ctx || !this.skidGain) return;
    this.skidGain.gain.setTargetAtTime(this.muted ? 0 : amount * 0.06, this.ctx.currentTime, 0.05);
  }

  beep(freq, dur, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "square";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  countdown() {
    this.beep(440, 0.16, 0);
    this.beep(440, 0.16, 0.6);
    this.beep(440, 0.16, 1.2);
    this.beep(880, 0.5, 1.8);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.35, i * 0.16));
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
