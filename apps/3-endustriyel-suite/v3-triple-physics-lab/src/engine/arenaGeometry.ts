import { ArenaShapeId } from '../types/simulation';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WallSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  nx: number; // strictly inward unit normal
  ny: number;
  length: number;
  midX: number;
  midY: number;
  angle: number;
}

export interface ArenaGeometry {
  shape: ArenaShapeId;
  centerX: number;
  centerY: number;
  radius: number;
  vertices: Vec2[];
  segments: WallSegment[];
  area: number;
  isCircle: boolean;
}

function buildPolygonPoints(shape: ArenaShapeId, cx: number, cy: number, R: number): Vec2[] {
  const pts: Vec2[] = [];

  if (shape === 'ring') {
    const N = 48;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      pts.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R });
    }
    return pts;
  }

  if (shape === 'hexagon') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      pts.push({ x: cx + Math.cos(a) * R * 1.04, y: cy + Math.sin(a) * R * 1.04 });
    }
    return pts;
  }

  if (shape === 'octagon') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      pts.push({ x: cx + Math.cos(a) * R * 1.03, y: cy + Math.sin(a) * R * 1.03 });
    }
    return pts;
  }

  if (shape === 'square') {
    const h = R * 0.92;
    return [
      { x: cx - h, y: cy - h },
      { x: cx + h, y: cy - h },
      { x: cx + h, y: cy + h },
      { x: cx - h, y: cy + h },
    ];
  }

  if (shape === 'diamond') {
    const d = R * 1.08;
    return [
      { x: cx, y: cy - d },
      { x: cx + d, y: cy },
      { x: cx, y: cy + d },
      { x: cx - d, y: cy },
    ];
  }

  if (shape === 'triangle') {
    const rad = R * 1.16;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      pts.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad + R * 0.14 });
    }
    return pts;
  }

  if (shape === 'star') {
    const spikes = 5;
    const outer = R * 1.12;
    const inner = R * 0.62;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? outer : inner;
      pts.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad });
    }
    return pts;
  }

  if (shape === 'heart') {
    const N = 44;
    const scale = R / 16.5;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push({ x: cx + hx * scale, y: cy + hy * scale - R * 0.08 });
    }
    return pts;
  }

  if (shape === 'cross') {
    const o = R * 0.96;
    const w = R * 0.42;
    return [
      { x: cx - w, y: cy - o },
      { x: cx + w, y: cy - o },
      { x: cx + w, y: cy - w },
      { x: cx + o, y: cy - w },
      { x: cx + o, y: cy + w },
      { x: cx + w, y: cy + w },
      { x: cx + w, y: cy + o },
      { x: cx - w, y: cy + o },
      { x: cx - w, y: cy + w },
      { x: cx - o, y: cy + w },
      { x: cx - o, y: cy - w },
      { x: cx - w, y: cy - w },
    ];
  }

  // pill
  const halfH = R * 0.36;
  const capR = R * 0.72;
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI + (i / steps) * Math.PI;
    pts.push({ x: cx + Math.cos(a) * capR, y: cy - halfH + Math.sin(a) * capR });
  }
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    pts.push({ x: cx + Math.cos(a) * capR, y: cy + halfH + Math.sin(a) * capR });
  }
  return pts;
}

export function createArenaGeometry(
  shape: ArenaShapeId,
  centerX: number,
  centerY: number,
  radius: number
): ArenaGeometry {
  const vertices = buildPolygonPoints(shape, centerX, centerY, radius);

  // Compute signed area using shoelace formula (screen coordinates: Y down)
  let signedArea2 = 0;
  for (let i = 0; i < vertices.length; i++) {
    const p1 = vertices[i];
    const p2 = vertices[(i + 1) % vertices.length];
    signedArea2 += p1.x * p2.y - p2.x * p1.y;
  }

  // Ensure consistent clockwise winding in screen-space (signedArea2 > 0)
  // For CW in Y-down screen coords, edge vector (dx, dy) has inward normal (-dy, dx).
  if (signedArea2 < 0) {
    vertices.reverse();
    signedArea2 = -signedArea2;
  }

  const segments: WallSegment[] = [];
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) continue;
    // Inward normal for CW in Y-down screen coords is (-dy / len, dx / len)
    const nx = -dy / length;
    const ny = dx / length;
    segments.push({
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      nx,
      ny,
      length,
      midX: (a.x + b.x) * 0.5,
      midY: (a.y + b.y) * 0.5,
      angle: Math.atan2(dy, dx),
    });
  }

  return {
    shape,
    centerX,
    centerY,
    radius,
    vertices,
    segments,
    area: Math.abs(signedArea2) * 0.5,
    isCircle: shape === 'ring',
  };
}

export function isPointInsidePolygon(x: number, y: number, vertices: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const xi = vertices[i].x;
    const yi = vertices[i].y;
    const xj = vertices[j].x;
    const yj = vertices[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
