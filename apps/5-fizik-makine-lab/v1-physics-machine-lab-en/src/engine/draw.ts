// Industrial drawing helpers: beams, hydraulic cylinders, chrome rods, bolts,
// gauges, hoses, motors. All in world coordinates.

type G = CanvasRenderingContext2D;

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

export function bolt(g: G, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.closePath();
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  gr.addColorStop(0, '#f0f3f5');
  gr.addColorStop(1, '#5b636b');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 1;
  g.stroke();
}

export function chromeRod(g: G, x1: number, y1: number, x2: number, y2: number, w: number) {
  withFrame(g, x1, y1, x2, y2, (len) => {
    g.fillStyle = grad(g, -w / 2, w / 2, [[0, '#6e7b84'], [0.2, '#ffffff'], [0.45, '#b9c4cb'], [0.7, '#4c575e'], [1, '#9aa7af']]);
    g.fillRect(0, -w / 2, len, w);
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 1.5;
    g.strokeRect(0, -w / 2, len, w);
  });
}

/** Hydraulic cylinder barrel from (x1,y1) [cap end] to (x2,y2) [rod end]. */
export function hydraulicCylinder(g: G, x1: number, y1: number, x2: number, y2: number, w: number, color = '#2c6fb7', pressure = 0) {
  withFrame(g, x1, y1, x2, y2, (len) => {
    // tie rods
    g.fillStyle = '#3a3f45';
    g.fillRect(0, -w / 2 - 7, len, 4);
    g.fillRect(0, w / 2 + 3, len, 4);
    // barrel
    g.fillStyle = grad(g, -w / 2, w / 2, [[0, '#0b0f14'], [0.12, color], [0.35, '#ffffff55'], [0.5, color], [0.85, '#0b1a2a'], [1, '#05080b']]);
    g.fillRect(0, -w / 2, len, w);
    g.fillStyle = grad(g, -w / 2, w / 2, [[0, 'rgba(255,255,255,0)'], [0.3, 'rgba(255,255,255,0.35)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.3)']]);
    g.fillRect(0, -w / 2, len, w);
    // flanges
    const fl = (x: number, fw: number) => {
      g.fillStyle = grad(g, -w / 2 - 12, w / 2 + 12, [[0, '#9aa3ab'], [0.3, '#e7ecef'], [0.7, '#59616a'], [1, '#2c3136']]);
      g.fillRect(x, -w / 2 - 12, fw, w + 24);
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = 1.5;
      g.strokeRect(x, -w / 2 - 12, fw, w + 24);
      bolt(g, x + fw / 2, -w / 2 - 5, 4.5);
      bolt(g, x + fw / 2, w / 2 + 5, 4.5);
    };
    fl(0, 22);
    fl(len - 26, 26);
    // label band
    g.fillStyle = '#f5c400';
    g.fillRect(len * 0.42, -w / 2, 18, w);
    g.fillStyle = '#111';
    g.font = `bold ${Math.max(9, w * 0.16)}px monospace`;
    g.save();
    g.translate(len * 0.42 + 9, 0);
    g.rotate(Math.PI / 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${Math.round(120 + pressure * 230)} BAR`, 0, 0);
    g.restore();
    // ports
    g.fillStyle = '#c9a227';
    g.fillRect(30, -w / 2 - 20, 14, 10);
    g.fillRect(len - 52, -w / 2 - 20, 14, 10);
  });
}

export function hose(g: G, pts: [number, number][], w = 9) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const path = () => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 4) g.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    else pts.slice(1).forEach(([x, y]) => g.lineTo(x, y));
  };
  path();
  g.strokeStyle = '#0d0d0d';
  g.lineWidth = w;
  g.stroke();
  path();
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.lineWidth = w * 0.25;
  g.stroke();
  g.restore();
}

export function gauge(g: G, x: number, y: number, r: number, v: number) {
  g.save();
  g.beginPath();
  g.arc(x, y, r + 4, 0, Math.PI * 2);
  g.fillStyle = '#2b2f33';
  g.fill();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = '#f4f1e8';
  g.fill();
  g.beginPath();
  g.arc(x, y, r * 0.8, Math.PI * 0.75 + Math.PI * 1.5 * 0.75, Math.PI * 2.25);
  g.strokeStyle = '#d62828';
  g.lineWidth = r * 0.15;
  g.stroke();
  g.strokeStyle = '#222';
  g.lineWidth = 1.2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (Math.PI * 1.5 * i) / 10;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
    g.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    g.stroke();
  }
  const a = Math.PI * 0.75 + Math.PI * 1.5 * Math.max(0, Math.min(1, v));
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85);
  g.strokeStyle = '#c1121f';
  g.lineWidth = 2.5;
  g.stroke();
  g.beginPath();
  g.arc(x, y, 3, 0, Math.PI * 2);
  g.fillStyle = '#111';
  g.fill();
  g.restore();
}

export const FRAME = '#3a4049';

/** Painted structural steel beam (I-beam look). */
export function beam(g: G, x: number, y: number, w: number, h: number, color = FRAME) {
  g.save();
  const horizontal = w > h;
  const gr = horizontal ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, '#6c747e');
  gr.addColorStop(0.12, color);
  gr.addColorStop(0.5, color);
  gr.addColorStop(0.88, '#1d2126');
  gr.addColorStop(1, '#0d0f12');
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(0,0,0,0.7)';
  g.lineWidth = 2;
  g.strokeRect(x, y, w, h);
  // web line
  g.strokeStyle = 'rgba(255,255,255,0.07)';
  g.lineWidth = 3;
  g.beginPath();
  if (horizontal) {
    g.moveTo(x, y + h * 0.18); g.lineTo(x + w, y + h * 0.18);
    g.moveTo(x, y + h * 0.82); g.lineTo(x + w, y + h * 0.82);
  } else {
    g.moveTo(x + w * 0.18, y); g.lineTo(x + w * 0.18, y + h);
    g.moveTo(x + w * 0.82, y); g.lineTo(x + w * 0.82, y + h);
  }
  g.stroke();
  // bolts along
  const n = Math.max(2, Math.floor((horizontal ? w : h) / 70));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (horizontal) {
      bolt(g, x + 10 + t * (w - 20), y + h * 0.18, 3.5);
      bolt(g, x + 10 + t * (w - 20), y + h * 0.82, 3.5);
    } else {
      bolt(g, x + w * 0.5, y + 10 + t * (h - 20), 3.5);
    }
  }
  g.restore();
}

export function hazardBand(g: G, x: number, y: number, w: number, h: number) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = '#f5c400';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#141414';
  const s = h * 1.2;
  for (let xx = x - h * 2; xx < x + w + h; xx += s * 2) {
    g.beginPath();
    g.moveTo(xx, y + h);
    g.lineTo(xx + s, y + h);
    g.lineTo(xx + s + h, y);
    g.lineTo(xx + h, y);
    g.fill();
  }
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 1.5;
  g.strokeRect(x, y, w, h);
}

export function motor(g: G, x: number, y: number, w: number, h: number, t: number) {
  g.save();
  g.fillStyle = '#20252b';
  g.fillRect(x, y + h - 8, w, 8);
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#5a8f3c');
  gr.addColorStop(0.4, '#3d6b27');
  gr.addColorStop(1, '#1b3410');
  g.fillStyle = gr;
  g.beginPath();
  g.roundRect(x + 6, y, w - 12, h - 8, 10);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.5)';
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 2;
  for (let i = 1; i < 8; i++) {
    const xx = x + 6 + ((w - 12) * i) / 8;
    g.beginPath(); g.moveTo(xx, y + 4); g.lineTo(xx, y + h - 12); g.stroke();
  }
  // fan cover spinning hint
  g.fillStyle = '#111';
  g.beginPath(); g.arc(x + w - 4, y + (h - 8) / 2, (h - 8) * 0.32, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#666';
  for (let i = 0; i < 3; i++) {
    const a = t * 30 + (i * Math.PI * 2) / 3;
    g.beginPath();
    g.moveTo(x + w - 4, y + (h - 8) / 2);
    g.lineTo(x + w - 4 + Math.cos(a) * (h - 8) * 0.28, y + (h - 8) / 2 + Math.sin(a) * (h - 8) * 0.28);
    g.stroke();
  }
  g.fillStyle = '#f5c400';
  g.fillRect(x + w * 0.35, y + h * 0.3, w * 0.25, h * 0.22);
  g.fillStyle = '#111';
  g.font = `bold ${h * 0.12}px monospace`;
  g.fillText('7.5kW', x + w * 0.36, y + h * 0.45);
  g.restore();
}

export function pivotPin(g: G, x: number, y: number, r: number) {
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  gr.addColorStop(0, '#f4f6f8');
  gr.addColorStop(0.6, '#8b949c');
  gr.addColorStop(1, '#30363c');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = '#111';
  g.lineWidth = 2;
  g.stroke();
  g.beginPath();
  g.arc(x, y, r * 0.4, 0, Math.PI * 2);
  g.fillStyle = '#2a2f35';
  g.fill();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bolt(g, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, r * 0.11);
  }
  g.restore();
}

export function pedestal(g: G, cx: number, top: number, w: number, bottom: number) {
  g.save();
  g.beginPath();
  g.moveTo(cx - w * 0.38, top);
  g.lineTo(cx + w * 0.38, top);
  g.lineTo(cx + w * 0.5, bottom);
  g.lineTo(cx - w * 0.5, bottom);
  g.closePath();
  const gr = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  gr.addColorStop(0, '#2a2e33');
  gr.addColorStop(0.5, '#4a5058');
  gr.addColorStop(1, '#1f2327');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = '#000';
  g.lineWidth = 2;
  g.stroke();
  hazardBand(g, cx - w * 0.5, bottom - 22, w, 22);
  bolt(g, cx - w * 0.42, bottom - 34, 6);
  bolt(g, cx + w * 0.42, bottom - 34, 6);
  g.restore();
}
