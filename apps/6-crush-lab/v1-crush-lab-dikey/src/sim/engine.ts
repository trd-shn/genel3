import { Arena, collidePrim, hit, RING_T, ShapeId } from './geometry';
import { buildMachine, Machine, MachineId } from './machines';

/*
 * BALL RULES (the contract of this engine)
 * ---------------------------------------------------------------
 * 1. Every ball is a rigid disc. Balls never overlap walls or machine parts
 *    after a solver pass: walls / machine parts are hard, balls are soft
 *    relative to each other.
 * 2. A ball can ONLY be crushed when it is physically pinched:
 *      a) it touches two solid surfaces (wall<->part or part<->part) whose
 *         normals oppose each other and the gap is smaller than the ball by
 *         at least `tolerance * diameter`, or
 *      b) it is pressed into a moving machine part by a jammed pile of balls
 *         (neighbour overlap pushing against the part's normal).
 *    Wall<->wall contact (e.g. star tips) never crushes. Free flight, ball
 *    to ball contact and wall hits never crush.
 * 3. The pinch has to persist for several solver steps (or be extreme), so
 *    single-frame numeric noise can never pop a ball.
 * 4. A crushed ball is replaced by `copies` new balls placed on free spots
 *    next to it (never inside the machine or walls). New balls are immune
 *    for a short moment.
 * 5. When the arena cannot hold the balls any more (fill limit reached or no
 *    free spot for a copy) the platform bursts.
 */

export const DT = 1 / 180;
export const MAXB = 3400;
const ITERS = 4;

export interface SimConfig {
  machine: MachineId;
  shape: ShapeId;
  R: number;
  ballR: number;
  start: number;
}

export interface LiveOpts {
  speed: number;
  copies: number;
  tolerance: number;
  gravity: number;
  machineSpeed: number;
  burstMode: 'auto' | 'count' | 'time';
  burstFill: number;
  burstCount: number;
  burstTime: number;
}

export interface PopEvent {
  x: number;
  y: number;
  c: number;
  n: number;
}

export interface Debris {
  pts: number[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  w: number;
}

export class Sim {
  cfg: SimConfig;
  live: LiveOpts;
  arena!: Arena;
  machine!: Machine;
  r = 12;
  D = 24;
  n = 0;

  x = new Float32Array(MAXB);
  y = new Float32Array(MAXB);
  vx = new Float32Array(MAXB);
  vy = new Float32Array(MAXB);
  col = new Uint8Array(MAXB);
  imm = new Float32Array(MAXB);
  crush = new Float32Array(MAXB);
  sq = new Float32Array(MAXB);
  sqa = new Float32Array(MAXB);
  npx = new Float32Array(MAXB);
  npy = new Float32Array(MAXB);
  dead = new Uint8Array(MAXB);
  ccnt = new Uint8Array(MAXB);
  cnx = new Float32Array(MAXB * 4);
  cny = new Float32Array(MAXB * 4);
  cpn = new Float32Array(MAXB * 4);
  ckd = new Uint8Array(MAXB * 4);

  // spatial grid
  private gw = 1;
  private gh = 1;
  private gx0 = 0;
  private gy0 = 0;
  private cellStart = new Int32Array(2);
  private order = new Int32Array(MAXB);
  private cellOf = new Int32Array(MAXB);

  t = 0;
  mt = 0;
  state: 'run' | 'burst' | 'done' = 'run';
  burstT = 0;
  doneT = 0;
  overflow = 0;
  pops = 0;
  spawned = 0;
  maxBalls = 0;
  events: PopEvent[] = [];
  shake = 0;
  flash = 0;
  load = 0;
  burstFlag = false;
  debris: Debris[] = [];
  pending: number[][] = [];
  private pendingT = 0;
  private pinchedNow = 0;
  private popList: number[] = [];

  constructor(cfg: SimConfig, live: LiveOpts) {
    this.cfg = cfg;
    this.live = live;
    this.reset(cfg);
  }

  get fill() {
    return (this.n * Math.PI * this.r * this.r) / this.arena.area;
  }

  /** Number of balls the arena can hold before bursting (auto mode). */
  get capacity() {
    return Math.floor((this.live.burstFill * this.arena.area) / (Math.PI * this.r * this.r));
  }

  get target() {
    const l = this.live;
    return l.burstMode === 'count' ? l.burstCount : l.burstMode === 'auto' ? this.capacity : 0;
  }

  reset(cfg: SimConfig = this.cfg) {
    this.cfg = cfg;
    this.r = cfg.ballR;
    this.D = cfg.ballR * 2;
    this.arena = new Arena(cfg.shape, cfg.R);
    this.machine = buildMachine(cfg.machine, this.arena, this.D);
    const a = this.arena;
    const cell = this.D;
    this.gx0 = -a.hw - cell * 2;
    this.gy0 = -a.hh - cell * 2;
    this.gw = Math.ceil((a.hw * 2 + cell * 4) / cell) + 1;
    this.gh = Math.ceil((a.hh * 2 + cell * 4) / cell) + 1;
    this.cellStart = new Int32Array(this.gw * this.gh + 1);

    this.n = 0;
    this.t = 0;
    this.mt = 0;
    this.state = 'run';
    this.burstT = 0;
    this.doneT = 0;
    this.overflow = 0;
    this.pending = [];
    this.pendingT = 0;
    this.pops = 0;
    this.spawned = 0;
    this.maxBalls = 0;
    this.events.length = 0;
    this.debris = [];
    this.shake = 0;
    this.flash = 0;
    this.load = 0;
    this.burstFlag = false;
    for (const p of this.machine.parts) p.place(0);

    // initial balls on free spots
    const placed: number[][] = [];
    const want = Math.min(cfg.start, MAXB - 50);
    let guard = 0;
    while (placed.length < want && guard < want * 80) {
      guard++;
      const px = (Math.random() * 2 - 1) * a.hw;
      const py = (Math.random() * 2 - 1) * a.hh;
      if (a.query(px, py, this.r + 8) || !a.inside(px, py)) continue;
      if (this.partOverlap(px, py, this.r + 10) > 0) continue;
      let ok = true;
      for (const q of placed) {
        const dx = q[0] - px;
        const dy = q[1] - py;
        if (dx * dx + dy * dy < (this.D + 3) * (this.D + 3)) {
          ok = false;
          break;
        }
      }
      if (ok) placed.push([px, py]);
    }
    for (const q of placed) this.addBall(q[0], q[1], Math.floor(Math.random() * 8), 0);
    this.maxBalls = this.n;
  }

  private addBall(x: number, y: number, c: number, imm: number) {
    const i = this.n++;
    const ang = Math.random() * Math.PI * 2;
    const sp = this.live.speed * (0.85 + Math.random() * 0.3);
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = Math.cos(ang) * sp;
    this.vy[i] = Math.sin(ang) * sp;
    this.col[i] = c;
    this.imm[i] = imm;
    this.crush[i] = 0;
    this.sq[i] = 0;
    this.sqa[i] = 0;
    this.dead[i] = 0;
    this.ccnt[i] = 0;
  }

  private partOverlap(px: number, py: number, rad: number): number {
    let s = 0;
    for (const p of this.machine.parts) {
      for (const pr of p.prims) {
        const dx = px - pr.wbx;
        const dy = py - pr.wby;
        const rr = pr.br + rad;
        if (dx * dx + dy * dy > rr * rr) continue;
        if (collidePrim(pr, px, py, rad)) s += hit.pen;
      }
    }
    return s;
  }

  /* ------------------------------------------------------------ */

  advance(dtReal: number, speedScale: number) {
    // budgeted fixed-step loop: never spirals out of control
    const total = Math.min(dtReal, 0.05) * speedScale;
    let acc = total;
    const t0 = performance.now();
    let steps = 0;
    while (acc >= DT && steps < 14) {
      this.step();
      acc -= DT;
      steps++;
      if (performance.now() - t0 > 13) break;
    }
  }

  step() {
    if (this.state === 'done') {
      this.doneT += DT;
      return;
    }
    if (this.state === 'burst') {
      this.stepBurst(DT);
      return;
    }
    const dt = DT;
    const live = this.live;
    const n = this.n;
    this.t += dt;
    this.mt += dt * live.machineSpeed;
    for (const p of this.machine.parts) p.update(this.mt, dt);

    const g = live.gravity;
    for (let i = 0; i < n; i++) {
      this.vy[i] += g * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      if (this.imm[i] > 0) this.imm[i] -= dt;
    }

    this.buildGrid();
    for (let it = 0; it < ITERS; it++) {
      const fin = it === ITERS - 1;
      if (fin) {
        this.npx.fill(0, 0, n);
        this.npy.fill(0, 0, n);
        this.ccnt.fill(0, 0, n);
      }
      this.ballPairs(fin);
      this.solids(fin);
    }
    this.regulate(dt);
    this.evaluateCrush(dt);
    this.processPops();
    this.releasePending();
    this.checkBurst();

    this.shake *= 0.9;
    this.flash *= 0.93;
    const tl = Math.min(1, this.pinchedNow / 6);
    this.load += (tl - this.load) * 0.06;
  }

  /* ------------------------------------------------------------ */

  private buildGrid() {
    const n = this.n;
    const cs = this.cellStart;
    cs.fill(0);
    const inv = 1 / this.D;
    for (let i = 0; i < n; i++) {
      let cx = Math.floor((this.x[i] - this.gx0) * inv);
      let cy = Math.floor((this.y[i] - this.gy0) * inv);
      cx = cx < 0 ? 0 : cx >= this.gw ? this.gw - 1 : cx;
      cy = cy < 0 ? 0 : cy >= this.gh ? this.gh - 1 : cy;
      const c = cy * this.gw + cx;
      this.cellOf[i] = c;
      cs[c + 1]++;
    }
    for (let c = 0; c < this.gw * this.gh; c++) cs[c + 1] += cs[c];
    const fillPos = new Int32Array(cs.subarray(0, this.gw * this.gh));
    for (let i = 0; i < n; i++) this.order[fillPos[this.cellOf[i]]++] = i;
  }

  private ballPairs(fin: boolean) {
    const { x, y, vx, vy, npx, npy, order } = this;
    const cs = this.cellStart;
    const gw = this.gw;
    const gh = this.gh;
    const D = this.D;
    const D2 = D * D;
    const e = 0.96;
    const stiff = 0.5 * 0.9;
    const fdx = [1, -1, 0, 1];
    const fdy = [0, 1, 1, 1];

    const pair = (i: number, j: number) => {
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      const d2 = dx * dx + dy * dy;
      if (d2 >= D2) return;
      let d = Math.sqrt(d2);
      let nx: number;
      let ny: number;
      if (d < 1e-4) {
        const a = Math.random() * 6.2831853;
        nx = Math.cos(a);
        ny = Math.sin(a);
        d = 0;
      } else {
        nx = dx / d;
        ny = dy / d;
      }
      const pen = D - d;
      const c = pen * stiff;
      x[i] -= nx * c;
      y[i] -= ny * c;
      x[j] += nx * c;
      y[j] += ny * c;
      const rv = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
      if (rv < 0) {
        const k = -(1 + e) * rv * 0.5;
        vx[i] -= k * nx;
        vy[i] -= k * ny;
        vx[j] += k * nx;
        vy[j] += k * ny;
      }
      if (fin) {
        npx[i] -= pen * nx;
        npy[i] -= pen * ny;
        npx[j] += pen * nx;
        npy[j] += pen * ny;
      }
    };

    for (let cy = 0; cy < gh; cy++) {
      for (let cx = 0; cx < gw; cx++) {
        const c = cy * gw + cx;
        const s = cs[c];
        const en = cs[c + 1];
        if (s === en) continue;
        for (let a = s; a < en; a++) {
          const i = order[a];
          for (let b = a + 1; b < en; b++) pair(i, order[b]);
          for (let k = 0; k < 4; k++) {
            const ncx = cx + fdx[k];
            const ncy = cy + fdy[k];
            if (ncx < 0 || ncy < 0 || ncx >= gw || ncy >= gh) continue;
            const c2 = ncy * gw + ncx;
            for (let b = cs[c2]; b < cs[c2 + 1]; b++) pair(i, order[b]);
          }
        }
      }
    }
  }

  private addContact(i: number, nx: number, ny: number, pen: number, kind: number) {
    const k = this.ccnt[i];
    if (k >= 4) return;
    const o = i * 4 + k;
    this.cnx[o] = nx;
    this.cny[o] = ny;
    this.cpn[o] = pen;
    this.ckd[o] = kind;
    this.ccnt[i] = k + 1;
  }

  private solids(fin: boolean) {
    const n = this.n;
    const r = this.r;
    const arena = this.arena;
    const parts = this.machine.parts;
    const ew = 1.0;
    const ep = 0.92;
    for (let i = 0; i < n; i++) {
      let px = this.x[i];
      let py = this.y[i];
      let vxi = this.vx[i];
      let vyi = this.vy[i];

      if (arena.query(px, py, r)) {
        px += hit.nx * hit.pen;
        py += hit.ny * hit.pen;
        const vn = vxi * hit.nx + vyi * hit.ny;
        if (vn < 0) {
          vxi -= (1 + ew) * vn * hit.nx;
          vyi -= (1 + ew) * vn * hit.ny;
        }
        if (fin) this.addContact(i, hit.nx, hit.ny, hit.pen, 0);
      }

      for (let pi = 0; pi < parts.length; pi++) {
        const p = parts[pi];
        const prims = p.prims;
        for (let k = 0; k < prims.length; k++) {
          const pr = prims[k];
          const dx = px - pr.wbx;
          const dy = py - pr.wby;
          const rr = pr.br + r;
          if (dx * dx + dy * dy > rr * rr) continue;
          if (collidePrim(pr, px, py, r)) {
            px += hit.nx * hit.pen;
            py += hit.ny * hit.pen;
            const pvx = p.vx - p.w * (hit.py - p.y);
            const pvy = p.vy + p.w * (hit.px - p.x);
            const un = (vxi - pvx) * hit.nx + (vyi - pvy) * hit.ny;
            if (un < 0) {
              vxi -= (1 + ep) * un * hit.nx;
              vyi -= (1 + ep) * un * hit.ny;
            }
            if (fin) this.addContact(i, hit.nx, hit.ny, hit.pen, 1);
          }
        }
      }
      this.x[i] = px;
      this.y[i] = py;
      this.vx[i] = vxi;
      this.vy[i] = vyi;
    }
  }

  private regulate(dt: number) {
    const n = this.n;
    const target = this.live.speed;
    const vmax = Math.min(1500, (0.42 * this.r) / dt);
    const free = Math.abs(this.live.gravity) < 1;
    for (let i = 0; i < n; i++) {
      let sp = Math.hypot(this.vx[i], this.vy[i]);
      if (sp > vmax) {
        const k = vmax / sp;
        this.vx[i] *= k;
        this.vy[i] *= k;
        sp = vmax;
      }
      if (free) {
        if (sp < 1e-3) {
          const a = Math.random() * 6.2831853;
          this.vx[i] = Math.cos(a) * target * 0.6;
          this.vy[i] = Math.sin(a) * target * 0.6;
        } else if (sp < target * 0.75) {
          const k = 1 + 3 * dt;
          this.vx[i] *= k;
          this.vy[i] *= k;
        } else if (sp > target * 1.7) {
          const k = 1 - 3.5 * dt;
          this.vx[i] *= k;
          this.vy[i] *= k;
        }
      }
    }
  }

  private evaluateCrush(dt: number) {
    const n = this.n;
    const D = this.D;
    const tolPx = this.live.tolerance * D;
    const pops = this.popList;
    pops.length = 0;
    let pinched = 0;
    for (let i = 0; i < n; i++) {
      const k = this.ccnt[i];
      let c = 0;
      let ax = 0;
      let ay = 0;
      if (k >= 2) {
        const o = i * 4;
        for (let a = 0; a < k; a++) {
          for (let b = a + 1; b < k; b++) {
            // wall<->wall can never crush
            if (this.ckd[o + a] === 0 && this.ckd[o + b] === 0) continue;
            const dot = this.cnx[o + a] * this.cnx[o + b] + this.cny[o + a] * this.cny[o + b];
            if (dot < -0.5) {
              const cc = Math.min(this.cpn[o + a], this.cpn[o + b]) * (-dot);
              if (cc > c) {
                c = cc;
                ax = this.cnx[o + a] - this.cnx[o + b];
                ay = this.cny[o + a] - this.cny[o + b];
              }
            }
          }
        }
      }
      if (k >= 1) {
        const o = i * 4;
        for (let a = 0; a < k; a++) {
          if (this.ckd[o + a] !== 1 || this.cpn[o + a] < 0.05) continue;
          const comp = -(this.npx[i] * this.cnx[o + a] + this.npy[i] * this.cny[o + a]);
          if (comp > 0) {
            const cc = comp * 0.55;
            if (cc > c) {
              c = cc;
              ax = this.cnx[o + a];
              ay = this.cny[o + a];
            }
          }
        }
      }
      const tq = Math.min(1, c / (D * 0.5));
      this.sq[i] += (tq - this.sq[i]) * 0.45;
      if (c > 0.01) this.sqa[i] = Math.atan2(ay, ax);
      if (c > tolPx * 0.5) pinched++;

      if (c >= tolPx) this.crush[i] += dt;
      else this.crush[i] = Math.max(0, this.crush[i] - dt * 2);
      // Immunity only protects newborns from the *timed* rule. A ball that is
      // physically flattened (>60% of its diameter) or pushed through a wall
      // is always crushed - nothing can survive that.
      const hard = c >= 0.6 * D;
      if (hard || (this.imm[i] <= 0 && this.crush[i] >= 0.012)) pops.push(i);
    }
    this.pinchedNow = pinched;
  }

  private spotScore(cx: number, cy: number, extra: number[][]): number {
    const r = this.r;
    const D = this.D;
    let s = 0;
    if (this.arena.query(cx, cy, r + 1)) s += hit.pen * 40 + 10;
    const ov = this.partOverlap(cx, cy, r + 1);
    if (ov > 0) s += ov * 40 + 10;
    const inv = 1 / D;
    const gx = Math.floor((cx - this.gx0) * inv);
    const gy = Math.floor((cy - this.gy0) * inv);
    for (let yy = gy - 1; yy <= gy + 1; yy++) {
      if (yy < 0 || yy >= this.gh) continue;
      for (let xx = gx - 1; xx <= gx + 1; xx++) {
        if (xx < 0 || xx >= this.gw) continue;
        const c = yy * this.gw + xx;
        for (let b = this.cellStart[c]; b < this.cellStart[c + 1]; b++) {
          const j = this.order[b];
          if (this.dead[j]) continue;
          const dx = this.x[j] - cx;
          const dy = this.y[j] - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < D * D) s += D - Math.sqrt(d2);
        }
      }
    }
    for (const q of extra) {
      const dx = q[0] - cx;
      const dy = q[1] - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < D * D) s += D - Math.sqrt(d2);
    }
    return s;
  }

  /** Looks for a free spot near (px,py), then anywhere. Returns [x, y, score]. */
  private findSpot(px: number, py: number, extra: number[][], near: number, far: number): number[] {
    const r = this.r;
    let best = Infinity;
    let bx = px;
    let by = py;
    for (let k = 0; k < near; k++) {
      const a = Math.random() * 6.2831853;
      const rad = r * (0.15 + 2.4 * Math.random() * (1 + k * 0.14));
      const cx = px + Math.cos(a) * rad;
      const cy = py + Math.sin(a) * rad;
      const s = this.spotScore(cx, cy, extra);
      if (s < best) {
        best = s;
        bx = cx;
        by = cy;
        if (s <= 0.01) return [bx, by, best];
      }
    }
    const ar = this.arena;
    for (let k = 0; k < far; k++) {
      const cx = (Math.random() * 2 - 1) * ar.hw;
      const cy = (Math.random() * 2 - 1) * ar.hh;
      if (!ar.inside(cx, cy)) continue;
      const s = this.spotScore(cx, cy, extra);
      if (s < best) {
        best = s;
        bx = cx;
        by = cy;
        if (s <= 0.01) break;
      }
    }
    return [bx, by, best];
  }

  private releasePending() {
    if (this.pending.length === 0) {
      this.pendingT = 0;
      return;
    }
    this.pendingT += DT;
    if (this.n >= MAXB - 8) return;
    const born: number[][] = [];
    const tries = Math.min(5, this.pending.length);
    for (let k = 0; k < tries; k++) {
      const q = this.pending.shift()!;
      const spot = this.findSpot(q[0], q[1], born, 10, 40);
      if (spot[2] <= this.D * 0.35) {
        born.push([spot[0], spot[1], q[2]]);
        this.addBall(spot[0], spot[1], q[2], 0.28);
        this.spawned++;
      } else this.pending.push(q);
    }
    if (this.n > this.maxBalls) this.maxBalls = this.n;
  }

  private processPops() {
    const pops = this.popList;
    if (pops.length === 0) return;
    const copies = Math.max(1, Math.round(this.live.copies));
    const born: number[][] = []; // x, y, colour
    for (const i of pops) {
      this.dead[i] = 1;
      this.pops++;
    }
    for (const i of pops) {
      if (this.n - pops.length + born.length + copies > MAXB - 4) break;
      const px = this.x[i];
      const py = this.y[i];
      this.events.push({ x: px, y: py, c: this.col[i], n: copies });
      for (let c = 0; c < copies; c++) {
        const col = c === 0 ? this.col[i] : Math.floor(Math.random() * 8);
        const spot = this.findSpot(px, py, born, 26, 70);
        if (spot[2] <= this.D * 0.6) born.push([spot[0], spot[1], col]);
        else this.pending.push([px, py, col]); // no room: waits until the machine opens up
      }
    }
    // remove dead (descending swap-remove)
    const sorted = pops.slice().sort((a, b) => b - a);
    for (const i of sorted) {
      const last = this.n - 1;
      if (i !== last) {
        this.x[i] = this.x[last];
        this.y[i] = this.y[last];
        this.vx[i] = this.vx[last];
        this.vy[i] = this.vy[last];
        this.col[i] = this.col[last];
        this.imm[i] = this.imm[last];
        this.crush[i] = this.crush[last];
        this.sq[i] = this.sq[last];
        this.sqa[i] = this.sqa[last];
        this.dead[i] = this.dead[last];
      }
      this.dead[last] = 0;
      this.n--;
    }
    for (const q of born) {
      this.addBall(q[0], q[1], q[2], 0.28);
      this.spawned++;
    }
    this.shake = Math.min(14, this.shake + pops.length * 0.9);
    if (this.n > this.maxBalls) this.maxBalls = this.n;
  }

  private checkBurst() {
    const l = this.live;
    let burst = false;
    const eff = this.n + this.pending.length;
    const effFill = (eff * Math.PI * this.r * this.r) / this.arena.area;
    if (this.n >= MAXB - 12) burst = true;
    if (l.burstMode === 'auto') {
      // doesn't fit any more: fill limit reached or copies keep waiting for room
      if (effFill >= l.burstFill || this.pendingT > 9) burst = true;
    } else if (l.burstMode === 'count') {
      if (eff >= l.burstCount) burst = true;
    } else if (this.t >= l.burstTime) burst = true;
    if (burst) this.startBurst();
  }

  startBurst() {
    if (this.state !== 'run') return;
    this.state = 'burst';
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.burstT = 0;
    this.burstFlag = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.flash = 1;
    this.shake = 42;
    for (const p of this.machine.parts) p.freeze();
    // blast the balls outwards
    for (let i = 0; i < this.n; i++) {
      let dx = this.x[i];
      let dy = this.y[i];
      let d = Math.hypot(dx, dy);
      if (d < 1) {
        const a = Math.random() * 6.2831853;
        dx = Math.cos(a);
        dy = Math.sin(a);
        d = 1;
      }
      const sp = 450 + Math.random() * 950;
      this.vx[i] = this.vx[i] * 0.3 + (dx / d) * sp;
      this.vy[i] = this.vy[i] * 0.3 + (dy / d) * sp - 150;
    }
    // shatter the rim
    const samples = this.arena.ringSamples(64);
    const m = samples.length;
    for (let i = 0; i < m; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % m];
      const quad = [
        a.x,
        a.y,
        b.x,
        b.y,
        b.x + b.nx * RING_T,
        b.y + b.ny * RING_T,
        a.x + a.nx * RING_T,
        a.y + a.ny * RING_T,
      ];
      let cx = 0;
      let cy = 0;
      for (let k = 0; k < 8; k += 2) {
        cx += quad[k];
        cy += quad[k + 1];
      }
      cx /= 4;
      cy /= 4;
      const pts = quad.map((v, k) => (k % 2 === 0 ? v - cx : v - cy));
      const d = Math.hypot(cx, cy) || 1;
      const sp = 380 + Math.random() * 800;
      this.debris.push({
        pts,
        x: cx,
        y: cy,
        vx: (cx / d) * sp + (Math.random() - 0.5) * 220,
        vy: (cy / d) * sp + (Math.random() - 0.5) * 220 - 200,
        a: 0,
        w: (Math.random() - 0.5) * 12,
      });
    }
  }

  private stepBurst(dt: number) {
    this.burstT += dt;
    this.t += dt;
    const G = 1500;
    for (let i = this.n - 1; i >= 0; i--) {
      this.vy[i] += G * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      if (this.y[i] > 1500 || Math.abs(this.x[i]) > 1200) {
        const last = this.n - 1;
        this.x[i] = this.x[last];
        this.y[i] = this.y[last];
        this.vx[i] = this.vx[last];
        this.vy[i] = this.vy[last];
        this.col[i] = this.col[last];
        this.sq[i] = this.sq[last];
        this.sqa[i] = this.sqa[last];
        this.n--;
      }
    }
    for (const d of this.debris) {
      d.vy += 1200 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.a += d.w * dt;
    }
    this.debris = this.debris.filter((d) => d.y < 1500 && Math.abs(d.x) < 1200);
    this.shake *= 0.96;
    this.flash *= 0.95;
    if (this.burstT > 5 || (this.n === 0 && this.debris.length === 0 && this.burstT > 1)) {
      this.state = 'done';
      this.doneT = 0;
    }
  }
}
