import { ArenaShapeId } from '../types/simulation';

export function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ArenaBoundary {
  shape: ArenaShapeId;
  cx: number;
  cy: number;
  radius: number;
  vertices: Point2D[];
  area: number;
  isCircle: boolean;
}

export function buildArenaBoundary(
  shape: ArenaShapeId,
  cx: number,
  cy: number,
  radius: number
): ArenaBoundary {
  if (shape === 'ring') {
    const segs = 64;
    const verts: Point2D[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      verts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
    }
    return {
      shape,
      cx,
      cy,
      radius,
      vertices: verts,
      area: Math.PI * radius * radius,
      isCircle: true,
    };
  }

  const verts: Point2D[] = [];

  if (shape === 'square') {
    const r = radius * 0.92;
    verts.push(
      { x: cx - r, y: cy - r },
      { x: cx + r, y: cy - r },
      { x: cx + r, y: cy + r },
      { x: cx - r, y: cy + r }
    );
  } else if (shape === 'rounded_rect') {
    const w = radius * 0.9;
    const h = radius * 1.15;
    const c = radius * 0.25;
    const corners = [
      { x: cx + w - c, y: cy - h + c, start: -Math.PI / 2 },
      { x: cx + w - c, y: cy + h - c, start: 0 },
      { x: cx - w + c, y: cy + h - c, start: Math.PI / 2 },
      { x: cx - w + c, y: cy - h + c, start: Math.PI },
    ];
    for (const corner of corners) {
      for (let i = 0; i <= 6; i++) {
        const a = corner.start + (i / 6) * (Math.PI / 2);
        verts.push({ x: corner.x + Math.cos(a) * c, y: corner.y + Math.sin(a) * c });
      }
    }
  } else if (shape === 'hexagon' || shape === 'octagon' || shape === 'pentagon' || shape === 'triangle') {
    const n = shape === 'triangle' ? 3 : shape === 'pentagon' ? 5 : shape === 'hexagon' ? 6 : 8;
    const offset = shape === 'triangle' ? -Math.PI / 2 : shape === 'pentagon' ? -Math.PI / 2 : Math.PI / n;
    const scale = shape === 'triangle' ? 1.08 : 1.0;
    for (let i = 0; i < n; i++) {
      const a = offset + (i / n) * Math.PI * 2;
      verts.push({ x: cx + Math.cos(a) * radius * scale, y: cy + Math.sin(a) * radius * scale });
    }
  } else if (shape === 'diamond') {
    const rx = radius * 0.95;
    const ry = radius * 1.12;
    verts.push(
      { x: cx, y: cy - ry },
      { x: cx + rx, y: cy },
      { x: cx, y: cy + ry },
      { x: cx - rx, y: cy }
    );
  } else if (shape === 'star') {
    const points = 5;
    const outerR = radius * 1.06;
    const innerR = radius * 0.56;
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + (i / (points * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? outerR : innerR;
      verts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
  } else if (shape === 'cross') {
    const arm = radius * 0.44;
    const ext = radius * 1.0;
    verts.push(
      { x: cx - arm, y: cy - ext },
      { x: cx + arm, y: cy - ext },
      { x: cx + arm, y: cy - arm },
      { x: cx + ext, y: cy - arm },
      { x: cx + ext, y: cy + arm },
      { x: cx + arm, y: cy + arm },
      { x: cx + arm, y: cy + ext },
      { x: cx - arm, y: cy + ext },
      { x: cx - arm, y: cy + arm },
      { x: cx - ext, y: cy + arm },
      { x: cx - ext, y: cy - arm },
      { x: cx - arm, y: cy - arm }
    );
  } else if (shape === 'heart') {
    const steps = 48;
    const s = radius / 16.5;
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      verts.push({ x: cx + hx * s, y: cy + hy * s + radius * 0.08 });
    }
  } else {
    // oval
    const steps = 48;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      verts.push({ x: cx + Math.cos(a) * radius * 0.86, y: cy + Math.sin(a) * radius * 1.15 });
    }
  }

  // Polygon signed area via shoelace formula
  let area = 0;
  for (let i = 0; i < verts.length; i++) {
    const p1 = verts[i];
    const p2 = verts[(i + 1) % verts.length];
    area += p1.x * p2.y - p2.x * p1.y;
  }

  return {
    shape,
    cx,
    cy,
    radius,
    vertices: verts,
    area: Math.abs(area) * 0.5,
    isCircle: false,
  };
}

export function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { x: number; y: number; t: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return { x: ax, y: ay, t: 0 };
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return { x: ax + t * dx, y: ay + t * dy, t };
}

export function isPointInPolygon(px: number, py: number, verts: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const xi = verts[i].x;
    const yi = verts[i].y;
    const xj = verts[j].x;
    const yj = verts[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Fast spatial hash grid using flat typed arrays for 0-GC collisions at 2,500+ balls
export class SpatialGrid {
  private cellSize: number;
  private cols: number;
  private rows: number;
  private originX: number;
  private originY: number;
  private head: Int32Array;
  private next: Int32Array;

  constructor(originX: number, originY: number, width: number, height: number, cellSize: number, maxBalls = 4000) {
    this.originX = originX;
    this.originY = originY;
    this.cellSize = cellSize;
    this.cols = Math.max(4, Math.ceil(width / cellSize));
    this.rows = Math.max(4, Math.ceil(height / cellSize));
    this.head = new Int32Array(this.cols * this.rows);
    this.next = new Int32Array(maxBalls);
  }

  public clear(ballCount: number, cellSize: number) {
    if (cellSize !== this.cellSize) {
      this.cellSize = cellSize;
    }
    this.head.fill(-1);
    if (ballCount > this.next.length) {
      this.next = new Int32Array(ballCount + 1000);
    }
  }

  public insert(index: number, x: number, y: number) {
    const cx = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.originX) / this.cellSize)));
    const cy = Math.max(0, Math.min(this.rows - 1, Math.floor((y - this.originY) / this.cellSize)));
    const cell = cy * this.cols + cx;
    this.next[index] = this.head[cell];
    this.head[cell] = index;
  }

  public queryNeighbors(x: number, y: number, callback: (otherIdx: number) => void) {
    const cx = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.originX) / this.cellSize)));
    const cy = Math.max(0, Math.min(this.rows - 1, Math.floor((y - this.originY) / this.cellSize)));

    const minX = Math.max(0, cx - 1);
    const maxX = Math.min(this.cols - 1, cx + 1);
    const minY = Math.max(0, cy - 1);
    const maxY = Math.min(this.rows - 1, cy + 1);

    for (let ny = minY; ny <= maxY; ny++) {
      const rowOffset = ny * this.cols;
      for (let nx = minX; nx <= maxX; nx++) {
        let idx = this.head[rowOffset + nx];
        while (idx !== -1) {
          callback(idx);
          idx = this.next[idx];
        }
      }
    }
  }
}
