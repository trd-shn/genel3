import { PopSoundId, TimlScaleId } from '../types/simulation';

const SCALES: Record<TimlScaleId, number[]> = {
  pentatonic: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5],
  marimba: [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
  crystal: [523.25, 587.33, 659.25, 739.99, 783.99, 987.77, 1046.5, 1174.66, 1318.51, 1567.98],
  lydian: [261.63, 293.66, 329.63, 369.99, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 739.99],
  minor: [220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 523.25, 587.33, 659.25],
  bell: [329.63, 392.0, 493.88, 587.33, 659.25, 783.99, 987.77, 1174.66, 1318.51],
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.65;
  private lastPopTime = 0;
  private lastMachineTime = 0;
  private lastNoteTime = 0;
  private lastStressTime = 0;
  private popCounter = 0;

  public ensureInit(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      try {
        this.streamDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.streamDest);
      } catch {
        this.streamDest = null;
      }

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.5);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public getAudioStream(): MediaStream | null {
    this.ensureInit();
    return this.streamDest ? this.streamDest.stream : null;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public playPop(kind: PopSoundId, densityBoost = 0): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Dynamic rate limiting so dense cascades sound crisp & satisfying
    const minGap = densityBoost > 0.6 ? 0.018 : 0.022;
    if (now - this.lastPopTime < minGap) return;
    this.lastPopTime = now;
    this.popCounter++;

    const pitchScale = 0.88 + ((this.popCounter * 37) % 100) / 310 + densityBoost * 0.28;
    const gainLevel = Math.max(0.11, 0.28 - densityBoost * 0.12);

    const out = this.compressor;

    switch (kind) {
      case 'pop': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(290 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(680 * pitchScale, now + 0.022);
        osc.frequency.exponentialRampToValueAtTime(160 * pitchScale, now + 0.068);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(gainLevel, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.072);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.075);
        break;
      }
      case 'cork': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(920 * pitchScale, now + 0.032);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(gainLevel * 1.15, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.06);
        this.playNoiseBurst(now, 0.028, 1800 * pitchScale, 2.2, gainLevel * 0.38);
        break;
      }
      case 'metal': {
        const base = 620 * pitchScale;
        [1, 1.47, 2.23].forEach((mult, idx) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(base * mult, now);
          g.gain.setValueAtTime(gainLevel * (0.5 / (idx + 1)), now);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14 / (idx + 0.6));
          osc.connect(g);
          g.connect(out);
          osc.start(now);
          osc.stop(now + 0.16);
        });
        break;
      }
      case 'glass': {
        const base = 1480 * pitchScale;
        [1, 1.31, 1.93].forEach((m, idx) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base * m, now);
          g.gain.setValueAtTime(gainLevel * (0.42 / (idx + 1)), now);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
          osc.connect(g);
          g.connect(out);
          osc.start(now);
          osc.stop(now + 0.1);
        });
        this.playNoiseBurst(now, 0.032, 4200, 1.6, gainLevel * 0.25);
        break;
      }
      case 'egg': {
        this.playNoiseBurst(now, 0.018, 2600 * pitchScale, 3.0, gainLevel * 0.9);
        this.playNoiseBurst(now + 0.012, 0.024, 1650 * pitchScale, 2.4, gainLevel * 0.6);
        break;
      }
      case 'rubber': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(520 * pitchScale, now);
        f.frequency.exponentialRampToValueAtTime(140 * pitchScale, now + 0.08);
        f.Q.value = 3.5;
        osc.frequency.setValueAtTime(340 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(120 * pitchScale, now + 0.08);
        g.gain.setValueAtTime(gainLevel * 0.9, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
        osc.connect(f);
        f.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }
      case 'wood': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(480 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(260 * pitchScale, now + 0.036);
        g.gain.setValueAtTime(gainLevel * 1.1, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.044);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      }
      case 'bubble': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(1120 * pitchScale, now + 0.06);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(gainLevel * 0.85, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.068);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.072);
        break;
      }
      case 'hydraulic': {
        this.playNoiseBurst(now, 0.045, 3100 * pitchScale, 1.4, gainLevel * 0.45);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(200 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.055);
        g.gain.setValueAtTime(gainLevel * 0.9, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.065);
        break;
      }
      case 'anvil': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(980 * pitchScale, now);
        f.Q.value = 5.0;
        osc.frequency.setValueAtTime(490 * pitchScale, now);
        g.gain.setValueAtTime(gainLevel * 0.85, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
        osc.connect(f);
        f.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }
    }
  }

  public playMachineSlam(intensity = 0.6): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastMachineTime < 0.16) return;
    this.lastMachineTime = now;

    const amp = Math.min(0.28, 0.11 + intensity * 0.16);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.13);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.145);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.15);

    // Subtle steel/pneumatic transient
    this.playNoiseBurst(now, 0.055, 780, 1.3, amp * 0.45);
  }

  public playStressCreak(stress: number): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const gap = Math.max(0.11, 0.42 - stress * 0.3);
    if (now - this.lastStressTime < gap) return;
    this.lastStressTime = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900 + stress * 1600, now);
    f.Q.value = 11;
    osc.frequency.setValueAtTime(240 + Math.random() * 190, now);
    osc.frequency.linearRampToValueAtTime(190 + Math.random() * 120, now + 0.07);
    g.gain.setValueAtTime(0.035 * stress, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
    osc.connect(f);
    f.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playPlatformBurst(): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Massive sub-bass boom
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.58);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.75, now + 0.008);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    sub.connect(subG);
    subG.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.68);

    // 2. Heavy broadband blast & steel tear
    this.playNoiseBurst(now, 0.42, 420, 0.6, 0.62);
    this.playNoiseBurst(now, 0.28, 1950, 0.9, 0.48);
    this.playNoiseBurst(now + 0.03, 0.35, 3600, 1.4, 0.32);

    // 3. Flying steel ring shard clangs
    const freqs = [520, 740, 1080, 1460, 1920, 2410];
    freqs.forEach((fr, i) => {
      if (!this.ctx || !this.compressor) return;
      const t = now + i * 0.022 + Math.random() * 0.015;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(fr * (0.92 + Math.random() * 0.16), t);
      osc.frequency.exponentialRampToValueAtTime(fr * 0.85, t + 0.24);
      g.gain.setValueAtTime(0.14 / (1 + i * 0.22), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playTimlNote(scaleId: TimlScaleId, normRing: number, intensity = 0.5): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastNoteTime < 0.028) return;
    this.lastNoteTime = now;

    const notes = SCALES[scaleId] || SCALES.pentatonic;
    const idx = Math.max(0, Math.min(notes.length - 1, Math.floor((1 - normRing) * notes.length)));
    const freq = notes[idx];

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const dur = scaleId === 'bell' || scaleId === 'crystal' ? 0.42 : scaleId === 'marimba' ? 0.18 : 0.26;
    osc.type = scaleId === 'marimba' || scaleId === 'pentatonic' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const amp = Math.min(0.16, 0.055 + intensity * 0.08);
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0006, now + dur);

    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    if (scaleId === 'bell' || scaleId === 'crystal') {
      const over = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * (scaleId === 'bell' ? 2.756 : 2.0), now);
      og.gain.setValueAtTime(amp * 0.28, now);
      og.gain.exponentialRampToValueAtTime(0.0005, now + dur * 0.65);
      over.connect(og);
      og.connect(this.compressor);
      over.start(now);
      over.stop(now + dur * 0.7);
    }
  }

  public playPixelSplitChord(bounceIndex: number): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const scale = SCALES.crystal;
    const baseIdx = Math.min(scale.length - 1, bounceIndex);
    const freq = scale[baseIdx] * (bounceIndex >= 8 ? 1.0 : 0.75);
    const count = Math.min(4, 1 + Math.floor(bounceIndex / 3));

    for (let i = 0; i < count; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      const f = freq * (i === 0 ? 1 : i === 1 ? 1.25 : i === 2 ? 1.5 : 2);
      const t = now + i * 0.014;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11 / Math.sqrt(count), t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.34);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.36);
    }
  }

  private playNoiseBurst(start: number, dur: number, freq: number, q: number, amp: number): void {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, start);
    filter.Q.setValueAtTime(q, start);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(amp, start);
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.compressor);
    src.start(start, Math.random() * 0.5, dur + 0.02);
  }
}

export const soundEngine = new SoundEngine();
