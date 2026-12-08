import { ArenaShapeId } from '../types/studio';

export interface ArenaVertex {
  x: number;
  y: number;
}

export interface ArenaSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  nx: number; // unit inward normal
  ny: number;
  tx: number; // unit tangent a->b
  ty: number;
  len: number;
  midX: number;
  midY: number;
  stress: number; // smoothed radial outward contact load
  bulge: number; // radial elastic deformation px
  crackLevel: number; // 0..1 progressive steel crack severity
}

export interface ArenaBolt {
  x: number;
  y: number;
  angle: number;
  nx: number; // outward unit direction
  ny: number;
  segIdx: number;
  intact: boolean;
  // Flying physics once sheared off!
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  alpha: number;
}

export interface ArenaShard {
  // Local polygon relative to (x, y)
  pts: ArenaVertex[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  heat: number; // glowing torn edge heat 0..1
  alpha: number;
  hasStripe: boolean;
}

export interface ArenaData {
  shape: ArenaShapeId;
  radius: number; // base nominal inner radius (e.g. 212)
  flangeThickness: number; // thick bolted steel rim (24px)
  isCircle: boolean;
  isConvex: boolean;
  baseVerts: ArenaVertex[];
  segments: ArenaSegment[];
  bolts: ArenaBolt[];
  area: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function subdividePolygon(pts: ArenaVertex[], maxEdgeLen: number): ArenaVertex[] {
  const out: ArenaVertex[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.round(d / maxEdgeLen));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function signedArea(pts: ArenaVertex[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s * 0.5;
}

function regularPoly(sides: number, r: number, startAngle: number): ArenaVertex[] {
  const out: ArenaVertex[] = [];
  for (let i = 0; i < sides; i++) {
    const a = startAngle + (i / sides) * Math.PI * 2;
    out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  return out;
}

export function buildArena(shape: ArenaShapeId, radius = 212): ArenaData {
  const flangeThickness = 24;
  let raw: ArenaVertex[] = [];
  let isCircle = false;
  let isConvex = true;

  switch (shape) {
    case 'ring': {
      isCircle = true;
      isConvex = true;
      raw = regularPoly(56, radius, 0);
      break;
    }
    case 'hexagon': {
      raw = subdividePolygon(regularPoly(6, radius * 1.07, -Math.PI / 6), 28);
      break;
    }
    case 'octagon': {
      raw = subdividePolygon(regularPoly(8, radius * 1.04, Math.PI / 8), 26);
      break;
    }
    case 'square': {
      const s = radius * 0.89;
      const ch = 22; // chamfered heavy industrial steel corners
      raw = subdividePolygon(
        [
          { x: -s + ch, y: -s },
          { x: s - ch, y: -s },
          { x: s, y: -s + ch },
          { x: s, y: s - ch },
          { x: s - ch, y: s },
          { x: -s + ch, y: s },
          { x: -s, y: s - ch },
          { x: -s, y: -s + ch },
        ],
        28
      );
      break;
    }
    case 'diamond': {
      raw = subdividePolygon(
        [
          { x: 0, y: -radius * 1.12 },
          { x: radius * 1.04, y: 0 },
          { x: 0, y: radius * 1.12 },
          { x: -radius * 1.04, y: 0 },
        ],
        26
      );
      break;
    }
    case 'triangle': {
      raw = subdividePolygon(
        [
          { x: 0, y: -radius * 1.15 },
          { x: radius * 1.15, y: radius * 0.84 },
          { x: -radius * 1.15, y: radius * 0.84 },
        ],
        28
      );
      break;
    }
    case 'shield': {
      raw = subdividePolygon(
        [
          { x: 0, y: -radius * 1.04 },
          { x: radius * 0.92, y: -radius * 0.72 },
          { x: radius * 0.92, y: radius * 0.14 },
          { x: radius * 0.56, y: radius * 0.74 },
          { x: 0, y: radius * 1.08 },
          { x: -radius * 0.56, y: radius * 0.74 },
          { x: -radius * 0.92, y: radius * 0.14 },
          { x: -radius * 0.92, y: -radius * 0.72 },
        ],
        26
      );
      break;
    }
    case 'cross': {
      isConvex = false;
      const o = radius * 0.96;
      const i = radius * 0.48;
      raw = subdividePolygon(
        [
          { x: -i, y: -o },
          { x: i, y: -o },
          { x: i, y: -i },
          { x: o, y: -i },
          { x: o, y: i },
          { x: i, y: i },
          { x: i, y: o },
          { x: -i, y: o },
          { x: -i, y: i },
          { x: -o, y: i },
          { x: -o, y: -i },
          { x: -i, y: -i },
        ],
        26
      );
      break;
    }
    case 'star': {
      isConvex = false;
      const pts: ArenaVertex[] = [];
      const spikes = 5;
      const rOut = radius * 1.14;
      const rIn = radius * 0.72;
      for (let k = 0; k < spikes * 2; k++) {
        const a = -Math.PI / 2 + (k / (spikes * 2)) * Math.PI * 2;
        const rr = k % 2 === 0 ? rOut : rIn;
        pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
      }
      raw = subdividePolygon(pts, 26);
      break;
    }
    case 'heart': {
      isConvex = false;
      const n = 56;
      for (let k = 0; k < n; k++) {
        const t = (k / n) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        raw.push({ x: hx * (radius / 15.8), y: (hy - 1.2) * (radius / 15.8) });
      }
      break;
    }
  }

  // Ensure clockwise orientation in screen coords (y-down => positive signed area!)
  // For CW in screen space (y-down): edge tangent (tx, ty), inward normal = (-ty, tx)
  if (signedArea(raw) < 0) {
    raw.reverse();
  }

  const area = Math.abs(signedArea(raw));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const v of raw) {
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
  }

  const segments: ArenaSegment[] = [];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    // With signedArea > 0 in screen coords (x right, y down), left-hand normal (-ty, tx) points INWARD
    const nx = -ty;
    const ny = tx;
    segments.push({
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      nx,
      ny,
      tx,
      ty,
      len,
      midX: (a.x + b.x) * 0.5,
      midY: (a.y + b.y) * 0.5,
      stress: 0,
      bulge: 0,
      crackLevel: 0,
    });
  }

  // Place industrial hex bolts evenly around the outer flange
  const desiredBolts = shape === 'ring' ? 28 : 24;
  const bolts: ArenaBolt[] = [];
  const step = Math.max(1, segments.length / desiredBolts);
  for (let k = 0; k < desiredBolts; k++) {
    const idx = Math.floor(k * step) % segments.length;
    const s = segments[idx];
    const outX = -s.nx;
    const outY = -s.ny;
    const offset = flangeThickness * 0.56;
    bolts.push({
      x: s.midX + outX * offset,
      y: s.midY + outY * offset,
      angle: Math.atan2(outY, outX),
      nx: outX,
      ny: outY,
      segIdx: idx,
      intact: true,
      vx: 0,
      vy: 0,
      rot: (k * 0.7) % Math.PI,
      vrot: 0,
      alpha: 1,
    });
  }

  return {
    shape,
    radius,
    flangeThickness,
    isCircle,
    isConvex,
    baseVerts: raw,
    segments,
    bolts,
    area,
    minX,
    maxX,
    minY,
    maxY,
  };
}

/**
 * Generates rigid jagged brushed-steel shards from the entire containment ring when it shatters!
 */
export function buildShatterShards(arena: ArenaData, rand: () => number): ArenaShard[] {
  const shards: ArenaShard[] = [];
  const segs = arena.segments;
  const n = segs.length;
  const thick = arena.flangeThickness;
  let i = 0;

  while (i < n) {
    const span = Math.min(n - i, 2 + (rand() < 0.45 ? 1 : 0));
    const innerPts: ArenaVertex[] = [];
    const outerPts: ArenaVertex[] = [];
    let cx = 0;
    let cy = 0;
    let stressSum = 0;

    for (let k = 0; k <= span; k++) {
      const s = segs[(i + k) % n];
      const sp = segs[(i + k - 1 + n) % n];
      const outX = -(s.nx + sp.nx);
      const outY = -(s.ny + sp.ny);
      const oLen = Math.hypot(outX, outY) || 1;
      const ox = outX / oLen;
      const oy = outY / oLen;
      const bulge = (s.bulge + sp.bulge) * 0.5;
      const jag = (k === 0 || k === span) ? (rand() - 0.5) * 6 : 0;

      const ix = s.ax + ox * bulge + s.tx * jag;
      const iy = s.ay + oy * bulge + s.ty * jag;
      const ex = s.ax + ox * (thick + bulge) - s.tx * jag * 0.8;
      const ey = s.ay + oy * (thick + bulge) - s.ty * jag * 0.8;
      innerPts.push({ x: ix, y: iy });
      outerPts.push({ x: ex, y: ey });
      cx += ix + ex;
      cy += iy + ey;
      stressSum += s.stress;
    }

    const totalVerts = innerPts.length * 2;
    cx /= totalVerts;
    cy /= totalVerts;

    const poly: ArenaVertex[] = [
      ...innerPts.map((p) => ({ x: p.x - cx, y: p.y - cy })),
      ...outerPts.reverse().map((p) => ({ x: p.x - cx, y: p.y - cy })),
    ];

    const dirLen = Math.hypot(cx, cy) || 1;
    const dx = cx / dirLen;
    const dy = cy / dirLen;
    const speed = 290 + rand() * 340 + Math.min(220, stressSum * 18);

    shards.push({
      pts: poly,
      x: cx,
      y: cy,
      vx: dx * speed + (rand() - 0.5) * 120,
      vy: dy * speed - 60 + (rand() - 0.5) * 120,
      rot: 0,
      vrot: (rand() - 0.5) * 13,
      heat: Math.min(1, 0.45 + rand() * 0.55),
      alpha: 1,
      hasStripe: Math.floor(i / 4) % 2 === 0,
    });

    i += span;
  }

  return shards;
}

/**
 * Point-in-polygon raycast test (for concave arena containment safeguard).
 */
export function isPointInsideArena(x: number, y: number, arena: ArenaData): boolean {
  if (arena.isCircle) {
    return x * x + y * y <= arena.radius * arena.radius;
  }
  let inside = false;
  const v = arena.baseVerts;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const xi = v[i].x, yi = v[i].y;
    const xj = v[j].x, yj = v[j].y;
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
