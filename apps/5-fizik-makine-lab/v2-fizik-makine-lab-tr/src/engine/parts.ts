// Kinematic machine parts: convex polygons or circles moved by the machine.
// Velocities are derived from pose changes so balls get correct impulses.

export type V2 = [number, number];

export function convexHull(pts: V2[]): V2[] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: V2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 1e-9) lower.pop();
    lower.push(q);
  }
  const upper: V2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 1e-9) upper.pop();
    upper.push(q);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

export class Part {
  n = 0;
  lx: Float64Array;
  ly: Float64Array;
  wx: Float64Array;
  wy: Float64Array;
  nx: Float64Array;
  ny: Float64Array;
  circle: boolean;
  cr: number;
  br = 0; // bounding radius
  x = 0;
  y = 0;
  a = 0;
  px = 0;
  py = 0;
  pa = 0;
  vx = 0;
  vy = 0;
  w = 0;
  team = -1;
  visible = true;
  started = false;
  bounds = { x0: 0, y0: 0, x1: 0, y1: 0 };
  tag = '';

  constructor(verts: V2[] | null, circleR = 0) {
    this.circle = !verts;
    this.cr = circleR;
    const v = verts ? convexHull(verts) : [];
    this.n = v.length;
    this.lx = new Float64Array(v.map((p) => p[0]));
    this.ly = new Float64Array(v.map((p) => p[1]));
    this.wx = new Float64Array(this.n);
    this.wy = new Float64Array(this.n);
    this.nx = new Float64Array(this.n);
    this.ny = new Float64Array(this.n);
    if (this.circle) {
      this.br = circleR;
      this.bounds = { x0: -circleR, y0: -circleR, x1: circleR, y1: circleR };
    } else {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < this.n; i++) {
        this.br = Math.max(this.br, Math.hypot(this.lx[i], this.ly[i]));
        x0 = Math.min(x0, this.lx[i]); y0 = Math.min(y0, this.ly[i]);
        x1 = Math.max(x1, this.lx[i]); y1 = Math.max(y1, this.ly[i]);
      }
      this.bounds = { x0, y0, x1, y1 };
    }
  }

  set(x: number, y: number, a: number) {
    this.x = x;
    this.y = y;
    this.a = a;
  }

  /** Called once per substep after the machine posed the part. */
  commit(h: number) {
    if (!this.started) {
      this.px = this.x; this.py = this.y; this.pa = this.a;
      this.started = true;
    }
    this.vx = (this.x - this.px) / h;
    this.vy = (this.y - this.py) / h;
    let da = this.a - this.pa;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    this.w = da / h;
    this.px = this.x; this.py = this.y; this.pa = this.a;
    if (this.circle) return;
    const c = Math.cos(this.a), s = Math.sin(this.a);
    let cxs = 0, cys = 0;
    for (let i = 0; i < this.n; i++) {
      this.wx[i] = this.x + this.lx[i] * c - this.ly[i] * s;
      this.wy[i] = this.y + this.lx[i] * s + this.ly[i] * c;
      cxs += this.wx[i]; cys += this.wy[i];
    }
    cxs /= this.n; cys /= this.n;
    for (let i = 0; i < this.n; i++) {
      const j = (i + 1) % this.n;
      const ex = this.wx[j] - this.wx[i], ey = this.wy[j] - this.wy[i];
      const l = Math.hypot(ex, ey) || 1;
      let nx = ey / l, ny = -ex / l;
      const mx = (this.wx[i] + this.wx[j]) / 2 - cxs, my = (this.wy[i] + this.wy[j]) / 2 - cys;
      if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
      this.nx[i] = nx; this.ny[i] = ny;
    }
  }

  /** World-space vertices for an arbitrary pose (used for fitting). */
  vertsAt(x: number, y: number, a: number): V2[] {
    const c = Math.cos(a), s = Math.sin(a);
    if (this.circle) {
      const out: V2[] = [];
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2;
        out.push([x + Math.cos(t) * this.cr, y + Math.sin(t) * this.cr]);
      }
      return out;
    }
    const out: V2[] = [];
    for (let i = 0; i < this.n; i++) out.push([x + this.lx[i] * c - this.ly[i] * s, y + this.lx[i] * s + this.ly[i] * c]);
    return out;
  }

  localPath(g: CanvasRenderingContext2D) {
    g.beginPath();
    if (this.circle) {
      g.arc(0, 0, this.cr, 0, Math.PI * 2);
      return;
    }
    for (let i = 0; i < this.n; i++) {
      if (i) g.lineTo(this.lx[i], this.ly[i]);
      else g.moveTo(this.lx[i], this.ly[i]);
    }
    g.closePath();
  }
}

/** Result buffer for ball-vs-part contact. */
export const hit = { pen: 0, nx: 0, ny: 0, cx: 0, cy: 0 };

/** Ball (x,y,r) vs part. Returns true and fills `hit` (normal points from part to ball). */
export function collidePart(p: Part, x: number, y: number, r: number): boolean {
  const dx = x - p.x, dy = y - p.y;
  const lim = p.br + r;
  if (dx * dx + dy * dy > lim * lim) return false;
  if (p.circle) {
    const d = Math.sqrt(dx * dx + dy * dy);
    const pen = p.cr + r - d;
    if (pen <= 0) return false;
    const inv = d > 1e-9 ? 1 / d : 0;
    hit.nx = d > 1e-9 ? dx * inv : 0;
    hit.ny = d > 1e-9 ? dy * inv : -1;
    hit.pen = pen;
    hit.cx = p.x + hit.nx * p.cr;
    hit.cy = p.y + hit.ny * p.cr;
    return true;
  }
  let maxSep = -Infinity, mi = 0;
  const n = p.n;
  for (let i = 0; i < n; i++) {
    const sep = (x - p.wx[i]) * p.nx[i] + (y - p.wy[i]) * p.ny[i];
    if (sep > r) return false;
    if (sep > maxSep) { maxSep = sep; mi = i; }
  }
  if (maxSep <= 0) {
    // centre inside polygon: push out along least-penetration face
    hit.nx = p.nx[mi]; hit.ny = p.ny[mi];
    hit.pen = r - maxSep;
    hit.cx = x - hit.nx * maxSep; hit.cy = y - hit.ny * maxSep;
    return true;
  }
  // centre outside: find closest point among faces with positive separation
  let best = Infinity, bx = 0, by = 0;
  for (let i = 0; i < n; i++) {
    const sep = (x - p.wx[i]) * p.nx[i] + (y - p.wy[i]) * p.ny[i];
    if (sep <= 0) continue;
    const j = (i + 1) % n;
    const ax = p.wx[i], ay = p.wy[i];
    const ex = p.wx[j] - ax, ey = p.wy[j] - ay;
    const l2 = ex * ex + ey * ey;
    let t = l2 > 0 ? ((x - ax) * ex + (y - ay) * ey) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + ex * t, qy = ay + ey * t;
    const d2 = (x - qx) * (x - qx) + (y - qy) * (y - qy);
    if (d2 < best) { best = d2; bx = qx; by = qy; }
  }
  const d = Math.sqrt(best);
  if (d >= r) return false;
  hit.nx = (x - bx) / d; hit.ny = (y - by) / d;
  hit.pen = r - d;
  hit.cx = bx; hit.cy = by;
  return true;
}
