export type PopSound = 'pop' | 'cork' | 'bubble' | 'click' | 'glass';

export const POP_SOUNDS: { id: PopSound; name: string }[] = [
  { id: 'pop', name: 'Pop' },
  { id: 'cork', name: 'Mantar' },
  { id: 'bubble', name: 'Balon' },
  { id: 'click', name: 'Klik' },
  { id: 'glass', name: 'Cam' },
];

export class AudioFx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private lastPop = 0;
  private lastThud = 0;
  private humOsc: OscillatorNode[] = [];
  private humGain: GainNode | null = null;
  enabled = false;

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return true;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private burstNoise(dur: number, vol: number, f: number, type: BiquadFilterType, delay = 0) {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const flt = c.createBiquadFilter();
    flt.type = type;
    flt.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(flt).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }

  pop(kind: PopSound, count: number) {
    if (!this.enabled || !this.ctx || count <= 0) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPop < 0.035) return;
    this.lastPop = now;
    const pitch = 0.85 + Math.random() * 0.4;
    const v = Math.min(0.5, 0.22 + count * 0.04);
    switch (kind) {
      case 'pop':
        this.tone('sine', 720 * pitch, 140, 0.1, v);
        this.burstNoise(0.03, v * 0.25, 2500, 'highpass');
        break;
      case 'cork':
        this.tone('sine', 300 * pitch, 85, 0.14, v * 1.1);
        this.burstNoise(0.05, v * 0.3, 900, 'bandpass');
        break;
      case 'bubble':
        this.tone('sine', 280 * pitch, 980 * pitch, 0.09, v);
        break;
      case 'click':
        this.tone('square', 2000 * pitch, 800, 0.035, v * 0.5);
        break;
      case 'glass':
        this.tone('sine', 2600 * pitch, 2400 * pitch, 0.14, v * 0.45);
        this.tone('sine', 3500 * pitch, 3300 * pitch, 0.1, v * 0.3);
        this.burstNoise(0.06, v * 0.35, 5000, 'highpass');
        break;
    }
  }

  thud(strength: number) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastThud < 0.25) return;
    this.lastThud = now;
    this.tone('sine', 90, 38, 0.28, Math.min(0.7, 0.25 + strength * 0.08));
    this.burstNoise(0.12, 0.18, 220, 'lowpass');
  }

  boom() {
    if (!this.enabled || !this.ctx) return;
    this.tone('sine', 110, 24, 1.3, 0.9);
    this.burstNoise(1.4, 0.8, 700, 'lowpass');
    this.burstNoise(0.5, 0.4, 3000, 'highpass');
    for (let i = 0; i < 6; i++) this.tone('triangle', 900 + Math.random() * 1800, 300, 0.2, 0.12, 0.05 + Math.random() * 0.5);
  }

  setHum(on: boolean) {
    if (!this.ctx) return;
    if (on && !this.humGain) {
      const c = this.ctx;
      this.humGain = c.createGain();
      this.humGain.gain.value = 0.045;
      const flt = c.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 240;
      const lfo = c.createOscillator();
      const lfoG = c.createGain();
      lfo.frequency.value = 5;
      lfoG.gain.value = 3;
      for (const f of [46, 69.3]) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        lfoG.connect(o.frequency);
        o.connect(flt);
        o.start();
        this.humOsc.push(o);
      }
      lfo.connect(lfoG);
      lfo.start();
      this.humOsc.push(lfo);
      flt.connect(this.humGain).connect(this.master);
    } else if (!on && this.humGain) {
      for (const o of this.humOsc) {
        try {
          o.stop();
        } catch {
          /* already stopped */
        }
      }
      this.humOsc = [];
      this.humGain.disconnect();
      this.humGain = null;
    }
  }
}
