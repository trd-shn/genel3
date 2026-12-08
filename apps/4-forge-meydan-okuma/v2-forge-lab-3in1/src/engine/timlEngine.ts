import { buildPixelGrid32, PALETTES, TIML_LOOPS } from '../data/catalog';
import { soundEngine } from './soundEngine';
import { LiveTelemetry, TimlConfig, TimlLoopId } from '../types/studio';

interface DiscMarble {
  x: number; // -1..1
  y: number; // -1..1
  rNorm: number; // 0..1
  theta: number;
  phase: number; // 0..1 launch timing shift
  colorIdx: number;
  lastCycle: number;
  // Projection scratch
  sx: number;
  sy: number;
  sz: number;
  rsy: number; // mirror reflection y
  sr: number;
  z: number;
  vz: number;
  landFlash: number;
}

interface LandingRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface PixelNode {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  targetColor: string;
}

function computeLoopPhase(id: TimlLoopId, r: number, theta: number, x: number, y: number, petals: number): number {
  const p = Math.max(1, Math.round(petals));
  const twoPi = Math.PI * 2;
  switch (id) {
    case 'ember_bloom':
      return r * 0.72 + Math.cos(theta * p) * 0.22 * r + 0.12 * Math.sin(r * Math.PI * 2);
    case 'tide_cone':
      return r * 0.96;
    case 'pearl_dome':
      return (1 - Math.sqrt(Math.max(0, 1 - r * r))) * 0.85;
    case 'aurora_crown':
      return r * 0.55 + Math.sin(theta * p + r * 3.2) * 0.24;
    case 'sunset_twist':
      return (theta / twoPi) * p + r * r * 1.15;
    case 'prism_spiral':
      return (theta / twoPi) * p + r * 1.35;
    case 'supernova':
      return Math.pow(r, 0.55) * 1.1 + Math.cos(theta * p) * 0.09 * (1 - r * 0.4);
    case 'night_galaxy':
      return (theta / twoPi) * Math.max(2, p) + Math.log(r + 0.14) * 0.48;
    case 'neon_hive': {
      const hex = Math.cos(x * 8) + Math.cos((x * 0.5 + y * 0.866) * 8) + Math.cos((x * 0.5 - y * 0.866) * 8);
      return hex * 0.14 + r * 0.45;
    }
    // Vol. 2 Resonance (calm harmonic nodal plates)
    case 'scope':
      return (Math.sin(x * Math.PI * p) * Math.cos(y * Math.PI * Math.max(2, p - 1))) * 0.36 + 0.5;
    case 'chladni': {
      const n = Math.max(2, p);
      const m = n + 1;
      const val = Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y) - Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y);
      return Math.abs(val) * 0.42;
    }
    case 'balance':
      return (theta / twoPi) * 2 + Math.sin(r * Math.PI) * 0.32 * (y >= 0 ? 1 : -1);
    case 'star_anise':
      return r * 0.65 + Math.pow(Math.abs(Math.cos(theta * p * 0.5)), 2.2) * 0.34;
    case 'flower_of_life': {
      let s = 0;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * twoPi;
        const d = Math.hypot(x - Math.cos(a) * 0.46, y - Math.sin(a) * 0.46);
        s += Math.cos(d * 11);
      }
      return s * 0.065 + r * 0.3;
    }
    case 'compass':
      return Math.min(Math.abs(Math.cos(theta * 2)), Math.abs(Math.sin(theta * 2))) * 0.5 + r * 0.55;
    case 'drumhead':
      return Math.cos(r * Math.PI * (p + 1)) * 0.3 * Math.cos(theta * 2) + r * 0.38;
    case 'swell':
      return (x * 0.72 + y * 0.38) * 0.52 + 0.5;
    case 'moire': {
      const d1 = Math.hypot(x + 0.34, y);
      const d2 = Math.hypot(x - 0.34, y);
      return (Math.sin(d1 * 16) + Math.sin(d2 * 16)) * 0.14 + (d1 + d2) * 0.25;
    }
  }
}

function lerpColor(a: string, b: string, t: number): string {
  const parse = (s: string): [number, number, number] => {
    if (s.startsWith('#')) {
      const h = s.slice(1);
      return [
        parseInt(h.slice(0, 2), 16) || 0,
        parseInt(h.slice(2, 4), 16) || 0,
        parseInt(h.slice(4, 6), 16) || 0,
      ];
    }
    const m = s.match(/\d+/g);
    if (m && m.length >= 3) return [Number(m[0]), Number(m[1]), Number(m[2])];
    return [180, 180, 180];
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

export class TimlSimulation {
  private marbles: DiscMarble[] = [];
  private order: number[] = [];
  private ripples: LandingRipple[] = [];
  private time = 0;
  private lastCount = 0;
  private lastLoop: TimlLoopId | null = null;
  private lastPetals = 0;
  private activeNotes = 0;

  // Optional Industrial Overpressure Mode (extra marbles accumulate & platter shatters!)
  private pressurePct = 0;
  private shattered = false;
  private shardVel: { x: number; y: number; z: number; vx: number; vy: number; vz: number }[] = [];

  // Pixel Me (1 -> 1,024 binary split tree!)
  private pixelGrid: string[][] = [];
  private pixelKey = '';
  private pixelLevels: PixelNode[][] = []; // 10 levels: level s has 2^(s+1) flights
  private pixelTime = 0;
  private pixelLastStage = -1;
  public currentBounceStage = 0;

  constructor(config: TimlConfig) {
    this.rebuildDisc(config);
    this.rebuildPixelTree(config);
  }

  public reset(config: TimlConfig) {
    this.time = 0;
    this.pixelTime = 0;
    this.pixelLastStage = -1;
    this.currentBounceStage = 0;
    this.ripples = [];
    this.pressurePct = 0;
    this.shattered = false;
    this.shardVel = [];
    this.rebuildDisc(config);
    this.rebuildPixelTree(config);
  }

  private rebuildDisc(config: TimlConfig) {
    const N = Math.max(200, Math.min(2000, config.marbleCount));
    this.lastCount = N;
    this.lastLoop = config.loopId;
    this.lastPetals = config.petals;
    this.marbles = [];
    this.order = [];
    const golden = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < N; i++) {
      const r = Math.sqrt((i + 0.5) / N);
      const theta = i * golden;
      const x = Math.cos(theta) * r;
      const y = Math.sin(theta) * r;
      const rawPhase = computeLoopPhase(config.loopId, r, theta, x, y, config.petals);
      const phase = ((rawPhase % 1) + 1) % 1;
      this.marbles.push({
        x,
        y,
        rNorm: r,
        theta,
        phase,
        colorIdx: i,
        lastCycle: -1,
        sx: 0,
        sy: 0,
        sz: 0,
        rsy: 0,
        sr: 3,
        z: 0,
        vz: 0,
        landFlash: 0,
      });
      this.order.push(i);
    }
  }

  private rebuildPixelTree(config: TimlConfig) {
    const key = `${config.pixelPreset}::${config.pixelCustomText}::${config.pixelCustomGrid ? 'img' : 'none'}`;
    if (key === this.pixelKey && this.pixelLevels.length === 10) return;
    this.pixelKey = key;
    this.pixelGrid = buildPixelGrid32(config.pixelPreset, config.pixelCustomText, config.pixelCustomGrid);

    // Precompute recursive 2D binary split tree from 1 single rect (32x32) down to 1,024 individual pixels!
    // Level 0: 1 -> 2, Level 1: 2 -> 4, ..., Level 9: 512 -> 1,024!
    interface Rect {
      x: number;
      y: number;
      w: number;
      h: number;
      avgColor: string;
    }

    const avgRectColor = (rx: number, ry: number, rw: number, rh: number): string => {
      let sr = 0, sg = 0, sb = 0, cnt = 0;
      for (let yy = ry; yy < ry + rh; yy++) {
        for (let xx = rx; xx < rx + rw; xx++) {
          const s = this.pixelGrid[yy][xx];
          let r = 24, g = 30, b = 41;
          if (s.startsWith('#')) {
            r = parseInt(s.slice(1, 3), 16) || 24;
            g = parseInt(s.slice(3, 5), 16) || 30;
            b = parseInt(s.slice(5, 7), 16) || 41;
          } else {
            const m = s.match(/\d+/g);
            if (m) {
              r = Number(m[0]);
              g = Number(m[1]);
              b = Number(m[2]);
            }
          }
          sr += r;
          sg += g;
          sb += b;
          cnt++;
        }
      }
      if (!cnt) return '#fbbf24';
      // Keep early coarse bounce spheres bright & juicy so the viewer watches color emerge!
      const boost = rw > 8 ? 1.55 : rw > 4 ? 1.25 : 1.0;
      return `rgb(${Math.min(255, Math.round((sr / cnt) * boost))},${Math.min(255, Math.round((sg / cnt) * boost))},${Math.min(255, Math.round((sb / cnt) * boost))})`;
    };

    const toNorm = (rx: number, ry: number, rw: number, rh: number): [number, number] => [
      ((rx + rw * 0.5) / 32) * 2 - 1,
      ((ry + rh * 0.5) / 32) * 2 - 1,
    ];

    let rects: Rect[] = [{ x: 0, y: 0, w: 32, h: 32, avgColor: '#fbbf24' }];
    this.pixelLevels = [];

    for (let depth = 0; depth < 10; depth++) {
      const nextRects: Rect[] = [];
      const flights: PixelNode[] = [];
      const splitVert = depth % 2 === 0; // alternate X and Y splits cleanly (2^5 x 2^5 = 32x32!)

      for (const rc of rects) {
        const [px, py] = toNorm(rc.x, rc.y, rc.w, rc.h);
        const rA: Rect = splitVert
          ? { x: rc.x, y: rc.y, w: rc.w >> 1, h: rc.h, avgColor: '' }
          : { x: rc.x, y: rc.y, w: rc.w, h: rc.h >> 1, avgColor: '' };
        const rB: Rect = splitVert
          ? { x: rc.x + (rc.w >> 1), y: rc.y, w: rc.w >> 1, h: rc.h, avgColor: '' }
          : { x: rc.x, y: rc.y + (rc.h >> 1), w: rc.w, h: rc.h >> 1, avgColor: '' };
        rA.avgColor = depth === 9 ? this.pixelGrid[rA.y][rA.x] : avgRectColor(rA.x, rA.y, rA.w, rA.h);
        rB.avgColor = depth === 9 ? this.pixelGrid[rB.y][rB.x] : avgRectColor(rB.x, rB.y, rB.w, rB.h);

        const [ax, ay] = toNorm(rA.x, rA.y, rA.w, rA.h);
        const [bx, by] = toNorm(rB.x, rB.y, rB.w, rB.h);

        flights.push(
          { x0: px, y0: py, x1: ax, y1: ay, color: rc.avgColor, targetColor: rA.avgColor },
          { x0: px, y0: py, x1: bx, y1: by, color: rc.avgColor, targetColor: rB.avgColor }
        );
        nextRects.push(rA, rB);
      }

      this.pixelLevels.push(flights);
      rects = nextRects;
    }
  }

  public step(dt: number, config: TimlConfig) {
    if (config.subMode === 'engine') {
      if (
        config.marbleCount !== this.lastCount ||
        config.loopId !== this.lastLoop ||
        config.petals !== this.lastPetals
      ) {
        this.rebuildDisc(config);
      }

      const beatsPerSec = config.bpm / 60;
      // 1 full parabola flight = 4 beats (seamless 8-bar loop!)
      const cycleRate = beatsPerSec / 4;
      this.time += dt * cycleRate;

      const meta = TIML_LOOPS.find((l) => l.id === config.loopId);
      const calm = meta?.volume === 2;
      const cols = PALETTES[config.palette].colors;
      let notes = 0;

      if (config.overpressureMode) {
        if (!this.shattered) {
          this.pressurePct = Math.min(100, this.pressurePct + dt * 7.8);
          if (this.pressurePct >= 100) {
            this.shattered = true;
            (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
            soundEngine.playPlatformShatter();
            this.shardVel = this.marbles.map((m) => {
              const spd = 0.8 + Math.random() * 1.9;
              return {
                x: m.x,
                y: m.y,
                z: m.z,
                vx: m.x * spd + (Math.random() - 0.5) * 0.6,
                vy: m.y * spd + (Math.random() - 0.5) * 0.6,
                vz: 1.2 + Math.random() * 2.2,
              };
            });
          }
        } else {
          for (let i = 0; i < this.shardVel.length; i++) {
            const sv = this.shardVel[i];
            sv.vz -= 4.2 * dt;
            sv.x += sv.vx * dt;
            sv.y += sv.vy * dt;
            sv.z += sv.vz * dt;
            if (sv.z < 0) {
              sv.z = 0;
              sv.vz = -sv.vz * 0.45;
              sv.vx *= 0.92;
              sv.vy *= 0.92;
            }
          }
        }
      } else if (this.shattered || this.pressurePct > 0) {
        this.shattered = false;
        this.pressurePct = 0;
      }

      // True gravity parabola h(u) = 4 * H * u * (1 - u), exact solution to d2z/dt2 = -9.81 m/s^2!
      const H = 0.72 * config.gravityScale;
      for (let i = 0; i < this.marbles.length; i++) {
        const m = this.marbles[i];
        const tLocal = this.time - m.phase;
        const cycle = Math.floor(tLocal);
        const u = tLocal - cycle; // 0..1 inside current parabola flight
        m.z = Math.max(0, 4 * H * u * (1 - u));
        m.vz = 4 * H * (1 - 2 * u);
        m.landFlash = Math.max(0, m.landFlash - dt * 3.8);

        if (m.lastCycle !== -1 && cycle > m.lastCycle && !this.shattered) {
          m.landFlash = 1;
          if (i % 7 === 0 && this.ripples.length < 48) {
            const col = cols[Math.floor(m.rNorm * (cols.length - 1)) % cols.length];
            this.ripples.push({
              x: m.x,
              y: m.y,
              r: 0.015,
              maxR: 0.13,
              color: col,
              life: 0,
              maxLife: 0.45,
            });
          }
          if (config.soundEnabled && notes < 2 && Math.random() < 0.08) {
            soundEngine.playMarbleNote(m.rNorm, calm ? 0.09 : 0.13, calm);
            notes++;
          }
        }
        m.lastCycle = cycle;
      }
      this.activeNotes = notes;

      // Update ripples
      let k = this.ripples.length;
      while (k-- > 0) {
        const rp = this.ripples[k];
        rp.life += dt;
        if (rp.life >= rp.maxLife) {
          this.ripples[k] = this.ripples[this.ripples.length - 1];
          this.ripples.pop();
        } else {
          rp.r = rp.maxR * (rp.life / rp.maxLife);
        }
      }
    } else {
      // PIXEL ME (16-second seamless 1 -> 1,024 doubling loop!)
      this.rebuildPixelTree(config);
      const totalDur = 14.5;
      this.pixelTime = (this.pixelTime + dt * config.pixelLoopSpeed) % totalDur;

      // First 1.0s: initial single marble drops; Next 9.0s: 10 bounces (0.9s each); Last 4.5s: 32x32 portrait glow!
      const bounceDur = 0.85;
      const stage = this.pixelTime < 0.9 ? 0 : Math.min(10, Math.floor((this.pixelTime - 0.9) / bounceDur) + 1);
      this.currentBounceStage = stage;
      if (stage !== this.pixelLastStage) {
        if (config.soundEnabled && stage >= 1 && stage <= 10) {
          soundEngine.playMarbleNote(1 - stage / 10, 0.16, false);
        }
        this.pixelLastStage = stage;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number, config: TimlConfig) {
    if (config.subMode === 'pixel') {
      this.renderPixelMe(ctx, w, h, config);
    } else {
      this.renderEngineLite(ctx, w, h, config);
    }
  }

  private renderEngineLite(ctx: CanvasRenderingContext2D, w: number, h: number, config: TimlConfig) {
    const isPortrait = h > w * 1.2;
    const minDim = Math.min(w, h);
    const cols = PALETTES[config.palette].colors;

    // Deep dark cinema stage gradient
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.52, Math.max(w, h) * 0.72);
    bg.addColorStop(0, config.mirrorStage ? '#121826' : '#11141c');
    bg.addColorStop(0.55, '#07090d');
    bg.addColorStop(1, '#020305');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 3D perspective camera transform
    const yaw = config.cameraYaw + this.time * 0.22;
    const tilt = config.cameraTilt; // 0.35..1.1 rad
    const cyaw = Math.cos(yaw);
    const syaw = Math.sin(yaw);
    const ctilt = Math.cos(tilt);
    const stilt = Math.sin(tilt);
    const camDist = 3.25;
    const focal = minDim * (isPortrait ? 1.18 : 1.04);
    const ox = w * 0.5;
    const oy = h * (isPortrait ? 0.58 : 0.57);

    const project = (x: number, y: number, z: number): [number, number, number] => {
      const rx = x * cyaw - y * syaw;
      const ry = x * syaw + y * cyaw;
      const py = ry * stilt - z * ctilt;
      const pz = ry * ctilt + z * stilt + camDist;
      const s = focal / Math.max(0.5, pz);
      return [ox + rx * s, oy + py * s, pz];
    };

    // Draw circular stage platter (either polished Resonance mirror disc OR bolted industrial steel turntable!)
    ctx.save();
    const drawDiscRing = (radius: number, z: number, fill?: string | CanvasGradient, stroke?: string, lw = 1) => {
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const [px, py] = project(Math.cos(a) * radius, Math.sin(a) * radius, z);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    };

    // Thick metallic bevel rim beneath stage
    const rimGrad = ctx.createLinearGradient(ox - minDim * 0.4, oy, ox + minDim * 0.4, oy);
    rimGrad.addColorStop(0, '#1e2430');
    rimGrad.addColorStop(0.5, config.industrialStage ? '#64748b' : '#334155');
    rimGrad.addColorStop(1, '#0f131a');
    if (!this.shattered) {
      drawDiscRing(1.11, -0.055, rimGrad, '#090b0f', 2);
      const topGrad = ctx.createRadialGradient(ox, oy - 15, 10, ox, oy, minDim * 0.46);
      if (config.mirrorStage) {
        topGrad.addColorStop(0, '#1a2234');
        topGrad.addColorStop(0.75, '#0d121d');
        topGrad.addColorStop(1, '#070a10');
      } else {
        topGrad.addColorStop(0, '#141922');
        topGrad.addColorStop(0.8, '#0b0e14');
        topGrad.addColorStop(1, '#06080b');
      }
      drawDiscRing(1.06, 0, topGrad, config.industrialStage ? '#f59e0b88' : 'rgba(255,255,255,0.12)', config.industrialStage ? 2.2 : 1.2);

      // Tuned acoustic scale concentric rings
      for (let rr = 0.25; rr <= 0.99; rr += 0.25) {
        drawDiscRing(rr, 0, undefined, 'rgba(255,255,255,0.055)', 1);
      }

      // Industrial flange hex bolts around turntable outer rim
      if (config.industrialStage) {
        for (let b = 0; b < 24; b++) {
          const a = (b / 24) * Math.PI * 2;
          const [bx, by, bz] = project(Math.cos(a) * 1.085, Math.sin(a) * 1.085, -0.005);
          const br = Math.max(1.8, (0.022 * focal) / bz);
          ctx.fillStyle = this.pressurePct > 70 ? '#ef4444' : '#94a3b8';
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle landing ripples on stage
    for (const rp of this.ripples) {
      const a = 1 - rp.life / rp.maxLife;
      const [rx, ry, rz] = project(rp.x, rp.y, 0);
      const rad = (rp.r * focal) / rz;
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = a * 0.35;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(rx, ry, rad, rad * stilt, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Project every marble + optional mirror reflection
    const N = this.marbles.length;
    const baseMarbleWorldR = N > 1200 ? 0.017 : N > 700 ? 0.021 : 0.026;
    for (let i = 0; i < N; i++) {
      const m = this.marbles[i];
      const mx = this.shattered && this.shardVel[i] ? this.shardVel[i].x : m.x;
      const my = this.shattered && this.shardVel[i] ? this.shardVel[i].y : m.y;
      const mz = this.shattered && this.shardVel[i] ? this.shardVel[i].z : m.z;
      const [sx, sy, sz] = project(mx, my, mz);
      m.sx = sx;
      m.sy = sy;
      m.sz = sz;
      m.sr = Math.max(1.3, (baseMarbleWorldR * focal) / sz);
      if (config.mirrorStage && !this.shattered) {
        const [, rsy] = project(mx, my, -mz * 0.85);
        m.rsy = rsy;
      }
    }

    // Sort back-to-front by camera depth
    this.order.sort((a, b) => this.marbles[b].sz - this.marbles[a].sz);

    // Draw polished mirror-stage reflections first (Vol. 2 Resonance look!)
    if (config.mirrorStage && !this.shattered) {
      ctx.save();
      for (let k = 0; k < N; k++) {
        const m = this.marbles[this.order[k]];
        const fade = Math.max(0, 0.24 - m.z * 0.22);
        if (fade <= 0.01) continue;
        const cPos = (m.rNorm * 0.65 + (m.z / 0.8) * 0.35) * (cols.length - 1);
        const col = cols[Math.max(0, Math.min(cols.length - 1, Math.floor(cPos)))];
        ctx.globalAlpha = fade;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(m.sx, m.rsy, m.sr * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw true marbles with Blender-like specular glint & motion trail
    for (let k = 0; k < N; k++) {
      const m = this.marbles[this.order[k]];
      const cPos = ((m.rNorm * 0.55 + m.phase * 0.25 + m.z * 0.45) % 1) * (cols.length - 1);
      const col = cols[Math.max(0, Math.min(cols.length - 1, Math.floor(cPos)))];
      const r = m.sr;

      // Subtle motion blur streak during fast vertical ascent/fall
      const speedBlur = Math.abs(m.vz) * r * 0.32;
      if (speedBlur > 1.2 && !this.shattered) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = r * 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.sx, m.sy);
        ctx.lineTo(m.sx, m.sy + Math.sign(m.vz) * speedBlur);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Main sphere
      ctx.fillStyle = m.landFlash > 0.3 ? '#ffffff' : col;
      ctx.beginPath();
      ctx.arc(m.sx, m.sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Specular highlight dot
      if (r >= 2.2) {
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath();
        ctx.arc(m.sx - r * 0.28, m.sy - r * 0.32, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Minimalist typography overlay matching thisismyai.com studio vibe
    if (config.showOverlay) {
      const meta = TIML_LOOPS.find((l) => l.id === config.loopId);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
      ctx.font = `700 ${isPortrait ? 20 : 18}px "Space Grotesk", sans-serif`;
      ctx.fillText(meta?.name || 'TIML Loop', w * 0.5, isPortrait ? h * 0.08 : 30);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.font = `500 11px "JetBrains Mono", monospace`;
      ctx.fillText(
        `${N.toLocaleString('tr-TR')} BİLYE · 9.81 m/s² · ${config.bpm} BPM · ${meta?.packName || ''}`,
        w * 0.5,
        (isPortrait ? h * 0.08 : 30) + 24
      );
      if (config.watermark.trim()) {
        ctx.fillStyle = 'rgba(226,232,240,0.4)';
        ctx.fillText(config.watermark.trim(), w * 0.5, h - 18);
      }
      ctx.restore();
    }
  }

  private renderPixelMe(ctx: CanvasRenderingContext2D, w: number, h: number, config: TimlConfig) {
    const isPortrait = h > w * 1.2;
    const minDim = Math.min(w, h);

    // Dark velvet stage background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#131824');
    bg.addColorStop(1, '#04060a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const bounceDur = 0.85;
    const dropEnd = 0.9;
    const splitEnd = dropEnd + bounceDur * 10; // 9.4s

    // Transition smoothly from tilted 3D perspective during bouncing to crisp top-down frame during portrait reveal!
    let tilt = 0.62;
    if (this.pixelTime > splitEnd) {
      const revealT = Math.min(1, (this.pixelTime - splitEnd) / 1.4);
      const ease = revealT * revealT * (3 - 2 * revealT);
      tilt = 0.62 + (Math.PI * 0.5 - 0.62) * ease;
    }

    const ox = w * 0.5;
    const oy = h * (isPortrait ? 0.54 : 0.53);
    const boardHalf = minDim * (isPortrait ? 0.41 : 0.36);
    const stilt = Math.sin(tilt);
    const ctilt = Math.cos(tilt);

    // Draw bolted dark CNC steel 32x32 marble tray
    ctx.save();
    const trayPad = 1.07;
    const bx = boardHalf * trayPad;
    const by = boardHalf * trayPad * stilt;
    ctx.fillStyle = '#0c1018';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(ox - bx, oy - by, bx * 2, by * 2, 10);
    ctx.fill();
    ctx.stroke();

    // Subtle 32x32 milled socket grid dimples
    ctx.strokeStyle = 'rgba(255,255,255,0.032)';
    ctx.lineWidth = 0.75;
    for (let i = -15; i <= 15; i += 2) {
      const gx = (i / 16) * boardHalf;
      const gy = (i / 16) * boardHalf * stilt;
      ctx.beginPath();
      ctx.moveTo(ox + gx, oy - boardHalf * stilt);
      ctx.lineTo(ox + gx, oy + boardHalf * stilt);
      ctx.moveTo(ox - boardHalf, oy + gy);
      ctx.lineTo(ox + boardHalf, oy + gy);
      ctx.stroke();
    }
    ctx.restore();

    const drawMarble2D = (nx: number, ny: number, z: number, radius: number, color: string, shadow = true) => {
      const sx = ox + nx * boardHalf;
      const syGround = oy + ny * boardHalf * stilt;
      const sy = syGround - z * boardHalf * Math.max(0.28, ctilt + 0.12);

      if (shadow && z > 0.02) {
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.42 - z * 0.3)})`;
        ctx.beginPath();
        ctx.ellipse(sx, syGround, radius * 0.9, radius * 0.5 * stilt, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
      if (radius >= 2.2) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(sx - radius * 0.28, sy - radius * 0.3, radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    let activeCount = 1;
    let bounceNum = 0;

    if (this.pixelTime < dropEnd) {
      // Initial single marble dropping under gravity from high above!
      const u = this.pixelTime / dropEnd;
      const z = (1 - u * u) * 1.15;
      activeCount = 1;
      bounceNum = 0;
      drawMarble2D(0, 0, z, Math.max(12, boardHalf * 0.14), '#fbbf24');
    } else if (this.pixelTime < splitEnd) {
      const elapsed = this.pixelTime - dropEnd;
      const depth = Math.min(9, Math.floor(elapsed / bounceDur));
      const u = (elapsed - depth * bounceDur) / bounceDur; // 0..1 parabola
      const H = 0.85 * Math.pow(0.84, depth);
      const z = 4 * H * u * (1 - u);
      const flights = this.pixelLevels[depth];
      activeCount = flights.length;
      bounceNum = depth + 1;
      const cellR = (boardHalf / 32) * 0.94;
      const mr = cellR * Math.pow(1.26, 9 - depth);

      for (let i = 0; i < flights.length; i++) {
        const fl = flights[i];
        const nx = fl.x0 + (fl.x1 - fl.x0) * u;
        const ny = fl.y0 + (fl.y1 - fl.y0) * u;
        const col = u > 0.55 ? fl.targetColor : lerpColor(fl.color, fl.targetColor, u * 1.8);
        drawMarble2D(nx, ny, z, mr, col, depth < 7);
      }
    } else {
      // Completed 32x32 portrait of 1,024 marbles with gentle specular shimmer wave!
      activeCount = 1024;
      bounceNum = 10;
      const revealT = this.pixelTime - splitEnd;
      const mr = (boardHalf / 32) * 0.96;
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const nx = ((x + 0.5) / 32) * 2 - 1;
          const ny = ((y + 0.5) / 32) * 2 - 1;
          const wave = Math.sin((x + y) * 0.25 - revealT * 5.2);
          const hop = revealT < 0.8 ? Math.max(0, wave) * 0.045 * (1 - revealT / 0.8) : 0;
          const col = this.pixelGrid[y][x];
          drawMarble2D(nx, ny, hop, mr, col, false);
        }
      }
    }

    if (config.showOverlay) {
      ctx.save();
      ctx.textAlign = 'center';
      const topY = isPortrait ? h * 0.075 : 28;
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${isPortrait ? 21 : 17}px "Space Grotesk", sans-serif`;
      ctx.fillText('1 → 1.024 Bilye · Pixel Me', w * 0.5, topY);

      ctx.fillStyle = activeCount === 1024 ? '#34d399' : '#fbbf24';
      ctx.font = `700 ${isPortrait ? 30 : 22}px "JetBrains Mono", monospace`;
      ctx.fillText(`${activeCount.toLocaleString('tr-TR')} BİLYE`, w * 0.5, topY + 34);

      ctx.fillStyle = 'rgba(148,163,184,0.8)';
      ctx.font = `500 11px "JetBrains Mono", monospace`;
      ctx.fillText(
        `SEKME ${bounceNum} / 10  ·  2^${bounceNum} = ${Math.pow(2, bounceNum).toLocaleString('tr-TR')}`,
        w * 0.5,
        topY + 56
      );
      if (config.watermark.trim()) {
        ctx.fillStyle = 'rgba(226,232,240,0.4)';
        ctx.fillText(config.watermark.trim(), w * 0.5, h - 18);
      }
      ctx.restore();
    }
  }

  public getTelemetry(fps: number, isRunning: boolean, config: TimlConfig): LiveTelemetry {
    const isPixel = config.subMode === 'pixel';
    const ballCount = isPixel ? Math.pow(2, this.currentBounceStage) : config.marbleCount;
    return {
      ballCount,
      totalCrushes: isPixel ? Math.max(0, ballCount - 1) : Math.floor(this.time * config.marbleCount),
      pinchedCount: 0,
      elapsedSec: isPixel ? this.pixelTime : this.time * (240 / Math.max(40, config.bpm)),
      fillRatio: isPixel ? ballCount / 1024 : config.overpressureMode ? this.pressurePct / 100 : 0.68,
      wallPressureMpa: config.overpressureMode ? this.pressurePct * 2.5 : 9.81,
      peakPressureMpa: config.overpressureMode ? 250 : 9.81,
      integrityPct: this.shattered ? 0 : config.overpressureMode ? 100 - this.pressurePct : 100,
      boltsLost: this.shattered ? 24 : 0,
      totalBolts: 24,
      cracksCount: 0,
      shattered: this.shattered,
      shatterTimeSec: this.shattered ? this.time : null,
      shatterBallCount: this.shattered ? config.marbleCount : null,
      fps,
      statusLabel: !isRunning
        ? 'DURAKLATILDI'
        : this.shattered
        ? 'TABLA PATLADI'
        : isPixel
        ? `SEKME ${this.currentBounceStage}/10`
        : 'PARABOL DÖNGÜSÜ',
      statusTone: this.shattered ? 'shattered' : !isRunning ? 'idle' : 'normal',
      timlBounceStage: this.currentBounceStage,
      timlActiveNotes: this.activeNotes,
    };
  }
}
