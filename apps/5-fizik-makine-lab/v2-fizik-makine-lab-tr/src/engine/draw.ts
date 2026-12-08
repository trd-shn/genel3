// Ağır sanayi tipi makine çizim motoru: kaynaklı I-kirişler, çift etkili hidrolik
// silindirler, krom miller, pirinç rekorlar, çelik örgülü hortumlar, gliserinli
// manometreler, dijital LED kontrol panosu, döner ikaz tepe lambası, motor & kayış.

type G = CanvasRenderingContext2D;

export const FRAME = '#30363e';
export const FRAME_DARK = '#1b1f25';
export const SAFETY_YELLOW = '#f5b800';
export const SAFETY_RED = '#d62828';
export const HYD_BLUE = '#1e5aa8';

export function withFrame(g: G, x1: number, y1: number, x2: number, y2: number, fn: (len: number) => void) {
  g.save();
  g.translate(x1, y1);
  g.rotate(Math.atan2(y2 - y1, x2 - x1));
  fn(Math.hypot(x2 - x1, y2 - y1));
  g.restore();
}

function grad(g: G, y0: number, y1: number, stops: [number, string][]) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}

/** Pullu altıgen sanayi cıvatası. */
export function bolt(g: G, x: number, y: number, r: number) {
  // pul & gölge
  g.beginPath();
  g.arc(x + 0.8, y + 1.2, r * 1.28, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fill();
  g.beginPath();
  g.arc(x, y, r * 1.22, 0, Math.PI * 2);
  g.fillStyle = '#484f57';
  g.fill();
  // altıgen baş
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.closePath();
  const gr = g.createRadialGradient(x - r * 0.32, y - r * 0.32, 0, x, y, r * 1.1);
  gr.addColorStop(0, '#f4f7fa');
  gr.addColorStop(0.55, '#8f99a3');
  gr.addColorStop(1, '#363c42');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.7)';
  g.lineWidth = Math.max(0.8, r * 0.16);
  g.stroke();
  // iç alyan çentiği
  g.beginPath();
  g.arc(x, y, r * 0.34, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,0.38)';
  g.fill();
}

/** Kaynak dikişi (weld bead) çizgisi. */
export function weldSeam(g: G, x1: number, y1: number, x2: number, y2: number, w = 5) {
  withFrame(g, x1, y1, x2, y2, (len) => {
    const step = Math.max(4, w * 0.85);
    for (let x = 0; x < len; x += step) {
      g.fillStyle = 'rgba(18,21,25,0.85)';
      g.beginPath();
      g.arc(x, 0, w * 0.56, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(195,205,215,0.45)';
      g.beginPath();
      g.arc(x - w * 0.12, -w * 0.12, w * 0.36, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** Üçgen köşe bayrak plakası (gusset plate). */
export function gusset(g: G, x: number, y: number, dx: number, dy: number, color = '#282d34') {
  g.save();
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + dx, y);
  g.lineTo(x, y + dy);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.lineWidth = 2;
  g.stroke();
  // hafifletme deliği
  const cx = x + dx * 0.28;
  const cy = y + dy * 0.28;
  const r = Math.min(Math.abs(dx), Math.abs(dy)) * 0.11;
  if (r > 3) {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 1;
    g.stroke();
  }
  bolt(g, x + dx * 0.65, y + dy * 0.14, 3.2);
  bolt(g, x + dx * 0.14, y + dy * 0.65, 3.2);
  g.restore();
}

/** Ayna parlaklığında sert krom kaplama piston mili + yağ filmi parıltısı. */
export function chromeRod(g: G, x1: number, y1: number, x2: number, y2: number, w: number) {
  withFrame(g, x1, y1, x2, y2, (len) => {
    // alt gölge
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, -w / 2 + 4, len, w + 4);
    // sert krom yansıma
    g.fillStyle = grad(g, -w / 2, w / 2, [
      [0, '#3a434a'],
      [0.12, '#a4b2bc'],
      [0.24, '#ffffff'],
      [0.36, '#dce4ea'],
      [0.52, '#626f78'],
      [0.68, '#232a30'],
      [0.84, '#92a1ab'],
      [0.94, '#ced7de'],
      [1, '#2f373d'],
    ]);
    g.fillRect(0, -w / 2, len, w);
    // ince torna/yağ izi halkaları
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 1;
    for (let x = 18; x < len - 10; x += 42) {
      g.beginPath();
      g.moveTo(x, -w / 2 + 1);
      g.lineTo(x, w / 2 - 1);
      g.stroke();
    }
    // keçe yağ sızdırmazlık halkası (rod ucuna yakın)
    g.fillStyle = 'rgba(210,165,65,0.16)';
    g.fillRect(0, -w / 2, Math.min(28, len), w);
    g.strokeStyle = 'rgba(0,0,0,0.65)';
    g.lineWidth = 1.6;
    g.strokeRect(0, -w / 2, len, w);
  });
}

/** Çift etkili ağır sanayi hidrolik silindiri (saplamalar, pirinç rekorlar, sıyırıcı keçe). */
export function hydraulicCylinder(
  g: G,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number,
  color = HYD_BLUE,
  pressure = 0,
) {
  withFrame(g, x1, y1, x2, y2, (len) => {
    const p = Math.max(0, Math.min(1, pressure));
    // gölge
    g.fillStyle = 'rgba(0,0,0,0.42)';
    g.fillRect(4, -w / 2 - 10 + 7, len, w + 20);

    // 4 adet yüksek dayanımlı saplama çubuğu (tie rods)
    for (const sgn of [-1, 1]) {
      const ty = sgn * (w / 2 + 7);
      g.fillStyle = grad(g, ty - 3.5, ty + 3.5, [[0, '#78828c'], [0.4, '#cfd6dc'], [1, '#252a30']]);
      g.fillRect(-6, ty - 3.2, len + 12, 6.4);
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = 1;
      g.strokeRect(-6, ty - 3.2, len + 12, 6.4);
      // uç somunlar
      g.fillStyle = '#9aa4ae';
      g.fillRect(-9, ty - 5, 9, 10);
      g.fillRect(len, ty - 5, 9, 10);
    }

    // ana döküm/çelik silindir gövdesi
    g.fillStyle = grad(g, -w / 2, w / 2, [
      [0, '#0a0e14'],
      [0.09, color],
      [0.24, '#ffffff66'],
      [0.34, color],
      [0.64, '#0c1622'],
      [0.82, color],
      [0.94, '#09101a'],
      [1, '#040608'],
    ]);
    g.fillRect(0, -w / 2, len, w);

    // metalik boya speküler parlama
    g.fillStyle = grad(g, -w / 2, w / 2, [
      [0, 'rgba(0,0,0,0.45)'],
      [0.22, 'rgba(255,255,255,0.40)'],
      [0.30, 'rgba(255,255,255,0.04)'],
      [0.75, 'rgba(0,0,0,0.28)'],
      [1, 'rgba(0,0,0,0.58)'],
    ]);
    g.fillRect(0, -w / 2, len, w);

    // ısınma / basınç ışıması (yüksek basınçta hafif sıcak ton)
    if (p > 0.72) {
      g.fillStyle = `rgba(255,110,30,${(p - 0.72) * 0.45})`;
      g.fillRect(24, -w / 2, len - 52, w);
    }

    // dış kenar çizgisi
    g.strokeStyle = 'rgba(0,0,0,0.75)';
    g.lineWidth = 2;
    g.strokeRect(0, -w / 2, len, w);

    // soğutma / takviye bilezikleri
    for (const u of [0.28, 0.72]) {
      const rx = len * u;
      g.fillStyle = grad(g, -w / 2 - 2, w / 2 + 2, [[0, '#3a4048'], [0.3, '#c8d0d8'], [0.7, '#4c545c'], [1, '#1e2226']]);
      g.fillRect(rx - 3, -w / 2 - 2, 6, w + 4);
    }

    // ön ve arka ağır çelik flanş kapakları
    const flange = (x: number, fw: number) => {
      g.fillStyle = grad(g, -w / 2 - 14, w / 2 + 14, [
        [0, '#4f575f'],
        [0.18, '#e8eef2'],
        [0.42, '#8b959e'],
        [0.75, '#464e56'],
        [1, '#1e2328'],
      ]);
      g.fillRect(x, -w / 2 - 14, fw, w + 28);
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.lineWidth = 1.8;
      g.strokeRect(x, -w / 2 - 14, fw, w + 28);
      bolt(g, x + fw / 2, -w / 2 - 7, 4.4);
      bolt(g, x + fw / 2, w / 2 + 7, 4.4);
      bolt(g, x + fw / 2, -w * 0.22, 3.6);
      bolt(g, x + fw / 2, w * 0.22, 3.6);
    };
    flange(0, 24);
    flange(len - 28, 28);

    // mil çıkışındaki bronz yatak + siyah kauçuk sıyırıcı keçe (gland & wiper seal)
    g.fillStyle = grad(g, -w * 0.34, w * 0.34, [[0, '#6e5218'], [0.3, '#f3d27a'], [0.7, '#9e7622'], [1, '#4a350c']]);
    g.fillRect(len, -w * 0.34, 10, w * 0.68);
    g.strokeStyle = '#000';
    g.lineWidth = 1.2;
    g.strokeRect(len, -w * 0.34, 10, w * 0.68);
    g.fillStyle = '#141618';
    g.fillRect(len + 10, -w * 0.27, 6, w * 0.54);

    // sarı güvenlik/basınç bilgi bandı
    const bw = Math.min(26, len * 0.16);
    const bx = len * 0.5 - bw / 2;
    g.fillStyle = SAFETY_YELLOW;
    g.fillRect(bx, -w / 2 + 1, bw, w - 2);
    g.fillStyle = '#111';
    g.fillRect(bx, -w / 2 + 1, 2, w - 2);
    g.fillRect(bx + bw - 2, -w / 2 + 1, 2, w - 2);
    g.font = `900 ${Math.max(8, Math.min(13, w * 0.15))}px monospace`;
    g.save();
    g.translate(bx + bw / 2, 0);
    g.rotate(Math.PI / 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${Math.round(90 + p * 310)} BAR`, 0, 0);
    g.restore();

    // pirinç hidrolik bağlantı rekorları (A/B portları)
    for (const px of [30, len - 48]) {
      g.fillStyle = grad(g, -w / 2 - 22, -w / 2, [[0, '#f3d27a'], [0.5, '#b88824'], [1, '#61460c']]);
      g.fillRect(px, -w / 2 - 14, 16, 14);
      g.strokeStyle = '#000';
      g.lineWidth = 1.2;
      g.strokeRect(px, -w / 2 - 14, 16, 14);
      g.fillStyle = '#d4a63a';
      g.fillRect(px - 2, -w / 2 - 20, 20, 7);
      g.strokeRect(px - 2, -w / 2 - 20, 20, 7);
    }
  });
}

/** Çelik örgülü yüksek basınç hidrolik hortumu + pirinç kelepçe. */
export function hose(g: G, pts: [number, number][], w = 10) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const path = (ox = 0, oy = 0) => {
    g.beginPath();
    g.moveTo(pts[0][0] + ox, pts[0][1] + oy);
    if (pts.length === 4) {
      g.bezierCurveTo(
        pts[1][0] + ox, pts[1][1] + oy,
        pts[2][0] + ox, pts[2][1] + oy,
        pts[3][0] + ox, pts[3][1] + oy,
      );
    } else {
      pts.slice(1).forEach(([x, y]) => g.lineTo(x + ox, y + oy));
    }
  };
  // gölge
  path(2, 4);
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = w + 2;
  g.stroke();
  // kauçuk zırh
  path();
  g.strokeStyle = '#0d0f12';
  g.lineWidth = w;
  g.stroke();
  // çelik örgü dokusu (kesikli)
  path();
  g.setLineDash([4, 4]);
  g.strokeStyle = 'rgba(140,150,162,0.28)';
  g.lineWidth = w * 0.55;
  g.stroke();
  g.setLineDash([]);
  // üst speküler çizgi
  path(-1, -1.2);
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = w * 0.2;
  g.stroke();
  // uç pirinç somunlar
  for (const [ex, ey] of [pts[0], pts[pts.length - 1]]) {
    g.fillStyle = '#c89b32';
    g.beginPath();
    g.arc(ex, ey, w * 0.62, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#111';
    g.lineWidth = 1.4;
    g.stroke();
  }
  g.restore();
}

/** Gliserinli cam yansımalı analog basınç manometresi. */
export function gauge(g: G, x: number, y: number, r: number, v: number, label = 'BAR') {
  const cl = Math.max(0, Math.min(1, v));
  g.save();
  // alt bağlantı borusu
  g.fillStyle = '#c89b32';
  g.fillRect(x - 6, y + r, 12, 16);
  g.strokeStyle = '#111';
  g.lineWidth = 1.5;
  g.strokeRect(x - 6, y + r, 12, 16);
  // gölge
  g.beginPath();
  g.arc(x + 2, y + 4, r + 6, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fill();
  // paslanmaz çelik çerçeve (bezel)
  const bz = g.createLinearGradient(x - r, y - r, x + r, y + r);
  bz.addColorStop(0, '#eef2f5');
  bz.addColorStop(0.45, '#59636c');
  bz.addColorStop(0.75, '#252a30');
  bz.addColorStop(1, '#c3ccd3');
  g.beginPath();
  g.arc(x, y, r + 5.5, 0, Math.PI * 2);
  g.fillStyle = bz;
  g.fill();
  g.strokeStyle = '#0d0f12';
  g.lineWidth = 2;
  g.stroke();
  // kadran
  const dial = g.createRadialGradient(x, y - r * 0.2, 2, x, y, r);
  dial.addColorStop(0, '#fbf8ef');
  dial.addColorStop(0.85, '#e8e2d2');
  dial.addColorStop(1, '#bdb5a2');
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = dial;
  g.fill();
  // yeşil / sarı / kırmızı yaylar
  const a0 = Math.PI * 0.75;
  const span = Math.PI * 1.5;
  g.lineWidth = r * 0.14;
  g.beginPath();
  g.arc(x, y, r * 0.78, a0, a0 + span * 0.55);
  g.strokeStyle = '#2a9d8f';
  g.stroke();
  g.beginPath();
  g.arc(x, y, r * 0.78, a0 + span * 0.55, a0 + span * 0.78);
  g.strokeStyle = '#e9c46a';
  g.stroke();
  g.beginPath();
  g.arc(x, y, r * 0.78, a0 + span * 0.78, a0 + span);
  g.strokeStyle = '#d62828';
  g.stroke();
  // ölçek çentikleri
  for (let i = 0; i <= 20; i++) {
    const a = a0 + (span * i) / 20;
    const major = i % 4 === 0;
    g.strokeStyle = i >= 16 ? '#991b1b' : '#1f2328';
    g.lineWidth = major ? 2 : 1;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r * (major ? 0.6 : 0.7), y + Math.sin(a) * r * (major ? 0.6 : 0.7));
    g.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    g.stroke();
  }
  // etiket
  g.fillStyle = '#222';
  g.font = `800 ${Math.max(7, r * 0.25)}px monospace`;
  g.textAlign = 'center';
  g.fillText(label, x, y + r * 0.48);
  g.font = `700 ${Math.max(6, r * 0.21)}px monospace`;
  g.fillStyle = cl > 0.78 ? '#b91c1c' : '#333';
  g.fillText(String(Math.round(cl * 400)), x, y + r * 0.72);
  // ibre (hafif titreşimli)
  const jitter = cl > 0.6 ? Math.sin(performance.now() * 0.08) * 0.03 * cl : 0;
  const ang = a0 + span * Math.min(1.03, cl + jitter);
  g.beginPath();
  g.moveTo(x - Math.cos(ang) * r * 0.22, y - Math.sin(ang) * r * 0.22);
  g.lineTo(x + Math.cos(ang) * r * 0.84, y + Math.sin(ang) * r * 0.84);
  g.strokeStyle = '#b91c1c';
  g.lineWidth = Math.max(2, r * 0.08);
  g.lineCap = 'round';
  g.stroke();
  g.beginPath();
  g.arc(x, y, r * 0.13, 0, Math.PI * 2);
  g.fillStyle = '#181b1f';
  g.fill();
  // cam parlaması
  g.beginPath();
  g.ellipse(x - r * 0.24, y - r * 0.28, r * 0.45, r * 0.24, -0.55, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.36)';
  g.fill();
  g.restore();
}

/** Dijital LED sanayi kontrol panosu + ACİL STOP mantar butonu. */
export function controlPanel(g: G, x: number, y: number, w: number, h: number, load: number, fill: number, code: string) {
  g.save();
  // gölge
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(x + 4, y + 6, w, h);
  // kabin gövdesi
  const gr = g.createLinearGradient(x, y, x, y + h);
  gr.addColorStop(0, '#444b54');
  gr.addColorStop(0.5, '#2b3038');
  gr.addColorStop(1, '#1a1e24');
  g.fillStyle = gr;
  g.beginPath();
  g.roundRect(x, y, w, h, 8);
  g.fill();
  g.strokeStyle = '#0b0d10';
  g.lineWidth = 2.5;
  g.stroke();
  // köşe cıvataları
  bolt(g, x + 10, y + 10, 3);
  bolt(g, x + w - 10, y + 10, 3);
  bolt(g, x + 10, y + h - 10, 3);
  bolt(g, x + w - 10, y + h - 10, 3);
  // LED ekran
  const sx = x + 16, sy = y + 16, sw = w - 32, sh = h * 0.46;
  g.fillStyle = '#070c09';
  g.fillRect(sx, sy, sw, sh);
  g.strokeStyle = '#111';
  g.lineWidth = 1.5;
  g.strokeRect(sx, sy, sw, sh);
  const danger = fill > 0.78;
  g.fillStyle = danger ? '#ff4d4d' : '#4ade80';
  g.font = `900 ${Math.max(11, sh * 0.44)}px monospace`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const ton = Math.round(load * 420);
  g.fillText(`${String(ton).padStart(3, '0')}T`, sx + 8, sy + sh * 0.38);
  g.fillStyle = danger ? '#fb923c' : '#38bdf8';
  g.font = `700 ${Math.max(9, sh * 0.26)}px monospace`;
  g.fillText(`${Math.round(fill * 100)}% DOLU`, sx + 8, sy + sh * 0.78);
  // durum LED'leri
  const ledY = sy + sh + 16;
  const cols = ['#22c55e', load > 0.65 ? '#facc15' : '#3f3f46', danger ? '#ef4444' : '#3f3f46'];
  cols.forEach((c, i) => {
    g.beginPath();
    g.arc(x + 26 + i * 18, ledY, 4.5, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  });
  // Acil Stop mantar butonu (sarı zemin + kırmızı buton)
  const ex = x + w - 28, ey = ledY + 4;
  g.fillStyle = SAFETY_YELLOW;
  g.fillRect(ex - 13, ey - 13, 26, 26);
  g.strokeStyle = '#111';
  g.strokeRect(ex - 13, ey - 13, 26, 26);
  const bg = g.createRadialGradient(ex - 3, ey - 3, 1, ex, ey, 9);
  bg.addColorStop(0, '#ff6b6b');
  bg.addColorStop(1, '#991b1b');
  g.beginPath();
  g.arc(ex, ey, 9, 0, Math.PI * 2);
  g.fillStyle = bg;
  g.fill();
  // model kodu
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.font = '700 9px monospace';
  g.fillText(code, x + 16, y + h - 10);
  g.restore();
}

/** Döner sarı/kırmızı sanayi ikaz tepe lambası (strobe beacon). */
export function strobeBeacon(g: G, x: number, y: number, t: number, danger: boolean) {
  g.save();
  // siyah kaide
  g.fillStyle = '#1b1f25';
  g.fillRect(x - 18, y - 8, 36, 10);
  g.strokeStyle = '#000';
  g.strokeRect(x - 18, y - 8, 36, 10);
  // dönen ışık huzmesi
  const freq = danger ? 14 : 4.5;
  const pulse = 0.5 + 0.5 * Math.sin(t * freq);
  const col = danger ? '255,45,35' : '245,184,0';
  const halo = g.createRadialGradient(x, y - 22, 4, x, y - 22, (danger ? 78 : 48) * (0.7 + 0.4 * pulse));
  halo.addColorStop(0, `rgba(${col},${0.65 * pulse})`);
  halo.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = halo;
  g.beginPath();
  g.arc(x, y - 22, 82, 0, Math.PI * 2);
  g.fill();
  // cam kubbe
  const dome = g.createLinearGradient(x - 14, y - 34, x + 14, y - 8);
  dome.addColorStop(0, danger ? '#7f1d1d' : '#78350f');
  dome.addColorStop(0.45, danger ? `rgba(255,80,60,${0.7 + 0.3 * pulse})` : `rgba(255,210,50,${0.7 + 0.3 * pulse})`);
  dome.addColorStop(1, danger ? '#450a0a' : '#451a03');
  g.fillStyle = dome;
  g.beginPath();
  g.moveTo(x - 14, y - 8);
  g.lineTo(x - 12, y - 26);
  g.arc(x, y - 26, 12, Math.PI, 0);
  g.lineTo(x + 14, y - 8);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 1.5;
  g.stroke();
  // parlak reflektör çekirdeği
  const rx = x + Math.cos(t * freq) * 5;
  g.fillStyle = `rgba(255,255,230,${0.4 + 0.6 * pulse})`;
  g.beginPath();
  g.arc(rx, y - 21, 5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Perçinli metal makine tip plakası. */
export function nameplate(g: G, cx: number, cy: number, text: string, sub?: string) {
  g.save();
  g.font = '900 16px monospace';
  const tw = Math.max(g.measureText(text).width, sub ? g.measureText(sub).width * 0.8 : 0);
  const w = tw + 36;
  const h = sub ? 40 : 26;
  const x = cx - w / 2, y = cy - h / 2;
  const gr = g.createLinearGradient(x, y, x, y + h);
  gr.addColorStop(0, '#272c33');
  gr.addColorStop(1, '#121519');
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  g.strokeStyle = '#9aa4ae';
  g.lineWidth = 1.5;
  g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  bolt(g, x + 8, cy, 2.5);
  bolt(g, x + w - 8, cy, 2.5);
  g.fillStyle = '#e5e9ed';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, cx, sub ? cy - 7 : cy + 1);
  if (sub) {
    g.fillStyle = SAFETY_YELLOW;
    g.font = '700 10px monospace';
    g.fillText(sub, cx, cy + 9);
  }
  g.restore();
}

/** Ağır boyalı yapısal I-kiriş (perçin, gövde nervürleri, pah ve gölge). */
export function beam(g: G, x: number, y: number, w: number, h: number, color = FRAME) {
  g.save();
  // düşen gölge
  g.fillStyle = 'rgba(0,0,0,0.42)';
  g.fillRect(x + 5, y + 6, w, h);

  const horizontal = w > h;
  const gr = horizontal
    ? g.createLinearGradient(0, y, 0, y + h)
    : g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, '#7c858f');
  gr.addColorStop(0.08, color);
  gr.addColorStop(0.20, '#14171c');
  gr.addColorStop(0.24, color);
  gr.addColorStop(0.55, color);
  gr.addColorStop(0.78, '#1a1e24');
  gr.addColorStop(0.84, color);
  gr.addColorStop(0.95, '#171b20');
  gr.addColorStop(1, '#0b0d10');
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);

  // ince metal aşınma çizgileri
  g.strokeStyle = 'rgba(255,255,255,0.08)';
  g.lineWidth = 2;
  g.beginPath();
  if (horizontal) {
    g.moveTo(x + 2, y + 2); g.lineTo(x + w - 2, y + 2);
    g.moveTo(x, y + h * 0.21); g.lineTo(x + w, y + h * 0.21);
    g.moveTo(x, y + h * 0.80); g.lineTo(x + w, y + h * 0.80);
  } else {
    g.moveTo(x + 2, y + 2); g.lineTo(x + 2, y + h - 2);
    g.moveTo(x + w * 0.21, y); g.lineTo(x + w * 0.21, y + h);
    g.moveTo(x + w * 0.80, y); g.lineTo(x + w * 0.80, y + h);
  }
  g.stroke();

  // takviye dikmeleri (stiffener ribs)
  const span = horizontal ? w : h;
  const nRib = Math.max(2, Math.floor(span / 120));
  for (let i = 1; i < nRib; i++) {
    const u = i / nRib;
    g.fillStyle = 'rgba(0,0,0,0.34)';
    if (horizontal) {
      const rx = x + u * w;
      g.fillRect(rx - 3, y + h * 0.22, 6, h * 0.56);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(rx - 3, y + h * 0.22, 1.5, h * 0.56);
    } else {
      const ry = y + u * h;
      g.fillRect(x + w * 0.22, ry - 3, w * 0.56, 6);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(x + w * 0.22, ry - 3, w * 0.56, 1.5);
    }
  }

  // dış çerçeve
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.lineWidth = 2.2;
  g.strokeRect(x, y, w, h);

  // cıvata sırası
  const n = Math.max(2, Math.floor(span / 68));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (horizontal) {
      bolt(g, x + 12 + t * (w - 24), y + h * 0.11, 3.6);
      bolt(g, x + 12 + t * (w - 24), y + h * 0.89, 3.6);
    } else {
      bolt(g, x + w * 0.5, y + 12 + t * (h - 24), 3.6);
    }
  }
  g.restore();
}

/** Sarı-siyah yüksek görünürlüklü tehlike şeridi. */
export function hazardBand(g: G, x: number, y: number, w: number, h: number) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = SAFETY_YELLOW;
  g.fillRect(x, y, w, h);
  g.fillStyle = '#121316';
  const s = Math.max(10, h * 1.15);
  for (let xx = x - h * 2; xx < x + w + h; xx += s * 2) {
    g.beginPath();
    g.moveTo(xx, y + h);
    g.lineTo(xx + s, y + h);
    g.lineTo(xx + s + h, y);
    g.lineTo(xx + h, y);
    g.fill();
  }
  // hafif üst parlama & alt gölge
  const ov = g.createLinearGradient(0, y, 0, y + h);
  ov.addColorStop(0, 'rgba(255,255,255,0.28)');
  ov.addColorStop(0.5, 'rgba(0,0,0,0)');
  ov.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = ov;
  g.fillRect(x, y, w, h);
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.lineWidth = 1.6;
  g.strokeRect(x, y, w, h);
}

/** 3 fazlı soğutma kanatçıklı sanayi elektrik motoru + dönen fan + klemens kutusu. */
export function motor(g: G, x: number, y: number, w: number, h: number, t: number, power = '15 kW') {
  g.save();
  // gölge
  g.fillStyle = 'rgba(0,0,0,0.42)';
  g.fillRect(x + 4, y + 6, w, h);
  // klemens (terminal) kutusu üstte
  const bx = x + w * 0.28, bw = w * 0.34, bh = Math.max(12, h * 0.22);
  g.fillStyle = '#2d4739';
  g.fillRect(bx, y - bh + 4, bw, bh);
  g.strokeStyle = '#0c0f12';
  g.lineWidth = 1.6;
  g.strokeRect(bx, y - bh + 4, bw, bh);
  bolt(g, bx + 6, y - bh + 10, 2.2);
  bolt(g, bx + bw - 6, y - bh + 10, 2.2);
  // montaj ayakları
  g.fillStyle = '#1d2228';
  g.fillRect(x, y + h - 10, w, 10);
  bolt(g, x + 10, y + h - 5, 3);
  bolt(g, x + w - 10, y + h - 5, 3);
  // dökme demir gövde
  const gr = g.createLinearGradient(0, y, 0, y + h - 10);
  gr.addColorStop(0, '#5a8f69');
  gr.addColorStop(0.22, '#356647');
  gr.addColorStop(0.55, '#244731');
  gr.addColorStop(1, '#102418');
  g.fillStyle = gr;
  g.beginPath();
  g.roundRect(x + 6, y, w - 12, h - 10, 10);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.lineWidth = 2;
  g.stroke();
  // yatay soğutma kanatçıkları
  for (let i = 1; i <= 6; i++) {
    const yy = y + ((h - 12) * i) / 7;
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x + 14, yy);
    g.lineTo(x + w - 28, yy);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + 14, yy - 1.5);
    g.lineTo(x + w - 28, yy - 1.5);
    g.stroke();
  }
  // fan muhafazası + dönen kanatlar
  const fx = x + w - 8, fy = y + (h - 10) / 2, fr = (h - 10) * 0.36;
  g.fillStyle = '#121519';
  g.beginPath();
  g.arc(fx, fy, fr + 2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#6c757d';
  g.lineWidth = 2;
  g.stroke();
  g.strokeStyle = '#9aa4ae';
  g.lineWidth = 2.6;
  for (let i = 0; i < 4; i++) {
    const a = t * 28 + (i * Math.PI) / 2;
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx + Math.cos(a) * (fr - 2), fy + Math.sin(a) * (fr - 2));
    g.stroke();
  }
  // tip etiketi
  g.fillStyle = '#e5e7eb';
  g.fillRect(x + w * 0.26, y + h * 0.28, w * 0.36, h * 0.28);
  g.strokeStyle = '#111';
  g.lineWidth = 1;
  g.strokeRect(x + w * 0.26, y + h * 0.28, w * 0.36, h * 0.28);
  g.fillStyle = '#111';
  g.font = `900 ${Math.max(8, h * 0.14)}px monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(power, x + w * 0.44, y + h * 0.42);
  g.restore();
}

/** Rulmanlı ağır çelik mafsal pimi. */
export function pivotPin(g: G, x: number, y: number, r: number) {
  g.save();
  // gölge
  g.beginPath();
  g.arc(x + 2, y + 3, r + 2, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fill();
  // dış yatak bileziği
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  const gr = g.createRadialGradient(x - r * 0.32, y - r * 0.32, 0, x, y, r);
  gr.addColorStop(0, '#f5f8fa');
  gr.addColorStop(0.5, '#8c96a0');
  gr.addColorStop(0.85, '#3b4249');
  gr.addColorStop(1, '#1d2126');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = '#0a0c0e';
  g.lineWidth = 2.2;
  g.stroke();
  // gres keçe halkası
  g.beginPath();
  g.arc(x, y, r * 0.52, 0, Math.PI * 2);
  g.fillStyle = '#1d2126';
  g.fill();
  g.beginPath();
  g.arc(x, y, r * 0.34, 0, Math.PI * 2);
  const inner = g.createRadialGradient(x - r * 0.1, y - r * 0.1, 0, x, y, r * 0.36);
  inner.addColorStop(0, '#e2e8f0');
  inner.addColorStop(1, '#475569');
  g.fillStyle = inner;
  g.fill();
  // pirinç gresörlük
  g.beginPath();
  g.arc(x, y, Math.max(2, r * 0.11), 0, Math.PI * 2);
  g.fillStyle = '#d4a63a';
  g.fill();
  // kapak civataları
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bolt(g, x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74, Math.max(2, r * 0.11));
  }
  g.restore();
}

/** V-kayışı + iki dönen kasnak. */
export function beltDrive(g: G, x1: number, y1: number, r1: number, x2: number, y2: number, r2: number, t: number) {
  g.save();
  const a = Math.atan2(y2 - y1, x2 - x1);
  const nx = -Math.sin(a), ny = Math.cos(a);
  g.strokeStyle = '#14161a';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(x1 + nx * r1, y1 + ny * r1);
  g.lineTo(x2 + nx * r2, y2 + ny * r2);
  g.moveTo(x1 - nx * r1, y1 - ny * r1);
  g.lineTo(x2 - nx * r2, y2 - ny * r2);
  g.stroke();
  // hareket eden kayış dişleri
  g.setLineDash([8, 12]);
  g.lineDashOffset = -t * 160;
  g.strokeStyle = 'rgba(255,255,255,0.16)';
  g.lineWidth = 2;
  g.stroke();
  g.setLineDash([]);
  for (const [px, py, pr] of [[x1, y1, r1], [x2, y2, r2]] as const) {
    g.save();
    g.translate(px, py);
    g.rotate(t * (pr === r1 ? 9 : 9 * (r1 / r2)));
    g.beginPath();
    g.arc(0, 0, pr, 0, Math.PI * 2);
    g.fillStyle = '#333942';
    g.fill();
    g.strokeStyle = '#9aa4ae';
    g.lineWidth = 3;
    g.stroke();
    for (let k = 0; k < 4; k++) {
      const ka = (k * Math.PI) / 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(ka) * pr, Math.sin(ka) * pr);
      g.strokeStyle = '#1a1e24';
      g.lineWidth = 4;
      g.stroke();
    }
    g.restore();
    bolt(g, px, py, Math.max(3, pr * 0.22));
  }
  g.restore();
}

/** Ağır dökme demir makine kaidesi (ankraj civataları, takviye nervürleri, tehlike şeridi). */
export function pedestal(g: G, cx: number, top: number, w: number, bottom: number, label?: string) {
  g.save();
  // ana trapez gövde
  g.beginPath();
  g.moveTo(cx - w * 0.36, top);
  g.lineTo(cx + w * 0.36, top);
  g.lineTo(cx + w * 0.5, bottom);
  g.lineTo(cx - w * 0.5, bottom);
  g.closePath();
  const gr = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  gr.addColorStop(0, '#1c2026');
  gr.addColorStop(0.25, '#3b424b');
  gr.addColorStop(0.5, '#4c545f');
  gr.addColorStop(0.75, '#313740');
  gr.addColorStop(1, '#15181d');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = '#090b0d';
  g.lineWidth = 2.5;
  g.stroke();

  // dikey döküm takviye nervürleri
  for (const u of [-0.26, 0, 0.26]) {
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.fillRect(cx + u * w - 7, top + 12, 14, bottom - top - 40);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(cx + u * w - 7, top + 12, 2.5, bottom - top - 40);
  }

  // kaynak dikişleri
  weldSeam(g, cx - w * 0.48, bottom - 26, cx + w * 0.48, bottom - 26, 4.5);

  // tehlike şeridi
  hazardBand(g, cx - w * 0.5, bottom - 24, w, 24);

  // zemin ankraj taban plakası & büyük cıvatalar
  g.fillStyle = '#181b20';
  g.fillRect(cx - w * 0.54, bottom, w * 1.08, 12);
  for (const u of [-0.45, -0.35, 0.35, 0.45]) {
    bolt(g, cx + u * w, bottom - 36, 6.5);
  }
  if (label) {
    nameplate(g, cx, (top + bottom - 24) * 0.5, label, 'AĞIR SANAYİ SERİSİ');
  }
  g.restore();
}
