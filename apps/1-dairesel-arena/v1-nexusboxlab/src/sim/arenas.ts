import { ArenaShapeId, CrackLine, Vec2, WallChunk } from './types';

export interface ArenaEdge {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Inward-pointing unit normal (points INTO the arena cavity) */
  nx: number;
  ny: number;
  length: number;
}

export interface ArenaGeometry {
  shape: ArenaShapeId;
  radius: number;
  /** Clockwise (in screen coords where +y is down) inner boundary vertices */
  innerPoints: Vec2[];
  /** Outer steel flange vertices */
  outerPoints: Vec2[];
  /** Edge list with guaranteed inward unit normals */
  edges: ArenaEdge[];
  /** Perimeter bolt anchor positions along mid-flange */
  bolts: Vec2[];
  /** Exact interior area via shoelace formula */
  area: number;
  /** Pre-generated structural stress cracks along the steel ring */
  cracks: CrackLine[];
  /** Flange radial thickness */
  flangeThickness: number;
  /** Max inward bounding radius (approx inscribed radius) */
  inRadius: number;
}

function signedArea(pts: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a * 0.5;
}

function roundedPoly(corners: Vec2[], cornerRadius: number, arcSteps = 6): Vec2[] {
  const out: Vec2[] = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const prev = corners[(i - 1 + n) % n];
    const curr = corners[i];
    const next = corners[(i + 1) % n];
    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const u1x = v1x / l1;
    const u1y = v1y / l1;
    const u2x = v2x / l2;
    const u2y = v2y / l2;
    const d = Math.min(cornerRadius, l1 * 0.42, l2 * 0.42);
    const p1x = curr.x + u1x * d;
    const p1y = curr.y + u1y * d;
    const p2x = curr.x + u2x * d;
    const p2y = curr.y + u2y * d;
    for (let s = 0; s <= arcSteps; s++) {
      const t = s / arcSteps;
      const it = 1 - t;
      // Quadratic bezier fillet
      out.push({
        x: it * it * p1x + 2 * it * t * curr.x + t * t * p2x,
        y: it * it * p1y + 2 * it * t * curr.y + t * t * p2y,
      });
    }
  }
  return out;
}

function regularPoly(sides: number, r: number, rotOffset: number, fillet = 0): Vec2[] {
  const corners: Vec2[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * Math.PI * 2;
    corners.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  return fillet > 0 ? roundedPoly(corners, fillet, 4) : corners;
}

/** Subdivide long straight edges so shatter chunks and bolts distribute evenly */
function subdivideEdges(pts: Vec2[], maxSegLen: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(len / maxSegLen));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function generateRawShape(shape: ArenaShapeId, R: number): Vec2[] {
  const pts: Vec2[] = [];
  switch (shape) {
    case 'ring': {
      const n = 96;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        pts.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
      }
      return pts;
    }
    case 'square': {
      const s = R * 0.9;
      return subdivideEdges(
        roundedPoly(
          [
            { x: -s, y: -s },
            { x: s, y: -s },
            { x: s, y: s },
            { x: -s, y: s },
          ],
          R * 0.04,
          3
        ),
        R * 0.14
      );
    }
    case 'rounded-box': {
      const s = R * 0.93;
      return subdivideEdges(
        roundedPoly(
          [
            { x: -s, y: -s },
            { x: s, y: -s },
            { x: s, y: s },
            { x: -s, y: s },
          ],
          R * 0.24,
          7
        ),
        R * 0.14
      );
    }
    case 'octagon':
      return subdivideEdges(regularPoly(8, R * 1.02, Math.PI / 8, R * 0.06), R * 0.14);
    case 'hexagon':
      return subdivideEdges(regularPoly(6, R * 1.04, 0, R * 0.07), R * 0.14);
    case 'pentagon':
      return subdivideEdges(regularPoly(5, R * 1.07, -Math.PI / 2, R * 0.08), R * 0.14);
    case 'triangle':
      return subdivideEdges(
        regularPoly(3, R * 1.22, -Math.PI / 2, R * 0.12).map((p) => ({ x: p.x, y: p.y + R * 0.14 })),
        R * 0.14
      );
    case 'diamond':
      return subdivideEdges(regularPoly(4, R * 1.12, -Math.PI / 2, R * 0.1), R * 0.14);
    case 'star': {
      const spikes = 5;
      const outer = R * 1.16;
      const inner = R * 0.68;
      const corners: Vec2[] = [];
      for (let i = 0; i < spikes * 2; i++) {
        const a = -Math.PI / 2 + (i / (spikes * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? outer : inner;
        corners.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad + R * 0.04 });
      }
      return subdivideEdges(roundedPoly(corners, R * 0.07, 3), R * 0.13);
    }
    case 'heart': {
      const n = 96;
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push({ x: (x / 16) * R * 1.04, y: (y / 16) * R * 1.04 - R * 0.06 });
      }
      return pts;
    }
    case 'cross': {
      const o = R * 0.96;
      const w = R * 0.48;
      const corners: Vec2[] = [
        { x: -w, y: -o },
        { x: w, y: -o },
        { x: w, y: -w },
        { x: o, y: -w },
        { x: o, y: w },
        { x: w, y: w },
        { x: w, y: o },
        { x: -w, y: o },
        { x: -w, y: w },
        { x: -o, y: w },
        { x: -o, y: -w },
        { x: -w, y: -w },
      ];
      return subdivideEdges(roundedPoly(corners, R * 0.08, 3), R * 0.13);
    }
    case 'capsule': {
      // Vertical capsule
      const rx = R * 0.82;
      const straight = R * 0.28;
      const arcN = 28;
      for (let i = 0; i <= arcN; i++) {
        const a = Math.PI + (i / arcN) * Math.PI;
        pts.push({ x: Math.cos(a) * rx, y: -straight + Math.sin(a) * rx });
      }
      for (let i = 0; i <= arcN; i++) {
        const a = (i / arcN) * Math.PI;
        pts.push({ x: Math.cos(a) * rx, y: straight + Math.sin(a) * rx });
      }
      return subdivideEdges(pts, R * 0.14);
    }
    case 'stadium': {
      // Horizontal capsule / stadium
      const ry = R * 0.82;
      const straight = R * 0.28;
      const arcN = 28;
      for (let i = 0; i <= arcN; i++) {
        const a = -Math.PI / 2 + (i / arcN) * Math.PI;
        pts.push({ x: straight + Math.cos(a) * ry, y: Math.sin(a) * ry });
      }
      for (let i = 0; i <= arcN; i++) {
        const a = Math.PI / 2 + (i / arcN) * Math.PI;
        pts.push({ x: -straight + Math.cos(a) * ry, y: Math.sin(a) * ry });
      }
      return subdivideEdges(pts, R * 0.14);
    }
    case 'shield': {
      const corners: Vec2[] = [
        { x: 0, y: -R * 1.02 },
        { x: R * 0.92, y: -R * 0.72 },
        { x: R * 0.88, y: R * 0.12 },
        { x: R * 0.56, y: R * 0.68 },
        { x: 0, y: R * 1.08 },
        { x: -R * 0.56, y: R * 0.68 },
        { x: -R * 0.88, y: R * 0.12 },
        { x: -R * 0.92, y: -R * 0.72 },
      ];
      return subdivideEdges(roundedPoly(corners, R * 0.16, 5), R * 0.13);
    }
    case 'clover': {
      const n = 96;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rad = R * (0.86 + 0.2 * Math.cos(4 * a));
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      return pts;
    }
    case 'arch': {
      const w = R * 0.88;
      const bottom = R * 0.92;
      const springY = -R * 0.08;
      const arcN = 36;
      for (let i = 0; i <= arcN; i++) {
        const a = Math.PI + (i / arcN) * Math.PI;
        pts.push({ x: Math.cos(a) * w, y: springY + Math.sin(a) * w });
      }
      pts.push({ x: w, y: bottom });
      pts.push({ x: -w, y: bottom });
      return subdivideEdges(roundedPoly(pts, R * 0.05, 2), R * 0.13);
    }
    case 'parallelogram': {
      const w = R * 0.88;
      const h = R * 0.84;
      const skew = R * 0.26;
      return subdivideEdges(
        roundedPoly(
          [
            { x: -w + skew, y: -h },
            { x: w + skew, y: -h },
            { x: w - skew, y: h },
            { x: -w - skew, y: h },
          ],
          R * 0.12,
          5
        ),
        R * 0.13
      );
    }
    case 'astroid': {
      const n = 88;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rad = R * (0.94 + 0.16 * Math.cos(4 * a + Math.PI));
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      return pts;
    }
    case 'gear-ring': {
      const n = 120;
      const teeth = 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const wave = Math.tanh(Math.sin(a * teeth) * 3.2);
        const rad = R * (0.94 + 0.095 * wave);
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      return pts;
    }
  }
}

export function buildArenaGeometry(shape: ArenaShapeId, radius: number): ArenaGeometry {
  let inner = generateRawShape(shape, radius);

  // Deduplicate tiny adjacent vertices
  const clean: Vec2[] = [];
  for (let i = 0; i < inner.length; i++) {
    const p = inner[i];
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.5) {
      clean.push(p);
    }
  }
  if (clean.length > 2) {
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 0.5) clean.pop();
  }
  inner = clean;

  // Ensure clockwise orientation in screen space (+x right, +y down => signedArea > 0)
  if (signedArea(inner) < 0) {
    inner.reverse();
  }

  const area = Math.abs(signedArea(inner));
  const flangeThickness = Math.max(20, radius * 0.095);

  const edges: ArenaEdge[] = [];
  let inRadius = Infinity;

  for (let i = 0; i < inner.length; i++) {
    const a = inner[i];
    const b = inner[(i + 1) % inner.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // For CW polygon in +y down coords, left-hand normal is (-dy, dx) -> points INWARD
    const nx = -dy / len;
    const ny = dx / len;
    edges.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, nx, ny, length: len });

    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const d = Math.hypot(mx, my);
    if (d < inRadius) inRadius = d;
  }

  // Compute mitered outer steel flange vertices
  const outerPoints: Vec2[] = [];
  const n = inner.length;
  for (let i = 0; i < n; i++) {
    const ePrev = edges[(i - 1 + n) % n];
    const eCurr = edges[i];
    // Outward normals are (-nx, -ny)
    let ox = -(ePrev.nx + eCurr.nx);
    let oy = -(ePrev.ny + eCurr.ny);
    const ol = Math.hypot(ox, oy) || 1;
    ox /= ol;
    oy /= ol;
    const dot = Math.max(0.45, ox * -eCurr.nx + oy * -eCurr.ny);
    const miter = Math.min(flangeThickness * 1.45, flangeThickness / dot);
    outerPoints.push({
      x: inner[i].x + ox * miter,
      y: inner[i].y + oy * miter,
    });
  }

  // Distribute perimeter hex bolts evenly along the flange centerline
  const bolts: Vec2[] = [];
  let totalPerim = 0;
  for (const e of edges) totalPerim += e.length;
  const targetBoltCount = shape === 'ring' ? 24 : 20;
  const boltStep = totalPerim / targetBoltCount;
  let accum = boltStep * 0.5;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const oa = outerPoints[i];
    const ob = outerPoints[(i + 1) % n];
    while (accum <= e.length) {
      const t = accum / e.length;
      const ix = e.ax + (e.bx - e.ax) * t;
      const iy = e.ay + (e.by - e.ay) * t;
      const ox = oa.x + (ob.x - oa.x) * t;
      const oy = oa.y + (ob.y - oa.y) * t;
      bolts.push({ x: ix * 0.44 + ox * 0.56, y: iy * 0.44 + oy * 0.56 });
      accum += boltStep;
    }
    accum -= e.length;
  }

  // Deterministic pseudo-random structural crack network across the steel flange
  const cracks: CrackLine[] = [];
  const crackCount = 18;
  let seed = 1337 + shape.length * 91;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let c = 0; c < crackCount; c++) {
    const idx = Math.floor((c / crackCount) * n) % n;
    const pIn = inner[idx];
    const pOut = outerPoints[idx];
    const dx = pOut.x - pIn.x;
    const dy = pOut.y - pIn.y;
    const perpX = -dy;
    const perpY = dx;
    const segs = 4;
    const cPts: Vec2[] = [{ x: pIn.x, y: pIn.y }];
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const jitter = (rand() - 0.5) * 0.45 * (s < segs ? 1 : 0.7);
      cPts.push({
        x: pIn.x + dx * t + perpX * jitter,
        y: pIn.y + dy * t + perpY * jitter,
      });
    }
    cracks.push({
      points: cPts,
      severity: 0.52 + (c % 6) * 0.075 + rand() * 0.05,
      width: 1.2 + rand() * 1.4,
      anchorAngle: Math.atan2(pIn.y, pIn.x),
    });
    // Small fork branch
    if (c % 2 === 0 && cPts.length >= 3) {
      const mid = cPts[2];
      cracks.push({
        points: [
          mid,
          {
            x: mid.x + dx * 0.32 + perpX * (rand() > 0.5 ? 0.48 : -0.48),
            y: mid.y + dy * 0.32 + perpY * (rand() > 0.5 ? 0.48 : -0.48),
          },
        ],
        severity: 0.72 + (c % 4) * 0.06,
        width: 0.9,
        anchorAngle: Math.atan2(pIn.y, pIn.x),
      });
    }
  }

  return {
    shape,
    radius,
    innerPoints: inner,
    outerPoints,
    edges,
    bolts,
    area,
    cracks,
    flangeThickness,
    inRadius,
  };
}

/** Fast ray-casting point-in-polygon check */
export function isPointInsideArena(arena: ArenaGeometry, x: number, y: number): boolean {
  const pts = arena.innerPoints;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Shatter the heavy flanged steel arena ring into realistic flying debris chunks */
export function shatterArenaIntoChunks(arena: ArenaGeometry, blastForce = 640): WallChunk[] {
  const n = arena.innerPoints.length;
  const targetChunks = Math.min(34, Math.max(18, Math.floor(n / 3)));
  const step = Math.max(1, Math.floor(n / targetChunks));
  const chunks: WallChunk[] = [];

  for (let i = 0; i < n; i += step) {
    const end = Math.min(n, i + step);
    const poly: Vec2[] = [];
    for (let k = i; k <= end; k++) {
      poly.push(arena.innerPoints[k % n]);
    }
    for (let k = end; k >= i; k--) {
      poly.push(arena.outerPoints[k % n]);
    }
    if (poly.length < 4) continue;

    // Centroid
    let cx = 0;
    let cy = 0;
    for (const p of poly) {
      cx += p.x;
      cy += p.y;
    }
    cx /= poly.length;
    cy /= poly.length;

    const local = poly.map((p) => ({ x: p.x - cx, y: p.y - cy }));
    const dist = Math.hypot(cx, cy) || 1;
    const rx = cx / dist;
    const ry = cy / dist;

    const speed = blastForce * (0.68 + Math.random() * 0.72);
    const tang = (Math.random() - 0.5) * 190;

    // Include 1 bolt near the middle of the chunk
    const midIdx = Math.floor((i + end) * 0.5) % n;
    const bIn = arena.innerPoints[midIdx];
    const bOut = arena.outerPoints[midIdx];
    const boltLocal = {
      x: bIn.x * 0.44 + bOut.x * 0.56 - cx,
      y: bIn.y * 0.44 + bOut.y * 0.56 - cy,
    };

    chunks.push({
      points: local,
      boltPos: [boltLocal],
      x: cx,
      y: cy,
      vx: rx * speed - ry * tang,
      vy: ry * speed + rx * tang - 50,
      angle: 0,
      angVel: (Math.random() - 0.5) * 9.5,
      glow: 1.0,
      hasHazard: chunks.length % 5 === 0,
      alpha: 1.0,
    });
  }

  return chunks;
}
