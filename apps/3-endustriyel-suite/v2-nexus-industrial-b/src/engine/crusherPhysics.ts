import {
  ColorPaletteId,
  CrusherConfig,
  SimulationTelemetry,
} from '../types/simulation';
import { audioEngine } from './audioEngine';
import {
  ArenaBoundary,
  SpatialGrid,
  buildArenaBoundary,
  closestPointOnSegment,
  createSeededRng,
  isPointInPolygon,
} from './geometry';
import { MachineCollider, MachineFrameOutput, evaluateMachineFrame } from './machineDefinitions';

export interface SimBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  hue: number;
  crushCooldown: number;
  pinchStrain: number; // 0..1: only builds during genuine 2-sided opposing pinch!
  squashX: number; // unit vector of pinch axis
  squashY: number;
  squashAmount: number; // visual 0..0.45
  chainPressure: number; // propagated mechanical compression from neighbors
  teamIndex?: number; // for Color Takeover
  rushTimer?: number;
  trail: { x: number; y: number }[];
}

export interface CrushParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'spark' | 'confetti' | 'shrapnel';
  angle: number;
  spin: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface WallShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  color: string;
  life: number;
}

export interface StressCrack {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mx: number;
  my: number;
  severity: number; // 0..1
}

export interface PinchVisualDebug {
  x: number;
  y: number;
  n1x: number;
  n1y: number;
  n2x: number;
  n2y: number;
  strain: number;
}

export interface DoublerGem {
  id: number;
  x: number;
  y: number;
  r: number;
  angle: number;
  hue: number;
  pulse: number;
  life: number;
}

export interface TakeoverGrid {
  cols: number;
  rows: number;
  tileSize: number;
  originX: number;
  originY: number;
  cells: Int8Array; // team index 0..3
  teamCounts: number[];
}

interface RigidContact {
  nx: number;
  ny: number;
  pen: number;
  closingVel: number;
  bodyGroup: number;
  isActive: boolean;
  source: 'machine' | 'wall' | 'ball';
}

const PALETTES: Record<ColorPaletteId, string[]> = {
  amber_forge: ['#f59e0b', '#fbbf24', '#fb923c', '#ea580c', '#fcd34d'],
  cyan_plasma: ['#06b6d4', '#38bdf8', '#818cf8', '#22d3ee', '#0ea5e9'],
  candy_pop: ['#f43f5e', '#ec4899', '#a855f7', '#3b82f6', '#10b981'],
  ember_heat: ['#ef4444', '#f97316', '#f59e0b', '#dc2626', '#fb7185'],
  emerald_volt: ['#10b981', '#34d399', '#84cc16', '#06b6d4', '#22c55e'],
  rainbow_prism: ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#06b6d4', '#6366f1', '#ec4899'],
  royal_gold: ['#fbbf24', '#f59e0b', '#e2e8f0', '#94a3b8', '#fde68a'],
};

const TEAM_COLORS = [
  { name: 'Crimson', hex: '#ef4444' },
  { name: 'Cobalt', hex: '#3b82f6' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Emerald', hex: '#10b981' },
];

export const VIRTUAL_W = 540;
export const VIRTUAL_H = 960;

export class CrusherSimulation {
  public config: CrusherConfig;
  public rng: () => number;
  public arena: ArenaBoundary;
  public balls: SimBall[] = [];
  public particles: CrushParticle[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public wallShards: WallShard[] = [];
  public stressCracks: StressCrack[] = [];
  public pinchDebugs: PinchVisualDebug[] = [];
  public gems: DoublerGem[] = [];
  public takeoverGrid: TakeoverGrid | null = null;

  public machineFrame: MachineFrameOutput;
  public telemetry: SimulationTelemetry;

  public cx = VIRTUAL_W * 0.5;
  public cy = VIRTUAL_H * 0.53;
  public baseArenaRadius = 216;
  public currentArenaRadius = 216;

  public screenShake = 0;
  public frameRecoilX = 0;
  public frameRecoilY = 0;
  public simTime = 0;
  private machinePhaseTime = 0;
  private nextBallId = 1;
  private nextGemId = 1;
  private gemTimer = 0;
  private lastSlamFired = false;
  private lastCrushTime = 0;
  private grid: SpatialGrid;
  private contactBuffers: RigidContact[][] = [];
  private wallForceAccum = 0;

  constructor(config: CrusherConfig) {
    this.config = { ...config };
    this.rng = createSeededRng(config.seed);
    this.currentArenaRadius = this.baseArenaRadius * config.arenaScale;
    this.arena = buildArenaBoundary(config.arenaShape, this.cx, this.cy, this.currentArenaRadius);
    this.grid = new SpatialGrid(0, 0, VIRTUAL_W, VIRTUAL_H, 32, 4000);
    this.machineFrame = evaluateMachineFrame(
      config.machineId,
      this.cx,
      this.cy,
      this.currentArenaRadius,
      0,
      config
    );
    this.telemetry = this.createInitialTelemetry();
    this.reset(config);
  }

  private createInitialTelemetry(): SimulationTelemetry {
    return {
      elapsedTime: 0,
      ballCount: 0,
      crushCount: 0,
      rejectedSingleBounces: 0,
      activePinches: 0,
      packingRatio: 0,
      wallPressureMPa: 0,
      platformIntegrity: 100,
      platformExploded: false,
      explosionTime: null,
      explosionBallCount: null,
      currentSpeedMultiplier: 1,
      fps: 60,
      firstCrushTime: null,
      ballsAt5s: null,
      maxSilenceGap: 0,
      currentSilenceGap: 0,
      winnerTeam: null,
    };
  }

  public isTakeoverMode(): boolean {
    return this.config.machineId === 'bb_color_takeover';
  }

  public isDoublerMode(): boolean {
    return this.config.machineId === 'bb_ring_doubler';
  }

  public isGrowingMode(): boolean {
    return this.config.machineId === 'bb_growing_ball';
  }

  public updateConfigLive(next: CrusherConfig) {
    const shapeChanged = next.arenaShape !== this.config.arenaShape || next.arenaScale !== this.config.arenaScale;
    const machineChanged = next.machineId !== this.config.machineId;
    this.config = { ...next };

    if (machineChanged) {
      this.reset(next);
      return;
    }

    if (shapeChanged && !this.telemetry.platformExploded) {
      this.currentArenaRadius = this.baseArenaRadius * next.arenaScale;
      this.arena = buildArenaBoundary(next.arenaShape, this.cx, this.cy, this.currentArenaRadius);
    }

    // Live-update ball radii cleanly for regular crushers
    if (!this.isGrowingMode()) {
      for (const b of this.balls) {
        b.r = next.ballRadius;
      }
    }
  }

  public reset(newConfig?: CrusherConfig) {
    if (newConfig) this.config = { ...newConfig };
    this.rng = createSeededRng(this.config.seed);
    this.currentArenaRadius = this.baseArenaRadius * this.config.arenaScale;
    const effectiveShape =
      this.isTakeoverMode() ? 'square' : this.isGrowingMode() || this.isDoublerMode() ? 'ring' : this.config.arenaShape;
    this.arena = buildArenaBoundary(effectiveShape, this.cx, this.cy, this.currentArenaRadius);

    this.balls = [];
    this.particles = [];
    this.shockwaves = [];
    this.wallShards = [];
    this.stressCracks = [];
    this.pinchDebugs = [];
    this.gems = [];
    this.takeoverGrid = null;

    this.simTime = 0;
    this.machinePhaseTime = 0;
    this.nextBallId = 1;
    this.nextGemId = 1;
    this.gemTimer = 0;
    this.lastCrushTime = 0;
    this.screenShake = 0;
    this.frameRecoilX = 0;
    this.frameRecoilY = 0;
    this.telemetry = this.createInitialTelemetry();

    if (this.isTakeoverMode()) {
      this.initColorTakeover();
    } else if (this.isGrowingMode()) {
      const startR = Math.max(12, this.config.ballRadius * 1.4);
      this.spawnBall(this.cx + (this.rng() - 0.5) * 40, this.cy - 40, startR, 0);
    } else {
      const count = Math.max(1, Math.min(40, this.config.startingBalls));
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + this.rng() * 0.5;
        const dist = count === 1 ? 35 : 25 + this.rng() * (this.currentArenaRadius * 0.42);
        let bx = this.cx + Math.cos(ang) * dist;
        let by = this.cy - 30 + Math.sin(ang) * dist * 0.6;
        if (this.config.machineId === 'sw_v_twin_engine') {
          const side = i % 2 === 0 ? -1 : 1;
          bx = this.cx + side * this.currentArenaRadius * 0.44;
          by = this.cy - this.currentArenaRadius * 0.12;
        } else if (this.config.machineId === 'sw_stamp_mill') {
          bx = this.cx + (this.rng() - 0.5) * 60;
          by = this.cy + this.currentArenaRadius * 0.28;
        }
        this.spawnBall(bx, by, this.config.ballRadius, 0.15);
      }
      if (this.isDoublerMode()) {
        this.spawnGemPair();
      }
    }

    this.machineFrame = evaluateMachineFrame(
      this.config.machineId,
      this.cx,
      this.cy,
      this.currentArenaRadius,
      0,
      this.config
    );
    this.telemetry.ballCount = this.balls.length;
  }

  private initColorTakeover() {
    const r = this.currentArenaRadius * 0.92;
    const size = r * 2;
    const ts = Math.max(8, Math.min(24, this.config.takeoverTileSize));
    const cols = Math.floor(size / ts);
    const rows = cols;
    const originX = this.cx - (cols * ts) / 2;
    const originY = this.cy - (rows * ts) / 2;
    const cells = new Int8Array(cols * rows);
    const teams = this.config.takeoverTeams;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let team = 0;
        if (teams === 2) {
          team = col < cols / 2 ? 0 : 1;
        } else {
          team = (row < rows / 2 ? 0 : 2) + (col < cols / 2 ? 0 : 1);
        }
        cells[row * cols + col] = team;
      }
    }
    this.takeoverGrid = {
      cols,
      rows,
      tileSize: ts,
      originX,
      originY,
      cells,
      teamCounts: new Array(teams).fill(0),
    };

    const perTeam = Math.max(1, Math.min(12, this.config.startingBalls));
    for (let t = 0; t < teams; t++) {
      const qx = teams === 2 ? (t === 0 ? -0.48 : 0.48) : t % 2 === 0 ? -0.48 : 0.48;
      const qy = teams === 2 ? 0 : t < 2 ? -0.48 : 0.48;
      for (let k = 0; k < perTeam; k++) {
        const bx = this.cx + qx * r + (this.rng() - 0.5) * 35;
        const by = this.cy + qy * r + (this.rng() - 0.5) * 35;
        const speed = 220 * this.config.ballSpeed;
        const ang = this.rng() * Math.PI * 2;
        const color = TEAM_COLORS[t].hex;
        this.balls.push({
          id: this.nextBallId++,
          x: bx,
          y: by,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          r: this.config.ballRadius,
          color,
          hue: t * 90,
          crushCooldown: 0,
          pinchStrain: 0,
          squashX: 1,
          squashY: 0,
          squashAmount: 0,
          chainPressure: 0,
          teamIndex: t,
          rushTimer: 0,
          trail: [],
        });
      }
    }
    this.recountTakeoverTiles();
  }

  private recountTakeoverTiles() {
    if (!this.takeoverGrid) return;
    const counts = new Array(this.config.takeoverTeams).fill(0);
    const { cells } = this.takeoverGrid;
    for (let i = 0; i < cells.length; i++) {
      const t = cells[i];
      if (t >= 0 && t < counts.length) counts[t]++;
    }
    this.takeoverGrid.teamCounts = counts;
    const total = cells.length || 1;
    const teamBalls = new Array(counts.length).fill(0);
    for (const b of this.balls) {
      if (b.teamIndex !== undefined && b.teamIndex < teamBalls.length) teamBalls[b.teamIndex]++;
    }
    this.telemetry.teamShares = counts.map((c, idx) => ({
      color: TEAM_COLORS[idx].hex,
      name: TEAM_COLORS[idx].name,
      pct: Math.round((c / total) * 1000) / 10,
      balls: teamBalls[idx],
    }));
  }

  private pickBallColor(offset = 0): { color: string; hue: number } {
    const pal = PALETTES[this.config.palette] || PALETTES.amber_forge;
    const idx = Math.floor((this.nextBallId + offset) % pal.length);
    return { color: pal[idx], hue: (this.nextBallId * 27) % 360 };
  }

  private spawnBall(
    x: number,
    y: number,
    r: number,
    cooldown: number,
    vxOverride?: number,
    vyOverride?: number
  ): SimBall {
    const ang = this.rng() * Math.PI * 2;
    const speed = (180 + this.rng() * 140) * this.config.ballSpeed;
    const { color, hue } = this.pickBallColor();
    const ball: SimBall = {
      id: this.nextBallId++,
      x,
      y,
      vx: vxOverride !== undefined ? vxOverride : Math.cos(ang) * speed,
      vy: vyOverride !== undefined ? vyOverride : Math.sin(ang) * speed,
      r,
      color,
      hue,
      crushCooldown: cooldown,
      pinchStrain: 0,
      squashX: 1,
      squashY: 0,
      squashAmount: 0,
      chainPressure: 0,
      trail: [],
    };
    this.balls.push(ball);
    return ball;
  }

  private spawnGemPair() {
    if (this.gems.length >= 16) return;
    const rLimit = this.currentArenaRadius * 0.64;
    for (let k = 0; k < 2; k++) {
      const ang = this.rng() * Math.PI * 2;
      const dist = 20 + this.rng() * rLimit;
      const yBias = this.config.gravity > 0.35 ? this.currentArenaRadius * 0.2 : 0;
      this.gems.push({
        id: this.nextGemId++,
        x: this.cx + Math.cos(ang) * dist,
        y: this.cy + yBias + Math.sin(ang) * dist * 0.72,
        r: 18,
        angle: this.rng() * Math.PI,
        hue: (this.nextGemId * 55) % 360,
        pulse: 0,
        life: 2.1,
      });
    }
  }

  public step(dtFrame: number) {
    const dt = Math.min(0.033, Math.max(0.001, dtFrame));
    this.simTime += dt;
    this.telemetry.elapsedTime = this.simTime;

    // Decay screen shake & frame recoil
    this.screenShake *= Math.pow(0.02, dt);
    this.frameRecoilX *= Math.pow(0.005, dt);
    this.frameRecoilY *= Math.pow(0.005, dt);

    // Track 5s check for Splitworks
    if (this.simTime >= 5 && this.telemetry.ballsAt5s === null) {
      this.telemetry.ballsAt5s = this.balls.length;
    }

    if (!this.telemetry.platformExploded) {
      this.telemetry.currentSilenceGap = this.simTime - this.lastCrushTime;
      if (this.telemetry.currentSilenceGap > this.telemetry.maxSilenceGap) {
        this.telemetry.maxSilenceGap = this.telemetry.currentSilenceGap;
      }
    }

    // Update particles, shockwaves, wall shards
    this.updateVisualFX(dt);

    // Special mode dispatch
    if (this.isTakeoverMode()) {
      this.stepTakeover(dt);
      return;
    }
    if (this.isDoublerMode()) {
      this.stepDoubler(dt);
      return;
    }
    if (this.isGrowingMode()) {
      this.stepGrowingBall(dt);
      return;
    }

    // Main Industrial Crusher Physics (8 substeps = 480 Hz!)
    const substeps = this.balls.length > 1500 ? 5 : 8;
    const subDt = dt / substeps;
    this.pinchDebugs = [];
    this.wallForceAccum = 0;

    for (let s = 0; s < substeps; s++) {
      this.stepCrusherSubstep(subDt, s === substeps - 1);
    }

    // Update trails if enabled
    if (this.config.showTrails) {
      for (const b of this.balls) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 10) b.trail.shift();
      }
    }

    // Evaluate Packing Density, Wall Pressure & Platform Explosion!
    this.evaluatePlatformIntegrity(dt);
    this.telemetry.ballCount = this.balls.length;
  }

  private stepCrusherSubstep(subDt: number, collectDebug: boolean) {
    // Speed-up multiplier up to 4x based on smashes
    const speedMult = Math.min(4.0, 1 + this.telemetry.crushCount * this.config.speedUpPerSmash);
    this.telemetry.currentSpeedMultiplier = speedMult;

    if (!this.telemetry.platformExploded) {
      this.machinePhaseTime += subDt * speedMult;
      this.machineFrame = evaluateMachineFrame(
        this.config.machineId,
        this.cx,
        this.cy,
        this.currentArenaRadius,
        this.machinePhaseTime,
        this.config
      );

      // Machine slam sound + frame recoil
      if (this.machineFrame.slamEvent) {
        if (!this.lastSlamFired) {
          this.lastSlamFired = true;
          this.frameRecoilY = 3.5 * this.machineFrame.slamIntensity;
          this.screenShake = Math.max(this.screenShake, 2.5 * this.machineFrame.slamIntensity);
          if (this.config.machineSound) {
            audioEngine.playMachineClank(this.machineFrame.slamIntensity);
          }
          // Pressure wave for Swing Crush!
          if (
            this.machineFrame.pressureWaveDir &&
            this.machineFrame.pressureWaveDir.strength > 0 &&
            this.balls.length >= this.config.pressureStartsAt
          ) {
            const pw = this.machineFrame.pressureWaveDir;
            this.shockwaves.push({
              x: pw.originX,
              y: pw.originY,
              r: 12,
              maxR: this.currentArenaRadius * 1.4,
              life: 0,
              maxLife: 0.42,
              color: '#38bdf8',
              lineWidth: 4,
            });
            for (const b of this.balls) {
              b.vx += pw.x * 260 * pw.strength;
              b.vy += pw.y * 220 * pw.strength;
            }
          }
        }
      } else {
        this.lastSlamFired = false;
      }
    }

    const n = this.balls.length;
    while (this.contactBuffers.length < n) this.contactBuffers.push([]);

    const grav = this.config.gravity * 580;
    const minSpeed = 120 * this.config.ballSpeed;
    const maxSpeed = 760 * Math.max(1, this.config.ballSpeed);

    // 1. Integrate velocities & forces
    for (let i = 0; i < n; i++) {
      const b = this.balls[i];
      this.contactBuffers[i].length = 0;
      if (b.crushCooldown > 0) b.crushCooldown -= subDt;
      b.chainPressure *= 0.85;
      b.squashAmount *= 0.82;

      b.vy += grav * subDt;

      // Gear magnetic attractor (BimBall Gear Crusher)
      if (!this.telemetry.platformExploded && this.machineFrame.gearAttractor) {
        for (const gp of this.machineFrame.gearAttractor.points) {
          const dx = gp.x - b.x;
          const dy = gp.y - b.y;
          const d2 = dx * dx + dy * dy + 600;
          const d = Math.sqrt(d2);
          const pull = (gp.strength * 240) / d2;
          b.vx += (dx / d) * pull * subDt * 60;
          b.vy += (dy / d) * pull * subDt * 60;
        }
      }

      // Gentle speed floor when gravity is low or very few balls remain so simulation stays active
      if (!this.telemetry.platformExploded && (this.config.gravity < 0.2 || n < 24)) {
        const sp = Math.hypot(b.vx, b.vy);
        const targetMin = this.config.gravity < 0.2 ? minSpeed : minSpeed * 0.65;
        if (sp < targetMin && sp > 1) {
          const boost = 1 + 1.8 * subDt;
          b.vx *= boost;
          b.vy *= boost;
        }
      }

      // Cap velocity
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > maxSpeed) {
        const sc = maxSpeed / sp;
        b.vx *= sc;
        b.vy *= sc;
      }

      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
    }

    // 2. Ball-to-Ball Spatial Hash Collisions (transfers compression chains!)
    const cellSize = Math.max(18, this.config.ballRadius * 2.4);
    this.grid.clear(n, cellSize);
    for (let i = 0; i < n; i++) {
      this.grid.insert(i, this.balls[i].x, this.balls[i].y);
    }

    for (let i = 0; i < n; i++) {
      const a = this.balls[i];
      this.grid.queryNeighbors(a.x, a.y, (j) => {
        if (j <= i) return;
        const b = this.balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minDist * minDist || d2 < 1e-8) return;

        const d = Math.sqrt(d2);
        const pen = minDist - d;
        const nx = dx / d;
        const ny = dy / d;

        // Separate smoothly
        const corr = pen * 0.5;
        a.x -= nx * corr;
        a.y -= ny * corr;
        b.x += nx * corr;
        b.y += ny * corr;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;

        if (vn < 0) {
          const rest = n > 700 ? 0.45 : 0.78;
          const imp = -(1 + rest) * vn * 0.5;
          a.vx -= imp * nx;
          a.vy -= imp * ny;
          b.vx += imp * nx;
          b.vy += imp * ny;
        }

        // Record opposing contact for jammed chain-compression!
        const closing = Math.max(0, -vn);
        const activeChainA = b.chainPressure > 0.3;
        const activeChainB = a.chainPressure > 0.3;
        this.contactBuffers[i].push({
          nx: -nx,
          ny: -ny,
          pen,
          closingVel: closing,
          bodyGroup: -1000 - j,
          isActive: activeChainA,
          source: 'ball',
        });
        this.contactBuffers[j].push({
          nx,
          ny,
          pen,
          closingVel: closing,
          bodyGroup: -1000 - i,
          isActive: activeChainB,
          source: 'ball',
        });
      });
    }

    // 3. Machine Collider Collisions (with exact surface velocity!)
    if (!this.telemetry.platformExploded) {
      for (let i = 0; i < n; i++) {
        const b = this.balls[i];
        for (const col of this.machineFrame.colliders) {
          this.resolveColliderContact(i, b, col);
        }
      }
    }

    // 4. Arena Wall Containment Collisions (or screen floor if platform exploded!)
    if (!this.telemetry.platformExploded) {
      for (let i = 0; i < n; i++) {
        this.resolveArenaWallContact(i, this.balls[i]);
      }
    } else {
      // Exploded: balls fly freely and bounce across the full viewport floor & side edges!
      for (let i = 0; i < n; i++) {
        const b = this.balls[i];
        if (b.x - b.r < 0) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * 0.72;
        } else if (b.x + b.r > VIRTUAL_W) {
          b.x = VIRTUAL_W - b.r;
          b.vx = -Math.abs(b.vx) * 0.72;
        }
        if (b.y - b.r < 0) {
          b.y = b.r;
          b.vy = Math.abs(b.vy) * 0.72;
        } else if (b.y + b.r > VIRTUAL_H - 12) {
          b.y = VIRTUAL_H - 12 - b.r;
          b.vy = -Math.abs(b.vy) * 0.65;
          b.vx *= 0.96;
        }
      }
    }

    // 5. Evaluate STRICT Two-Sided Mechanical Pinch Crushing Rule!
    if (!this.telemetry.platformExploded) {
      this.evaluatePinchCrushes(subDt, collectDebug);
    }
  }

  private resolveColliderContact(ballIdx: number, b: SimBall, col: MachineCollider) {
    const cp = closestPointOnSegment(b.x, b.y, col.ax, col.ay, col.bx, col.by);
    const dx = b.x - cp.x;
    const dy = b.y - cp.y;
    const minDist = b.r + col.radius;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minDist * minDist) return;

    const d = Math.sqrt(Math.max(1e-8, d2));
    const nx = d > 1e-4 ? dx / d : 0;
    const ny = d > 1e-4 ? dy / d : -1;
    const pen = minDist - d;

    // Push ball outside rigid collider
    b.x += nx * pen;
    b.y += ny * pen;

    // Exact surface velocity at contact point cp.t
    const svx = col.vax + (col.vbx - col.vax) * cp.t;
    const svy = col.vay + (col.vby - col.vay) * cp.t;

    const rvx = b.vx - svx;
    const rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;

    if (vn < 0) {
      // Heavy industrial steel jaws absorb bounce energy so caught balls stay in the pinch zone instead of pinging out
      const rest = col.isActive ? 0.38 : 0.48;
      const imp = -(1 + rest) * vn;
      b.vx += imp * nx;
      b.vy += imp * ny;

      // Track single bounce rejections if high speed against active ram without second surface
      if (col.isActive && -vn > 110 && this.contactBuffers[ballIdx].length === 0) {
        this.telemetry.rejectedSingleBounces++;
      }
    }

    if (col.isActive) {
      b.chainPressure = Math.max(b.chainPressure, 0.85);
    }

    this.contactBuffers[ballIdx].push({
      nx,
      ny,
      pen,
      closingVel: Math.max(0, -vn),
      bodyGroup: col.bodyGroup,
      isActive: col.isActive,
      source: 'machine',
    });
  }

  private resolveArenaWallContact(ballIdx: number, b: SimBall) {
    if (this.arena.isCircle) {
      const dx = b.x - this.cx;
      const dy = b.y - this.cy;
      const dist = Math.hypot(dx, dy);
      const maxR = this.currentArenaRadius - b.r;
      if (dist > maxR && dist > 1e-6) {
        const pen = dist - maxR;
        const nx = -dx / dist; // inward normal!
        const ny = -dy / dist;
        b.x = this.cx - nx * maxR;
        b.y = this.cy - ny * maxR;

        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          const rest = this.balls.length > 650 ? 0.58 : 0.91;
          b.vx -= (1 + rest) * vn * nx;
          b.vy -= (1 + rest) * vn * ny;
          this.wallForceAccum += -vn + pen * 40;
        } else {
          this.wallForceAccum += pen * 40;
        }

        this.contactBuffers[ballIdx].push({
          nx,
          ny,
          pen,
          closingVel: Math.max(0, -vn),
          bodyGroup: -1,
          isActive: false,
          source: 'wall',
        });
      }
      return;
    }

    // Polygon boundary containment (check all edges + fallback inside-polygon recovery)
    const verts = this.arena.vertices;
    let minEdgeDist = Infinity;
    let bestNx = 0;
    let bestNy = 0;

    for (let e = 0; e < verts.length; e++) {
      const p1 = verts[e];
      const p2 = verts[(e + 1) % verts.length];
      const ex = p2.x - p1.x;
      const ey = p2.y - p1.y;
      const eLen = Math.hypot(ex, ey) || 1;
      // Inward normal for CW/CCW polygon relative to center
      let inx = -ey / eLen;
      let iny = ex / eLen;
      // Verify direction points inward near edge midpoint
      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5;
      if (inx * (this.cx - mx) + iny * (this.cy - my) < 0 && this.arena.shape !== 'star' && this.arena.shape !== 'cross' && this.arena.shape !== 'heart') {
        inx = -inx;
        iny = -iny;
      }

      const cp = closestPointOnSegment(b.x, b.y, p1.x, p1.y, p2.x, p2.y);
      const dx = b.x - cp.x;
      const dy = b.y - cp.y;
      const d = Math.hypot(dx, dy);

      if (d < b.r) {
        const pen = b.r - d;
        const nx = d > 1e-4 ? dx / d : inx;
        const ny = d > 1e-4 ? dy / d : iny;
        b.x += nx * pen;
        b.y += ny * pen;

        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          const rest = this.balls.length > 650 ? 0.58 : 0.91;
          b.vx -= (1 + rest) * vn * nx;
          b.vy -= (1 + rest) * vn * ny;
          this.wallForceAccum += -vn + pen * 30;
        }
        this.contactBuffers[ballIdx].push({
          nx,
          ny,
          pen,
          closingVel: Math.max(0, -vn),
          bodyGroup: -1,
          isActive: false,
          source: 'wall',
        });
      }

      if (d < minEdgeDist) {
        minEdgeDist = d;
        bestNx = inx;
        bestNy = iny;
      }
    }

    // Safety guard if a ball ever escaped outside concave polygon
    if (!isPointInPolygon(b.x, b.y, verts)) {
      const toCx = this.cx - b.x;
      const toCy = this.cy - b.y;
      const d = Math.hypot(toCx, toCy) || 1;
      b.x += (toCx / d) * (minEdgeDist + b.r * 1.1);
      b.y += (toCy / d) * (minEdgeDist + b.r * 1.1);
      b.vx = (toCx / d) * Math.hypot(b.vx, b.vy) * 0.7 + bestNx * 40;
      b.vy = (toCy / d) * Math.hypot(b.vx, b.vy) * 0.7 + bestNy * 40;
    }
  }

  private evaluatePinchCrushes(subDt: number, collectDebug: boolean) {
    const strictness = this.config.pinchStrictness; // 0.5..1.0
    const opposingDotLimit = -0.52 - strictness * 0.16; // -0.60 to -0.68!
    const crushQueue: {
      idx: number;
      ax: number;
      ay: number;
    }[] = [];

    let activePinches = 0;

    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      const contacts = this.contactBuffers[i];

      if (contacts.length < 2 || b.crushCooldown > 0) {
        b.pinchStrain = Math.max(0, b.pinchStrain - subDt * 10);
        continue;
      }

      let bestScore = 0;
      let bestA: RigidContact | null = null;
      let bestB: RigidContact | null = null;

      for (let p = 0; p < contacts.length; p++) {
        const cA = contacts[p];
        for (let q = p + 1; q < contacts.length; q++) {
          const cB = contacts[q];

          // Must be different rigid bodies/surfaces!
          if (cA.bodyGroup === cB.bodyGroup) continue;
          // HARD RULE: a ball never pops from a single wall, a single ram, or two balls bouncing.
          // One side of the pinch MUST be a real machine jaw. The other side may be a wall,
          // another jaw, or a neighbor that is itself under machine pressure.
          const machineSide = cA.source === 'machine' || cB.source === 'machine';
          if (!machineSide) continue;
          if (!cA.isActive && !cB.isActive) continue;

          const dot = cA.nx * cB.nx + cA.ny * cB.ny;
          if (dot > opposingDotLimit) continue; // NOT opposing! Just corner grazing / sliding!

          const totalPen = cA.pen + cB.pen;
          const totalClosing = cA.closingVel + cB.closingVel;

          // Require REAL physical compression overlap or strong active closing squeeze!
          const minPenRequired = b.r * (0.045 + strictness * 0.08);
          if (totalPen < minPenRequired && totalClosing < 35) continue;

          const oppFactor = (-dot - Math.abs(opposingDotLimit)) / (1 - Math.abs(opposingDotLimit));
          const score =
            (totalPen / Math.max(2, b.r)) * 1.4 +
            (totalClosing / 220) * 0.65 +
            oppFactor * 0.4;

          if (score > bestScore) {
            bestScore = score;
            bestA = cA;
            bestB = cB;
          }
        }
      }

      if (bestA && bestB && bestScore > 0.16) {
        activePinches++;
        // Compute pinch axis
        const px = bestA.nx - bestB.nx;
        const py = bestA.ny - bestB.ny;
        const pl = Math.hypot(px, py) || 1;
        b.squashX = px / pl;
        b.squashY = py / pl;

        // Propagate mechanical pressure to neighbors!
        b.chainPressure = Math.min(1, b.chainPressure + 0.5);

        // Accumulate strain! Rapid genuine smash pops within 1-3 substeps; mild squeeze visibly deforms first
        const strainGain = bestScore * (22 + strictness * 8) * subDt * 60;
        b.pinchStrain = Math.min(1.2, b.pinchStrain + strainGain);
        b.squashAmount = Math.min(0.45, b.pinchStrain * 0.42);

        if (collectDebug) {
          this.pinchDebugs.push({
            x: b.x,
            y: b.y,
            n1x: bestA.nx,
            n1y: bestA.ny,
            n2x: bestB.nx,
            n2y: bestB.ny,
            strain: b.pinchStrain,
          });
        }

        if (b.pinchStrain >= 1.0) {
          crushQueue.push({ idx: i, ax: b.squashX, ay: b.squashY });
        }
      } else {
        // Released cleanly without getting crushed!
        b.pinchStrain = Math.max(0, b.pinchStrain - subDt * 12);
      }
    }

    this.telemetry.activePinches = activePinches;

    // Process verified crushes! (Iterate backward if removing, or replace-in-place + append copies)
    if (crushQueue.length === 0) return;

    const maxSafePool = Math.min(3200, Math.round(this.config.maxPlatformCapacity * 1.35));
    for (const item of crushQueue) {
      if (this.balls.length >= maxSafePool) break;
      const orig = this.balls[item.idx];
      if (!orig) continue;

      this.telemetry.crushCount++;
      this.lastCrushTime = this.simTime;
      if (this.telemetry.firstCrushTime === null) {
        this.telemetry.firstCrushTime = this.simTime;
      }

      // Compute perpendicular escape vector + inward arena bias so new balls shoot out of the pocket safely!
      const perpX = -item.ay;
      const perpY = item.ax;
      const toCenterX = this.cx - orig.x;
      const toCenterY = this.cy - orig.y;
      const sign = perpX * toCenterX + perpY * toCenterY >= 0 ? 1 : -1;
      const escX = perpX * sign;
      const escY = perpY * sign;

      const copies = Math.max(2, Math.min(5, this.config.copiesPerCrush));
      const baseSpeed = (210 + this.rng() * 90) * this.config.ballSpeed;

      // Repurpose original ball as copy 0 (so zero splice overhead!)
      orig.x += escX * orig.r * 1.1;
      orig.y += escY * orig.r * 1.1;
      orig.vx = escX * baseSpeed + (this.rng() - 0.5) * 90;
      orig.vy = escY * baseSpeed + (this.rng() - 0.5) * 90;
      orig.crushCooldown = this.config.crushCooldown;
      orig.pinchStrain = 0;
      orig.squashAmount = 0;

      // Spawn remaining (copies - 1) daughters fanning out along escape pocket
      for (let c = 1; c < copies; c++) {
        if (this.balls.length >= maxSafePool) break;
        const fanSign = c % 2 === 1 ? 1 : -1;
        const spreadAngle = (Math.ceil(c / 2) * 0.35 + (this.rng() - 0.5) * 0.25) * fanSign;
        const ca = Math.cos(spreadAngle);
        const sa = Math.sin(spreadAngle);
        const dirX = escX * ca - escY * sa;
        const dirY = escX * sa + escY * ca;

        this.spawnBall(
          orig.x + dirX * orig.r * 0.9,
          orig.y + dirY * orig.r * 0.9,
          this.config.ballRadius,
          this.config.crushCooldown,
          dirX * baseSpeed,
          dirY * baseSpeed
        );
      }

      this.spawnCrushFX(orig.x, orig.y, orig.color);
      audioEngine.playCrushPop(this.config.popSound, this.telemetry.currentSpeedMultiplier);
    }
  }

  private spawnCrushFX(x: number, y: number, color: string) {
    const fx = this.config.crushEffect;
    if (this.particles.length < 450) {
      const count = fx === 'confetti' ? 9 : fx === 'shrapnel' ? 7 : 6;
      for (let k = 0; k < count; k++) {
        const ang = this.rng() * Math.PI * 2;
        const spd = 90 + this.rng() * 220;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: fx === 'confetti' ? 3.5 : 2.2 + this.rng() * 2.2,
          life: 0,
          maxLife: 0.28 + this.rng() * 0.22,
          color: fx === 'sparks' ? '#fbbf24' : color,
          kind: fx === 'confetti' ? 'confetti' : fx === 'shrapnel' ? 'shrapnel' : 'spark',
          angle: ang,
          spin: (this.rng() - 0.5) * 14,
        });
      }
    }
    if ((fx === 'shockwave' || fx === 'plasma_ring') && this.shockwaves.length < 25) {
      this.shockwaves.push({
        x,
        y,
        r: 6,
        maxR: 48,
        life: 0,
        maxLife: 0.28,
        color: fx === 'plasma_ring' ? '#38bdf8' : color,
        lineWidth: 2.5,
      });
    }
  }

  private evaluatePlatformIntegrity(dt: number) {
    if (this.telemetry.platformExploded) return;

    // 1. Exact geometric packing density inside arena
    let totalBallArea = 0;
    for (const b of this.balls) {
      totalBallArea += Math.PI * b.r * b.r;
    }
    // 2D random dense circle packing saturates around ~0.78-0.82 of open area
    const openArea = Math.max(1000, this.arena.area * 0.84);
    const packingRatio = totalBallArea / (openArea * 0.78);
    this.telemetry.packingRatio = packingRatio;

    // 2. Smooth wall pressure MPa
    const rawPressure = Math.min(450, (this.wallForceAccum / Math.max(0.001, dt)) * 0.0028 + packingRatio * 180);
    this.telemetry.wallPressureMPa = this.telemetry.wallPressureMPa * 0.85 + rawPressure * 0.15;

    // 3. Structural yield condition: platform ONLY breaks when balls genuinely pack/cannot fit!
    const hitCapWhilePacked =
      this.balls.length >= this.config.maxPlatformCapacity && packingRatio >= 0.42;
    const geometricallyFull = packingRatio >= 0.82;

    if (geometricallyFull || hitCapWhilePacked || packingRatio >= 0.68) {
      const overloadRate =
        geometricallyFull || hitCapWhilePacked
          ? 62 + Math.max(0, packingRatio - 0.78) * 160
          : (packingRatio - 0.68) * 90;

      this.telemetry.platformIntegrity = Math.max(0, this.telemetry.platformIntegrity - overloadRate * dt);

      // Spawn progressive glowing fracture cracks on containment ring!
      const desiredCracks = Math.floor((100 - this.telemetry.platformIntegrity) / 7);
      while (this.stressCracks.length < desiredCracks) {
        this.addStressCrack();
      }
      for (const c of this.stressCracks) {
        c.severity = Math.min(1, (100 - this.telemetry.platformIntegrity) / 85);
      }

      if (this.telemetry.platformIntegrity <= 0) {
        this.triggerPlatformExplosion();
      }
    } else {
      // Below packing threshold, steel containment holds at 100% (or slowly relaxes minor elastic strain)
      this.telemetry.platformIntegrity = Math.min(100, this.telemetry.platformIntegrity + 12 * dt);
    }
  }

  private addStressCrack() {
    const verts = this.arena.vertices;
    const idx = Math.floor(this.rng() * verts.length);
    const p1 = verts[idx];
    const p2 = verts[(idx + 1) % verts.length];
    const x1 = (p1.x + p2.x) * 0.5;
    const y1 = (p1.y + p2.y) * 0.5;
    const nx = (x1 - this.cx) / (this.currentArenaRadius || 1);
    const ny = (y1 - this.cy) / (this.currentArenaRadius || 1);
    const len = 18 + this.rng() * 22;
    this.stressCracks.push({
      x1: x1 - nx * 8,
      y1: y1 - ny * 8,
      mx: x1 + (this.rng() - 0.5) * 14,
      my: y1 + (this.rng() - 0.5) * 14,
      x2: x1 + nx * len,
      y2: y1 + ny * len,
      severity: 0.3,
    });
  }

  public triggerPlatformExplosion() {
    if (this.telemetry.platformExploded) return;
    this.telemetry.platformExploded = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.telemetry.platformIntegrity = 0;
    this.telemetry.explosionTime = this.simTime;
    this.telemetry.explosionBallCount = this.balls.length;
    this.screenShake = 18;

    audioEngine.playPlatformExplosion();

    // Shatter arena wall perimeter into flying steel shards!
    const verts = this.arena.vertices;
    const step = Math.max(1, Math.floor(verts.length / 22));
    for (let i = 0; i < verts.length; i += step) {
      const p1 = verts[i];
      const p2 = verts[(i + step) % verts.length];
      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5;
      const dx = mx - this.cx;
      const dy = my - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const blast = 260 + this.rng() * 260;

      this.wallShards.push({
        x: mx,
        y: my,
        vx: (dx / d) * blast,
        vy: (dy / d) * blast - 90,
        angle: 0,
        spin: (this.rng() - 0.5) * 12,
        ax: p1.x - mx,
        ay: p1.y - my,
        bx: p2.x - mx,
        by: p2.y - my,
        color: i % 2 === 0 ? '#64748b' : '#f59e0b',
        life: 0,
      });
    }

    // Massive shockwaves
    this.shockwaves.push({
      x: this.cx,
      y: this.cy,
      r: 20,
      maxR: 480,
      life: 0,
      maxLife: 0.65,
      color: '#f59e0b',
      lineWidth: 8,
    });
    this.shockwaves.push({
      x: this.cx,
      y: this.cy,
      r: 10,
      maxR: 380,
      life: 0,
      maxLife: 0.5,
      color: '#ef4444',
      lineWidth: 5,
    });

    // Shower of industrial sparks
    for (let k = 0; k < 120; k++) {
      const ang = this.rng() * Math.PI * 2;
      const spd = 160 + this.rng() * 480;
      this.particles.push({
        x: this.cx + Math.cos(ang) * this.currentArenaRadius * 0.9,
        y: this.cy + Math.sin(ang) * this.currentArenaRadius * 0.9,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        r: 2.5 + this.rng() * 3,
        life: 0,
        maxLife: 0.6 + this.rng() * 0.5,
        color: k % 3 === 0 ? '#ef4444' : '#fbbf24',
        kind: 'spark',
        angle: ang,
        spin: (this.rng() - 0.5) * 18,
      });
    }

    // Decompress & blast ALL packed balls violently outward!
    for (const b of this.balls) {
      const dx = b.x - this.cx;
      const dy = b.y - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const radialPower = 240 + (d / this.currentArenaRadius) * 340 + this.rng() * 140;
      b.vx += (dx / d) * radialPower;
      b.vy += (dy / d) * radialPower - 80;
    }
  }

  // ================= BIMBALL SPECIAL MODES =================

  private stepDoubler(dt: number) {
    const substeps = 5;
    const subDt = dt / substeps;
    this.gemTimer += dt;
    if (this.gemTimer >= Math.max(0.35, this.config.gemInterval)) {
      this.gemTimer = 0;
      if (!this.telemetry.platformExploded) this.spawnGemPair();
    }

    // Gems drift toward the nearest ball so doubling actually happens and the ring fills.
    for (let gi = this.gems.length - 1; gi >= 0; gi--) {
      const g = this.gems[gi];
      g.life -= dt;
      if (g.life <= 0) {
        this.gems.splice(gi, 1);
        continue;
      }
      g.angle += dt * 2.4;
      g.pulse += dt * 4;
      let nearest = this.balls[0];
      let best = Infinity;
      for (const b of this.balls) {
        const d2 = (b.x - g.x) ** 2 + (b.y - g.y) ** 2;
        if (d2 < best) {
          best = d2;
          nearest = b;
        }
      }
      if (nearest && best > 900) {
        const d = Math.sqrt(best);
        g.x += ((nearest.x - g.x) / d) * 70 * dt;
        g.y += ((nearest.y - g.y) / d) * 70 * dt;
      }
    }

    const grav = this.config.gravity * 520;
    const maxSafePool = Math.min(3000, Math.round(this.config.maxPlatformCapacity * 1.3));

    for (let s = 0; s < substeps; s++) {
      const n = this.balls.length;
      for (let i = 0; i < n; i++) {
        const b = this.balls[i];
        if (b.crushCooldown > 0) b.crushCooldown -= subDt;
        b.vy += grav * subDt;
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Ring containment
        if (!this.telemetry.platformExploded) {
          const dx = b.x - this.cx;
          const dy = b.y - this.cy;
          const d = Math.hypot(dx, dy);
          const maxR = this.currentArenaRadius - b.r;
          if (d > maxR && d > 1e-6) {
            const nx = -dx / d;
            const ny = -dy / d;
            b.x = this.cx - nx * maxR;
            b.y = this.cy - ny * maxR;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 1.88 * vn * nx;
              b.vy -= 1.88 * vn * ny;
              if (this.config.popSound === 'synth_note') {
                audioEngine.playBounceNote(b.id, 0.05);
              }
            }
          }
        } else {
          if (b.x - b.r < 0 || b.x + b.r > VIRTUAL_W) b.vx *= -0.8;
          if (b.y + b.r > VIRTUAL_H - 12) {
            b.y = VIRTUAL_H - 12 - b.r;
            b.vy = -Math.abs(b.vy) * 0.68;
          }
        }
      }

      // Spatial Grid ball-ball collisions
      const cellSize = Math.max(18, this.config.ballRadius * 2.4);
      this.grid.clear(n, cellSize);
      for (let i = 0; i < n; i++) this.grid.insert(i, this.balls[i].x, this.balls[i].y);
      for (let i = 0; i < n; i++) {
        const a = this.balls[i];
        this.grid.queryNeighbors(a.x, a.y, (j) => {
          if (j <= i) return;
          const b = this.balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minD = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD * minD || d2 < 1e-8) return;
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const pen = (minD - d) * 0.5;
          a.x -= nx * pen;
          a.y -= ny * pen;
          b.x += nx * pen;
          b.y += ny * pen;
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) {
            const imp = -0.85 * vn;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;
          }
        });
      }

      // Gem collision doubling. A gem stays and doubles every ball that passes through it.
      if (!this.telemetry.platformExploded) {
        for (let gIdx = this.gems.length - 1; gIdx >= 0; gIdx--) {
          const gem = this.gems[gIdx];
          for (let i = 0; i < this.balls.length; i++) {
            const b = this.balls[i];
            if (b.crushCooldown > 0) continue;
            const d2 = (b.x - gem.x) ** 2 + (b.y - gem.y) ** 2;
            if (d2 < (b.r + gem.r) ** 2) {
              this.telemetry.crushCount++;
              this.lastCrushTime = this.simTime;
              b.crushCooldown = 0.16;
              if (this.balls.length < maxSafePool) {
                const copies = Math.max(2, this.config.copiesPerCrush);
                for (let c = 1; c < copies; c++) {
                  const ang = this.rng() * Math.PI * 2;
                  const spd = 220 * this.config.ballSpeed;
                  this.spawnBall(b.x, b.y, this.config.ballRadius, 0.16, Math.cos(ang) * spd, Math.sin(ang) * spd);
                }
              }
              this.spawnCrushFX(gem.x, gem.y, b.color);
              audioEngine.playCrushPop(this.config.popSound);
              if (this.balls.length >= maxSafePool) break;
            }
          }
        }
      }
    }

    if (this.config.showTrails) {
      for (const b of this.balls) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 10) b.trail.shift();
      }
    }

    this.evaluatePlatformIntegrity(dt);
    this.telemetry.ballCount = this.balls.length;
  }

  private stepGrowingBall(dt: number) {
    const b = this.balls[0];
    if (!b) return;
    const substeps = 6;
    const subDt = dt / substeps;
    const grav = this.config.gravity * 640;

    for (let s = 0; s < substeps; s++) {
      b.vy += grav * subDt;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      if (!this.telemetry.platformExploded) {
        const dx = b.x - this.cx;
        const dy = b.y - this.cy;
        const d = Math.hypot(dx, dy);
        const maxR = this.currentArenaRadius - b.r;
        if (d > maxR && d > 1e-6) {
          const nx = -dx / d;
          const ny = -dy / d;
          b.x = this.cx - nx * maxR;
          b.y = this.cy - ny * maxR;

          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 2.015 * vn * nx;
            b.vy -= 2.015 * vn * ny;
            // Clamp speed
            const sp = Math.hypot(b.vx, b.vy);
            if (sp > 580 * this.config.ballSpeed) {
              const sc = (580 * this.config.ballSpeed) / sp;
              b.vx *= sc;
              b.vy *= sc;
            }
            this.telemetry.crushCount++;
            this.lastCrushTime = this.simTime;
            b.hue = (b.hue + 14) % 360;
            b.color = `hsl(${b.hue}, 88%, 58%)`;

            if (this.config.growingMode === 'ball_grows') {
              b.r = Math.min(this.currentArenaRadius, b.r + this.config.growPerBounce);
            } else {
              this.currentArenaRadius = Math.max(b.r + 2, this.currentArenaRadius - this.config.growPerBounce * 1.4);
              this.arena = buildArenaBoundary('ring', this.cx, this.cy, this.currentArenaRadius);
            }

            audioEngine.playBounceNote(this.telemetry.crushCount, 0.14);
            this.spawnCrushFX(this.cx - nx * this.currentArenaRadius, this.cy - ny * this.currentArenaRadius, b.color);

            const fillRatio = (b.r * b.r) / (this.currentArenaRadius * this.currentArenaRadius);
            this.telemetry.packingRatio = fillRatio;
            this.telemetry.platformIntegrity = Math.max(0, (1 - fillRatio) * 100);
            if (fillRatio >= 0.94) {
              this.triggerPlatformExplosion();
            }
          }
        }
      } else {
        if (b.x - b.r < 0 || b.x + b.r > VIRTUAL_W) b.vx *= -0.82;
        if (b.y + b.r > VIRTUAL_H - 12) {
          b.y = VIRTUAL_H - 12 - b.r;
          b.vy = -Math.abs(b.vy) * 0.72;
        }
      }
    }

    if (this.config.showTrails) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 26) b.trail.shift();
    }
    this.telemetry.ballCount = this.balls.length;
  }

  private stepTakeover(dt: number) {
    if (!this.takeoverGrid) return;
    const grid = this.takeoverGrid;
    const { cols, rows, tileSize, originX, originY, cells } = grid;
    const substeps = 4;
    const subDt = dt / substeps;
    const canFight = this.simTime >= this.config.takeoverGraceTime;
    const halfBox = (cols * tileSize) / 2;

    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < this.balls.length; i++) {
        const b = this.balls[i];
        if (b.rushTimer && b.rushTimer > 0) b.rushTimer -= subDt;

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Square arena wall bounce
        if (b.x - b.r < this.cx - halfBox) {
          b.x = this.cx - halfBox + b.r;
          b.vx = Math.abs(b.vx);
        } else if (b.x + b.r > this.cx + halfBox) {
          b.x = this.cx + halfBox - b.r;
          b.vx = -Math.abs(b.vx);
        }
        if (b.y - b.r < this.cy - halfBox) {
          b.y = this.cy - halfBox + b.r;
          b.vy = Math.abs(b.vy);
        } else if (b.y + b.r > this.cy + halfBox) {
          b.y = this.cy + halfBox - b.r;
          b.vy = -Math.abs(b.vy);
        }

        // Paint tile under ball
        const col = Math.max(0, Math.min(cols - 1, Math.floor((b.x - originX) / tileSize)));
        const row = Math.max(0, Math.min(rows - 1, Math.floor((b.y - originY) / tileSize)));
        const cellIdx = row * cols + col;
        const owner = cells[cellIdx];
        const myTeam = b.teamIndex ?? 0;

        if (owner !== myTeam) {
          cells[cellIdx] = myTeam;
          this.telemetry.crushCount++;

          // Rush breakthrough or bounce off enemy territory!
          const isRushing = (b.rushTimer ?? 0) > 0;
          if (!isRushing) {
            if (canFight && this.rng() < this.config.takeoverRushChance) {
              b.rushTimer = 0.55;
            } else {
              // Bounce cleanly off tile border
              const tileCx = originX + (col + 0.5) * tileSize;
              const tileCy = originY + (row + 0.5) * tileSize;
              if (Math.abs(b.x - tileCx) > Math.abs(b.y - tileCy)) b.vx *= -1;
              else b.vy *= -1;
            }
          }
          audioEngine.playBounceNote(myTeam * 3 + (col % 5), 0.04);
        }
      }

      // Ball vs ball fights when canFight is true
      if (canFight && this.config.takeoverBumpRule !== 'nothing') {
        for (let i = 0; i < this.balls.length; i++) {
          for (let j = i + 1; j < this.balls.length; j++) {
            const a = this.balls[i];
            const b = this.balls[j];
            if (a.teamIndex === b.teamIndex) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minD = a.r + b.r;
            if (dx * dx + dy * dy < minD * minD) {
              const tA = a.teamIndex ?? 0;
              const tB = b.teamIndex ?? 0;
              let aWins = this.rng() < 0.5;
              if (this.config.takeoverBumpRule === 'more_land') {
                aWins = (grid.teamCounts[tA] || 0) >= (grid.teamCounts[tB] || 0);
              }
              if (aWins) {
                b.teamIndex = tA;
                b.color = TEAM_COLORS[tA].hex;
              } else {
                a.teamIndex = tB;
                a.color = TEAM_COLORS[tB].hex;
              }
              this.spawnCrushFX((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, aWins ? a.color : b.color);
              audioEngine.playCrushPop(this.config.popSound);
            }
          }
        }
      }
    }

    this.recountTakeoverTiles();
    this.telemetry.ballCount = this.balls.length;

    // Check takeover winner
    const shares = this.telemetry.teamShares || [];
    const alive = shares.filter((s) => s.pct > 0);
    if (alive.length === 1 && !this.telemetry.winnerTeam) {
      this.telemetry.winnerTeam = alive[0].name;
      this.triggerPlatformExplosion();
    } else if (this.simTime >= this.config.takeoverTimeLimit && !this.telemetry.winnerTeam) {
      const sorted = [...shares].sort((x, y) => y.pct - x.pct);
      this.telemetry.winnerTeam = sorted[0]?.name || 'Tie';
      this.triggerPlatformExplosion();
    }
  }

  private updateVisualFX(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      sw.r = (sw.life / sw.maxLife) * sw.maxR;
    }

    for (let i = this.wallShards.length - 1; i >= 0; i--) {
      const ws = this.wallShards[i];
      ws.life += dt;
      ws.vy += 420 * dt;
      ws.x += ws.vx * dt;
      ws.y += ws.vy * dt;
      ws.angle += ws.spin * dt;
      if (ws.y > VIRTUAL_H + 120) this.wallShards.splice(i, 1);
    }
  }
}
