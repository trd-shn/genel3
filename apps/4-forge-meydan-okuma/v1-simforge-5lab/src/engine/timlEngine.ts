import { PALETTES } from '../data/catalog';
import { soundEngine } from './soundEngine';
import { PixelPreset, SimulationTelemetry, TimlConfig } from '../types/simulation';

interface StageMarble {
  rx: number;     // normalized disc coord [-1..1]
  ry: number;
  r: number;      // radial dist [0..1]
  theta: number;  // angle [-PI..PI]
  phase: number;  // launch phase offset [0..1)
  prevU: number;
  colorIdx: number;
}

interface DiscRipple {
  rx: number;
  ry: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

interface PixelSlot {
  gx: number;
  gy: number;
  color: string;
  active: boolean;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export class TimlEngine {
  public config: TimlConfig;
  public elapsed = 0;
  public ripples: DiscRipple[] = [];
  private marbles: StageMarble[] = [];
  private pixelGrid: PixelSlot[] = [];
  private pixelBounceStage = 0;
  private pixelStageTimer = 0;
  private customPixelImg: HTMLImageElement | null = null;
  private lastPixelSig = '';
  private totalLandings = 0;

  constructor(config: TimlConfig) {
    this.config = { ...config };
    this.rebuildMarbles();
    this.rebuildPixelGrid();
  }

  public updateConfig(next: TimlConfig): void {
    const needMarbles =
      next.marbleCount !== this.config.marbleCount ||
      next.pattern !== this.config.pattern ||
      next.petals !== this.config.petals;
    const needPixel =
      next.pixelPreset !== this.config.pixelPreset ||
      next.pixelText !== this.config.pixelText ||
      next.pixelImage !== this.config.pixelImage;
    const modeChanged = next.mode !== this.config.mode;

    this.config = { ...next };

    if (needMarbles) this.rebuildMarbles();
    if (needPixel) this.rebuildPixelGrid();
    if (modeChanged) this.reset();
  }

  public reset(): void {
    this.elapsed = 0;
    this.ripples = [];
    this.pixelBounceStage = 0;
    this.pixelStageTimer = 0;
    this.totalLandings = 0;
    this.rebuildMarbles();
    this.rebuildPixelGrid();
  }

  private computePhase(r: number, theta: number): number {
    const p = this.config.petals;
    const ang01 = (theta + Math.PI) / (Math.PI * 2);
    let raw = 0;
    switch (this.config.pattern) {
      case 'cone':
        raw = r;
        break;
      case 'bloom':
        raw = r * 0.92 + 0.22 * Math.cos(p * theta);
        break;
      case 'dome':
        raw = 1 - r * r;
        break;
      case 'galaxy':
        raw = r * 1.35 + ang01 * Math.max(1, Math.round(p * 0.6));
        break;
      case 'ripple':
        raw = 0.5 + 0.36 * Math.sin(r * Math.PI * 3.5) * Math.cos(p * theta * 0.5);
        break;
      case 'vortex':
        raw = ang01 * 2 + r * 0.72 + 0.12 * Math.sin(p * theta);
        break;
    }
    return ((raw % 1) + 1) % 1;
  }

  private rebuildMarbles(): void {
    const count = Math.max(200, Math.min(1600, this.config.marbleCount));
    const arr: StageMarble[] = new Array(count);
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt((i + 0.5) / count);
      const theta = i * GOLDEN_ANGLE;
      const rx = Math.cos(theta) * r;
      const ry = Math.sin(theta) * r;
      const normTheta = Math.atan2(ry, rx);
      arr[i] = {
        rx,
        ry,
        r,
        theta: normTheta,
        phase: this.computePhase(r, normTheta),
        prevU: 0,
        colorIdx: i,
      };
    }
    this.marbles = arr;
  }

  private rebuildPixelGrid(): void {
    const sig = `${this.config.pixelPreset}|${this.config.pixelText}|${this.config.pixelImage ? this.config.pixelImage.slice(0, 48) : ''}`;
    if (sig === this.lastPixelSig && this.pixelGrid.length === 1024) return;
    this.lastPixelSig = sig;

    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0d121a';
    g.fillRect(0, 0, 32, 32);

    const drawPreset = (preset: PixelPreset) => {
      if (preset === 'heart') {
        const gr = g.createLinearGradient(0, 4, 32, 28);
        gr.addColorStop(0, '#ff4d6d');
        gr.addColorStop(0.5, '#f43f5e');
        gr.addColorStop(1, '#fb923c');
        g.fillStyle = gr;
        g.beginPath();
        for (let i = 0; i <= 60; i++) {
          const t = (i / 60) * Math.PI * 2;
          const x = 16 + 0.78 * 16 * Math.pow(Math.sin(t), 3);
          const y = 17 - 0.78 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.closePath();
        g.fill();
        // glossy heart glint
        g.fillStyle = '#ffe4e6';
        g.fillRect(9, 9, 3, 2);
        g.fillRect(8, 11, 2, 2);
      } else if (preset === 'cat') {
        // Cute sleek silhouette cat head with amber eyes
        g.fillStyle = '#f8fafc';
        // Ears
        g.beginPath();
        g.moveTo(6, 14);
        g.lineTo(7, 4);
        g.lineTo(13, 10);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(26, 14);
        g.lineTo(25, 4);
        g.lineTo(19, 10);
        g.closePath();
        g.fill();
        // Pink inner ears
        g.fillStyle = '#fb7185';
        g.fillRect(8, 8, 2, 3);
        g.fillRect(22, 8, 2, 3);
        // Face
        g.fillStyle = '#e2e8f0';
        g.beginPath();
        g.arc(16, 18, 10, 0, Math.PI * 2);
        g.fill();
        // Eyes
        g.fillStyle = '#f59e0b';
        g.fillRect(10, 15, 4, 3);
        g.fillRect(18, 15, 4, 3);
        g.fillStyle = '#0f172a';
        g.fillRect(12, 15, 1, 3);
        g.fillRect(20, 15, 1, 3);
        // Nose
        g.fillStyle = '#f43f5e';
        g.fillRect(15, 20, 2, 2);
        // Whiskers
        g.fillStyle = '#94a3b8';
        g.fillRect(3, 19, 5, 1);
        g.fillRect(3, 22, 5, 1);
        g.fillRect(24, 19, 5, 1);
        g.fillRect(24, 22, 5, 1);
      } else if (preset === 'rocket') {
        // Diagonal stylized rocket + fiery exhaust
        g.fillStyle = '#1e293b';
        g.fillRect(0, 0, 32, 32);
        // Stars
        g.fillStyle = '#fef08a';
        g.fillRect(4, 5, 1, 1);
        g.fillRect(26, 8, 1, 1);
        g.fillRect(7, 24, 1, 1);
        g.fillRect(25, 25, 1, 1);
        // Fins
        g.fillStyle = '#ef4444';
        g.beginPath();
        g.moveTo(11, 19);
        g.lineTo(6, 24);
        g.lineTo(11, 24);
        g.fill();
        g.beginPath();
        g.moveTo(21, 19);
        g.lineTo(26, 24);
        g.lineTo(21, 24);
        g.fill();
        // Body
        g.fillStyle = '#f1f5f9';
        g.beginPath();
        g.moveTo(16, 3);
        g.quadraticCurveTo(23, 10, 21, 23);
        g.lineTo(11, 23);
        g.quadraticCurveTo(9, 10, 16, 3);
        g.fill();
        // Nose cone
        g.fillStyle = '#ef4444';
        g.fillRect(14, 4, 4, 4);
        g.fillRect(15, 2, 2, 2);
        // Porthole window
        g.fillStyle = '#38bdf8';
        g.beginPath();
        g.arc(16, 13, 3.2, 0, Math.PI * 2);
        g.fill();
        // Exhaust flame
        g.fillStyle = '#f97316';
        g.fillRect(13, 24, 6, 4);
        g.fillStyle = '#fde047';
        g.fillRect(14, 24, 4, 6);
      } else {
        // Initials / custom text (default "AK" like thisismyai.com!)
        const txt = (this.config.pixelText || 'AK').slice(0, 3).toUpperCase();
        const bg = g.createLinearGradient(0, 0, 32, 32);
        bg.addColorStop(0, '#111827');
        bg.addColorStop(1, '#1e293b');
        g.fillStyle = bg;
        g.fillRect(0, 0, 32, 32);
        g.strokeStyle = '#f59e0b';
        g.lineWidth = 2;
        g.strokeRect(1.5, 1.5, 29, 29);
        g.fillStyle = '#38bdf8';
        g.font = `bold ${txt.length >= 3 ? 13 : txt.length === 2 ? 17 : 22}px "Space Grotesk", sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(txt, 16, 17);
      }
    };

    if (this.config.pixelPreset === 'custom' && this.config.pixelImage) {
      if (!this.customPixelImg || this.customPixelImg.src !== this.config.pixelImage) {
        const img = new Image();
        img.onload = () => {
          this.lastPixelSig = '';
          this.rebuildPixelGrid();
        };
        img.src = this.config.pixelImage;
        this.customPixelImg = img;
      }
      if (this.customPixelImg.complete && this.customPixelImg.naturalWidth > 0) {
        const s = Math.min(this.customPixelImg.naturalWidth, this.customPixelImg.naturalHeight);
        const sx = (this.customPixelImg.naturalWidth - s) * 0.5;
        const sy = (this.customPixelImg.naturalHeight - s) * 0.5;
        g.drawImage(this.customPixelImg, sx, sy, s, s, 0, 0, 32, 32);
      } else {
        drawPreset('initials');
      }
    } else {
      drawPreset(this.config.pixelPreset);
    }

    const imgData = g.getImageData(0, 0, 32, 32).data;
    const slots: PixelSlot[] = new Array(1024);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4;
        const r = imgData[i];
        const gr = imgData[i + 1];
        const b = imgData[i + 2];
        const lum = r * 0.299 + gr * 0.587 + b * 0.114;
        slots[y * 32 + x] = {
          gx: x,
          gy: y,
          color: `rgb(${r},${gr},${b})`,
          active: lum > 30,
        };
      }
    }
    this.pixelGrid = slots;
  }

  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 1 / 30);
    this.elapsed += dt;

    if (this.config.mode === 'lite') {
      const period = (4 * 60) / Math.max(40, this.config.bpm);
      const pal = (PALETTES.find((p) => p.id === this.config.palette) ?? PALETTES[2]).colors;
      let playedThisFrame = false;

      for (let i = 0; i < this.marbles.length; i++) {
        const m = this.marbles[i];
        const u = ((this.elapsed / period - m.phase) % 1 + 1) % 1;
        if (m.prevU > 0.85 && u < 0.2) {
          this.totalLandings++;
          if (this.ripples.length < 40 && i % 5 === 0) {
            const ci = Math.min(pal.length - 1, Math.floor(m.r * pal.length));
            this.ripples.push({
              rx: m.rx,
              ry: m.ry,
              r: 0.01,
              maxR: 0.085,
              alpha: 0.55,
              color: pal[ci],
            });
          }
          if (!playedThisFrame && this.config.soundEnabled) {
            soundEngine.playTimlNote(m.r, this.config.scale, 0.11);
            playedThisFrame = true;
          }
        }
        m.prevU = u;
      }

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += dt * 0.22;
        rp.alpha -= dt * 1.4;
        if (rp.alpha <= 0) this.ripples.splice(i, 1);
      }
    } else {
      // Pixel Me 10-bounce exponential doubling cycle (stages 0..10, hold stage 11)
      const stageDur = this.pixelBounceStage >= 10 ? 3.2 : Math.max(0.45, 0.92 / this.config.pixelSpeed);
      this.pixelStageTimer += dt;
      if (this.pixelStageTimer >= stageDur) {
        this.pixelStageTimer = 0;
        if (this.pixelBounceStage < 10) {
          this.pixelBounceStage++;
          this.totalLandings += Math.pow(2, this.pixelBounceStage);
          if (this.config.soundEnabled) {
            soundEngine.playTimlNote(1 - this.pixelBounceStage / 10, this.config.scale, 0.18);
          }
        } else {
          // Seamless loop restart
          this.pixelBounceStage = 0;
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    // Deep studio Blender-style lit backdrop
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    bg.addColorStop(0, '#181e29');
    bg.addColorStop(0.55, '#0b0e14');
    bg.addColorStop(1, '#040507');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (this.config.mode === 'lite') {
      this.renderEngineLite(ctx, W, H);
    } else {
      this.renderPixelMe(ctx, W, H);
    }
  }

  private renderEngineLite(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const cx = W * 0.5;
    const cy = H * 0.62;
    const discRx = Math.min(W * 0.43, H * 0.36);
    const tilt = this.config.tilt; // e.g. 0.48
    const discRy = discRx * tilt;
    const maxLiftPx = Math.min(H * 0.34, discRx * 1.15) * (this.config.gravity / 9.81) * 0.55 + discRx * 0.38;
    const period = (4 * 60) / Math.max(40, this.config.bpm);
    const pal = (PALETTES.find((p) => p.id === this.config.palette) ?? PALETTES[2]).colors;

    // Slow camera turntable rotation for dramatic 3D volume feel
    const rot = this.elapsed * 0.22;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);

    // 1. Machined cylindrical industrial acoustic stage base
    ctx.save();
    const baseThick = 24;
    const rimGrad = ctx.createLinearGradient(cx - discRx, cy, cx + discRx, cy);
    rimGrad.addColorStop(0, '#1e2530');
    rimGrad.addColorStop(0.28, '#64748b');
    rimGrad.addColorStop(0.5, '#334155');
    rimGrad.addColorStop(0.75, '#475569');
    rimGrad.addColorStop(1, '#0f141c');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + baseThick, discRx + 10, discRy + 6, 0, 0, Math.PI);
    ctx.lineTo(cx - discRx - 10, cy);
    ctx.ellipse(cx, cy, discRx + 10, discRy + 6, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();

    // Top acoustic plate surface
    const plateGrad = ctx.createRadialGradient(cx - discRx * 0.2, cy - discRy * 0.25, 10, cx, cy, discRx * 1.05);
    plateGrad.addColorStop(0, '#222b38');
    plateGrad.addColorStop(0.65, '#11161f');
    plateGrad.addColorStop(1, '#080b10');
    ctx.fillStyle = plateGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, discRx + 10, discRy + 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(203,213,225,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tuned musical scale brass rings etched into stage
    for (const frac of [0.2, 0.4, 0.6, 0.8, 0.98]) {
      ctx.strokeStyle = frac === 0.98 ? 'rgba(245,158,11,0.35)' : 'rgba(148,163,184,0.12)';
      ctx.lineWidth = frac === 0.98 ? 1.5 : 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, discRx * frac, discRy * frac, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Acoustic landing ripples
    for (const rp of this.ripples) {
      const tx = rp.rx * cosR - rp.ry * sinR;
      const ty = rp.rx * sinR + rp.ry * cosR;
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = rp.alpha * 0.55;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx + tx * discRx, cy + ty * discRy, rp.r * discRx, rp.r * discRy, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 2. Project & depth-sort all marbles (back to front)
    const n = this.marbles.length;
    const proj: { sx: number; sy: number; floorY: number; depth: number; z01: number; r: number; col: string; vz: number }[] =
      new Array(n);

    for (let i = 0; i < n; i++) {
      const m = this.marbles[i];
      const u = ((this.elapsed / period - m.phase) % 1 + 1) % 1;
      // EXACT real gravity parabola: z(u) = 4 * u * (1 - u)  (since v0 = gT/2, z = v0*t - 0.5*g*t^2)
      const z01 = 4 * u * (1 - u);
      const vz = 4 * (1 - 2 * u); // normalized vertical velocity for subtle motion blur
      const tx = m.rx * cosR - m.ry * sinR;
      const ty = m.rx * sinR + m.ry * cosR;
      const persp = 1 / (1 - ty * 0.16);
      const sx = cx + tx * discRx * persp;
      const floorY = cy + ty * discRy * persp;
      const lift = z01 * maxLiftPx * persp;
      const sy = floorY - lift;
      const baseR = n > 1100 ? 3.1 : n > 700 ? 3.8 : 4.6;
      const mr = baseR * persp * (0.86 + z01 * 0.25);

      const tCol = Math.min(0.999, Math.max(0, m.r * 0.62 + z01 * 0.38));
      const col = pal[Math.floor(tCol * pal.length)];

      proj[i] = { sx, sy, floorY, depth: ty, z01, r: mr, col, vz };
    }

    proj.sort((a, b) => a.depth - b.depth);

    // Subtle floor contact shadows first
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    for (let i = 0; i < n; i++) {
      const p = proj[i];
      const sr = p.r * (1.05 - p.z01 * 0.45);
      if (sr > 0.8) {
        ctx.fillRect(p.sx - sr, p.floorY - sr * 0.4, sr * 2, sr * 0.8);
      }
    }

    // Marbles with subtle velocity streak & specular highlight
    for (let i = 0; i < n; i++) {
      const p = proj[i];
      if (Math.abs(p.vz) > 1.8) {
        ctx.strokeStyle = p.col;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = p.r * 1.4;
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy);
        ctx.lineTo(p.sx, p.sy + p.vz * 1.7);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, p.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.arc(p.sx - p.r * 0.3, p.sy - p.r * 0.3, p.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Minimal crisp technical header inside canvas
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    const names: Record<string, string> = {
      cone: 'Tide Cone',
      bloom: 'Ember Bloom',
      dome: 'Dome Wave',
      galaxy: 'Galaxy Spiral',
      ripple: 'Ripple Matrix',
      vortex: 'Crown Vortex',
    };
    ctx.fillText(names[this.config.pattern] || 'TIML Loop', W * 0.5, 48);
    ctx.fillStyle = 'rgba(148,163,184,0.8)';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText(
      `${n.toLocaleString('tr-TR')} BİLYE · g = ${this.config.gravity.toFixed(2)} m/s² · ${this.config.bpm} BPM`,
      W * 0.5,
      70
    );
  }

  private renderPixelMe(ctx: CanvasRenderingContext2D, W: number, H: number): void {
    const boardSize = Math.min(W * 0.80, H * 0.56);
    const ox = (W - boardSize) * 0.5;
    const oy = H * 0.54 - boardSize * 0.5;
    const cell = boardSize / 32;

    // Recessed brushed aluminum 32x32 marble tray
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#141923';
    ctx.beginPath();
    ctx.roundRect(ox - 16, oy - 16, boardSize + 32, boardSize + 32, 12);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#090c11';
    ctx.fillRect(ox, oy, boardSize, boardSize);

    // Subtle dimple holes for 32x32 grid
    ctx.fillStyle = 'rgba(148,163,184,0.08)';
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        ctx.fillRect(ox + (x + 0.42) * cell, oy + (y + 0.42) * cell, cell * 0.16, cell * 0.16);
      }
    }

    const stage = this.pixelBounceStage; // 0..10 (2^0=1 up to 2^10=1024)
    const stageDur = stage >= 10 ? 3.2 : Math.max(0.45, 0.92 / this.config.pixelSpeed);
    const u = Math.min(1, this.pixelStageTimer / stageDur);

    // True parabolic jump height for active bounce transition
    const jump = stage >= 10 ? 0 : 4 * u * (1 - u);
    const smoothT = stage >= 10 ? 1 : u * u * (3 - 2 * u);

    // Binary subdivision dimensions: stage k splits 32x32 into cols x rows super-cells!
    const splitsX = Math.ceil(stage / 2);
    const splitsY = Math.floor(stage / 2);
    const cols = 1 << splitsX; // 1, 2, 2, 4, 4, 8, 8, 16, 16, 32, 32
    const rows = 1 << splitsY; // 1, 1, 2, 2, 4, 4, 8, 8, 16, 16, 32
    const prevSplitsX = stage > 0 ? Math.ceil((stage - 1) / 2) : 0;
    const prevSplitsY = stage > 0 ? Math.floor((stage - 1) / 2) : 0;
    const prevCols = 1 << prevSplitsX;
    const prevRows = 1 << prevSplitsY;

    const marbleCount = cols * rows;
    const cw = boardSize / cols;
    const ch = boardSize / rows;
    const pcw = boardSize / prevCols;
    const pch = boardSize / prevRows;
    const blockW = 32 / cols;
    const blockH = 32 / rows;

    const baseR = Math.max(cell * 0.44, Math.min(boardSize * 0.08, Math.min(cw, ch) * 0.43));
    const liftPx = Math.min(120, 26 + (10 - stage) * 9.5) * jump;

    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        // Sample representative target color from pixelGrid center of this block
        const sx = Math.min(31, Math.floor((rx + 0.5) * blockW));
        const sy = Math.min(31, Math.floor((ry + 0.5) * blockH));
        const slot = this.pixelGrid[sy * 32 + sx];

        // Previous parent cell coordinates for exact binary split flight!
        const prx = Math.floor((rx * prevCols) / cols);
        const pry = Math.floor((ry * prevRows) / rows);
        const startX = ox + (prx + 0.5) * pcw;
        const startY = oy + (pry + 0.5) * pch;
        const endX = ox + (rx + 0.5) * cw;
        const endY = oy + (ry + 0.5) * ch;

        const mx = startX + (endX - startX) * smoothT;
        const floorY = startY + (endY - startY) * smoothT;
        const my = floorY - liftPx;
        const mr = baseR * (1 + jump * 0.25);

        // Contact shadow during parabolic jump
        if (liftPx > 1) {
          ctx.fillStyle = `rgba(0,0,0,${0.32 * (1 - jump * 0.5)})`;
          ctx.beginPath();
          ctx.arc(mx, floorY, mr * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = slot ? slot.color : '#38bdf8';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();

        // Crisp specular reflection dot
        ctx.fillStyle = 'rgba(255,255,255,0.58)';
        ctx.beginPath();
        ctx.arc(mx - mr * 0.28, my - mr * 0.28, Math.max(0.8, mr * 0.26), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Header
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Pixel Me · 1.024 Bilye', W * 0.5, Math.max(44, oy - 74));

    ctx.fillStyle = stage >= 10 ? '#34d399' : '#38bdf8';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(
      `SIÇRAMA ${stage} / 10  ·  ${marbleCount.toLocaleString('tr-TR')} BİLYE`,
      W * 0.5,
      Math.max(72, oy - 42)
    );

    // Stage progress dots
    const dotY = oy + boardSize + 34;
    for (let k = 0; k <= 10; k++) {
      const dx = W * 0.5 + (k - 5) * 18;
      ctx.fillStyle = k <= stage ? '#38bdf8' : '#1e293b';
      ctx.beginPath();
      ctx.arc(dx, dotY, k === stage ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  public getTelemetry(fps: number, paused: boolean): SimulationTelemetry {
    const count = this.config.mode === 'lite' ? this.marbles.length : 1 << this.pixelBounceStage;
    return {
      ballCount: count,
      totalCrushes: this.totalLandings,
      pinchingNow: 0,
      packingRatio: this.config.mode === 'lite' ? 0.5 : this.pixelBounceStage / 10,
      wallPressureBar: this.config.gravity * 9.8,
      ringIntegrity: 100,
      elapsedTime: this.elapsed,
      status: paused ? 'paused' : 'running',
      breachTime: null,
      breachBallCount: null,
      estimatedCapacity: this.config.mode === 'lite' ? 1600 : 1024,
      fps,
      lastPinchType:
        this.config.mode === 'lite'
          ? `GERÇEK PARABOL · g=${this.config.gravity.toFixed(2)} m/s²`
          : `İKİLİ BÖLÜNME · 2^${this.pixelBounceStage} = ${count}`,
      timlBounceStage: this.pixelBounceStage,
    };
  }
}
