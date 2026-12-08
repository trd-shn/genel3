// Fully synthesized sound engine (WebAudio). No samples needed.
export const POP_SOUNDS = [
  'Pop',
  'Bubble',
  'Cork',
  'Egg crack',
  'Glass',
  'Click',
  'Marimba',
  'Bell',
  'Drop',
  'Snap',
  'Blip',
  'Wood knock',
  'Laser',
  'Thud',
] as const;
export type PopSound = (typeof POP_SOUNDS)[number];

class AudioEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  recDest: MediaStreamAudioDestinationNode | null = null;
  noiseBuf: AudioBuffer | null = null;
  enabled = true;
  volume = 0.6;
  private lastPop = 0;
  private popsThisWindow = 0;

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(comp);
    comp.connect(ctx.destination);
    this.recDest = ctx.createMediaStreamDestination();
    comp.connect(this.recDest);
    const len = ctx.sampleRate * 1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    return ctx;
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private osc(type: OscillatorType, f0: number, f1: number, dur: number, peak: number, pan = 0, delay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    this.env(g, t, peak, 0.003, dur);
    o.connect(g).connect(p).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, peak: number, filterType: BiquadFilterType, freq: number, q = 1, pan = 0, delay = 0, freqEnd?: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    this.env(g, t, peak, 0.002, dur);
    s.connect(f).connect(g).connect(p).connect(this.master!);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }

  /** Crush pop. Throttled so thousands of balls never overload audio. */
  pop(kind: PopSound, pitch = 1, pan = 0) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = performance.now();
    if (now - this.lastPop > 60) {
      this.lastPop = now;
      this.popsThisWindow = 0;
    }
    if (this.popsThisWindow > 3) return;
    this.popsThisWindow++;
    const v = 0.35;
    const k = pitch * (0.92 + Math.random() * 0.16);
    switch (kind) {
      case 'Pop':
        this.osc('sine', 900 * k, 180 * k, 0.09, v, pan);
        this.noise(0.03, v * 0.4, 'bandpass', 2500 * k, 2, pan);
        break;
      case 'Bubble':
        this.osc('sine', 300 * k, 1400 * k, 0.12, v, pan);
        break;
      case 'Cork':
        this.osc('triangle', 600 * k, 120 * k, 0.07, v, pan);
        this.noise(0.05, v * 0.7, 'highpass', 3000, 1, pan);
        break;
      case 'Egg crack':
        this.noise(0.02, v, 'bandpass', 3500 * k, 4, pan);
        this.noise(0.03, v * 0.8, 'bandpass', 2200 * k, 5, pan, 0.025);
        this.noise(0.08, v * 0.4, 'lowpass', 900, 1, pan, 0.05);
        break;
      case 'Glass':
        this.osc('sine', 2600 * k, 2500 * k, 0.35, v * 0.5, pan);
        this.osc('sine', 3900 * k, 3800 * k, 0.25, v * 0.3, pan);
        this.noise(0.06, v * 0.5, 'highpass', 5000, 1, pan);
        break;
      case 'Click':
        this.noise(0.012, v, 'highpass', 4000, 1, pan);
        break;
      case 'Marimba': {
        const notes = [523, 587, 659, 784, 880, 1046];
        const f = notes[Math.floor(Math.random() * notes.length)] * pitch;
        this.osc('sine', f, f, 0.3, v, pan);
        this.osc('sine', f * 4, f * 4, 0.05, v * 0.2, pan);
        break;
      }
      case 'Bell': {
        const f = 880 * k;
        this.osc('sine', f, f, 0.6, v * 0.5, pan);
        this.osc('sine', f * 2.76, f * 2.76, 0.3, v * 0.2, pan);
        break;
      }
      case 'Drop':
        this.osc('sine', 1200 * k, 400 * k, 0.15, v, pan);
        break;
      case 'Snap':
        this.noise(0.025, v * 1.2, 'bandpass', 1800 * k, 1.5, pan);
        this.osc('square', 200 * k, 60, 0.03, v * 0.3, pan);
        break;
      case 'Blip':
        this.osc('square', 660 * k, 1320 * k, 0.05, v * 0.4, pan);
        break;
      case 'Wood knock':
        this.osc('triangle', 420 * k, 300 * k, 0.08, v, pan);
        this.noise(0.02, v * 0.4, 'bandpass', 1200, 3, pan);
        break;
      case 'Laser':
        this.osc('sawtooth', 1800 * k, 200 * k, 0.15, v * 0.35, pan);
        break;
      case 'Thud':
        this.osc('sine', 160 * k, 50, 0.15, v * 1.2, pan);
        this.noise(0.05, v * 0.4, 'lowpass', 600, 1, pan);
        break;
    }
  }

  /** Heavy industrial impact: steel on steel. */
  clank(intensity = 1, pan = 0) {
    if (!this.enabled || !this.ctx) return;
    const v = 0.28 * intensity;
    this.osc('sine', 110, 45, 0.25, v, pan);
    this.osc('triangle', 520, 480, 0.4, v * 0.25, pan);
    this.osc('sine', 1340, 1300, 0.3, v * 0.12, pan);
    this.noise(0.08, v * 0.6, 'bandpass', 2400, 1.2, pan);
  }

  /** Hydraulic hiss. */
  hiss(dur = 0.4, intensity = 1) {
    if (!this.enabled || !this.ctx) return;
    this.noise(dur, 0.06 * intensity, 'bandpass', 5000, 0.8, 0, 0, 2500);
  }

  /** Mechanical tick (gears/metronome). */
  tick(pitch = 1) {
    if (!this.enabled || !this.ctx) return;
    this.osc('square', 1800 * pitch, 1600 * pitch, 0.015, 0.05);
    this.noise(0.015, 0.06, 'highpass', 3000);
  }

  whoosh() {
    if (!this.enabled || !this.ctx) return;
    this.noise(0.25, 0.08, 'bandpass', 600, 1, 0, 0, 2400);
  }

  /** Big finish: arena bursts. */
  burst() {
    if (!this.enabled || !this.ctx) return;
    this.osc('sine', 90, 28, 1.2, 0.9);
    this.osc('sawtooth', 220, 40, 0.6, 0.15);
    this.noise(1.2, 0.7, 'lowpass', 3000, 0.7, 0, 0, 200);
    for (let i = 0; i < 10; i++) {
      this.noise(0.05, 0.25, 'bandpass', 2000 + Math.random() * 4000, 4, Math.random() * 2 - 1, i * 0.04 + Math.random() * 0.05);
    }
  }

  note(freq: number, pan = 0, vol = 0.18, dur = 0.35) {
    if (!this.enabled || !this.ctx) return;
    this.osc('sine', freq, freq, dur, vol, pan);
    this.osc('triangle', freq * 2, freq * 2, dur * 0.4, vol * 0.25, pan);
  }
}

export const audio = new AudioEngine();
