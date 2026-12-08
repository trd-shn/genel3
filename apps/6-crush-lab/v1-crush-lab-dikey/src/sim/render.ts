import { RING_T } from './geometry';
import type { Sim } from './engine';
import { PAL, TAU, drawPart, gauge, hazardBar, hexBolt, motor, rivet } from './draw';

type Ctx = CanvasRenderingContext2D;

export const WORLD_W = 900;
export const WORLD_H = 1600;
export const CX = 450;
export const CY = 860;

/* ------------------------------------------------------------------ */
/* Styles / themes                                                     */
/* ------------------------------------------------------------------ */

export type BallStyle = 'glossy' | 'glass' | 'neon' | 'marble' | 'pixel' | 'flat' | 'face';
export type EffectId = 'confetti' | 'sparks' | 'shockwave' | 'bubbles' | 'splat' | 'none';
export type ThemeId = 'rainbow' | 'candy' | 'ocean' | 'fire' | 'neon' | 'mono' | 'gold';

export const BALL_STYLES: { id: BallStyle; name: string }[] = [
  { id: 'glossy', name: 'Parlak' },
  { id: 'glass', name: 'Cam' },
  { id: 'neon', name: 'Neon' },
  { id: 'marble', name: 'Mermer' },
  { id: 'pixel', name: 'Piksel' },
  { id: 'flat', name: 'Düz' },
  { id: 'face', name: 'Yüz' },
];

export const EFFECTS: { id: EffectId; name: string }[] = [
  { id: 'confetti', name: 'Konfeti' },
  { id: 'sparks', name: 'Kıvılcım' },
  { id: 'shockwave', name: 'Şok dalgası' },
  { id: 'bubbles', name: 'Baloncuk' },
  { id: 'splat', name: 'Sıçrama' },
  { id: 'none', name: 'Yok' },
];

export const THEMES: { id: ThemeId; name: string; colors: string[] }[] = [
  { id: 'rainbow', name: 'Gökkuşağı', colors: ['#ff4d4d', '#ff9f1c', '#ffd93d', '#6bd66b', '#2ec4b6', '#3a86ff', '#8e5bff', '#ff5bb5'] },
  { id: 'candy', name: 'Şeker', colors: ['#ff8fab', '#ffb3c6', '#fb6f92', '#ffd6a5', '#caffbf', '#9bf6ff', '#bdb2ff', '#fdffb6'] },
  { id: 'ocean', name: 'Okyanus', colors: ['#03045e', '#0077b6', '#00b4d8', '#48cae4', '#90e0ef', '#2a9d8f', '#4cc9f0', '#4895ef'] },
  { id: 'fire', name: 'Ateş', colors: ['#6a040f', '#9d0208', '#d00000', '#e85d04', '#f48c06', '#faa307', '#ffba08', '#dc2f02'] },
  { id: 'neon', name: 'Neon', colors: ['#ff00e5', '#00f5d4', '#fee440', '#9b5de5', '#00bbf9', '#f15bb5', '#39ff14', '#ff6700'] },
  { id: 'mono', name: 'Gri', colors: ['#ffffff', '#e0e0e0', '#c2c2c2', '#a3a3a3', '#858585', '#6b6b6b', '#f5f5f5', '#8f8f8f'] },
  { id: 'gold', name: 'Altın', colors: ['#fff1a8', '#ffd700', '#f4b400', '#d99a00', '#ffcf40', '#e6a817', '#fbe38e', '#c99700'] },
];

export interface View {
  title: string;
  style: BallStyle;
  theme: ThemeId;
  effect: EffectId;
  autoRestart: boolean;
}

/* ------------------------------------------------------------------ */
/* Colour helpers                                                      */
/* ------------------------------------------------------------------ */

function rgb(h: string): [number, number, number] {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function mixc(h: string, to: number, a: number): string {
  const [r, g, b] = rgb(h);
  return `rgb(${Math.round(r + (to - r) * a)},${Math.round(g + (to - g) * a)},${Math.round(b + (to - b) * a)})`;
}
const lighten = (h: string, a: number) => mixc(h, 255, a);
const darken = (h: string, a: number) => mixc(h, 0, a);
function rgba(h: string, a: number) {
  const [r, g, b] = rgb(h);
  return `rgba(${r},${g},${b},${a})`;
}

/* ------------------------------------------------------------------ */
/* Ball sprites                                                        */
/* ------------------------------------------------------------------ */

function makeSprite(style: BallStyle, color: string, S: number, r: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const cx = S / 2;
  const cy = S / 2;
  const circle = () => {
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
  };
  const gloss = () => {
    const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.08, cx, cy, r);
    gr.addColorStop(0, lighten(color, 0.75));
    gr.addColorStop(0.35, lighten(color, 0.12));
    gr.addColorStop(0.8, color);
    gr.addColorStop(1, darken(color, 0.5));
    circle();
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = Math.max(1, r * 0.07);
    g.strokeStyle = darken(color, 0.65);
    g.stroke();
    g.save();
    g.translate(cx - r * 0.32, cy - r * 0.42);
    g.rotate(-0.6);
    g.beginPath();
    g.ellipse(0, 0, r * 0.38, r * 0.2, 0, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fill();
    g.restore();
    g.beginPath();
    g.arc(cx + r * 0.35, cy + r * 0.4, r * 0.1, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fill();
  };
  switch (style) {
    case 'glossy':
      gloss();
      break;
    case 'face': {
      gloss();
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.ellipse(cx + sx * r * 0.34, cy - r * 0.08, r * 0.2, r * 0.27, 0, 0, TAU);
        g.fillStyle = '#fff';
        g.fill();
        g.beginPath();
        g.arc(cx + sx * r * 0.34 + r * 0.04, cy - r * 0.04, r * 0.11, 0, TAU);
        g.fillStyle = '#111';
        g.fill();
      }
      g.beginPath();
      g.arc(cx, cy + r * 0.12, r * 0.42, 0.25 * Math.PI, 0.75 * Math.PI);
      g.lineWidth = Math.max(1.5, r * 0.1);
      g.lineCap = 'round';
      g.strokeStyle = '#2b1111';
      g.stroke();
      break;
    }
    case 'glass': {
      const gr = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      gr.addColorStop(0, rgba(color, 0.12));
      gr.addColorStop(0.8, rgba(color, 0.35));
      gr.addColorStop(1, rgba(color, 0.75));
      circle();
      g.fillStyle = gr;
      g.fill();
      g.lineWidth = Math.max(1.5, r * 0.09);
      g.strokeStyle = lighten(color, 0.55);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, r * 0.72, Math.PI * 1.05, Math.PI * 1.55);
      g.lineWidth = Math.max(1.5, r * 0.13);
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, r * 0.72, Math.PI * 0.1, Math.PI * 0.3);
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.stroke();
      break;
    }
    case 'neon': {
      circle();
      g.fillStyle = '#080b14';
      g.fill();
      g.save();
      g.shadowColor = color;
      g.shadowBlur = r * 0.55;
      g.lineWidth = Math.max(2, r * 0.2);
      g.strokeStyle = color;
      g.beginPath();
      g.arc(cx, cy, r * 0.78, 0, TAU);
      g.stroke();
      g.restore();
      g.beginPath();
      g.arc(cx, cy, r * 0.78, 0, TAU);
      g.lineWidth = Math.max(1, r * 0.06);
      g.strokeStyle = lighten(color, 0.8);
      g.stroke();
      break;
    }
    case 'marble': {
      const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
      gr.addColorStop(0, lighten(color, 0.55));
      gr.addColorStop(0.7, color);
      gr.addColorStop(1, darken(color, 0.45));
      circle();
      g.fillStyle = gr;
      g.fill();
      g.save();
      circle();
      g.clip();
      let seed = (rgb(color)[0] * 31 + rgb(color)[1] * 17 + rgb(color)[2]) | 0;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.moveTo(cx - r + rnd() * r * 0.4, cy - r + rnd() * r * 2);
        g.bezierCurveTo(cx - r * 0.3 + rnd() * r, cy - r * 0.8 + rnd() * r, cx + rnd() * r, cy + rnd() * r, cx + r, cy - r + rnd() * r * 2);
        g.lineWidth = Math.max(1, r * (0.04 + rnd() * 0.08));
        g.strokeStyle = i % 2 ? 'rgba(255,255,255,0.55)' : darken(color, 0.4);
        g.stroke();
      }
      g.restore();
      g.lineWidth = Math.max(1, r * 0.06);
      g.strokeStyle = darken(color, 0.6);
      circle();
      g.stroke();
      g.beginPath();
      g.ellipse(cx - r * 0.3, cy - r * 0.4, r * 0.3, r * 0.16, -0.6, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fill();
      break;
    }
    case 'pixel': {
      const n = 9;
      const cell = (r * 2) / n;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const px = cx - r + (i + 0.5) * cell - cx;
          const py = cy - r + (j + 0.5) * cell - cy;
          const d = Math.hypot(px, py);
          if (d > r * 0.95) continue;
          const edge = d > r * 0.72;
          const lit = px + py < -r * 0.3;
          g.fillStyle = edge ? darken(color, 0.55) : lit ? lighten(color, 0.4) : px + py > r * 0.5 ? darken(color, 0.2) : color;
          g.fillRect(Math.floor(cx - r + i * cell), Math.floor(cy - r + j * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
      break;
    }
    case 'flat': {
      circle();
      g.fillStyle = color;
      g.fill();
      g.lineWidth = Math.max(1.5, r * 0.12);
      g.strokeStyle = darken(color, 0.5);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, r * 0.62, Math.PI * 1.1, Math.PI * 1.5);
      g.lineWidth = Math.max(1.5, r * 0.14);
      g.lineCap = 'round';
      g.strokeStyle = lighten(color, 0.5);
      g.stroke();
      break;
    }
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Particles                                                           */
/* ------------------------------------------------------------------ */

interface Particle {
  type: 0 | 1 | 2 | 3 | 4 | 5; // rect, spark, ring, bubble, drop, smoke
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
}

/* ------------------------------------------------------------------ */

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: Ctx;
  scale = 1;
  private sprites = new Map<string, HTMLCanvasElement>();
  private spriteKey = '';
  private parts: Particle[] = [];
  private bg: HTMLCanvasElement | null = null;
  private bgScale = 0;
  private plate: CanvasPattern | null = null;
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
  }

  resize(cssW: number, dpr: number) {
    const px = Math.min(1080, Math.round(cssW * dpr));
    this.canvas.width = px;
    this.canvas.height = Math.round((px * WORLD_H) / WORLD_W);
    this.scale = px / WORLD_W;
    this.bg = null;
  }

  /* ---------------- background ---------------- */

  private buildBg() {
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const g = c.getContext('2d')!;
    g.scale(this.scale, this.scale);
    const grad = g.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, '#0d1015');
    grad.addColorStop(0.5, '#171c23');
    grad.addColorStop(1, '#0b0d11');
    g.fillStyle = grad;
    g.fillRect(0, 0, WORLD_W, WORLD_H);
    // concrete workshop floor tiles
    g.strokeStyle = 'rgba(255,255,255,0.035)';
    g.lineWidth = 2;
    for (let x = 0; x <= WORLD_W; x += 150) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, WORLD_H);
      g.stroke();
    }
    for (let y = 0; y <= WORLD_H; y += 150) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(WORLD_W, y);
      g.stroke();
    }
    const vg = g.createRadialGradient(CX, CY, 200, CX, CY, 1000);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.7)');
    g.fillStyle = vg;
    g.fillRect(0, 0, WORLD_W, WORLD_H);
    this.bg = c;
    this.bgScale = this.scale;

    // diamond plate pattern
    const p = document.createElement('canvas');
    p.width = p.height = 36;
    const pg = p.getContext('2d')!;
    pg.fillStyle = '#313943';
    pg.fillRect(0, 0, 36, 36);
    pg.fillStyle = 'rgba(255,255,255,0.13)';
    for (const [x, y, a] of [
      [9, 9, Math.PI / 4],
      [27, 27, Math.PI / 4],
      [27, 9, -Math.PI / 4],
      [9, 27, -Math.PI / 4],
    ] as [number, number, number][]) {
      pg.save();
      pg.translate(x, y);
      pg.rotate(a);
      pg.fillRect(-7, -1.8, 14, 3.6);
      pg.restore();
    }
    pg.fillStyle = 'rgba(0,0,0,0.25)';
    for (const [x, y, a] of [
      [9, 10.5, Math.PI / 4],
      [27, 28.5, Math.PI / 4],
      [27, 10.5, -Math.PI / 4],
      [9, 28.5, -Math.PI / 4],
    ] as [number, number, number][]) {
      pg.save();
      pg.translate(x, y);
      pg.rotate(a);
      pg.fillRect(-7, -1.8, 14, 2);
      pg.restore();
    }
    this.plate = this.ctx.createPattern(p, 'repeat');
  }

  /* ---------------- sprites ---------------- */

  private ensureSprites(sim: Sim, view: View) {
    const key = `${view.style}|${view.theme}|${sim.r}|${this.scale.toFixed(3)}`;
    if (key === this.spriteKey) return;
    this.spriteKey = key;
    this.sprites.clear();
    const theme = THEMES.find((t) => t.id === view.theme) ?? THEMES[0];
    const pad = 3;
    const S = Math.ceil((sim.r * 2 + pad * 2) * this.scale);
    const rp = sim.r * this.scale;
    theme.colors.forEach((col, i) => this.sprites.set(`${i}`, makeSprite(view.style, col, S, rp)));
  }

  /* ---------------- effects ---------------- */

  private spawnPop(x: number, y: number, colorHex: string, effect: EffectId, throttle: number, palette: string[]) {
    if (this.parts.length > 1800 || effect === 'none') return;
    const n = (k: number) => Math.max(1, Math.round(k * throttle));
    const P = this.parts;
    const rnd = Math.random;
    switch (effect) {
      case 'confetti':
        for (let i = 0; i < n(16); i++) {
          const a = rnd() * TAU;
          const s = 150 + rnd() * 450;
          P.push({ type: 0, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 0, max: 0.9 + rnd() * 0.8, size: 5 + rnd() * 7, color: palette[(rnd() * palette.length) | 0], rot: rnd() * TAU, vr: (rnd() - 0.5) * 18 });
        }
        break;
      case 'sparks':
        for (let i = 0; i < n(18); i++) {
          const a = rnd() * TAU;
          const s = 250 + rnd() * 650;
          const cols = ['#fff6c2', '#ffd13b', '#ff8a1c', '#ffffff'];
          P.push({ type: 1, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.3 + rnd() * 0.35, size: 2 + rnd() * 2, color: cols[(rnd() * cols.length) | 0], rot: 0, vr: 0 });
        }
        break;
      case 'shockwave':
        P.push({ type: 2, x, y, vx: 0, vy: 0, life: 0, max: 0.38, size: 80, color: colorHex, rot: 0, vr: 0 });
        for (let i = 0; i < n(6); i++) {
          const a = rnd() * TAU;
          const s = 200 + rnd() * 300;
          P.push({ type: 1, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.25, size: 2, color: '#ffffff', rot: 0, vr: 0 });
        }
        break;
      case 'bubbles':
        for (let i = 0; i < n(9); i++) {
          P.push({ type: 3, x: x + (rnd() - 0.5) * 30, y: y + (rnd() - 0.5) * 30, vx: (rnd() - 0.5) * 70, vy: -(40 + rnd() * 120), life: 0, max: 0.7 + rnd() * 0.7, size: 4 + rnd() * 10, color: colorHex, rot: rnd() * TAU, vr: 3 + rnd() * 4 });
        }
        break;
      case 'splat':
        for (let i = 0; i < n(13); i++) {
          const a = rnd() * TAU;
          const s = 120 + rnd() * 380;
          P.push({ type: 4, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0, max: 0.5 + rnd() * 0.5, size: 3 + rnd() * 6, color: colorHex, rot: 0, vr: 0 });
        }
        break;
    }
  }

  private spawnBurst() {
    const P = this.parts;
    const rnd = Math.random;
    for (const [mx, d] of [
      [520, 0.7],
      [760, 0.95],
      [980, 1.2],
    ] as [number, number][]) P.push({ type: 2, x: CX, y: CY, vx: 0, vy: 0, life: 0, max: d, size: mx, color: '#ffd27a', rot: 0, vr: 0 });
    for (let i = 0; i < 140; i++) {
      const a = rnd() * TAU;
      const s = 300 + rnd() * 1300;
      const cols = ['#fff6c2', '#ffd13b', '#ff8a1c', '#ff4d1c', '#ffffff'];
      P.push({ type: 1, x: CX, y: CY, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.5 + rnd() * 0.9, size: 2 + rnd() * 3, color: cols[(rnd() * cols.length) | 0], rot: 0, vr: 0 });
    }
    for (let i = 0; i < 46; i++) {
      const a = rnd() * TAU;
      const s = 60 + rnd() * 380;
      P.push({ type: 5, x: CX + Math.cos(a) * 80, y: CY + Math.sin(a) * 80, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0, max: 1.2 + rnd() * 1.3, size: 40 + rnd() * 70, color: '#555', rot: 0, vr: 0 });
    }
  }

  private stepParticles(dt: number) {
    const P = this.parts;
    let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      p.life += dt;
      if (p.life >= p.max) continue;
      switch (p.type) {
        case 0:
          p.vy += 900 * dt;
          p.vx *= 1 - 1.2 * dt;
          p.rot += p.vr * dt;
          break;
        case 1:
          p.vy += 500 * dt;
          p.vx *= 1 - 1.5 * dt;
          p.vy *= 1 - 1.5 * dt;
          break;
        case 3:
          p.vx += Math.sin(p.life * 8 + p.rot) * 90 * dt;
          break;
        case 4:
          p.vy += 800 * dt;
          break;
        case 5:
          p.vx *= 1 - 1.5 * dt;
          p.vy *= 1 - 1.5 * dt;
          break;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      P[w++] = p;
    }
    P.length = w;
  }

  private drawParticles(ctx: Ctx) {
    for (const p of this.parts) {
      const k = p.life / p.max;
      const a = 1 - k;
      switch (p.type) {
        case 0:
          ctx.save();
          ctx.globalAlpha = Math.min(1, a * 2);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          ctx.restore();
          break;
        case 1:
          ctx.globalAlpha = Math.min(1, a * 1.6);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
          ctx.stroke();
          break;
        case 2: {
          const e = 1 - Math.pow(1 - k, 3);
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2 + 10 * a;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * e, 0, TAU);
          ctx.stroke();
          break;
        }
        case 3:
          ctx.globalAlpha = a * 0.8;
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 1.5;
          ctx.fillStyle = rgba(p.color, 0.2);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
          ctx.stroke();
          break;
        case 4:
          ctx.globalAlpha = Math.min(1, a * 1.5);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - k * 0.4), 0, TAU);
          ctx.fill();
          break;
        case 5:
          ctx.globalAlpha = a * 0.5;
          ctx.fillStyle = '#4b4b4b';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + k), 0, TAU);
          ctx.fill();
          break;
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------- scene pieces ---------------- */

  private drawBase(ctx: Ctx, sim: Sim) {
    const a = sim.arena;
    const ph = a.hh + RING_T + 120;
    const pw = 430;
    const rr = 28;
    ctx.save();
    // soft contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(-pw + 8, -ph + 18, pw * 2, ph * 2, rr);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-pw, -ph, pw * 2, ph * 2, rr);
    ctx.fillStyle = '#2a3038';
    ctx.fill();
    if (this.plate) {
      ctx.fillStyle = this.plate;
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const sh = ctx.createLinearGradient(-pw, -ph, pw, ph);
    sh.addColorStop(0, 'rgba(255,255,255,0.12)');
    sh.addColorStop(0.5, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = sh;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#07090b';
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-pw + 6, -ph + 6, pw * 2 - 12, ph * 2 - 12, rr - 5);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.stroke();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) hexBolt(ctx, sx * (pw - 28), sy * (ph - 28), 11, 0.2);
    hazardBar(ctx, -pw + 70, ph - 46, pw * 2 - 140, 16);
    hazardBar(ctx, -pw + 70, -ph + 30, pw * 2 - 140, 16, 10);
    // name plate
    ctx.fillStyle = '#c9d2db';
    ctx.beginPath();
    ctx.roundRect(-pw + 60, -ph + 54, 190, 40, 6);
    ctx.fill();
    ctx.strokeStyle = '#0b0d10';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#161a1f';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CRUSH-LAB  HP-2500', -pw + 72, -ph + 74);
    rivet(ctx, -pw + 68, -ph + 60, 3);
    rivet(ctx, -pw + 242, -ph + 88, 3);
    // gauges
    gauge(ctx, pw - 82, -ph + 92, 38, sim.load * 0.9 + 0.04 + Math.sin(this.time * 9) * 0.01, 'BAR');
    gauge(ctx, pw - 82 - 98, -ph + 92, 38, Math.min(1, sim.fill / Math.max(0.2, sim.live.burstFill)), 'DOLU');
    ctx.restore();
  }

  private drawPowerPack(ctx: Ctx, sim: Sim) {
    const y0 = sim.arena.hh + RING_T + 120 + 40;
    ctx.save();
    ctx.translate(0, y0);
    // skid
    ctx.fillStyle = '#14171c';
    ctx.beginPath();
    ctx.roundRect(-400, 0, 800, 190, 18);
    ctx.fill();
    ctx.strokeStyle = '#05070a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#242a31';
    ctx.fillRect(-380, 12, 760, 14);
    // tank
    const tg = ctx.createLinearGradient(0, 40, 0, 170);
    tg.addColorStop(0, '#7db4f2');
    tg.addColorStop(0.3, '#2f6fc0');
    tg.addColorStop(1, '#0f2a50');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.roundRect(-340, 40, 300, 130, 20);
    ctx.fill();
    ctx.strokeStyle = '#06101f';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const x of [-250, -180, -110]) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x, 44, 6, 122);
    }
    ctx.fillStyle = '#e8edf2';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HYDRAULIC  OIL', -190, 108);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('ISO VG 46 · 400 L', -190, 130);
    // oil level window
    ctx.fillStyle = '#10161d';
    ctx.fillRect(-60, 62, 14, 80);
    ctx.fillStyle = '#e0a21b';
    ctx.fillRect(-58, 80, 10, 60);
    // motor
    motor(ctx, -20, 105, 0, 230, 110, this.time);
    // pump head
    ctx.fillStyle = '#e9a90b';
    ctx.beginPath();
    ctx.roundRect(190, 74, 60, 62, 8);
    ctx.fill();
    ctx.strokeStyle = '#0b0d10';
    ctx.stroke();
    // lamps
    const lit = sim.load > 0.25;
    for (const [i, c] of [
      [0, '#22c55e'],
      [1, lit ? '#ef4444' : '#4a1d1d'],
    ] as [number, string][]) {
      ctx.beginPath();
      ctx.arc(300 + i * 36, 62, 11, 0, TAU);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b0d10';
      ctx.stroke();
    }
    ctx.fillStyle = '#10151a';
    ctx.fillRect(280, 90, 90, 56);
    ctx.fillStyle = '#7CFC8A';
    ctx.font = 'bold 16px ui-monospace, monospace';
    ctx.fillText(`${Math.round(80 + sim.load * 170)} bar`, 325, 114);
    ctx.fillStyle = '#d9b227';
    ctx.font = '12px ui-monospace, monospace';
    ctx.fillText(sim.state === 'run' ? 'RUN' : 'STOP', 325, 134);
    // hoses up to the frame
    ctx.lineCap = 'round';
    for (const [sx, w] of [
      [-1, 14],
      [1, 14],
    ] as [number, number][]) {
      ctx.beginPath();
      ctx.moveTo(sx * 345, 60);
      ctx.bezierCurveTo(sx * 440, 40, sx * 440, -40, sx * 410, -70);
      ctx.strokeStyle = '#05070a';
      ctx.lineWidth = w + 5;
      ctx.stroke();
      ctx.strokeStyle = '#2b3139';
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFloor(ctx: Ctx, sim: Sim) {
    const a = sim.arena;
    ctx.save();
    a.path(ctx);
    const g = ctx.createRadialGradient(0, -a.hh * 0.3, 20, 0, 0, Math.max(a.hw, a.hh) * 1.3);
    g.addColorStop(0, '#222a34');
    g.addColorStop(1, '#0f1318');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1.5;
    const step = 40;
    for (let x = -a.hw - (a.hw % step); x <= a.hw; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -a.hh);
      ctx.lineTo(x, a.hh);
      ctx.stroke();
    }
    for (let y = -a.hh - (a.hh % step); y <= a.hh; y += step) {
      ctx.beginPath();
      ctx.moveTo(-a.hw, y);
      ctx.lineTo(a.hw, y);
      ctx.stroke();
    }
    // inner shadow along the rim
    a.path(ctx);
    ctx.lineWidth = 34;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.stroke();
    ctx.restore();
  }

  private drawRing(ctx: Ctx, sim: Sim) {
    const a = sim.arena;
    const T = RING_T;
    const R = Math.max(a.hw, a.hh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1200, -1200, 2400, 2400);
    ctx.moveTo(a.pts[0].x, a.pts[0].y);
    for (let i = 1; i < a.n; i++) ctx.lineTo(a.pts[i].x, a.pts[i].y);
    ctx.closePath();
    ctx.clip('evenodd');
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const strokePoly = (w: number, style: string | CanvasGradient, dash: number[] = []) => {
      a.path(ctx);
      ctx.setLineDash(dash);
      ctx.lineWidth = w;
      ctx.strokeStyle = style;
      ctx.stroke();
      ctx.setLineDash([]);
    };
    strokePoly(2 * T + 9, '#05070a');
    const sg = ctx.createLinearGradient(-R, -R, R, R);
    sg.addColorStop(0, '#d7dfe8');
    sg.addColorStop(0.45, '#7c8998');
    sg.addColorStop(1, '#2c333c');
    strokePoly(2 * T, sg);
    strokePoly(2 * T * 0.66, '#242b33');
    strokePoly(2 * T * 0.5, '#e9b30c');
    strokePoly(2 * T * 0.5, '#101215', [16, 16]);
    strokePoly(2 * T * 0.14, '#c8d2dc');
    ctx.restore();
    // bolts
    for (const s of a.ringSamples(58)) rivet(ctx, s.x + s.nx * T * 0.8, s.y + s.ny * T * 0.8, 4.2);
    // bright inner edge
    ctx.save();
    a.path(ctx);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.stroke();
    ctx.restore();
  }

  private drawBalls(ctx: Ctx, sim: Sim, theme: string[]) {
    void theme;
    const h = sim.r + 3;
    const w = h * 2;
    for (let i = 0; i < sim.n; i++) {
      const spr = this.sprites.get(String(sim.col[i] % 8));
      if (!spr) continue;
      const x = sim.x[i];
      const y = sim.y[i];
      const s = sim.sq[i];
      if (s > 0.04) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(sim.sqa[i]);
        ctx.scale(1 - s * 0.5, 1 + s * 0.22);
        ctx.drawImage(spr, -h, -h, w, w);
        ctx.restore();
      } else ctx.drawImage(spr, x - h, y - h, w, w);
    }
  }

  private fitText(ctx: Ctx, text: string, maxW: number, size: number, font: string) {
    ctx.font = `${size}px ${font}`;
    const w = ctx.measureText(text).width;
    if (w > maxW) ctx.font = `${Math.floor((size * maxW) / w)}px ${font}`;
  }

  private drawHud(ctx: Ctx, sim: Sim, view: View) {
    const font = '"Arial Black", Impact, system-ui, sans-serif';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    // title
    this.fitText(ctx, view.title.toUpperCase(), 820, 66, font);
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#000';
    ctx.strokeText(view.title.toUpperCase(), CX, 120);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(view.title.toUpperCase(), CX, 120);
    // counter
    ctx.font = `120px ${font}`;
    const txt = String(sim.n);
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#000';
    ctx.strokeText(txt, CX, 250);
    const full = sim.fill / Math.max(0.1, sim.live.burstFill);
    ctx.fillStyle = full > 0.85 ? '#ff5454' : full > 0.6 ? '#ffc933' : '#ffffff';
    ctx.fillText(txt, CX, 250);
    ctx.font = `bold 26px ${font}`;
    ctx.lineWidth = 6;
    ctx.strokeText('TOP', CX, 330);
    ctx.fillStyle = '#d6dde6';
    ctx.fillText('TOP', CX, 330);
    // fill bar
    const bw = 520;
    const bx = CX - bw / 2;
    const by = 360;
    ctx.fillStyle = '#05070a';
    ctx.beginPath();
    ctx.roundRect(bx - 4, by - 4, bw + 8, 28, 14);
    ctx.fill();
    const f = Math.max(0, Math.min(1, sim.live.burstMode === 'auto' ? full : sim.live.burstMode === 'count' ? sim.n / Math.max(1, sim.live.burstCount) : sim.t / Math.max(1, sim.live.burstTime)));
    const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    bg.addColorStop(0, '#31d27a');
    bg.addColorStop(0.6, '#ffc933');
    bg.addColorStop(1, '#ff3b3b');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(14, bw * f), 20, 10);
    ctx.fill();
    if (sim.state === 'done') {
      ctx.font = `64px ${font}`;
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#000';
      ctx.strokeText('PLATFORM PATLADI!', CX, CY - 30);
      ctx.fillStyle = '#ffd34d';
      ctx.fillText('PLATFORM PATLADI!', CX, CY - 30);
      ctx.font = `bold 34px ${font}`;
      const s2 = `${sim.maxBalls} top · ${sim.pops} ezme`;
      ctx.lineWidth = 8;
      ctx.strokeText(s2, CX, CY + 36);
      ctx.fillStyle = '#fff';
      ctx.fillText(s2, CX, CY + 36);
      if (view.autoRestart) {
        ctx.font = `bold 24px ${font}`;
        ctx.lineWidth = 6;
        ctx.strokeText('Yeniden başlıyor…', CX, CY + 90);
        ctx.fillStyle = '#c4ccd6';
        ctx.fillText('Yeniden başlıyor…', CX, CY + 90);
      }
    }
    ctx.restore();
  }

  /* ---------------- main ---------------- */

  render(sim: Sim, view: View, dt: number) {
    const ctx = this.ctx;
    this.time += dt;
    if (!this.bg || this.bgScale !== this.scale) this.buildBg();
    this.ensureSprites(sim, view);
    const theme = THEMES.find((t) => t.id === view.theme) ?? THEMES[0];

    // consume sim events
    const evs = sim.events;
    if (evs.length) {
      const throttle = Math.min(1, 12 / evs.length);
      for (const e of evs) this.spawnPop(CX + e.x, CY + e.y, theme.colors[e.c % 8], view.effect, throttle, theme.colors);
      evs.length = 0;
    }
    if (sim.burstFlag) {
      sim.burstFlag = false;
      this.spawnBurst();
    }
    this.stepParticles(dt);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.bg!, 0, 0);
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);

    const sk = sim.shake;
    const ox = (Math.random() - 0.5) * sk;
    const oy = (Math.random() - 0.5) * sk;

    ctx.save();
    ctx.translate(CX + ox, CY + oy);
    this.drawPowerPack(ctx, sim);
    this.drawBase(ctx, sim);
    this.drawFloor(ctx, sim);
    // balls inside arena (before the burst they stay inside the clip)
    ctx.save();
    if (sim.state === 'run') {
      sim.arena.path(ctx);
      ctx.clip();
    }
    this.drawBalls(ctx, sim, theme.colors);
    ctx.restore();

    sim.machine.drawMid(ctx, sim.mt, sim.load);
    ctx.save();
    sim.arena.path(ctx);
    ctx.clip();
    for (const p of sim.machine.parts) drawPart(ctx, p);
    ctx.restore();

    if (sim.state === 'run') this.drawRing(ctx, sim);
    else {
      for (const d of sim.debris) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.a);
        ctx.beginPath();
        ctx.moveTo(d.pts[0], d.pts[1]);
        for (let i = 2; i < d.pts.length; i += 2) ctx.lineTo(d.pts[i], d.pts[i + 1]);
        ctx.closePath();
        const g = ctx.createLinearGradient(-20, -20, 20, 20);
        g.addColorStop(0, '#cdd6df');
        g.addColorStop(0.5, '#7a8795');
        g.addColorStop(1, '#2a3038');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#05070a';
        ctx.stroke();
        ctx.fillStyle = '#e9b30c';
        ctx.fillRect(-4, -3, 8, 6);
        ctx.restore();
      }
    }
    sim.machine.drawFront(ctx, sim.mt, sim.load);
    ctx.restore();

    // particles in world space
    ctx.save();
    ctx.translate(ox, oy);
    this.drawParticles(ctx);
    ctx.restore();

    if (sim.flash > 0.02) {
      ctx.fillStyle = `rgba(255,244,214,${Math.min(0.85, sim.flash * 0.85)})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
    this.drawHud(ctx, sim, view);
  }
}

export { PAL };
