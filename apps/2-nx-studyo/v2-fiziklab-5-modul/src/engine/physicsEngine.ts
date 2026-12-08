import { pickThemeColor } from '../data/catalog';
import type {
  ArenaGeometry,
  Ball,
  ContactRecord,
  MachineCapsule,
  MachineFrame,
  Particle,
  SimConfig,
  SimTelemetry,
  WallCrack,
  WallShard,
} from '../types/sim';
import {
  BASE_ARENA_RADIUS,
  buildArenaGeometry,
  buildArenaWallShards,
  isPointInsideArena,
  minDistToArenaWall,
} from './arenaShapes';
import { evaluateMachineFrame } from './machines';
import { mulberry32, randomSeed } from './rng';

export interface SimAudioHooks {
  onBallCrush: (comboIndex: number, speedMult: number, x: number, r: number) => void;
  onMachineSlam: (intensity: number) => void;
  onPressureCreak: (severity: number) => void;
  onArenaBurst: () => void;
}

const MAX_PARTICLES = 520;
const SUBSTEPS = 8;
const FIXED_DT = 1 / 60;

function distToSegmentSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { d2: number; s: number; cx: number; cy: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let s = 0;
  if (len2 > 1e-8) {
    s = ((px - x1) * dx + (py - y1) * dy) / len2;
    if (s < 0) s = 0;
    else if (s > 1) s = 1;
  }
  const cx = x1 + dx * s;
  const cy = y1 + dy * s;
  const ex = px - cx;
  const ey = py - cy;
  return { d2: ex * ex + ey * ey, s, cx, cy };
}

export class PhysicsSimulation {
  public config: SimConfig;
  public arena: ArenaGeometry;
  public machineFrame: MachineFrame;
  public balls: Ball[] = [];
  public particles: Particle[] = [];
  public wallShards: WallShard[] = [];
  public wallCracks: WallCrack[] = [];

  public phase: 'running' | 'critical' | 'bursting' = 'running';
  public elapsedSec = 0;
  public cycleTime = 0;
  public constantRotRad = 0;
  public crushedTotal = 0;
  public currentSpeedMult = 1.0;

  public fillPercent = 0;
  public pressureBar = 0;
  public wallStress = 0; // 0..100
  public criticalTimer = 0;
  public burstTimer = 0;
  public burstFlash = 0;
  public shakeX = 0;
  public shakeY = 0;
  public shakeEnergy = 0;
  public pinchedNow = 0;
  public lastSmashForce = 0;

  private nextBallId = 1;
  private colorCounter = 0;
  private rng: () => number = mulberry32(101);
  public currentSeed = 101;
  private prevSlamFlag = false;
  private creakCooldown = 0;
  private comboCounter = 0;
  private comboResetTimer = 0;
  private smoothWallLoad = 0;
  private audioHooks: SimAudioHooks;

  // Spatial hash pool to avoid GC spikes
  private gridMap = new Map<number, number[]>();
  private gridPool: number[][] = [];
  private activeGridKeys: number[] = [];

  // Per-ball scratch overlap array
  private ballOverlapSum: Float32Array = new Float32Array(2048);

  constructor(initialConfig: SimConfig, audioHooks: SimAudioHooks) {
    this.config = { ...initialConfig };
    this.audioHooks = audioHooks;
    this.arena = buildArenaGeometry(this.config.arenaShape, this.config.arenaScale);
    this.machineFrame = this.evalMachine(0, 0, this.getBaseRotRad(), this.getBaseRotRad());
    this.reset();
  }

  private getBaseRotRad(): number {
    return (this.config.machineRotationDeg * Math.PI) / 180 + this.constantRotRad;
  }

  private evalMachine(t: number, prevT: number, rot: number, prevRot: number): MachineFrame {
    return evaluateMachineFrame({
      machine: this.config.machine,
      cycleTime: t,
      prevCycleTime: prevT,
      ramScale: this.config.ramScale,
      arenaScale: this.config.arenaScale,
      rotRad: rot,
      prevRotRad: prevRot,
      offsetX: this.config.offsetX,
      offsetY: this.config.offsetY,
    });
  }

  public updateConfig(next: SimConfig) {
    const prev = this.config;
    const arenaChanged = prev.arenaShape !== next.arenaShape || prev.arenaScale !== next.arenaScale;
    const machineChanged = prev.machine !== next.machine;
    const radiusChanged = prev.ballRadius !== next.ballRadius;
    const themeChanged =
      prev.ballColorTheme !== next.ballColorTheme || prev.customBallColor !== next.customBallColor;

    this.config = { ...next };

    if (arenaChanged) {
      this.arena = buildArenaGeometry(next.arenaShape, next.arenaScale);
      this.wallCracks = [];
      if (this.phase === 'running') {
        // Gently pull any out-of-bounds ball back inside new arena shape
        for (const b of this.balls) {
          if (!isPointInsideArena(b.x, b.y, this.arena)) {
            b.x *= 0.55;
            b.y *= 0.55;
          }
        }
      }
    }

    if (radiusChanged) {
      for (const b of this.balls) b.r = next.ballRadius;
    }

    if (themeChanged) {
      for (let i = 0; i < this.balls.length; i++) {
        const picked = pickThemeColor(next.ballColorTheme, i, next.customBallColor);
        this.balls[i].color = picked.color;
        this.balls[i].secondaryColor = picked.secondary;
        this.balls[i].hue = picked.hue;
      }
    }

    if (machineChanged) {
      this.reset();
      return;
    }

    const rot = this.getBaseRotRad();
    this.machineFrame = this.evalMachine(this.cycleTime, this.cycleTime, rot, rot);
  }

  public reset() {
    // Seed kontrolü (Splitworks/BimBall): kilitliyse aynı seed tekrar, değilse yeni run
    if (!this.config.seedLocked) {
      this.config.seed = randomSeed();
    }
    this.currentSeed = this.config.seed >>> 0;
    this.rng = mulberry32(this.currentSeed);

    this.arena = buildArenaGeometry(this.config.arenaShape, this.config.arenaScale);
    this.balls = [];
    this.particles = [];
    this.wallShards = [];
    this.wallCracks = [];
    this.phase = 'running';
    this.elapsedSec = 0;
    this.cycleTime = 0;
    this.constantRotRad = 0;
    this.crushedTotal = 0;
    this.currentSpeedMult = 1.0;
    this.fillPercent = 0;
    this.pressureBar = 0;
    this.wallStress = 0;
    this.smoothWallLoad = 0;
    this.criticalTimer = 0;
    this.burstTimer = 0;
    this.burstFlash = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeEnergy = 0;
    this.pinchedNow = 0;
    this.lastSmashForce = 0;
    this.prevSlamFlag = false;
    this.creakCooldown = 0;
    this.comboCounter = 0;
    this.colorCounter = 0;

    const rot = this.getBaseRotRad();
    this.machineFrame = this.evalMachine(0, 0, rot, rot);

    for (let i = 0; i < this.config.initialBallCount; i++) {
      this.spawnInitialBall(i);
    }
    this.recomputeMetrics(0);
  }

  private clearanceFromMachine(x: number, y: number, r: number, caps: MachineCapsule[]): number {
    let minClear = Infinity;
    for (let i = 0; i < caps.length; i++) {
      const c = caps[i];
      const { d2 } = distToSegmentSq(x, y, c.x1, c.y1, c.x2, c.y2);
      const clear = Math.sqrt(d2) - (c.r + r);
      if (clear < minClear) minClear = clear;
    }
    return minClear;
  }

  private overlapWithBalls(x: number, y: number, r: number): number {
    let sum = 0;
    const minD = r * 1.9;
    const minD2 = minD * minD;
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      const dx = x - b.x;
      const dy = y - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD2) {
        sum += minD - Math.sqrt(d2);
      }
    }
    return sum;
  }

  private findSafeSpot(prefX: number, prefY: number, r: number, spread = 90): { x: number; y: number } {
    const caps = this.machineFrame.capsules;
    const arenaR = BASE_ARENA_RADIUS * this.config.arenaScale;
    let bestX = isPointInsideArena(prefX, prefY, this.arena) ? prefX : 0;
    let bestY = isPointInsideArena(prefX, prefY, this.arena) ? prefY : 0;
    let bestScore = -1e9;

    // Candidate rings around preferred ejection port
    const tries = [
      { x: prefX, y: prefY },
      ...Array.from({ length: 18 }, (_, k) => {
        const ring = k < 6 ? 1 : k < 12 ? 2 : 3;
        const a = (k / 6) * Math.PI * 2 + this.rng() * 0.5;
        const dist = ring * Math.max(r * 1.35, spread * 0.28);
        return { x: prefX + Math.cos(a) * dist, y: prefY + Math.sin(a) * dist };
      }),
      // Also probe random safe interior points as fallback
      ...Array.from({ length: 10 }, () => {
        const a = this.rng() * Math.PI * 2;
        const rad = Math.sqrt(this.rng()) * arenaR * 0.72;
        return { x: Math.cos(a) * rad, y: Math.sin(a) * rad };
      }),
    ];

    for (const cand of tries) {
      if (!isPointInsideArena(cand.x, cand.y, this.arena)) continue;
      const wallClear = minDistToArenaWall(cand.x, cand.y, this.arena) - r;
      if (wallClear < -r * 0.15) continue;
      const machClear = this.clearanceFromMachine(cand.x, cand.y, r, caps);
      // Strongly prefer spots NOT touching any machine ram!
      const ballOv = this.balls.length < 320 ? this.overlapWithBalls(cand.x, cand.y, r) : 0;
      const distPref = Math.hypot(cand.x - prefX, cand.y - prefY);

      let score = 0;
      if (machClear >= 3) score += 200;
      else score += machClear * 45;
      if (wallClear >= 2) score += 80;
      else score += wallClear * 35;
      score -= ballOv * 8;
      score -= distPref * 0.35;

      if (score > bestScore) {
        bestScore = score;
        bestX = cand.x;
        bestY = cand.y;
        if (machClear >= 6 && wallClear >= 4 && ballOv < 1 && distPref < r * 2.6) {
          return { x: bestX, y: bestY };
        }
      }
    }

    return { x: bestX, y: bestY };
  }

  private createBall(
    x: number,
    y: number,
    vx: number,
    vy: number,
    grace: number,
    generation: number,
    overrideColor?: string
  ): Ball {
    const idx = this.colorCounter++;
    const picked = pickThemeColor(this.config.ballColorTheme, idx, this.config.customBallColor);
    return {
      id: this.nextBallId++,
      x,
      y,
      vx,
      vy,
      r: this.config.ballRadius,
      hue: picked.hue,
      color: overrideColor || picked.color,
      secondaryColor: picked.secondary,
      angle: this.rng() * Math.PI * 2,
      angVel: (this.rng() - 0.5) * 4,
      squeezeStrain: 0,
      squashAxisX: 1,
      squashAxisY: 0,
      squashAmount: 0,
      spawnGrace: grace,
      birthScale: generation === 0 ? 1 : 0.38,
      lastPinchZone: 'default',
      trail: [],
      supports: [],
      debugContacts: [],
      debugPinched: false,
      generation,
    };
  }

  private spawnInitialBall(index: number) {
    const r = this.config.ballRadius;
    const arenaR = BASE_ARENA_RADIUS * this.config.arenaScale;
    const angle = (index / Math.max(1, this.config.initialBallCount)) * Math.PI * 2 + 0.35;
    const rad = index === 0 ? 0 : Math.min(arenaR * 0.42, 34 + (index % 4) * r * 2.2);
    const spot = this.findSafeSpot(Math.cos(angle) * rad, Math.sin(angle) * rad, r, 110);
    const moveA = angle + 0.9 + (this.rng() - 0.5) * 0.8;
    const spd = this.config.ballSpeed * (0.8 + this.rng() * 0.35);
    this.balls.push(this.createBall(spot.x, spot.y, Math.cos(moveA) * spd, Math.sin(moveA) * spd, 0.25, 0));
  }

  public addManualBall(x?: number, y?: number, vx?: number, vy?: number) {
    if (this.balls.length >= this.config.maxBallsCap + 100) return;
    const r = this.config.ballRadius;
    const prefX = x ?? (this.rng() - 0.5) * 90;
    const prefY = y ?? (this.rng() - 0.5) * 90;
    const spot = this.phase === 'bursting' ? { x: prefX, y: prefY } : this.findSafeSpot(prefX, prefY, r, 75);
    const a = this.rng() * Math.PI * 2;
    const spd = this.config.ballSpeed * 0.9;
    this.balls.push(
      this.createBall(spot.x, spot.y, vx ?? Math.cos(a) * spd, vy ?? Math.sin(a) * spd, 0.28, 1)
    );
  }

  public addBurstOfBalls(count: number) {
    for (let i = 0; i < count; i++) {
      this.addManualBall();
    }
  }

  public triggerManualBurst() {
    if (this.phase === 'bursting') return;
    this.phase = 'critical';
    this.criticalTimer = 0.42; // rapid dramatic crack then BOOM!
    this.spawnWallCracks(12);
    this.audioHooks.onPressureCreak(1.0);
  }

  private executeArenaBurst() {
    this.phase = 'bursting';
    this.burstTimer = 0;
    this.burstFlash = 1.0;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.shakeEnergy = Math.max(this.shakeEnergy, 26 * this.config.screenShake);

    this.wallShards = buildArenaWallShards(
      this.arena,
      this.config.arenaWallThickness,
      this.config.burstForce
    );

    // Blast all balls radially outward with dramatic hydraulic depressurization!
    const bf = this.config.burstForce;
    for (const b of this.balls) {
      const dist = Math.hypot(b.x, b.y) || 1;
      const rx = b.x / dist;
      const ry = b.y / dist;
      const edgeFactor = 0.55 + Math.min(1, dist / (BASE_ARENA_RADIUS * this.config.arenaScale)) * 0.95;
      const impulse = (320 + Math.random() * 440) * bf * edgeFactor;
      b.vx += rx * impulse + (Math.random() - 0.5) * 180;
      b.vy += ry * impulse + (Math.random() - 0.5) * 180 - 65;
      b.angVel += (Math.random() - 0.5) * 14;
      b.squeezeStrain = 0;
      b.squashAmount = 0;
    }

    // Giant expanding shockwave rings
    const R = BASE_ARENA_RADIUS * this.config.arenaScale;
    this.pushParticle({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: R * 0.85,
      color: '#fbbf24',
      alpha: 0.95,
      life: 0,
      maxLife: 0.55,
      kind: 'ring',
      angle: 0,
      angVel: 0,
      gravityMult: 0,
      drag: 1,
    });
    this.pushParticle({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: R * 0.65,
      color: '#ffffff',
      alpha: 0.85,
      life: 0,
      maxLife: 0.38,
      kind: 'ring',
      angle: 0,
      angVel: 0,
      gravityMult: 0,
      drag: 1,
    });

    // Flying sparks, industrial hex bolts & pressure smoke clouds around perimeter
    const n = this.arena.vertices.length;
    for (let i = 0; i < 95; i++) {
      const v = this.arena.vertices[Math.floor(Math.random() * n)];
      const d = Math.hypot(v.x, v.y) || 1;
      const rx = v.x / d;
      const ry = v.y / d;
      const spd = (240 + Math.random() * 620) * bf;
      const isBolt = i < 20;
      const isSmoke = i >= 20 && i < 48;
      this.pushParticle({
        x: v.x,
        y: v.y,
        vx: rx * spd + (Math.random() - 0.5) * 200,
        vy: ry * spd + (Math.random() - 0.5) * 200,
        size: isSmoke ? 16 + Math.random() * 24 : isBolt ? 4.5 + Math.random() * 2.5 : 2.5 + Math.random() * 3.5,
        color: isSmoke
          ? 'rgba(200,210,225,0.75)'
          : isBolt
          ? '#94a3b8'
          : i % 2 === 0
          ? '#fbbf24'
          : '#ff5a1f',
        alpha: isSmoke ? 0.55 : 1,
        life: 0,
        maxLife: isSmoke ? 0.85 + Math.random() * 0.5 : 0.6 + Math.random() * 0.65,
        kind: isSmoke ? 'smoke' : isBolt ? 'bolt' : 'spark',
        angle: Math.random() * Math.PI * 2,
        angVel: (Math.random() - 0.5) * 18,
        gravityMult: isSmoke ? -0.15 : 0.75,
        drag: isSmoke ? 0.94 : 0.985,
      });
    }

    this.audioHooks.onArenaBurst();
  }

  private pushParticle(p: Particle) {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private emitCrushParticles(x: number, y: number, color: string, axisX: number, axisY: number) {
    const eff = this.config.crushEffect;
    // Perpendicular spray axis (sideways out of pinch!)
    const tx = -axisY;
    const ty = axisX;

    if (eff === 'sparks' || eff === 'industrial-mix') {
      const count = eff === 'industrial-mix' ? 9 : 13;
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const spread = (Math.random() - 0.5) * 1.1;
        const a = Math.atan2(ty * side, tx * side) + spread;
        const spd = 160 + Math.random() * 380;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2 + Math.random() * 2.4,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fbbf24' : color,
          alpha: 1,
          life: 0,
          maxLife: 0.22 + Math.random() * 0.25,
          kind: 'spark',
          angle: a,
          angVel: 0,
          gravityMult: 0.55,
          drag: 0.95,
        });
      }
      if (eff === 'industrial-mix') {
        this.pushParticle({
          x,
          y,
          vx: 0,
          vy: 0,
          size: this.config.ballRadius * 0.9,
          color,
          alpha: 0.85,
          life: 0,
          maxLife: 0.22,
          kind: 'ring',
          angle: 0,
          angVel: 0,
          gravityMult: 0,
          drag: 1,
        });
      }
      return;
    }

    if (eff === 'confetti') {
      const palette = [color, '#fbbf24', '#38bdf8', '#f43f5e', '#4ade80', '#ffffff'];
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 260;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 40,
          size: 4 + Math.random() * 4,
          color: palette[i % palette.length],
          alpha: 1,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.45,
          kind: 'confetti',
          angle: Math.random() * Math.PI * 2,
          angVel: (Math.random() - 0.5) * 16,
          gravityMult: 0.35,
          drag: 0.93,
        });
      }
      return;
    }

    if (eff === 'shockwave' || eff === 'ring-burst') {
      const rings = eff === 'ring-burst' ? 2 : 1;
      for (let k = 0; k < rings; k++) {
        this.pushParticle({
          x,
          y,
          vx: 0,
          vy: 0,
          size: this.config.ballRadius * (0.6 + k * 0.65),
          color: k === 0 ? '#ffffff' : color,
          alpha: 0.95,
          life: 0,
          maxLife: 0.26 + k * 0.14,
          kind: 'ring',
          angle: 0,
          angVel: 0,
          gravityMult: 0,
          drag: 1,
        });
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * 190,
          vy: Math.sin(a) * 190,
          size: 2.5,
          color,
          alpha: 0.9,
          life: 0,
          maxLife: 0.25,
          kind: 'spark',
          angle: a,
          angVel: 0,
          gravityMult: 0,
          drag: 0.92,
        });
      }
      return;
    }

    if (eff === 'bubbles') {
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 140;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          size: 4 + Math.random() * 6,
          color,
          alpha: 0.85,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.38,
          kind: 'bubble',
          angle: 0,
          angVel: 0,
          gravityMult: -0.28,
          drag: 0.96,
        });
      }
      return;
    }

    if (eff === 'steam') {
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 120;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 30,
          size: 8 + Math.random() * 11,
          color: '#cbd5e1',
          alpha: 0.5,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          kind: 'smoke',
          angle: 0,
          angVel: 0,
          gravityMult: -0.2,
          drag: 0.93,
        });
      }
      return;
    }

    if (eff === 'glass-shards') {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 290;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 4 + Math.random() * 5.5,
          color: i % 3 === 0 ? '#e0f2fe' : color,
          alpha: 0.9,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.32,
          kind: 'shard',
          angle: Math.random() * Math.PI * 2,
          angVel: (Math.random() - 0.5) * 22,
          gravityMult: 0.65,
          drag: 0.97,
        });
      }
      return;
    }

    if (eff === 'paint-splat') {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 210;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 3.5 + Math.random() * 5.5,
          color,
          alpha: 0.95,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.25,
          kind: 'splat',
          angle: a,
          angVel: 0,
          gravityMult: 0.4,
          drag: 0.91,
        });
      }
      return;
    }

    if (eff === 'stars') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 100 + Math.random() * 210;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 5 + Math.random() * 4,
          color: i % 2 === 0 ? '#fde047' : color,
          alpha: 1,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.25,
          kind: 'star',
          angle: Math.random() * Math.PI * 2,
          angVel: (Math.random() - 0.5) * 10,
          gravityMult: 0.15,
          drag: 0.94,
        });
      }
      return;
    }

    if (eff === 'pixels') {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 240;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 4 + Math.floor(Math.random() * 4),
          color: i % 4 === 0 ? '#ffffff' : color,
          alpha: 1,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.28,
          kind: 'pixel',
          angle: 0,
          angVel: 0,
          gravityMult: 0.45,
          drag: 0.95,
        });
      }
      return;
    }

    if (eff === 'laser' || eff === 'plasma') {
      const count = eff === 'laser' ? 6 : 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.25;
        const spd = eff === 'laser' ? 420 : 190 + Math.random() * 190;
        this.pushParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: eff === 'laser' ? 16 : 6,
          color: i % 2 === 0 ? '#ffffff' : eff === 'plasma' ? '#c084fc' : color,
          alpha: 1,
          life: 0,
          maxLife: eff === 'laser' ? 0.16 : 0.32,
          kind: eff === 'laser' ? 'laser' : 'bubble',
          angle: a,
          angVel: 0,
          gravityMult: 0,
          drag: eff === 'laser' ? 0.96 : 0.91,
        });
      }
    }
  }

  private emitHydraulicSteam(mf: MachineFrame) {
    if (!this.config.hydraulicSteam) return;
    for (const v of mf.steamVents) {
      for (let k = 0; k < 3; k++) {
        const spread = (Math.random() - 0.5) * 0.55;
        const a = Math.atan2(v.dy, v.dx) + spread;
        const spd = 75 + Math.random() * 95;
        this.pushParticle({
          x: v.x,
          y: v.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 5 + Math.random() * 7,
          color: 'rgba(215, 226, 240, 0.7)',
          alpha: 0.36,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.25,
          kind: 'smoke',
          angle: 0,
          angVel: 0,
          gravityMult: -0.18,
          drag: 0.91,
        });
      }
    }
  }

  private spawnWallCracks(targetCount: number) {
    const n = this.arena.vertices.length;
    while (this.wallCracks.length < targetCount) {
      // Pick segment with highest stress or spaced randomly
      let bestSeg = Math.floor(Math.random() * n);
      let bestVal = -1;
      for (let tries = 0; tries < 8; tries++) {
        const cand = Math.floor(Math.random() * n);
        const dup = this.wallCracks.some((c) => Math.abs(c.segIndex - cand) < 3);
        if (dup) continue;
        const val = this.arena.segStress[cand] + Math.random() * 0.4;
        if (val > bestVal) {
          bestVal = val;
          bestSeg = cand;
        }
      }
      this.wallCracks.push({
        segIndex: bestSeg,
        severity: 0.25,
        branchAngles: [
          (Math.random() - 0.5) * 1.1,
          (Math.random() - 0.5) * 1.6,
        ],
        sparkCooldown: Math.random() * 0.15,
      });
    }
  }

  private clearGrid() {
    for (let i = 0; i < this.activeGridKeys.length; i++) {
      const k = this.activeGridKeys[i];
      const arr = this.gridMap.get(k);
      if (arr) {
        arr.length = 0;
        this.gridPool.push(arr);
        this.gridMap.delete(k);
      }
    }
    this.activeGridKeys.length = 0;
  }

  private insertGrid(key: number, ballIdx: number) {
    let arr = this.gridMap.get(key);
    if (!arr) {
      arr = this.gridPool.length > 0 ? this.gridPool.pop()! : [];
      this.gridMap.set(key, arr);
      this.activeGridKeys.push(key);
    }
    arr.push(ballIdx);
  }

  private hashCell(cx: number, cy: number): number {
    return ((cx + 2048) << 12) ^ (cy + 2048);
  }

  public stepFrame() {
    // Cinematic slow-motion during initial arena shatter explosion
    let timeScale = 1.0;
    if (this.phase === 'bursting' && this.config.slowMoBurst) {
      if (this.burstTimer < 0.42) {
        timeScale = 0.26;
      } else if (this.burstTimer < 1.15) {
        const u = (this.burstTimer - 0.42) / 0.73;
        timeScale = 0.26 + 0.74 * u * u;
      }
    }

    const activeSubsteps = this.balls.length > 380 ? 4 : this.balls.length > 180 ? 6 : SUBSTEPS;
    const dt = FIXED_DT * timeScale;
    const subDt = dt / activeSubsteps;

    if (this.phase !== 'bursting') {
      this.elapsedSec += FIXED_DT;
    } else {
      this.burstTimer += FIXED_DT;
      if (this.config.autoRestartAfterBurst && this.burstTimer >= 4.6) {
        this.reset();
        return;
      }
    }

    this.burstFlash = Math.max(0, this.burstFlash - FIXED_DT * 2.8);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - FIXED_DT);
    if (this.comboResetTimer <= 0) this.comboCounter = 0;
    this.creakCooldown = Math.max(0, this.creakCooldown - FIXED_DT);

    // Decay wall segment stress each frame
    const segStress = this.arena.segStress;
    const segDefl = this.arena.segDeflection;
    for (let i = 0; i < segStress.length; i++) {
      segStress[i] *= 0.84;
      segDefl[i] *= 0.78;
    }

    const effectiveSpeed = this.config.ramSpeed * this.currentSpeedMult * (this.phase === 'bursting' ? 0.32 : 1.0);
    const constRotRadPerSec = this.config.constantRotation
      ? (this.config.constantRotationSpeed * Math.PI) / 180
      : 0;

    // Ensure scratch overlap array fits
    if (this.ballOverlapSum.length < this.balls.length + 16) {
      this.ballOverlapSum = new Float32Array(Math.max(2048, this.balls.length * 2));
    }

    // Strictness thresholds for ZERO FALSE POPS!
    const strict = this.config.squeezeStrictness;
    const minOpposeDot = strict === 'strict' ? -0.68 : strict === 'balanced' ? -0.54 : -0.44;
    const directPenRatio = strict === 'strict' ? 0.34 : strict === 'balanced' ? 0.22 : 0.16;
    const chainOpposeDot = strict === 'strict' ? -0.76 : strict === 'balanced' ? -0.66 : -0.56;
    const chainPenRatio = strict === 'strict' ? 0.36 : strict === 'balanced' ? 0.25 : 0.19;
    const strainBuildBase = strict === 'strict' ? 18 : strict === 'balanced' ? 28 : 38;

    let frameWallLoad = 0;
    let framePinched = 0;
    const toCrushIds: { ball: Ball; axisX: number; axisY: number }[] = [];
    const crushedIdSet = new Set<number>();

    const isArenaIntact = this.phase !== 'bursting';
    const verts = this.arena.vertices;
    const norms = this.arena.normals;
    const vCount = verts.length;
    const grav = this.phase === 'bursting' ? Math.max(380, this.config.gravity + 280) : this.config.gravity;
    const rest = this.config.restitution;
    const storeDebug = this.config.showDebugNormals;

    for (let sub = 0; sub < activeSubsteps; sub++) {
      const prevCycle = this.cycleTime;
      const prevRot = this.getBaseRotRad();
      this.cycleTime += subDt * effectiveSpeed;
      this.constantRotRad += subDt * constRotRadPerSec;
      const currRot = this.getBaseRotRad();

      const mf = this.evalMachine(this.cycleTime, prevCycle, currRot, prevRot);
      this.machineFrame = mf;
      const caps = mf.capsules;
      const capCount = caps.length;
      const invSubDt = 1 / Math.max(1e-6, subDt);

      // Slam impact sound / shake / hydraulic steam once per stroke peak
      if (sub === activeSubsteps - 1) {
        const slamming = mf.slamIntensity > 0.62 && isArenaIntact;
        if (slamming && !this.prevSlamFlag) {
          this.lastSmashForce = mf.slamIntensity;
          this.shakeEnergy = Math.max(this.shakeEnergy, 6.5 * mf.slamIntensity * this.config.screenShake);
          this.emitHydraulicSteam(mf);
          if (mf.slamPoint) {
            for (let s = 0; s < 5; s++) {
              const a = Math.random() * Math.PI * 2;
              this.pushParticle({
                x: mf.slamPoint.x,
                y: mf.slamPoint.y,
                vx: Math.cos(a) * (90 + Math.random() * 140),
                vy: Math.sin(a) * (90 + Math.random() * 140),
                size: 1.8 + Math.random() * 1.5,
                color: '#fde68a',
                alpha: 0.9,
                life: 0,
                maxLife: 0.16 + Math.random() * 0.12,
                kind: 'spark',
                angle: a,
                angVel: 0,
                gravityMult: 0.4,
                drag: 0.92,
              });
            }
          }
          this.audioHooks.onMachineSlam(mf.slamIntensity);
        }
        this.prevSlamFlag = slamming;
      }

      const bCount = this.balls.length;
      const zeroGMode = grav < 45 && isArenaIntact;
      const targetSpd = this.config.ballSpeed;

      // 1. Integrate ball kinematics
      for (let i = 0; i < bCount; i++) {
        const b = this.balls[i];
        b.vy += grav * subDt;

        // Gentle zero-G kinetic regulation (never fights a trapped ball)
        if (zeroGMode && b.squeezeStrain < 0.05) {
          const sp = Math.hypot(b.vx, b.vy);
          if (sp > 25 && sp < targetSpd * 0.72) {
            const boost = 1 + 0.9 * subDt;
            b.vx *= boost;
            b.vy *= boost;
          } else if (sp > targetSpd * 1.65) {
            const damp = 1 - 1.4 * subDt;
            b.vx *= damp;
            b.vy *= damp;
          } else if (sp <= 25 && this.fillPercent < 65) {
            const a = b.id * 1.7 + this.elapsedSec;
            b.vx += Math.cos(a) * 140 * subDt;
            b.vy += Math.sin(a) * 140 * subDt;
          }
        } else if (isArenaIntact) {
          // Clamp extreme runaway speeds cleanly
          const maxS = Math.max(920, targetSpd * 2.2);
          const sp2 = b.vx * b.vx + b.vy * b.vy;
          if (sp2 > maxS * maxS) {
            const inv = maxS / Math.sqrt(sp2);
            b.vx *= inv;
            b.vy *= inv;
          }
        }

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.angVel * subDt;
        if (b.spawnGrace > 0) b.spawnGrace = Math.max(0, b.spawnGrace - subDt);
        if (b.birthScale < 1) b.birthScale = Math.min(1, b.birthScale + subDt * 6.5);

        b.supports.length = 0;
        this.ballOverlapSum[i] = 0;
        if (storeDebug && sub === activeSubsteps - 1) {
          b.debugContacts.length = 0;
          b.debugPinched = false;
        }
      }

      // 2. Collect solid contacts (Arena walls + Machine capsules) & resolve them
      // Re-use a single temporary contact array per ball inside the loop
      const tempContacts: ContactRecord[] = [];
      const perBallContacts: (ContactRecord[] | null)[] = new Array(bCount).fill(null);

      for (let i = 0; i < bCount; i++) {
        const b = this.balls[i];
        const br = b.r;
        tempContacts.length = 0;

        // 2a. Arena wall contacts (only while arena is intact!)
        if (isArenaIntact) {
          // Quick skip if deep inside ring-like arena center
          const approxR2 = b.x * b.x + b.y * b.y;
          const innerSafe = this.arena.boundingRadius * 0.22 - br;
          if (approxR2 > innerSafe * innerSafe || innerSafe < 0) {
            for (let s = 0; s < vCount; s++) {
              const va = verts[s];
              const vb = verts[(s + 1) % vCount];
              // Quick bounding reject
              const minX = (va.x < vb.x ? va.x : vb.x) - br - 2;
              const maxX = (va.x > vb.x ? va.x : vb.x) + br + 2;
              if (b.x < minX || b.x > maxX) continue;
              const minY = (va.y < vb.y ? va.y : vb.y) - br - 2;
              const maxY = (va.y > vb.y ? va.y : vb.y) + br + 2;
              if (b.y < minY || b.y > maxY) continue;

              const { d2, cx, cy } = distToSegmentSq(b.x, b.y, va.x, va.y, vb.x, vb.y);
              const n = norms[s];
              const signed = (b.x - cx) * n.x + (b.y - cy) * n.y;
              if (signed < br) {
                const d = Math.sqrt(d2);
                let pen = 0;
                let nx = n.x;
                let ny = n.y;
                if (signed >= 0) {
                  pen = br - d;
                  if (d > 1e-5) {
                    nx = (b.x - cx) / d;
                    ny = (b.y - cy) / d;
                  }
                } else {
                  // Ball center pushed behind wall plane -> pull back inward strongly
                  pen = br + d;
                }
                if (pen > 0) {
                  tempContacts.push({
                    nx,
                    ny,
                    pen,
                    groupId: 'arena_wall',
                    vx: 0,
                    vy: 0,
                    isMoving: false,
                    cx,
                    cy,
                    zoneTag: 'wall',
                  });
                  // Record outward pressure on this exact wall segment
                  const load = pen / br;
                  segStress[s] = Math.min(2.5, segStress[s] + load * 0.55);
                  segDefl[s] = Math.min(4.5, segDefl[s] + load * 0.85);
                  frameWallLoad += load;
                }
              }
            }
          }
        }

        // 2b. Machine capsule contacts
        for (let cIdx = 0; cIdx < capCount; cIdx++) {
          const cap = caps[cIdx];
          const sumR = br + cap.r;
          const minX = (cap.x1 < cap.x2 ? cap.x1 : cap.x2) - sumR;
          const maxX = (cap.x1 > cap.x2 ? cap.x1 : cap.x2) + sumR;
          if (b.x < minX || b.x > maxX) continue;
          const minY = (cap.y1 < cap.y2 ? cap.y1 : cap.y2) - sumR;
          const maxY = (cap.y1 > cap.y2 ? cap.y1 : cap.y2) + sumR;
          if (b.y < minY || b.y > maxY) continue;

          const { d2, s, cx, cy } = distToSegmentSq(b.x, b.y, cap.x1, cap.y1, cap.x2, cap.y2);
          if (d2 < sumR * sumR) {
            const d = Math.sqrt(d2);
            const prevCx = cap.prevX1 + (cap.prevX2 - cap.prevX1) * s;
            const prevCy = cap.prevY1 + (cap.prevY2 - cap.prevY1) * s;
            const svx = (cx - prevCx) * invSubDt;
            const svy = (cy - prevCy) * invSubDt;

            let nx = 0;
            let ny = -1;
            if (d > 1e-5) {
              nx = (b.x - cx) / d;
              ny = (b.y - cy) / d;
            } else {
              const sv = Math.hypot(svx, svy);
              if (sv > 1) {
                nx = svx / sv;
                ny = svy / sv;
              }
            }
            const pen = sumR - d;
            tempContacts.push({
              nx,
              ny,
              pen,
              groupId: cap.groupId,
              vx: svx,
              vy: svy,
              isMoving: cap.isMoving,
              cx: cx + nx * cap.r,
              cy: cy + ny * cap.r,
              zoneTag: cap.zoneTag,
            });
          }
        }

        if (tempContacts.length > 0) {
          // Keep shallow snapshot of contacts for exact pinch verification!
          const copy = tempContacts.slice();
          perBallContacts[i] = copy;

          if (storeDebug && sub === activeSubsteps - 1) {
            b.debugContacts = copy;
          }

          // Deduplicate strongest contact per rigid body group for clean rigid-support seeding
          for (let k = 0; k < copy.length; k++) {
            const ct = copy[k];
            const closing = (ct.vx - b.vx) * ct.nx + (ct.vy - b.vy) * ct.ny;
            if (ct.pen > br * 0.035) {
              const existing = b.supports.find((sp) => sp.groupId === ct.groupId);
              if (!existing) {
                b.supports.push({
                  groupId: ct.groupId,
                  dx: ct.nx,
                  dy: ct.ny,
                  depth: ct.pen,
                  isMoving: ct.isMoving,
                  closingSpeed: Math.max(0, closing),
                  hops: 0,
                });
              } else if (ct.pen > existing.depth) {
                existing.dx = ct.nx;
                existing.dy = ct.ny;
                existing.depth = ct.pen;
                existing.closingSpeed = Math.max(existing.closingSpeed, closing);
              }
            }

            // Check if ball is actively opposed by another DISTINCT rigid group so we keep it centered in the pinch instead of ejecting it through a jaw!
            let hasOpposing = false;
            if (copy.length > 1) {
              for (let m = 0; m < copy.length; m++) {
                if (m !== k && copy[m].groupId !== ct.groupId && copy[m].nx * ct.nx + copy[m].ny * ct.ny < -0.45) {
                  hasOpposing = true;
                  break;
                }
              }
            }
            const pushWeight = hasOpposing ? 0.42 : copy.length > 1 ? 0.72 : 1.0;
            const maxStepPush = hasOpposing ? Math.min(ct.pen * pushWeight, br * 0.45) : ct.pen * pushWeight;
            b.x += ct.nx * maxStepPush;
            b.y += ct.ny * maxStepPush;

            // Relative velocity bounce impulse against moving surface
            const rvx = b.vx - ct.vx;
            const rvy = b.vy - ct.vy;
            const vn = rvx * ct.nx + rvy * ct.ny;
            if (vn < 0) {
              const effRest = this.fillPercent > 65 ? Math.min(rest, 0.52) : rest;
              const j = -(1 + effRest) * vn;
              b.vx += ct.nx * j;
              b.vy += ct.ny * j;

              // Subtle realistic surface spin from tangential sliding
              const tx = -ct.ny;
              const ty = ct.nx;
              const vt = rvx * tx + rvy * ty;
              b.angVel += (vt / Math.max(6, br)) * 0.14;
              // Tiny metallic friction prevents unnatural ice skating during press catch
              b.vx -= tx * vt * 0.028;
              b.vy -= ty * vt * 0.028;
            }
          }
        }
      }

      // 3. Spatial-Hash Ball-to-Ball Collisions + Directional Rigid-Support Chain Propagation!
      const cellSize = Math.max(this.config.ballRadius * 2.15, 22);
      const invCell = 1 / cellSize;
      const bbPasses = 1;

      for (let pass = 0; pass < bbPasses; pass++) {
        this.clearGrid();
        for (let i = 0; i < bCount; i++) {
          const b = this.balls[i];
          const cx = Math.floor(b.x * invCell);
          const cy = Math.floor(b.y * invCell);
          this.insertGrid(this.hashCell(cx, cy), i);
        }

        for (let i = 0; i < bCount; i++) {
          const bi = this.balls[i];
          const gcx = Math.floor(bi.x * invCell);
          const gcy = Math.floor(bi.y * invCell);

          for (let ox = -1; ox <= 1; ox++) {
            for (let oy = -1; oy <= 1; oy++) {
              const bucket = this.gridMap.get(this.hashCell(gcx + ox, gcy + oy));
              if (!bucket) continue;

              for (let m = 0; m < bucket.length; m++) {
                const j = bucket[m];
                if (j <= i) continue;
                const bj = this.balls[j];
                const dx = bj.x - bi.x;
                const dy = bj.y - bi.y;
                const minDist = bi.r + bj.r;
                const d2 = dx * dx + dy * dy;
                if (d2 >= minDist * minDist) continue;

                let d = Math.sqrt(d2);
                let nx = 1;
                let ny = 0;
                if (d > 1e-5) {
                  nx = dx / d;
                  ny = dy / d;
                } else {
                  const a = (i * 1.618 + j * 2.718) % (Math.PI * 2);
                  nx = Math.cos(a);
                  ny = Math.sin(a);
                  d = 0;
                }
                const pen = minDist - d;
                const corr = pen * 0.5;
                bi.x -= nx * corr;
                bi.y -= ny * corr;
                bj.x += nx * corr;
                bj.y += ny * corr;

                if (pass === 0) {
                  this.ballOverlapSum[i] += pen;
                  this.ballOverlapSum[j] += pen;

                  // Propagate genuine rigid compressive supports strictly forward along aligned contact!
                  if (pen > bi.r * 0.055 && isArenaIntact) {
                    // i -> j along (nx, ny)
                    for (let si = 0; si < bi.supports.length; si++) {
                      const sp = bi.supports[si];
                      if (sp.hops >= 3) continue;
                      const align = sp.dx * nx + sp.dy * ny;
                      if (align > 0.72) {
                        const attDepth = Math.min(sp.depth * 0.85, pen * 1.15);
                        if (attDepth > bj.r * 0.03) {
                          const ex = bj.supports.find((x) => x.groupId === sp.groupId);
                          if (!ex && bj.supports.length < 5) {
                            bj.supports.push({
                              groupId: sp.groupId,
                              dx: nx,
                              dy: ny,
                              depth: attDepth,
                              isMoving: sp.isMoving,
                              closingSpeed: sp.closingSpeed * align * 0.85,
                              hops: sp.hops + 1,
                            });
                          } else if (ex && attDepth > ex.depth) {
                            ex.depth = attDepth;
                            ex.dx = nx;
                            ex.dy = ny;
                            ex.closingSpeed = Math.max(ex.closingSpeed, sp.closingSpeed * align * 0.85);
                          }
                        }
                      }
                    }
                    // j -> i along (-nx, -ny)
                    for (let sj = 0; sj < bj.supports.length; sj++) {
                      const sp = bj.supports[sj];
                      if (sp.hops >= 3) continue;
                      const align = sp.dx * -nx + sp.dy * -ny;
                      if (align > 0.72) {
                        const attDepth = Math.min(sp.depth * 0.85, pen * 1.15);
                        if (attDepth > bi.r * 0.03) {
                          const ex = bi.supports.find((x) => x.groupId === sp.groupId);
                          if (!ex && bi.supports.length < 5) {
                            bi.supports.push({
                              groupId: sp.groupId,
                              dx: -nx,
                              dy: -ny,
                              depth: attDepth,
                              isMoving: sp.isMoving,
                              closingSpeed: sp.closingSpeed * align * 0.85,
                              hops: sp.hops + 1,
                            });
                          } else if (ex && attDepth > ex.depth) {
                            ex.depth = attDepth;
                            ex.dx = -nx;
                            ex.dy = -ny;
                            ex.closingSpeed = Math.max(ex.closingSpeed, sp.closingSpeed * align * 0.85);
                          }
                        }
                      }
                    }
                  }
                }

                // Velocity impulse exchange
                const rvx = bj.vx - bi.vx;
                const rvy = bj.vy - bi.vy;
                const vn = rvx * nx + rvy * ny;
                if (vn < 0) {
                  const bbRest = this.fillPercent > 72 ? 0.35 : Math.min(rest, 0.92);
                  const imp = -(1 + bbRest) * vn * 0.5;
                  bi.vx -= nx * imp;
                  bi.vy -= ny * imp;
                  bj.vx += nx * imp;
                  bj.vy += ny * imp;
                }
              }
            }
          }
        }
      }

      // 4. Final bulletproof arena containment clamp (convex & concave safe — ZERO balls escape any of the 19 shapes!)
      if (isArenaIntact) {
        const innerSafe = this.arena.boundingRadius * 0.22;
        const innerSafeSq = Math.max(0, innerSafe - this.config.ballRadius) ** 2;
        for (let i = 0; i < bCount; i++) {
          const b = this.balls[i];
          const br = b.r;
          if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) {
            b.x = 0;
            b.y = 0;
            b.vx = 0;
            b.vy = 0;
            continue;
          }
          if (b.x * b.x + b.y * b.y > innerSafeSq) {
            for (let s = 0; s < vCount; s++) {
              const va = verts[s];
              const vb = verts[(s + 1) % vCount];
              const minX = (va.x < vb.x ? va.x : vb.x) - br - 6;
              const maxX = (va.x > vb.x ? va.x : vb.x) + br + 6;
              if (b.x < minX || b.x > maxX) continue;
              const minY = (va.y < vb.y ? va.y : vb.y) - br - 6;
              const maxY = (va.y > vb.y ? va.y : vb.y) + br + 6;
              if (b.y < minY || b.y > maxY) continue;
              const { d2, cx, cy } = distToSegmentSq(b.x, b.y, va.x, va.y, vb.x, vb.y);
              const n = norms[s];
              const signed = (b.x - cx) * n.x + (b.y - cy) * n.y;
              if (signed < br) {
                const d = Math.sqrt(d2);
                const pen = signed >= 0 ? br - d : br + d;
                if (pen > 0 && pen < br * 2.5) {
                  b.x += n.x * pen;
                  b.y += n.y * pen;
                  const vn = b.vx * n.x + b.vy * n.y;
                  if (vn < 0) {
                    b.vx -= n.x * vn;
                    b.vy -= n.y * vn;
                  }
                  segStress[s] = Math.min(2.5, segStress[s] + (pen / br) * 0.25);
                  frameWallLoad += (pen / br) * 0.45;
                }
              }
            }
            // Hard point-in-polygon safety recovery for concave spikes (star, heart, cross, gear)
            if (!isPointInsideArena(b.x, b.y, this.arena)) {
              let bestD2 = Infinity;
              let bestS = 0;
              let bestCx = 0;
              let bestCy = 0;
              for (let s = 0; s < vCount; s++) {
                const va = verts[s];
                const vb = verts[(s + 1) % vCount];
                const { d2, cx, cy } = distToSegmentSq(b.x, b.y, va.x, va.y, vb.x, vb.y);
                if (d2 < bestD2) {
                  bestD2 = d2;
                  bestS = s;
                  bestCx = cx;
                  bestCy = cy;
                }
              }
              const bn = norms[bestS];
              b.x = bestCx + bn.x * (br + 1.5);
              b.y = bestCy + bn.y * (br + 1.5);
              for (let pull = 0; pull < 6 && !isPointInsideArena(b.x, b.y, this.arena); pull++) {
                // Pull straight toward interior origin if stuck at acute re-entrant vertex
                b.x *= 0.82;
                b.y *= 0.82;
              }
              const vn = b.vx * bn.x + b.vy * bn.y;
              if (vn < 0) {
                b.vx -= bn.x * vn * 1.4;
                b.vy -= bn.y * vn * 1.4;
              }
              segStress[bestS] = Math.min(2.5, segStress[bestS] + 0.45);
              frameWallLoad += 0.6;
            }
          }
        }
      }

      // 5. STRICT PHYSICALLY TRUTHFUL SQUEEZE / PINCH DETECTION!
      // A ball NEVER pops unless genuinely compressed between two DIFFERENT opposing rigid bodies,
      // at least one of which is a moving machine ram!
      if (isArenaIntact) {
        for (let i = 0; i < bCount; i++) {
          const b = this.balls[i];
          if (crushedIdSet.has(b.id)) continue;

          let isPinched = false;
          let pinchIntensity = 0;
          let instantCrush = false;
          let ax = b.squashAxisX;
          let ay = b.squashAxisY;
          let pinchZone: Ball['lastPinchZone'] = 'default';

          const cts = perBallContacts[i];

          // TIER 1: Direct solid-to-solid pinch
          if (cts && cts.length >= 2) {
            for (let a = 0; a < cts.length; a++) {
              const cA = cts[a];
              for (let c = a + 1; c < cts.length; c++) {
                const cB = cts[c];
                // Must be two DISTINCT rigid bodies!
                if (cA.groupId === cB.groupId) continue;
                // At least ONE must be a moving machine ram!
                if (!cA.isMoving && !cB.isMoving) continue;

                // Must have truly OPPOSING normals pushing INTO the ball!
                const dot = cA.nx * cB.nx + cA.ny * cB.ny;
                if (dot >= minOpposeDot) continue;

                // Compute true closing velocity between the two rigid faces
                const relClose = (cA.vx - cB.vx) * cA.nx + (cA.vy - cB.vy) * cA.ny;
                const combPen = cA.pen + cB.pen;
                const penFrac = combPen / b.r;

                // Must be actively compressing OR deeply squeezed with no escape room
                const isActivelyClosing = relClose > 14 && penFrac > directPenRatio * 0.52;
                const isDeeplyTrapped = penFrac > directPenRatio && relClose > -18;

                if (isActivelyClosing || isDeeplyTrapped) {
                  isPinched = true;
                  const strength = Math.max(penFrac / directPenRatio, relClose / 180) * (-dot);
                  if (strength > pinchIntensity) {
                    pinchIntensity = strength;
                    const dx = cA.nx - cB.nx;
                    const dy = cA.ny - cB.ny;
                    const dl = Math.hypot(dx, dy) || 1;
                    ax = dx / dl;
                    ay = dy / dl;
                    if (cA.groupId === 'arena_wall' || cB.groupId === 'arena_wall') {
                      pinchZone = Math.hypot(b.x, b.y) > BASE_ARENA_RADIUS * this.config.arenaScale * 0.78 ? 'wall' : 'corner';
                    } else {
                      pinchZone = 'center';
                    }
                  }
                  // If steel jaws physically flattened >64% of ball radius (e.g., high-speed hydraulic slam shut), burst immediately so ball can never tunnel through solid steel!
                  if (penFrac > 0.64) {
                    instantCrush = true;
                  }
                }
              }
            }
          }

          // TIER 2: True multi-ball hydraulic press pile-up chain (ball sandwiched inside moving stack!)
          if (!isPinched && b.supports.length >= 2) {
            const ovFrac = (this.ballOverlapSum[i] + (cts ? cts.reduce((acc, x) => acc + x.pen, 0) : 0)) / b.r;
            if (ovFrac > chainPenRatio) {
              for (let a = 0; a < b.supports.length; a++) {
                const sA = b.supports[a];
                for (let c = a + 1; c < b.supports.length; c++) {
                  const sB = b.supports[c];
                  if (sA.groupId === sB.groupId) continue;
                  if (!sA.isMoving && !sB.isMoving) continue;
                  const dot = sA.dx * sB.dx + sA.dy * sB.dy;
                  if (dot >= chainOpposeDot) continue;
                  const totalClose = sA.closingSpeed + sB.closingSpeed;
                  if (totalClose < 22 && ovFrac < chainPenRatio * 1.75) continue;

                  isPinched = true;
                  const strength = (ovFrac / chainPenRatio) * 0.82 * (-dot);
                  if (strength > pinchIntensity) {
                    pinchIntensity = strength;
                    const dx = sA.dx - sB.dx;
                    const dy = sA.dy - sB.dy;
                    const dl = Math.hypot(dx, dy) || 1;
                    ax = dx / dl;
                    ay = dy / dl;
                    pinchZone =
                      sA.groupId === 'arena_wall' || sB.groupId === 'arena_wall' ? 'wall' : 'center';
                  }
                  if (ovFrac > 1.25 && totalClose > 35) instantCrush = true;
                }
              }
            }
          }

          if (isPinched && b.spawnGrace <= 0) {
            b.squashAxisX = ax;
            b.squashAxisY = ay;
            b.lastPinchZone = pinchZone;
            const gain = strainBuildBase * Math.min(3.4, Math.max(0.65, pinchIntensity)) * subDt;
            b.squeezeStrain = instantCrush ? 1.0 : Math.min(1.0, b.squeezeStrain + gain);
            b.squashAmount = Math.min(0.52, Math.max(b.squashAmount, b.squeezeStrain * 0.48));
            if (sub === activeSubsteps - 1) {
              framePinched++;
              if (storeDebug) b.debugPinched = true;
            }

            if (b.squeezeStrain >= 1.0) {
              crushedIdSet.add(b.id);
              toCrushIds.push({ ball: b, axisX: ax, axisY: ay });
            }
          } else {
            // Elastic recovery! If a ball slips out sideways before bursting, it springs right back to a round ball!
            if (b.squeezeStrain > 0) {
              b.squeezeStrain = Math.max(0, b.squeezeStrain - 7.8 * subDt);
            }
            if (b.squashAmount > 0) {
              b.squashAmount = Math.max(0, b.squashAmount - 5.2 * subDt);
            }
          }
        }
      }
    }

    this.pinchedNow = framePinched;

    // 6. Process all legitimately crushed balls & eject copies from verified machine spawn ports!
    if (toCrushIds.length > 0 && isArenaIntact) {
      this.balls = this.balls.filter((b) => !crushedIdSet.has(b.id));
      const ports = this.machineFrame.spawnPorts;
      const isCornerHooks = this.config.machine === 'corner-hooks';

      for (let k = 0; k < toCrushIds.length; k++) {
        const { ball, axisX, axisY } = toCrushIds[k];
        this.crushedTotal++;
        this.comboCounter++;
        this.comboResetTimer = 0.45;

        // Speed-up per smash (exact NexusBoxLab setting, capped at 4.0x!)
        if (this.config.speedUpPerSmash > 0) {
          this.currentSpeedMult = Math.min(
            4.0,
            this.currentSpeedMult * (1 + this.config.speedUpPerSmash / 100)
          );
        }

        // Corner Hooks signature 3-zone crush color coding!
        let zoneColor: string | undefined;
        if (isCornerHooks && this.config.ballColorTheme !== 'custom') {
          zoneColor =
            ball.lastPinchZone === 'center'
              ? '#fbbf24'
              : ball.lastPinchZone === 'wall'
              ? '#22d3ee'
              : '#f43f5e';
        }

        // BimBall Color Takeover: ezilen top en yakın duvar segmentlerini kendi renginde boyar
        if (this.config.colorTakeover && this.phase !== 'bursting') {
          const verts = this.arena.vertices;
          const n = verts.length;
          let bestSeg = 0;
          let bestD2 = Infinity;
          for (let s = 0; s < n; s++) {
            const v = verts[s];
            const dx = v.x - ball.x;
            const dy = v.y - ball.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2) {
              bestD2 = d2;
              bestSeg = s;
            }
          }
          const paint = zoneColor || ball.color;
          for (let o = -2; o <= 2; o++) {
            this.arena.segColors[(bestSeg + o + n) % n] = paint;
          }
        }

        this.emitCrushParticles(ball.x, ball.y, zoneColor || ball.color, axisX, axisY);
        this.audioHooks.onBallCrush(this.comboCounter, this.currentSpeedMult, ball.x, ball.r);
        this.shakeEnergy = Math.min(
          16 * this.config.screenShake,
          this.shakeEnergy + 1.15 * this.config.screenShake
        );

        // Spawn `splitCount` new copies at safe ejection ports
        const roomLeft = this.config.maxBallsCap - this.balls.length;
        const countToSpawn =
          this.config.burstMode === 'endless'
            ? Math.min(this.config.splitCount, Math.max(1, roomLeft))
            : Math.min(this.config.splitCount, Math.max(0, this.config.maxBallsCap + 40 - this.balls.length));

        for (let c = 0; c < countToSpawn; c++) {
          let prefX = ball.x;
          let prefY = ball.y;
          let dirX = -axisY;
          let dirY = axisX;
          let boost = 1.05;

          if (ports.length > 0) {
            // Rotate smoothly across machine's authentic spawn ports
            const port = ports[(this.crushedTotal + c) % ports.length];
            prefX = port.x;
            prefY = port.y;
            dirX = port.dirX;
            dirY = port.dirY;
            boost = port.speedBoost ?? 1.1;
          }

          const fanAngle = ((c - (countToSpawn - 1) * 0.5) * 0.42) + (this.rng() - 0.5) * 0.25;
          const baseA = Math.atan2(dirY, dirX) + fanAngle;
          const spot = this.findSafeSpot(
            prefX + Math.cos(baseA) * (ball.r * 0.7),
            prefY + Math.sin(baseA) * (ball.r * 0.7),
            this.config.ballRadius,
            68
          );
          const spd = this.config.ballSpeed * boost * (0.88 + this.rng() * 0.28);
          this.balls.push(
            this.createBall(
              spot.x,
              spot.y,
              Math.cos(baseA) * spd,
              Math.sin(baseA) * spd,
              0.30, // safe spawn grace so newly ejected balls don't immediately re-pop at port
              ball.generation + 1,
              zoneColor
            )
          );
        }
      }
    }

    // 7. Update ball motion trails
    if (this.config.ballTrails) {
      const maxLen = this.balls.length > 260 ? 4 : 7;
      for (const b of this.balls) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > maxLen) b.trail.shift();
      }
    } else if (this.balls.length > 0 && this.balls[0].trail.length > 0) {
      for (const b of this.balls) b.trail.length = 0;
    }

    // 8. Update shattered wall shards
    if (this.phase === 'bursting') {
      for (const sh of this.wallShards) {
        sh.vy += 420 * dt;
        sh.cx += sh.vx * dt;
        sh.cy += sh.vy * dt;
        sh.angle += sh.angVel * dt;
        sh.vx *= Math.pow(0.92, dt * 60 * 0.1);
        sh.glow = Math.max(0, sh.glow - dt * 1.1);
      }
    }

    // 9. Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'ring') {
        p.size += (p.maxLife > 0.35 ? 640 : 210) * dt;
      } else {
        p.vy += 380 * p.gravityMult * dt;
        const dPow = Math.pow(p.drag, dt * 60);
        p.vx *= dPow;
        p.vy *= dPow;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.angVel * dt;
        if (p.kind === 'smoke') p.size += 22 * dt;
      }
    }

    // 10. Update packing fill %, hydraulic pressure, wall cracks, and burst trigger!
    this.recomputeMetrics(frameWallLoad);
    this.updateBurstState(FIXED_DT);

    // 11. Screen shake decay
    if (this.shakeEnergy > 0.05) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeEnergy;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeEnergy;
      this.shakeEnergy *= 0.84;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeEnergy = 0;
    }
  }

  private recomputeMetrics(frameWallLoad: number) {
    const ballArea = Math.PI * this.config.ballRadius * this.config.ballRadius;
    const availArea = Math.max(
      this.arena.area * 0.42,
      this.arena.area - this.machineFrame.occupiedArea * 0.82
    );
    // Max realistic 2D packing inside arena with moving machinery is ~0.78
    const rawFill = ((this.balls.length * ballArea) / (availArea * 0.78)) * 100;
    this.fillPercent = this.phase === 'bursting' ? 0 : Math.min(125, rawFill);

    const normalizedLoad = (frameWallLoad / Math.max(12, this.arena.vertices.length * 0.35)) * 100;
    this.smoothWallLoad = this.smoothWallLoad * 0.88 + normalizedLoad * 0.12;

    if (this.phase === 'bursting') {
      this.wallStress = Math.max(0, this.wallStress - 4.5);
      this.pressureBar = Math.max(0, this.pressureBar * 0.85);
      return;
    }

    let triggerProgress = 0;
    if (this.config.burstMode === 'auto-pressure') {
      triggerProgress = (this.fillPercent / this.config.autoBurstFillPercent) * 100;
    } else if (this.config.burstMode === 'ball-count') {
      triggerProgress = (this.balls.length / this.config.burstBallCount) * 100;
    } else if (this.config.burstMode === 'timer') {
      triggerProgress = (this.elapsedSec / this.config.burstTimerSeconds) * 100;
    } else {
      triggerProgress = Math.min(82, this.fillPercent * 0.85);
    }

    const combinedStress = Math.max(
      triggerProgress * 0.92,
      this.fillPercent * 0.72 + Math.min(45, this.smoothWallLoad * 0.45)
    );
    this.wallStress = this.phase === 'critical' ? 100 : Math.min(100, Math.max(0, combinedStress));

    const ramBoost = this.machineFrame.isClosing ? 65 + this.machineFrame.slamIntensity * 120 : 15;
    const targetBar = this.wallStress * 8.2 + ramBoost + Math.min(90, this.pinchedNow * 24);
    this.pressureBar = this.pressureBar * 0.8 + Math.min(990, targetBar) * 0.2;
  }

  private updateBurstState(dt: number) {
    if (this.phase === 'bursting' || this.config.burstMode === 'endless') return;

    // Progressive cracks as platform approaches capacity!
    if (this.wallStress >= 68) {
      const targetCracks = Math.floor(((this.wallStress - 64) / 36) * 14);
      if (targetCracks > this.wallCracks.length) {
        this.spawnWallCracks(targetCracks);
      }
      for (const c of this.wallCracks) {
        c.severity = Math.min(1, c.severity + dt * (this.phase === 'critical' ? 1.8 : 0.45));
        c.sparkCooldown -= dt;
        if (c.sparkCooldown <= 0 && (this.wallStress > 82 || this.phase === 'critical')) {
          c.sparkCooldown = this.phase === 'critical' ? 0.08 + Math.random() * 0.09 : 0.28 + Math.random() * 0.25;
          const v = this.arena.vertices[c.segIndex % this.arena.vertices.length];
          const n = this.arena.normals[c.segIndex % this.arena.normals.length];
          const a = Math.atan2(-n.y, -n.x) + (Math.random() - 0.5) * 1.0;
          this.pushParticle({
            x: v.x,
            y: v.y,
            vx: Math.cos(a) * (110 + Math.random() * 190),
            vy: Math.sin(a) * (110 + Math.random() * 190),
            size: 1.8 + Math.random() * 2.1,
            color: Math.random() > 0.4 ? '#fbbf24' : '#ef4444',
            alpha: 1,
            life: 0,
            maxLife: 0.2 + Math.random() * 0.18,
            kind: 'spark',
            angle: a,
            angVel: 0,
            gravityMult: 0.6,
            drag: 0.94,
          });
        }
      }

      if (this.wallStress >= 80 && this.creakCooldown <= 0) {
        this.creakCooldown = this.phase === 'critical' ? 0.28 : 0.95;
        this.audioHooks.onPressureCreak((this.wallStress - 75) / 25);
      }
    }

    // Check trigger condition
    let shouldCrit = false;
    if (this.config.burstMode === 'auto-pressure') {
      shouldCrit =
        this.fillPercent >= this.config.autoBurstFillPercent ||
        this.balls.length >= this.config.maxBallsCap ||
        (this.fillPercent >= this.config.autoBurstFillPercent - 10 && this.smoothWallLoad > 95);
    } else if (this.config.burstMode === 'ball-count') {
      shouldCrit = this.balls.length >= this.config.burstBallCount;
    } else if (this.config.burstMode === 'timer') {
      shouldCrit = this.elapsedSec >= this.config.burstTimerSeconds;
    }

    if (shouldCrit && this.phase === 'running') {
      this.phase = 'critical';
      this.criticalTimer = 0.72; // dramatic rattling crack buildup!
      this.spawnWallCracks(16);
      this.audioHooks.onPressureCreak(1.0);
    }

    if (this.phase === 'critical') {
      this.criticalTimer -= dt;
      this.shakeEnergy = Math.max(this.shakeEnergy, (4.5 + (0.72 - this.criticalTimer) * 8) * this.config.screenShake);
      if (this.criticalTimer <= 0) {
        this.executeArenaBurst();
      }
    }
  }

  public getTelemetry(fps: number): SimTelemetry {
    return {
      seed: this.currentSeed,
      ballCount: this.balls.length,
      crushedTotal: this.crushedTotal,
      fillPercent: Math.round(this.fillPercent),
      pressureBar: Math.round(this.pressureBar),
      wallStress: Math.round(this.wallStress),
      currentSpeedMult: Number(this.currentSpeedMult.toFixed(2)),
      elapsedSec: Number(this.elapsedSec.toFixed(1)),
      fps: Math.round(fps),
      phase: this.phase,
      pinchedNow: this.pinchedNow,
      lastSmashForce: this.lastSmashForce,
      machineStateLabel:
        this.phase === 'bursting'
          ? 'PLATFORM PATLADI!'
          : this.phase === 'critical'
          ? 'AŞIRI BASINÇ!'
          : this.machineFrame.stateLabel,
    };
  }
}
