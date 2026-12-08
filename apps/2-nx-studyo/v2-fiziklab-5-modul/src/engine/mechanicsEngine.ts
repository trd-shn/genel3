import { mulberry32 } from './rng';

// simlooplab.com — gerçek mekaniklerin kısa, kesin tarayıcı deneyleri
// Soru → Test → Şüphe → Göster formatı; her değer gerçek formülle canlı hesaplanır.

export type ExperimentId = 'pulley' | 'bounces' | 'impact' | 'light';

export interface PulleyParams {
  effortKg: number; // çekme kuvveti (kg eşdeğeri)
  loadKg: number; // yük
  wheels: number; // makara sayısı (tasıyıcı ip kolu = wheels)
  effPerPulley: number; // her makaradan geçen çekme oranı (0.90 - 1.00)
}

export interface BounceParams {
  dropHeight: number; // m
  restitution: number; // e
  target: number; // "1001 sekme?"
  timeScale: number;
}

export interface ImpactParams {
  massKg: number;
  speedKmh: number; // 0 - 120 km/h
  crumpleM: number; // ezilme mesafesi
}

export interface LightParams {
  startAngleDeg: number;
  maxBounces: number;
  dispersionDeg: number; // her sekmede yayılma
  raySpeed: number;
}

export interface MechanicsConfig {
  exp: ExperimentId;
  pulley: PulleyParams;
  bounces: BounceParams;
  impact: ImpactParams;
  light: LightParams;
}

export interface MechanicsHooks {
  onBounce: () => void;
  onImpact: () => void;
}

export class MechanicsSim {
  public config: MechanicsConfig;
  public t = 0;
  private hooks: MechanicsHooks;
  private rng = mulberry32(7);

  // pulley state
  public pulleyY = 0; // yük yüksekliği (m, yukarı pozitif)
  public pulleyEffortY = 0; // çekilen ip uzunluğu
  public pulleyV = 0;
  public pulleyRunning = false;
  // bounces state
  public bounceY = 2;
  public bounceV = 0;
  public bounceCount = 0;
  public bounceTrail: { x: number; y: number }[] = [];
  // impact state
  public impactX = 0;
  public impactV = 0;
  public impactPhase: 'approach' | 'crush' | 'hold' = 'approach';
  public impactCrushProgress = 0;
  // light state
  public lightPos = { x: 0, y: 0 };
  public lightDir = 0;
  public lightPath: { x1: number; y1: number; x2: number; y2: number; alpha: number; hue: number }[] = [];
  public lightBounceCount = 0;

  constructor(config: MechanicsConfig, hooks: MechanicsHooks) {
    this.config = JSON.parse(JSON.stringify(config));
    this.hooks = hooks;
    this.reset();
  }

  public updateConfig(next: MechanicsConfig) {
    const expChanged = this.config.exp !== next.exp;
    this.config = JSON.parse(JSON.stringify(next));
    if (expChanged) this.reset();
  }

  public reset() {
    this.t = 0;
    this.pulleyY = 0;
    this.pulleyEffortY = 0;
    this.pulleyV = 0;
    this.pulleyRunning = false;
    this.bounceY = this.config.bounces.dropHeight;
    this.bounceV = 0;
    this.bounceCount = 0;
    this.bounceTrail = [];
    this.impactX = 0;
    this.impactV = (this.config.impact.speedKmh / 3.6);
    this.impactPhase = 'approach';
    this.impactCrushProgress = 0;
    this.lightPos = { x: -0.8, y: 0 };
    this.lightDir = (this.config.light.startAngleDeg * Math.PI) / 180;
    this.lightBounceCount = 0;
    this.lightPath = [];
  }

  public startPulley() {
    this.pulleyRunning = true;
  }

  public stepFrame() {
    const dt = 1 / 60;
    this.t += dt;
    const c = this.config;

    if (c.exp === 'pulley') {
      const g = 9.81;
      const n = Math.max(1, Math.round(c.pulley.wheels));
      // İdeal makara: MA = taşıyıcı ip kolu sayısı = n
      const MA = n;
      // Gerçek makara: her makaradan çekme eff^n oranında hayatta kalır (SimLoop reel modeli)
      const MAeff = n * Math.pow(c.pulley.effPerPulley, n);
      const effortN = c.pulley.effortKg * g;
      const loadN = c.pulley.loadKg * g;
      const liftForce = effortN * MAeff;
      const net = liftForce - loadN; // N
      if (this.pulleyRunning && net > 0 && this.pulleyY < 2.2) {
        // ivme (kütlesiz ip yaklaşımı): a = net / (m_load + m_effort*MA)
        const a = net / (c.pulley.loadKg + c.pulley.effortKg * MA);
        this.pulleyV += a * dt;
        this.pulleyV = Math.min(this.pulleyV, 1.4);
        this.pulleyY += this.pulleyV * dt;
        this.pulleyEffortY = this.pulleyY * MA; // ip korunumu: çekilen ip = yük × MA
      } else {
        this.pulleyV = 0;
      }
    } else if (c.exp === 'bounces') {
      const g = 9.81;
      const ts = c.bounces.timeScale;
      const sub = 1 / 60 / ts;
      for (let k = 0; k < Math.max(1, Math.round(ts)); k++) {
        this.bounceV -= g * sub;
        this.bounceY += this.bounceV * sub;
        if (this.bounceY <= 0) {
          this.bounceY = 0;
          const impact = Math.abs(this.bounceV);
          this.bounceV = impact * c.bounces.restitution;
          this.bounceCount++;
          this.hooks.onBounce();
          if (this.bounceCount >= c.bounces.target || impact < 0.05) {
            // hedefe ulaştı veya durdu → baştan
            this.bounceY = c.bounces.dropHeight;
            this.bounceV = 0;
            this.bounceCount = 0;
            this.bounceTrail = [];
          }
        }
      }
      if (this.bounceTrail.length === 0 || Math.hypot(this.bounceTrail[this.bounceTrail.length - 1].y - this.bounceY, 0) > 0.02) {
        this.bounceTrail.push({ x: 0, y: this.bounceY });
        if (this.bounceTrail.length > 220) this.bounceTrail.shift();
      }
    } else if (c.exp === 'impact') {
      const v0 = c.impact.speedKmh / 3.6;
      if (this.impactPhase === 'approach') {
        this.impactV = v0;
        this.impactX += this.impactV * dt;
        if (this.impactX >= 1.0) {
          this.impactX = 1.0;
          this.impactPhase = 'crush';
          this.impactCrushProgress = 0;
          this.hooks.onImpact();
        }
      } else if (this.impactPhase === 'crush') {
        // F = m·a, a = v²/(2·d) (ezilme mesafesi boyunca düzgün yavaşlama)
        const d = Math.max(0.02, c.impact.crumpleM);
        const crushDur = Math.max(0.08, (2 * d) / v0);
        this.impactCrushProgress += dt / crushDur;
        if (this.impactCrushProgress >= 1) {
          this.impactPhase = 'hold';
          this.holdT = 0;
        }
      } else {
        this.holdT = (this.holdT || 0) + dt;
        if (this.holdT > 1.1) {
          this.impactX = 0;
          this.impactPhase = 'approach';
          this.impactCrushProgress = 0;
        }
      }
    } else if (c.exp === 'light') {
      // ışın duvarlar arasında seker; her sekmede +dispersion° yayılır
      const speed = c.light.raySpeed;
      const stepLen = speed * dt;
      let remaining = stepLen;
      let guard = 0;
      while (remaining > 0 && guard++ < 64) {
        const nx = this.lightPos.x + Math.cos(this.lightDir) * remaining;
        const ny = this.lightPos.y + Math.sin(this.lightDir) * remaining;
        // oda sınırları: x ∈ [-1,1], y ∈ [-0.62,0.62]
        let hit = false;
        let hx = nx;
        let hy = ny;
        if (nx > 1) {
          hx = 1;
          const overshoot = nx - 1;
          remaining = overshoot;
          this.lightDir = Math.PI - this.lightDir + this.dispersionJitter();
          hit = true;
        } else if (nx < -1) {
          hx = -1;
          remaining = -1 - nx;
          this.lightDir = Math.PI - this.lightDir + this.dispersionJitter();
          hit = true;
        } else if (ny > 0.62) {
          hy = 0.62;
          remaining = ny - 0.62;
          this.lightDir = -this.lightDir + this.dispersionJitter();
          hit = true;
        } else if (ny < -0.62) {
          hy = -0.62;
          remaining = -0.62 - ny;
          this.lightDir = -this.lightDir + this.dispersionJitter();
          hit = true;
        }
        this.lightPath.push({
          x1: this.lightPos.x,
          y1: this.lightPos.y,
          x2: hx,
          y2: hy,
          alpha: 0.85,
          hue: (this.lightBounceCount * 24) % 360,
        });
        if (this.lightPath.length > 900) this.lightPath.shift();
        this.lightPos = { x: hx, y: hy };
        if (hit) {
          this.lightBounceCount++;
          if (this.lightBounceCount >= c.light.maxBounces) {
            // döngüyü baştan başlat
            this.lightPos = { x: -0.9, y: 0 };
            this.lightDir = (c.light.startAngleDeg * Math.PI) / 180;
            this.lightBounceCount = 0;
            this.lightPath = [];
            remaining = 0;
          }
        } else {
          remaining = 0;
        }
      }
      // solma
      for (const seg of this.lightPath) seg.alpha *= 0.995;
    }
  }

  private holdT = 0;
  private dispersionJitter(): number {
    const d = (this.config.light.dispersionDeg * Math.PI) / 180;
    return (this.rng() - 0.5) * 2 * d;
  }

  public getReadouts(): { label: string; value: string; hot?: boolean }[] {
    const c = this.config;
    if (c.exp === 'pulley') {
      const n = Math.max(1, Math.round(c.pulley.wheels));
      const MA = n;
      const MAeff = n * Math.pow(c.pulley.effPerPulley, n);
      const g = 9.81;
      const effortN = c.pulley.effortKg * g;
      const loadN = c.pulley.loadKg * g;
      const liftForce = effortN * MAeff;
      const net = liftForce - loadN;
      const lifts = liftForce > loadN;
      return [
        { label: 'Soru', value: `${c.pulley.effortKg} kg, ${c.pulley.loadKg} kg kaldırabilir mi?` },
        { label: 'İdeal MA (ip kolu)', value: `${MA}×  (W/${MA})` },
        { label: 'Sürtünmeli MA', value: `${MAeff.toFixed(2)}×  (her makara %${(c.pulley.effPerPulley * 100).toFixed(0)} survive)` },
        { label: 'Çekme kuvveti', value: `${effortN.toFixed(1)} N` },
        { label: 'Kaldırma kuvveti', value: `${liftForce.toFixed(1)} N / yük ${loadN.toFixed(1)} N` },
        { label: 'Net kuvvet', value: `${net >= 0 ? '+' : ''}${net.toFixed(1)} N` },
        { label: 'KALDIRIR MI?', value: lifts ? 'EVET ↑' : 'HAYIR — dengede kalır', hot: true },
        { label: '1 kg ↓ mesafesi', value: `${(this.pulleyEffortY).toFixed(2)} m` },
        { label: 'Yük ↑ mesafesi', value: `${this.pulleyY.toFixed(2)} m  (oran ${(MAeff).toFixed(1)}:1)` },
        { label: 'İş (enerji)', value: `giren ${(effortN * this.pulleyEffortY).toFixed(0)} J ≈ çıkan ${(loadN * this.pulleyY).toFixed(0)} J` },
      ];
    }
    if (c.exp === 'bounces') {
      const e = c.bounces.restitution;
      const vImpact = Math.sqrt(2 * 9.81 * c.bounces.dropHeight);
      return [
        { label: 'Soru', value: `${c.bounces.target} sekme??` },
        { label: 'İlk çarpma hızı', value: `${vImpact.toFixed(2)} m/s` },
        { label: 'Sekme katsayısı e', value: e.toFixed(2) },
        { label: 'Sekme sayısı', value: String(this.bounceCount), hot: true },
        { label: 'Kalan yükseklik', value: `${this.bounceY.toFixed(3)} m` },
        { label: 'Fizik', value: `hₙ = h₀·e²ⁿ  (her sekmede hız ×${e.toFixed(2)})` },
      ];
    }
    if (c.exp === 'impact') {
      const v = c.impact.speedKmh / 3.6;
      const d = Math.max(0.02, c.impact.crumpleM);
      const a = (v * v) / (2 * d);
      const F = c.impact.massKg * a;
      return [
        { label: 'Soru', value: `${c.impact.speedKmh} km/h duvara çarpma — su şişesi mi, ani duruş mu?` },
        { label: 'Hız', value: `${c.impact.speedKmh} km/h = ${v.toFixed(1)} m/s` },
        { label: 'Ezilme mesafesi d', value: `${d.toFixed(2)} m` },
        { label: 'Yavaşlama a = v²/2d', value: `${(a / 1000).toFixed(1)} km/s² = ${(a / 9.81).toFixed(1)} g`, hot: true },
        { label: 'Çarpma kuvveti F = m·a', value: `${(F / 1000).toFixed(1)} kN` },
        { label: 'Durma süresi', value: `${((2 * d) / v).toFixed(2)} sn` },
      ];
    }
    // light
    return [
      { label: 'Soru', value: 'Işık top gibi sekmez — her sekmede yayılır' },
      { label: 'Başlangıç açısı', value: `${c.light.startAngleDeg}°` },
      { label: 'Sekme sayısı', value: `${this.lightBounceCount} / ${c.light.maxBounces}`, hot: true },
      { label: 'Her sekmede yayılma', value: `±${c.light.dispersionDeg}°` },
      { label: 'Sonuç', value: `Işık her yere ulaşır — odanın tamamı aydınlanır` },
    ];
  }
}
