// Ember Clash — tiny WebAudio synth. No audio files: every sound is an
// oscillator or a noise burst shaped by an envelope, created lazily on the
// first user gesture so the page never needs a network request or a file.

class Synth {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.enabled = false;
        return null;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freqA, freqB, seconds, type, volume) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds);
  }

  noise(seconds, volume, lowpass) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  swing()  { this.noise(0.08, 0.10, 2400); }
  hit()    { this.noise(0.12, 0.30, 900); this.tone(160, 60, 0.14, 'square', 0.16); }
  heavy()  { this.noise(0.18, 0.36, 650); this.tone(110, 42, 0.22, 'square', 0.22); }
  block()  { this.tone(880, 620, 0.06, 'triangle', 0.14); this.noise(0.05, 0.10, 3200); }
  fire()   { this.tone(300, 1400, 0.22, 'sawtooth', 0.10); }
  charge() { this.tone(90, 220, 0.30, 'sawtooth', 0.12); this.noise(0.3, 0.08, 500); }
  jump()   { this.tone(280, 520, 0.12, 'sine', 0.08); }
  ko()     { this.tone(420, 40, 0.9, 'sawtooth', 0.20); this.noise(0.7, 0.22, 500); }
  bell()   { this.tone(1240, 1180, 0.5, 'sine', 0.16); this.tone(1860, 1780, 0.35, 'sine', 0.07); }
  click()  { this.tone(660, 660, 0.05, 'sine', 0.10); }
}

export const sfx = new Synth();
