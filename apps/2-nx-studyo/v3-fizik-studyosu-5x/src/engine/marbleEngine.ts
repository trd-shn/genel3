// ThisIsMyAI — Real-gravity marble parabola engine
// Marbles fly true parabolas (g = 9.81 m/s² scaled). Only launch timing differs — timing draws the shape.

export type MarbleShapeId =
  | 'cone'
  | 'dome'
  | 'galaxy'
  | 'heart'
  | 'ring'
  | 'sphere'
  | 'cat'
  | 'rocket'
  | 'letters'
  | 'smiley';

export type MarbleMode = 'parabola' | 'pixel';

export interface MarbleConfig {
  mode: MarbleMode;
  shape: MarbleShapeId;
  marbleCount: number; // 100 - 1600
  gravity: number; // px/s² (9.81 scaled)
  flightTime: number; // seconds per flight
  launchRate: number; // marbles per second
  trails: boolean;
  sound: boolean;
  volume: number;
  colorTheme: 'rainbow' | 'ocean' | 'lava' | 'pastel' | 'chrome' | 'gold';
  pixelImage: string | null;
}

export interface Marble {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  state: 'waiting' | 'flying' | 'landed' | 'settled';
  targetX: number;
  targetY: number;
  launchAt: number; // sim time when this marble launches
  landedAt: number;
  noteIndex: number;
  trail: { x: number; y: number }[];
  bounceCount: number;
  settleY: number;
}

export const MARBLE_SHAPES: { id: MarbleShapeId; name: string }[] = [
  { id: 'cone', name: 'Tide Cone' },
  { id: 'dome', name: 'Kubbe' },
  { id: 'galaxy', name: 'Galaksi' },
  { id: 'heart', name: 'Kalp' },
  { id: 'ring', name: 'Halka' },
  { id: 'sphere', name: 'Küre' },
  { id: 'cat', name: 'Kedi' },
  { id: 'rocket', name: 'Roket' },
  { id: 'letters', name: 'AK Harfleri' },
  { id: 'smiley', name: 'Gülen Yüz' },
];

const PIXEL_MAPS: Record<string, string[]> = {
  cat: [
    '....XX....XX....',
    '...XXXX..XXXX...',
    '...XXXXXXXXXX...',
    '..XXXXXXXXXXXX..',
    '..XX..XXXX..XX..',
    '..XXXXXXXXXXXX..',
    '...XXXXXXXXXX...',
    '....XXXXXXXX....',
    '.....XXXXXX.....',
  ],
  rocket: [
    '.......XX.......',
    '......XXXX......',
    '......XXXX......',
    '.....XXXXXX.....',
    '.....X.XX.X.....',
    '.....XXXXXX.....',
    '....XXXXXXXX....',
    '....XXXXXXXX....',
    '...XXX.XX.XXX...',
    '..XXXX....XXXX..',
    '..XXX......XXX..',
  ],
  letters: [
    '..XX......XXXX..',
    '..XXX....XX..X..',
    '..X.X...XX....X.',
    '..X.X...XXXXXX..',
    '..XXX...XX....X.',
    '..X.X...XX....X.',
    '..X.X...XX....X.',
  ],
  smiley: [
    '.....XXXXXX.....',
    '...XXXXXXXXXX...',
    '..XXXXXXXXXXXX..',
    '..XX......XX....',
    '..XX......XX....',
    '..XXXXXXXXXXXX..',
    '..XX.XXXXXX.XX..',
    '...XXXXXXXXXX...',
    '.....XXXXXX.....',
  ],
};

const THEME_COLORS: Record<MarbleConfig['colorTheme'], string[]> = {
  rainbow: ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'],
  ocean: ['#0284c7', '#06b6d4', '#14b8a6', '#38bdf8', '#818cf8', '#67e8f9'],
  lava: ['#ff2e00', '#ff6d00', '#ffaa00', '#ffd000', '#c1121f'],
  pastel: ['#fda4af', '#fdba74', '#fde047', '#86efac', '#7dd3fc', '#c4b5fd'],
  chrome: ['#e2e8f0', '#cbd5e1', '#94a3b8', '#f8fafc', '#64748b'],
  gold: ['#fbbf24', '#f59e0b', '#fde68a', '#d97706', '#fef3c7'],
};

export const PENTATONIC = [
  261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66,
];

function mulberry(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class MarbleSimulation {
  public config: MarbleConfig;
  public marbles: Marble[] = [];
  public time = 0;
  public landedCount = 0;
  public cycleCount = 0;
  public onLand: ((noteIndex: number, x: number) => void) | null = null;

  private rng = mulberry(421337);
  private nextId = 1;
  private targets: { x: number; y: number }[] = [];
  private launchedThisCycle = 0;
  private cycleStart = 0;
  private holdUntil = 0;

  constructor(config: MarbleConfig) {
    this.config = { ...config };
    this.buildTargets();
    this.reset();
  }

  public updateConfig(next: MarbleConfig) {
    const shapeChanged = next.shape !== this.config.shape || next.mode !== this.config.mode;
    const countChanged = next.marbleCount !== this.config.marbleCount;
    this.config = { ...next };
    if (shapeChanged || countChanged) {
      this.buildTargets();
      this.reset();
    }
  }

  private buildTargets() {
    const { shape, marbleCount } = this.config;
    const R = 200; // shape radius in world units
    const targets: { x: number; y: number }[] = [];
    const rand = mulberry(987654);

    if (shape === 'cone' || shape === 'dome') {
      // Tide Cone: phase shift across flights turns a flat disc into a cone/dome
      for (let i = 0; i < marbleCount; i++) {
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * R;
        const x = Math.cos(a) * rr;
        const profile = shape === 'cone' ? 1 - rr / R : Math.sqrt(Math.max(0, 1 - (rr / R) ** 2));
        const y = -profile * R * 0.55 + (rand() - 0.5) * 8;
        targets.push({ x, y });
      }
    } else if (shape === 'galaxy') {
      for (let i = 0; i < marbleCount; i++) {
        const arm = i % 3;
        const t = rand();
        const ang = arm * ((Math.PI * 2) / 3) + t * Math.PI * 3.2;
        const rr = t * R * (0.85 + rand() * 0.3);
        targets.push({
          x: Math.cos(ang) * rr + (rand() - 0.5) * 14,
          y: Math.sin(ang) * rr * 0.62 + (rand() - 0.5) * 14,
        });
      }
    } else if (shape === 'heart') {
      let guard = 0;
      while (targets.length < marbleCount && guard++ < marbleCount * 40) {
        const x = (rand() - 0.5) * 2 * R * 0.95;
        const y = (rand() - 0.5) * 2 * R * 0.9;
        const hx = x / R;
        const hy = -y / R;
        const v = hx * hx + hy * hy - 1;
        const inside = v * v * v - hx * hx * hy * hy * hy <= 0;
        if (inside) targets.push({ x, y });
      }
    } else if (shape === 'ring') {
      for (let i = 0; i < marbleCount; i++) {
        const a = (i / marbleCount) * Math.PI * 2;
        const rr = R * (0.92 + rand() * 0.12);
        targets.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
      }
    } else if (shape === 'sphere') {
      for (let i = 0; i < marbleCount; i++) {
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * R;
        targets.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
      }
    } else {
      // Pixel shapes (cat, rocket, letters, smiley)
      const map = PIXEL_MAPS[shape] || PIXEL_MAPS.cat;
      const rows = map.length;
      const cols = map[0].length;
      const cells: { x: number; y: number }[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (map[r][c] === 'X') {
            cells.push({
              x: (c - cols / 2 + 0.5) * (2 * R) / cols,
              y: (r - rows / 2 + 0.5) * (2 * R) / rows,
            });
          }
        }
      }
      for (let i = 0; i < marbleCount; i++) {
        const cell = cells[Math.floor(rand() * cells.length)];
        targets.push({
          x: cell.x + (rand() - 0.5) * 6,
          y: cell.y + (rand() - 0.5) * 6,
        });
      }
    }

    this.targets = targets;
  }

  public setPixelImageCells(cells: { x: number; y: number }[]) {
    const rand = mulberry(13579);
    const targets: { x: number; y: number }[] = [];
    for (let i = 0; i < this.config.marbleCount; i++) {
      const cell = cells[Math.floor(rand() * cells.length)];
      targets.push({ x: cell.x + (rand() - 0.5) * 6, y: cell.y + (rand() - 0.5) * 6 });
    }
    this.targets = targets;
    this.reset();
  }

  public reset() {
    this.marbles = [];
    this.time = 0;
    this.landedCount = 0;
    this.cycleCount = 0;
    this.launchedThisCycle = 0;
    this.cycleStart = 0;
    this.holdUntil = 0;
    this.rng = mulberry(421337 + this.config.marbleCount * 7 + this.config.shape.length * 131);
    const colors = THEME_COLORS[this.config.colorTheme];
    const r = 7;
    for (let i = 0; i < this.config.marbleCount; i++) {
      const target = this.targets[i % this.targets.length];
      this.marbles.push({
        id: this.nextId++,
        x: 0,
        y: 260,
        vx: 0,
        vy: 0,
        r,
        color: colors[i % colors.length],
        state: 'waiting',
        targetX: target.x,
        targetY: target.y,
        launchAt: 0,
        landedAt: 0,
        noteIndex: i % PENTATONIC.length,
        trail: [],
        bounceCount: 0,
        settleY: target.y,
      });
    }
    this.scheduleLaunches();
  }

  private scheduleLaunches() {
    const interval = 1 / Math.max(1, this.config.launchRate);
    for (let i = 0; i < this.marbles.length; i++) {
      this.marbles[i].launchAt = this.cycleStart + i * interval;
      this.marbles[i].state = 'waiting';
      this.marbles[i].trail.length = 0;
      this.marbles[i].bounceCount = 0;
    }
    this.launchedThisCycle = 0;
  }

  public step(dt: number) {
    this.time += dt;
    const { gravity, flightTime, mode } = this.config;
    const emitterX = 0;
    const emitterY = 260;

    // Check if all marbles landed/settled and hold time passed → new cycle
    const allDone = this.marbles.every((m) => m.state === 'landed' || m.state === 'settled');
    if (allDone && this.time > this.holdUntil) {
      this.cycleCount++;
      this.cycleStart = this.time;
      this.landedCount = 0;
      this.scheduleLaunches();
      this.holdUntil = this.time + this.config.marbleCount / Math.max(1, this.config.launchRate) + flightTime + 2.2;
      return;
    }
    if (allDone && this.holdUntil === 0) {
      this.holdUntil = this.time + 2.2;
    }

    for (const m of this.marbles) {
      if (m.state === 'waiting') {
        if (this.time >= m.launchAt) {
          m.state = 'flying';
          m.x = emitterX + (this.rng() - 0.5) * 10;
          m.y = emitterY;
          if (mode === 'parabola') {
            // True ballistic velocity to land exactly on target after flightTime
            const T = Math.max(0.3, flightTime);
            m.vx = (m.targetX - m.x) / T;
            m.vy = (m.targetY - m.y - 0.5 * gravity * T * T) / T;
          } else {
            // Pixel mode: drop from above target with slight horizontal drift
            m.x = m.targetX + (this.rng() - 0.5) * 30;
            m.y = m.targetY - 320 - this.rng() * 120;
            m.vx = (m.targetX - m.x) * 0.6;
            m.vy = 0;
          }
          this.launchedThisCycle++;
        }
        continue;
      }

      if (m.state === 'flying') {
        m.vy += gravity * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;

        if (this.config.trails) {
          m.trail.push({ x: m.x, y: m.y });
          if (m.trail.length > 14) m.trail.shift();
        }

        if (mode === 'parabola') {
          const dx = m.x - m.targetX;
          const dy = m.y - m.targetY;
          if (dx * dx + dy * dy < 64 || (m.vy > 0 && m.y >= m.targetY)) {
            m.state = 'landed';
            m.x = m.targetX;
            m.y = m.targetY;
            m.vx = 0;
            m.vy = 0;
            m.landedAt = this.time;
            this.landedCount++;
            if (this.onLand) this.onLand(m.noteIndex, m.x);
          }
        } else {
          // Pixel mode: bounce on cell floor until settled
          if (m.y >= m.settleY && m.vy > 0) {
            m.y = m.settleY;
            m.vy = -m.vy * 0.42;
            m.vx *= 0.6;
            m.bounceCount++;
            if (m.bounceCount === 1 && this.onLand) this.onLand(m.noteIndex, m.x);
            if (Math.abs(m.vy) < 26 || m.bounceCount > 5) {
              m.state = 'settled';
              m.vy = 0;
              m.vx = 0;
              this.landedCount++;
            }
          }
        }
      }
    }
  }

  public get progress(): number {
    if (this.marbles.length === 0) return 0;
    return this.landedCount / this.marbles.length;
  }
}
