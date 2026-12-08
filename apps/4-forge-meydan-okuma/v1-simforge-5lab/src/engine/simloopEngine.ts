import { soundEngine } from './soundEngine';
import { SimLoopConfig, SimulationTelemetry } from '../types/simulation';

interface BounceRay {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  trail: { x: number; y: number }[];
  bounces: number;
}

interface GalileoBall {
  y: number; // height above floor (m)
  v: number; // vertical vel (m/s, up positive)
  r: number; // px visual radius
  mass: number;
  color: string;
  peakY: number;
}

export class SimLoopEngine {
  public config: SimLoopConfig;
  public elapsed = 0;

  // 1. Pulley simulation state (Can 1 kg lift 10 kg?)
  private loadLiftM = 0;      // 0 to 0.30 m upward
  private loadVel = 0;        // m/s
  private pulleyReleased = true;
  private pulleyAcc = 0;
  private effectiveLiftKg = 12;

  // 2. Balance torque lever state
  private beamAngle = -0.18;  // rad
  private beamOmega = 0;
  private netTorqueNm = 0;
  private idealPivotOffset = 0;

  // 3. 1000-Bounce chaos mirror room state
  private rays: BounceRay[] = [];
  private scatterDots: { x: number; y: number; a: number }[] = [];

  // 4. 120 km/h Concrete Impact state
  private carX = 0;           // meters from wall (negative -> 0)
  private carV = 33.33;       // m/s
  private bottleX = 0;        // loose water bottle inside cabin
  private bottleV = 33.33;
  private bottleY = 0;
  private bottleVy = 0;
  private crumpleM = 0;
  private peakG = 0;
  private impacted = false;
  private impactTimer = 0;

  // 5. Galileo stacked ball chain state
  private gBalls: GalileoBall[] = [];
  private gPeakTop = 0;
  private gCollisionDone = false;

  constructor(config: SimLoopConfig) {
    this.config = { ...config };
    this.reset();
  }

  public updateConfig(next: SimLoopConfig): void {
    const expChanged = next.experimentId !== this.config.experimentId;
    const bounceReset =
      next.experimentId === 'bounces' &&
      (next.bounceAngle !== this.config.bounceAngle || next.bounceSpread !== this.config.bounceSpread);
    const pulleyReset =
      next.experimentId === 'pulley' &&
      (next.pulleyRopes !== this.config.pulleyRopes ||
        next.pulleyEfficiency !== this.config.pulleyEfficiency ||
        next.effortMass !== this.config.effortMass ||
        next.loadMass !== this.config.loadMass);
    const impactReset =
      next.experimentId === 'impact' &&
      (next.impactSpeedKmh !== this.config.impactSpeedKmh || next.crumpleZoneCm !== this.config.crumpleZoneCm);
    const galileoReset =
      next.experimentId === 'galileo' &&
      (next.massRatio !== this.config.massRatio || next.dropHeightM !== this.config.dropHeightM);

    this.config = { ...next };

    if (expChanged || bounceReset || pulleyReset || impactReset || galileoReset) {
      this.reset();
    }
  }

  public reset(): void {
    this.elapsed = 0;

    // 1. Pulley
    this.loadLiftM = 0.02;
    this.loadVel = 0;
    this.pulleyReleased = true;
    this.computePulleyStatic();

    // 2. Balance
    this.beamAngle = -0.14;
    this.beamOmega = 0;

    // 3. Bounces
    this.initBounceRays();

    // 4. Concrete Impact
    const vMs = this.config.impactSpeedKmh / 3.6;
    this.carX = -18;
    this.carV = vMs;
    this.bottleX = -18.5;
    this.bottleV = vMs;
    this.bottleY = 0;
    this.bottleVy = 0;
    this.crumpleM = 0;
    this.peakG = 0;
    this.impacted = false;
    this.impactTimer = 0;

    // 5. Galileo cascade
    const h = this.config.dropHeightM;
    const k = this.config.massRatio;
    this.gBalls = [
      { y: h, v: 0, r: 28, mass: k * k, color: '#64748b', peakY: h },
      { y: h + 0.56, v: 0, r: 19, mass: k, color: '#f59e0b', peakY: h + 0.56 },
      { y: h + 0.96, v: 0, r: 11, mass: 1, color: '#38bdf8', peakY: h + 0.96 },
    ];
    this.gPeakTop = h + 0.96;
    this.gCollisionDone = false;
  }

  private computePulleyStatic(): void {
    const N = this.config.pulleyRopes;
    const eta = this.config.pulleyEfficiency;
    // Exact geometric series of tension surviving each pulley wheel: T_k = T_0 * eta^k
    let sum = 0;
    let factor = 1;
    for (let k = 1; k <= N; k++) {
      factor *= eta;
      sum += factor;
    }
    this.effectiveLiftKg = this.config.effortMass * sum;
  }

  private initBounceRays(): void {
    const baseRad = (this.config.bounceAngle * Math.PI) / 180;
    const spreadRad = (this.config.bounceSpread * Math.PI) / 180;
    const spd = 480;
    this.rays = [
      {
        x: -0.32,
        y: 0.12,
        vx: Math.cos(baseRad) * spd,
        vy: Math.sin(baseRad) * spd,
        color: '#38bdf8',
        trail: [{ x: -0.32, y: 0.12 }],
        bounces: 0,
      },
      {
        x: -0.32,
        y: 0.12,
        vx: Math.cos(baseRad + spreadRad) * spd,
        vy: Math.sin(baseRad + spreadRad) * spd,
        color: '#f59e0b',
        trail: [{ x: -0.32, y: 0.12 }],
        bounces: 0,
      },
    ];
    this.scatterDots = [];
  }

  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 1 / 30);
    this.elapsed += dt;

    switch (this.config.experimentId) {
      case 'pulley':
        this.stepPulley(dt);
        break;
      case 'balance':
        this.stepBalance(dt);
        break;
      case 'bounces':
        this.stepBounces(dt);
        break;
      case 'impact':
        this.stepImpact(dt);
        break;
      case 'galileo':
        this.stepGalileo(dt);
        break;
    }
  }

  private stepPulley(dt: number): void {
    const g = 9.81;
    const N = this.config.pulleyRopes;
    const m1 = this.config.effortMass;
    const m2 = this.config.loadMass;
    this.computePulleyStatic();

    if (!this.pulleyReleased) return;

    const netForce = (this.effectiveLiftKg - m2) * g;
    // Equivalent reflected inertia of 1 kg traveling N times faster: m_eq = m2 + m1 * N^2
    const mEq = m2 + m1 * N * N;

    if (this.effectiveLiftKg > m2) {
      this.pulleyAcc = netForce / mEq;
      this.loadVel += this.pulleyAcc * dt;
      this.loadLiftM += this.loadVel * dt;
      if (this.loadLiftM >= 0.28) {
        this.loadLiftM = 0.28;
        this.loadVel = 0;
      }
    } else {
      // Static friction check: load pulling back against m1 is ALSO resisted by 1/eta^k!
      let reverseFactor = 0;
      for (let k = 1; k <= N; k++) reverseFactor += Math.pow(1 / Math.max(0.7, this.config.pulleyEfficiency), k);
      const maxHoldLoad = m1 * reverseFactor;
      if (m2 <= maxHoldLoad) {
        // Friction locks the system cleanly in static equilibrium!
        this.pulleyAcc = 0;
        this.loadVel *= 0.85;
      } else {
        // Heavy load wins and drops gently onto floor pad
        this.pulleyAcc = ((maxHoldLoad - m2) * g) / mEq;
        this.loadVel += this.pulleyAcc * dt;
        this.loadLiftM += this.loadVel * dt;
        if (this.loadLiftM <= 0) {
          this.loadLiftM = 0;
          this.loadVel = 0;
        }
      }
    }
  }

  private stepBalance(dt: number): void {
    const g = 9.81;
    const L = 4.0; // 4m heavy steel beam (-2m..+2m)
    const piv = this.config.pivotOffset * L;
    const positions = [-1.6, 0.0, 1.6];
    const masses = [this.config.leftMass, this.config.midMass, this.config.rightMass];
    let torque = 0;
    let inertia = 12; // beam self-inertia
    let sumMR = 0;
    let sumM = 0;
    for (let i = 0; i < 3; i++) {
      const r = positions[i] - piv;
      torque += masses[i] * g * r * Math.cos(this.beamAngle);
      inertia += masses[i] * r * r;
      sumMR += masses[i] * positions[i];
      sumM += masses[i];
    }
    this.netTorqueNm = torque;
    this.idealPivotOffset = sumM > 0 ? sumMR / sumM / L : 0;

    const alpha = torque / Math.max(5, inertia) - this.beamOmega * 1.45;
    this.beamOmega += alpha * dt;
    this.beamAngle += this.beamOmega * dt;

    const maxTilt = 0.42;
    if (this.beamAngle > maxTilt) {
      this.beamAngle = maxTilt;
      this.beamOmega *= -0.32;
    } else if (this.beamAngle < -maxTilt) {
      this.beamAngle = -maxTilt;
      this.beamOmega *= -0.32;
    }
  }

  private stepBounces(dt: number): void {
    // Sinai billiard (square mirror room [-1..1] with central circular steel reflector r = 0.34)
    const stepsPerFrame = Math.max(1, Math.round(this.config.bounceSpeed * 4));
    const subDt = (dt / 180) * 0.48;
    const cylR = 0.34;

    for (const ray of this.rays) {
      if (ray.bounces >= 1000) continue;
      for (let s = 0; s < stepsPerFrame; s++) {
        if (ray.bounces >= 1000) break;
        ray.x += ray.vx * subDt;
        ray.y += ray.vy * subDt;

        let bounced = false;
        if (ray.x < -1) {
          ray.x = -1;
          ray.vx = Math.abs(ray.vx);
          bounced = true;
        } else if (ray.x > 1) {
          ray.x = 1;
          ray.vx = -Math.abs(ray.vx);
          bounced = true;
        }
        if (ray.y < -1) {
          ray.y = -1;
          ray.vy = Math.abs(ray.vy);
          bounced = true;
        } else if (ray.y > 1) {
          ray.y = 1;
          ray.vy = -Math.abs(ray.vy);
          bounced = true;
        }

        const d = Math.hypot(ray.x, ray.y);
        if (d < cylR) {
          const nx = ray.x / (d || 1);
          const ny = ray.y / (d || 1);
          ray.x = nx * (cylR + 0.001);
          ray.y = ny * (cylR + 0.001);
          const vn = ray.vx * nx + ray.vy * ny;
          if (vn < 0) {
            ray.vx -= 2 * vn * nx;
            ray.vy -= 2 * vn * ny;
            bounced = true;
          }
        }

        if (bounced) {
          ray.bounces++;
          ray.trail.push({ x: ray.x, y: ray.y });
          if (ray.trail.length > 260) ray.trail.shift();
          if (this.config.bounceDispersion && this.scatterDots.length < 400) {
            for (let k = 0; k < 2; k++) {
              this.scatterDots.push({
                x: (Math.random() * 2 - 1) * 0.96,
                y: (Math.random() * 2 - 1) * 0.96,
                a: 0.32,
              });
            }
          }
          if (s === 0) {
            soundEngine.playTick(ray.color === '#38bdf8' ? 520 : 660, 0.04, 0.03);
          }
        }
      }
    }
  }

  private stepImpact(dt: number): void {
    // Slow-motion cinematic test playback near wall impact!
    const slowFactor = this.carX > -2.5 && this.impactTimer < 1.2 ? 0.14 : 0.45;
    const sdt = dt * slowFactor;
    const crumpleMax = Math.max(0.05, this.config.crumpleZoneCm / 100);
    const v0 = this.config.impactSpeedKmh / 3.6;

    if (!this.impacted) {
      this.carX += this.carV * sdt;
      this.bottleX = this.carX - 0.5;
      this.bottleV = this.carV;
      if (this.carX >= 0) {
        this.carX = 0;
        this.impacted = true;
        // Exact kinematic constant-deceleration G-force: a = v0^2 / (2 * d)
        this.peakG = (v0 * v0) / (2 * crumpleMax * 9.81);
        soundEngine.playMachineThud(1.0);
      }
    } else {
      this.impactTimer += dt;
      if (this.carV > 0) {
        const decel = (v0 * v0) / (2 * crumpleMax);
        this.carV = Math.max(0, this.carV - decel * sdt);
        this.crumpleM = Math.min(crumpleMax, this.crumpleM + this.carV * sdt);
      }
      // Loose water bottle continues forward at UNCHANGED velocity until hitting windshield/wall!
      if (this.bottleX < 0.15) {
        this.bottleX += this.bottleV * sdt;
      } else {
        this.bottleX = 0.15;
        this.bottleV *= -0.25;
        this.bottleVy += 9.81 * sdt;
        this.bottleY = Math.min(0.45, this.bottleY + this.bottleVy * sdt);
      }
      if (this.impactTimer > 3.6) {
        this.reset();
      }
    }
  }

  private stepGalileo(dt: number): void {
    const g = 9.81;
    const sub = 6;
    const sdt = (dt * 0.72) / sub;
    const bs = this.gBalls;

    for (let s = 0; s < sub; s++) {
      for (const b of bs) {
        b.v -= g * sdt;
        b.y += b.v * sdt;
        if (b.y > b.peakY) b.peakY = b.y;
      }
      // Floor collision for bottom ball
      if (bs[0].y < 0.28) {
        bs[0].y = 0.28;
        if (bs[0].v < 0) {
          bs[0].v = -bs[0].v * 0.99;
          soundEngine.playMachineThud(0.75);
        }
      }
      // Exact 1D elastic collisions bottom -> mid -> top
      const seps = [0.48, 0.34];
      for (let i = 0; i < 2; i++) {
        const lo = bs[i];
        const hi = bs[i + 1];
        const minSep = seps[i];
        if (hi.y - lo.y < minSep) {
          hi.y = lo.y + minSep;
          if (hi.v < lo.v) {
            const m1 = lo.mass;
            const m2 = hi.mass;
            const v1 = lo.v;
            const v2 = hi.v;
            lo.v = ((m1 - m2) * v1 + 2 * m2 * v2) / (m1 + m2);
            hi.v = ((m2 - m1) * v2 + 2 * m1 * v1) / (m1 + m2);
            if (i === 1) {
              this.gCollisionDone = true;
              soundEngine.playTick(880, 0.22, 0.12);
            }
          }
        }
      }
    }
    this.gPeakTop = Math.max(this.gPeakTop, bs[2].peakY);
    if (this.elapsed > 5.5) this.reset();
  }

  public render(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    // Clean dark engineering blueprint/test-bay studio backdrop
    const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    g.addColorStop(0, '#141a24');
    g.addColorStop(1, '#070a0f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Millimeter grid
    ctx.strokeStyle = 'rgba(148,163,184,0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    switch (this.config.experimentId) {
      case 'pulley':
        this.renderPulley(ctx, W, H);
        break;
      case 'balance':
        this.renderBalance(ctx, W, H);
        break;
      case 'bounces':
        this.renderBounces(ctx, W, H);
        break;
      case 'impact':
        this.renderImpact(ctx, W, H);
        break;
      case 'galileo':
        this.renderGalileo(ctx, W, H);
        break;
    }
  }

  private renderPulley(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const N = this.config.pulleyRopes;
    const eta = this.config.pulleyEfficiency;
    const lifts = this.effectiveLiftKg > this.config.loadMass;
    const beamY = Math.max(130, H * 0.21);
    const rigCx = W * 0.42;
    const blockSpan = Math.min(W * 0.54, Math.max(110, N * 16));
    const upperY = beamY + 34;
    const baseLowerY = H * 0.62;
    const liftPx = this.loadLiftM * 420;
    const lowerY = baseLowerY - liftPx;
    const effortX = Math.min(W - 62, rigCx + blockSpan * 0.5 + 62);
    const effortDropM = this.loadLiftM * N;
    const effortY = Math.min(H - 110, upperY + 54 + Math.min(H * 0.45, effortDropM * 95));

    // Title
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "Space Grotesk", sans-serif';
    ctx.fillText(
      `${this.config.effortMass} kg, ${this.config.loadMass} kg'ı kaldırabilir mi?`,
      W * 0.5,
      54
    );
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillStyle = lifts ? '#34d399' : '#f87171';
    ctx.fillText(
      `${N} İP · MAKARA VERİMİ %${Math.round(eta * 100)} · ETKİN KUVVET: ${this.effectiveLiftKg.toFixed(2)} kgf`,
      W * 0.5,
      80
    );

    // Overhead heavy steel I-beam gantry
    ctx.fillStyle = '#27303f';
    ctx.fillRect(W * 0.08, beamY - 16, W * 0.84, 24);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(W * 0.08, beamY - 16, W * 0.84, 4);
    ctx.fillRect(W * 0.08, beamY + 4, W * 0.84, 4);

    // Continuous braided ropes with color-coded tension decay per wheel!
    const pairs = Math.ceil(N / 2);
    const stepX = blockSpan / Math.max(1, N);
    const leftX = rigCx - blockSpan * 0.5;

    for (let k = 0; k < N; k++) {
      const rx = leftX + (k + 0.5) * stepX;
      const tensionFrac = Math.pow(eta, N - k);
      ctx.strokeStyle = `rgba(${Math.round(251 - (1 - tensionFrac) * 160)}, ${Math.round(191 * tensionFrac + 40)}, 60, 0.92)`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(rx, upperY);
      ctx.lineTo(rx, lowerY);
      ctx.stroke();
    }

    // Effort rope passing over rightmost guide sheave down to 1 kg weight
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(leftX + (N - 0.5) * stepX, upperY - 10);
    ctx.lineTo(effortX, upperY - 10);
    ctx.lineTo(effortX, effortY);
    ctx.stroke();

    // Guide pulley at top right
    this.drawPulleyWheel(ctx, effortX - 8, upperY, 12, effortDropM * 25);

    // Upper fixed steel pulley wheels + housing bar
    ctx.fillStyle = '#334155';
    ctx.fillRect(leftX - 10, upperY - 18, blockSpan + 20, 14);
    for (let i = 0; i < pairs; i++) {
      const px = leftX + ((i * 2 + 1) * stepX);
      if (px <= leftX + blockSpan + 4) {
        this.drawPulleyWheel(ctx, px, upperY, Math.min(13, stepX * 0.65), effortDropM * (18 - i));
      }
    }

    // Lower traveling block wheels + frame
    ctx.fillStyle = '#334155';
    ctx.fillRect(leftX - 10, lowerY + 4, blockSpan + 20, 14);
    for (let i = 0; i < Math.floor(N / 2); i++) {
      const px = leftX + ((i * 2 + 1.5) * stepX);
      if (px <= leftX + blockSpan + 4) {
        this.drawPulleyWheel(ctx, px, lowerY, Math.min(13, stepX * 0.65), -effortDropM * (14 - i));
      }
    }

    // Heavy 10 kg industrial steel load block
    const loadW = 112;
    const loadH = 82;
    const loadY = lowerY + 32;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rigCx, lowerY + 18);
    ctx.lineTo(rigCx, loadY);
    ctx.stroke();

    const lg = ctx.createLinearGradient(rigCx - loadW / 2, loadY, rigCx + loadW / 2, loadY + loadH);
    lg.addColorStop(0, '#475569');
    lg.addColorStop(0.5, '#1e293b');
    lg.addColorStop(1, '#0f172a');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.roundRect(rigCx - loadW / 2, loadY, loadW, loadH, 6);
    ctx.fill();
    ctx.strokeStyle = lifts ? '#34d399' : '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(`${this.config.loadMass} kg`, rigCx, loadY + 40);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillText(`↑ ${this.loadLiftM.toFixed(2)} m`, rigCx, loadY + 62);

    // 1 kg brass effort weight on right
    const ew = 44;
    const eh = 38;
    const eg = ctx.createLinearGradient(effortX - ew / 2, effortY, effortX + ew / 2, effortY);
    eg.addColorStop(0, '#78350f');
    eg.addColorStop(0.4, '#fbbf24');
    eg.addColorStop(1, '#92400e');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.roundRect(effortX - ew / 2, effortY, ew, eh, 5);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#090b0f';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(`${this.config.effortMass} kg`, effortX, effortY + 23);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillText(`↓ ${effortDropM.toFixed(2)} m`, effortX, effortY + eh + 16);

    // Verdict plate at bottom
    const vy = H - 54;
    ctx.fillStyle = lifts ? 'rgba(6, 78, 59, 0.72)' : 'rgba(127, 29, 29, 0.72)';
    ctx.beginPath();
    ctx.roundRect(W * 0.5 - 165, vy - 20, 330, 40, 8);
    ctx.fill();
    ctx.strokeStyle = lifts ? '#34d399' : '#f87171';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px "Space Grotesk", sans-serif';
    ctx.fillText(
      lifts
        ? `KALDIRIR! (${this.effectiveLiftKg.toFixed(2)} > ${this.config.loadMass} kg · ${N}:1 yol oranı)`
        : `KALDIRAMAZ! Sürtünme kaybı (${this.effectiveLiftKg.toFixed(2)} < ${this.config.loadMass} kg)`,
      W * 0.5,
      vy + 4
    );
  }

  private drawPulleyWheel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, 0);
    ctx.lineTo(r * 0.7, 0);
    ctx.moveTo(0, -r * 0.7);
    ctx.lineTo(0, r * 0.7);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.2, r * 0.26), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderBalance(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const cx = W * 0.5;
    const cy = H * 0.54;
    const beamPx = Math.min(W * 0.80, 420);
    const pivPx = cx + this.config.pivotOffset * beamPx;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "Space Grotesk", sans-serif';
    ctx.fillText('Tork & Ağırlık Denge Kaldıracı', cx, 54);
    ctx.fillStyle = Math.abs(this.netTorqueNm) < 2 ? '#34d399' : '#fbbf24';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(`NET TORK: ${this.netTorqueNm.toFixed(1)} N·m  ·  AÇI: ${((this.beamAngle * 180) / Math.PI).toFixed(1)}°`, cx, 80);

    // Ideal balance marker on stand
    const idealX = cx + this.idealPivotOffset * beamPx;
    ctx.strokeStyle = 'rgba(52,211,153,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(idealX, cy - 85);
    ctx.lineTo(idealX, cy + 120);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#34d399';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('DENGE NOKTASI', idealX, cy + 135);

    // Triangular machined steel fulcrum stand
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(pivPx, cy);
    ctx.lineTo(pivPx - 36, cy + 105);
    ctx.lineTo(pivPx + 36, cy + 105);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rotating graduated steel beam + hanging weights
    ctx.save();
    ctx.translate(pivPx, cy);
    ctx.rotate(this.beamAngle);
    const leftLocal = -beamPx * 0.5 - this.config.pivotOffset * beamPx;
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(leftLocal, -10, beamPx, 20, 4);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const weights = [
      { frac: -0.4, m: this.config.leftMass, col: '#38bdf8', label: 'IG' },
      { frac: 0, m: this.config.midMass, col: '#f59e0b', label: 'TT' },
      { frac: 0.4, m: this.config.rightMass, col: '#a78bfa', label: 'YT' },
    ];
    for (const w of weights) {
      const wx = w.frac * beamPx - this.config.pivotOffset * beamPx;
      const sz = Math.max(26, Math.min(72, Math.sqrt(w.m) * 14));
      ctx.fillStyle = w.col;
      ctx.beginPath();
      ctx.roundRect(wx - sz / 2, -10 - sz, sz, sz, 5);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#090b0f';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText(`${w.m}kg`, wx, -10 - sz / 2 + 4);
    }
    ctx.restore();

    // Brass fulcrum pin
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(pivPx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderBounces(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const cx = W * 0.5;
    const cy = H * 0.54;
    const half = Math.min(W * 0.40, H * 0.32);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 21px "Space Grotesk", sans-serif';
    ctx.fillText('1.000 Sekme Ayna Odası Kaosu', cx, 52);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(
      `AÇI FARKI: ${this.config.bounceSpread.toFixed(3)}° · SEKME: ${this.rays[0]?.bounces ?? 0} / 1000`,
      cx,
      76
    );

    // Mirror room interior
    ctx.fillStyle = '#06080d';
    ctx.fillRect(cx - half, cy - half, half * 2, half * 2);

    // Optional real light dispersion haze
    if (this.config.bounceDispersion) {
      for (const sd of this.scatterDots) {
        ctx.fillStyle = `rgba(226,232,240,${sd.a * 0.25})`;
        ctx.fillRect(cx + sd.x * half, cy + sd.y * half, 3, 3);
      }
    }

    // Ray trails
    for (const ray of this.rays) {
      if (ray.trail.length > 1) {
        ctx.strokeStyle = ray.color;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(cx + ray.trail[0].x * half, cy + ray.trail[0].y * half);
        for (let i = 1; i < ray.trail.length; i++) {
          ctx.lineTo(cx + ray.trail[i].x * half, cy + ray.trail[i].y * half);
        }
        ctx.lineTo(cx + ray.x * half, cy + ray.y * half);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = ray.color;
      ctx.shadowColor = ray.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx + ray.x * half, cy + ray.y * half, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Central circular chrome Sinai column mirror
    const cg = ctx.createRadialGradient(cx - half * 0.1, cy - half * 0.1, 4, cx, cy, half * 0.34);
    cg.addColorStop(0, '#f8fafc');
    cg.addColorStop(0.5, '#64748b');
    cg.addColorStop(1, '#1e293b');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, half * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Outer steel mirror bezel
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 8;
    ctx.strokeRect(cx - half - 4, cy - half - 4, half * 2 + 8, half * 2 + 8);
  }

  private renderImpact(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const cx = W * 0.5;
    const floorY = H * 0.64;
    const wallX = W * 0.80;
    const pxPerM = (W * 0.62) / 18;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 21px "Space Grotesk", sans-serif';
    ctx.fillText(`${this.config.impactSpeedKmh} km/h Beton Duvar Testi`, cx, 52);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(
      `EZİLME BÖLGESİ: ${this.config.crumpleZoneCm} cm · HIZ: ${(this.config.impactSpeedKmh / 3.6).toFixed(1)} m/s`,
      cx,
      76
    );

    // Floor runway
    ctx.fillStyle = '#1e2530';
    ctx.fillRect(20, floorY, W - 40, 14);
    // Hazard reinforced concrete barrier block
    ctx.fillStyle = '#475569';
    ctx.fillRect(wallX, floorY - 135, 58, 135);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(wallX, floorY - 135, 58, 135);
    ctx.fillStyle = '#eab308';
    for (let y = floorY - 130; y < floorY - 10; y += 22) {
      ctx.fillRect(wallX, y, 8, 11);
    }

    // Crash-test steel sled (crumples visually at front nose!)
    const crumplePx = Math.min(48, this.crumpleM * 55);
    const sledLen = Math.max(46, 98 - crumplePx);
    const noseX = wallX + this.carX * pxPerM;
    const backX = noseX - sledLen;

    ctx.fillStyle = this.impacted ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(backX, floorY - 46, sledLen, 34, 4);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wheels
    for (const wx of [backX + 16, noseX - 16]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx, floorY - 10, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Loose water bottle demonstrating Newton's 1st law inertia!
    const bx = wallX + this.bottleX * pxPerM;
    const by = floorY - 58 + this.bottleY * 60;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bx - 10, by - 6, 20, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx + 10, by - 4, 4, 6);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('SU ŞİŞESİ', bx, by - 14);

    // Big live G-force readout
    const dM = this.config.crumpleZoneCm / 100;
    const v0 = this.config.impactSpeedKmh / 3.6;
    const calcG = (v0 * v0) / (2 * dM * 9.81);
    const stopMs = ((2 * dM) / Math.max(0.1, v0)) * 1000;
    ctx.fillStyle = calcG > 60 ? '#f87171' : '#fbbf24';
    ctx.font = '700 36px "JetBrains Mono", monospace';
    ctx.fillText(`${(this.impacted ? this.peakG : calcG).toFixed(1)} G`, cx, H * 0.34);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(`DURMA SÜRESİ: ${stopMs.toFixed(1)} ms  ·  a = v² / (2d)`, cx, H * 0.34 + 28);
  }

  private renderGalileo(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const cx = W * 0.5;
    const floorY = H * 0.84;
    const maxScaleM = Math.max(8, this.config.dropHeightM * 4.5);
    const pxPerM = (H * 0.62) / maxScaleM;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 21px "Space Grotesk", sans-serif';
    ctx.fillText('Galilei Top Zinciri (Momentum)', cx, 52);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(
      `KÜTLE ORANI: 1 : ${this.config.massRatio} : ${this.config.massRatio ** 2}  ·  ZİRVE: ${this.gPeakTop.toFixed(1)} m`,
      cx,
      76
    );

    // Vertical calibration ruler
    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 86, floorY);
    ctx.lineTo(cx - 86, floorY - maxScaleM * pxPerM);
    ctx.stroke();
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    for (let m = 0; m <= maxScaleM; m += Math.max(1, Math.round(maxScaleM / 6))) {
      const y = floorY - m * pxPerM;
      ctx.beginPath();
      ctx.moveTo(cx - 92, y);
      ctx.lineTo(cx - 80, y);
      ctx.stroke();
      ctx.fillText(`${m}m`, cx - 96, y + 3);
    }

    // Steel anvil floor
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - 110, floorY, 220, 16);
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(cx - 110, floorY, 220, 16);

    // Peak line marker
    const peakY = Math.max(105, floorY - this.gPeakTop * pxPerM);
    ctx.strokeStyle = 'rgba(56,189,248,0.5)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - 78, peakY);
    ctx.lineTo(cx + 84, peakY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw the 3 stacked steel balls
    for (const b of this.gBalls) {
      const by = Math.max(96, floorY - b.y * pxPerM);
      const gr = ctx.createRadialGradient(cx - b.r * 0.3, by - b.r * 0.3, 2, cx, by, b.r);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.35, b.color);
      gr.addColorStop(1, '#0f172a');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(cx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090b0f';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      if (b.r >= 16) ctx.fillText(`${b.mass}m`, cx, by + 3.5);
    }

    if (this.gCollisionDone) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#34d399';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText(
        `ÇARPAN: ${(this.gPeakTop / this.config.dropHeightM).toFixed(1)}× YÜKSEKLİK`,
        cx,
        floorY + 38
      );
    }
  }

  public getTelemetry(fps: number, paused: boolean): SimulationTelemetry {
    const readouts: SimulationTelemetry['simloopReadout'] = [];
    if (this.config.experimentId === 'pulley') {
      const lifts = this.effectiveLiftKg > this.config.loadMass;
      readouts.push(
        { label: 'ETKİN ÇEKME', value: this.effectiveLiftKg.toFixed(2), unit: 'kgf', tone: lifts ? 'green' : 'red' },
        { label: 'YÜKSELME', value: this.loadLiftM.toFixed(2), unit: 'm', tone: 'cyan' },
        { label: 'İP ORANI', value: `${this.config.pulleyRopes}:1`, tone: 'amber' }
      );
    } else if (this.config.experimentId === 'balance') {
      readouts.push(
        { label: 'NET TORK', value: this.netTorqueNm.toFixed(1), unit: 'N·m', tone: Math.abs(this.netTorqueNm) < 2 ? 'green' : 'amber' },
        { label: 'AÇI', value: ((this.beamAngle * 180) / Math.PI).toFixed(1), unit: '°', tone: 'cyan' }
      );
    } else if (this.config.experimentId === 'bounces') {
      readouts.push(
        { label: 'SEKME', value: `${this.rays[0]?.bounces ?? 0}`, unit: '/1000', tone: 'cyan' },
        { label: 'AYRIŞMA', value: Math.hypot((this.rays[0]?.x ?? 0) - (this.rays[1]?.x ?? 0), (this.rays[0]?.y ?? 0) - (this.rays[1]?.y ?? 0)).toFixed(2), unit: 'm', tone: 'amber' }
      );
    } else if (this.config.experimentId === 'impact') {
      const v0 = this.config.impactSpeedKmh / 3.6;
      const gVal = (v0 * v0) / (2 * (this.config.crumpleZoneCm / 100) * 9.81);
      readouts.push(
        { label: 'G-KUVVETİ', value: gVal.toFixed(1), unit: 'G', tone: gVal > 60 ? 'red' : 'amber' },
        { label: 'HIZ', value: `${this.config.impactSpeedKmh}`, unit: 'km/h', tone: 'cyan' }
      );
    } else {
      readouts.push(
        { label: 'ZİRVE', value: this.gPeakTop.toFixed(1), unit: 'm', tone: 'cyan' },
        { label: 'ÇARPAN', value: `${(this.gPeakTop / this.config.dropHeightM).toFixed(1)}×`, tone: 'green' }
      );
    }

    return {
      ballCount: this.config.experimentId === 'bounces' ? this.rays[0]?.bounces ?? 0 : this.config.experimentId === 'galileo' ? 3 : this.config.pulleyRopes,
      totalCrushes: 0,
      pinchingNow: 0,
      packingRatio: this.config.experimentId === 'pulley' ? Math.min(1, this.effectiveLiftKg / this.config.loadMass) : 0.5,
      wallPressureBar: this.config.experimentId === 'impact' ? this.peakG : this.effectiveLiftKg * 10,
      ringIntegrity: 100,
      elapsedTime: this.elapsed,
      status: paused ? 'paused' : 'running',
      breachTime: null,
      breachBallCount: null,
      estimatedCapacity: 1000,
      fps,
      lastPinchType: 'GERÇEK MEKANİK FİZİK ÇÖZÜCÜ',
      simloopReadout: readouts,
    };
  }
}
