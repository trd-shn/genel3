import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Upload, Video, Square } from 'lucide-react';
import { audio } from '../engine/audio';
import { Btn, Chips, Section, Slider, Stat, Toggle } from '../components/ui';

const ACC = '#fb7185';
const G0 = 9.81;
const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

const PRESETS = {
  'Tide Cone': { label: '02 · Tide Cone', sub: 'Gelgit Konisi', fn: (r: number) => r * 0.85 },
  'Ember Bloom': {
    label: '01 · Ember Bloom',
    sub: '1.4M izlenme',
    fn: (r: number, t: number) => r * 0.55 + 0.18 * Math.sin(5 * t) * r,
  },
  Galaxy: { label: '03 · Galaksi', sub: 'Spiral faz', fn: (r: number, t: number) => r * 0.72 + t / (Math.PI * 2) },
  Dome: { label: '04 · Kubbe', sub: 'Parabolik', fn: (r: number) => 0.55 * (1 - r * r) },
  Wave: { label: '05 · Dalga', sub: 'Düzlemsel', fn: (r: number, t: number) => 0.5 * (r * Math.cos(t) + 1) },
  Helix: { label: '06 · Sarmal', sub: 'Çift helis', fn: (r: number, t: number) => (t / (Math.PI * 2)) * 2 + r * 0.15 },
  Ripple: { label: '07 · Su Halkası', sub: 'Girişim', fn: (r: number) => 0.5 + 0.48 * Math.sin(r * 9.5) },
  Rain: { label: '08 · Yağmur', sub: 'Altın oran', fn: (_r: number, _t: number, i: number) => (i * 0.618034) % 1 },
} as const;
type Preset = keyof typeof PRESETS;

const RAMPS = {
  ember: {
    label: 'Kor / Ember',
    stops: [
      [0, [42, 22, 118]],
      [0.35, [244, 63, 94]],
      [0.7, [251, 165, 36]],
      [1, [255, 250, 220]],
    ] as [number, number[]][],
  },
  tide: {
    label: 'Gelgit / Tide',
    stops: [
      [0, [14, 30, 68]],
      [0.38, [14, 165, 233]],
      [0.72, [56, 232, 200]],
      [1, [240, 253, 255]],
    ] as [number, number[]][],
  },
  aurora: {
    label: 'Kuzey Işığı',
    stops: [
      [0, [30, 15, 70]],
      [0.35, [139, 92, 246]],
      [0.7, [52, 211, 153]],
      [1, [236, 254, 255]],
    ] as [number, number[]][],
  },
  gold: {
    label: 'Krom Altın',
    stops: [
      [0, [48, 36, 18]],
      [0.4, [180, 130, 36]],
      [0.75, [250, 204, 21]],
      [1, [255, 252, 235]],
    ] as [number, number[]][],
  },
};
type RampKey = keyof typeof RAMPS;

function sampleRamp(ramp: RampKey, k: number) {
  const stops = RAMPS[ramp].stops;
  const ck = Math.max(0, Math.min(1, k));
  for (let i = 1; i < stops.length; i++) {
    if (ck <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i];
      const u = (ck - a) / (b - a);
      return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * u)},${Math.round(ca[1] + (cb[1] - ca[1]) * u)},${Math.round(ca[2] + (cb[2] - ca[2]) * u)})`;
    }
  }
  return 'rgb(255,250,220)';
}

interface Cam {
  az: number;
  el: number;
  dist: number;
}

function project(x: number, y: number, z: number, cam: Cam, W: number, H: number, out: number[]) {
  const ca = Math.cos(cam.az), sa = Math.sin(cam.az);
  const xr = x * ca - z * sa, zr = x * sa + z * ca;
  const ce = Math.cos(cam.el), se = Math.sin(cam.el);
  const Y = y * ce - zr * se;
  const Z = y * se + zr * ce + cam.dist;
  const f = Math.min(W, H) * 1.18;
  out[0] = W / 2 + (f * xr) / Z;
  out[1] = H * 0.63 - (f * Y) / Z;
  out[2] = Z;
  out[3] = f / Z;
}

// ---------------- Pixel Me (KD-benzeri ikili bölünme ağacı) ----------------
interface Node {
  x: number;
  z: number;
  col: [number, number, number];
  kids: Node[] | null;
}

function buildTree(pts: { x: number; z: number; col: [number, number, number] }[], depth: number): Node {
  const n = pts.length;
  const x = pts.reduce((a, p) => a + p.x, 0) / n;
  const z = pts.reduce((a, p) => a + p.z, 0) / n;
  const col = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p.col[k], 0) / n) as [number, number, number];
  if (n === 1) return { x, z, col, kids: null };
  const byX = depth % 2 === 0;
  const s = pts.slice().sort((a, b) => (byX ? a.x - b.x : a.z - b.z));
  return { x, z, col, kids: [buildTree(s.slice(0, n / 2), depth + 1), buildTree(s.slice(n / 2), depth + 1)] };
}

function imageTargets(src: CanvasImageSource | string, N = 32) {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0c0b14';
  g.fillRect(0, 0, N, N);
  if (typeof src === 'string') {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const emoji = /\p{Extended_Pictographic}/u.test(src);
    g.font = emoji
      ? `${N * 0.84}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`
      : `900 ${src.length > 2 ? N * 0.42 : N * 0.68}px Inter, system-ui, sans-serif`;
    if (!emoji) {
      const gr = g.createLinearGradient(0, 0, N, N);
      gr.addColorStop(0, '#fb7185');
      gr.addColorStop(0.5, '#fbbf24');
      gr.addColorStop(1, '#38bdf8');
      g.fillStyle = gr;
    }
    g.fillText(src, N / 2, N / 2 + (emoji ? N * 0.05 : N * 0.04));
  } else {
    const iw = (src as HTMLImageElement).naturalWidth || N;
    const ih = (src as HTMLImageElement).naturalHeight || N;
    const s = Math.max(N / iw, N / ih);
    g.drawImage(src, (N - iw * s) / 2, (N - ih * s) / 2, iw * s, ih * s);
  }
  const d = g.getImageData(0, 0, N, N).data;
  const pts: { x: number; z: number; col: [number, number, number] }[] = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 4;
      pts.push({
        x: ((i + 0.5) / N) * 2.1 - 1.05,
        z: ((j + 0.5) / N) * 2.1 - 1.05,
        col: [d[k], d[k + 1], d[k + 2]],
      });
    }
  }
  return pts;
}

interface Ripple {
  x: number;
  z: number;
  age: number;
  col: string;
}

export function MarbleLabModule() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'engine' | 'pixel'>('engine');
  const [preset, setPreset] = useState<Preset>('Tide Cone');
  const [ramp, setRamp] = useState<RampKey>('tide');
  const [count, setCount] = useState(1600);
  const [v0, setV0] = useState(4.3);
  const [g, setG] = useState(G0);
  const [speed, setSpeed] = useState(1);
  const [el, setEl] = useState(0.52);
  const [spin, setSpin] = useState(true);
  const [blur, setBlur] = useState(true);
  const [sound, setSound] = useState(true);
  const [pixelSrc, setPixelSrc] = useState<string>('🐱');
  const [text, setText] = useState('AK');
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [info, setInfo] = useState({ airtime: 0.88, peak: 0.94, level: 0 });
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);

  const st = useRef({ preset, ramp, count, v0, g, speed, el, spin, blur, sound, mode });
  st.current = { preset, ramp, count, v0, g, speed, el, spin, blur, sound, mode };
  const treeRef = useRef<Node | null>(null);
  const pixelT0 = useRef(0);
  const azRef = useRef(0.6);
  const dragRef = useRef<{ down: boolean; x: number; y: number }>({ down: false, x: 0, y: 0 });
  const levelRef = useRef(0);

  useEffect(() => {
    const pts = imageTargets(img ?? (pixelSrc === 'TEXT' ? text || 'AK' : pixelSrc));
    treeRef.current = buildTree(pts, 0);
    pixelT0.current = performance.now();
  }, [pixelSrc, text, img]);

  useEffect(() => {
    let raf = 0;
    let t = 0;
    let last = performance.now();
    const proj = [0, 0, 0, 0];
    const projPrev = [0, 0, 0, 0];
    const prevPh = new Float32Array(4000);
    const ripples: Ripple[] = [];
    let lastLevel = -1;
    let lastInfo = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const cv = canvasRef.current;
      if (!cv) return;
      const c = cv.getContext('2d')!;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(cv.clientWidth * dpr);
      const H = Math.round(cv.clientHeight * dpr);
      if (cv.width !== W || cv.height !== H) {
        cv.width = W;
        cv.height = H;
      }
      const s = st.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt * s.speed;
      if (s.spin && !dragRef.current.down) azRef.current += dt * 0.14;
      const cam: Cam = { az: azRef.current, el: s.el, dist: 4.15 };

      // Blender Cycles stüdyo arka planı & üst spot
      const bg = c.createRadialGradient(W / 2, H * 0.56, 12, W / 2, H * 0.58, Math.max(W, H) * 0.78);
      bg.addColorStop(0, '#1e192e');
      bg.addColorStop(0.48, '#0c0a14');
      bg.addColorStop(1, '#030306');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // cilalı siyah taş zemin platformu
      c.save();
      c.beginPath();
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        project(Math.cos(a) * 1.38, 0, Math.sin(a) * 1.38, cam, W, H, proj);
        if (k) c.lineTo(proj[0], proj[1]);
        else c.moveTo(proj[0], proj[1]);
      }
      c.closePath();
      const fl = c.createRadialGradient(W / 2, H * 0.63, 10, W / 2, H * 0.63, W * 0.42);
      fl.addColorStop(0, 'rgba(255,255,255,0.06)');
      fl.addColorStop(0.75, 'rgba(255,255,255,0.02)');
      fl.addColorStop(1, 'rgba(0,0,0,0.4)');
      c.fillStyle = fl;
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.12)';
      c.lineWidth = 1.5 * dpr;
      c.stroke();

      // eş merkezli teknik referans halkaları
      c.strokeStyle = 'rgba(255,255,255,0.055)';
      c.lineWidth = 1 * dpr;
      for (const rr of [0.32, 0.64, 0.96, 1.24]) {
        c.beginPath();
        for (let k = 0; k <= 64; k++) {
          const a = (k / 64) * Math.PI * 2;
          project(Math.cos(a) * rr, 0, Math.sin(a) * rr, cam, W, H, proj);
          if (k) c.lineTo(proj[0], proj[1]);
          else c.moveTo(proj[0], proj[1]);
        }
        c.stroke();
      }
      c.restore();

      // iniş ses halkaları (ripples)
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.age += dt;
        if (rp.age > 0.55) { ripples.splice(i, 1); continue; }
        const k = rp.age / 0.55;
        project(rp.x, 0, rp.z, cam, W, H, proj);
        const rr = (0.02 + k * 0.14) * proj[3];
        c.strokeStyle = rp.col;
        c.globalAlpha = (1 - k) * 0.45;
        c.lineWidth = 1.4 * dpr;
        c.beginPath();
        c.ellipse(proj[0], proj[1], rr, rr * Math.max(0.22, Math.sin(cam.el)), 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 1;

      const items: { x: number; y: number; py: number; z: number; r: number; col: string; sh: number }[] = [];
      let notes = 0;

      if (s.mode === 'engine') {
        const T = (2 * s.v0) / s.g;
        const peak = (s.v0 * s.v0) / (2 * s.g);
        const fn = PRESETS[s.preset].fn;
        const N = s.count;
        const golden = Math.PI * (3 - Math.sqrt(5));
        const dtau = (dt * s.speed * 0.75) / T;
        for (let i = 0; i < N; i++) {
          const r = Math.sqrt((i + 0.5) / N);
          const th = i * golden;
          const x = Math.cos(th) * r * 1.24;
          const z = Math.sin(th) * r * 1.24;
          const phase = fn(r, ((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), i);
          const tau = (((t / T + phase) % 1) + 1) % 1;
          const tt = tau * T;
          const y = s.v0 * tt - 0.5 * s.g * tt * tt; // gerçek parabol: y = v0*t - 0.5*g*t^2
          const ptau = Math.max(0, tau - dtau);
          const ptt = ptau * T;
          const py = s.v0 * ptt - 0.5 * s.g * ptt * ptt;
          const col = sampleRamp(s.ramp, y / peak);
          if (tau < prevPh[i]) {
            if (ripples.length < 48 && Math.random() < 0.03) {
              ripples.push({ x, z, age: 0, col });
            }
            if (s.sound && notes < 2 && Math.random() < 0.018) {
              audio.note(PENTA[Math.min(PENTA.length - 1, Math.floor(r * PENTA.length))], x * 0.55, 0.065, 0.42);
              notes++;
            }
          }
          prevPh[i] = tau;
          items.push({ x, y: y * 0.55, py: py * 0.55, z, r: 0.022, col, sh: 1 - y / (peak * 1.45) });
        }
        if (now - lastInfo > 180) {
          lastInfo = now;
          setInfo({ airtime: T, peak, level: 0 });
        }
      } else if (treeRef.current) {
        // Pixel Me: 1 bilye -> 10 parabolik sekmede 2^10 = 1.024 bilyelik resim!
        const Tb = 0.62;
        const levels = 10;
        const total = levels * Tb + 4.4;
        const tl = (((now - pixelT0.current) / 1000) * s.speed) % total;
        const lvl = Math.min(levels, Math.floor(tl / Tb));
        levelRef.current = lvl;
        const tau = Math.min(1, (tl - lvl * Tb) / Tb);
        if (lvl !== lastLevel) {
          if (s.sound && lvl <= levels) {
            const f = PENTA[Math.min(PENTA.length - 1, lvl)];
            audio.note(f, 0, 0.16, 0.52);
            if (lvl === levels) {
              [0, 2, 4].forEach((k, j) => setTimeout(() => audio.note(PENTA[k + 5], 0, 0.11, 0.85), j * 90));
            }
          }
          lastLevel = lvl;
        }
        const vy = (G0 * Tb) / 2;
        const scaleY = 0.2;
        const walk = (n: Node, d: number) => {
          if (d === lvl) {
            const colS = `rgb(${Math.round(n.col[0])},${Math.round(n.col[1])},${Math.round(n.col[2])})`;
            if (lvl >= levels || !n.kids) {
              items.push({ x: n.x, y: 0, py: 0, z: n.z, r: 0.031, col: colS, sh: 1 });
              return;
            }
            for (const k of n.kids) {
              const x = n.x + (k.x - n.x) * tau;
              const z = n.z + (k.z - n.z) * tau;
              const tt = tau * Tb;
              const y = (vy * tt - 0.5 * G0 * tt * tt) * scaleY;
              const ptt = Math.max(0, tau - 0.04) * Tb;
              const py = (vy * ptt - 0.5 * G0 * ptt * ptt) * scaleY;
              const kc = `rgb(${Math.round(k.col[0])},${Math.round(k.col[1])},${Math.round(k.col[2])})`;
              items.push({
                x,
                y,
                py,
                z,
                r: 0.03 + 0.055 / Math.pow(2, d * 0.5),
                col: tau > 0.45 ? kc : colS,
                sh: 1 - y,
              });
            }
            return;
          }
          if (n.kids) for (const k of n.kids) walk(k, d + 1);
        };
        walk(treeRef.current, 0);
        if (now - lastInfo > 150) {
          lastInfo = now;
          setInfo({ airtime: Tb, peak: (vy * vy) / (2 * G0), level: lvl });
        }
      }

      // yumuşak zemin gölgeleri
      c.fillStyle = 'rgba(0,0,0,0.42)';
      const syScale = Math.max(0.22, Math.sin(cam.el) * 0.9);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        project(it.x, 0, it.z, cam, W, H, proj);
        const rr = it.r * proj[3] * Math.max(0.28, it.sh);
        c.beginPath();
        c.ellipse(proj[0], proj[1], rr, rr * syScale, 0, 0, Math.PI * 2);
        c.fill();
      }

      // derinlik sıralamalı bilyeler (arkadan öne)
      const pr = items.map((it) => {
        project(it.x, it.y, it.z, cam, W, H, proj);
        let psy = proj[1];
        if (s.blur) {
          project(it.x, it.py, it.z, cam, W, H, projPrev);
          psy = projPrev[1];
        }
        return { sx: proj[0], sy: proj[1], psy, z: proj[2], s: proj[3] * it.r, col: it.col };
      });
      pr.sort((a, b) => b.z - a.z);

      for (let i = 0; i < pr.length; i++) {
        const p = pr[i];
        // hafif motion blur izi
        if (s.blur && Math.abs(p.sy - p.psy) > 1.2) {
          c.strokeStyle = p.col;
          c.globalAlpha = 0.28;
          c.lineWidth = p.s * 1.45;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(p.sx, p.psy);
          c.lineTo(p.sx, p.sy);
          c.stroke();
          c.globalAlpha = 1;
        }
        // bilye gövdesi
        c.beginPath();
        c.arc(p.sx, p.sy, p.s, 0, Math.PI * 2);
        c.fillStyle = p.col;
        c.fill();
        // speküler parlama (Blender glass/ceramic bilye hissi)
        c.beginPath();
        c.arc(p.sx - p.s * 0.34, p.sy - p.s * 0.34, p.s * 0.36, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,0.68)';
        c.fill();
      }

      // alt teknik bilgi şeridi
      c.fillStyle = 'rgba(255,255,255,0.58)';
      c.font = `700 ${11.5 * dpr}px monospace`;
      c.fillText(
        s.mode === 'engine'
          ? `${s.count.toLocaleString('tr-TR')} bilye · g = ${s.g.toFixed(2)} m/s² · y = v₀t − ½gt² · sürükleyerek 3D döndür`
          : `Pixel Me · Sekme ${levelRef.current}/10 · 1 bilye → ${Math.pow(2, levelRef.current).toLocaleString('tr-TR')} bilye`,
        16 * dpr,
        H - 16 * dpr,
      );
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toggleRecord = () => {
    if (recording) {
      recRef.current?.stop();
      return;
    }
    const cv = canvasRef.current;
    if (!cv || !cv.captureStream) return;
    audio.ensure();
    const mimes = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
    const mime = mimes.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? '';
    if (!mime) return;
    const stream = cv.captureStream(60);
    audio.recDest?.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(chunks, { type: mime.split(';')[0] }));
      a.download = `thisismylabs-${mode}-${Date.now()}.${mime.includes('mp4') ? 'mp4' : 'webm'}`;
      a.click();
      setRecording(false);
      recRef.current = null;
    };
    recRef.current = rec;
    if (mode === 'pixel') pixelT0.current = performance.now();
    rec.start(250);
    setRecording(true);
  };

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: ACC }}>
            02 · This is my Labs · thisismyai.com
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white md:text-4xl">Bu sahne bir video değil.</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            1.600 bilye tarayıcında canlı olarak <b className="text-zinc-200">9,81 m/s²</b> yerçekiminde gerçek parabollerle uçuyor. Yalnızca fırlatma zamanlamaları farklı — ve şekli çizen tek şey o faz kayması. <b className="text-zinc-200">Pixel Me</b> modunda ise 1 bilye her sekmede ikiye bölünüp 1.024 bilyeyle fotoğrafını oluşturuyor.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Stat label="Uçuş Süresi" value={`${info.airtime.toFixed(2)} s`} accent={ACC} />
          <Stat label="Tepe Noktası" value={`${info.peak.toFixed(2)} m`} />
          <Stat
            label="Bilye Sayısı"
            value={mode === 'pixel' ? Math.pow(2, info.level).toLocaleString('tr-TR') : count.toLocaleString('tr-TR')}
          />
        </div>
      </div>

      <div className="flex flex-col gap-4 xl:flex-row">
        <div className="relative h-[min(74vh,780px)] flex-1 overflow-hidden rounded-2xl ring-1 ring-white/15">
          <canvas
            ref={canvasRef}
            className="h-full w-full cursor-grab active:cursor-grabbing"
            onClick={() => audio.ensure()}
            onPointerDown={(e) => {
              audio.ensure();
              dragRef.current = { down: true, x: e.clientX, y: e.clientY };
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.down) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              dragRef.current.x = e.clientX;
              dragRef.current.y = e.clientY;
              azRef.current += dx * 0.006;
              setEl((prev) => Math.max(0.12, Math.min(1.42, prev + dy * 0.005)));
            }}
            onPointerUp={() => { dragRef.current.down = false; }}
          />
          <div className="absolute right-3 top-3 flex gap-2">
            {mode === 'pixel' && (
              <Btn onClick={() => { audio.ensure(); pixelT0.current = performance.now(); }}>
                <RotateCcw className="h-3.5 w-3.5" /> Tekrar Bırak
              </Btn>
            )}
            <Btn onClick={toggleRecord} primary accent={recording ? '#ef4444' : ACC}>
              {recording ? <Square className="h-3 w-3 fill-current" /> : <Video className="h-3.5 w-3.5" />}
              {recording ? 'Kaydı İndir' : 'Video Kaydet'}
            </Btn>
          </div>
        </div>

        <div className="w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f13]/95 xl:w-[360px]">
          <Section title="Stüdyo Modu">
            <Chips
              value={mode}
              options={[
                { value: 'engine', label: 'Engine Lite', sub: '1.600 parabol' },
                { value: 'pixel', label: 'Pixel Me', sub: '1 → 1.024 bilye' },
              ]}
              onChange={(v) => {
                audio.ensure();
                setMode(v);
                pixelT0.current = performance.now();
              }}
              accent={ACC}
              cols={2}
            />
          </Section>

          {mode === 'engine' ? (
            <>
              <Section title="Zamanlama Döngüsü (8 Şekil)">
                <Chips
                  value={preset}
                  options={(Object.keys(PRESETS) as Preset[]).map((k) => ({
                    value: k,
                    label: PRESETS[k].label,
                    sub: PRESETS[k].sub,
                  }))}
                  onChange={(v) => {
                    audio.ensure();
                    setPreset(v);
                    if (v === 'Ember Bloom') setRamp('ember');
                    else if (v === 'Tide Cone') setRamp('tide');
                    else if (v === 'Galaxy') setRamp('aurora');
                  }}
                  accent={ACC}
                  cols={2}
                />
              </Section>
              <Section title="Işık / Renk Tonlaması">
                <Chips
                  value={ramp}
                  options={(Object.keys(RAMPS) as RampKey[]).map((k) => ({
                    value: k,
                    label: RAMPS[k].label,
                  }))}
                  onChange={setRamp}
                  accent={ACC}
                  cols={2}
                />
              </Section>
              <Section title="Gerçek Yerçekimi Fiziği">
                <Slider label="Bilye sayısı" value={count} min={200} max={3000} step={100} onChange={setCount} />
                <Slider label="Fırlatma hızı v₀" value={v0} min={1.5} max={8} step={0.1} onChange={setV0} fmt={(v) => `${v.toFixed(1)} m/s`} />
                <Slider label="Yerçekimi g" value={g} min={1.62} max={24.79} step={0.01} onChange={setG} fmt={(v) => `${v.toFixed(2)} m/s²`} />
                <div className="grid grid-cols-4 gap-1">
                  {([
                    ['Ay', 1.62],
                    ['Mars', 3.71],
                    ['Dünya', 9.81],
                    ['Jüpiter', 24.79],
                  ] as const).map(([n, v]) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setG(v)}
                      className={`rounded-md border py-1 text-[10.5px] font-semibold transition ${
                        Math.abs(g - v) < 0.05
                          ? 'border-rose-400/50 bg-rose-400/20 text-rose-200'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </Section>
            </>
          ) : (
            <Section title="1.024 Bilyede Fotoğrafın (1,7M İzlenen Format)">
              <p className="text-[11px] leading-relaxed text-zinc-400">
                Tek bir bilye her sekmede ikiye bölünür (<code className="text-zinc-200">2¹⁰ = 1.024</code>) ve evcil hayvanın, baş harflerin veya logon olarak yere iner.
              </p>
              <Chips
                value={img ? 'IMG' : pixelSrc}
                options={[
                  { value: '🐱', label: '🐱 Kedi' },
                  { value: '❤️', label: '❤️ Kalp' },
                  { value: '🚀', label: '🚀 Roket' },
                  { value: 'TEXT', label: 'AK · Harfler' },
                ]}
                onChange={(v) => {
                  setImg(null);
                  setPixelSrc(v);
                }}
                accent={ACC}
                cols={2}
              />
              {pixelSrc === 'TEXT' && !img && (
                <input
                  value={text}
                  maxLength={3}
                  onChange={(e) => setText(e.target.value.toUpperCase())}
                  placeholder="AK"
                  className="w-full rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-center text-xl font-black tracking-[0.25em] text-zinc-100 outline-none focus:border-rose-400/50"
                />
              )}
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-white/[0.02] px-3 py-2.5 text-xs text-zinc-300 hover:border-rose-400/50 hover:bg-white/[0.05]">
                <Upload className="h-3.5 w-3.5" />
                Kendi Fotoğrafını / Logonu Yükle
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const im = new Image();
                    im.onload = () => setImg(im);
                    im.src = URL.createObjectURL(f);
                  }}
                  className="hidden"
                />
              </label>
              <Btn onClick={() => { audio.ensure(); pixelT0.current = performance.now(); }} className="w-full">
                <RotateCcw className="h-3.5 w-3.5" /> İlk Bilyeyi Yeniden Bırak
              </Btn>
            </Section>
          )}

          <Section title="Kamera, Optik ve Ses">
            <Slider label="Zaman ölçeği" value={speed} min={0.1} max={2} step={0.05} onChange={setSpeed} fmt={(v) => `${v.toFixed(2)}×`} />
            <Slider label="Kamera açısı (dik)" value={el} min={0.12} max={1.42} step={0.01} onChange={setEl} fmt={(v) => `${Math.round((v * 180) / Math.PI)}°`} />
            <Toggle label="Otomatik 3D yörünge" value={spin} onChange={setSpin} accent={ACC} />
            <Toggle label="Hareket bulanıklığı (Motion Blur)" value={blur} onChange={setBlur} accent={ACC} />
            <Toggle label="Gerçek iniş notaları (Pentatonik)" value={sound} onChange={(v) => { audio.ensure(); setSound(v); }} accent={ACC} />
          </Section>
        </div>
      </div>

      <div className="mt-10 grid gap-3 md:grid-cols-3">
        {[
          ['Önce fizik, sonra ışık', 'Her bilye gerçek yerçekimi altında yükselip düşer: y = v₀t − ½gt². Hile değil, yalnızca fırlatma zamanlaması şekli çizer.'],
          ['Gerçek ses', 'Zemine her iniş pentatonik bir nota tetikler. Duyduğun şey simülasyonun bizzat kendisidir.'],
          ['Üretilmiş değil, hesaplanmış', 'Yapay zeka videosu veya stok görüntü değil: her kare gerçek matematikle anlık çizilir.'],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="mb-1 text-sm font-bold" style={{ color: ACC }}>{t}</div>
            <p className="text-sm leading-relaxed text-zinc-400">{d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
