import { ArenaShape } from '../types/simulation';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ArenaBoundary {
  shape: ArenaShape;
  cx: number;
  cy: number;
  radius: number;
  /** Counter-clockwise closed loop vertices (used for polygons & shatter) */
  points: Vec2[];
  /** Edge inward unit normals */
  normals: Vec2[];
  /** Exact interior area in px^2 */
  area: number;
  /** Whether shape uses fast exact circle containment */
  isCircle: boolean;
}

export interface ArenaFragment {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  localPts: Vec2[];
  thickness: number;
  hasBolt: boolean;
  isBolt: boolean;
  alpha: number;
  heat: number;
}

export interface WallContact {
  penetration: number;
  nx: number; // pointing INWARD
  ny: number;
  contactX: number;
  contactY: number;
  edgeIndex: number;
}

function regularPolygon(cx: number, cy: number, r: number, sides: number, rotOffset: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i * Math.PI * 2) / sides;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function buildShapePoints(shape: ArenaShape, cx: number, cy: number, R: number): Vec2[] {
  switch (shape) {
    case 'ring':
      return regularPolygon(cx, cy, R, 64, 0);

    case 'square': {
      const h = R * 0.90;
      const chamfer = R * 0.08;
      // Slightly chamfered heavy-industry square test box
      return [
        { x: cx - h + chamfer, y: cy - h },
        { x: cx + h - chamfer, y: cy - h },
        { x: cx + h, y: cy - h + chamfer },
        { x: cx + h, y: cy + h - chamfer },
        { x: cx + h - chamfer, y: cy + h },
        { x: cx - h + chamfer, y: cy + h },
        { x: cx - h, y: cy + h - chamfer },
        { x: cx - h, y: cy - h + chamfer },
      ];
    }

    case 'hexagon':
      return regularPolygon(cx, cy, R * 1.01, 6, -Math.PI / 6);

    case 'octagon':
      return regularPolygon(cx, cy, R * 1.01, 8, Math.PI / 8);

    case 'diamond':
      return [
        { x: cx, y: cy - R * 1.05 },
        { x: cx + R * 0.98, y: cy },
        { x: cx, y: cy + R * 1.05 },
        { x: cx - R * 0.98, y: cy },
      ];

    case 'triangle':
      return regularPolygon(cx, cy + R * 0.14, R * 1.12, 3, -Math.PI / 2);

    case 'stadium': {
      const pts: Vec2[] = [];
      const halfStraight = R * 0.24;
      const capR = R * 0.80;
      const steps = 20;
      // Right arc (top to bottom)
      for (let i = 0; i <= steps; i++) {
        const a = -Math.PI / 2 + (i / steps) * Math.PI;
        pts.push({ x: cx + halfStraight + Math.cos(a) * capR, y: cy + Math.sin(a) * capR });
      }
      // Left arc (bottom to top)
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI / 2 + (i / steps) * Math.PI;
        pts.push({ x: cx - halfStraight + Math.cos(a) * capR, y: cy + Math.sin(a) * capR });
      }
      return pts;
    }

    case 'star': {
      const pts: Vec2[] = [];
      const spikes = 5;
      const outer = R * 1.08;
      const inner = R * 0.62;
      for (let i = 0; i < spikes * 2; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / spikes;
        const rad = i % 2 === 0 ? outer : inner;
        pts.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad });
      }
      return pts;
    }

    case 'cross': {
      const o = R * 0.96;
      const w = R * 0.44;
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

    case 'heart': {
      const pts: Vec2[] = [];
      const count = 44;
      const scale = R * 0.062;
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push({ x: cx + hx * scale, y: cy + hy * scale + R * 0.08 });
      }
      return pts;
    }
  }
}

function signedArea(pts: Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum * 0.5;
}

export function buildArena(shape: ArenaShape, cx: number, cy: number, radius: number): ArenaBoundary {
  let points = buildShapePoints(shape, cx, cy, radius);
  // In screen coordinates (y down), positive signedArea means clockwise visually.
  // Ensure consistent clockwise ordering in screen space so left-hand normal points INWARD.
  if (signedArea(points) < 0) {
    points = points.slice().reverse();
  }

  const normals: Vec2[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const len = Math.hypot(ex, ey) || 1;
    // In y-down CW loop, inward normal is (-ey, ex) / len
    normals.push({ x: -ey / len, y: ex / len });
  }

  const area = shape === 'ring' ? Math.PI * radius * radius : Math.abs(signedArea(points));

  return {
    shape,
    cx,
    cy,
    radius,
    points,
    normals,
    area,
    isCircle: shape === 'ring',
  };
}

/** Ray-casting point-in-polygon check */
export function isPointInsidePolygon(px: number, py: number, pts: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Computes ALL wall contacts for a circle (x, y, r) kept INSIDE the arena.
 * Handles both fast analytical ring AND arbitrary concave polygons (star, heart, cross).
 */
export function getArenaWallContacts(
  arena: ArenaBoundary,
  x: number,
  y: number,
  r: number,
  out: WallContact[]
): void {
  out.length = 0;

  if (arena.isCircle) {
    const dx = x - arena.cx;
    const dy = y - arena.cy;
    const dist = Math.hypot(dx, dy);
    const maxDist = arena.radius - r;
    if (dist > maxDist) {
      const inv = dist > 1e-6 ? 1 / dist : 0;
      const nx = dist > 1e-6 ? -dx * inv : 0;
      const ny = dist > 1e-6 ? -dy * inv : -1;
      out.push({
        penetration: dist - maxDist,
        nx,
        ny,
        contactX: arena.cx - nx * arena.radius,
        contactY: arena.cy - ny * arena.radius,
        edgeIndex: Math.floor((((Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * 32),
      });
    }
    return;
  }

  const pts = arena.points;
  const norms = arena.normals;
  const n = pts.length;
  const inside = isPointInsidePolygon(x, y, pts);

  if (inside) {
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const lenSq = ex * ex + ey * ey || 1;
      let t = ((x - a.x) * ex + (y - a.y) * ey) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const qx = a.x + ex * t;
      const qy = a.y + ey * t;
      const dx = x - qx;
      const dy = y - qy;
      const dSq = dx * dx + dy * dy;
      if (dSq < r * r) {
        const d = Math.sqrt(dSq);
        let nx: number;
        let ny: number;
        if (d > 1e-4) {
          nx = dx / d;
          ny = dy / d;
        } else {
          nx = norms[i].x;
          ny = norms[i].y;
        }
        out.push({
          penetration: r - d,
          nx,
          ny,
          contactX: qx,
          contactY: qy,
          edgeIndex: i,
        });
      }
    }
  } else {
    // Ball center escaped outside concave/convex polygon due to massive squeeze — push back cleanly to closest edge
    let bestDistSq = Infinity;
    let bestQx = arena.cx;
    let bestQy = arena.cy;
    let bestIdx = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const lenSq = ex * ex + ey * ey || 1;
      let t = ((x - a.x) * ex + (y - a.y) * ey) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const qx = a.x + ex * t;
      const qy = a.y + ey * t;
      const dx = x - qx;
      const dy = y - qy;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestQx = qx;
        bestQy = qy;
        bestIdx = i;
      }
    }
    const d = Math.sqrt(bestDistSq);
    const nx = d > 1e-4 ? (bestQx - x) / d : norms[bestIdx].x;
    const ny = d > 1e-4 ? (bestQy - y) / d : norms[bestIdx].y;
    out.push({
      penetration: d + r,
      nx,
      ny,
      contactX: bestQx,
      contactY: bestQy,
      edgeIndex: bestIdx,
    });
  }
}

/**
 * Generates heavy beveled steel ring shards + sheared M16 hex bolts
 * for the catastrophic platform/ring breach explosion.
 */
export function createArenaFragments(arena: ArenaBoundary, wallThickness: number): ArenaFragment[] {
  const fragments: ArenaFragment[] = [];
  const pts = arena.points;
  const n = pts.length;
  const desiredShards = arena.isCircle ? 32 : Math.min(36, Math.max(16, n * (n < 12 ? 3 : 1)));

  // Subdivide perimeter cleanly into desiredShards chunks
  const subPts: Vec2[] = [];
  const subNorms: Vec2[] = [];

  if (arena.isCircle) {
    for (let i = 0; i < desiredShards; i++) {
      const a = (i / desiredShards) * Math.PI * 2;
      subPts.push({ x: arena.cx + Math.cos(a) * arena.radius, y: arena.cy + Math.sin(a) * arena.radius });
      subNorms.push({ x: -Math.cos(a), y: -Math.sin(a) });
    }
  } else {
    const segsPerEdge = n < 10 ? 3 : n < 16 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const nm = arena.normals[i];
      for (let s = 0; s < segsPerEdge; s++) {
        const t = s / segsPerEdge;
        subPts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        subNorms.push(nm);
      }
    }
  }

  const m = subPts.length;
  for (let i = 0; i < m; i++) {
    const a = subPts[i];
    const b = subPts[(i + 1) % m];
    const nm = subNorms[i];
    const outX = -nm.x;
    const outY = -nm.y;

    const jitterT = wallThickness * (0.85 + Math.random() * 0.35);
    const aOut = { x: a.x + outX * jitterT, y: a.y + outY * jitterT };
    const bOut = { x: b.x + outX * jitterT, y: b.y + outY * jitterT };
    const cx = (a.x + b.x + aOut.x + bOut.x) * 0.25;
    const cy = (a.y + b.y + aOut.y + bOut.y) * 0.25;

    const rdx = cx - arena.cx;
    const rdy = cy - arena.cy;
    const rLen = Math.hypot(rdx, rdy) || 1;
    const blastSpeed = 340 + Math.random() * 440;

    fragments.push({
      x: cx,
      y: cy,
      vx: (rdx / rLen) * blastSpeed + (Math.random() - 0.5) * 140,
      vy: (rdy / rLen) * blastSpeed - 80 + (Math.random() - 0.5) * 140,
      angle: 0,
      omega: (Math.random() - 0.5) * 13,
      localPts: [
        { x: a.x - cx, y: a.y - cy },
        { x: b.x - cx, y: b.y - cy },
        { x: bOut.x - cx, y: bOut.y - cy },
        { x: aOut.x - cx, y: aOut.y - cy },
      ],
      thickness: jitterT,
      hasBolt: i % 2 === 0,
      isBolt: false,
      alpha: 1,
      heat: 0.7 + Math.random() * 0.3,
    });

    // Eject high-velocity sheared hex bolts every 2nd shard
    if (i % 2 === 0) {
      const boltSpeed = 520 + Math.random() * 480;
      fragments.push({
        x: cx + outX * 8,
        y: cy + outY * 8,
        vx: (rdx / rLen) * boltSpeed + (Math.random() - 0.5) * 180,
        vy: (rdy / rLen) * boltSpeed - 120 + (Math.random() - 0.5) * 180,
        angle: Math.random() * Math.PI * 2,
        omega: (Math.random() - 0.5) * 26,
        localPts: [],
        thickness: 6,
        hasBolt: false,
        isBolt: true,
        alpha: 1,
        heat: 1,
      });
    }
  }

  return fragments;
}
