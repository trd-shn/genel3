import { PopSoundId } from '../types/simulation';

export const POP_SOUNDS: { id: PopSoundId; name: string }[] = [
  { id: 'bubble-pop', name: 'Baloncuk Pop' },
  { id: 'cork-pop', name: 'Mantar Patlaması' },
  { id: 'water-drop', name: 'Su Damlası' },
  { id: 'glass-clink', name: 'Cam Çınlaması' },
  { id: 'egg-crack', name: 'Kabuk Kırılması' },
  { id: 'marimba', name: 'Marimba ASMR' },
  { id: 'kalimba', name: 'Kalimba Tını' },
  { id: 'metallic-ping', name: 'Çelik Çınlama' },
  { id: 'laser-blip', name: 'Plazma Blip' },
  { id: 'wood-knock', name: 'Ahşap Tokmak' },
  { id: 'snap-click', name: 'Sert Çıt' },
  { id: 'crystal-chime', name: 'Kristal Çan' },
  { id: 'rubber-boing', name: 'Kauçuk Sekme' },
  { id: 'soft-thump', name: 'Derin Bas Pop' },
];

const PENTATONIC_RATIOS = [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5];

export class IndustrialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private lastPopTime = 0;
  private popNoteIdx = 0;
  private lastSlamTime = 0;
  private lastSteamTime = 0;
  private lastWarningTime = 0;

  public ensureInit(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 8;
    this.compressor.attack.value = 0.002;
    this.compressor.release.value = 0.12;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.65;

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    try {
      this.streamDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.streamDest);
    } catch {
      this.streamDest = null;
    }

    // Pre-generate 1.5s white noise buffer for hydraulic steam, metallic cracks & explosion
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  public getMediaStream(): MediaStream | null {
    this.ensureInit();
    return this.streamDest?.stream ?? null;
  }

  public setVolume(vol: number, enabled: boolean): void {
    if (!this.masterGain || !this.ctx) return;
    const target = enabled ? Math.max(0, Math.min(1, vol)) * 0.78 : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  public playPop(soundId: PopSoundId, intensity = 1, enabled = true): void {
    if (!enabled) return;
    this.ensureInit();
    if (!this.ctx || !this.compressor) return;

    const now = this.ctx.currentTime;
    // Smart polyphony throttling (max ~20 distinct pops/sec so massive crushes stay super clean!)
    if (now - this.lastPopTime < 0.042) return;
    this.lastPopTime = now;

    const noteRatio = PENTATONIC_RATIOS[this.popNoteIdx % PENTATONIC_RATIOS.length];
    this.popNoteIdx++;
    const jitter = 0.94 + Math.random() * 0.12;
    const gainScale = Math.min(1, 0.45 + intensity * 0.35);

    switch (soundId) {
      case 'bubble-pop': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f0 = 320 * noteRatio * jitter;
        osc.frequency.setValueAtTime(f0 * 0.72, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 2.35, now + 0.055);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.32 * gainScale, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.08);
        break;
      }

      case 'cork-pop': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const f0 = 260 * jitter;
        osc.frequency.setValueAtTime(f0 * 0.55, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 3.1, now + 0.032);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.1, now + 0.07);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.4 * gainScale, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }

      case 'water-drop': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f0 = 520 * noteRatio * jitter;
        osc.frequency.setValueAtTime(f0 * 0.65, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.9, now + 0.09);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28 * gainScale, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.12);
        break;
      }

      case 'glass-clink': {
        for (const mult of [1, 2.76]) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1180 * noteRatio * mult * jitter, now);
          g.gain.setValueAtTime(0.18 * gainScale / mult, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.16 / mult);
          osc.connect(g);
          g.connect(this.compressor);
          osc.start(now);
          osc.stop(now + 0.18);
        }
        break;
      }

      case 'egg-crack': {
        if (this.noiseBuffer) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2400 * jitter, now);
          bp.Q.value = 3.2;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.45 * gainScale, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
          src.connect(bp);
          bp.connect(g);
          g.connect(this.compressor);
          src.start(now, Math.random() * 0.8, 0.05);
        }
        break;
      }

      case 'marimba': {
        const osc = this.ctx.createOscillator();
        const over = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        over.type = 'triangle';
        const f = 293.66 * noteRatio;
        osc.frequency.setValueAtTime(f, now);
        over.frequency.setValueAtTime(f * 4, now);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.08 * gainScale, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        g.gain.setValueAtTime(0.32 * gainScale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        over.connect(og);
        og.connect(this.compressor);
        g.connect(this.compressor);
        osc.start(now);
        over.start(now);
        osc.stop(now + 0.24);
        over.stop(now + 0.05);
        break;
      }

      case 'kalimba': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(392 * noteRatio, now);
        g.gain.setValueAtTime(0.28 * gainScale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.28);
        break;
      }

      case 'metallic-ping': {
        for (const mult of [1, 1.58, 2.41]) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'square';
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'bandpass';
          lp.frequency.value = 920 * mult * jitter;
          lp.Q.value = 6;
          osc.frequency.setValueAtTime(840 * noteRatio * mult * jitter, now);
          g.gain.setValueAtTime(0.14 * gainScale / mult, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.connect(lp);
          lp.connect(g);
          g.connect(this.compressor);
          osc.start(now);
          osc.stop(now + 0.16);
        }
        break;
      }

      case 'laser-blip': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const f = 980 * jitter;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.07);
        g.gain.setValueAtTime(0.18 * gainScale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.08);
        break;
      }

      case 'wood-knock': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 440 * noteRatio * jitter;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.035);
        g.gain.setValueAtTime(0.36 * gainScale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      }

      case 'snap-click': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1800 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.018);
        g.gain.setValueAtTime(0.28 * gainScale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.026);
        break;
      }

      case 'crystal-chime': {
        for (const m of [1, 2.01]) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1320 * noteRatio * m, now);
          g.gain.setValueAtTime(0.16 * gainScale / m, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.connect(g);
          g.connect(this.compressor);
          osc.start(now);
          osc.stop(now + 0.27);
        }
        break;
      }

      case 'rubber-boing': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 220 * jitter;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 2.4, now + 0.05);
        osc.frequency.exponentialRampToValueAtTime(f * 1.4, now + 0.13);
        g.gain.setValueAtTime(0.3 * gainScale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }

      case 'soft-thump': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(175 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
        g.gain.setValueAtTime(0.42 * gainScale, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }
    }
  }

  // Heavy industrial hydraulic ram slam (steel anvil thud + metallic resonance)
  public playHydraulicSlam(power = 1, enabled = true): void {
    if (!enabled) return;
    this.ensureInit();
    if (!this.ctx || !this.compressor) return;

    const now = this.ctx.currentTime;
    if (now - this.lastSlamTime < 0.24) return;
    this.lastSlamTime = now;

    // 1. Sub-bass hydraulic impact punch
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.18);
    subGain.gain.setValueAtTime(0.45 * Math.min(1.2, power), now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    sub.connect(subGain);
    subGain.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.24);

    // 2. Heavy steel anvil clang (filtered noise + metallic partial)
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620, now);
      bp.Q.value = 2.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 * Math.min(1.2, power), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.compressor);
      src.start(now, Math.random() * 0.5, 0.16);
    }

    const metal = this.ctx.createOscillator();
    const metalG = this.ctx.createGain();
    metal.type = 'triangle';
    metal.frequency.setValueAtTime(340 + Math.random() * 45, now);
    metalG.gain.setValueAtTime(0.11 * Math.min(1.2, power), now);
    metalG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    metal.connect(metalG);
    metalG.connect(this.compressor);
    metal.start(now);
    metal.stop(now + 0.18);
  }

  // Pressurized hydraulic piston steam/air vent hiss
  public playSteamVent(enabled = true): void {
    if (!enabled) return;
    this.ensureInit();
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    if (now - this.lastSteamTime < 0.55) return;
    this.lastSteamTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.compressor);
    src.start(now, Math.random() * 0.5, 0.26);
  }

  // Structural fatigue creak / pressure overload warning near 90%
  public playOverpressureCreak(pressureRatio: number, enabled = true): void {
    if (!enabled) return;
    this.ensureInit();
    if (!this.ctx || !this.compressor) return;

    const now = this.ctx.currentTime;
    const minInterval = pressureRatio > 0.92 ? 0.22 : 0.45;
    if (now - this.lastWarningTime < minInterval) return;
    this.lastWarningTime = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 950;
    osc.frequency.setValueAtTime(140 + pressureRatio * 180, now);
    osc.frequency.linearRampToValueAtTime(110 + pressureRatio * 140, now + 0.08);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // MASSIVE Arena Platform Containment Explosion!
  public playArenaExplosion(enabled = true): void {
    if (!enabled) return;
    this.ensureInit();
    if (!this.ctx || !this.compressor) return;

    const now = this.ctx.currentTime;

    // 1. Deep catastrophic shockwave boom
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.72);
    subG.gain.setValueAtTime(0.85, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    sub.connect(subG);
    subG.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.9);

    // 2. Massive structural steel blast roar
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.95);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.75, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.compressor);
      src.start(now, 0, 1.1);
    }

    // 3. Flying steel fragment shatter pings
    for (let i = 0; i < 6; i++) {
      const delay = i * 0.035 + Math.random() * 0.03;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600 + Math.random() * 1400, now + delay);
      g.gain.setValueAtTime(0.16, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.22);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now + delay);
      osc.stop(now + delay + 0.25);
    }
  }
}
