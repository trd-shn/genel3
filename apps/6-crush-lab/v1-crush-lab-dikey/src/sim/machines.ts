import { Arena, Part, RING_T } from './geometry';
import { PAL, cylinderTo, drawPart, gear, hub, motor, TAU } from './draw';

type Ctx = CanvasRenderingContext2D;

export type MachineId =
  | 'c-press'
  | 'quad-smash'
  | 'pipe-fork'
  | 'revolver'
  | 'chevrons'
  | 'hawk'
  | 'hook-crush'
  | 'corner-hooks'
  | 'big-press'
  | 'twin-sticks'
  | 'spinning-hooks'
  | 'beat-hooks'
  | 'beat-arms'
  | 'wall-arms';

export const MACHINES: { id: MachineId; name: string; desc: string }[] = [
  { id: 'c-press', name: 'C-Press', desc: 'Ortada çarpışan iki hidrolik piston' },
  { id: 'quad-smash', name: 'Quad Smash', desc: 'Köşelerden kapanan dört plaka' },
  { id: 'pipe-fork', name: 'Pipe & Fork', desc: 'Çatala giren boru' },
  { id: 'revolver', name: 'Revolver', desc: 'Sabit çubuklara top sıkıştıran döner kol' },
  { id: 'chevrons', name: 'Chevrons', desc: 'Birbirini kesen iki V şekli' },
  { id: 'hawk', name: 'The Hawk', desc: 'Topları kepçeleyip ezen menteşeli kollar' },
  { id: 'hook-crush', name: 'Hook Crush', desc: 'İç içe geçen iki S kanca' },
  { id: 'corner-hooks', name: 'Corner Hooks', desc: 'Köşelerden dönen dört kanca' },
  { id: 'big-press', name: 'Big Press', desc: 'Dev tek pres kafası' },
  { id: 'twin-sticks', name: 'Twin Sticks', desc: 'Topları yakalayan iki dönen kepçe' },
  { id: 'spinning-hooks', name: 'Spinning Hooks', desc: 'Merkezden ters dönen iki kanca' },
  { id: 'beat-hooks', name: 'Beat Hooks', desc: 'Kendi dişlisinde ortada buluşan kancalar' },
  { id: 'beat-arms', name: 'Beat Arms', desc: 'Her turda iki kez buluşan L kollar' },
  { id: 'wall-arms', name: 'Wall Arms', desc: 'Duvara gömülü, sırayla çalışan kapılar' },
];

export interface Machine {
  parts: Part[];
  drawMid(ctx: Ctx, mt: number, load: number): void; // under the arena rim
  drawFront(ctx: Ctx, mt: number, load: number): void; // above the arena rim
}

const ease = (x: number) => x * x * (3 - 2 * x);

/** 0 = open, 1 = fully closed. Closing, dwell, opening, rest. */
export function pp(t: number, period: number, off = 0): number {
  const u = (((t / period + off) % 1) + 1) % 1;
  if (u < 0.5) return ease(u / 0.5);
  if (u < 0.6) return 1;
  if (u < 0.92) return 1 - ease((u - 0.6) / 0.32);
  return 0;
}

const mx = (pts: number[][]) => pts.map(([x, y]) => [-x, y]);
const my = (pts: number[][]) => pts.map(([x, y]) => [x, -y]);

function hookPts(len: number, cr: number, turn: number, s = 1, n = 8): number[][] {
  const pts: number[][] = [
    [0, 0],
    [len, 0],
  ];
  const cx = len;
  const cy = s * cr;
  const p0 = (-s * Math.PI) / 2;
  for (let k = 1; k <= n; k++) {
    const p = p0 + (s * turn * k) / n;
    pts.push([cx + cr * Math.cos(p), cy + cr * Math.sin(p)]);
  }
  return pts;
}

function sPts(H: number, A: number, n = 18): number[][] {
  const pts: number[][] = [];
  for (let k = 0; k <= n; k++) {
    const u = -1 + (2 * k) / n;
    pts.push([A * Math.sin(1.15 * Math.PI * u), H * u]);
  }
  return pts;
}

/** Flat end plate perpendicular to the direction of the last segment of `pts`. */
function endPlate(pts: number[][], halfW: number, thick: number): number[][] {
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const dx = (b[0] - a[0]) / l;
  const dy = (b[1] - a[1]) / l;
  const nx = -dy;
  const ny = dx;
  return [
    [b[0] + nx * halfW, b[1] + ny * halfW],
    [b[0] + nx * halfW + dx * thick, b[1] + ny * halfW + dy * thick],
    [b[0] - nx * halfW + dx * thick, b[1] - ny * halfW + dy * thick],
    [b[0] - nx * halfW, b[1] - ny * halfW],
  ];
}

function carriage(ctx: Ctx, x: number, y: number, w = 90, h = 34) {
  const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  g.addColorStop(0, '#d0d9e2');
  g.addColorStop(0.5, '#7f8c9a');
  g.addColorStop(1, '#303840');
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = '#0b0d10';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = '#e9a90b';
  ctx.fillRect(x - w / 2 + 6, y - 4, w - 12, 8);
}

function rail(ctx: Ctx, x0: number, x1: number, y: number, h = 22) {
  const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  g.addColorStop(0, '#9aa7b4');
  g.addColorStop(0.3, '#e5ebf1');
  g.addColorStop(1, '#3a424b');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y - h / 2, x1 - x0, h);
  ctx.strokeStyle = '#0b0d10';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y - h / 2, x1 - x0, h);
}

export function buildMachine(id: MachineId, arena: Arena, D: number): Machine {
  const hw = arena.hw;
  const hh = arena.hh;
  const R = Math.max(hw, hh);
  const inr = arena.inradius;
  const ar = Math.max(8, Math.min(15, R * 0.045));
  const WX = 436; // usable half width of the world for cylinders
  const none = () => {};

  const hubDecor = (r: number) => (ctx: Ctx) => hub(ctx, 0, 0, r, PAL.steel, 0);

  switch (id) {
    /* ---------------------------------------------------------- */
    case 'c-press': {
      const L = hw * 0.985;
      const ph = hh * 1.1;
      const th = 46;
      const gap = 3;
      const sp = (t: number) => pp(t, 3.4);
      const A = new Part((t) => [-L + (L - gap) * sp(t), 0, 0], 'steel', true).slab([
        [-th, -ph],
        [0, -ph],
        [0, ph],
        [-th, ph],
      ]);
      const B = new Part((t) => [L - (L - gap) * sp(t), 0, 0], 'steel', true).slab([
        [0, -ph],
        [th, -ph],
        [th, ph],
        [0, ph],
      ]);
      A.place(0);
      B.place(0);
      const bodyLen = Math.max(50, Math.min(100, WX - (L + th) - 6));
      return {
        parts: [A, B],
        drawMid(ctx) {
          const ax = -(L + th) - bodyLen - 6;
          cylinderTo(ctx, ax, 0, A.x - th, 0, bodyLen, 58, PAL.yellow);
          cylinderTo(ctx, -ax, 0, B.x + th, 0, bodyLen, 58, PAL.yellow);
          for (const sy of [-0.62, 0.62]) {
            cylinderTo(ctx, ax + 20, sy * ph, A.x - th, sy * ph, 24, 22, PAL.steel);
            cylinderTo(ctx, -ax - 20, sy * ph, B.x + th, sy * ph, 24, 22, PAL.steel);
          }
        },
        drawFront: none,
      };
    }
    /* ---------------------------------------------------------- */
    case 'quad-smash': {
      const Qx = hw * 1.1;
      const Qy = hh * 1.1;
      const a0x = hw * 0.88;
      const a0y = hh * 0.88;
      const gap = 1.5;
      const parts: Part[] = [];
      const corners: [number, number][] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      for (const [sx, sy] of corners) {
        const p = new Part(
          (t) => {
            const s = pp(t, 3.6);
            return [sx * (a0x * (1 - s) + gap * s), sy * (a0y * (1 - s) + gap * s), 0];
          },
          'steel',
          true,
        ).slab([
          [0, 0],
          [sx * Qx, 0],
          [sx * Qx, sy * Qy],
          [0, sy * Qy],
        ]);
        p.place(0);
        parts.push(p);
      }
      return {
        parts,
        drawMid(ctx) {
          corners.forEach(([sx, sy], i) => {
            const p = parts[i];
            const bx = p.x + sx * Qx * 0.5;
            const by = p.y + sy * Qy * 0.5;
            const ax = sx * 425;
            const ay = sy * (hh + RING_T + 120);
            cylinderTo(ctx, ax, ay, bx, by, 110, 52, PAL.yellow);
          });
        },
        drawFront: none,
      };
    }
    /* ---------------------------------------------------------- */
    case 'pipe-fork': {
      const pr = R * 0.11;
      const pt = ar * 0.95;
      const cl = 0.42 * D;
      const py = pt + pr + cl;
      const Lf = hw * 1.15;
      const PL = hw * 1.6;
      const sp = (t: number) => pp(t, 3.8);
      const fork = new Part((t) => [-hw * 0.97 + hw * 0.5 * sp(t), 0, 0], 'yellow', true)
        .slab([
          [-46, -(py + pt)],
          [0, -(py + pt)],
          [0, py + pt],
          [-46, py + pt],
        ])
        .tube(
          [
            [0, -py],
            [Lf, -py],
          ],
          pt,
        )
        .tube(
          [
            [0, py],
            [Lf, py],
          ],
          pt,
        );
      const pipe = new Part((t) => [hw * 0.97 - hw * 1.42 * sp(t), 0, 0], 'steel', false).tube(
        [
          [pr, 0],
          [PL, 0],
        ],
        pr,
      );
      fork.place(0);
      pipe.place(0);
      const bodyLen = 100;
      return {
        parts: [fork, pipe],
        drawMid(ctx) {
          const ax = hw + RING_T + bodyLen + 10;
          cylinderTo(ctx, -ax, 0, fork.x - 46, 0, bodyLen, 60, PAL.yellow);
          cylinderTo(ctx, ax, 0, pipe.x + pr, 0, bodyLen, 60, PAL.yellow);
        },
        drawFront: none,
      };
    }
    /* ---------------------------------------------------------- */
    case 'revolver': {
      const Lr = Math.max(inr * 0.95, R * 0.72);
      const hr = R * 0.1;
      const arm = new Part((t) => [0, 0, t * 1.15], 'yellow', false)
        .tube(
          [
            [0, 0],
            [Lr, 0],
          ],
          ar * 1.15,
        )
        .cap(0, 0, 0, 0.01, hr);
      arm.decor = hubDecor(hr);
      arm.place(0);
      const sticks = new Part(() => [0, 0, 0], 'orange', false);
      const N = 6;
      const bases: number[][] = [];
      for (let k = 0; k < N; k++) {
        const ang = (k + 0.5) * (TAU / N);
        const d = arena.rayDist(ang);
        const l = Math.min(0.42 * R, d * 0.5);
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        sticks.tube(
          [
            [dx * (d + 8), dy * (d + 8)],
            [dx * (d - l), dy * (d - l)],
          ],
          ar * 0.85,
        );
        bases.push([dx * (d - 2), dy * (d - 2), ang]);
      }
      sticks.decor = (ctx) => {
        for (const b of bases) {
          ctx.save();
          ctx.translate(b[0], b[1]);
          ctx.rotate(b[2]);
          ctx.fillStyle = '#4b535d';
          ctx.fillRect(-10, -ar * 1.4, 16, ar * 2.8);
          ctx.strokeStyle = '#0b0d10';
          ctx.strokeRect(-10, -ar * 1.4, 16, ar * 2.8);
          ctx.restore();
        }
      };
      sticks.place(0);
      return { parts: [arm, sticks], drawMid: none, drawFront: none };
    }
    /* ---------------------------------------------------------- */
    case 'chevrons': {
      const Hy = hh * 1.12;
      const Lx = Hy * 0.5;
      const xm = hw * 0.62;
      const w = TAU / 4.4;
      const A = new Part((t) => [-xm * Math.cos(t * w), 0, 0], 'yellow', false).tube(
        [
          [-Lx, -Hy],
          [0, 0],
          [-Lx, Hy],
        ],
        ar * 1.35,
      );
      const B = new Part((t) => [xm * Math.cos(t * w), 0, 0], 'orange', false).tube(
        [
          [Lx, -Hy],
          [0, 0],
          [Lx, Hy],
        ],
        ar * 1.35,
      );
      A.place(0);
      B.place(0);
      const yy = hh + RING_T + 46;
      return {
        parts: [A, B],
        drawMid(ctx) {
          for (const sy of [-1, 1]) {
            rail(ctx, -WX, WX, sy * yy);
            carriage(ctx, A.x - Lx * 0.5 * 0, sy * yy);
            carriage(ctx, B.x, sy * yy);
            // links from carriage to arm root
            ctx.strokeStyle = '#2b323b';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(A.x, sy * yy);
            ctx.lineTo(A.x - Lx, sy * Hy);
            ctx.moveTo(B.x, sy * yy);
            ctx.lineTo(B.x + Lx, sy * Hy);
            ctx.stroke();
          }
        },
        drawFront: none,
      };
    }
    /* ---------------------------------------------------------- */
    case 'hawk': {
      const px = hw * 0.16;
      const py = hh * 0.93;
      const La = hh * 1.55;
      const a0 = (64 * Math.PI) / 180;
      const a1 = (-6 * Math.PI) / 180;
      const alpha = (t: number) => a0 + (a1 - a0) * pp(t, 3.6);
      const shape = hookPts(La * 0.7, hh * 0.2, 1.0, 1, 8);
      const L = new Part((t) => [-px, py, -Math.PI / 2 - alpha(t)], 'yellow', false)
        .tube(shape, ar * 1.5)
        .cap(0, 0, 0, 0.01, ar * 2);
      const Rr = new Part((t) => [px, py, -(-Math.PI / 2 - alpha(t))], 'yellow', false)
        .tube(mx(shape), ar * 1.5)
        .cap(0, 0, 0, 0.01, ar * 2);
      L.place(0);
      Rr.place(0);
      return {
        parts: [L, Rr],
        drawMid(ctx) {
          for (const sx of [-1, 1]) motor(ctx, sx * px, py + 20, Math.PI / 2, 120, 64);
        },
        drawFront(ctx, mt) {
          for (const sx of [-1, 1]) hub(ctx, sx * px, py, ar * 2.1, PAL.steel, mt * sx);
        },
      };
    }
    /* ---------------------------------------------------------- */
    case 'hook-crush': {
      const px = hw * 0.34;
      const H = Math.min(hw * 0.8, hh * 0.95);
      const shape = sPts(H, H * 0.55);
      const w = 1.25;
      const L = new Part((t) => [-px, 0, t * w], 'yellow', false).tube(shape, ar * 1.25).cap(0, 0, 0, 0.01, ar * 1.7);
      const Rr = new Part((t) => [px, 0, -t * w], 'orange', false).tube(mx(shape), ar * 1.25).cap(0, 0, 0, 0.01, ar * 1.7);
      L.decor = hubDecor(ar * 1.7);
      Rr.decor = hubDecor(ar * 1.7);
      L.place(0);
      Rr.place(0);
      return { parts: [L, Rr], drawMid: none, drawFront: none };
    }
    /* ---------------------------------------------------------- */
    case 'corner-hooks': {
      const cxp = hw * 0.8;
      const cyp = hh * 0.8;
      const Dp = Math.hypot(cxp, cyp);
      const phi = Math.atan2(cyp, cxp);
      const shape = hookPts(Dp * 0.78, R * 0.17, 1.1, 1, 8);
      const w = 1.35;
      const th = (t: number) => phi + t * w;
      const mk = (pal: 'yellow' | 'orange', pts: number[][], x: number, y: number, ang: (t: number) => number) => {
        const p = new Part((t) => [x, y, ang(t)], pal, false).tube(pts, ar * 1.3).cap(0, 0, 0, 0.01, ar * 1.8);
        p.place(0);
        return p;
      };
      const TL = mk('yellow', shape, -cxp, -cyp, (t) => th(t));
      const TR = mk('orange', mx(shape), cxp, -cyp, (t) => -th(t));
      const BL = mk('orange', my(shape), -cxp, cyp, (t) => -th(t));
      const BR = mk('yellow', my(mx(shape)), cxp, cyp, (t) => th(t));
      const corners: [number, number][] = [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ];
      return {
        parts: [TL, TR, BL, BR],
        drawMid(ctx) {
          for (const [sx, sy] of corners) {
            const a = Math.atan2(sy, sx);
            motor(ctx, sx * cxp + Math.cos(a) * 18, sy * cyp + Math.sin(a) * 18, a, 112, 62);
          }
        },
        drawFront(ctx, mt) {
          for (const [sx, sy] of corners) hub(ctx, sx * cxp, sy * cyp, ar * 2.2, PAL.steel, mt * sx * sy);
        },
      };
    }
    /* ---------------------------------------------------------- */
    case 'big-press': {
      const ph = hw * 1.1;
      const th = 70;
      const y0 = -hh * 0.985;
      const travel = 2 * hh * 0.985 - 3;
      const head = new Part((t) => [0, y0 + travel * pp(t, 3.8), 0], 'steel', true).slab([
        [-ph, -th],
        [ph, -th],
        [ph, 0],
        [-ph, 0],
      ]);
      head.place(0);
      const bodyLen = 130;
      return {
        parts: [head],
        drawMid(ctx) {
          const ay = y0 - th - bodyLen - 8;
          cylinderTo(ctx, 0, ay, 0, head.y - th, bodyLen, 104, PAL.yellow);
          for (const sx of [-0.78, 0.78]) {
            cylinderTo(ctx, sx * hw, ay + 40, sx * hw, head.y - th, 40, 34, PAL.steel);
          }
        },
        drawFront: none,
      };
    }
    /* ---------------------------------------------------------- */
    case 'twin-sticks': {
      const px = hw * 0.27;
      const cr = hw * 0.15;
      const turn = 2.4;
      const shape = hookPts(hw * 0.6, cr, turn, 1, 12);
      const w = 2.2;
      const mk = (sx: 1 | -1, pal: 'orange' | 'yellow') => {
        const f = sx === 1 ? mx : (q: number[][]) => q;
        const p = new Part((t) => [sx * px, 0, sx === 1 ? -t * w : t * w], pal, false)
          .tube(f(shape), ar * 1.35)
          .cap(0, 0, 0, 0.01, ar * 1.8);
        p.decor = hubDecor(ar * 1.8);
        p.place(0);
        return p;
      };
      return { parts: [mk(-1, 'orange'), mk(1, 'yellow')], drawMid: none, drawFront: none };
    }
    /* ---------------------------------------------------------- */
    case 'spinning-hooks': {
      const px = hw * 0.045;
      const shape = hookPts(Math.max(inr * 0.62, R * 0.5), inr * 0.2, 1.3, 1, 8);
      const w = 1.2;
      const L = new Part((t) => [-px, 0, t * w], 'yellow', false).tube(shape, ar * 1.25).cap(0, 0, 0, 0.01, ar * 2);
      const Rr = new Part((t) => [px, 0, -t * w], 'orange', false).tube(mx(shape), ar * 1.25).cap(0, 0, 0, 0.01, ar * 2);
      L.decor = hubDecor(ar * 1.9);
      Rr.decor = hubDecor(ar * 1.9);
      L.place(0);
      Rr.place(0);
      return { parts: [L, Rr], drawMid: none, drawFront: none };
    }
    /* ---------------------------------------------------------- */
    case 'beat-hooks': {
      const px = hw * 0.5;
      const turn = 0.55;
      const cr = hw * 0.16;
      const thick = ar * 1.6;
      const len = px - 3 - cr * Math.sin(turn) - thick * Math.cos(turn);
      const shape = hookPts(len, cr, turn, 1, 8);
      const head = endPlate(shape, hw * 0.2, thick);
      const w = 2.0;
      const gr = Math.max(ar * 2.4, R * 0.1);
      const mk = (sx: 1 | -1, pal: 'orange' | 'yellow') => {
        const f = sx === 1 ? mx : (q: number[][]) => q;
        const p = new Part((t) => [sx * px, 0, sx === 1 ? -t * w : t * w], pal, true)
          .tube(f(shape), ar * 1.25)
          .slab(f(head))
          .cap(0, 0, 0, 0.01, gr);
        p.decor = (ctx) => {
          gear(ctx, 0, 0, gr, 14, 0, PAL.steel);
          hub(ctx, 0, 0, gr * 0.4);
        };
        p.place(0);
        return p;
      };
      return { parts: [mk(-1, 'yellow'), mk(1, 'orange')], drawMid: none, drawFront: none };
    }
    /* ---------------------------------------------------------- */
    case 'beat-arms': {
      const px = hw * 0.42;
      const t0 = ar * 1.3;
      const hookA = hookPts(px * 1.45, hw * 0.13, 2.4, 1, 10);
      const hookB = hookA.map(([x, y]) => [-y, x]);
      const w = 2.1;
      const mk = (sx: 1 | -1, pal: 'orange' | 'yellow') => {
        const f = sx === 1 ? mx : (q: number[][]) => q;
        const p = new Part((t) => [sx * px, 0, sx === 1 ? -t * w : t * w], pal, false)
          .tube(f(hookA), t0)
          .tube(f(hookB), t0)
          .cap(0, 0, 0, 0.01, ar * 1.9);
        p.decor = hubDecor(ar * 1.9);
        p.place(0);
        return p;
      };
      return { parts: [mk(-1, 'orange'), mk(1, 'yellow')], drawMid: none, drawFront: none };
    }
    /* ---------------------------------------------------------- */
    case 'wall-arms': {
      const dl = arena.rayDist(Math.PI);
      const dr = arena.rayDist(0);
      const off = ar * 1.6 + 3;
      const La = dl + dr + off * 2 - 6;
      const T = 7.2;
      const th = (t: number, o: number) => -Math.PI / 2 + Math.PI * pp(t, T, o);
      const shape = [
        [0, 0],
        [La, 0],
      ];
      const L = new Part((t) => [-dl - off, 0, th(t, 0)], 'yellow', true).tube(shape, ar * 1.6);
      const Rr = new Part((t) => [dr + off, 0, -th(t, 0.5)], 'orange', true).tube(mx(shape), ar * 1.6);
      L.place(0);
      Rr.place(0);
      return {
        parts: [L, Rr],
        drawMid(ctx) {
          motor(ctx, -dl - off - 10, 0, Math.PI, 110, 70);
          motor(ctx, dr + off + 10, 0, 0, 110, 70);
        },
        drawFront(ctx, mt) {
          hub(ctx, -dl - off, 0, ar * 2.4, PAL.steel, mt);
          hub(ctx, dr + off, 0, ar * 2.4, PAL.steel, -mt);
        },
      };
    }
  }
}

export { drawPart };
