import { ArenaGeometry, createArenaGeometry, isPointInsidePolygon } from './arenaGeometry';
import { evaluateMachine, getInitialBallSpawn, MachineCollider, MachineFrame } from './machines';
import { soundEngine } from './soundEngine';
import { CrushSimConfig, PALETTES, SimTelemetry } from '../types/simulation';

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  hueShift: number;
  rotation: number;
  angVel: number;
  cooldown: number; // immunity timer right after splitting
  squeezeAccum: number; // accumulated real opposing-surface compression
  squash: number; // 0..0.62 visual elastic flattening right before splitting
  squashAngle: number; // direction of compression normal
  flash: number; // 0..1 white-hot pre-pop flash
  machinePushed: number; // >0 if pushed by moving machine collider this substep
  anchored: boolean; // touching a wall or stationary anvil this substep
  generation: number;
}

interface ContactRecord {
  nx: number;
  ny: number;
  pen: number;
  sourceType: 'machine' | 'wall' | 'ball';
  bodyId: string;
  isMoving: boolean;
  closingSpeed: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'confetti' | 'ember' | 'plasma' | 'rivet';
  angle: number;
  angVel: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
}

export interface SteelDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  length: number;
  thickness: number;
  glowHeat: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class CrushPhysicsWorld {
  public config: CrushSimConfig;
  public arena: ArenaGeometry;
  public machineFrame: MachineFrame;
  public balls: Ball[] = [];
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];
  public debris: SteelDebris[] = [];

  public cx: number;
  public cy: number;
  public arenaRadius: number;

  public elapsedSec = 0;
  public crushCount = 0;
  public activePinches = 0;
  public firstCrushSec: number | null = null;
  public platformStress = 0; // 0..1
  public areaFillRatio = 0; // 0..1+
  public wallPressure = 0; // 0..1
  public platformBurst = false;
  public burstTimeSec: number | null = null;
  public burstBallCount: number | null = null;
  public cameraShake = 0;
  public lastPinchType = 'Bekleniyor...';

  private nextBallId = 1;
  private rng: () => number;
  private prevImpactPulse = 0;
  // Reusable Spatial Hash Grid for blazing-fast O(N) ball collisions
  private grid = new Map<number, number[]>();
  private contactsPerBall: ContactRecord[][] = [];

  constructor(config: CrushSimConfig, cx: number, cy: number, arenaRadius: number) {
    this.config = { ...config };
    this.cx = cx;
    this.cy = cy;
    this.arenaRadius = arenaRadius;
    this.rng = mulberry32(config.seed || 101);
    this.arena = createArenaGeometry(config.arenaShape, cx, cy, arenaRadius);
    this.machineFrame = evaluateMachine(config.machineId, 0, cx, cy, arenaRadius, config.machineSpeed);
    this.reset(config, cx, cy, arenaRadius);
  }

  public updateLayout(cx: number, cy: number, arenaRadius: number) {
    if (Math.abs(cx - this.cx) < 0.5 && Math.abs(cy - this.cy) < 0.5 && Math.abs(arenaRadius - this.arenaRadius) < 0.5) {
      return;
    }
    const scale = arenaRadius / this.arenaRadius;
    const dx = cx - this.cx;
    const dy = cy - this.cy;
    for (const b of this.balls) {
      b.x = cx + (b.x - this.cx) * scale;
      b.y = cy + (b.y - this.cy) * scale;
      b.r = this.config.ballRadius;
    }
    for (const d of this.debris) {
      d.x += dx;
      d.y += dy;
    }
    this.cx = cx;
    this.cy = cy;
    this.arenaRadius = arenaRadius;
    this.arena = createArenaGeometry(this.config.arenaShape, cx, cy, arenaRadius);
    this.machineFrame = evaluateMachine(
      this.config.machineId,
      this.elapsedSec,
      cx,
      cy,
      arenaRadius,
      this.config.machineSpeed
    );
  }

  public updateConfigLive(newConfig: CrushSimConfig) {
    const shapeChanged = newConfig.arenaShape !== this.config.arenaShape;
    const radiusChanged = newConfig.ballRadius !== this.config.ballRadius;
    const paletteChanged = newConfig.palette !== this.config.palette;

    this.config = { ...newConfig };
    soundEngine.setConfig(newConfig.soundEnabled, newConfig.soundVolume);

    if (shapeChanged && !this.platformBurst) {
      this.arena = createArenaGeometry(newConfig.arenaShape, this.cx, this.cy, this.arenaRadius);
    }
    if (radiusChanged) {
      for (const b of this.balls) {
        b.r = newConfig.ballRadius;
      }
    }
    if (paletteChanged) {
      const colors = PALETTES[newConfig.palette].colors;
      for (let i = 0; i < this.balls.length; i++) {
        this.balls[i].color = colors[i % colors.length];
      }
    }
  }

  public reset(config: CrushSimConfig, cx = this.cx, cy = this.cy, arenaRadius = this.arenaRadius) {
    this.config = { ...config };
    this.cx = cx;
    this.cy = cy;
    this.arenaRadius = arenaRadius;
    this.rng = mulberry32(config.seed || 101);
    this.arena = createArenaGeometry(config.arenaShape, cx, cy, arenaRadius);

    this.balls = [];
    this.particles = [];
    this.shockwaves = [];
    this.debris = [];

    this.elapsedSec = 0;
    this.crushCount = 0;
    this.activePinches = 0;
    this.firstCrushSec = null;
    this.platformStress = 0;
    this.areaFillRatio = 0;
    this.wallPressure = 0;
    this.platformBurst = false;
    this.burstTimeSec = null;
    this.burstBallCount = null;
    this.cameraShake = 0;
    this.nextBallId = 1;
    this.prevImpactPulse = 0;
    this.lastPinchType = 'Sıkışma bekleniyor...';

    this.machineFrame = evaluateMachine(config.machineId, 0, cx, cy, arenaRadius, config.machineSpeed);
    soundEngine.setConfig(config.soundEnabled, config.soundVolume);

    const count = Math.max(1, Math.min(20, config.initialBalls));
    for (let i = 0; i < count; i++) {
      this.spawnInitialBall(i);
    }
  }

  public spawnInitialBall(index = 0) {
    const colors = PALETTES[this.config.palette].colors;
    const sp = getInitialBallSpawn(
      this.config.machineId,
      this.cx,
      this.cy,
      this.arenaRadius,
      index,
      this.rng
    );
    const ball: Ball = {
      id: this.nextBallId++,
      x: sp.x,
      y: sp.y,
      vx: sp.vx,
      vy: sp.vy,
      r: this.config.ballRadius,
      color: colors[(this.nextBallId - 2) % colors.length],
      hueShift: this.rng() * 360,
      rotation: this.rng() * Math.PI * 2,
      angVel: (this.rng() - 0.5) * 4,
      cooldown: 0.12,
      squeezeAccum: 0,
      squash: 0,
      squashAngle: 0,
      flash: 0,
      machinePushed: 0,
      anchored: false,
      generation: 0,
    };
    this.balls.push(ball);
  }

  public dropExtraBall(worldX?: number, worldY?: number) {
    if (this.balls.length >= this.config.maxBallsCap + 300) return;
    const colors = PALETTES[this.config.palette].colors;
    const x = worldX ?? this.cx + (this.rng() - 0.5) * this.arenaRadius * 0.4;
    const y = worldY ?? this.cy - this.arenaRadius * 0.35;
    this.balls.push({
      id: this.nextBallId++,
      x,
      y,
      vx: (this.rng() - 0.5) * 100,
      vy: 40,
      r: this.config.ballRadius,
      color: colors[this.nextBallId % colors.length],
      hueShift: this.rng() * 360,
      rotation: this.rng() * Math.PI * 2,
      angVel: (this.rng() - 0.5) * 5,
      cooldown: 0.2,
      squeezeAccum: 0,
      squash: 0,
      squashAngle: 0,
      flash: 0,
      machinePushed: 0,
      anchored: false,
      generation: 0,
    });
  }

  /** Manual burst trigger if user clicks "Platformu Patlat" test button */
  public triggerPlatformBurst() {
    if (this.platformBurst) return;
    this.platformBurst = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.platformStress = 1;
    this.burstTimeSec = this.elapsedSec;
    this.burstBallCount = this.balls.length;
    this.cameraShake = 24;

    soundEngine.playPlatformBurst();

    // Shatter every wall segment of the containment platform into flying heavy steel debris!
    for (const seg of this.arena.segments) {
      const outX = -seg.nx;
      const outY = -seg.ny;
      const blastSpeed = 280 + this.rng() * 340;
      this.debris.push({
        x: seg.midX,
        y: seg.midY,
        vx: outX * blastSpeed + (this.rng() - 0.5) * 140,
        vy: outY * blastSpeed - 120 + (this.rng() - 0.5) * 140,
        angle: seg.angle,
        angVel: (this.rng() - 0.5) * 14,
        length: Math.max(18, seg.length * 1.05),
        thickness: 15,
        glowHeat: 1.0,
      });

      // Rivets & molten weld sparks flying off every seam
      for (let k = 0; k < 3; k++) {
        this.particles.push({
          x: seg.ax + (this.rng() - 0.5) * 8,
          y: seg.ay + (this.rng() - 0.5) * 8,
          vx: outX * (320 + this.rng() * 480) + (this.rng() - 0.5) * 200,
          vy: outY * (320 + this.rng() * 480) - 80 + (this.rng() - 0.5) * 200,
          size: k === 0 ? 4.5 : 2.8,
          color: k === 0 ? '#cbd5e1' : '#ff8c00',
          alpha: 1,
          life: 0,
          maxLife: 0.7 + this.rng() * 0.75,
          kind: k === 0 ? 'rivet' : 'spark',
          angle: this.rng() * Math.PI * 2,
          angVel: (this.rng() - 0.5) * 18,
        });
      }
    }

    // Massive radial decompression blast wave
    this.shockwaves.push(
      {
        x: this.cx,
        y: this.cy,
        radius: this.arenaRadius * 0.75,
        maxRadius: this.arenaRadius * 2.6,
        color: '#f59e0b',
        alpha: 0.95,
        lineWidth: 12,
      },
      {
        x: this.cx,
        y: this.cy,
        radius: this.arenaRadius * 0.55,
        maxRadius: this.arenaRadius * 2.1,
        color: '#ffffff',
        alpha: 0.85,
        lineWidth: 6,
      }
    );

    // Explosive decompression velocity impulse on ALL trapped balls!
    for (const b of this.balls) {
      const dx = b.x - this.cx;
      const dy = b.y - this.cy;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const radialFactor = 0.45 + (dist / this.arenaRadius) * 0.85;
      const impulse = (380 + this.rng() * 320) * radialFactor;
      b.vx += nx * impulse;
      b.vy += ny * impulse - 90;
    }
  }

  public step(dtRaw: number) {
    const dt = Math.min(0.025, Math.max(0.001, dtRaw));
    this.elapsedSec += dt;

    // Update camera shake decay
    this.cameraShake *= Math.pow(0.04, dt);
    if (this.cameraShake < 0.1) this.cameraShake = 0;

    const subSteps = this.balls.length > 900 ? 4 : 6;
    const subDt = dt / subSteps;

    let frameWallOutwardForce = 0;
    let frameActivePinches = 0;

    for (let s = 0; s < subSteps; s++) {
      const simT = this.elapsedSec - dt + subDt * (s + 1);
      this.machineFrame = evaluateMachine(
        this.config.machineId,
        simT,
        this.cx,
        this.cy,
        this.arenaRadius,
        this.config.machineSpeed
      );

      // Machine dead-center slam pulse audio & micro-shake
      if (s === 0) {
        if (this.machineFrame.impactPulse > 0.75 && this.prevImpactPulse <= 0.75 && !this.platformBurst) {
          soundEngine.playMachineImpact(0.55);
          this.cameraShake = Math.max(this.cameraShake, 2.2);
        }
        this.prevImpactPulse = this.machineFrame.impactPulse;
      }

      const n = this.balls.length;
      if (this.contactsPerBall.length < n) {
        while (this.contactsPerBall.length < n) this.contactsPerBall.push([]);
      }
      for (let i = 0; i < n; i++) {
        this.contactsPerBall[i].length = 0;
        const b = this.balls[i];
        b.machinePushed = Math.max(0, b.machinePushed - 1);
        b.anchored = false;
        if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - subDt);
        if (b.flash > 0) b.flash = Math.max(0, b.flash - subDt * 6);

        // Gravity & air damping
        b.vy += this.config.gravity * subDt;
        b.vx *= 0.9992;
        b.vy *= 0.9992;

        // Clamp extreme speeds for numerical stability
        const spd2 = b.vx * b.vx + b.vy * b.vy;
        const maxSpd = 1450;
        if (spd2 > maxSpd * maxSpd) {
          const inv = maxSpd / Math.sqrt(spd2);
          b.vx *= inv;
          b.vy *= inv;
        }

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.rotation += b.angVel * subDt;
      }

      // 1. Resolve Ball vs Machine Colliders: MOVING steel parts FIRST, then STATIONARY anvils/pins!
      // This guarantees opposing pinch contacts ALWAYS register on the exact same substep!
      for (let i = 0; i < n; i++) {
        const b = this.balls[i];
        const contacts = this.contactsPerBall[i];
        for (let cIdx = 0; cIdx < this.machineFrame.colliders.length; cIdx++) {
          const col = this.machineFrame.colliders[cIdx];
          if (col.isMoving) {
            this.resolveBallVsCollider(b, col, contacts);
          }
        }
        for (let cIdx = 0; cIdx < this.machineFrame.colliders.length; cIdx++) {
          const col = this.machineFrame.colliders[cIdx];
          if (!col.isMoving) {
            this.resolveBallVsCollider(b, col, contacts);
          }
        }
      }

      // 2. Resolve Ball vs Arena Containment Walls (if platform has NOT burst yet!)
      if (!this.platformBurst) {
        for (let i = 0; i < n; i++) {
          const b = this.balls[i];
          const wallForce = this.resolveBallVsArena(b, this.contactsPerBall[i]);
          frameWallOutwardForce += wallForce;
        }
      }

      // 3. Resolve Ball vs Ball Collisions via Spatial Hash Grid (with compression chain propagation!)
      this.resolveBallVsBall(n);

      // 4. STRICT TRUE-COMPRESSION EVALUATION (only on intact platform; balls NEVER split without real squeeze!)
      if (!this.platformBurst) {
        const toSplit: { ballIndex: number; nx: number; ny: number; label: string }[] = [];
        for (let i = 0; i < n; i++) {
          const b = this.balls[i];
          const contacts = this.contactsPerBall[i];
          const pinch = this.evaluateTrueCompression(b, contacts);

          if (pinch.isPinched) {
            frameActivePinches++;
            b.squash = Math.min(0.62, Math.max(b.squash, pinch.squashRatio * 1.35));
            b.squashAngle = Math.atan2(pinch.ny, pinch.nx);
            b.squeezeAccum += pinch.squeezeEnergy * subDt * 60;

            if (pinch.squashRatio >= this.config.squeezeThreshold * 0.7) {
              b.flash = Math.min(1, b.flash + 0.35);
            }

            // Confirm true squeeze threshold met & ball is off post-split immunity cooldown!
            if (
              b.cooldown <= 0 &&
              (pinch.squashRatio >= this.config.squeezeThreshold ||
                b.squeezeAccum >= this.config.squeezeThreshold * 1.4)
            ) {
              toSplit.push({
                ballIndex: i,
                nx: pinch.nx,
                ny: pinch.ny,
                label: pinch.label,
              });
            }
          } else {
            // Smooth elastic rebound back to round shape when NOT being pinched!
            b.squeezeAccum *= Math.pow(0.015, subDt);
            b.squash *= Math.pow(0.002, subDt);
          }
        }

        // Execute confirmed splits (process descending indices or modify safely)
        if (toSplit.length > 0) {
          this.executeConfirmedSplits(toSplit);
        }
      } else {
        // After platform explodes, balls relax completely to spherical shape & purge far off-screen
        for (let i = 0; i < n; i++) {
          this.balls[i].squash *= 0.85;
        }
      }
    }

    this.activePinches = Math.round(frameActivePinches / subSteps);

    // 5. Update Platform Capacity, Packing Ratio & Overpressure Explosion Logic!
    if (!this.platformBurst) {
      const ballArea = this.balls.length * Math.PI * this.config.ballRadius * this.config.ballRadius;
      const usableArea = Math.max(1000, this.arena.area - this.machineFrame.estimatedArea * 0.68);
      this.areaFillRatio = ballArea / usableArea;

      // Normalize wall outward pressure smoothly
      const instWallP = Math.min(1.5, frameWallOutwardForce / (this.arenaRadius * 4.5 * subSteps));
      this.wallPressure = this.wallPressure * 0.88 + Math.min(1, instWallP) * 0.12;

      // Platform stress builds ONLY as balls genuinely pack tight & press against containment walls!
      const fillThreshold = 0.76 * this.config.burstCapacityFactor; // e.g., ~0.58 real area fill is densely packed!
      const fillOverload = Math.max(0, (this.areaFillRatio - 0.36) / Math.max(0.18, fillThreshold - 0.36));
      const countOverload = Math.max(
        0,
        (this.balls.length - this.config.maxBallsCap * 0.45) / Math.max(50, this.config.maxBallsCap * 0.55)
      );

      // Combined structural pressure driven by real geometric overcrowding + outward radial wall stress
      const targetStress = Math.min(
        1.15,
        fillOverload * 0.72 + this.wallPressure * fillOverload * 0.45 + countOverload * 0.35
      );

      if (targetStress > this.platformStress) {
        // Structural fatigue builds steadily under sustained packing pressure
        const rate = targetStress > 0.85 ? 0.55 : 0.28;
        this.platformStress = Math.min(1, this.platformStress + (targetStress - this.platformStress) * dt * rate * 3.5);
        // If balls truly cannot fit anymore (over 95% fill or over maxBallsCap), accelerate catastrophic fracture
        if (this.areaFillRatio >= fillThreshold || this.balls.length >= this.config.maxBallsCap) {
          this.platformStress = Math.min(1, this.platformStress + dt * 0.42);
        }
      } else {
        // Slight structural relaxation if pressure drops, keeping plastic metal fatigue floor
        this.platformStress = Math.max(this.platformStress * 0.992, targetStress * 0.85);
      }

      // Creaking steel audio & stress sparks when platform is close to bursting
      if (this.platformStress > 0.68) {
        soundEngine.playStressCreak(this.platformStress);
        if (this.rng() < this.platformStress * 0.45) {
          const seg = this.arena.segments[Math.floor(this.rng() * this.arena.segments.length)];
          this.particles.push({
            x: seg.ax,
            y: seg.ay,
            vx: -seg.nx * (90 + this.rng() * 140) + (this.rng() - 0.5) * 80,
            vy: -seg.ny * (90 + this.rng() * 140) + (this.rng() - 0.5) * 80,
            size: 2.3,
            color: '#fbbf24',
            alpha: 1,
            life: 0,
            maxLife: 0.35 + this.rng() * 0.25,
            kind: 'spark',
            angle: 0,
            angVel: 0,
          });
        }
      }

      // PLATFORM EXPLOSION WHEN FULL!
      if (this.config.autoBurstOnFull && this.platformStress >= 0.995) {
        this.triggerPlatformBurst();
      }
    } else {
      // Remove balls that have fallen very far off-screen post-explosion to stay 60fps smooth
      const limit = this.arenaRadius * 4.2;
      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls[i];
        if (Math.abs(b.x - this.cx) > limit || Math.abs(b.y - this.cy) > limit) {
          this.balls.splice(i, 1);
        }
      }
    }

    // 6. Step Particles, Shockwaves & Flying Steel Debris
    this.stepEffects(dt);
  }

  private resolveBallVsCollider(b: Ball, col: MachineCollider, contacts: ContactRecord[]) {
    let nx = 0;
    let ny = 0;
    let pen = 0;
    let contactX = b.x;
    let contactY = b.y;

    if (col.kind === 'circle') {
      const cr = col.r ?? 10;
      const dx = b.x - col.x;
      const dy = b.y - col.y;
      const dist2 = dx * dx + dy * dy;
      const minDist = b.r + cr;
      if (dist2 >= minDist * minDist) return;
      const dist = Math.sqrt(dist2) || 0.0001;
      nx = dx / dist;
      ny = dy / dist;
      pen = minDist - dist;
      contactX = col.x + nx * cr;
      contactY = col.y + ny * cr;
    } else if (col.kind === 'capsule') {
      const ax = col.ax ?? col.x;
      const ay = col.ay ?? col.y;
      const bx = col.bx ?? col.x;
      const by = col.by ?? col.y;
      const cr = col.r ?? 8;
      const abx = bx - ax;
      const aby = by - ay;
      const abLen2 = abx * abx + aby * aby || 0.0001;
      let t = ((b.x - ax) * abx + (b.y - ay) * aby) / abLen2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const dist2 = dx * dx + dy * dy;
      const minDist = b.r + cr;
      if (dist2 >= minDist * minDist) return;
      const dist = Math.sqrt(dist2) || 0.0001;
      nx = dx / dist;
      ny = dy / dist;
      pen = minDist - dist;
      contactX = cx + nx * cr;
      contactY = cy + ny * cr;
    } else {
      // OBB collision
      const hw = col.hw ?? 20;
      const hh = col.hh ?? 10;
      const angle = col.angle ?? 0;
      const cos = Math.cos(-angle);
      const sin = Math.sin(-angle);
      const dx = b.x - col.x;
      const dy = b.y - col.y;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;

      const clampedX = Math.max(-hw, Math.min(hw, lx));
      const clampedY = Math.max(-hh, Math.min(hh, ly));
      const diffX = lx - clampedX;
      const diffY = ly - clampedY;
      const dist2 = diffX * diffX + diffY * diffY;

      if (dist2 >= b.r * b.r) return;

      let lnx = 0;
      let lny = 0;
      if (dist2 > 1e-6) {
        const dist = Math.sqrt(dist2);
        lnx = diffX / dist;
        lny = diffY / dist;
        pen = b.r - dist;
      } else {
        // Ball center is inside OBB: push out along shallowest axis
        const penX = hw - Math.abs(lx) + b.r;
        const penY = hh - Math.abs(ly) + b.r;
        if (penX < penY) {
          lnx = lx >= 0 ? 1 : -1;
          lny = 0;
          pen = penX;
        } else {
          lnx = 0;
          lny = ly >= 0 ? 1 : -1;
          pen = penY;
        }
      }

      const cosW = Math.cos(angle);
      const sinW = Math.sin(angle);
      nx = lnx * cosW - lny * sinW;
      ny = lnx * sinW + lny * cosW;
      contactX = col.x + clampedX * cosW - clampedY * sinW;
      contactY = col.y + clampedX * sinW + clampedY * cosW;
    }

    // Compute exact surface velocity at contact point (linear + angular rotation around pivot/center)
    let svx = col.vx;
    let svy = col.vy;
    if (Math.abs(col.omega) > 0.0001) {
      const px = col.pivotX ?? col.x;
      const py = col.pivotY ?? col.y;
      // Note: col.vx/col.vy already reflects center motion; compute offset relative to collider center
      const rx = contactX - col.x;
      const ry = contactY - col.y;
      svx += -col.omega * ry;
      svy += col.omega * rx;
      // If circle/capsule orbiting around external pivot, velocity is already captured in (vx, vy)
      void px;
      void py;
    }

    // Positive closingSpeed means surface is actively driving INTO the ball
    const closingSpeed = (svx - b.vx) * nx + (svy - b.vy) * ny;

    // Record exact contact before pushing out so opposing-surface compression detector gets TRUE overlap!
    contacts.push({
      nx,
      ny,
      pen,
      sourceType: 'machine',
      bodyId: col.bodyGroup,
      isMoving: col.isMoving,
      closingSpeed,
    });

    if (col.isMoving && closingSpeed > 12) {
      b.machinePushed = 2;
    } else if (!col.isMoving) {
      b.anchored = true;
    }

    // Positional push-out (partial compliance when deeply trapped lets opposing contact register cleanly!)
    const pushFactor = pen > b.r * 0.6 ? 0.72 : 0.92;
    b.x += nx * pen * pushFactor;
    b.y += ny * pen * pushFactor;

    // Velocity reflection relative to moving steel surface
    const relVn = (b.vx - svx) * nx + (b.vy - svy) * ny;
    if (relVn < 0) {
      const e = this.config.bounciness * 0.85;
      const j = -(1 + e) * relVn;
      b.vx += nx * j;
      b.vy += ny * j;

      // Subtle steel friction spin
      const tx = -ny;
      const ty = nx;
      const relVt = (b.vx - svx) * tx + (b.vy - svy) * ty;
      b.vx -= tx * relVt * 0.05;
      b.vy -= ty * relVt * 0.05;
      b.angVel += (relVt / Math.max(4, b.r)) * 0.08;
    }
  }

  private resolveBallVsArena(b: Ball, contacts: ContactRecord[]): number {
    let wallForce = 0;

    if (this.arena.isCircle) {
      const dx = b.x - this.cx;
      const dy = b.y - this.cy;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const maxR = this.arenaRadius - b.r;
      if (dist > maxR) {
        const pen = dist - maxR;
        const nx = -dx / dist; // strictly inward normal
        const ny = -dy / dist;
        const closingSpeed = -(b.vx * nx + b.vy * ny);

        contacts.push({
          nx,
          ny,
          pen,
          sourceType: 'wall',
          bodyId: 'arena_wall',
          isMoving: false,
          closingSpeed,
        });
        b.anchored = true;
        wallForce += pen * 1.6 + Math.max(0, closingSpeed) * 0.015;

        b.x = this.cx - nx * maxR;
        b.y = this.cy - ny * maxR;

        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          const e = this.config.bounciness * 0.82;
          b.vx -= (1 + e) * vn * nx;
          b.vy -= (1 + e) * vn * ny;
        }
      }
      return wallForce;
    }

    // General polygon arena (handles convex AND concave shapes like Star, Heart, Cross!)
    const segs = this.arena.segments;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const abx = s.bx - s.ax;
      const aby = s.by - s.ay;
      const abLen2 = s.length * s.length || 1;
      let t = ((b.x - s.ax) * abx + (b.y - s.ay) * aby) / abLen2;
      t = Math.max(0, Math.min(1, t));
      const px = s.ax + abx * t;
      const py = s.ay + aby * t;
      const dx = b.x - px;
      const dy = b.y - py;
      const dist2 = dx * dx + dy * dy;

      if (dist2 < b.r * b.r) {
        // Signed distance along inward normal
        const signed = dx * s.nx + dy * s.ny;
        const dist = Math.sqrt(dist2) || 0.0001;
        let nx = s.nx;
        let ny = s.ny;
        let pen = 0;

        if (signed >= 0) {
          pen = b.r - dist;
          if (t > 0.001 && t < 0.999) {
            nx = s.nx;
            ny = s.ny;
          } else {
            nx = dx / dist;
            ny = dy / dist;
          }
        } else {
          // Ball drifted past edge -> push strictly inward
          pen = b.r + dist;
          nx = s.nx;
          ny = s.ny;
        }

        if (pen > 0) {
          const closingSpeed = -(b.vx * nx + b.vy * ny);
          contacts.push({
            nx,
            ny,
            pen,
            sourceType: 'wall',
            bodyId: `arena_wall_${i}`,
            isMoving: false,
            closingSpeed,
          });
          b.anchored = true;
          wallForce += pen * 1.6 + Math.max(0, closingSpeed) * 0.015;

          b.x += nx * pen * 0.95;
          b.y += ny * pen * 0.95;

          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            const e = this.config.bounciness * 0.8;
            b.vx -= (1 + e) * vn * nx;
            b.vy -= (1 + e) * vn * ny;
          }
        }
      }
    }

    // Safety pull-in if extreme high-speed crush ever pushed ball completely outside concave polygon
    if (!isPointInsidePolygon(b.x, b.y, this.arena.vertices)) {
      let bestDist2 = Infinity;
      let bestX = this.cx;
      let bestY = this.cy;
      let bestNx = 0;
      let bestNy = 0;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const abx = s.bx - s.ax;
        const aby = s.by - s.ay;
        let t = ((b.x - s.ax) * abx + (b.y - s.ay) * aby) / (s.length * s.length || 1);
        t = Math.max(0, Math.min(1, t));
        const px = s.ax + abx * t;
        const py = s.ay + aby * t;
        const d2 = (b.x - px) * (b.x - px) + (b.y - py) * (b.y - py);
        if (d2 < bestDist2) {
          bestDist2 = d2;
          bestX = px;
          bestY = py;
          bestNx = s.nx;
          bestNy = s.ny;
        }
      }
      b.x = bestX + bestNx * (b.r + 1.5);
      b.y = bestY + bestNy * (b.r + 1.5);
      b.anchored = true;
      wallForce += b.r * 1.5;
    }

    return wallForce;
  }

  private resolveBallVsBall(n: number) {
    if (n < 2) return;
    const cellSize = Math.max(8, this.config.ballRadius * 2.2);
    const invCell = 1 / cellSize;
    this.grid.clear();

    for (let i = 0; i < n; i++) {
      const b = this.balls[i];
      const gx = Math.floor(b.x * invCell);
      const gy = Math.floor(b.y * invCell);
      const key = ((gx + 2048) << 12) ^ (gy + 2048);
      let bucket = this.grid.get(key);
      if (!bucket) {
        bucket = [];
        this.grid.set(key, bucket);
      }
      bucket.push(i);
    }

    const e = this.config.bounciness * 0.72;

    for (let i = 0; i < n; i++) {
      const a = this.balls[i];
      const gx = Math.floor(a.x * invCell);
      const gy = Math.floor(a.y * invCell);

      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const key = ((gx + ox + 2048) << 12) ^ (gy + oy + 2048);
          const bucket = this.grid.get(key);
          if (!bucket) continue;

          for (let k = 0; k < bucket.length; k++) {
            const j = bucket[k];
            if (j <= i) continue;
            const b = this.balls[j];

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minDist = a.r + b.r;
            const dist2 = dx * dx + dy * dy;
            if (dist2 >= minDist * minDist) continue;

            const dist = Math.sqrt(dist2) || 0.0001;
            const nx = dx / dist;
            const ny = dy / dist;
            const pen = minDist - dist;

            // Propagate mechanical force through tightly packed ball piles
            // ONLY if one ball is actively driven by steel OR braced against an immovable wall/anvil!
            if (pen > a.r * 0.14) {
              if (b.machinePushed > 0 || b.anchored) {
                this.contactsPerBall[i].push({
                  nx: -nx,
                  ny: -ny,
                  pen: pen * 0.85,
                  sourceType: 'ball',
                  bodyId: b.machinePushed > 0 ? 'ball_driven' : 'ball_braced',
                  isMoving: b.machinePushed > 0,
                  closingSpeed: Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny),
                });
                if (b.machinePushed > 1) a.machinePushed = Math.max(a.machinePushed, 1);
                if (b.anchored) a.anchored = true;
              }
              if (a.machinePushed > 0 || a.anchored) {
                this.contactsPerBall[j].push({
                  nx,
                  ny,
                  pen: pen * 0.85,
                  sourceType: 'ball',
                  bodyId: a.machinePushed > 0 ? 'ball_driven' : 'ball_braced',
                  isMoving: a.machinePushed > 0,
                  closingSpeed: Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny),
                });
                if (a.machinePushed > 1) b.machinePushed = Math.max(b.machinePushed, 1);
                if (a.anchored) b.anchored = true;
              }
            }

            // Positional separation
            const halfPen = pen * 0.48;
            a.x -= nx * halfPen;
            a.y -= ny * halfPen;
            b.x += nx * halfPen;
            b.y += ny * halfPen;

            // Elastic velocity response
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const jImp = -(1 + e) * velAlongNormal * 0.5;
              a.vx -= nx * jImp;
              a.vy -= ny * jImp;
              b.vx += nx * jImp;
              b.vy += ny * jImp;
            }
          }
        }
      }
    }
  }

  /**
   * THE CORE BALL RULE:
   * Strictly checks if a ball is genuinely COMPRESSED / PINCHED between TWO OPPOSING surfaces,
   * at least one of which is an actively moving steel machine component!
   * Guarantees ZERO false splits from bouncing, falling, free-flight, or resting in a corner!
   */
  private evaluateTrueCompression(
    b: Ball,
    contacts: ContactRecord[]
  ): {
    isPinched: boolean;
    squashRatio: number;
    squeezeEnergy: number;
    nx: number;
    ny: number;
    label: string;
  } {
    if (contacts.length < 2) {
      return { isPinched: false, squashRatio: 0, squeezeEnergy: 0, nx: 0, ny: 0, label: '' };
    }

    let bestSquash = 0;
    let bestEnergy = 0;
    let bestNx = 0;
    let bestNy = 0;
    let bestLabel = '';

    for (let i = 0; i < contacts.length; i++) {
      const c1 = contacts[i];
      for (let j = i + 1; j < contacts.length; j++) {
        const c2 = contacts[j];

        // Rule 1: Must come from TWO DIFFERENT physical bodies/surfaces
        if (c1.bodyId === c2.bodyId) continue;

        // Rule 2: Normals MUST genuinely OPPOSE each other (> ~121 degrees apart -> dot < -0.52)
        const dot = c1.nx * c2.nx + c1.ny * c2.ny;
        if (dot > -0.52) continue;

        // Rule 3: At least ONE contact MUST be an active moving industrial steel machine surface
        // (or a direct steel-driven ball pressing against a solid steel surface/wall)
        const directMovingSteel =
          (c1.sourceType === 'machine' && c1.isMoving) ||
          (c2.sourceType === 'machine' && c2.isMoving);
        const steelBackedChain =
          (c1.sourceType === 'machine' && c2.bodyId === 'ball_driven') ||
          (c2.sourceType === 'machine' && c1.bodyId === 'ball_driven') ||
          (c1.sourceType === 'wall' && c2.bodyId === 'ball_driven') ||
          (c2.sourceType === 'wall' && c1.bodyId === 'ball_driven');

        if (!directMovingSteel && !steelBackedChain) continue;

        // Rule 4: Must actually have inward mechanical closing or substantial opposing penetration!
        const combinedClosing = Math.max(0, c1.closingSpeed) + Math.max(0, c2.closingSpeed);
        const penSum = c1.pen + c2.pen;
        const oppositionFactor = -dot; // 0.52..1.0 (1.0 = dead-on 180° hydraulic crush!)

        // Ignore ultra-tiny grazing touches with zero closing speed
        if (penSum < b.r * 0.08 && combinedClosing < 28) continue;

        // True normalized squeeze depth (fraction of ball radius flattened between jaws)
        const squashRatio = (penSum / Math.max(3, b.r)) * oppositionFactor;
        const squeezeEnergy =
          squashRatio * (1 + Math.min(1.6, combinedClosing / 240));

        if (squashRatio > bestSquash) {
          bestSquash = squashRatio;
          bestEnergy = squeezeEnergy;
          bestNx = c1.nx;
          bestNy = c1.ny;

          if (c1.sourceType === 'machine' && c2.sourceType === 'machine') {
            bestLabel = 'Çift Çene Pres Sıkışması';
          } else if (c1.sourceType === 'wall' || c2.sourceType === 'wall') {
            bestLabel = 'Makine × Platform Duvarı Sıkışması';
          } else {
            bestLabel = 'Zincirleme Baskı Sıkışması';
          }
        }
      }
    }

    return {
      isPinched: bestSquash > 0.08,
      squashRatio: bestSquash,
      squeezeEnergy: bestEnergy,
      nx: bestNx,
      ny: bestNy,
      label: bestLabel,
    };
  }

  private executeConfirmedSplits(
    splits: { ballIndex: number; nx: number; ny: number; label: string }[]
  ) {
    const colors = PALETTES[this.config.palette].colors;
    const hardCap = this.config.maxBallsCap + 180;

    // Limit splits per single sub-step slightly for organic cascade & smooth audio
    const maxPerStep = Math.min(splits.length, 32);

    for (let k = 0; k < maxPerStep; k++) {
      const item = splits[k];
      const parent = this.balls[item.ballIndex];
      if (!parent || parent.cooldown > 0) continue;

      this.crushCount++;
      this.lastPinchType = item.label;
      if (this.firstCrushSec === null) {
        this.firstCrushSec = this.elapsedSec;
      }

      // Perpendicular escape tangent out of the steel jaws!
      const tx = -item.ny;
      const ty = item.nx;

      // Refresh parent as first child & eject along +tangent
      parent.cooldown = 0.34;
      parent.squeezeAccum = 0;
      parent.squash = 0;
      parent.flash = 1.0;
      parent.generation++;

      const escapeSpeed = 140 + this.rng() * 140;
      const origX = parent.x;
      const origY = parent.y;

      parent.x = origX + tx * parent.r * 0.48;
      parent.y = origY + ty * parent.r * 0.48;
      parent.vx = tx * escapeSpeed + (this.rng() - 0.5) * 60;
      parent.vy = ty * escapeSpeed - 40 + (this.rng() - 0.5) * 60;

      // Spawn additional child copies (splitFactor - 1 new balls!)
      const copiesToAdd = Math.max(1, this.config.splitFactor - 1);
      for (let c = 0; c < copiesToAdd; c++) {
        if (this.balls.length >= hardCap) break;
        const sign = c % 2 === 0 ? -1 : 1;
        const spread = (c === 0 ? 1 : 0.75) * sign;
        const childColor = colors[(this.nextBallId + c) % colors.length];
        this.balls.push({
          id: this.nextBallId++,
          x: origX + tx * parent.r * 0.48 * spread + (this.rng() - 0.5) * 2,
          y: origY + ty * parent.r * 0.48 * spread + (this.rng() - 0.5) * 2,
          vx: tx * escapeSpeed * spread + (this.rng() - 0.5) * 80,
          vy: ty * escapeSpeed * spread - 50 + (this.rng() - 0.5) * 80,
          r: this.config.ballRadius,
          color: childColor,
          hueShift: this.rng() * 360,
          rotation: this.rng() * Math.PI * 2,
          angVel: (this.rng() - 0.5) * 9,
          cooldown: 0.34,
          squeezeAccum: 0,
          squash: 0,
          squashAngle: 0,
          flash: 1.0,
          machinePushed: 0,
          anchored: false,
          generation: parent.generation,
        });
      }

      // Emit crush particles & sound
      this.emitCrushEffect(origX, origY, parent.color);
      soundEngine.playPop(this.config.popSound, this.balls.length);
    }
  }

  private emitCrushEffect(x: number, y: number, color: string) {
    // Keep particle count smooth even with thousands of balls
    if (this.particles.length > 380) return;

    const eff = this.config.crushEffect;

    if (eff === 'shockwave' && this.shockwaves.length < 28) {
      this.shockwaves.push({
        x,
        y,
        radius: this.config.ballRadius * 0.7,
        maxRadius: this.config.ballRadius * 4.8,
        color,
        alpha: 0.85,
        lineWidth: 3,
      });
    }

    const count = this.balls.length > 500 ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const spd = 90 + this.rng() * 210;
      const pColor =
        eff === 'sparks'
          ? i % 2 === 0
            ? '#fef08a'
            : '#f59e0b'
          : eff === 'embers'
          ? '#ff5500'
          : eff === 'plasma'
          ? '#38bdf8'
          : color;

      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        size: eff === 'confetti' ? 4.5 : 2.6 + this.rng() * 2,
        color: pColor,
        alpha: 1,
        life: 0,
        maxLife: 0.28 + this.rng() * 0.28,
        kind:
          eff === 'confetti'
            ? 'confetti'
            : eff === 'embers'
            ? 'ember'
            : eff === 'plasma'
            ? 'plasma'
            : 'spark',
        angle: this.rng() * Math.PI * 2,
        angVel: (this.rng() - 0.5) * 16,
      });
    }
  }

  private stepEffects(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += (p.kind === 'ember' ? -120 : 480) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.angVel * dt;
      p.alpha = 1 - p.life / p.maxLife;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 9);
      s.alpha -= dt * 2.2;
      if (s.alpha <= 0.02) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.vy += 820 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.angle += d.angVel * dt;
      d.glowHeat = Math.max(0, d.glowHeat - dt * 0.8);
      if (Math.hypot(d.x - this.cx, d.y - this.cy) > this.arenaRadius * 5.5) {
        this.debris.splice(i, 1);
      }
    }
  }

  public getTelemetry(fps: number): SimTelemetry {
    return {
      ballCount: this.balls.length,
      crushCount: this.crushCount,
      activePinches: this.activePinches,
      areaFillPct: Math.min(100, Math.round(this.areaFillRatio * 100)),
      wallPressurePct: Math.min(100, Math.round(this.wallPressure * 100)),
      platformStressPct: Math.min(100, Math.round(this.platformStress * 100)),
      elapsedSec: this.elapsedSec,
      firstCrushSec: this.firstCrushSec,
      platformBurst: this.platformBurst,
      burstTimeSec: this.burstTimeSec,
      burstBallCount: this.burstBallCount,
      fps,
      lastPinchType: this.lastPinchType,
    };
  }
}
