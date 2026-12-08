// Visual styles: palettes, ball sprites, ram materials, backdrops, crush effects.

export const PALETTES: Record<string, string[]> = {
  Candy: ['#ff4d8d', '#ffb703', '#4cc9f0', '#80ed99', '#c77dff', '#ff7b39'],
  Rainbow: ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#af52de'],
  Ocean: ['#00b4d8', '#0077b6', '#90e0ef', '#48cae4', '#023e8a', '#caf0f8'],
  Sunset: ['#ff6b6b', '#feca57', '#ff9f43', '#ee5253', '#f368e0', '#ffd6a5'],
  Neon: ['#39ff14', '#ff073a', '#00f0ff', '#fffb00', '#ff00ff', '#ff6ec7'],
  Pastel: ['#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#bdb2ff'],
  Fire: ['#ff0000', '#ff5a00', '#ff9a00', '#ffce00', '#ffe808', '#d00000'],
  Forest: ['#2d6a4f', '#40916c', '#52b788', '#95d5b2', '#d8f3dc', '#74c69d'],
  Gold: ['#ffd700', '#e6b422', '#f5d76e', '#c9a227', '#fff1a8', '#b8860b'],
  Mono: ['#f5f5f5', '#d4d4d4', '#a3a3a3', '#e5e5e5', '#ffffff', '#bdbdbd'],
};

export const BALL_STYLES = [
  'Glossy',
  'Flat',
  'Glass',
  'Marble',
  'Neon',
  'Pixel',
  'Metal',
  'Matte',
  'Bubble',
  'Face',
  'Planet',
  'Emoji',
] as const;
export type BallStyle = (typeof BALL_STYLES)[number] | 'Image';

export const RAM_STYLES = [
  'Steel',
  'Chrome',
  'Hazard',
  'Neon',
  'Wood',
  'Crystal',
  'Granite',
  'Carbon',
  'Gold',
  'Copper',
  'Rust',
  'Concrete',
  'Lava',
  'Ice',
  'Obsidian',
  'Titanium',
  'Plastic',
  'Tread plate',
] as const;
export type RamStyle = (typeof RAM_STYLES)[number];

export const BACKDROPS = ['Factory', 'Studio', 'Blueprint', 'Night', 'Grid', 'Sunset', 'Starfield', 'Paper', 'Black'] as const;
export type Backdrop = (typeof BACKDROPS)[number] | 'Image';

export const EFFECTS = [
  'Confetti',
  'Sparks',
  'Shockwave',
  'Bubbles',
  'Smoke',
  'Stars',
  'Shards',
  'Hearts',
  'Pixels',
  'Ring',
  'Lightning',
  'Splash',
  'Fireworks',
  'None',
] as const;
export type Effect = (typeof EFFECTS)[number];

const EMOJIS = ['😀', '😎', '🤩', '😂', '🥳', '😡', '🤖', '👽', '🐸', '🍊', '⚽', '🌈'];

function hexToRgb(h: string) {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
export function shade(h: string, k: number) {
  const [r, g, b] = hexToRgb(h);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export function rgba(h: string, a: number) {
  const [r, g, b] = hexToRgb(h);
  return `rgba(${r},${g},${b},${a})`;
}

const spriteCache = new Map<string, HTMLCanvasElement>();

export function clearSpriteCache() {
  spriteCache.clear();
}

/** Pre-rendered ball sprite. Size in device pixels. */
export function ballSprite(style: BallStyle, color: string, rpx: number, idx: number, img?: HTMLImageElement | null): HTMLCanvasElement {
  const r = Math.max(2, Math.round(rpx * 2) / 2);
  const key = `${style}|${color}|${r}|${style === 'Emoji' ? idx % EMOJIS.length : 0}|${img ? img.src.length : 0}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const pad = style === 'Neon' ? Math.ceil(r * 0.8) : 2;
  const S = Math.ceil(r * 2 + pad * 2);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const cx = S / 2, cy = S / 2;
  g.translate(cx, cy);
  const circle = (rr = r) => {
    g.beginPath();
    g.arc(0, 0, rr, 0, Math.PI * 2);
  };
  switch (style) {
    case 'Glossy': {
      const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      gr.addColorStop(0, shade(color, 0.55));
      gr.addColorStop(0.45, color);
      gr.addColorStop(1, shade(color, -0.45));
      circle(); g.fillStyle = gr; g.fill();
      g.beginPath(); g.ellipse(-r * 0.32, -r * 0.42, r * 0.38, r * 0.22, -0.5, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill();
      break;
    }
    case 'Flat':
      circle(); g.fillStyle = color; g.fill();
      circle(r * 0.86); g.lineWidth = Math.max(1, r * 0.14); g.strokeStyle = shade(color, -0.25); g.stroke();
      break;
    case 'Glass': {
      circle(); g.fillStyle = rgba(color, 0.28); g.fill();
      const gr = g.createRadialGradient(0, 0, r * 0.5, 0, 0, r);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(1, rgba(color, 0.9));
      circle(); g.fillStyle = gr; g.fill();
      g.beginPath(); g.arc(0, 0, r * 0.7, Math.PI * 1.1, Math.PI * 1.45); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = Math.max(1, r * 0.15); g.stroke();
      g.beginPath(); g.arc(r * 0.3, r * 0.35, r * 0.12, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fill();
      break;
    }
    case 'Marble': {
      circle(); g.fillStyle = shade(color, 0.6); g.fill();
      g.save(); circle(); g.clip();
      g.strokeStyle = color; g.lineWidth = Math.max(1, r * 0.25);
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        const o = (k - 1) * r * 0.6 + ((idx * 37) % 7) * 0.1 * r;
        g.moveTo(-r, o);
        g.bezierCurveTo(-r * 0.3, o - r * 0.9, r * 0.3, o + r * 0.9, r, o - r * 0.2);
        g.stroke();
      }
      g.restore();
      const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
      circle(); g.fillStyle = gr; g.fill();
      break;
    }
    case 'Neon':
      g.shadowColor = color; g.shadowBlur = r * 0.9;
      circle(r * 0.82); g.lineWidth = Math.max(1.2, r * 0.3); g.strokeStyle = color; g.stroke();
      g.shadowBlur = 0; circle(r * 0.82); g.lineWidth = Math.max(0.6, r * 0.1); g.strokeStyle = '#fff'; g.stroke();
      break;
    case 'Pixel': {
      const n = 7; const s = (r * 2) / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = -r + (i + 0.5) * s, y = -r + (j + 0.5) * s;
        if (x * x + y * y > r * r * 0.95) continue;
        const k = (x + y) / (2 * r);
        g.fillStyle = shade(color, -k * 0.6);
        g.fillRect(-r + i * s, -r + j * s, s + 0.5, s + 0.5);
      }
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(-r + s * 1.6, -r + s * 1.6, s, s);
      break;
    }
    case 'Metal': {
      const gr = g.createLinearGradient(-r, -r, r, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, shade(color, 0.3)); gr.addColorStop(0.55, shade(color, -0.5)); gr.addColorStop(0.8, shade(color, 0.4)); gr.addColorStop(1, shade(color, -0.6));
      circle(); g.fillStyle = gr; g.fill();
      circle(r - 0.5); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; g.stroke();
      break;
    }
    case 'Matte': {
      const gr = g.createRadialGradient(-r * 0.4, -r * 0.4, 0, 0, 0, r * 1.2);
      gr.addColorStop(0, shade(color, 0.25)); gr.addColorStop(1, shade(color, -0.35));
      circle(); g.fillStyle = gr; g.fill();
      break;
    }
    case 'Bubble': {
      circle(); g.fillStyle = rgba(color, 0.15); g.fill();
      circle(r * 0.92); g.strokeStyle = rgba(color, 0.95); g.lineWidth = Math.max(1, r * 0.12); g.stroke();
      g.beginPath(); g.ellipse(-r * 0.35, -r * 0.35, r * 0.25, r * 0.14, -0.7, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill();
      break;
    }
    case 'Face': {
      const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      gr.addColorStop(0, shade(color, 0.45)); gr.addColorStop(1, shade(color, -0.35));
      circle(); g.fillStyle = gr; g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(-r * 0.32, -r * 0.1, r * 0.26, 0, Math.PI * 2); g.arc(r * 0.32, -r * 0.1, r * 0.26, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111';
      g.beginPath(); g.arc(-r * 0.28, -r * 0.06, r * 0.13, 0, Math.PI * 2); g.arc(r * 0.36, -r * 0.06, r * 0.13, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(0, r * 0.25, r * 0.28, 0.2, Math.PI - 0.2); g.strokeStyle = '#111'; g.lineWidth = Math.max(1, r * 0.1); g.stroke();
      break;
    }
    case 'Planet': {
      circle(); g.fillStyle = color; g.fill();
      g.save(); circle(); g.clip();
      for (let k = -3; k <= 3; k++) {
        g.fillStyle = k % 2 ? shade(color, -0.25) : shade(color, 0.25);
        g.fillRect(-r, k * r * 0.3 - r * 0.08, r * 2, r * 0.16);
      }
      const gr = g.createRadialGradient(-r * 0.5, -r * 0.5, 0, 0, 0, r * 1.3);
      gr.addColorStop(0, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0.6)');
      g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
      g.restore();
      break;
    }
    case 'Emoji':
      g.font = `${r * 1.95}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(EMOJIS[idx % EMOJIS.length], 0, r * 0.1);
      break;
    case 'Image':
      if (img && img.complete && img.naturalWidth) {
        g.save(); circle(); g.clip();
        const s = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight);
        g.drawImage(img, (-img.naturalWidth * s) / 2, (-img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
        g.restore();
        circle(r - 0.5); g.strokeStyle = color; g.lineWidth = Math.max(1, r * 0.12); g.stroke();
      } else {
        circle(); g.fillStyle = color; g.fill();
      }
      break;
  }
  spriteCache.set(key, c);
  return c;
}

// ---------- Ram materials ----------
const patternCache = new Map<string, CanvasPattern>();

function makePattern(g: CanvasRenderingContext2D, key: string, size: number, paint: (p: CanvasRenderingContext2D, s: number) => void) {
  const k = key;
  let pat = patternCache.get(k);
  if (pat) return pat;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const p = c.getContext('2d')!;
  paint(p, size);
  pat = g.createPattern(c, 'repeat')!;
  patternCache.set(k, pat);
  return pat;
}

function seeded(n: number) {
  let s = n;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/**
 * Fill a part polygon (given in LOCAL coords; caller has applied transform).
 * Gradients run along local Y (part thickness).
 */
export function paintMaterial(
  g: CanvasRenderingContext2D,
  path: () => void,
  bounds: { x0: number; y0: number; x1: number; y1: number },
  style: RamStyle,
  accent: string,
) {
  const { x0, y0, x1, y1 } = bounds;
  const lin = (stops: [number, string][], vertical = true) => {
    const gr = vertical ? g.createLinearGradient(0, y0, 0, y1) : g.createLinearGradient(x0, 0, x1, 0);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    return gr;
  };
  path();
  g.save();
  switch (style) {
    case 'Steel':
      g.fillStyle = lin([[0, '#e6ebf0'], [0.15, '#9aa4ae'], [0.5, '#6b7580'], [0.85, '#a8b2bc'], [1, '#4a535c']]);
      g.fill();
      g.clip();
      g.globalAlpha = 0.18;
      g.fillStyle = makePattern(g, 'brushed', 64, (p, s) => {
        const r = seeded(7);
        for (let i = 0; i < 160; i++) {
          p.strokeStyle = r() > 0.5 ? '#fff' : '#000';
          p.globalAlpha = r() * 0.5;
          const y = r() * s;
          p.beginPath(); p.moveTo(0, y); p.lineTo(s, y + (r() - 0.5)); p.stroke();
        }
      });
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      break;
    case 'Chrome':
      g.fillStyle = lin([[0, '#ffffff'], [0.25, '#cfd8dc'], [0.45, '#5c6b73'], [0.55, '#2f3a40'], [0.7, '#b0bec5'], [1, '#eceff1']]);
      g.fill();
      break;
    case 'Hazard':
      g.fillStyle = '#f5c400';
      g.fill();
      g.clip();
      g.fillStyle = '#151515';
      {
        const w = Math.max(14, (y1 - y0) * 0.5);
        for (let x = x0 - (y1 - y0) - w * 2; x < x1 + w; x += w * 2) {
          g.beginPath(); g.moveTo(x, y1); g.lineTo(x + w, y1); g.lineTo(x + w + (y1 - y0), y0); g.lineTo(x + (y1 - y0), y0); g.closePath(); g.fill();
        }
      }
      g.fillStyle = lin([[0, 'rgba(255,255,255,0.35)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.35)']]);
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      break;
    case 'Neon':
      g.fillStyle = 'rgba(10,10,20,0.85)';
      g.fill();
      g.shadowColor = accent; g.shadowBlur = 18; g.strokeStyle = accent; g.lineWidth = 4; g.stroke();
      g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.stroke();
      break;
    case 'Wood':
      g.fillStyle = makePattern(g, 'wood', 128, (p, s) => {
        p.fillStyle = '#9c6b3c'; p.fillRect(0, 0, s, s);
        const r = seeded(3);
        for (let i = 0; i < 40; i++) {
          p.strokeStyle = r() > 0.5 ? 'rgba(80,45,20,0.5)' : 'rgba(200,150,100,0.35)';
          p.lineWidth = r() * 3 + 0.5;
          const y = r() * s;
          p.beginPath(); p.moveTo(0, y);
          for (let x = 0; x <= s; x += 16) p.lineTo(x, y + Math.sin(x * 0.05 + i) * 3);
          p.stroke();
        }
      });
      g.fill();
      g.clip();
      g.fillStyle = lin([[0, 'rgba(255,255,255,0.2)'], [1, 'rgba(0,0,0,0.4)']]);
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      break;
    case 'Crystal':
      g.fillStyle = lin([[0, rgba(accent, 0.25)], [0.5, rgba('#ffffff', 0.35)], [1, rgba(accent, 0.55)]]);
      g.fill();
      g.clip();
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const x = x0 + ((x1 - x0) * i) / 5;
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (y1 - y0) * 0.8, y1); g.stroke();
      }
      g.restore(); g.save(); path();
      g.strokeStyle = rgba(accent, 0.95); g.lineWidth = 2.5; g.shadowColor = accent; g.shadowBlur = 10; g.stroke();
      break;
    case 'Granite':
      g.fillStyle = makePattern(g, 'granite', 96, (p, s) => {
        p.fillStyle = '#6d6d72'; p.fillRect(0, 0, s, s);
        const r = seeded(11);
        for (let i = 0; i < 900; i++) {
          const c = r();
          p.fillStyle = c < 0.33 ? '#2b2b2e' : c < 0.66 ? '#a9a9ad' : '#c9b8a8';
          p.fillRect(r() * s, r() * s, r() * 2.5 + 0.5, r() * 2.5 + 0.5);
        }
      });
      g.fill();
      g.clip();
      g.fillStyle = lin([[0, 'rgba(255,255,255,0.25)'], [1, 'rgba(0,0,0,0.35)']]);
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      break;
    case 'Carbon':
      g.fillStyle = makePattern(g, 'carbon', 16, (p, s) => {
        p.fillStyle = '#111'; p.fillRect(0, 0, s, s);
        const h = s / 2;
        const cell = (x: number, y: number, v: boolean) => {
          const gr = v ? p.createLinearGradient(x, y, x + h, y) : p.createLinearGradient(x, y, x, y + h);
          gr.addColorStop(0, '#1c1c1c'); gr.addColorStop(0.5, '#3a3a3a'); gr.addColorStop(1, '#141414');
          p.fillStyle = gr; p.fillRect(x, y, h, h);
        };
        cell(0, 0, true); cell(h, 0, false); cell(0, h, false); cell(h, h, true);
      });
      g.fill();
      g.clip();
      g.fillStyle = lin([[0, 'rgba(255,255,255,0.22)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.3)']]);
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      break;
    case 'Gold':
      g.fillStyle = lin([[0, '#fff3b0'], [0.3, '#e6b422'], [0.6, '#8a6a10'], [0.85, '#f7d774'], [1, '#6b4f0a']]);
      g.fill();
      break;
    case 'Copper':
      g.fillStyle = lin([[0, '#ffd1b0'], [0.3, '#c87533'], [0.6, '#7a3e17'], [0.85, '#e0955e'], [1, '#4d2509']]);
      g.fill();
      break;
    case 'Rust':
      g.fillStyle = makePattern(g, 'rust', 96, (p, s) => {
        p.fillStyle = '#7b3f1d'; p.fillRect(0, 0, s, s);
        const r = seeded(5);
        for (let i = 0; i < 260; i++) {
          p.fillStyle = ['#a0522d', '#5a2a12', '#c46a2f', '#3d1c0b', '#8c6b4f'][Math.floor(r() * 5)];
          p.globalAlpha = r() * 0.7;
          p.beginPath(); p.arc(r() * s, r() * s, r() * 5 + 1, 0, Math.PI * 2); p.fill();
        }
      });
      g.fill();
      g.clip();
      g.fillStyle = lin([[0, 'rgba(255,200,150,0.18)'], [1, 'rgba(0,0,0,0.45)']]);
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      break;
    case 'Concrete':
      g.fillStyle = makePattern(g, 'concrete', 96, (p, s) => {
        p.fillStyle = '#9e9e99'; p.fillRect(0, 0, s, s);
        const r = seeded(13);
        for (let i = 0; i < 500; i++) {
          p.fillStyle = r() > 0.5 ? 'rgba(60,60,60,0.35)' : 'rgba(230,230,225,0.35)';
          p.fillRect(r() * s, r() * s, r() * 2 + 0.5, r() * 2 + 0.5);
        }
      });
      g.fill();
      break;
    case 'Lava':
      g.fillStyle = '#1a0a05';
      g.fill();
      g.clip();
      g.strokeStyle = '#ff5a00'; g.shadowColor = '#ff3d00'; g.shadowBlur = 12; g.lineWidth = 3;
      {
        const r = seeded(17);
        for (let i = 0; i < 8; i++) {
          g.beginPath();
          let x = x0 + r() * (x1 - x0), y = y0;
          g.moveTo(x, y);
          while (y < y1) { x += (r() - 0.5) * 30; y += 10 + r() * 10; g.lineTo(x, y); }
          g.stroke();
        }
      }
      break;
    case 'Ice':
      g.fillStyle = lin([[0, 'rgba(240,250,255,0.95)'], [0.5, 'rgba(160,215,240,0.85)'], [1, 'rgba(90,160,210,0.9)']]);
      g.fill();
      g.clip();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1;
      {
        const r = seeded(19);
        for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)); g.lineTo(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)); g.stroke(); }
      }
      break;
    case 'Obsidian':
      g.fillStyle = lin([[0, '#4a3f5c'], [0.2, '#151018'], [0.7, '#0a070c'], [1, '#2a2233']]);
      g.fill();
      g.clip();
      g.fillStyle = 'rgba(180,140,255,0.12)';
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * 0.4, y0); g.lineTo(x0 + (x1 - x0) * 0.2, y1); g.lineTo(x0, y1); g.fill();
      break;
    case 'Titanium':
      g.fillStyle = lin([[0, '#d9d4cc'], [0.4, '#8e8a84'], [0.6, '#6f6c68'], [1, '#bdb8b0']]);
      g.fill();
      break;
    case 'Plastic':
      g.fillStyle = lin([[0, shade(accent, 0.45)], [0.35, accent], [1, shade(accent, -0.4)]]);
      g.fill();
      break;
    case 'Tread plate':
      g.fillStyle = makePattern(g, 'tread', 24, (p, s) => {
        const gr = p.createLinearGradient(0, 0, s, s);
        gr.addColorStop(0, '#b8c0c8'); gr.addColorStop(1, '#7c858e');
        p.fillStyle = gr; p.fillRect(0, 0, s, s);
        const bump = (x: number, y: number, a: number) => {
          p.save(); p.translate(x, y); p.rotate(a);
          p.fillStyle = '#e8edf2'; p.fillRect(-5, -1.5, 10, 2);
          p.fillStyle = '#4e565e'; p.fillRect(-5, 0.5, 10, 1.5);
          p.restore();
        };
        bump(6, 6, 0.8); bump(18, 18, 0.8); bump(18, 6, -0.8); bump(6, 18, -0.8);
      });
      g.fill();
      break;
  }
  g.restore();
  // industrial bevel + outline
  if (style !== 'Neon') {
    path();
    g.strokeStyle = 'rgba(0,0,0,0.65)';
    g.lineWidth = 2;
    g.stroke();
  }
}

export function paintBackdrop(g: CanvasRenderingContext2D, W: number, H: number, b: Backdrop, accent: string, img?: HTMLImageElement | null, t = 0) {
  const lin = (stops: [number, string][]) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    return gr;
  };
  switch (b) {
    case 'Factory': {
      g.fillStyle = lin([[0, '#1b1f24'], [0.6, '#12151a'], [1, '#0b0d10']]);
      g.fillRect(0, 0, W, H);
      // wall panels
      g.strokeStyle = 'rgba(255,255,255,0.04)'; g.lineWidth = 2;
      for (let x = 0; x < W; x += 135) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y < H; y += 240) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.05)';
      for (let x = 0; x < W; x += 135) for (let y = 0; y < H; y += 240) {
        g.beginPath(); g.arc(x + 10, y + 10, 3, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + 125, y + 10, 3, 0, Math.PI * 2); g.fill();
      }
      // floor hazard band
      g.save(); g.beginPath(); g.rect(0, H - 70, W, 30); g.clip();
      g.fillStyle = '#c9a100'; g.fillRect(0, H - 70, W, 30);
      g.fillStyle = '#111';
      for (let x = -60; x < W + 60; x += 60) { g.beginPath(); g.moveTo(x, H - 40); g.lineTo(x + 30, H - 40); g.lineTo(x + 60, H - 70); g.lineTo(x + 30, H - 70); g.fill(); }
      g.restore();
      const sp = g.createRadialGradient(W / 2, H * 0.55, 50, W / 2, H * 0.55, W);
      sp.addColorStop(0, 'rgba(255,240,200,0.10)'); sp.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = sp; g.fillRect(0, 0, W, H);
      break;
    }
    case 'Studio': {
      const gr = g.createRadialGradient(W / 2, H * 0.5, 50, W / 2, H * 0.5, H * 0.75);
      gr.addColorStop(0, '#3a3f4b'); gr.addColorStop(1, '#0d0f14');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      break;
    }
    case 'Blueprint': {
      g.fillStyle = '#0d3b66'; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
      for (let x = 0; x < W; x += 30) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y < H; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      for (let x = 0; x < W; x += 150) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y < H; y += 150) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      break;
    }
    case 'Night':
      g.fillStyle = lin([[0, '#0f0c29'], [0.5, '#302b63'], [1, '#24243e']]);
      g.fillRect(0, 0, W, H);
      break;
    case 'Grid': {
      g.fillStyle = '#07070b'; g.fillRect(0, 0, W, H);
      g.strokeStyle = rgba(accent, 0.18); g.lineWidth = 1.5;
      const off = (t * 40) % 60;
      for (let x = 0; x < W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = -60 + off; y < H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      break;
    }
    case 'Sunset':
      g.fillStyle = lin([[0, '#ff7e5f'], [0.5, '#c0396b'], [1, '#2b1055']]);
      g.fillRect(0, 0, W, H);
      break;
    case 'Starfield': {
      g.fillStyle = '#02020a'; g.fillRect(0, 0, W, H);
      const r = seeded(23);
      for (let i = 0; i < 260; i++) {
        const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
        g.fillStyle = `rgba(255,255,255,${0.2 + tw * 0.6 * r()})`;
        g.fillRect(r() * W, r() * H, r() * 2.5 + 0.5, r() * 2.5 + 0.5);
      }
      break;
    }
    case 'Paper':
      g.fillStyle = '#f3efe6'; g.fillRect(0, 0, W, H);
      break;
    case 'Black':
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      break;
    case 'Image':
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      if (img && img.complete && img.naturalWidth) {
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        g.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, H);
      }
      break;
  }
}
