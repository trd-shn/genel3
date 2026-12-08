import { PopSoundId } from '../types/simulation';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.55;
  private lastPopTime = 0;
  private lastClankTime = 0;
  private lastNoteTime = 0;
  private lastCreakTime = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setConfig(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public unlock() {
    this.ensureContext();
  }

  public playPop(style: PopSoundId, ballCount = 10) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Rate-limit pops so massive chain crushes remain punchy & never distort
    const minInterval = ballCount > 400 ? 0.032 : ballCount > 100 ? 0.024 : 0.016;
    if (now - this.lastPopTime < minInterval) return;
    this.lastPopTime = now;

    const gain = ctx.createGain();
    const osc = ctx.createOscillator();
    const pitchBoost = Math.min(1.6, 1 + Math.log10(Math.max(1, ballCount)) * 0.16);
    const jitter = 0.92 + Math.random() * 0.16;

    const vol = this.volume * 0.24;

    if (style === 'hydraulic-pop') {
      osc.type = 'triangle';
      const f0 = 320 * pitchBoost * jitter;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 2.4, now + 0.025);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.065);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (style === 'cork') {
      osc.type = 'sine';
      const f0 = 240 * pitchBoost * jitter;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 3.1, now + 0.038);
      gain.gain.setValueAtTime(vol * 1.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (style === 'metallic') {
      osc.type = 'square';
      const f0 = 620 * pitchBoost * jitter;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800 * jitter, now);
      filter.Q.setValueAtTime(6, now);
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.55, now + 0.08);
      gain.gain.setValueAtTime(vol * 0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (style === 'glass') {
      osc.type = 'sine';
      const f0 = 1480 * pitchBoost * jitter;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.35, now + 0.03);
      gain.gain.setValueAtTime(vol * 0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } else {
      // bubble
      osc.type = 'sine';
      const f0 = 360 * pitchBoost * jitter;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, now + 0.055);
      gain.gain.setValueAtTime(vol * 0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  public playMachineImpact(intensity = 0.7) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (now - this.lastClankTime < 0.14) return;
    this.lastClankTime = now;

    // Low industrial hydraulic thump
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.13);
    gain.gain.setValueAtTime(this.volume * 0.28 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playStressCreak(stress01: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (now - this.lastCreakTime < 0.35) return;
    this.lastCreakTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420 + stress01 * 520, now);
    filter.Q.setValueAtTime(9, now);

    osc.frequency.setValueAtTime(88 + stress01 * 65, now);
    osc.frequency.linearRampToValueAtTime(72 + stress01 * 90, now + 0.18);

    gain.gain.setValueAtTime(this.volume * 0.07 * stress01, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playPlatformBurst() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Massive low-end pressure explosion boom
    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(150, now);
    boomOsc.frequency.exponentialRampToValueAtTime(24, now + 0.65);
    boomGain.gain.setValueAtTime(this.volume * 0.72, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    boomOsc.connect(boomGain);
    boomGain.connect(ctx.destination);
    boomOsc.start(now);
    boomOsc.stop(now + 0.78);

    // 2. White noise metallic debris blast
    const bufferSize = Math.floor(ctx.sampleRate * 0.65);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.18));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.55);
    filter.Q.setValueAtTime(1.2, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(this.volume * 0.55, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // 3. Metallic ring shrapnel pings
    const metalFreqs = [880, 1290, 1740, 2230, 3100];
    metalFreqs.forEach((f, idx) => {
      const mOsc = ctx.createOscillator();
      const mGain = ctx.createGain();
      mOsc.type = 'triangle';
      const delay = idx * 0.025;
      mOsc.frequency.setValueAtTime(f * (0.95 + Math.random() * 0.1), now + delay);
      mOsc.frequency.exponentialRampToValueAtTime(f * 0.78, now + delay + 0.35);
      mGain.gain.setValueAtTime(this.volume * 0.14, now + delay);
      mGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.38);
      mOsc.connect(mGain);
      mGain.connect(ctx.destination);
      mOsc.start(now + delay);
      mOsc.stop(now + delay + 0.4);
    });
  }

  public playMarbleNote(ringNormalized: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (now - this.lastNoteTime < 0.028) return;
    this.lastNoteTime = now;

    // D minor / F major pentatonic frequencies across 3 octaves (dreamy marimba/harp feel)
    const scale = [
      220.0, 261.63, 293.66, 329.63, 392.0,
      440.0, 523.25, 587.33, 659.25, 783.99,
      880.0, 1046.5, 1174.66, 1318.51, 1567.98,
    ];
    const idx = Math.min(scale.length - 1, Math.max(0, Math.floor((1 - ringNormalized) * scale.length)));
    const freq = scale[idx];

    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();
    const hGain = ctx.createGain();

    osc.type = 'sine';
    harmonic.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harmonic.frequency.setValueAtTime(freq * 2.0, now);

    const vol = this.volume * 0.13;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);

    hGain.gain.setValueAtTime(vol * 0.25, now);
    hGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

    osc.connect(gain);
    harmonic.connect(hGain);
    hGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 0.34);
    harmonic.stop(now + 0.12);
  }
}

export const soundEngine = new SoundEngine();
