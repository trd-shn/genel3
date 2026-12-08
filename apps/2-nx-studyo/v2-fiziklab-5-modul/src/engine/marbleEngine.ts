import { mulberry32 } from './rng';

// thisismyai.com — "This is my Labs" / TIML Engine Lite benzeri mermer laboratuvarı
// Gerçek yerçekimi (9.81 m/s² ölçekli), fırlatma zamanlaması şekli çiziyor,
// her iniş bir nota, Pixel Me modunda mermerler 32×32 piksel resim oluşturuyor.

export type MarblePattern = 'disc' | 'cone' | 'dome' | 'galaxy' | 'bloom';
export type PixelPreset = 'heart' | 'rocket' | 'text' | 'image';

export interface Marble {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  hue: number;
  state: 'waiting' | 'flying' | 'resting' | 'locked';
  launchAt: number;
  bounces: number;
  // pixel mode
  cellX?: number;
  cellY?: number;
  lockedX?: number;
  lockedY?: number;
}

export interface MarbleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface MarbleConfig {
  mode: 'pattern' | 'pixel';
  pattern: MarblePattern;
  marbleCount: number; // 100 - 1600
  tempoBpm: number; // 60 - 140
  gravity: number; // ölçekli 9.81
  palette: 'ember' | 'ocean' | 'rainbow' | 'mono';
  bounce: number; // sekme katsayısı
  splitOnBounce: boolean; // Pixel Me: her sekmede 2'ye bölünme
  pixelPreset: PixelPreset;
  pixelImageUrl: string | null;
}

export interface MarbleHooks {
  onLanding: (ringIndex: number, x: number) => void;
}

const PALETTES: Record<MarbleConfig['palette'], string[]> = {
  ember: ['#ff5a1f', '#fbbf24', '#ef4444', '#fde68a', '#fb923c'],
  ocean: ['#38bdf8', '#22d3ee', '#818cf8', '#67e8f9', '#0ea5e9'],
  rainbow: ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'],
  mono: ['#e2e8f0', '#cbd5e1', '#94a3b8', '#f8fafc'],
};

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

// 32×32 piksel presetleri (thisismyai Pixel Me: kalp, roket, baş harf)
function presetGrid(preset: PixelPreset): boolean[][] {
  const g: boolean[][] = Array.from({ length: 32 }, () => new Array(32).fill(false));
  if (preset === 'heart') {
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const nx = (x - 16) / 14;
        const ny = (y - 14) / 13;
        const v = nx * nx + ny * ny - 1;
        g[y][x] = v * v * v - nx * nx * ny * ny * ny <= 0;
      }
    }
  } else if (preset === 'rocket') {
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const inBody = Math.abs(x - 16) <= 4 && y >= 4 && y <= 20;
        const inNose = y >= 0 && y < 4 && Math.abs(x - 16) <= (y * 1.2);
        const inFinL = x >= 8 && x <= 12 && y >= 18 && y <= 26 && (y - 18) >= (12 - x) * 0.8;
        const inFinR = x >= 20 && x <= 24 && y >= 18 && y <= 26 && (y - 18) >= (x - 20) * 0.8;
        const inFlame = Math.abs(x - 16) <= 2 + ((y * 7) % 3) && y >= 21 && y <= 30;
        g[y][x] = inBody || inNose || inFinL || inFinR || inFlame;
      }
    }
  } else {
    // "AK" baş harfleri (site örneği)
    const drawLetter = (ox: number, ch: string) => {
      const strokes: Record<string, [number, number][]> = {
        A: [
          [0, 10], [1, 9], [2, 8], [3, 7], [4, 6], [5, 5], [6, 4], [7, 3], [8, 2], [9, 1], [10, 0],
          [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5],
          [0, 6], [10, 6],
        ],
        K: [
          [0, 10], [0, 9], [0, 8], [0, 7], [0, 6], [0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [0, 0],
          [10, 0], [9, 1], [8, 2], [7, 3], [6, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10],
        ],
      };
      for (const [sx, sy] of strokes[ch]) {
        const x = ox + sx;
        const y = 10 + sy;
        if (x < 32 && y < 32) g[y][x] = true;
      }
    };
    drawLetter(4, 'A');
    drawLetter(18, 'K');
  }
  return g;
}

export class MarbleSim {
  public config: MarbleConfig;
  public marbles: Marble[] = [];
  public particles: MarbleParticle[] = [];
  public t = 0;
  public loopDur = 8; // saniye — son kare ilk kareye denk (dikişsiz loop)
  public grid: boolean[][] = presetGrid('heart');
  public settledCount = 0;
  public rng: () => number;
  private nextId = 1;
  private hooks: MarbleHooks;
  public maxMarbles = 1600;

  constructor(config: MarbleConfig, hooks: MarbleHooks) {
    this.config = { ...config };
    this.hooks = hooks;
    this.rng = mulberry32(20261);
    this.reset();
  }

  public updateConfig(next: MarbleConfig) {
    const modeChanged = this.config.mode !== next.mode;
    const patternChanged = this.config.pattern !== next.pattern;
    const presetChanged = this.config.pixelPreset !== next.pixelPreset || this.config.pixelImageUrl !== next.pixelImageUrl;
    this.config = { ...next };
    if (modeChanged || patternChanged || presetChanged) this.reset();
  }

  public reset() {
    this.t = 0;
    this.marbles = [];
    this.particles = [];
    this.settledCount = 0;
    this.nextId = 1;
    this.rng = mulberry32(20261 + (this.config.pattern.charCodeAt(0) * 31 + this.config.pixelPreset.charCodeAt(0) * 7) % 997);

    if (this.config.mode === 'pixel') {
      this.grid = presetGrid(this.config.pixelPreset);
      if (this.config.pixelPreset === 'image' && this.config.pixelImageUrl) {
        const img = new Image();
        img.src = this.config.pixelImageUrl;
        img.onload = () => {
          try {
            const c = document.createElement('canvas');
            c.width = 32;
            c.height = 32;
            const cx = c.getContext('2d')!;
            cx.drawImage(img, 0, 0, 32, 32);
            const d = cx.getImageData(0, 0, 32, 32).data;
            for (let y = 0; y < 32; y++) {
              for (let x = 0; x < 32; x++) {
                const i = (y * 32 + x) * 4;
                const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
                this.grid[y][x] = lum > 110;
              }
            }
            this.reset();
          } catch {
            /* ignore */
          }
        };
      }
      // her 'açık' piksel için bir mermer hedefi
      const cells: { x: number; y: number }[] = [];
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (this.grid[y][x]) cells.push({ x, y });
      const total = Math.min(cells.length, this.config.marbleCount > 1024 ? 1024 : Math.max(cells.length, 1));
      // mermerleri hücrelere karıştırarak dağıt
      const shuffled = cells.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = (this.rng() * (i + 1)) | 0;
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const count = Math.min(total, 1024);
      for (let i = 0; i < count; i++) {
        const cell = shuffled[i % shuffled.length];
        this.marbles.push(this.makeMarble(i, cell));
      }
    } else {
      const count = Math.min(this.config.marbleCount, this.maxMarbles);
      this.loopDur = 60 / this.config.tempoBpm * 8; // 8 vuruşluk döngü
      for (let i = 0; i < count; i++) {
        this.marbles.push(this.makePatternMarble(i, count));
      }
    }
  }

  private paletteColor(i: number): { color: string; hue: number } {
    const pal = PALETTES[this.config.palette];
    if (this.config.palette === 'rainbow') {
      const hue = ((i * 23) % 360 + 360) % 360;
      return { color: `hsl(${hue}, 85%, 60%)`, hue };
    }
    return { color: pal[i % pal.length], hue: (i * 47) % 360 };
  }

  private makeMarble(index: number, cell: { x: number; y: number }): Marble {
    const { color, hue } = this.paletteColor(index);
    const launchAt = (index / Math.max(1, this.marbles.length || 1024)) * this.loopDur * 0.9;
    return {
      id: this.nextId++,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 5.2,
      color,
      hue,
      state: 'waiting',
      launchAt,
      bounces: 0,
      cellX: cell.x,
      cellY: cell.y,
    };
  }

  private makePatternMarble(index: number, count: number): Marble {
    const { color, hue } = this.paletteColor(index);
    const frac = index / count;
    const launchAt = frac * this.loopDur * 0.92 + this.rng() * 0.02;
    return {
      id: this.nextId++,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 5.2,
      color,
      hue,
      state: 'waiting',
      launchAt,
      bounces: 0,
    };
  }

  // Desen: fırlatma zamanlaması + hedef menzil şekli çizer
  private patternTargetX(frac: number): number {
    const R = 340; // sahne yarıçapı (dünya birimi)
    switch (this.config.pattern) {
      case 'cone': // Tide Cone: menzil lineer artıp azalır → koni
        return (frac < 0.5 ? frac * 2 : 2 - frac * 2) * R * 0.92 * (frac % 2 < 1 ? 1 : -1) * (frac < 0.5 ? 1 : 1);
      case 'dome': // kubbe: sin
        return Math.sin(frac * Math.PI) * R * 0.9 * (frac < 0.5 ? 1 : -1);
      case 'galaxy': // galaksi: spiral
        return Math.cos(frac * Math.PI * 6) * (0.15 + frac * 0.8) * R;
      case 'bloom': // 5 yapraklı çiçek
        return Math.cos(frac * Math.PI * 10) * (0.45 + 0.5 * Math.abs(Math.cos(frac * Math.PI * 5))) * R * 0.85;
      case 'disc':
      default:
        return (frac - 0.5) * 2 * R * 0.94;
    }
  }

  public stepFrame() {
    const dt = 1 / 60;
    this.t += dt;
    const g = this.config.gravity; // px/s² (9.81 ölçekli)
    const stageFloorY = 250; // dünya koordinatı (sahne zemini)
    const launchY = 235;

    if (this.config.mode === 'pattern') {
      // dikişsiz loop: loopDur + yerleşme süresi geçince baştan
      if (this.t > this.loopDur + 2.2) {
        this.t = 0;
        for (const m of this.marbles) {
          m.state = 'waiting';
          m.bounces = 0;
          m.x = 0;
          m.y = launchY;
          m.vx = 0;
          m.vy = 0;
        }
        this.particles = [];
        return;
      }

      for (const m of this.marbles) {
        if (m.state === 'waiting' && this.t >= m.launchAt) {
          m.state = 'flying';
          const frac = (m.id - 1) / this.marbles.length;
          const xLand = this.patternTargetX(frac);
          // T = uçuş süresi (tempoya bağlı), parabola: y(T)=floor
          const T = 0.9 + (this.loopDur * 0.08) * (1 + 0.4 * Math.sin(frac * Math.PI * 3));
          const x0 = 0;
          m.vx = (xLand - x0) / T;
          m.vy = (stageFloorY - launchY + 0.5 * g * T * T) / T;
          m.x = x0;
          m.y = launchY;
        }
        if (m.state === 'flying' || m.state === 'resting') {
          m.vy += g * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          // zemin sekmesi
          if (m.y >= stageFloorY) {
            m.y = stageFloorY;
            if (Math.abs(m.vy) > 26) {
              m.vy = -m.vy * this.config.bounce;
              m.vx *= 0.92;
              m.bounces++;
              const ring = Math.min(9, Math.floor((Math.abs(m.x) / 340) * 10));
              this.hooks.onLanding(ring, m.x);
              this.particles.push({
                x: m.x,
                y: stageFloorY,
                vx: (this.rng() - 0.5) * 60,
                vy: -40 - this.rng() * 60,
                life: 0,
                maxLife: 0.4,
                size: 2.2,
                color: m.color,
              });
            } else {
              m.vy = 0;
              m.vx *= 0.9;
              m.state = 'resting';
            }
          }
          // yan sınırlar (sahne çemberi dışıysa içeri it)
          const maxR = 352;
          const d = Math.hypot(m.x, m.y - stageFloorY + 60);
          if (d > maxR) {
            const s = maxR / d;
            m.x *= s;
          }
        }
      }
    } else {
      // PIXEL MODE: mermerler hedef hücrelerine düşüp kitleniyor; her sekmede 2'ye bölünebilir (Pixel Me)
      if (this.t > this.loopDur + 3.5) {
        this.reset();
        return;
      }
      const cellW = 26;
      const gridLeft = -16 * cellW;
      const gridTop = -150;

      for (let i = this.marbles.length - 1; i >= 0; i--) {
        const m = this.marbles[i];
        if (m.state === 'waiting' && this.t >= m.launchAt) {
          m.state = 'flying';
          const targetX = gridLeft + (m.cellX! + 0.5) * cellW + (this.rng() - 0.5) * 4;
          const spawnX = (this.rng() - 0.5) * 500;
          const spawnY = -320 - this.rng() * 120;
          const T = 1.1 + this.rng() * 0.7;
          m.x = spawnX;
          m.y = spawnY;
          m.vx = (targetX - spawnX) / T;
          m.vy = (gridTop + (m.cellY! + 0.5) * cellW * 0.4 - spawnY + 0.5 * g * T * T) / T;
        }
        if (m.state === 'flying') {
          m.vy += g * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          // zemin (grid zemini) teması → kitlenme
          const floorY = gridTop + 32 * cellW;
          if (m.y >= floorY - m.r) {
            m.y = floorY - m.r;
            // Pixel Me kuralı: her sekmede ikiye bölün (1024'e kadar)
            if (this.config.splitOnBounce && m.bounces === 0 && this.marbles.length < 1024) {
              m.bounces++;
              m.vy = -m.vy * this.config.bounce * 0.7;
              // çocuk mermer komşu hücreye
              const childCell = { x: Math.min(31, (m.cellX ?? 16) + 1), y: m.cellY ?? 16 };
              if (this.grid[childCell.y]?.[childCell.x]) {
                const { color, hue } = this.paletteColor(this.nextId);
                this.marbles.push({
                  id: this.nextId++,
                  x: m.x + 6,
                  y: m.y,
                  vx: m.vx * 0.6 + 30,
                  vy: -m.vy * 0.5,
                  r: m.r,
                  color,
                  hue,
                  state: 'flying',
                  launchAt: this.t,
                  bounces: 0,
                  cellX: childCell.x,
                  cellY: childCell.y,
                });
              }
              this.hooks.onLanding(4, m.x);
            } else {
              // kitlen: hücresine otur
              m.state = 'locked';
              m.lockedX = gridLeft + (m.cellX! + 0.5) * cellW;
              m.lockedY = gridTop + (m.cellY! + 0.5) * cellW;
              m.vx = 0;
              m.vy = 0;
              this.settledCount++;
              this.hooks.onLanding(m.cellY! % 10, m.x);
              this.particles.push({
                x: m.lockedX,
                y: m.lockedY,
                vx: 0,
                vy: -30,
                life: 0,
                maxLife: 0.35,
                size: 3,
                color: m.color,
              });
            }
          }
        } else if (m.state === 'locked' && m.lockedX !== undefined) {
          // yumuşak oturma animasyonu
          m.x += (m.lockedX - m.x) * 0.2;
          m.y += (m.lockedY! - m.y) * 0.2;
        }
      }
    }

    // parçacıklar
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 300 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  public getReadouts(): { label: string; value: string }[] {
    if (this.config.mode === 'pixel') {
      const total = this.grid.flat().filter(Boolean).length;
      return [
        { label: 'Aktif mermer', value: String(this.marbles.length) },
        { label: 'Yerleşen piksel', value: `${this.settledCount} / ${total}` },
        { label: 'Grid', value: '32 × 32 (1024 piksel)' },
        { label: 'Kural', value: this.config.splitOnBounce ? 'Her sekmede ×2 (max 1024)' : 'Sekmede bölünme kapalı' },
      ];
    }
    return [
      { label: 'Mermer', value: String(this.marbles.length) },
      { label: 'Desen', value: this.config.pattern.toUpperCase() },
      { label: 'Yerçekimi', value: `${this.config.gravity.toFixed(1)} px/s² (9.81 m/s² ölçekli)` },
      { label: 'Tempo', value: `${this.config.tempoBpm} BPM` },
      { label: 'Döngü', value: `${this.loopDur.toFixed(1)} sn (dikişsiz)` },
    ];
  }
}

export { PENTATONIC };
