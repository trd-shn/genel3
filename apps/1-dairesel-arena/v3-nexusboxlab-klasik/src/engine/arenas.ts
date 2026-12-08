import { ArenaGeometry, ArenaShapeId, Vec2 } from '../types/simulation';

export interface ArenaShapeMeta {
  id: ArenaShapeId;
  name: string;
}

export const ARENA_SHAPES: ArenaShapeMeta[] = [
  { id: 'ring', name: 'Klasik Halka' },
  { id: 'square', name: 'Kare Hazne' },
  { id: 'rounded-square', name: 'Yuvarlak Kare' },
  { id: 'hexagon', name: 'Altıgen' },
  { id: 'octagon', name: 'Sekizgen' },
  { id: 'diamond', name: 'Elmas' },
  { id: 'pentagon', name: 'Beşgen' },
  { id: 'triangle', name: 'Üçgen' },
  { id: 'star', name: '5 Köşeli Yıldız' },
  { id: 'heart', name: 'Kalp' },
  { id: 'cross', name: 'Endüstriyel Haç' },
  { id: 'capsule', name: 'Kapsül' },
  { id: 'oval', name: 'Oval' },
  { id: 'shield', name: 'Zırhlı Kalkan' },
  { id: 'clover', name: 'Yonca' },
  { id: 'arch', name: 'Tünel Kemeri' },
  { id: 'trapezoid', name: 'Huni Trapez' },
  { id: 'decagon', name: 'Ongen Tambur' },
  { id: 'gear-ring', name: 'Dişli Stator' },
];

function regularPolygon(cx: number, cy: number, r: number, sides: number, rotOffset = 0): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function roundedRect(cx: number, cy: number, halfW: number, halfH: number, cornerR: number, segsPerCorner = 8): Vec2[] {
  const pts: Vec2[] = [];
  const r = Math.min(cornerR, halfW * 0.9, halfH * 0.9);
  const corners = [
    { x: cx + halfW - r, y: cy + halfH - r, start: 0 },
    { x: cx - halfW + r, y: cy + halfH - r, start: Math.PI * 0.5 },
    { x: cx - halfW + r, y: cy - halfH + r, start: Math.PI },
    { x: cx + halfW - r, y: cy - halfH + r, start: Math.PI * 1.5 },
  ];
  for (const c of corners) {
    for (let i = 0; i <= segsPerCorner; i++) {
      const a = c.start + (i / segsPerCorner) * (Math.PI * 0.5);
      pts.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
    }
  }
  return pts;
}

function subdividePoly(pts: Vec2[], maxSegLen: number): Vec2[] {
  const out: Vec2[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(dist / maxSegLen));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function ensureCCW(pts: Vec2[]): Vec2[] {
  // In screen coords (Y down), positive signed area means clockwise visually,
  // so inward normal of edge A->B = (-(by-ay), bx-ax) for signedArea > 0!
  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area2 += a.x * b.y - b.x * a.y;
  }
  // Normalize to positive signed area (clockwise in screen space -> right-hand inward normal = (-(dy), dx))
  if (area2 < 0) {
    return [...pts].reverse();
  }
  return pts;
}

export function buildArenaGeometry(
  shape: ArenaShapeId,
  cx: number,
  cy: number,
  radius: number
): ArenaGeometry {
  let raw: Vec2[] = [];

  switch (shape) {
    case 'ring':
      raw = regularPolygon(cx, cy, radius, 96, 0);
      break;

    case 'square':
      raw = subdividePoly(
        [
          { x: cx - radius * 0.88, y: cy - radius * 0.88 },
          { x: cx + radius * 0.88, y: cy - radius * 0.88 },
          { x: cx + radius * 0.88, y: cy + radius * 0.88 },
          { x: cx - radius * 0.88, y: cy + radius * 0.88 },
        ],
        28
      );
      break;

    case 'rounded-square':
      raw = roundedRect(cx, cy, radius * 0.9, radius * 0.9, radius * 0.24, 10);
      break;

    case 'hexagon':
      raw = subdividePoly(regularPolygon(cx, cy, radius * 1.02, 6, -Math.PI / 6), 24);
      break;

    case 'octagon':
      raw = subdividePoly(regularPolygon(cx, cy, radius * 1.01, 8, Math.PI / 8), 22);
      break;

    case 'diamond':
      raw = subdividePoly(regularPolygon(cx, cy, radius * 1.08, 4, 0), 24);
      break;

    case 'pentagon':
      raw = subdividePoly(regularPolygon(cx, cy, radius * 1.04, 5, -Math.PI / 2), 24);
      break;

    case 'triangle': {
      // Slightly blunted equilateral triangle so balls don't wedge permanently in sharp tips
      const basePts = regularPolygon(cx, cy + radius * 0.1, radius * 1.12, 3, -Math.PI / 2);
      const blunted: Vec2[] = [];
      for (let i = 0; i < 3; i++) {
        const prev = basePts[(i + 2) % 3];
        const curr = basePts[i];
        const next = basePts[(i + 1) % 3];
        const p1 = { x: curr.x + (prev.x - curr.x) * 0.12, y: curr.y + (prev.y - curr.y) * 0.12 };
        const p2 = { x: curr.x + (next.x - curr.x) * 0.12, y: curr.y + (next.y - curr.y) * 0.12 };
        for (let k = 0; k <= 5; k++) {
          const t = k / 5;
          const mt = 1 - t;
          blunted.push({
            x: mt * mt * p1.x + 2 * mt * t * curr.x + t * t * p2.x,
            y: mt * mt * p1.y + 2 * mt * t * curr.y + t * t * p2.y,
          });
        }
      }
      raw = subdividePoly(blunted, 24);
      break;
    }

    case 'star': {
      const pts: Vec2[] = [];
      const spikes = 5;
      const outer = radius * 1.08;
      const inner = radius * 0.64;
      for (let i = 0; i < spikes * 2; i++) {
        const a = -Math.PI / 2 + (i / (spikes * 2)) * Math.PI * 2;
        const r = i % 2 === 0 ? outer : inner;
        pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      raw = subdividePoly(pts, 20);
      break;
    }

    case 'heart': {
      const steps = 96;
      const scale = radius / 16.5;
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        raw.push({ x: cx + hx * scale, y: cy + (hy - 1.2) * scale });
      }
      break;
    }

    case 'cross': {
      const a = radius * 0.94;
      const b = radius * 0.44;
      raw = subdividePoly(
        [
          { x: cx - b, y: cy - a },
          { x: cx + b, y: cy - a },
          { x: cx + b, y: cy - b },
          { x: cx + a, y: cy - b },
          { x: cx + a, y: cy + b },
          { x: cx + b, y: cy + b },
          { x: cx + b, y: cy + a },
          { x: cx - b, y: cy + a },
          { x: cx - b, y: cy + b },
          { x: cx - a, y: cy + b },
          { x: cx - a, y: cy - b },
          { x: cx - b, y: cy - b },
        ],
        20
      );
      break;
    }

    case 'capsule':
      raw = roundedRect(cx, cy, radius * 0.78, radius * 1.06, radius * 0.76, 16);
      break;

    case 'oval': {
      const steps = 88;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        raw.push({ x: cx + Math.cos(a) * radius * 0.86, y: cy + Math.sin(a) * radius * 1.06 });
      }
      break;
    }

    case 'shield': {
      const pts: Vec2[] = [
        { x: cx - radius * 0.82, y: cy - radius * 0.82 },
        { x: cx, y: cy - radius * 0.96 },
        { x: cx + radius * 0.82, y: cy - radius * 0.82 },
        { x: cx + radius * 0.86, y: cy + radius * 0.1 },
        { x: cx + radius * 0.56, y: cy + radius * 0.66 },
        { x: cx, y: cy + radius * 1.04 },
        { x: cx - radius * 0.56, y: cy + radius * 0.66 },
        { x: cx - radius * 0.86, y: cy + radius * 0.1 },
      ];
      raw = subdividePoly(pts, 20);
      break;
    }

    case 'clover': {
      const steps = 112;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const r = radius * (0.86 + 0.18 * Math.cos(4 * a));
        raw.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      break;
    }

    case 'arch': {
      const w = radius * 0.86;
      const bottomY = cy + radius * 0.9;
      const archCenterY = cy - radius * 0.06;
      const pts: Vec2[] = [];
      const arcSteps = 44;
      for (let i = 0; i <= arcSteps; i++) {
        const a = Math.PI + (i / arcSteps) * Math.PI;
        pts.push({ x: cx + Math.cos(a) * w, y: archCenterY + Math.sin(a) * w });
      }
      pts.push({ x: cx + w, y: bottomY });
      pts.push({ x: cx - w, y: bottomY });
      raw = subdividePoly(pts, 22);
      break;
    }

    case 'trapezoid': {
      const pts: Vec2[] = [
        { x: cx - radius * 0.98, y: cy - radius * 0.8 },
        { x: cx + radius * 0.98, y: cy - radius * 0.8 },
        { x: cx + radius * 0.68, y: cy + radius * 0.9 },
        { x: cx - radius * 0.68, y: cy + radius * 0.9 },
      ];
      raw = subdividePoly(pts, 22);
      break;
    }

    case 'decagon':
      raw = subdividePoly(regularPolygon(cx, cy, radius * 1.0, 10, 0), 22);
      break;

    case 'gear-ring': {
      const steps = 144;
      const teeth = 12;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const wave = Math.tanh(Math.sin(a * teeth) * 3.2);
        const r = radius * (0.94 + 0.07 * wave);
        raw.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      break;
    }
  }

  const vertices = ensureCCW(raw);

  // Calculate exact shoelace area
  let area2 = 0;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    area2 += a.x * b.y - b.x * a.y;
  }
  const area = Math.abs(area2) * 0.5;

  const segments = vertices.map((a, i) => {
    const b = vertices[(i + 1) % vertices.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Since vertices are oriented clockwise in screen coords (Y down),
    // inward normal pointing toward interior is (-dy/len, dx/len)
    const nx = -dy / len;
    const ny = dx / len;
    return { ax: a.x, ay: a.y, bx: b.x, by: b.y, nx, ny, len, stress: 0 };
  });

  return { vertices, area, radius, segments };
}

export function isPointInsidePolygon(px: number, py: number, vertices: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const xi = vertices[i].x;
    const yi = vertices[i].y;
    const xj = vertices[j].x;
    const yj = vertices[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getArenaMiniPath(shape: ArenaShapeId): string {
  const geom = buildArenaGeometry(shape, 24, 24, 18);
  if (!geom.vertices.length) return '';
  return (
    geom.vertices
      .map((v, i) => `${i === 0 ? 'M' : 'L'}${v.x.toFixed(1)},${v.y.toFixed(1)}`)
      .join(' ') + ' Z'
  );
}
