import { Arena, type ArenaShape } from './arena';
import { audio, type PopSound } from './audio';
import { createMachine, type Machine, type MachineId, type Sfx } from './machines';
import { collidePart, hit } from './parts';
import { RNG } from './rng';
import {
  ballSprite,
  paintBackdrop,
  paintMaterial,
  PALETTES,
  rgba,
  type Backdrop,
  type BallStyle,
  type Effect,
  type RamStyle,
} from './styles';

export type BurstMode = 'fit' | 'count' | 'time';

export interface CrusherConfig {
  machine: MachineId;
  arena: ArenaShape;
  ballR: number;
  gravity: number;
  speed: number;
  bounce: number;
  startBalls: number;
  splitInto: number;
  burstMode: BurstMode;
  burstCount: number;
  burstTime: number;
  sensitivity: number; // 0..1, sıkışmış topun ezilme hassasiyeti
  spin: number; // şekilli arenaların tambur dönüş hızı (rad/s)
  ballStyle: BallStyle;
  palette: string;
  ramStyle: RamStyle;
  ramColor: string;
  wallColor: string;
  backdrop: Backdrop;
  effect: Effect;
  sound: PopSound;
  machineSound: boolean;
  title: string;
  watermark: string;
  showCounter: boolean;
  showSquash: boolean; // sıkışan toplarda yassılaşma + stres halkası
  seed: number;
  teamColors: [string, string];
  ballImage: HTMLImageElement | null;
  bgImage: HTMLImageElement | null;
}

export const defaultConfig = (over: Partial<CrusherConfig> = {}): CrusherConfig => ({
  machine: 'press',
  arena: 'Ring',
  ballR: 9,
  gravity: 1700,
  speed: 1,
  bounce: 0.82,
  startBalls: 1,
  splitInto: 2,
  burstMode: 'fit',
  burstCount: 1024,
  burstTime: 30,
  sensitivity: 0.5,
  spin: 0.42,
  ballStyle: 'Glossy',
  palette: 'Candy',
  ramStyle: 'Steel',
  ramColor: '#ff4d8d',
  wallColor: '#e2e8f0',
  backdrop: 'Factory',
  effect: 'Confetti',
  sound: 'Pop',
  machineSound: true,
  title: '{target} topa ulaşır mı?',
  watermark: '@kanaliniz',
  showCounter: true,
  showSquash: true,
  seed: 12345,
  teamColors: ['#ef233c', '#3a86ff'],
  ballImage: null,
  bgImage: null,
  ...over,
});

const MAX = 6000;
const SUB = 8;
const DT = 1 / 60;
const MAXP = 5500;

export interface CrusherStats {
  balls: number;
  crushes: number;
  squeezing: number;
  time: number;
  state: 'run' | 'burst' | 'done';
  target: number;
  fill: number; // 0..1 (platform kapasitesine göre normalize edilmiş doluluk)
  rawFill: number; // ham alan oranı
  pressureBar: number;
  tonnage: number;
  machineCode: string;
  burstAt: number | null;
  burstBalls: number | null;
  burstReason: 'full' | 'count' | 'time' | null;
  firstCrushAt: number | null;
  teams: [number, number];
}

interface Fragment {
  pts: [number, number][];
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  w: number;
}

export class CrusherSim {
  readonly W = 1080;
  readonly H = 1920;
  readonly cx = 540;
  readonly cy = 1090;
  readonly R = 430;
  cfg: CrusherConfig;
  arena!: Arena;
  machine!: Machine;
  rng!: RNG;
  muted = false;

  n = 0;
  x = new Float32Array(MAX);
  y = new Float32Array(MAX);
  vx = new Float32Array(MAX);
  vy = new Float32Array(MAX);
  col = new Uint8Array(MAX);
  sq = new Uint8Array(MAX);
  sqNx = new Float32Array(MAX);
  sqNy = new Float32Array(MAX);
  dead = new Uint8Array(MAX);
  crushNx = new Float32Array(MAX);
  crushNy = new Float32Array(MAX);
  crushTeam = new Int8Array(MAX);
  ox = new Float32Array(MAX);
  oy = new Float32Array(MAX);
  cp = new Int16Array(MAX);
  cnx = new Float32Array(MAX);
  cny = new Float32Array(MAX);

  // uzamsal hash ızgarası
  private cell = 18;
  private gx0 = 0;
  private gy0 = 0;
  private gw = 0;
  private gh = 0;
  private cellStart = new Int32Array(1);
  private cellCount = new Int32Array(1);
  private cellFill = new Int32Array(1);
  private sorted = new Int32Array(MAX);
  private ballCell = new Int32Array(MAX);

  t = 0;
  mt = 0;
  crushes = 0;
  squeezingNow = 0;
  firstCrushAt: number | null = null;
  state: 'run' | 'burst' | 'done' = 'run';
  burstAt: number | null = null;
  burstBalls: number | null = null;
  burstReason: 'full' | 'count' | 'time' | null = null;
  target = 1500;
  shake = 0;
  flash = 0;
  fragments: Fragment[] = [];
  private pending = 0;
  private crushList: number[] = [];
  private lastPopFrame = -1;
  private scanCursor = 0;

  // parçacıklar
  pn = 0;
  px = new Float32Array(MAXP);
  py = new Float32Array(MAXP);
  pvx = new Float32Array(MAXP);
  pvy = new Float32Array(MAXP);
  plife = new Float32Array(MAXP);
  pmax = new Float32Array(MAXP);
  psize = new Float32Array(MAXP);
  prot = new Float32Array(MAXP);
  ptype = new Uint8Array(MAXP);
  pcol: string[] = new Array(MAXP).fill('#fff');

  onBurst?: (s: CrusherStats) => void;

  constructor(cfg: CrusherConfig) {
    this.cfg = cfg;
    this.reset();
  }

  colors() {
    return PALETTES[this.cfg.palette] ?? PALETTES.Candy;
  }

  colorOf(i: number) {
    const c = this.col[i];
    if (c >= 100) return this.cfg.teamColors[c - 100];
    const p = this.colors();
    return p[c % p.length];
  }

  private rawFill() {
    return (this.n * Math.PI * this.cfg.ballR * this.cfg.ballR) / this.arena.area;
  }

  private normFill() {
    const denom = Math.max(0.22, this.machine?.capacity ?? 0.6);
    return Math.min(1, this.rawFill() / denom);
  }

  reset(cfg?: CrusherConfig) {
    if (cfg) this.cfg = cfg;
    const c = this.cfg;
    this.rng = new RNG(c.seed);
    this.arena = new Arena(c.arena, this.cx, this.cy, this.R);
    this.machine = createMachine(c.machine, {
      arena: this.arena,
      cx: this.cx,
      cy: this.cy,
      R: this.R,
      ballR: c.ballR,
      sfx: (k, i, p) => this.sfx(k, i, p),
      getFill: () => this.normFill(),
      spark: (x, y, cnt = 8) => {
        if (this.muted || this.state !== 'run') return;
        for (let k = 0; k < cnt; k++) {
          const a = this.rng.range(-Math.PI, Math.PI);
          const sp = this.rng.range(240, 780);
          this.spawnP(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 120, 1, this.rng.range(0.18, 0.42), this.rng.range(2, 3.8), this.rng.next() > 0.4 ? '#ffd166' : '#ff9f1c');
        }
      },
      exhaust: (x, y, vx, vy) => {
        if (this.muted || this.state !== 'run') return;
        for (let k = 0; k < 5; k++) {
          this.spawnP(
            x + this.rng.range(-6, 6),
            y + this.rng.range(-6, 6),
            vx * this.rng.range(0.6, 1.3) + this.rng.range(-40, 40),
            vy * this.rng.range(0.6, 1.3) + this.rng.range(-40, 40),
            4,
            this.rng.range(0.35, 0.7),
            this.rng.range(10, 18),
            'rgba(220,232,244,0.34)',
          );
        }
      },
    });
    this.cell = Math.max(8, c.ballR * 2);
    this.gx0 = this.cx - this.R * 1.25;
    this.gy0 = this.cy - this.R * 1.25;
    this.gw = Math.ceil((this.R * 2.5) / this.cell) + 1;
    this.gh = Math.ceil((this.R * 2.5) / this.cell) + 1;
    this.cellStart = new Int32Array(this.gw * this.gh + 1);
    this.cellCount = new Int32Array(this.gw * this.gh);
    this.cellFill = new Int32Array(this.gw * this.gh);
    this.n = 0;
    this.t = 0;
    this.mt = 0;
    this.crushes = 0;
    this.squeezingNow = 0;
    this.firstCrushAt = null;
    this.state = 'run';
    this.burstAt = null;
    this.burstBalls = null;
    this.burstReason = null;
    this.fragments = [];
    this.pn = 0;
    this.shake = 0;
    this.flash = 0;
    this.pending = 0;
    this.lastPopFrame = -1;
    this.scanCursor = 0;

    // Hedef sayı: platform kapasitesinin hemen üstü ("neredeyse ulaşıyordu!" etkisi)
    const cap = (this.arena.area * this.machine.capacity) / (Math.PI * c.ballR * c.ballR);
    this.target = c.burstMode === 'count' ? c.burstCount : Math.max(50, Math.ceil((cap * 1.05) / 50) * 50);

    // Makineyi başlangıç pozuna al ve hızları sıfırla
    this.machine.update(0);
    for (const p of this.machine.parts) {
      p.started = false;
      p.commit(DT / SUB);
    }
    for (let k = 0; k < c.startBalls; k++) {
      const hint = this.machine.spawn ?? [this.cx, this.cy + this.R * 0.3];
      const pt = this.findFreeNear(
        hint[0] + this.rng.range(-0.08, 0.08) * this.R,
        hint[1] + this.rng.range(-0.05, 0.05) * this.R,
        80,
        true,
      );
      if (!pt) break;
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(70, 200);
      this.addBall(pt[0], pt[1], Math.cos(a) * sp, Math.sin(a) * sp, c.machine === 'takeover' ? 100 + (k % 2) : this.rng.int(0, 5));
    }
  }

  private sfx(k: Sfx, intensity = 1, pan = 0) {
    if (this.muted || !this.cfg.machineSound || this.state !== 'run') return;
    if (k === 'clank') {
      audio.clank(intensity * 0.85, pan);
      this.shake = Math.max(this.shake, 4.5 * intensity);
    } else if (k === 'hiss') audio.hiss(0.35, intensity);
    else if (k === 'tick') audio.tick();
    else if (k === 'whoosh') audio.whoosh();
    else if (k === 'snap') {
      audio.clank(0.65, pan);
      this.shake = Math.max(this.shake, 3);
    }
  }

  addBall(x: number, y: number, vx: number, vy: number, col: number) {
    if (this.n >= MAX) return -1;
    const i = this.n++;
    this.x[i] = x; this.y[i] = y;
    this.vx[i] = vx; this.vy[i] = vy;
    this.col[i] = col;
    this.sq[i] = 0;
    this.sqNx[i] = 0; this.sqNy[i] = 1;
    this.dead[i] = 0;
    return i;
  }

  private removeBall(i: number) {
    const last = --this.n;
    if (i !== last) {
      this.x[i] = this.x[last]; this.y[i] = this.y[last];
      this.vx[i] = this.vx[last]; this.vy[i] = this.vy[last];
      this.col[i] = this.col[last];
      this.sq[i] = this.sq[last];
      this.sqNx[i] = this.sqNx[last]; this.sqNy[i] = this.sqNy[last];
      this.dead[i] = this.dead[last];
      this.crushNx[i] = this.crushNx[last]; this.crushNy[i] = this.crushNy[last];
      this.crushTeam[i] = this.crushTeam[last];
    }
  }

  // ---------------- uzamsal ızgara ----------------
  private buildGrid() {
    const { gw, gh, cell, gx0, gy0 } = this;
    const cc = this.cellCount;
    cc.fill(0);
    for (let i = 0; i < this.n; i++) {
      const ix = Math.floor((this.x[i] - gx0) / cell);
      const iy = Math.floor((this.y[i] - gy0) / cell);
      if (ix < 0 || iy < 0 || ix >= gw || iy >= gh) {
        this.ballCell[i] = -1;
        continue;
      }
      const c = iy * gw + ix;
      this.ballCell[i] = c;
      cc[c]++;
    }
    const cs = this.cellStart;
    let acc = 0;
    const total = gw * gh;
    for (let c = 0; c < total; c++) {
      cs[c] = acc;
      acc += cc[c];
    }
    cs[total] = acc;
    const fill = this.cellFill;
    fill.fill(0);
    for (let i = 0; i < this.n; i++) {
      const c = this.ballCell[i];
      if (c < 0) continue;
      this.sorted[cs[c] + fill[c]++] = i;
    }
  }

  /** (x,y) noktasına yeni bir top çakışmadan, makineye ve duvara değmeden sığar mı? */
  fits(x: number, y: number, extraFrom: number) {
    const r = this.cfg.ballR;
    if (this.state === 'run' && this.arena.sdf(x, y) < r * 1.04) return false;
    const parts = this.machine.parts;
    for (let pi = 0; pi < parts.length; pi++) {
      if (collidePart(parts[pi], x, y, r * 1.08)) return false;
    }
    const d2min = (2 * r * 1.01) ** 2;
    const ix = Math.floor((x - this.gx0) / this.cell);
    const iy = Math.floor((y - this.gy0) / this.cell);
    for (let jy = iy - 1; jy <= iy + 1; jy++) {
      if (jy < 0 || jy >= this.gh) continue;
      for (let jx = ix - 1; jx <= ix + 1; jx++) {
        if (jx < 0 || jx >= this.gw) continue;
        const c = jy * this.gw + jx;
        const end = this.cellStart[c + 1];
        for (let k = this.cellStart[c]; k < end; k++) {
          const j = this.sorted[k];
          if (j >= this.n || this.dead[j]) continue;
          const dx = this.x[j] - x, dy = this.y[j] - y;
          if (dx * dx + dy * dy < d2min) return false;
        }
      }
    }
    for (let j = extraFrom; j < this.n; j++) {
      const dx = this.x[j] - x, dy = this.y[j] - y;
      if (dx * dx + dy * dy < d2min) return false;
    }
    return true;
  }

  private findFreeNear(nx: number, ny: number, tries: number, rebuild = false, extraFrom?: number): [number, number] | null {
    if (rebuild) this.buildGrid();
    const from = extraFrom ?? this.n;
    const r = this.cfg.ballR;
    for (let k = 0; k < tries; k++) {
      const spread = r * (2.1 + k * 0.65);
      const a = this.rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(this.rng.next()) * spread;
      const x = nx + Math.cos(a) * rad;
      const y = ny + Math.sin(a) * rad;
      if (this.fits(x, y, from)) return [x, y];
    }
    return null;
  }

  /**
   * Deterministik tam ızgara boşluk taraması:
   * Platformda GERÇEKTEN tek bir top bile sığacak yer kalmadığından emin olur;
   * şanssız rastgele deneme yüzünden erken patlamayı önler!
   */
  private findFreeFullScan(extraFrom: number): [number, number] | null {
    const { gw, gh, cell, gx0, gy0 } = this;
    const total = gw * gh;
    const step = 1;
    for (let off = 0; off < total; off += step) {
      const idx = (this.scanCursor + off) % total;
      // dolu hücrede sığma ihtimali düşük olsa da alt-ofsetleri kontrol et
      if (this.cellCount[idx] >= 2) continue;
      const ix = idx % gw;
      const iy = (idx / gw) | 0;
      const bx = gx0 + (ix + 0.5) * cell;
      const by = gy0 + (iy + 0.5) * cell;
      if (this.arena.sdf(bx, by) < this.cfg.ballR * 1.04) continue;
      if (this.fits(bx, by, extraFrom)) {
        this.scanCursor = (idx + 7) % total;
        return [bx, by];
      }
    }
    return null;
  }

  // ---------------- FİZİK ADIMI (PBD + ÇİFT KİLİTLİ SIKIŞMA) ----------------
  step() {
    const c = this.cfg;
    const h = DT / SUB;
    const r = c.ballR;
    const r2 = 2 * r;
    const r2sq = r2 * r2;
    const maxV = (r * 0.8) / h;
    const eWall = c.bounce;
    const ePart = 0.3;
    // Hassasiyete göre kalan gömülme (residual squeeze) eşiği:
    // sensitivity 0 (sert): 0.40r, 0.5 (normal): 0.25r, 1 (yumuşak): 0.14r
    const residualThresh = r * (0.40 - 0.26 * c.sensitivity);
    const nrm = { x: 0, y: 0 };
    const running = this.state === 'run';
    const parts = this.machine.parts;
    const ITER = 3;
    this.crushList.length = 0;

    for (let s = 0; s < SUB; s++) {
      if (running) {
        this.mt += h * c.speed;
        if (this.arena.shape !== 'Ring' && c.spin) {
          this.arena.setRot(this.arena.rot + c.spin * h);
        }
      }
      this.machine.update(this.mt);
      for (let pi = 0; pi < parts.length; pi++) parts[pi].commit(h);

      // 1) Tahmin (yarı-örtük entegrasyon)
      for (let i = 0; i < this.n; i++) {
        let vx = this.vx[i] * 0.99985;
        let vy = this.vy[i] * 0.99985 + c.gravity * h;
        const sp2 = vx * vx + vy * vy;
        if (sp2 > maxV * maxV) {
          const k = maxV / Math.sqrt(sp2);
          vx *= k; vy *= k;
        }
        this.vx[i] = vx; this.vy[i] = vy;
        this.ox[i] = this.x[i]; this.oy[i] = this.y[i];
        this.x[i] += vx * h;
        this.y[i] += vy * h;
        this.cp[i] = -1;
      }

      // 2) Kısıt projeksiyonları (top-top, makine, duvar)
      this.buildGrid();
      const { gw, gh } = this;
      for (let it = 0; it < ITER; it++) {
        // top-top ayrıştırma
        for (let i = 0; i < this.n; i++) {
          const ci = this.ballCell[i];
          if (ci < 0) continue;
          const ix = ci % gw, iy = (ci / gw) | 0;
          for (let jy = iy - 1; jy <= iy + 1; jy++) {
            if (jy < 0 || jy >= gh) continue;
            for (let jx = ix - 1; jx <= ix + 1; jx++) {
              if (jx < 0 || jx >= gw) continue;
              const cc = jy * gw + jx;
              const end = this.cellStart[cc + 1];
              for (let k = this.cellStart[cc]; k < end; k++) {
                const j = this.sorted[k];
                if (j <= i) continue;
                let dx = this.x[j] - this.x[i];
                let dy = this.y[j] - this.y[i];
                let d2 = dx * dx + dy * dy;
                if (d2 >= r2sq) continue;
                if (d2 < 1e-8) {
                  dx = this.rng.range(-0.01, 0.01);
                  dy = 0.01;
                  d2 = dx * dx + dy * dy;
                }
                const d = Math.sqrt(d2);
                const ov = ((r2 - d) * 0.5) / d;
                dx *= ov; dy *= ov;
                this.x[i] -= dx; this.y[i] -= dy;
                this.x[j] += dx; this.y[j] += dy;
              }
            }
          }
        }

        // makine parçaları (konumsal itme + Coulomb yüzey sürtünmesi)
        for (let i = 0; i < this.n; i++) {
          for (let pi = 0; pi < parts.length; pi++) {
            const p = parts[pi];
            const bdx = this.x[i] - p.x, bdy = this.y[i] - p.y, bl = p.br + r;
            if (bdx * bdx + bdy * bdy > bl * bl) continue;
            if (!collidePart(p, this.x[i], this.y[i], r)) continue;
            const nx = hit.nx, ny = hit.ny, pen = hit.pen;
            if (it === 0) {
              this.cp[i] = pi; this.cnx[i] = nx; this.cny[i] = ny;
            }
            this.x[i] += nx * pen;
            this.y[i] += ny * pen;
            if (p.vx !== 0 || p.vy !== 0 || p.w !== 0) {
              const vpx = p.vx - p.w * (hit.cy - p.y);
              const vpy = p.vy + p.w * (hit.cx - p.x);
              const tx = -ny, ty = nx;
              const slip = (this.x[i] - this.ox[i] - vpx * h) * tx + (this.y[i] - this.oy[i] - vpy * h) * ty;
              const lim = 0.62 * pen;
              const corr = Math.abs(slip) < lim ? slip : Math.sign(slip) * 0.48 * pen;
              this.x[i] -= corr * tx;
              this.y[i] -= corr * ty;
            }
          }
        }

        // duvarlar her zaman kazanır: platform patlayana kadar tek bir top bile dışarı çıkamaz!
        if (this.state === 'run') this.wallsPos(r, nrm);
      }

      // 3) ÇİFT KİLİTLİ GERÇEK SIKIŞMA TESPİTİ (Post-Projection Residual + Bilateral Pinch)
      // Tüm PBD iterasyonları bittikten sonra hâlâ makine parçasının içinde gömülü kalan
      // VE zıt yönde (duvar / ikinci parça / sıkışmış top yığını) gerçek desteği olan
      // toplar sıkışmış sayılır! Açık havada hızlı darbe yiyen topun residualPen'i = 0'dır,
      // bu yüzden ASLA sıkışmadan patlamaz!
      if (running && c.speed > 0.001) {
        for (let i = 0; i < this.n; i++) {
          if (this.dead[i]) continue;
          const bx = this.x[i], by = this.y[i];
          let maxPen = 0;
          let maxPi = -1;
          let pnx = 0, pny = 0;
          let pTeam = -1;
          let activePress = false;
          let anyPartCount = 0;

          // 3a) Kalan makine gömülmesini ölç
          for (let pi = 0; pi < parts.length; pi++) {
            const p = parts[pi];
            const bdx = bx - p.x, bdy = by - p.y, bl = p.br + r + 1.5;
            if (bdx * bdx + bdy * bdy > bl * bl) continue;
            if (!collidePart(p, bx, by, r)) continue;
            anyPartCount++;
            const vpx = p.vx - p.w * (hit.cy - p.y);
            const vpy = p.vy + p.w * (hit.cx - p.x);
            const approach = vpx * hit.nx + vpy * hit.ny;
            const moving = p.vx !== 0 || p.vy !== 0 || p.w !== 0;
            // hareketli yaklaşma VEYA makine dwell (dip basma) anında derin tutma
            if (hit.pen > maxPen) {
              maxPen = hit.pen;
              maxPi = pi;
              pnx = hit.nx;
              pny = hit.ny;
              pTeam = p.team;
              activePress = (moving && approach > 4) || hit.pen > r * 0.52;
            }
          }

          let trulyPinched = false;
          if (maxPi >= 0 && maxPen > residualThresh && activePress) {
            // 3b) Karşıt destek (bilateral pinch) ara: dot(n_part, n_opp) < -0.35
            // Kontrol 1: Arena duvarı
            const wd = this.arena.sdf(bx, by);
            if (wd <= r + 1.8) {
              this.arena.normal(bx, by, nrm);
              if (pnx * nrm.x + pny * nrm.y < -0.35) trulyPinched = true;
            }

            // Kontrol 2: İkinci bir makine parçası (makas, çene, dişli, örs, karşıt pres)
            if (!trulyPinched && (anyPartCount >= 2 || parts.length >= 2)) {
              for (let pi = 0; pi < parts.length; pi++) {
                if (pi === maxPi) continue;
                const p2 = parts[pi];
                const bdx = bx - p2.x, bdy = by - p2.y, bl = p2.br + r + 2.5;
                if (bdx * bdx + bdy * bdy > bl * bl) continue;
                if (collidePart(p2, bx, by, r + 2.0)) {
                  if (pnx * hit.nx + pny * hit.ny < -0.32) {
                    trulyPinched = true;
                    break;
                  }
                }
              }
            }

            // Kontrol 3: Zıt yönde sıkışmış top kalabalığı (zincirleme ezilme)
            if (!trulyPinched) {
              const ci = this.ballCell[i];
              if (ci >= 0) {
                const ix = ci % gw, iy = (ci / gw) | 0;
                for (let jy = iy - 1; jy <= iy + 1 && !trulyPinched; jy++) {
                  if (jy < 0 || jy >= gh) continue;
                  for (let jx = ix - 1; jx <= ix + 1 && !trulyPinched; jx++) {
                    if (jx < 0 || jx >= gw) continue;
                    const cc = jy * gw + jx;
                    const end = this.cellStart[cc + 1];
                    for (let k = this.cellStart[cc]; k < end; k++) {
                      const j = this.sorted[k];
                      if (j === i) continue;
                      const dx = bx - this.x[j], dy = by - this.y[j];
                      const d2 = dx * dx + dy * dy;
                      if (d2 >= r2sq || d2 < 1e-8) continue;
                      const d = Math.sqrt(d2);
                      const ov = r2 - d;
                      if (ov > r * 0.12) {
                        // komşunun i'ye uyguladığı normal = (dx/d, dy/d)
                        const dot = (pnx * dx + pny * dy) / d;
                        if (dot < -0.38) {
                          trulyPinched = true;
                          break;
                        }
                      }
                    }
                  }
                }
              }
            }
          }

          if (trulyPinched) {
            this.sq[i] = Math.min(255, this.sq[i] + 1);
            this.sqNx[i] = pnx;
            this.sqNy[i] = pny;
            if (this.sq[i] >= 3) {
              this.dead[i] = 1;
              this.crushNx[i] = pnx;
              this.crushNy[i] = pny;
              this.crushTeam[i] = pTeam;
              this.crushList.push(i);
            }
          } else if (this.sq[i] > 0) {
            this.sq[i]--;
          }
        }
      } else {
        for (let i = 0; i < this.n; i++) this.sq[i] = 0;
      }

      // 4) Gerçek yer değiştirmeden hız türetme + esnek sekme
      const inv = 1 / h;
      for (let i = 0; i < this.n; i++) {
        const ux = this.vx[i], uy = this.vy[i];
        let vx = (this.x[i] - this.ox[i]) * inv;
        let vy = (this.y[i] - this.oy[i]) * inv;
        if (this.state === 'run') {
          const d = this.arena.sdf(this.x[i], this.y[i]);
          if (d < r + 0.5) {
            this.arena.normal(this.x[i], this.y[i], nrm);
            const pre = ux * nrm.x + uy * nrm.y;
            if (pre < -60) {
              const vn = vx * nrm.x + vy * nrm.y;
              const want = -eWall * pre;
              if (vn < want) {
                vx += (want - vn) * nrm.x;
                vy += (want - vn) * nrm.y;
              }
            }
            if (this.arena.shape !== 'Ring' && c.spin) {
              // dönen şekilli tambur duvarındaki topları sürükleyerek ceplerden kurtarır
              const wx = -c.spin * (this.y[i] - this.cy);
              const wy = c.spin * (this.x[i] - this.cx);
              const tx = -nrm.y, ty = nrm.x;
              const dv = ((wx - vx) * tx + (wy - vy) * ty) * 0.3;
              vx += dv * tx;
              vy += dv * ty;
            }
          }
        }
        const pi = this.cp[i];
        if (pi >= 0) {
          const p = parts[pi];
          const nx = this.cnx[i], ny = this.cny[i];
          const vpx = p.vx - p.w * (this.y[i] - p.y);
          const vpy = p.vy + p.w * (this.x[i] - p.x);
          const pre = (ux - vpx) * nx + (uy - vpy) * ny;
          if (pre < -30) {
            const vn = (vx - vpx) * nx + (vy - vpy) * ny;
            const want = -ePart * pre;
            if (vn < want) {
              vx += (want - vn) * nx;
              vy += (want - vn) * ny;
            }
          }
        }
        this.vx[i] = vx;
        this.vy[i] = vy;
      }
    }

    // o an sıkışmakta olan (henüz patlamamış) top sayısını güncelle
    let sqCnt = 0;
    for (let i = 0; i < this.n; i++) if (this.sq[i] > 0) sqCnt++;
    this.squeezingNow = sqCnt;

    this.t += DT;
    if (running) {
      this.processCrushes();
      this.checkBurst();
    } else {
      this.updateBurst();
    }
    this.updateParticles();
    this.shake *= 0.85;
    this.flash *= 0.88;
  }

  private wallsPos(r: number, nrm: { x: number; y: number }) {
    const A = this.arena;
    for (let i = 0; i < this.n; i++) {
      const d = A.sdf(this.x[i], this.y[i]);
      if (d >= r) continue;
      A.normal(this.x[i], this.y[i], nrm);
      const pen = r - d;
      this.x[i] += nrm.x * pen;
      this.y[i] += nrm.y * pen;
    }
  }

  private processCrushes() {
    if (!this.crushList.length) return;
    const c = this.cfg;
    const r = c.ballR;
    const items = this.crushList.map((i) => ({
      i,
      x: this.x[i],
      y: this.y[i],
      nx: this.crushNx[i],
      ny: this.crushNy[i],
      team: this.crushTeam[i],
      col: this.col[i],
    }));
    items.sort((a, b) => b.i - a.i);
    for (const it of items) this.removeBall(it.i);
    this.buildGrid();
    const baseN = this.n;
    let failed = 0;
    const curFrame = Math.floor(this.t * 60);

    for (const it of items) {
      this.crushes++;
      if (this.firstCrushAt === null) this.firstCrushAt = this.t;
      if (!this.muted) this.emit(it.x, it.y, this.colorFor(it.col));
      if (!this.muted && this.lastPopFrame !== curFrame) {
        audio.pop(c.sound, 1 + Math.min(0.65, this.n / 3600), Math.max(-1, Math.min(1, (it.x - this.cx) / this.R)));
        this.lastPopFrame = curFrame;
      }
      const takeover = c.machine === 'takeover' && it.team >= 0;
      for (let k = 0; k < c.splitInto; k++) {
        // 1) Önce sıkışma noktasının hemen dışındaki boşluk
        let pt = this.findFreeNear(it.x + it.nx * r * 1.8, it.y + it.ny * r * 1.8, 28, false, baseN);
        // 2) Olmazsa arenada hızlı rastgele arama
        if (!pt) {
          for (let tr = 0; tr < 48 && !pt; tr++) {
            const q = this.arena.randomPoint(() => this.rng.next(), r * 1.12);
            if (q && this.fits(q[0], q[1], baseN)) pt = q;
          }
        }
        // 3) O da olmazsa deterministik tam ızgara taraması (gerçekten hiç yer yok mu?)
        if (!pt) {
          pt = this.findFreeFullScan(baseN);
        }
        if (!pt) {
          failed++;
          continue;
        }
        const a = Math.atan2(it.ny, it.nx) + this.rng.range(-1.2, 1.2);
        const sp = this.rng.range(240, 500);
        const col = takeover
          ? 100 + it.team
          : c.machine === 'takeover'
            ? it.col
            : this.rng.int(0, 5);
        this.addBall(pt[0], pt[1], Math.cos(a) * sp, Math.sin(a) * sp, col);
      }
    }
    if (failed > 0) this.pending += failed;
  }

  private colorFor(col: number) {
    if (col >= 100) return this.cfg.teamColors[col - 100];
    const p = this.colors();
    return p[col % p.length];
  }

  private checkBurst() {
    const c = this.cfg;
    const rf = this.rawFill();
    // Platform artık yeni topu fiziksel olarak sığdıramıyor!
    if (this.pending > 0 || rf > 0.87 || this.n >= MAX - 10) {
      this.burst('full');
      return;
    }
    if (c.burstMode === 'count' && this.n >= c.burstCount) {
      this.burst('count');
      return;
    }
    if (c.burstMode === 'time' && this.t >= c.burstTime) {
      this.burst('time');
    }
  }

  burst(reason: 'full' | 'count' | 'time' = 'full') {
    if (this.state !== 'run') return;
    this.state = 'burst';
    (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
    this.burstAt = this.t;
    this.burstBalls = this.n;
    this.burstReason = reason;
    this.shake = 48;
    this.flash = 1;
    if (!this.muted) audio.burst();

    // Zırhlı duvarı 36 çelik parçaya bölüp fırlat
    const pts = this.arena.worldPts();
    const nFrag = 36;
    const per = Math.max(2, Math.floor(pts.length / nFrag));
    for (let k = 0; k < pts.length; k += per) {
      const seg: [number, number][] = [];
      for (let j = 0; j <= per; j++) seg.push(pts[(k + j) % pts.length]);
      const mx = seg.reduce((a, p) => a + p[0], 0) / seg.length;
      const my = seg.reduce((a, p) => a + p[1], 0) / seg.length;
      const dx = mx - this.cx, dy = my - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const sp = this.rng.range(560, 1420);
      this.fragments.push({
        pts: seg.map(([x, y]) => [x - mx, y - my]),
        x: mx, y: my,
        vx: (dx / d) * sp,
        vy: (dy / d) * sp - 340,
        a: 0,
        w: this.rng.range(-7.5, 7.5),
      });
    }
    // Basınç boşalması: tüm toplar merkezden dışarı şiddetle savrulur
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - this.cx, dy = this.y[i] - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const k = (0.35 + (d / this.R) * 0.95) * this.rng.range(680, 1450);
      this.vx[i] += (dx / d) * k;
      this.vy[i] += (dy / d) * k - 280;
    }
    if (!this.muted) {
      for (let k = 0; k < 7; k++) {
        this.spawnP(this.cx, this.cy, 0, 0, 2, 0.75 + k * 0.14, 30 + k * 38, k % 2 ? '#ffd166' : '#ffffff');
      }
      for (let k = 0; k < 220; k++) {
        const a = this.rng.range(0, Math.PI * 2);
        const sp = this.rng.range(380, 1750);
        const pp = pts[Math.floor(this.rng.next() * pts.length)];
        this.spawnP(pp[0], pp[1], Math.cos(a) * sp, Math.sin(a) * sp, 1, this.rng.range(0.35, 1.05), this.rng.range(2.5, 5), k % 3 ? '#ffd166' : '#ff5a36');
      }
      for (let k = 0; k < 28; k++) {
        const pp = pts[Math.floor(this.rng.next() * pts.length)];
        const a = Math.atan2(pp[1] - this.cy, pp[0] - this.cx);
        this.spawnP(pp[0], pp[1], Math.cos(a) * this.rng.range(120, 380), Math.sin(a) * this.rng.range(120, 380), 4, this.rng.range(0.6, 1.3), this.rng.range(22, 42), 'rgba(200,205,212,0.42)');
      }
    }
    this.onBurst?.(this.stats());
  }

  private updateBurst() {
    for (const f of this.fragments) {
      f.vy += this.cfg.gravity * DT;
      f.x += f.vx * DT;
      f.y += f.vy * DT;
      f.a += f.w * DT;
    }
    for (let i = this.n - 1; i >= 0; i--) {
      if (this.y[i] > this.H + 120 || this.x[i] < -220 || this.x[i] > this.W + 220) {
        this.removeBall(i);
      }
    }
    if (this.state === 'burst' && this.burstAt !== null && this.t - this.burstAt > 3.6) {
      this.state = 'done';
    }
  }

  // ---------------- parçacıklar ----------------
  private spawnP(x: number, y: number, vx: number, vy: number, type: number, life: number, size: number, col: string) {
    if (this.pn >= MAXP) return;
    const i = this.pn++;
    this.px[i] = x; this.py[i] = y; this.pvx[i] = vx; this.pvy[i] = vy;
    this.ptype[i] = type; this.plife[i] = life; this.pmax[i] = life; this.psize[i] = size;
    this.prot[i] = this.rng.range(0, 6.28); this.pcol[i] = col;
  }

  private emit(x: number, y: number, col: string) {
    const e = this.cfg.effect;
    const R = () => this.rng.next();
    const burstDir = (n: number, sp0: number, sp1: number, type: number, life: number, size: number, c: string | (() => string)) => {
      for (let k = 0; k < n; k++) {
        const a = R() * Math.PI * 2, sp = sp0 + R() * (sp1 - sp0);
        this.spawnP(x, y, Math.cos(a) * sp, Math.sin(a) * sp, type, life * (0.6 + R() * 0.6), size * (0.6 + R() * 0.8), typeof c === 'string' ? c : c());
      }
    };
    const pal = this.colors();
    switch (e) {
      case 'Confetti': burstDir(10, 150, 450, 0, 0.9, 6, () => pal[Math.floor(R() * pal.length)]); break;
      case 'Sparks': burstDir(12, 300, 820, 1, 0.45, 3, () => (R() > 0.5 ? '#ffd166' : '#ff9f1c')); break;
      case 'Shockwave': this.spawnP(x, y, 0, 0, 2, 0.4, this.cfg.ballR * 4.2, col); break;
      case 'Bubbles': burstDir(6, 40, 160, 3, 1.1, 5, col); break;
      case 'Smoke': burstDir(5, 20, 90, 4, 1.0, 14, 'rgba(200,200,200,0.48)'); break;
      case 'Stars': burstDir(6, 120, 320, 5, 0.8, 7, () => (R() > 0.5 ? '#ffe066' : '#ffffff')); break;
      case 'Shards': burstDir(8, 200, 500, 6, 0.7, 7, col); break;
      case 'Hearts': burstDir(5, 80, 220, 7, 1.0, 9, () => (R() > 0.5 ? '#ff4d8d' : '#ff006e')); break;
      case 'Pixels': burstDir(10, 120, 380, 8, 0.7, 5, col); break;
      case 'Ring': this.spawnP(x, y, 0, 0, 2, 0.5, this.cfg.ballR * 3, '#ffffff'); burstDir(6, 200, 350, 1, 0.3, 2, col); break;
      case 'Lightning': this.spawnP(x, y, 0, 0, 9, 0.25, this.cfg.ballR * 5, '#9be7ff'); break;
      case 'Splash': burstDir(10, 150, 400, 10, 0.7, 4, col); break;
      case 'Fireworks': burstDir(16, 250, 550, 1, 0.8, 3, () => pal[Math.floor(R() * pal.length)]); this.spawnP(x, y, 0, 0, 2, 0.3, this.cfg.ballR * 2, '#fff'); break;
      case 'None': break;
    }
  }

  private updateParticles() {
    for (let i = this.pn - 1; i >= 0; i--) {
      this.plife[i] -= DT;
      if (this.plife[i] <= 0) {
        const l = --this.pn;
        this.px[i] = this.px[l]; this.py[i] = this.py[l]; this.pvx[i] = this.pvx[l]; this.pvy[i] = this.pvy[l];
        this.plife[i] = this.plife[l]; this.pmax[i] = this.pmax[l]; this.psize[i] = this.psize[l];
        this.prot[i] = this.prot[l]; this.ptype[i] = this.ptype[l]; this.pcol[i] = this.pcol[l];
        continue;
      }
      const t = this.ptype[i];
      const g = t === 3 ? -120 : t === 4 ? -45 : t === 0 || t === 5 || t === 7 ? 500 : t === 10 || t === 6 || t === 8 ? 900 : 300;
      this.pvy[i] += g * DT;
      const drag = t === 0 ? 0.96 : 0.984;
      this.pvx[i] *= drag; this.pvy[i] *= drag;
      this.px[i] += this.pvx[i] * DT;
      this.py[i] += this.pvy[i] * DT;
      this.prot[i] += DT * 8;
    }
  }

  stats(): CrusherStats {
    let a = 0, b = 0;
    if (this.cfg.machine === 'takeover') {
      for (let i = 0; i < this.n; i++) {
        if (this.col[i] === 100) a++;
        else if (this.col[i] === 101) b++;
      }
    }
    const fill = this.normFill();
    const ld = this.machine.load;
    return {
      balls: this.n,
      crushes: this.crushes,
      squeezing: this.squeezingNow,
      time: this.t,
      state: this.state,
      target: this.target,
      fill,
      rawFill: this.rawFill(),
      pressureBar: Math.round(60 + ld * 220 + fill * 120),
      tonnage: Math.round(this.machine.tonnage * (0.15 + 0.85 * Math.max(ld, fill * 0.7))),
      machineCode: this.machine.code,
      burstAt: this.burstAt,
      burstBalls: this.burstBalls,
      burstReason: this.burstReason,
      firstCrushAt: this.firstCrushAt,
      teams: [a, b],
    };
  }

  // ---------------- ÇİZİM ----------------
  render(g: CanvasRenderingContext2D, scale: number) {
    const c = this.cfg;
    const fill = this.normFill();
    // kritik dolulukta hafif yapısal titreşim (basınç odası zorlanıyor)
    const stressJitter = this.state === 'run' && fill > 0.78 ? (fill - 0.78) * 28 : 0;
    const totalShake = this.shake + stressJitter;
    const sx = (this.rng.next() - 0.5) * totalShake;
    const sy = (this.rng.next() - 0.5) * totalShake;
    g.setTransform(scale, 0, 0, scale, sx * scale, sy * scale);
    paintBackdrop(g, this.W, this.H, c.backdrop, c.ramColor, c.bgImage, this.t);
    this.machine.drawBack(g, this.mt);

    // platform içi (koyu çelik basınç odası + ince iç gölge)
    if (this.state === 'run') {
      this.arena.path(g);
      const inner = g.createRadialGradient(this.cx, this.cy - this.R * 0.2, this.R * 0.08, this.cx, this.cy, this.R * 1.05);
      inner.addColorStop(0, 'rgba(18,22,28,0.68)');
      inner.addColorStop(0.82, 'rgba(7,9,13,0.78)');
      inner.addColorStop(1, 'rgba(0,0,0,0.92)');
      g.fillStyle = inner;
      g.fill();
      // hafif arka sanayi ölçek halkaları
      g.save();
      this.arena.path(g);
      g.clip();
      g.strokeStyle = 'rgba(255,255,255,0.035)';
      g.lineWidth = 2;
      for (const f of [0.33, 0.66]) {
        g.beginPath();
        g.arc(this.cx, this.cy, this.R * f, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(this.cx - this.R, this.cy); g.lineTo(this.cx + this.R, this.cy);
      g.moveTo(this.cx, this.cy - this.R); g.lineTo(this.cx, this.cy + this.R);
      g.stroke();
      g.restore();
    }

    // toplar (sıkışanlar gerçekten yassılaşır ve stres parlaması gösterir!)
    const r = c.ballR;
    const rpx = r * scale;
    const showSq = c.showSquash;
    for (let i = 0; i < this.n; i++) {
      const spr = ballSprite(c.ballStyle, this.colorOf(i), rpx, this.col[i], c.ballImage);
      const s = spr.width / scale;
      const sq = this.sq[i];
      if (showSq && sq > 0) {
        const k = Math.min(1, sq / 3);
        const ang = Math.atan2(this.sqNy[i], this.sqNx[i]);
        g.save();
        g.translate(this.x[i], this.y[i]);
        g.rotate(ang);
        g.scale(1 - 0.42 * k, 1 + 0.34 * k);
        g.drawImage(spr, -s / 2, -s / 2, s, s);
        g.strokeStyle = `rgba(255,220,100,${0.6 + 0.4 * k})`;
        g.lineWidth = 2.2;
        g.beginPath();
        g.arc(0, 0, r * 1.06, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      } else {
        g.drawImage(spr, this.x[i] - s / 2, this.y[i] - s / 2, s, s);
      }
    }

    // hareketli makine parçaları (arena içine kırpılmış + derinlik gölgesi)
    g.save();
    if (this.state === 'run') {
      this.arena.path(g, 4);
      g.clip();
    }
    for (const p of this.machine.parts) {
      if (!p.visible) continue;
      // düşen gölge
      g.save();
      g.translate(p.x + 6, p.y + 8);
      g.rotate(p.a);
      p.localPath(g);
      g.fillStyle = 'rgba(0,0,0,0.42)';
      g.fill();
      g.restore();
      // malzeme dolgusu
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.a);
      const takeover = p.team >= 0;
      paintMaterial(
        g,
        () => p.localPath(g),
        p.bounds,
        takeover ? 'Plastic' : c.ramStyle,
        takeover ? c.teamColors[p.team] : c.ramColor,
      );
      g.restore();
    }
    g.restore();

    // zırhlı basınç odası duvarı / parçaları
    if (this.state === 'run') this.drawWall(g, fill);
    else this.drawFragments(g);

    this.machine.drawFront(g, this.mt);
    this.drawParticles(g);

    g.setTransform(scale, 0, 0, scale, 0, 0);
    if (this.flash > 0.02) {
      g.fillStyle = `rgba(255,245,220,${this.flash * 0.78})`;
      g.fillRect(0, 0, this.W, this.H);
    }
    this.drawHud(g);
  }

  private drawWall(g: CanvasRenderingContext2D, fill: number) {
    const c = this.cfg;
    g.save();
    g.lineJoin = 'round';

    // termal / yapısal gerilim parıltısı (platform doldukça kızarır!)
    if (fill > 0.52) {
      const k = Math.min(1, (fill - 0.52) / 0.48);
      const pulse = 0.65 + 0.35 * Math.sin(this.t * (12 + k * 24));
      this.arena.path(g, 10);
      g.strokeStyle = `rgba(255,${Math.round(165 - 140 * k)},30,${(0.2 + 0.65 * k) * pulse})`;
      g.lineWidth = 32 + 12 * k;
      g.shadowColor = k > 0.5 ? '#ff2a00' : '#ff9800';
      g.shadowBlur = 38 * k;
      g.stroke();
      g.shadowBlur = 0;
    }

    // 4 adet ağır dış ankraj kelepçesi (ring çevresinde)
    for (const a of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
      const d = this.arena.ray(this.cx, this.cy, Math.cos(a), Math.sin(a));
      const kx = this.cx + Math.cos(a) * (d + 14);
      const ky = this.cy + Math.sin(a) * (d + 14);
      g.save();
      g.translate(kx, ky);
      g.rotate(a);
      g.fillStyle = '#252a31';
      g.fillRect(-10, -24, 24, 48);
      g.strokeStyle = '#090b0d';
      g.lineWidth = 2;
      g.strokeRect(-10, -24, 24, 48);
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.arc(3, -12, 4, 0, Math.PI * 2);
      g.arc(3, 12, 4, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // dış koyu çelik gövde
    this.arena.path(g, 11);
    g.strokeStyle = '#111418';
    g.lineWidth = 28;
    g.stroke();

    // ana metalik zırh flanşı
    this.arena.path(g, 11);
    const gr = g.createLinearGradient(this.cx - this.R, this.cy - this.R, this.cx + this.R, this.cy + this.R);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.25, c.wallColor);
    gr.addColorStop(0.55, rgba('#4b5563', 1));
    gr.addColorStop(0.8, c.wallColor);
    gr.addColorStop(1, '#94a3b8');
    g.strokeStyle = gr;
    g.lineWidth = 19;
    g.stroke();

    // aşırı yükte duvar içi kırmızı ısınma çizgisi
    if (fill > 0.76) {
      const hk = Math.min(1, (fill - 0.76) / 0.24);
      this.arena.path(g, 11);
      g.strokeStyle = `rgba(255,60,20,${hk * 0.55})`;
      g.lineWidth = 14;
      g.stroke();
    }

    // iç aşınma astarı & parlama çizgisi
    this.arena.path(g, 2);
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 2;
    g.stroke();

    // 36 adet çevresel flanş perçini
    const pts = this.arena.worldPts();
    const step = Math.max(1, Math.floor(pts.length / 36));
    for (let k = 0; k < pts.length; k += step) {
      const [x, y] = pts[k];
      const dx = x - this.cx, dy = y - this.cy;
      const d = Math.hypot(dx, dy) || 1;
      const bx = x + (dx / d) * 11, by = y + (dy / d) * 11;
      g.beginPath();
      g.arc(bx, by, 3.6, 0, Math.PI * 2);
      g.fillStyle = '#1e2329';
      g.fill();
      g.beginPath();
      g.arc(bx - 1, by - 1, 1.4, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.65)';
      g.fill();
    }

    // %75 üzeri büyüyen yapısal metal yorgunluğu çatlakları
    if (fill > 0.75) {
      const ck = (fill - 0.75) / 0.25;
      const nC = Math.floor(4 + ck * 26);
      for (let k = 0; k < nC; k++) {
        const [x, y] = pts[(k * 29) % pts.length];
        const a = Math.atan2(y - this.cy, x - this.cx);
        const len = (10 + ck * 28) * (0.7 + ((k * 13) % 5) * 0.15);
        g.strokeStyle = fill > 0.9 ? 'rgba(255,210,120,0.95)' : 'rgba(20,20,20,0.85)';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(x - Math.cos(a) * 4, y - Math.sin(a) * 4);
        const mx = x + Math.cos(a + Math.sin(k * 7) * 0.5) * (len * 0.55);
        const my = y + Math.sin(a + Math.sin(k * 7) * 0.5) * (len * 0.55);
        g.lineTo(mx, my);
        g.lineTo(mx + Math.cos(a - Math.cos(k * 5) * 0.6) * (len * 0.6), my + Math.sin(a - Math.cos(k * 5) * 0.6) * (len * 0.6));
        g.stroke();
      }
    }
    g.restore();
  }

  private drawFragments(g: CanvasRenderingContext2D) {
    g.save();
    g.lineCap = 'round';
    for (const f of this.fragments) {
      g.save();
      g.translate(f.x, f.y);
      g.rotate(f.a);
      g.beginPath();
      f.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.strokeStyle = '#111418';
      g.lineWidth = 26;
      g.stroke();
      g.strokeStyle = this.cfg.wallColor;
      g.lineWidth = 17;
      g.stroke();
      g.strokeStyle = 'rgba(255,160,60,0.45)';
      g.lineWidth = 3;
      g.stroke();
      g.restore();
    }
    g.restore();
  }

  private drawParticles(g: CanvasRenderingContext2D) {
    for (let i = 0; i < this.pn; i++) {
      const life = this.plife[i] / this.pmax[i];
      const x = this.px[i], y = this.py[i], s = this.psize[i];
      g.globalAlpha = Math.max(0, Math.min(1, life * 1.4));
      const col = this.pcol[i];
      switch (this.ptype[i]) {
        case 0:
          g.save(); g.translate(x, y); g.rotate(this.prot[i]); g.fillStyle = col; g.fillRect(-s / 2, -s / 4, s, s / 2); g.restore();
          break;
        case 1:
          g.strokeStyle = col; g.lineWidth = s * 0.65;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - this.pvx[i] * 0.032, y - this.pvy[i] * 0.032); g.stroke();
          break;
        case 2: {
          const rr = s * (1 + (1 - life) * 3.8);
          g.strokeStyle = col; g.lineWidth = 4 * life + 1;
          g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke();
          break;
        }
        case 3:
          g.strokeStyle = col; g.lineWidth = 1.5;
          g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.stroke();
          break;
        case 4:
          g.fillStyle = col;
          g.beginPath(); g.arc(x, y, s * (1.7 - life), 0, Math.PI * 2); g.fill();
          break;
        case 5: {
          g.save(); g.translate(x, y); g.rotate(this.prot[i]); g.fillStyle = col; g.beginPath();
          for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, rr = k % 2 ? s * 0.45 : s; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          g.fill(); g.restore();
          break;
        }
        case 6:
          g.save(); g.translate(x, y); g.rotate(this.prot[i]); g.fillStyle = col;
          g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.5, s * 0.6); g.lineTo(-s * 0.4, s * 0.3); g.fill(); g.restore();
          break;
        case 7:
          g.fillStyle = col; g.font = `${s * 2}px sans-serif`; g.fillText('♥', x - s * 0.6, y + s * 0.6);
          break;
        case 8:
          g.fillStyle = col; g.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, s, s);
          break;
        case 9: {
          g.strokeStyle = col; g.lineWidth = 2; g.shadowColor = col; g.shadowBlur = 10;
          for (let k = 0; k < 4; k++) {
            g.beginPath(); g.moveTo(x, y);
            let ax = x, ay = y; const a = this.prot[i] + k * 1.57;
            for (let j = 0; j < 4; j++) {
              ax += Math.cos(a) * s * 0.3 + (this.rng.next() - 0.5) * s * 0.3;
              ay += Math.sin(a) * s * 0.3 + (this.rng.next() - 0.5) * s * 0.3;
              g.lineTo(ax, ay);
            }
            g.stroke();
          }
          g.shadowBlur = 0;
          break;
        }
        case 10:
          g.fillStyle = col;
          g.beginPath(); g.ellipse(x, y, s * 0.6, s, Math.atan2(this.pvy[i], this.pvx[i]) + Math.PI / 2, 0, Math.PI * 2); g.fill();
          break;
      }
    }
    g.globalAlpha = 1;
  }

  private drawHud(g: CanvasRenderingContext2D) {
    const c = this.cfg;
    const W = this.W;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const title = c.title.replace('{target}', this.target.toLocaleString('tr-TR'));
    if (title) {
      g.font = '900 70px "Inter", system-ui, sans-serif';
      const words = title.split(' ');
      const lines: string[] = [];
      let line = '';
      for (const w of words) {
        const tst = line ? line + ' ' + w : w;
        if (g.measureText(tst).width > W - 110 && line) { lines.push(line); line = w; }
        else line = tst;
      }
      lines.push(line);
      lines.slice(0, 3).forEach((l, i) => {
        const y = 122 + i * 82;
        g.lineWidth = 13;
        g.strokeStyle = 'rgba(0,0,0,0.88)';
        g.strokeText(l, W / 2, y);
        g.fillStyle = '#ffffff';
        g.fillText(l, W / 2, y);
      });
    }
    if (c.showCounter) {
      const y = 345;
      if (c.machine === 'takeover') {
        const [a, b] = this.stats().teams;
        const tot = Math.max(1, a + b);
        g.font = '900 84px "Inter", system-ui, sans-serif';
        g.lineWidth = 10; g.strokeStyle = '#000';
        g.strokeText(String(a), W * 0.28, y); g.fillStyle = c.teamColors[0]; g.fillText(String(a), W * 0.28, y);
        g.strokeText(String(b), W * 0.72, y); g.fillStyle = c.teamColors[1]; g.fillText(String(b), W * 0.72, y);
        g.font = '900 38px "Inter", system-ui'; g.fillStyle = '#fff'; g.fillText('VS', W / 2, y);
        // canlı hakimiyet çubuğu
        const bw = 540, bx = W / 2 - bw / 2, by = y + 66;
        g.fillStyle = '#000';
        g.fillRect(bx - 4, by - 4, bw + 8, 22);
        g.fillStyle = c.teamColors[0];
        g.fillRect(bx, by, bw * (a / tot), 14);
        g.fillStyle = c.teamColors[1];
        g.fillRect(bx + bw * (a / tot), by, bw * (b / tot), 14);
      } else {
        g.font = '900 108px "Inter", system-ui, sans-serif';
        g.lineWidth = 13;
        g.strokeStyle = 'rgba(0,0,0,0.88)';
        const shown = this.burstBalls ?? this.n;
        const num = shown.toLocaleString('tr-TR');
        g.strokeText(num, W / 2, y);
        const prog = Math.min(1, shown / this.target);
        g.fillStyle = prog > 0.9 ? '#ff5a36' : prog > 0.7 ? '#ffd166' : '#ffffff';
        g.fillText(num, W / 2, y);
        // ilerleme / basınç çubuğu
        const bw = 540, bx = W / 2 - bw / 2, by = y + 70;
        g.fillStyle = 'rgba(0,0,0,0.72)';
        g.beginPath();
        g.roundRect(bx - 4, by - 4, bw + 8, 24, 12);
        g.fill();
        const gr = g.createLinearGradient(bx, 0, bx + bw, 0);
        gr.addColorStop(0, '#22c55e'); gr.addColorStop(0.68, '#facc15'); gr.addColorStop(1, '#ef4444');
        g.fillStyle = gr;
        const fw = Math.max(0, bw * Math.min(1, prog));
        if (fw > 4) {
          g.beginPath();
          g.roundRect(bx, by, fw, 16, 8);
          g.fill();
        }
        g.font = '800 25px monospace';
        g.fillStyle = 'rgba(255,255,255,0.88)';
        const bar = Math.round(60 + this.machine.load * 220 + this.normFill() * 120);
        g.fillText(`${(this.burstAt ?? this.t).toFixed(1)} sn  ·  ${bar} BAR  ·  %${Math.round(this.normFill() * 100)} DOLU`, W / 2, by + 48);
      }
    }
    if (this.state !== 'run' && this.burstAt !== null) {
      const k = Math.min(1, (this.t - this.burstAt) / 0.35);
      g.globalAlpha = k;
      g.fillStyle = 'rgba(8,10,14,0.82)';
      g.beginPath();
      g.roundRect(64, this.cy - 165, W - 128, 330, 28);
      g.fill();
      g.strokeStyle = '#ff5a36';
      g.lineWidth = 4;
      g.stroke();
      g.font = '900 84px "Inter", system-ui';
      g.fillStyle = '#ff5a36';
      g.fillText('PLATFORM PATLADI!', W / 2, this.cy - 76);
      g.font = '800 40px "Inter", system-ui';
      g.fillStyle = '#fff';
      const bb = this.burstBalls ?? 0;
      g.fillText(`${this.burstAt.toFixed(1)} sn’de ${bb.toLocaleString('tr-TR')} topla dayanamadı`, W / 2, this.cy + 16);
      g.font = '800 34px "Inter", system-ui';
      const short = this.target - bb;
      g.fillStyle = short > 0 ? '#ffd166' : '#4ade80';
      g.fillText(
        short > 0
          ? `${this.target.toLocaleString('tr-TR')} hedefine ${short.toLocaleString('tr-TR')} top kala!`
          : `${this.target.toLocaleString('tr-TR')} hedefine ulaşıldı!`,
        W / 2,
        this.cy + 84,
      );
      g.globalAlpha = 1;
    }
    if (c.watermark) {
      g.font = '700 32px "Inter", system-ui';
      g.fillStyle = 'rgba(255,255,255,0.52)';
      g.fillText(c.watermark, W / 2, this.H - 96);
    }
    g.restore();
  }
}

export interface ViralCheckResult {
  seed: number;
  passed: number;
  checks: { label: string; ok: boolean; detail: string }[];
  burstAt: number | null;
  burstBalls: number | null;
  target: number;
  firstCrush: number | null;
}

/**
 * Splitworks 6-kriter "Take / Viral Seed" değerlendiricisi.
 * Belirli bir seed'i sessizce hızlı simüle edip 6 viral video kuralına göre puanlar.
 */
export function evaluateSeed(baseCfg: CrusherConfig, seed: number, maxSec = 42): ViralCheckResult {
  const sim = new CrusherSim({ ...baseCfg, seed, burstMode: 'fit' });
  sim.muted = true;
  let ballsAt5 = 0;
  let maxGap = 0;
  let lastCrushT = 0;
  let prevCrushes = 0;
  let luckyEscaped = false;
  let prevSq = 0;
  const maxSteps = Math.floor(maxSec * 60);
  for (let s = 0; s < maxSteps && sim.state === 'run'; s++) {
    sim.step();
    if (sim.crushes > prevCrushes) {
      const gap = sim.t - lastCrushT;
      if (prevCrushes > 0 && gap > maxGap) maxGap = gap;
      lastCrushT = sim.t;
      prevCrushes = sim.crushes;
    }
    if (sim.t < 8 && prevSq > 0 && sim.squeezingNow === 0 && sim.crushes === prevCrushes) {
      luckyEscaped = true;
    }
    prevSq = sim.squeezingNow;
    if (Math.abs(sim.t - 5) < DT * 0.6) ballsAt5 = sim.n;
  }
  const fc = sim.firstCrushAt;
  const ba = sim.burstAt;
  const bb = sim.burstBalls ?? sim.n;
  const target = ba !== null ? Math.ceil((bb + 35) / 50) * 50 : sim.target;
  const diff = target - bb;
  const checks = [
    { label: 'İlk ezme 0.15 – 1.5 sn', ok: fc !== null && fc >= 0.12 && fc <= 1.5, detail: fc !== null ? `${fc.toFixed(2)} sn` : 'yok' },
    { label: '5. saniyede ≥ 4 top', ok: ballsAt5 >= 4, detail: `${ballsAt5} top` },
    { label: 'Sessizlik aralığı ≤ 3.0 sn', ok: maxGap > 0 && maxGap <= 3.0, detail: `${maxGap.toFixed(1)} sn` },
    { label: 'İlk 8 sn’de kıl payı kaçış', ok: luckyEscaped, detail: luckyEscaped ? 'evet' : 'hayır' },
    { label: 'Patlama 14 – 36 sn arası', ok: ba !== null && ba >= 14 && ba <= 36, detail: ba !== null ? `${ba.toFixed(1)} sn` : `>${maxSec} sn` },
    { label: 'Hedefin 15 – 90 gerisinde', ok: ba !== null && diff >= 15 && diff <= 90, detail: `${diff} fark` },
  ];
  return {
    seed,
    passed: checks.filter((c) => c.ok).length,
    checks,
    burstAt: ba,
    burstBalls: sim.burstBalls,
    target,
    firstCrush: fc,
  };
}
