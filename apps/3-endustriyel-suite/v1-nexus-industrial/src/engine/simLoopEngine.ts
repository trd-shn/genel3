import { Language, SimLoopConfig } from '../types/simulation';
import { audioEngine } from './audioEngine';
import { VIRTUAL_H, VIRTUAL_W } from './crusherPhysics';

interface ChaosBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  color: string;
  trail: { x: number; y: number }[];
}

interface LightRay {
  segments: { x1: number; y1: number; x2: number; y2: number; alpha: number }[];
}

export class SimLoopSimulation {
  public config: SimLoopConfig;
  public simTime = 0;

  // 1. Pulley lift state
  public smallWeightDropM = 0; // meters (0..2.2m)
  public loadLiftM = 0; // meters (0..0.25m)
  public ropeVel = 0;
  public effectiveRatio = 12;
  public netLiftForceN = 0;

  // 2. 1001 Bounces state
  public chaosBalls: ChaosBall[] = [];
  public totalChaosBounces = 0;

  // 3. Wall impact state
  public carRigidX = 60;
  public carCrumpleX = 60;
  public carRigidV = 0;
  public carCrumpleV = 0;
  public rigidPeakG = 0;
  public crumplePeakG = 0;
  public rigidCurG = 0;
  public crumpleCurG = 0;
  public rigidDeform = 0;
  public crumpleDeform = 0;
  public gHistoryRigid: number[] = [];
  public gHistoryCrumple: number[] = [];
  private impactDoneSound = false;

  // 4. Light dispersion
  public rays: LightRay[] = [];
  private lastLightHash = '';

  // 5. Balance pivots
  public beamAngles = [0, 0, 0];
  public beamOmegas = [0, 0, 0];

  constructor(config: SimLoopConfig) {
    this.config = { ...config };
    this.reset(config);
  }

  public updateConfig(next: SimLoopConfig) {
    const expChanged = next.experiment !== this.config.experiment;
    const chaosChanged =
      next.chaosBalls !== this.config.chaosBalls ||
      next.chaosOffsetMicrons !== this.config.chaosOffsetMicrons;
    const impactChanged =
      next.impactSpeedKmh !== this.config.impactSpeedKmh ||
      next.crumpleZoneMeters !== this.config.crumpleZoneMeters;
    this.config = { ...next };

    if (expChanged || chaosChanged || impactChanged) {
      this.reset(next);
    }
  }

  public reset(newConfig?: SimLoopConfig) {
    if (newConfig) this.config = { ...newConfig };
    this.simTime = 0;

    // Pulley reset
    this.smallWeightDropM = 0;
    this.loadLiftM = 0;
    this.ropeVel = 0;
    this.computePulleyStatic();

    // 1001 Bounces reset
    this.chaosBalls = [];
    this.totalChaosBounces = 0;
    const count = Math.max(4, Math.min(80, this.config.chaosBalls));
    const spreadPx = this.config.chaosOffsetMicrons * 0.002;
    for (let i = 0; i < count; i++) {
      const hue = Math.round((i / count) * 320);
      this.chaosBalls.push({
        x: VIRTUAL_W * 0.5 - 35 + i * spreadPx,
        y: VIRTUAL_H * 0.34,
        vx: 110 * this.config.chaosSpeed,
        vy: 0,
        bounces: 0,
        color: `hsl(${hue}, 90%, 60%)`,
        trail: [],
      });
    }

    // Wall impact reset
    const vMs = (this.config.impactSpeedKmh / 3.6) * 1.0;
    this.carRigidX = 72;
    this.carCrumpleX = 72;
    this.carRigidV = vMs;
    this.carCrumpleV = vMs;
    this.rigidPeakG = 0;
    this.crumplePeakG = 0;
    this.rigidCurG = 0;
    this.crumpleCurG = 0;
    this.rigidDeform = 0;
    this.crumpleDeform = 0;
    this.gHistoryRigid = [];
    this.gHistoryCrumple = [];
    this.impactDoneSound = false;

    // Light rays reset
    this.lastLightHash = '';
    this.rebuildLightRays();

    // Balance beams
    this.beamAngles = [0.22, -0.18, 0.14];
    this.beamOmegas = [0, 0, 0];
  }

  private computePulleyStatic() {
    const N = this.config.pulleyRopes;
    const eta = this.config.pulleyEfficiency;
    let sum = 0;
    for (let k = 1; k <= N; k++) {
      sum += Math.pow(eta, k);
    }
    this.effectiveRatio = sum;
    const g = 9.81;
    this.netLiftForceN = (this.config.counterMassKg * sum - this.config.loadMassKg) * g;
  }

  public step(dtFrame: number) {
    const dt = Math.min(0.033, Math.max(0.001, dtFrame));
    this.simTime += dt;

    switch (this.config.experiment) {
      case 'pulley_lift':
        this.stepPulley(dt);
        break;
      case 'chaos_1001':
        this.stepChaos(dt);
        break;
      case 'wall_impact':
        this.stepWallImpact(dt);
        break;
      case 'light_dispersion':
        this.rebuildLightRays();
        break;
      case 'balance_pivots':
        this.stepBalance(dt);
        break;
    }
  }

  private stepPulley(dt: number) {
    this.computePulleyStatic();
    const N = this.config.pulleyRopes;
    const maxLift = 0.25; // up to 0.25 m as on simlooplab.com!
    const effectiveInertia = this.config.loadMassKg + this.config.counterMassKg * N * N * 0.25;
    const accLoad = this.netLiftForceN / effectiveInertia;

    if (this.netLiftForceN > 0) {
      if (this.loadLiftM < maxLift) {
        this.ropeVel += accLoad * dt;
        this.loadLiftM = Math.min(maxLift, this.loadLiftM + this.ropeVel * dt);
        this.smallWeightDropM = this.loadLiftM * N;
        if (this.loadLiftM >= maxLift) this.ropeVel = 0;
      }
    } else {
      // Friction locks or load drops back to rest!
      if (this.loadLiftM > 0) {
        this.ropeVel += accLoad * dt;
        this.loadLiftM = Math.max(0, this.loadLiftM + this.ropeVel * dt);
        this.smallWeightDropM = this.loadLiftM * N;
      } else {
        this.ropeVel = 0;
      }
    }
  }

  private stepChaos(dt: number) {
    const cx = VIRTUAL_W * 0.5;
    const cy = VIRTUAL_H * 0.54;
    const ringR = 212;
    const pinR = 28;
    const substeps = 4;
    const subDt = dt / substeps;

    for (let s = 0; s < substeps; s++) {
      for (const b of this.chaosBalls) {
        b.vy += 520 * subDt;
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Outer ring
        const dx = b.x - cx;
        const dy = b.y - cy;
        const d = Math.hypot(dx, dy);
        if (d > ringR - 7 && d > 1e-4) {
          const nx = -dx / d;
          const ny = -dy / d;
          b.x = cx - nx * (ringR - 7);
          b.y = cy - ny * (ringR - 7);
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 2 * vn * nx;
            b.vy -= 2 * vn * ny;
            b.bounces++;
            this.totalChaosBounces++;
            if (this.totalChaosBounces % 12 === 0) audioEngine.playBounceNote(b.bounces, 0.03);
          }
        }

        // Center steel pin deflector
        const pdx = b.x - cx;
        const pdy = b.y - (cy + 30);
        const pd = Math.hypot(pdx, pdy);
        if (pd < pinR + 7 && pd > 1e-4) {
          const nx = pdx / pd;
          const ny = pdy / pd;
          b.x = cx + nx * (pinR + 7);
          b.y = cy + 30 + ny * (pinR + 7);
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 2 * vn * nx;
            b.vy -= 2 * vn * ny;
            b.bounces++;
            this.totalChaosBounces++;
          }
        }
      }
    }

    for (const b of this.chaosBalls) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 22) b.trail.shift();
    }
  }

  private stepWallImpact(dt: number) {
    const wallX = VIRTUAL_W - 86;
    const carW = 68;
    const pxPerMeter = 110;
    const vInitial = this.config.impactSpeedKmh / 3.6;

    // 1. Rigid block (0.04m rigid concrete contact)
    if (this.carRigidV > 0) {
      const noseX = this.carRigidX + carW;
      if (noseX < wallX) {
        this.carRigidX += this.carRigidV * pxPerMeter * dt * 0.25;
        this.rigidCurG = 0;
      } else {
        // Sudden rigid stop!
        const stopDistM = 0.04;
        const decel = (vInitial * vInitial) / (2 * stopDistM);
        this.carRigidV = Math.max(0, this.carRigidV - decel * dt * 0.25);
        this.rigidCurG = decel / 9.81;
        this.rigidPeakG = Math.max(this.rigidPeakG, this.rigidCurG);
        this.rigidDeform = Math.min(14, this.rigidDeform + 220 * dt);
        if (!this.impactDoneSound) {
          this.impactDoneSound = true;
          audioEngine.playMachineClank(1.0);
        }
      }
    } else {
      this.rigidCurG *= 0.85;
    }

    // 2. Crumple zone / Hydraulic buffer
    if (this.carCrumpleV > 0) {
      const noseX = this.carCrumpleX + carW;
      if (noseX < wallX) {
        this.carCrumpleX += this.carCrumpleV * pxPerMeter * dt * 0.25;
        this.crumpleCurG = 0;
      } else {
        const stopDistM = Math.max(0.08, this.config.crumpleZoneMeters);
        const decel = (vInitial * vInitial) / (2 * stopDistM);
        this.carCrumpleV = Math.max(0, this.carCrumpleV - decel * dt * 0.25);
        this.crumpleCurG = decel / 9.81;
        this.crumplePeakG = Math.max(this.crumplePeakG, this.crumpleCurG);
        this.crumpleDeform = Math.min(stopDistM * 55, this.crumpleDeform + this.carCrumpleV * pxPerMeter * dt * 0.25);
      }
    } else {
      this.crumpleCurG *= 0.85;
    }

    if (this.gHistoryRigid.length < 180) {
      this.gHistoryRigid.push(this.rigidCurG);
      this.gHistoryCrumple.push(this.crumpleCurG);
    }
  }

  private rebuildLightRays() {
    const hash = `${this.config.lightRays}_${this.config.diffuseSpread.toFixed(2)}_${this.config.maxBounces}_${Math.floor(this.simTime * 2)}`;
    if (hash === this.lastLightHash && this.rays.length > 0) return;
    this.lastLightHash = hash;

    const roomL = 55;
    const roomR = VIRTUAL_W - 55;
    const roomT = 220;
    const roomB = VIRTUAL_H - 190;
    const srcX = 110;
    const srcY = 300;
    const rays: LightRay[] = [];
    const count = this.config.lightRays;
    const spread = this.config.diffuseSpread;

    // Deterministic seeded scatter for clean visual stability
    let seed = 4219;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Room obstacle block in center
    const obsL = VIRTUAL_W * 0.5 - 45;
    const obsR = VIRTUAL_W * 0.5 + 45;
    const obsT = 470;
    const obsB = 560;

    for (let i = 0; i < count; i++) {
      const baseAngle = -0.35 + (i / count) * 1.1;
      let x = srcX;
      let y = srcY;
      let dx = Math.cos(baseAngle);
      let dy = Math.sin(baseAngle);
      const segments: LightRay['segments'] = [];

      for (let b = 0; b < this.config.maxBounces; b++) {
        // March to closest wall or obstacle
        let bestT = Infinity;
        let hitNx = 0;
        let hitNy = 0;

        const tests = [
          { t: (roomL - x) / dx, nx: 1, ny: 0 },
          { t: (roomR - x) / dx, nx: -1, ny: 0 },
          { t: (roomT - y) / dy, nx: 0, ny: 1 },
          { t: (roomB - y) / dy, nx: 0, ny: -1 },
        ];
        for (const tst of tests) {
          if (tst.t > 0.5 && tst.t < bestT) {
            bestT = tst.t;
            hitNx = tst.nx;
            hitNy = tst.ny;
          }
        }

        // Obstacle AABB intersection
        const obsTests = [
          { t: (obsL - x) / dx, nx: -1, ny: 0, axis: 'x' },
          { t: (obsR - x) / dx, nx: 1, ny: 0, axis: 'x' },
          { t: (obsT - y) / dy, nx: 0, ny: -1, axis: 'y' },
          { t: (obsB - y) / dy, nx: 0, ny: 1, axis: 'y' },
        ];
        for (const ot of obsTests) {
          if (ot.t > 0.5 && ot.t < bestT) {
            const hx = x + dx * ot.t;
            const hy = y + dy * ot.t;
            if (ot.axis === 'x' && hy >= obsT && hy <= obsB) {
              bestT = ot.t;
              hitNx = ot.nx;
              hitNy = ot.ny;
            } else if (ot.axis === 'y' && hx >= obsL && hx <= obsR) {
              bestT = ot.t;
              hitNx = ot.nx;
              hitNy = ot.ny;
            }
          }
        }

        const nx = x + dx * bestT;
        const ny = y + dy * bestT;
        segments.push({ x1: x, y1: y, x2: nx, y2: ny, alpha: Math.pow(0.76, b) });

        // Specular reflection + diffuse Lambertian dispersion!
        const dot = dx * hitNx + dy * hitNy;
        let rx = dx - 2 * dot * hitNx;
        let ry = dy - 2 * dot * hitNy;
        if (spread > 0) {
          const jitter = (nextRand() - 0.5) * Math.PI * 0.85 * spread;
          const ca = Math.cos(jitter);
          const sa = Math.sin(jitter);
          const jx = rx * ca - ry * sa;
          const jy = rx * sa + ry * ca;
          // Ensure reflected ray stays in hemisphere of normal
          if (jx * hitNx + jy * hitNy > 0.05) {
            rx = jx;
            ry = jy;
          }
        }
        x = nx;
        y = ny;
        dx = rx;
        dy = ry;
      }
      rays.push({ segments });
    }
    this.rays = rays;
  }

  private stepBalance(dt: number) {
    // Damped multi-pivot rotational torque dynamics
    const w = this.config.weights;
    const totalW = w.reduce((a, b) => a + b, 0) || 1;
    const targetTilt0 = ((w[1] + w[2] + w[3] - w[0]) / totalW) * 0.14;
    const targetTilt1 = ((w[2] + w[3] - w[1]) / (w[1] + w[2] + w[3] || 1)) * 0.14;
    const targetTilt2 = ((w[3] - w[2]) / (w[2] + w[3] || 1)) * 0.14;
    const targets = [targetTilt0, targetTilt1, targetTilt2];

    for (let i = 0; i < 3; i++) {
      const k = 14;
      const damp = 3.2;
      const acc = -k * (this.beamAngles[i] - targets[i]) - damp * this.beamOmegas[i];
      this.beamOmegas[i] += acc * dt;
      this.beamAngles[i] += this.beamOmegas[i] * dt;
    }
  }

  public render(ctx: CanvasRenderingContext2D, lang: Language) {
    ctx.save();
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    // Subtle engineering blueprint grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= VIRTUAL_W; x += 30) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIRTUAL_H); ctx.stroke();
    }
    for (let y = 0; y <= VIRTUAL_H; y += 30) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIRTUAL_W, y); ctx.stroke();
    }

    switch (this.config.experiment) {
      case 'pulley_lift':
        this.renderPulley(ctx, lang);
        break;
      case 'chaos_1001':
        this.renderChaos(ctx, lang);
        break;
      case 'wall_impact':
        this.renderWallImpact(ctx, lang);
        break;
      case 'light_dispersion':
        this.renderLightDispersion(ctx, lang);
        break;
      case 'balance_pivots':
        this.renderBalance(ctx, lang);
        break;
    }

    ctx.restore();
  }

  private renderPulley(ctx: CanvasRenderingContext2D, lang: Language) {
    const N = this.config.pulleyRopes;
    const etaPct = Math.round(this.config.pulleyEfficiency * 100);
    const wheelPairs = Math.max(1, Math.floor(N / 2));

    // Title
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      lang === 'tr'
        ? `${this.config.counterMassKg} KG İLE ${this.config.loadMassKg} KG KALDIRILIR MI?`
        : `CAN ${this.config.counterMassKg} KG LIFT ${this.config.loadMassKg} KG?`,
      VIRTUAL_W / 2,
      68
    );
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(
      `${N} ${lang === 'tr' ? 'HALAT' : 'ROPES'} · η = ${etaPct}% / ${lang === 'tr' ? 'MAKARADA' : 'PULLEY'}`,
      VIRTUAL_W / 2,
      96
    );

    // Overhead steel I-beam gantry
    const gantryY = 175;
    ctx.fillStyle = '#334155';
    ctx.fillRect(45, gantryY - 14, VIRTUAL_W - 90, 22);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(45, gantryY - 14, VIRTUAL_W - 90, 22);

    // Upper fixed pulley block & lower traveling pulley block
    const blockX = VIRTUAL_W * 0.42;
    const liftPx = this.loadLiftM * 360;
    const dropPx = this.smallWeightDropM * 120;
    const lowerBlockY = 460 - liftPx;
    const counterX = VIRTUAL_W * 0.78;
    const counterY = 270 + dropPx;

    // Draw ropes running across pulleys
    const spacing = Math.min(22, 170 / wheelPairs);
    const startX = blockX - ((wheelPairs - 1) * spacing) / 2;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.4;

    for (let i = 0; i < wheelPairs; i++) {
      const wx = startX + i * spacing;
      // Rope down & back up
      ctx.beginPath();
      ctx.moveTo(wx - 7, gantryY + 42);
      ctx.lineTo(wx - 7, lowerBlockY);
      ctx.moveTo(wx + 7, lowerBlockY);
      ctx.lineTo(wx + 7, gantryY + 42);
      ctx.stroke();
    }

    // Lead rope to 1kg counterweight
    ctx.beginPath();
    ctx.moveTo(startX + (wheelPairs - 1) * spacing + 7, gantryY + 42);
    ctx.lineTo(counterX, gantryY + 42);
    ctx.lineTo(counterX, counterY);
    ctx.stroke();

    // Draw industrial sheave wheels
    const wheelAngle = this.smallWeightDropM * 18;
    for (let i = 0; i < wheelPairs; i++) {
      const wx = startX + i * spacing;
      for (const wy of [gantryY + 42, lowerBlockY]) {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(wheelAngle);
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
        ctx.moveTo(0, -8); ctx.lineTo(0, 8);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 10 kg Load Block
    const loadW = 110;
    const loadH = 88;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = this.netLiftForceN > 0 ? '#10b981' : '#ef4444';
    ctx.lineWidth = 3;
    ctx.fillRect(blockX - loadW / 2, lowerBlockY + 28, loadW, loadH);
    ctx.strokeRect(blockX - loadW / 2, lowerBlockY + 28, loadW, loadH);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(`${this.config.loadMassKg} kg`, blockX, lowerBlockY + 80);

    // 1 kg Counterweight
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(counterX - 24, counterY, 48, 46);
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    ctx.strokeRect(counterX - 24, counterY, 48, 46);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.fillText(`${this.config.counterMassKg} kg`, counterX, counterY + 28);

    // Live displacement & analytical verdict box
    const lifts = this.netLiftForceN > 0;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = lifts ? '#10b981' : '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(50, VIRTUAL_H - 210, VIRTUAL_W - 100, 130, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(
      `${this.config.counterMassKg} kg ↓ ${this.smallWeightDropM.toFixed(2)} m   |   ${this.config.loadMassKg} kg ↑ ${this.loadLiftM.toFixed(2)} m`,
      VIRTUAL_W / 2,
      VIRTUAL_H - 170
    );
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(
      `${lang === 'tr' ? 'Efektif Mekanik Kazanç' : 'Effective Mech. Advantage'}: ${this.effectiveRatio.toFixed(2)}x (${lang === 'tr' ? 'Gereken' : 'Need'}: ${(this.config.loadMassKg / this.config.counterMassKg).toFixed(1)}x)`,
      VIRTUAL_W / 2,
      VIRTUAL_H - 135
    );
    ctx.fillStyle = lifts ? '#34d399' : '#f87171';
    ctx.font = '800 15px Inter, sans-serif';
    ctx.fillText(
      lifts
        ? lang === 'tr'
          ? 'SONUÇ: YÜKÜ KALDIRIYOR!'
          : 'VERDICT: IT LIFTS THE LOAD!'
        : lang === 'tr'
        ? 'SONUÇ: SÜRTÜNME NEDENİYLE KALDIRAMIYOR!'
        : 'VERDICT: FRICTION STALLS — CANNOT LIFT!',
      VIRTUAL_W / 2,
      VIRTUAL_H - 100
    );
  }

  private renderChaos(ctx: CanvasRenderingContext2D, lang: Language) {
    const cx = VIRTUAL_W * 0.5;
    const cy = VIRTUAL_H * 0.54;
    const ringR = 212;

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lang === 'tr' ? '1001 SEKME · KAOS HASSASİYETİ' : '1001 BOUNCES · DETERMINISTIC CHAOS', cx, 68);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(
      `Δx₀ = ${this.config.chaosOffsetMicrons} µm · ${lang === 'tr' ? 'TOPLAM SEKME' : 'TOTAL BOUNCES'}: ${this.totalChaosBounces.toLocaleString()}`,
      cx,
      98
    );

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Central steel pin
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(cx, cy + 30, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (const b of this.chaosBalls) {
      if (b.trail.length > 1) {
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < b.trail.length; i++) {
          if (i === 0) ctx.moveTo(b.trail[i].x, b.trail[i].y);
          else ctx.lineTo(b.trail[i].x, b.trail[i].y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderWallImpact(ctx: CanvasRenderingContext2D, lang: Language) {
    const wallX = VIRTUAL_W - 86;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 20px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      lang === 'tr'
        ? `${this.config.impactSpeedKmh} KM/S BETON DUVAR ÇARPIŞMASI`
        : `${this.config.impactSpeedKmh} KM/H CONCRETE WALL IMPACT`,
      VIRTUAL_W / 2,
      68
    );
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(
      lang === 'tr' ? '"SORUN HIZ DEĞİL, ANİDEN DURMAKTIR"' : '"SPEED ISN\'T THE PROBLEM — SUDDENLY STOPPING IS"',
      VIRTUAL_W / 2,
      96
    );

    // Concrete wall on right
    ctx.fillStyle = '#334155';
    ctx.fillRect(wallX, 180, 44, 420);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(wallX, 180, 44, 420);

    // Track 1: Rigid Block
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(lang === 'tr' ? 'RİJİT BLOK (0.04m DURUŞ)' : 'RIGID BLOCK (0.04m STOP)', 50, 225);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(this.carRigidX, 240, 68 - this.rigidDeform, 48);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${Math.round(this.rigidPeakG)} G PEAK`, 50, 312);

    // Track 2: Crumple Zone
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      lang === 'tr'
        ? `EZİLME BÖLGELİ (${this.config.crumpleZoneMeters.toFixed(2)}m)`
        : `CRUMPLE ZONE (${this.config.crumpleZoneMeters.toFixed(2)}m)`,
      50,
      395
    );
    ctx.fillStyle = '#10b981';
    const curW = Math.max(26, 68 - this.crumpleDeform * 0.45);
    ctx.fillRect(this.carCrumpleX, 410, curW, 48);
    // Bumper accordion springs
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.strokeRect(this.carCrumpleX + curW, 416, 12, 36);
    ctx.fillStyle = '#34d399';
    ctx.fillText(`${Math.round(this.crumplePeakG)} G PEAK`, 50, 482);

    // Live Deceleration Graph at bottom
    const gx = 48;
    const gy = VIRTUAL_H - 270;
    const gw = VIRTUAL_W - 96;
    const gh = 180;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#334155';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeRect(gx, gy, gw, gh);

    const maxG = Math.max(50, this.rigidPeakG * 1.1);
    const drawCurve = (arr: number[], color: string) => {
      if (arr.length < 2) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const px = gx + (i / 180) * gw;
        const py = gy + gh - (arr[i] / maxG) * (gh - 20) - 10;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };
    drawCurve(this.gHistoryRigid, '#ef4444');
    drawCurve(this.gHistoryCrumple, '#10b981');
  }

  private renderLightDispersion(ctx: CanvasRenderingContext2D, lang: Language) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 20px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lang === 'tr' ? 'IŞIK DAĞILIM SİMÜLASYONU' : 'LIGHT DISPERSION VS SPECULAR RAYS', VIRTUAL_W / 2, 68);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(
      `${lang === 'tr' ? 'DİFÜZ SAÇILIM' : 'DIFFUSE SCATTER'}: ${Math.round(this.config.diffuseSpread * 100)}% · ${this.config.maxBounces} ${lang === 'tr' ? 'SEKME' : 'BOUNCES'}`,
      VIRTUAL_W / 2,
      96
    );

    // Room boundaries & center obstacle
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(55, 220, VIRTUAL_W - 110, VIRTUAL_H - 410);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(VIRTUAL_W * 0.5 - 45, 470, 90, 90);
    ctx.strokeRect(VIRTUAL_W * 0.5 - 45, 470, 90, 90);

    for (const r of this.rays) {
      for (const seg of r.segments) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${seg.alpha * 0.65})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
    }

    // Light emitter bulb
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(110, 300, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderBalance(ctx: CanvasRenderingContext2D, lang: Language) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 20px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lang === 'tr' ? 'DİNAMİK TORK DENGE PİVOTLARI' : 'DYNAMIC TORQUE BALANCE PIVOTS', VIRTUAL_W / 2, 68);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(
      lang === 'tr' ? 'Ağırlık değiştikçe pivot noktaları yeniden dengelenir' : 'Pivots dynamically rebalance under weight torque',
      VIRTUAL_W / 2,
      96
    );

    const names = ['Instagram', 'TikTok', 'Facebook', 'YouTube'];
    const colors = ['#ec4899', '#06b6d4', '#3b82f6', '#ef4444'];
    const w = this.config.weights;

    const drawLever = (px: number, py: number, span: number, ang: number, labelL: string, valL: number, colL: string, drawRightLeaf: boolean, valR: number, colR: string, labelR: string) => {
      ctx.save();
      // Suspension rod from ceiling
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py - 45);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.translate(px, py);
      ctx.rotate(ang);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-span, 0);
      ctx.lineTo(span, 0);
      ctx.stroke();

      // Pivot triangle
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();

      // Left block
      const sL = Math.max(28, Math.min(82, Math.sqrt(valL) * 11));
      ctx.fillStyle = colL;
      ctx.fillRect(-span - sL / 2, 24, sL, sL);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-span, 0); ctx.lineTo(-span, 24); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${valL.toFixed(1)}M`, -span, 24 + sL / 2 + 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(labelL, -span, 24 + sL + 16);

      if (drawRightLeaf) {
        const sR = Math.max(28, Math.min(82, Math.sqrt(valR) * 11));
        ctx.fillStyle = colR;
        ctx.fillRect(span - sR / 2, 24, sR, sR);
        ctx.strokeStyle = '#64748b';
        ctx.beginPath(); ctx.moveTo(span, 0); ctx.lineTo(span, 24); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`${valR.toFixed(1)}M`, span, 24 + sR / 2 + 4);
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(labelR, span, 24 + sR + 16);
      }
      ctx.restore();
    };

    drawLever(VIRTUAL_W * 0.5, 240, 130, this.beamAngles[0], names[0], w[0], colors[0], false, 0, '', '');
    drawLever(VIRTUAL_W * 0.5 + 115, 345, 95, this.beamAngles[1], names[1], w[1], colors[1], false, 0, '', '');
    drawLever(VIRTUAL_W * 0.5 + 185, 455, 65, this.beamAngles[2], names[2], w[2], colors[2], true, w[3], colors[3], names[3]);
  }
}
