import { SoundPreset, TimlScale } from '../types/simulation';

const SCALES: Record<TimlScale, number[]> = {
  pentatonic: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
  major: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 19, 24],
  minor: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 19, 24],
  lydian: [0, 2, 4, 6, 7, 9, 11, 12, 14, 18, 19, 24],
};

class IndustrialSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private lastPopTime = 0;
  private lastNoteTime = 0;
  private lastClangTime = 0;
  private lastCreakTime = 0;
  private lastBounceTime = 0;
  private activePopBurst = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.mediaDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.mediaDest);

      // Build reusable noise buffer
      const length = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.48, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getAudioStream(): MediaStream | null {
    this.unlock();
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  /** Crisp ball crush / split pop sound — strictly rate-limited so dense crushes stay clean */
  public playCrush(preset: SoundPreset, densityRatio = 0): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const minInterval = densityRatio > 0.5 ? 0.032 : 0.022;
    if (now - this.lastPopTime < minInterval) return;
    this.lastPopTime = now;
    this.activePopBurst = (this.activePopBurst + 1) % 16;

    const pitchShift = 1 + densityRatio * 0.42 + (Math.random() - 0.5) * 0.14;
    const out = this.compressor;

    if (preset === 'pop' || preset === 'bubble') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const base = preset === 'bubble' ? 280 : 340;
      osc.frequency.setValueAtTime(base * pitchShift, now);
      osc.frequency.exponentialRampToValueAtTime((preset === 'bubble' ? 760 : 120) * pitchShift, now + 0.065);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.08);
      return;
    }

    if (preset === 'cork') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190 * pitchShift, now);
      osc.frequency.exponentialRampToValueAtTime(640 * pitchShift, now + 0.025);
      osc.frequency.exponentialRampToValueAtTime(150 * pitchShift, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.09);
      this.playNoiseBurst(0.03, 1800 * pitchShift, 2.5, 0.14);
      return;
    }

    if (preset === 'egg') {
      this.playNoiseBurst(0.045, 2900 * pitchShift, 1.4, 0.28);
      this.playNoiseBurst(0.02, 5200 * pitchShift, 3.0, 0.16);
      return;
    }

    if (preset === 'glass') {
      const freqs = [1480, 2240, 3190];
      freqs.forEach((f, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * pitchShift, now);
        gain.gain.setValueAtTime(0.09 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12 - idx * 0.02);
        osc.connect(gain).connect(out);
        osc.start(now);
        osc.stop(now + 0.13);
      });
      return;
    }

    if (preset === 'bearing') {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(920 * pitchShift, now);
      osc2.frequency.setValueAtTime(2460 * pitchShift, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.095);
      return;
    }

    if (preset === 'hydraulic') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(680 * pitchShift, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.07);
      osc.frequency.setValueAtTime(140 * pitchShift, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.075);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(filter).connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.085);
      this.playNoiseBurst(0.04, 1400, 1.8, 0.1);
      return;
    }

    // marimba
    const notes = SCALES.pentatonic;
    const semi = notes[this.activePopBurst % notes.length];
    const freq = 330 * Math.pow(2, semi / 12);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Subtle steel machine stroke thud / hydraulic hiss */
  public playMachineThud(intensity = 0.5): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastClangTime < 0.18) return;
    this.lastClangTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.11);
    gain.gain.setValueAtTime(0.16 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.13);

    this.playNoiseBurst(0.06, 850, 2.2, 0.05 * intensity);
  }

  /** Heavy metallic creak / stress tick when ring nears failure */
  public playStressCreak(stress01: number): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const gap = 0.28 - stress01 * 0.16;
    if (now - this.lastCreakTime < gap) return;
    this.lastCreakTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    const base = 180 + Math.random() * 240 + stress01 * 280;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * (0.85 + Math.random() * 0.3), now + 0.09);
    filter.type = 'bandpass';
    filter.frequency.value = base * 2.1;
    filter.Q.value = 6;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08 * stress01, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(filter).connect(gain).connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Massive industrial ring breach explosion sound */
  public playRingBreach(): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass pressure wave boom
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.65);
    subGain.gain.setValueAtTime(0.85, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sub.connect(subGain).connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.75);

    // 2. Steel snap / broadband fracture noise
    this.playNoiseBurst(0.55, 620, 0.7, 0.55);
    this.playNoiseBurst(0.22, 2600, 1.2, 0.35);

    // 3. Cascading metallic steel shards
    for (let i = 0; i < 6; i++) {
      const delay = 0.03 + i * 0.055 + Math.random() * 0.03;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(750 + Math.random() * 1400, now + delay);
      osc.frequency.exponentialRampToValueAtTime(220 + Math.random() * 200, now + delay + 0.18);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(0.16, now + delay + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.22);
      osc.connect(g).connect(this.compressor);
      osc.start(now + delay);
      osc.stop(now + delay + 0.24);
    }
  }

  /** Light subtle bounce ping for SimLoop / Color Takeover / Growing Ball */
  public playTick(freq = 440, vol = 0.14, dur = 0.06): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastBounceTime < 0.025) return;
    this.lastBounceTime = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g).connect(this.compressor);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  /** Musical marble landing note for ThisIsMyAI / TIML Studio */
  public playTimlNote(radial01: number, scale: TimlScale = 'pentatonic', volume = 0.13): void {
    if (this.muted || !this.ctx || !this.compressor || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastNoteTime < 0.028) return;
    this.lastNoteTime = now;

    const notes = SCALES[scale];
    const idx = Math.min(notes.length - 1, Math.max(0, Math.floor((1 - radial01) * notes.length)));
    const freq = 220 * Math.pow(2, notes[idx] / 12);

    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    harm.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harm.frequency.setValueAtTime(freq * 2, now);

    const hg = this.ctx.createGain();
    hg.gain.value = 0.18;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);

    osc.connect(g);
    harm.connect(hg).connect(g);
    g.connect(this.compressor);
    osc.start(now);
    harm.start(now);
    osc.stop(now + 0.36);
    harm.stop(now + 0.36);
  }

  private playNoiseBurst(duration: number, freq: number, q: number, vol: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter).connect(g).connect(this.compressor);
    src.start(now, Math.random() * 0.5, duration);
  }
}

export const soundEngine = new IndustrialSoundEngine();
