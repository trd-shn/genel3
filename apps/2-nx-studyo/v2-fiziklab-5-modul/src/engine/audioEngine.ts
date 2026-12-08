import type { PopSoundId } from '../types/sim';

// C major pentatonic frequencies for satisfying musical pops (marimba / crystal)
const PENTATONIC = [
  261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51,
];

export class IndustrialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.72;
  private popStyle: PopSoundId = 'pop';
  private machineSounds = true;

  // Smart polyphony limiter (matches NexusBoxLab guide so 100 pops at once stay crisp!)
  private lastPopMs = 0;
  private popWindowCount = 0;
  private popWindowStartMs = 0;
  private lastSlamMs = 0;

  public ensureUnlocked() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 8;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      try {
        this.mediaDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.mediaDest);
      } catch {
        this.mediaDest = null;
      }

      // Pre-generate 1.5s white noise buffer
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.5);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public getRecordingStream(): MediaStream | null {
    this.ensureUnlocked();
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  public updateSettings(opts: {
    muted: boolean;
    volume: number;
    popSound: PopSoundId;
    machineSounds: boolean;
  }) {
    this.muted = opts.muted;
    this.volume = opts.volume;
    this.popStyle = opts.popSound;
    this.machineSounds = opts.machineSounds;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public playPop(comboIndex: number, speedMult: number, _x: number, radius: number) {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;

    const nowMs = performance.now();
    if (nowMs - this.lastPopMs < 24) return; // hard min gap 24ms
    if (nowMs - this.popWindowStartMs > 1000) {
      this.popWindowStartMs = nowMs;
      this.popWindowCount = 0;
    }
    if (this.popWindowCount > 24) return;
    this.lastPopMs = nowMs;
    this.popWindowCount++;

    // Slightly softer gain when many pops fire in same second
    const densityAtten = Math.max(0.32, 1 - this.popWindowCount * 0.025);
    const t = this.ctx.currentTime;
    const sizePitch = Math.max(0.75, Math.min(1.4, 15 / Math.max(8, radius)));
    const comboBoost = 1 + Math.min(0.45, (comboIndex % 16) * 0.028) + (speedMult - 1) * 0.08;
    const out = this.compressor;
    const style = this.popStyle;

    switch (style) {
      case 'pop': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f0 = 260 * sizePitch * comboBoost;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f0 * 2.55, t + 0.048);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.32 * densityAtten, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.08);
        break;
      }
      case 'cork': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const f0 = 175 * sizePitch * comboBoost;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f0 * 4.2, t + 0.032);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.1, t + 0.085);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.38 * densityAtten, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.1);
        this.noiseBurst(t, 0.025, 1600, 1.4, 0.12 * densityAtten);
        break;
      }
      case 'egg': {
        this.noiseBurst(t, 0.018, 2800 * sizePitch, 2.2, 0.28 * densityAtten);
        this.noiseBurst(t + 0.016, 0.028, 1900 * sizePitch, 1.6, 0.22 * densityAtten);
        break;
      }
      case 'glass': {
        const base = 1650 * sizePitch * (0.9 + Math.random() * 0.35);
        for (const ratio of [1, 1.47, 2.13]) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base * ratio, t);
          g.gain.setValueAtTime(0.11 * densityAtten, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.14 / ratio);
          osc.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.16);
        }
        this.noiseBurst(t, 0.03, 5200, 1.2, 0.14 * densityAtten);
        break;
      }
      case 'metal': {
        const f = 680 * sizePitch * comboBoost;
        for (const r of [1, 2.76]) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f * r, t);
          g.gain.setValueAtTime((r === 1 ? 0.22 : 0.1) * densityAtten, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.18 / r);
          osc.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.2);
        }
        break;
      }
      case 'bearing': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        const f = 1180 * sizePitch * (0.9 + Math.random() * 0.25);
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.68, t + 0.025);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f * 1.4;
        bp.Q.value = 3.2;
        g.gain.setValueAtTime(0.32 * densityAtten, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        osc.connect(bp);
        bp.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.05);
        break;
      }
      case 'marimba':
      case 'crystal': {
        const note = PENTATONIC[comboIndex % PENTATONIC.length] * (style === 'crystal' ? 1.5 : 1.0);
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc2.type = style === 'crystal' ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(note, t);
        osc2.frequency.setValueAtTime(note * (style === 'crystal' ? 2.0 : 4.0), t);
        const g2 = this.ctx.createGain();
        g2.gain.setValueAtTime(style === 'crystal' ? 0.08 * densityAtten : 0.04 * densityAtten, t);
        g2.gain.exponentialRampToValueAtTime(0.001, t + (style === 'crystal' ? 0.22 : 0.045));
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.26 * densityAtten, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t + (style === 'crystal' ? 0.34 : 0.19));
        osc.connect(g);
        osc2.connect(g2);
        g2.connect(out);
        g.connect(out);
        osc.start(t);
        osc2.start(t);
        osc.stop(t + 0.36);
        osc2.stop(t + 0.24);
        break;
      }
      case 'bubble':
      case 'drop': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = (style === 'drop' ? 480 : 320) * sizePitch * (0.85 + Math.random() * 0.4);
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * (style === 'drop' ? 2.9 : 2.1), t + 0.075);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.28 * densityAtten, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.1);
        break;
      }
      case 'snap': {
        this.noiseBurst(t, 0.022, 3400 * sizePitch, 3.0, 0.34 * densityAtten);
        break;
      }
      case 'thump': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(165 * sizePitch, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
        g.gain.setValueAtTime(0.42 * densityAtten, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.12);
        break;
      }
      case 'laser': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1150 * comboBoost, t);
        osc.frequency.exponentialRampToValueAtTime(180, t + 0.095);
        g.gain.setValueAtTime(0.16 * densityAtten, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.11);
        break;
      }
      case 'blip': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const f = PENTATONIC[comboIndex % PENTATONIC.length] * 1.5;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.setValueAtTime(f * 1.25, t + 0.025);
        g.gain.setValueAtTime(0.22 * densityAtten, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.07);
        break;
      }
    }
  }

  // Mermer Lab için düz nota (her iniş = bir nota, pentatonik ölçekten)
  public playTone(freq: number, dur = 0.16, type: OscillatorType = 'triangle', gainAmp = 0.16) {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainAmp, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public playMachineSlam(intensity: number) {
    if (this.muted || !this.machineSounds || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastSlamMs < 140) return;
    this.lastSlamMs = nowMs;

    const t = this.ctx.currentTime;
    const out = this.compressor;
    const amp = Math.min(1, Math.max(0.25, intensity));

    // Heavy hydraulic sub thud
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, t);
    sub.frequency.exponentialRampToValueAtTime(31, t + 0.18);
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.42 * amp, t + 0.005);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    sub.connect(sg);
    sg.connect(out);
    sub.start(t);
    sub.stop(t + 0.24);

    // Steel anvil clank
    this.noiseBurst(t, 0.045, 780, 1.8, 0.18 * amp);
    // Short pneumatic exhaust hiss right after lock
    this.noiseBurst(t + 0.04, 0.14, 2400, 0.9, 0.065 * amp);
  }

  public playPressureCreak(severity: number) {
    if (this.muted || !this.machineSounds || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const out = this.compressor;
    const s = Math.max(0.2, Math.min(1, severity));

    // Metallic groaning tension flex
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const base = 115 + Math.random() * 55;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.linearRampToValueAtTime(base * (1.18 + s * 0.22), t + 0.16);
    osc.frequency.linearRampToValueAtTime(base * 0.92, t + 0.28);
    filt.type = 'bandpass';
    filt.frequency.value = 460 + s * 380;
    filt.Q.value = 5.5;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14 * s, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(filt);
    filt.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.32);

    // Tiny fracture snap
    this.noiseBurst(t + 0.02, 0.025, 3100, 2.0, 0.12 * s);
  }

  public playArenaBurst() {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const out = this.compressor;

    // 1. Massive sub-bass boom
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 0.72);
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.85, t + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    sub.connect(sg);
    sg.connect(out);
    sub.start(t);
    sub.stop(t + 0.88);

    // 2. Explosive low-mid pressure roar
    this.noiseBurst(t, 0.65, 320, 0.55, 0.62);
    // 3. Structural steel rip crack
    this.noiseBurst(t, 0.22, 1850, 0.9, 0.45);
    // 4. Cascading metal/glass debris pings
    for (let i = 0; i < 8; i++) {
      const delay = 0.03 + i * 0.045 + Math.random() * 0.03;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(520 + Math.random() * 1900, t + delay);
      g.gain.setValueAtTime(0.11 * (1 - i * 0.09), t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.18);
      osc.connect(g);
      g.connect(out);
      osc.start(t + delay);
      osc.stop(t + delay + 0.2);
    }
  }

  private noiseBurst(startTime: number, dur: number, freq: number, q: number, gainAmp: number) {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(gainAmp, startTime + Math.min(0.004, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.compressor);
    src.start(startTime, Math.random() * 0.5, dur + 0.02);
  }
}
