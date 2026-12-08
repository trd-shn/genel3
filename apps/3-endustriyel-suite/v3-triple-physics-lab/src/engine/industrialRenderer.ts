import { DecorativePart, MachineCollider } from './machines';
import { Ball, CrushPhysicsWorld } from './physicsEngine';
import { MachineFinishId } from '../types/simulation';

interface FinishTheme {
  metalLight: string;
  metalMid: string;
  metalDark: string;
  metalDeep: string;
  anvilLight: string;
  anvilDark: string;
  stripeA: string;
  stripeB: string;
  boltColor: string;
  accentGlow: string;
  ringOuter: string;
  ringInner: string;
}

const FINISH_THEMES: Record<MachineFinishId, FinishTheme> = {
  'industrial-steel': {
    metalLight: '#d8e1ec',
    metalMid: '#7c8899',
    metalDark: '#3c4554',
    metalDeep: '#1d222c',
    anvilLight: '#697485',
    anvilDark: '#262c36',
    stripeA: '#f5b800',
    stripeB: '#16181e',
    boltColor: '#cbd5e1',
    accentGlow: '#f59e0b',
    ringOuter: '#475569',
    ringInner: '#1e293b',
  },
  'hazard-forge': {
    metalLight: '#fcd34d',
    metalMid: '#d97706',
    metalDark: '#78350f',
    metalDeep: '#1f1916',
    anvilLight: '#57534e',
    anvilDark: '#1c1917',
    stripeA: '#fbbf24',
    stripeB: '#111111',
    boltColor: '#fef3c7',
    accentGlow: '#fb923c',
    ringOuter: '#78350f',
    ringInner: '#292524',
  },
  'dark-carbon': {
    metalLight: '#64748b',
    metalMid: '#334155',
    metalDark: '#1e293b',
    metalDeep: '#090d16',
    anvilLight: '#475569',
    anvilDark: '#0f172a',
    stripeA: '#ef4444',
    stripeB: '#0f172a',
    boltColor: '#94a3b8',
    accentGlow: '#ef4444',
    ringOuter: '#334155',
    ringInner: '#0f172a',
  },
  titanium: {
    metalLight: '#f1f5f9',
    metalMid: '#a1b0c4',
    metalDark: '#526075',
    metalDeep: '#242c38',
    anvilLight: '#8b9cb5',
    anvilDark: '#333e50',
    stripeA: '#38bdf8',
    stripeB: '#1e293b',
    boltColor: '#f8fafc',
    accentGlow: '#38bdf8',
    ringOuter: '#64748b',
    ringInner: '#1e293b',
  },
  'brass-foundry': {
    metalLight: '#fef08a',
    metalMid: '#ca8a04',
    metalDark: '#713f12',
    metalDeep: '#2e1a08',
    anvilLight: '#78716c',
    anvilDark: '#292524',
    stripeA: '#facc15',
    stripeB: '#27201a',
    boltColor: '#fde68a',
    accentGlow: '#eab308',
    ringOuter: '#854d0e',
    ringInner: '#292524',
  },
  'neon-forge': {
    metalLight: '#67e8f9',
    metalMid: '#0e7490',
    metalDark: '#164e63',
    metalDeep: '#082032',
    anvilLight: '#4c1d95',
    anvilDark: '#1e1b4b',
    stripeA: '#22d3ee',
    stripeB: '#0f172a',
    boltColor: '#a5f3fc',
    accentGlow: '#06b6d4',
    ringOuter: '#0891b2',
    ringInner: '#0f172a',
  },
};

// Image cache for custom ball/backdrop uploads
const imageCache = new Map<string, HTMLImageElement>();

function getLoadedImage(url: string | null): HTMLImageElement | null {
  if (!url) return null;
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    imageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, boltColor: string) {
  ctx.save();
  ctx.translate(x, y);
  // Recessed dark washer shadow
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  ctx.fill();

  // Hex head
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.45, boltColor);
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Inner Allen socket
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.restore();
}

function drawHazardBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colorA: string,
  colorB: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = colorA;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = colorB;
  const stripeW = 9;
  const total = w + h + 40;
  for (let offset = -h - 20; offset < total; offset += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x + offset, y);
    ctx.lineTo(x + offset + stripeW, y);
    ctx.lineTo(x + offset + stripeW - h, y + h);
    ctx.lineTo(x + offset - h, y + h);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle grime & top highlight over hazard paint
  const sheen = ctx.createLinearGradient(x, y, x, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.5, 'rgba(0,0,0,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function drawDecoration(ctx: CanvasRenderingContext2D, dec: DecorativePart, theme: FinishTheme) {
  ctx.save();

  if (dec.kind === 'chrome-rod' && dec.x2 !== undefined && dec.y2 !== undefined) {
    const dx = dec.x2 - dec.x1;
    const dy = dec.y2 - dec.y1;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      const angle = Math.atan2(dy, dx);
      const w = dec.width ?? 14;
      ctx.translate(dec.x1, dec.y1);
      ctx.rotate(angle);

      const g = ctx.createLinearGradient(0, -w * 0.5, 0, w * 0.5);
      g.addColorStop(0, '#334155');
      g.addColorStop(0.22, '#f8fafc');
      g.addColorStop(0.42, '#ffffff');
      g.addColorStop(0.65, '#94a3b8');
      g.addColorStop(0.88, '#334155');
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.fillRect(0, -w * 0.5, len, w);

      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, -w * 0.5, len, w);
    }
  } else if (dec.kind === 'hydraulic-cylinder' && dec.x2 !== undefined && dec.y2 !== undefined) {
    const dx = dec.x2 - dec.x1;
    const dy = dec.y2 - dec.y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const w = dec.width ?? 34;

    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(angle);

    // Heavy cast-iron outer cylinder barrel
    const g = ctx.createLinearGradient(0, -w * 0.5, 0, w * 0.5);
    g.addColorStop(0, theme.metalDeep);
    g.addColorStop(0.25, theme.metalMid);
    g.addColorStop(0.45, theme.metalLight);
    g.addColorStop(0.75, theme.metalDark);
    g.addColorStop(1, '#090b0f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(0, -w * 0.5, len, w, 4);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Machined cooling ribs along hydraulic barrel
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    for (let rx = 10; rx < len - 10; rx += 8) {
      ctx.beginPath();
      ctx.moveTo(rx, -w * 0.48);
      ctx.lineTo(rx, w * 0.48);
      ctx.stroke();
    }

    // Black rubber oil-wiper seal gland at rod exit
    ctx.fillStyle = '#111827';
    ctx.fillRect(len - 8, -w * 0.56, 10, w * 1.12);
    ctx.strokeStyle = theme.accentGlow;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(len - 8, -w * 0.56, 10, w * 1.12);

    // End flange bolts
    drawHexBolt(ctx, 6, -w * 0.34, 3.2, theme.boltColor);
    drawHexBolt(ctx, 6, w * 0.34, 3.2, theme.boltColor);
  } else if (dec.kind === 'guide-rail' && dec.x2 !== undefined && dec.y2 !== undefined) {
    const dx = dec.x2 - dec.x1;
    const dy = dec.y2 - dec.y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const w = dec.width ?? 10;

    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(angle);

    const g = ctx.createLinearGradient(0, -w * 0.5, 0, w * 0.5);
    g.addColorStop(0, '#1e293b');
    g.addColorStop(0.35, '#94a3b8');
    g.addColorStop(0.55, '#cbd5e1');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, -w * 0.5, len, w);

    // Center linear track groove
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, -w * 0.14, len, w * 0.28);
  } else if (dec.kind === 'support-bracket' && dec.x2 !== undefined && dec.y2 !== undefined) {
    const dx = dec.x2 - dec.x1;
    const dy = dec.y2 - dec.y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const w = dec.width ?? 50;

    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, -w * 0.5, 0, w * 0.5);
    g.addColorStop(0, '#1e2430');
    g.addColorStop(0.5, '#3b4454');
    g.addColorStop(1, '#141820');
    ctx.fillStyle = g;
    ctx.fillRect(0, -w * 0.5, len, w);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, -w * 0.5, len, w);
  } else if (dec.kind === 'gear-wheel') {
    const r = dec.radius ?? 45;
    const teeth = dec.teeth ?? 10;
    const a = dec.angle ?? 0;

    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(a);

    // Outer cast-iron gear body
    const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.15);
    g.addColorStop(0, theme.metalLight);
    g.addColorStop(0.55, theme.metalMid);
    g.addColorStop(1, theme.metalDeep);

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#0b0e14';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Recessed spoked web
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9, 13, 20, 0.52)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 5 Heavy Cast Spokes
    const spokes = 5;
    for (let i = 0; i < spokes; i++) {
      const sa = (i / spokes) * Math.PI * 2;
      ctx.save();
      ctx.rotate(sa);
      ctx.fillStyle = theme.metalMid;
      ctx.fillRect(r * 0.18, -r * 0.085, r * 0.56, r * 0.17);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(r * 0.18, -r * 0.085, r * 0.56, r * 0.17);
      ctx.restore();
    }

    // Perimeter rivets on gear rim
    for (let i = 0; i < teeth; i++) {
      const ra = (i / teeth) * Math.PI * 2;
      drawHexBolt(ctx, Math.cos(ra) * r * 0.83, Math.sin(ra) * r * 0.83, 2.5, theme.boltColor);
    }
  } else if (dec.kind === 'flywheel') {
    const r = dec.radius ?? 45;
    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(dec.angle ?? 0);

    const rimG = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    rimG.addColorStop(0, '#94a3b8');
    rimG.addColorStop(0.7, '#334155');
    rimG.addColorStop(1, '#0f172a');

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = rimG;
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner cutout holes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = '#0a0d12';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (dec.kind === 'engine-block') {
    const w = dec.width ?? 50;
    const h = dec.height ?? 60;
    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(dec.angle ?? 0);

    // Finned aluminum/cast-iron engine cylinder jacket
    ctx.fillStyle = 'rgba(30, 38, 52, 0.72)';
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);

    // Horizontal heat-dissipation cooling fins on outside walls
    for (let fy = -h * 0.44; fy <= h * 0.44; fy += 7) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(-w * 0.58, fy, w * 0.12, 3);
      ctx.fillRect(w * 0.46, fy, w * 0.12, 3);
    }
  } else if (dec.kind === 'connecting-rod' && dec.x2 !== undefined && dec.y2 !== undefined) {
    const dx = dec.x2 - dec.x1;
    const dy = dec.y2 - dec.y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const w = dec.width ?? 12;

    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(angle);

    // Forged steel H-beam conrod
    const g = ctx.createLinearGradient(0, -w * 0.5, 0, w * 0.5);
    g.addColorStop(0, '#475569');
    g.addColorStop(0.5, '#cbd5e1');
    g.addColorStop(1, '#1e293b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(0, -w * 0.5, len, w, w * 0.4);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Recessed center web channel
    ctx.fillStyle = 'rgba(15,23,42,0.55)';
    ctx.fillRect(len * 0.16, -w * 0.18, len * 0.68, w * 0.36);

    // Bronze wrist bearings at ends
    [0, len].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, 0, w * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, 0, w * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
    });
  } else if (dec.kind === 'cam-wheel') {
    const r = dec.radius ?? 20;
    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(dec.angle ?? 0);

    // Eccentric steel cam lobe
    ctx.beginPath();
    ctx.ellipse(r * 0.28, 0, r * 1.15, r * 0.82, 0, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, theme.metalLight);
    g.addColorStop(0.5, theme.metalMid);
    g.addColorStop(1, theme.metalDeep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawHexBolt(ctx, 0, 0, r * 0.34, theme.boltColor);
  } else if (dec.kind === 'scissor-handle' && dec.x2 !== undefined && dec.y2 !== undefined) {
    const dx = dec.x2 - dec.x1;
    const dy = dec.y2 - dec.y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const w = dec.width ?? 16;

    ctx.translate(dec.x1, dec.y1);
    ctx.rotate(angle);

    ctx.fillStyle = '#272c36';
    ctx.beginPath();
    ctx.roundRect(0, -w * 0.45, len, w * 0.9, 6);
    ctx.fill();
    ctx.strokeStyle = theme.accentGlow;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Heavy industrial finger loop at end
    ctx.beginPath();
    ctx.arc(len, 0, w * 0.95, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#334155';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.accentGlow;
    ctx.stroke();
  } else if (dec.kind === 'pivot-hub') {
    const r = dec.radius ?? 20;
    ctx.translate(dec.x1, dec.y1);

    // Outer cast flange housing
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#cbd5e1');
    g.addColorStop(0.6, '#475569');
    g.addColorStop(1, '#0f172a');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#090c12';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bronze bearing ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Center massive hex axle nut
    drawHexBolt(ctx, 0, 0, r * 0.36, '#f8fafc');
  }

  ctx.restore();
}

function drawCollider(ctx: CanvasRenderingContext2D, col: MachineCollider, theme: FinishTheme) {
  ctx.save();

  if (col.kind === 'circle') {
    const r = col.r ?? 12;
    ctx.translate(col.x, col.y);

    const g = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#f8fafc');
    g.addColorStop(0.42, col.isMoving ? theme.metalMid : theme.anvilLight);
    g.addColorStop(1, theme.metalDeep);

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#090c12';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (r > 11) {
      drawHexBolt(ctx, 0, 0, Math.min(8, r * 0.36), theme.boltColor);
    }
  } else if (col.kind === 'capsule') {
    const ax = col.ax ?? col.x;
    const ay = col.ay ?? col.y;
    const bx = col.bx ?? col.x;
    const by = col.by ?? col.y;
    const r = col.r ?? 8;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    ctx.translate(ax, ay);
    ctx.rotate(angle);

    // Forged steel curved hook segment
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, theme.metalLight);
    g.addColorStop(0.4, theme.metalMid);
    g.addColorStop(0.85, theme.metalDark);
    g.addColorStop(1, theme.metalDeep);

    ctx.beginPath();
    ctx.roundRect(-r, -r, len + r * 2, r * 2, r);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Specular ridge along spine
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.38);
    ctx.lineTo(len, -r * 0.38);
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = Math.max(1.5, r * 0.24);
    ctx.stroke();
  } else {
    // OBB: Heavy industrial machined steel block / press head / blade / anvil
    const hw = col.hw ?? 20;
    const hh = col.hh ?? 10;
    const w = hw * 2;
    const h = hh * 2;

    ctx.translate(col.x, col.y);
    ctx.rotate(col.angle ?? 0);

    // Subtle drop shadow for heavy 3D depth
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 5;

    const isAnvil = col.role === 'anvil';
    const isBlade = col.role === 'blade' || col.role === 'scissor-blade';

    const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
    if (isAnvil) {
      g.addColorStop(0, theme.anvilLight);
      g.addColorStop(0.45, '#3b4252');
      g.addColorStop(1, theme.anvilDark);
    } else if (isBlade) {
      g.addColorStop(0, '#f8fafc');
      g.addColorStop(0.35, '#94a3b8');
      g.addColorStop(0.7, '#475569');
      g.addColorStop(1, '#1e293b');
    } else {
      g.addColorStop(0, theme.metalLight);
      g.addColorStop(0.32, theme.metalMid);
      g.addColorStop(0.72, theme.metalDark);
      g.addColorStop(1, theme.metalDeep);
    }

    const cornerR = isBlade ? 2 : Math.min(6, Math.min(hw, hh) * 0.32);
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, w, h, cornerR);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Brushed metallic grain micro-lines
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, w, h, cornerR);
    ctx.clip();

    ctx.strokeStyle = 'rgba(255,255,255,0.065)';
    ctx.lineWidth = 1;
    const step = 4;
    if (w >= h) {
      for (let y = -hh + 3; y < hh; y += step) {
        ctx.beginPath();
        ctx.moveTo(-hw, y);
        ctx.lineTo(hw, y);
        ctx.stroke();
      }
    } else {
      for (let x = -hw + 3; x < hw; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, -hh);
        ctx.lineTo(x, hh);
        ctx.stroke();
      }
    }

    // Industrial yellow/black hazard stripes along heavy press heads!
    if (col.hazardStripe && Math.min(w, h) >= 14) {
      if (col.bevelEdge === 'bottom') {
        drawHazardBand(ctx, -hw, hh - Math.min(11, h * 0.32), w, Math.min(11, h * 0.32), theme.stripeA, theme.stripeB);
      } else if (col.bevelEdge === 'right') {
        drawHazardBand(ctx, hw - Math.min(11, w * 0.32), -hh, Math.min(11, w * 0.32), h, theme.stripeA, theme.stripeB);
      } else if (col.bevelEdge === 'left') {
        drawHazardBand(ctx, -hw, -hh, Math.min(11, w * 0.32), h, theme.stripeA, theme.stripeB);
      } else {
        drawHazardBand(ctx, -hw, -hh, w, Math.min(9, h * 0.28), theme.stripeA, theme.stripeB);
      }
    }

    // Razor ground stainless bevel edge on blades & scissor jaws
    if (isBlade) {
      const bevelH = Math.max(4, h * 0.28);
      const bg = ctx.createLinearGradient(0, hh - bevelH, 0, hh);
      bg.addColorStop(0, '#94a3b8');
      bg.addColorStop(0.5, '#ffffff');
      bg.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = bg;
      ctx.fillRect(-hw, hh - bevelH, w, bevelH);
    }

    // Hardened dark steel wear plate along anvil contact face
    if (isAnvil && col.bevelEdge === 'top') {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-hw, -hh, w, 3.5);
    }

    ctx.restore();

    // Crisp outer machined chamfer border
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-hw + cornerR, -hh + 0.8);
    ctx.lineTo(hw - cornerR, -hh + 0.8);
    ctx.stroke();

    ctx.strokeStyle = '#090c12';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, w, h, cornerR);
    ctx.stroke();

    // Recessed corner hex bolts on substantial machine blocks
    if (w >= 34 && h >= 18 && col.role !== 'gear-tooth') {
      const bx = hw - Math.min(11, w * 0.16);
      const by = hh - Math.min(10, h * 0.25);
      const br = Math.min(4, Math.min(w, h) * 0.12);
      if (col.bevelEdge !== 'bottom') {
        drawHexBolt(ctx, -bx, by, br, theme.boltColor);
        drawHexBolt(ctx, bx, by, br, theme.boltColor);
      }
      drawHexBolt(ctx, -bx, -by, br, theme.boltColor);
      drawHexBolt(ctx, bx, -by, br, theme.boltColor);
      if (w > 110) {
        drawHexBolt(ctx, 0, -by, br, theme.boltColor);
      }
    }
  }

  ctx.restore();
}

function drawArenaContainment(ctx: CanvasRenderingContext2D, world: CrushPhysicsWorld, theme: FinishTheme) {
  const { arena, platformStress, platformBurst } = world;

  // If platform already EXPLODED, draw the flying tumbling steel fragments!
  if (platformBurst) {
    for (const d of world.debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);

      const g = ctx.createLinearGradient(0, -d.thickness * 0.5, 0, d.thickness * 0.5);
      g.addColorStop(0, '#94a3b8');
      g.addColorStop(0.5, '#334155');
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.fillRect(-d.length * 0.5, -d.thickness * 0.5, d.length, d.thickness);

      // Glowing molten fractured ends right after explosion!
      if (d.glowHeat > 0.05) {
        ctx.fillStyle = `rgba(255, 115, 0, ${d.glowHeat * 0.9})`;
        ctx.fillRect(-d.length * 0.5, -d.thickness * 0.5, 5, d.thickness);
        ctx.fillRect(d.length * 0.5 - 5, -d.thickness * 0.5, 5, d.thickness);
      }

      ctx.strokeStyle = '#090c12';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-d.length * 0.5, -d.thickness * 0.5, d.length, d.thickness);
      ctx.restore();
    }
    return;
  }

  // Intact industrial heavy steel containment ring/frame with live stress tremor & fracture glow!
  ctx.save();
  if (platformStress > 0.55) {
    const tremor = (platformStress - 0.55) * 6.5;
    ctx.translate((Math.random() - 0.5) * tremor, (Math.random() - 0.5) * tremor);
  }

  const verts = arena.vertices;
  if (verts.length < 3) {
    ctx.restore();
    return;
  }

  const buildPath = () => {
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    for (let i = 1; i < verts.length; i++) {
      ctx.lineTo(verts[i].x, verts[i].y);
    }
    ctx.closePath();
  };

  // Subtle dark workshop chamber interior recess
  buildPath();
  const chamberGrad = ctx.createRadialGradient(
    world.cx,
    world.cy - world.arenaRadius * 0.25,
    world.arenaRadius * 0.1,
    world.cx,
    world.cy,
    world.arenaRadius * 1.05
  );
  chamberGrad.addColorStop(0, 'rgba(26, 33, 46, 0.42)');
  chamberGrad.addColorStop(0.75, 'rgba(13, 17, 24, 0.72)');
  chamberGrad.addColorStop(1, 'rgba(7, 9, 14, 0.92)');
  ctx.fillStyle = chamberGrad;
  ctx.fill();

  // Red-orange structural stress glow radiating outward as capacity approaches 100%!
  if (platformStress > 0.35) {
    const glowIntensity = (platformStress - 0.35) / 0.65;
    ctx.save();
    buildPath();
    ctx.shadowColor = platformStress > 0.8 ? '#ff2a00' : '#f59e0b';
    ctx.shadowBlur = 12 + glowIntensity * 28;
    ctx.strokeStyle =
      platformStress > 0.8
        ? `rgba(255, 68, 0, ${0.45 + glowIntensity * 0.55})`
        : `rgba(245, 158, 11, ${0.28 + glowIntensity * 0.45})`;
    ctx.lineWidth = 22;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Heavy Outer Industrial Steel Beam Shell
  buildPath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#090c12';
  ctx.lineWidth = 24;
  ctx.stroke();

  buildPath();
  ctx.strokeStyle = theme.ringOuter;
  ctx.lineWidth = 18;
  ctx.stroke();

  // Mid brushed steel bevel band
  buildPath();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.38)';
  ctx.lineWidth = 11;
  ctx.stroke();

  // Inner dark hardened steel wear ring
  buildPath();
  ctx.strokeStyle = theme.ringInner;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Bolted flange splice plates & stress fracture lines along the ring perimeter
  const boltStride = Math.max(1, Math.floor(arena.segments.length / 16));
  for (let i = 0; i < arena.segments.length; i += boltStride) {
    const seg = arena.segments[i];
    // Push bolt slightly outward onto the flange ring
    const bx = seg.ax - seg.nx * 7;
    const by = seg.ay - seg.ny * 7;
    drawHexBolt(ctx, bx, by, 3.6, platformStress > 0.82 ? '#fb923c' : theme.boltColor);

    // Draw glowing stress cracks cutting across the steel ring when stress > 50%!
    if (platformStress > 0.5) {
      const crackIntensity = (platformStress - 0.5) * 2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(seg.ax + seg.nx * 3, seg.ay + seg.ny * 3);
      ctx.lineTo(seg.ax - seg.nx * (5 + crackIntensity * 6) + seg.ny * 4, seg.ay - seg.ny * (5 + crackIntensity * 6) - seg.nx * 4);
      ctx.lineTo(seg.ax - seg.nx * (11 + crackIntensity * 7), seg.ay - seg.ny * (11 + crackIntensity * 7));
      ctx.strokeStyle =
        platformStress > 0.82
          ? `rgba(255, 90, 0, ${0.5 + crackIntensity * 0.5})`
          : `rgba(251, 191, 36, ${0.35 + crackIntensity * 0.5})`;
      ctx.lineWidth = 1.6 + crackIntensity * 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  b: Ball,
  style: CrushPhysicsWorld['config']['ballStyle'],
  customImg: HTMLImageElement | null,
  fastMode: boolean
) {
  ctx.save();
  ctx.translate(b.x, b.y);

  // REAL-TIME ELASTIC SQUASH DEFORMATION right when genuinely pinched!
  if (b.squash > 0.025) {
    ctx.rotate(b.squashAngle);
    const sx = Math.max(0.45, 1 - b.squash * 0.56);
    const sy = 1 + b.squash * 0.45;
    ctx.scale(sx, sy);
    ctx.rotate(-b.squashAngle);
  }

  const r = b.r;

  if (style === 'custom-image' && customImg) {
    ctx.rotate(b.rotation);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(customImg, -r, -r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (fastMode) {
    // High-speed 3D-lit sprite rendering for 800-2,500+ balls at locked 60fps
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = b.flash > 0.35 ? '#ffffff' : b.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crisp specular highlight dot
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.32, Math.max(1.3, r * 0.28), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fill();
    ctx.restore();
    return;
  }

  // Full 3D Shaded Sphere Rendering
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);

  if (style === 'chrome') {
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.08, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.3, '#e2e8f0');
    g.addColorStop(0.68, '#64748b');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fill();
  } else if (style === 'glass') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.35, `${b.color}66`);
    g.addColorStop(0.82, `${b.color}bb`);
    g.addColorStop(1, '#ffffffaa');
    ctx.fillStyle = g;
    ctx.fill();
  } else if (style === 'neon') {
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 10;
    const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.08, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, b.color);
    g.addColorStop(1, '#090d16');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (style === 'marble') {
    ctx.rotate(b.rotation);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, b.color);
    g.addColorStop(1, '#111827');
    ctx.fillStyle = g;
    ctx.fill();
    // Swirl band inside marble
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0.2, 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1.2, r * 0.22);
    ctx.stroke();
  } else {
    // Classic Glossy 3D sphere
    const g = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, b.color);
    g.addColorStop(0.85, b.color);
    g.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = g;
    ctx.fill();
  }

  // Hot white flash right at peak compression / pop
  if (b.flash > 0.1) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${b.flash * 0.72})`;
    ctx.fill();
  }

  // Crisp rim outline
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}

export function renderCrushWorld(
  ctx: CanvasRenderingContext2D,
  world: CrushPhysicsWorld,
  width: number,
  height: number
) {
  const theme = FINISH_THEMES[world.config.machineFinish] ?? FINISH_THEMES['industrial-steel'];

  // 1. Industrial Factory Bay Backdrop
  ctx.save();
  const bgGrad = ctx.createRadialGradient(
    world.cx,
    world.cy - height * 0.18,
    20,
    world.cx,
    world.cy,
    Math.max(width, height) * 0.8
  );
  bgGrad.addColorStop(0, '#181e29');
  bgGrad.addColorStop(0.55, '#0e1219');
  bgGrad.addColorStop(1, '#07090d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Optional custom backdrop image
  const customBg = getLoadedImage(world.config.customBackdropUrl);
  if (customBg) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    const scale = Math.max(width / customBg.width, height / customBg.height);
    const dw = customBg.width * scale;
    const dh = customBg.height * scale;
    ctx.drawImage(customBg, (width - dw) * 0.5, (height - dh) * 0.5, dw, dh);
    ctx.restore();
  }

  // Subtle industrial CAD blueprint grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
  ctx.lineWidth = 1;
  const gridStep = 36;
  ctx.beginPath();
  for (let x = (world.cx % gridStep); x < width; x += gridStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = (world.cy % gridStep); y < height; y += gridStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Apply dynamic camera impact / explosion shake
  if (world.cameraShake > 0.1) {
    ctx.translate(
      (Math.random() - 0.5) * world.cameraShake * 1.4,
      (Math.random() - 0.5) * world.cameraShake * 1.4
    );
  }

  // 2. Arena Containment Platform (or Flying Steel Debris after Explosion!)
  drawArenaContainment(ctx, world, theme);

  // 3. Machine Background Structural Decorations (Cylinders, Guide Rails, Engine Blocks, Conrods)
  for (const dec of world.machineFrame.decorations) {
    if (dec.kind !== 'pivot-hub') {
      drawDecoration(ctx, dec, theme);
    }
  }

  // 4. All Active Balls (with real-time squash deformation!)
  const customBallImg = getLoadedImage(world.config.customBallImageUrl);
  const fastMode = world.balls.length > 650;
  for (let i = 0; i < world.balls.length; i++) {
    drawBall(ctx, world.balls[i], world.config.ballStyle, customBallImg, fastMode);
  }

  // 5. Heavy Industrial Machine Colliders (Press Heads, Anvils, Blades, Gears, Hooks, Pistons)
  for (const col of world.machineFrame.colliders) {
    drawCollider(ctx, col, theme);
  }

  // 6. Foreground Bolted Pivot Hubs (rendered on top of arms/blades for mechanical realism)
  for (const dec of world.machineFrame.decorations) {
    if (dec.kind === 'pivot-hub') {
      drawDecoration(ctx, dec, theme);
    }
  }

  // 7. Shockwaves
  for (const sw of world.shockwaves) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.lineWidth = sw.lineWidth;
    ctx.stroke();
    ctx.restore();
  }

  // 8. Welding Sparks, Rivets, Confetti, Molten Embers
  for (const p of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;

    if (p.kind === 'spark') {
      ctx.fillRect(-p.size * 1.8, -p.size * 0.45, p.size * 3.6, p.size * 0.9);
    } else if (p.kind === 'confetti') {
      ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
    } else if (p.kind === 'rivet') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  // 9. Viral Header & Ring Stress HUD Overlay (Splitworks / NexusBoxLab Style)
  if (world.config.showViralHeader) {
    drawViralOverlay(ctx, world, width, height);
  }
}

function drawViralOverlay(
  ctx: CanvasRenderingContext2D,
  world: CrushPhysicsWorld,
  width: number,
  height: number
) {
  ctx.save();

  // Top viral question text (e.g. "Can 1 ball reach 1,500?")
  const question = world.config.viralQuestion.trim();
  const topY = Math.max(28, height * 0.05);

  if (question) {
    ctx.font = `700 ${Math.round(Math.min(24, width * 0.048))}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(question, width * 0.5 + 1.5, topY + 1.5);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(question, width * 0.5, topY);
  }

  // Live Ball Count / Target Badge
  const countY = topY + (question ? 34 : 0);
  const countText = `${world.balls.length.toLocaleString('tr-TR')} / ${world.config.targetGoalCount.toLocaleString('tr-TR')}`;
  ctx.font = `700 ${Math.round(Math.min(28, width * 0.056))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = world.platformBurst ? '#ef4444' : '#fbbf24';
  ctx.fillText(countText, width * 0.5, countY);

  // Platform Integrity / Explosion Status Bar at bottom
  const barW = Math.min(width * 0.66, 280);
  const barH = 10;
  const barX = (width - barW) * 0.5;
  const barY = height - 48;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(barX - 4, barY - 4, barW + 8, barH + 8, 6);
  ctx.fill();
  ctx.strokeStyle = world.platformBurst ? '#ef4444' : 'rgba(148,163,184,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const integrity = Math.max(0, 1 - world.platformStress);
  const fillW = world.platformBurst ? 0 : barW * integrity;

  if (fillW > 0) {
    const barColor =
      integrity > 0.5 ? '#22c55e' : integrity > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillStyle = barColor;
    ctx.beginPath();
    ctx.roundRect(barX, barY, fillW, barH, 3);
    ctx.fill();
  }

  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = world.platformBurst ? '#fca5a5' : '#cbd5e1';
  ctx.fillText(
    world.platformBurst
      ? `PLATFORM PATLADI! (${world.burstBallCount ?? 0} TOP · ${(world.burstTimeSec ?? 0).toFixed(1)}s)`
      : `PLATFORM DAYANIMI: %${Math.round(integrity * 100)}  ·  DOLULUK: %${Math.min(100, Math.round(world.areaFillRatio * 100))}`,
    width * 0.5,
    barY - 16
  );

  // Channel watermark
  if (world.config.channelWatermark.trim()) {
    ctx.font = '600 12px "Space Grotesk", sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.textAlign = 'center';
    ctx.fillText(world.config.channelWatermark.trim(), width * 0.5, height - 18);
  }

  ctx.restore();
}
