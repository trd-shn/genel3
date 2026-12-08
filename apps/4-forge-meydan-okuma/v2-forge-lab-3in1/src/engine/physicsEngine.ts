import { ALL_MACHINES, PALETTES } from '../data/catalog';
import {
  ArenaData,
  ArenaShard,
  buildArena,
  buildShatterShards,
  isPointInsideArena,
} from './arenaGeometry';
import { evaluateMachinePose, MachineCollider, MachinePose } from './machineDefs';
import { soundEngine } from './soundEngine';
import { LiveTelemetry, SimConfig } from '../types/studio';

export interface SimBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  colorIdx: number;
  angle: number;
  omega: number;
  // Crush / deformation telemetry
  strain: number; // 0..1 genuine opposing-pinch strain
  ramChainEnergy: number; // 0..1 active machine force propagation
  squash: number; // visual flatten amount 0..0.52
  squashAngle: number; // axis of compression normal
  splitCooldown: number; // seconds before eligible to split again
  birthFlash: number; // 0..1 freshly split highlight
  pinchedNow: boolean;
  // Debug vector visualization (opposing normal pair when pinched)
  dbgNx1: number;
  dbgNy1: number;
  dbgNx2: number;
  dbgNy2: number;
  dbgActive: boolean;
  // Scratch contact buffer (reset every substep, zero heap allocs!)
  cCount: number;
  cNx: Float32Array;
  cNy: Float32Array;
  cPen: Float32Array;
  cSrc: Uint8Array; // 0=BALL, 1=WALL, 2=ANVIL/PIN, 3=ACTIVE_RAM
}

export interface Particle {
  kind: 'spark' | 'steam' | 'confetti' | 'paint' | 'plasma';
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  rot: number;
  vrot: number;
  gravity: number;
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

const SRC_BALL = 0;
const SRC_WALL = 1;
const SRC_ANVIL = 2;
const SRC_RAM = 3;
const MAX_CONTACTS = 8;

/** Deterministic fast PRNG (Mulberry32) for reproducible Splitworks seeds */
function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class PhysicsSimulation {
  public arena: ArenaData;
  public pose: MachinePose;
  public balls: SimBall[] = [];
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];
  public shards: ArenaShard[] = [];

  public elapsedSec = 0;
  public machineTime = 0;
  public totalCrushes = 0;
  public pinchedCount = 0;
  public fillRatio = 0;
  public wallPressureMpa = 0;
  public peakPressureMpa = 0;
  public integrityPct = 100;
  public boltsLost = 0;
  public cracksCount = 0;
  public shattered = false;
  public shatterTimeSec: number | null = null;
  public shatterBallCount: number | null = null;
  public shatterAge = 0;

  // Juice / feedback
  public shakeX = 0;
  public shakeY = 0;
  public shakeMag = 0;
  public flashAlpha = 0;
  public hitstopTimer = 0;
  public impactHeat = 0; // glows machine striking edges when actively crushing!

  private rand: () => number;
  private nextBallId = 1;
  private machineAreaRatio = 0.18;
  private lastImpactSoundT = -10;
  private prevStrokeHigh = false;
  private nextBoltPopThreshold = 82;

  // Flat Spatial Hash Grid (zero GC per substep!)
  private gridCols = 64;
  private gridRows = 64;
  private gridCell = 18;
  private gridOriginX = -576;
  private gridOriginY = -576;
  private head: Int32Array;
  private next: Int32Array;

  constructor(config: SimConfig) {
    this.head = new Int32Array(this.gridCols * this.gridRows);
    this.next = new Int32Array(3000);
    this.rand = createMulberry32(config.seed);
    this.arena = buildArena(config.arenaShape, 212);
    this.pose = evaluateMachinePose(config.machineId, 0, config.machineSpeed, this.arena.radius);
    this.reset(config);
  }

  public reset(config: SimConfig) {
    this.rand = createMulberry32(config.seed);
    this.arena = buildArena(config.arenaShape, 212);
    const meta = ALL_MACHINES.find((m) => m.id === config.machineId);
    this.machineAreaRatio = meta ? meta.machineAreaRatio : 0.18;

    this.balls = [];
    this.particles = [];
    this.shockwaves = [];
    this.shards = [];
    this.nextBallId = 1;

    this.elapsedSec = 0;
    this.machineTime = 0;
    this.totalCrushes = 0;
    this.pinchedCount = 0;
    this.fillRatio = 0;
    this.wallPressureMpa = 0;
    this.peakPressureMpa = 0;
    this.integrityPct = 100;
    this.boltsLost = 0;
    this.cracksCount = 0;
    this.shattered = false;
    this.shatterTimeSec = null;
    this.shatterBallCount = null;
    this.shatterAge = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeMag = 0;
    this.flashAlpha = 0;
    this.hitstopTimer = 0;
    this.impactHeat = 0;
    this.lastImpactSoundT = -10;
    this.prevStrokeHigh = false;
    this.nextBoltPopThreshold = 82;

    this.pose = evaluateMachinePose(config.machineId, 0, config.machineSpeed, this.arena.radius);
    this.rebuildGridDimensions(config.ballRadius);

    // Spawn initial ball(s) right inside the machine's active intake zone
    const sp = this.pose.firstBallSpawn;
    const count = Math.max(1, Math.min(24, config.initialBalls));
    const palette = PALETTES[config.palette].colors;

    for (let i = 0; i < count; i++) {
      const jitterX = i === 0 ? (this.rand() - 0.5) * 14 : (this.rand() - 0.5) * 70;
      const jitterY = i === 0 ? (this.rand() - 0.5) * 10 : (this.rand() - 0.5) * 45;
      const cIdx = i % palette.length;
      const b = this.makeBall(
        sp.x + jitterX,
        sp.y + jitterY,
        sp.vx + (this.rand() - 0.5) * 45,
        sp.vy + (this.rand() - 0.5) * 35,
        config.ballRadius,
        palette[cIdx],
        cIdx
      );
      b.splitCooldown = 0.1;
      this.balls.push(b);
    }
    this.updateFillRatio();
  }

  public syncPalette(config: SimConfig) {
    const palette = PALETTES[config.palette].colors;
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      b.color = palette[b.colorIdx % palette.length];
    }
  }

  public syncBallRadius(newR: number) {
    for (let i = 0; i < this.balls.length; i++) {
      this.balls[i].r = newR;
    }
    this.rebuildGridDimensions(newR);
    this.updateFillRatio();
  }

  public syncArenaShape(config: SimConfig) {
    if (this.arena.shape !== config.arenaShape) {
      this.arena = buildArena(config.arenaShape, 212);
      if (this.shattered) {
        this.reset(config);
      } else {
        // Gently bring balls inside new arena shape
        for (const b of this.balls) {
          if (!isPointInsideArena(b.x, b.y, this.arena)) {
            b.x *= 0.65;
            b.y *= 0.65;
          }
        }
        this.updateFillRatio();
      }
    }
  }

  public dropExtraBall(config: SimConfig, worldX?: number, worldY?: number) {
    if (this.balls.length >= config.maxBallsCap) return;
    const palette = PALETTES[config.palette].colors;
    const cIdx = Math.floor(this.rand() * palette.length);
    const sp = this.pose.firstBallSpawn;
    const bx = worldX !== undefined ? worldX : sp.x + (this.rand() - 0.5) * 60;
    const by = worldY !== undefined ? worldY : Math.max(-130, sp.y - 35 + (this.rand() - 0.5) * 30);
    const b = this.makeBall(
      bx,
      by,
      (this.rand() - 0.5) * 90,
      30 + this.rand() * 40,
      config.ballRadius,
      palette[cIdx],
      cIdx
    );
    b.birthFlash = 0.7;
    b.splitCooldown = 0.22;
    this.balls.push(b);
    this.updateFillRatio();
  }

  private rebuildGridDimensions(ballR: number) {
    this.gridCell = Math.max(10, Math.ceil(ballR * 2.25));
    const span = 1200;
    this.gridCols = Math.ceil(span / this.gridCell);
    this.gridRows = Math.ceil(span / this.gridCell);
    this.gridOriginX = -span * 0.5;
    this.gridOriginY = -span * 0.5;
    const needed = this.gridCols * this.gridRows;
    if (this.head.length < needed) {
      this.head = new Int32Array(needed);
    }
  }

  private makeBall(
    x: number,
    y: number,
    vx: number,
    vy: number,
    r: number,
    color: string,
    colorIdx: number
  ): SimBall {
    return {
      id: this.nextBallId++,
      x,
      y,
      vx,
      vy,
      r,
      color,
      colorIdx,
      angle: this.rand() * Math.PI * 2,
      omega: (this.rand() - 0.5) * 4,
      strain: 0,
      ramChainEnergy: 0,
      squash: 0,
      squashAngle: 0,
      splitCooldown: 0.36,
      birthFlash: 0,
      pinchedNow: false,
      dbgNx1: 0,
      dbgNy1: 0,
      dbgNx2: 0,
      dbgNy2: 0,
      dbgActive: false,
      cCount: 0,
      cNx: new Float32Array(MAX_CONTACTS),
      cNy: new Float32Array(MAX_CONTACTS),
      cPen: new Float32Array(MAX_CONTACTS),
      cSrc: new Uint8Array(MAX_CONTACTS),
    };
  }

  private recordContact(b: SimBall, nx: number, ny: number, pen: number, src: number) {
    if (pen <= 0.001) return;
    if (b.cCount < MAX_CONTACTS) {
      const k = b.cCount++;
      b.cNx[k] = nx;
      b.cNy[k] = ny;
      b.cPen[k] = pen;
      b.cSrc[k] = src;
    } else {
      // Replace smallest penetration contact if this is stronger or higher priority
      let minIdx = 0;
      let minScore = b.cPen[0] + b.cSrc[0] * 0.4;
      for (let k = 1; k < MAX_CONTACTS; k++) {
        const sc = b.cPen[k] + b.cSrc[k] * 0.4;
        if (sc < minScore) {
          minScore = sc;
          minIdx = k;
        }
      }
      if (pen + src * 0.4 > minScore) {
        b.cNx[minIdx] = nx;
        b.cNy[minIdx] = ny;
        b.cPen[minIdx] = pen;
        b.cSrc[minIdx] = src;
      }
    }
  }

  private updateFillRatio() {
    if (this.balls.length === 0) {
      this.fillRatio = 0;
      return;
    }
    const r = this.balls[0].r;
    const totalBallArea = this.balls.length * Math.PI * r * r;
    const freeArea = Math.max(1000, this.arena.area * (1 - this.machineAreaRatio));
    this.fillRatio = totalBallArea / freeArea;
  }

  /**
   * Main fixed-frame simulation update (typically dt = 1/60 * timeScale).
   */
  public step(rawDt: number, config: SimConfig) {
    // Dramatic hitstop slow-motion right when the steel arena shatters!
    let effectiveDt = Math.min(rawDt, 0.032);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      effectiveDt *= 0.22;
    }

    if (!this.shattered) {
      this.elapsedSec += effectiveDt;
    } else {
      this.shatterAge += rawDt;
    }

    // Decay visual effects
    this.flashAlpha = Math.max(0, this.flashAlpha - rawDt * 2.8);
    this.impactHeat = Math.max(0, this.impactHeat - rawDt * 1.4);
    this.shakeMag *= Math.pow(0.0012, rawDt);
    this.shakeX = (this.rand() - 0.5) * 2 * this.shakeMag;
    this.shakeY = (this.rand() - 0.5) * 2 * this.shakeMag;

    // Reset per-frame arena segment stress accumulator
    const segs = this.arena.segments;
    let segStressFrame: Float32Array | null = null;
    if (!this.shattered) {
      segStressFrame = new Float32Array(segs.length);
    }

    // Sub-stepping: 4 substeps per frame (240Hz rigid physics!) prevents tunneling at all speeds
    const substeps = this.balls.length > 1300 ? 3 : 4;
    const h = effectiveDt / substeps;
    const speed = this.shattered ? config.machineSpeed * 0.18 : config.machineSpeed;
    const rest = config.restitution;

    // Track per-frame split budget so multiplication builds smoothly like real Splitworks runs (~14-24s)
    // and never balloons past physical 2D disc close-packing before the steel flange shatters!
    const packThrottle = this.fillRatio > 0.8 ? 0.35 : this.fillRatio > 0.65 ? 0.6 : 1.0;
    const maxSplitsThisFrame = Math.max(
      1,
      Math.min(4, Math.ceil(this.balls.length * 0.01 * packThrottle))
    );
    let splitsThisFrame = 0;
    let pinchedCounter = 0;

    // Reset per-frame debug flags
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      b.pinchedNow = false;
      b.dbgActive = false;
      b.birthFlash = Math.max(0, b.birthFlash - effectiveDt * 3.5);
      b.splitCooldown = Math.max(0, b.splitCooldown - effectiveDt);
      // Fast decay of machine-driven force propagation when machine isn't actively pressing!
      b.ramChainEnergy *= Math.pow(0.06, effectiveDt);
    }

    // Gentle nudge only when 1-2 balls somehow get stalled outside ram reach with machine active
    const machineRunning = speed > 0.02 && !this.shattered;

    for (let sub = 0; sub < substeps; sub++) {
      this.machineTime += h * speed;
      this.pose = evaluateMachinePose(config.machineId, this.machineTime, speed, this.arena.radius);

      const n = this.balls.length;
      if (this.next.length < n + 128) {
        this.next = new Int32Array(Math.max(n * 2, 1024));
      }

      // 1. Integrate velocities & clear substep contacts
      const grav = config.gravity;
      const drag = Math.pow(0.92, h);
      const maxVel = this.shattered ? 1150 : 760;

      for (let i = 0; i < n; i++) {
        const b = this.balls[i];
        b.vy += grav * h;
        b.vx *= drag;
        b.vy *= drag;

        // Clamp extreme numerical velocities
        const vSq = b.vx * b.vx + b.vy * b.vy;
        if (vSq > maxVel * maxVel) {
          const inv = maxVel / Math.sqrt(vSq);
          b.vx *= inv;
          b.vy *= inv;
        }

        b.x += b.vx * h;
        b.y += b.vy * h;
        b.angle += b.omega * h;
        b.omega *= drag;
        b.cCount = 0;
      }

      // 2. Resolve Ball-vs-Ball collisions via flat Spatial Hash Grid
      this.resolveBallBallCollisions(rest);

      // 3. Resolve Ball-vs-Machine colliders (OBB, Capsule, Disc) with exact surface velocity!
      this.resolveMachineCollisions(rest, machineRunning);

      // 4. Resolve Arena Containment (when intact!) or Outer Viewport Floor (when shattered!)
      if (!this.shattered && segStressFrame) {
        this.resolveArenaCollisions(rest, segStressFrame);
        // Read-only overlap check after wall & opposing-jaw push catches every true jaw-jaw & jaw-wall pinch!
        this.detectPinchAgainstMachine(machineRunning);
      } else {
        this.resolveShatteredBounds();
      }

      // 5. Strict Opposing-Pinch Crush & Multiply Evaluation on every substep (zero missed fast blade/gear pinches!)
      if (!this.shattered && machineRunning) {
        const toSplit: { idx: number; nx: number; ny: number }[] = [];
        for (let i = 0; i < this.balls.length; i++) {
          const b = this.balls[i];
          const res = this.evaluateBallPinch(b, config.crushSensitivity, h);
          if (res.pinched) {
            b.pinchedNow = true;
            if (sub === substeps - 1) pinchedCounter++;
          }
          if (
            res.shouldSplit &&
            splitsThisFrame + toSplit.length < maxSplitsThisFrame &&
            this.balls.length + toSplit.length * (config.splitFactor - 1) < config.maxBallsCap
          ) {
            toSplit.push({ idx: i, nx: res.nx, ny: res.ny });
          }
        }

        for (let k = 0; k < toSplit.length; k++) {
          const item = toSplit[k];
          if (item.idx < this.balls.length) {
            this.splitBall(item.idx, item.nx, item.ny, config);
            splitsThisFrame++;
          }
        }
      } else if (sub === substeps - 1) {
        // When machine is paused/stopped or shattered, relax all strain & squash smoothly!
        for (let i = 0; i < this.balls.length; i++) {
          const b = this.balls[i];
          b.strain = Math.max(0, b.strain - effectiveDt * 6);
          b.squash *= 0.8;
        }
      }
    }

    this.pinchedCount = pinchedCounter;

    // Trigger industrial impact audio + pressurized steam vents on heavy stroke peaks
    const strokeHigh = this.pose.impacts.length > 0 && machineRunning;
    if (strokeHigh && !this.prevStrokeHigh && this.elapsedSec - this.lastImpactSoundT > 0.24) {
      this.lastImpactSoundT = this.elapsedSec;
      const imp = this.pose.impacts[0];
      soundEngine.playMachineImpact(imp.strength * Math.min(1.2, 0.55 + this.fillRatio));
      this.shakeMag = Math.max(this.shakeMag, imp.strength * (1.4 + this.fillRatio * 2.8));
      for (const pt of this.pose.impacts) {
        this.spawnSteamBurst(pt.x, pt.y, pt.nx, pt.ny, 4);
      }
    }
    this.prevStrokeHigh = strokeHigh;

    // 6. Compute EXACT Arena Packing Ratio, Outward Flange Pressure (MPa) & Structural Integrity!
    this.updateFillRatio();
    if (!this.shattered && segStressFrame) {
      this.updateArenaStructuralIntegrity(segStressFrame, effectiveDt, config, machineRunning);
    }

    // 7. Update flying sheared bolts, steel shards, sparks, steam & shockwaves
    this.updateDebrisAndParticles(effectiveDt);
  }

  private resolveBallBallCollisions(restitution: number) {
    const balls = this.balls;
    const n = balls.length;
    if (n < 2) return;

    const cols = this.gridCols;
    const rows = this.gridRows;
    const invCell = 1 / this.gridCell;
    const ox = this.gridOriginX;
    const oy = this.gridOriginY;
    const head = this.head;
    const next = this.next;
    const totalCells = cols * rows;
    head.fill(-1, 0, totalCells);

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      const cx = Math.max(0, Math.min(cols - 1, ((b.x - ox) * invCell) | 0));
      const cy = Math.max(0, Math.min(rows - 1, ((b.y - oy) * invCell) | 0));
      const cell = cy * cols + cx;
      next[i] = head[cell];
      head[cell] = i;
    }

    const e = Math.min(0.55, restitution * 0.72);

    for (let i = 0; i < n; i++) {
      const a = balls[i];
      const cx = Math.max(0, Math.min(cols - 1, ((a.x - ox) * invCell) | 0));
      const cy = Math.max(0, Math.min(rows - 1, ((a.y - oy) * invCell) | 0));

      const minX = cx > 0 ? cx - 1 : 0;
      const maxX = cx < cols - 1 ? cx + 1 : cols - 1;
      const minY = cy > 0 ? cy - 1 : 0;
      const maxY = cy < rows - 1 ? cy + 1 : rows - 1;

      for (let gy = minY; gy <= maxY; gy++) {
        const rowOff = gy * cols;
        for (let gx = minX; gx <= maxX; gx++) {
          let j = head[rowOff + gx];
          while (j !== -1) {
            if (j > i) {
              const b = balls[j];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const minDist = a.r + b.r;
              const dSq = dx * dx + dy * dy;
              if (dSq < minDist * minDist) {
                let dist = Math.sqrt(dSq);
                let nx: number, ny: number;
                if (dist > 0.0001) {
                  nx = dx / dist;
                  ny = dy / dist;
                } else {
                  const ang = ((i * 19 + j * 37) % 360) * (Math.PI / 180);
                  nx = Math.cos(ang);
                  ny = Math.sin(ang);
                  dist = 0.0001;
                }
                const pen = minDist - dist;

                // Record real opposing contact normals on both balls!
                // For A, B pushes A along (-nx, -ny); for B, A pushes B along (+nx, +ny)
                this.recordContact(a, -nx, -ny, pen, SRC_BALL);
                this.recordContact(b, nx, ny, pen, SRC_BALL);

                // Propagate active machine compression chain energy through tight overlaps!
                if (pen > a.r * 0.04) {
                  const propA = b.ramChainEnergy * 0.89;
                  const propB = a.ramChainEnergy * 0.89;
                  if (propA > a.ramChainEnergy) a.ramChainEnergy = propA;
                  if (propB > b.ramChainEnergy) b.ramChainEnergy = propB;
                }

                // Positional separation (stiff enough to keep dense packs solid & push walls!)
                const corr = pen * 0.48;
                a.x -= nx * corr;
                a.y -= ny * corr;
                b.x += nx * corr;
                b.y += ny * corr;

                // Velocity impulse
                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const vn = rvx * nx + rvy * ny;
                if (vn < 0) {
                  const imp = -(1 + e) * vn * 0.5;
                  a.vx -= nx * imp;
                  a.vy -= ny * imp;
                  b.vx += nx * imp;
                  b.vy += ny * imp;
                }
              }
            }
            j = next[j];
          }
        }
      }
    }
  }

  /** Closest point & outward normal from collider to ball center */
  private testCollider(
    c: MachineCollider,
    bx: number,
    by: number,
    br: number
  ): { hit: boolean; nx: number; ny: number; pen: number; cx: number; cy: number } {
    if (c.kind === 'disc') {
      const dx = bx - c.x;
      const dy = by - c.y;
      const sumR = c.r + br;
      const dSq = dx * dx + dy * dy;
      if (dSq >= sumR * sumR) return { hit: false, nx: 0, ny: 0, pen: 0, cx: 0, cy: 0 };
      const d = Math.sqrt(dSq) || 0.0001;
      const nx = dx / d;
      const ny = dy / d;
      return {
        hit: true,
        nx,
        ny,
        pen: sumR - d,
        cx: c.x + nx * c.r,
        cy: c.y + ny * c.r,
      };
    }

    // Transform ball center into collider's local frame
    const ca = Math.cos(-c.angle);
    const sa = Math.sin(-c.angle);
    const rx = bx - c.x;
    const ry = by - c.y;
    const lx = rx * ca - ry * sa;
    const ly = rx * sa + ry * ca;

    if (c.kind === 'capsule') {
      const clampedX = Math.max(-c.hw, Math.min(c.hw, lx));
      const dx = lx - clampedX;
      const dy = ly;
      const sumR = c.r + br;
      const dSq = dx * dx + dy * dy;
      if (dSq >= sumR * sumR) return { hit: false, nx: 0, ny: 0, pen: 0, cx: 0, cy: 0 };
      const d = Math.sqrt(dSq) || 0.0001;
      const lnx = dx / d;
      const lny = dy / d;
      // Rotate normal back to world
      const wca = Math.cos(c.angle);
      const wsa = Math.sin(c.angle);
      const nx = lnx * wca - lny * wsa;
      const ny = lnx * wsa + lny * wca;
      const lcx = clampedX + lnx * c.r;
      const lcy = lny * c.r;
      return {
        hit: true,
        nx,
        ny,
        pen: sumR - d,
        cx: c.x + lcx * wca - lcy * wsa,
        cy: c.y + lcx * wsa + lcy * wca,
      };
    }

    // OBB (Oriented Bounding Box)
    const clampedX = Math.max(-c.hw, Math.min(c.hw, lx));
    const clampedY = Math.max(-c.hh, Math.min(c.hh, ly));
    const dx = lx - clampedX;
    const dy = ly - clampedY;
    const dSq = dx * dx + dy * dy;

    const wca = Math.cos(c.angle);
    const wsa = Math.sin(c.angle);

    if (dSq > 0.00001) {
      if (dSq >= br * br) return { hit: false, nx: 0, ny: 0, pen: 0, cx: 0, cy: 0 };
      const d = Math.sqrt(dSq);
      const lnx = dx / d;
      const lny = dy / d;
      return {
        hit: true,
        nx: lnx * wca - lny * wsa,
        ny: lnx * wsa + lny * wca,
        pen: br - d,
        cx: c.x + clampedX * wca - clampedY * wsa,
        cy: c.y + clampedX * wsa + clampedY * wca,
      };
    } else {
      // Ball center is strictly inside the OBB! Push out through nearest face
      const penX = c.hw - Math.abs(lx);
      const penY = c.hh - Math.abs(ly);
      let lnx = 0, lny = 0, pen = 0, lcx = lx, lcy = ly;
      if (penX < penY) {
        lnx = lx >= 0 ? 1 : -1;
        pen = penX + br;
        lcx = lnx * c.hw;
      } else {
        lny = ly >= 0 ? 1 : -1;
        pen = penY + br;
        lcy = lny * c.hh;
      }
      return {
        hit: true,
        nx: lnx * wca - lny * wsa,
        ny: lnx * wsa + lny * wca,
        pen,
        cx: c.x + lcx * wca - lcy * wsa,
        cy: c.y + lcx * wsa + lcy * wca,
      };
    }
  }

  private resolveMachineCollisions(restitution: number, machineRunning: boolean) {
    const colliders = this.pose.colliders;
    const balls = this.balls;
    const cn = colliders.length;
    const bn = balls.length;

    for (let ci = 0; ci < cn; ci++) {
      const c = colliders[ci];
      const maxReach = (c.kind === 'disc' ? c.r : Math.hypot(c.hw, c.hh) + c.r) + 16;
      const src = c.active && machineRunning ? SRC_RAM : SRC_ANVIL;

      for (let bi = 0; bi < bn; bi++) {
        const b = balls[bi];
        if (Math.abs(b.x - c.x) > maxReach || Math.abs(b.y - c.y) > maxReach) continue;

        const hit = this.testCollider(c, b.x, b.y, b.r);
        if (!hit.hit) continue;

        // Exact surface velocity at contact point: v_surf = v_c + omega x (p_c - p_center)
        const rpx = hit.cx - c.x;
        const rpy = hit.cy - c.y;
        const svx = c.vx - c.omega * rpy;
        const svy = c.vy + c.omega * rpx;
        const surfSpeed = Math.hypot(svx, svy);

        // Record genuine solid contact normal & penetration!
        this.recordContact(b, hit.nx, hit.ny, hit.pen, src);

        if (c.active && machineRunning) {
          // Only mark high active ram energy when the ram is actually moving or holding pressure!
          const closingIntoBall = svx * hit.nx + svy * hit.ny;
          if (closingIntoBall > -15 || surfSpeed > 8 || this.pose.strokePower > 0.78) {
            b.ramChainEnergy = 1.0;
          }
        }

        // Positional push out (solid infinite-mass industrial steel!)
        // When ball is strongly overlapped inside closing jaws, push 92% out so opposing jaw also sees contact
        const pushFrac = hit.pen > b.r * 0.45 ? 0.88 : 1.0;
        b.x += hit.nx * hit.pen * pushFrac;
        b.y += hit.ny * hit.pen * pushFrac;

        // Relative velocity impulse with realistic friction & spin
        const rvx = b.vx - svx;
        const rvy = b.vy - svy;
        const vn = rvx * hit.nx + rvy * hit.ny;
        if (vn < 0) {
          const e = c.role === 'anvil' ? restitution * 0.52 : restitution * 0.45;
          const jn = -(1 + e) * vn;
          b.vx += hit.nx * jn;
          b.vy += hit.ny * jn;

          // Tangential friction & spin
          const tx = -hit.ny;
          const ty = hit.nx;
          const vt = rvx * tx + rvy * ty;
          const fric = Math.max(-jn * 0.25, Math.min(jn * 0.25, -vt * 0.14));
          b.vx += tx * fric;
          b.vy += ty * fric;
          b.omega += (fric / Math.max(2, b.r)) * 0.85;
        }
      }
    }
  }

  /**
   * Read-only residual overlap detector right after Arena Wall clamping:
   * If the arena wall pushed a ball straight back into a moving ram/anvil,
   * record that exact opposing contact so wall-vs-ram pinches are ALWAYS caught with 100% accuracy!
   */
  private detectPinchAgainstMachine(machineRunning: boolean) {
    const colliders = this.pose.colliders;
    const balls = this.balls;
    for (let ci = 0; ci < colliders.length; ci++) {
      const c = colliders[ci];
      const maxReach = (c.kind === 'disc' ? c.r : Math.hypot(c.hw, c.hh) + c.r) + 14;
      const src = c.active && machineRunning ? SRC_RAM : SRC_ANVIL;
      for (let bi = 0; bi < balls.length; bi++) {
        const b = balls[bi];
        if (Math.abs(b.x - c.x) > maxReach || Math.abs(b.y - c.y) > maxReach) continue;
        const hit = this.testCollider(c, b.x, b.y, b.r);
        if (hit.hit && hit.pen > 0.05) {
          this.recordContact(b, hit.nx, hit.ny, hit.pen, src);
          if (c.active && machineRunning) {
            b.ramChainEnergy = 1.0;
          }
        }
      }
    }
  }

  private resolveArenaCollisions(restitution: number, segStress: Float32Array) {
    const arena = this.arena;
    const segs = arena.segments;
    const segCount = segs.length;
    const balls = this.balls;
    const wallE = restitution * 0.58;

    if (arena.isCircle) {
      const baseR = arena.radius;
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        const distSq = b.x * b.x + b.y * b.y;
        const minAllow = baseR - b.r - 1;
        if (distSq <= minAllow * minAllow) continue;

        const dist = Math.sqrt(distSq) || 0.0001;
        let ang = Math.atan2(b.y, b.x);
        if (ang < 0) ang += Math.PI * 2;
        const segIdx = Math.min(segCount - 1, Math.floor((ang / (Math.PI * 2)) * segCount));
        const effR = baseR + segs[segIdx].bulge;
        const maxD = effR - b.r;
        if (dist > maxD) {
          const pen = dist - maxD;
          // Inward unit normal pointing toward center
          const nx = -b.x / dist;
          const ny = -b.y / dist;

          this.recordContact(b, nx, ny, pen, SRC_WALL);
          segStress[segIdx] += pen;

          // Strict clamping inside steel flange
          b.x = -nx * maxD;
          b.y = -ny * maxD;

          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= (1 + wallE) * vn * nx;
            b.vy -= (1 + wallE) * vn * ny;
            // Light steel wall friction
            const tx = -ny;
            const ty = nx;
            const vt = b.vx * tx + b.vy * ty;
            b.vx -= vt * 0.025 * tx;
            b.vy -= vt * 0.025 * ty;
            b.omega = vt / Math.max(2.5, b.r);
          }
        }
      }
      return;
    }

    // General polygon arena (convex & concave: hexagon, octagon, square, star, heart, cross, shield, triangle!)
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      // Fast reject if well inside bounding circle of inner core
      for (let sIdx = 0; sIdx < segCount; sIdx++) {
        const s = segs[sIdx];
        // Quick segment AABB margin check
        const pad = b.r + 18;
        const minSx = s.ax < s.bx ? s.ax : s.bx;
        const maxSx = s.ax > s.bx ? s.ax : s.bx;
        if (b.x < minSx - pad || b.x > maxSx + pad) continue;
        const minSy = s.ay < s.by ? s.ay : s.by;
        const maxSy = s.ay > s.by ? s.ay : s.by;
        if (b.y < minSy - pad || b.y > maxSy + pad) continue;

        const outOff = s.bulge;
        const ax = s.ax - s.nx * outOff;
        const ay = s.ay - s.ny * outOff;
        const px = b.x - ax;
        const py = b.y - ay;

        // Signed distance along inward normal
        const projT = px * s.tx + py * s.ty;
        if (projT >= -0.5 && projT <= s.len + 0.5) {
          const signedD = px * s.nx + py * s.ny;
          if (signedD < b.r && signedD > -b.r * 3.8) {
            const pen = b.r - signedD;
            this.recordContact(b, s.nx, s.ny, pen, SRC_WALL);
            segStress[sIdx] += pen;
            b.x += s.nx * pen;
            b.y += s.ny * pen;
            const vn = b.vx * s.nx + b.vy * s.ny;
            if (vn < 0) {
              b.vx -= (1 + wallE) * vn * s.nx;
              b.vy -= (1 + wallE) * vn * s.ny;
            }
          }
        } else {
          // Corner vertex cap check
          const vx = projT < 0 ? ax : s.bx - s.nx * outOff;
          const vy = projT < 0 ? ay : s.by - s.ny * outOff;
          const dx = b.x - vx;
          const dy = b.y - vy;
          const dSq = dx * dx + dy * dy;
          if (dSq < b.r * b.r && dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            // Push inward toward segment normal side if outside
            const cnx = dx / d;
            const cny = dy / d;
            const pen = b.r - d;
            this.recordContact(b, cnx, cny, pen, SRC_WALL);
            segStress[sIdx] += pen * 0.5;
            b.x += cnx * pen;
            b.y += cny * pen;
            const vn = b.vx * cnx + b.vy * cny;
            if (vn < 0) {
              b.vx -= (1 + wallE) * vn * cnx;
              b.vy -= (1 + wallE) * vn * cny;
            }
          }
        }
      }

      // Concave polygon safety clamp: if extreme ram impulse pushed ball outside boundary, pull straight back to nearest segment!
      if (!isPointInsideArena(b.x, b.y, arena)) {
        let bestDist = Infinity;
        let bestIdx = 0;
        let bestX = 0;
        let bestY = 0;
        for (let sIdx = 0; sIdx < segCount; sIdx++) {
          const s = segs[sIdx];
          const t = Math.max(0, Math.min(s.len, (b.x - s.ax) * s.tx + (b.y - s.ay) * s.ty));
          const cx = s.ax + s.tx * t;
          const cy = s.ay + s.ty * t;
          const d = Math.hypot(b.x - cx, b.y - cy);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = sIdx;
            bestX = cx + s.nx * (b.r + 0.5);
            bestY = cy + s.ny * (b.r + 0.5);
          }
        }
        const s = segs[bestIdx];
        const pen = bestDist + b.r;
        this.recordContact(b, s.nx, s.ny, pen, SRC_WALL);
        segStress[bestIdx] += Math.min(pen, b.r * 1.5);
        b.x = bestX;
        b.y = bestY;
        const vn = b.vx * s.nx + b.vy * s.ny;
        if (vn < 0) {
          b.vx -= (1 + wallE) * vn * s.nx;
          b.vy -= (1 + wallE) * vn * s.ny;
        }
      }
    }
  }

  private resolveShatteredBounds() {
    // Let shattered balls erupt outward and bounce cleanly on the dark factory floor below!
    const floorY = 445;
    const wallX = 480;
    const balls = this.balls;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.y + b.r > floorY) {
        b.y = floorY - b.r;
        if (b.vy > 0) b.vy = -b.vy * 0.42;
        b.vx *= 0.94;
      }
      if (b.x - b.r < -wallX) {
        b.x = -wallX + b.r;
        if (b.vx < 0) b.vx = -b.vx * 0.45;
      } else if (b.x + b.r > wallX) {
        b.x = wallX - b.r;
        if (b.vx > 0) b.vx = -b.vx * 0.45;
      }
    }
  }

  /**
   * ============================================================================
   * STRICT PHYSICAL OPPOSING-PINCH RULE ("Toplar sıkışmadan ASLA patlamaz!")
   * ============================================================================
   * A ball splits ONLY IF:
   *  1. It has >= 2 SIMULTANEOUS contacts with OPPOSING normals (dot <= -0.45, >= 117 deg)
   *  2. BOTH opposing sides genuinely compress into the ball (minPen > threshold)
   *  3. Total opposing overlap compresses a real fraction of the ball's radius
   *  4. The squeeze is actively driven by a moving industrial machine (direct RAM or
   *     machine-propagated tight compression chain — NEVER calm loose gravity!)
   *  5. Accumulated strain reaches 1.0 (brief visible flat deformation before split!)
   */
  private evaluateBallPinch(
    b: SimBall,
    sensitivity: number,
    dtStep: number
  ): { pinched: boolean; shouldSplit: boolean; nx: number; ny: number } {
    const cnt = b.cCount;
    if (cnt < 2 || b.ramChainEnergy < 0.16) {
      b.strain = Math.max(0, b.strain - dtStep * 7.5);
      b.squash = Math.max(0, b.squash - dtStep * 5.2);
      return { pinched: false, shouldSplit: false, nx: 0, ny: 1 };
    }

    let bestScore = 0;
    let bestA = -1;
    let bestB = -1;
    let bestIsSolidJaw = false;

    for (let i = 0; i < cnt - 1; i++) {
      const nxi = b.cNx[i];
      const nyi = b.cNy[i];
      const peni = b.cPen[i];
      const srci = b.cSrc[i];
      for (let j = i + 1; j < cnt; j++) {
        const dot = nxi * b.cNx[j] + nyi * b.cNy[j];
        // STRICT angle check: normals MUST point substantially against each other (>= ~117°)
        if (dot > -0.45) continue;

        const srcj = b.cSrc[j];
        const hasRam = srci === SRC_RAM || srcj === SRC_RAM;
        const bothSolid = srci >= SRC_WALL && srcj >= SRC_WALL;
        const solidJaw = hasRam && bothSolid; // RAM vs RAM, RAM vs ANVIL/PIN, or RAM vs WALL!

        const penj = b.cPen[j];
        const minPen = peni < penj ? peni : penj;
        const totalPen = peni + penj;
        const opp = (-dot - 0.35) / 0.65; // 0.15..1.0

        // Require BOTH sides to actually press into the ball!
        const r = b.r;
        const invSens = 1 / Math.max(0.5, sensitivity);
        if (solidJaw) {
          if (minPen < r * 0.04 * invSens || totalPen < r * 0.17 * invSens) continue;
        } else if (hasRam) {
          // RAM pushing ball tightly into a packed neighboring ball!
          if (minPen < r * 0.08 * invSens || totalPen < r * 0.27 * invSens) continue;
        } else {
          // Ball sandwiched inside a pressurized ball-chain (must have strong active ramChainEnergy!)
          if (b.ramChainEnergy < 0.36) continue;
          if (minPen < r * 0.13 * invSens || totalPen < r * 0.36 * invSens) continue;
        }

        const score = (totalPen / r) * opp * (solidJaw ? 2.4 : hasRam ? 1.55 : 0.92 * b.ramChainEnergy);
        if (score > bestScore) {
          bestScore = score;
          bestA = i;
          bestB = j;
          bestIsSolidJaw = solidJaw;
        }
      }
    }

    if (bestA === -1 || bestB === -1) {
      b.strain = Math.max(0, b.strain - dtStep * 7.5);
      b.squash = Math.max(0, b.squash - dtStep * 4.8);
      return { pinched: false, shouldSplit: false, nx: 0, ny: 1 };
    }

    // Authentic opposing pinch detected! Compute exact compression axis
    const ax = b.cNx[bestA] - b.cNx[bestB];
    const ay = b.cNy[bestA] - b.cNy[bestB];
    const aLen = Math.hypot(ax, ay) || 1;
    const pnx = ax / aLen;
    const pny = ay / aLen;

    b.squashAngle = Math.atan2(pny, pnx);
    const targetSquash = Math.min(0.48, 0.14 + bestScore * 0.28);
    b.squash = b.squash + (targetSquash - b.squash) * 0.55;

    // Debug contact arrows so user can inspect the exact opposing forces!
    b.dbgNx1 = b.cNx[bestA];
    b.dbgNy1 = b.cNy[bestA];
    b.dbgNx2 = b.cNx[bestB];
    b.dbgNy2 = b.cNy[bestB];
    b.dbgActive = true;

    // Accumulate real compression strain (flattens visibly before splitting; crisp on true solid-vs-solid jaw clamp!)
    const rate = bestIsSolidJaw ? 88 : 34;
    b.strain = Math.min(1.2, b.strain + bestScore * rate * dtStep * sensitivity);

    const ready = b.strain >= 1.0 && b.splitCooldown <= 0;
    return { pinched: true, shouldSplit: ready, nx: pnx, ny: pny };
  }

  private splitBall(idx: number, pinchNx: number, pinchNy: number, config: SimConfig) {
    const parent = this.balls[idx];
    const palette = PALETTES[config.palette].colors;
    const factor = Math.max(2, Math.min(4, config.splitFactor));

    // Perpendicular escape tangent along the open gap between jaws!
    const tx = -pinchNy;
    const ty = pinchNx;
    const r = parent.r;
    const px = parent.x;
    const py = parent.y;

    // Cooldown grows gently at higher counts to keep pacing exhilarating (~15-24s viral run!)
    const cd = this.balls.length > 500 ? 0.68 : this.balls.length > 180 ? 0.54 : 0.36;
    const ejectSpeed = 85 + this.rand() * 75;

    // Replace parent with child #0
    parent.x = px - tx * (r * 0.48);
    parent.y = py - ty * (r * 0.48);
    parent.vx = parent.vx * 0.45 - tx * ejectSpeed + (this.rand() - 0.5) * 35;
    parent.vy = parent.vy * 0.45 - ty * ejectSpeed + (this.rand() - 0.5) * 35;
    parent.strain = 0;
    parent.squash = 0.26;
    parent.splitCooldown = cd;
    parent.birthFlash = 1.0;
    parent.ramChainEnergy *= 0.25;

    // Spawn remaining (factor - 1) twins escaping cleanly sideways
    for (let k = 1; k < factor; k++) {
      const sign = k % 2 === 1 ? 1 : -1;
      const spread = k === 1 ? 0.48 : 0.82;
      const jitterN = k >= 2 ? (this.rand() - 0.5) * r * 0.45 : 0;
      const nextColorIdx = (parent.colorIdx + k + (this.rand() < 0.28 ? 1 : 0)) % palette.length;
      const child = this.makeBall(
        px + tx * (r * spread * sign) + pinchNx * jitterN,
        py + ty * (r * spread * sign) + pinchNy * jitterN,
        parent.vx * 0.35 + tx * ejectSpeed * sign + (this.rand() - 0.5) * 45,
        parent.vy * 0.35 + ty * ejectSpeed * sign - 18 + (this.rand() - 0.5) * 45,
        r,
        palette[nextColorIdx],
        nextColorIdx
      );
      child.splitCooldown = cd + this.rand() * 0.08;
      child.birthFlash = 1.0;
      child.squash = 0.26;
      child.squashAngle = parent.squashAngle;
      this.balls.push(child);
    }

    this.totalCrushes++;
    this.impactHeat = Math.min(1, this.impactHeat + 0.14);
    this.shakeMag = Math.max(this.shakeMag, this.balls.length > 350 ? 1.8 : 1.1);

    // Real sound directly tied to the visible crush!
    soundEngine.playCrush(config.popSound, this.balls.length, 1);

    // Spawn crisp crush particles (rate-budgeted at extreme ball counts for locked 60 FPS)
    const particleBudgetOk = this.particles.length < 360;
    if (particleBudgetOk) {
      this.spawnCrushEffect(px, py, tx, ty, parent.color, config);
    }
  }

  private spawnCrushEffect(
    x: number,
    y: number,
    tx: number,
    ty: number,
    ballColor: string,
    config: SimConfig
  ) {
    const mode = config.crushEffect;
    const count = this.balls.length > 400 ? 3 : 6;

    if (mode === 'sparks' || mode === 'steam') {
      for (let i = 0; i < count; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const spread = (this.rand() - 0.5) * 1.1;
        const ca = Math.cos(spread), sa = Math.sin(spread);
        const vx0 = (tx * ca - ty * sa) * dir;
        const vy0 = (tx * sa + ty * ca) * dir;
        const spd = 130 + this.rand() * 240;
        this.particles.push({
          kind: 'spark',
          x, y, px: x, py: y,
          vx: vx0 * spd,
          vy: vy0 * spd - 35,
          size: 1.5 + this.rand() * 1.6,
          color: this.rand() < 0.35 ? '#fef08a' : this.rand() < 0.7 ? '#fb923c' : '#f59e0b',
          life: 0,
          maxLife: 0.18 + this.rand() * 0.24,
          rot: 0,
          vrot: 0,
          gravity: 420,
        });
      }
      if (mode === 'steam' && this.rand() < 0.6) {
        this.spawnSteamBurst(x, y, tx, ty, 2);
      }
    } else if (mode === 'shockwave') {
      if (this.shockwaves.length < 24) {
        this.shockwaves.push({
          x, y,
          r: config.ballRadius * 0.9,
          maxR: config.ballRadius * 4.5,
          color: ballColor,
          lineWidth: 2.2,
          life: 0,
          maxLife: 0.26,
        });
      }
      // Subtle micro-spark too for industrial crispness
      for (let i = 0; i < 2; i++) {
        const a = this.rand() * Math.PI * 2;
        const spd = 90 + this.rand() * 140;
        this.particles.push({
          kind: 'spark',
          x, y, px: x, py: y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 1.4,
          color: '#ffffff',
          life: 0,
          maxLife: 0.18,
          rot: 0,
          vrot: 0,
          gravity: 160,
        });
      }
    } else if (mode === 'confetti') {
      const cols = PALETTES[config.palette].colors;
      for (let i = 0; i < count; i++) {
        const a = this.rand() * Math.PI * 2;
        const spd = 90 + this.rand() * 190;
        this.particles.push({
          kind: 'confetti',
          x, y, px: x, py: y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 45,
          size: 3.2 + this.rand() * 2.4,
          color: cols[Math.floor(this.rand() * cols.length)],
          life: 0,
          maxLife: 0.42 + this.rand() * 0.35,
          rot: this.rand() * Math.PI,
          vrot: (this.rand() - 0.5) * 18,
          gravity: 280,
        });
      }
    } else if (mode === 'paint') {
      for (let i = 0; i < count; i++) {
        const a = this.rand() * Math.PI * 2;
        const spd = 80 + this.rand() * 160;
        this.particles.push({
          kind: 'paint',
          x, y, px: x, py: y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 20,
          size: 2.2 + this.rand() * 2.5,
          color: ballColor,
          life: 0,
          maxLife: 0.32 + this.rand() * 0.25,
          rot: 0,
          vrot: 0,
          gravity: 340,
        });
      }
    } else if (mode === 'plasma') {
      for (let i = 0; i < count; i++) {
        const a = this.rand() * Math.PI * 2;
        const spd = 120 + this.rand() * 220;
        this.particles.push({
          kind: 'plasma',
          x, y, px: x, py: y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2 + this.rand() * 1.8,
          color: this.rand() < 0.5 ? '#22d3ee' : '#c084fc',
          life: 0,
          maxLife: 0.22 + this.rand() * 0.2,
          rot: 0,
          vrot: 0,
          gravity: 0,
        });
      }
    }
  }

  private spawnSteamBurst(x: number, y: number, nx: number, ny: number, count: number) {
    if (this.particles.length > 420) return;
    for (let i = 0; i < count; i++) {
      const a = Math.atan2(ny, nx) + (this.rand() - 0.5) * 0.9;
      const spd = 45 + this.rand() * 90;
      this.particles.push({
        kind: 'steam',
        x, y, px: x, py: y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 15,
        size: 7 + this.rand() * 9,
        color: '#e2e8f0',
        life: 0,
        maxLife: 0.45 + this.rand() * 0.35,
        rot: 0,
        vrot: 0,
        gravity: -40,
      });
    }
  }

  /**
   * ============================================================================
   * STRICT PLATFORM PACKING & HYDRAULIC OVERPRESSURE SHATTER RULE
   * ============================================================================
   * The bolted steel chamber NEVER takes damage while balls still fit inside!
   * Only when true packing ratio (fillRatio >= 0.56) is reached AND outward
   * radial ball pressure pushes heavily around the perimeter does steel yield,
   * crack, shear bolts, and catastrophically explode!
   */
  private updateArenaStructuralIntegrity(
    segStressFrame: Float32Array,
    dt: number,
    config: SimConfig,
    machineRunning: boolean
  ) {
    const segs = this.arena.segments;
    const n = segs.length;
    let totalStress = 0;
    let loadedSegs = 0;
    let crackTotal = 0;

    for (let i = 0; i < n; i++) {
      const raw = segStressFrame[i];
      const s = segs[i];
      s.stress = s.stress * 0.8 + raw * 0.2;
      totalStress += s.stress;
      if (s.stress > 0.35) loadedSegs++;

      // Elastic outward steel flange bulge ONLY when actually overpacked!
      const bulgeAllowed = this.fillRatio >= 0.52 ? Math.min(1, (this.fillRatio - 0.48) * 2.5) : 0;
      const targetBulge = Math.min(
        9.5,
        s.stress * 0.42 * bulgeAllowed * (1 + (100 - this.integrityPct) * 0.015)
      );
      s.bulge += (targetBulge - s.bulge) * 0.22;
      if (s.crackLevel > 0.15) crackTotal++;
    }

    this.cracksCount = crackTotal;
    const loadedFrac = loadedSegs / n;

    // Compute physically meaningful chamber flange pressure in MPa
    // Combine true radial wall penetration impulse + tight packing multiplier
    const packAmplifier = this.fillRatio < 0.45 ? 0.35 : 0.35 + Math.pow(this.fillRatio / 0.68, 2.4);
    const rawMpa = totalStress * 1.15 * packAmplifier + (this.fillRatio > 0.72 ? (this.fillRatio - 0.72) * 320 : 0);
    this.wallPressureMpa = this.wallPressureMpa * 0.84 + Math.min(480, rawMpa) * 0.16;
    if (this.wallPressureMpa > this.peakPressureMpa) {
      this.peakPressureMpa = this.wallPressureMpa;
    }

    // STRICT CHECK: If balls still fit comfortably in the platform, ZERO structural damage!
    const packedEnough = this.fillRatio >= 0.56;
    const jammedPerimeter = loadedFrac >= 0.22 || this.fillRatio >= 0.76;
    const overPressure = this.wallPressureMpa >= config.wallStrength * 0.44 || this.fillRatio >= 0.8;

    if (packedEnough && jammedPerimeter && overPressure && (machineRunning || this.fillRatio >= 0.84)) {
      const excessRatio = Math.max(0.35, this.wallPressureMpa / Math.max(40, config.wallStrength));
      const overpackBoost = 1 + Math.max(0, this.fillRatio - 0.58) * 6.5;
      // Smooth dramatic ~2.8-4.5 second structural yielding sequence from 100% -> 0% right at realistic tight packing (~76%-98%)!
      const damage = excessRatio * overpackBoost * 24.0 * dt;
      this.integrityPct = Math.max(0, this.integrityPct - damage);

      // Grow jagged glowing cracks on the highest-stressed steel segments!
      const damageNorm = (100 - this.integrityPct) / 100;
      for (let i = 0; i < n; i++) {
        const s = segs[i];
        if (s.stress > 0.5 || (damageNorm > 0.55 && this.rand() < 0.08)) {
          s.crackLevel = Math.min(1, s.crackLevel + dt * (0.28 + s.stress * 0.08) * (0.5 + damageNorm));
          // Hissing pressure steam & stress sparks from deep cracks!
          if (s.crackLevel > 0.55 && this.rand() < dt * 2.2) {
            this.spawnSteamBurst(s.midX - s.nx * 14, s.midY - s.ny * 14, -s.nx, -s.ny, 1);
          }
          if (s.crackLevel > 0.7 && this.rand() < dt * 3.5 && this.particles.length < 400) {
            this.particles.push({
              kind: 'spark',
              x: s.midX - s.nx * 10,
              y: s.midY - s.ny * 10,
              px: s.midX - s.nx * 10,
              py: s.midY - s.ny * 10,
              vx: -s.nx * (140 + this.rand() * 140) + (this.rand() - 0.5) * 60,
              vy: -s.ny * (140 + this.rand() * 140) + (this.rand() - 0.5) * 60,
              size: 1.7,
              color: '#fef08a',
              life: 0,
              maxLife: 0.25,
              rot: 0,
              vrot: 0,
              gravity: 340,
            });
          }
        }
      }

      // Micro-tremor intensifies as chamber approaches burst!
      if (this.integrityPct < 65) {
        this.shakeMag = Math.max(this.shakeMag, ((65 - this.integrityPct) / 65) * 4.5);
      }

      // Shear off flange hex bolts one by one on the most stressed segments!
      while (this.integrityPct <= this.nextBoltPopThreshold && this.boltsLost < this.arena.bolts.length - 4) {
        this.popMostStressedBolt();
        this.nextBoltPopThreshold -= 6.5;
      }

      // CATASTROPHIC PLATFORM SHATTER!
      if (this.integrityPct <= 0) {
        this.triggerPlatformShatter(config);
      }
    }
  }

  private popMostStressedBolt() {
    let bestIdx = -1;
    let bestScore = -1;
    const segs = this.arena.segments;
    for (let i = 0; i < this.arena.bolts.length; i++) {
      const bolt = this.arena.bolts[i];
      if (!bolt.intact) continue;
      const sc = segs[bolt.segIdx].stress + this.rand() * 2.2;
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) return;
    const b = this.arena.bolts[bestIdx];
    b.intact = false;
    const spd = 280 + this.rand() * 240;
    b.vx = b.nx * spd + (this.rand() - 0.5) * 90;
    b.vy = b.ny * spd - 50 + (this.rand() - 0.5) * 90;
    b.vrot = (this.rand() - 0.5) * 24;
    this.boltsLost++;
    soundEngine.playBoltSnap();

    // Sparks at snapped bolt hole!
    for (let k = 0; k < 7; k++) {
      const a = Math.atan2(b.ny, b.nx) + (this.rand() - 0.5) * 1.2;
      const sp = 140 + this.rand() * 220;
      this.particles.push({
        kind: 'spark',
        x: b.x, y: b.y, px: b.x, py: b.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 1.8,
        color: k < 3 ? '#ffffff' : '#f59e0b',
        life: 0,
        maxLife: 0.3 + this.rand() * 0.25,
        rot: 0,
        vrot: 0,
        gravity: 380,
      });
    }
  }

  private triggerPlatformShatter(config: SimConfig) {
    this.shattered = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.integrityPct = 0;
    this.shatterTimeSec = this.elapsedSec;
    this.shatterBallCount = this.balls.length;
    this.shatterAge = 0;
    this.hitstopTimer = 0.24; // juicy viral slow-mo crack beat!
    this.shakeMag = 20;
    this.flashAlpha = 0.72;

    soundEngine.playPlatformShatter();

    // Break entire bolted steel ring into flying rigid metal shards!
    this.shards = buildShatterShards(this.arena, this.rand);

    // Pop all remaining bolts violently outward
    for (const bolt of this.arena.bolts) {
      if (bolt.intact) {
        bolt.intact = false;
        const sp = 360 + this.rand() * 340;
        bolt.vx = bolt.nx * sp + (this.rand() - 0.5) * 140;
        bolt.vy = bolt.ny * sp - 70 + (this.rand() - 0.5) * 140;
        bolt.vrot = (this.rand() - 0.5) * 28;
        this.boltsLost++;
      }
    }

    // Stored radial pressure decompression bursts all packed balls outward!
    const pressFactor = Math.min(1.5, 0.7 + this.wallPressureMpa / Math.max(80, config.wallStrength));
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      const dist = Math.hypot(b.x, b.y) || 1;
      const normDist = Math.min(1.2, dist / this.arena.radius);
      const blast = (120 + normDist * 420) * pressFactor * (0.78 + this.rand() * 0.44);
      b.vx += (b.x / dist) * blast + (this.rand() - 0.5) * 85;
      b.vy += (b.y / dist) * blast - 65 + (this.rand() - 0.5) * 85;
      b.strain = 0;
      b.squash = 0;
    }

    // Triple expanding pressure shockwave rings
    this.shockwaves.push(
      { x: 0, y: 0, r: this.arena.radius * 0.85, maxR: 560, color: '#fbbf24', lineWidth: 8, life: 0, maxLife: 0.58 },
      { x: 0, y: 0, r: this.arena.radius * 0.95, maxR: 640, color: '#ffffff', lineWidth: 4, life: 0, maxLife: 0.44 },
      { x: 0, y: 0, r: this.arena.radius * 0.6, maxR: 480, color: '#ef4444', lineWidth: 5, life: 0, maxLife: 0.68 }
    );

    // Massive tungsten spark halo + steam pressure cloud!
    for (let k = 0; k < 110; k++) {
      const a = (k / 110) * Math.PI * 2 + (this.rand() - 0.5) * 0.1;
      const sx = Math.cos(a) * this.arena.radius;
      const sy = Math.sin(a) * this.arena.radius;
      const sp = 220 + this.rand() * 480;
      this.particles.push({
        kind: 'spark',
        x: sx, y: sy, px: sx, py: sy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        size: 2 + this.rand() * 2.6,
        color: k % 3 === 0 ? '#ffffff' : k % 3 === 1 ? '#fde047' : '#f97316',
        life: 0,
        maxLife: 0.45 + this.rand() * 0.65,
        rot: 0,
        vrot: 0,
        gravity: 440,
      });
    }
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const sx = Math.cos(a) * (this.arena.radius + 8);
      const sy = Math.sin(a) * (this.arena.radius + 8);
      this.spawnSteamBurst(sx, sy, Math.cos(a), Math.sin(a), 1);
    }
  }

  private updateDebrisAndParticles(dt: number) {
    // Flying sheared bolts
    for (const bolt of this.arena.bolts) {
      if (bolt.intact || bolt.alpha <= 0) continue;
      bolt.vy += 680 * dt;
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.rot += bolt.vrot * dt;
      if (bolt.y > 460) {
        bolt.y = 460;
        bolt.vy *= -0.35;
        bolt.vx *= 0.8;
      }
      if (this.shattered) {
        bolt.alpha = Math.max(0, bolt.alpha - dt * 0.16);
      }
    }

    // Flying steel shatter shards
    for (const sh of this.shards) {
      sh.vy += 620 * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.vrot * dt;
      sh.heat = Math.max(0, sh.heat - dt * 0.45);
      if (sh.y > 450) {
        sh.y = 450;
        sh.vy *= -0.28;
        sh.vx *= 0.72;
        sh.vrot *= 0.65;
      }
      if (this.shatterAge > 3.2) {
        sh.alpha = Math.max(0, sh.alpha - dt * 0.35);
      }
    }

    // Particles (swap-remove for zero GC)
    let i = this.particles.length;
    while (i-- > 0) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }
      p.px = p.x;
      p.py = p.y;
      p.vy += p.gravity * dt;
      if (p.kind === 'steam') {
        p.vx *= Math.pow(0.25, dt);
        p.vy *= Math.pow(0.25, dt);
        p.size += dt * 26;
      } else {
        p.vx *= Math.pow(0.7, dt);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    // Shockwaves
    let j = this.shockwaves.length;
    while (j-- > 0) {
      const sw = this.shockwaves[j];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.shockwaves[j] = this.shockwaves[this.shockwaves.length - 1];
        this.shockwaves.pop();
        continue;
      }
      const u = sw.life / sw.maxLife;
      sw.r += (sw.maxR - sw.r) * (1 - Math.pow(0.02, dt));
      sw.lineWidth = Math.max(0.5, sw.lineWidth * (1 - u * 0.08));
    }
  }

  public getTelemetry(fps: number, isRunning: boolean): LiveTelemetry {
    let statusLabel = 'STABİL';
    let statusTone: LiveTelemetry['statusTone'] = 'normal';
    if (this.shattered) {
      statusLabel = 'HAZNE PATLADI';
      statusTone = 'shattered';
    } else if (!isRunning) {
      statusLabel = 'DURAKLATILDI';
      statusTone = 'idle';
    } else if (this.integrityPct < 30) {
      statusLabel = 'KRİTİK AŞIRI BASINÇ';
      statusTone = 'critical';
    } else if (this.integrityPct < 98 || this.fillRatio >= 0.56) {
      statusLabel = 'ÇELİK ESNİYOR';
      statusTone = 'warning';
    } else if (this.pinchedCount > 0) {
      statusLabel = 'SIKIŞMA AKTİF';
      statusTone = 'normal';
    }

    return {
      ballCount: this.balls.length,
      totalCrushes: this.totalCrushes,
      pinchedCount: this.pinchedCount,
      elapsedSec: this.shattered && this.shatterTimeSec !== null ? this.shatterTimeSec : this.elapsedSec,
      fillRatio: this.fillRatio,
      wallPressureMpa: this.wallPressureMpa,
      peakPressureMpa: this.peakPressureMpa,
      integrityPct: this.integrityPct,
      boltsLost: this.boltsLost,
      totalBolts: this.arena.bolts.length,
      cracksCount: this.cracksCount,
      shattered: this.shattered,
      shatterTimeSec: this.shatterTimeSec,
      shatterBallCount: this.shatterBallCount,
      fps,
      statusLabel,
      statusTone,
    };
  }
}
