import { useEffect, useRef, useState } from 'react';
import { audio } from '../engine/audio';
import { Btn, Chips, Section, Slider, Stat, Toggle } from '../components/ui';

const ACC = '#fb7185';
const G0 = 9.81;
const PENTA = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880, 1046.5];

const PRESETS = {
  'Tide Cone': (r: number, _t: number) => r * 0.85,
  'Ember Bloom': (r: number, t: number) => r * 0.55 + 0.18 * Math.sin(5 * t) * r,
  Galaxy: (r: number, t: number) => r * 0.7 + t / (Math.PI * 2),
  Dome: (r: number) => 0.5 * (1 - r * r),
  Wave: (r: number, t: number) => 0.5 * (r * Math.cos(t) + 1),
  Helix: (r: number, t: number) => (t / (Math.PI * 2)) * 2 + r * 0.15,
  Ripple: (r: number) => 0.5 + 0.5 * Math.sin(r * 9),
  Rain: (_r: number, _t: number, i: number) => ((i * 0.618034) % 1),
} as const;
type Preset = keyof typeof PRESETS;

const HEAT = (k: number) => {
  // height colour ramp: deep ember -> gold -> white hot
  const stops: [number, number[]][] = [[0, [40, 20, 120]], [0.35, [255, 60, 90]], [0.7, [255, 170, 40]], [1, [255, 250, 220]]];
  for (let i = 1; i < stops.length; i++) {
    if (k <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i];
      const u = (k - a) / (b - a);
      return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * u)).join(',')})`;
    }
  }
  return 'rgb(255,250,220)';
};

interface Cam { az: number; el: number; dist: number }

function project(x: number, y: number, z: number, cam: Cam, W: number, H: number, out: number[]) {
  const ca = Math.cos(cam.az), sa = Math.sin(cam.az);
  const xr = x * ca - z * sa, zr = x * sa + z * ca;
  const ce = Math.cos(cam.el), se = Math.sin(cam.el);
  const Y = y * ce - zr * se;
  const Z = y * se + zr * ce + cam.dist;
  const f = Math.min(W, H) * 1.15;
  out[0] = W / 2 + (f * xr) / Z;
  out[1] = H * 0.62 - (f * Y) / Z;
  out[2] = Z;
  out[3] = f / Z;
}

// ---------------- Pixel Me helpers ----------------
interface Node { x: number; z: number; col: [number, number, number]; kids: Node[] | null }

function buildTree(pts: { x: number; z: number; col: [number, number, number] }[], depth: number): Node {
  const n = pts.length;
  const x = pts.reduce((a, p) => a + p.x, 0) / n, z = pts.reduce((a, p) => a + p.z, 0) / n;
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
  g.fillStyle = '#0b0b12';
  g.fillRect(0, 0, N, N);
  if (typeof src === 'string') {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const emoji = /\p{Extended_Pictographic}/u.test(src);
    g.font = emoji ? `${N * 0.85}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif` : `900 ${src.length > 2 ? N * 0.42 : N * 0.7}px Inter, system-ui, sans-serif`;
    if (!emoji) {
      const gr = g.createLinearGradient(0, 0, N, N);
      gr.addColorStop(0, '#ff5e7e');
      gr.addColorStop(1, '#ffd166');
      g.fillStyle = gr;
    }
    g.fillText(src, N / 2, N / 2 + (emoji ? N * 0.05 : N * 0.04));
  } else {
    const iw = (src as HTMLImageElement).naturalWidth || N, ih = (src as HTMLImageElement).naturalHeight || N;
    const s = Math.max(N / iw, N / ih);
    g.drawImage(src, (N - iw * s) / 2, (N - ih * s) / 2, iw * s, ih * s);
  }
  const d = g.getImageData(0, 0, N, N).data;
  const pts: { x: number; z: number; col: [number, number, number] }[] = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 4;
      pts.push({ x: ((i + 0.5) / N) * 2 - 1, z: ((j + 0.5) / N) * 2 - 1, col: [d[k], d[k + 1], d[k + 2]] });
    }
  return pts;
}

export function MarbleLabModule() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'engine' | 'pixel'>('engine');
  const [preset, setPreset] = useState<Preset>('Tide Cone');
  const [count, setCount] = useState(1600);
  const [v0, setV0] = useState(4.2);
  const [g, setG] = useState(G0);
  const [speed, setSpeed] = useState(1);
  const [el, setEl] = useState(0.5);
  const [spin, setSpin] = useState(true);
  const [sound, setSound] = useState(true);
  const [pixelSrc, setPixelSrc] = useState<string>('🐱');
  const [text, setText] = useState('AK');
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [info, setInfo] = useState({ airtime: 0, peak: 0, level: 0 });
  const st = useRef({ preset, count, v0, g, speed, el, spin, sound, mode });
  st.current = { preset, count, v0, g, speed, el, spin, sound, mode };
  const treeRef = useRef<Node | null>(null);
  const pixelT0 = useRef(0);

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
    let az = 0.6;
    const prevPh = new Float32Array(4000);
    let lastLevel = -1;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const cv = canvasRef.current;
      if (!cv) return;
      const c = cv.getContext('2d')!;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = cv.clientWidth * dpr, H = cv.clientHeight * dpr;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const s = st.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt * s.speed;
      if (s.spin) az += dt * 0.12;
      const cam: Cam = { az, el: s.el, dist: 4.2 };
      // backdrop
      const bg = c.createRadialGradient(W / 2, H * 0.6, 10, W / 2, H * 0.6, Math.max(W, H) * 0.8);
      bg.addColorStop(0, '#1a1426');
      bg.addColorStop(1, '#050409');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      // floor disc
      c.save();
      c.strokeStyle = 'rgba(255,255,255,0.07)';
      c.lineWidth = 1 * dpr;
      for (let rr = 0.25; rr <= 1.3; rr += 0.25) {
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

      const items: { x: number; y: number; z: number; r: number; col: string; sh: number; sx: number; sy: number }[] = [];
      let notes = 0;
      if (s.mode === 'engine') {
        const T = (2 * s.v0) / s.g;
        const fn = PRESETS[s.preset];
        const N = s.count;
        const golden = Math.PI * (3 - Math.sqrt(5));
        for (let i = 0; i < N; i++) {
          const r = Math.sqrt((i + 0.5) / N);
          const th = i * golden;
          const x = Math.cos(th) * r * 1.2, z = Math.sin(th) * r * 1.2;
          const phase = fn(r, ((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), i);
          const tau = (((t / T + phase) % 1) + 1) % 1; // fraction of flight
          const tt = tau * T;
          const y = s.v0 * tt - 0.5 * s.g * tt * tt; // true parabola
          if (tau < prevPh[i] && s.sound && notes < 3 && Math.random() < 0.02) {
            audio.note(PENTA[Math.min(PENTA.length - 1, Math.floor(r * PENTA.length))], x * 0.6, 0.07, 0.4);
            notes++;
          }
          prevPh[i] = tau;
          const peak = (s.v0 * s.v0) / (2 * s.g);
          items.push({ x, y: y * 0.55, z, r: 0.022, col: HEAT(y / peak), sh: 1 - y / (peak * 1.4), sx: x, sy: z });
        }
        setInfoThrottled(T, (s.v0 * s.v0) / (2 * s.g), 0);
      } else if (treeRef.current) {
        // Pixel Me: binary split cascade, each marble flies a true parabola between bounces
        const Tb = 0.62;
        const levels = 10;
        const total = levels * Tb + 4;
        const tl = (((now - pixelT0.current) / 1000) * s.speed) % total;
        const lvl = Math.min(levels, Math.floor(tl / Tb));
        const tau = Math.min(1, (tl - lvl * Tb) / Tb);
        if (lvl !== lastLevel) {
          if (s.sound && lvl <= levels) {
            const f = PENTA[Math.min(PENTA.length - 1, lvl)];
            audio.note(f, 0, 0.16, 0.5);
            if (lvl === levels) [0, 2, 4].forEach((k, j) => setTimeout(() => audio.note(PENTA[k + 5], 0, 0.12, 0.8), j * 90));
          }
          lastLevel = lvl;
        }
        const vy = (G0 * Tb) / 2;
        const scaleY = 0.18;
        const walk = (n: Node, d: number) => {
          if (d === lvl) {
            const colS = `rgb(${n.col.map(Math.round).join(',')})`;
            if (lvl >= levels || !n.kids) {
              items.push({ x: n.x, y: 0, z: n.z, r: 0.028, col: colS, sh: 1, sx: n.x, sy: n.z });
              return;
            }
            for (const k of n.kids) {
              const x = n.x + (k.x - n.x) * tau, z = n.z + (k.z - n.z) * tau;
              const tt = tau * Tb;
              const y = (vy * tt - 0.5 * G0 * tt * tt) * scaleY;
              const kc = `rgb(${k.col.map(Math.round).join(',')})`;
              items.push({ x, y, z, r: 0.028 + 0.05 / Math.pow(2, d * 0.5), col: tau > 0.5 ? kc : colS, sh: 1 - y, sx: x, sy: z });
            }
            return;
          }
          if (n.kids) for (const k of n.kids) walk(k, d + 1);
        };
        walk(treeRef.current, 0);
        setInfoThrottled(Tb, (vy * vy) / (2 * G0), lvl);
      }
      // shadows
      c.fillStyle = 'rgba(0,0,0,0.35)';
      for (const it of items) {
        project(it.sx, 0, it.sy, cam, W, H, proj);
        const rr = it.r * proj[3] * Math.max(0.3, it.sh);
        c.beginPath();
        c.ellipse(proj[0], proj[1], rr, rr * 0.45, 0, 0, Math.PI * 2);
        c.fill();
      }
      // marbles back-to-front
      const pr = items.map((it) => {
        project(it.x, it.y, it.z, cam, W, H, proj);
        return { sx: proj[0], sy: proj[1], z: proj[2], s: proj[3] * it.r, col: it.col };
      });
      pr.sort((a, b) => b.z - a.z);
      for (const p of pr) {
        c.beginPath();
        c.arc(p.sx, p.sy, p.s, 0, Math.PI * 2);
        c.fillStyle = p.col;
        c.fill();
        c.beginPath();
        c.arc(p.sx - p.s * 0.35, p.sy - p.s * 0.35, p.s * 0.35, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.font = `${12 * dpr}px monospace`;
      c.fillText(s.mode === 'engine' ? `${s.count} marbles · g = ${s.g.toFixed(2)} m/s² · true parabolas` : `1 marble → ${Math.pow(2, Math.min(10, Math.floor(info.level)))} marbles`, 14 * dpr, H - 16 * dpr);
    };
    let lastInfo = 0;
    function setInfoThrottled(airtime: number, peak: number, level: number) {
      const n = performance.now();
      if (n - lastInfo < 200) return;
      lastInfo = n;
      setInfo({ airtime, peak, level });
    }
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: ACC }}>This is my Labs · Real gravity, real sound</div>
          <h1 className="text-3xl font-black text-white md:text-4xl">This stage is not a video.</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            1,600 marbles are flying true parabolas at 9.81 m/s², live in your browser. Only their launch timing differs, and the timing draws the shape. A phase shift across thousands of flights turns a flat disc into a cone, a dome, a galaxy.
          </p>
        </div>
        <div className="flex gap-2">
          <Stat label="Airtime" value={`${info.airtime.toFixed(2)} s`} accent={ACC} />
          <Stat label="Peak" value={`${info.peak.toFixed(2)} m`} />
          {mode === 'pixel' && <Stat label="Marbles" value={String(Math.pow(2, info.level))} />}
        </div>
      </div>
      <div className="flex flex-col gap-4 xl:flex-row">
        <div className="relative h-[min(72vh,760px)] flex-1 overflow-hidden rounded-2xl ring-1 ring-white/10">
          <canvas ref={canvasRef} className="h-full w-full" onClick={() => audio.ensure()} />
        </div>
        <div className="w-full shrink-0 rounded-2xl border border-white/10 bg-zinc-950/80 xl:w-[340px]">
          <Section title="Mode">
            <Chips value={mode} options={[{ value: 'engine', label: 'Engine Lite' }, { value: 'pixel', label: 'Pixel Me' }]} onChange={(v) => { audio.ensure(); setMode(v); pixelT0.current = performance.now(); }} accent={ACC} cols={2} />
          </Section>
          {mode === 'engine' ? (
            <>
              <Section title="Loop">
                <Chips value={preset} options={Object.keys(PRESETS) as Preset[]} onChange={(v) => { audio.ensure(); setPreset(v); }} accent={ACC} cols={2} />
              </Section>
              <Section title="Physics">
                <Slider label="Marbles" value={count} min={200} max={3000} step={100} onChange={setCount} />
                <Slider label="Launch speed v₀" value={v0} min={1.5} max={8} step={0.1} onChange={setV0} fmt={(v) => `${v.toFixed(1)} m/s`} />
                <Slider label="Gravity g" value={g} min={1.62} max={24.79} step={0.01} onChange={setG} fmt={(v) => `${v.toFixed(2)} m/s²`} />
                <div className="flex gap-1">
                  {[['Moon', 1.62], ['Mars', 3.71], ['Earth', 9.81], ['Jupiter', 24.79]].map(([n, v]) => (
                    <button key={n as string} onClick={() => setG(v as number)} className="flex-1 rounded bg-white/5 py-1 text-[11px] text-zinc-300 hover:bg-white/10">{n}</button>
                  ))}
                </div>
              </Section>
            </>
          ) : (
            <Section title="Your picture in 1,024 marbles">
              <p className="text-[11px] leading-relaxed text-zinc-500">One marble splits in two on every bounce and lands as your pet, your initials or your logo. 10 bounces → 2¹⁰ = 1,024 marbles.</p>
              <Chips value={img ? 'IMG' : pixelSrc} options={[{ value: '🐱', label: '🐱 Cat' }, { value: '❤️', label: '❤️ Heart' }, { value: '🚀', label: '🚀 Rocket' }, { value: 'TEXT', label: 'Aa Initials' }]} onChange={(v) => { setImg(null); setPixelSrc(v); }} accent={ACC} cols={2} />
              {pixelSrc === 'TEXT' && !img && <input value={text} maxLength={3} onChange={(e) => setText(e.target.value.toUpperCase())} className="w-full rounded-md border border-white/10 bg-zinc-900 px-2 py-1.5 text-center text-lg font-black tracking-widest text-zinc-100" />}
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
                className="w-full text-xs text-zinc-400 file:mr-2 file:rounded file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-zinc-100"
              />
              <Btn onClick={() => { audio.ensure(); pixelT0.current = performance.now(); }}>↻ Drop the first marble again</Btn>
            </Section>
          )}
          <Section title="Camera & sound">
            <Slider label="Time scale" value={speed} min={0.1} max={2} step={0.05} onChange={setSpeed} fmt={(v) => `${v.toFixed(2)}×`} />
            <Slider label="Camera elevation" value={el} min={0.1} max={1.3} step={0.01} onChange={setEl} fmt={(v) => `${Math.round((v * 180) / Math.PI)}°`} />
            <Toggle label="Orbit camera" value={spin} onChange={setSpin} accent={ACC} />
            <Toggle label="Landing notes" value={sound} onChange={(v) => { audio.ensure(); setSound(v); }} accent={ACC} />
          </Section>
        </div>
      </div>
      <div className="mt-10 grid gap-3 md:grid-cols-3">
        {[
          ['Real gravity', 'Each marble rises and falls under real gravity: y = v₀t − ½gt². Timing, not tricks, draws the shape.'],
          ['Real sound', 'Every landing can trigger a note. What you hear is the simulation itself.'],
          ['Rendered, not generated', 'No AI generation, no stock footage: each loop is its own piece of code, computed frame by frame.'],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
            <div className="mb-1 text-sm font-bold" style={{ color: ACC }}>{t}</div>
            <p className="text-sm text-zinc-400">{d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
