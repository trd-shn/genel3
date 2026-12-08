import { Arena, type ArenaShape } from './arena';
import { audio, type PopSound } from './audio';
import { createMachine, type Machine, type MachineId, type Sfx } from './machines';
import { collidePart, hit } from './parts';
import { RNG } from './rng';
import { ballSprite, paintBackdrop, paintMaterial, PALETTES, rgba, type Backdrop, type BallStyle, type Effect, type RamStyle } from './styles';

export type BurstMode = 'fit' | 'count' | 'time';

export interface CrusherConfig {
  machine: MachineId;
  arena: ArenaShape;
  ballR: number;
  gravity: number;
  speed: number;
  bounce: number;
  startBalls: number;
  splitInto: number;
  burstMode: BurstMode;
  burstCount: number;
  burstTime: number;
  sensitivity: number; // 0..1, how easily a trapped ball pops
  spin: number; // arena rotation speed (rad/s) for non-round platforms
  ballStyle: BallStyle;
  palette: string;
  ramStyle: RamStyle;
  ramColor: string;
  wallColor: string;
  backdrop: Backdrop;
  effect: Effect;
  sound: PopSound;
  machineSound: boolean;
  title: string;
  watermark: string;
  showCounter: boolean;
  seed: number;
  teamColors: [string, string];
  ballImage: HTMLImageElement | null;
  bgImage: HTMLImageElement | null;
}

export const defaultConfig = (over: Partial<CrusherConfig> = {}): CrusherConfig => ({
  machine: 'press',
  arena: 'Ring',
  ballR: 9,
  gravity: 1700,
  speed: 1,
  bounce: 0.82,
  startBalls: 1,
  splitInto: 2,
  burstMode: 'fit',
  burstCount: 1024,
  burstTime: 30,
  sensitivity: 0.5,
  spin: 0.35,
  ballStyle: 'Glossy',
  palette: 'Candy',
  ramStyle: 'Steel',
  ramColor: '#ff4d8d',
  wallColor: '#e5e7eb',
  backdrop: 'Factory',
  effect: 'Confetti',
  sound: 'Pop',
  machineSound: true,
  title: 'Will it reach {target}?',
  watermark: '@yourchannel',
  showCounter: true,
  seed: 12345,
  teamColors: ['#ef233c', '#3a86ff'],
  ballImage: null,
  bgImage: null,
  ...over,
});

const MAX = 6000;
const SUB = 8;
const DT = 1 / 60;
const MAXP = 5000;

export interface CrusherStats {
  balls: number;
  crushes: number;
  time: number;
  state: 'run' | 'burst' | 'done';
  target: number;
  fill: number;
  burstAt: number | null;
  burstBalls: number | null;
  teams: [number, number];
}

interface Fragment {
  pts: [number, number][];
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  w: number;
}

export class CrusherSim {
  readonly W = 1080;
  readonly H = 1920;
  readonly cx = 540;
  readonly cy = 1090;
  readonly R = 430;
  cfg: CrusherConfig;
  arena!: Arena;
  machine!: Machine;
  rng!: RNG;
  muted = false;

  n = 0;
  x = new Float32Array(MAX);
  y = new Float32Array(MAX);
  vx = new Float32Array(MAX);
  vy = new Float32Array(MAX);
  col = new Uint8Array(MAX);
  sq = new Uint8Array(MAX);
  dead = new Uint8Array(MAX);
  crushNx = new Float32Array(MAX);
  crushNy = new Float32Array(MAX);
  crushTeam = new Int8Array(MAX);
  ox = new Float32Array(MAX);
  oy = new Float32Array(MAX);
  cp = new Int16Array(MAX);
  cnx = new Float32Array(MAX);
  cny = new Float32Array(MAX);

  // grid
  private cell = 18;
  private gx0 = 0;
  private gy0 = 0;
  private gw = 0;
  private gh = 0;
  private cellStart = new Int32Array(1);
  private cellCount = new Int32Array(1);
  private sorted = new Int32Array(MAX);
  private ballCell = new Int32Array(MAX);

  t = 0;
  mt = 0;
  crushes = 0;
  state: 'run' | 'burst' | 'done' = 'run';
  burstAt: number | null = null;
  burstBalls: number | null = null;
  target = 1000;
  shake = 0;
  flash = 0;
  fragments: Fragment[] = [];
  private pending = 0;
  private crushList: number[] = [];
  private lastPopFrame = 0;

  // particles
  pn = 0;
  px = new Float32Array(MAXP);
  py = new Float32Array(MAXP);
  pvx = new Float32Array(MAXP);
  pvy = new Float32Array(MAXP);
  plife = new Float32Array(MAXP);
  pmax = new Float32Array(MAXP);
  psize = new Float32Array(MAXP);
  prot = new Float32Array(MAXP);
  ptype = new Uint8Array(MAXP);
  pcol: string[] = new Array(MAXP).fill('#fff');

  onBurst?: (s: CrusherStats) => void;

  constructor(cfg: CrusherConfig) {
    this.cfg = cfg;
    this.reset();
  }

  colors() {
    return PALETTES[this.cfg.palette] ?? PALETTES.Candy;
  }

  colorOf(i: number) {
    const c = this.col[i];
    if (c >= 100) return this.cfg.teamColors[c - 100];
    const p = this.colors();
    return p[c % p.length];
  }

  reset(cfg?: CrusherConfig) {
    if (cfg) this.cfg = cfg;
    const c = this.cfg;
    this.rng = new RNG(c.seed);
    this.arena = new Arena(c.arena, this.cx, this.cy, this.R);
    this.machine = createMachine(c.machine, {
      arena: this.arena,
      cx: this.cx,
      cy: this.cy,
      R: this.R,
      ballR: c.ballR,
      sfx: (k, i, p) => this.sfx(k, i, p),
    });
    this.cell = c.ballR * 2;
    this.gx0 = this.cx - this.R * 1.25;
    this.gy0 = this.cy - this.R * 1.25;
    this.gw = Math.ceil((this.R * 2.5) / this.cell) + 1;
    this.gh = Math.ceil((this.R * 2.5) / this.cell) + 1;
    this.cellStart = new Int32Array(this.gw * this.gh + 1);
    this.cellCount = new Int32Array(this.gw * this.gh);
    this.n = 0;
    this.t = 0;
    this.mt = 0;
    this.crushes = 0;
    this.state = 'run';
    this.burstAt = null;
    this.burstBalls = null;
    this.fragments = [];
    this.pn = 0;
    this.shake = 0;
    this.flash = 0;
    this.pending = 0;
    // capacity estimate -> question number slightly above what fits ("almost")
    const cap = (this.arena.area * this.machine.capacity) / (Math.PI * c.ballR * c.ballR);
    this.target = c.burstMode === 'count' ? c.burstCount : Math.ceil((cap * 1.03) / 100) * 100;
    // pose machine and prime part velocities
    this.machine.update(0);
    for (const p of this.machine.parts) {
      p.started = false;
      p.commit(DT / SUB);
    }
    for (let k = 0; k < c.startBalls; k++) {
      const hint = this.machine.spawn ?? [this.cx, this.cy + this.R * 0.3];
      const pt = this.findFree(hint[0] + this.rng.range(-0.08, 0.08) * this.R, hint[1] + this.rng.range(-0.05, 0.05) * this.R, 60, true);
      if (!pt) break;
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(80, 220);
      this.addBall(pt[0], pt[1], Math.cos(a) * sp, Math.sin(a) * sp, this.rng.int(0, 5));
    }
  }

  private sfx(k: Sfx, intensity = 1, pan = 0) {
    if (this.muted || !this.cfg.machineSound || this.state !== 'run') return;
    if (k === 'clank') audio.clank(intensity * 0.8, pan);
    else if (k === 'hiss') audio.hiss(0.35, intensity);
    else if (k === 'tick') audio.tick();
    else if (k === 'whoosh') audio.whoosh();
    else if (k === 'snap') audio.clank(0.6, pan);
  }

  private addBall(x: number, y: number, vx: number, vy: number, col: number) {
    if (this.n >= MAX) return -1;
    const i = this.n++;
    this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy;
    this.col[i] = col; this.sq[i] = 0; this.dead[i] = 0;
    return i;
  }

  private removeBall(i: number) {
    const last = --this.n;
    if (i !== last) {
      this.x[i] = this.x[last]; this.y[i] = this.y[last];
      this.vx[i] = this.vx[last]; this.vy[i] = this.vy[last];
      this.col[i] = this.col[last]; this.sq[i] = this.sq[last]; this.dead[i] = this.dead[last];
      this.crushNx[i] = this.crushNx[last]; this.crushNy[i] = this.crushNy[last]; this.crushTeam[i] = this.crushTeam[last];
    }
  }

  // ---------------- grid ----------------
  private buildGrid() {
    const { gw, gh, cell, gx0, gy0 } = this;
    const cc = this.cellCount;
    cc.fill(0);
    for (let i = 0; i < this.n; i++) {
      const ix = Math.floor((this.x[i] - gx0) / cell), iy = Math.floor((this.y[i] - gy0) / cell);
      if (ix < 0 || iy < 0 || ix >= gw || iy >= gh) { this.ballCell[i] = -1; continue; }
      const c = iy * gw + ix;
      this.ballCell[i] = c;
      cc[c]++;
    }
    const cs = this.cellStart;
    let acc = 0;
    for (let c = 0; c < gw * gh; c++) { cs[c] = acc; acc += cc[c]; }
    cs[gw * gh] = acc;
    const fill = new Int32Array(gw * gh);
    for (let i = 0; i < this.n; i++) {
      const c = this.ballCell[i];
      if (c < 0) continue;
      this.sorted[cs[c] + fill[c]++] = i;
    }
  }

  /** True if a ball of our radius fits at (x,y): inside walls, clear of parts and other balls. */
  private fits(x: number, y: number, extraFrom: number) {
    const r = this.cfg.ballR;
    if (this.state === 'run' && this.arena.sdf(x, y) < r * 1.05) return false;
    for (const p of this.machine.parts) if (collidePart(p, x, y, r * 1.1)) return false;
    const d2min = (2 * r * 1.02) ** 2;
    const ix = Math.floor((x - this.gx0) / this.cell), iy = Math.floor((y - this.gy0) / this.cell);
    for (let jy = iy - 2; jy <= iy + 2; jy++) {
      if (jy < 0 || jy >= this.gh) continue;
      for (let jx = ix - 2; jx <= ix + 2; jx++) {
        if (jx < 0 || jx >= this.gw) continue;
        const c = jy * this.gw + jx;
        for (let k = this.cellStart[c]; k < this.cellStart[c + 1]; k++) {
          const j = this.sorted[k];
          if (j >= this.n || this.dead[j]) continue;
          const dx = this.x[j] - x, dy = this.y[j] - y;
          if (dx * dx + dy * dy < d2min) return false;
        }
      }
    }
    for (let j = extraFrom; j < this.n; j++) {
      const dx = this.x[j] - x, dy = this.y[j] - y;
      if (dx * dx + dy * dy < d2min) return false;
    }
    return true;
  }

  private findFree(nx: number, ny: number, tries: number, rebuild = false): [number, number] | null {
    if (rebuild) this.buildGrid();
    const from = this.n;
    const r = this.cfg.ballR;
    for (let k = 0; k < tries; k++) {
      const spread = r * (2 + k * 0.6);
      const x = nx + this.rng.range(-1, 1) * spread, y = ny + this.rng.range(-1, 1) * spread;
      if (this.fits(x, y, from)) return [x, y];
    }
    return null;
  }

  // ---------------- simulation ----------------
  // Position-based dynamics: integrate, project constraints (balls, machine,
  // walls) for several iterations, then derive velocity from real displacement.
  // Stacks stay rigid, nothing tunnels, and walls always get the last word.
  step() {
    const c = this.cfg;
    const h = DT / SUB;
    const r = c.ballR;
    const r2 = 2 * r;
    const maxV = (r * 0.8) / h;
    const eWall = c.bounce;
    const ePart = 0.35;
    const crushPen = r * (0.5 - 0.32 * c.sensitivity);
    const nrm = { x: 0, y: 0 };
    const running = this.state === 'run';
    const parts = this.machine.parts;
    const ITER = 3;
    this.crushList.length = 0;

    for (let s = 0; s < SUB; s++) {
      if (running) {
        this.mt += h * c.speed;
        if (this.arena.shape !== 'Ring' && c.spin) this.arena.setRot(this.arena.rot + c.spin * h);
      }
      this.machine.update(this.mt);
      for (const p of parts) p.commit(h);

      // integrate (predict)
      for (let i = 0; i < this.n; i++) {
        let vx = this.vx[i] * 0.99985, vy = this.vy[i] * 0.99985 + c.gravity * h;
        const sp2 = vx * vx + vy * vy;
        if (sp2 > maxV * maxV) {
          const k = maxV / Math.sqrt(sp2);
          vx *= k; vy *= k;
        }
        this.vx[i] = vx; this.vy[i] = vy;
        this.ox[i] = this.x[i]; this.oy[i] = this.y[i];
        this.x[i] += vx * h;
        this.y[i] += vy * h;
        this.cp[i] = -1;
      }

      this.buildGrid();
      const { gw, gh } = this;
      for (let it = 0; it < ITER; it++) {
        // ball-ball
        for (let i = 0; i < this.n; i++) {
          const ci = this.ballCell[i];
          if (ci < 0) continue;
          const ix = ci % gw, iy = (ci / gw) | 0;
          for (let jy = iy - 1; jy <= iy + 1; jy++) {
            if (jy < 0 || jy >= gh) continue;
            for (let jx = ix - 1; jx <= ix + 1; jx++) {
              if (jx < 0 || jx >= gw) continue;
              const cc = jy * gw + jx;
              const end = this.cellStart[cc + 1];
              for (let k = this.cellStart[cc]; k < end; k++) {
                const j = this.sorted[k];
                if (j <= i) continue;
                let dx = this.x[j] - this.x[i], dy = this.y[j] - this.y[i];
                let d2 = dx * dx + dy * dy;
                if (d2 >= r2 * r2) continue;
                if (d2 < 1e-8) { dx = this.rng.range(-0.01, 0.01); dy = 0.01; d2 = dx * dx + dy * dy; }
                const d = Math.sqrt(d2);
                const ov = (r2 - d) * 0.5 / d;
                dx *= ov; dy *= ov;
                this.x[i] -= dx; this.y[i] -= dy;
                this.x[j] += dx; this.y[j] += dy;
              }
            }
          }
        }

        // machine parts (+ squeeze detection on the first pass)
        for (let i = 0; i < this.n; i++) {
          let maxPen = 0, cnx = 0, cny = 0, team = -1;
          for (let pi = 0; pi < parts.length; pi++) {
            const p = parts[pi];
            const bdx = this.x[i] - p.x, bdy = this.y[i] - p.y, bl = p.br + r;
            if (bdx * bdx + bdy * bdy > bl * bl) continue;
            if (!collidePart(p, this.x[i], this.y[i], r)) continue;
            const nx = hit.nx, ny = hit.ny, pen = hit.pen;
            if (it === 0) {
              const vpx = p.vx - p.w * (hit.cy - p.y);
              const vpy = p.vy + p.w * (hit.cx - p.x);
              const approach = vpx * nx + vpy * ny; // >0: surface driving into the ball
              // squeezed = a surface is driving into the ball, or the ball is held
              // deeper than 90% of its radius (only possible in a real trap with PBD)
              if (pen > maxPen && (approach > 12 || pen > r * 0.9)) { maxPen = pen; cnx = nx; cny = ny; team = p.team; }
              this.cp[i] = pi; this.cnx[i] = nx; this.cny[i] = ny;
            }
            this.x[i] += nx * pen;
            this.y[i] += ny * pen;
            if (p.vx !== 0 || p.vy !== 0 || p.w !== 0) {
              // Coulomb friction (positional): a moving surface grips the ball
              const vpx = p.vx - p.w * (hit.cy - p.y), vpy = p.vy + p.w * (hit.cx - p.x);
              const tx = -ny, ty = nx;
              const slip = (this.x[i] - this.ox[i] - vpx * h) * tx + (this.y[i] - this.oy[i] - vpy * h) * ty;
              const lim = 0.6 * pen;
              const corr = Math.abs(slip) < lim ? slip : Math.sign(slip) * 0.45 * pen;
              this.x[i] -= corr * tx;
              this.y[i] -= corr * ty;
            }
          }
          if (it === 0) {
            if (running && maxPen > crushPen) {
              this.sq[i]++;
              if (this.sq[i] >= 4 && !this.dead[i]) {
                this.dead[i] = 1;
                this.crushNx[i] = cnx; this.crushNy[i] = cny; this.crushTeam[i] = team;
                this.crushList.push(i);
              }
            } else if (this.sq[i] > 0) {
              this.sq[i]--;
            }
          }
        }

        // walls always win: nothing leaves the platform while it stands
        if (this.state === 'run') this.wallsPos(r, nrm);
      }

      // velocity from real displacement + restitution
      const inv = 1 / h;
      for (let i = 0; i < this.n; i++) {
        const ux = this.vx[i], uy = this.vy[i]; // predicted (pre-contact) velocity
        let vx = (this.x[i] - this.ox[i]) * inv, vy = (this.y[i] - this.oy[i]) * inv;
        if (this.state === 'run') {
          const d = this.arena.sdf(this.x[i], this.y[i]);
          if (d < r + 0.5) {
            this.arena.normal(this.x[i], this.y[i], nrm);
            const pre = ux * nrm.x + uy * nrm.y;
            if (pre < -60) {
              const vn = vx * nrm.x + vy * nrm.y;
              const want = -eWall * pre;
              if (vn < want) { vx += (want - vn) * nrm.x; vy += (want - vn) * nrm.y; }
            }
            if (this.arena.shape !== 'Ring' && c.spin) {
              // a turning drum drags resting balls along its wall
              const wx = -c.spin * (this.y[i] - this.cy), wy = c.spin * (this.x[i] - this.cx);
              const tx = -nrm.y, ty = nrm.x;
              const dv = ((wx - vx) * tx + (wy - vy) * ty) * 0.25;
              vx += dv * tx; vy += dv * ty;
            }
          }
        }
        const pi = this.cp[i];
        if (pi >= 0) {
          const p = parts[pi];
          const nx = this.cnx[i], ny = this.cny[i];
          const vpx = p.vx - p.w * (this.y[i] - p.y), vpy = p.vy + p.w * (this.x[i] - p.x);
          const pre = (ux - vpx) * nx + (uy - vpy) * ny;
          if (pre < -30) {
            const vn = (vx - vpx) * nx + (vy - vpy) * ny;
            const want = -ePart * pre;
            if (vn < want) { vx += (want - vn) * nx; vy += (want - vn) * ny; }
          }
        }
        this.vx[i] = vx; this.vy[i] = vy;
      }
    }

    this.t += DT;
    if (running) {
      this.processCrushes();
      this.checkBurst();
    } else {
      this.updateBurst();
    }
    this.updateParticles();
    this.shake *= 0.86;
    this.flash *= 0.9;
  }

  private wallsPos(r: number, nrm: { x: number; y: number }) {
    const A = this.arena;
    for (let i = 0; i < this.n; i++) {
      const d = A.sdf(this.x[i], this.y[i]);
      if (d >= r) continue;
      A.normal(this.x[i], this.y[i], nrm);
      const pen = r - d;
      this.x[i] += nrm.x * pen;
      this.y[i] += nrm.y * pen;
    }
  }

  private processCrushes() {
    if (!this.crushList.length) return;
    const c = this.cfg;
    const r = c.ballR;
    this.buildGrid();
    // collect crush data, then remove (descending index so swaps stay valid)
    const items = this.crushList.map((i) => ({ i, x: this.x[i], y: this.y[i], nx: this.crushNx[i], ny: this.crushNy[i], team: this.crushTeam[i], col: this.col[i] }));
    items.sort((a, b) => b.i - a.i);
    for (const it of items) this.removeBall(it.i);
    this.buildGrid();
    let failed = 0;
    for (const it of items) {
      this.crushes++;
      this.emit(it.x, it.y, this.colorFor(it.col));
      if (!this.muted && this.lastPopFrame !== Math.floor(this.t * 60)) {
        audio.pop(c.sound, 1 + Math.min(0.6, this.n / 4000), (it.x - this.cx) / this.R);
        this.lastPopFrame = Math.floor(this.t * 60);
      }
      const takeover = c.machine === 'takeover' && it.team >= 0;
      for (let k = 0; k < c.splitInto; k++) {
        // try just out of the trap (along the push normal), then anywhere free
        let pt = this.findFree(it.x, it.y, 30);
        if (!pt) {
          for (let tr = 0; tr < 60 && !pt; tr++) {
            const q = this.arena.randomPoint(() => this.rng.next(), r * 1.2);
            if (q && this.fits(q[0], q[1], this.n)) pt = q;
          }
        }
        if (!pt) { failed++; continue; }
        const a = Math.atan2(it.ny, it.nx) + this.rng.range(-1.1, 1.1);
        const sp = this.rng.range(250, 520);
        const col = takeover ? 100 + it.team : c.machine === 'takeover' ? it.col : this.rng.int(0, 5);
        this.addBall(pt[0], pt[1], Math.cos(a) * sp, Math.sin(a) * sp, col);
      }
    }
    if (failed) this.pending += failed;
  }

  private colorFor(col: number) {
    if (col >= 100) return this.cfg.teamColors[col - 100];
    const p = this.colors();
    return p[col % p.length];
  }

  private checkBurst() {
    const c = this.cfg;
    const fill = (this.n * Math.PI * c.ballR * c.ballR) / this.arena.area;
    let go = false;
    // the platform can no longer hold what the machine produced
    if (this.pending > 0 || fill > 0.86 || this.n >= MAX - 10) go = true;
    if (c.burstMode === 'count' && this.n >= c.burstCount) go = true;
    if (c.burstMode === 'time' && this.t >= c.burstTime) go = true;
    if (go) this.burst();
  }

  burst() {
    if (this.state !== 'run') return;
    this.state = 'burst';
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.burstAt = this.t;
    this.burstBalls = this.n;
    this.shake = 40;
    this.flash = 1;
    if (!this.muted) audio.burst();
    // shatter the wall into fragments
    const pts = this.arena.worldPts();
    const nFrag = 28;
    const per = Math.max(2, Math.floor(pts.length / nFrag));
    for (let k = 0; k < pts.length; k += per) {
      const seg: [number, number][] = [];
      for (let j = 0; j <= per; j++) seg.push(pts[(k + j) % pts.length]);
      const mx = seg.reduce((a, p) => a + p[0], 0) / seg.length;
      const my = seg.reduce((a, p) => a + p[1], 0) / seg.length;
      const dx = mx - this.cx, dy = my - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const sp = this.rng.range(500, 1200);
      this.fragments.push({
        pts: seg.map(([x, y]) => [x - mx, y - my]),
        x: mx, y: my,
        vx: (dx / d) * sp, vy: (dy / d) * sp - 300,
        a: 0, w: this.rng.range(-6, 6),
      });
    }
    // pressure release: every ball is blown outwards
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - this.cx, dy = this.y[i] - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const k = (d / this.R) * this.rng.range(700, 1300);
      this.vx[i] += (dx / d) * k;
      this.vy[i] += (dy / d) * k - 250;
    }
    for (let k = 0; k < 6; k++) this.spawnP(this.cx, this.cy, 0, 0, 2, 0.8 + k * 0.15, 20 + k * 30, '#ffffff');
    for (let k = 0; k < 150; k++) {
      const a = this.rng.range(0, Math.PI * 2), sp = this.rng.range(400, 1600);
      const wp = this.arena.worldPts();
      const pp = wp[Math.floor(this.rng.next() * wp.length)];
      this.spawnP(pp[0], pp[1], Math.cos(a) * sp, Math.sin(a) * sp, 1, this.rng.range(0.4, 1), 3, '#ffd166');
    }
    this.onBurst?.(this.stats());
  }

  private updateBurst() {
    for (const f of this.fragments) {
      f.vy += this.cfg.gravity * DT;
      f.x += f.vx * DT;
      f.y += f.vy * DT;
      f.a += f.w * DT;
    }
    // drop balls that left the screen
    for (let i = this.n - 1; i >= 0; i--) {
      if (this.y[i] > this.H + 100 || this.x[i] < -200 || this.x[i] > this.W + 200) this.removeBall(i);
    }
    if (this.state === 'burst' && this.burstAt !== null && this.t - this.burstAt > 3.5) this.state = 'done';
  }

  // ---------------- particles ----------------
  private spawnP(x: number, y: number, vx: number, vy: number, type: number, life: number, size: number, col: string) {
    if (this.pn >= MAXP) return;
    const i = this.pn++;
    this.px[i] = x; this.py[i] = y; this.pvx[i] = vx; this.pvy[i] = vy;
    this.ptype[i] = type; this.plife[i] = life; this.pmax[i] = life; this.psize[i] = size;
    this.prot[i] = this.rng.range(0, 6.28); this.pcol[i] = col;
  }

  private emit(x: number, y: number, col: string) {
    const e = this.cfg.effect;
    const R = () => this.rng.next();
    const burstDir = (n: number, sp0: number, sp1: number, type: number, life: number, size: number, c: string | (() => string)) => {
      for (let k = 0; k < n; k++) {
        const a = R() * Math.PI * 2, sp = sp0 + R() * (sp1 - sp0);
        this.spawnP(x, y, Math.cos(a) * sp, Math.sin(a) * sp, type, life * (0.6 + R() * 0.6), size * (0.6 + R() * 0.8), typeof c === 'string' ? c : c());
      }
    };
    const pal = this.colors();
    switch (e) {
      case 'Confetti': burstDir(10, 150, 450, 0, 0.9, 6, () => pal[Math.floor(R() * pal.length)]); break;
      case 'Sparks': burstDir(12, 300, 800, 1, 0.45, 3, () => (R() > 0.5 ? '#ffd166' : '#ff9f1c')); break;
      case 'Shockwave': this.spawnP(x, y, 0, 0, 2, 0.4, this.cfg.ballR * 4, col); break;
      case 'Bubbles': burstDir(6, 40, 160, 3, 1.1, 5, col); break;
      case 'Smoke': burstDir(5, 20, 90, 4, 1.0, 14, 'rgba(200,200,200,0.5)'); break;
      case 'Stars': burstDir(6, 120, 320, 5, 0.8, 7, () => (R() > 0.5 ? '#ffe066' : '#ffffff')); break;
      case 'Shards': burstDir(8, 200, 500, 6, 0.7, 7, col); break;
      case 'Hearts': burstDir(5, 80, 220, 7, 1.0, 9, () => (R() > 0.5 ? '#ff4d8d' : '#ff006e')); break;
      case 'Pixels': burstDir(10, 120, 380, 8, 0.7, 5, col); break;
      case 'Ring': this.spawnP(x, y, 0, 0, 2, 0.5, this.cfg.ballR * 3, '#ffffff'); burstDir(6, 200, 350, 1, 0.3, 2, col); break;
      case 'Lightning': this.spawnP(x, y, 0, 0, 9, 0.25, this.cfg.ballR * 5, '#9be7ff'); break;
      case 'Splash': burstDir(10, 150, 400, 10, 0.7, 4, col); break;
      case 'Fireworks': burstDir(16, 250, 550, 1, 0.8, 3, () => pal[Math.floor(R() * pal.length)]); this.spawnP(x, y, 0, 0, 2, 0.3, this.cfg.ballR * 2, '#fff'); break;
      case 'None': break;
    }
  }

  private updateParticles() {
    for (let i = this.pn - 1; i >= 0; i--) {
      this.plife[i] -= DT;
      if (this.plife[i] <= 0) {
        const l = --this.pn;
        this.px[i] = this.px[l]; this.py[i] = this.py[l]; this.pvx[i] = this.pvx[l]; this.pvy[i] = this.pvy[l];
        this.plife[i] = this.plife[l]; this.pmax[i] = this.pmax[l]; this.psize[i] = this.psize[l];
        this.prot[i] = this.prot[l]; this.ptype[i] = this.ptype[l]; this.pcol[i] = this.pcol[l];
        continue;
      }
      const t = this.ptype[i];
      const g = t === 3 ? -120 : t === 4 ? -40 : t === 0 || t === 5 || t === 7 ? 500 : t === 10 || t === 6 || t === 8 ? 900 : 300;
      this.pvy[i] += g * DT;
      const drag = t === 0 ? 0.96 : 0.985;
      this.pvx[i] *= drag; this.pvy[i] *= drag;
      this.px[i] += this.pvx[i] * DT;
      this.py[i] += this.pvy[i] * DT;
      this.prot[i] += DT * 8;
    }
  }

  stats(): CrusherStats {
    let a = 0, b = 0;
    if (this.cfg.machine === 'takeover') for (let i = 0; i < this.n; i++) { if (this.col[i] === 100) a++; else if (this.col[i] === 101) b++; }
    return {
      balls: this.n,
      crushes: this.crushes,
      time: this.t,
      state: this.state,
      target: this.target,
      fill: (this.n * Math.PI * this.cfg.ballR ** 2) / this.arena.area,
      burstAt: this.burstAt,
      burstBalls: this.burstBalls,
      teams: [a, b],
    };
  }

  // ---------------- rendering ----------------
  render(g: CanvasRenderingContext2D, scale: number) {
    const c = this.cfg;
    const sx = (this.rng.next() - 0.5) * this.shake, sy = (this.rng.next() - 0.5) * this.shake;
    g.setTransform(scale, 0, 0, scale, sx * scale, sy * scale);
    paintBackdrop(g, this.W, this.H, c.backdrop, c.ramColor, c.bgImage, this.t);
    this.machine.drawBack(g, this.mt);

    // platform interior
    if (this.state === 'run') {
      this.arena.path(g);
      g.fillStyle = 'rgba(5,8,12,0.55)';
      g.fill();
    }

    // balls
    const r = c.ballR;
    const rpx = r * scale;
    for (let i = 0; i < this.n; i++) {
      const spr = ballSprite(c.ballStyle, this.colorOf(i), rpx, this.col[i], c.ballImage);
      const s = spr.width / scale;
      g.drawImage(spr, this.x[i] - s / 2, this.y[i] - s / 2, s, s);
    }

    // machine parts (clipped to the platform so outer bodies hide behind the wall)
    g.save();
    if (this.state === 'run') {
      this.arena.path(g, 4);
      g.clip();
    }
    for (const p of this.machine.parts) {
      if (!p.visible) continue;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.a);
      const takeover = p.team >= 0;
      paintMaterial(g, () => p.localPath(g), p.bounds, takeover ? 'Plastic' : c.ramStyle, takeover ? c.teamColors[p.team] : c.ramColor);
      g.restore();
    }
    g.restore();

    // wall
    if (this.state === 'run') this.drawWall(g);
    else this.drawFragments(g);

    this.machine.drawFront(g, this.mt);
    this.drawParticles(g);

    g.setTransform(scale, 0, 0, scale, 0, 0);
    if (this.flash > 0.02) {
      g.fillStyle = `rgba(255,255,255,${this.flash * 0.7})`;
      g.fillRect(0, 0, this.W, this.H);
    }
    this.drawHud(g);
  }

  private drawWall(g: CanvasRenderingContext2D) {
    const c = this.cfg;
    const fill = Math.min(1, (this.n * Math.PI * c.ballR ** 2) / this.arena.area / 0.86);
    g.save();
    g.lineJoin = 'round';
    // stress glow as the platform fills up
    if (fill > 0.55) {
      const k = (fill - 0.55) / 0.45;
      this.arena.path(g, 6);
      g.strokeStyle = `rgba(255,${Math.round(120 - 100 * k)},40,${0.25 + 0.6 * k * (0.6 + 0.4 * Math.sin(this.t * 25))})`;
      g.lineWidth = 26;
      g.shadowColor = '#ff3d00';
      g.shadowBlur = 30 * k;
      g.stroke();
      g.shadowBlur = 0;
    }
    this.arena.path(g, 9);
    g.strokeStyle = '#1a1d21';
    g.lineWidth = 22;
    g.stroke();
    this.arena.path(g, 9);
    const gr = g.createLinearGradient(this.cx - this.R, this.cy - this.R, this.cx + this.R, this.cy + this.R);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.3, c.wallColor);
    gr.addColorStop(0.6, rgba('#555555', 1));
    gr.addColorStop(1, c.wallColor);
    g.strokeStyle = gr;
    g.lineWidth = 15;
    g.stroke();
    this.arena.path(g, 2);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1.5;
    g.stroke();
    // rivets
    const pts = this.arena.worldPts();
    const step = Math.max(1, Math.floor(pts.length / 32));
    g.fillStyle = '#2b2f33';
    for (let k = 0; k < pts.length; k += step) {
      const [x, y] = pts[k];
      const dx = x - this.cx, dy = y - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const bx = x + (dx / d) * 9, by = y + (dy / d) * 9;
      g.beginPath();
      g.arc(bx, by, 3, 0, Math.PI * 2);
      g.fill();
    }
    // micro-cracks near the end
    if (fill > 0.8) {
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 1.5;
      const nC = Math.floor((fill - 0.8) * 100);
      for (let k = 0; k < nC; k++) {
        const [x, y] = pts[(k * 37) % pts.length];
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.sin(k * 7) * 18, y + Math.cos(k * 5) * 18);
        g.lineTo(x + Math.sin(k * 3) * 30, y + Math.cos(k * 11) * 30);
        g.stroke();
      }
    }
    g.restore();
  }

  private drawFragments(g: CanvasRenderingContext2D) {
    g.save();
    g.lineCap = 'round';
    for (const f of this.fragments) {
      g.save();
      g.translate(f.x, f.y);
      g.rotate(f.a);
      g.beginPath();
      f.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.strokeStyle = '#1a1d21';
      g.lineWidth = 22;
      g.stroke();
      g.strokeStyle = this.cfg.wallColor;
      g.lineWidth = 14;
      g.stroke();
      g.restore();
    }
    g.restore();
  }

  private drawParticles(g: CanvasRenderingContext2D) {
    for (let i = 0; i < this.pn; i++) {
      const life = this.plife[i] / this.pmax[i];
      const x = this.px[i], y = this.py[i], s = this.psize[i];
      g.globalAlpha = Math.max(0, Math.min(1, life * 1.4));
      const col = this.pcol[i];
      switch (this.ptype[i]) {
        case 0:
          g.save(); g.translate(x, y); g.rotate(this.prot[i]); g.fillStyle = col; g.fillRect(-s / 2, -s / 4, s, s / 2); g.restore();
          break;
        case 1:
          g.strokeStyle = col; g.lineWidth = s * 0.6;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - this.pvx[i] * 0.03, y - this.pvy[i] * 0.03); g.stroke();
          break;
        case 2: {
          const rr = s * (1 + (1 - life) * 3);
          g.strokeStyle = col; g.lineWidth = 3 * life + 1;
          g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke();
          break;
        }
        case 3:
          g.strokeStyle = col; g.lineWidth = 1.5;
          g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.stroke();
          break;
        case 4:
          g.fillStyle = col;
          g.beginPath(); g.arc(x, y, s * (1.6 - life), 0, Math.PI * 2); g.fill();
          break;
        case 5: {
          g.save(); g.translate(x, y); g.rotate(this.prot[i]); g.fillStyle = col; g.beginPath();
          for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, rr = k % 2 ? s * 0.45 : s; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          g.fill(); g.restore();
          break;
        }
        case 6:
          g.save(); g.translate(x, y); g.rotate(this.prot[i]); g.fillStyle = col;
          g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.5, s * 0.6); g.lineTo(-s * 0.4, s * 0.3); g.fill(); g.restore();
          break;
        case 7:
          g.fillStyle = col; g.font = `${s * 2}px sans-serif`; g.fillText('♥', x - s * 0.6, y + s * 0.6);
          break;
        case 8:
          g.fillStyle = col; g.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, s, s);
          break;
        case 9: {
          g.strokeStyle = col; g.lineWidth = 2; g.shadowColor = col; g.shadowBlur = 10;
          for (let k = 0; k < 4; k++) {
            g.beginPath(); g.moveTo(x, y);
            let ax = x, ay = y; const a = this.prot[i] + k * 1.57;
            for (let j = 0; j < 4; j++) { ax += Math.cos(a) * s * 0.3 + (this.rng.next() - 0.5) * s * 0.3; ay += Math.sin(a) * s * 0.3 + (this.rng.next() - 0.5) * s * 0.3; g.lineTo(ax, ay); }
            g.stroke();
          }
          g.shadowBlur = 0;
          break;
        }
        case 10:
          g.fillStyle = col;
          g.beginPath(); g.ellipse(x, y, s * 0.6, s, Math.atan2(this.pvy[i], this.pvx[i]) + Math.PI / 2, 0, Math.PI * 2); g.fill();
          break;
      }
    }
    g.globalAlpha = 1;
  }

  private drawHud(g: CanvasRenderingContext2D) {
    const c = this.cfg;
    const W = this.W;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const title = c.title.replace('{target}', this.target.toLocaleString('en-US'));
    if (title) {
      g.font = '900 72px "Inter", system-ui, sans-serif';
      const words = title.split(' ');
      const lines: string[] = [];
      let line = '';
      for (const w of words) {
        const tst = line ? line + ' ' + w : w;
        if (g.measureText(tst).width > W - 120 && line) { lines.push(line); line = w; } else line = tst;
      }
      lines.push(line);
      lines.slice(0, 3).forEach((l, i) => {
        const y = 130 + i * 84;
        g.lineWidth = 12;
        g.strokeStyle = 'rgba(0,0,0,0.85)';
        g.strokeText(l, W / 2, y);
        g.fillStyle = '#ffffff';
        g.fillText(l, W / 2, y);
      });
    }
    if (c.showCounter) {
      const y = 360;
      if (c.machine === 'takeover') {
        const [a, b] = this.stats().teams;
        g.font = '900 84px "Inter", system-ui, sans-serif';
        g.lineWidth = 10; g.strokeStyle = '#000';
        g.strokeText(String(a), W * 0.3, y); g.fillStyle = c.teamColors[0]; g.fillText(String(a), W * 0.3, y);
        g.strokeText(String(b), W * 0.7, y); g.fillStyle = c.teamColors[1]; g.fillText(String(b), W * 0.7, y);
        g.font = '800 40px "Inter", system-ui'; g.fillStyle = '#fff'; g.fillText('VS', W / 2, y);
      } else {
        g.font = '900 110px "Inter", system-ui, sans-serif';
        g.lineWidth = 12;
        g.strokeStyle = 'rgba(0,0,0,0.85)';
        const num = (this.burstBalls ?? this.n).toLocaleString('en-US');
        g.strokeText(num, W / 2, y);
        const prog = Math.min(1, this.n / this.target);
        g.fillStyle = prog > 0.9 ? '#ff5a36' : prog > 0.7 ? '#ffd166' : '#ffffff';
        g.fillText(num, W / 2, y);
        // progress bar
        const bw = 520, bx = W / 2 - bw / 2, by = y + 72;
        g.fillStyle = 'rgba(0,0,0,0.6)';
        g.fillRect(bx - 4, by - 4, bw + 8, 22);
        const gr = g.createLinearGradient(bx, 0, bx + bw, 0);
        gr.addColorStop(0, '#22c55e'); gr.addColorStop(0.7, '#facc15'); gr.addColorStop(1, '#ef4444');
        g.fillStyle = gr;
        g.fillRect(bx, by, bw * Math.min(1, (this.burstBalls ?? this.n) / this.target), 14);
        g.font = '700 26px "Inter", system-ui';
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.fillText(`${this.t.toFixed(1)} s`, W / 2, by + 46);
      }
    }
    if (this.state !== 'run' && this.burstAt !== null) {
      const k = Math.min(1, (this.t - this.burstAt) / 0.4);
      g.globalAlpha = k;
      g.fillStyle = 'rgba(0,0,0,0.65)';
      g.fillRect(60, this.cy - 150, W - 120, 300);
      g.font = '900 96px "Inter", system-ui';
      g.fillStyle = '#ff5a36';
      g.fillText('BOOM!', W / 2, this.cy - 70);
      g.font = '800 40px "Inter", system-ui';
      g.fillStyle = '#fff';
      const short = this.target - (this.burstBalls ?? 0);
      g.fillText(`Gave way at ${this.burstAt.toFixed(1)} s with ${(this.burstBalls ?? 0).toLocaleString('en-US')} balls`, W / 2, this.cy + 20);
      g.font = '700 34px "Inter", system-ui';
      g.fillStyle = short > 0 ? '#ffd166' : '#4ade80';
      g.fillText(short > 0 ? `${short.toLocaleString('en-US')} short of ${this.target.toLocaleString('en-US')}` : `Reached ${this.target.toLocaleString('en-US')}!`, W / 2, this.cy + 80);
      g.globalAlpha = 1;
    }
    if (c.watermark) {
      g.font = '700 34px "Inter", system-ui';
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fillText(c.watermark, W / 2, this.H - 110);
    }
    g.restore();
  }
}
