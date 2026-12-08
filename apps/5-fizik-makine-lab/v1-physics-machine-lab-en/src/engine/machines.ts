import type { Arena } from './arena';
import { Part, type V2 } from './parts';
import { beam, bolt, chromeRod, gauge, hazardBand, hose, hydraulicCylinder, motor, pedestal, pivotPin, withFrame } from './draw';

export type Sfx = 'clank' | 'hiss' | 'tick' | 'whoosh' | 'snap';

export interface MCtx {
  arena: Arena;
  cx: number;
  cy: number;
  R: number;
  ballR: number;
  sfx: (k: Sfx, intensity?: number, pan?: number) => void;
}

export interface Machine {
  id: MachineId;
  parts: Part[];
  /** 0..1 how hard the machine is currently pressing (for gauges / HUD). */
  load: number;
  /** where the first ball starts so the machine catches it quickly */
  spawn?: [number, number];
  /** empirical share of arena area balls fill when it gives way */
  capacity: number;
  update(t: number): void;
  drawBack(g: CanvasRenderingContext2D, t: number): void;
  drawFront(g: CanvasRenderingContext2D, t: number): void;
}

export const MACHINES = {
  press: 'Hydraulic Press',
  gear: 'Gear Crusher',
  vtwin: 'V-Twin Engine',
  stamp: 'Stamp Mill',
  scissors: 'Giant Scissors',
  triphammer: 'Trip Hammer',
  metronome: 'Giant Metronome',
  guillotine: 'Guillotine',
  hook: 'Hook Crush',
  swing: 'Swing Crush',
  revolver: 'Revolver',
  jaw: 'Jaw Crusher',
  twin: 'Twin Press',
  quad: 'Four-Way Press',
  takeover: 'Color Takeover',
} as const;
export type MachineId = keyof typeof MACHINES;

// ---------- motion helpers ----------
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (u: number) => {
  u = clamp01(u);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const frac = (x: number) => x - Math.floor(x);

/** Industrial press stroke: accelerating slam, dwell under pressure, controlled return, dwell. */
function pressCurve(ph: number, d = 0.32, h = 0.1, u = 0.4) {
  if (ph < d) {
    const x = ph / d;
    return x * x;
  }
  if (ph < d + h) return 1;
  if (ph < d + h + u) return 1 - smooth((ph - d - h) / u);
  return 0;
}

const rect = (x0: number, x1: number, w: number): V2[] => [[x0, -w / 2], [x1, -w / 2], [x1, w / 2], [x0, w / 2]];

interface RamGeom {
  verts: V2[];
  sMin: number;
  sMax: number;
  dx: number;
  dy: number;
  ox: number;
  oy: number;
  ang: number;
  thick: number;
  W: number;
}

/** Ram whose leading face is shaped to the wall it closes on (gap < ball size ⇒ real trap). */
function ramGeom(ctx: MCtx, ox: number, oy: number, ang: number, W: number, thick: number, o: { flat?: boolean; stopAt?: number; gap: number }): RamGeom {
  const { arena } = ctx;
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const px = -dy, py = dx;
  const N = 13;
  const us: number[] = [], Ds: number[] = [], Bs: number[] = [];
  for (let i = 0; i < N; i++) {
    const u = -W / 2 + (W * i) / (N - 1);
    us.push(u);
    Ds.push(arena.ray(ox + px * u, oy + py * u, dx, dy));
    Bs.push(arena.ray(ox + px * u, oy + py * u, -dx, -dy));
  }
  const Dmin = Math.min(...Ds);
  const Bmin = Math.min(...Bs);
  const verts: V2[] = [];
  for (let i = 0; i < N; i++) {
    const f = o.flat ? 0 : Math.min(Ds[i] - Dmin, thick * 1.2);
    verts.push([f, us[i]]);
    // back follows the wall it retracts to, so nothing can park behind the ram
    const b = Math.min(Bs[i] - Bmin, thick * 1.2);
    verts.push([-thick - b, us[i]]);
  }
  const sMax = o.stopAt !== undefined ? o.stopAt : Dmin - o.gap;
  const sMin = Math.min(sMax - 10, -Bmin + thick + ctx.ballR * 0.7);
  return { verts, sMin, sMax, dx, dy, ox, oy, ang, thick, W };
}

function placeRam(p: Part, rod: Part | null, g: RamGeom, e: number) {
  const s = lerp(g.sMin, g.sMax, e);
  const x = g.ox + g.dx * s, y = g.oy + g.dy * s;
  p.set(x, y, g.ang);
  rod?.set(x, y, g.ang);
}

function backPoint(p: Part, g: RamGeom): [number, number] {
  return [p.x - g.dx * g.thick, p.y - g.dy * g.thick];
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export /** Largest rotation (from a0 towards a1) about (px,py) that keeps all parts `gap` away from the wall. */
function fitAngle(ctx: MCtx, parts: Part[], px: number, py: number, a0: number, a1: number, gap: number) {
  const step = (a1 > a0 ? 1 : -1) * 0.004;
  let last = a0;
  for (let a = a0; a1 > a0 ? a <= a1 : a >= a1; a += step) {
    for (const p of parts) {
      for (const [x, y] of p.vertsAt(px, py, a)) {
        if (ctx.arena.sdf(x, y) < gap) return last;
      }
    }
    last = a;
  }
  return last;
}

function edgeEvent(prev: number, cur: number, at: number) {
  return (prev < at && cur >= at) || (prev > cur && (cur >= at || prev < at) && at < 1e-9 + cur);
}


/** Static anvil blocks at both ends of a centre-pivot swing (the thing balls get smashed against). */
function makeAnvils(cx: number, cy: number, R: number, A: number, beta: number, gap: number, Lout: number, Lin: number): Part[] {
  const out: Part[] = [];
  for (const sgn of [1, -1]) {
    const a0 = Math.PI / 2 + sgn * (A + beta + gap / Lout);
    const a1 = a0 + sgn * 0.35;
    const ri = Lin - R * 0.04, ro = R * 1.3;
    const anvil = new Part([
      [Math.cos(a0) * ri, Math.sin(a0) * ri], [Math.cos(a0) * ro, Math.sin(a0) * ro],
      [Math.cos(a1) * ro, Math.sin(a1) * ro], [Math.cos(a1) * ri, Math.sin(a1) * ri],
    ]);
    anvil.set(cx, cy, 0);
    out.push(anvil);
  }
  return out;
}

/** Arc-faced head that follows the wall while rotating about the centre. */
function arcHead(ctx: MCtx, A: number, beta: number, depth: number) {
  const { cx, cy, R, ballR, arena } = ctx;
  const gap = ballR * 0.45;
  let Lh = Infinity;
  for (let a = Math.PI / 2 - A - beta - 0.05; a <= Math.PI / 2 + A + beta + 0.05; a += 0.01) Lh = Math.min(Lh, arena.ray(cx, cy, Math.cos(a), Math.sin(a)));
  Lh -= gap;
  const Li = Lh - depth;
  const pts: V2[] = [];
  for (let k = 0; k <= 10; k++) {
    const a = -beta + (2 * beta * k) / 10;
    pts.push([Math.cos(a) * Lh, Math.sin(a) * Lh]);
  }
  pts.push([Math.cos(beta) * Li, Math.sin(beta) * Li], [Math.cos(-beta) * Li, Math.sin(-beta) * Li]);
  void R;
  return { head: new Part(pts), Lh, Li, gap };
}

// ---------- machines ----------

function hydraulicPress(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.45;
  const geo = ramGeom(ctx, cx, cy, Math.PI / 2, R * 0.84, R * 0.15, { gap });
  const plate = new Part(geo.verts);
  const rod = new Part(rect(-geo.thick - R * 3, -geo.thick, R * 0.13));
  rod.visible = false;
  const P = 1.9;
  let last = 0;
  const m: Machine = {
    id: 'press',
    parts: [plate, rod],
    load: 0,
    capacity: 0.6,
    update(t) {
      const ph = frac(t / P);
      const e = pressCurve(ph);
      placeRam(plate, rod, geo, e);
      m.load = e;
      if (last < 0.32 && ph >= 0.32) ctx.sfx('clank', 1);
      if (last > ph) ctx.sfx('hiss', 0.8);
      if (last < 0.42 && ph >= 0.42) ctx.sfx('hiss', 0.5);
      last = ph;
    },
    drawBack(g, t) {
      const top = cy - R - 300;
      beam(g, cx - R - 75, top, 60, cy + R + 160 - top);
      beam(g, cx + R + 15, top, 60, cy + R + 160 - top);
      beam(g, cx - R - 90, top - 10, 2 * R + 180, 80);
      hazardBand(g, cx - R - 90, top + 70, 2 * R + 180, 14);
      const [bx, by] = backPoint(plate, geo);
      const barrelBot = cy - R - 14;
      chromeRod(g, cx, barrelBot - 40, bx, by, R * 0.13);
      hydraulicCylinder(g, cx, top + 84, cx, barrelBot, R * 0.32, '#2c6fb7', m.load);
      motor(g, cx - R - 20, top + 110, 150, 80, t);
      hose(g, [[cx - R + 120, top + 140], [cx - R * 0.5, top + 140], [cx - R * 0.3, top + 120], [cx - R * 0.2, top + 128]]);
      hose(g, [[cx - R + 120, top + 170], [cx - R * 0.45, top + 240], [cx - R * 0.3, barrelBot - 40], [cx - R * 0.17, barrelBot - 50]]);
      gauge(g, cx + R * 0.48, top + 160, 34, m.load);
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront(g) {
      const c = Math.cos(plate.a), s = Math.sin(plate.a);
      for (const u of [-0.36, -0.12, 0.12, 0.36]) {
        const lx = -geo.thick * 0.55, ly = u * geo.W;
        bolt(g, plate.x + lx * c - ly * s, plate.y + lx * s + ly * c, 5);
      }
    },
  };
  return m;
}

function twinPress(ctx: MCtx, takeover = false): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.45;
  const W = R * 0.47, th = R * 0.15;
  const gL = ramGeom(ctx, cx - W / 2, cy, Math.PI / 2, W, th, { gap });
  const gR = ramGeom(ctx, cx + W / 2, cy, Math.PI / 2, W, th, { gap });
  const L = new Part(gL.verts), Rr = new Part(gR.verts);
  const rl = new Part(rect(-th - R * 3, -th, R * 0.1)), rr = new Part(rect(-th - R * 3, -th, R * 0.1));
  rl.visible = rr.visible = false;
  if (takeover) {
    L.team = 0; Rr.team = 1; rl.team = 0; rr.team = 1;
  }
  const P = takeover ? 1.5 : 1.7;
  let l1 = 0, l2 = 0;
  const m: Machine = {
    id: takeover ? 'takeover' : 'twin',
    parts: [L, Rr, rl, rr],
    load: 0,
    capacity: 0.6,
    spawn: [cx - W / 2, cy + R * 0.3],
    update(t) {
      const ph = frac(t / P), ph2 = frac(t / P + 0.5);
      const e1 = pressCurve(ph, 0.3, 0.08, 0.4);
      const e2 = pressCurve(ph2, 0.3, 0.08, 0.4);
      placeRam(L, rl, gL, e1);
      placeRam(Rr, rr, gR, e2);
      m.load = Math.max(e1, e2);
      if (l1 < 0.3 && ph >= 0.3) ctx.sfx('clank', 1, -0.4);
      if (l2 < 0.3 && ph2 >= 0.3) ctx.sfx('clank', 1, 0.4);
      if (l1 > ph || l2 > ph2) ctx.sfx('hiss', 0.6);
      l1 = ph; l2 = ph2;
    },
    drawBack(g, t) {
      const top = cy - R - 300;
      beam(g, cx - R - 75, top, 60, cy + R + 160 - top);
      beam(g, cx + R + 15, top, 60, cy + R + 160 - top);
      beam(g, cx - R - 90, top - 10, 2 * R + 180, 80);
      hazardBand(g, cx - R - 90, top + 70, 2 * R + 180, 14);
      const barrelBot = cy - R - 14;
      for (const [p, geo, col] of [[L, gL, takeover ? '#c1121f' : '#2c6fb7'], [Rr, gR, takeover ? '#1d4ed8' : '#2c6fb7']] as const) {
        const [bx, by] = backPoint(p, geo);
        chromeRod(g, geo.ox, barrelBot - 40, bx, by, R * 0.1);
        hydraulicCylinder(g, geo.ox, top + 84, geo.ox, barrelBot, R * 0.24, col, m.load);
      }
      motor(g, cx - 75, top - 80, 150, 70, t);
      gauge(g, cx, top + 170, 30, m.load);
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront() {},
  };
  return m;
}

function quadPress(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.45;
  const W = R * 0.4, th = R * 0.17;
  const geos = [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((a) => ramGeom(ctx, cx, cy, a, W, th, { flat: true, stopAt: -gap / 2, gap }));
  const rams = geos.map((g) => new Part(g.verts));
  const rods = geos.map(() => {
    const r = new Part(rect(-th - R * 3, -th, R * 0.1));
    r.visible = false;
    return r;
  });
  const P = 2.4;
  let last = 0;
  const m: Machine = {
    id: 'quad',
    parts: [...rams, ...rods],
    load: 0,
    capacity: 0.6,
    update(t) {
      const ph = frac(t / P);
      const eH = pressCurve(ph, 0.24, 0.05, 0.2);
      const eV = pressCurve(frac(ph + 0.5), 0.24, 0.05, 0.2);
      placeRam(rams[0], rods[0], geos[0], eH);
      placeRam(rams[2], rods[2], geos[2], eH);
      placeRam(rams[1], rods[1], geos[1], eV);
      placeRam(rams[3], rods[3], geos[3], eV);
      m.load = Math.max(eH, eV);
      if ((last < 0.24 && ph >= 0.24) || (last < 0.74 && ph >= 0.74)) ctx.sfx('clank', 0.9);
      if ((last < 0.5 && ph >= 0.5) || last > ph) ctx.sfx('hiss', 0.5);
      last = ph;
    },
    drawBack(g) {
      for (let k = 0; k < 4; k++) {
        const gg = geos[k];
        const [bx, by] = backPoint(rams[k], gg);
        const far = R + 230, near = R + 12;
        chromeRod(g, cx - gg.dx * (R + 30), cy - gg.dy * (R + 30), bx, by, R * 0.1);
        hydraulicCylinder(g, cx - gg.dx * far, cy - gg.dy * far, cx - gg.dx * near, cy - gg.dy * near, R * 0.24, '#d97706', m.load);
      }
    },
    drawFront() {},
  };
  return m;
}

function guillotine(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.45;
  const geo = ramGeom(ctx, cx, cy, Math.PI / 2, R * 0.62, R * 0.13, { gap });
  const blade = new Part(geo.verts);
  const stem = new Part(rect(-geo.thick - R * 3, -geo.thick, R * 0.08));
  stem.visible = false;
  const P = 2.2;
  let last = 0;
  const pos = (ph: number) => {
    if (ph < 0.11) return (ph / 0.11) ** 2; // free fall
    if (ph < 0.28) return 1 - 0.03 * Math.sin(((ph - 0.11) / 0.17) * Math.PI) * Math.exp(-(ph - 0.11) * 20);
    if (ph < 0.85) return 1 - smooth((ph - 0.28) / 0.57);
    return 0;
  };
  const m: Machine = {
    id: 'guillotine',
    parts: [blade, stem],
    load: 0,
    capacity: 0.6,
    update(t) {
      const ph = frac(t / P);
      const e = pos(ph);
      placeRam(blade, stem, geo, e);
      m.load = e;
      if (last > ph) ctx.sfx('whoosh');
      if (last < 0.11 && ph >= 0.11) ctx.sfx('clank', 1.3);
      last = ph;
    },
    drawBack(g) {
      const top = cy - R - 330;
      // uprights with guide rails
      beam(g, cx - R * 0.5, top, 46, cy - top + R * 0.2, '#5b3a1e');
      beam(g, cx + R * 0.5 - 46, top, 46, cy - top + R * 0.2, '#5b3a1e');
      beam(g, cx - R * 0.62, top - 30, R * 1.24, 60, '#5b3a1e');
      // pulley
      const pxl = cx, pyl = top + 20;
      pivotPin(g, pxl, pyl, 34);
      const [bx, by] = backPoint(blade, geo);
      // weighted mouton + rope
      g.strokeStyle = '#c8b28a';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(pxl + 34, pyl);
      g.lineTo(cx + R * 0.7, cy - R - 40);
      g.moveTo(pxl, pyl + 30);
      g.lineTo(bx, by - R * 0.22);
      g.stroke();
      g.fillStyle = '#2b2f35';
      g.fillRect(bx - R * 0.2, by - R * 0.24, R * 0.4, R * 0.24);
      bolt(g, bx - R * 0.14, by - R * 0.12, 6);
      bolt(g, bx + R * 0.14, by - R * 0.12, 6);
      hazardBand(g, bx - R * 0.2, by - R * 0.06, R * 0.4, R * 0.06);
      chromeRod(g, bx, by - R * 0.06, bx, by, R * 0.08);
      // winch
      motor(g, cx + R * 0.55, cy - R - 110, 140, 80, last * 10);
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront(g) {
      // bevel edge highlight on blade
      g.save();
      g.translate(blade.x, blade.y);
      g.rotate(blade.a);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.moveTo(-geo.thick * 0.35, -geo.W / 2);
      g.lineTo(-geo.thick * 0.1, -geo.W / 2);
      g.lineTo(-geo.thick * 0.1 + 0, geo.W / 2);
      g.lineTo(-geo.thick * 0.35, geo.W / 2);
      g.fill();
      g.restore();
    },
  };
  return m;
}

function stampMill(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.45;
  const offs = [-0.45, -0.15, 0.15, 0.45];
  const order = [0, 2, 1, 3];
  const geos = offs.map((u) => ramGeom(ctx, cx + u * R, cy, Math.PI / 2, R * 0.296, R * 0.2, { gap }));
  const heads = geos.map((g) => new Part(g.verts));
  const stems = geos.map(() => {
    const s = new Part(rect(-R * 0.2 - R * 3, -R * 0.2, R * 0.06));
    s.visible = false;
    return s;
  });
  const P = 1.8;
  const lastPh = [0, 0, 0, 0];
  const curve = (ph: number) => {
    if (ph < 0.1) return (ph / 0.1) ** 2;
    if (ph < 0.25) return 1;
    if (ph < 0.85) return 1 - smooth((ph - 0.25) / 0.6);
    return 0;
  };
  const m: Machine = {
    id: 'stamp',
    parts: [...heads, ...stems],
    load: 0,
    capacity: 0.6,
    update(t) {
      let ld = 0;
      for (let i = 0; i < 4; i++) {
        const ph = frac(t / P + order[i] * 0.25);
        const e = curve(ph);
        placeRam(heads[i], stems[i], geos[i], e);
        ld = Math.max(ld, e);
        if (lastPh[i] < 0.1 && ph >= 0.1) ctx.sfx('clank', 0.75, offs[i]);
        lastPh[i] = ph;
      }
      m.load = ld;
    },
    drawBack(g, t) {
      const top = cy - R - 260;
      beam(g, cx - R * 0.78, top - 20, 50, cy - top + 20, '#4a3420');
      beam(g, cx + R * 0.78 - 50, top - 20, 50, cy - top + 20, '#4a3420');
      beam(g, cx - R * 0.85, cy - R - 70, R * 1.7, 34, '#4a3420');
      // camshaft
      const shaftY = top + 30;
      chromeRod(g, cx - R * 0.8, shaftY, cx + R * 0.8, shaftY, 18);
      for (let i = 0; i < 4; i++) {
        const [bx, by] = backPoint(heads[i], geos[i]);
        const x = cx + offs[i] * R;
        chromeRod(g, x, shaftY + 50, bx, by, R * 0.06);
        // tappet collar
        const collarY = by - R * 0.55;
        g.fillStyle = '#7a828a';
        g.fillRect(x - 20, Math.max(shaftY + 40, collarY), 40, 16);
        // cam lobe
        const ang = (t / P + order[i] * 0.25) * Math.PI * 2;
        g.save();
        g.translate(x + 34, shaftY);
        g.rotate(ang);
        g.fillStyle = '#545c64';
        g.beginPath();
        g.ellipse(14, 0, 36, 16, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#111';
        g.stroke();
        g.restore();
        bolt(g, x + 34, shaftY, 6);
        // guide block
        g.fillStyle = '#3b2a1a';
        g.fillRect(x - 22, cy - R - 66, 44, 28);
      }
      motor(g, cx + R * 0.82, top + 2, 120, 70, t);
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront() {},
  };
  return m;
}

function vtwin(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.45;
  const alpha = 0.38;
  const crankX = cx, crankY = cy + R * 1.72;
  const off = 1.72 * R * Math.tan(alpha);
  const W = R * 0.4, th = R * 0.3;
  const gA = ramGeom(ctx, cx - off, cy, -Math.PI / 2 - alpha, W, th, { gap });
  const gB = ramGeom(ctx, cx + off, cy, -Math.PI / 2 + alpha, W, th, { gap });
  const A = new Part(gA.verts), B = new Part(gB.verts);
  const rA = new Part(rect(-th - R * 3, -th, R * 0.1)), rB = new Part(rect(-th - R * 3, -th, R * 0.1));
  rA.visible = rB.visible = false;
  // static crankcase roof filling the V between the pistons (no dead slot)
  const cornerA: V2 = [gA.ox + gA.dx * gA.sMin + (-gA.dy) * (W / 2), gA.oy + gA.dy * gA.sMin + gA.dx * (W / 2)];
  const cornerB: V2 = [gB.ox + gB.dx * gB.sMin + (-gB.dy) * (-W / 2), gB.oy + gB.dy * gB.sMin + gB.dx * (-W / 2)];
  const deep: V2 = [cx, cy + R * 1.5];
  const wedge = new Part([[cx, Math.min(cornerA[1], cornerB[1]) - R * 0.12], cornerA, deep, cornerB]);
  wedge.set(0, 0, 0);
  const P = 1.3;
  const lam = 0.3;
  const slider = (th: number) => Math.cos(th) + Math.sqrt(1 / (lam * lam) - Math.sin(th) ** 2);
  const x0 = slider(0), x1 = slider(Math.PI);
  const ext = (th: number) => (slider(th) - x1) / (x0 - x1);
  let last = 0;
  let crank = 0;
  const m: Machine = {
    id: 'vtwin',
    parts: [A, B, rA, rB, wedge],
    load: 0,
    capacity: 0.6,
    update(t) {
      const ph = frac(t / P);
      crank = ph * Math.PI * 2;
      const eA = ext(crank), eB = ext(crank + Math.PI);
      placeRam(A, rA, gA, eA);
      placeRam(B, rB, gB, eB);
      wedge.set(0, 0, 0);
      m.load = Math.max(eA, eB);
      if (last > ph) ctx.sfx('clank', 0.8, -0.4);
      if (last < 0.5 && ph >= 0.5) ctx.sfx('clank', 0.8, 0.4);
      last = ph;
    },
    drawBack(g) {
      const rc = R * 0.16;
      for (const [part, geo, sgn] of [[A, gA, 0], [B, gB, 1]] as const) {
        const [bx, by] = backPoint(part, geo);
        // finned barrel from crankcase to ring
        const bdx = -geo.dx, bdy = -geo.dy;
        const startD = (crankY - cy) / Math.cos(alpha) - R * 0.32;
        const sx = geo.ox + bdx * startD, sy = geo.oy + bdy * startD;
        const ex = geo.ox + bdx * (R * 1.0), ey = geo.oy + bdy * (R * 1.0);
        withFrame(g, sx, sy, ex, ey, (len) => {
          for (let k = 0; k < len; k += 14) {
            g.fillStyle = k % 28 ? '#5d646c' : '#8a929a';
            g.fillRect(k, -W * 0.68, 9, W * 1.36);
          }
          g.fillStyle = '#2a2e33';
          g.fillRect(0, -W * 0.4, len, W * 0.8);
        });
        // conrod
        const ca = crank + (sgn ? Math.PI : 0);
        const pinX = crankX + Math.sin(ca + (sgn ? alpha : -alpha)) * rc * (sgn ? 1 : -1);
        const pinY = crankY - Math.cos(ca) * rc;
        g.strokeStyle = '#9aa3ab';
        g.lineWidth = 16;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(pinX, pinY);
        g.lineTo(sx, sy);
        g.stroke();
        chromeRod(g, sx, sy, bx, by, R * 0.1);
      }
      // crankcase + flywheel
      g.beginPath();
      g.arc(crankX, crankY, R * 0.36, 0, Math.PI * 2);
      const gr = g.createRadialGradient(crankX - 30, crankY - 30, 10, crankX, crankY, R * 0.36);
      gr.addColorStop(0, '#c9ced3');
      gr.addColorStop(1, '#3d434a');
      g.fillStyle = gr;
      g.fill();
      g.strokeStyle = '#111';
      g.lineWidth = 3;
      g.stroke();
      g.save();
      g.translate(crankX, crankY);
      g.rotate(crank);
      g.fillStyle = '#1f2328';
      g.beginPath();
      g.arc(0, 0, R * 0.24, Math.PI * 0.15, Math.PI * 0.85);
      g.lineTo(0, 0);
      g.fill();
      g.fillStyle = '#d9a400';
      g.beginPath();
      g.arc(0, -rc, 14, 0, Math.PI * 2);
      g.fill();
      g.restore();
      pivotPin(g, crankX, crankY, 26);
    },
    drawFront(g) {
      for (const [p, geo] of [[A, gA], [B, gB]] as const) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a);
        g.strokeStyle = 'rgba(0,0,0,0.55)';
        g.lineWidth = 3;
        for (const k of [0.25, 0.42, 0.58]) {
          g.beginPath();
          g.moveTo(-geo.thick * k, -geo.W / 2 + 2);
          g.lineTo(-geo.thick * k, geo.W / 2 - 2);
          g.stroke();
        }
        g.restore();
      }
    },
  };
  return m;
}

function gearCrusher(ctx: MCtx): Machine {
  const { cx, cy, R, ballR, arena } = ctx;
  const gap = ballR * 0.45;
  let Rp = R * 0.35;
  const teeth = 12;
  // shrink until both gears fit, then drop them until the teeth skim the floor
  let yOff = 0;
  for (let k = 0; k < 30; k++) {
    const reach = Rp * 1.15 + gap;
    if ([-1, 1].every((s) => arena.sdf(cx + s * Rp, cy) > reach)) break;
    Rp *= 0.95;
  }
  for (let y = 0; y < R; y += 1) {
    const reach = Rp * 1.15 + gap;
    if (![-1, 1].every((s) => arena.sdf(cx + s * Rp, cy + y) > reach)) break;
    yOff = y;
  }
  const th = Rp * 0.3;
  const pitch = (Math.PI * 2) / teeth;
  const mkGear = () => {
    const core = new Part(null, Rp - th / 2);
    const tooth: V2[] = [
      [Rp - th / 2 - 2, -Rp * Math.sin(pitch * 0.27)],
      [Rp + th / 2, -Rp * Math.sin(pitch * 0.16)],
      [Rp + th / 2, Rp * Math.sin(pitch * 0.16)],
      [Rp - th / 2 - 2, Rp * Math.sin(pitch * 0.27)],
    ];
    const ts = Array.from({ length: teeth }, () => new Part(tooth));
    return { core, ts };
  };
  const GA = mkGear(), GB = mkGear();
  const ax = cx - Rp, bx = cx + Rp, gy = cy + yOff;
  const omega = 1.25;
  let lastTooth = 0;
  let angA = 0;
  const m: Machine = {
    id: 'gear',
    parts: [GA.core, ...GA.ts, GB.core, ...GB.ts],
    load: 0.6,
    capacity: 0.6,
    spawn: [cx, cy - R * 0.5],
    update(t) {
      angA = omega * t;
      const angB = -omega * t + Math.PI + pitch / 2;
      GA.core.set(ax, gy, angA);
      GB.core.set(bx, gy, angB);
      GA.ts.forEach((p, i) => p.set(ax, gy, angA + i * pitch));
      GB.ts.forEach((p, i) => p.set(bx, gy, angB + i * pitch));
      const tooth = Math.floor(angA / pitch);
      if (tooth !== lastTooth) {
        ctx.sfx('tick', 1);
        lastTooth = tooth;
      }
    },
    drawBack(g, t) {
      // drive train behind the arena
      motor(g, cx - 80, cy + R + 40, 160, 90, t);
      g.strokeStyle = '#1a1a1a';
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(cx - 70, cy + R + 60);
      g.lineTo(ax, gy);
      g.moveTo(cx + 70, cy + R + 60);
      g.lineTo(bx, gy);
      g.stroke();
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront(g) {
      for (const [x, a] of [[ax, angA], [bx, -angA]] as const) {
        g.save();
        g.translate(x, gy);
        g.rotate(a);
        g.fillStyle = 'rgba(0,0,0,0.45)';
        for (let k = 0; k < 5; k++) {
          const aa = (k / 5) * Math.PI * 2;
          g.beginPath();
          g.ellipse(Math.cos(aa) * Rp * 0.5, Math.sin(aa) * Rp * 0.5, Rp * 0.17, Rp * 0.12, aa, 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = 'rgba(255,255,255,0.25)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, Rp * 0.78, 0, Math.PI * 2);
        g.stroke();
        g.restore();
        pivotPin(g, x, gy, Rp * 0.24);
      }
    },
  };
  return m;
}

function scissors(ctx: MCtx): Machine {
  const { cx, cy, R, ballR, arena } = ctx;
  const gap = ballR * 0.45;
  const px = cx, py = cy;
  const open = 0.7;
  let L = Infinity;
  for (let a = Math.PI / 2 - open - 0.05; a <= Math.PI / 2 + open + 0.05; a += 0.01) L = Math.min(L, arena.ray(px, py, Math.cos(a), Math.sin(a)));
  L = L - gap;
  const bladePts = (s: number): V2[] => [
    [-R * 0.08, -R * 0.07 * s],
    [L * 0.2, -R * 0.08 * s],
    [L, -R * 0.012 * s],
    [L, R * 0.03 * s],
    [-R * 0.08, R * 0.035 * s],
  ];
  const A = new Part(bladePts(1)), B = new Part(bladePts(-1));
  const hA = new Part(rect(-R * 0.62, -R * 0.08, R * 0.07)), hB = new Part(rect(-R * 0.62, -R * 0.08, R * 0.07));
  const anvils = makeAnvils(cx, cy, R, open, Math.atan2(R * 0.02, L), gap, L, L * 0.5);
  const P = 1.6;
  let last = 0;
  let theta = open;
  const m: Machine = {
    id: 'scissors',
    parts: [A, B, hA, hB, ...anvils],
    load: 0,
    capacity: 0.6,
    spawn: [cx, cy + R * 0.6],
    update(t) {
      const ph = frac(t / P);
      const e = pressCurve(ph, 0.28, 0.08, 0.5);
      theta = lerp(open, -0.04, e);
      A.set(px, py, Math.PI / 2 + theta);
      B.set(px, py, Math.PI / 2 - theta);
      hA.set(px, py, Math.PI / 2 + theta);
      hB.set(px, py, Math.PI / 2 - theta);
      for (const a of anvils) a.set(cx, cy, 0);
      m.load = e;
      if (last < 0.28 && ph >= 0.28) ctx.sfx('snap', 1);
      last = ph;
    },
    drawBack(g) {
      // handles outside the arena with finger loops
      for (const s of [1, -1]) {
        const a = Math.PI / 2 + s * theta + Math.PI;
        const hx = px + Math.cos(a) * R * 0.62, hy = py + Math.sin(a) * R * 0.62;
        g.strokeStyle = s > 0 ? '#c1121f' : '#1d4ed8';
        g.lineWidth = 26;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(hx, hy);
        g.stroke();
        g.lineWidth = 22;
        g.beginPath();
        g.ellipse(hx + Math.cos(a) * 40, hy + Math.sin(a) * 40, 52, 34, a, 0, Math.PI * 2);
        g.stroke();
      }
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront(g) {
      pivotPin(g, px, py, R * 0.075);
    },
  };
  return m;
}

function tripHammer(ctx: MCtx): Machine {
  const { cx, cy, R, ballR, arena } = ctx;
  const gap = ballR * 0.45;
  const floor = arena.ray(cx, cy, 0, 1);
  const px = cx - R * 1.28, py = cy + R * 0.42;
  const hx = cx + R * 0.02, hy = cy + floor - gap - R * 0.2;
  const L = Math.hypot(hx - px, hy - py);
  const aImp = Math.atan2(hy - py, hx - px);
  const c = Math.cos(aImp), s = Math.sin(aImp);
  const toLocal = (wx: number, wy: number): V2 => {
    const dx = wx - px, dy = wy - py;
    return [dx * c + dy * s, -dx * s + dy * c];
  };
  // striking face sampled on the floor (gap above it) at the moment of impact
  const face: V2[] = [];
  const hw = R * 0.17;
  for (let k = 0; k <= 8; k++) {
    const x = hx - hw + (2 * hw * k) / 8;
    face.push(toLocal(x, cy + arena.ray(x, cy, 0, 1) - gap));
  }
  const top = face.map(([x, y]) => [x, y - R * 0.34] as V2);
  const head = new Part([...face, ...top]);
  const arm = new Part(rect(L - R * 0.45, L - R * 0.05, R * 0.09));
  arm.visible = false;
  const aUp = aImp - 0.62;
  const P = 1.5;
  let last = 0;
  let ang = aUp;
  const pos = (ph: number) => {
    if (ph < 0.5) return aImp - (aImp - aUp) * smooth(ph / 0.5);
    if (ph < 0.58) return aUp;
    if (ph < 0.7) return aUp + (aImp - aUp) * ((ph - 0.58) / 0.12) ** 2;
    if (ph < 0.8) return aImp - 0.03 * Math.sin(((ph - 0.7) / 0.1) * Math.PI);
    return aImp;
  };
  const m: Machine = {
    id: 'triphammer',
    parts: [arm, head],
    load: 0,
    capacity: 0.6,
    spawn: [cx, cy + R * 0.5],
    update(t) {
      const ph = frac(t / P);
      ang = pos(ph);
      arm.set(px, py, ang);
      head.set(px, py, ang);
      m.load = (ang - aUp) / (aImp - aUp);
      if (last < 0.7 && ph >= 0.7) ctx.sfx('clank', 1.2, 0.1);
      last = ph;
    },
    drawBack(g, t) {
      // timber frame + cam wheel driving the helve tail
      beam(g, px - 40, py - 30, 80, cy + R + 160 - py + 30, '#5b3a1e');
      const camA = (t / P) * Math.PI * 2;
      g.save();
      g.translate(px - 10, py - 120);
      g.rotate(camA);
      g.fillStyle = '#3b2a1a';
      g.beginPath();
      g.arc(0, 0, 60, 0, Math.PI * 2);
      g.fill();
      for (let k = 0; k < 4; k++) {
        g.fillStyle = '#7a828a';
        g.save();
        g.rotate((k * Math.PI) / 2);
        g.fillRect(48, -10, 26, 20);
        g.restore();
      }
      g.restore();
      pivotPin(g, px - 10, py - 120, 14);
      // helve outside the ring
      g.save();
      g.translate(px, py);
      g.rotate(ang);
      const gr = g.createLinearGradient(0, -R * 0.05, 0, R * 0.05);
      gr.addColorStop(0, '#a87444');
      gr.addColorStop(1, '#5b3a1e');
      g.fillStyle = gr;
      g.fillRect(-R * 0.2, -R * 0.05, L - R * 0.05 + R * 0.2, R * 0.1);
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = 2;
      g.strokeRect(-R * 0.2, -R * 0.05, L - R * 0.05 + R * 0.2, R * 0.1);
      g.restore();
      pivotPin(g, px, py, R * 0.08);
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront(g) {
      g.save();
      g.translate(px, py);
      g.rotate(ang);
      g.fillStyle = '#2b2f35';
      g.fillRect(L - R * 0.3, -R * 0.07, R * 0.12, R * 0.14);
      g.restore();
    },
  };
  return m;
}

function metronome(ctx: MCtx): Machine {
  const { cx, cy, R } = ctx;
  const A = 1.0, beta = 0.17;
  const { head: bob, Lh, Li, gap } = arcHead(ctx, A, beta, R * 0.2);
  const rod = new Part(rect(-R * 0.62, Li + 2, R * 0.05));
  const weight = new Part([[-R * 0.42, -R * 0.11], [-R * 0.26, -R * 0.08], [-R * 0.26, R * 0.08], [-R * 0.42, R * 0.11]]);
  const anvils = makeAnvils(cx, cy, R, A, beta, gap, Lh, Li);
  const P = 1.4;
  let lastSide = 0;
  let th = Math.PI / 2;
  const m: Machine = {
    id: 'metronome',
    parts: [bob, rod, weight, ...anvils],
    load: 0,
    capacity: 0.6,
    spawn: [cx + R * 0.3, cy + R * 0.6],
    update(t) {
      const v = Math.max(-1, Math.min(1, 1.25 * Math.sin((t / P) * Math.PI * 2)));
      th = Math.PI / 2 + A * v;
      bob.set(cx, cy, th);
      rod.set(cx, cy, th);
      weight.set(cx, cy, th);
      for (const a of anvils) a.set(cx, cy, 0);
      m.load = Math.abs(v);
      const side = v >= 1 ? 1 : v <= -1 ? -1 : 0;
      if (side !== 0 && side !== lastSide) ctx.sfx('clank', 0.9, -side * 0.5);
      if (side !== 0 || Math.abs(v) < 0.2) lastSide = side;
      if (Math.abs(v) < 0.02) ctx.sfx('tick');
    },
    drawBack(g) {
      g.fillStyle = '#5a3418';
      g.beginPath();
      g.moveTo(cx - R * 0.55, cy + R + 150);
      g.lineTo(cx + R * 0.55, cy + R + 150);
      g.lineTo(cx + R * 0.16, cy - R - 200);
      g.lineTo(cx - R * 0.16, cy - R - 200);
      g.fill();
      g.strokeStyle = '#2b170a';
      g.lineWidth = 4;
      g.stroke();
      g.fillStyle = '#e8d8b0';
      g.font = 'bold 18px monospace';
      g.textAlign = 'center';
      ['LARGO', 'ADAGIO', 'ANDANTE', 'ALLEGRO', 'PRESTO'].forEach((t, i) => g.fillText(t, cx, cy - R - 160 + i * 24));
    },
    drawFront(g) {
      pivotPin(g, cx, cy, R * 0.08);
    },
  };
  return m;
}

function hookCrush(ctx: MCtx): Machine {
  const { cx, cy, R } = ctx;
  const A = 1.3, beta = 0.21;
  const { head, Lh, Li, gap } = arcHead(ctx, A, beta, R * 0.3);
  const chain = new Part(rect(-R * 0.1, Li + 2, R * 0.04));
  const anvils = makeAnvils(cx, cy, R, A, beta, gap, Lh, Li);
  head.visible = false;
  const P = 1.9;
  let lastSide = 0;
  let ang = Math.PI / 2;
  const m: Machine = {
    id: 'hook',
    parts: [head, chain, ...anvils],
    load: 0,
    capacity: 0.6,
    spawn: [cx - R * 0.3, cy + R * 0.6],
    update(t) {
      const v = Math.max(-1, Math.min(1, 1.25 * Math.sin((t / P) * Math.PI * 2)));
      ang = Math.PI / 2 + A * v;
      head.set(cx, cy, ang);
      chain.set(cx, cy, ang);
      for (const a of anvils) a.set(cx, cy, 0);
      m.load = Math.abs(v);
      const side = v >= 1 ? 1 : v <= -1 ? -1 : 0;
      if (side !== 0 && side !== lastSide) ctx.sfx('clank', 1, side * 0.6);
      if (side !== 0 || Math.abs(v) < 0.2) lastSide = side;
    },
    drawBack(g, t) {
      const top = cy - R - 240;
      beam(g, cx - R - 60, top, 2 * R + 120, 56, '#d48a00');
      beam(g, cx - R - 60, top, 50, cy + R + 160 - top, '#d48a00');
      beam(g, cx + R + 10, top, 50, cy + R + 160 - top, '#d48a00');
      g.fillStyle = '#2a2f35';
      g.fillRect(cx - 70, top + 56, 140, 60);
      motor(g, cx - 75, top - 70, 150, 70, t);
      g.strokeStyle = '#111';
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(cx, top + 116);
      g.lineTo(cx, cy - R);
      g.stroke();
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront(g) {
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      // chain links
      g.lineWidth = 6;
      const step = R * 0.07;
      for (let s2 = 0, k = 0; s2 < Li - step * 0.5; s2 += step, k++) {
        g.strokeStyle = k % 2 ? '#7b858d' : '#c7ced4';
        g.beginPath();
        if (k % 2 === 0) g.ellipse(s2 + step / 2, 0, step * 0.62, R * 0.024, 0, 0, Math.PI * 2);
        else { g.moveTo(s2, 0); g.lineTo(s2 + step, 0); }
        g.stroke();
      }
      // forged crane hook body (solid block with J profile)
      const mid = (Li + Lh) / 2, hr = (Lh - Li) / 2;
      const gr = g.createRadialGradient(mid - hr * 0.3, -hr * 0.3, 2, mid, 0, hr * 2.2);
      gr.addColorStop(0, '#f2c14e');
      gr.addColorStop(0.6, '#d48a00');
      gr.addColorStop(1, '#6b4300');
      g.fillStyle = gr;
      g.beginPath();
      for (let k = 0; k <= 12; k++) {
        const a = -beta + (2 * beta * k) / 12;
        g.lineTo(Math.cos(a) * Lh, Math.sin(a) * Lh);
      }
      g.lineTo(Math.cos(beta) * Li, Math.sin(beta) * Li);
      g.lineTo(Math.cos(-beta) * Li, Math.sin(-beta) * Li);
      g.closePath();
      g.fill();
      g.strokeStyle = '#2b1b00';
      g.lineWidth = 3;
      g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.55)';
      g.lineWidth = hr * 0.35;
      g.beginPath();
      g.arc(mid, hr * 0.15, hr * 0.62, -Math.PI * 0.5, Math.PI * 0.9);
      g.stroke();
      g.fillStyle = '#141414';
      g.font = `bold ${hr * 0.45}px monospace`;
      g.textAlign = 'center';
      g.fillText('50T', mid - hr * 0.1, -hr * 0.45);
      g.restore();
      pivotPin(g, cx, cy, R * 0.07);
    },
  };
  return m;
}

function swingCrush(ctx: MCtx): Machine {
  const { cx, cy, R } = ctx;
  const A = 1.95, beta = 0.2;
  const { head, Lh, Li, gap } = arcHead(ctx, A, beta, R * 0.27);
  const arm = new Part(rect(-R * 0.12, Li + 4, R * 0.1));
  const hub = new Part(null, R * 0.13);
  const anvils = makeAnvils(cx, cy, R, A, beta, gap, Lh, Li);
  const P = 2.4;
  let ang = Math.PI / 2;
  let lastSide = 0;
  const m: Machine = {
    id: 'swing',
    parts: [head, arm, hub, ...anvils],
    load: 0,
    capacity: 0.6,
    update(t) {
      const v = Math.max(-1, Math.min(1, 1.25 * Math.sin((t / P) * Math.PI * 2)));
      ang = Math.PI / 2 + A * v;
      head.set(cx, cy, ang);
      arm.set(cx, cy, ang);
      hub.set(cx, cy, ang);
      for (const a of anvils) a.set(cx, cy, 0);
      m.load = 1 - Math.abs(v);
      const side = v >= 1 ? 1 : v <= -1 ? -1 : 0;
      if (side !== 0 && side !== lastSide) ctx.sfx('clank', 1.1, side * 0.5);
      if (side !== 0 || Math.abs(v) < 0.2) lastSide = side;
      if (Math.abs(v) < 0.02) ctx.sfx('whoosh');
    },
    drawBack(g, t) {
      motor(g, cx - 75, cy - R - 140, 150, 80, t);
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront(g) {
      pivotPin(g, cx, cy, R * 0.1);
    },
  };
  return m;
}

function revolver(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.45;
  const W = R * 0.3, th = R * 0.2;
  const angs = Array.from({ length: 6 }, (_, k) => (k / 6) * Math.PI * 2 + Math.PI / 2);
  const pre = angs.map((a) => ramGeom(ctx, cx, cy, a, W, th, { flat: true, gap }));
  const geos = angs.map((a, k) => {
    const opp = pre[(k + 3) % 6];
    return ramGeom(ctx, cx, cy, a, W, th, { flat: true, stopAt: -opp.sMin - th * 0 - gap, gap });
  });
  const rams = geos.map((g) => new Part(g.verts));
  const rods = geos.map(() => {
    const r = new Part(rect(-th - R * 3, -th, R * 0.09));
    r.visible = false;
    return r;
  });
  const P = 3.0;
  let lastSlot = -1;
  let lastLocal = 0;
  const m: Machine = {
    id: 'revolver',
    parts: [...rams, ...rods],
    load: 0,
    capacity: 0.6,
    update(t) {
      const ph = frac(t / P) * 6;
      const slot = Math.floor(ph);
      const local = ph - slot;
      for (let k = 0; k < 6; k++) placeRam(rams[k], rods[k], geos[k], k === slot ? pressCurve(local, 0.35, 0.1, 0.4) : 0);
      m.load = pressCurve(local, 0.35, 0.1, 0.4);
      if (slot !== lastSlot) {
        ctx.sfx('tick', 0.6);
        lastSlot = slot;
      }
      if (lastLocal < 0.35 && local >= 0.35) ctx.sfx('clank', 0.9);
      lastLocal = local;
    },
    drawBack(g) {
      for (let k = 0; k < 6; k++) {
        const gg = geos[k];
        const [bx, by] = backPoint(rams[k], gg);
        chromeRod(g, cx - gg.dx * (R + 30), cy - gg.dy * (R + 30), bx, by, R * 0.09);
        hydraulicCylinder(g, cx - gg.dx * (R + 220), cy - gg.dy * (R + 220), cx - gg.dx * (R + 12), cy - gg.dy * (R + 12), R * 0.2, '#6b21a8', k === Math.floor(frac(lastSlot / 6) * 6) ? m.load : 0);
      }
    },
    drawFront() {},
  };
  return m;
}

function jawCrusher(ctx: MCtx): Machine {
  const { cx, cy, R, ballR, arena } = ctx;
  const topY = cy - R * 0.45;
  const topX = R * 0.42, botX = R * 0.07;
  const botY = cy + arena.ray(cx, cy, 0, 1) - ballR * 0.3;
  const len = Math.hypot(topX - botX, botY - topY);
  const mkJaw = (side: 1 | -1) => {
    const pvx = cx + side * topX, pvy = topY;
    const rest = Math.atan2(botY - topY, side * (botX - topX));
    const ca = Math.cos(rest), sa = Math.sin(rest);
    const toLocal = (wx: number, wy: number): V2 => [wx * ca + wy * sa, -wx * sa + wy * ca];
    const roof = toLocal(side * R * 0.95, -R * 0.62);
    const body = side * -1;
    const part = new Part([[0, 0], [len + R * 0.4, 0], [len + R * 0.4, body * R * 1.3], roof]);
    return { part, pvx, pvy, rest };
  };
  const JR = mkJaw(1), JL = mkJaw(-1);
  const openGap = ballR * 4.2, closeGap = ballR * 0.3;
  // each jaw closes half of the gap
  const dOpen = (openGap - 2 * botX) / 2 / len;
  const dClose = (closeGap - 2 * botX) / 2 / len;
  const P = 0.6;
  let last = 0;
  let ang = JR.rest;
  let angL = JL.rest;
  const pvx = JR.pvx, pvy = JR.pvy;
  const m: Machine = {
    id: 'jaw',
    parts: [JL.part, JR.part],
    load: 0,
    capacity: 0.6,
    spawn: [cx, cy + R * 0.2],
    update(t) {
      const ph = frac(t / P);
      const e = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);
      const d = lerp(dOpen, dClose, e);
      ang = JR.rest - d;
      angL = JL.rest + d;
      JR.part.set(JR.pvx, JR.pvy, ang);
      JL.part.set(JL.pvx, JL.pvy, angL);
      m.load = e;
      if (last < 0.5 && ph >= 0.5) ctx.sfx('clank', 0.7);
      last = ph;
    },
    drawBack(g, t) {
      const fx = cx + R * 0.72, fy = cy - R - 120;
      g.save();
      g.translate(fx, fy);
      g.rotate((t / P) * Math.PI * 2);
      g.fillStyle = '#30363c';
      g.beginPath();
      g.arc(0, 0, R * 0.26, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#8b949c';
      g.lineWidth = 6;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * R * 0.24, Math.sin(a) * R * 0.24);
        g.stroke();
      }
      g.restore();
      pivotPin(g, fx, fy, 22);
      g.strokeStyle = '#141414';
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(pvx, pvy);
      g.moveTo(cx - R * 0.72, fy);
      g.lineTo(JL.pvx, JL.pvy);
      g.stroke();
      pivotPin(g, cx - R * 0.72, fy, 22);
      motor(g, cx - R - 20, cy - R - 230, 160, 90, t);
      pedestal(g, cx, cy + R * 0.9, R * 1.7, cy + R + 160);
    },
    drawFront(g) {
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = 3;
      for (const [J, a, sd] of [[JR, ang, -1], [JL, angL, 1]] as const) {
        g.save();
        g.translate(J.pvx, J.pvy);
        g.rotate(a);
        for (let k = 1; k < 9; k++) {
          g.beginPath();
          g.moveTo((len * k) / 9, 0);
          g.lineTo((len * k) / 9, sd * 14);
          g.stroke();
        }
        g.restore();
        pivotPin(g, J.pvx, J.pvy, R * 0.06);
      }
    },
  };
  return m;
}

// measured share of the arena the balls fill when the platform gives way (ring, r = 9)
const CAPACITY: Partial<Record<MachineId, number>> = {
  press: 0.62, gear: 0.52, vtwin: 0.4, stamp: 0.48, scissors: 0.48, triphammer: 0.64, metronome: 0.61,
  guillotine: 0.54, hook: 0.62, swing: 0.63, revolver: 0.55, jaw: 0.22, twin: 0.58, quad: 0.6, takeover: 0.53,
};

export function createMachine(id: MachineId, ctx: MCtx): Machine {
  const m = buildMachine(id, ctx);
  m.capacity = CAPACITY[id] ?? 0.6;
  return m;
}

function buildMachine(id: MachineId, ctx: MCtx): Machine {
  switch (id) {
    case 'press': return hydraulicPress(ctx);
    case 'twin': return twinPress(ctx);
    case 'takeover': return twinPress(ctx, true);
    case 'quad': return quadPress(ctx);
    case 'guillotine': return guillotine(ctx);
    case 'stamp': return stampMill(ctx);
    case 'vtwin': return vtwin(ctx);
    case 'gear': return gearCrusher(ctx);
    case 'scissors': return scissors(ctx);
    case 'triphammer': return tripHammer(ctx);
    case 'metronome': return metronome(ctx);
    case 'hook': return hookCrush(ctx);
    case 'swing': return swingCrush(ctx);
    case 'revolver': return revolver(ctx);
    case 'jaw': return jawCrusher(ctx);
  }
}

export { edgeEvent };
