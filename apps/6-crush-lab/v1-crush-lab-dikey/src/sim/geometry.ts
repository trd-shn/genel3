// Geometry + collision primitives for the crushing-machine simulator.
// Coordinates: x right, y down, origin = arena centre.

export interface Vec {
  x: number;
  y: number;
}

/** Scratch output of the last successful collision query (avoids allocations). */
export const hit = { nx: 0, ny: 0, pen: 0, px: 0, py: 0 };

export const RING_T = 26; // visual thickness of the arena rim (outside the collision boundary)

/* ------------------------------------------------------------------ */
/* Primitives owned by moving machine parts                            */
/* ------------------------------------------------------------------ */

export interface Prim {
  kind: 0 | 1; // 0 = capsule, 1 = convex polygon
  l: number[]; // local coords
  w: number[]; // world coords
  r: number; // capsule radius
  bx: number;
  by: number;
  br: number; // local bounding circle
  wbx: number;
  wby: number;
  nx: number[]; // world outward edge normals (polygon)
  ny: number[];
}

export function makeCap(x1: number, y1: number, x2: number, y2: number, r: number): Prim {
  const bx = (x1 + x2) / 2;
  const by = (y1 + y2) / 2;
  return {
    kind: 0,
    l: [x1, y1, x2, y2],
    w: [x1, y1, x2, y2],
    r,
    bx,
    by,
    br: Math.hypot(x2 - x1, y2 - y1) / 2 + r,
    wbx: bx,
    wby: by,
    nx: [],
    ny: [],
  };
}

export function makePoly(pts: number[][]): Prim {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const p = area < 0 ? pts.slice().reverse() : pts;
  const l: number[] = [];
  let cx = 0;
  let cy = 0;
  for (const q of p) {
    l.push(q[0], q[1]);
    cx += q[0];
    cy += q[1];
  }
  cx /= p.length;
  cy /= p.length;
  let br = 0;
  for (const q of p) br = Math.max(br, Math.hypot(q[0] - cx, q[1] - cy));
  return {
    kind: 1,
    l,
    w: l.slice(),
    r: 0,
    bx: cx,
    by: cy,
    br,
    wbx: cx,
    wby: cy,
    nx: new Array(p.length).fill(0),
    ny: new Array(p.length).fill(0),
  };
}

export function transformPrim(p: Prim, px: number, py: number, a: number) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const n = p.l.length / 2;
  for (let i = 0; i < n; i++) {
    const lx = p.l[2 * i];
    const ly = p.l[2 * i + 1];
    p.w[2 * i] = px + c * lx - s * ly;
    p.w[2 * i + 1] = py + s * lx + c * ly;
  }
  p.wbx = px + c * p.bx - s * p.by;
  p.wby = py + s * p.bx + c * p.by;
  if (p.kind === 1) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ex = p.w[2 * j] - p.w[2 * i];
      const ey = p.w[2 * j + 1] - p.w[2 * i + 1];
      const len = Math.hypot(ex, ey) || 1;
      p.nx[i] = ey / len;
      p.ny[i] = -ex / len;
    }
  }
}

function collideCap(p: Prim, bx: number, by: number, br: number): boolean {
  const ax = p.w[0];
  const ay = p.w[1];
  const cx = p.w[2] - ax;
  const cy = p.w[3] - ay;
  const l2 = cx * cx + cy * cy;
  let t = l2 > 0 ? ((bx - ax) * cx + (by - ay) * cy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + cx * t;
  const qy = ay + cy * t;
  const dx = bx - qx;
  const dy = by - qy;
  const d2 = dx * dx + dy * dy;
  const R = br + p.r;
  if (d2 >= R * R) return false;
  const d = Math.sqrt(d2);
  let nx: number;
  let ny: number;
  if (d < 1e-6) {
    const ln = Math.sqrt(l2) || 1;
    nx = -cy / ln;
    ny = l2 > 0 ? cx / ln : 1;
    if (l2 === 0) nx = 0;
  } else {
    nx = dx / d;
    ny = dy / d;
  }
  hit.nx = nx;
  hit.ny = ny;
  hit.pen = R - d;
  hit.px = qx + nx * p.r;
  hit.py = qy + ny * p.r;
  return true;
}

function collidePoly(p: Prim, bx: number, by: number, br: number): boolean {
  const n = p.l.length / 2;
  let best = -Infinity;
  let bi = 0;
  for (let i = 0; i < n; i++) {
    const s = p.nx[i] * (bx - p.w[2 * i]) + p.ny[i] * (by - p.w[2 * i + 1]);
    if (s > best) {
      best = s;
      bi = i;
    }
  }
  if (best >= br) return false;
  if (best <= 0) {
    hit.nx = p.nx[bi];
    hit.ny = p.ny[bi];
    hit.pen = br - best;
    hit.px = bx - hit.nx * best;
    hit.py = by - hit.ny * best;
    return true;
  }
  const j = (bi + 1) % n;
  const ax = p.w[2 * bi];
  const ay = p.w[2 * bi + 1];
  const ex = p.w[2 * j] - ax;
  const ey = p.w[2 * j + 1] - ay;
  const l2 = ex * ex + ey * ey || 1;
  const t = ((bx - ax) * ex + (by - ay) * ey) / l2;
  if (t < 0 || t > 1) {
    const vx = t < 0 ? ax : p.w[2 * j];
    const vy = t < 0 ? ay : p.w[2 * j + 1];
    const dx = bx - vx;
    const dy = by - vy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= br * br) return false;
    const d = Math.sqrt(d2) || 1e-6;
    hit.nx = dx / d;
    hit.ny = dy / d;
    hit.pen = br - d;
    hit.px = vx;
    hit.py = vy;
    return true;
  }
  hit.nx = p.nx[bi];
  hit.ny = p.ny[bi];
  hit.pen = br - best;
  hit.px = bx - hit.nx * best;
  hit.py = by - hit.ny * best;
  return true;
}

export function collidePrim(p: Prim, bx: number, by: number, br: number): boolean {
  return p.kind === 0 ? collideCap(p, bx, by, br) : collidePoly(p, bx, by, br);
}

/* ------------------------------------------------------------------ */
/* Arena                                                               */
/* ------------------------------------------------------------------ */

export type ShapeId =
  | 'circle'
  | 'square'
  | 'tall'
  | 'hexagon'
  | 'octagon'
  | 'pentagon'
  | 'diamond'
  | 'triangle'
  | 'star'
  | 'heart'
  | 'cross'
  | 'stadium';

export const SHAPES: { id: ShapeId; name: string }[] = [
  { id: 'circle', name: 'Halka' },
  { id: 'square', name: 'Kare' },
  { id: 'tall', name: 'Dikdörtgen' },
  { id: 'hexagon', name: 'Altıgen' },
  { id: 'octagon', name: 'Sekizgen' },
  { id: 'pentagon', name: 'Beşgen' },
  { id: 'diamond', name: 'Elmas' },
  { id: 'triangle', name: 'Üçgen' },
  { id: 'star', name: 'Yıldız' },
  { id: 'heart', name: 'Kalp' },
  { id: 'cross', name: 'Artı' },
  { id: 'stadium', name: 'Kapsül' },
];

function roundPoly(pts: Vec[], rad: number, seg = 6): Vec[] {
  const n = pts.length;
  const out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const d1 = Math.hypot(p0.x - p1.x, p0.y - p1.y);
    const d2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const d = Math.min(rad, d1 * 0.5, d2 * 0.5);
    const ax = p1.x + ((p0.x - p1.x) / d1) * d;
    const ay = p1.y + ((p0.y - p1.y) / d1) * d;
    const bx = p1.x + ((p2.x - p1.x) / d2) * d;
    const by = p1.y + ((p2.y - p1.y) / d2) * d;
    for (let k = 0; k <= seg; k++) {
      const t = k / seg;
      const u = 1 - t;
      out.push({
        x: u * u * ax + 2 * u * t * p1.x + t * t * bx,
        y: u * u * ay + 2 * u * t * p1.y + t * t * by,
      });
    }
  }
  return out;
}

function regular(n: number, rad: number, start: number): Vec[] {
  return Array.from({ length: n }, (_, i) => {
    const a = start + (i / n) * Math.PI * 2;
    return { x: Math.cos(a) * rad, y: Math.sin(a) * rad };
  });
}

function unitShape(id: ShapeId): Vec[] {
  switch (id) {
    case 'circle':
      return regular(128, 1, 0);
    case 'square':
      return roundPoly(
        [
          { x: -1, y: -1 },
          { x: 1, y: -1 },
          { x: 1, y: 1 },
          { x: -1, y: 1 },
        ],
        0.2,
      );
    case 'tall':
      return roundPoly(
        [
          { x: -0.66, y: -1 },
          { x: 0.66, y: -1 },
          { x: 0.66, y: 1 },
          { x: -0.66, y: 1 },
        ],
        0.2,
      );
    case 'hexagon':
      return roundPoly(regular(6, 1, 0), 0.12);
    case 'octagon':
      return roundPoly(regular(8, 1, Math.PI / 8), 0.08);
    case 'pentagon':
      return roundPoly(regular(5, 1, -Math.PI / 2), 0.12);
    case 'diamond':
      return roundPoly(
        [
          { x: 0, y: -1 },
          { x: 0.78, y: 0 },
          { x: 0, y: 1 },
          { x: -0.78, y: 0 },
        ],
        0.14,
      );
    case 'triangle':
      return roundPoly(regular(3, 1, -Math.PI / 2), 0.2);
    case 'star': {
      const pts: Vec[] = [];
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? 1 : 0.52;
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
        pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
      }
      return roundPoly(pts, 0.07, 4);
    }
    case 'heart': {
      const pts: Vec[] = [];
      const N = 120;
      for (let i = 0; i < N; i++) {
        const t = (i / N) * Math.PI * 2;
        pts.push({
          x: 16 * Math.pow(Math.sin(t), 3),
          y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
        });
      }
      return pts;
    }
    case 'cross': {
      const a = 0.36;
      return roundPoly(
        [
          { x: -a, y: -1 },
          { x: a, y: -1 },
          { x: a, y: -a },
          { x: 1, y: -a },
          { x: 1, y: a },
          { x: a, y: a },
          { x: a, y: 1 },
          { x: -a, y: 1 },
          { x: -a, y: a },
          { x: -1, y: a },
          { x: -1, y: -a },
          { x: -a, y: -a },
        ],
        0.13,
        4,
      );
    }
    case 'stadium': {
      const pts: Vec[] = [];
      const w = 0.62;
      const st = 0.38;
      for (let i = 0; i <= 32; i++) {
        const a = Math.PI + (i / 32) * Math.PI;
        pts.push({ x: Math.cos(a) * w, y: -st + Math.sin(a) * w });
      }
      for (let i = 0; i <= 32; i++) {
        const a = (i / 32) * Math.PI;
        pts.push({ x: Math.cos(a) * w, y: st + Math.sin(a) * w });
      }
      return pts;
    }
  }
}

export interface RingSample {
  x: number;
  y: number;
  nx: number; // outward normal
  ny: number;
}

export class Arena {
  pts: Vec[];
  n: number;
  ax: Float64Array;
  ay: Float64Array;
  bx: Float64Array;
  by: Float64Array;
  hw = 0;
  hh = 0;
  area = 0;
  sign = 1;
  inradius = 0;
  // coarse signed distance grid (positive = inside)
  private cell = 10;
  private gx0 = 0;
  private gy0 = 0;
  private gw = 0;
  private gh = 0;
  private gd: Float32Array;

  constructor(id: ShapeId, R: number) {
    const unit = unitShape(id);
    let minx = Infinity;
    let maxx = -Infinity;
    let miny = Infinity;
    let maxy = -Infinity;
    for (const p of unit) {
      minx = Math.min(minx, p.x);
      maxx = Math.max(maxx, p.x);
      miny = Math.min(miny, p.y);
      maxy = Math.max(maxy, p.y);
    }
    const cx = (minx + maxx) / 2;
    const cy = (miny + maxy) / 2;
    const k = R / Math.max((maxx - minx) / 2, (maxy - miny) / 2);
    this.pts = unit.map((p) => ({ x: (p.x - cx) * k, y: (p.y - cy) * k }));
    this.n = this.pts.length;
    this.ax = new Float64Array(this.n);
    this.ay = new Float64Array(this.n);
    this.bx = new Float64Array(this.n);
    this.by = new Float64Array(this.n);
    let a2 = 0;
    for (let i = 0; i < this.n; i++) {
      const a = this.pts[i];
      const b = this.pts[(i + 1) % this.n];
      this.ax[i] = a.x;
      this.ay[i] = a.y;
      this.bx[i] = b.x;
      this.by[i] = b.y;
      a2 += a.x * b.y - b.x * a.y;
      this.hw = Math.max(this.hw, Math.abs(a.x));
      this.hh = Math.max(this.hh, Math.abs(a.y));
    }
    this.sign = a2 >= 0 ? 1 : -1;
    this.area = Math.abs(a2) / 2;

    const m = 4;
    this.gx0 = -this.hw - m * this.cell;
    this.gy0 = -this.hh - m * this.cell;
    this.gw = Math.ceil((2 * this.hw) / this.cell) + 2 * m + 1;
    this.gh = Math.ceil((2 * this.hh) / this.cell) + 2 * m + 1;
    this.gd = new Float32Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) {
      for (let i = 0; i < this.gw; i++) {
        const x = this.gx0 + i * this.cell;
        const y = this.gy0 + j * this.cell;
        const d = this.nearest(x, y);
        this.gd[j * this.gw + i] = this.inside(x, y) ? d : -d;
      }
    }
    this.inradius = Math.max(1, this.nearest(0, 0));
  }

  inside(x: number, y: number): boolean {
    let c = false;
    for (let i = 0, j = this.n - 1; i < this.n; j = i++) {
      const yi = this.ay[i];
      const yj = this.ay[j];
      if (yi > y !== yj > y) {
        const xi = this.ax[i];
        const xj = this.ax[j];
        if (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
    }
    return c;
  }

  private nearest(x: number, y: number): number {
    let best = Infinity;
    for (let i = 0; i < this.n; i++) {
      const ex = this.bx[i] - this.ax[i];
      const ey = this.by[i] - this.ay[i];
      const l2 = ex * ex + ey * ey || 1;
      let t = ((x - this.ax[i]) * ex + (y - this.ay[i]) * ey) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - (this.ax[i] + ex * t);
      const dy = y - (this.ay[i] + ey * t);
      const d2 = dx * dx + dy * dy;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }

  /** Distance from the centre to the boundary along the angle `a`. */
  rayDist(a: number): number {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let best = Infinity;
    for (let i = 0; i < this.n; i++) {
      const ex = this.bx[i] - this.ax[i];
      const ey = this.by[i] - this.ay[i];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = (this.ax[i] * ey - this.ay[i] * ex) / den;
      const u = (this.ax[i] * dy - this.ay[i] * dx) / den;
      if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
    }
    return best === Infinity ? this.hw : best;
  }

  /**
   * Ball-vs-boundary query. Returns true on overlap and fills `hit`
   * (normal always points to the arena interior, pen > 0).
   */
  query(x: number, y: number, r: number): boolean {
    let gi = Math.round((x - this.gx0) / this.cell);
    let gj = Math.round((y - this.gy0) / this.cell);
    gi = gi < 0 ? 0 : gi >= this.gw ? this.gw - 1 : gi;
    gj = gj < 0 ? 0 : gj >= this.gh ? this.gh - 1 : gj;
    const gdv = this.gd[gj * this.gw + gi];
    if (gdv - this.cell * 0.75 > r) return false;

    let best = Infinity;
    let bi = 0;
    let bqx = 0;
    let bqy = 0;
    for (let i = 0; i < this.n; i++) {
      const ex = this.bx[i] - this.ax[i];
      const ey = this.by[i] - this.ay[i];
      const l2 = ex * ex + ey * ey || 1;
      let t = ((x - this.ax[i]) * ex + (y - this.ay[i]) * ey) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = this.ax[i] + ex * t;
      const qy = this.ay[i] + ey * t;
      const dx = x - qx;
      const dy = y - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) {
        best = d2;
        bi = i;
        bqx = qx;
        bqy = qy;
      }
    }
    const d = Math.sqrt(best);
    const ins = gdv > this.cell * 0.75 ? true : this.inside(x, y);
    if (ins) {
      if (d >= r) return false;
      if (d > 1e-6) {
        hit.nx = (x - bqx) / d;
        hit.ny = (y - bqy) / d;
      } else {
        const ex = this.bx[bi] - this.ax[bi];
        const ey = this.by[bi] - this.ay[bi];
        const ln = Math.hypot(ex, ey) || 1;
        hit.nx = (-ey / ln) * this.sign;
        hit.ny = (ex / ln) * this.sign;
      }
      hit.pen = r - d;
    } else {
      if (d > 1e-6) {
        hit.nx = (bqx - x) / d;
        hit.ny = (bqy - y) / d;
      } else {
        const ex = this.bx[bi] - this.ax[bi];
        const ey = this.by[bi] - this.ay[bi];
        const ln = Math.hypot(ex, ey) || 1;
        hit.nx = (-ey / ln) * this.sign;
        hit.ny = (ex / ln) * this.sign;
      }
      hit.pen = r + d;
    }
    hit.px = bqx;
    hit.py = bqy;
    return true;
  }

  /** Evenly spaced boundary samples with outward normals. */
  ringSamples(spacing: number): RingSample[] {
    const out: RingSample[] = [];
    let carry = 0;
    for (let i = 0; i < this.n; i++) {
      const ex = this.bx[i] - this.ax[i];
      const ey = this.by[i] - this.ay[i];
      const len = Math.hypot(ex, ey);
      if (len < 1e-6) continue;
      const nx = (ey / len) * this.sign;
      const ny = (-ex / len) * this.sign;
      let s = carry;
      while (s < len) {
        out.push({ x: this.ax[i] + (ex / len) * s, y: this.ay[i] + (ey / len) * s, nx, ny });
        s += spacing;
      }
      carry = s - len;
    }
    return out;
  }

  path(ctx: CanvasRenderingContext2D) {
    ctx.beginPath();
    ctx.moveTo(this.pts[0].x, this.pts[0].y);
    for (let i = 1; i < this.n; i++) ctx.lineTo(this.pts[i].x, this.pts[i].y);
    ctx.closePath();
  }
}

/* ------------------------------------------------------------------ */
/* Kinematic machine part                                              */
/* ------------------------------------------------------------------ */

export type PalName = 'steel' | 'yellow' | 'orange' | 'red' | 'blue';

export type Vis =
  | { k: 'tube'; pts: number[]; r: number }
  | { k: 'slab'; pts: number[] };

export class Part {
  x = 0;
  y = 0;
  a = 0;
  vx = 0;
  vy = 0;
  w = 0;
  prims: Prim[] = [];
  vis: Vis[] = [];
  decor?: (ctx: CanvasRenderingContext2D, p: Part) => void;
  constructor(
    public pose: (t: number) => [number, number, number],
    public pal: PalName = 'steel',
    public hazard = false,
  ) {}

  tube(pts: number[][], r: number): this {
    for (let i = 0; i < pts.length - 1; i++) {
      this.prims.push(makeCap(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r));
    }
    this.vis.push({ k: 'tube', pts: pts.flat(), r });
    return this;
  }

  slab(pts: number[][]): this {
    this.prims.push(makePoly(pts));
    this.vis.push({ k: 'slab', pts: pts.flat() });
    return this;
  }

  /** Collider only (no drawing). */
  cap(x1: number, y1: number, x2: number, y2: number, r: number): this {
    this.prims.push(makeCap(x1, y1, x2, y2, r));
    return this;
  }

  place(t: number) {
    const [x, y, a] = this.pose(t);
    this.x = x;
    this.y = y;
    this.a = a;
    this.vx = this.vy = this.w = 0;
    this.sync();
    return this;
  }

  update(t: number, dt: number) {
    const [x, y, a] = this.pose(t);
    this.vx = (x - this.x) / dt;
    this.vy = (y - this.y) / dt;
    this.w = (a - this.a) / dt;
    this.x = x;
    this.y = y;
    this.a = a;
    this.sync();
  }

  freeze() {
    this.vx = this.vy = this.w = 0;
  }

  private sync() {
    for (const p of this.prims) transformPrim(p, this.x, this.y, this.a);
  }
}
