import { ArenaGeometry, createArenaGeometry, isPointInsideArena } from './arenaGeometry';
import { buildNexusMachineFrame } from './machinesNexus';
import { buildSplitworksMachineFrame } from './machinesSplitworks';
import { soundEngine } from './soundEngine';
import {
  ArenaShapeId,
  BurstMode,
  CrushEffectId,
  KinematicCollider,
  LiveTelemetry,
  MachineFrame,
  NexusMachineId,
  PaletteId,
  PALETTES,
  PopSoundId,
  SixChecksStatus,
  SplitworksMachineId,
  Vec2,
} from '../types/simulation';

/** Deterministic seeded PRNG (Mulberry32) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SimBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  colorIdx: number;
  age: number;
  grace: number; // brief split invulnerability so daughter balls exit the jaw first
  spawnPop: number; // 0 -> 1 elastic pop-in scale
  angle: number;
  spin: number;
  // Genuine elastic squeeze state
  compression: number; // 0 (round) -> 1 (CRUSH & SPLIT!)
  crushNx: number;
  crushNy: number;
  wasHighPinch: boolean;
  // Debug vector visualization for Pinch Inspector
  hasOpposingPair: boolean;
  oppAx: number;
  oppAy: number;
  oppBx: number;
  oppBy: number;
  // Pressure-chain rigid support propagated across packed piles
  supX: number;
  supY: number;
  supPen: number;
  supGroup: number; // -999 = none, -1 = wall, >=1 = machine group
  supMoving: boolean;
  supDepth: number;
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
  kind: 'spark' | 'confetti' | 'shard' | 'bubble' | 'steam' | 'bolt' | 'arc';
  angle: number;
  spin: number;
  x2?: number;
  y2?: number;
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface RingShard {
  cx: number;
  cy: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  localVerts: Vec2[];
  hotEdge: number; // glowing molten/friction crack brightness 0..1
  boltOffset?: Vec2;
}

export interface CrackLine {
  segIdx: number;
  pts: Vec2[];
  threshold: number; // stress value at which crack appears
}

export interface PhysicsEngineParams {
  mode: 'nexus' | 'splitworks';
  nexusMachine?: NexusMachineId;
  splitworksMachine?: SplitworksMachineId;
  arenaShape: ArenaShapeId;
  palette: PaletteId;
  initialBalls: number;
  splitCount: number;
  ballRadius: number;
  gravity: number;
  restitution: number;
  machineSpeed: number;
  pinchThreshold: number; // multiplier: 1.0 = calibrated strict squeeze
  burstMode: BurstMode;
  burstBallLimit: number;
  burstTimeLimit: number;
  ringStrength: number; // 0.6 - 1.8
  crushEffect: CrushEffectId;
  popSound: PopSoundId;
  machineSounds: boolean;
  targetQuestionCount: number;
  seed: number;
  headless?: boolean;
}

interface DirectContact {
  nx: number;
  ny: number;
  pen: number;
  groupId: number;
  isMoving: boolean;
  closing: number;
}

const ARENA_RADIUS = 248;
const MAX_BALLS = 2200;
const SUBSTEPS = 5;
const GRID_DIM = 64;
const GRID_SIZE = GRID_DIM * GRID_DIM;
const MAX_CONTACTS_PER_BALL = 6;

export class CrushingPhysicsEngine {
  public arena: ArenaGeometry;
  public balls: SimBall[] = [];
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];
  public shards: RingShard[] = [];
  public cracks: CrackLine[] = [];
  public segmentStress: Float32Array = new Float32Array(64);
  public currentFrame: MachineFrame;
  public impactFlashes: { x: number; y: number; life: number; r: number }[] = [];

  public elapsed = 0;
  public machineTime = 0;
  public totalCrushes = 0;
  public fillRatio = 0;
  public pressureMPa = 0;
  public ringStress = 0;
  public pinchedNow = 0;
  public maxCompression = 0;

  public isBurst = false;
  public burstTime: number | null = null;
  public burstBallCount: number | null = null;
  public burstPressureMPa: number | null = null;
  public burstFlash = 0;
  public slowMoFactor = 1;
  public slowMoTimer = 0;

  public shakeX = 0;
  public shakeY = 0;
  public shakeIntensity = 0;

  public sixChecks: SixChecksStatus = {
    firstCrushInWindow: null,
    firstCrushTime: null,
    fourBallsBy5s: null,
    ballsAt5s: null,
    maxSilenceOk: true,
    maxSilence: 0,
    luckyEscape: false,
    luckyEscapeCount: 0,
    burstInWindow: null,
    stoppedShortOfTarget: null,
  };

  private params: PhysicsEngineParams;
  private rng: () => number;
  private nextBallId = 1;
  private prevColliderMap = new Map<string, KinematicCollider>();
  private lastCrushTime = 0;
  private prevStrokeImpact = 0;
  private wallForceAccum = 0;
  private smoothedPressure = 0;
  private machineOccupiedArea = 0;
  private poppedBolts = new Set<number>();

  // Zero-GC flat spatial hash grid
  private head = new Int32Array(GRID_SIZE);
  private next = new Int32Array(MAX_BALLS + 16);

  // Reusable per-ball contact buffers (flat arrays avoid GC spikes!)
  private contactCount = new Int32Array(MAX_BALLS + 16);
  private contacts: DirectContact[] = [];

  constructor(params: PhysicsEngineParams) {
    this.params = { ...params };
    this.rng = mulberry32(params.seed || 101);
    this.arena = createArenaGeometry(params.arenaShape, ARENA_RADIUS, 21);

    // Pre-allocate contact scratch pool
    const poolSize = (MAX_BALLS + 16) * MAX_CONTACTS_PER_BALL;
    for (let i = 0; i < poolSize; i++) {
      this.contacts.push({ nx: 0, ny: 0, pen: 0, groupId: -999, isMoving: false, closing: 0 });
    }

    this.currentFrame = this.evalMachine(0, 0);
    this.reset(params);
  }

  public updateLiveParams(partial: Partial<PhysicsEngineParams>): void {
    const arenaChanged = partial.arenaShape && partial.arenaShape !== this.params.arenaShape;
    const paletteChanged = partial.palette && partial.palette !== this.params.palette;
    const radiusChanged = partial.ballRadius !== undefined && Math.abs(partial.ballRadius - this.params.ballRadius) > 0.01;
    Object.assign(this.params, partial);

    if (arenaChanged) {
      this.arena = createArenaGeometry(this.params.arenaShape, ARENA_RADIUS, 21);
      this.buildCrackLines();
      this.segmentStress = new Float32Array(Math.max(1, this.arena.shardGroups.length));
    }
    if (paletteChanged) {
      const colors = PALETTES[this.params.palette].colors;
      for (const b of this.balls) {
        b.color = colors[b.colorIdx % colors.length];
      }
    }
    if (radiusChanged) {
      for (const b of this.balls) {
        b.r = this.params.ballRadius;
      }
    }
  }

  public reset(newParams?: Partial<PhysicsEngineParams>): void {
    if (newParams) {
      Object.assign(this.params, newParams);
    }
    this.rng = mulberry32(this.params.seed || 101);
    this.arena = createArenaGeometry(this.params.arenaShape, ARENA_RADIUS, 21);
    this.segmentStress = new Float32Array(Math.max(1, this.arena.shardGroups.length));
    this.buildCrackLines();

    this.balls = [];
    this.particles = [];
    this.shockwaves = [];
    this.shards = [];
    this.impactFlashes = [];
    this.prevColliderMap.clear();
    this.poppedBolts.clear();

    this.elapsed = 0;
    this.machineTime = 0;
    this.totalCrushes = 0;
    this.fillRatio = 0;
    this.pressureMPa = 0;
    this.ringStress = 0;
    this.pinchedNow = 0;
    this.maxCompression = 0;
    this.isBurst = false;
    this.burstTime = null;
    this.burstBallCount = null;
    this.burstPressureMPa = null;
    this.burstFlash = 0;
    this.slowMoFactor = 1;
    this.slowMoTimer = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeIntensity = 0;
    this.lastCrushTime = 0;
    this.prevStrokeImpact = 0;
    this.wallForceAccum = 0;
    this.smoothedPressure = 0;
    this.nextBallId = 1;

    this.sixChecks = {
      firstCrushInWindow: null,
      firstCrushTime: null,
      fourBallsBy5s: null,
      ballsAt5s: null,
      maxSilenceOk: true,
      maxSilence: 0,
      luckyEscape: false,
      luckyEscapeCount: 0,
      burstInWindow: null,
      stoppedShortOfTarget: null,
    };

    this.currentFrame = this.evalMachine(0, 0);
    this.cachePrevColliders(this.currentFrame.colliders);
    this.machineOccupiedArea = this.computeMachineArea(this.currentFrame.colliders);

    // Spawn initial balls cleanly inside the machine's active capture zone!
    const count = Math.max(1, Math.min(20, this.params.initialBalls));
    for (let i = 0; i < count; i++) {
      this.spawnInitialBall(i, count);
    }
  }

  public addExtraBall(): void {
    if (this.balls.length >= MAX_BALLS) return;
    const spot = this.findSafeSpawnSpot(0, -ARENA_RADIUS * 0.25);
    const colors = PALETTES[this.params.palette].colors;
    const cIdx = Math.floor(Math.random() * colors.length);
    this.balls.push(this.createBall(spot.x, spot.y, (Math.random() - 0.5) * 140, -40, cIdx));
  }

  private getMachinePreferredSpawn(): Vec2 {
    if (this.params.mode === 'splitworks') {
      switch (this.params.splitworksMachine) {
        case 'hydraulic-press':
          return { x: (this.rng() - 0.5) * 60, y: ARENA_RADIUS * 0.16 };
        case 'gear-crusher':
          return { x: (this.rng() - 0.5) * 36, y: -ARENA_RADIUS * 0.42 };
        case 'v-twin-engine':
          return { x: (this.rng() > 0.5 ? 1 : -1) * 58, y: -ARENA_RADIUS * 0.14 };
        case 'stamp-mill':
          return { x: (this.rng() - 0.5) * 130, y: ARENA_RADIUS * 0.24 };
        case 'giant-scissors':
          return { x: ARENA_RADIUS * 0.22 + (this.rng() - 0.5) * 40, y: ARENA_RADIUS * 0.14 };
        case 'trip-hammer':
          return { x: ARENA_RADIUS * 0.36 + (this.rng() - 0.5) * 32, y: ARENA_RADIUS * 0.34 };
        case 'giant-metronome':
          return { x: (this.rng() > 0.5 ? 1 : -1) * ARENA_RADIUS * 0.48, y: ARENA_RADIUS * 0.16 };
        case 'guillotine':
          return { x: (this.rng() - 0.5) * 90, y: ARENA_RADIUS * 0.28 };
      }
    } else {
      switch (this.params.nexusMachine) {
        case 'c-press':
          return { x: (this.rng() - 0.5) * 46, y: ARENA_RADIUS * 0.04 };
        case 'quad-smash':
          return { x: (this.rng() - 0.5) * 60, y: (this.rng() - 0.5) * 60 };
        case 'pipe-and-fork':
          return { x: (this.rng() - 0.5) * 42, y: ARENA_RADIUS * 0.1 };
        case 'big-press':
          return { x: (this.rng() - 0.5) * 80, y: ARENA_RADIUS * 0.22 };
        case 'chevrons':
          return { x: (this.rng() - 0.5) * 70, y: -ARENA_RADIUS * 0.04 };
        case 'the-hawk':
          return { x: (this.rng() - 0.5) * 55, y: ARENA_RADIUS * 0.18 };
        case 'beat-hooks':
          return { x: (this.rng() - 0.5) * 45, y: ARENA_RADIUS * 0.12 };
        case 'wall-arms':
          return { x: (this.rng() - 0.5) * 80, y: ARENA_RADIUS * 0.16 };
        default:
          return { x: (this.rng() - 0.5) * 75, y: -ARENA_RADIUS * 0.18 + (this.rng() - 0.5) * 45 };
      }
    }
    return { x: 0, y: 0 };
  }

  private spawnInitialBall(index: number, total: number): void {
    const pref = this.getMachinePreferredSpawn();
    const spread = total > 1 ? 26 : 0;
    const angle = (index / Math.max(1, total)) * Math.PI * 2;
    const tx = pref.x + Math.cos(angle) * spread;
    const ty = pref.y + Math.sin(angle) * spread;
    const spot = this.findSafeSpawnSpot(tx, ty);
    const vx = (this.rng() - 0.5) * 145;
    const vy = (this.rng() - 0.5) * 65 - 20;
    this.balls.push(this.createBall(spot.x, spot.y, vx, vy, index));
  }

  private findSafeSpawnSpot(tx: number, ty: number): Vec2 {
    const r = this.params.ballRadius;
    const test = (x: number, y: number): boolean => {
      if (!isPointInsideArena(x, y, this.arena)) return false;
      if (this.arena.isExactCircle && Math.hypot(x, y) > this.arena.radius - r - 4) return false;
      for (const c of this.currentFrame.colliders) {
        const hit = this.collideBallCollider(x, y, r + 3, c);
        if (hit) return false;
      }
      return true;
    };
    if (test(tx, ty)) return { x: tx, y: ty };
    for (let rad = 14; rad <= 170; rad += 14) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = tx + Math.cos(a) * rad;
        const y = ty + Math.sin(a) * rad;
        if (test(x, y)) return { x, y };
      }
    }
    return { x: 0, y: -ARENA_RADIUS * 0.25 };
  }

  private createBall(x: number, y: number, vx: number, vy: number, colorIdx: number, grace = 0): SimBall {
    const colors = PALETTES[this.params.palette].colors;
    const idx = ((colorIdx % colors.length) + colors.length) % colors.length;
    return {
      id: this.nextBallId++,
      x,
      y,
      vx,
      vy,
      r: this.params.ballRadius,
      color: colors[idx],
      colorIdx: idx,
      age: grace > 0 ? 0 : 0.2,
      grace,
      spawnPop: grace > 0 ? 0.35 : 1,
      angle: this.rng() * Math.PI * 2,
      spin: (this.rng() - 0.5) * 6,
      compression: 0,
      crushNx: 0,
      crushNy: 1,
      wasHighPinch: false,
      hasOpposingPair: false,
      oppAx: 0,
      oppAy: 0,
      oppBx: 0,
      oppBy: 0,
      supX: 0,
      supY: 0,
      supPen: 0,
      supGroup: -999,
      supMoving: false,
      supDepth: 0,
    };
  }

  private buildCrackLines(): void {
    this.cracks = [];
    const groups = this.arena.shardGroups;
    for (let i = 0; i < groups.length; i++) {
      const poly = groups[i];
      if (poly.length < 4) continue;
      // Crack goes right along seam from inner point poly[0] to outer point poly[poly.length-1] with jagged midpoint
      const p0 = poly[0];
      const p1 = poly[poly.length - 1];
      const mx = (p0.x + p1.x) * 0.5 + (this.rng() - 0.5) * 6;
      const my = (p0.y + p1.y) * 0.5 + (this.rng() - 0.5) * 6;
      const qx = p0.x * 0.3 + p1.x * 0.7 + (this.rng() - 0.5) * 5;
      const qy = p0.y * 0.3 + p1.y * 0.7 + (this.rng() - 0.5) * 5;
      this.cracks.push({
        segIdx: i,
        pts: [p0, { x: mx, y: my }, { x: qx, y: qy }, p1],
        threshold: 0.32 + this.rng() * 0.58,
      });
    }
  }

  private evalMachine(t: number, pressureNorm: number): MachineFrame {
    if (this.params.mode === 'splitworks') {
      return buildSplitworksMachineFrame(this.params.splitworksMachine || 'hydraulic-press', t, ARENA_RADIUS, pressureNorm);
    }
    return buildNexusMachineFrame(this.params.nexusMachine || 'c-press', t, ARENA_RADIUS, pressureNorm);
  }

  private cachePrevColliders(list: KinematicCollider[]): void {
    this.prevColliderMap.clear();
    for (const c of list) {
      this.prevColliderMap.set(c.id, {
        ...c,
      });
    }
  }

  private computeMachineArea(list: KinematicCollider[]): number {
    let area = 0;
    for (const c of list) {
      if (c.kind === 'box') {
        area += (c.hx || 0) * (c.hy || 0) * 4;
      } else if (c.kind === 'circle') {
        area += Math.PI * (c.r || 0) * (c.r || 0);
      } else if (c.kind === 'capsule') {
        const len = Math.hypot((c.bx || 0) - (c.ax || 0), (c.by || 0) - (c.ay || 0));
        const r = c.r || 0;
        area += len * r * 2 + Math.PI * r * r;
      } else if (c.kind === 'polygon' && c.verts) {
        let s = 0;
        for (let i = 0; i < c.verts.length; i++) {
          const a = c.verts[i];
          const b = c.verts[(i + 1) % c.verts.length];
          s += a.x * b.y - b.x * a.y;
        }
        area += Math.abs(s) * 0.5;
      }
    }
    // Cap at 52% of arena so overlapping/complex decor colliders never distort free-area math
    return Math.min(this.arena.area * 0.52, area * 0.85);
  }

  public triggerPlatformBurst(): void {
    if (this.isBurst) return;
    this.isBurst = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.burstTime = this.elapsed;
    this.burstBallCount = this.balls.length;
    this.burstPressureMPa = Math.max(this.pressureMPa, 38.4);
    this.ringStress = 1;
    this.burstFlash = 1.0;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.shakeIntensity = 26;
    this.slowMoTimer = 0.88;
    this.slowMoFactor = 0.24;

    // Evaluate Splitworks end checks
    this.sixChecks.burstInWindow = this.elapsed >= 14 && this.elapsed <= 30;
    const diff = this.params.targetQuestionCount - this.balls.length;
    this.sixChecks.stoppedShortOfTarget = diff >= 1 && diff <= Math.max(120, this.params.targetQuestionCount * 0.14);

    if (!this.params.headless) {
      soundEngine.playPlatformBurst();
    }

    // Turn every single arena flange chunk into a rigid flying steel shard!
    this.shards = [];
    for (let i = 0; i < this.arena.shardGroups.length; i++) {
      const poly = this.arena.shardGroups[i];
      let cx = 0,
        cy = 0;
      for (const p of poly) {
        cx += p.x;
        cy += p.y;
      }
      cx /= poly.length;
      cy /= poly.length;
      const localVerts = poly.map((p) => ({ x: p.x - cx, y: p.y - cy }));
      const dist = Math.hypot(cx, cy) || 1;
      const dirX = cx / dist;
      const dirY = cy / dist;
      const speed = 320 + this.rng() * 380;
      const tangX = -dirY;
      const tangY = dirX;
      const tangVel = (this.rng() - 0.5) * 160;
      const bolt = this.arena.boltPositions[i];

      this.shards.push({
        cx,
        cy,
        vx: dirX * speed + tangX * tangVel,
        vy: dirY * speed + tangY * tangVel - 80,
        angle: 0,
        omega: (this.rng() - 0.5) * 11,
        localVerts,
        hotEdge: 1,
        boltOffset: bolt ? { x: bolt.x - cx, y: bolt.y - cy } : undefined,
      });

      // Spawn hot welding sparks & flying hex bolts at every fracture seam!
      if (!this.params.headless) {
        const seam = poly[0];
        for (let s = 0; s < 5; s++) {
          const sa = Math.atan2(dirY, dirX) + (this.rng() - 0.5) * 1.1;
          const sp = 240 + this.rng() * 540;
          this.particles.push({
            x: seam.x,
            y: seam.y,
            vx: Math.cos(sa) * sp,
            vy: Math.sin(sa) * sp,
            size: 2.2 + this.rng() * 3.2,
            color: s % 2 === 0 ? '#fde047' : '#fb923c',
            life: 0.45 + this.rng() * 0.55,
            maxLife: 1.0,
            kind: 'spark',
            angle: sa,
            spin: 0,
          });
        }
        if (i % 2 === 0 && bolt) {
          this.particles.push({
            x: bolt.x,
            y: bolt.y,
            vx: dirX * (520 + this.rng() * 280),
            vy: dirY * (520 + this.rng() * 280) - 120,
            size: 5,
            color: '#cbd5e1',
            life: 1.4,
            maxLife: 1.4,
            kind: 'bolt',
            angle: this.rng() * 6,
            spin: (this.rng() - 0.5) * 20,
          });
        }
      }
    }

    // Violently vent stored compression energy into all contained balls!
    for (const b of this.balls) {
      const dist = Math.hypot(b.x, b.y) || 1;
      const nx = b.x / dist;
      const ny = b.y / dist;
      const radialFactor = 0.45 + (dist / ARENA_RADIUS) * 0.85;
      const blast = (210 + this.rng() * 380) * radialFactor;
      b.vx += nx * blast + (this.rng() - 0.5) * 130;
      b.vy += ny * blast - 65 + (this.rng() - 0.5) * 130;
      b.compression = 0;
      b.hasOpposingPair = false;
    }

    if (!this.params.headless) {
      this.shockwaves.push(
        { x: 0, y: 0, r: ARENA_RADIUS * 0.88, maxR: ARENA_RADIUS * 2.5, color: '#fef08a', life: 0.55, maxLife: 0.55, lineWidth: 11 },
        { x: 0, y: 0, r: ARENA_RADIUS * 0.72, maxR: ARENA_RADIUS * 2.1, color: '#f97316', life: 0.72, maxLife: 0.72, lineWidth: 6 }
      );
    }
  }

  public step(rawDt: number): void {
    const dtBase = Math.min(0.025, Math.max(0.001, rawDt));

    // Dramatic slow-mo curve right after platform shatters!
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dtBase);
      const u = 1 - this.slowMoTimer / 0.88;
      this.slowMoFactor = 0.24 + 0.76 * (u * u);
    } else {
      this.slowMoFactor = 1;
    }

    const dt = dtBase * this.slowMoFactor;
    if (!this.isBurst) {
      this.elapsed += dt;
    }

    const prevMachineTime = this.machineTime;
    this.machineTime += dt * this.params.machineSpeed * (this.isBurst ? 0.28 : 1);

    // Evaluate new machine kinematics & compute exact velocities against previous frame
    const nextFrame = this.evalMachine(this.machineTime, Math.min(1, this.ringStress));
    const frameDt = Math.max(1e-5, this.machineTime - prevMachineTime) / Math.max(0.05, this.params.machineSpeed);
    const invDt = 1 / Math.max(0.002, frameDt);

    for (const c of nextFrame.colliders) {
      const prev = this.prevColliderMap.get(c.id);
      if (prev) {
        c.px = prev.x;
        c.py = prev.y;
        c.pAngle = prev.angle;
        c.vx = (c.x - prev.x) * invDt;
        c.vy = (c.y - prev.y) * invDt;
        let da = c.angle - prev.angle;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        c.omega = da * invDt;
        if (c.kind === 'capsule') {
          c.pax = prev.ax ?? c.ax;
          c.pay = prev.ay ?? c.ay;
          c.pbx = prev.bx ?? c.bx;
          c.pby = prev.by ?? c.by;
        }
      } else {
        c.px = c.x;
        c.py = c.y;
        c.pAngle = c.angle;
        c.pax = c.ax;
        c.pay = c.ay;
        c.pbx = c.bx;
        c.pby = c.by;
      }
    }
    this.currentFrame = nextFrame;

    // Trigger subtle industrial slam audio on peak closure strokes
    const si = nextFrame.strokeImpact || 0;
    if (!this.params.headless && this.params.machineSounds && !this.isBurst && si > 0.72 && this.prevStrokeImpact <= 0.72) {
      soundEngine.playMachineSlam(si);
      this.shakeIntensity = Math.max(this.shakeIntensity, 2.2 * si);
    }
    this.prevStrokeImpact = si;

    const sdt = dt / SUBSTEPS;
    const gravity = this.params.gravity;
    const restitution = this.params.restitution;
    const balls = this.balls;
    const nBalls = balls.length;

    // Per-frame peak pinch accumulator across substeps
    const frameCrushPower = new Float32Array(nBalls);
    const frameCrushNx = new Float32Array(nBalls);
    const frameCrushNy = new Float32Array(nBalls);
    const frameHasPair = new Uint8Array(nBalls);
    this.wallForceAccum = 0;

    // Decay segment local heat/stress
    for (let i = 0; i < this.segmentStress.length; i++) {
      this.segmentStress[i] *= 0.9;
    }

    // ────────────── SUB-STEPPED RIGID-BODY PHYSICS ──────────────
    for (let s = 0; s < SUBSTEPS; s++) {
      const alpha = (s + 1) / SUBSTEPS;

      // 1. Integrate gravity, mild air drag, spin, age
      for (let i = 0; i < nBalls; i++) {
        const b = balls[i];
        b.vy += gravity * sdt;
        // Very light drag keeps dense packs physically stable without killing bounce
        const drag = this.isBurst ? 0.9992 : 0.9988;
        b.vx *= drag;
        b.vy *= drag;
        // Speed clamp prevents numerical explosions inside super-tight gaps
        const spdSq = b.vx * b.vx + b.vy * b.vy;
        const maxSpd = this.isBurst ? 1350 : 920;
        if (spdSq > maxSpd * maxSpd) {
          const inv = maxSpd / Math.sqrt(spdSq);
          b.vx *= inv;
          b.vy *= inv;
        }
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        b.angle += b.spin * sdt;
        b.age += sdt;
        if (b.grace > 0) b.grace = Math.max(0, b.grace - sdt);
        if (b.spawnPop < 1) b.spawnPop = Math.min(1, b.spawnPop + sdt * 7.5);

        // Reset substep direct contact recorder & support chain
        this.contactCount[i] = 0;
        b.supGroup = -999;
        b.supPen = 0;
        b.supX = 0;
        b.supY = 0;
        b.supMoving = false;
        b.supDepth = 0;
      }

      // 2. Interpolated Machine Collider Contacts (Swept precision!)
      const colliders = nextFrame.colliders;
      for (let ci = 0; ci < colliders.length; ci++) {
        const c = colliders[ci];
        const ix = (c.px ?? c.x) + (c.x - (c.px ?? c.x)) * alpha;
        const iy = (c.py ?? c.y) + (c.y - (c.py ?? c.y)) * alpha;
        let da = c.angle - (c.pAngle ?? c.angle);
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        const iAngle = (c.pAngle ?? c.angle) + da * alpha;

        // Temporary view values for substep
        const ox = c.x, oy = c.y, oa = c.angle;
        const oax = c.ax, oay = c.ay, obx = c.bx, oby = c.by;
        c.x = ix;
        c.y = iy;
        c.angle = iAngle;
        if (c.kind === 'capsule') {
          c.ax = (c.pax ?? oax!) + (oax! - (c.pax ?? oax!)) * alpha;
          c.ay = (c.pay ?? oay!) + (oay! - (c.pay ?? oay!)) * alpha;
          c.bx = (c.pbx ?? obx!) + (obx! - (c.pbx ?? obx!)) * alpha;
          c.by = (c.pby ?? oby!) + (oby! - (c.pby ?? oby!)) * alpha;
        }

        for (let i = 0; i < nBalls; i++) {
          const b = balls[i];
          const hit = this.collideBallCollider(b.x, b.y, b.r, c);
          if (!hit) continue;

          const { nx, ny, pen, cpx, cpy } = hit;
          // Surface velocity at contact point
          const svx = c.vx - c.omega * (cpy - c.y);
          const svy = c.vy + c.omega * (cpx - c.x);

          // Relative velocity of ball w.r.t. surface along inward normal (obstacle -> ball)
          const rvx = b.vx - svx;
          const rvy = b.vy - svy;
          const vn = rvx * nx + rvy * ny; // negative means actively closing/approaching!
          const closing = Math.max(0, -vn);

          // Record direct solid contact BEFORE separating!
          this.pushContact(i, nx, ny, pen, c.groupId, c.isMoving, closing);

          // Update strongest direct rigid support for pressure-chain propagation
          if (pen > b.supPen) {
            b.supPen = pen;
            b.supX = nx;
            b.supY = ny;
            b.supGroup = c.groupId;
            b.supMoving = c.isMoving;
            b.supDepth = 1;
          }

          // Positional separation (leave tiny fraction when intensely trapped? No, separate cleanly — next jaw pushes back revealing exact opposing penetration!)
          b.x += nx * pen;
          b.y += ny * pen;

          // Velocity impulse + realistic steel rolling friction
          if (vn < 0) {
            const e = c.isMoving ? Math.min(0.68, restitution) : restitution * 0.88;
            const j = -(1 + e) * vn;
            b.vx += nx * j;
            b.vy += ny * j;

            // Tangential slip + spin transfer
            const tx = -ny;
            const ty = nx;
            const vt = rvx * tx + rvy * ty;
            b.vx -= tx * vt * 0.08;
            b.vy -= ty * vt * 0.08;
            b.spin += (vt / Math.max(4, b.r)) * 0.14;
          }
        }

        // Restore end-of-frame collider coordinates
        c.x = ox;
        c.y = oy;
        c.angle = oa;
        c.ax = oax;
        c.ay = oay;
        c.bx = obx;
        c.by = oby;
      }

      // 3. Arena Containment Contacts (only BEFORE platform burst!)
      if (!this.isBurst) {
        this.resolveArenaWalls(balls, nBalls, restitution);
      }

      // 4. Spatial-Hash Ball-Ball Collisions + 2-Pass Backed Pressure Propagation!
      if (nBalls > 1) {
        this.resolveBallBallAndPressure(balls, nBalls, restitution);
      }

      // 5. Re-clamp strictly inside arena wall after ball-ball push (prevents ANY ball tunneling out when packed tightly!)
      if (!this.isBurst) {
        this.resolveArenaWalls(balls, nBalls, restitution * 0.35);
      }

      // 6. STRICT OPPOSING-NORMAL SQUEEZE EVALUATION ON EVERY BALL!
      if (!this.isBurst) {
        const rRef = this.params.ballRadius;
        for (let i = 0; i < nBalls; i++) {
          const b = balls[i];
          if (b.grace > 0 || b.age < 0.1) continue;
          const cnt = this.contactCount[i];
          if (cnt < 2) continue;

          const base = i * MAX_CONTACTS_PER_BALL;
          let bestScore = 0;
          let bestAx = 0, bestAy = 0, bestBx = 0, bestBy = 0;

          for (let a = 0; a < cnt; a++) {
            const cA = this.contacts[base + a];
            for (let k = a + 1; k < cnt; k++) {
              const cB = this.contacts[base + k];

              // RULE 1: Must be TWO DISTINCT solid bodies (a single wall corner or same moving piece NEVER crushes!)
              if (cA.groupId === cB.groupId) continue;

              // RULE 2: At least ONE side MUST be an actively moving machine crusher (wall-only or passive gravity NEVER pops!)
              if (!cA.isMoving && !cB.isMoving) continue;

              // RULE 3: STRICT OPPOSING NORMALS! Angle between contact normals MUST be > ~125° (dot < -0.58)
              const dot = cA.nx * cB.nx + cA.ny * cB.ny;
              if (dot > -0.58) continue;

              // RULE 4: Genuine combined geometric overlap (gap is physically smaller than ball diameter!)
              const sumPen = cA.pen + cB.pen;
              const minPen = Math.min(cA.pen, cB.pen);
              // Both opposing sides must genuinely be bearing load (not a hair's-breadth graze!)
              if (minPen < 0.045) continue;

              const alignment = (-dot - 0.52) / 0.48; // 0..1 (1 = perfect 180° head-on anvil crush!)
              const closingBoost = 1 + Math.min(1.5, (cA.closing + cB.closing) / 280);
              const score = (sumPen / Math.max(4, rRef)) * alignment * closingBoost;

              if (score > bestScore) {
                bestScore = score;
                bestAx = cA.nx;
                bestAy = cA.ny;
                bestBx = cB.nx;
                bestBy = cB.ny;
              }
            }
          }

          if (bestScore > frameCrushPower[i]) {
            frameCrushPower[i] = bestScore;
            // Average crush axis from A -> B
            let ax = bestAx - bestBx;
            let ay = bestAy - bestBy;
            const al = Math.hypot(ax, ay) || 1;
            frameCrushNx[i] = ax / al;
            frameCrushNy[i] = ay / al;
            frameHasPair[i] = 1;
            b.oppAx = bestAx;
            b.oppAy = bestAy;
            b.oppBx = bestBx;
            b.oppBy = bestBy;
          }
        }
      }
    } // end substeps

    // ────────────── ELASTIC COMPRESSION INTEGRATION & SPLITTING ──────────────
    const toSplit: number[] = [];
    let pinchedCount = 0;
    let peakComp = 0;
    const thresh = this.params.pinchThreshold; // default 1.0

    for (let i = 0; i < nBalls; i++) {
      const b = balls[i];
      if (!this.isBurst && frameHasPair[i] === 1 && frameCrushPower[i] > 0.018 * thresh) {
        // Real opposing pinch active! Ball visibly flattens perpendicular to (crushNx, crushNy)!
        const gain = frameCrushPower[i] * (4.2 / thresh);
        b.compression = Math.min(1.15, b.compression + Math.max(0.085, gain));
        b.crushNx = frameCrushNx[i];
        b.crushNy = frameCrushNy[i];
        b.hasOpposingPair = true;
        pinchedCount++;
        if (b.compression > 0.42) {
          b.wasHighPinch = true;
        }
        if (b.compression >= 1.0) {
          toSplit.push(i);
        }
      } else {
        // Not pinched! Elastic sphere springs cleanly back to round!
        b.hasOpposingPair = false;
        b.compression = Math.max(0, b.compression - dt * 6.8);
        if (b.wasHighPinch && b.compression < 0.08) {
          // Ball genuinely got squeezed hard (>42%) and SLIPPED OUT ALIVE!
          b.wasHighPinch = false;
          this.sixChecks.luckyEscape = true;
          this.sixChecks.luckyEscapeCount++;
        }
      }
      if (b.compression > peakComp) peakComp = b.compression;
    }

    this.pinchedNow = pinchedCount;
    this.maxCompression = Math.min(1, peakComp);

    // Execute splits for genuinely crushed balls (iterate backwards to allow clean removal/replacement)
    if (toSplit.length > 0 && !this.isBurst) {
      const splitCount = Math.max(2, Math.min(5, this.params.splitCount));
      // Limit simultaneous spawns per frame for rhythmic, crunchy exponential build-up
      const maxCrushesThisFrame = balls.length < 30 ? 4 : balls.length < 180 ? 8 : 14;
      let processed = 0;
      const newChildren: SimBall[] = [];

      for (let idx = toSplit.length - 1; idx >= 0; idx--) {
        if (processed >= maxCrushesThisFrame) break;
        const bi = toSplit[idx];
        const parent = balls[bi];
        processed++;
        this.totalCrushes++;

        // Track Splitworks 6-check timing metrics
        if (this.sixChecks.firstCrushTime === null) {
          this.sixChecks.firstCrushTime = this.elapsed;
          this.sixChecks.firstCrushInWindow = this.elapsed >= 0.1 && this.elapsed <= 1.6;
        }
        const gap = this.elapsed - this.lastCrushTime;
        if (gap > this.sixChecks.maxSilence) {
          this.sixChecks.maxSilence = gap;
          this.sixChecks.maxSilenceOk = gap <= 2.6;
        }
        this.lastCrushTime = this.elapsed;

        // Visual sparks / shockwaves + tactile pop sound!
        if (!this.params.headless) {
          this.spawnCrushEffect(parent.x, parent.y, parent.crushNx, parent.crushNy, parent.color);
          const density = Math.min(1, balls.length / 700);
          soundEngine.playPop(this.params.popSound, density);
          this.shakeIntensity = Math.max(this.shakeIntensity, balls.length < 40 ? 2.4 : 1.15);
          this.impactFlashes.push({ x: parent.x, y: parent.y, life: 0.14, r: parent.r * 2.1 });
        }

        // Remove parent via swap-pop? Careful: toSplit is strictly descending, so swap-pop with tail works safely!
        const lastIdx = balls.length - 1;
        balls[bi] = balls[lastIdx];
        balls.pop();

        // Spawn `splitCount` daughter balls ejected TANGENTIALLY out of the pinching jaws!
        const tx = -parent.crushNy;
        const ty = parent.crushNx;
        const colors = PALETTES[this.params.palette].colors;

        const canAdd = Math.max(1, Math.min(splitCount, MAX_BALLS - (balls.length + newChildren.length)));
        for (let k = 0; k < canAdd; k++) {
          const sign = k % 2 === 0 ? 1 : -1;
          const fan = (Math.floor(k / 2) + 0.55) * sign;
          const ejectSpeed = 165 + this.rng() * 145;
          const jitterA = (this.rng() - 0.5) * 0.42;
          const dirX = tx * sign * Math.cos(jitterA) - ty * sign * Math.sin(jitterA);
          const dirY = tx * sign * Math.sin(jitterA) + ty * sign * Math.cos(jitterA);

          let sx = parent.x + tx * fan * (parent.r * 0.72);
          let sy = parent.y + ty * fan * (parent.r * 0.72);

          // Keep newly spawned daughter safely inside circular arena bounds
          if (this.arena.isExactCircle) {
            const d = Math.hypot(sx, sy);
            const maxD = this.arena.radius - parent.r - 2;
            if (d > maxD && d > 0.001) {
              sx = (sx / d) * maxD;
              sy = (sy / d) * maxD;
            }
          } else if (!isPointInsideArena(sx, sy, this.arena)) {
            sx = parent.x * 0.94;
            sy = parent.y * 0.94;
          }

          // Subtle hue progression per split feels super satisfying
          const nextColorIdx = (parent.colorIdx + k + (this.rng() > 0.55 ? 1 : 0)) % colors.length;
          const child = this.createBall(
            sx,
            sy,
            dirX * ejectSpeed + (this.rng() - 0.5) * 45,
            dirY * ejectSpeed - 35 + (this.rng() - 0.5) * 45,
            nextColorIdx,
            0.38 // 380ms birth grace so daughters physically escape the closing jaw before next stroke!
          );
          newChildren.push(child);
        }
      }

      for (const ch of newChildren) {
        balls.push(ch);
      }

      // If chamber is ALREADY deeply packed, every extra split sends an expansion shockwave into ringStress!
      if (this.fillRatio > 0.56) {
        this.ringStress += processed * (0.0048 / Math.max(0.5, this.params.ringStrength));
      }
    }

    // Track Splitworks Check #2 (4+ balls by 5s) & ongoing silence gap
    if (!this.isBurst) {
      if (this.elapsed >= 5.0 && this.sixChecks.ballsAt5s === null) {
        this.sixChecks.ballsAt5s = balls.length;
        this.sixChecks.fourBallsBy5s = balls.length >= 4;
      }
      const ongoingSilence = this.elapsed - this.lastCrushTime;
      if (ongoingSilence > this.sixChecks.maxSilence && this.elapsed > 1.2) {
        this.sixChecks.maxSilence = ongoingSilence;
        this.sixChecks.maxSilenceOk = ongoingSilence <= 2.6;
      }
    }

    // ────────────── PACKING FILL RATIO, WALL PRESSURE & PLATFORM BURST ──────────────
    const ballArea = balls.length * Math.PI * this.params.ballRadius * this.params.ballRadius;
    const freeArea = Math.max(this.arena.area * 0.42, this.arena.area - this.machineOccupiedArea);
    this.fillRatio = ballArea / freeArea;

    if (!this.isBurst) {
      // Combine actual radial wall impulse + physical packing density into industrial MPa pressure!
      const rawWallMPa = this.wallForceAccum * 0.00052;
      const packingMPa = Math.max(0, this.fillRatio - 0.15) * 34 + Math.pow(Math.max(0, this.fillRatio - 0.5), 2) * 145;
      const targetMPa = Math.min(85, rawWallMPa + packingMPa + pinchedCount * 0.35);
      this.smoothedPressure += (targetMPa - this.smoothedPressure) * Math.min(1, dt * 6);
      this.pressureMPa = this.smoothedPressure;

      const strength = Math.max(0.55, this.params.ringStrength);

      if (this.params.burstMode === 'physics') {
        // Real structural ring fatigue & burst when balls genuinely pack tight and cannot fit!
        const criticalFill = 0.64 * (0.76 + strength * 0.28); // ~0.62 to ~0.82 packing ratio
        const densityStress = Math.max(0, (this.fillRatio - 0.25) / (criticalFill - 0.25));

        if (this.fillRatio > criticalFill * 0.72) {
          // Over-pressurized packed balls hammer fractures open!
          const overloadRate = (this.fillRatio / criticalFill - 0.7) * (0.34 / strength) + (pinchedCount * 0.0022) / strength;
          this.ringStress = Math.max(this.ringStress, densityStress * 0.74);
          this.ringStress += Math.max(0, overloadRate) * dt;
        } else {
          this.ringStress = Math.max(this.ringStress * 0.996, densityStress * 0.62);
        }

        // Hard overflow burst if packed near absolute 2D jamming limit or MAX_BALLS!
        if (this.fillRatio >= criticalFill * 1.12 || balls.length >= MAX_BALLS - 4) {
          this.ringStress = Math.max(this.ringStress, 1.0);
        }
      } else if (this.params.burstMode === 'count') {
        const ratio = balls.length / Math.max(20, this.params.burstBallLimit);
        this.ringStress = Math.min(1, ratio);
        if (balls.length >= this.params.burstBallLimit) {
          this.ringStress = 1;
        }
      } else {
        // time mode
        const ratio = this.elapsed / Math.max(4, this.params.burstTimeLimit);
        this.ringStress = Math.min(1, Math.max(ratio, this.fillRatio > 0.88 ? 0.95 : 0));
        if (this.elapsed >= this.params.burstTimeLimit || balls.length >= MAX_BALLS - 4) {
          this.ringStress = 1;
        }
      }

      // High-stress micro-shake, bolt pings & warning creak sounds right before explosion!
      if (!this.params.headless && this.ringStress > 0.58) {
        const sNorm = (this.ringStress - 0.58) / 0.42;
        this.shakeIntensity = Math.max(this.shakeIntensity, sNorm * 4.2);
        if (sNorm > 0.25) {
          soundEngine.playStressCreak(sNorm);
        }
        // Emit micro-sparks from random cracked seams!
        if (this.rng() < sNorm * 0.65 && this.cracks.length > 0) {
          const cr = this.cracks[Math.floor(this.rng() * this.cracks.length)];
          const p = cr.pts[cr.pts.length - 1];
          const a = Math.atan2(p.y, p.x) + (this.rng() - 0.5) * 0.8;
          const sp = 110 + this.rng() * 190;
          this.particles.push({
            x: p.x,
            y: p.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            size: 1.8 + this.rng() * 1.8,
            color: sNorm > 0.7 ? '#fef08a' : '#fb923c',
            life: 0.28 + this.rng() * 0.22,
            maxLife: 0.5,
            kind: 'spark',
            angle: a,
            spin: 0,
          });
        }
        // Snap a few outer steel rivets off right before total failure!
        if (sNorm > 0.6 && this.poppedBolts.size < 6 && this.rng() < 0.08) {
          const bi = Math.floor(this.rng() * this.arena.boltPositions.length);
          if (!this.poppedBolts.has(bi)) {
            this.poppedBolts.add(bi);
            const bp = this.arena.boltPositions[bi];
            const len = Math.hypot(bp.x, bp.y) || 1;
            this.particles.push({
              x: bp.x,
              y: bp.y,
              vx: (bp.x / len) * 290,
              vy: (bp.y / len) * 290 - 80,
              size: 4.5,
              color: '#f59e0b',
              life: 0.9,
              maxLife: 0.9,
              kind: 'bolt',
              angle: 0,
              spin: 16,
            });
          }
        }
      }

      if (this.ringStress >= 1.0) {
        this.triggerPlatformBurst();
      }
    } else {
      // Update shattered flying steel arena ring shards!
      this.pressureMPa *= 0.92;
      for (const sh of this.shards) {
        sh.vy += gravity * 0.85 * dt;
        sh.cx += sh.vx * dt;
        sh.cy += sh.vy * dt;
        sh.angle += sh.omega * dt;
        sh.hotEdge = Math.max(0, sh.hotEdge - dt * 0.55);
      }
      // Cull balls far off-screen after explosion to stay smooth
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        if (Math.abs(b.x) > 1400 || b.y > 1600 || b.y < -1400) {
          balls[i] = balls[balls.length - 1];
          balls.pop();
        }
      }
    }

    // ────────────── UPDATE PARTICLES, SHOCKWAVES & CAMERA SHAKE ──────────────
    if (!this.params.headless) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles[i] = this.particles[this.particles.length - 1];
          this.particles.pop();
          continue;
        }
        if (p.kind === 'bubble' || p.kind === 'steam') {
          p.vy -= 90 * dt;
          p.vx *= 0.96;
          p.vy *= 0.96;
          if (p.kind === 'steam') p.size += dt * 16;
        } else if (p.kind !== 'arc') {
          p.vy += (p.kind === 'confetti' ? 180 : 480) * dt;
          p.vx *= p.kind === 'confetti' ? 0.96 : 0.99;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        if (sw.life <= 0) {
          this.shockwaves[i] = this.shockwaves[this.shockwaves.length - 1];
          this.shockwaves.pop();
          continue;
        }
        const prog = 1 - sw.life / sw.maxLife;
        sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 8 + prog * 0.08);
      }

      for (let i = this.impactFlashes.length - 1; i >= 0; i--) {
        this.impactFlashes[i].life -= dtBase;
        if (this.impactFlashes[i].life <= 0) {
          this.impactFlashes.splice(i, 1);
        }
      }

      this.burstFlash = Math.max(0, this.burstFlash - dtBase * 2.4);
      this.shakeIntensity *= Math.pow(0.015, dtBase);
      if (this.shakeIntensity > 0.15) {
        this.shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
        this.shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      } else {
        this.shakeX = 0;
        this.shakeY = 0;
        this.shakeIntensity = 0;
      }
    }

    // Store end-of-frame collider transforms for next frame's exact velocity
    this.cachePrevColliders(nextFrame.colliders);
  }

  private pushContact(ballIdx: number, nx: number, ny: number, pen: number, groupId: number, isMoving: boolean, closing: number): void {
    const cnt = this.contactCount[ballIdx];
    const base = ballIdx * MAX_CONTACTS_PER_BALL;
    // Merge similar-normal contact from the exact same rigid group (keep larger pen)
    for (let k = 0; k < cnt; k++) {
      const ex = this.contacts[base + k];
      if (ex.groupId === groupId && ex.nx * nx + ex.ny * ny > 0.85) {
        if (pen > ex.pen) {
          ex.nx = nx;
          ex.ny = ny;
          ex.pen = pen;
          ex.closing = Math.max(ex.closing, closing);
          ex.isMoving = ex.isMoving || isMoving;
        }
        return;
      }
    }
    if (cnt < MAX_CONTACTS_PER_BALL) {
      const slot = this.contacts[base + cnt];
      slot.nx = nx;
      slot.ny = ny;
      slot.pen = pen;
      slot.groupId = groupId;
      slot.isMoving = isMoving;
      slot.closing = closing;
      this.contactCount[ballIdx] = cnt + 1;
    } else {
      // Replace weakest non-moving slot if incoming is stronger
      let minIdx = 0;
      let minPen = this.contacts[base].pen;
      for (let k = 1; k < MAX_CONTACTS_PER_BALL; k++) {
        if (this.contacts[base + k].pen < minPen) {
          minPen = this.contacts[base + k].pen;
          minIdx = k;
        }
      }
      if (pen > minPen) {
        const slot = this.contacts[base + minIdx];
        slot.nx = nx;
        slot.ny = ny;
        slot.pen = pen;
        slot.groupId = groupId;
        slot.isMoving = isMoving;
        slot.closing = closing;
      }
    }
  }

  private resolveArenaWalls(balls: SimBall[], nBalls: number, restitution: number): void {
    const arena = this.arena;
    const shardLen = Math.max(1, arena.shardGroups.length);

    if (arena.isExactCircle) {
      const R = arena.radius;
      for (let i = 0; i < nBalls; i++) {
        const b = balls[i];
        const maxD = R - b.r;
        const dSq = b.x * b.x + b.y * b.y;
        if (dSq > maxD * maxD) {
          const d = Math.sqrt(dSq) || 1;
          const pen = d - maxD;
          // Inward unit normal pointing toward arena center
          const nx = -b.x / d;
          const ny = -b.y / d;
          const vn = b.vx * nx + b.vy * ny;
          const closing = Math.max(0, -vn);

          this.pushContact(i, nx, ny, pen, -1, false, closing);
          if (pen > b.supPen) {
            b.supPen = pen;
            b.supX = nx;
            b.supY = ny;
            b.supGroup = -1;
            b.supMoving = false;
            b.supDepth = 1;
          }

          b.x = (-nx) * maxD;
          b.y = (-ny) * maxD;

          if (vn < 0) {
            const imp = -(1 + restitution) * vn;
            b.vx += nx * imp;
            b.vy += ny * imp;
            this.wallForceAccum += closing + pen * 55;
            const ang = Math.atan2(b.y, b.x) + Math.PI / 2;
            const normA = ((ang / (Math.PI * 2)) % 1 + 1) % 1;
            const segIdx = Math.floor(normA * shardLen) % shardLen;
            this.segmentStress[segIdx] = Math.min(1, this.segmentStress[segIdx] + (closing * 0.002 + pen * 0.14));
          } else {
            this.wallForceAccum += pen * 42;
          }
        }
      }
      return;
    }

    // General polygon / concave arena containment (stars, hearts, hexagons, crosses, gear-rings, etc.)
    const segs = arena.segments;
    const nSegs = segs.length;

    for (let i = 0; i < nBalls; i++) {
      const b = balls[i];
      const r = b.r;
      const inside = isPointInsideArena(b.x, b.y, arena);

      let nearestSeg = 0;
      let nearestDistSq = Infinity;
      let nearestCx = 0;
      let nearestCy = 0;

      for (let s = 0; s < nSegs; s++) {
        const seg = segs[s];
        const abx = seg.bx - seg.ax;
        const aby = seg.by - seg.ay;
        const lenSq = seg.len * seg.len;
        let t = ((b.x - seg.ax) * abx + (b.y - seg.ay) * aby) / lenSq;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const cx = seg.ax + abx * t;
        const cy = seg.ay + aby * t;
        const dx = b.x - cx;
        const dy = b.y - cy;
        const dSq = dx * dx + dy * dy;

        if (dSq < nearestDistSq) {
          nearestDistSq = dSq;
          nearestSeg = s;
          nearestCx = cx;
          nearestCy = cy;
        }

        if (inside && dSq < r * r) {
          const d = Math.sqrt(dSq);
          let nx = seg.nx;
          let ny = seg.ny;
          if (d > 1e-4) {
            // Check direction points inward
            const candX = dx / d;
            const candY = dy / d;
            if (candX * seg.nx + candY * seg.ny > -0.2) {
              nx = candX;
              ny = candY;
            }
          }
          const pen = r - d;
          const vn = b.vx * nx + b.vy * ny;
          const closing = Math.max(0, -vn);
          this.pushContact(i, nx, ny, pen, -1, false, closing);
          if (pen > b.supPen) {
            b.supPen = pen;
            b.supX = nx;
            b.supY = ny;
            b.supGroup = -1;
            b.supMoving = false;
            b.supDepth = 1;
          }
          b.x += nx * pen;
          b.y += ny * pen;
          if (vn < 0) {
            const imp = -(1 + restitution) * vn;
            b.vx += nx * imp;
            b.vy += ny * imp;
            this.wallForceAccum += closing + pen * 48;
            const shIdx = Math.floor((s / nSegs) * shardLen) % shardLen;
            this.segmentStress[shIdx] = Math.min(1, this.segmentStress[shIdx] + pen * 0.12);
          }
        }
      }

      // If ball was shoved completely past a concave/convex wall by a moving ram, project cleanly back inside!
      if (!inside) {
        const seg = segs[nearestSeg];
        const d = Math.sqrt(nearestDistSq);
        const pen = d + r;
        const nx = seg.nx;
        const ny = seg.ny;
        b.x = nearestCx + nx * r;
        b.y = nearestCy + ny * r;
        const vn = b.vx * nx + b.vy * ny;
        this.pushContact(i, nx, ny, pen, -1, false, Math.max(0, -vn));
        if (pen > b.supPen) {
          b.supPen = pen;
          b.supX = nx;
          b.supY = ny;
          b.supGroup = -1;
          b.supMoving = false;
          b.supDepth = 1;
        }
        if (vn < 0) {
          b.vx -= (1 + restitution * 0.5) * vn * nx;
          b.vy -= (1 + restitution * 0.5) * vn * ny;
        }
        this.wallForceAccum += pen * 60;
      }
    }
  }

  private resolveBallBallAndPressure(balls: SimBall[], nBalls: number, restitution: number): void {
    const cellSize = Math.max(10, this.params.ballRadius * 2.25);
    const invCell = 1 / cellSize;
    const halfSpan = GRID_DIM * 0.5;

    this.head.fill(-1);

    for (let i = 0; i < nBalls; i++) {
      const b = balls[i];
      const gx = Math.max(0, Math.min(GRID_DIM - 1, Math.floor(b.x * invCell + halfSpan)));
      const gy = Math.max(0, Math.min(GRID_DIM - 1, Math.floor(b.y * invCell + halfSpan)));
      const cell = gy * GRID_DIM + gx;
      this.next[i] = this.head[cell];
      this.head[cell] = i;
    }

    const eBall = Math.min(0.62, restitution * 0.85);

    for (let i = 0; i < nBalls; i++) {
      const bi = balls[i];
      const gx = Math.max(0, Math.min(GRID_DIM - 1, Math.floor(bi.x * invCell + halfSpan)));
      const gy = Math.max(0, Math.min(GRID_DIM - 1, Math.floor(bi.y * invCell + halfSpan)));

      for (let oy = -1; oy <= 1; oy++) {
        const nyCell = gy + oy;
        if (nyCell < 0 || nyCell >= GRID_DIM) continue;
        const rowOffset = nyCell * GRID_DIM;
        for (let ox = -1; ox <= 1; ox++) {
          const nxCell = gx + ox;
          if (nxCell < 0 || nxCell >= GRID_DIM) continue;
          let j = this.head[rowOffset + nxCell];
          while (j !== -1) {
            if (j > i) {
              const bj = balls[j];
              const dx = bj.x - bi.x;
              const dy = bj.y - bi.y;
              const minD = bi.r + bj.r;
              const dSq = dx * dx + dy * dy;

              if (dSq < minD * minD) {
                let d = Math.sqrt(dSq);
                let nx: number, ny: number;
                if (d < 1e-4) {
                  nx = 1;
                  ny = 0;
                  d = 0.001;
                } else {
                  nx = dx / d; // points from i -> j
                  ny = dy / d;
                }
                const overlap = minD - d;

                // Separate equally
                const push = overlap * 0.5;
                bi.x -= nx * push;
                bi.y -= ny * push;
                bj.x += nx * push;
                bj.y += ny * push;

                // Relative velocity along i -> j
                const rvx = bj.vx - bi.vx;
                const rvy = bj.vy - bi.vy;
                const vn = rvx * nx + rvy * ny;
                const closing = Math.max(0, -vn);

                if (vn < 0) {
                  const imp = -(1 + eBall) * vn * 0.5;
                  bi.vx -= nx * imp;
                  bi.vy -= ny * imp;
                  bj.vx += nx * imp;
                  bj.vy += ny * imp;
                }

                // ─── PRESSURE-CHAIN RIGID BACKING PROPAGATION (max depth 5) ───
                // If ball i is solidly backed by a wall or machine along i -> j, transmit that backing onto ball j!
                if (!this.isBurst && overlap > 0.06) {
                  if (bi.supGroup !== -999 && bi.supDepth < 5) {
                    const align = bi.supX * nx + bi.supY * ny;
                    if (align > 0.6) {
                      const carriedPen = Math.min(overlap * 1.15, bi.supPen * 0.94 + overlap * 0.45);
                      this.pushContact(j, nx, ny, carriedPen, bi.supGroup, bi.supMoving, closing * 0.7);
                      if (carriedPen > bj.supPen) {
                        bj.supPen = carriedPen;
                        bj.supX = nx;
                        bj.supY = ny;
                        bj.supGroup = bi.supGroup;
                        bj.supMoving = bi.supMoving;
                        bj.supDepth = bi.supDepth + 1;
                      }
                    }
                  }
                  // Symmetric: if ball j is solidly backed along j -> i (-nx, -ny), transmit onto ball i!
                  if (bj.supGroup !== -999 && bj.supDepth < 5) {
                    const align = bj.supX * -nx + bj.supY * -ny;
                    if (align > 0.6) {
                      const carriedPen = Math.min(overlap * 1.15, bj.supPen * 0.94 + overlap * 0.45);
                      this.pushContact(i, -nx, -ny, carriedPen, bj.supGroup, bj.supMoving, closing * 0.7);
                      if (carriedPen > bi.supPen) {
                        bi.supPen = carriedPen;
                        bi.supX = -nx;
                        bi.supY = -ny;
                        bi.supGroup = bj.supGroup;
                        bi.supMoving = bj.supMoving;
                        bi.supDepth = bj.supDepth + 1;
                      }
                    }
                  }
                }
              }
            }
            j = this.next[j];
          }
        }
      }
    }
  }

  /** Analytical closest-point collision tests returning normal from collider -> ball */
  private collideBallCollider(
    bx: number,
    by: number,
    br: number,
    c: KinematicCollider
  ): { nx: number; ny: number; pen: number; cpx: number; cpy: number } | null {
    if (c.kind === 'circle') {
      const cr = c.r || 10;
      const dx = bx - c.x;
      const dy = by - c.y;
      const sumR = br + cr;
      const dSq = dx * dx + dy * dy;
      if (dSq >= sumR * sumR) return null;
      const d = Math.sqrt(dSq);
      const nx = d > 1e-4 ? dx / d : 0;
      const ny = d > 1e-4 ? dy / d : -1;
      return { nx, ny, pen: sumR - d, cpx: c.x + nx * cr, cpy: c.y + ny * cr };
    }

    if (c.kind === 'capsule') {
      const ax = c.ax!, ay = c.ay!, px = c.bx!, py = c.by!;
      const cr = c.r || 8;
      const abx = px - ax;
      const aby = py - ay;
      const lenSq = abx * abx + aby * aby;
      let t = lenSq > 1e-6 ? ((bx - ax) * abx + (by - ay) * aby) / lenSq : 0;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const dx = bx - cx;
      const dy = by - cy;
      const sumR = br + cr;
      const dSq = dx * dx + dy * dy;
      if (dSq >= sumR * sumR) return null;
      const d = Math.sqrt(dSq);
      const nx = d > 1e-4 ? dx / d : 0;
      const ny = d > 1e-4 ? dy / d : -1;
      return { nx, ny, pen: sumR - d, cpx: cx + nx * cr, cpy: cy + ny * cr };
    }

    if (c.kind === 'box') {
      const hx = c.hx!, hy = c.hy!;
      const cos = Math.cos(c.angle);
      const sin = Math.sin(c.angle);
      const relX = bx - c.x;
      const relY = by - c.y;
      // Quick bounding circle reject
      const maxR = Math.hypot(hx, hy) + br;
      if (relX * relX + relY * relY > maxR * maxR) return null;

      // Local coordinates inside OBB
      const lx = relX * cos + relY * sin;
      const ly = -relX * sin + relY * cos;

      const clx = Math.max(-hx, Math.min(hx, lx));
      const cly = Math.max(-hy, Math.min(hy, ly));
      const dx = lx - clx;
      const dy = ly - cly;
      const dSq = dx * dx + dy * dy;

      if (dSq >= br * br) return null;

      let lnx: number, lny: number, pen: number;
      if (dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        lnx = dx / d;
        lny = dy / d;
        pen = br - d;
      } else {
        // Ball center is strictly inside the box — push out nearest face!
        const ox = hx - Math.abs(lx);
        const oy = hy - Math.abs(ly);
        if (ox < oy) {
          lnx = lx >= 0 ? 1 : -1;
          lny = 0;
          pen = ox + br;
        } else {
          lnx = 0;
          lny = ly >= 0 ? 1 : -1;
          pen = oy + br;
        }
      }

      const nx = lnx * cos - lny * sin;
      const ny = lnx * sin + lny * cos;
      const cpx = c.x + clx * cos - cly * sin;
      const cpy = c.y + clx * sin + cly * cos;
      return { nx, ny, pen, cpx, cpy };
    }

    if (c.kind === 'polygon' && c.verts && c.verts.length >= 3) {
      const cos = Math.cos(c.angle);
      const sin = Math.sin(c.angle);
      const relX = bx - c.x;
      const relY = by - c.y;
      // Local ball pos
      const lx = relX * cos + relY * sin;
      const ly = -relX * sin + relY * cos;

      const verts = c.verts;
      const n = verts.length;

      // Compute signed area sign to get consistent OUTWARD edge normals
      let area2 = 0;
      for (let i = 0; i < n; i++) {
        const a = verts[i];
        const b = verts[(i + 1) % n];
        area2 += a.x * b.y - b.x * a.y;
      }
      const orient = area2 >= 0 ? 1 : -1;

      let maxSep = -Infinity;
      let bestNx = 0, bestNy = 0;
      let insideAll = true;
      let minDistSq = Infinity;
      let closestX = 0, closestY = 0;

      for (let i = 0; i < n; i++) {
        const a = verts[i];
        const b = verts[(i + 1) % n];
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const elen = Math.hypot(ex, ey) || 1;
        // Outward normal for CW (y-down, area2 > 0) is (ey, -ex)
        const enx = (ey / elen) * orient;
        const eny = (-ex / elen) * orient;
        const sep = (lx - a.x) * enx + (ly - a.y) * eny;
        if (sep > br) return null; // SAT early exit!
        if (sep > 0) insideAll = false;
        if (sep > maxSep) {
          maxSep = sep;
          bestNx = enx;
          bestNy = eny;
        }

        const t = Math.max(0, Math.min(1, ((lx - a.x) * ex + (ly - a.y) * ey) / (elen * elen)));
        const cx = a.x + ex * t;
        const cy = a.y + ey * t;
        const ddx = lx - cx;
        const ddy = ly - cy;
        const dSq = ddx * ddx + ddy * ddy;
        if (dSq < minDistSq) {
          minDistSq = dSq;
          closestX = cx;
          closestY = cy;
        }
      }

      let lnx: number, lny: number, pen: number;
      if (insideAll) {
        lnx = bestNx;
        lny = bestNy;
        pen = br - maxSep;
      } else {
        if (minDistSq >= br * br) return null;
        const d = Math.sqrt(minDistSq) || 1e-4;
        lnx = (lx - closestX) / d;
        lny = (ly - closestY) / d;
        pen = br - d;
      }

      const nx = lnx * cos - lny * sin;
      const ny = lnx * sin + lny * cos;
      const cpx = c.x + closestX * cos - closestY * sin;
      const cpy = c.y + closestX * sin + closestY * cos;
      return { nx, ny, pen, cpx, cpy };
    }

    return null;
  }

  private spawnCrushEffect(x: number, y: number, cnx: number, cny: number, ballColor: string): void {
    if (this.particles.length > 480) return;
    const fx = this.params.crushEffect;
    const tx = -cny;
    const ty = cnx;

    if (fx === 'shockwave' || fx === 'mixed') {
      this.shockwaves.push({
        x,
        y,
        r: this.params.ballRadius * 0.5,
        maxR: this.params.ballRadius * (fx === 'shockwave' ? 4.2 : 2.9),
        color: fx === 'mixed' ? '#fef08a' : ballColor,
        life: 0.22,
        maxLife: 0.22,
        lineWidth: 2.6,
      });
    }

    if (fx === 'sparks' || fx === 'mixed') {
      const count = fx === 'sparks' ? 10 : 6;
      for (let i = 0; i < count; i++) {
        const sign = i % 2 === 0 ? 1 : -1;
        const baseA = Math.atan2(ty * sign, tx * sign) + (this.rng() - 0.5) * 0.85;
        const sp = 140 + this.rng() * 310;
        this.particles.push({
          x,
          y,
          vx: Math.cos(baseA) * sp,
          vy: Math.sin(baseA) * sp,
          size: 1.6 + this.rng() * 2.0,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#f97316',
          life: 0.18 + this.rng() * 0.24,
          maxLife: 0.42,
          kind: 'spark',
          angle: baseA,
          spin: 0,
        });
      }
    }

    if (fx === 'confetti') {
      const colors = PALETTES[this.params.palette].colors;
      for (let i = 0; i < 8; i++) {
        const a = this.rng() * Math.PI * 2;
        const sp = 90 + this.rng() * 220;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          size: 4 + this.rng() * 3,
          color: colors[i % colors.length],
          life: 0.45 + this.rng() * 0.35,
          maxLife: 0.8,
          kind: 'confetti',
          angle: a,
          spin: (this.rng() - 0.5) * 18,
        });
      }
    }

    if (fx === 'shards') {
      for (let i = 0; i < 7; i++) {
        const a = this.rng() * Math.PI * 2;
        const sp = 130 + this.rng() * 240;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: 3 + this.rng() * 3.5,
          color: i % 2 === 0 ? ballColor : '#e2e8f0',
          life: 0.32 + this.rng() * 0.26,
          maxLife: 0.58,
          kind: 'shard',
          angle: a,
          spin: (this.rng() - 0.5) * 20,
        });
      }
    }

    if (fx === 'bubbles') {
      for (let i = 0; i < 6; i++) {
        const a = this.rng() * Math.PI * 2;
        const sp = 50 + this.rng() * 120;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 30,
          size: 3 + this.rng() * 4.5,
          color: ballColor,
          life: 0.42 + this.rng() * 0.3,
          maxLife: 0.72,
          kind: 'bubble',
          angle: 0,
          spin: 0,
        });
      }
    }

    if (fx === 'steam') {
      for (let i = 0; i < 5; i++) {
        const sign = i % 2 === 0 ? 1 : -1;
        const a = Math.atan2(ty * sign, tx * sign) + (this.rng() - 0.5) * 0.6;
        const sp = 60 + this.rng() * 110;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: 6 + this.rng() * 5,
          color: '#cbd5e1',
          life: 0.35 + this.rng() * 0.25,
          maxLife: 0.6,
          kind: 'steam',
          angle: 0,
          spin: 0,
        });
      }
    }

    if (fx === 'electric') {
      for (let i = 0; i < 4; i++) {
        const a = this.rng() * Math.PI * 2;
        const len = 18 + this.rng() * 26;
        this.particles.push({
          x,
          y,
          x2: x + Math.cos(a) * len,
          y2: y + Math.sin(a) * len,
          vx: 0,
          vy: 0,
          size: 2,
          color: i % 2 === 0 ? '#67e8f9' : '#ffffff',
          life: 0.14,
          maxLife: 0.14,
          kind: 'arc',
          angle: 0,
          spin: 0,
        });
      }
    }
  }

  public getTelemetry(fps: number): LiveTelemetry {
    return {
      ballCount: this.balls.length,
      totalCrushes: this.totalCrushes,
      elapsed: this.elapsed,
      fillRatio: this.fillRatio,
      pressureMPa: this.pressureMPa,
      ringStress: Math.min(1, this.ringStress),
      pinchedNow: this.pinchedNow,
      maxCompression: this.maxCompression,
      isBurst: this.isBurst,
      burstTime: this.burstTime,
      burstBallCount: this.burstBallCount,
      burstPressureMPa: this.burstPressureMPa,
      fps,
      sixChecks: { ...this.sixChecks },
    };
  }
}

/** Fast headless Splitworks 6-check Auto-Take Seed Finder! */
export function findGoodSplitworksSeed(
  baseParams: PhysicsEngineParams,
  startSeed: number,
  maxTries = 12
): { seed: number; burstTime: number; burstCount: number; suggestedTarget: number; passedScore: number } {
  let best = {
    seed: startSeed,
    burstTime: 18,
    burstCount: 380,
    suggestedTarget: 410,
    passedScore: -1,
  };

  for (let t = 0; t < maxTries; t++) {
    const candidate = (startSeed + t * 137 + 19) % 99999;
    const sim = new CrushingPhysicsEngine({
      ...baseParams,
      seed: candidate,
      headless: true,
    });

    // Run fast headless steps up to 24 simulated seconds
    const dt = 1 / 45;
    for (let f = 0; f < 45 * 24; f++) {
      sim.step(dt);
      if (sim.isBurst) break;
    }

    let score = 0;
    if (sim.sixChecks.firstCrushTime !== null && sim.sixChecks.firstCrushTime <= 2.2) score += 2;
    if (sim.sixChecks.fourBallsBy5s) score += 2;
    if (sim.sixChecks.maxSilence <= 3.0) score += 1;
    if (sim.sixChecks.luckyEscape) score += 2;
    if (sim.isBurst) score += 4;
    if (sim.isBurst && sim.elapsed >= 10 && sim.elapsed <= 24) score += 2;

    const finalCount = sim.burstBallCount ?? sim.balls.length;
    if (score > best.passedScore || (score === best.passedScore && finalCount > best.burstCount)) {
      const roundStep = finalCount > 500 ? 50 : finalCount > 150 ? 25 : 10;
      const suggestedTarget = Math.ceil((finalCount + 12) / roundStep) * roundStep;
      best = {
        seed: candidate,
        burstTime: Number((sim.burstTime ?? sim.elapsed).toFixed(1)),
        burstCount: finalCount,
        suggestedTarget,
        passedScore: score,
      };
    }

    if (score >= 12) break;
  }

  return best;
}
