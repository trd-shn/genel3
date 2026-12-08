import type { Arena } from './arena';
import { Part, type V2 } from './parts';
import {
  beam,
  beltDrive,
  bolt,
  chromeRod,
  controlPanel,
  FRAME,
  gauge,
  gusset,
  hazardBand,
  hose,
  HYD_BLUE,
  hydraulicCylinder,
  motor,
  nameplate,
  pedestal,
  pivotPin,
  strobeBeacon,
  weldSeam,
  withFrame,
} from './draw';

export type Sfx = 'clank' | 'hiss' | 'tick' | 'whoosh' | 'snap';

export interface MCtx {
  arena: Arena;
  cx: number;
  cy: number;
  R: number;
  ballR: number;
  sfx: (k: Sfx, intensity?: number, pan?: number) => void;
  getFill?: () => number;
  spark?: (x: number, y: number, n?: number) => void;
  exhaust?: (x: number, y: number, vx: number, vy: number) => void;
}

export interface Machine {
  id: MachineId;
  parts: Part[];
  /** 0..1 anlık makine yükü / basıncı (manometre ve telemetri için). */
  load: number;
  /** İlk topun yakalanacağı ideal başlangıç noktası. */
  spawn?: [number, number];
  /** Platformun dolup patladığı ölçülmüş alan oranı. */
  capacity: number;
  /** Makine maksimum tonajı (telemetri için). */
  tonnage: number;
  /** Makine seri kodu. */
  code: string;
  update(t: number): void;
  drawBack(g: CanvasRenderingContext2D, t: number): void;
  drawFront(g: CanvasRenderingContext2D, t: number): void;
}

export const MACHINES = {
  press: 'Hidrolik Pres',
  gear: 'Dişli Kırıcı',
  vtwin: 'V-Twin Motor',
  stamp: 'Tokmaklı Değirmen',
  scissors: 'Dev Makas',
  triphammer: 'Şahmerdan Çekiç',
  metronome: 'Dev Metronom',
  guillotine: 'Giyotin',
  hook: 'Vinç Kancası',
  swing: 'Sallanan Çekiç',
  revolver: '6’lı Revolver Pres',
  jaw: 'Çene Kırıcı',
  twin: 'Çift Hidrolik Pres',
  quad: '4 Yönlü Pres',
  takeover: 'Renk Savaşı (VS)',
} as const;
export type MachineId = keyof typeof MACHINES;

export const MACHINE_SPECS: Record<MachineId, { code: string; tonnage: number; en: string }> = {
  press: { code: 'SCHULER H-400', tonnage: 400, en: 'Hydraulic Press' },
  gear: { code: 'REXROTH G-240', tonnage: 240, en: 'Gear Crusher' },
  vtwin: { code: 'KRAUSS V2-1800', tonnage: 185, en: 'V-Twin Engine' },
  stamp: { code: 'KRUPP SM-4X', tonnage: 320, en: 'Stamp Mill' },
  scissors: { code: 'AMADA SH-280', tonnage: 280, en: 'Giant Scissors' },
  triphammer: { code: 'BECCHE TH-350', tonnage: 350, en: 'Trip Hammer' },
  metronome: { code: 'MÜLLER PM-190', tonnage: 190, en: 'Giant Metronome' },
  guillotine: { code: 'DURMA GL-500', tonnage: 500, en: 'Guillotine' },
  hook: { code: 'DEMAG HK-50T', tonnage: 260, en: 'Hook Crush' },
  swing: { code: 'LIEBHERR SW-310', tonnage: 310, en: 'Swing Crush' },
  revolver: { code: 'KOMATSU RV-600', tonnage: 600, en: 'Revolver' },
  jaw: { code: 'METSO C-120', tonnage: 450, en: 'Jaw Crusher' },
  twin: { code: 'ERMAKSAN TP-2X', tonnage: 480, en: 'Twin Press' },
  quad: { code: 'SIEMAG QP-800', tonnage: 800, en: 'Four-Way Press' },
  takeover: { code: 'ARENA VS-200', tonnage: 360, en: 'Color Takeover' },
};

// ---------- hareket yardımcıları ----------
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (u: number) => {
  u = clamp01(u);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const frac = (x: number) => x - Math.floor(x);

/** Sanayi pres çevrimi: ivmelenerek iniş, basınç altında bekleme, kontrollü kalkış, bekleme. */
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

/** Kapandığı duvarın profiline tam uyan ezme plakası (boşluk < top yarıçapı ⇒ gerçek sıkışma). */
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
    // arka yüz de çekildiği duvarı takip eder; top plaka arkasına saklanamaz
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

export function fitAngle(ctx: MCtx, parts: Part[], px: number, py: number, a0: number, a1: number, gap: number) {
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

/** Merkez eksenli sarkaç makinelerinin her iki ucundaki sabit çelik örs blokları. */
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

/** Merkez etrafında dönerken duvarı sıyıran yay profilinde ağır çekiç kafası. */
function arcHead(ctx: MCtx, A: number, beta: number, depth: number) {
  const { cx, cy, ballR, arena } = ctx;
  const gap = ballR * 0.42;
  let Lh = Infinity;
  for (let a = Math.PI / 2 - A - beta - 0.05; a <= Math.PI / 2 + A + beta + 0.05; a += 0.01) {
    Lh = Math.min(Lh, arena.ray(cx, cy, Math.cos(a), Math.sin(a)));
  }
  Lh -= gap;
  const Li = Lh - depth;
  const pts: V2[] = [];
  for (let k = 0; k <= 10; k++) {
    const a = -beta + (2 * beta * k) / 10;
    pts.push([Math.cos(a) * Lh, Math.sin(a) * Lh]);
  }
  pts.push([Math.cos(beta) * Li, Math.sin(beta) * Li], [Math.cos(-beta) * Li, Math.sin(-beta) * Li]);
  return { head: new Part(pts), Lh, Li, gap };
}

/** Ortak ağır H-gövde sanayi şasisi (üst kiriş, yan kolonlar, bayrak plakaları, tepe lambası). */
function gantryFrame(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, top: number, t: number, fill: number, color = FRAME) {
  const leftX = cx - R - 80;
  const rightX = cx + R + 16;
  const bot = cy + R + 170;
  beam(g, leftX, top, 64, bot - top, color);
  beam(g, rightX, top, 64, bot - top, color);
  beam(g, leftX - 18, top - 16, 2 * R + 196, 86, color);
  gusset(g, leftX + 64, top + 70, 58, 58, '#232830');
  gusset(g, rightX, top + 70, -58, 58, '#232830');
  weldSeam(g, leftX + 64, top + 70, leftX + 64, top + 128, 4);
  weldSeam(g, rightX, top + 70, rightX, top + 128, 4);
  hazardBand(g, leftX - 18, top + 70, 2 * R + 196, 15);
  // yan koruma tepe lambaları
  const danger = fill > 0.72;
  strobeBeacon(g, leftX + 26, top - 16, t, danger);
  strobeBeacon(g, rightX + 38, top - 16, t + 1.2, danger);
}

// ---------- 15 SANAYİ MAKİNESİ ----------

function hydraulicPress(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.4;
  const geo = ramGeom(ctx, cx, cy, Math.PI / 2, R * 0.86, R * 0.16, { gap });
  const plate = new Part(geo.verts);
  const rod = new Part(rect(-geo.thick - R * 3, -geo.thick, R * 0.14));
  rod.visible = false;
  const P = 1.75;
  let last = 0;
  const m: Machine = {
    id: 'press',
    parts: [plate, rod],
    load: 0,
    capacity: 0.62,
    tonnage: 400,
    code: 'SCHULER H-400',
    update(t) {
      const ph = frac(t / P);
      const e = pressCurve(ph);
      placeRam(plate, rod, geo, e);
      m.load = e;
      if (last < 0.32 && ph >= 0.32) {
        ctx.sfx('clank', 1.05);
        ctx.spark?.(cx - R * 0.25, cy + R - 10, 8);
        ctx.spark?.(cx + R * 0.25, cy + R - 10, 8);
      }
      if (last > ph) {
        ctx.sfx('hiss', 0.85);
        ctx.exhaust?.(cx - R * 0.18, cy - R - 200, -220, -40);
      }
      if (last < 0.42 && ph >= 0.42) {
        ctx.sfx('hiss', 0.55);
        ctx.exhaust?.(cx + R * 0.18, cy - R - 60, 240, -20);
      }
      last = ph;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      const top = cy - R - 310;
      gantryFrame(g, cx, cy, R, top, t, fill);
      nameplate(g, cx, top + 27, 'SCHULER H-400', '400 TON HİDROLİK PRES · 350 BAR');
      const [bx, by] = backPoint(plate, geo);
      const barrelBot = cy - R - 14;
      // çift kılavuz krom sütun (anti-rotasyon)
      chromeRod(g, cx - R * 0.24, top + 84, cx - R * 0.24, barrelBot + 4, 14);
      chromeRod(g, cx + R * 0.24, top + 84, cx + R * 0.24, barrelBot + 4, 14);
      // ana piston mili + çift etkili hidrolik silindir
      chromeRod(g, cx, barrelBot - 30, bx, by, R * 0.14);
      hydraulicCylinder(g, cx, top + 86, cx, barrelBot, R * 0.34, HYD_BLUE, m.load);
      // hidrolik güç ünitesi + çelik örgülü hortumlar
      motor(g, cx - R - 10, top + 128, 152, 84, t, '22 kW');
      hose(g, [[cx - R + 130, top + 148], [cx - R * 0.52, top + 125], [cx - R * 0.34, top + 108], [cx - R * 0.18, top + 126]]);
      hose(g, [[cx - R + 130, top + 178], [cx - R * 0.48, top + 245], [cx - R * 0.32, barrelBot - 35], [cx - R * 0.18, barrelBot - 52]]);
      // gliserinli manometre + dijital kontrol panosu
      gauge(g, cx + R * 0.46, top + 150, 36, Math.max(m.load, fill * 0.85));
      controlPanel(g, cx + R * 0.62, top + 115, 138, 108, m.load, fill, 'PLC-400');
      // ağır kaide
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'H-400 TABLA');
    },
    drawFront(g) {
      // pres plakasında güçlendirme nervürleri ve altıgen cıvatalar
      const c = Math.cos(plate.a), s = Math.sin(plate.a);
      g.save();
      g.translate(plate.x, plate.y);
      g.rotate(plate.a);
      // alt aşınma bandı
      g.strokeStyle = 'rgba(245,184,0,0.65)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-geo.thick * 0.22, -geo.W * 0.46);
      g.lineTo(-geo.thick * 0.22, geo.W * 0.46);
      g.stroke();
      g.restore();
      for (const u of [-0.38, -0.19, 0, 0.19, 0.38]) {
        const lx = -geo.thick * 0.58, ly = u * geo.W;
        bolt(g, plate.x + lx * c - ly * s, plate.y + lx * s + ly * c, 5.2);
      }
    },
  };
  return m;
}

function twinPress(ctx: MCtx, takeover = false): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.4;
  const W = R * 0.48, th = R * 0.16;
  const gL = ramGeom(ctx, cx - W / 2, cy, Math.PI / 2, W, th, { gap });
  const gR = ramGeom(ctx, cx + W / 2, cy, Math.PI / 2, W, th, { gap });
  const L = new Part(gL.verts), Rr = new Part(gR.verts);
  const rl = new Part(rect(-th - R * 3, -th, R * 0.105)), rr = new Part(rect(-th - R * 3, -th, R * 0.105));
  rl.visible = rr.visible = false;
  if (takeover) {
    L.team = 0; Rr.team = 1; rl.team = 0; rr.team = 1;
  }
  const P = takeover ? 1.45 : 1.6;
  let l1 = 0, l2 = 0;
  let loadL = 0, loadR = 0;
  const m: Machine = {
    id: takeover ? 'takeover' : 'twin',
    parts: [L, Rr, rl, rr],
    load: 0,
    capacity: takeover ? 0.54 : 0.58,
    tonnage: takeover ? 360 : 480,
    code: takeover ? 'ARENA VS-200' : 'ERMAKSAN TP-2X',
    spawn: [cx - W / 2, cy + R * 0.3],
    update(t) {
      const ph = frac(t / P), ph2 = frac(t / P + 0.5);
      loadL = pressCurve(ph, 0.3, 0.08, 0.4);
      loadR = pressCurve(ph2, 0.3, 0.08, 0.4);
      placeRam(L, rl, gL, loadL);
      placeRam(Rr, rr, gR, loadR);
      m.load = Math.max(loadL, loadR);
      if (l1 < 0.3 && ph >= 0.3) {
        ctx.sfx('clank', 1, -0.4);
        ctx.spark?.(cx - W * 0.45, cy + R - 20, 7);
      }
      if (l2 < 0.3 && ph2 >= 0.3) {
        ctx.sfx('clank', 1, 0.4);
        ctx.spark?.(cx + W * 0.45, cy + R - 20, 7);
      }
      if (l1 > ph) ctx.sfx('hiss', 0.55);
      if (l2 > ph2) ctx.sfx('hiss', 0.55);
      l1 = ph; l2 = ph2;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      const top = cy - R - 310;
      gantryFrame(g, cx, cy, R, top, t, fill);
      nameplate(g, cx, top + 27, takeover ? 'COLOR TAKEOVER · VS' : 'ERMAKSAN TP-2X', 'ÇİFT SENKRON HİDROLİK PRES');
      const barrelBot = cy - R - 14;
      for (const [p, geo, col, ld] of [
        [L, gL, takeover ? '#c1121f' : HYD_BLUE, loadL],
        [Rr, gR, takeover ? '#1d4ed8' : HYD_BLUE, loadR],
      ] as const) {
        const [bx, by] = backPoint(p, geo);
        chromeRod(g, geo.ox, barrelBot - 30, bx, by, R * 0.105);
        hydraulicCylinder(g, geo.ox, top + 86, geo.ox, barrelBot, R * 0.25, col, ld);
      }
      hose(g, [[cx - W / 2 - 52, top + 135], [cx - R + 20, top + 160], [cx - R + 30, top + 230], [cx - W / 2 - 52, barrelBot - 45]]);
      hose(g, [[cx + W / 2 + 52, top + 135], [cx + R - 20, top + 160], [cx + R - 30, top + 230], [cx + W / 2 + 52, barrelBot - 45]]);
      gauge(g, cx, top + 168, 28, m.load);
      controlPanel(g, cx + R * 0.65, top + 120, 128, 102, m.load, fill, takeover ? 'VS-CTRL' : 'TP-2X');
      motor(g, cx - R + 2, top + 126, 134, 78, t, '30 kW');
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, takeover ? 'ARENA VS' : 'TP-2X TABLA');
    },
    drawFront(g) {
      for (const [p, geo] of [[L, gL], [Rr, gR]] as const) {
        const c = Math.cos(p.a), s = Math.sin(p.a);
        for (const u of [-0.3, 0, 0.3]) {
          const lx = -geo.thick * 0.55, ly = u * geo.W;
          bolt(g, p.x + lx * c - ly * s, p.y + lx * s + ly * c, 4.5);
        }
      }
    },
  };
  return m;
}

function quadPress(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.4;
  const W = R * 0.44, th = R * 0.17;
  const geos = [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((a) => ramGeom(ctx, cx, cy, a, W, th, { flat: true, stopAt: -gap / 2, gap }));
  const rams = geos.map((g) => new Part(g.verts));
  const rods = geos.map(() => {
    const r = new Part(rect(-th - R * 3, -th, R * 0.105));
    r.visible = false;
    return r;
  });
  const P = 2.05;
  let last = 0;
  let eH = 0, eV = 0;
  const m: Machine = {
    id: 'quad',
    parts: [...rams, ...rods],
    load: 0,
    capacity: 0.6,
    tonnage: 800,
    code: 'SIEMAG QP-800',
    update(t) {
      const ph = frac(t / P);
      eH = pressCurve(ph, 0.24, 0.06, 0.2);
      eV = pressCurve(frac(ph + 0.5), 0.24, 0.06, 0.2);
      placeRam(rams[0], rods[0], geos[0], eH);
      placeRam(rams[2], rods[2], geos[2], eH);
      placeRam(rams[1], rods[1], geos[1], eV);
      placeRam(rams[3], rods[3], geos[3], eV);
      m.load = Math.max(eH, eV);
      if ((last < 0.24 && ph >= 0.24) || (last < 0.74 && ph >= 0.74)) {
        ctx.sfx('clank', 1.0);
        ctx.spark?.(cx, cy, 10);
      }
      if ((last < 0.5 && ph >= 0.5) || last > ph) ctx.sfx('hiss', 0.55);
      last = ph;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      // sekizgen ağır dış bağlantı halkası
      g.save();
      g.strokeStyle = '#252a32';
      g.lineWidth = 38;
      g.beginPath();
      g.arc(cx, cy, R + 122, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#4a525e';
      g.lineWidth = 24;
      g.stroke();
      g.strokeStyle = '#0d0f12';
      g.lineWidth = 3;
      g.stroke();
      g.restore();
      for (let k = 0; k < 4; k++) {
        const gg = geos[k];
        const [bx, by] = backPoint(rams[k], gg);
        const far = R + 245, near = R + 12;
        const ld = k % 2 === 0 ? eH : eV;
        chromeRod(g, cx - gg.dx * (R + 30), cy - gg.dy * (R + 30), bx, by, R * 0.105);
        hydraulicCylinder(g, cx - gg.dx * far, cy - gg.dy * far, cx - gg.dx * near, cy - gg.dy * near, R * 0.25, '#c2590a', ld);
      }
      // diyagonal yüksek basınç manifold hortumları
      for (let k = 0; k < 4; k++) {
        const a1 = (k * Math.PI) / 2 + 0.18;
        const a2 = ((k + 1) * Math.PI) / 2 - 0.18;
        const rr = R + 128;
        hose(g, [
          [cx + Math.cos(a1) * rr, cy + Math.sin(a1) * rr],
          [cx + Math.cos((a1 + a2) / 2) * (rr + 42), cy + Math.sin((a1 + a2) / 2) * (rr + 42)],
          [cx + Math.cos((a1 + a2) / 2) * (rr + 42), cy + Math.sin((a1 + a2) / 2) * (rr + 42)],
          [cx + Math.cos(a2) * rr, cy + Math.sin(a2) * rr],
        ], 8);
      }
      gauge(g, cx + R * 0.85, cy - R * 0.85, 32, m.load);
      controlPanel(g, cx - R * 1.05, cy - R * 1.15, 132, 102, m.load, fill, 'QP-800');
      strobeBeacon(g, cx + R * 0.85, cy - R * 1.05, t, fill > 0.72);
      nameplate(g, cx, cy + R + 265, 'SIEMAG QP-800', '4 EKSENLİ 800T İZOSTATİK PRES');
    },
    drawFront(g) {
      for (let k = 0; k < 4; k++) {
        const p = rams[k], geo = geos[k];
        const c = Math.cos(p.a), s = Math.sin(p.a);
        for (const u of [-0.3, 0, 0.3]) {
          const lx = -geo.thick * 0.52, ly = u * geo.W;
          bolt(g, p.x + lx * c - ly * s, p.y + lx * s + ly * c, 4.5);
        }
      }
    },
  };
  return m;
}

function guillotine(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.4;
  const geo = ramGeom(ctx, cx, cy, Math.PI / 2, R * 0.68, R * 0.14, { gap });
  const blade = new Part(geo.verts);
  const stem = new Part(rect(-geo.thick - R * 3, -geo.thick, R * 0.085));
  stem.visible = false;
  const P = 2.0;
  let last = 0;
  const pos = (ph: number) => {
    if (ph < 0.11) return (ph / 0.11) ** 2; // serbest düşüş
    if (ph < 0.28) return 1 - 0.025 * Math.sin(((ph - 0.11) / 0.17) * Math.PI) * Math.exp(-(ph - 0.11) * 20);
    if (ph < 0.84) return 1 - smooth((ph - 0.28) / 0.56);
    return 0;
  };
  const m: Machine = {
    id: 'guillotine',
    parts: [blade, stem],
    load: 0,
    capacity: 0.55,
    tonnage: 500,
    code: 'DURMA GL-500',
    update(t) {
      const ph = frac(t / P);
      const e = pos(ph);
      placeRam(blade, stem, geo, e);
      m.load = e;
      if (last > ph) ctx.sfx('whoosh');
      if (last < 0.11 && ph >= 0.11) {
        ctx.sfx('clank', 1.35);
        ctx.spark?.(cx - R * 0.2, cy + R - 10, 10);
        ctx.spark?.(cx + R * 0.2, cy + R - 10, 10);
      }
      last = ph;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      const top = cy - R - 335;
      // çelik kılavuz raylı giyotin dikmeleri
      beam(g, cx - R * 0.52, top, 52, cy - top + R * 0.22, '#2d333b');
      beam(g, cx + R * 0.52 - 52, top, 52, cy - top + R * 0.22, '#2d333b');
      // iç krom kızak rayları
      chromeRod(g, cx - R * 0.39, top + 50, cx - R * 0.39, cy - R + 12, 12);
      chromeRod(g, cx + R * 0.39, top + 50, cx + R * 0.39, cy - R + 12, 12);
      beam(g, cx - R * 0.66, top - 28, R * 1.32, 68, '#2d333b');
      hazardBand(g, cx - R * 0.66, top + 40, R * 1.32, 14);
      gusset(g, cx - R * 0.52 + 52, top + 54, 42, 42);
      gusset(g, cx + R * 0.52 - 52, top + 54, -42, 42);
      nameplate(g, cx, top + 6, 'DURMA GL-500', 'AĞIR ÇELİK GİYOTİN · 500T');
      strobeBeacon(g, cx - R * 0.56, top - 28, t, fill > 0.72);
      strobeBeacon(g, cx + R * 0.56, top - 28, t + 1, fill > 0.72);
      // çelik halat & kasnak
      const pxl = cx, pyl = top + 74;
      pivotPin(g, pxl, pyl, 30);
      const [bx, by] = backPoint(blade, geo);
      g.strokeStyle = '#9aa4ae';
      g.lineWidth = 6;
      g.setLineDash([6, 2]);
      g.beginPath();
      g.moveTo(pxl + 30, pyl);
      g.lineTo(cx + R * 0.72, cy - R - 52);
      g.moveTo(pxl, pyl + 28);
      g.lineTo(bx, by - R * 0.24);
      g.stroke();
      g.setLineDash([]);
      // ağır döküm ağırlık bloğu (ram head)
      const headY = by - R * 0.26;
      g.fillStyle = '#252a31';
      g.fillRect(bx - R * 0.26, headY, R * 0.52, R * 0.26);
      g.strokeStyle = '#090b0d';
      g.lineWidth = 2.5;
      g.strokeRect(bx - R * 0.26, headY, R * 0.52, R * 0.26);
      bolt(g, bx - R * 0.18, headY + R * 0.09, 6);
      bolt(g, bx + R * 0.18, headY + R * 0.09, 6);
      hazardBand(g, bx - R * 0.26, by - R * 0.065, R * 0.52, R * 0.065);
      chromeRod(g, bx, by - R * 0.065, bx, by, R * 0.085);
      // elektrikli vinç & pano
      motor(g, cx + R * 0.55, cy - R - 115, 145, 82, last * 16, '18.5 kW');
      controlPanel(g, cx - R * 1.0, cy - R - 135, 130, 102, m.load, fill, 'GL-500');
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'GL-500 ÖRS');
    },
    drawFront(g) {
      // bilenmiş bıçak ağzı parlama şeridi
      g.save();
      g.translate(blade.x, blade.y);
      g.rotate(blade.a);
      const gr = g.createLinearGradient(-geo.thick * 0.45, 0, 0, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.65, 'rgba(255,255,255,0.48)');
      gr.addColorStop(1, 'rgba(255,255,255,0.85)');
      g.fillStyle = gr;
      g.fillRect(-geo.thick * 0.45, -geo.W / 2, geo.thick * 0.45, geo.W);
      g.restore();
    },
  };
  return m;
}

function stampMill(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.4;
  const offs = [-0.45, -0.15, 0.15, 0.45];
  const order = [0, 2, 1, 3];
  const geos = offs.map((u) => ramGeom(ctx, cx + u * R, cy, Math.PI / 2, R * 0.296, R * 0.2, { gap }));
  const heads = geos.map((g) => new Part(g.verts));
  const stems = geos.map(() => {
    const s = new Part(rect(-R * 0.2 - R * 3, -R * 0.2, R * 0.065));
    s.visible = false;
    return s;
  });
  const P = 1.65;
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
    capacity: 0.48,
    tonnage: 320,
    code: 'KRUPP SM-4X',
    update(t) {
      let ld = 0;
      for (let i = 0; i < 4; i++) {
        const ph = frac(t / P + order[i] * 0.25);
        const e = curve(ph);
        placeRam(heads[i], stems[i], geos[i], e);
        ld = Math.max(ld, e);
        if (lastPh[i] < 0.1 && ph >= 0.1) {
          ctx.sfx('clank', 0.78, offs[i]);
          ctx.spark?.(cx + offs[i] * R, cy + R - 18, 5);
        }
        lastPh[i] = ph;
      }
      m.load = ld;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      const top = cy - R - 275;
      beam(g, cx - R * 0.86, top - 25, 58, cy - top + 60, '#3a3228');
      beam(g, cx + R * 0.86 - 58, top - 25, 58, cy - top + 60, '#3a3228');
      beam(g, cx - R * 0.92, top - 50, R * 1.84, 48, '#3a3228');
      beam(g, cx - R * 0.9, cy - R - 76, R * 1.8, 38, '#2b3038');
      hazardBand(g, cx - R * 0.9, cy - R - 38, R * 1.8, 12);
      nameplate(g, cx, top - 26, 'KRUPP SM-4X', '4 TOKMAKLI KAM MİLLİ DEĞİRMEN');
      strobeBeacon(g, cx - R * 0.78, top - 50, t, fill > 0.72);
      // ana eksantrik kam mili
      const shaftY = top + 36;
      chromeRod(g, cx - R * 0.86, shaftY, cx + R * 0.86, shaftY, 22);
      for (let i = 0; i < 4; i++) {
        const [bx, by] = backPoint(heads[i], geos[i]);
        const x = cx + offs[i] * R;
        chromeRod(g, x, shaftY + 40, bx, by, R * 0.065);
        // pirinç itici bilezik (tappet collar)
        const collarY = Math.max(shaftY + 42, by - R * 0.52);
        g.fillStyle = '#c89b32';
        g.fillRect(x - 22, collarY, 44, 18);
        g.strokeStyle = '#111';
        g.strokeRect(x - 22, collarY, 44, 18);
        // dönen çelik kam lobu
        const ang = (t / P + order[i] * 0.25) * Math.PI * 2;
        g.save();
        g.translate(x + 34, shaftY);
        g.rotate(ang);
        g.fillStyle = '#4c545e';
        g.beginPath();
        g.ellipse(16, 0, 38, 18, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#0d0f12';
        g.lineWidth = 2;
        g.stroke();
        g.restore();
        bolt(g, x + 34, shaftY, 6);
        // kılavuz yatak bloğu
        g.fillStyle = '#20242a';
        g.fillRect(x - 24, cy - R - 72, 48, 32);
        bolt(g, x - 16, cy - R - 56, 3);
        bolt(g, x + 16, cy - R - 56, 3);
      }
      // tahrik motoru & kayış
      motor(g, cx + R * 0.78, top + 40, 126, 74, t, '25 kW');
      beltDrive(g, cx + R * 0.82, shaftY, 24, cx + R * 0.88, top + 72, 16, t);
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'SM-4X HAVAN');
    },
    drawFront(g) {
      for (let i = 0; i < 4; i++) {
        const p = heads[i], geo = geos[i];
        const c = Math.cos(p.a), s = Math.sin(p.a);
        const lx = -geo.thick * 0.55;
        bolt(g, p.x + lx * c, p.y + lx * s, 4.5);
        g.fillStyle = 'rgba(255,255,255,0.65)';
        g.font = '900 16px monospace';
        g.textAlign = 'center';
        g.fillText(`0${i + 1}`, p.x, p.y - geo.thick * 0.18);
      }
    },
  };
  return m;
}

function vtwin(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.4;
  const alpha = 0.38;
  const crankX = cx, crankY = cy + R * 1.7;
  const off = 1.7 * R * Math.tan(alpha);
  const W = R * 0.42, th = R * 0.3;
  const gA = ramGeom(ctx, cx - off, cy, -Math.PI / 2 - alpha, W, th, { gap });
  const gB = ramGeom(ctx, cx + off, cy, -Math.PI / 2 + alpha, W, th, { gap });
  const A = new Part(gA.verts), B = new Part(gB.verts);
  const rA = new Part(rect(-th - R * 3, -th, R * 0.1)), rB = new Part(rect(-th - R * 3, -th, R * 0.1));
  rA.visible = rB.visible = false;
  const cornerA: V2 = [gA.ox + gA.dx * gA.sMin + (-gA.dy) * (W / 2), gA.oy + gA.dy * gA.sMin + gA.dx * (W / 2)];
  const cornerB: V2 = [gB.ox + gB.dx * gB.sMin + (-gB.dy) * (-W / 2), gB.oy + gB.dy * gB.sMin + gB.dx * (-W / 2)];
  const deep: V2 = [cx, cy + R * 1.5];
  const wedge = new Part([[cx, Math.min(cornerA[1], cornerB[1]) - R * 0.12], cornerA, deep, cornerB]);
  wedge.set(0, 0, 0);
  const P = 1.2;
  const lam = 0.3;
  const slider = (th2: number) => Math.cos(th2) + Math.sqrt(1 / (lam * lam) - Math.sin(th2) ** 2);
  const x0 = slider(0), x1 = slider(Math.PI);
  const ext = (th2: number) => (slider(th2) - x1) / (x0 - x1);
  let last = 0;
  let crank = 0;
  const m: Machine = {
    id: 'vtwin',
    parts: [A, B, rA, rB, wedge],
    load: 0,
    capacity: 0.41,
    tonnage: 185,
    code: 'KRAUSS V2-1800',
    update(t) {
      const ph = frac(t / P);
      crank = ph * Math.PI * 2;
      const eA = ext(crank), eB = ext(crank + Math.PI);
      placeRam(A, rA, gA, eA);
      placeRam(B, rB, gB, eB);
      wedge.set(0, 0, 0);
      m.load = Math.max(eA, eB);
      if (last > ph) {
        ctx.sfx('clank', 0.85, -0.4);
        ctx.spark?.(A.x, A.y, 6);
        ctx.exhaust?.(cx - R * 0.55, cy - R * 0.9, -180, -140);
      }
      if (last < 0.5 && ph >= 0.5) {
        ctx.sfx('clank', 0.85, 0.4);
        ctx.spark?.(B.x, B.y, 6);
        ctx.exhaust?.(cx + R * 0.55, cy - R * 0.9, 180, -140);
      }
      last = ph;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      // üst egzoz manifold boruları
      hose(g, [[cx - R * 0.42, cy - R * 0.92], [cx - R * 0.9, cy - R * 1.1], [cx - R * 0.95, cy - R * 0.5], [cx - R * 0.98, cy + R * 0.4]], 18);
      hose(g, [[cx + R * 0.42, cy - R * 0.92], [cx + R * 0.9, cy - R * 1.1], [cx + R * 0.95, cy - R * 0.5], [cx + R * 0.98, cy + R * 0.4]], 18);
      const rc = R * 0.16;
      for (const [part, geo, sgn] of [[A, gA, 0], [B, gB, 1]] as const) {
        const [bx, by] = backPoint(part, geo);
        const bdx = -geo.dx, bdy = -geo.dy;
        const startD = (crankY - cy) / Math.cos(alpha) - R * 0.34;
        const sx = geo.ox + bdx * startD, sy = geo.oy + bdy * startD;
        const ex = geo.ox + bdx * (R * 1.0), ey = geo.oy + bdy * (R * 1.0);
        // hava soğutmalı kanatçıklı V-twin silindir bloğu
        withFrame(g, sx, sy, ex, ey, (len) => {
          for (let k = 0; k < len; k += 13) {
            g.fillStyle = k % 26 ? '#495057' : '#9aa4ae';
            g.fillRect(k, -W * 0.72, 8, W * 1.44);
            g.strokeStyle = '#0d0f12';
            g.lineWidth = 1;
            g.strokeRect(k, -W * 0.72, 8, W * 1.44);
          }
          g.fillStyle = '#1f242b';
          g.fillRect(0, -W * 0.42, len, W * 0.84);
        });
        // dövme çelik biyel kolu (conrod)
        const ca = crank + (sgn ? Math.PI : 0);
        const pinX = crankX + Math.sin(ca + (sgn ? alpha : -alpha)) * rc * (sgn ? 1 : -1);
        const pinY = crankY - Math.cos(ca) * rc;
        g.strokeStyle = '#adb5bd';
        g.lineWidth = 18;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(pinX, pinY);
        g.lineTo(sx, sy);
        g.stroke();
        g.strokeStyle = '#343a40';
        g.lineWidth = 6;
        g.stroke();
        chromeRod(g, sx, sy, bx, by, R * 0.1);
      }
      // alüminyum döküm karter & volan
      g.beginPath();
      g.arc(crankX, crankY, R * 0.39, 0, Math.PI * 2);
      const gr = g.createRadialGradient(crankX - 35, crankY - 35, 10, crankX, crankY, R * 0.39);
      gr.addColorStop(0, '#dde3e8');
      gr.addColorStop(0.6, '#646d76');
      gr.addColorStop(1, '#22262b');
      g.fillStyle = gr;
      g.fill();
      g.strokeStyle = '#090b0d';
      g.lineWidth = 4;
      g.stroke();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        bolt(g, crankX + Math.cos(a) * R * 0.33, crankY + Math.sin(a) * R * 0.33, 4);
      }
      g.save();
      g.translate(crankX, crankY);
      g.rotate(crank);
      g.fillStyle = '#16191e';
      g.beginPath();
      g.arc(0, 0, R * 0.25, Math.PI * 0.12, Math.PI * 0.88);
      g.lineTo(0, 0);
      g.closePath();
      g.fill();
      g.fillStyle = '#d9a400';
      g.beginPath();
      g.arc(0, -rc, 14, 0, Math.PI * 2);
      g.fill();
      g.restore();
      pivotPin(g, crankX, crankY, 26);
      gauge(g, cx - R * 0.72, crankY - 10, 32, m.load, 'RPM');
      controlPanel(g, cx + R * 0.48, crankY - 56, 130, 96, m.load, fill, 'V2-1800');
      strobeBeacon(g, cx, cy - R - 26, t, fill > 0.72);
    },
    drawFront(g) {
      // 3'lü kompresyon & yağ segmanları + piston pimi
      for (const [p, geo] of [[A, gA], [B, gB]] as const) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a);
        for (const k of [0.22, 0.36, 0.50]) {
          g.strokeStyle = 'rgba(0,0,0,0.72)';
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(-geo.thick * k, -geo.W / 2 + 2);
          g.lineTo(-geo.thick * k, geo.W / 2 - 2);
          g.stroke();
          g.strokeStyle = 'rgba(255,255,255,0.35)';
          g.lineWidth = 1;
          g.stroke();
        }
        bolt(g, -geo.thick * 0.74, 0, 7);
        g.restore();
      }
    },
  };
  return m;
}

function gearCrusher(ctx: MCtx): Machine {
  const { cx, cy, R, ballR, arena } = ctx;
  const gap = ballR * 0.4;
  let Rp = R * 0.35;
  const teeth = 12;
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
  const th = Rp * 0.31;
  const pitch = (Math.PI * 2) / teeth;
  const mkGear = () => {
    const core = new Part(null, Rp - th / 2);
    const tooth: V2[] = [
      [Rp - th / 2 - 2, -Rp * Math.sin(pitch * 0.28)],
      [Rp + th / 2, -Rp * Math.sin(pitch * 0.16)],
      [Rp + th / 2, Rp * Math.sin(pitch * 0.16)],
      [Rp - th / 2 - 2, Rp * Math.sin(pitch * 0.28)],
    ];
    const ts = Array.from({ length: teeth }, () => new Part(tooth));
    return { core, ts };
  };
  const GA = mkGear(), GB = mkGear();
  const ax = cx - Rp, bx = cx + Rp, gy = cy + yOff;
  const omega = 1.45;
  let lastTooth = 0;
  let angA = 0;
  const m: Machine = {
    id: 'gear',
    parts: [GA.core, ...GA.ts, GB.core, ...GB.ts],
    load: 0.62,
    capacity: 0.52,
    tonnage: 240,
    code: 'REXROTH G-240',
    spawn: [cx, cy - R * 0.5],
    update(t) {
      angA = omega * t;
      const angB = -omega * t + Math.PI + pitch / 2;
      GA.core.set(ax, gy, angA);
      GB.core.set(bx, gy, angB);
      GA.ts.forEach((p, i) => p.set(ax, gy, angA + i * pitch));
      GB.ts.forEach((p, i) => p.set(bx, gy, angB + i * pitch));
      const fill = ctx.getFill?.() ?? 0;
      m.load = 0.45 + 0.55 * fill;
      const tooth = Math.floor(angA / pitch);
      if (tooth !== lastTooth) {
        ctx.sfx('tick', 1);
        lastTooth = tooth;
      }
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      // ağır yan destek ayakları & besleme hunisi silüeti
      beam(g, cx - R - 64, cy - R - 110, 52, R * 2 + 280);
      beam(g, cx + R + 12, cy - R - 110, 52, R * 2 + 280);
      beam(g, cx - R - 76, cy - R - 140, R * 2 + 152, 48);
      hazardBand(g, cx - R - 76, cy - R - 92, R * 2 + 152, 12);
      nameplate(g, cx, cy - R - 116, 'REXROTH G-240', 'ÇİFT ROTORLU DİŞLİ PARÇALAYICI');
      strobeBeacon(g, cx - R - 38, cy - R - 140, t, fill > 0.72);
      strobeBeacon(g, cx + R + 38, cy - R - 140, t + 1, fill > 0.72);
      // alt tahrik motoru + çift V-kayış
      beltDrive(g, cx - 50, cy + R + 90, 26, ax, gy, 32, t);
      beltDrive(g, cx + 50, cy + R + 90, 26, bx, gy, 32, -t);
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170);
      motor(g, cx - 88, cy + R + 45, 176, 92, t, '45 kW');
      controlPanel(g, cx + R * 0.46, cy + R + 36, 134, 102, m.load, fill, 'G-240');
      gauge(g, cx - R * 0.62, cy + R + 82, 32, m.load, 'NM');
    },
    drawFront(g) {
      for (const [x, a, lbl] of [[ax, angA, 'L'], [bx, -angA, 'R']] as const) {
        g.save();
        g.translate(x, gy);
        g.rotate(a);
        // CNC boşaltma delikleri (ağırlık azaltma & soğutma)
        for (let k = 0; k < 6; k++) {
          const aa = (k / 6) * Math.PI * 2;
          g.beginPath();
          g.ellipse(Math.cos(aa) * Rp * 0.52, Math.sin(aa) * Rp * 0.52, Rp * 0.14, Rp * 0.11, aa, 0, Math.PI * 2);
          g.fillStyle = 'rgba(0,0,0,0.55)';
          g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.22)';
          g.lineWidth = 1.5;
          g.stroke();
        }
        // torna işleme çemberleri
        g.strokeStyle = 'rgba(255,255,255,0.25)';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(0, 0, Rp * 0.78, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = 'rgba(245,184,0,0.5)';
        g.lineWidth = 2;
        g.setLineDash([12, 10]);
        g.beginPath();
        g.arc(0, 0, Rp * 0.34, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.restore();
        pivotPin(g, x, gy, Rp * 0.24);
        void lbl;
      }
    },
  };
  return m;
}

function scissors(ctx: MCtx): Machine {
  const { cx, cy, R, ballR, arena } = ctx;
  const gap = ballR * 0.4;
  const px = cx, py = cy;
  const open = 0.7;
  let L = Infinity;
  for (let a = Math.PI / 2 - open - 0.05; a <= Math.PI / 2 + open + 0.05; a += 0.01) {
    L = Math.min(L, arena.ray(px, py, Math.cos(a), Math.sin(a)));
  }
  L = L - gap;
  const bladePts = (s: number): V2[] => [
    [-R * 0.08, -R * 0.075 * s],
    [L * 0.2, -R * 0.085 * s],
    [L, -R * 0.012 * s],
    [L, R * 0.03 * s],
    [-R * 0.08, R * 0.035 * s],
  ];
  const A = new Part(bladePts(1)), B = new Part(bladePts(-1));
  const hA = new Part(rect(-R * 0.62, -R * 0.08, R * 0.075)), hB = new Part(rect(-R * 0.62, -R * 0.08, R * 0.075));
  const anvils = makeAnvils(cx, cy, R, open, Math.atan2(R * 0.02, L), gap, L, L * 0.5);
  const P = 1.55;
  let last = 0;
  let theta = open;
  const m: Machine = {
    id: 'scissors',
    parts: [A, B, hA, hB, ...anvils],
    load: 0,
    capacity: 0.48,
    tonnage: 280,
    code: 'AMADA SH-280',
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
      if (last < 0.28 && ph >= 0.28) {
        ctx.sfx('snap', 1.1);
        ctx.spark?.(cx, cy + L * 0.65, 10);
      }
      last = ph;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      // hidrolik tahrik silindiri üst kollar arasında
      const aL = Math.PI / 2 + theta + Math.PI;
      const aR = Math.PI / 2 - theta + Math.PI;
      const hxL = px + Math.cos(aL) * R * 0.65, hyL = py + Math.sin(aL) * R * 0.65;
      const hxR = px + Math.cos(aR) * R * 0.65, hyR = py + Math.sin(aR) * R * 0.65;
      hydraulicCylinder(g, hxL, hyL, (hxL + hxR) / 2, (hyL + hyR) / 2, 34, '#c1121f', m.load);
      chromeRod(g, (hxL + hxR) / 2, (hyL + hyR) / 2, hxR, hyR, 16);
      // kauçuk kaplı endüstriyel makas kolları
      for (const [s, a, hx, hy] of [[1, aL, hxL, hyL], [-1, aR, hxR, hyR]] as const) {
        g.strokeStyle = '#0d0f12';
        g.lineWidth = 34;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(hx, hy);
        g.stroke();
        g.strokeStyle = s > 0 ? '#b91c1c' : '#1d4ed8';
        g.lineWidth = 26;
        g.stroke();
        g.lineWidth = 22;
        g.beginPath();
        g.ellipse(hx + Math.cos(a) * 44, hy + Math.sin(a) * 44, 54, 34, a, 0, Math.PI * 2);
        g.stroke();
      }
      strobeBeacon(g, cx, cy - R - 180, t, fill > 0.72);
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'AMADA SH-280');
      gauge(g, cx - R * 0.65, cy + R + 78, 30, m.load);
      controlPanel(g, cx + R * 0.45, cy + R + 32, 130, 96, m.load, fill, 'SH-280');
    },
    drawFront(g) {
      pivotPin(g, px, py, R * 0.088);
    },
  };
  return m;
}

function tripHammer(ctx: MCtx): Machine {
  const { cx, cy, R, ballR, arena } = ctx;
  const gap = ballR * 0.4;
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
  const face: V2[] = [];
  const hw = R * 0.21;
  for (let k = 0; k <= 8; k++) {
    const x = hx - hw + (2 * hw * k) / 8;
    face.push(toLocal(x, cy + arena.ray(x, cy, 0, 1) - gap));
  }
  const top = face.map(([x, y]) => [x, y - R * 0.34] as V2);
  const head = new Part([...face, ...top]);
  const arm = new Part(rect(L - R * 0.45, L - R * 0.05, R * 0.09));
  arm.visible = false;
  const aUp = aImp - 0.62;
  const P = 1.02;
  let last = 0;
  let ang = aUp;
  const pos = (ph: number) => {
    if (ph < 0.48) return aImp - (aImp - aUp) * smooth(ph / 0.48);
    if (ph < 0.56) return aUp;
    if (ph < 0.69) return aUp + (aImp - aUp) * ((ph - 0.56) / 0.13) ** 2;
    if (ph < 0.79) return aImp - 0.03 * Math.sin(((ph - 0.69) / 0.1) * Math.PI);
    return aImp;
  };
  const m: Machine = {
    id: 'triphammer',
    parts: [arm, head],
    load: 0,
    capacity: 0.64,
    tonnage: 350,
    code: 'BECCHE TH-350',
    spawn: [cx, cy + R * 0.5],
    update(t) {
      const ph = frac(t / P);
      ang = pos(ph);
      arm.set(px, py, ang);
      head.set(px, py, ang);
      m.load = (ang - aUp) / (aImp - aUp);
      if (last < 0.69 && ph >= 0.69) {
        ctx.sfx('clank', 1.3, 0.1);
        ctx.spark?.(cx, cy + floor - 10, 14);
      }
      last = ph;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      beam(g, px - 42, py - 40, 84, cy + R + 170 - py + 40, '#3a3026');
      // 4 tırnaklı dövme demir kam çarkı
      const camA = (t / P) * Math.PI * 2;
      g.save();
      g.translate(px - 6, py - 125);
      g.rotate(camA);
      g.fillStyle = '#252a31';
      g.beginPath();
      g.arc(0, 0, 64, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#6c757d';
      g.lineWidth = 4;
      g.stroke();
      for (let k = 0; k < 4; k++) {
        g.fillStyle = '#8b959e';
        g.save();
        g.rotate((k * Math.PI) / 2);
        g.fillRect(50, -12, 30, 24);
        g.strokeStyle = '#000';
        g.lineWidth = 2;
        g.strokeRect(50, -12, 30, 24);
        g.restore();
      }
      g.restore();
      pivotPin(g, px - 6, py - 125, 18);
      // dövme şahmerdan kolu (çelik kelepçeli masif kiriş)
      g.save();
      g.translate(px, py);
      g.rotate(ang);
      const gr = g.createLinearGradient(0, -R * 0.055, 0, R * 0.055);
      gr.addColorStop(0, '#c08552');
      gr.addColorStop(0.5, '#7c4d28');
      gr.addColorStop(1, '#3e2410');
      g.fillStyle = gr;
      g.fillRect(-R * 0.22, -R * 0.055, L + R * 0.17, R * 0.11);
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.lineWidth = 2.5;
      g.strokeRect(-R * 0.22, -R * 0.055, L + R * 0.17, R * 0.11);
      // demir çember kelepçeler
      for (const u of [0.25, 0.55, 0.8]) {
        g.fillStyle = '#333942';
        g.fillRect(L * u, -R * 0.062, 18, R * 0.124);
        bolt(g, L * u + 9, 0, 3.5);
      }
      g.restore();
      pivotPin(g, px, py, R * 0.09);
      strobeBeacon(g, cx + R * 0.72, cy - R * 0.75, t, fill > 0.72);
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'BECCHE TH-350');
      motor(g, cx - R * 0.85, cy + R + 45, 140, 80, t, '37 kW');
      controlPanel(g, cx + R * 0.45, cy + R + 32, 132, 96, m.load, fill, 'TH-350');
    },
    drawFront(g) {
      g.save();
      g.translate(px, py);
      g.rotate(ang);
      g.fillStyle = '#252a31';
      g.fillRect(L - R * 0.3, -R * 0.075, R * 0.13, R * 0.15);
      bolt(g, L - R * 0.235, -R * 0.035, 4);
      bolt(g, L - R * 0.235, R * 0.035, 4);
      g.restore();
    },
  };
  return m;
}

function metronome(ctx: MCtx): Machine {
  const { cx, cy, R } = ctx;
  const A = 1.0, beta = 0.19;
  const { head: bob, Lh, Li, gap } = arcHead(ctx, A, beta, R * 0.22);
  const rod = new Part(rect(-R * 0.64, Li + 2, R * 0.055));
  const weight = new Part([[-R * 0.44, -R * 0.12], [-R * 0.26, -R * 0.085], [-R * 0.26, R * 0.085], [-R * 0.44, R * 0.12]]);
  const anvils = makeAnvils(cx, cy, R, A, beta, gap, Lh, Li);
  const P = 1.05;
  let lastSide = 0;
  let th = Math.PI / 2;
  const m: Machine = {
    id: 'metronome',
    parts: [bob, rod, weight, ...anvils],
    load: 0,
    capacity: 0.61,
    tonnage: 190,
    code: 'MÜLLER PM-190',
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
      if (side !== 0 && side !== lastSide) {
        ctx.sfx('clank', 0.95, -side * 0.5);
        const sa = Math.PI / 2 + side * (A + beta);
        ctx.spark?.(cx + Math.cos(sa) * (Lh - 20), cy + Math.sin(sa) * (Lh - 20), 8);
      }
      if (side !== 0 || Math.abs(v) < 0.2) lastSide = side;
      if (Math.abs(v) < 0.02) ctx.sfx('tick');
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      // pirinç ölçekli ceviz + çelik ağır metronom kulesi
      const gr = g.createLinearGradient(cx - R * 0.5, 0, cx + R * 0.5, 0);
      gr.addColorStop(0, '#3a2010');
      gr.addColorStop(0.5, '#6b3e1f');
      gr.addColorStop(1, '#261409');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(cx - R * 0.58, cy + R + 165);
      g.lineTo(cx + R * 0.58, cy + R + 165);
      g.lineTo(cx + R * 0.19, cy - R - 230);
      g.lineTo(cx - R * 0.19, cy - R - 230);
      g.closePath();
      g.fill();
      g.strokeStyle = '#140a04';
      g.lineWidth = 5;
      g.stroke();
      // pirinç tempo plakası
      g.fillStyle = '#d4a63a';
      g.fillRect(cx - 56, cy - R - 196, 112, 148);
      g.strokeStyle = '#2b1b00';
      g.lineWidth = 2;
      g.strokeRect(cx - 56, cy - R - 196, 112, 148);
      g.fillStyle = '#1b1206';
      g.font = '900 14px monospace';
      g.textAlign = 'center';
      ['LARGO 48', 'ADAGIO 66', 'ANDANTE 88', 'ALLEGRO 132', 'PRESTO 184'].forEach((tx, i) =>
        g.fillText(tx, cx, cy - R - 170 + i * 26),
      );
      strobeBeacon(g, cx, cy - R - 230, t, fill > 0.72);
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'MÜLLER PM-190');
    },
    drawFront(g) {
      pivotPin(g, cx, cy, R * 0.088);
    },
  };
  return m;
}

function hookCrush(ctx: MCtx): Machine {
  const { cx, cy, R } = ctx;
  const A = 1.3, beta = 0.22;
  const { head, Lh, Li, gap } = arcHead(ctx, A, beta, R * 0.3);
  const chain = new Part(rect(-R * 0.1, Li + 2, R * 0.045));
  const anvils = makeAnvils(cx, cy, R, A, beta, gap, Lh, Li);
  head.visible = false;
  const P = 1.38;
  let lastSide = 0;
  let ang = Math.PI / 2;
  const m: Machine = {
    id: 'hook',
    parts: [head, chain, ...anvils],
    load: 0,
    capacity: 0.62,
    tonnage: 260,
    code: 'DEMAG HK-50T',
    spawn: [cx - R * 0.3, cy + R * 0.6],
    update(t) {
      const v = Math.max(-1, Math.min(1, 1.25 * Math.sin((t / P) * Math.PI * 2)));
      ang = Math.PI / 2 + A * v;
      head.set(cx, cy, ang);
      chain.set(cx, cy, ang);
      for (const a of anvils) a.set(cx, cy, 0);
      m.load = Math.abs(v);
      const side = v >= 1 ? 1 : v <= -1 ? -1 : 0;
      if (side !== 0 && side !== lastSide) {
        ctx.sfx('clank', 1.1, side * 0.6);
        const sa = Math.PI / 2 + side * (A + beta);
        ctx.spark?.(cx + Math.cos(sa) * (Lh - 25), cy + Math.sin(sa) * (Lh - 25), 10);
      }
      if (side !== 0 || Math.abs(v) < 0.2) lastSide = side;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      const top = cy - R - 260;
      gantryFrame(g, cx, cy, R, top, t, fill, '#c47f00');
      nameplate(g, cx, top + 27, 'DEMAG HK-50T', '50 TON TAVAN VİNCİ · AĞIR KANCA');
      // vinç arabası & tambur
      g.fillStyle = '#22272e';
      g.fillRect(cx - 86, top + 84, 172, 68);
      g.strokeStyle = '#090b0d';
      g.lineWidth = 2.5;
      g.strokeRect(cx - 86, top + 84, 172, 68);
      hazardBand(g, cx - 86, top + 138, 172, 14);
      bolt(g, cx - 72, top + 98, 4);
      bolt(g, cx + 72, top + 98, 4);
      motor(g, cx - 78, top - 92, 156, 76, t, '37 kW');
      // çift çelik halat
      g.strokeStyle = '#15181d';
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(cx - 18, top + 152);
      g.lineTo(cx - 12, cy - R);
      g.moveTo(cx + 18, top + 152);
      g.lineTo(cx + 12, cy - R);
      g.stroke();
      gauge(g, cx + R * 0.56, top + 150, 30, m.load, 'TON');
      controlPanel(g, cx - R * 0.92, top + 115, 130, 96, m.load, fill, 'HK-50T');
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'DEMAG 50T');
    },
    drawFront(g) {
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      // dövme çelik zincir baklaları
      g.lineWidth = 7;
      const step = R * 0.068;
      for (let s2 = 0, k = 0; s2 < Li - step * 0.5; s2 += step, k++) {
        g.strokeStyle = k % 2 ? '#6e7882' : '#d5dce2';
        g.beginPath();
        if (k % 2 === 0) g.ellipse(s2 + step / 2, 0, step * 0.64, R * 0.026, 0, 0, Math.PI * 2);
        else { g.moveTo(s2, 0); g.lineTo(s2 + step, 0); }
        g.stroke();
      }
      // 50 tonluk dövme sarı-siyah vinç kanca bloğu
      const mid = (Li + Lh) / 2, hr = (Lh - Li) / 2;
      const gr = g.createRadialGradient(mid - hr * 0.35, -hr * 0.35, 2, mid, 0, hr * 2.2);
      gr.addColorStop(0, '#ffe066');
      gr.addColorStop(0.55, '#e09900');
      gr.addColorStop(1, '#6b4200');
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
      g.strokeStyle = '#1f1300';
      g.lineWidth = 3.5;
      g.stroke();
      // kanca kabartması + perçinler
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = hr * 0.36;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(mid + 4, hr * 0.14, hr * 0.6, -Math.PI * 0.5, Math.PI * 0.92);
      g.stroke();
      g.fillStyle = '#111';
      g.font = `900 ${hr * 0.44}px monospace`;
      g.textAlign = 'center';
      g.fillText('50T', mid - hr * 0.08, -hr * 0.46);
      bolt(g, Li + 18, -hr * 0.72, 4.5);
      bolt(g, Li + 18, hr * 0.72, 4.5);
      g.restore();
      pivotPin(g, cx, cy, R * 0.08);
    },
  };
  return m;
}

function swingCrush(ctx: MCtx): Machine {
  const { cx, cy, R } = ctx;
  const A = 1.95, beta = 0.22;
  const { head, Lh, Li, gap } = arcHead(ctx, A, beta, R * 0.28);
  const arm = new Part(rect(-R * 0.14, Li + 4, R * 0.11));
  const hub = new Part(null, R * 0.14);
  const anvils = makeAnvils(cx, cy, R, A, beta, gap, Lh, Li);
  const P = 1.65;
  let ang = Math.PI / 2;
  let lastSide = 0;
  const m: Machine = {
    id: 'swing',
    parts: [head, arm, hub, ...anvils],
    load: 0,
    capacity: 0.63,
    tonnage: 310,
    code: 'LIEBHERR SW-310',
    update(t) {
      const v = Math.max(-1, Math.min(1, 1.25 * Math.sin((t / P) * Math.PI * 2)));
      ang = Math.PI / 2 + A * v;
      head.set(cx, cy, ang);
      arm.set(cx, cy, ang);
      hub.set(cx, cy, ang);
      for (const a of anvils) a.set(cx, cy, 0);
      m.load = 0.35 + 0.65 * Math.abs(v);
      const side = v >= 1 ? 1 : v <= -1 ? -1 : 0;
      if (side !== 0 && side !== lastSide) {
        ctx.sfx('clank', 1.15, side * 0.5);
        const sa = Math.PI / 2 + side * (A + beta);
        ctx.spark?.(cx + Math.cos(sa) * (Lh - 20), cy + Math.sin(sa) * (Lh - 20), 12);
      }
      if (side !== 0 || Math.abs(v) < 0.2) lastSide = side;
      if (Math.abs(v) < 0.02) ctx.sfx('whoosh');
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      const top = cy - R - 200;
      beam(g, cx - R - 60, top, 2 * R + 120, 56);
      hazardBand(g, cx - R - 60, top + 56, 2 * R + 120, 12);
      nameplate(g, cx, top + 28, 'LIEBHERR SW-310', '310T DÖNER SARKAÇ KIRICI');
      strobeBeacon(g, cx - R - 20, top, t, fill > 0.72);
      strobeBeacon(g, cx + R + 20, top, t + 1, fill > 0.72);
      beltDrive(g, cx, top + 106, 26, cx, cy, 42, t);
      motor(g, cx - 80, top - 82, 160, 82, t, '55 kW');
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'SW-310 ŞASİ');
      gauge(g, cx - R * 0.62, cy + R + 78, 30, m.load);
      controlPanel(g, cx + R * 0.45, cy + R + 32, 130, 96, m.load, fill, 'SW-310');
    },
    drawFront(g) {
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      for (const s2 of [Li * 0.32, Li * 0.58, Li * 0.84]) bolt(g, s2, 0, 5);
      g.restore();
      pivotPin(g, cx, cy, R * 0.11);
    },
  };
  return m;
}

function revolver(ctx: MCtx): Machine {
  const { cx, cy, R, ballR } = ctx;
  const gap = ballR * 0.4;
  const W = R * 0.31, th = R * 0.2;
  const angs = Array.from({ length: 6 }, (_, k) => (k / 6) * Math.PI * 2 + Math.PI / 2);
  const pre = angs.map((a) => ramGeom(ctx, cx, cy, a, W, th, { flat: true, gap }));
  const geos = angs.map((a, k) => {
    const opp = pre[(k + 3) % 6];
    return ramGeom(ctx, cx, cy, a, W, th, { flat: true, stopAt: -opp.sMin - gap, gap });
  });
  const rams = geos.map((g) => new Part(g.verts));
  const rods = geos.map(() => {
    const r = new Part(rect(-th - R * 3, -th, R * 0.092));
    r.visible = false;
    return r;
  });
  const P = 2.6;
  let lastSlot = -1;
  let lastLocal = 0;
  let curSlot = 0;
  const m: Machine = {
    id: 'revolver',
    parts: [...rams, ...rods],
    load: 0,
    capacity: 0.55,
    tonnage: 600,
    code: 'KOMATSU RV-600',
    update(t) {
      const ph = frac(t / P) * 6;
      curSlot = Math.floor(ph);
      const local = ph - curSlot;
      const e = pressCurve(local, 0.35, 0.1, 0.4);
      for (let k = 0; k < 6; k++) placeRam(rams[k], rods[k], geos[k], k === curSlot ? e : 0);
      m.load = e;
      if (curSlot !== lastSlot) {
        ctx.sfx('tick', 0.65);
        lastSlot = curSlot;
      }
      if (lastLocal < 0.35 && local >= 0.35) {
        ctx.sfx('clank', 0.95);
        const gg = geos[curSlot];
        ctx.spark?.(cx + gg.dx * (R * 0.2), cy + gg.dy * (R * 0.2), 8);
      }
      lastLocal = local;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      // 6'lı dairesel manifold şasi halkası
      g.save();
      g.strokeStyle = '#1d2228';
      g.lineWidth = 34;
      g.beginPath();
      g.arc(cx, cy, R + 118, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#3b434f';
      g.lineWidth = 20;
      g.stroke();
      g.restore();
      for (let k = 0; k < 6; k++) {
        const gg = geos[k];
        const [bx, by] = backPoint(rams[k], gg);
        chromeRod(g, cx - gg.dx * (R + 30), cy - gg.dy * (R + 30), bx, by, R * 0.092);
        const active = k === curSlot;
        hydraulicCylinder(
          g,
          cx - gg.dx * (R + 232),
          cy - gg.dy * (R + 232),
          cx - gg.dx * (R + 12),
          cy - gg.dy * (R + 12),
          R * 0.2,
          active ? '#9333ea' : '#4c1d95',
          active ? m.load : 0.1,
        );
      }
      strobeBeacon(g, cx + R * 0.78, cy - R * 1.15, t, fill > 0.72);
      gauge(g, cx - R * 0.78, cy - R * 1.12, 30, m.load);
      nameplate(g, cx, cy + R + 265, 'KOMATSU RV-600', '6 SİLİNDİRLİ RADYAL REVOLVER PRES');
    },
    drawFront(g) {
      for (let k = 0; k < 6; k++) {
        const p = rams[k], geo = geos[k];
        const c = Math.cos(p.a), s = Math.sin(p.a);
        const lx = -geo.thick * 0.55;
        bolt(g, p.x + lx * c, p.y + lx * s, 4);
      }
    },
  };
  return m;
}

function jawCrusher(ctx: MCtx): Machine {
  const { cx, cy, R, ballR, arena } = ctx;
  const topY = cy - R * 0.48;
  // Gerçek taş kırıcı kıstırma açısı (nip angle ≈ 17°): top yukarı fırlamaz, iki çene arasında sıkışır
  const topX = R * 0.26, botX = R * 0.055;
  const botY = cy + arena.ray(cx, cy, 0, 1) - ballR * 0.25;
  const len = Math.hypot(topX - botX, botY - topY);
  const mkJaw = (side: 1 | -1) => {
    const pvx = cx + side * topX, pvy = topY;
    const rest = Math.atan2(botY - topY, side * (botX - topX));
    const ca = Math.cos(rest), sa = Math.sin(rest);
    const toLocal = (wx: number, wy: number): V2 => [wx * ca + wy * sa, -wx * sa + wy * ca];
    const roof = toLocal(side * R * 1.05, -R * 0.48);
    const body = side * -1;
    const part = new Part([[0, 0], [len + R * 0.4, 0], [len + R * 0.4, body * R * 1.4], roof]);
    return { part, pvx, pvy, rest };
  };
  const JR = mkJaw(1), JL = mkJaw(-1);
  // çene uçları tam kapanır (closeGap = 0.25r), açılırken topları aşağı çeker
  const openGap = ballR * 5.4, closeGap = ballR * 0.22;
  const dOpen = (openGap - 2 * botX) / 2 / len;
  const dClose = (closeGap - 2 * botX) / 2 / len;
  const P = 0.36;
  let last = 0;
  let ang = JR.rest;
  let angL = JL.rest;
  const m: Machine = {
    id: 'jaw',
    parts: [JL.part, JR.part],
    load: 0,
    capacity: 0.24,
    tonnage: 450,
    code: 'METSO C-120',
    spawn: [cx, cy + R * 0.22],
    update(t) {
      const ph = frac(t / P);
      const e = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);
      const d = lerp(dOpen, dClose, e);
      ang = JR.rest - d;
      angL = JL.rest + d;
      JR.part.set(JR.pvx, JR.pvy, ang);
      JL.part.set(JL.pvx, JL.pvy, angL);
      m.load = e;
      if (last < 0.5 && ph >= 0.5) {
        ctx.sfx('clank', 0.72);
        ctx.spark?.(cx, botY - 22, 6);
      }
      last = ph;
    },
    drawBack(g, t) {
      const fill = ctx.getFill?.() ?? 0;
      const top = cy - R - 230;
      beam(g, cx - R - 60, top, 2 * R + 120, 54);
      hazardBand(g, cx - R - 60, top + 54, 2 * R + 120, 12);
      nameplate(g, cx, top + 27, 'METSO C-120', '450T ÇİFT EKSANTRİK ÇENE KIRICI');
      strobeBeacon(g, cx - R - 22, top, t, fill > 0.72);
      strobeBeacon(g, cx + R + 22, top, t + 1, fill > 0.72);
      // çift dev dökme demir volan
      const fy = cy - R - 85;
      for (const sgn of [-1, 1]) {
        const fx = cx + sgn * R * 0.72;
        g.save();
        g.translate(fx, fy);
        g.rotate((t / P) * Math.PI * 2 * sgn);
        g.fillStyle = '#252a31';
        g.beginPath();
        g.arc(0, 0, R * 0.24, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#9aa4ae';
        g.lineWidth = 8;
        g.stroke();
        g.lineWidth = 6;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(Math.cos(a) * R * 0.22, Math.sin(a) * R * 0.22);
          g.stroke();
        }
        g.restore();
        pivotPin(g, fx, fy, 20);
        // eksantrik itme kolu
        const J = sgn > 0 ? JR : JL;
        chromeRod(g, fx, fy, J.pvx, J.pvy, 14);
      }
      motor(g, cx - 78, top - 82, 156, 80, t, '90 kW');
      pedestal(g, cx, cy + R * 0.88, R * 1.78, cy + R + 170, 'METSO C-120');
      gauge(g, cx - R * 0.62, cy + R + 78, 30, m.load);
      controlPanel(g, cx + R * 0.45, cy + R + 32, 130, 96, m.load, fill, 'C-120');
    },
    drawFront(g) {
      // manganez çelik oluklu kırma çene dişleri
      for (const [J, a, sd] of [[JR, ang, -1], [JL, angL, 1]] as const) {
        g.save();
        g.translate(J.pvx, J.pvy);
        g.rotate(a);
        for (let k = 1; k < 12; k++) {
          const px = (len * k) / 12;
          g.fillStyle = 'rgba(0,0,0,0.58)';
          g.beginPath();
          g.moveTo(px - 6, 0);
          g.lineTo(px + 6, 0);
          g.lineTo(px, sd * 18);
          g.closePath();
          g.fill();
        }
        g.restore();
        pivotPin(g, J.pvx, J.pvy, R * 0.068);
      }
    },
  };
  return m;
}

// Çember arenada deterministik taramayla ölçülmüş gerçek doluluk oranları (r = 9)
const CAPACITY: Partial<Record<MachineId, number>> = {
  press: 0.58,
  gear: 0.60,
  vtwin: 0.48,
  stamp: 0.57,
  scissors: 0.66,
  triphammer: 0.75,
  metronome: 0.76,
  guillotine: 0.56,
  hook: 0.72,
  swing: 0.71,
  revolver: 0.67,
  jaw: 0.22,
  twin: 0.60,
  quad: 0.62,
  takeover: 0.59,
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
