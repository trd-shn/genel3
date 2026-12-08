// Arena = the container ("platform"). Circle is exact; every other shape is a
// polygon baked into a signed distance field so collision is O(1) per ball and
// works for concave shapes (star, heart, cross...) without balls ever leaking.

export const ARENA_SHAPES = [
  'Ring',
  'Oval',
  'Capsule',
  'Square',
  'Rounded square',
  'Triangle',
  'Diamond',
  'Pentagon',
  'Hexagon',
  'Octagon',
  'Star',
  'Heart',
  'Cross',
  'Flower',
  'Cog',
  'Shield',
  'Drop',
  'Arch',
  'Clover',
] as const;
export type ArenaShape = (typeof ARENA_SHAPES)[number];

type P = [number, number];

function polar(n: number, rf: (t: number) => number, rot = -Math.PI / 2): P[] {
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const t = rot + (i / n) * Math.PI * 2;
    const r = rf(t - rot);
    pts.push([Math.cos(t) * r, Math.sin(t) * r]);
  }
  return pts;
}

function regular(n: number, r = 1): P[] {
  return polar(n, () => r);
}

function shapePoints(shape: ArenaShape): P[] {
  switch (shape) {
    case 'Oval':
      return polar(120, (t) => 1 / Math.sqrt((Math.sin(t) / 0.8) ** 2 + Math.cos(t) ** 2));
    case 'Capsule': {
      const pts: P[] = [];
      const w = 0.62, h = 0.4;
      for (let i = 0; i <= 30; i++) {
        const a = Math.PI + (i / 30) * Math.PI;
        pts.push([Math.cos(a) * w, -h + Math.sin(a) * w]);
      }
      for (let i = 0; i <= 30; i++) {
        const a = (i / 30) * Math.PI;
        pts.push([Math.cos(a) * w, h + Math.sin(a) * w]);
      }
      return pts;
    }
    case 'Square':
      return [[-0.86, -0.86], [0.86, -0.86], [0.86, 0.86], [-0.86, 0.86]];
    case 'Rounded square':
      return polar(120, (t) => {
        const c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
        return 0.92 / Math.pow(c ** 4 + s ** 4, 0.25);
      });
    case 'Triangle':
      return regular(3, 1.12).map(([x, y]) => [x, y + 0.18] as P);
    case 'Diamond':
      return [[0, -1], [0.82, 0], [0, 1], [-0.82, 0]];
    case 'Pentagon':
      return regular(5, 1).map(([x, y]) => [x, y + 0.05] as P);
    case 'Hexagon':
      return regular(6, 1);
    case 'Octagon':
      return polar(8, () => 1, -Math.PI / 2 + Math.PI / 8);
    case 'Star': {
      const pts: P[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? 1.05 : 0.62;
        pts.push([Math.cos(a) * r, Math.sin(a) * r + 0.06]);
      }
      return pts;
    }
    case 'Heart': {
      const pts: P[] = [];
      for (let i = 0; i < 140; i++) {
        const t = (i / 140) * Math.PI * 2;
        const x = 16 * Math.sin(t) ** 3;
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push([x / 16.5, y / 16.5 + 0.1]);
      }
      return pts;
    }
    case 'Cross': {
      const a = 0.36, b = 0.95;
      return [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]];
    }
    case 'Flower':
      return polar(180, (t) => 0.86 + 0.12 * Math.cos(6 * t));
    case 'Cog':
      return polar(200, (t) => {
        const s = Math.sin(10 * t);
        return 0.86 + 0.08 * Math.tanh(4 * s);
      });
    case 'Shield': {
      const pts: P[] = [];
      pts.push([-0.85, -0.85], [0.85, -0.85]);
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        // right side curving to bottom point
        const x = 0.85 * (1 - u * u);
        const y = -0.85 + u * 1.9 + 0 * x;
        pts.push([x, y]);
      }
      for (let i = 23; i >= 1; i--) {
        const u = i / 24;
        pts.push([-0.85 * (1 - u * u), -0.85 + u * 1.9]);
      }
      return pts;
    }
    case 'Drop': {
      const pts: P[] = [];
      for (let i = 0; i < 140; i++) {
        const t = (i / 140) * Math.PI * 2;
        pts.push([0.92 * Math.sin(t) * Math.sin(t / 2), -Math.cos(t) * 0.97 + 0.03]);
      }
      return pts;
    }
    case 'Arch': {
      const pts: P[] = [];
      const w = 0.8;
      for (let i = 0; i <= 40; i++) {
        const a = Math.PI + (i / 40) * Math.PI;
        pts.push([Math.cos(a) * w, -0.15 + Math.sin(a) * w]);
      }
      pts.push([w, 0.92], [-w, 0.92]);
      return pts;
    }
    case 'Clover':
      return polar(200, (t) => 0.72 + 0.26 * Math.abs(Math.cos(2 * t)));
    default:
      return [];
  }
}

export class Arena {
  shape: ArenaShape;
  cx: number;
  cy: number;
  R: number;
  pts: P[] = []; // world polygon (empty for circle)
  area: number;
  private grid: Float32Array | null = null;
  private gx0 = 0;
  private gy0 = 0;
  private gw = 0;
  private gh = 0;
  private cell = 4;
  /** rotation of the shape about its centre (radians) */
  rot = 0;
  private rc = 1;
  private rs = 0;
  setRot(a: number) {
    this.rot = a;
    this.rc = Math.cos(a);
    this.rs = Math.sin(a);
  }

  constructor(shape: ArenaShape, cx: number, cy: number, R: number) {
    this.shape = shape;
    this.cx = cx;
    this.cy = cy;
    this.R = R;
    if (shape === 'Ring') {
      this.area = Math.PI * R * R;
      // used only for drawing / bursting
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        this.pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]);
      }
    } else {
      this.pts = shapePoints(shape).map(([x, y]) => [cx + x * R, cy + y * R] as P);
      let A = 0;
      for (let i = 0; i < this.pts.length; i++) {
        const [x1, y1] = this.pts[i];
        const [x2, y2] = this.pts[(i + 1) % this.pts.length];
        A += x1 * y2 - x2 * y1;
      }
      this.area = Math.abs(A) / 2;
      this.bake();
    }
  }

  private exactSdf(x: number, y: number) {
    const pts = this.pts;
    let minD = Infinity;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      const ex = xi - xj, ey = yi - yj;
      const l2 = ex * ex + ey * ey;
      let t = l2 > 0 ? ((x - xj) * ex + (y - yj) * ey) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - (xj + ex * t), dy = y - (yj + ey * t);
      const d = dx * dx + dy * dy;
      if (d < minD) minD = d;
    }
    const d = Math.sqrt(minD);
    return inside ? d : -d;
  }

  private bake() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of this.pts) {
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
    const pad = 24;
    this.gx0 = minX - pad;
    this.gy0 = minY - pad;
    this.gw = Math.ceil((maxX - minX + pad * 2) / this.cell) + 1;
    this.gh = Math.ceil((maxY - minY + pad * 2) / this.cell) + 1;
    const g = new Float32Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) {
      for (let i = 0; i < this.gw; i++) {
        g[j * this.gw + i] = this.exactSdf(this.gx0 + i * this.cell, this.gy0 + j * this.cell);
      }
    }
    this.grid = g;
  }

  /** Signed distance: positive inside the arena. */
  sdf(x: number, y: number): number {
    if (!this.grid) {
      const dx = x - this.cx, dy = y - this.cy;
      return this.R - Math.sqrt(dx * dx + dy * dy);
    }
    if (this.rs !== 0) {
      const dx = x - this.cx, dy = y - this.cy;
      x = this.cx + dx * this.rc + dy * this.rs;
      y = this.cy - dx * this.rs + dy * this.rc;
    }
    let fx = (x - this.gx0) / this.cell;
    let fy = (y - this.gy0) / this.cell;
    if (fx < 0 || fy < 0 || fx >= this.gw - 1 || fy >= this.gh - 1) {
      fx = Math.max(0, Math.min(this.gw - 1.001, fx));
      fy = Math.max(0, Math.min(this.gh - 1.001, fy));
      return Math.min(-1, this.sample(fx, fy));
    }
    return this.sample(fx, fy);
  }

  private sample(fx: number, fy: number) {
    const i = fx | 0, j = fy | 0;
    const tx = fx - i, ty = fy - j;
    const g = this.grid!, w = this.gw;
    const a = g[j * w + i], b = g[j * w + i + 1], c = g[(j + 1) * w + i], d = g[(j + 1) * w + i + 1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }

  /** Inward unit normal at (x,y). Writes into out. */
  normal(x: number, y: number, out: { x: number; y: number }) {
    if (!this.grid) {
      const dx = this.cx - x, dy = this.cy - y;
      const l = Math.sqrt(dx * dx + dy * dy) || 1;
      out.x = dx / l;
      out.y = dy / l;
      return;
    }
    const e = 1.5;
    const gx = this.sdf(x + e, y) - this.sdf(x - e, y);
    const gy = this.sdf(x, y + e) - this.sdf(x, y - e);
    const l = Math.sqrt(gx * gx + gy * gy);
    if (l < 1e-6) {
      const dx = this.cx - x, dy = this.cy - y;
      const l2 = Math.sqrt(dx * dx + dy * dy) || 1;
      out.x = dx / l2;
      out.y = dy / l2;
    } else {
      out.x = gx / l;
      out.y = gy / l;
    }
  }

  /** Distance from (ox,oy) along unit dir to the wall (sphere tracing). */
  ray(ox: number, oy: number, dx: number, dy: number): number {
    let t = 0;
    for (let k = 0; k < 400; k++) {
      const d = this.sdf(ox + dx * t, oy + dy * t);
      if (d < 0.4) return t;
      t += Math.max(d * 0.9, 0.4);
      if (t > this.R * 3) break;
    }
    return t;
  }

  randomPoint(rnd: () => number, margin: number): [number, number] | null {
    for (let k = 0; k < 30; k++) {
      const x = this.cx + (rnd() * 2 - 1) * this.R * 1.1;
      const y = this.cy + (rnd() * 2 - 1) * this.R * 1.1;
      if (this.sdf(x, y) > margin) return [x, y];
    }
    return null;
  }

  /** Outline points in world space including the current rotation. */
  worldPts(): [number, number][] {
    if (this.rs === 0) return this.pts;
    return this.pts.map(([x, y]) => {
      const dx = x - this.cx, dy = y - this.cy;
      return [this.cx + dx * this.rc - dy * this.rs, this.cy + dx * this.rs + dy * this.rc] as [number, number];
    });
  }

  path(g: CanvasRenderingContext2D, inset = 0) {
    g.beginPath();
    if (this.shape === 'Ring') {
      g.arc(this.cx, this.cy, this.R + inset, 0, Math.PI * 2);
      return;
    }
    if (this.rs !== 0) {
      g.save();
      g.translate(this.cx, this.cy);
      g.rotate(this.rot);
      g.translate(-this.cx, -this.cy);
      this.pathRaw(g, inset);
      g.restore();
      return;
    }
    this.pathRaw(g, inset);
  }

  private pathRaw(g: CanvasRenderingContext2D, inset: number) {
    if (inset === 0) {
      this.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    } else {
      const s = (this.R + inset) / this.R;
      this.pts.forEach(([x, y], i) => {
        const px = this.cx + (x - this.cx) * s, py = this.cy + (y - this.cy) * s;
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      });
    }
    g.closePath();
  }
}
