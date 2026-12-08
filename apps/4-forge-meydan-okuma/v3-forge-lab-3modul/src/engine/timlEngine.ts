import { soundEngine } from './soundEngine';
import { LiveTelemetry, PALETTES, PaletteId, PixelPresetId, TimlConfig, TimlPatternId } from '../types/simulation';

interface DiscMarble {
  x: number; // -1..1
  y: number; // -1..1
  r: number; // 0..1 radial dist
  theta: number;
  basePhase: number;
  prevCycle: number;
  color: string;
  // 3D burst velocity if overflow burst triggered
  bx: number;
  by: number;
  bz: number;
  bvx: number;
  bvy: number;
  bvz: number;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  color: string;
}

interface PixelCell {
  gx: number; // 0..31
  gy: number; // 0..31
  x: number; // -1..1
  y: number; // -1..1
  color: string;
  lit: boolean;
}

interface BinarySplitNode {
  x: number;
  y: number;
  color: string;
  lit: boolean;
  level: number; // 0..10
  parentX: number;
  parentY: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const n = parseInt(c, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(palette: string[], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (palette.length - 1);
  const i0 = Math.floor(scaled);
  const i1 = Math.min(palette.length - 1, i0 + 1);
  const f = scaled - i0;
  const [r0, g0, b0] = hexToRgb(palette[i0]);
  const [r1, g1, b1] = hexToRgb(palette[i1]);
  return `rgb(${Math.round(r0 + (r1 - r0) * f)},${Math.round(g0 + (g1 - g0) * f)},${Math.round(b0 + (b1 - b0) * f)})`;
}

function drawPresetTo32x32(
  preset: PixelPresetId,
  initials: string,
  paletteId: PaletteId,
  customImg: HTMLImageElement | null
): PixelCell[] {
  const cvs = document.createElement('canvas');
  cvs.width = 32;
  cvs.height = 32;
  const ctx = cvs.getContext('2d')!;
  const pal = PALETTES[paletteId].colors;

  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, 32, 32);

  if (preset === 'upload' && customImg && customImg.complete && customImg.naturalWidth > 0) {
    const aspect = customImg.naturalWidth / customImg.naturalHeight;
    let sw = customImg.naturalWidth;
    let sh = customImg.naturalHeight;
    let sx = 0, sy = 0;
    if (aspect > 1) {
      sw = sh;
      sx = (customImg.naturalWidth - sw) * 0.5;
    } else {
      sh = sw;
      sy = (customImg.naturalHeight - sh) * 0.5;
    }
    ctx.drawImage(customImg, sx, sy, sw, sh, 0, 0, 32, 32);
    const data = ctx.getImageData(0, 0, 32, 32).data;
    const out: PixelCell[] = [];
    for (let gy = 0; gy < 32; gy++) {
      for (let gx = 0; gx < 32; gx++) {
        const idx = (gy * 32 + gx) * 4;
        const r = data[idx], g = data[idx + 1], b = data[idx + 2];
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        out.push({
          gx,
          gy,
          x: ((gx + 0.5) / 32) * 2 - 1,
          y: ((gy + 0.5) / 32) * 2 - 1,
          color: `rgb(${r},${g},${b})`,
          lit: lum > 0.16,
        });
      }
    }
    return out;
  }

  // Draw crisp vector shape onto 32x32 grid
  const grad = ctx.createLinearGradient(0, 0, 32, 32);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.5, pal[2] || pal[1]);
  grad.addColorStop(1, pal[4] || pal[pal.length - 1]);
  ctx.fillStyle = grad;

  if (preset === 'heart') {
    ctx.beginPath();
    ctx.moveTo(16, 27);
    ctx.bezierCurveTo(16, 27, 4, 19.5, 4, 11.5);
    ctx.bezierCurveTo(4, 6.8, 7.8, 4, 11.6, 4);
    ctx.bezierCurveTo(14.1, 4, 15.6, 5.6, 16, 7.2);
    ctx.bezierCurveTo(16.4, 5.6, 17.9, 4, 20.4, 4);
    ctx.bezierCurveTo(24.2, 4, 28, 6.8, 28, 11.5);
    ctx.bezierCurveTo(28, 19.5, 16, 27, 16, 27);
    ctx.fill();
  } else if (preset === 'cat') {
    // Ears
    ctx.beginPath();
    ctx.moveTo(6, 15);
    ctx.lineTo(7, 4);
    ctx.lineTo(14, 10);
    ctx.lineTo(18, 10);
    ctx.lineTo(25, 4);
    ctx.lineTo(26, 15);
    ctx.arc(16, 18, 10.5, -0.25, Math.PI + 0.25);
    ctx.closePath();
    ctx.fill();
    // Glowing eyes
    ctx.fillStyle = '#0c0f15';
    ctx.fillRect(10, 15, 3, 4);
    ctx.fillRect(19, 15, 3, 4);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(11, 16, 1, 2);
    ctx.fillRect(20, 16, 1, 2);
    // Cute nose
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(15, 20, 2, 2);
  } else if (preset === 'rocket') {
    // Flame
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(12, 24);
    ctx.lineTo(16, 31);
    ctx.lineTo(20, 24);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(15, 24, 2, 4);
    // Fins
    ctx.fillStyle = pal[0];
    ctx.beginPath();
    ctx.moveTo(10, 18);
    ctx.lineTo(4, 26);
    ctx.lineTo(11, 24);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(22, 18);
    ctx.lineTo(28, 26);
    ctx.lineTo(21, 24);
    ctx.fill();
    // Body
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(16, 2);
    ctx.quadraticCurveTo(23, 9, 22, 23);
    ctx.lineTo(10, 23);
    ctx.quadraticCurveTo(9, 9, 16, 2);
    ctx.fill();
    // Nosecone
    ctx.fillStyle = pal[0];
    ctx.beginPath();
    ctx.moveTo(16, 2);
    ctx.lineTo(20, 9);
    ctx.lineTo(12, 9);
    ctx.fill();
    // Window
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(16, 14, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (preset === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rad = i % 2 === 0 ? 13.5 : 5.8;
      const px = 16 + Math.cos(a) * rad;
      const py = 16.5 + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (preset === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(19, 2);
    ctx.lineTo(6, 17);
    ctx.lineTo(15, 17);
    ctx.lineTo(12, 30);
    ctx.lineTo(26, 14);
    ctx.lineTo(17, 14);
    ctx.closePath();
    ctx.fill();
  } else if (preset === 'tree') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(14, 24, 4, 6);
    ctx.fillStyle = '#16a34a';
    const tiers = [
      [16, 4, 7],
      [16, 10, 10],
      [16, 16, 13],
    ];
    for (const [cx, ty, hw] of tiers) {
      ctx.beginPath();
      ctx.moveTo(cx, ty);
      ctx.lineTo(cx + hw, ty + 9);
      ctx.lineTo(cx - hw, ty + 9);
      ctx.closePath();
      ctx.fill();
    }
    // Star + ornaments
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(15, 2, 2, 3);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(13, 13, 2, 2);
    ctx.fillRect(18, 19, 2, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(18, 12, 2, 2);
    ctx.fillRect(11, 21, 2, 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(15, 17, 2, 2);
  } else {
    // Initials (e.g. AK)
    const text = (initials || 'AK').toUpperCase().slice(0, 3);
    ctx.font = `900 ${text.length <= 1 ? 24 : text.length === 2 ? 17 : 12}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 16, 17);
  }

  const data = ctx.getImageData(0, 0, 32, 32).data;
  const cells: PixelCell[] = [];
  for (let gy = 0; gy < 32; gy++) {
    for (let gx = 0; gx < 32; gx++) {
      const idx = (gy * 32 + gx) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];
      const isBg = r < 24 && g < 28 && b < 36;
      cells.push({
        gx,
        gy,
        x: ((gx + 0.5) / 32) * 2 - 1,
        y: ((gy + 0.5) / 32) * 2 - 1,
        color: isBg ? '#1e2430' : `rgb(${r},${g},${b})`,
        lit: !isBg,
      });
    }
  }
  return cells;
}

/** Builds exact 10-level binary split tree: 1 -> 2 -> 4 -> 8 -> ... -> 1024 marbles! */
function buildPixelSplitLevels(cells: PixelCell[]): BinarySplitNode[][] {
  const levels: BinarySplitNode[][] = Array.from({ length: 11 }, () => []);

  const recurse = (subset: PixelCell[], level: number, parentX: number, parentY: number) => {
    let sx = 0, sy = 0, litCount = 0;
    let firstLitColor = subset[0]?.color || '#f59e0b';
    for (const c of subset) {
      sx += c.x;
      sy += c.y;
      if (c.lit) {
        if (litCount === 0) firstLitColor = c.color;
        litCount++;
      }
    }
    const cx = sx / Math.max(1, subset.length);
    const cy = sy / Math.max(1, subset.length);
    const isLit = level === 10 ? subset[0]?.lit : litCount > subset.length * 0.15;

    levels[level].push({
      x: cx,
      y: cy,
      color: level === 10 ? subset[0].color : isLit ? firstLitColor : '#334155',
      lit: isLit,
      level,
      parentX,
      parentY,
    });

    if (level >= 10 || subset.length <= 1) return;

    // Alternate vertical & horizontal binary partitioning so 32x32 splits cleanly into exact halves!
    const sorted = [...subset].sort((a, b) => (level % 2 === 0 ? a.gx - b.gx || a.gy - b.gy : a.gy - b.gy || a.gx - b.gx));
    const mid = Math.floor(sorted.length / 2);
    recurse(sorted.slice(0, mid), level + 1, cx, cy);
    recurse(sorted.slice(mid), level + 1, cx, cy);
  };

  recurse(cells, 0, 0, 0);
  return levels;
}

export class TimlMarbleEngine {
  private marbles: DiscMarble[] = [];
  private ripples: Ripple[] = [];
  private pixelLevels: BinarySplitNode[][] = [];
  private elapsed = 0;
  private orbitAngle = 0.55;
  private landingsThisFrame = 0;
  private totalLandings = 0;

  // Optional overload burst in Engine Lite!
  public isBurst = false;
  public burstTime: number | null = null;
  public ringStress = 0;
  private burstShards: { ang: number; dist: number; vDist: number; z: number; vz: number; tilt: number; vTilt: number }[] = [];

  // Pixel Me state
  private pixelBounce = 0;
  private prevPixelBounce = -1;
  private pixelTimer = 0;

  private lastKey = '';
  private lastPixelKey = '';

  constructor(cfg: TimlConfig) {
    this.syncDisc(cfg);
    this.syncPixel(cfg, null);
  }

  public reset(cfg: TimlConfig, customImg: HTMLImageElement | null = null): void {
    this.elapsed = 0;
    this.totalLandings = 0;
    this.ripples = [];
    this.isBurst = false;
    this.burstTime = null;
    this.ringStress = 0;
    this.burstShards = [];
    this.pixelBounce = 0;
    this.prevPixelBounce = -1;
    this.pixelTimer = 0;
    this.lastKey = '';
    this.lastPixelKey = '';
    this.syncDisc(cfg);
    this.syncPixel(cfg, customImg);
  }

  public triggerBurst(): void {
    if (this.isBurst) return;
    this.isBurst = true;
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.burstTime = this.elapsed;
    this.ringStress = 1;
    soundEngine.playPlatformBurst();

    for (const m of this.marbles) {
      const len = Math.hypot(m.x, m.y) || 0.01;
      const sp = 0.9 + Math.random() * 1.9;
      m.bx = m.x;
      m.by = m.y;
      m.bz = 0.08 + Math.random() * 0.45;
      m.bvx = (m.x / len) * sp + (Math.random() - 0.5) * 0.4;
      m.bvy = (m.y / len) * sp + (Math.random() - 0.5) * 0.4;
      m.bvz = 1.6 + Math.random() * 2.8;
    }

    this.burstShards = [];
    const segs = 28;
    for (let i = 0; i < segs; i++) {
      this.burstShards.push({
        ang: (i / segs) * Math.PI * 2,
        dist: 1.04,
        vDist: 1.1 + Math.random() * 1.4,
        z: 0.02,
        vz: 0.7 + Math.random() * 1.5,
        tilt: 0,
        vTilt: (Math.random() - 0.5) * 6,
      });
    }
  }

  private computePhase(pattern: TimlPatternId, x: number, y: number, r: number, theta: number, petals: number): number {
    switch (pattern) {
      case 'tide-cone':
        return r * 1.18;
      case 'ember-bloom':
        return r * 0.92 + Math.sin(theta * petals) * 0.24 * Math.pow(r, 0.55);
      case 'spiral-galaxy':
        return ((theta * petals) / (Math.PI * 2)) + r * 1.48;
      case 'pulse-dome':
        return (1 - r * r) * 0.9;
      case 'helix-ring':
        return ((theta * 2) / (Math.PI * 2)) + Math.cos(r * Math.PI * 2) * 0.28;
      case 'ripple-disc':
        return r * 2.35;
      case 'cross-wave':
        return (Math.sin(x * 3.6) + Math.cos(y * 3.6)) * 0.28;
      case 'vortex-crown':
        return Math.pow(r, 0.65) * 0.78 + Math.cos(theta * petals + r * 4.8) * 0.24;
    }
  }

  public syncDisc(cfg: TimlConfig): void {
    const key = `${cfg.marbleCount}_${cfg.pattern}_${cfg.petals}_${cfg.palette}`;
    if (key === this.lastKey && this.marbles.length > 0) return;
    this.lastKey = key;

    const count = Math.max(200, Math.min(1600, cfg.marbleCount));
    const pal = PALETTES[cfg.palette].colors;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const list: DiscMarble[] = [];

    for (let i = 0; i < count; i++) {
      const r = Math.sqrt((i + 0.5) / count) * 0.96;
      const theta = i * goldenAngle;
      const x = Math.cos(theta) * r;
      const y = Math.sin(theta) * r;
      const basePhase = this.computePhase(cfg.pattern, x, y, r, theta, cfg.petals);
      const colorT = cfg.pattern === 'ember-bloom'
        ? (r * 0.72 + (Math.sin(theta * cfg.petals) * 0.5 + 0.5) * 0.28)
        : r;
      list.push({
        x,
        y,
        r,
        theta,
        basePhase,
        prevCycle: -1,
        color: lerpColor(pal, colorT),
        bx: x,
        by: y,
        bz: 0,
        bvx: 0,
        bvy: 0,
        bvz: 0,
      });
    }
    this.marbles = list;
  }

  public syncPixel(cfg: TimlConfig, customImg: HTMLImageElement | null): void {
    const imgKey = customImg && customImg.complete ? `${customImg.naturalWidth}x${customImg.naturalHeight}_${cfg.pixelImageUrl?.slice(-12)}` : 'none';
    const key = `${cfg.pixelPreset}_${cfg.pixelInitials}_${cfg.pixelPalette}_${imgKey}`;
    if (key === this.lastPixelKey && this.pixelLevels.length === 11) return;
    this.lastPixelKey = key;

    const cells = drawPresetTo32x32(cfg.pixelPreset, cfg.pixelInitials, cfg.pixelPalette, customImg);
    this.pixelLevels = buildPixelSplitLevels(cells);
  }

  public step(rawDt: number, cfg: TimlConfig, customImg: HTMLImageElement | null): void {
    const dt = Math.min(0.03, Math.max(0.001, rawDt));
    this.elapsed += dt;

    if (cfg.autoOrbit) {
      this.orbitAngle += dt * cfg.orbitSpeed;
    }

    if (cfg.mode === 'engine-lite') {
      this.syncDisc(cfg);
      this.landingsThisFrame = 0;

      if (!this.isBurst) {
        // Real flight period T driven by BPM tempo (2 beats per full parabola loop!)
        const period = Math.max(0.55, 120 / Math.max(40, cfg.bpm));
        let noteRingSum = 0;
        let noteCount = 0;

        for (let i = 0; i < this.marbles.length; i++) {
          const m = this.marbles[i];
          const phaseTime = this.elapsed / period - m.basePhase;
          const cycle = Math.floor(phaseTime);
          if (m.prevCycle !== -1 && cycle > m.prevCycle) {
            this.landingsThisFrame++;
            this.totalLandings++;
            noteRingSum += m.r;
            noteCount++;
            if (cfg.showRipples && this.ripples.length < 48 && Math.random() < 0.08) {
              this.ripples.push({ x: m.x, y: m.y, age: 0, maxAge: 0.48, color: m.color });
            }
          }
          m.prevCycle = cycle;
        }

        if (noteCount > 0) {
          const avgRing = noteRingSum / noteCount;
          soundEngine.playTimlNote(cfg.scale, avgRing, Math.min(1, noteCount / 18));
        }

        if (cfg.loopOverflowBurst) {
          this.ringStress = Math.min(1, this.elapsed / 14.0);
          if (this.ringStress >= 1) {
            this.triggerBurst();
          }
        } else {
          this.ringStress = Math.min(0.45, (this.landingsThisFrame / 45) * 0.45);
        }
      } else {
        // Update 3D burst physics under true gravity!
        const gNorm = cfg.gravity * 0.42;
        for (const m of this.marbles) {
          m.bvz -= gNorm * dt;
          m.bx += m.bvx * dt;
          m.by += m.bvy * dt;
          m.bz += m.bvz * dt;
          if (m.bz < -1.2) {
            m.bz = -1.2;
            m.bvz *= -0.4;
          }
        }
        for (const sh of this.burstShards) {
          sh.vz -= gNorm * dt;
          sh.dist += sh.vDist * dt;
          sh.z += sh.vz * dt;
          sh.tilt += sh.vTilt * dt;
        }
      }

      // Update ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        this.ripples[i].age += dt;
        if (this.ripples[i].age >= this.ripples[i].maxAge) {
          this.ripples.splice(i, 1);
        }
      }
    } else {
      // Pixel Me (1 -> 1024 binary split bounces!)
      this.syncPixel(cfg, customImg);
      const bounceDur = 60 / Math.max(45, cfg.pixelBounceBpm);
      const totalRun = bounceDur * 10 + 3.4; // 10 bounces + 3.4s showcase hold!
      this.pixelTimer += dt;
      if (this.pixelTimer >= totalRun) {
        this.pixelTimer = 0;
        this.prevPixelBounce = -1;
      }
      const bIdx = Math.min(10, Math.floor(this.pixelTimer / bounceDur));
      this.pixelBounce = bIdx;
      if (bIdx !== this.prevPixelBounce && bIdx > 0) {
        this.prevPixelBounce = bIdx;
        soundEngine.playPixelSplitChord(bIdx);
      }
      this.ringStress = bIdx / 10;
    }
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number, cfg: TimlConfig): void {
    // Rich path-traced-like studio dark obsidian backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#181c26');
    bg.addColorStop(0.55, '#0b0e14');
    bg.addColorStop(1, '#040508');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (cfg.mode === 'engine-lite') {
      this.renderEngineLite(ctx, w, h, cfg);
    } else {
      this.renderPixelMe(ctx, w, h, cfg);
    }
  }

  private renderEngineLite(ctx: CanvasRenderingContext2D, w: number, h: number, cfg: TimlConfig): void {
    const cx = w * 0.5;
    const cy = h * 0.6;
    const stageR = Math.min(w * 0.42, h * 0.34);
    const tilt = Math.max(0.26, Math.min(0.92, cfg.cameraTilt)); // vertical ellipse ratio
    const cosO = Math.cos(this.orbitAngle);
    const sinO = Math.sin(this.orbitAngle);

    // Real gravity flight scaling: h_max = (g * T²) / 8 !
    const period = Math.max(0.55, 120 / Math.max(40, cfg.bpm));
    const maxPhysHeight = (cfg.gravity * period * period) / 8;
    const heightScale = Math.min(h * 0.44, stageR * 1.15) * (maxPhysHeight / Math.max(1.2, maxPhysHeight * 0.72 + 0.65));

    const project = (wx: number, wy: number, wz: number) => {
      const rx = wx * cosO - wy * sinO;
      const ry = wx * sinO + wy * cosO;
      const persp = 1 / (1 - ry * 0.24);
      return {
        sx: cx + rx * stageR * persp,
        sy: cy + ry * stageR * tilt * persp - wz * heightScale * persp,
        depth: ry,
        persp,
      };
    };

    // 1. Heavy industrial rotating machined obsidian turntable stage + bolted steel bezel ring
    ctx.save();
    // Base pedestal shadow
    const pedShadow = ctx.createRadialGradient(cx, cy + 28, stageR * 0.2, cx, cy + 28, stageR * 1.25);
    pedShadow.addColorStop(0, 'rgba(0,0,0,0.85)');
    pedShadow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pedShadow;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 28, stageR * 1.24, stageR * tilt * 1.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Extruded machined steel cylinder skirt
    const skirtH = 22;
    ctx.beginPath();
    ctx.ellipse(cx, cy + skirtH, stageR * 1.07, stageR * tilt * 1.07, 0, 0, Math.PI);
    ctx.lineTo(cx - stageR * 1.07, cy);
    ctx.ellipse(cx, cy, stageR * 1.07, stageR * tilt * 1.07, 0, Math.PI, 0, true);
    ctx.closePath();
    const sg = ctx.createLinearGradient(cx - stageR, cy, cx + stageR, cy);
    sg.addColorStop(0, '#1e242e');
    sg.addColorStop(0.28, '#64748b');
    sg.addColorStop(0.55, '#334155');
    sg.addColorStop(0.82, '#475569');
    sg.addColorStop(1, '#11151d');
    ctx.fillStyle = sg;
    ctx.fill();

    // Top turntable disc surface
    ctx.beginPath();
    ctx.ellipse(cx, cy, stageR * 1.01, stageR * tilt * 1.01, 0, 0, Math.PI * 2);
    const tg = ctx.createRadialGradient(cx - stageR * 0.2, cy - stageR * tilt * 0.3, 10, cx, cy, stageR * 1.08);
    tg.addColorStop(0, '#1d2330');
    tg.addColorStop(0.75, '#0f131b');
    tg.addColorStop(1, '#07090e');
    ctx.fillStyle = tg;
    ctx.fill();

    // Tuned musical scale concentric groove rings
    for (let k = 1; k <= 6; k++) {
      const f = k / 6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, stageR * f, stageR * tilt * f, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.048)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Outer containment ring (intact vs flying burst shards!)
    if (!this.isBurst) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, stageR * 1.045, stageR * tilt * 1.045, 0, 0, Math.PI * 2);
      const hot = cfg.loopOverflowBurst ? this.ringStress : 0;
      ctx.strokeStyle = hot > 0.65 ? '#f97316' : '#586475';
      ctx.lineWidth = 11;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(cx, cy, stageR * 1.01, stageR * tilt * 1.01, 0, 0, Math.PI * 2);
      ctx.strokeStyle = hot > 0.65 ? '#fef08a' : 'rgba(226,232,240,0.42)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      // Shattered flying bezel fragments!
      for (const sh of this.burstShards) {
        const p = project(Math.cos(sh.ang) * sh.dist, Math.sin(sh.ang) * sh.dist, sh.z);
        ctx.save();
        ctx.translate(p.sx, p.sy);
        ctx.rotate(sh.tilt);
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.3;
        ctx.fillRect(-10 * p.persp, -4 * p.persp, 20 * p.persp, 8 * p.persp);
        ctx.strokeRect(-10 * p.persp, -4 * p.persp, 20 * p.persp, 8 * p.persp);
        ctx.restore();
      }
    }
    ctx.restore();

    // 2. Landing ripple rings on stage floor
    if (cfg.showRipples && !this.isBurst) {
      ctx.save();
      for (const rp of this.ripples) {
        const u = rp.age / rp.maxAge;
        const p = project(rp.x, rp.y, 0);
        const rr = (4 + u * 20) * p.persp;
        ctx.globalAlpha = (1 - u) * 0.45;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, rr, rr * tilt, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Project & Z-sort all parabolic marbles (true z = 4 * u * (1 - u) parabola!)
    const n = this.marbles.length;
    const baseRad = Math.max(2.3, Math.min(5.6, (stageR / Math.sqrt(n)) * 0.68));
    const drawList: { sx: number; sy: number; shY: number; depth: number; r: number; z: number; vz: number; color: string }[] = new Array(n);

    for (let i = 0; i < n; i++) {
      const m = this.marbles[i];
      if (!this.isBurst) {
        const raw = this.elapsed / period - m.basePhase;
        const u = raw - Math.floor(raw); // [0, 1) inside single ballistic parabola
        // Exact kinematic parabola under uniform gravity g:
        // z(u) = (v0 * u*T - 0.5*g*(u*T)²) / h_max = 4 * u * (1 - u)
        const z = 4 * u * (1 - u);
        const vz = 4 * (1 - 2 * u); // normalized vertical velocity for subtle motion blur
        const p = project(m.x, m.y, z);
        const pFloor = project(m.x, m.y, 0);
        drawList[i] = {
          sx: p.sx,
          sy: p.sy,
          shY: pFloor.sy,
          depth: p.depth,
          r: baseRad * p.persp,
          z,
          vz,
          color: m.color,
        };
      } else {
        const p = project(m.bx, m.by, m.bz);
        const pFloor = project(m.bx, m.by, 0);
        drawList[i] = {
          sx: p.sx,
          sy: p.sy,
          shY: pFloor.sy,
          depth: p.depth,
          r: baseRad * Math.max(0.4, p.persp),
          z: Math.max(0, m.bz),
          vz: m.bvz,
          color: m.color,
        };
      }
    }

    // Painter's depth sort (back to front)
    drawList.sort((a, b) => a.depth - b.depth);

    // Floor contact shadows pass (huge 3D depth boost!)
    if (cfg.showShadows && !this.isBurst) {
      ctx.save();
      for (let i = 0; i < n; i++) {
        const d = drawList[i];
        const a = Math.max(0.05, 0.36 * (1 - d.z * 0.72));
        const sr = d.r * (0.95 + d.z * 0.42);
        ctx.fillStyle = `rgba(0,0,0,${a})`;
        ctx.beginPath();
        ctx.ellipse(d.sx, d.shY, sr, sr * tilt, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Glossy Cycles-style marbles pass with specular glint & subtle vertical motion blur
    for (let i = 0; i < n; i++) {
      const d = drawList[i];
      const blur = Math.min(d.r * 1.1, Math.abs(d.vz) * 0.45);
      ctx.fillStyle = d.color;
      if (blur > 0.7) {
        ctx.beginPath();
        ctx.ellipse(d.sx, d.sy, d.r * 0.96, d.r + blur, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(d.sx, d.sy, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle shaded base crescent on landing/peak + sharp top-left studio highlight
      ctx.fillStyle = `rgba(255,255,255,${0.48 + d.z * 0.32})`;
      ctx.beginPath();
      ctx.arc(d.sx - d.r * 0.3, d.sy - d.r * 0.32, Math.max(0.85, d.r * 0.32), 0, Math.PI * 2);
      ctx.fill();
    }

    // Clean top title overlay (like ThisIsMyLabs!)
    if (cfg.showTitle) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${Math.max(15, Math.min(24, w * 0.045))}px "Chakra Petch", sans-serif`;
      ctx.fillText(cfg.titleText || 'This is my Labs · Gerçek Yerçekimi', w * 0.5, Math.max(38, h * 0.068));
      ctx.fillStyle = '#fb923c';
      ctx.font = `600 11.5px "JetBrains Mono", monospace`;
      ctx.fillText(
        `${n.toLocaleString('tr-TR')} BİLYE  ·  g = ${cfg.gravity.toFixed(2)} m/s²  ·  ${cfg.bpm} BPM`,
        w * 0.5,
        Math.max(58, h * 0.068 + 22)
      );
      ctx.restore();
    }
  }

  private renderPixelMe(ctx: CanvasRenderingContext2D, w: number, h: number, cfg: TimlConfig): void {
    const bounceDur = 60 / Math.max(45, cfg.pixelBounceBpm);
    const bIdx = Math.min(10, Math.floor(this.pixelTimer / bounceDur));
    const u = bIdx < 10 ? (this.pixelTimer - bIdx * bounceDur) / bounceDur : 1;

    const cx = w * 0.5;
    const cy = h * 0.56;
    const trayHalf = Math.min(w * 0.38, h * 0.3);
    // Smoothly pitch closer to top-down as the final 1,024-marble portrait reveals!
    const revealEase = bIdx >= 10 ? Math.min(1, (this.pixelTimer - bounceDur * 10) / 1.0) : 0;
    const tilt = 0.62 + revealEase * 0.32;
    const yaw = (1 - revealEase) * Math.sin(this.elapsed * 0.45) * 0.16;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const project = (wx: number, wy: number, wz: number) => {
      const rx = wx * cosY - wy * sinY;
      const ry = wx * sinY + wy * cosY;
      const persp = 1 / (1 - ry * 0.14 * (1 - revealEase * 0.7));
      return {
        sx: cx + rx * trayHalf * persp,
        sy: cy + ry * trayHalf * tilt * persp - wz * trayHalf * 0.88 * persp,
        persp,
        depth: ry,
      };
    };

    // Machined dark steel 32x32 recessed marble pegboard frame
    const corners = [
      project(-1.08, -1.08, 0),
      project(1.08, -1.08, 0),
      project(1.08, 1.08, 0),
      project(-1.08, 1.08, 0),
    ];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.82)';
    ctx.shadowBlur = 28;
    ctx.beginPath();
    ctx.moveTo(corners[0].sx, corners[0].sy);
    ctx.lineTo(corners[1].sx, corners[1].sy);
    ctx.lineTo(corners[2].sx, corners[2].sy);
    ctx.lineTo(corners[3].sx, corners[3].sy);
    ctx.closePath();
    ctx.fillStyle = '#12161f';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226,232,240,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Subtle 32x32 engraved grid lines inside tray
    ctx.strokeStyle = 'rgba(255,255,255,0.032)';
    ctx.lineWidth = 0.7;
    for (let i = 0; i <= 32; i += 4) {
      const t = (i / 32) * 2 - 1;
      const a = project(t, -1, 0);
      const b = project(t, 1, 0);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();

      const c = project(-1, t, 0);
      const d = project(1, t, 0);
      ctx.beginPath();
      ctx.moveTo(c.sx, c.sy);
      ctx.lineTo(d.sx, d.sy);
      ctx.stroke();
    }
    ctx.restore();

    // Active split level nodes (1 -> 2 -> 4 -> ... -> 1024!)
    const nodes = this.pixelLevels[bIdx] || [];
    const peakHeight = bIdx >= 10 ? 0 : Math.max(0.14, 0.92 - bIdx * 0.075);
    // Exact parabolic hop z(u) = 4 * peakHeight * u * (1 - u)
    const hopZ = bIdx >= 10 ? 0 : 4 * peakHeight * u * (1 - u);
    const cellPx = (trayHalf * 2) / 32;
    const baseR = bIdx >= 10 ? cellPx * 0.47 : Math.max(cellPx * 0.47, cellPx * (2.6 - bIdx * 0.21));

    // Subtle traveling sheen across completed 1,024-marble portrait!
    const sheenWave = revealEase > 0 ? (this.pixelTimer - bounceDur * 10) * 1.4 - 1.2 : -99;

    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      const wx = bIdx === 0 || bIdx >= 10 ? nd.x : nd.parentX + (nd.x - nd.parentX) * u;
      const wy = bIdx === 0 || bIdx >= 10 ? nd.y : nd.parentY + (nd.y - nd.parentY) * u;

      const pFloor = project(wx, wy, 0);
      const pBall = project(wx, wy, hopZ);
      const r = baseR * pBall.persp;

      // Ground shadow
      if (hopZ > 0.01) {
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.42 * (1 - hopZ))})`;
        ctx.beginPath();
        ctx.ellipse(pFloor.sx, pFloor.sy, r * 0.95, r * tilt * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Marble body
      ctx.fillStyle = nd.color;
      ctx.beginPath();
      ctx.arc(pBall.sx, pBall.sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Glossy specular dot (brighter during portrait sheen sweep!)
      const sheenBoost = nd.lit && Math.abs(wx + wy - sheenWave) < 0.25 ? 0.55 : 0;
      if (nd.lit || bIdx < 8) {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(0.95, 0.44 + sheenBoost)})`;
        ctx.beginPath();
        ctx.arc(pBall.sx - r * 0.28, pBall.sy - r * 0.3, Math.max(0.8, r * 0.32), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp Pixel Me header
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.max(15, Math.min(24, w * 0.046))}px "Chakra Petch", sans-serif`;
    ctx.fillText('Pixel Me · 1 → 1.024 Bilye', w * 0.5, Math.max(38, h * 0.068));

    const currCount = Math.pow(2, bIdx);
    ctx.fillStyle = bIdx === 10 ? '#34d399' : '#fb7185';
    ctx.font = `700 ${Math.max(14, Math.min(22, w * 0.042))}px "JetBrains Mono", monospace`;
    ctx.fillText(
      bIdx < 10
        ? `SIÇRAMA ${bIdx}/10  ·  ${currCount.toLocaleString('tr-TR')} BİLYE (×2)`
        : `TAMAMLANDI  ·  32×32 = 1.024 BİLYE`,
      w * 0.5,
      Math.max(64, h * 0.068 + 28)
    );
    ctx.restore();
  }

  public getTelemetry(cfg: TimlConfig, fps: number): LiveTelemetry {
    const isPixel = cfg.mode === 'pixel-me';
    const ballCount = isPixel ? Math.pow(2, this.pixelBounce) : this.marbles.length;
    return {
      ballCount,
      totalCrushes: isPixel ? this.pixelBounce : this.totalLandings,
      elapsed: this.elapsed,
      fillRatio: isPixel ? this.pixelBounce / 10 : Math.min(1, this.marbles.length / 1600),
      pressureMPa: isPixel ? this.pixelBounce * 3.2 : cfg.gravity,
      ringStress: this.ringStress,
      pinchedNow: 0,
      maxCompression: 0,
      isBurst: !isPixel && this.isBurst,
      burstTime: this.burstTime,
      burstBallCount: this.isBurst ? this.marbles.length : null,
      burstPressureMPa: this.isBurst ? 44.2 : null,
      fps,
      sixChecks: {
        firstCrushInWindow: null,
        firstCrushTime: null,
        fourBallsBy5s: null,
        ballsAt5s: null,
        maxSilenceOk: true,
        maxSilence: 0,
        luckyEscape: false,
        luckyEscapeCount: 0,
        burstInWindow: null,
        stoppedShortOfTarget: null,
      },
      timlBounce: this.pixelBounce,
      timlMaxBounces: 10,
      timlActiveLandings: this.landingsThisFrame,
    };
  }
}
