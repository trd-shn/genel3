import type { PalName, Part } from './geometry';

type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

export interface Pal {
  dark: string;
  mid: string;
  light: string;
  hi: string;
}

export const PAL: Record<PalName, Pal> = {
  steel: { dark: '#2b323b', mid: '#7d8b9b', light: '#c3cfdb', hi: '#f2f6fa' },
  yellow: { dark: '#6b4d00', mid: '#e9a90b', light: '#ffd95a', hi: '#fff3b8' },
  orange: { dark: '#6a2a0a', mid: '#e0661c', light: '#ff9d5c', hi: '#ffd9bd' },
  red: { dark: '#5c0f12', mid: '#c4262b', light: '#f0646a', hi: '#ffc4c6' },
  blue: { dark: '#10294d', mid: '#2f6fc0', light: '#79b2f0', hi: '#d4e8ff' },
};

export function rivet(ctx: Ctx, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#f4f7fb');
  g.addColorStop(0.6, '#8e99a6');
  g.addColorStop(1, '#3a424c');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.stroke();
}

export function hexBolt(ctx: Ctx, x: number, y: number, r: number, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * TAU;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, '#e3e9ef');
  g.addColorStop(1, '#4b535d');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#14181c';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.42, 0, TAU);
  ctx.fillStyle = '#20262c';
  ctx.fill();
}

function polyPath(ctx: Ctx, pts: number[]) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

export function tube(ctx: Ctx, pts: number[], r: number, pal: Pal) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  path();
  ctx.strokeStyle = '#0b0d10';
  ctx.lineWidth = r * 2 + 6;
  ctx.stroke();
  path();
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = r * 2;
  ctx.stroke();
  path();
  ctx.strokeStyle = pal.mid;
  ctx.lineWidth = r * 1.62;
  ctx.stroke();
  path();
  ctx.strokeStyle = pal.light;
  ctx.lineWidth = r * 0.84;
  ctx.stroke();
  path();
  ctx.strokeStyle = pal.hi;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = r * 0.26;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function slab(ctx: Ctx, pts: number[], pal: Pal, hazard: boolean) {
  let minx = Infinity;
  let miny = Infinity;
  let maxx = -Infinity;
  let maxy = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    minx = Math.min(minx, pts[i]);
    maxx = Math.max(maxx, pts[i]);
    miny = Math.min(miny, pts[i + 1]);
    maxy = Math.max(maxy, pts[i + 1]);
  }
  const g = ctx.createLinearGradient(minx, miny, maxx, maxy);
  g.addColorStop(0, pal.light);
  g.addColorStop(0.45, pal.mid);
  g.addColorStop(1, pal.dark);
  polyPath(ctx, pts);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  polyPath(ctx, pts);
  ctx.clip();
  if (hazard) {
    polyPath(ctx, pts);
    ctx.lineWidth = 30;
    ctx.strokeStyle = '#e9b30c';
    ctx.lineJoin = 'miter';
    ctx.stroke();
    polyPath(ctx, pts);
    ctx.strokeStyle = '#14161a';
    ctx.setLineDash([20, 20]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // bevel
  polyPath(ctx, pts);
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();
  polyPath(ctx, pts);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  // brushed lines
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  const span = Math.max(maxx - minx, maxy - miny);
  for (let s = 0; s < span; s += 7) {
    ctx.beginPath();
    ctx.moveTo(minx, miny + s);
    ctx.lineTo(maxx, miny + s);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  polyPath(ctx, pts);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0b0d10';
  ctx.lineJoin = 'round';
  ctx.stroke();
  // rivets near vertices
  let cx = 0;
  let cy = 0;
  const n = pts.length / 2;
  for (let i = 0; i < pts.length; i += 2) {
    cx += pts[i];
    cy += pts[i + 1];
  }
  cx /= n;
  cy /= n;
  for (let i = 0; i < pts.length; i += 2) {
    const dx = cx - pts[i];
    const dy = cy - pts[i + 1];
    const l = Math.hypot(dx, dy) || 1;
    if (l < 40) continue;
    rivet(ctx, pts[i] + (dx / l) * 18, pts[i + 1] + (dy / l) * 18, 5);
  }
}

export function drawPart(ctx: Ctx, part: Part) {
  const pal = PAL[part.pal];
  ctx.save();
  ctx.translate(part.x, part.y);
  ctx.rotate(part.a);
  for (const v of part.vis) {
    if (v.k === 'tube') tube(ctx, v.pts, v.r, pal);
    else slab(ctx, v.pts, pal, part.hazard);
  }
  if (part.decor) part.decor(ctx, part);
  ctx.restore();
}

export function hub(ctx: Ctx, x: number, y: number, r: number, pal: Pal = PAL.steel, rot = 0) {
  ctx.beginPath();
  ctx.arc(x, y, r + 3, 0, TAU);
  ctx.fillStyle = '#0b0d10';
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, pal.hi);
  g.addColorStop(0.5, pal.mid);
  g.addColorStop(1, pal.dark);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.stroke();
  const br = r * 0.68;
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * TAU;
    rivet(ctx, x + Math.cos(a) * br, y + Math.sin(a) * br, Math.max(2, r * 0.1));
  }
  hexBolt(ctx, x, y, r * 0.34, rot);
}

export function gear(ctx: Ctx, x: number, y: number, r: number, teeth: number, rot: number, pal: Pal = PAL.steel) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const ro = r;
  const ri = r * 0.82;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * TAU;
    const st = TAU / teeth;
    const pts = [
      [ri, a0],
      [ro, a0 + st * 0.16],
      [ro, a0 + st * 0.5 - st * 0.1],
      [ri, a0 + st * 0.5 + st * 0.05],
    ];
    for (let k = 0; k < pts.length; k++) {
      const px = Math.cos(pts[k][1]) * pts[k][0];
      const py = Math.sin(pts[k][1]) * pts[k][0];
      if (i === 0 && k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, pal.light);
  g.addColorStop(0.6, pal.mid);
  g.addColorStop(1, pal.dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0b0d10';
  ctx.stroke();
  // lightening holes
  const holes = 5;
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.15, 0, TAU);
    ctx.fillStyle = '#12161a';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, TAU);
  ctx.fillStyle = pal.dark;
  ctx.fill();
  ctx.restore();
}

/** Hydraulic cylinder: fixed body at A, chrome rod ends at B. */
export function cylinderTo(
  ctx: Ctx,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  bodyLen: number,
  w: number,
  pal: Pal = PAL.yellow,
) {
  const dx = bx - ax;
  const dy = by - ay;
  const L = Math.hypot(dx, dy);
  if (L < 2) return;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  const bl = Math.min(bodyLen, L);
  // rod
  if (L > bl) {
    const rw = w * 0.4;
    const g = ctx.createLinearGradient(0, -rw / 2, 0, rw / 2);
    g.addColorStop(0, '#6e7a87');
    g.addColorStop(0.25, '#f5f8fb');
    g.addColorStop(0.55, '#aab4bf');
    g.addColorStop(1, '#4a535d');
    ctx.fillStyle = g;
    ctx.fillRect(bl - 4, -rw / 2, L - bl + 4, rw);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bl - 4, -rw / 2, L - bl + 4, rw);
  }
  // body
  const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  g.addColorStop(0, pal.dark);
  g.addColorStop(0.18, pal.light);
  g.addColorStop(0.4, pal.mid);
  g.addColorStop(1, pal.dark);
  ctx.fillStyle = g;
  ctx.fillRect(0, -w / 2, bl, w);
  // hazard-ish bands
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(bl * 0.18, -w / 2, 5, w);
  ctx.fillRect(bl * 0.78, -w / 2, 5, w);
  // end caps
  const cg = ctx.createLinearGradient(0, -w / 2 - 4, 0, w / 2 + 4);
  cg.addColorStop(0, '#59626d');
  cg.addColorStop(0.3, '#c4ced8');
  cg.addColorStop(1, '#2b323b');
  ctx.fillStyle = cg;
  ctx.fillRect(-8, -w / 2 - 4, 14, w + 8);
  ctx.fillRect(bl - 12, -w / 2 - 4, 14, w + 8);
  ctx.strokeStyle = '#0b0d10';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, -w / 2, bl, w);
  ctx.strokeRect(-8, -w / 2 - 4, 14, w + 8);
  ctx.strokeRect(bl - 12, -w / 2 - 4, 14, w + 8);
  // port fittings
  ctx.fillStyle = '#20262c';
  ctx.fillRect(bl * 0.1, -w / 2 - 8, 9, 8);
  ctx.fillRect(bl * 0.8, w / 2, 9, 8);
  rivet(ctx, 0, 0, 4);
  // clevis
  ctx.beginPath();
  ctx.arc(L, 0, w * 0.26, 0, TAU);
  ctx.fillStyle = '#9aa6b2';
  ctx.fill();
  ctx.strokeStyle = '#0b0d10';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function gauge(ctx: Ctx, x: number, y: number, r: number, val: number, label = 'BAR') {
  const ring = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  ring.addColorStop(0, '#e9eef3');
  ring.addColorStop(1, '#4b535d');
  ctx.beginPath();
  ctx.arc(x, y, r + 5, 0, TAU);
  ctx.fillStyle = ring;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0b0d10';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#f4f1e6';
  ctx.fill();
  const a0 = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  // red zone
  ctx.beginPath();
  ctx.arc(x, y, r * 0.8, a0 + sweep * 0.78, a0 + sweep);
  ctx.lineWidth = r * 0.12;
  ctx.strokeStyle = '#c4262b';
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#1a1e24';
  for (let i = 0; i <= 10; i++) {
    const a = a0 + (i / 10) * sweep;
    const l = i % 5 === 0 ? 0.28 : 0.15;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.lineTo(x + Math.cos(a) * r * (0.92 - l), y + Math.sin(a) * r * (0.92 - l));
    ctx.stroke();
  }
  ctx.fillStyle = '#1a1e24';
  ctx.font = `bold ${Math.round(r * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + r * 0.45);
  const na = a0 + sweep * Math.max(0, Math.min(1, val));
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(na) * r * 0.15, y - Math.sin(na) * r * 0.15);
  ctx.lineTo(x + Math.cos(na) * r * 0.82, y + Math.sin(na) * r * 0.82);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#c4262b';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.1, 0, TAU);
  ctx.fillStyle = '#1a1e24';
  ctx.fill();
  // glass glare
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.7);
  ctx.lineWidth = r * 0.14;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
}

/** Electric motor + gearbox, axis along +x from (x,y), rotated by `ang`. */
export function motor(ctx: Ctx, x: number, y: number, ang: number, len = 120, w = 70, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // gearbox
  const gb = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  gb.addColorStop(0, '#79b2f0');
  gb.addColorStop(0.3, '#2f6fc0');
  gb.addColorStop(1, '#10294d');
  ctx.fillStyle = gb;
  ctx.fillRect(0, -w * 0.5, len * 0.38, w);
  ctx.strokeStyle = '#06101f';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, -w * 0.5, len * 0.38, w);
  // motor body with cooling fins
  const mb = ctx.createLinearGradient(0, -w * 0.42, 0, w * 0.42);
  mb.addColorStop(0, '#8e9aa8');
  mb.addColorStop(0.3, '#e1e8ef');
  mb.addColorStop(1, '#3c444d');
  ctx.fillStyle = mb;
  ctx.fillRect(len * 0.38, -w * 0.42, len * 0.62, w * 0.84);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 9; i++) ctx.fillRect(len * 0.42 + i * (len * 0.055), -w * 0.42, 3, w * 0.84);
  ctx.strokeStyle = '#0b0d10';
  ctx.strokeRect(len * 0.38, -w * 0.42, len * 0.62, w * 0.84);
  // fan cap
  ctx.fillStyle = '#20262c';
  ctx.fillRect(len, -w * 0.34, 12, w * 0.68);
  ctx.strokeStyle = '#8a95a1';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(len + 2, i * w * 0.12);
    ctx.lineTo(len + 10, i * w * 0.12);
    ctx.stroke();
  }
  void t;
  // terminal box
  ctx.fillStyle = '#e9a90b';
  ctx.fillRect(len * 0.6, -w * 0.42 - 12, 26, 12);
  ctx.strokeStyle = '#0b0d10';
  ctx.strokeRect(len * 0.6, -w * 0.42 - 12, 26, 12);
  rivet(ctx, 8, -w * 0.38, 3.5);
  rivet(ctx, 8, w * 0.38, 3.5);
  ctx.restore();
}

export function hazardBar(ctx: Ctx, x: number, y: number, w: number, h: number, off = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#e9b30c';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#14161a';
  const s = h * 1.2;
  for (let i = -h * 2; i < w + h * 2; i += s * 2) {
    ctx.beginPath();
    ctx.moveTo(x + i + off, y + h);
    ctx.lineTo(x + i + s + off, y + h);
    ctx.lineTo(x + i + s + h + off, y);
    ctx.lineTo(x + i + h + off, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#0b0d10';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}
