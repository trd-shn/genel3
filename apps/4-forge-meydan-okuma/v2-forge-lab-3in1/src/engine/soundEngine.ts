import { PopSoundId } from '../types/studio';

const PENTATONIC_HZ = [
  220.0, 246.94, 293.66, 329.63, 392.0,
  440.0, 493.88, 587.33, 659.25, 783.99,
  880.0, 987.77, 1174.66, 1318.51,
];

class IndustrialSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private lastPopTime = 0;
  private lastThumpTime = 0;
  private lastCreakTime = 0;
  private lastNoteTime = 0;

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 8;
      comp.attack.value = 0.002;
      comp.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.52 : 0;

      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      try {
        this.streamDest = this.ctx.createMediaStreamDestination();
        comp.connect(this.streamDest);
      } catch {
        this.streamDest = null;
      }

      // Reusable white noise buffer (1.5s)
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, Math.floor(sr * 1.5), sr);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setEnabled(v: boolean) {
    this.enabled = v;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(v ? 0.52 : 0, this.ctx.currentTime, 0.02);
    }
  }

  public getRecordingStream(): MediaStream | null {
    this.unlock();
    return this.streamDest ? this.streamDest.stream : null;
  }

  /**
   * Crisp satisfying crush/pop sound triggered ONLY on real opposing-pinch ball splits!
   */
  public playCrush(style: PopSoundId, ballCount: number, intensity = 1) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Dynamic rate limiting so massive simultaneous crushes stay punchy, never muddy
    const minGap = ballCount > 450 ? 0.032 : ballCount > 150 ? 0.022 : 0.014;
    if (now - this.lastPopTime < minGap) return;
    this.lastPopTime = now;

    const densityScale = Math.max(0.32, 1 - ballCount / 2200);
    const vol = Math.min(0.45, 0.24 * intensity * densityScale);
    const pitchLift = 1 + Math.min(0.65, Math.log10(Math.max(1, ballCount)) * 0.16);
    const jitter = 0.92 + Math.random() * 0.18;

    if (style === 'pop' || style === 'cork') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const base = (style === 'cork' ? 280 : 390) * pitchLift * jitter;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * (style === 'cork' ? 2.8 : 2.1), now + 0.028);
      osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.075);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (style === 'cork' ? 0.085 : 0.062));
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.09);

      if (style === 'cork' && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1400 * jitter;
        bp.Q.value = 2.4;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(vol * 0.4, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.masterGain);
        src.start(now, Math.random() * 0.8, 0.03);
      }
    } else if (style === 'metallic') {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc1.type = 'triangle';
      osc2.type = 'square';
      const f = 540 * pitchLift * jitter;
      osc1.frequency.setValueAtTime(f, now);
      osc2.frequency.setValueAtTime(f * 1.618, now);
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = f * 1.4;
      hp.Q.value = 5.5;
      gain.gain.setValueAtTime(vol * 0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
      osc1.connect(hp);
      osc2.connect(hp);
      hp.connect(gain);
      gain.connect(this.masterGain);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.1);
      osc2.stop(now + 0.1);
    } else if (style === 'glass') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const f = (1250 + Math.random() * 650) * Math.min(1.4, pitchLift);
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.04);
      gain.gain.setValueAtTime(vol * 0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (style === 'hydraulic' || style === 'shell') {
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(style === 'shell' ? 2200 * jitter : 650 * jitter, now);
        bp.frequency.exponentialRampToValueAtTime(style === 'shell' ? 900 : 180, now + 0.055);
        bp.Q.value = style === 'shell' ? 3.2 : 1.6;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(vol * 0.9, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.masterGain);
        src.start(now, Math.random() * 0.8, 0.065);
      }
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(style === 'shell' ? 420 : 160, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.05);
      g.gain.setValueAtTime(vol * 0.7, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  /**
   * Heavy industrial piston bottom-out / anvil impact thud.
   */
  public playMachineImpact(strength = 0.7) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastThumpTime < 0.18) return;
    this.lastThumpTime = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    g.gain.setValueAtTime(Math.min(0.28, 0.18 * strength), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);

    // Subtle hydraulic pneumatic hiss
    if (this.noiseBuffer && strength > 0.45) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1850;
      hp.Q.value = 1.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.035 * strength, now);
      ng.gain.exponentialRampToValueAtTime(0.0006, now + 0.09);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, Math.random() * 0.7, 0.1);
    }
  }

  /**
   * High-pressure flange bolt shear / steel stress snap!
   */
  public playBoltSnap() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCreakTime < 0.08) return;
    this.lastCreakTime = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = 900 + Math.random() * 600;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.085);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 4;
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Massive structural ring/platform shatter blast!
   */
  public playPlatformShatter() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass pressure boom
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.55);
    subG.gain.setValueAtTime(0.65, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.68);

    // 2. Metallic shearing noise burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3600, now);
      lp.frequency.exponentialRampToValueAtTime(260, now + 0.6);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.5, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0, 0.72);
    }

    // 3. Flying steel shard clangs
    for (let i = 0; i < 4; i++) {
      const delay = i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const freq = 420 + i * 210 + Math.random() * 140;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + delay + 0.24);
      g.gain.setValueAtTime(0.14, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.3);
    }
  }

  /**
   * Pure harmonic marble landing note for ThisIsMyAI (TIML Engine & Pixel Me).
   */
  public playMarbleNote(ringNorm: number, volume = 0.14, calm = false) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastNoteTime < 0.036) return;
    this.lastNoteTime = now;

    const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, Math.floor((1 - ringNorm) * (PENTATONIC_HZ.length - 1))));
    const freq = PENTATONIC_HZ[idx] * (calm ? 0.75 : 1);

    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    harmonic.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const hg = this.ctx.createGain();
    hg.gain.value = calm ? 0.08 : 0.18;

    const decay = calm ? 0.42 : 0.24;
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(Math.min(0.24, volume), now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0006, now + decay);

    osc.connect(g);
    harmonic.connect(hg);
    hg.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    harmonic.start(now);
    osc.stop(now + decay + 0.02);
    harmonic.stop(now + decay + 0.02);
  }
}

export const soundEngine = new IndustrialSoundEngine();
