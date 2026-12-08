import { PopSoundId, TimlInstrumentId } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private lastPopTime = 0;
  private popStepIndex = 0;
  private lastSlamTime = 0;
  private lastCreakTime = 0;
  private activeVoices = 0;
  private maxVoices = 26;

  private enabled = true;
  private volume = 0.65;
  private machineSounds = true;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;

      // Soft dynamics compressor so cascades of pops sound punchy, warm, and never clip
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.002;
      comp.release.value = 0.09;

      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      try {
        this.recordDest = this.ctx.createMediaStreamDestination();
        comp.connect(this.recordDest);
      } catch {
        this.recordDest = null;
      }

      this.buildNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public getRecordStream(): MediaStream | null {
    this.unlock();
    return this.recordDest?.stream ?? null;
  }

  public setSettings(enabled: boolean, volume: number, machineSounds: boolean) {
    this.enabled = enabled;
    this.volume = volume;
    this.machineSounds = machineSounds;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? volume * 0.85 : 0, this.ctx.currentTime, 0.02);
    }
  }

  private buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  /** Play one of the 14 NexusBoxLab-inspired pop sounds with smart rate limiting & harmonic cascade stepping */
  public playPop(kind: PopSoundId, cascadeBoost = 0) {
    if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Governor: crisp max ~26 pops/sec so massive crushes feel ASMR-clean, not static noise
    if (now - this.lastPopTime < 0.032 || this.activeVoices >= this.maxVoices) return;
    this.lastPopTime = now;

    // Reset cascade melody if > 0.35s since last burst
    if (now - this.lastPopTime > 0.35) this.popStepIndex = 0;
    const pentatonic = [1, 1.122, 1.26, 1.498, 1.682, 2.0, 2.245, 2.52];
    const pitchMul = pentatonic[this.popStepIndex % pentatonic.length] * (1 + Math.min(0.35, cascadeBoost * 0.04));
    this.popStepIndex = (this.popStepIndex + 1) % 16;

    this.activeVoices++;
    const releaseVoice = (dur: number) => {
      window.setTimeout(() => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      }, dur * 1000 + 40);
    };

    const out = this.masterGain;
    const rand = 0.94 + Math.random() * 0.12;

    switch (kind) {
      case 'classic-pop': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const base = 360 * (0.85 + (this.popStepIndex % 6) * 0.09) * rand;
        osc.frequency.setValueAtTime(base * 0.65, now);
        osc.frequency.exponentialRampToValueAtTime(base * 2.3, now + 0.022);
        osc.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.075);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.34, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.09);
        releaseVoice(0.09);
        break;
      }
      case 'cork': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const f = 240 * rand * (0.9 + (this.popStepIndex % 5) * 0.06);
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 3.8, now + 0.032);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.42, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.075);
        this.playNoiseBurst(now, 0.035, 1600, 1.5, 0.18);
        releaseVoice(0.08);
        break;
      }
      case 'bubble': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 290 * pitchMul * 0.8;
        osc.frequency.setValueAtTime(f * 0.55, now);
        osc.frequency.exponentialRampToValueAtTime(f * 2.6, now + 0.065);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.32, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.1);
        releaseVoice(0.1);
        break;
      }
      case 'metallic-ping': {
        const base = 720 * pitchMul * rand;
        [1, 2.76].forEach((ratio, idx) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(base * ratio, now);
          g.gain.setValueAtTime(idx === 0 ? 0.22 : 0.09, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + (idx === 0 ? 0.18 : 0.09));
          osc.connect(g);
          g.connect(out);
          osc.start(now);
          osc.stop(now + 0.2);
        });
        releaseVoice(0.2);
        break;
      }
      case 'glass-snap': {
        this.playNoiseBurst(now, 0.055, 4200 * rand, 3.0, 0.26);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2200 * rand, now);
        osc.frequency.exponentialRampToValueAtTime(1480 * rand, now + 0.06);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.075);
        releaseVoice(0.08);
        break;
      }
      case 'egg-crack': {
        this.playNoiseBurst(now, 0.025, 2900 * rand, 2.2, 0.3);
        this.playNoiseBurst(now + 0.014, 0.032, 1850 * rand, 1.8, 0.2);
        releaseVoice(0.06);
        break;
      }
      case 'hydraulic-click': {
        this.playNoiseBurst(now, 0.03, 1200 * rand, 2.6, 0.28);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(520 * rand, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.028);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.04);
        releaseVoice(0.045);
        break;
      }
      case 'marimba': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 330 * pitchMul;
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.32, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.24);
        releaseVoice(0.24);
        break;
      }
      case 'woodblock': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const f = 680 * (0.85 + (this.popStepIndex % 4) * 0.14) * rand;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.82, now + 0.045);
        g.gain.setValueAtTime(0.34, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.06);
        releaseVoice(0.06);
        break;
      }
      case 'spark-zap': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1900 * rand, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.055);
        this.playNoiseBurst(now, 0.025, 5500, 1.5, 0.14);
        releaseVoice(0.06);
        break;
      }
      case 'laser-blip': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1180 * pitchMul * 0.7, now);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.075);
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.085);
        releaseVoice(0.09);
        break;
      }
      case 'coin-chime': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 988 * (0.8 + (this.popStepIndex % 5) * 0.1);
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.setValueAtTime(f * 1.335, now + 0.035);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.18);
        releaseVoice(0.18);
        break;
      }
      case 'water-drop': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 460 * rand * (0.85 + (this.popStepIndex % 5) * 0.08);
        osc.frequency.setValueAtTime(f * 0.7, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.95, now + 0.055);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.3, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.075);
        releaseVoice(0.08);
        break;
      }
      case 'punch-thud': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(195 * rand, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
        g.gain.setValueAtTime(0.45, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.1);
        releaseVoice(0.1);
        break;
      }
    }
  }

  /** Heavy industrial steel jaw slam + pneumatic air-brake hiss */
  public playMachineSlam(intensity = 1.0) {
    if (!this.enabled || !this.machineSounds || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastSlamTime < 0.14) return;
    this.lastSlamTime = now;

    const out = this.masterGain;
    const v = Math.min(1, Math.max(0.25, intensity));

    // 1. Sub-bass hydraulic ram thump
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    sg.gain.setValueAtTime(0.36 * v, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    sub.connect(sg);
    sg.connect(out);
    sub.start(now);
    sub.stop(now + 0.2);

    // 2. Hardened steel anvil clang partials
    [340, 585, 920].forEach((freq, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq * (0.97 + Math.random() * 0.06), now);
      g.gain.setValueAtTime((0.085 / (i + 1)) * v, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11 + i * 0.02);
      o.connect(g);
      g.connect(out);
      o.start(now);
      o.stop(now + 0.18);
    });

    // 3. Brief pressurized pneumatic hiss right after lock
    this.playNoiseBurst(now + 0.02, 0.12, 2400, 0.9, 0.075 * v);
  }

  /** Metallic creak / steam hiss when chamber approaches critical pressure (> 78%) */
  public playPressureCreak(stress: number) {
    if (!this.enabled || !this.machineSounds || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const minGap = Math.max(0.18, 0.75 - stress * 0.55);
    if (now - this.lastCreakTime < minGap) return;
    this.lastCreakTime = now;

    // Steam leak hiss
    this.playNoiseBurst(now, 0.16, 3600 + stress * 2000, 2.2, 0.06 + stress * 0.08);
    // Rivet strain ping
    if (stress > 0.75) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(140 + Math.random() * 190, now);
      o.frequency.exponentialRampToValueAtTime(90, now + 0.12);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(now);
      o.stop(now + 0.14);
    }
  }

  /** MASSIVE industrial containment chamber rupture & explosion! */
  public playArenaExplosion() {
    if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const out = this.masterGain;

    // 1. Seismic sub-bass boom
    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(135, now);
    boom.frequency.exponentialRampToValueAtTime(22, now + 0.9);
    bg.gain.setValueAtTime(0.95, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    boom.connect(bg);
    bg.connect(out);
    boom.start(now);
    boom.stop(now + 1.2);

    // 2. Distorted pressure wave punch
    const punch = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(220, now);
    punch.frequency.exponentialRampToValueAtTime(36, now + 0.35);
    pg.gain.setValueAtTime(0.42, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    punch.connect(pg);
    pg.connect(out);
    punch.start(now);
    punch.stop(now + 0.42);

    // 3. Broad explosive roar + steel rip noise
    this.playNoiseBurst(now, 0.95, 540, 0.55, 0.72);
    this.playNoiseBurst(now, 0.42, 1850, 0.8, 0.45);
    this.playNoiseBurst(now + 0.03, 0.28, 4800, 1.4, 0.28);

    // 4. Flying steel shrapnel / bolt pings
    for (let i = 0; i < 6; i++) {
      const t = now + 0.04 + i * 0.055 + Math.random() * 0.04;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const f = 520 + Math.random() * 1450;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.16);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + 0.2);
    }
  }

  private lastNoteTime = 0;

  /** Play a tuned acoustic landing note for This is my Labs (real gravity -> real sound!) */
  public playMarbleNote(
    freqHz: number,
    instrument: TimlInstrumentId,
    velocity = 0.65,
    bypassRateLimit = false
  ) {
    if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (!bypassRateLimit && (now - this.lastNoteTime < 0.036 || this.activeVoices >= this.maxVoices)) return;
    this.lastNoteTime = now;

    this.activeVoices++;
    const release = (dur: number) => {
      window.setTimeout(() => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      }, dur * 1000 + 40);
    };

    const out = this.masterGain;
    const gainPeak = Math.min(0.32, Math.max(0.03, velocity * 0.24));

    switch (instrument) {
      case 'marimba': {
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const g1 = this.ctx.createGain();
        const g2 = this.ctx.createGain();
        o1.type = 'sine';
        o2.type = 'sine';
        o1.frequency.setValueAtTime(freqHz, now);
        o2.frequency.setValueAtTime(freqHz * 4.0, now); // classic rosewood bar overtone
        g1.gain.setValueAtTime(0.001, now);
        g1.gain.linearRampToValueAtTime(gainPeak, now + 0.004);
        g1.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
        g2.gain.setValueAtTime(gainPeak * 0.22, now);
        g2.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
        o1.connect(g1);
        o2.connect(g2);
        g1.connect(out);
        g2.connect(out);
        o1.start(now);
        o2.start(now);
        o1.stop(now + 0.36);
        o2.stop(now + 0.065);
        release(0.36);
        break;
      }
      case 'glass-harp': {
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o1.type = 'sine';
        o2.type = 'triangle';
        o1.frequency.setValueAtTime(freqHz * 2, now);
        o2.frequency.setValueAtTime(freqHz * 4.01, now);
        const g2 = this.ctx.createGain();
        g2.gain.value = 0.14;
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(gainPeak * 0.72, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
        o1.connect(g);
        o2.connect(g2);
        g2.connect(g);
        g.connect(out);
        o1.start(now);
        o2.start(now);
        o1.stop(now + 0.6);
        o2.stop(now + 0.6);
        release(0.6);
        break;
      }
      case 'kalimba': {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freqHz, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(gainPeak * 0.9, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
        o.connect(g);
        g.connect(out);
        o.start(now);
        o.stop(now + 0.44);
        this.playNoiseBurst(now, 0.014, freqHz * 3.5, 4.0, gainPeak * 0.18);
        release(0.44);
        break;
      }
      case 'piano': {
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o1.type = 'triangle';
        o2.type = 'sine';
        o1.frequency.setValueAtTime(freqHz, now);
        o2.frequency.setValueAtTime(freqHz * 2.002, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(5200, freqHz * 7), now);
        filter.frequency.exponentialRampToValueAtTime(Math.max(320, freqHz * 1.8), now + 0.45);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(gainPeak * 0.85, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
        o1.connect(filter);
        o2.connect(filter);
        filter.connect(g);
        g.connect(out);
        o1.start(now);
        o2.start(now);
        o1.stop(now + 0.58);
        o2.stop(now + 0.58);
        release(0.58);
        break;
      }
      case 'steel-drum': {
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o1.type = 'sine';
        o2.type = 'sine';
        o1.frequency.setValueAtTime(freqHz * 0.99, now);
        o1.frequency.exponentialRampToValueAtTime(freqHz, now + 0.025);
        o2.frequency.setValueAtTime(freqHz * 2.0, now);
        const g2 = this.ctx.createGain();
        g2.gain.value = 0.42;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(gainPeak * 0.85, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
        o1.connect(g);
        o2.connect(g2);
        g2.connect(g);
        g.connect(out);
        o1.start(now);
        o2.start(now);
        o1.stop(now + 0.4);
        o2.stop(now + 0.4);
        release(0.4);
        break;
      }
      case 'wood-marble': {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freqHz * 1.6, now);
        o.frequency.exponentialRampToValueAtTime(freqHz * 1.15, now + 0.032);
        g.gain.setValueAtTime(gainPeak * 1.05, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);
        o.connect(g);
        g.connect(out);
        o.start(now);
        o.stop(now + 0.075);
        this.playNoiseBurst(now, 0.012, 2600, 2.2, gainPeak * 0.28);
        release(0.08);
        break;
      }
    }
  }

  private playNoiseBurst(startTime: number, duration: number, freq: number, q: number, peakGain: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.008, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }
}
