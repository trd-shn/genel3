import {
  ArenaGeometry,
  Ball,
  BallThemeId,
  CrushEffectId,
  LiveStats,
  MachineState,
  Particle,
  RigidCollider,
  Shockwave,
  SimulationConfig,
  Vec2,
  WallCrack,
  WallFragment,
} from '../types/simulation';
import { buildArenaGeometry, isPointInsidePolygon } from './arenas';
import { IndustrialAudioEngine } from './audio';
import { evaluateMachine } from './machines';

const THEME_PALETTES: Record<BallThemeId, string[]> = {
  spectrum: ['#ff3b6b', '#ff8c24', '#ffd426', '#2ee58d', '#19c6ff', '#5b6bff', '#b74dff', '#ff47c2'],
  magma: ['#ff2a2a', '#ff5e1a', '#ff9900', '#ffd000', '#ff4757', '#e84118'],
  cyber: ['#00f5ff', '#00b4ff', '#7b2fff', '#ff00d4', '#14ffec', '#4d79ff'],
  acid: ['#a3ff12', '#39ff14', '#00ff9d', '#d9ff00', '#00e676', '#76ff03'],
  sapphire: ['#38bdf8', '#0ea5e9', '#3b82f6', '#6366f1', '#818cf8', '#22d3ee'],
  candy: ['#ff70a6', '#ff9770', '#ffd670', '#e9ff70', '#70d6ff', '#c77dff'],
  'gold-steel': ['#f59e0b', '#fbbf24', '#fcd34d', '#cbd5e1', '#94a3b8', '#e2e8f0'],
  hazard: ['#facc15', '#f59e0b', '#fb923c', '#ef4444', '#fde047', '#f97316'],
  pastel: ['#fda4af', '#fdba74', '#fde047', '#86efac', '#7dd3fc', '#c4b5fd'],
  monochrome: ['#f8fafc', '#e2e8f0', '#cbd5e1', '#94a3b8', '#f1f5f9', '#d1d5db'],
};

function pickBallColors(theme: BallThemeId, seedIdx: number): { color: string; accent: string; hue: number } {
  const pal = THEME_PALETTES[theme] || THEME_PALETTES.spectrum;
  const idx = ((seedIdx % pal.length) + pal.length) % pal.length;
  const color = pal[idx];
  const accent = pal[(idx + 1) % pal.length];
  return { color, accent, hue: (seedIdx * 37) % 360 };
}

interface ClosestHit {
  nx: number;
  ny: number;
  pen: number;
  qx: number;
  qy: number;
  surfVx: number;
  surfVy: number;
}

function closestPointOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): { x: number; y: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) return { x: ax, y: ay };
  let t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return { x: ax + abx * t, y: ay + aby * t };
}

function collideBallWithCollider(ball: Ball, col: RigidCollider): ClosestHit | null {
  if (col.kind === 'capsule') {
    const q = closestPointOnSegment(ball.x, ball.y, col.ax, col.ay, col.bx, col.by);
    const dx = ball.x - q.x;
    const dy = ball.y - q.y;
    const distSq = dx * dx + dy * dy;
    const minDist = ball.r + col.radius;
    if (distSq >= minDist * minDist) return null;
    const dist = Math.sqrt(distSq);
    let nx: number;
    let ny: number;
    if (dist > 1e-5) {
      nx = dx / dist;
      ny = dy / dist;
    } else {
      // Degenerate center overlap: push perpendicular to segment
      const sdx = col.bx - col.ax;
      const sdy = col.by - col.ay;
      const slen = Math.hypot(sdx, sdy) || 1;
      nx = -sdy / slen;
      ny = sdx / slen;
    }
    const pen = minDist - dist;
    const surfVx = col.vx - col.omega * (q.y - col.pivotY);
    const surfVy = col.vy + col.omega * (q.x - col.pivotX);
    return { nx, ny, pen, qx: q.x, qy: q.y, surfVx, surfVy };
  }

  if (col.kind === 'circle') {
    const dx = ball.x - col.x;
    const dy = ball.y - col.y;
    const distSq = dx * dx + dy * dy;
    const minDist = ball.r + col.radius;
    if (distSq >= minDist * minDist) return null;
    const dist = Math.sqrt(distSq) || 1e-4;
    const nx = dx / dist;
    const ny = dy / dist;
    const qx = col.x + nx * col.radius;
    const qy = col.y + ny * col.radius;
    const surfVx = col.vx - col.omega * (qy - col.pivotY);
    const surfVy = col.vy + col.omega * (qx - col.pivotX);
    return { nx, ny, pen: minDist - dist, qx, qy, surfVx, surfVy };
  }

  // Convex polygon (clockwise vertices in screen coords -> outward normal = (dy/len, -dx/len))
  const verts = col.vertices;
  const n = verts.length;
  let inside = true;
  let maxSigned = -Infinity;
  let bestNx = 0;
  let bestNy = -1;
  let bestQx = ball.x;
  let bestQy = ball.y;

  let minEdgeDistSq = Infinity;
  let edgeQx = ball.x;
  let edgeQy = ball.y;
  let edgeNx = 0;
  let edgeNy = -1;

  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const edx = b.x - a.x;
    const edy = b.y - a.y;
    const len = Math.hypot(edx, edy) || 1;
    const outNx = edy / len;
    const outNy = -edx / len;

    const signed = (ball.x - a.x) * outNx + (ball.y - a.y) * outNy;
    if (signed > 0) inside = false;
    if (signed > maxSigned) {
      maxSigned = signed;
      bestNx = outNx;
      bestNy = outNy;
      bestQx = ball.x - outNx * signed;
      bestQy = ball.y - outNy * signed;
    }

    const q = closestPointOnSegment(ball.x, ball.y, a.x, a.y, b.x, b.y);
    const ddx = ball.x - q.x;
    const ddy = ball.y - q.y;
    const dSq = ddx * ddx + ddy * ddy;
    if (dSq < minEdgeDistSq) {
      minEdgeDistSq = dSq;
      edgeQx = q.x;
      edgeQy = q.y;
      if (dSq > 1e-8) {
        const d = Math.sqrt(dSq);
        edgeNx = ddx / d;
        edgeNy = ddy / d;
      } else {
        edgeNx = outNx;
        edgeNy = outNy;
      }
    }
  }

  if (inside) {
    const pen = ball.r - maxSigned;
    const surfVx = col.vx - col.omega * (bestQy - col.pivotY);
    const surfVy = col.vy + col.omega * (bestQx - col.pivotX);
    return { nx: bestNx, ny: bestNy, pen, qx: bestQx, qy: bestQy, surfVx, surfVy };
  }

  if (minEdgeDistSq >= ball.r * ball.r) return null;
  const dist = Math.sqrt(minEdgeDistSq);
  const pen = ball.r - dist;
  const surfVx = col.vx - col.omega * (edgeQy - col.pivotY);
  const surfVy = col.vy + col.omega * (edgeQx - col.pivotX);
  return { nx: edgeNx, ny: edgeNy, pen, qx: edgeQx, qy: edgeQy, surfVx, surfVy };
}

export class PhysicsWorld {
  public width = 540;
  public height = 960;
  public cx = 270;
  public cy = 480;
  public arenaRadius = 215;

  public arena!: ArenaGeometry;
  public machine!: MachineState;
  public balls: Ball[] = [];
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];
  public wallFragments: WallFragment[] = [];
  public wallCracks: WallCrack[] = [];

  public elapsedSec = 0;
  public cycleTime = 0;
  public speedMultiplier = 1;
  public totalCrushes = 0;
  public isBurst = false;
  public burstElapsed = 0;
  public integrity = 100; // 100 -> 0
  public pressureBar = 0; // 0 -> 400 BAR
  public fillRatio = 0;
  public shakeIntensity = 0;
  public flashAlpha = 0;
  public impactPoints: { x: number; y: number; life: number }[] = [];

  private nextBallId = 1;
  private colorSeed = 0;
  private smoothedWallLoad = 0;
  private lastSlamActive = false;
  private spatialGrid: Map<number, Ball[]> = new Map();
  private audio: IndustrialAudioEngine;

  constructor(audio: IndustrialAudioEngine) {
    this.audio = audio;
  }

  public resize(width: number, height: number, config: SimulationConfig): void {
    this.width = width;
    this.height = height;
    this.cx = width * 0.5;
    this.cy = height * 0.52;
    const minDim = Math.min(width, height);
    this.arenaRadius = minDim * 0.425 * config.arenaScale;
    this.rebuildArena(config);
  }

  public rebuildArena(config: SimulationConfig): void {
    const minDim = Math.min(this.width, this.height);
    this.arenaRadius = minDim * 0.425 * config.arenaScale;
    this.arena = buildArenaGeometry(config.arenaShape, this.cx, this.cy, this.arenaRadius);
    this.machine = evaluateMachine(
      config.machineId,
      this.cycleTime,
      config.ramSpeed * this.speedMultiplier,
      this.cx,
      this.cy,
      this.arenaRadius,
      config.ramSize,
      (config.machineAngleDeg * Math.PI) / 180,
      config.constantRotation,
      this.elapsedSec
    );
  }

  public reset(config: SimulationConfig): void {
    this.elapsedSec = 0;
    this.cycleTime = 0;
    this.speedMultiplier = 1;
    this.totalCrushes = 0;
    this.isBurst = false;
    this.burstElapsed = 0;
    this.integrity = 100;
    this.pressureBar = 0;
    this.fillRatio = 0;
    this.smoothedWallLoad = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.balls = [];
    this.particles = [];
    this.shockwaves = [];
    this.wallFragments = [];
    this.wallCracks = [];
    this.impactPoints = [];
    this.colorSeed = 0;
    this.lastSlamActive = false;

    this.rebuildArena(config);
    this.spawnInitialBalls(config, config.startingBalls);
  }

  public spawnInitialBalls(config: SimulationConfig, count: number): void {
    for (let i = 0; i < count; i++) {
      const pt = this.findSafePointInsideArena(config.ballRadius);
      const ang = Math.random() * Math.PI * 2;
      const spd = config.ballSpeed * (0.75 + Math.random() * 0.45);
      this.createBall(pt.x, pt.y, Math.cos(ang) * spd, Math.sin(ang) * spd, config.ballRadius, config.ballTheme, 0.28);
    }
  }

  public addExtraBalls(config: SimulationConfig, count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.balls.length >= config.maxBallsSafetyCap) break;
      const pt = this.findSafePointInsideArena(config.ballRadius);
      const ang = Math.random() * Math.PI * 2;
      const spd = config.ballSpeed * (0.8 + Math.random() * 0.4);
      this.createBall(pt.x, pt.y, Math.cos(ang) * spd, Math.sin(ang) * spd, config.ballRadius, config.ballTheme, 0.25);
    }
  }

  private findSafePointInsideArena(radius: number): Vec2 {
    for (let attempt = 0; attempt < 48; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * (this.arenaRadius * 0.72);
      const x = this.cx + Math.cos(a) * r;
      const y = this.cy + Math.sin(a) * r;
      if (!isPointInsidePolygon(x, y, this.arena.vertices)) continue;
      if (!this.overlapsAnyCollider(x, y, radius * 1.25)) {
        return { x, y };
      }
    }
    // Fallback to open spawn port
    if (this.machine.spawnPorts.length > 0) {
      const sp = this.machine.spawnPorts[Math.floor(Math.random() * this.machine.spawnPorts.length)];
      return { x: sp.x, y: sp.y };
    }
    return { x: this.cx, y: this.cy - this.arenaRadius * 0.35 };
  }

  private overlapsAnyCollider(x: number, y: number, r: number): boolean {
    const probe: Ball = {
      id: -1,
      x,
      y,
      vx: 0,
      vy: 0,
      r,
      angle: 0,
      omega: 0,
      hue: 0,
      color: '',
      accentColor: '',
      age: 0,
      spawnImmunity: 0,
      crushStrain: 0,
      squash: 0,
      squashAngle: 0,
      pinchedThisFrame: false,
      ramPressureDepth: 0,
      sumImpulseMag: 0,
      netImpulseX: 0,
      netImpulseY: 0,
      directRamCount: 0,
      maxPenetration: 0,
      contactSources: [],
      flashTimer: 0,
    };
    for (let i = 0; i < this.machine.colliders.length; i++) {
      if (collideBallWithCollider(probe, this.machine.colliders[i])) return true;
    }
    return false;
  }

  private createBall(
    x: number,
    y: number,
    vx: number,
    vy: number,
    r: number,
    theme: BallThemeId,
    immunity: number
  ): Ball {
    const { color, accent, hue } = pickBallColors(theme, this.colorSeed++);
    const ball: Ball = {
      id: this.nextBallId++,
      x,
      y,
      vx,
      vy,
      r,
      angle: Math.random() * Math.PI * 2,
      omega: (Math.random() - 0.5) * 6,
      hue,
      color,
      accentColor: accent,
      age: 0,
      spawnImmunity: immunity,
      crushStrain: 0,
      squash: 0,
      squashAngle: 0,
      pinchedThisFrame: false,
      ramPressureDepth: 0,
      sumImpulseMag: 0,
      netImpulseX: 0,
      netImpulseY: 0,
      directRamCount: 0,
      maxPenetration: 0,
      contactSources: [],
      flashTimer: 0.14,
    };
    this.balls.push(ball);
    return ball;
  }

  public triggerPlatformExplosion(config: SimulationConfig): void {
    if (this.isBurst) return;
    this.isBurst = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.burstElapsed = 0;
    this.integrity = 0;
    this.pressureBar = 400;
    this.shakeIntensity = 26;
    this.flashAlpha = 0.85;

    // Shatter every wall segment into dynamic flying industrial steel plates!
    const step = Math.max(1, Math.floor(this.arena.segments.length / 36));
    for (let i = 0; i < this.arena.segments.length; i += step) {
      const seg = this.arena.segments[i];
      const endSeg = this.arena.segments[Math.min(this.arena.segments.length - 1, i + step - 1)];
      const mx = (seg.ax + endSeg.bx) * 0.5;
      const my = (seg.ay + endSeg.by) * 0.5;
      const dx = mx - this.cx;
      const dy = my - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const blastSpd = 280 + Math.random() * 380;
      this.wallFragments.push({
        x: mx,
        y: my,
        vx: (dx / d) * blastSpd + (Math.random() - 0.5) * 140,
        vy: (dy / d) * blastSpd + (Math.random() - 0.5) * 140 - 60,
        angle: Math.atan2(endSeg.by - seg.ay, endSeg.bx - seg.ax),
        omega: (Math.random() - 0.5) * 13,
        length: Math.hypot(endSeg.bx - seg.ax, endSeg.by - seg.ay) + 4,
        thickness: 12,
        heat: 1,
        alpha: 1,
      });
    }

    // Explosive radial impulse blowing EVERY packed ball dramatically outward!
    for (const b of this.balls) {
      const dx = b.x - this.cx;
      const dy = b.y - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const radialFactor = 0.55 + 0.75 * (d / this.arenaRadius);
      const impulse = (260 + Math.random() * 340) * radialFactor;
      b.vx += (dx / d) * impulse + (Math.random() - 0.5) * 110;
      b.vy += (dy / d) * impulse + (Math.random() - 0.5) * 110;
      b.crushStrain = 0;
      b.squash = 0;
    }

    // Triple industrial shockwave rings
    this.shockwaves.push(
      { x: this.cx, y: this.cy, radius: this.arenaRadius * 0.7, maxRadius: this.arenaRadius * 2.4, color: '#fbbf24', alpha: 1, lineWidth: 10 },
      { x: this.cx, y: this.cy, radius: this.arenaRadius * 0.5, maxRadius: this.arenaRadius * 2.0, color: '#ff4d4d', alpha: 0.9, lineWidth: 6 },
      { x: this.cx, y: this.cy, radius: this.arenaRadius * 0.85, maxRadius: this.arenaRadius * 2.6, color: '#ffffff', alpha: 0.7, lineWidth: 3 }
    );

    // Massive shower of molten steel sparks & shards
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = this.arenaRadius * (0.8 + Math.random() * 0.25);
      const spd = 220 + Math.random() * 580;
      this.particles.push({
        x: this.cx + Math.cos(a) * r,
        y: this.cy + Math.sin(a) * r,
        vx: Math.cos(a) * spd + (Math.random() - 0.5) * 120,
        vy: Math.sin(a) * spd + (Math.random() - 0.5) * 120,
        size: 3 + Math.random() * 6,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fbbf24' : '#ff5722',
        alpha: 1,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.75,
        kind: i % 4 === 0 ? 'shard' : 'spark',
        angle: Math.random() * Math.PI * 2,
        omega: (Math.random() - 0.5) * 16,
        gravityScale: 0.65,
      });
    }

    this.audio.playArenaExplosion(config.soundEnabled && config.explosionAudio);
  }

  private emitCrushVfx(x: number, y: number, color: string, effect: CrushEffectId): void {
    const maxParticles = 380;
    if (this.particles.length > maxParticles) {
      this.particles.splice(0, 24);
    }

    this.impactPoints.push({ x, y, life: 0.16 });
    if (this.impactPoints.length > 25) this.impactPoints.shift();

    switch (effect) {
      case 'sparks': {
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 120 + Math.random() * 340;
          this.particles.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 2 + Math.random() * 3.2,
            color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fbbf24' : color,
            alpha: 1,
            life: 0,
            maxLife: 0.25 + Math.random() * 0.28,
            kind: 'spark',
            angle: a,
            omega: 0,
            gravityScale: 0.45,
          });
        }
        this.shockwaves.push({ x, y, radius: 4, maxRadius: 46, color, alpha: 0.85, lineWidth: 3 });
        break;
      }

      case 'shards': {
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 260;
          this.particles.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 4 + Math.random() * 5,
            color: i % 2 === 0 ? color : '#e2e8f0',
            alpha: 1,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.35,
            kind: 'shard',
            angle: Math.random() * Math.PI * 2,
            omega: (Math.random() - 0.5) * 18,
            gravityScale: 0.7,
          });
        }
        break;
      }

      case 'shockwave':
      case 'rings': {
        this.shockwaves.push(
          { x, y, radius: 5, maxRadius: 68, color, alpha: 0.95, lineWidth: 4 },
          { x, y, radius: 2, maxRadius: 42, color: '#ffffff', alpha: 0.8, lineWidth: 2 }
        );
        break;
      }

      case 'confetti': {
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 80 + Math.random() * 220;
          const c = THEME_PALETTES.spectrum[i % THEME_PALETTES.spectrum.length];
          this.particles.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 4 + Math.random() * 4,
            color: c,
            alpha: 1,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.4,
            kind: 'confetti',
            angle: Math.random() * Math.PI * 2,
            omega: (Math.random() - 0.5) * 14,
            gravityScale: 0.4,
          });
        }
        break;
      }

      case 'steam': {
        for (let i = 0; i < 9; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 40 + Math.random() * 120;
          this.particles.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 35,
            size: 7 + Math.random() * 11,
            color: '#cbd5e1',
            alpha: 0.65,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.35,
            kind: 'steam',
            angle: 0,
            omega: 0,
            gravityScale: -0.15,
          });
        }
        break;
      }

      case 'plasma': {
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 130 + Math.random() * 240;
          this.particles.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 3 + Math.random() * 4,
            color,
            alpha: 1,
            life: 0,
            maxLife: 0.32 + Math.random() * 0.25,
            kind: 'plasma',
            angle: a,
            omega: 0,
            gravityScale: 0,
          });
        }
        this.shockwaves.push({ x, y, radius: 4, maxRadius: 58, color, alpha: 0.9, lineWidth: 3.5 });
        break;
      }

      case 'bubbles': {
        for (let i = 0; i < 9; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 50 + Math.random() * 130;
          this.particles.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 4 + Math.random() * 6,
            color,
            alpha: 0.85,
            life: 0,
            maxLife: 0.4 + Math.random() * 0.3,
            kind: 'bubble',
            angle: 0,
            omega: 0,
            gravityScale: -0.1,
          });
        }
        break;
      }
    }
  }

  public step(dt: number, config: SimulationConfig): void {
    const clampedDt = Math.min(dt, 1 / 30);
    this.elapsedSec += clampedDt;

    if (this.isBurst) {
      this.burstElapsed += clampedDt;
    }

    // Update live radius on existing balls if slider adjusted
    for (const b of this.balls) {
      b.r += (config.ballRadius - b.r) * 0.25;
      b.age += clampedDt;
      if (b.spawnImmunity > 0) b.spawnImmunity = Math.max(0, b.spawnImmunity - clampedDt);
      if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - clampedDt);
      b.pinchedThisFrame = false;
    }

    const effectiveSpeed = config.ramSpeed * this.speedMultiplier;
    const substeps = 8;
    const subDt = clampedDt / substeps;
    let frameWallOutwardLoad = 0;
    const crushedQueue: { ball: Ball; x: number; y: number; color: string }[] = [];
    const crushedIds = new Set<number>();

    // Decay arena segment stress
    for (const seg of this.arena.segments) {
      seg.stress *= 0.88;
    }

    for (let sub = 0; sub < substeps; sub++) {
      this.cycleTime += subDt * effectiveSpeed;

      // Evaluate machine kinematics continuously inside EVERY substep (prevents ram tunneling!)
      this.machine = evaluateMachine(
        config.machineId,
        this.cycleTime,
        effectiveSpeed,
        this.cx,
        this.cy,
        this.arenaRadius,
        config.ramSize,
        (config.machineAngleDeg * Math.PI) / 180,
        config.constantRotation,
        this.elapsedSec
      );

      // Machine industrial slam foley + recoil + pressurized steam puffs
      if (sub === 0) {
        const slammingNow = this.machine.slamImpulse > 0.35;
        if (slammingNow && !this.lastSlamActive) {
          this.shakeIntensity = Math.max(this.shakeIntensity, this.machine.slamImpulse * 5.2);
          this.audio.playHydraulicSlam(this.machine.slamImpulse, config.soundEnabled && config.machineAudio);
        }
        this.lastSlamActive = slammingNow;

        if (this.machine.steamVents.length > 0 && Math.random() < 0.45) {
          this.audio.playSteamVent(config.soundEnabled && config.machineAudio);
          for (const sv of this.machine.steamVents) {
            this.particles.push({
              x: sv.x,
              y: sv.y,
              vx: sv.dx * (80 + Math.random() * 80) + (Math.random() - 0.5) * 30,
              vy: sv.dy * (80 + Math.random() * 80) + (Math.random() - 0.5) * 30,
              size: 5 + Math.random() * 8,
              color: '#cbd5e1',
              alpha: 0.4,
              life: 0,
              maxLife: 0.36 + Math.random() * 0.25,
              kind: 'steam',
              angle: 0,
              omega: 0,
              gravityScale: -0.1,
            });
          }
        }
      }

      // 1. Integrate motion
      const activeGravity = this.isBurst ? Math.max(config.gravity, 420) : config.gravity;
      const maxSpeed = this.isBurst ? 1400 : Math.max(580, config.ballSpeed * 2.15);
      const minKeepSpeed = activeGravity < 10 ? config.ballSpeed * 0.55 : 0;

      for (let i = 0; i < this.balls.length; i++) {
        const b = this.balls[i];
        b.vy += activeGravity * subDt;

        // Subtle air damping + speed clamping
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > maxSpeed) {
          const sc = maxSpeed / spd;
          b.vx *= sc;
          b.vy *= sc;
        } else if (!this.isBurst && minKeepSpeed > 0 && spd > 1 && spd < minKeepSpeed && b.crushStrain < 0.1) {
          const boost = 1 + 0.012;
          b.vx *= boost;
          b.vy *= boost;
        }

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.omega * subDt;

        // Reset substep contact & pinch accumulators
        b.sumImpulseMag = 0;
        b.netImpulseX = 0;
        b.netImpulseY = 0;
        b.directRamCount = 0;
        b.maxPenetration = 0;
        b.ramPressureDepth = Math.max(0, b.ramPressureDepth - 1);
        b.contactSources.length = 0;
      }

      // 2. Build spatial hash grid for O(N) ball-ball broadphase
      const cellSize = Math.max(20, config.ballRadius * 2.35);
      this.spatialGrid.clear();
      for (let i = 0; i < this.balls.length; i++) {
        const b = this.balls[i];
        const gx = Math.floor(b.x / cellSize);
        const gy = Math.floor(b.y / cellSize);
        const key = (gx + 500) * 10000 + (gy + 500);
        let bucket = this.spatialGrid.get(key);
        if (!bucket) {
          bucket = [];
          this.spatialGrid.set(key, bucket);
        }
        bucket.push(b);
      }

      // Helper to record/merge contact source cleanly (keeps strongest pen per distinct rigid partGroup!)
      const recordContact = (
        ball: Ball,
        id: string,
        kind: 'ram' | 'wall' | 'ball',
        nx: number,
        ny: number,
        pen: number
      ) => {
        for (let k = 0; k < ball.contactSources.length; k++) {
          const existing = ball.contactSources[k];
          if (existing.id === id) {
            if (pen > existing.pen) {
              existing.nx = nx;
              existing.ny = ny;
              existing.pen = pen;
            }
            return;
          }
        }
        ball.contactSources.push({ id, kind, nx, ny, pen });
      };

      // 3. Iterative constraint resolution (3 passes x 8 substeps = 24 solver passes/frame!)
      // Order: Machine -> Arena Wall -> Ball-Ball so ram compression propagates immediately across jammed stacks!
      const solverIters = 3;
      for (let iter = 0; iter < solverIters; iter++) {
        // 3a. Ball vs Moving Industrial Machine Colliders
        for (let i = 0; i < this.balls.length; i++) {
          const b = this.balls[i];
          for (let c = 0; c < this.machine.colliders.length; c++) {
            const col = this.machine.colliders[c];
            const hit = collideBallWithCollider(b, col);
            if (!hit) continue;

            // Rigid separation (machine has infinite mass)
            b.x += hit.nx * hit.pen;
            b.y += hit.ny * hit.pen;

            // Relative velocity against moving steel face
            const rvx = b.vx - hit.surfVx;
            const rvy = b.vy - hit.surfVy;
            const velAlong = rvx * hit.nx + rvy * hit.ny;
            if (velAlong < 0) {
              const restitution = 0.78;
              const j = -(1 + restitution) * velAlong;
              b.vx += hit.nx * j;
              b.vy += hit.ny * j;

              // Tangential steel grip spin
              const tx = -hit.ny;
              const ty = hit.nx;
              const vTan = rvx * tx + rvy * ty;
              b.vx -= tx * vTan * 0.08;
              b.vy -= ty * vTan * 0.08;
              b.omega += (vTan / Math.max(6, b.r)) * 0.15;
            }

            // Mark direct machine ram pressure!
            if (!col.isStatic) {
              b.ramPressureDepth = 5;
              b.directRamCount++;
            } else {
              // Fixed anvils (like Revolver sticks or Pipe&Fork fork) also count as rigid machine steel
              b.ramPressureDepth = Math.max(b.ramPressureDepth, 2);
            }

            if (hit.pen > 0.08) {
              if (iter === 0) {
                b.sumImpulseMag += hit.pen;
                b.netImpulseX += hit.nx * hit.pen;
                b.netImpulseY += hit.ny * hit.pen;
              }
              if (hit.pen > b.maxPenetration) b.maxPenetration = hit.pen;
              recordContact(b, col.partGroup, col.isStatic ? 'wall' : 'ram', hit.nx, hit.ny, hit.pen);
            }
          }
        }

        // 3b. Ball vs Arena Wall (when chamber intact) OR Viewport Bounds (after explosion!)
        if (!this.isBurst) {
          const segs = this.arena.segments;
          for (let i = 0; i < this.balls.length; i++) {
            const b = this.balls[i];
            let wallHitPen = 0;
            let wallHitNx = 0;
            let wallHitNy = 0;

            for (let s = 0; s < segs.length; s++) {
              const seg = segs[s];
              const q = closestPointOnSegment(b.x, b.y, seg.ax, seg.ay, seg.bx, seg.by);
              const rx = b.x - q.x;
              const ry = b.y - q.y;
              const distSq = rx * rx + ry * ry;
              if (distSq >= b.r * b.r) continue;

              const dist = Math.sqrt(distSq);
              const dotIn = rx * seg.nx + ry * seg.ny;
              let nx: number;
              let ny: number;
              let pen: number;

              if (dotIn >= 0) {
                nx = dist > 1e-4 ? rx / dist : seg.nx;
                ny = dist > 1e-4 ? ry / dist : seg.ny;
                pen = b.r - dist;
              } else {
                nx = seg.nx;
                ny = seg.ny;
                pen = b.r + dist;
              }

              b.x += nx * pen;
              b.y += ny * pen;

              const velAlong = b.vx * nx + b.vy * ny;
              if (velAlong < 0) {
                const restitution = 0.86;
                b.vx -= (1 + restitution) * velAlong * nx;
                b.vy -= (1 + restitution) * velAlong * ny;
              }

              if (iter === 0) {
                seg.stress = Math.min(10, seg.stress + pen * 0.45);
                frameWallOutwardLoad += pen;
              }
              if (pen > wallHitPen) {
                wallHitPen = pen;
                wallHitNx = nx;
                wallHitNy = ny;
              }
            }

            if (wallHitPen > 0.08) {
              if (iter === 0) {
                b.sumImpulseMag += wallHitPen;
                b.netImpulseX += wallHitNx * wallHitPen;
                b.netImpulseY += wallHitNy * wallHitPen;
              }
              recordContact(b, 'arena-wall', 'wall', wallHitNx, wallHitNy, wallHitPen);
            }

            // Safety containment check on final pass (guarantees zero balls ever escape an intact chamber)
            if (iter === solverIters - 1) {
              const distFromCenter = Math.hypot(b.x - this.cx, b.y - this.cy);
              if (distFromCenter > this.arenaRadius * 0.62 && !isPointInsidePolygon(b.x, b.y, this.arena.vertices)) {
                let bestD = Infinity;
                let bestX = this.cx;
                let bestY = this.cy;
                let bestNx = 0;
                let bestNy = 0;
                for (let s = 0; s < segs.length; s++) {
                  const seg = segs[s];
                  const q = closestPointOnSegment(b.x, b.y, seg.ax, seg.ay, seg.bx, seg.by);
                  const d = Math.hypot(b.x - q.x, b.y - q.y);
                  if (d < bestD) {
                    bestD = d;
                    bestX = q.x;
                    bestY = q.y;
                    bestNx = seg.nx;
                    bestNy = seg.ny;
                  }
                }
                b.x = bestX + bestNx * (b.r + 1.5);
                b.y = bestY + bestNy * (b.r + 1.5);
                if (b.directRamCount > 0) {
                  b.sumImpulseMag += bestD + b.r * 0.6;
                  b.netImpulseX += bestNx * (bestD + b.r * 0.6);
                  b.netImpulseY += bestNy * (bestD + b.r * 0.6);
                  recordContact(b, 'arena-wall', 'wall', bestNx, bestNy, bestD + b.r * 0.5);
                }
              }
            }
          }
        } else {
          // Post-explosion: balls erupt freely across the entire studio screen and bounce off viewport borders!
          for (let i = 0; i < this.balls.length; i++) {
            const b = this.balls[i];
            if (b.x - b.r < 0) {
              b.x = b.r;
              b.vx = Math.abs(b.vx) * 0.72;
            } else if (b.x + b.r > this.width) {
              b.x = this.width - b.r;
              b.vx = -Math.abs(b.vx) * 0.72;
            }
            if (b.y - b.r < 0) {
              b.y = b.r;
              b.vy = Math.abs(b.vy) * 0.72;
            } else if (b.y + b.r > this.height) {
              b.y = this.height - b.r;
              b.vy = -Math.abs(b.vy) * 0.68;
              b.vx *= 0.96;
            }
          }
        }

        // 3c. Ball vs Ball collisions (after machine/wall push so jammed stacks feel instant opposing load!)
        for (let i = 0; i < this.balls.length; i++) {
          const a = this.balls[i];
          const gx = Math.floor(a.x / cellSize);
          const gy = Math.floor(a.y / cellSize);

          for (let ox = -1; ox <= 1; ox++) {
            for (let oy = -1; oy <= 1; oy++) {
              const bucket = this.spatialGrid.get((gx + ox + 500) * 10000 + (gy + oy + 500));
              if (!bucket) continue;
              for (let k = 0; k < bucket.length; k++) {
                const b = bucket[k];
                if (b.id <= a.id) continue;

                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const minDist = a.r + b.r;
                const distSq = dx * dx + dy * dy;
                if (distSq >= minDist * minDist) continue;

                const dist = Math.sqrt(distSq) || 0.001;
                const nx = dx / dist;
                const ny = dy / dist;
                const pen = minDist - dist;

                const half = pen * 0.5;
                a.x -= nx * half;
                a.y -= ny * half;
                b.x += nx * half;
                b.y += ny * half;

                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlong = rvx * nx + rvy * ny;
                if (velAlong < 0) {
                  const restitution = this.isBurst ? 0.72 : 0.88;
                  const j = -(1 + restitution) * velAlong * 0.5;
                  a.vx -= nx * j;
                  a.vy -= ny * j;
                  b.vx += nx * j;
                  b.vy += ny * j;
                }

                // Propagate active ram compression wave across jammed ball stacks!
                if (a.ramPressureDepth > 1 && b.ramPressureDepth < a.ramPressureDepth - 1) {
                  b.ramPressureDepth = a.ramPressureDepth - 1;
                } else if (b.ramPressureDepth > 1 && a.ramPressureDepth < b.ramPressureDepth - 1) {
                  a.ramPressureDepth = b.ramPressureDepth - 1;
                }

                if (pen > 0.12) {
                  if (iter === 0) {
                    a.sumImpulseMag += half;
                    a.netImpulseX -= nx * half;
                    a.netImpulseY -= ny * half;

                    b.sumImpulseMag += half;
                    b.netImpulseX += nx * half;
                    b.netImpulseY += ny * half;
                  }
                  recordContact(a, `ball-${b.id}`, 'ball', -nx, -ny, half);
                  recordContact(b, `ball-${a.id}`, 'ball', nx, ny, half);
                }
              }
            }
          }
        }
      }

      // =========================================================================
      // 4. STRICT PHYSICAL CRUSH EVALUATION — ZERO FALSE POPS GUARANTEE!
      // A ball can ONLY crush if physically pinned between TWO OPPOSING surfaces
      // driven by an active machine ram (direct rigid pinch OR ram-compressed chain).
      // =========================================================================
      if (!this.isBurst) {
        const thresh = config.crushThreshold;
        for (let i = 0; i < this.balls.length; i++) {
          const b = this.balls[i];
          if (crushedIds.has(b.id) || b.spawnImmunity > 0) continue;

          const contacts = b.contactSources;
          if (contacts.length < 2) continue;

          // CONDITION A: Direct Rigid-to-Rigid Pinch (Ram vs Ram, OR Ram vs Wall/Anvil)
          let directPinchDepth = 0;
          let pinchAxisX = 0;
          let pinchAxisY = 0;

          for (let p = 0; p < contacts.length; p++) {
            const c1 = contacts[p];
            if (c1.kind === 'ball') continue;
            for (let q = p + 1; q < contacts.length; q++) {
              const c2 = contacts[q];
              if (c2.kind === 'ball') continue;
              // Must be TWO DIFFERENT rigid bodies, at least ONE an active moving ram!
              if (c1.id === c2.id) continue;
              if (c1.kind !== 'ram' && c2.kind !== 'ram') continue;

              const dot = c1.nx * c2.nx + c1.ny * c2.ny;
              // Normals must genuinely oppose each other (> 121 degrees apart!)
              if (dot < -0.52) {
                const pairPen = c1.pen + c2.pen;
                const oppositionStrength = (-dot - 0.52) / 0.48; // 0..1
                const weighted = pairPen * (0.55 + 0.45 * oppositionStrength);
                if (weighted > directPinchDepth && c1.pen > 0.18 && c2.pen > 0.18) {
                  directPinchDepth = weighted;
                  pinchAxisX = c1.nx - c2.nx;
                  pinchAxisY = c1.ny - c2.ny;
                }
              }
            }
          }

          // CONDITION B: Ram-Driven Ball-Chain Compression Pinch
          // Scalar sum minus vector resultant strictly measures opposing squeeze cancellation!
          let chainPinchDepth = 0;
          if (b.ramPressureDepth >= 1) {
            const netMag = Math.hypot(b.netImpulseX, b.netImpulseY);
            const opposingCancel = (b.sumImpulseMag - netMag) * 0.5;
            if (opposingCancel > b.r * 0.13 * thresh) {
              // Verify true opposing contact pair exists (eliminates glancing multi-touches)
              let maxOppDot = 1;
              let bestAx = 1;
              let bestAy = 0;
              for (let p = 0; p < contacts.length; p++) {
                for (let q = p + 1; q < contacts.length; q++) {
                  if (contacts[p].id === contacts[q].id) continue;
                  const dot = contacts[p].nx * contacts[q].nx + contacts[p].ny * contacts[q].ny;
                  if (dot < maxOppDot) {
                    maxOppDot = dot;
                    bestAx = contacts[p].nx - contacts[q].nx;
                    bestAy = contacts[p].ny - contacts[q].ny;
                  }
                }
              }
              if (maxOppDot < -0.58) {
                chainPinchDepth = opposingCancel;
                if (directPinchDepth === 0) {
                  pinchAxisX = bestAx;
                  pinchAxisY = bestAy;
                }
              }
            }
          }

          const effectivePinch = Math.max(directPinchDepth, chainPinchDepth * 0.85);
          const minPinchToStrain = b.r * 0.115 * thresh;

          if (effectivePinch > minPinchToStrain) {
            b.pinchedThisFrame = true;
            const normPinch = effectivePinch / (b.r * thresh);
            // Smoothly accumulate mechanical crush strain over a brief realistic squash window
            b.crushStrain += normPinch * 1.65;
            b.squashAngle = Math.atan2(pinchAxisY, pinchAxisX);
            b.squash = Math.min(0.46, Math.max(b.squash, b.crushStrain * 0.44));

            if (b.crushStrain >= 1.0) {
              crushedIds.add(b.id);
              crushedQueue.push({ ball: b, x: b.x, y: b.y, color: b.color });
            }
          }
        }
      }
    } // end substeps

    // Relax strain & elastic squash on balls that escaped compression unharmed!
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      if (!b.pinchedThisFrame) {
        b.crushStrain = Math.max(0, b.crushStrain - clampedDt * 6.5);
        b.squash = Math.max(0, b.squash - clampedDt * 4.5);
      }
    }

    // 5. Process genuine crushes -> Multiply & Eject Copies from Machine Escape Ports!
    if (crushedQueue.length > 0 && !this.isBurst) {
      this.balls = this.balls.filter((b) => !crushedIds.has(b.id));

      for (const item of crushedQueue) {
        this.totalCrushes++;
        if (config.speedUpPerSmash > 0) {
          this.speedMultiplier = Math.min(4.0, this.speedMultiplier * (1 + config.speedUpPerSmash * 0.01));
        }

        this.emitCrushVfx(item.x, item.y, item.color, config.crushEffect);
        this.audio.playPop(config.popSound, Math.min(1.5, 0.7 + crushedQueue.length * 0.12), config.soundEnabled);

        // Spawn copiesPerCrush new balls from nearest open machine escape port!
        const copies = config.copiesPerCrush;
        const ports = this.machine.spawnPorts;

        // Prevent excessive single-frame over-spawning past true physical jamming capacity
        const currentBallArea = this.balls.length * Math.PI * config.ballRadius * config.ballRadius;
        const maxPhysicalArea = Math.max(this.arena.area * 0.44, this.arena.area - this.machine.occupiedArea * 0.65) * 0.84;

        for (let c = 0; c < copies; c++) {
          if (this.balls.length >= config.maxBallsSafetyCap) break;
          if (config.burstMode === 'auto-overflow' && currentBallArea + c * Math.PI * config.ballRadius * config.ballRadius > maxPhysicalArea) {
            // Chamber literally has no room for more copies -> push right into burst!
            this.fillRatio = Math.max(this.fillRatio, 0.80);
            break;
          }

          // Pick a port near the crush point (distributed across available ports for balanced filling)
          let port = ports[(this.totalCrushes + c) % Math.max(1, ports.length)];
          if (ports.length > 1 && c === 0) {
            let bestDist = Infinity;
            for (const p of ports) {
              const d = Math.hypot(p.x - item.x, p.y - item.y);
              if (d < bestDist) {
                bestDist = d;
                port = p;
              }
            }
          }

          let sx = port ? port.x : item.x;
          let sy = port ? port.y : item.y;
          const baseDirAng = port ? Math.atan2(port.dirY, port.dirX) : Math.random() * Math.PI * 2;
          const spread = port ? port.spread : Math.PI;
          const outAng = baseDirAng + (Math.random() - 0.5) * 2 * spread;

          // Validate spawn point is inside arena & not embedded inside steel
          const jitter = config.ballRadius * (0.4 + Math.random() * 0.8);
          sx += Math.cos(outAng) * jitter;
          sy += Math.sin(outAng) * jitter;

          if (!isPointInsidePolygon(sx, sy, this.arena.vertices) || this.overlapsAnyCollider(sx, sy, config.ballRadius * 0.85)) {
            const safe = this.findSafePointInsideArena(config.ballRadius);
            sx = safe.x;
            sy = safe.y;
          }

          const spd = config.ballSpeed * (0.85 + Math.random() * 0.4);
          this.createBall(sx, sy, Math.cos(outAng) * spd, Math.sin(outAng) * spd, config.ballRadius, config.ballTheme, 0.22);
        }
      }
    }

    // 6. Compute Real-Time Packing Fill %, Pressure BAR Gauge & Platform Overflow Explosion!
    const totalBallArea = this.balls.reduce((acc, b) => acc + Math.PI * b.r * b.r, 0);
    const effectiveChamberArea = Math.max(this.arena.area * 0.44, this.arena.area - this.machine.occupiedArea * 0.65);
    this.fillRatio = totalBallArea / effectiveChamberArea;

    // Normalize wall load
    const normWallLoad = frameWallOutwardLoad / (this.arenaRadius * 0.9);
    this.smoothedWallLoad = this.smoothedWallLoad * 0.85 + normWallLoad * 0.15;

    if (!this.isBurst) {
      let targetStress = 0;

      if (config.burstMode === 'auto-overflow') {
        // Real physical 2D random-close-packing jamming happens at 0.74 - 0.82 area ratio!
        // As balls fill 45% -> 76% of the free chamber, walls crack and pressure hits redline;
        // once packing exceeds physical fit (0.78+), containment structurally FAILS immediately!
        const packingProgress = this.fillRatio / 0.76;
        const pressureBoost = this.fillRatio > 0.42 ? Math.min(0.22, this.smoothedWallLoad * 0.035) : 0;
        targetStress = packingProgress + pressureBoost;

        if (this.fillRatio >= 0.78 || this.balls.length >= config.maxBallsSafetyCap * 0.94) {
          // Physical capacity exceeded — immediate containment rupture!
          this.integrity = 0;
        } else if (targetStress >= 0.82) {
          // Rapid cracking & overpressure shudder just before full jam
          const fatigueRate = targetStress >= 0.98 ? 95 : 38;
          this.integrity = Math.max(0, this.integrity - clampedDt * fatigueRate);
        } else {
          const desiredIntegrity = Math.max(18, 100 - Math.max(0, targetStress - 0.35) * 135);
          this.integrity += (desiredIntegrity - this.integrity) * Math.min(1, clampedDt * 5);
        }
      } else if (config.burstMode === 'ball-count') {
        targetStress = this.balls.length / Math.max(20, config.burstBallCount);
        this.integrity = Math.max(0, 100 * (1 - Math.pow(Math.min(1, targetStress), 1.6)));
        if (this.balls.length >= config.burstBallCount) {
          this.integrity = 0;
        }
      } else if (config.burstMode === 'timer') {
        targetStress = this.elapsedSec / Math.max(5, config.burstTimerSec);
        this.integrity = Math.max(0, 100 * (1 - Math.pow(Math.min(1, targetStress), 1.8)));
        if (this.elapsedSec >= config.burstTimerSec) {
          this.integrity = 0;
        }
      } else {
        // Endless mode
        targetStress = Math.min(0.85, this.fillRatio / 0.85);
        this.integrity = 100;
      }

      const targetBar = Math.min(400, Math.max(0, (1 - this.integrity / 100) * 340 + Math.min(90, this.smoothedWallLoad * 24)));
      this.pressureBar += (targetBar - this.pressureBar) * 0.14;

      // Spawn structural stress cracks & warning creaks when integrity drops below 45%!
      if (config.burstMode !== 'endless' && this.integrity < 45) {
        const pressureNorm = 1 - this.integrity / 100;
        this.audio.playOverpressureCreak(pressureNorm, config.soundEnabled && config.machineAudio);
        this.shakeIntensity = Math.max(this.shakeIntensity, (pressureNorm - 0.55) * 6.5);

        const desiredCracks = Math.floor((45 - this.integrity) * 0.55);
        while (this.wallCracks.length < desiredCracks && this.wallCracks.length < 24) {
          // Pick a high-stress wall segment!
          let bestSeg = this.arena.segments[Math.floor(Math.random() * this.arena.segments.length)];
          for (let tries = 0; tries < 6; tries++) {
            const cand = this.arena.segments[Math.floor(Math.random() * this.arena.segments.length)];
            if (cand.stress > bestSeg.stress) bestSeg = cand;
          }
          const mx = (bestSeg.ax + bestSeg.bx) * 0.5;
          const my = (bestSeg.ay + bestSeg.by) * 0.5;
          const outX = -bestSeg.nx;
          const outY = -bestSeg.ny;
          const len = 14 + Math.random() * 24;
          const bend = (Math.random() - 0.5) * 18;
          this.wallCracks.push({
            x1: mx - outX * 4,
            y1: my - outY * 4,
            x2: mx + outX * len + (-outY) * bend,
            y2: my + outY * len + outX * bend,
            branchX: mx + outX * len * 0.65 - (-outY) * bend * 0.8,
            branchY: my + outY * len * 0.65 - outX * bend * 0.8,
            intensity: 0.7 + Math.random() * 0.3,
          });
        }
      }

      if (config.burstMode !== 'endless' && this.integrity <= 0.1) {
        this.triggerPlatformExplosion(config);
      }
    }

    // 7. Update Particles, Shockwaves, Shattered Wall Fragments & Camera Recoil
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += clampedDt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 460 * p.gravityScale * clampedDt;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.angle += p.omega * clampedDt;
      p.alpha = 1 - p.life / p.maxLife;
      if (p.kind === 'steam') p.size += clampedDt * 22;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, clampedDt * 9.5) + 45 * clampedDt;
      sw.alpha -= clampedDt * 2.3;
      if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.wallFragments.length - 1; i >= 0; i--) {
      const wf = this.wallFragments[i];
      wf.vy += 520 * clampedDt;
      wf.x += wf.vx * clampedDt;
      wf.y += wf.vy * clampedDt;
      wf.angle += wf.omega * clampedDt;
      wf.heat = Math.max(0, wf.heat - clampedDt * 0.75);
      wf.alpha = Math.max(0, wf.alpha - clampedDt * 0.22);
      if (wf.alpha <= 0) this.wallFragments.splice(i, 1);
    }

    for (let i = this.impactPoints.length - 1; i >= 0; i--) {
      this.impactPoints[i].life -= clampedDt;
      if (this.impactPoints[i].life <= 0) this.impactPoints.splice(i, 1);
    }

    this.shakeIntensity *= Math.pow(0.015, clampedDt);
    if (this.shakeIntensity < 0.08) this.shakeIntensity = 0;
    this.flashAlpha = Math.max(0, this.flashAlpha - clampedDt * 2.8);

    // Optional Auto-Restart after explosion showcase
    if (this.isBurst && config.autoRestartAfterBurst && this.burstElapsed > 5.2) {
      this.reset(config);
    }
  }

  public getStats(fps: number): LiveStats {
    let pinchedCount = 0;
    for (let i = 0; i < this.balls.length; i++) {
      if (this.balls[i].crushStrain > 0.08) pinchedCount++;
    }
    return {
      ballCount: this.balls.length,
      totalCrushes: this.totalCrushes,
      fillPercent: Math.min(100, Math.round((this.fillRatio / 0.76) * 100)),
      pressureBar: Math.round(this.pressureBar),
      integrityPercent: Math.round(this.integrity),
      currentSpeedMult: this.speedMultiplier,
      elapsedSec: this.elapsedSec,
      isBurst: this.isBurst,
      fps,
      pinchedCount,
    };
  }
}
