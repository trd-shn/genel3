import { ArenaGeometry, buildArenaGeometry, isPointInsideArena, shatterArenaIntoChunks } from './arenas';
import { SoundEngine } from './audio';
import { pickThemeColor } from './catalog';
import { evaluateMachineFrame } from './machines';
import {
  Ball,
  CapsuleSegment,
  CrushEffectId,
  MachineFrame,
  Particle,
  Shockwave,
  SimConfig,
  SimTelemetry,
  SupportForce,
  WallChunk,
} from './types';

export const BASE_ARENA_RADIUS = 258;
const MAX_BALLS = 1350;
const MAX_PARTICLES = 900;

interface PairContact {
  i: number;
  j: number;
  ux: number;
  uy: number;
  overlap: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Upsert strongest support contact per distinct solid bodyId (bounded to keep GC tiny) */
function addSupport(list: SupportForce[], s: SupportForce) {
  for (let i = 0; i < list.length; i++) {
    const existing = list[i];
    if (existing.bodyId === s.bodyId) {
      // Keep the deeper/stronger push or opposite wall side if genuinely opposite wall
      const sameDir = existing.nx * s.nx + existing.ny * s.ny > 0.1;
      if (sameDir) {
        if (s.pen > existing.pen) {
          existing.nx = s.nx;
          existing.ny = s.ny;
          existing.pen = s.pen;
          existing.closingVel = Math.max(existing.closingVel, s.closingVel);
          existing.isMoving = existing.isMoving || s.isMoving;
          if (s.zone) existing.zone = s.zone;
        }
        return;
      }
    }
  }
  if (list.length < 8) {
    list.push({ ...s });
  } else {
    // Replace weakest
    let minIdx = 0;
    for (let i = 1; i < list.length; i++) {
      if (list[i].pen < list[minIdx].pen) minIdx = i;
    }
    if (s.pen > list[minIdx].pen) {
      list[minIdx] = { ...s };
    }
  }
}

export class PhysicsWorld {
  public config: SimConfig;
  public arena: ArenaGeometry;
  public machineFrame: MachineFrame;
  public balls: Ball[] = [];
  public wallChunks: WallChunk[] = [];
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];

  public phase = 0;
  public elapsedTime = 0;
  public totalCrushed = 0;
  public peakBalls = 0;
  public breached = false;
  public breachTime = 0;
  public integrity = 1.0; // 1.0 -> 0.0
  public pressureBar = 28; // ambient idle hydraulic pressure
  public displayPressureBar = 28;
  public fillPercent = 0;
  public stressLevel = 0; // 0..1 visual warning & tremble level
  public cameraShake = 0;
  public flashAlpha = 0;
  public slamFlash = 0;
  public lastPopCascade = 0;
  public crushingNow = 0;
  public hitStopTimer = 0;
  public slowMoTimer = 0;
  public restartCountdown = 0;

  private nextBallId = 1;
  private colorCursor = 0;
  private firedSlamKeys = new Set<number>();
  private ventCursor = 0;
  private steamAccum = 0;
  private rngState = 101;
  private sound: SoundEngine;

  private rand(): number {
    if (!this.config.useSeed) return Math.random();
    let t = (this.rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Reusable spatial hash structures (zero per-frame heap churn)
  private grid = new Map<number, number[]>();
  private bucketPool: number[][] = [];
  private activePairs: PairContact[] = [];

  constructor(config: SimConfig, sound: SoundEngine) {
    this.config = { ...config };
    this.sound = sound;
    this.arena = buildArenaGeometry(config.arenaShape, BASE_ARENA_RADIUS * config.arenaScale);
    this.machineFrame = evaluateMachineFrame(config.machineId, 0, config.machineSpeed, this.arena.radius, true);
    this.reset();
  }

  public updateConfig(next: SimConfig) {
    const prev = this.config;
    const shapeChanged = prev.arenaShape !== next.arenaShape || Math.abs(prev.arenaScale - next.arenaScale) > 0.001;
    const machineChanged = prev.machineId !== next.machineId;
    const radiusChanged = Math.abs(prev.ballRadius - next.ballRadius) > 0.01;
    const themeChanged = prev.colorTheme !== next.colorTheme;

    this.config = { ...next };
    this.sound.setSettings(next.soundEnabled, next.soundVolume, next.machineSounds);

    if (shapeChanged) {
      this.arena = buildArenaGeometry(next.arenaShape, BASE_ARENA_RADIUS * next.arenaScale);
      if (!this.breached) {
        // Gently pull any out-of-bounds balls back inside the new arena shape
        for (const b of this.balls) {
          this.clampBallInsideArena(b, false);
        }
      }
    }

    if (radiusChanged) {
      for (const b of this.balls) {
        b.r = next.ballRadius;
      }
    }

    if (themeChanged) {
      this.balls.forEach((b, idx) => {
        const c = pickThemeColor(next.colorTheme, idx);
        b.color = c.color;
        b.accentColor = c.accent;
        b.hue = c.hue;
      });
    }

    if (machineChanged) {
      this.reset();
    } else {
      this.machineFrame = evaluateMachineFrame(
        next.machineId,
        this.phase,
        this.getEffectivePhaseRate(),
        this.arena.radius,
        true
      );
    }
  }

  public getEffectivePhaseRate(): number {
    const ramp = this.config.speedRampUp ? 1 + Math.min(1.6, this.elapsedTime * 0.042) : 1.0;
    return this.config.machineSpeed * ramp;
  }

  public reset() {
    this.rngState = ((Math.floor(this.config.seed) || 101) >>> 0) + 1;
    this.arena = buildArenaGeometry(this.config.arenaShape, BASE_ARENA_RADIUS * this.config.arenaScale);
    this.phase = this.getInitialPhase(this.config.machineId);
    this.elapsedTime = 0;
    this.totalCrushed = 0;
    this.breached = false;
    this.breachTime = 0;
    this.integrity = 1.0;
    this.pressureBar = 28;
    this.displayPressureBar = 28;
    this.fillPercent = 0;
    this.stressLevel = 0;
    this.cameraShake = 0;
    this.flashAlpha = 0;
    this.slamFlash = 0;
    this.lastPopCascade = 0;
    this.crushingNow = 0;
    this.hitStopTimer = 0;
    this.slowMoTimer = 0;
    this.restartCountdown = 0;
    this.balls = [];
    this.wallChunks = [];
    this.particles = [];
    this.shockwaves = [];
    this.firedSlamKeys.clear();
    this.colorCursor = 0;
    this.ventCursor = 0;

    this.machineFrame = evaluateMachineFrame(
      this.config.machineId,
      this.phase,
      this.getEffectivePhaseRate(),
      this.arena.radius,
      true
    );

    const count = Math.max(1, Math.min(25, this.config.initialBalls));
    for (let i = 0; i < count; i++) {
      this.spawnInitialBall(i, count);
    }
    this.peakBalls = this.balls.length;
    this.recomputeFill();
  }

  /** Start each machine in an immediately readable WIDE-OPEN anticipation pose so balls drop right in! */
  private getInitialPhase(id: SimConfig['machineId']): number {
    switch (id) {
      case 'c-press':
      case 'quad-smash':
      case 'pipe-and-fork':
      case 'big-press':
      case 'sw-hydraulic-press':
      case 'sw-scissors':
      case 'sw-trip-hammer':
      case 'sw-guillotine':
      case 'sw-camera-iris':
      case 'sw-double-iris':
      case 'sw-steel-peacocks':
      case 'sw-jaw-crusher':
        return 0.04; // Wide-open anticipation pose right before first strike!
      case 'the-hawk':
        return 0.02;
      case 'sw-scissor-jack':
        return 0.35;
      case 'sw-boxer-engine':
        return 0.25;
      case 'beat-hooks':
        return 1.3;
      case 'spinning-hooks':
      case 'hook-crush':
      case 'beat-arms':
      case 'twin-sticks':
        return 0.65;
      default:
        return 0.15;
    }
  }

  private spawnInitialBall(index: number, total: number) {
    const R = this.arena.radius;
    const r = this.config.ballRadius;
    // Place initial balls in the active catch zone (offset slightly so they move lively into the jaws!)
    let x = 0;
    let y = 0;
    const id = this.config.machineId;
    if (id === 'big-press' || id === 'sw-stamp-mill' || id === 'sw-guillotine') {
      const spread = (index - (total - 1) * 0.5) * (r * 3.0);
      x = clamp(spread, -R * 0.52, R * 0.52);
      y = R * 0.32 + (this.rand() - 0.5) * R * 0.22;
    } else if (id === 'sw-gear-crusher' || id === 'sw-shredder') {
      const spread = (index - (total - 1) * 0.5) * (r * 2.4);
      x = clamp(spread, -R * 0.36, R * 0.36);
      y = -R * 0.58 + (this.rand() - 0.5) * R * 0.14;
    } else if (id === 'sw-jaw-crusher') {
      x = -R * 0.06 + (this.rand() - 0.5) * R * 0.25;
      y = -R * 0.3 + index * r * 1.6;
    } else if (id === 'sw-trip-hammer') {
      x = R * 0.18 + (index - (total - 1) * 0.5) * r * 2.2;
      y = R * 0.22;
    } else if (id === 'sw-scissors') {
      x = R * 0.15 + (index - (total - 1) * 0.5) * r * 2.6;
      y = (this.rand() - 0.5) * R * 0.22;
    } else if (id === 'sw-boxer-engine') {
      const side = index % 2 === 0 ? -1 : 1;
      x = side * R * 0.62;
      y = (this.rand() - 0.5) * R * 0.32;
    } else if (id === 'sw-v-twin') {
      const side = index % 2 === 0 ? -1 : 1;
      x = side * R * 0.38;
      y = -R * 0.22;
    } else if (id === 'sw-wankel') {
      const a = (index / Math.max(1, total)) * Math.PI * 2 + Math.PI;
      x = Math.cos(a) * R * 0.78;
      y = Math.sin(a) * R * 0.78;
    } else if (id === 'sw-radial-engine') {
      const a = -Math.PI * 0.5 + (index / Math.max(1, total)) * Math.PI * 2;
      x = Math.cos(a) * R * 0.78;
      y = Math.sin(a) * R * 0.78;
    } else if (id === 'pipe-and-fork') {
      const spread = (index - (total - 1) * 0.5) * (r * 2.2);
      x = clamp(spread, -R * 0.14, R * 0.14);
      y = R * 0.12 - index * r * 1.4;
    } else if (
      id === 'c-press' ||
      id === 'quad-smash' ||
      id === 'the-hawk' ||
      id === 'sw-hydraulic-press' ||
      id === 'sw-camera-iris' ||
      id === 'sw-double-iris' ||
      id === 'sw-steel-peacocks' ||
      id === 'sw-scissor-jack'
    ) {
      const a = (index / Math.max(1, total)) * Math.PI * 2 + 0.4;
      const rad = total === 1 ? 0 : Math.min(R * 0.2, r * 2.2);
      x = Math.cos(a) * rad;
      y = Math.sin(a) * rad - (this.config.gravity > 0 ? R * 0.04 : 0);
    } else {
      const a = (index / Math.max(1, total)) * Math.PI * 2 + 0.55;
      const rad = R * (0.34 + (index % 3) * 0.11);
      x = Math.cos(a) * rad;
      y = Math.sin(a) * rad;
    }

    const vAng = index * 2.39996 + this.rand() * 0.8 + 0.35;
    const spd = this.config.ballSpeed * (0.88 + this.rand() * 0.24);
    const ball = this.createBall(x, y, Math.cos(vAng) * spd, Math.sin(vAng) * spd, 0.15);
    this.pushOutOfSteel(ball, this.machineFrame.segments, 8);
    this.clampBallInsideArena(ball, false);
    this.balls.push(ball);
  }

  /** Drop extra ball(s) interactively (e.g. canvas click or "+Top" button) */
  public spawnBallsAt(x: number, y: number, count = 1) {
    if (this.balls.length >= MAX_BALLS) return;
    for (let i = 0; i < count; i++) {
      if (this.balls.length >= MAX_BALLS) break;
      const jitterA = Math.random() * Math.PI * 2;
      const jitterD = count > 1 ? Math.random() * this.config.ballRadius * 1.6 : 0;
      const bx = x + Math.cos(jitterA) * jitterD;
      const by = y + Math.sin(jitterA) * jitterD;
      const vAng = Math.random() * Math.PI * 2;
      const spd = this.config.ballSpeed * (0.75 + Math.random() * 0.45);
      const b = this.createBall(bx, by, Math.cos(vAng) * spd, Math.sin(vAng) * spd, 0.25);
      this.pushOutOfSteel(b, this.machineFrame.segments, 6);
      if (!this.breached) {
        this.clampBallInsideArena(b, false);
      }
      this.balls.push(b);
    }
    this.peakBalls = Math.max(this.peakBalls, this.balls.length);
  }

  private createBall(
    x: number,
    y: number,
    vx: number,
    vy: number,
    spawnInvuln: number,
    overrideColor?: { color: string; accent: string; hue: number }
  ): Ball {
    const picked = overrideColor ?? pickThemeColor(this.config.colorTheme, this.colorCursor++);
    return {
      id: this.nextBallId++,
      x,
      y,
      vx,
      vy,
      r: this.config.ballRadius,
      hue: picked.hue,
      color: picked.color,
      accentColor: picked.accent,
      rotation: Math.random() * Math.PI * 2,
      angVel: (Math.random() - 0.5) * 6,
      spawnInvuln,
      crushProgress: 0,
      squashRatio: 1.0,
      squashAxis: 0,
      pinchIntensity: 0,
      supports: [],
      nextSupports: [],
      seed: Math.random() * 1000,
      popIn: 0.25,
    };
  }

  private pushOutOfSteel(b: Ball, segments: CapsuleSegment[], passes = 4) {
    for (let p = 0; p < passes; p++) {
      let moved = false;
      for (let s = 0; s < segments.length; s++) {
        const seg = segments[s];
        const abx = seg.bx - seg.ax;
        const aby = seg.by - seg.ay;
        const abLenSq = abx * abx + aby * aby;
        const t = abLenSq > 1e-6 ? clamp(((b.x - seg.ax) * abx + (b.y - seg.ay) * aby) / abLenSq, 0, 1) : 0;
        const cx = seg.ax + abx * t;
        const cy = seg.ay + aby * t;
        let dx = b.x - cx;
        let dy = b.y - cy;
        let d = Math.hypot(dx, dy);
        const minDist = b.r + seg.radius + 1;
        if (d < minDist) {
          if (d < 1e-4) {
            dx = 0;
            dy = -1;
            d = 1;
          }
          const push = minDist - d;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  private clampBallInsideArena(b: Ball, recordSupport: boolean): number {
    const edges = this.arena.edges;
    const r = b.r;
    const rest = clamp(this.config.restitution, 0.35, 1.03);
    let wallPenSum = 0;

    for (let e = 0; e < edges.length; e++) {
      const edge = edges[e];
      const abx = edge.bx - edge.ax;
      const aby = edge.by - edge.ay;
      const lenSq = abx * abx + aby * aby;
      const t = lenSq > 1e-6 ? clamp(((b.x - edge.ax) * abx + (b.y - edge.ay) * aby) / lenSq, 0, 1) : 0;
      const cx = edge.ax + abx * t;
      const cy = edge.ay + aby * t;
      const dx = b.x - cx;
      const dy = b.y - cy;

      if (t > 0.001 && t < 0.999) {
        const signed = dx * edge.nx + dy * edge.ny;
        if (signed < r && signed > -r * 3.5) {
          const pen = r - signed;
          wallPenSum += pen;
          b.x += edge.nx * pen;
          b.y += edge.ny * pen;
          const vn = b.vx * edge.nx + b.vy * edge.ny;
          if (vn < 0) {
            b.vx -= (1 + rest) * vn * edge.nx;
            b.vy -= (1 + rest) * vn * edge.ny;
          }
          if (recordSupport && pen > 0.15) {
            addSupport(b.supports, {
              bodyId: 'wall',
              isMoving: false,
              nx: edge.nx,
              ny: edge.ny,
              pen,
              closingVel: Math.max(0, -vn),
              zone: 'wall',
            });
          }
        }
      } else {
        const dist = Math.hypot(dx, dy);
        if (dist < r && dist > 1e-5) {
          const signed = dx * edge.nx + dy * edge.ny;
          if (signed >= -r * 0.85) {
            const nx = signed >= 0 ? dx / dist : edge.nx;
            const ny = signed >= 0 ? dy / dist : edge.ny;
            const pen = r - dist;
            wallPenSum += pen;
            b.x += nx * pen;
            b.y += ny * pen;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= (1 + rest) * vn * nx;
              b.vy -= (1 + rest) * vn * ny;
            }
            if (recordSupport && pen > 0.15) {
              addSupport(b.supports, {
                bodyId: 'wall',
                isMoving: false,
                nx,
                ny,
                pen,
                closingVel: Math.max(0, -vn),
                zone: 'wall',
              });
            }
          }
        }
      }
    }

    // Ironclad containment safety: if a high-force ram ever shoved a ball past the polygon boundary,
    // snap it straight back onto the nearest inner edge AND register exact opposing wall compression!
    if (!isPointInsideArena(this.arena, b.x, b.y)) {
      let bestDistSq = Infinity;
      let bestCx = 0;
      let bestCy = 0;
      let bestNx = 0;
      let bestNy = 0;
      for (let e = 0; e < edges.length; e++) {
        const edge = edges[e];
        const abx = edge.bx - edge.ax;
        const aby = edge.by - edge.ay;
        const lenSq = abx * abx + aby * aby;
        const t = lenSq > 1e-6 ? clamp(((b.x - edge.ax) * abx + (b.y - edge.ay) * aby) / lenSq, 0, 1) : 0;
        const cx = edge.ax + abx * t;
        const cy = edge.ay + aby * t;
        const dx = b.x - cx;
        const dy = b.y - cy;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestCx = cx;
          bestCy = cy;
          bestNx = edge.nx;
          bestNy = edge.ny;
        }
      }
      const outDist = Math.sqrt(bestDistSq);
      const totalPen = outDist + r;
      wallPenSum += totalPen;
      b.x = bestCx + bestNx * (r * 0.55);
      b.y = bestCy + bestNy * (r * 0.55);
      const vn = b.vx * bestNx + b.vy * bestNy;
      if (vn < 0) {
        b.vx -= (1 + rest * 0.5) * vn * bestNx;
        b.vy -= (1 + rest * 0.5) * vn * bestNy;
      }
      if (recordSupport) {
        addSupport(b.supports, {
          bodyId: 'wall',
          isMoving: false,
          nx: bestNx,
          ny: bestNy,
          pen: totalPen,
          closingVel: Math.max(40, -vn),
          zone: 'wall',
        });
      }
    }

    return wallPenSum;
  }

  /** Manually or automatically shatter the entire steel arena containment chamber! */
  public triggerBreach() {
    if (this.breached) return;
    this.breached = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.breachTime = this.elapsedTime;
    this.integrity = 0;
    this.stressLevel = 1.0;
    this.hitStopTimer = 0.045;
    this.slowMoTimer = 0.65;
    this.cameraShake = 30;
    this.flashAlpha = 0.88;
    this.restartCountdown = this.config.autoRestartDelay;

    // Shatter bolted steel flange into rotating debris chunks
    this.wallChunks = shatterArenaIntoChunks(this.arena, 640);

    // Massive radial explosive decompression of every single packed ball!
    const R = this.arena.radius;
    for (const b of this.balls) {
      const dist = Math.hypot(b.x, b.y);
      const ang = dist > 2 ? Math.atan2(b.y, b.x) : Math.random() * Math.PI * 2;
      const radialBias = 0.55 + clamp(dist / R, 0, 1) * 0.85;
      const blastSpd = (430 + Math.random() * 480) * radialBias;
      const swirl = (Math.random() - 0.5) * 160;
      const rx = Math.cos(ang);
      const ry = Math.sin(ang);
      b.vx = b.vx * 0.25 + rx * blastSpd - ry * swirl;
      b.vy = b.vy * 0.25 + ry * blastSpd + rx * swirl - 60;
      b.angVel = (Math.random() - 0.5) * 20;
      b.crushProgress = 0;
      b.squashRatio = 1.0;
      b.pinchIntensity = 0;
    }

    // Concentric blast shockwaves
    this.shockwaves.push(
      { x: 0, y: 0, radius: R * 0.6, maxRadius: R * 2.7, color: '#ffffff', alpha: 0.95, lineWidth: 10, life: 0, maxLife: 0.55 },
      { x: 0, y: 0, radius: R * 0.8, maxRadius: R * 2.3, color: '#f59e0b', alpha: 0.85, lineWidth: 6, life: 0, maxLife: 0.45 },
      { x: 0, y: 0, radius: R * 0.4, maxRadius: R * 1.9, color: '#ef4444', alpha: 0.7, lineWidth: 4, life: 0, maxLife: 0.65 }
    );

    // Fiery metal sparks, torn steel rivets, and pressurized steam clouds around the ring
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = R * (0.85 + Math.random() * 0.2);
      const spd = 280 + Math.random() * 760;
      this.pushParticle({
        x: Math.cos(a) * rad,
        y: Math.sin(a) * rad,
        vx: Math.cos(a) * spd + (Math.random() - 0.5) * 180,
        vy: Math.sin(a) * spd + (Math.random() - 0.5) * 180,
        size: 2.2 + Math.random() * 3.8,
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fbbf24' : '#f97316',
        alpha: 1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.65,
        kind: 'spark',
        angle: a,
        angVel: 0,
        gravityScale: 0.55,
        drag: 0.97,
      });
    }

    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + Math.random() * 0.15;
      const spd = 340 + Math.random() * 520;
      this.pushParticle({
        x: Math.cos(a) * (R + 14),
        y: Math.sin(a) * (R + 14),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 80,
        size: 5 + Math.random() * 3,
        color: '#94a3b8',
        alpha: 1,
        life: 0,
        maxLife: 1.4 + Math.random() * 0.9,
        kind: 'rivet',
        angle: Math.random() * Math.PI,
        angVel: (Math.random() - 0.5) * 18,
        gravityScale: 1.1,
        drag: 0.992,
      });
    }

    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 120 + Math.random() * 280;
      this.pushParticle({
        x: Math.cos(a) * R,
        y: Math.sin(a) * R,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 20 + Math.random() * 28,
        color: i % 3 === 0 ? '#f59e0b' : '#cbd5e1',
        alpha: 0.55,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.8,
        kind: 'smoke',
        angle: Math.random() * Math.PI * 2,
        angVel: (Math.random() - 0.5) * 2,
        gravityScale: -0.08,
        drag: 0.93,
      });
    }

    this.sound.playArenaExplosion();
  }

  /** Step simulation forward by `rawDt` seconds (scaled by UI timeScale) */
  public step(rawDt: number, timeScale = 1.0) {
    const dtClamped = Math.min(rawDt, 0.033);

    // Hit-stop freeze frame right on catastrophic explosion impact!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dtClamped;
      this.flashAlpha = Math.max(0, this.flashAlpha - dtClamped * 1.4);
      return;
    }

    let slowFactor = 1.0;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dtClamped);
      const t = 1 - this.slowMoTimer / 0.65; // 0 -> 1
      slowFactor = 0.34 + 0.66 * (t * t);
    }

    const dt = dtClamped * timeScale * slowFactor;
    if (dt <= 0) return;

    if (!this.breached) {
      this.elapsedTime += dt;
    } else if (this.config.autoRestart) {
      this.restartCountdown -= dtClamped;
      if (this.restartCountdown <= 0) {
        this.reset();
        return;
      }
    }

    // Decay visual screen juice
    this.cameraShake = Math.max(0, this.cameraShake * Math.pow(0.015, dtClamped));
    this.flashAlpha = Math.max(0, this.flashAlpha - dtClamped * 2.2);
    this.slamFlash = Math.max(0, this.slamFlash - dtClamped * 5.0);

    const phaseRate = this.getEffectivePhaseRate() * (this.breached ? 0.22 : 1.0);
    // High substep count guarantees ZERO tunneling and razor-accurate true pinch detection!
    const substeps = this.breached ? 4 : Math.max(8, Math.min(14, Math.ceil(9 * Math.max(1, phaseRate * timeScale))));
    const subDt = dt / substeps;

    const toPopThisFrame: Ball[] = [];
    const poppedIds = new Set<number>();
    let frameWallPen = 0;
    let frameOverlapEnergy = 0;
    let frameCrushingCount = 0;

    // Reset per-frame peak visual indicators smoothly
    for (const b of this.balls) {
      b.pinchIntensity *= 0.65;
      b.squashRatio += (1.0 - b.squashRatio) * Math.min(1, dtClamped * 16);
      b.popIn = Math.min(1.0, b.popIn + dtClamped * 8.5);
      b.debugNormalA = undefined;
      b.debugNormalB = undefined;
      if (b.spawnInvuln > 0) b.spawnInvuln = Math.max(0, b.spawnInvuln - dt);
    }

    let latestFrame = this.machineFrame;

    for (let stepIdx = 0; stepIdx < substeps; stepIdx++) {
      this.phase += phaseRate * subDt;
      const isLast = stepIdx === substeps - 1;
      latestFrame = evaluateMachineFrame(
        this.config.machineId,
        this.phase,
        phaseRate,
        this.arena.radius,
        isLast,
        this.breached ? undefined : this.firedSlamKeys
      );

      // Handle steel-on-steel jaw slam audio & sparks!
      if (!this.breached && latestFrame.slamPoints.length > 0) {
        for (const sp of latestFrame.slamPoints) {
          this.sound.playMachineSlam(sp.intensity);
          this.cameraShake = Math.max(this.cameraShake, 4.5 * sp.intensity);
          this.slamFlash = Math.max(this.slamFlash, 0.85 * sp.intensity);
          this.spawnSlamSparks(sp.x, sp.y, sp.intensity);
        }
      }

      const segs = latestFrame.segments;
      const nBalls = this.balls.length;
      const grav = this.breached ? Math.max(460, this.config.gravity + 320) : this.config.gravity;
      const rest = clamp(this.config.restitution, 0.4, 1.02);
      const targetSpd = this.config.ballSpeed;

      // 1. Clear substep supports & integrate velocities/positions
      for (let i = 0; i < nBalls; i++) {
        const b = this.balls[i];
        b.supports.length = 0;
        b.vy += grav * subDt;

        // Gentle zero-gravity energy preservation so balls keep dancing briskly like NexusBoxLab!
        if (!this.breached && grav < 40 && nBalls < 280) {
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > 1 && spd < targetSpd * 0.72) {
            const boost = 1 + subDt * 1.1;
            b.vx *= boost;
            b.vy *= boost;
          }
        }

        // Prevent runaway velocity spikes in hyper-packed chambers
        const maxV = this.breached ? 1600 : 880;
        const vSq = b.vx * b.vx + b.vy * b.vy;
        if (vSq > maxV * maxV) {
          const inv = maxV / Math.sqrt(vSq);
          b.vx *= inv;
          b.vy *= inv;
        }

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.rotation += b.angVel * subDt;
      }

      // 2. SIMULTANEOUS capsule segment collision detection per ball
      // (Evaluating raw contacts first keeps a pinched ball dead-center between closing jaws!)
      for (let i = 0; i < nBalls; i++) {
        const b = this.balls[i];
        if (poppedIds.has(b.id)) continue;

        let pushX = 0;
        let pushY = 0;
        let maxPenX = 0;
        let maxPenY = 0;
        let hitCount = 0;

        for (let s = 0; s < segs.length; s++) {
          const seg = segs[s];
          const abx = seg.bx - seg.ax;
          const aby = seg.by - seg.ay;
          const abLenSq = abx * abx + aby * aby;
          const t = abLenSq > 1e-6 ? clamp(((b.x - seg.ax) * abx + (b.y - seg.ay) * aby) / abLenSq, 0, 1) : 0;
          const cx = seg.ax + abx * t;
          const cy = seg.ay + aby * t;
          let dx = b.x - cx;
          let dy = b.y - cy;
          const minDist = b.r + seg.radius;
          const dSq = dx * dx + dy * dy;
          if (dSq >= minDist * minDist) continue;

          let d = Math.sqrt(dSq);
          let nx: number;
          let ny: number;
          if (d < 1e-4) {
            // Exactly centered on thin segment: push along segment velocity or perpendicular
            const svx = seg.vax + (seg.vbx - seg.vax) * t;
            const svy = seg.vay + (seg.vby - seg.vay) * t;
            const svl = Math.hypot(svx, svy);
            if (svl > 1) {
              nx = svx / svl;
              ny = svy / svl;
            } else {
              const l = Math.sqrt(abLenSq) || 1;
              nx = -aby / l;
              ny = abx / l;
            }
            d = 0;
          } else {
            nx = dx / d;
            ny = dy / d;
          }

          const pen = minDist - d;
          // Exact interpolated surface velocity at contact point
          const svx = seg.vax + (seg.vbx - seg.vax) * t;
          const svy = seg.vay + (seg.vby - seg.vay) * t;
          const relVn = (b.vx - svx) * nx + (b.vy - svy) * ny;

          if (!this.breached) {
            addSupport(b.supports, {
              bodyId: seg.bodyId,
              isMoving: seg.isMoving,
              nx,
              ny,
              pen,
              closingVel: Math.max(0, -relVn),
              zone: seg.zone,
            });
          }

          // Accumulate opposing pushes symmetrically
          pushX += nx * pen;
          pushY += ny * pen;
          maxPenX = Math.max(maxPenX, Math.abs(nx * pen));
          maxPenY = Math.max(maxPenY, Math.abs(ny * pen));
          hitCount++;

          // Accurate velocity reflection relative to moving steel surface
          if (relVn < 0) {
            const effRest = b.supports.length >= 2 ? rest * 0.25 : Math.min(rest, 0.94);
            const imp = -(1 + effRest) * relVn;
            b.vx += nx * imp;
            b.vy += ny * imp;
            // Subtle tangential spin transfer from moving steel surface
            const tx = -ny;
            const ty = nx;
            const relVt = (b.vx - svx) * tx + (b.vy - svy) * ty;
            b.angVel = clamp(b.angVel - relVt * 0.015, -18, 18);
          }
        }

        if (hitCount === 1) {
          b.x += pushX;
          b.y += pushY;
        } else if (hitCount > 1) {
          // Clamp total move so two same-side corner segments don't double-launch,
          // while two strictly opposite jaws cancel cleanly to 0 keeping the ball pinned!
          const len = Math.hypot(pushX, pushY);
          const cap = Math.hypot(maxPenX, maxPenY) * 1.08;
          if (len > cap && len > 1e-5) {
            const k = cap / len;
            b.x += pushX * k;
            b.y += pushY * k;
          } else {
            b.x += pushX;
            b.y += pushY;
          }
        }
      }

      // 3. Arena wall containment & wall support recording (while intact)
      if (!this.breached) {
        for (let i = 0; i < nBalls; i++) {
          const b = this.balls[i];
          if (poppedIds.has(b.id)) continue;
          frameWallPen += this.clampBallInsideArena(b, true);
        }
      } else {
        // After breach, let balls bounce across wide workshop bounds & tumble freely off-screen cleanly
        const boundR = this.arena.radius * 4.5;
        for (let i = 0; i < nBalls; i++) {
          const b = this.balls[i];
          if (b.y > this.arena.radius * 2.15) {
            b.y = this.arena.radius * 2.15;
            b.vy = -Math.abs(b.vy) * 0.56;
            b.vx *= 0.94;
          }
          if (Math.abs(b.x) > boundR) {
            b.vx *= 0.9;
          }
        }
      }

      // 4. Spatial-hash O(n) ball-to-ball collision resolution
      frameOverlapEnergy += this.resolveBallPairs(rest);

      // Keep every outer-rim ball strictly inside the intact steel liner after dense pair separation
      if (!this.breached && isLast) {
        for (let i = 0; i < nBalls; i++) {
          const b = this.balls[i];
          if (!poppedIds.has(b.id)) this.clampBallInsideArena(b, false);
        }
      }

      // 5. TRUE OPPOSING-FORCE PINCH DETECTION (with 3-pass solid-backed force chain propagation!)
      if (!this.breached) {
        this.propagateSupportChains(3);

        const hardness = this.config.ballCrushHardness; // default 0.36
        const activeThisSub = this.evaluateTruePinches(subDt, hardness, poppedIds, toPopThisFrame);
        if (isLast) frameCrushingCount = activeThisSub;
      }
    }

    this.machineFrame = latestFrame;
    this.crushingNow = frameCrushingCount;

    // 6. Execute confirmed pops & spawn daughter copies out of exact machine vents!
    if (toPopThisFrame.length > 0 && !this.breached) {
      this.processPoppedBalls(toPopThisFrame, poppedIds);
    }

    // 7. Recompute geometric packing %, industrial BAR pressure & check platform explosion!
    this.recomputeFill();
    this.updatePressureAndBreach(dtClamped, frameWallPen / substeps, frameOverlapEnergy / substeps);

    // 8. Update shattered wall debris chunks, particles & shockwaves
    this.updateDebrisAndVfx(dt, dtClamped);
  }

  private resolveBallPairs(rest: number): number {
    const balls = this.balls;
    const n = balls.length;
    this.activePairs.length = 0;
    if (n < 2) return 0;

    // Recycle grid buckets
    for (const bucket of this.grid.values()) {
      bucket.length = 0;
      this.bucketPool.push(bucket);
    }
    this.grid.clear();

    const cellSize = Math.max(this.config.ballRadius * 2.35, 16);
    const invCell = 1 / cellSize;

    const hash = (cx: number, cy: number) => ((cx + 2048) << 12) | (cy + 2048);

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      const cx = Math.floor(b.x * invCell);
      const cy = Math.floor(b.y * invCell);
      const key = hash(cx, cy);
      let bucket = this.grid.get(key);
      if (!bucket) {
        bucket = this.bucketPool.pop() ?? [];
        this.grid.set(key, bucket);
      }
      bucket.push(i);
    }

    let overlapEnergy = 0;
    // Slight damping when heavily packed prevents vibrating popcorn instability
    const packDamp = n > 200 ? 0.55 : n > 80 ? 0.78 : 0.94;
    const pairRest = Math.min(rest, 0.96) * packDamp;

    for (let i = 0; i < n; i++) {
      const bi = balls[i];
      const cx = Math.floor(bi.x * invCell);
      const cy = Math.floor(bi.y * invCell);

      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const bucket = this.grid.get(hash(cx + ox, cy + oy));
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const j = bucket[k];
            if (j <= i) continue;
            const bj = balls[j];
            const dx = bj.x - bi.x;
            const dy = bj.y - bi.y;
            const minDist = bi.r + bj.r;
            const dSq = dx * dx + dy * dy;
            if (dSq >= minDist * minDist) continue;

            let d = Math.sqrt(dSq);
            let ux: number;
            let uy: number;
            if (d < 1e-4) {
              const a = (i * 1.7 + j * 2.9) % (Math.PI * 2);
              ux = Math.cos(a);
              uy = Math.sin(a);
              d = 0;
            } else {
              ux = dx / d;
              uy = dy / d;
            }

            const overlap = minDist - d;
            overlapEnergy += overlap;

            // Positional separation (slightly softer when heavily compressed to keep stack stable)
            const sep = overlap * (n > 350 ? 0.42 : 0.48);
            bi.x -= ux * sep;
            bi.y -= uy * sep;
            bj.x += ux * sep;
            bj.y += uy * sep;

            // Velocity impulse
            const rvx = bj.vx - bi.vx;
            const rvy = bj.vy - bi.vy;
            const vn = rvx * ux + rvy * uy;
            if (vn < 0) {
              const imp = -0.5 * (1 + pairRest) * vn;
              bi.vx -= ux * imp;
              bi.vy -= uy * imp;
              bj.vx += ux * imp;
              bj.vy += uy * imp;
            }

            if (!this.breached && overlap > bi.r * 0.065) {
              this.activePairs.push({ i, j, ux, uy, overlap });
            }
          }
        }
      }
    }

    return overlapEnergy;
  }

  /**
   * Propagate directional rigid-body push vectors through tightly packed ball chains.
   * This allows a whole group of balls sandwiched inside a closing box/diamond/scoop
   * (e.g. Quad Smash, The Hawk, Big Press floor pile) to feel genuine opposing compression,
   * while a crowd pushed by only ONE ram into open air receives ZERO opposing vector and NEVER pops!
   */
  private propagateSupportChains(passes: number) {
    const pairs = this.activePairs;
    if (pairs.length === 0) return;
    const balls = this.balls;

    for (let p = 0; p < passes; p++) {
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        b.nextSupports.length = 0;
        for (let k = 0; k < b.supports.length; k++) {
          b.nextSupports.push({ ...b.supports[k] });
        }
      }

      for (let k = 0; k < pairs.length; k++) {
        const pair = pairs[k];
        const bi = balls[pair.i];
        const bj = balls[pair.j];
        const { ux, uy, overlap } = pair;

        // Forward: i -> j along +u
        for (let s = 0; s < bi.supports.length; s++) {
          const sup = bi.supports[s];
          const align = sup.nx * ux + sup.ny * uy;
          if (align > 0.56 && sup.pen > bi.r * 0.08) {
            const transPen = Math.min(sup.pen, overlap * 1.55) * (0.72 + align * 0.22);
            if (transPen > bj.r * 0.09) {
              addSupport(bj.nextSupports, {
                bodyId: sup.bodyId,
                isMoving: sup.isMoving,
                nx: ux,
                ny: uy,
                pen: transPen,
                closingVel: sup.closingVel * 0.85,
                zone: sup.zone,
              });
            }
          }
        }

        // Backward: j -> i along -u
        for (let s = 0; s < bj.supports.length; s++) {
          const sup = bj.supports[s];
          const align = sup.nx * -ux + sup.ny * -uy;
          if (align > 0.56 && sup.pen > bj.r * 0.08) {
            const transPen = Math.min(sup.pen, overlap * 1.55) * (0.72 + align * 0.22);
            if (transPen > bi.r * 0.09) {
              addSupport(bi.nextSupports, {
                bodyId: sup.bodyId,
                isMoving: sup.isMoving,
                nx: -ux,
                ny: -uy,
                pen: transPen,
                closingVel: sup.closingVel * 0.85,
                zone: sup.zone,
              });
            }
          }
        }
      }

      // Swap buffers
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        const tmp = b.supports;
        b.supports = b.nextSupports;
        b.nextSupports = tmp;
      }
    }
  }

  /**
   * IRONCLAD PINCH LAW:
   * A ball can ONLY squash and pop if it has two STRICTLY OPPOSING contacts (`dot < -0.58`)
   * from two DIFFERENT solid structures (`bodyIdA !== bodyIdB`), at least ONE of which is an
   * actively powered moving machine part, physically compressing the ball beyond `hardness`.
   */
  private evaluateTruePinches(
    subDt: number,
    hardness: number,
    poppedIds: Set<number>,
    toPop: Ball[]
  ): number {
    let crushingCount = 0;
    const balls = this.balls;

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (poppedIds.has(b.id) || b.spawnInvuln > 0) {
        b.crushProgress = Math.max(0, b.crushProgress - subDt * 12);
        continue;
      }

      const sups = b.supports;
      if (sups.length < 2) {
        b.crushProgress = Math.max(0, b.crushProgress - subDt * 14);
        continue;
      }

      let bestRatio = 0;
      let bestMinPen = 0;
      let bestA: SupportForce | null = null;
      let bestB: SupportForce | null = null;

      for (let a = 0; a < sups.length; a++) {
        const sA = sups[a];
        for (let c = a + 1; c < sups.length; c++) {
          const sB = sups[c];
          // Must be TWO DIFFERENT rigid structures!
          if (sA.bodyId === sB.bodyId) continue;
          // At least ONE must be a moving powered machine body!
          if (!sA.isMoving && !sB.isMoving) continue;

          // Strictly opposing inward normals (> ~125 degrees apart)
          const dot = sA.nx * sB.nx + sA.ny * sB.ny;
          if (dot > -0.58) continue;

          const minPen = Math.min(sA.pen, sB.pen);
          const oppWeight = (-dot - 0.58) / 0.42; // 0..1 stronger as angle -> 180 deg
          const totalSqueeze = (sA.pen + sB.pen) * (0.78 + oppWeight * 0.22);
          const ratio = totalSqueeze / (2 * b.r);

          if (ratio > bestRatio && minPen > b.r * 0.07) {
            bestRatio = ratio;
            bestMinPen = minPen;
            bestA = sA;
            bestB = sB;
          }
        }
      }

      if (bestA && bestB && bestRatio > 0.08) {
        // Real-time visual flattening perpendicular to the exact pinch axis!
        const axisAngle = Math.atan2(bestA.ny - bestB.ny, bestA.nx - bestB.nx);
        const targetSquash = clamp(1 - bestRatio * 0.88, 0.34, 1.0);
        if (targetSquash < b.squashRatio) {
          b.squashRatio = targetSquash;
          b.squashAxis = axisAngle;
        }
        b.debugNormalA = { x: bestA.nx, y: bestA.ny };
        b.debugNormalB = { x: bestB.nx, y: bestB.ny };

        // Must cross real physical compression threshold on BOTH sides!
        const minSideReq = b.r * (0.14 + (hardness - 0.3) * 0.22);
        if (bestRatio >= hardness * 0.84 && bestMinPen >= minSideReq) {
          crushingCount++;
          b.pinchIntensity = Math.max(b.pinchIntensity, clamp(bestRatio / hardness, 0.25, 1.0));

          // Zone tagging (especially distinct for Corner Hooks!)
          if (bestA.bodyId === 'wall' || bestB.bodyId === 'wall') {
            const cornerDist = Math.abs(Math.abs(b.x) - Math.abs(b.y));
            b.pinchZone = cornerDist < this.arena.radius * 0.26 && Math.hypot(b.x, b.y) > this.arena.radius * 0.68 ? 'corner' : 'wall';
          } else {
            b.pinchZone = 'center';
          }

          const excess = Math.max(0, (bestRatio - hardness * 0.78) / Math.max(0.15, 1 - hardness * 0.78));
          // Fast decisive rupture when flattened severely; brief visible glow frame for lighter pinches
          const rate = bestRatio > hardness + 0.26 ? 95 : 22 + excess * 68;
          b.crushProgress += subDt * rate;

          if (b.crushProgress >= 1.0) {
            poppedIds.add(b.id);
            toPop.push(b);
          }
        } else {
          // Ball is only slightly nudged between two approaching surfaces — let it escape cleanly!
          b.pinchIntensity = Math.max(b.pinchIntensity, clamp(bestRatio * 0.8, 0, 0.3));
          b.crushProgress = Math.max(0, b.crushProgress - subDt * 9);
        }
      } else {
        b.crushProgress = Math.max(0, b.crushProgress - subDt * 14);
      }
    }

    return crushingCount;
  }

  private processPoppedBalls(popped: Ball[], poppedIds: Set<number>) {
    // Remove popped balls from world
    this.balls = this.balls.filter((b) => !poppedIds.has(b.id));
    this.totalCrushed += popped.length;
    this.lastPopCascade = popped.length;

    const vents = this.machineFrame.vents;
    const segs = this.machineFrame.segments;
    const split = clamp(Math.round(this.config.splitCount), 1, 6);
    const baseSpd = this.config.ballSpeed;

    // Limit visual particle overload during massive 30-ball simultaneous crushes
    const fxStride = popped.length > 16 ? 2 : 1;

    popped.forEach((dead, idx) => {
      if (idx % fxStride === 0) {
        this.spawnCrushEffect(dead.x, dead.y, dead.color, dead.r, this.config.crushEffect);
      }
      if (idx < 6) {
        this.sound.playPop(this.config.popSound, idx);
      }

      // Corner Hooks assigns distinct vivid colors per crush zone (center / wall / corner)!
      let zoneOverride: { color: string; accent: string; hue: number } | undefined;
      if (this.config.machineId === 'corner-hooks') {
        if (dead.pinchZone === 'center') zoneOverride = { color: '#ff3b7f', accent: '#fda4af', hue: 340 };
        else if (dead.pinchZone === 'wall') zoneOverride = { color: '#fbbf24', accent: '#fde68a', hue: 42 };
        else if (dead.pinchZone === 'corner') zoneOverride = { color: '#22e582', accent: '#86efac', hue: 148 };
      }

      const hardPackCap =
        this.config.burstMode === 'pressure' && this.fillPercent >= Math.max(94, this.config.burstFillPercent * 1.28);
      for (let c = 0; c < split; c++) {
        if (this.balls.length >= MAX_BALLS || (hardPackCap && c > 0)) break;

        // Choose ejection vent matching each exact machine's design
        const vent = vents.length > 0 ? vents[(this.ventCursor++) % vents.length] : null;
        let sx = dead.x;
        let sy = dead.y;
        let dirA = Math.random() * Math.PI * 2;

        if (vent) {
          const jitter = (this.rand() - 0.5) * this.config.ballRadius * 1.4;
          const perpX = -vent.dirY;
          const perpY = vent.dirX;
          sx = vent.x + perpX * jitter + vent.dirX * (this.rand() * this.config.ballRadius * 0.6);
          sy = vent.y + perpY * jitter + vent.dirY * (this.rand() * this.config.ballRadius * 0.6);
          dirA = Math.atan2(vent.dirY, vent.dirX) + (this.rand() - 0.5) * vent.spread;
        }

        const boost = vent?.speedBoost ?? 1.0;
        const spd = baseSpd * boost * (0.9 + this.rand() * 0.42);
        const child = this.createBall(
          sx,
          sy,
          Math.cos(dirA) * spd,
          Math.sin(dirA) * spd,
          0.32, // Safe spawn cooldown so copies visibly spray into the chamber before re-pinch!
          zoneOverride
        );

        // Nudge strictly clear of steel segments and inside the chamber
        this.pushOutOfSteel(child, segs, 5);
        this.clampBallInsideArena(child, false);
        this.balls.push(child);
      }
    });

    this.peakBalls = Math.max(this.peakBalls, this.balls.length);
    if (popped.length >= 4) {
      this.cameraShake = Math.max(this.cameraShake, Math.min(7, popped.length * 0.45));
    }
  }

  private recomputeFill() {
    const freeArea = Math.max(this.arena.area * 0.36, this.arena.area - this.machineFrame.solidArea);
    const r = this.config.ballRadius;
    const totalBallArea = this.balls.length * Math.PI * r * r;
    this.fillPercent = (totalBallArea / freeArea) * 100;
  }

  private updatePressureAndBreach(dt: number, avgWallPen: number, avgOverlap: number) {
    if (this.breached) {
      this.pressureBar = Math.max(0, this.pressureBar * Math.pow(0.08, dt));
      this.displayPressureBar += (this.pressureBar - this.displayPressureBar) * Math.min(1, dt * 8);
      return;
    }

    // Physical hydraulic BAR metric combining packing fill + real wall force + ball overlap + ram slam peak
    const fillRatio = this.fillPercent / Math.max(40, this.config.burstFillPercent);
    const forceBar = Math.min(260, avgWallPen * 0.42 + avgOverlap * 0.085);
    const slamPulse = this.machineFrame.cyclePeak * (32 + fillRatio * 75);
    const modeProgress = this.getBurstProgress();

    const targetBar = clamp(
      24 + Math.pow(Math.max(fillRatio, modeProgress), 1.8) * 340 + forceBar + slamPulse,
      20,
      580
    );
    this.pressureBar = targetBar;
    this.displayPressureBar += (targetBar - this.displayPressureBar) * Math.min(1, dt * 6.5);

    // Visual stress buildup (cracks, tremble, steam, blinking red beacon)
    const rawStress = clamp((modeProgress - 0.58) / 0.42, 0, 1);
    const integrityStress = 1 - this.integrity;
    this.stressLevel = Math.max(rawStress, integrityStress);

    // Drain structural integrity once chamber exceeds rated capacity!
    let overloaded = false;
    if (this.config.burstMode === 'pressure') {
      overloaded =
        this.fillPercent >= this.config.burstFillPercent ||
        this.balls.length >= MAX_BALLS * 0.92 ||
        (this.fillPercent >= this.config.burstFillPercent * 0.86 && this.pressureBar >= 445);
    } else if (this.config.burstMode === 'count') {
      overloaded = this.balls.length >= this.config.burstBallCount || this.balls.length >= MAX_BALLS * 0.94;
    } else if (this.config.burstMode === 'time') {
      overloaded = this.elapsedTime >= this.config.burstTimeSeconds;
    }

    if (overloaded) {
      // Dramatic critical overload rattle: if physically jammed way past capacity, rupture decisively!
      const overAmount = Math.max(0, modeProgress - 1);
      const jamBurst = this.config.burstMode === 'pressure' && this.fillPercent >= this.config.burstFillPercent * 1.2 ? 4.5 : 0;
      const overFactor =
        this.config.burstMode === 'time'
          ? 3.2
          : clamp(0.95 + overAmount * 4.2 + jamBurst + (this.balls.length >= MAX_BALLS * 0.9 ? 3.5 : 0), 0.95, 7.5);
      this.integrity = Math.max(0, this.integrity - dt * overFactor * 0.75);
      this.cameraShake = Math.max(this.cameraShake, (1 - this.integrity) * 6.0);
      this.sound.playPressureCreak(1 - this.integrity * 0.5);
    } else if (rawStress > 0.45) {
      this.sound.playPressureCreak(rawStress * 0.7);
      // Slight hairline fatigue if hovering at 90%+ load
      if (rawStress > 0.85) {
        this.integrity = Math.max(0.25, this.integrity - dt * 0.08);
      }
    }

    // Hissing white steam jets escaping from cracked flange bolts under high stress!
    if (this.stressLevel > 0.48) {
      this.steamAccum += dt * (4 + this.stressLevel * 28);
      while (this.steamAccum >= 1) {
        this.steamAccum -= 1;
        const crack = this.arena.cracks[Math.floor(Math.random() * this.arena.cracks.length)];
        if (crack && this.stressLevel >= crack.severity * 0.85) {
          const tip = crack.points[crack.points.length - 1];
          const d = Math.hypot(tip.x, tip.y) || 1;
          const ox = tip.x / d;
          const oy = tip.y / d;
          const spd = 75 + this.stressLevel * 145;
          this.pushParticle({
            x: tip.x,
            y: tip.y,
            vx: ox * spd + (Math.random() - 0.5) * 40,
            vy: oy * spd + (Math.random() - 0.5) * 40,
            size: 5 + Math.random() * 8,
            color: this.stressLevel > 0.85 && Math.random() < 0.25 ? '#fbbf24' : '#e2e8f0',
            alpha: 0.42,
            life: 0,
            maxLife: 0.28 + Math.random() * 0.26,
            kind: this.stressLevel > 0.85 && Math.random() < 0.28 ? 'spark' : 'steam',
            angle: Math.random() * Math.PI * 2,
            angVel: (Math.random() - 0.5) * 3,
            gravityScale: -0.05,
            drag: 0.94,
          });
        }
      }
    }

    if (this.integrity <= 0) {
      this.triggerBreach();
    }
  }

  private getBurstProgress(): number {
    if (this.config.burstMode === 'pressure') {
      return this.fillPercent / Math.max(40, this.config.burstFillPercent);
    }
    if (this.config.burstMode === 'count') {
      return this.balls.length / Math.max(10, this.config.burstBallCount);
    }
    return this.elapsedTime / Math.max(5, this.config.burstTimeSeconds);
  }

  private spawnSlamSparks(x: number, y: number, intensity: number) {
    const count = Math.round(6 + intensity * 8);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 290 * intensity;
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 1.5 + Math.random() * 2.1,
        color: i % 3 === 0 ? '#ffffff' : '#fbbf24',
        alpha: 0.95,
        life: 0,
        maxLife: 0.16 + Math.random() * 0.2,
        kind: 'spark',
        angle: a,
        angVel: 0,
        gravityScale: 0.5,
        drag: 0.94,
      });
    }
  }

  private spawnCrushEffect(x: number, y: number, color: string, r: number, kind: CrushEffectId) {
    if (kind === 'none') return;

    switch (kind) {
      case 'sparks': {
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 130 + Math.random() * 320;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 1.8 + Math.random() * 2.5,
            color: i < 3 ? '#ffffff' : i < 6 ? '#fbbf24' : color,
            alpha: 1,
            life: 0,
            maxLife: 0.24 + Math.random() * 0.28,
            kind: 'spark',
            angle: a,
            angVel: 0,
            gravityScale: 0.45,
            drag: 0.94,
          });
        }
        this.shockwaves.push({ x, y, radius: r * 0.4, maxRadius: r * 2.5, color, alpha: 0.65, lineWidth: 2.5, life: 0, maxLife: 0.2 });
        break;
      }
      case 'confetti': {
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 240;
          const c = pickThemeColor(this.config.colorTheme, i + this.colorCursor).color;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 40,
            size: 4 + Math.random() * 3.5,
            color: c,
            alpha: 1,
            life: 0,
            maxLife: 0.5 + Math.random() * 0.4,
            kind: 'confetti',
            angle: Math.random() * Math.PI * 2,
            angVel: (Math.random() - 0.5) * 16,
            gravityScale: 0.55,
            drag: 0.95,
          });
        }
        break;
      }
      case 'shockwave': {
        this.shockwaves.push(
          { x, y, radius: r * 0.3, maxRadius: r * 4.4, color: '#ffffff', alpha: 0.9, lineWidth: 3.5, life: 0, maxLife: 0.28 },
          { x, y, radius: r * 0.2, maxRadius: r * 3.2, color, alpha: 0.85, lineWidth: 2.5, life: 0, maxLife: 0.22 }
        );
        break;
      }
      case 'bubbles': {
        for (let i = 0; i < 9; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 50 + Math.random() * 140;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 35,
            size: 3 + Math.random() * 5.5,
            color,
            alpha: 0.9,
            life: 0,
            maxLife: 0.4 + Math.random() * 0.45,
            kind: 'bubble',
            angle: 0,
            angVel: 0,
            gravityScale: -0.25,
            drag: 0.96,
          });
        }
        break;
      }
      case 'oil-smoke': {
        for (let i = 0; i < 8; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 40 + Math.random() * 110;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 20,
            size: 8 + Math.random() * 12,
            color: i % 2 === 0 ? '#cbd5e1' : '#64748b',
            alpha: 0.52,
            life: 0,
            maxLife: 0.38 + Math.random() * 0.35,
            kind: 'smoke',
            angle: Math.random() * 6,
            angVel: (Math.random() - 0.5) * 3,
            gravityScale: -0.1,
            drag: 0.93,
          });
        }
        break;
      }
      case 'laser': {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
          const spd = 300 + Math.random() * 260;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 10 + Math.random() * 8,
            color: i % 2 === 0 ? '#ffffff' : color,
            alpha: 1,
            life: 0,
            maxLife: 0.16 + Math.random() * 0.1,
            kind: 'laser',
            angle: a,
            angVel: 0,
            gravityScale: 0,
            drag: 0.96,
          });
        }
        break;
      }
      case 'crystal': {
        for (let i = 0; i < 9; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 110 + Math.random() * 250;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 4 + Math.random() * 5,
            color: i % 3 === 0 ? '#e0f2fe' : color,
            alpha: 0.95,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.3,
            kind: 'crystal',
            angle: Math.random() * Math.PI * 2,
            angVel: (Math.random() - 0.5) * 14,
            gravityScale: 0.5,
            drag: 0.96,
          });
        }
        break;
      }
      case 'stars': {
        for (let i = 0; i < 8; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 210;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 4.5 + Math.random() * 4.5,
            color: i % 2 === 0 ? '#fef08a' : color,
            alpha: 1,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.32,
            kind: 'star',
            angle: Math.random() * 6,
            angVel: (Math.random() - 0.5) * 10,
            gravityScale: 0.18,
            drag: 0.95,
          });
        }
        break;
      }
      case 'flame': {
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 60 + Math.random() * 190;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 45,
            size: 6 + Math.random() * 7,
            color: i < 3 ? '#fef08a' : i < 7 ? '#f97316' : '#dc2626',
            alpha: 0.95,
            life: 0,
            maxLife: 0.25 + Math.random() * 0.25,
            kind: 'flame',
            angle: 0,
            angVel: 0,
            gravityScale: -0.45,
            drag: 0.92,
          });
        }
        break;
      }
      case 'electric': {
        for (let i = 0; i < 7; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 160 + Math.random() * 240;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 12 + Math.random() * 10,
            color: i % 2 === 0 ? '#e0f2fe' : '#38bdf8',
            alpha: 1,
            life: 0,
            maxLife: 0.14 + Math.random() * 0.1,
            kind: 'electric',
            angle: a,
            angVel: 0,
            gravityScale: 0,
            drag: 0.9,
          });
        }
        break;
      }
      case 'rings': {
        for (let k = 0; k < 3; k++) {
          this.shockwaves.push({
            x,
            y,
            radius: r * (0.2 + k * 0.35),
            maxRadius: r * (2.6 + k * 1.1),
            color: k === 0 ? '#ffffff' : color,
            alpha: 0.8 - k * 0.2,
            lineWidth: 2.8 - k * 0.6,
            life: 0,
            maxLife: 0.22 + k * 0.08,
          });
        }
        break;
      }
      case 'metal-dust': {
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 70 + Math.random() * 220;
          this.pushParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 1.5 + Math.random() * 2.5,
            color: i % 2 === 0 ? '#cbd5e1' : color,
            alpha: 0.85,
            life: 0,
            maxLife: 0.4 + Math.random() * 0.4,
            kind: 'dust',
            angle: 0,
            angVel: 0,
            gravityScale: 0.65,
            drag: 0.96,
          });
        }
        break;
      }
    }
  }

  private pushParticle(p: Particle) {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles[Math.floor(Math.random() * MAX_PARTICLES)] = p;
    } else {
      this.particles.push(p);
    }
  }

  private updateDebrisAndVfx(dt: number, dtClamped: number) {
    // Wall shatter chunks
    for (let i = this.wallChunks.length - 1; i >= 0; i--) {
      const ch = this.wallChunks[i];
      ch.vy += 680 * dt;
      ch.x += ch.vx * dt;
      ch.y += ch.vy * dt;
      ch.angle += ch.angVel * dt;
      ch.vx *= Math.pow(0.86, dt);
      ch.glow = Math.max(0, ch.glow - dt * 0.95);
      if (ch.y > this.arena.radius * 2.3) {
        ch.y = this.arena.radius * 2.3;
        ch.vy = -Math.abs(ch.vy) * 0.35;
        ch.vx *= 0.78;
        ch.angVel *= 0.7;
      }
      if (Math.hypot(ch.x, ch.y) > this.arena.radius * 6) {
        this.wallChunks.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dtClamped;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 420 * p.gravityScale * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.angVel * dt;
      const t = p.life / p.maxLife;
      p.alpha = p.kind === 'smoke' || p.kind === 'steam' ? (1 - t) * 0.48 : 1 - t * t;
      if (p.kind === 'smoke' || p.kind === 'steam') {
        p.size += dt * 26;
      }
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dtClamped;
      if (sw.life >= sw.maxLife) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = sw.life / sw.maxLife;
      const ease = 1 - Math.pow(1 - t, 3);
      sw.radius = sw.maxRadius * ease;
      sw.alpha = (1 - t) * 0.85;
    }
  }

  public getTelemetry(fps: number): SimTelemetry {
    return {
      ballCount: this.balls.length,
      totalCrushed: this.totalCrushed,
      peakBalls: this.peakBalls,
      pressureBar: Math.round(this.displayPressureBar),
      fillPercent: Math.min(125, Math.round(this.fillPercent * 10) / 10),
      integrityPercent: Math.round(this.integrity * 100),
      elapsedTime: this.elapsedTime,
      breached: this.breached,
      breachTime: this.breachTime,
      crushingNow: this.crushingNow,
      effectiveSpeed: Math.round(this.getEffectivePhaseRate() * 100) / 100,
      fps: Math.round(fps),
      lastPopCascade: this.lastPopCascade,
    };
  }
}
