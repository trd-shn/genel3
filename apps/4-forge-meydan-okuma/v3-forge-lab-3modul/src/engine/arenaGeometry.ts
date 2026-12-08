import { ArenaShapeId, Vec2 } from '../types/simulation';

export interface ArenaSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  // Inward-pointing unit normal (toward interior of arena)
  nx: number;
  ny: number;
  len: number;
  mx: number;
  my: number;
}

export interface ArenaGeometry {
  shape: ArenaShapeId;
  isExactCircle: boolean;
  radius: number;
  wallThickness: number;
  points: Vec2[]; // CCW ordered boundary points in world coords centered at (0,0)
  segments: ArenaSegment[];
  area: number;
  shardGroups: Vec2[][]; // Chunky bolted steel wall chunks for shattering & crack seams
  boltPositions: Vec2[];
}

function buildPolygonPoints(shape: ArenaShapeId, R: number): Vec2[] {
  const pts: Vec2[] = [];

  const addRegular = (n: number, rot: number, scale = 1.0) => {
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * R * scale, y: Math.sin(a) * R * scale });
    }
  };

  switch (shape) {
    case 'ring': {
      addRegular(64, -Math.PI / 2, 1.0);
      break;
    }
    case 'hexagon': {
      addRegular(6, -Math.PI / 2, 1.05);
      break;
    }
    case 'octagon': {
      addRegular(8, Math.PI / 8, 1.04);
      break;
    }
    case 'pentagon': {
      addRegular(5, -Math.PI / 2, 1.06);
      break;
    }
    case 'triangle': {
      addRegular(3, -Math.PI / 2, 1.24);
      break;
    }
    case 'square': {
      const s = R * 0.89;
      pts.push({ x: -s, y: -s }, { x: s, y: -s }, { x: s, y: s }, { x: -s, y: s });
      break;
    }
    case 'diamond': {
      const s = R * 1.12;
      pts.push({ x: 0, y: -s }, { x: s, y: 0 }, { x: 0, y: s }, { x: -s, y: 0 });
      break;
    }
    case 'rounded-square': {
      const s = R * 0.9;
      const cr = R * 0.24;
      const corners = [
        { cx: s - cr, cy: -s + cr, start: -Math.PI / 2 },
        { cx: s - cr, cy: s - cr, start: 0 },
        { cx: -s + cr, cy: s - cr, start: Math.PI / 2 },
        { cx: -s + cr, cy: -s + cr, start: Math.PI },
      ];
      const steps = 8;
      for (const c of corners) {
        for (let i = 0; i <= steps; i++) {
          const a = c.start + (i / steps) * (Math.PI / 2);
          pts.push({ x: c.cx + Math.cos(a) * cr, y: c.cy + Math.sin(a) * cr });
        }
      }
      break;
    }
    case 'star-5': {
      const spikes = 5;
      const outer = R * 1.15;
      const inner = R * 0.7;
      for (let i = 0; i < spikes * 2; i++) {
        const a = -Math.PI / 2 + (i / (spikes * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? outer : inner;
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      break;
    }
    case 'star-6': {
      const spikes = 6;
      const outer = R * 1.14;
      const inner = R * 0.74;
      for (let i = 0; i < spikes * 2; i++) {
        const a = -Math.PI / 2 + (i / (spikes * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? outer : inner;
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      break;
    }
    case 'heart': {
      const n = 56;
      const s = R / 15.2;
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3) * s;
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s - R * 0.08;
        pts.push({ x, y });
      }
      break;
    }
    case 'cross': {
      const a = R * 0.44;
      const b = R * 0.98;
      pts.push(
        { x: -a, y: -b },
        { x: a, y: -b },
        { x: a, y: -a },
        { x: b, y: -a },
        { x: b, y: a },
        { x: a, y: a },
        { x: a, y: b },
        { x: -a, y: b },
        { x: -a, y: a },
        { x: -b, y: a },
        { x: -b, y: -a },
        { x: -a, y: -a }
      );
      break;
    }
    case 'capsule': {
      const w = R * 0.82;
      const straight = R * 0.28;
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI + (i / steps) * Math.PI;
        pts.push({ x: Math.cos(a) * w, y: -straight + Math.sin(a) * w });
      }
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI;
        pts.push({ x: Math.cos(a) * w, y: straight + Math.sin(a) * w });
      }
      break;
    }
    case 'shield': {
      const w = R * 0.92;
      pts.push({ x: -w, y: -R * 0.78 });
      pts.push({ x: 0, y: -R * 0.96 });
      pts.push({ x: w, y: -R * 0.78 });
      pts.push({ x: w * 0.96, y: R * 0.05 });
      pts.push({ x: w * 0.62, y: R * 0.62 });
      pts.push({ x: 0, y: R * 1.06 });
      pts.push({ x: -w * 0.62, y: R * 0.62 });
      pts.push({ x: -w * 0.96, y: R * 0.05 });
      break;
    }
    case 'gear-ring': {
      const teeth = 12;
      const rIn = R * 0.92;
      const rOut = R * 1.07;
      for (let i = 0; i < teeth; i++) {
        const base = (i / teeth) * Math.PI * 2;
        const step = (Math.PI * 2) / teeth;
        const angles = [
          [base, rIn],
          [base + step * 0.22, rIn],
          [base + step * 0.32, rOut],
          [base + step * 0.68, rOut],
          [base + step * 0.78, rIn],
        ];
        for (const [a, rad] of angles) {
          pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
        }
      }
      break;
    }
    case 'clover': {
      const n = 64;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rad = R * (0.88 + 0.16 * Math.cos(4 * a));
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      break;
    }
    case 'oval': {
      const n = 56;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        pts.push({ x: Math.cos(a) * R * 0.92, y: Math.sin(a) * R * 1.1 });
      }
      break;
    }
    case 'trapezoid': {
      pts.push(
        { x: -R * 0.72, y: -R * 0.88 },
        { x: R * 0.72, y: -R * 0.88 },
        { x: R * 1.02, y: R * 0.88 },
        { x: -R * 1.02, y: R * 0.88 }
      );
      break;
    }
    case 'arch': {
      const w = R * 0.88;
      const baseY = R * 0.92;
      const archY = -R * 0.08;
      const steps = 20;
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI + (i / steps) * Math.PI;
        pts.push({ x: Math.cos(a) * w, y: archY + Math.sin(a) * w });
      }
      pts.push({ x: w, y: baseY }, { x: -w, y: baseY });
      break;
    }
  }

  // Ensure clockwise orientation in screen coordinates (y down -> signedArea > 0)
  let signed = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    signed += a.x * b.y - b.x * a.y;
  }
  if (signed < 0) {
    pts.reverse();
  }
  return pts;
}

/** Subdivide long straight edges so the shattering explosion breaks every arena into ~28 chunky steel blocks */
function subdivideForShards(points: Vec2[], targetMaxLen: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const divs = Math.max(1, Math.round(dist / targetMaxLen));
    for (let d = 0; d < divs; d++) {
      const t = d / divs;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

export function createArenaGeometry(shape: ArenaShapeId, radius = 250, wallThickness = 20): ArenaGeometry {
  const rawPts = buildPolygonPoints(shape, radius);

  // Deduplicate tiny segments
  const points: Vec2[] = [];
  for (let i = 0; i < rawPts.length; i++) {
    const p = rawPts[i];
    const prev = points[points.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 1.5) {
      points.push(p);
    }
  }
  if (points.length > 2) {
    const first = points[0];
    const last = points[points.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 1.5) {
      points.pop();
    }
  }

  // Compute area (screen coords y-down, CW => positive signed area)
  let signed = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    signed += a.x * b.y - b.x * a.y;
  }
  const area = Math.abs(signed) * 0.5;

  // Build segments with INWARD normal.
  // In screen coords (x right, y down), for a CW polygon walking a -> b:
  // edge e = (dx, dy); right-hand inward perpendicular is (-dy, dx)
  const segments: ArenaSegment[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    segments.push({
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      nx,
      ny,
      len,
      mx: (a.x + b.x) * 0.5,
      my: (a.y + b.y) * 0.5,
    });
  }

  // Subdivided boundary for chunky ring flange shards
  const perim = segments.reduce((s, seg) => s + seg.len, 0);
  const dense = subdivideForShards(points, perim / 56);
  const chunkCount = Math.min(32, Math.max(20, Math.round(perim / 58)));
  const shardGroups: Vec2[][] = [];
  const boltPositions: Vec2[] = [];

  for (let c = 0; c < chunkCount; c++) {
    const i0 = Math.floor((c / chunkCount) * dense.length);
    const i1 = Math.floor(((c + 1) / chunkCount) * dense.length);
    const innerArc: Vec2[] = [];
    for (let k = i0; k <= i1; k++) {
      innerArc.push(dense[k % dense.length]);
    }
    if (innerArc.length < 2) continue;

    // Build outward offset polygon for this chunky wall shard
    const outerArc: Vec2[] = [];
    for (let k = 0; k < innerArc.length; k++) {
      const pPrev = dense[(i0 + k - 1 + dense.length) % dense.length];
      const pCurr = innerArc[k];
      const pNext = dense[(i0 + k + 1) % dense.length];
      const tx = pNext.x - pPrev.x;
      const ty = pNext.y - pPrev.y;
      const tl = Math.hypot(tx, ty) || 1;
      // Outward normal is (ty/tl, -tx/tl) for CW polygon in y-down coords
      const onx = ty / tl;
      const ony = -tx / tl;
      outerArc.push({ x: pCurr.x + onx * wallThickness, y: pCurr.y + ony * wallThickness });
    }
    const midIdx = Math.floor(innerArc.length / 2);
    boltPositions.push({
      x: (innerArc[midIdx].x + outerArc[midIdx].x) * 0.5,
      y: (innerArc[midIdx].y + outerArc[midIdx].y) * 0.5,
    });

    outerArc.reverse();
    shardGroups.push([...innerArc, ...outerArc]);
  }

  return {
    shape,
    isExactCircle: shape === 'ring',
    radius,
    wallThickness,
    points,
    segments,
    area: shape === 'ring' ? Math.PI * radius * radius : area,
    shardGroups,
    boltPositions,
  };
}

/** Ray-casting point inside polygon check */
export function isPointInsideArena(x: number, y: number, arena: ArenaGeometry): boolean {
  if (arena.isExactCircle) {
    return x * x + y * y <= arena.radius * arena.radius;
  }
  const pts = arena.points;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y;
    const xj = pts[j].x, yj = pts[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
