import { SoundEngine } from './audio';
import { TIML_PALETTES, TIML_SCALES } from './catalog';
import { PixelPresetId, TimlConfig, TimlLoopId, TimlTelemetry } from './types';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

interface DiskMarble {
  /** Normalized flat disc coordinates inside unit circle */
  x: number;
  y: number;
  r: number; // 0..1
  theta: number; // -pi..pi
  ringIndex: number; // 0..10 tuned scale ring
  phaseOffset: number; // 0..1 seamless launch timing offset
  colorT: number; // 0..1 palette position
  prevU: number; // for exact landing edge trigger
  flash: number; // 0..1 floor impact glow
  // Scratch projected values for fast painter's sort
  sx: number;
  sy: number;
  rsy: number; // reflected mirror y
  depth: number;
  radPx: number;
  z: number;
  vz: number;
  color: string;
}

interface LandingRipple {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

interface PixelCell {
  gx: number; // 0..31
  gy: number; // 0..31
  wx: number; // normalized -1..1
  wy: number; // normalized -1..1
  color: string;
  rgb: [number, number, number];
  bright: number; // 0..1
  active: boolean;
}

interface SplitNode {
  /** Destination 2D pos on 32x32 table (-1..1) */
  x: number;
  y: number;
  /** Parent start pos */
  px: number;
  py: number;
  color: string;
  bright: number;
  active: boolean;
  jitter: number; // slight organic launch timing offset
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function samplePalette(stops: [number, number, number][], t: number): [number, number, number] {
  const u = clamp(t, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(u));
  const f = u - i;
  const a = stops[i];
  const b = stops[i + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

function rgbStr(c: [number, number, number]): string {
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Compute exact seamless launch phase offset (0..1) for each of the 18 TIML loops */
function computeLoopPhase(id: TimlLoopId, x: number, y: number, r: number, theta: number, petals: number): { phase: number; colorT: number } {
  const n = Math.max(2, Math.round(petals));
  const normA = (theta + Math.PI) / (Math.PI * 2);

  switch (id) {
    // ---- VOL. 1: DARK STAGE ----
    case 'ember-bloom': {
      const bloom = Math.cos(n * theta - r * 2.4) * 0.22 * Math.pow(r, 0.7);
      const p = r * 0.78 + bloom;
      return { phase: p, colorT: clamp(1 - r * 0.78 + Math.cos(n * theta - r * 2.4) * 0.16, 0, 1) };
    }
    case 'tide-cone': {
      return { phase: r * 1.15, colorT: clamp(1 - r * 0.85, 0, 1) };
    }
    case 'pearl-dome': {
      const dome = Math.sqrt(Math.max(0, 1 - r * r * 0.96));
      return { phase: (1 - dome) * 0.88, colorT: clamp(dome * 0.85 + 0.12, 0, 1) };
    }
    case 'aurora-crown': {
      const crown = Math.sin(n * theta) * 0.24 * r + Math.cos(r * Math.PI * 1.6) * 0.28;
      return { phase: crown + r * 0.5, colorT: clamp(0.5 + 0.42 * Math.sin(n * theta + r * 2.5), 0, 1) };
    }
    case 'sunset-twist': {
      const twist = normA * n + r * 1.25;
      return { phase: twist, colorT: clamp((Math.sin(twist * Math.PI * 2) * 0.5 + 0.5) * 0.75 + (1 - r) * 0.25, 0, 1) };
    }
    case 'prism-spiral': {
      const sp = normA * Math.max(1, Math.round(n * 0.5)) + Math.pow(r, 0.82) * 1.45;
      return { phase: sp, colorT: ((normA + r * 0.45) % 1 + 1) % 1 };
    }
    case 'supernova': {
      const burst = Math.pow(r, 0.55) * 1.35 + Math.cos(n * theta) * 0.08 * r;
      return { phase: -burst, colorT: clamp(1 - Math.pow(r, 0.75), 0, 1) };
    }
    case 'night-galaxy': {
      const logR = Math.log(r * 6 + 1) * 0.52;
      const arm = normA * n + logR;
      const armGlow = Math.pow(Math.cos(arm * Math.PI * 2) * 0.5 + 0.5, 2.2);
      return { phase: arm + r * 0.25, colorT: clamp(armGlow * 0.7 + (1 - r) * 0.45, 0, 1) };
    }
    case 'neon-hive': {
      const hx = Math.cos(x * 7.5) + Math.cos((x * 0.5 + y * 0.866) * 7.5) + Math.cos((x * 0.5 - y * 0.866) * 7.5);
      const val = (hx + 1.5) / 4.5;
      return { phase: val * 0.65 + r * 0.42, colorT: clamp(val * 0.85 + 0.1, 0, 1) };
    }

    // ---- VOL. 2: RESONANCE ----
    case 'scope': {
      const a = n;
      const b = n + 1;
      const val = Math.sin(x * Math.PI * a * 0.55) * Math.cos(y * Math.PI * b * 0.55);
      return { phase: val * 0.42 + r * 0.3, colorT: clamp(val * 0.5 + 0.5, 0, 1) };
    }
    case 'chladni': {
      const m = n;
      const k = Math.max(1, n - 2);
      const ch =
        Math.cos(m * Math.PI * x * 0.68) * Math.cos(k * Math.PI * y * 0.68) -
        Math.cos(k * Math.PI * x * 0.68) * Math.cos(m * Math.PI * y * 0.68);
      const amp = Math.abs(ch) * 0.5;
      return { phase: amp * 0.92, colorT: clamp(amp * 0.95 + 0.08, 0, 1) };
    }
    case 'balance': {
      const swirl = theta + r * Math.PI * 1.1;
      const side = Math.sin(swirl * Math.max(1, Math.round(n * 0.5)));
      return { phase: side * 0.34 + r * 0.25, colorT: clamp(side * 0.48 + 0.5, 0, 1) };
    }
    case 'star-anise': {
      const star = Math.pow(Math.abs(Math.cos((n * theta) * 0.5)), 1.8);
      return { phase: r * 0.72 - star * 0.32 * r, colorT: clamp(star * 0.72 + (1 - r) * 0.35, 0, 1) };
    }
    case 'flower-of-life': {
      let sum = Math.cos(r * Math.PI * 3.0);
      for (let i = 0; i < 6; i++) {
        const ca = (i / 6) * Math.PI * 2;
        const d = Math.hypot(x - Math.cos(ca) * 0.52, y - Math.sin(ca) * 0.52);
        sum += Math.cos(d * Math.PI * 3.0) * 0.38;
      }
      const norm = clamp((sum + 2.2) / 5.2, 0, 1);
      return { phase: norm * 0.95, colorT: norm };
    }
    case 'compass': {
      const main = Math.pow(Math.abs(Math.cos(n * theta * 0.5)), 4);
      const sub = Math.pow(Math.abs(Math.sin(n * theta * 0.5)), 6) * 0.65;
      const needle = Math.max(main, sub);
      return { phase: (1 - needle) * 0.48 + r * 0.55, colorT: clamp(needle * 0.8 + (1 - r) * 0.25, 0, 1) };
    }
    case 'drumhead': {
      // Approximated Bessel mode J_m(k * r) * cos(m * theta)
      const radial = Math.cos(r * Math.PI * 2.4 - 0.35) / (1 + r * 0.7);
      const mode = radial * Math.cos(n * theta);
      return { phase: mode * 0.48 + 0.5, colorT: clamp(Math.abs(mode) * 0.95 + 0.12, 0, 1) };
    }
    case 'swell': {
      const w1 = Math.sin(x * 3.8 + y * 1.4);
      const w2 = Math.sin(-x * 1.6 + y * 3.4);
      const s = (w1 + w2 * 0.75) * 0.24;
      return { phase: s + 0.5, colorT: clamp(0.5 + s * 1.15, 0, 1) };
    }
    case 'moire': {
      const d1 = Math.hypot(x - 0.26, y - 0.08);
      const d2 = Math.hypot(x + 0.26, y + 0.08);
      const inter = Math.cos(d1 * Math.PI * (n + 1.5)) + Math.cos(d2 * Math.PI * (n + 1.5));
      const v = clamp((inter + 2) * 0.25, 0, 1);
      return { phase: v * 0.85, colorT: v };
    }
  }
}

/** Rasterize a built-in icon, user initials text, or custom photo into a 32×32 grid (1,024 marbles!) */
function rasterizePixelGrid(
  preset: PixelPresetId,
  text: string,
  customImg: HTMLImageElement | null,
  invert: boolean
): PixelCell[] {
  const N = 32;
  const off = document.createElement('canvas');
  off.width = N;
  off.height = N;
  const c = off.getContext('2d')!;
  c.imageSmoothingEnabled = true;

  // Deep slate backing for unlit background marbles (so all 1,024 marbles stay physically visible!)
  c.fillStyle = '#0c1220';
  c.fillRect(0, 0, N, N);

  if (preset === 'custom' && customImg && customImg.complete && customImg.naturalWidth > 0) {
    const iw = customImg.naturalWidth;
    const ih = customImg.naturalHeight;
    const sc = Math.min(N / iw, N / ih);
    const dw = iw * sc;
    const dh = ih * sc;
    c.drawImage(customImg, (N - dw) * 0.5, (N - dh) * 0.5, dw, dh);
  } else if (preset === 'initials') {
    const clean = (text.trim() || 'AK').slice(0, 3).toUpperCase();
    const grad = c.createLinearGradient(0, 4, N, N - 4);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#fb7185');
    c.fillStyle = grad;
    const fs = clean.length === 1 ? 25 : clean.length === 2 ? 17.5 : 12.5;
    c.font = `800 ${fs}px "Chakra Petch", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(clean, N * 0.5, N * 0.54);
  } else if (preset === 'heart') {
    const g = c.createRadialGradient(13, 12, 2, 16, 17, 14);
    g.addColorStop(0, '#fda4af');
    g.addColorStop(0.45, '#f43f5e');
    g.addColorStop(1, '#9f1239');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(16, 27);
    c.bezierCurveTo(4, 19, 3, 9, 10, 7);
    c.bezierCurveTo(13.8, 6, 15.6, 9, 16, 11);
    c.bezierCurveTo(16.4, 9, 18.2, 6, 22, 7);
    c.bezierCurveTo(29, 9, 28, 19, 16, 27);
    c.fill();
    c.fillStyle = '#fff1f2';
    c.beginPath();
    c.arc(10.5, 11.5, 2.1, 0, Math.PI * 2);
    c.fill();
  } else if (preset === 'cat') {
    // Cute iconic orange-cream cat silhouette with glowing emerald eyes
    c.fillStyle = '#f59e0b';
    // Ears
    c.beginPath();
    c.moveTo(7, 13); c.lineTo(7, 4); c.lineTo(14, 9); c.closePath(); c.fill();
    c.beginPath();
    c.moveTo(25, 13); c.lineTo(25, 4); c.lineTo(18, 9); c.closePath(); c.fill();
    // Inner pink ears
    c.fillStyle = '#fb7185';
    c.beginPath(); c.moveTo(8.5, 11); c.lineTo(8.5, 6.5); c.lineTo(12, 9.5); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(23.5, 11); c.lineTo(23.5, 6.5); c.lineTo(20, 9.5); c.closePath(); c.fill();
    // Face
    c.fillStyle = '#fbbf24';
    c.beginPath();
    c.ellipse(16, 18, 11, 9.5, 0, 0, Math.PI * 2);
    c.fill();
    // Forehead tabby stripes
    c.fillStyle = '#b45309';
    c.fillRect(15, 9, 2, 4);
    c.fillRect(12, 10, 1.5, 3);
    c.fillRect(18.5, 10, 1.5, 3);
    // Eyes
    c.fillStyle = '#10b981';
    c.fillRect(10.5, 15, 3.2, 3.4);
    c.fillRect(18.3, 15, 3.2, 3.4);
    c.fillStyle = '#090d16';
    c.fillRect(11.6, 15.6, 1.2, 2.4);
    c.fillRect(19.4, 15.6, 1.2, 2.4);
    // Nose + cheeks
    c.fillStyle = '#f43f5e';
    c.fillRect(15, 20, 2, 1.8);
    c.fillStyle = '#fef3c7';
    c.fillRect(12, 22, 8, 3);
  } else if (preset === 'rocket') {
    // Flame
    c.fillStyle = '#f97316';
    c.beginPath(); c.moveTo(12, 23); c.lineTo(16, 30.5); c.lineTo(20, 23); c.closePath(); c.fill();
    c.fillStyle = '#fef08a';
    c.beginPath(); c.moveTo(14, 23); c.lineTo(16, 27.5); c.lineTo(18, 23); c.closePath(); c.fill();
    // Fins
    c.fillStyle = '#ef4444';
    c.beginPath(); c.moveTo(11, 16); c.lineTo(5, 24); c.lineTo(11, 22); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(21, 16); c.lineTo(27, 24); c.lineTo(21, 22); c.closePath(); c.fill();
    // Fuselage
    c.fillStyle = '#f8fafc';
    c.beginPath();
    c.moveTo(16, 3);
    c.quadraticCurveTo(22.5, 10, 21, 23);
    c.lineTo(11, 23);
    c.quadraticCurveTo(9.5, 10, 16, 3);
    c.fill();
    // Nose cone
    c.fillStyle = '#ef4444';
    c.beginPath(); c.moveTo(16, 3); c.lineTo(19.5, 9); c.lineTo(12.5, 9); c.closePath(); c.fill();
    // Porthole window
    c.fillStyle = '#0ea5e9';
    c.beginPath(); c.arc(16, 14.5, 3, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#bae6fd';
    c.beginPath(); c.arc(15.2, 13.8, 1.1, 0, Math.PI * 2); c.fill();
  } else if (preset === 'tree') {
    // Pixel Tree (840K views!)
    c.fillStyle = '#92400e';
    c.fillRect(13.5, 24, 5, 5.5);
    c.fillStyle = '#15803d';
    c.beginPath(); c.moveTo(16, 13); c.lineTo(27, 25); c.lineTo(5, 25); c.closePath(); c.fill();
    c.fillStyle = '#16a34a';
    c.beginPath(); c.moveTo(16, 9); c.lineTo(25, 19); c.lineTo(7, 19); c.closePath(); c.fill();
    c.fillStyle = '#22c55e';
    c.beginPath(); c.moveTo(16, 5); c.lineTo(22, 13); c.lineTo(10, 13); c.closePath(); c.fill();
    // Star topper
    c.fillStyle = '#fde047';
    c.beginPath(); c.arc(16, 4.2, 2.3, 0, Math.PI * 2); c.fill();
    // Ornaments
    const orbs: [number, number, string][] = [
      [13, 12, '#f43f5e'], [19, 14, '#38bdf8'], [12, 18, '#fbbf24'],
      [17, 18, '#e879f9'], [21, 22, '#f43f5e'], [10, 22, '#38bdf8'], [15, 22.5, '#fde047'],
    ];
    for (const [ox, oy, oc] of orbs) {
      c.fillStyle = oc;
      c.fillRect(ox, oy, 2.2, 2.2);
    }
  } else if (preset === 'gift') {
    c.fillStyle = '#e11d48';
    c.fillRect(6, 12, 20, 16);
    c.fillStyle = '#f43f5e';
    c.fillRect(5, 10, 22, 4.5);
    // Gold ribbon
    c.fillStyle = '#facc15';
    c.fillRect(14, 10, 4, 18);
    c.fillRect(6, 18, 20, 3.2);
    // Bow loops
    c.beginPath(); c.arc(12, 8, 3.2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(20, 8, 3.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fef08a';
    c.fillRect(14.5, 7, 3, 3);
  } else if (preset === 'crescent') {
    // Rich crimson banner + glowing white crescent & star
    c.fillStyle = '#dc2626';
    c.fillRect(2, 5, 28, 22);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(13, 16, 7.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#dc2626';
    c.beginPath(); c.arc(15.2, 16, 5.7, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.1 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? 3.5 : 1.5;
      const px = 22 + Math.cos(a) * rad;
      const py = 16 + Math.sin(a) * rad;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  } else {
    // Smiley
    c.fillStyle = '#facc15';
    c.beginPath(); c.arc(16, 16, 12, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1e293b';
    c.beginPath(); c.arc(11.5, 13, 2.1, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(20.5, 13, 2.1, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#1e293b';
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath(); c.arc(16, 16.5, 6.2, 0.25, Math.PI - 0.25); c.stroke();
  }

  const data = c.getImageData(0, 0, N, N).data;
  const cells: PixelCell[] = [];
  for (let gy = 0; gy < N; gy++) {
    for (let gx = 0; gx < N; gx++) {
      const idx = (gy * N + gx) * 4;
      let r = data[idx];
      let g = data[idx + 1];
      let b = data[idx + 2];
      if (invert) {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }
      const bright = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      const isBg = bright < 0.12;
      const rr = isBg ? 24 : r;
      const gg = isBg ? 30 : g;
      const bb = isBg ? 44 : b;
      cells.push({
        gx,
        gy,
        wx: ((gx + 0.5) / N - 0.5) * 1.65,
        wy: ((gy + 0.5) / N - 0.5) * 1.65,
        rgb: [rr, gg, bb],
        color: `rgb(${rr},${gg},${bb})`,
        bright,
        active: !isBg,
      });
    }
  }
  return cells;
}

/**
 * Build the 11-level binary split tree (gen 0 = 1 marble -> gen 10 = 1,024 marbles = 32×32!)
 * Every bounce splits each rectangle cleanly in half (alternating X and Y axes).
 */
function buildPixelSplitTree(cells: PixelCell[]): SplitNode[][] {
  const levels: SplitNode[][] = Array.from({ length: 11 }, () => []);

  const avgRegion = (x0: number, y0: number, w: number, h: number) => {
    let sx = 0, sy = 0, sr = 0, sg = 0, sb = 0, sbr = 0, activeCount = 0;
    const count = w * h;
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const cell = cells[y * 32 + x];
        sx += cell.wx;
        sy += cell.wy;
        const wt = cell.active ? 2.4 : 0.45;
        sr += cell.rgb[0] * wt;
        sg += cell.rgb[1] * wt;
        sb += cell.rgb[2] * wt;
        sbr += wt;
        if (cell.active) activeCount++;
      }
    }
    const r = Math.min(255, Math.round(sr / Math.max(0.01, sbr)));
    const g = Math.min(255, Math.round(sg / Math.max(0.01, sbr)));
    const b = Math.min(255, Math.round(sb / Math.max(0.01, sbr)));
    return {
      x: sx / count,
      y: sy / count,
      color: `rgb(${r},${g},${b})`,
      bright: (r * 0.299 + g * 0.587 + b * 0.114) / 255,
      active: activeCount > 0,
    };
  };

  const recurse = (gen: number, x0: number, y0: number, w: number, h: number, px: number, py: number) => {
    const info = avgRegion(x0, y0, w, h);
    const seed = Math.sin((x0 + 1) * 12.9898 + (y0 + 1) * 78.233 + gen * 31.7) * 43758.5453;
    const jitter = (seed - Math.floor(seed)) * 0.14;
    levels[gen].push({
      x: info.x,
      y: info.y,
      px,
      py,
      color: info.color,
      bright: info.bright,
      active: info.active,
      jitter,
    });
    if (gen === 10) return;
    if (w >= h) {
      const hw = w >> 1;
      recurse(gen + 1, x0, y0, hw, h, info.x, info.y);
      recurse(gen + 1, x0 + hw, y0, hw, h, info.x, info.y);
    } else {
      const hh = h >> 1;
      recurse(gen + 1, x0, y0, w, hh, info.x, info.y);
      recurse(gen + 1, x0, y0 + hh, w, hh, info.x, info.y);
    }
  };

  recurse(0, 0, 0, 32, 32, 0, 0);
  return levels;
}

export class TimlEngine {
  public config: TimlConfig;
  private sound: SoundEngine;

  // Engine Lite state
  private marbles: DiskMarble[] = [];
  private ripples: LandingRipple[] = [];
  private loopTime = 0;
  private orbitYaw = 0;
  private landingsWindow = 0;
  private landingsPerSec = 0;
  private landingTimer = 0;

  // Pixel Me state (1 -> 1,024 marbles in 10 bounces)
  private pixelLevels: SplitNode[][] = [];
  private pixelTime = 0;
  private pixelGen = 0;
  private lastPixelChimeGen = -1;
  private customImg: HTMLImageElement | null = null;
  private customImgSrc: string | null = null;

  constructor(config: TimlConfig, sound: SoundEngine) {
    this.config = { ...config };
    this.sound = sound;
    this.rebuildDisc();
    this.rebuildPixelTree();
  }

  public updateConfig(next: TimlConfig) {
    const prev = this.config;
    this.config = { ...next };
    this.sound.setSettings(next.soundEnabled, next.soundVolume, false);

    if (
      prev.marbleCount !== next.marbleCount ||
      prev.loopId !== next.loopId ||
      prev.petals !== next.petals ||
      prev.paletteId !== next.paletteId
    ) {
      this.rebuildDisc();
    }

    if (next.pixelCustomImage !== this.customImgSrc) {
      this.customImgSrc = next.pixelCustomImage;
      if (next.pixelCustomImage) {
        const img = new Image();
        img.onload = () => {
          this.rebuildPixelTree();
        };
        img.src = next.pixelCustomImage;
        this.customImg = img;
      } else {
        this.customImg = null;
      }
    }

    if (
      prev.pixelPreset !== next.pixelPreset ||
      prev.pixelText !== next.pixelText ||
      prev.pixelInvert !== next.pixelInvert ||
      prev.pixelCustomImage !== next.pixelCustomImage
    ) {
      this.rebuildPixelTree();
      this.resetPixelAnimation();
    }

    if (prev.subMode !== next.subMode && next.subMode === 'pixel-me') {
      this.resetPixelAnimation();
    }
  }

  public reset() {
    this.loopTime = 0;
    this.orbitYaw = 0;
    this.ripples.length = 0;
    this.resetPixelAnimation();
  }

  public resetPixelAnimation() {
    this.pixelTime = 0;
    this.pixelGen = 0;
    this.lastPixelChimeGen = -1;
    this.ripples.length = 0;
  }

  public nudgeOrbit(dYaw: number, dTilt: number) {
    this.config.cameraYaw += dYaw;
    this.config.cameraTilt = clamp(this.config.cameraTilt + dTilt, 0.24, 1.32);
  }

  private getPaletteStops(): { stops: [number, number, number][]; stageTint: string } {
    const p = TIML_PALETTES.find((x) => x.id === this.config.paletteId) ?? TIML_PALETTES[0];
    return { stops: p.stops.map(hexToRgb), stageTint: p.stageTint };
  }

  private rebuildDisc() {
    const count = clamp(Math.round(this.config.marbleCount), 200, 2400);
    const { stops } = this.getPaletteStops();
    const list: DiskMarble[] = new Array(count);

    for (let i = 0; i < count; i++) {
      // Vogel sunflower golden-angle packing gives Blender-grade isotropic disc coverage!
      const r = Math.sqrt((i + 0.5) / count);
      const theta = ((i * GOLDEN_ANGLE) % (Math.PI * 2)) - Math.PI;
      const x = Math.cos(theta) * r;
      const y = Math.sin(theta) * r;
      const { phase, colorT } = computeLoopPhase(this.config.loopId, x, y, r, theta, this.config.petals);
      const normPhase = ((phase % 1) + 1) % 1;
      const rgb = samplePalette(stops, colorT);
      list[i] = {
        x,
        y,
        r,
        theta,
        ringIndex: Math.min(10, Math.floor((1 - r * 0.92) * 11)),
        phaseOffset: normPhase,
        colorT,
        prevU: normPhase,
        flash: 0,
        sx: 0,
        sy: 0,
        rsy: 0,
        depth: 0,
        radPx: 3,
        z: 0,
        vz: 0,
        color: rgbStr(rgb),
      };
    }
    this.marbles = list;
  }

  private rebuildPixelTree() {
    if (typeof document === 'undefined') return;
    const cells = rasterizePixelGrid(
      this.config.pixelPreset,
      this.config.pixelText,
      this.customImg,
      this.config.pixelInvert
    );
    this.pixelLevels = buildPixelSplitTree(cells);
  }

  private noteFreqForIndex(idx: number): number {
    const scale = TIML_SCALES.find((s) => s.id === this.config.scaleId) ?? TIML_SCALES[0];
    const semi = scale.semitones[Math.abs(idx) % scale.semitones.length];
    // Root C3 = 130.81 Hz (warm octave 3–5 like thisismyai.com loops!)
    return 196.0 * Math.pow(2, semi / 12);
  }

  public step(rawDt: number, timeScale = 1.0) {
    const dt = Math.min(rawDt, 0.033) * timeScale;
    if (dt <= 0) return;

    if (this.config.autoOrbit) {
      this.orbitYaw += this.config.autoOrbitSpeed * dt;
    }

    // Update subtle landing ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].life += dt;
      if (this.ripples[i].life >= this.ripples[i].maxLife) {
        this.ripples.splice(i, 1);
      }
    }

    if (this.config.subMode === 'engine-lite') {
      // Exact 4-beat seamless flight period locked to BPM!
      const period = (60 / Math.max(40, this.config.bpm)) * 3.0;
      this.loopTime += dt;
      const basePhase = (this.loopTime / period) % 1;
      const H = 0.72 * this.config.bounceHeight;

      let landedThisStep = 0;
      let chosenNoteRing = -1;

      for (let i = 0; i < this.marbles.length; i++) {
        const m = this.marbles[i];
        const u = ((basePhase - m.phaseOffset) % 1 + 1) % 1;
        // Detect wrap through u = 0 (real floor landing under 9.81 m/s² gravity!)
        if (m.prevU > 0.78 && u < 0.25) {
          m.flash = 1.0;
          landedThisStep++;
          chosenNoteRing = m.ringIndex;
          if (this.ripples.length < 36 && i % 11 === 0) {
            this.ripples.push({ x: m.x, y: m.y, life: 0, maxLife: 0.42, color: m.color });
          }
        } else {
          m.flash = Math.max(0, m.flash - dt * 4.5);
        }
        m.prevU = u;
        // True constant-gravity parabola: z(u) = 4 H u (1 - u)
        m.z = 4 * H * u * (1 - u);
        m.vz = (4 * H * (1 - 2 * u)) / period;
      }

      if (landedThisStep > 0 && chosenNoteRing >= 0 && this.config.soundEnabled) {
        const vel = clamp(0.32 + Math.log1p(landedThisStep) * 0.14, 0.3, 0.92);
        this.sound.playMarbleNote(this.noteFreqForIndex(chosenNoteRing), this.config.instrumentId, vel);
      }

      this.landingsWindow += landedThisStep;
      this.landingTimer += dt;
      if (this.landingTimer >= 0.25) {
        this.landingsPerSec = Math.round(this.landingsWindow / this.landingTimer);
        this.landingsWindow = 0;
        this.landingTimer = 0;
      }
    } else {
      // PIXEL ME: 10 real-gravity splitting bounces (0.95s each -> 10.2s) + 4.8s gleaming portrait hold!
      const bounceDur = 0.88;
      const totalBounceTime = 10.6 * bounceDur; // gen 0 initial drop + 10 splits
      const holdTime = 4.6;
      const cycleTotal = totalBounceTime + holdTime;

      this.pixelTime += dt * this.config.pixelSpeed;
      if (this.pixelTime >= cycleTotal) {
        if (this.config.pixelLoop) {
          this.pixelTime -= cycleTotal;
          this.lastPixelChimeGen = -1;
        } else {
          this.pixelTime = cycleTotal - 0.001;
        }
      }

      const rawStep = this.pixelTime / bounceDur;
      const gen = Math.min(10, Math.floor(rawStep));
      this.pixelGen = gen;

      // Play ascending crystalline chord arpeggio at EVERY doubling bounce (1 -> 2 -> 4 -> ... -> 1,024!)
      if (gen > this.lastPixelChimeGen && this.pixelTime < totalBounceTime) {
        this.lastPixelChimeGen = gen;
        if (this.config.soundEnabled) {
          const chordCount = gen === 10 ? 4 : Math.min(3, 1 + Math.floor(gen / 4));
          for (let c = 0; c < chordCount; c++) {
            const noteIdx = (gen + c * 2) % 11;
            const freq = this.noteFreqForIndex(noteIdx);
            window.setTimeout(() => {
              this.sound.playMarbleNote(freq, this.config.instrumentId, 0.55 + gen * 0.035, true);
            }, c * 28);
          }
        }
        // Subtle floor ripple wave when doubling triggers
        const level = this.pixelLevels[gen];
        if (level) {
          const stride = Math.max(1, Math.floor(level.length / 10));
          for (let i = 0; i < level.length && this.ripples.length < 40; i += stride) {
            const node = level[i];
            if (node.active) {
              this.ripples.push({ x: node.px, y: node.py, life: 0, maxLife: 0.5, color: node.color });
            }
          }
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const cfg = this.config;
    const { stageTint } = this.getPaletteStops();

    ctx.save();

    // 1. Deep Cycles-style studio backdrop (near-black with subtle warm/cool horizon gradient)
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 12, w * 0.5, h * 0.55, Math.max(w, h) * 0.78);
    bg.addColorStop(0, cfg.subMode === 'pixel-me' ? '#121827' : stageTint);
    bg.addColorStop(0.55, '#07090f');
    bg.addColorStop(1, '#020305');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 3D perspective camera parameters
    const yaw = cfg.cameraYaw + this.orbitYaw;
    const tilt = clamp(cfg.cameraTilt, 0.24, 1.32);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);

    const camDist = 3.55;
    const minDim = Math.min(w, h);
    const fov = minDim * (cfg.subMode === 'pixel-me' ? 1.18 : 1.32);
    const originX = w * 0.5;
    const originY = h * (cfg.subMode === 'pixel-me' ? 0.56 : 0.6);

    const project = (wx: number, wy: number, wz: number) => {
      // Rotate around vertical Z axis by yaw
      const rx = wx * cosY - wy * sinY;
      const ry = wx * sinY + wy * cosY;
      // Pitch by tilt (tilt=0 horizontal view, tilt=pi/2 top-down)
      const cy = ry * sinT + wz * cosT;
      const cz = camDist + ry * cosT - wz * sinT;
      const inv = fov / Math.max(0.6, cz);
      return { sx: originX + rx * inv, sy: originY - cy * inv, depth: cz, inv };
    };

    // 2. Render polished obsidian round stage (or glass square board for Pixel Me)
    this.drawStage(ctx, project, cfg);

    // 3. Render floor landing ripple rings
    for (const rip of this.ripples) {
      const t = rip.life / rip.maxLife;
      const p = project(rip.x, rip.y, 0);
      const rr = (0.02 + t * 0.14) * p.inv;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.42;
      ctx.strokeStyle = rip.color;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rr, rr * Math.max(0.22, sinT), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (cfg.subMode === 'engine-lite') {
      this.renderEngineLiteMarbles(ctx, project, cfg);
    } else {
      this.renderPixelMeMarbles(ctx, project, cfg, w, h);
    }

    // 4. Optional clean title caption
    if (cfg.videoTitle.trim().length > 0) {
      const fs = clamp(Math.round(w * 0.042), 18, 32);
      ctx.font = `700 ${fs}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.strokeStyle = 'rgba(2,4,8,0.85)';
      ctx.lineWidth = 5;
      ctx.strokeText(cfg.videoTitle.trim(), w * 0.5, Math.max(20, h * 0.05), w * 0.85);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(cfg.videoTitle.trim(), w * 0.5, Math.max(20, h * 0.05), w * 0.85);
    }

    ctx.restore();
  }

  private drawStage(
    ctx: CanvasRenderingContext2D,
    project: (x: number, y: number, z: number) => { sx: number; sy: number; depth: number; inv: number },
    cfg: TimlConfig
  ) {
    ctx.save();
    if (cfg.subMode === 'pixel-me') {
      const s = 0.94;
      const c0 = project(-s, -s, 0);
      const c1 = project(s, -s, 0);
      const c2 = project(s, s, 0);
      const c3 = project(-s, s, 0);
      const g = ctx.createLinearGradient(c0.sx, c0.sy, c2.sx, c2.sy);
      g.addColorStop(0, cfg.mirrorStage ? '#141c2c' : '#0b0f18');
      g.addColorStop(0.5, '#090c14');
      g.addColorStop(1, '#04060a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(c0.sx, c0.sy);
      ctx.lineTo(c1.sx, c1.sy);
      ctx.lineTo(c2.sx, c2.sy);
      ctx.lineTo(c3.sx, c3.sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle 32x32 machined bezel grid lines (every 4 cells)
      if (cfg.showStageRings) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let i = 0; i <= 8; i++) {
          const u = -0.825 + (i / 8) * 1.65;
          const a = project(u, -0.825, 0);
          const b = project(u, 0.825, 0);
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          const d = project(-0.825, u, 0);
          const e = project(0.825, u, 0);
          ctx.moveTo(d.sx, d.sy);
          ctx.lineTo(e.sx, e.sy);
        }
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Polished circular obsidian / mirror dais for Engine Lite
    const steps = 72;
    const rad = 1.07;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const p = project(Math.cos(a) * rad, Math.sin(a) * rad, 0);
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.closePath();
    const center = project(0, 0, 0);
    const edge = project(rad, 0, 0);
    const sr = Math.max(40, Math.abs(edge.sx - center.sx) * 1.15);
    const sg = ctx.createRadialGradient(center.sx, center.sy - sr * 0.15, sr * 0.05, center.sx, center.sy, sr);
    if (cfg.mirrorStage) {
      sg.addColorStop(0, '#182232');
      sg.addColorStop(0.55, '#0c1119');
      sg.addColorStop(1, '#04060a');
    } else {
      sg.addColorStop(0, '#0e1117');
      sg.addColorStop(1, '#030406');
    }
    ctx.fillStyle = sg;
    ctx.fill();

    // Chamfered metallic dais rim
    ctx.strokeStyle = cfg.mirrorStage ? 'rgba(186, 230, 253, 0.28)' : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Tuned musical scale rings engraved softly on the stage
    if (cfg.showStageRings) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.065)';
      ctx.lineWidth = 0.9;
      for (const frac of [0.22, 0.44, 0.66, 0.88]) {
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const p = project(Math.cos(a) * frac, Math.sin(a) * frac, 0);
          if (i === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderEngineLiteMarbles(
    ctx: CanvasRenderingContext2D,
    project: (x: number, y: number, z: number) => { sx: number; sy: number; depth: number; inv: number },
    cfg: TimlConfig
  ) {
    const marbles = this.marbles;
    const n = marbles.length;
    const baseRadiusWorld = clamp(0.036 * Math.sqrt(900 / Math.max(250, n)), 0.014, 0.038) * cfg.marbleSize;

    // 1. Project every marble & its mirror floor reflection
    for (let i = 0; i < n; i++) {
      const m = marbles[i];
      const p = project(m.x, m.y, m.z);
      m.sx = p.sx;
      m.sy = p.sy;
      m.depth = p.depth;
      m.radPx = Math.max(1.5, baseRadiusWorld * p.inv);
      if (cfg.mirrorStage) {
        const pr = project(m.x, m.y, -m.z);
        m.rsy = pr.sy;
      }
    }

    // 2. Back-to-front painter's sort for crisp real 3D occlusion!
    marbles.sort((a, b) => b.depth - a.depth);

    // 3. Draw polished obsidian mirror reflections underneath the stage plane
    if (cfg.mirrorStage) {
      ctx.save();
      for (let i = 0; i < n; i++) {
        const m = marbles[i];
        const fade = clamp(0.28 * (1 - m.z * 0.72), 0.02, 0.28);
        if (fade <= 0.025) continue;
        ctx.globalAlpha = fade;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.sx, m.rsy, m.radPx * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Draw subtle ground contact occlusion dots when marbles touch down
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    for (let i = 0; i < n; i++) {
      const m = marbles[i];
      if (m.z > 0.22) continue;
      const p0 = project(m.x, m.y, 0);
      const s = m.radPx * (1.15 - m.z * 2.5);
      if (s <= 0.8) continue;
      ctx.beginPath();
      ctx.ellipse(p0.sx, p0.sy, s, s * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Render Cycles-lit spheres with velocity-based vertical motion blur & landing specular glow!
    const drawSpec = n <= 1650;
    for (let i = 0; i < n; i++) {
      const m = marbles[i];
      const r = m.radPx;

      // Subtle vertical motion blur streak scaled by real instantaneous vz!
      if (cfg.motionBlur && Math.abs(m.vz) > 0.45) {
        const streak = clamp(m.vz * r * 0.55, -r * 2.6, r * 2.6);
        ctx.strokeStyle = m.color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = r * 1.45;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.sx, m.sy);
        ctx.lineTo(m.sx, m.sy + streak);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Soft bloom halo near apex or floor-impact flash
      if (cfg.bloomGlow && (m.flash > 0.15 || m.z > 0.48) && r > 2.2) {
        ctx.fillStyle = m.color;
        ctx.globalAlpha = m.flash > 0.15 ? m.flash * 0.34 : clamp((m.z - 0.48) * 0.22, 0, 0.16);
        ctx.beginPath();
        ctx.arc(m.sx, m.sy, r * (1.65 + m.flash * 0.85), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Core shaded marble sphere
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.sx, m.sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Overhead crisp softbox specular highlight + lower dark hemisphere crescent
      if (drawSpec && r >= 2.2) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.arc(m.sx, m.sy, r, 0.2, Math.PI - 0.2);
        ctx.fill();

        ctx.fillStyle = m.flash > 0.25 ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.arc(m.sx - r * 0.3, m.sy - r * 0.32, Math.max(0.7, r * 0.31), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderPixelMeMarbles(
    ctx: CanvasRenderingContext2D,
    project: (x: number, y: number, z: number) => { sx: number; sy: number; depth: number; inv: number },
    cfg: TimlConfig,
    w: number,
    h: number
  ) {
    if (!this.pixelLevels.length) this.rebuildPixelTree();
    if (!this.pixelLevels.length) return;

    const bounceDur = 0.88;
    const rawStep = this.pixelTime / bounceDur;
    const settled = rawStep >= 10.6;
    const gen = Math.min(10, Math.floor(rawStep));
    const localU = settled ? 1 : clamp(rawStep - gen, 0, 1);
    const nodes = this.pixelLevels[gen];
    const settleTime = Math.max(0, (rawStep - 10.6) * bounceDur);

    // Sphere size shrinks gracefully as 1 marble splits into 1,024! (volume-feel progression)
    const rWorld = clamp(0.115 * Math.pow(0.84, gen), 0.023, 0.12) * cfg.marbleSize;
    const peakH = clamp(0.95 * Math.pow(0.86, gen), 0.18, 1.05) * cfg.bounceHeight;

    const drawList: { sx: number; sy: number; rsy: number; depth: number; r: number; z: number; color: string; active: boolean; glow: number }[] =
      new Array(nodes.length);

    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      let wx: number;
      let wy: number;
      let wz: number;
      let glow = 0;

      if (settled) {
        wx = nd.x;
        wy = nd.y;
        // Subtle celebratory shimmer ripple sweeping across the completed 1,024-marble portrait!
        const wave = Math.sin(settleTime * 4.2 - (nd.x + nd.y) * 2.8);
        wz = nd.active ? Math.max(0, wave) * 0.032 : 0;
        glow = nd.active ? Math.max(0, wave) * 0.45 : 0;
      } else if (gen === 0) {
        // Initial single marble dropping straight from sky onto center of board!
        wx = 0;
        wy = 0;
        const dropU = clamp(localU, 0, 1);
        wz = (1 - dropU * dropU) * 1.25 * cfg.bounceHeight;
        glow = dropU > 0.9 ? (dropU - 0.9) * 10 : 0;
      } else {
        // True constant-gravity parabolic split flight from parent (px,py) to daughter (x,y)!
        const t = clamp((localU - nd.jitter * 0.45) / (1 - nd.jitter * 0.45), 0, 1);
        wx = nd.px + (nd.x - nd.px) * t;
        wy = nd.py + (nd.y - nd.py) * t;
        wz = 4 * peakH * t * (1 - t);
        if (t > 0.92) glow = (t - 0.92) * 8;
      }

      const p = project(wx, wy, wz);
      const pr = cfg.mirrorStage ? project(wx, wy, -wz) : p;
      drawList[i] = {
        sx: p.sx,
        sy: p.sy,
        rsy: pr.sy,
        depth: p.depth,
        r: Math.max(1.8, rWorld * p.inv),
        z: wz,
        color: nd.color,
        active: nd.active,
        glow,
      };
    }

    drawList.sort((a, b) => b.depth - a.depth);

    if (cfg.mirrorStage) {
      ctx.save();
      for (let i = 0; i < drawList.length; i++) {
        const d = drawList[i];
        if (!d.active && gen >= 7) continue;
        const a = clamp(0.24 * (1 - d.z * 0.75), 0.02, 0.24);
        ctx.globalAlpha = a;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.sx, d.rsy, d.r * 0.88, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = 0; i < drawList.length; i++) {
      const d = drawList[i];
      if (cfg.bloomGlow && d.active && d.glow > 0.08) {
        ctx.fillStyle = d.color;
        ctx.globalAlpha = d.glow * 0.35;
        ctx.beginPath();
        ctx.arc(d.sx, d.sy, d.r * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.globalAlpha = d.active ? 1 : gen >= 7 ? 0.42 : 0.75;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.sx, d.sy, d.r, 0, Math.PI * 2);
      ctx.fill();

      if (d.r >= 2.2) {
        ctx.fillStyle = d.active ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.arc(d.sx - d.r * 0.28, d.sy - d.r * 0.3, Math.max(0.7, d.r * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Minimal crisp centered doubling counter on stage top (1 -> 2 -> 4 -> ... -> 1,024!)
    const activeCount = 1 << gen;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const topY = Math.max(18, h * 0.045);
    ctx.font = `700 ${clamp(Math.round(w * 0.044), 18, 30)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = settled ? '#38bdf8' : '#f8fafc';
    ctx.fillText(
      settled ? '1.024 BİLYE (32×32)' : `${activeCount.toLocaleString('tr-TR')} BİLYE`,
      w * 0.5,
      topY
    );
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.fillText(
      settled ? 'TAMAMLANDI • GERÇEK PARABOLİK BÖLÜNME' : `SEKME ${gen} / 10  •  HER SEKİŞTE ×2`,
      w * 0.5,
      topY + clamp(Math.round(w * 0.044), 18, 30) + 4
    );
    ctx.restore();
  }

  public getTelemetry(fps: number): TimlTelemetry {
    if (this.config.subMode === 'engine-lite') {
      const period = (60 / Math.max(40, this.config.bpm)) * 3.0;
      return {
        activeMarbles: this.marbles.length,
        generation: 0,
        maxGenerations: 0,
        landingsPerSec: this.landingsPerSec,
        loopProgress: (this.loopTime / period) % 1,
        elapsedTime: this.loopTime,
        bpm: this.config.bpm,
        fps: Math.round(fps),
        phaseLabel: '9.81 m/s² LOOP',
      };
    }
    const bounceDur = 0.88;
    const total = 10.6 * bounceDur + 4.6;
    const settled = this.pixelTime >= 10.6 * bounceDur;
    return {
      activeMarbles: 1 << this.pixelGen,
      generation: this.pixelGen,
      maxGenerations: 10,
      landingsPerSec: settled ? 0 : 1 << this.pixelGen,
      loopProgress: clamp(this.pixelTime / total, 0, 1),
      elapsedTime: this.pixelTime,
      bpm: Math.round(this.config.pixelSpeed * 100),
      fps: Math.round(fps),
      phaseLabel: settled ? '32×32 TAMAM' : `SEKME ${this.pixelGen}/10`,
    };
  }
}
