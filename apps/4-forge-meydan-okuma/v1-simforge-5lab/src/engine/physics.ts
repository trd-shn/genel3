import { EMOJI_POOL, PALETTES } from '../data/catalog';
import {
  ArenaBoundary,
  ArenaFragment,
  buildArena,
  createArenaFragments,
  getArenaWallContacts,
  WallContact,
} from './arenas';
import {
  CapsuleCollider,
  CircleCollider,
  ColliderPart,
  evaluateMachine,
  MachineFrame,
  OBoxCollider,
} from './machines';
import { SeededRNG } from './rng';
import { soundEngine } from './soundEngine';
import {
  CrusherConfig,
  SeedCheckResult,
  SimulationTelemetry,
} from '../types/simulation';

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  colorIndex: number;
  emoji: string;
  angle: number;
  omega: number;
  /** Spawn invulnerability preventing instant twin double-crush */
  crushCooldown: number;
  /** Accumulated physical compression strain [0..1+]. Only splits at >= 1.0! */
  strain: number;
  /** Angle (rad) of the pinch axis for real squash-and-stretch rendering */
  squashAngle: number;
  /** True on frames where opposed surfaces actively pinch this ball */
  isPinched: boolean;
  /** Flash timer right after birth */
  birthFlash: number;
  /** Propagated moving-ram pressure vector for stacked-pile real compression */
  ramPush: number;
  ramNx: number;
  ramNy: number;
  /** Propagated fixed-wall/anvil reaction vector */
  anchorPush: number;
  anchorNx: number;
  anchorNy: number;
  /** Total neighbor overlap sum this substep */
  neighborPen: number;
  /** For Ring Doubler: whether ball already escaped inner slot */
  escapedInner: boolean;
  /** Escape flash / split trail */
  team?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'spark' | 'confetti' | 'bubble' | 'smoke' | 'debris';
  angle: number;
  omega: number;
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface RingCrack {
  /** Base point on arena wall perimeter */
  x: number;
  y: number;
  /** Outward angle */
  angle: number;
  /** Branching local polyline points */
  branches: { x: number; y: number }[][];
  severity: number; // 0..1
}

export interface ForceVectorDebug {
  x: number;
  y: number;
  nx: number;
  ny: number;
  mag: number;
  color: string;
}

interface HardContact {
  groupId: string;
  nx: number;
  ny: number;
  pen: number;
  isMoving: boolean;
  approach: number;
  cx: number;
  cy: number;
}

export interface ColorTakeoverState {
  cols: number;
  rows: number;
  grid: Uint8Array;
  colors: string[];
  labels: string[];
  originX: number;
  originY: number;
  size: number;
  winner: number | null;
}

export interface RingDoublerState {
  innerRadius: number;
  gapAngle: number;
  gapHalfWidth: number;
  omega: number;
  ringThickness: number;
  totalEscapes: number;
}

const TEAM_COLORS = ['#ef4444', '#38bdf8', '#f59e0b', '#10b981'];
const TEAM_LABELS = ['KIRMIZI', 'MAVİ', 'KEHRİBAR', 'ZÜMRÜT'];

function nbDrag(count: number, subDt: number): number {
  const base = count < 45 ? 0.9995 : count < 220 ? 0.996 : 0.991;
  return Math.pow(base, subDt * 60);
}

export class PhysicsWorld {
  public config: CrusherConfig;
  public stageW = 540;
  public stageH = 960;
  public cx = 270;
  public cy = 500;
  public arenaRadius = 212;

  public arena!: ArenaBoundary;
  public machineFrame!: MachineFrame;
  public balls: Ball[] = [];
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];
  public fragments: ArenaFragment[] = [];
  public cracks: RingCrack[] = [];
  public debugVectors: ForceVectorDebug[] = [];

  public colorTakeover: ColorTakeoverState | null = null;
  public ringDoubler: RingDoublerState | null = null;

  public elapsed = 0;
  public machineTime = 0;
  public totalCrushes = 0;
  public pinchingNow = 0;
  public packingRatio = 0;
  public wallPressureBar = 0;
  public ringIntegrity = 100;
  public breached = false;
  public breachTime: number | null = null;
  public breachBallCount: number | null = null;
  public estimatedCapacity = 600;
  public lastPinchType = 'HAZIR · SIKIŞMA BEKLENİYOR';

  public cameraShake = 0;
  public hitStopTimer = 0;
  public flashAlpha = 0;
  public breachFlash = 0;
  public rimImpactGlow = new Float32Array(32);

  // Analytics tracking (for Splitworks 6-check!)
  public firstCrushTime: number | null = null;
  public lastCrushTime = 0;
  public maxSilence = 0;
  public luckyEscapes = 0;

  private rng!: SeededRNG;
  private nextBallId = 1;
  private headless = false;

  // Reusable spatial hash buffers for zero-GC 60fps with 2,400+ balls
  private hashHead = new Int32Array(8192);
  private hashNext = new Int32Array(4096);
  private wallContactsBuf: WallContact[] = [];
  private hardContactsBuf: HardContact[] = [];
  private wallEdgePressure = new Float32Array(64);
  private strokeWasHit = false;
  private slowMoAfterBreach = 0;

  constructor(config: CrusherConfig, stageW = 540, stageH = 960, headless = false) {
    this.config = { ...config };
    this.headless = headless;
    this.resizeStage(stageW, stageH, false);
    this.reset(config.seed);
  }

  public resizeStage(w: number, h: number, rebuildOnly = true): void {
    this.stageW = Math.max(320, w);
    this.stageH = Math.max(320, h);
    this.cx = this.stageW * 0.5;
    // Leave clean headroom for viral question overlay in vertical 9:16 mode
    const isTall = this.stageH > this.stageW * 1.3;
    this.cy = isTall ? this.stageH * 0.54 : this.stageH * 0.52;
    const minDim = Math.min(this.stageW * 0.78, this.stageH * (isTall ? 0.44 : 0.72));
    this.arenaRadius = Math.max(120, Math.min(255, minDim * 0.5));
    this.arena = buildArena(this.config.arenaShape, this.cx, this.cy, this.arenaRadius);
    if (rebuildOnly) {
      this.machineFrame = evaluateMachine(
        this.config.machineId,
        this.machineTime,
        this.config.machineSpeed,
        this.cx,
        this.cy,
        this.arenaRadius
      );
      this.updateEstimatedCapacity();
    }
  }

  public updateConfig(next: CrusherConfig): void {
    const shapeChanged = next.arenaShape !== this.config.arenaShape;
    const machineChanged = next.machineId !== this.config.machineId;
    const radiusChanged = Math.abs(next.ballRadius - this.config.ballRadius) > 0.05;
    const paletteChanged = next.palette !== this.config.palette;

    this.config = { ...next };

    if (shapeChanged) {
      this.arena = buildArena(next.arenaShape, this.cx, this.cy, this.arenaRadius);
      this.cracks = [];
    }

    if (paletteChanged && next.machineId !== 'bb-color-takeover') {
      const pal = this.getPaletteColors();
      for (const b of this.balls) {
        b.color = pal[b.colorIndex % pal.length];
      }
    }

    if (radiusChanged && next.machineId !== 'bb-growing-ball' && next.machineId !== 'bb-color-takeover') {
      for (const b of this.balls) {
        b.r = next.ballRadius;
      }
    }

    if (machineChanged) {
      this.reset(next.seed);
      return;
    }

    this.updateEstimatedCapacity();
  }

  public reset(seed?: number): void {
    const useSeed = seed ?? this.config.seed;
    this.config.seed = useSeed;
    this.rng = new SeededRNG(useSeed);

    this.arena = buildArena(this.config.arenaShape, this.cx, this.cy, this.arenaRadius);
    this.elapsed = 0;
    this.machineTime = 0;
    this.totalCrushes = 0;
    this.pinchingNow = 0;
    this.packingRatio = 0;
    this.wallPressureBar = 0;
    this.ringIntegrity = 100;
    this.breached = false;
    this.breachTime = null;
    this.breachBallCount = null;
    this.lastPinchType = 'HAZIR · SIKIŞMA BEKLENİYOR';
    this.cameraShake = 0;
    this.hitStopTimer = 0;
    this.flashAlpha = 0;
    this.breachFlash = 0;
    this.slowMoAfterBreach = 0;
    this.firstCrushTime = null;
    this.lastCrushTime = 0;
    this.maxSilence = 0;
    this.luckyEscapes = 0;

    this.balls = [];
    this.particles = [];
    this.shockwaves = [];
    this.fragments = [];
    this.cracks = [];
    this.debugVectors = [];
    this.wallEdgePressure.fill(0);
    this.rimImpactGlow.fill(0);
    this.colorTakeover = null;
    this.ringDoubler = null;
    this.nextBallId = 1;

    this.machineFrame = evaluateMachine(
      this.config.machineId,
      0,
      this.config.machineSpeed,
      this.cx,
      this.cy,
      this.arenaRadius
    );

    if (this.config.machineId === 'bb-color-takeover') {
      this.initColorTakeover();
    } else if (this.config.machineId === 'bb-ring-doubler') {
      this.initRingDoubler();
    } else if (this.config.machineId === 'bb-growing-ball') {
      this.initGrowingBall();
    } else {
      this.spawnInitialCrusherBalls();
    }

    this.updateEstimatedCapacity();
  }

  /** Manual spawn of extra balls into safe open area (never inside solid steel) */
  public addBalls(count: number): void {
    if (this.breached || this.config.machineId === 'bb-color-takeover') return;
    const pal = this.getPaletteColors();
    const r = this.config.ballRadius;
    for (let i = 0; i < count; i++) {
      if (this.balls.length >= this.config.maxBallCap) break;
      const pos = this.findSafeSpawnPos(r);
      const ci = Math.floor(this.rng.next() * pal.length);
      this.balls.push(this.createBall(pos.x, pos.y, this.rng.range(-180, 180), this.rng.range(-220, 60), r, ci, pal[ci], 0.35));
    }
  }

  /** Allows user to safely trigger demonstration breach if they explicitly click test-breach */
  public forceBreach(): void {
    if (!this.breached) {
      this.ringIntegrity = 0;
      this.triggerBreach();
    }
  }

  private getPaletteColors(): string[] {
    return (PALETTES.find((p) => p.id === this.config.palette) ?? PALETTES[0]).colors;
  }

  private createBall(
    x: number,
    y: number,
    vx: number,
    vy: number,
    r: number,
    colorIndex: number,
    color: string,
    cooldown: number,
    team?: number
  ): Ball {
    return {
      id: this.nextBallId++,
      x,
      y,
      vx,
      vy,
      r,
      color,
      colorIndex,
      emoji: EMOJI_POOL[colorIndex % EMOJI_POOL.length],
      angle: this.rng.range(0, Math.PI * 2),
      omega: this.rng.range(-6, 6),
      crushCooldown: cooldown,
      strain: 0,
      squashAngle: 0,
      isPinched: false,
      birthFlash: 1,
      ramPush: 0,
      ramNx: 0,
      ramNy: 0,
      anchorPush: 0,
      anchorNx: 0,
      anchorNy: 0,
      neighborPen: 0,
      escapedInner: false,
      team,
    };
  }

  private findSafeSpawnPos(r: number): { x: number; y: number } {
    for (let attempt = 0; attempt < 40; attempt++) {
      const ang = this.rng.range(0, Math.PI * 2);
      const dist = this.rng.range(0, this.arenaRadius * 0.56);
      const x = this.cx + Math.cos(ang) * dist;
      const y = this.cy + Math.sin(ang) * dist - (attempt < 15 ? this.arenaRadius * 0.14 : 0);
      if (this.isPointClearOfMachine(x, y, r + 4)) {
        return { x, y };
      }
    }
    return { x: this.cx + this.rng.range(-18, 18), y: this.cy - this.arenaRadius * 0.12 };
  }

  private isPointClearOfMachine(x: number, y: number, r: number): boolean {
    for (const part of this.machineFrame.colliders) {
      const hit = this.testCollider(part, x, y, r);
      if (hit && hit.pen > 0) return false;
    }
    getArenaWallContacts(this.arena, x, y, r, this.wallContactsBuf);
    return this.wallContactsBuf.length === 0;
  }

  private spawnInitialCrusherBalls(): void {
    const pal = this.getPaletteColors();
    const r = this.config.ballRadius;
    const count = Math.max(1, this.config.startBalls);
    const id = this.config.machineId;

    for (let i = 0; i < count; i++) {
      let x = this.cx;
      let y = this.cy;
      let vx = this.rng.range(-140, 140);
      let vy = this.rng.range(-80, 90);

      // Position initial ball strategically near the active jaw path so first REAL pinch happens swiftly (~0.5-1.2s)
      if (id === 'sw-hydraulic-press' || id === 'nx-big-press' || id === 'sw-guillotine' || id === 'sw-stamp-mill') {
        x = this.cx + (i === 0 ? this.rng.range(-24, 24) : this.rng.range(-this.arenaRadius * 0.35, this.arenaRadius * 0.35));
        y = this.cy + this.arenaRadius * 0.25 + this.rng.range(-20, 20);
        vx = this.rng.range(-110, 110);
        vy = 90;
      } else if (id === 'nx-c-press' || id === 'bb-wall-press' || id === 'nx-chevrons') {
        x = this.cx + this.rng.range(-28, 28);
        y = this.cy + this.rng.range(-45, 45);
        vx = this.rng.range(-70, 70);
        vy = this.rng.range(-120, 120);
      } else if (id === 'sw-scissors') {
        x = this.cx + this.arenaRadius * 0.22 + this.rng.range(-20, 20);
        y = this.cy + this.rng.range(-18, 18);
        vx = this.rng.range(-60, 60);
        vy = this.rng.range(-60, 60);
      } else if (id === 'sw-gear-crusher') {
        x = this.cx + this.rng.range(-20, 20);
        y = this.cy - this.arenaRadius * 0.42;
        vx = this.rng.range(-45, 45);
        vy = 120;
      } else if (id === 'sw-trip-hammer') {
        x = this.cx + this.arenaRadius * 0.32 + this.rng.range(-18, 18);
        y = this.cy + this.arenaRadius * 0.30;
        vx = this.rng.range(-25, 25);
        vy = 120;
      } else if (id === 'sw-v-twin') {
        const side = i % 2 === 0 ? -1 : 1;
        x = this.cx + side * this.arenaRadius * 0.42;
        y = this.cy - this.arenaRadius * 0.18;
        vx = side * 30;
        vy = -60;
      } else if (id === 'nx-pipe-fork') {
        x = this.cx + this.arenaRadius * 0.12;
        y = this.cy + (i % 2 === 0 ? -this.arenaRadius * 0.12 : this.arenaRadius * 0.12);
        vx = this.rng.range(-60, 60);
        vy = this.rng.range(-60, 60);
      } else {
        const safe = this.findSafeSpawnPos(r);
        x = safe.x;
        y = safe.y;
      }

      if (!this.isPointClearOfMachine(x, y, r + 2)) {
        const safe = this.findSafeSpawnPos(r);
        x = safe.x;
        y = safe.y;
      }

      const ci = i % pal.length;
      this.balls.push(this.createBall(x, y, vx, vy, r, ci, pal[ci], 0.12));
    }
  }

  private initColorTakeover(): void {
    const cols = 24;
    const rows = 24;
    const grid = new Uint8Array(cols * rows);
    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        const team = (ry >= rows / 2 ? 2 : 0) + (rx >= cols / 2 ? 1 : 0);
        grid[ry * cols + rx] = team;
      }
    }
    const size = this.arenaRadius * 1.78;
    const originX = this.cx - size * 0.5;
    const originY = this.cy - size * 0.5;
    this.colorTakeover = {
      cols,
      rows,
      grid,
      colors: TEAM_COLORS,
      labels: TEAM_LABELS,
      originX,
      originY,
      size,
      winner: null,
    };

    const spd = 340 * this.config.machineSpeed;
    const q = size * 0.25;
    const starts = [
      [originX + q, originY + q, 0],
      [originX + size - q, originY + q, 1],
      [originX + q, originY + size - q, 2],
      [originX + size - q, originY + size - q, 3],
    ];
    const r = Math.max(9, Math.min(18, this.config.ballRadius * 1.35));
    for (const [sx, sy, team] of starts) {
      const a = this.rng.range(0.35, Math.PI * 2 - 0.35);
      this.balls.push(
        this.createBall(sx, sy, Math.cos(a) * spd, Math.sin(a) * spd, r, team, TEAM_COLORS[team], 0, team)
      );
    }
  }

  private initRingDoubler(): void {
    this.ringDoubler = {
      innerRadius: this.arenaRadius * 0.44,
      gapAngle: -Math.PI * 0.25,
      gapHalfWidth: 0.42, // ~48 deg escape slot
      omega: 1.85,
      ringThickness: 12,
      totalEscapes: 0,
    };
    const pal = this.getPaletteColors();
    const r = this.config.ballRadius;
    const count = Math.max(1, Math.min(4, this.config.startBalls));
    for (let i = 0; i < count; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      this.balls.push(
        this.createBall(
          this.cx + Math.cos(a) * 18,
          this.cy + Math.sin(a) * 18,
          this.rng.range(-210, 210),
          this.rng.range(-260, -80),
          r,
          i % pal.length,
          pal[i % pal.length],
          0.2
        )
      );
    }
  }

  private initGrowingBall(): void {
    const pal = this.getPaletteColors();
    const r = Math.max(12, this.config.ballRadius * 1.5);
    this.balls.push(
      this.createBall(
        this.cx + this.rng.range(-40, 40),
        this.cy - this.arenaRadius * 0.28,
        this.rng.range(180, 260) * (this.rng.next() > 0.5 ? 1 : -1),
        this.rng.range(-140, 80),
        r,
        0,
        pal[0],
        0
      )
    );
  }

  private updateEstimatedCapacity(): void {
    const ballArea = Math.PI * this.config.ballRadius * this.config.ballRadius;
    const freeArea = Math.max(this.arena.area * 0.35, this.arena.area - (this.machineFrame?.occupiedArea ?? 0));
    const rawCap = Math.floor((freeArea * this.config.burstFillThreshold) / Math.max(12, ballArea));
    this.estimatedCapacity = Math.min(this.config.maxBallCap, Math.max(24, rawCap));
  }

  /** Advance physics simulation by dt seconds (clamped for stability) */
  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 1 / 30);

    // Hit-stop dramatic micro-freeze right at catastrophic ring fracture
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.cameraShake = Math.max(this.cameraShake, 16);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.5);
      return;
    }

    const timeScale = this.slowMoAfterBreach > 0 ? 0.42 : 1;
    if (this.slowMoAfterBreach > 0) {
      this.slowMoAfterBreach = Math.max(0, this.slowMoAfterBreach - dt);
    }
    const simDt = dt * timeScale;

    if (!this.breached) {
      this.elapsed += simDt;
      this.machineTime += simDt;
    } else {
      // Gently decelerate heavy industrial machine after chamber breach
      this.machineTime += simDt * 0.25;
    }

    this.cameraShake *= Math.pow(0.015, dt);
    if (this.cameraShake < 0.1) this.cameraShake = 0;
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.8);
    this.breachFlash = Math.max(0, this.breachFlash - dt * 1.4);

    for (let i = 0; i < this.rimImpactGlow.length; i++) {
      this.rimImpactGlow[i] *= Math.pow(0.08, dt);
    }

    // Dispatch special BimBall modes
    if (this.config.machineId === 'bb-color-takeover') {
      this.stepColorTakeover(simDt);
      this.stepParticles(simDt);
      return;
    }
    if (this.config.machineId === 'bb-ring-doubler') {
      this.stepRingDoubler(simDt);
      this.stepParticles(simDt);
      this.stepFragments(simDt);
      return;
    }
    if (this.config.machineId === 'bb-growing-ball') {
      this.stepGrowingBall(simDt);
      this.stepParticles(simDt);
      this.stepFragments(simDt);
      return;
    }

    // Standard high-precision pinch-compression crusher loop
    const substeps = this.balls.length > 950 ? 3 : this.balls.length > 450 ? 4 : 5;
    const subDt = simDt / substeps;
    let totalWallPenFrame = 0;
    let totalWallImpulseFrame = 0;
    let activePinchesFrame = 0;
    const pendingSplits: {
      parent: Ball;
      axisNx: number;
      axisNy: number;
      typeLabel: string;
    }[] = [];

    if (this.config.showForceVectors && !this.headless) {
      this.debugVectors.length = 0;
    }

    const baseMachineT = this.machineTime - simDt;

    for (let s = 0; s < substeps; s++) {
      const mt = baseMachineT + ((s + 1) / substeps) * simDt;
      this.machineFrame = evaluateMachine(
        this.config.machineId,
        mt,
        this.config.machineSpeed,
        this.cx,
        this.cy,
        this.arenaRadius
      );

      if (this.machineFrame.strokeHit && !this.strokeWasHit && !this.breached) {
        this.strokeWasHit = true;
        if (!this.headless && this.config.machineAudio) {
          soundEngine.playMachineThud(0.45 + this.packingRatio * 0.5);
        }
        this.cameraShake = Math.max(this.cameraShake, 1.4 + this.packingRatio * 2.8);
      } else if (!this.machineFrame.strokeHit) {
        this.strokeWasHit = false;
      }

      const grav = this.config.gravity;
      // Nearly lossless air resistance when sparse so balls never fall asleep; gentle damping when densely packed
      const drag = nbDrag(this.balls.length, subDt);
      const balls = this.balls;
      const nb = balls.length;

      // 1. Integrate velocities & positions
      for (let i = 0; i < nb; i++) {
        const b = balls[i];
        b.vy += grav * subDt;
        b.vx *= drag;
        b.vy *= drag;

        // Clamp absurd speeds so balls never tunnel past steel plates
        const maxSpd = this.breached ? 1600 : 880;
        const spdSq = b.vx * b.vx + b.vy * b.vy;
        if (spdSq > maxSpd * maxSpd) {
          const scale = maxSpd / Math.sqrt(spdSq);
          b.vx *= scale;
          b.vy *= scale;
        }

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.omega * subDt;

        if (b.crushCooldown > 0) b.crushCooldown -= subDt;
        if (b.birthFlash > 0) b.birthFlash = Math.max(0, b.birthFlash - subDt * 4.5);

        // Decay pile pressure accumulators before substep
        b.ramPush *= 0.45;
        b.anchorPush *= 0.45;
        b.neighborPen = 0;
        if (s === 0) b.isPinched = false;
      }

      // 2. Ball-to-ball rigid collisions via Spatial Hash Grid (O(N))
      this.solveBallCollisions(subDt);

      // 3. Machine collider + Arena wall contacts & STRICT OPPOSED-NORMAL PINCH CHECK
      const sparseBoost = nb < 45 ? 1.0 : nb < 180 ? 0.88 : 0.72;
      const rest = Math.min(0.96, this.config.restitution * (nb < 45 ? 1.18 : 1.0));
      const dotLimit = -(0.28 + 0.30 * this.config.pinchStrictness); // ~ -0.535 at 0.85 strictness (~122°+ opposed/shear pinch)
      const minCombinedSqueeze = 0.09 + 0.12 * this.config.pinchStrictness; // fraction of ball radius
      const colliders = this.machineFrame.colliders;
      const nc = colliders.length;
      const speedActive = this.config.machineSpeed > 0.01;
      const skin = 1.6; // touch skin for catching flush opposing surface in simultaneous pass

      for (let i = 0; i < nb; i++) {
        const b = balls[i];
        const hc = this.hardContactsBuf;
        hc.length = 0;
        let activeMovingSurfaceSpeed = 0;

        // Phase 3a: Simultaneous test against all machine solid bodies & push resolution
        for (let c = 0; c < nc; c++) {
          const part = colliders[c];
          const hit = this.testCollider(part, b.x, b.y, b.r + skin);
          if (hit) {
            const realPen = hit.pen - skin;
            const relVx = b.vx - hit.svx;
            const relVy = b.vy - hit.svy;
            const vn = relVx * hit.nx + relVy * hit.ny;
            const approach = -vn;
            const surfSpd = Math.hypot(hit.svx, hit.svy);
            const partMovingNow = speedActive && part.isMoving && surfSpd > 8;

            hc.push({
              groupId: part.groupId,
              nx: hit.nx,
              ny: hit.ny,
              pen: Math.max(0, realPen),
              isMoving: partMovingNow,
              approach: Math.max(0, approach),
              cx: hit.cx,
              cy: hit.cy,
            });
            if (partMovingNow && surfSpd > activeMovingSurfaceSpeed) {
              activeMovingSurfaceSpeed = surfSpd;
            }

            if (realPen > 0) {
              const push = Math.min(realPen, b.r * 1.35);
              b.x += hit.nx * push;
              b.y += hit.ny * push;

              if (vn < 0) {
                const bounce = b.strain > 0.18 ? rest * 0.18 : rest * (nb < 45 ? 0.96 : 0.78);
                const j = -(1 + bounce) * vn;
                b.vx += hit.nx * j;
                b.vy += hit.ny * j;
                const tx = -hit.ny;
                const ty = hit.nx;
                const vt = relVx * tx + relVy * ty;
                b.vx -= tx * vt * 0.04;
                b.vy -= ty * vt * 0.04;
                b.omega = (vt / Math.max(4, b.r)) * 0.35;
              }

              if (partMovingNow && (realPen > 0.18 || approach > 16)) {
                b.ramPush = 1;
                b.ramNx = hit.nx;
                b.ramNy = hit.ny;
              } else if (!part.isMoving && realPen > 0.15) {
                b.anchorPush = 1;
                b.anchorNx = hit.nx;
                b.anchorNy = hit.ny;
              }
            }
          }
        }

        // Phase 3b: Arena boundary wall contact (checked with skin too so flush wall-ram pinches never get missed!)
        if (!this.breached) {
          getArenaWallContacts(this.arena, b.x, b.y, b.r + skin, this.wallContactsBuf);
          for (let w = 0; w < this.wallContactsBuf.length; w++) {
            const wc = this.wallContactsBuf[w];
            const realPen = wc.penetration - skin;
            const vn = b.vx * wc.nx + b.vy * wc.ny;

            hc.push({
              groupId: 'wall',
              nx: wc.nx,
              ny: wc.ny,
              pen: Math.max(0, realPen),
              isMoving: false,
              approach: Math.max(0, -vn),
              cx: wc.contactX,
              cy: wc.contactY,
            });

            if (realPen > 0) {
              b.x += wc.nx * realPen;
              b.y += wc.ny * realPen;

              if (vn < 0) {
                // Keep sparse chambers bouncy & energetic so balls keep recirculating into jaws!
                const wallBounce = nb < 45 ? Math.max(0.92, rest) : rest * sparseBoost;
                const j = -(1 + wallBounce) * vn;
                b.vx += wc.nx * j;
                b.vy += wc.ny * j;

                // Subtle floor energy retention only when very few balls and nearly stalled
                if (nb < 30 && speedActive && wc.ny < -0.55) {
                  const spdNow = Math.hypot(b.vx, b.vy);
                  if (spdNow < 260) {
                    const kick = 310 + (b.id % 5) * 28;
                    b.vy = Math.min(b.vy, -kick);
                    b.vx += (b.x < this.cx ? 1 : -1) * 65;
                  }
                }

                totalWallImpulseFrame += Math.abs(vn);
                const rimIdx = wc.edgeIndex % 32;
                this.rimImpactGlow[rimIdx] = Math.min(1, this.rimImpactGlow[rimIdx] + Math.min(0.35, Math.abs(vn) / 650));
              }

              totalWallPenFrame += realPen;
              this.wallEdgePressure[wc.edgeIndex % 64] += realPen;

              if (realPen > 0.14) {
                b.anchorPush = 1;
                b.anchorNx = wc.nx;
                b.anchorNy = wc.ny;
              }
            }
          }

          // Phase 3c: Exact post-push sandwich check!
          // If a single body pushed this ball right into an opposing pin/hook/blade/wall already visited
          // earlier in the loop, register that second simultaneous contact so shear pinches are NEVER missed!
          if (hc.length === 1 && hc[0].pen > 0.08 && speedActive) {
            const firstGroup = hc[0].groupId;
            for (let c = 0; c < nc; c++) {
              const part = colliders[c];
              if (part.groupId === firstGroup) continue;
              const hit = this.testCollider(part, b.x, b.y, b.r + skin);
              if (hit && hit.pen > 0.25) {
                const realPen = Math.max(0, hit.pen - skin);
                const surfSpd = Math.hypot(hit.svx, hit.svy);
                const partMovingNow = part.isMoving && surfSpd > 8;
                hc.push({
                  groupId: part.groupId,
                  nx: hit.nx,
                  ny: hit.ny,
                  pen: realPen + 0.35, // accounts for displacement already resolved from first body
                  isMoving: partMovingNow,
                  approach: Math.max(0, -(b.vx - hit.svx) * hit.nx - (b.vy - hit.svy) * hit.ny) + (partMovingNow ? surfSpd * 0.4 : 0),
                  cx: hit.cx,
                  cy: hit.cy,
                });
                if (realPen > 0) {
                  b.x += hit.nx * Math.min(realPen, b.r * 0.6);
                  b.y += hit.ny * Math.min(realPen, b.r * 0.6);
                }
              }
            }
          }
        }

        // =====================================================================
        // STRICT REAL PINCH-COMPRESSION EVALUATION (Zero premature pops!)
        // =====================================================================
        if (!this.breached && speedActive) {
          let pinchedThisSubstep = false;
          let maxSqueezeScore = 0;
          let pinchNx = 0;
          let pinchNy = 1;
          let pinchLabel = '';

          // CASE A: Direct hard-surface vs hard-surface opposed pinch
          // Requires: 2 DISTINCT rigid bodies, at least ONE actively moving, opposing normals (dot < dotLimit),
          // AND genuine overlap squeezing the ball!
          for (let a = 0; a < hc.length; a++) {
            const ca = hc[a];
            for (let k = a + 1; k < hc.length; k++) {
              const cb = hc[k];
              if (ca.groupId === cb.groupId) continue;
              if (!ca.isMoving && !cb.isMoving) continue;

              const dot = ca.nx * cb.nx + ca.ny * cb.ny;
              if (dot < dotLimit) {
                const combinedPen = ca.pen + cb.pen;
                const combinedApproach = ca.approach + cb.approach;
                const penThreshold = b.r * minCombinedSqueeze;
                const hasRealContact = combinedPen > penThreshold || (combinedPen > 0.45 && combinedApproach > 65);
                if (hasRealContact) {
                  const score =
                    (combinedPen / Math.max(1, b.r)) * 22.0 +
                    (combinedApproach / 170) * 8.5 +
                    Math.abs(dot) * 4.2 +
                    (activeMovingSurfaceSpeed / 260) * 3.0;
                  if (score > maxSqueezeScore) {
                    maxSqueezeScore = score;
                    pinchNx = ca.nx;
                    pinchNy = ca.ny;
                    pinchedThisSubstep = true;
                    pinchLabel =
                      cb.groupId === 'wall' || ca.groupId === 'wall'
                        ? 'KOÇ ↔ HALKA DUVARI SIKIŞMASI'
                        : ca.isMoving && cb.isMoving
                          ? 'ÇİFT ÇENE KARŞILIKLI EZME'
                          : 'KOÇ ↔ SABİT ÖRS SIKIŞMASI';
                  }
                }
              }
            }
          }

          // CASE B: Transmitted dense-pile compression (stack of balls squeezed between active ram & anvil/wall)
          // Strictly requires BOTH an active moving-ram push AND an opposing fixed wall/anvil reaction
          // PLUS significant real neighbor overlap deformation!
          if (
            !pinchedThisSubstep &&
            nb >= 8 &&
            b.ramPush > 0.25 &&
            b.anchorPush > 0.25 &&
            b.neighborPen > b.r * (0.24 + 0.14 * this.config.pinchStrictness)
          ) {
            const dotPile = b.ramNx * b.anchorNx + b.ramNy * b.anchorNy;
            if (dotPile < dotLimit + 0.12) {
              const score =
                (b.neighborPen / Math.max(1, b.r)) * 13.5 * Math.min(b.ramPush, b.anchorPush);
              if (score > 1.6) {
                maxSqueezeScore = score;
                pinchNx = b.ramNx;
                pinchNy = b.ramNy;
                pinchedThisSubstep = true;
                pinchLabel = 'YOĞUN YIĞIN ZİNCİR BASINCI';
              }
            }
          }

          if (pinchedThisSubstep) {
            b.isPinched = true;
            b.squashAngle = Math.atan2(pinchNy, pinchNx);
            // Dampen ball slippage slightly when genuinely trapped between closing steel jaws
            b.vx *= 0.88;
            b.vy *= 0.88;
            if (b.crushCooldown <= 0) {
              // Fast-shear blades/hooks trap a ball for only ~15-35ms; scale strain proportionally
              // while strictly keeping two-surface opposed-normal compression mandatory!
              b.strain += Math.min(95, maxSqueezeScore * 4.4) * subDt;
            } else {
              b.strain = Math.min(0.45, b.strain + 4 * subDt);
            }

            if (this.config.showForceVectors && !this.headless && s === substeps - 1 && this.debugVectors.length < 180) {
              this.debugVectors.push({
                x: b.x,
                y: b.y,
                nx: pinchNx,
                ny: pinchNy,
                mag: Math.min(28, 10 + b.strain * 18),
                color: b.strain > 0.65 ? '#ef4444' : '#f59e0b',
              });
            }

            if (b.strain >= 1.0 && b.crushCooldown <= 0) {
              b.crushCooldown = 99;
              pendingSplits.push({
                parent: b,
                axisNx: pinchNx,
                axisNy: pinchNy,
                typeLabel: pinchLabel,
              });
            }
          } else {
            if (b.strain > 0.42 && b.crushCooldown <= 0) {
              this.luckyEscapes++;
            }
            // Elastic recovery over ~0.25s so visibly flattened balls show real squash deformation
            b.strain = Math.max(0, b.strain - subDt * 4.2);
          }
        } else {
          b.strain = Math.max(0, b.strain - subDt * 8);
        }
      }
    }

    // 4. Execute validated crush splits perpendicular to pinch axis!
    if (pendingSplits.length > 0 && !this.breached) {
      const pal = this.getPaletteColors();
      const splitN = Math.max(2, Math.min(4, this.config.splitFactor));
      const maxCap = this.config.maxBallCap;
      // Avoid explosive single-frame spike stalling slow devices while staying punchy
      const processLimit = this.balls.length > 1200 ? 18 : 36;
      const countToProcess = Math.min(pendingSplits.length, processLimit);

      for (let i = 0; i < countToProcess; i++) {
        const sp = pendingSplits[i];
        const p = sp.parent;

        // Tangent perpendicular to the closing steel jaws -> safe sideways ejection!
        const tx = -sp.axisNy;
        const ty = sp.axisNx;

        if (this.firstCrushTime === null) {
          this.firstCrushTime = this.elapsed;
        }
        const silence = this.elapsed - this.lastCrushTime;
        if (silence > this.maxSilence) this.maxSilence = silence;
        this.lastCrushTime = this.elapsed;

        this.totalCrushes++;
        this.lastPinchType = sp.typeLabel;

        // Parent becomes first surviving ejected twin
        const ejectSpeed = 165 + this.rng.range(0, 120);
        const offset = Math.min(p.r * 0.72, 6);
        p.x += tx * offset;
        p.y += ty * offset;
        p.vx = tx * ejectSpeed + this.rng.range(-45, 45);
        p.vy = ty * ejectSpeed - 35 + this.rng.range(-45, 45);
        p.strain = 0;
        p.isPinched = false;
        p.birthFlash = 1;
        p.crushCooldown = this.config.crushCooldown;

        // Spawn (splitN - 1) twin copies on opposite/fan tangent vectors
        const copiesToAdd = splitN - 1;
        for (let k = 0; k < copiesToAdd; k++) {
          if (this.balls.length >= maxCap) break;
          const dirSign = k % 2 === 0 ? -1 : 1;
          const spreadAngle = (Math.floor(k / 2) * 0.35 + this.rng.range(-0.18, 0.18)) * dirSign;
          const cs = Math.cos(spreadAngle);
          const sn = Math.sin(spreadAngle);
          const ex = (tx * cs - ty * sn) * dirSign;
          const ey = (tx * sn + ty * cs) * dirSign;
          const ci = (p.colorIndex + k + 1 + (this.totalCrushes % 2)) % pal.length;
          const child = this.createBall(
            p.x + ex * offset * 1.4,
            p.y + ey * offset * 1.4,
            ex * (ejectSpeed * this.rng.range(0.88, 1.25)),
            ey * (ejectSpeed * this.rng.range(0.88, 1.25)) - 30,
            this.config.ballRadius,
            ci,
            pal[ci],
            this.config.crushCooldown * this.rng.range(0.95, 1.2)
          );
          this.balls.push(child);
        }

        if (!this.headless) {
          this.spawnCrushFX(p.x, p.y, p.color, tx, ty);
          soundEngine.playCrush(this.config.soundPreset, this.packingRatio);
          this.cameraShake = Math.max(this.cameraShake, Math.min(4.2, 0.9 + this.packingRatio * 2.5));
        }
      }

      // Reset cooldown on any skipped queued balls so they remain fair next frame
      for (let i = countToProcess; i < pendingSplits.length; i++) {
        pendingSplits[i].parent.crushCooldown = 0.08;
        pendingSplits[i].parent.strain = 0.72;
      }
    }

    // Count actively pinched balls for live telemetry badge
    for (let i = 0; i < this.balls.length; i++) {
      if (this.balls[i].isPinched || this.balls[i].strain > 0.12) activePinchesFrame++;
    }
    this.pinchingNow = activePinchesFrame;

    // 5. Compute REAL Packing Fill Ratio & Hoop Wall Pressure -> Ring Structural Integrity!
    if (!this.breached) {
      let totalBallArea = 0;
      for (let i = 0; i < this.balls.length; i++) {
        const rr = this.balls[i].r;
        totalBallArea += Math.PI * rr * rr;
      }
      const freeArea = Math.max(this.arena.area * 0.34, this.arena.area - this.machineFrame.occupiedArea);
      this.packingRatio = Math.min(1.18, totalBallArea / freeArea);
      this.updateEstimatedCapacity();

      // Convert physical wall overlap + radial impact impulse into realistic Bar pressure (0..450 Bar)
      const normPen = totalWallPenFrame / Math.max(1, substeps * this.arenaRadius * 0.24);
      const normImp = totalWallImpulseFrame / Math.max(1, substeps * 9000);
      const densityFactor = Math.max(0, (this.packingRatio - 0.18) * 1.45);
      const instantBar = Math.min(
        520,
        (normPen * 165 + normImp * 70) * (0.35 + densityFactor) + Math.pow(Math.max(0, this.packingRatio - 0.5), 2) * 580
      );
      this.wallPressureBar += (instantBar - this.wallPressureBar) * Math.min(1, simDt * 5.2);

      // ANTI-PREMATURE-BURST RULE:
      // Platform CANNOT take structural damage until chamber is genuinely filled with balls!
      const thresh = this.config.burstFillThreshold;
      const crackStartFill = thresh * 0.76;
      const capReached = this.balls.length >= this.config.maxBallCap * 0.96;

      if (this.packingRatio >= crackStartFill || capReached) {
        const fillExcess = Math.max(0, (this.packingRatio - crackStartFill) / Math.max(0.08, thresh - crackStartFill));
        const pressureReady = this.wallPressureBar > 95 || this.packingRatio >= thresh * 0.96 || capReached;

        if (pressureReady) {
          let damageRate = 0;
          if (this.packingRatio >= thresh || capReached) {
            // Over-packed! Rapid violent hoop failure!
            const over = Math.max(0.25, this.packingRatio - thresh + (capReached ? 0.32 : 0));
            damageRate = (26 + over * 135 + Math.max(0, this.wallPressureBar - 200) * 0.18) / this.config.ringStrength;
          } else {
            // Warning / pre-fracture stress accumulation (gradual)
            damageRate = (Math.pow(fillExcess, 2.2) * 10.5) / this.config.ringStrength;
          }
          this.ringIntegrity = Math.max(0, this.ringIntegrity - damageRate * simDt);

          // Spawn procedural steel cracks at peak-pressure perimeter spots!
          const desiredCracks = Math.floor(((100 - this.ringIntegrity) / 100) * 14);
          while (this.cracks.length < desiredCracks) {
            this.spawnRingCrack();
          }

          // Stress vibration & metallic creak sparks
          if (this.ringIntegrity < 75 && !this.headless) {
            const stress01 = (75 - this.ringIntegrity) / 75;
            this.cameraShake = Math.max(this.cameraShake, stress01 * 5.2);
            soundEngine.playStressCreak(stress01);
            if (Math.random() < stress01 * 0.45 && this.cracks.length > 0) {
              const ck = this.cracks[Math.floor(Math.random() * this.cracks.length)];
              this.particles.push({
                x: ck.x,
                y: ck.y,
                vx: Math.cos(ck.angle) * (120 + Math.random() * 200) + (Math.random() - 0.5) * 90,
                vy: Math.sin(ck.angle) * (120 + Math.random() * 200) + (Math.random() - 0.5) * 90,
                size: 2.2,
                color: Math.random() > 0.35 ? '#fbbf24' : '#ffffff',
                life: 0.25 + Math.random() * 0.2,
                maxLife: 0.45,
                kind: 'spark',
                angle: 0,
                omega: 0,
              });
            }
          }

          if (this.ringIntegrity <= 0) {
            this.triggerBreach();
          }
        }
      } else {
        // Not packed yet -> ring integrity stays firmly at 100%!
        this.ringIntegrity = Math.min(100, this.ringIntegrity + simDt * 18);
      }

      // Decay per-edge pressure map
      for (let i = 0; i < this.wallEdgePressure.length; i++) {
        this.wallEdgePressure[i] *= 0.85;
      }

      // Track current silence window
      if (this.firstCrushTime !== null) {
        const curSilence = this.elapsed - this.lastCrushTime;
        if (curSilence > this.maxSilence) this.maxSilence = curSilence;
      }
    } else {
      // Remove far off-screen balls long after breach to keep frame rate crisp
      const pad = 280;
      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls[i];
        if (b.y > this.stageH + pad || b.x < -pad || b.x > this.stageW + pad || b.y < -pad * 1.5) {
          this.balls.splice(i, 1);
        }
      }
    }

    if (!this.headless) {
      this.stepParticles(simDt);
      this.stepFragments(simDt);
    }
  }

  /** Fast Spatial-Hash Grid ball-ball elastic/inelastic solver + chain compression transfer */
  private solveBallCollisions(_subDt: number): void {
    const balls = this.balls;
    const n = balls.length;
    if (n < 2) return;

    if (this.hashNext.length < n) {
      this.hashNext = new Int32Array(Math.max(n * 2, 4096));
    }
    const tableSize = this.hashHead.length;
    const mask = tableSize - 1;
    this.hashHead.fill(-1);

    const cellSize = Math.max(10, this.config.ballRadius * 2.15);
    const invCell = 1 / cellSize;

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      const gx = Math.floor(b.x * invCell);
      const gy = Math.floor(b.y * invCell);
      const h = ((gx * 73856093) ^ (gy * 19349663)) & mask;
      this.hashNext[i] = this.hashHead[h];
      this.hashHead[h] = i;
    }

    const rest = Math.min(0.85, this.config.restitution * (n > 350 ? 0.45 : 0.78));
    const sepStrength = n > 600 ? 0.56 : 0.68;

    for (let i = 0; i < n; i++) {
      const a = balls[i];
      const gx = Math.floor(a.x * invCell);
      const gy = Math.floor(a.y * invCell);

      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const h = (((gx + ox) * 73856093) ^ ((gy + oy) * 19349663)) & mask;
          let j = this.hashHead[h];
          while (j !== -1) {
            if (j > i) {
              const b = balls[j];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const minD = a.r + b.r;
              const dSq = dx * dx + dy * dy;
              if (dSq < minD * minD) {
                let d: number;
                let nx: number;
                let ny: number;
                if (dSq > 1e-6) {
                  d = Math.sqrt(dSq);
                  nx = dx / d;
                  ny = dy / d;
                } else {
                  d = 0;
                  const ang = ((i * 1.618 + j) % 6.283);
                  nx = Math.cos(ang);
                  ny = Math.sin(ang);
                }
                const overlap = minD - d;
                const corr = overlap * 0.5 * sepStrength;
                a.x -= nx * corr;
                a.y -= ny * corr;
                b.x += nx * corr;
                b.y += ny * corr;

                a.neighborPen += overlap;
                b.neighborPen += overlap;

                // Velocity impulse
                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const vn = rvx * nx + rvy * ny;
                if (vn < 0) {
                  const imp = -(1 + rest) * vn * 0.5;
                  a.vx -= nx * imp;
                  a.vy -= ny * imp;
                  b.vx += nx * imp;
                  b.vy += ny * imp;
                }

                // Propagate moving-ram compression chain forward & fixed-anchor reaction backward
                if (overlap > 0.25) {
                  if (a.ramPush > 0.3 && a.ramNx * nx + a.ramNy * ny > 0.35) {
                    const p = a.ramPush * 0.86;
                    if (p > b.ramPush) {
                      b.ramPush = p;
                      b.ramNx = nx;
                      b.ramNy = ny;
                    }
                  } else if (b.ramPush > 0.3 && -(b.ramNx * nx + b.ramNy * ny) > 0.35) {
                    const p = b.ramPush * 0.86;
                    if (p > a.ramPush) {
                      a.ramPush = p;
                      a.ramNx = -nx;
                      a.ramNy = -ny;
                    }
                  }

                  if (a.anchorPush > 0.3 && a.anchorNx * nx + a.anchorNy * ny > 0.35) {
                    const p = a.anchorPush * 0.86;
                    if (p > b.anchorPush) {
                      b.anchorPush = p;
                      b.anchorNx = nx;
                      b.anchorNy = ny;
                    }
                  } else if (b.anchorPush > 0.3 && -(b.anchorNx * nx + b.anchorNy * ny) > 0.35) {
                    const p = b.anchorPush * 0.86;
                    if (p > a.anchorPush) {
                      a.anchorPush = p;
                      a.anchorNx = -nx;
                      a.anchorNy = -ny;
                    }
                  }
                }
              }
            }
            j = this.hashNext[j];
          }
        }
      }
    }
  }

  /** Analytical circle-vs-primitive test returning surface contact normal pointing OUT of solid + velocity */
  private testCollider(
    part: ColliderPart,
    bx: number,
    by: number,
    br: number
  ): { pen: number; nx: number; ny: number; svx: number; svy: number; cx: number; cy: number } | null {
    if (part.kind === 'circle') {
      return this.testCircle(part, bx, by, br);
    }
    if (part.kind === 'capsule') {
      return this.testCapsule(part, bx, by, br);
    }
    return this.testOBox(part, bx, by, br);
  }

  private testCircle(c: CircleCollider, bx: number, by: number, br: number) {
    const dx = bx - c.cx;
    const dy = by - c.cy;
    const minD = c.r + br;
    const dSq = dx * dx + dy * dy;
    if (dSq >= minD * minD) return null;
    const d = Math.sqrt(dSq);
    const nx = d > 1e-5 ? dx / d : 0;
    const ny = d > 1e-5 ? dy / d : -1;
    return {
      pen: minD - d,
      nx,
      ny,
      svx: c.vx,
      svy: c.vy,
      cx: c.cx + nx * c.r,
      cy: c.cy + ny * c.r,
    };
  }

  private testCapsule(cap: CapsuleCollider, bx: number, by: number, br: number) {
    const ex = cap.bx - cap.ax;
    const ey = cap.by - cap.ay;
    const lenSq = ex * ex + ey * ey;
    let t = 0;
    if (lenSq > 1e-6) {
      t = ((bx - cap.ax) * ex + (by - cap.ay) * ey) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const qx = cap.ax + ex * t;
    const qy = cap.ay + ey * t;
    const dx = bx - qx;
    const dy = by - qy;
    const minD = cap.r + br;
    const dSq = dx * dx + dy * dy;
    if (dSq >= minD * minD) return null;
    const d = Math.sqrt(dSq);
    const nx = d > 1e-5 ? dx / d : -ey / (Math.sqrt(lenSq) || 1);
    const ny = d > 1e-5 ? dy / d : ex / (Math.sqrt(lenSq) || 1);
    return {
      pen: minD - d,
      nx,
      ny,
      svx: cap.vax + (cap.vbx - cap.vax) * t,
      svy: cap.vay + (cap.vby - cap.vay) * t,
      cx: qx + nx * cap.r,
      cy: qy + ny * cap.r,
    };
  }

  private testOBox(box: OBoxCollider, bx: number, by: number, br: number) {
    const cos = Math.cos(-box.angle);
    const sin = Math.sin(-box.angle);
    const dx = bx - box.cx;
    const dy = by - box.cy;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    // Fast AABB reject in local frame
    if (Math.abs(lx) >= box.hw + br || Math.abs(ly) >= box.hh + br) return null;

    const clx = Math.max(-box.hw, Math.min(box.hw, lx));
    const cly = Math.max(-box.hh, Math.min(box.hh, ly));
    const dlx = lx - clx;
    const dly = ly - cly;
    const dSq = dlx * dlx + dly * dly;

    let lnx: number;
    let lny: number;
    let pen: number;

    if (dSq > 1e-6) {
      if (dSq >= br * br) return null;
      const d = Math.sqrt(dSq);
      lnx = dlx / d;
      lny = dly / d;
      pen = br - d;
    } else {
      // Ball center is inside box (deep squeeze!) -> push out along shallowest axis
      const px = box.hw - Math.abs(lx);
      const py = box.hh - Math.abs(ly);
      if (px < py) {
        lnx = lx >= 0 ? 1 : -1;
        lny = 0;
        pen = px + br;
      } else {
        lnx = 0;
        lny = ly >= 0 ? 1 : -1;
        pen = py + br;
      }
    }

    const wCos = Math.cos(box.angle);
    const wSin = Math.sin(box.angle);
    const nx = lnx * wCos - lny * wSin;
    const ny = lnx * wSin + lny * wCos;
    const wcx = box.cx + clx * wCos - cly * wSin;
    const wcy = box.cy + clx * wSin + cly * wCos;
    const rx = wcx - box.cx;
    const ry = wcy - box.cy;

    return {
      pen,
      nx,
      ny,
      svx: box.vx - box.omega * ry,
      svy: box.vy + box.omega * rx,
      cx: wcx,
      cy: wcy,
    };
  }

  private spawnRingCrack(): void {
    // Pick highest-pressure point on arena wall
    let bestEdge = Math.floor(Math.random() * this.arena.points.length);
    let bestVal = -1;
    for (let i = 0; i < this.arena.points.length; i++) {
      const v = this.wallEdgePressure[i % 64] + Math.random() * 0.4;
      if (v > bestVal) {
        bestVal = v;
        bestEdge = i;
      }
    }
    const a = this.arena.points[bestEdge];
    const b = this.arena.points[(bestEdge + 1) % this.arena.points.length];
    const t = Math.random();
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const nm = this.arena.normals[bestEdge];
    const outAng = Math.atan2(-nm.y, -nm.x);

    const branches: { x: number; y: number }[][] = [];
    const branchCount = 2 + Math.floor(Math.random() * 2);
    for (let br = 0; br < branchCount; br++) {
      const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
      let px = 0;
      let py = 0;
      let ang = (br === 0 ? 0 : (Math.random() - 0.5) * 1.1);
      for (let step = 0; step < 4; step++) {
        const len = 5 + Math.random() * 7;
        px += Math.cos(ang) * len;
        py += Math.sin(ang) * len;
        pts.push({ x: px, y: py });
        ang += (Math.random() - 0.5) * 0.9;
      }
      branches.push(pts);
    }
    this.cracks.push({ x, y, angle: outAng, branches, severity: 0.5 + Math.random() * 0.5 });
  }

  /** Catastrophic structural ring/platform explosion! */
  private triggerBreach(): void {
    this.breached = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.breachTime = this.elapsed;
    this.breachBallCount = this.balls.length;
    this.lastPinchType = 'KRİTİK AŞIRI BASINÇ · PLATFORM PATLADI!';
    this.ringIntegrity = 0;
    this.hitStopTimer = this.headless ? 0 : 0.068;
    this.slowMoAfterBreach = this.headless ? 0 : 0.55;
    this.cameraShake = 24;
    this.flashAlpha = 0.85;
    this.breachFlash = 1;

    // Shatter outer heavy steel containment bezel into rigid fragments + flying M16 bolts
    if (!this.headless) {
      this.fragments = createArenaFragments(this.arena, 26);
      soundEngine.playRingBreach();

      // Multi-ring shockwaves
      this.shockwaves.push(
        { x: this.cx, y: this.cy, r: this.arenaRadius * 0.75, maxR: this.arenaRadius * 2.5, color: '#fbbf24', life: 0.55, maxLife: 0.55, width: 14 },
        { x: this.cx, y: this.cy, r: this.arenaRadius * 0.9, maxR: this.arenaRadius * 2.9, color: '#ffffff', life: 0.35, maxLife: 0.35, width: 8 },
        { x: this.cx, y: this.cy, r: this.arenaRadius * 0.6, maxR: this.arenaRadius * 2.1, color: '#ef4444', life: 0.72, maxLife: 0.72, width: 6 }
      );

      // Massive metallic spark + smoke burst around the perimeter
      for (let i = 0; i < 110; i++) {
        const ang = (i / 110) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
        const dist = this.arenaRadius * (0.9 + Math.random() * 0.14);
        const spd = 280 + Math.random() * 640;
        this.particles.push({
          x: this.cx + Math.cos(ang) * dist,
          y: this.cy + Math.sin(ang) * dist,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          size: 2.5 + Math.random() * 3.5,
          color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fbbf24' : '#f97316',
          life: 0.45 + Math.random() * 0.55,
          maxLife: 1.0,
          kind: 'spark',
          angle: 0,
          omega: 0,
        });
      }
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        this.particles.push({
          x: this.cx + Math.cos(ang) * this.arenaRadius,
          y: this.cy + Math.sin(ang) * this.arenaRadius,
          vx: Math.cos(ang) * (80 + Math.random() * 140),
          vy: Math.sin(ang) * (80 + Math.random() * 140) - 40,
          size: 16 + Math.random() * 24,
          color: '#64748b',
          life: 0.8 + Math.random() * 0.5,
          maxLife: 1.3,
          kind: 'smoke',
          angle: Math.random() * 6,
          omega: (Math.random() - 0.5) * 2,
        });
      }
    }

    // Decompress & blast ALL packed balls radially outward!
    for (const b of this.balls) {
      const dx = b.x - this.cx;
      const dy = b.y - this.cy;
      const dist = Math.hypot(dx, dy) || 1;
      const radialFrac = Math.min(1.2, dist / this.arenaRadius);
      const blast = 260 + radialFrac * 520 + this.rng.range(0, 220);
      b.vx += (dx / dist) * blast + this.rng.range(-90, 90);
      b.vy += (dy / dist) * blast - 110 + this.rng.range(-90, 90);
      b.strain = 0;
      b.isPinched = false;
    }
  }

  private spawnCrushFX(x: number, y: number, color: string, tx: number, ty: number): void {
    const cap = this.balls.length > 900 ? 120 : 340;
    if (this.particles.length > cap) return;
    const fx = this.config.crushEffect;

    if (fx === 'shockwave' || fx === 'mixed') {
      if (this.shockwaves.length < 24) {
        this.shockwaves.push({
          x,
          y,
          r: this.config.ballRadius * 0.6,
          maxR: this.config.ballRadius * 4.4,
          color: fx === 'mixed' ? '#fbbf24' : color,
          life: 0.22,
          maxLife: 0.22,
          width: 2.6,
        });
      }
    }

    if (fx === 'sparks' || fx === 'mixed') {
      const count = this.balls.length > 700 ? 3 : 7;
      for (let i = 0; i < count; i++) {
        const sgn = i % 2 === 0 ? 1 : -1;
        const spd = 140 + Math.random() * 280;
        this.particles.push({
          x,
          y,
          vx: tx * sgn * spd + (Math.random() - 0.5) * 160,
          vy: ty * sgn * spd + (Math.random() - 0.5) * 160,
          size: 1.8 + Math.random() * 1.8,
          color: i === 0 ? '#ffffff' : Math.random() > 0.35 ? '#fbbf24' : color,
          life: 0.16 + Math.random() * 0.2,
          maxLife: 0.36,
          kind: 'spark',
          angle: 0,
          omega: 0,
        });
      }
    } else if (fx === 'confetti') {
      const pal = this.getPaletteColors();
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 190;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 60,
          size: 4 + Math.random() * 3,
          color: pal[i % pal.length],
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          kind: 'confetti',
          angle: Math.random() * 6,
          omega: (Math.random() - 0.5) * 18,
        });
      }
    } else if (fx === 'bubbles') {
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 130;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 40,
          size: 3 + Math.random() * 5,
          color,
          life: 0.4 + Math.random() * 0.3,
          maxLife: 0.7,
          kind: 'bubble',
          angle: 0,
          omega: 0,
        });
      }
    } else if (fx === 'smoke') {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * 55,
          vy: Math.sin(a) * 55 - 25,
          size: 7 + Math.random() * 9,
          color: '#94a3b8',
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          kind: 'smoke',
          angle: 0,
          omega: 1,
        });
      }
    }
  }

  private stepParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'spark') {
        p.vy += 420 * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
      } else if (p.kind === 'confetti') {
        p.vy += 260 * dt;
        p.vx *= 0.95;
        p.angle += p.omega * dt;
      } else if (p.kind === 'bubble') {
        p.vy -= 50 * dt;
        p.vx *= 0.97;
      } else if (p.kind === 'smoke') {
        p.size += 18 * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      sw.r += (sw.maxR - sw.r) * Math.min(1, dt * (10 + p * 6));
    }
  }

  private stepFragments(dt: number): void {
    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const f = this.fragments[i];
      f.vy += 680 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.angle += f.omega * dt;
      f.heat = Math.max(0, f.heat - dt * 0.9);
      if (f.y > this.stageH + 220) {
        this.fragments.splice(i, 1);
      }
    }
  }

  // ===========================================================================
  // SPECIAL MODE 1: BIMBALL COLOR TAKEOVER
  // ===========================================================================
  private stepColorTakeover(dt: number): void {
    const ct = this.colorTakeover;
    if (!ct) return;
    const cell = ct.size / ct.cols;
    const sub = 4;
    const sdt = dt / sub;
    const targetSpeed = 350 * this.config.machineSpeed;

    for (let s = 0; s < sub; s++) {
      for (const b of this.balls) {
        const curSpd = Math.hypot(b.vx, b.vy) || 1;
        b.vx = (b.vx / curSpd) * targetSpeed;
        b.vy = (b.vy / curSpd) * targetSpeed;

        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        b.angle += 6 * sdt;

        // Outer box bounce
        const minX = ct.originX + b.r;
        const maxX = ct.originX + ct.size - b.r;
        const minY = ct.originY + b.r;
        const maxY = ct.originY + ct.size - b.r;
        if (b.x < minX) {
          b.x = minX;
          b.vx = Math.abs(b.vx);
        } else if (b.x > maxX) {
          b.x = maxX;
          b.vx = -Math.abs(b.vx);
        }
        if (b.y < minY) {
          b.y = minY;
          b.vy = Math.abs(b.vy);
        } else if (b.y > maxY) {
          b.y = maxY;
          b.vy = -Math.abs(b.vy);
        }

        // Test overlapping opponent grid tiles
        const c0 = Math.max(0, Math.floor((b.x - b.r - ct.originX) / cell));
        const c1 = Math.min(ct.cols - 1, Math.floor((b.x + b.r - ct.originX) / cell));
        const r0 = Math.max(0, Math.floor((b.y - b.r - ct.originY) / cell));
        const r1 = Math.min(ct.rows - 1, Math.floor((b.y + b.r - ct.originY) / cell));
        const team = b.team ?? 0;

        let flipped = false;
        for (let ry = r0; ry <= r1 && !flipped; ry++) {
          for (let rx = c0; rx <= c1 && !flipped; rx++) {
            const idx = ry * ct.cols + rx;
            if (ct.grid[idx] !== team) {
              const tcx = ct.originX + (rx + 0.5) * cell;
              const tcy = ct.originY + (ry + 0.5) * cell;
              const dx = b.x - tcx;
              const dy = b.y - tcy;
              const clx = Math.max(-cell * 0.5, Math.min(cell * 0.5, dx));
              const cly = Math.max(-cell * 0.5, Math.min(cell * 0.5, dy));
              const ddx = dx - clx;
              const ddy = dy - cly;
              if (ddx * ddx + ddy * ddy < b.r * b.r) {
                ct.grid[idx] = team;
                if (Math.abs(dx) > Math.abs(dy)) {
                  b.vx = dx >= 0 ? Math.abs(b.vx) : -Math.abs(b.vx);
                } else {
                  b.vy = dy >= 0 ? Math.abs(b.vy) : -Math.abs(b.vy);
                }
                // Tiny organic angle jitter to prevent boring infinite horizontal loops
                const jit = this.rng.range(-0.07, 0.07);
                const cs = Math.cos(jit);
                const sn = Math.sin(jit);
                const nvx = b.vx * cs - b.vy * sn;
                const nvy = b.vx * sn + b.vy * cs;
                b.vx = nvx;
                b.vy = nvy;

                this.totalCrushes++;
                this.lastPinchType = `${TEAM_LABELS[team]} BLOK ELE GEÇİRDİ`;
                if (!this.headless) {
                  this.spawnCrushFX(tcx, tcy, TEAM_COLORS[team], 1, 0);
                  soundEngine.playTick(280 + team * 110, 0.08, 0.045);
                }
                flipped = true;
              }
            }
          }
        }
      }
    }

    // Count dominant coverage
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < ct.grid.length; i++) counts[ct.grid[i]]++;
    const total = ct.grid.length;
    const maxPct = Math.max(...counts) / total;
    this.packingRatio = maxPct;
    this.wallPressureBar = maxPct * 320;
    const leader = counts.indexOf(Math.max(...counts));
    if (maxPct >= 0.99) {
      ct.winner = leader;
    }
  }

  // ===========================================================================
  // SPECIAL MODE 2: BIMBALL RING DOUBLER
  // ===========================================================================
  private stepRingDoubler(dt: number): void {
    const rd = this.ringDoubler;
    if (!rd) return;
    const sub = this.balls.length > 700 ? 3 : 4;
    const sdt = dt / sub;
    const pal = this.getPaletteColors();
    let totalWallPen = 0;

    for (let s = 0; s < sub; s++) {
      rd.gapAngle += rd.omega * this.config.machineSpeed * sdt;
      this.machineFrame = {
        colliders: [],
        backDecor: [],
        frontDecor: [
          {
            kind: 'slotted-ring',
            cx: this.cx,
            cy: this.cy,
            r: rd.innerRadius,
            thickness: rd.ringThickness,
            gapAngle: rd.gapAngle,
            gapHalfWidth: rd.gapHalfWidth,
          },
        ],
        occupiedArea: 2 * Math.PI * rd.innerRadius * rd.ringThickness,
        strokeHit: false,
      };

      const nb = this.balls.length;
      for (let i = 0; i < nb; i++) {
        const b = this.balls[i];
        b.vy += this.config.gravity * sdt;
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        b.angle += b.omega * sdt;
        if (b.crushCooldown > 0) b.crushCooldown -= sdt;
        if (b.birthFlash > 0) b.birthFlash = Math.max(0, b.birthFlash - sdt * 4);

        const dx = b.x - this.cx;
        const dy = b.y - this.cy;
        const dist = Math.hypot(dx, dy) || 1;
        const ang = Math.atan2(dy, dx);
        const diff = Math.atan2(Math.sin(ang - rd.gapAngle), Math.cos(ang - rd.gapAngle));
        const inGap = Math.abs(diff) < rd.gapHalfWidth;

        // Inner rotating slotted ring containment
        if (!b.escapedInner && !this.breached) {
          const maxInner = rd.innerRadius - rd.ringThickness * 0.5 - b.r;
          if (dist > maxInner) {
            if (inGap && dist > rd.innerRadius + rd.ringThickness * 0.4) {
              // Escaped through the rotating gate -> spawn twin pair inside inner ring!
              b.escapedInner = true;
              rd.totalEscapes++;
              this.totalCrushes++;
              this.lastPinchType = 'KAPI KAÇIŞI · 2× ÇOĞALMA';
              if (!this.headless) {
                this.spawnCrushFX(b.x, b.y, b.color, -dy / dist, dx / dist);
                soundEngine.playCrush(this.config.soundPreset, this.packingRatio);
              }
              const toSpawn = Math.min(this.config.splitFactor, this.config.maxBallCap - this.balls.length);
              for (let k = 0; k < toSpawn; k++) {
                const sa = this.rng.range(0, Math.PI * 2);
                const ci = (b.colorIndex + k + 1) % pal.length;
                this.balls.push(
                  this.createBall(
                    this.cx + Math.cos(sa) * 14,
                    this.cy + Math.sin(sa) * 14,
                    this.rng.range(-220, 220),
                    this.rng.range(-250, -60),
                    this.config.ballRadius,
                    ci,
                    pal[ci],
                    0.25
                  )
                );
              }
            } else if (!inGap) {
              const nx = -dx / dist;
              const ny = -dy / dist;
              b.x += nx * (dist - maxInner);
              b.y += ny * (dist - maxInner);
              const vn = b.vx * nx + b.vy * ny;
              if (vn < 0) {
                // Keep inner ball lively so it always finds the gap!
                const boost = 1.015;
                b.vx = (b.vx - 1.92 * vn * nx) * boost;
                b.vy = (b.vy - 1.92 * vn * ny) * boost;
              }
            }
          }
        } else if (!this.breached) {
          // Outer escaped balls stay outside inner solid ring
          const minOuter = rd.innerRadius + rd.ringThickness * 0.5 + b.r;
          if (dist < minOuter && !inGap) {
            const nx = dx / dist;
            const ny = dy / dist;
            b.x += nx * (minOuter - dist);
            b.y += ny * (minOuter - dist);
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 1.65 * vn * nx;
              b.vy -= 1.65 * vn * ny;
            }
          }
        }

        // Outer arena containment
        if (!this.breached) {
          getArenaWallContacts(this.arena, b.x, b.y, b.r, this.wallContactsBuf);
          for (const wc of this.wallContactsBuf) {
            b.x += wc.nx * wc.penetration;
            b.y += wc.ny * wc.penetration;
            const vn = b.vx * wc.nx + b.vy * wc.ny;
            if (vn < 0) {
              b.vx -= (1 + this.config.restitution * 0.72) * vn * wc.nx;
              b.vy -= (1 + this.config.restitution * 0.72) * vn * wc.ny;
            }
            totalWallPen += wc.penetration;
            this.wallEdgePressure[wc.edgeIndex % 64] += wc.penetration;
          }
        }
      }

      this.solveBallCollisions(sdt);
    }

    if (!this.breached) {
      let ballArea = 0;
      for (const b of this.balls) ballArea += Math.PI * b.r * b.r;
      const freeArea = Math.max(this.arena.area * 0.5, this.arena.area - this.machineFrame.occupiedArea);
      this.packingRatio = Math.min(1.15, ballArea / freeArea);
      const instantBar = Math.min(480, (totalWallPen / Math.max(1, sub * this.arenaRadius * 0.25)) * 170 + Math.pow(Math.max(0, this.packingRatio - 0.48), 2) * 520);
      this.wallPressureBar += (instantBar - this.wallPressureBar) * Math.min(1, dt * 5);

      const thresh = this.config.burstFillThreshold;
      if (this.packingRatio >= thresh * 0.78 || this.balls.length >= this.config.maxBallCap * 0.96) {
        const rate = this.packingRatio >= thresh ? 42 : 12;
        this.ringIntegrity = Math.max(0, this.ringIntegrity - (rate / this.config.ringStrength) * dt);
        const want = Math.floor(((100 - this.ringIntegrity) / 100) * 14);
        while (this.cracks.length < want) this.spawnRingCrack();
        if (this.ringIntegrity < 70 && !this.headless) {
          soundEngine.playStressCreak((70 - this.ringIntegrity) / 70);
          this.cameraShake = Math.max(this.cameraShake, ((70 - this.ringIntegrity) / 70) * 5);
        }
        if (this.ringIntegrity <= 0) this.triggerBreach();
      }
    }
  }

  // ===========================================================================
  // SPECIAL MODE 3: BIMBALL GROWING BALL
  // ===========================================================================
  private stepGrowingBall(dt: number): void {
    const b = this.balls[0];
    if (!b) return;
    const pal = this.getPaletteColors();

    b.vy += this.config.gravity * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.omega * dt;
    if (b.birthFlash > 0) b.birthFlash = Math.max(0, b.birthFlash - dt * 5);

    if (!this.breached) {
      getArenaWallContacts(this.arena, b.x, b.y, b.r, this.wallContactsBuf);
      if (this.wallContactsBuf.length > 0) {
        for (const wc of this.wallContactsBuf) {
          b.x += wc.nx * wc.penetration;
          b.y += wc.ny * wc.penetration;
          const vn = b.vx * wc.nx + b.vy * wc.ny;
          if (vn < 0) {
            b.vx = (b.vx - 2.02 * vn * wc.nx);
            b.vy = (b.vy - 2.02 * vn * wc.ny);
            const spd = Math.hypot(b.vx, b.vy);
            const maxS = 720 * this.config.machineSpeed;
            if (spd > maxS) {
              b.vx = (b.vx / spd) * maxS;
              b.vy = (b.vy / spd) * maxS;
            }
          }
          this.rimImpactGlow[wc.edgeIndex % 32] = 1;
          this.wallEdgePressure[wc.edgeIndex % 64] += 5;
        }

        // Grow on every wall impact!
        const growth = (2.8 + (this.arenaRadius - b.r) * 0.018) * this.config.machineSpeed;
        b.r = Math.min(this.arenaRadius * 1.01, b.r + growth);
        b.colorIndex = (b.colorIndex + 1) % pal.length;
        b.color = pal[b.colorIndex];
        b.birthFlash = 0.8;
        this.totalCrushes++;
        this.lastPinchType = `GENLEŞME · ÇAP ${(b.r * 2).toFixed(0)} px`;
        if (!this.headless) {
          soundEngine.playTick(220 + (b.r / this.arenaRadius) * 580, 0.2, 0.09);
          this.cameraShake = Math.max(this.cameraShake, 1.5 + (b.r / this.arenaRadius) * 5);
        }
      }

      const ratio = (b.r * b.r) / (this.arenaRadius * this.arenaRadius);
      this.packingRatio = Math.min(1.05, ratio);
      this.wallPressureBar = Math.pow(ratio, 2) * 440;
      b.strain = ratio > 0.72 ? (ratio - 0.72) * 2.2 : 0;

      // Only crack & breach once ball truly fills >= 78% of ring radius area!
      if (ratio >= 0.78) {
        const dmg = (18 + (ratio - 0.78) * 240) / this.config.ringStrength;
        this.ringIntegrity = Math.max(0, this.ringIntegrity - dmg * dt);
        const want = Math.floor(((100 - this.ringIntegrity) / 100) * 14);
        while (this.cracks.length < want) this.spawnRingCrack();
        if (this.ringIntegrity <= 0) {
          // Burst giant ball into 140 radial shrapnel balls when the ring explodes!
          const originX = b.x;
          const originY = b.y;
          this.balls = [];
          for (let i = 0; i < 140; i++) {
            const a = (i / 140) * Math.PI * 2 + Math.random() * 0.2;
            const d = Math.random() * this.arenaRadius * 0.85;
            const ci = i % pal.length;
            this.balls.push(this.createBall(originX + Math.cos(a) * d, originY + Math.sin(a) * d, 0, 0, 8 + Math.random() * 5, ci, pal[ci], 1));
          }
          this.triggerBreach();
        }
      }
    }
  }

  public getTelemetry(fps: number, paused: boolean): SimulationTelemetry {
    let colorScores: SimulationTelemetry['colorScores'];
    if (this.colorTakeover) {
      const ct = this.colorTakeover;
      const counts = [0, 0, 0, 0];
      for (let i = 0; i < ct.grid.length; i++) counts[ct.grid[i]]++;
      const total = ct.grid.length;
      colorScores = counts.map((c, i) => ({
        color: ct.colors[i],
        label: ct.labels[i],
        pct: (c / total) * 100,
      }));
    }

    const status: SimulationTelemetry['status'] = this.breached
      ? 'breached'
      : paused
        ? 'paused'
        : this.ringIntegrity < 75
          ? 'critical'
          : 'running';

    return {
      ballCount: this.breached && this.breachBallCount !== null ? this.breachBallCount : this.balls.length,
      totalCrushes: this.totalCrushes,
      pinchingNow: this.pinchingNow,
      packingRatio: this.packingRatio,
      wallPressureBar: this.wallPressureBar,
      ringIntegrity: this.ringIntegrity,
      elapsedTime: this.breached && this.breachTime !== null ? this.breachTime : this.elapsed,
      status,
      breachTime: this.breachTime,
      breachBallCount: this.breachBallCount,
      estimatedCapacity: this.estimatedCapacity,
      fps,
      lastPinchType: this.lastPinchType,
      colorScores,
    };
  }
}

/**
 * Splitworks 6-Check Viral Seed Scanner
 * Runs fast headless simulations over candidate seeds and picks the highest-scoring take.
 */
export function scanViralSeed(baseConfig: CrusherConfig, startSeed: number, attempts = 8): SeedCheckResult {
  let best: SeedCheckResult | null = null;
  const maxSimSeconds = 26;
  const dt = 1 / 35;

  for (let a = 0; a < attempts; a++) {
    const seed = ((startSeed + a * 37) % 89999) + 100;
    const cfg: CrusherConfig = {
      ...baseConfig,
      seed,
      maxBallCap: Math.min(baseConfig.maxBallCap, 1100),
    };
    const world = new PhysicsWorld(cfg, 540, 960, true);
    let ballsAt5s = world.balls.length;
    let recorded5s = false;

    const steps = Math.floor(maxSimSeconds / dt);
    for (let i = 0; i < steps; i++) {
      world.step(dt);
      if (!recorded5s && world.elapsed >= 5) {
        ballsAt5s = world.balls.length;
        recorded5s = true;
      }
      if (world.breached) break;
    }

    const breachCount = world.breachBallCount ?? world.balls.length;
    const stepRound = breachCount > 800 ? 100 : 50;
    const suggestedTarget = Math.ceil((breachCount + 22) / stepRound) * stepRound;
    const shortBy = suggestedTarget - breachCount;

    const checks = [
      {
        label: 'İlk ezilme 0.15–1.5 sn',
        pass: world.firstCrushTime !== null && world.firstCrushTime >= 0.15 && world.firstCrushTime <= 1.5,
        detail: world.firstCrushTime !== null ? `${world.firstCrushTime.toFixed(2)} sn` : 'Yok',
      },
      {
        label: '5. saniyede ≥ 4 top',
        pass: ballsAt5s >= 4,
        detail: `${ballsAt5s} top`,
      },
      {
        label: 'Maks sessizlik ≤ 2.8 sn',
        pass: world.maxSilence <= 2.8,
        detail: `${world.maxSilence.toFixed(1)} sn`,
      },
      {
        label: 'Şanslı top kaçışı (≥ 1)',
        pass: world.luckyEscapes >= 1,
        detail: `${world.luckyEscapes} kaçış`,
      },
      {
        label: 'Halka patlaması 12–25 sn',
        pass: world.breachTime !== null && world.breachTime >= 12 && world.breachTime <= 25,
        detail: world.breachTime !== null ? `${world.breachTime.toFixed(1)} sn` : '>26 sn',
      },
      {
        label: 'Hedefe "neredeyse" kalış (15–90)',
        pass: shortBy >= 15 && shortBy <= 90,
        detail: `${shortBy} eksik (${breachCount}/${suggestedTarget})`,
      },
    ];

    const passedChecks = checks.filter((c) => c.pass).length;
    const result: SeedCheckResult = {
      seed,
      firstCrushTime: world.firstCrushTime,
      ballsAt5s,
      maxSilence: world.maxSilence,
      breachTime: world.breachTime,
      breachCount,
      suggestedTarget,
      passedChecks,
      checks,
    };

    if (!best || result.passedChecks > best.passedChecks) {
      best = result;
    }
    if (result.passedChecks === 6) break;
  }

  return best!;
}
