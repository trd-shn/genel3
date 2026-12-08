import type { ArenaGeometry, ArenaShapeId, WallShard } from '../types/sim';

export const BASE_ARENA_RADIUS = 235;

function subdivideClosed(pts: { x: number; y: number }[], maxSegLen: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(d / maxSegLen));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function roundPolygon(pts: { x: number; y: number }[], cornerRadius: number, arcSteps = 5): { x: number; y: number }[] {
  const n = pts.length;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-4 || l2 < 1e-4) {
      out.push(curr);
      continue;
    }
    const maxR = Math.min(cornerRadius, l1 * 0.42, l2 * 0.42);
    const u1x = v1x / l1;
    const u1y = v1y / l1;
    const u2x = v2x / l2;
    const u2y = v2y / l2;
    const pStart = { x: curr.x + u1x * maxR, y: curr.y + u1y * maxR };
    const pEnd = { x: curr.x + u2x * maxR, y: curr.y + u2y * maxR };

    for (let s = 0; s <= arcSteps; s++) {
      const t = s / arcSteps;
      const omt = 1 - t;
      // Quadratic bezier fillet
      out.push({
        x: omt * omt * pStart.x + 2 * omt * t * curr.x + t * t * pEnd.x,
        y: omt * omt * pStart.y + 2 * omt * t * curr.y + t * t * pEnd.y,
      });
    }
  }
  return out;
}

function regularPoly(sides: number, R: number, startAngle: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < sides; i++) {
    const a = startAngle + (i / sides) * Math.PI * 2;
    pts.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
  }
  return pts;
}

function signedArea(pts: { x: number; y: number }[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum * 0.5;
}

export function buildArenaGeometry(shape: ArenaShapeId, scale: number): ArenaGeometry {
  const R = BASE_ARENA_RADIUS * scale;
  let raw: { x: number; y: number }[] = [];

  switch (shape) {
    case 'ring': {
      const steps = 112;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        raw.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
      }
      break;
    }
    case 'square': {
      const h = R * 0.9;
      raw = subdivideClosed(
        roundPolygon(
          [
            { x: -h, y: -h },
            { x: h, y: -h },
            { x: h, y: h },
            { x: -h, y: h },
          ],
          14 * scale,
          3
        ),
        16 * scale
      );
      break;
    }
    case 'rounded-square': {
      const h = R * 0.92;
      raw = subdivideClosed(
        roundPolygon(
          [
            { x: -h, y: -h },
            { x: h, y: -h },
            { x: h, y: h },
            { x: -h, y: h },
          ],
          62 * scale,
          7
        ),
        16 * scale
      );
      break;
    }
    case 'hexagon': {
      raw = subdivideClosed(roundPolygon(regularPoly(6, R * 1.02, -Math.PI / 6), 20 * scale, 4), 16 * scale);
      break;
    }
    case 'octagon': {
      raw = subdivideClosed(roundPolygon(regularPoly(8, R * 1.02, Math.PI / 8), 16 * scale, 4), 16 * scale);
      break;
    }
    case 'pentagon': {
      raw = subdivideClosed(roundPolygon(regularPoly(5, R * 1.05, -Math.PI / 2), 22 * scale, 4), 16 * scale);
      break;
    }
    case 'triangle': {
      raw = subdivideClosed(roundPolygon(regularPoly(3, R * 1.18, -Math.PI / 2), 44 * scale, 6), 16 * scale);
      // Center visually
      for (const p of raw) p.y += R * 0.14;
      break;
    }
    case 'diamond': {
      raw = subdivideClosed(
        roundPolygon(
          [
            { x: 0, y: -R * 1.08 },
            { x: R * 1.02, y: 0 },
            { x: 0, y: R * 1.08 },
            { x: -R * 1.02, y: 0 },
          ],
          28 * scale,
          5
        ),
        16 * scale
      );
      break;
    }
    case 'star-5': {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
        const rad = i % 2 === 0 ? R * 1.12 : R * 0.66;
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      raw = subdivideClosed(roundPolygon(pts, 20 * scale, 4), 14 * scale);
      break;
    }
    case 'star-8': {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rad = i % 2 === 0 ? R * 1.08 : R * 0.78;
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      raw = subdivideClosed(roundPolygon(pts, 14 * scale, 3), 14 * scale);
      break;
    }
    case 'heart': {
      const steps = 112;
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        raw.push({ x: (hx / 15.2) * R, y: ((hy + 2.2) / 14.8) * R });
      }
      break;
    }
    case 'cross': {
      const a = R * 0.96;
      const b = R * 0.48;
      const pts = [
        { x: -b, y: -a },
        { x: b, y: -a },
        { x: b, y: -b },
        { x: a, y: -b },
        { x: a, y: b },
        { x: b, y: b },
        { x: b, y: a },
        { x: -b, y: a },
        { x: -b, y: b },
        { x: -a, y: b },
        { x: -a, y: -b },
        { x: -b, y: -b },
      ];
      raw = subdivideClosed(roundPolygon(pts, 20 * scale, 4), 14 * scale);
      break;
    }
    case 'capsule': {
      const halfStraight = R * 0.34;
      const capR = R * 0.72;
      const arcN = 32;
      for (let i = 0; i <= arcN; i++) {
        const a = -Math.PI / 2 + (i / arcN) * Math.PI;
        raw.push({ x: halfStraight + Math.cos(a) * capR, y: Math.sin(a) * capR });
      }
      for (let i = 0; i <= arcN; i++) {
        const a = Math.PI / 2 + (i / arcN) * Math.PI;
        raw.push({ x: -halfStraight + Math.cos(a) * capR, y: Math.sin(a) * capR });
      }
      raw = subdivideClosed(raw, 16 * scale);
      break;
    }
    case 'oval-v': {
      const steps = 108;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        raw.push({ x: Math.cos(a) * R * 0.84, y: Math.sin(a) * R * 1.12 });
      }
      break;
    }
    case 'oval-h': {
      const steps = 108;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        raw.push({ x: Math.cos(a) * R * 1.12, y: Math.sin(a) * R * 0.84 });
      }
      break;
    }
    case 'shield': {
      const pts = [
        { x: -R * 0.86, y: -R * 0.84 },
        { x: 0, y: -R * 1.0 },
        { x: R * 0.86, y: -R * 0.84 },
        { x: R * 0.88, y: -R * 0.05 },
        { x: R * 0.62, y: R * 0.62 },
        { x: 0, y: R * 1.06 },
        { x: -R * 0.62, y: R * 0.62 },
        { x: -R * 0.88, y: -R * 0.05 },
      ];
      raw = subdivideClosed(roundPolygon(pts, 32 * scale, 5), 15 * scale);
      break;
    }
    case 'gear': {
      const teeth = 12;
      const steps = teeth * 8;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const wave = Math.tanh(Math.sin(a * teeth) * 3.2);
        const rad = R * (0.94 + wave * 0.1);
        raw.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      break;
    }
    case 'clover': {
      const steps = 120;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rad = R * (0.88 + 0.19 * Math.abs(Math.cos(2 * a + Math.PI / 4)));
        raw.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      break;
    }
    case 'silo': {
      const w = R * 0.88;
      const flatY = R * 0.88;
      const arcN = 40;
      const archCenterY = -R * 0.1;
      for (let i = 0; i <= arcN; i++) {
        const a = Math.PI + (i / arcN) * Math.PI;
        raw.push({ x: Math.cos(a) * w, y: archCenterY + Math.sin(a) * (w * 1.02) });
      }
      raw.push({ x: w, y: flatY });
      raw.push({ x: -w, y: flatY });
      raw = subdivideClosed(roundPolygon(raw, 18 * scale, 3), 15 * scale);
      break;
    }
  }

  // Ensure positive signed area (clockwise on screen coords with Y down -> inward normal is left-hand = (-dy, dx))
  if (signedArea(raw) < 0) {
    raw.reverse();
  }

  // Clean tiny duplicate vertices
  const vertices: { x: number; y: number }[] = [];
  for (let i = 0; i < raw.length; i++) {
    const curr = raw[i];
    const prev = vertices[vertices.length - 1];
    if (!prev || Math.hypot(curr.x - prev.x, curr.y - prev.y) > 1.2) {
      vertices.push(curr);
    }
  }
  if (
    vertices.length > 3 &&
    Math.hypot(
      vertices[0].x - vertices[vertices.length - 1].x,
      vertices[0].y - vertices[vertices.length - 1].y
    ) < 1.2
  ) {
    vertices.pop();
  }

  const normals: { x: number; y: number }[] = [];
  const lengths: number[] = [];
  let maxR = 0;
  const n = vertices.length;

  for (let i = 0; i < n; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    lengths.push(len);
    // In canvas Y-down coords, positive signedArea means clockwise; inward normal is (-dy/len, dx/len)
    normals.push({ x: -dy / len, y: dx / len });
    const mr = Math.hypot(a.x, a.y);
    if (mr > maxR) maxR = mr;
  }

  const area = Math.abs(signedArea(vertices));

  return {
    shape,
    vertices,
    normals,
    lengths,
    area,
    boundingRadius: maxR,
    segStress: new Float32Array(n),
    segDeflection: new Float32Array(n),
    segColors: new Array(n).fill(null),
  };
}

export function isPointInsideArena(x: number, y: number, arena: ArenaGeometry): boolean {
  const verts = arena.vertices;
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const xi = verts[i].x;
    const yi = verts[i].y;
    const xj = verts[j].x;
    const yj = verts[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function minDistToArenaWall(x: number, y: number, arena: ArenaGeometry): number {
  const verts = arena.vertices;
  const n = verts.length;
  let minD2 = Infinity;
  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const len2 = abx * abx + aby * aby || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / len2));
    const px = a.x + abx * t;
    const py = a.y + aby * t;
    const d2 = (x - px) * (x - px) + (y - py) * (y - py);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

export function buildArenaWallShards(
  arena: ArenaGeometry,
  thickness: number,
  burstForce: number
): WallShard[] {
  const verts = arena.vertices;
  const n = verts.length;
  const shardCount = Math.min(34, Math.max(20, Math.floor(n / 4)));
  const shards: WallShard[] = [];

  for (let s = 0; s < shardCount; s++) {
    const startIdx = Math.floor((s / shardCount) * n);
    const endIdx = Math.floor(((s + 1) / shardCount) * n);
    if (endIdx <= startIdx) continue;

    const innerPts: { x: number; y: number }[] = [];
    const outerPts: { x: number; y: number }[] = [];
    let avgStress = 0;
    let totalLen = 0;

    for (let i = startIdx; i <= endIdx; i++) {
      const idx = i % n;
      const p = verts[idx];
      const nPrev = arena.normals[(idx - 1 + n) % n];
      const nCurr = arena.normals[idx];
      let ox = -(nPrev.x + nCurr.x);
      let oy = -(nPrev.y + nCurr.y);
      const ol = Math.hypot(ox, oy) || 1;
      ox /= ol;
      oy /= ol;

      const jitter = i === startIdx || i === endIdx ? (Math.random() - 0.5) * 4 : 0;
      innerPts.push({ x: p.x + ox * jitter, y: p.y + oy * jitter });
      outerPts.push({
        x: p.x + ox * (thickness + (Math.random() - 0.5) * 4),
        y: p.y + oy * (thickness + (Math.random() - 0.5) * 4),
      });
      avgStress += arena.segStress[idx];
      if (i < endIdx) totalLen += arena.lengths[idx];
    }
    avgStress /= Math.max(1, endIdx - startIdx);

    const poly = [...innerPts, ...outerPts.reverse()];
    let cx = 0;
    let cy = 0;
    for (const pt of poly) {
      cx += pt.x;
      cy += pt.y;
    }
    cx /= poly.length;
    cy /= poly.length;

    const relPts = poly.map((pt) => ({ x: pt.x - cx, y: pt.y - cy }));
    const dist = Math.hypot(cx, cy) || 1;
    const radialSpeed = (290 + Math.random() * 280 + avgStress * 160) * burstForce;
    const tangJitter = (Math.random() - 0.5) * 140 * burstForce;
    const rx = cx / dist;
    const ry = cy / dist;

    shards.push({
      points: relPts,
      cx,
      cy,
      vx: rx * radialSpeed - ry * tangJitter,
      vy: ry * radialSpeed + rx * tangJitter - 55,
      angle: 0,
      angVel: (Math.random() - 0.5) * 11 * burstForce,
      thickness,
      glow: 1.0,
      hasBolt: s % 2 === 0,
      length: totalLen,
    });
  }

  return shards;
}
