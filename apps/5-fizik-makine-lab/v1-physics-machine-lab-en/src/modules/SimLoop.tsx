import { useEffect, useRef, useState } from 'react';
import { audio } from '../engine/audio';
import { Btn, Chips, Faq, Section, Slider, Stat } from '../components/ui';

const ACC = '#facc15';
const g = 9.81;

/** Block and tackle with per-sheave efficiency η. Returns effort acceleration (m/s², + = effort falls). */
function pulleyAccel(m1: number, m2: number, n: number, eta: number, moving: number) {
  let Sf = 0, Sr = 0;
  for (let k = 0; k < n; k++) {
    Sf += Math.pow(eta, k);
    Sr += Math.pow(eta, -k);
  }
  const inertia = (S: number) => m1 + m2 / (n * S);
  if (moving > 1e-6 || (moving >= -1e-6 && m1 * Sf > m2 + 1e-9)) {
    // lifting: friction eats tension along the rope
    return (g * (m1 - m2 / Sf)) / inertia(Sf);
  }
  if (moving < -1e-6 || m2 > m1 * Sr + 1e-9) {
    return (g * (m1 - m2 / Sr)) / inertia(Sr);
  }
  return 0; // held by friction / exact balance
}

function PulleyLab() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [m1, setM1] = useState(1);
  const [m2, setM2] = useState(10);
  const [n, setN] = useState(12);
  const [eta, setEta] = useState(1);
  const [run, setRun] = useState(0);
  const [step, setStep] = useState<'ask' | 'test' | 'doubt' | 'show'>('show');
  const [readout, setReadout] = useState({ fall: 0, rise: 0, v: 0, a: 0 });
  const sref = useRef({ m1, m2, n, eta });
  sref.current = { m1, m2, n, eta };

  useEffect(() => {
    let raf = 0;
    let x = 0, v = 0; // effort descent
    let last = performance.now();
    let tick = 0;
    let lastClick = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const c = cv.current;
      if (!c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = c.clientWidth * dpr, H = c.clientHeight * dpr;
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const s = sref.current;
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const maxRise = 0.25;
      const sub = 10;
      for (let k = 0; k < sub; k++) {
        const a = pulleyAccel(s.m1, s.m2, s.n, s.eta, v);
        v += a * (dt / sub);
        if (x <= 0 && v < 0) { v = 0; x = 0; }
        x += v * (dt / sub);
        if (x / s.n >= maxRise) { x = maxRise * s.n; v = 0; }
        if (x < 0) x = 0;
      }
      tick += dt;
      if (tick > 0.1) {
        tick = 0;
        setReadout({ fall: x, rise: x / s.n, v, a: pulleyAccel(s.m1, s.m2, s.n, s.eta, v) });
      }
      if (v > 0.05 && now - lastClick > 120) {
        audio.tick(1 + Math.min(1, v * 0.2));
        lastClick = now;
      }
      // ---- draw ----
      const ctx = c.getContext('2d')!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#15171c');
      bg.addColorStop(1, '#0a0b0d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const u = H / 3.2; // pixels per metre
      const topY = H * 0.08;
      // ceiling beam
      ctx.fillStyle = '#3a4049';
      ctx.fillRect(W * 0.08, topY - 18 * dpr, W * 0.84, 22 * dpr);
      ctx.fillStyle = '#f5c400';
      for (let xx = W * 0.08; xx < W * 0.92; xx += 30 * dpr) ctx.fillRect(xx, topY - 18 * dpr, 14 * dpr, 4 * dpr);
      const nTop = Math.ceil(s.n / 2), nBot = Math.floor(s.n / 2) + (s.n % 2 === 1 ? 0 : 0);
      const blockX = W * 0.42;
      const sheaveR = 9 * dpr;
      const spacing = Math.min(22 * dpr, (W * 0.34) / Math.max(1, s.n));
      const upperY = topY + 40 * dpr;
      const lowerY0 = topY + u * 1.9;
      const lowerY = lowerY0 - (x / s.n) * u;
      // rope segments (n parallel lines)
      ctx.strokeStyle = '#d6c08a';
      ctx.lineWidth = 2 * dpr;
      const x0 = blockX - (spacing * (s.n - 1)) / 2;
      for (let k = 0; k < s.n; k++) {
        const rx = x0 + k * spacing;
        ctx.beginPath();
        ctx.moveTo(rx, upperY);
        ctx.lineTo(rx, lowerY);
        ctx.stroke();
      }
      // upper & lower blocks
      const drawBlock = (y: number, count: number) => {
        const w = spacing * s.n + 24 * dpr;
        ctx.fillStyle = '#2b3036';
        ctx.fillRect(blockX - w / 2, y - 14 * dpr, w, 28 * dpr);
        ctx.strokeStyle = '#000';
        ctx.strokeRect(blockX - w / 2, y - 14 * dpr, w, 28 * dpr);
        for (let k = 0; k < count; k++) {
          const cx = x0 + spacing * (k * 2 + 0.5);
          ctx.beginPath();
          ctx.arc(Math.min(cx, blockX + w / 2 - sheaveR), y, sheaveR, 0, Math.PI * 2);
          ctx.fillStyle = '#9aa3ab';
          ctx.fill();
          ctx.strokeStyle = '#222';
          ctx.stroke();
        }
      };
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 4 * dpr;
      ctx.beginPath();
      ctx.moveTo(blockX, topY);
      ctx.lineTo(blockX, upperY - 14 * dpr);
      ctx.stroke();
      drawBlock(upperY, nTop);
      drawBlock(lowerY, Math.max(1, nBot));
      // load
      const lw = 120 * dpr, lh = 90 * dpr;
      ctx.strokeStyle = '#555';
      ctx.beginPath();
      ctx.moveTo(blockX, lowerY + 14 * dpr);
      ctx.lineTo(blockX, lowerY + 40 * dpr);
      ctx.stroke();
      const lg = ctx.createLinearGradient(0, lowerY + 40 * dpr, 0, lowerY + 40 * dpr + lh);
      lg.addColorStop(0, '#6b7280');
      lg.addColorStop(1, '#2f343b');
      ctx.fillStyle = lg;
      ctx.fillRect(blockX - lw / 2, lowerY + 40 * dpr, lw, lh);
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${30 * dpr}px Inter, system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText(`${s.m2} kg`, blockX, lowerY + 40 * dpr + lh * 0.62);
      // free end over a side pulley to the effort mass
      const sideX = W * 0.8;
      ctx.strokeStyle = '#d6c08a';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.moveTo(x0 + spacing * (s.n - 1), upperY);
      ctx.lineTo(sideX - 16 * dpr, upperY - 10 * dpr);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sideX, upperY, 16 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = '#9aa3ab';
      ctx.fill();
      const effY = upperY + 60 * dpr + x * u * 0.22;
      ctx.beginPath();
      ctx.moveTo(sideX + 16 * dpr, upperY);
      ctx.lineTo(sideX + 16 * dpr, effY);
      ctx.stroke();
      ctx.fillStyle = ACC;
      ctx.fillRect(sideX + 16 * dpr - 30 * dpr, effY, 60 * dpr, 50 * dpr);
      ctx.fillStyle = '#111';
      ctx.font = `900 ${18 * dpr}px Inter, system-ui`;
      ctx.fillText(`${s.m1} kg`, sideX + 16 * dpr, effY + 32 * dpr);
      // ruler for the load
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = `${11 * dpr}px monospace`;
      ctx.textAlign = 'left';
      const rx = blockX + lw / 2 + 24 * dpr;
      for (let cm = 0; cm <= 25; cm += 5) {
        const y = lowerY0 + 40 * dpr + lh - (cm / 100) * u;
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx + 10 * dpr, y);
        ctx.stroke();
        ctx.fillText(`${cm} cm`, rx + 14 * dpr, y + 4 * dpr);
      }
      // floor
      ctx.fillStyle = '#23272d';
      ctx.fillRect(0, lowerY0 + 40 * dpr + lh, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `700 ${14 * dpr}px Inter, system-ui`;
      ctx.fillText(`${s.m1} kg ↓ ${x.toFixed(2)} m   ·   ${s.m2} kg ↑ ${(x / s.n).toFixed(3)} m   ·   ${s.n} ropes   ·   η ${(s.eta * 100).toFixed(0)}%`, 16 * dpr, H - 18 * dpr);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  const story = (k: typeof step) => {
    audio.ensure();
    setStep(k);
    setM1(1);
    setM2(10);
    setEta(1);
    setN(k === 'ask' ? 1 : k === 'test' ? 6 : k === 'doubt' ? 10 : 12);
    setRun((r) => r + 1);
  };

  const text = {
    ask: 'Ask. Can 1 kg lift 10 kg? One rope: the 10 kg wins and nothing rises.',
    test: 'Test. Add pulleys, change nothing else. Six ropes carry 6 kg worth of pull — still not enough.',
    doubt: 'Doubt. Ten ropes carry exactly 10 kg. It balances, and it still doesn’t rise.',
    show: 'Show. Twelve ropes lift it, with ideal pulleys. Eleven already would. The 1 kg falls 12 times as far as the load rises.',
  }[step];

  return (
    <div className="flex flex-col gap-4 xl:flex-row">
      <div className="flex-1">
        <div className="mb-3 grid grid-cols-4 gap-2">
          {(['ask', 'test', 'doubt', 'show'] as const).map((k) => (
            <button key={k} onClick={() => story(k)} className={`rounded-lg py-2 text-xs font-black uppercase tracking-wider ${step === k ? 'text-black' : 'bg-white/5 text-zinc-300'}`} style={step === k ? { background: ACC } : undefined}>
              {k}
            </button>
          ))}
        </div>
        <p className="mb-3 text-sm text-zinc-300">{text}</p>
        <div className="h-[min(64vh,640px)] overflow-hidden rounded-2xl ring-1 ring-white/10">
          <canvas ref={cv} className="h-full w-full" />
        </div>
      </div>
      <div className="w-full shrink-0 rounded-2xl border border-white/10 bg-zinc-950/80 xl:w-[340px]">
        <div className="grid grid-cols-2 gap-2 p-3">
          <Stat label="Effort falls" value={`${readout.fall.toFixed(2)} m`} accent={ACC} />
          <Stat label="Load rises" value={`${readout.rise.toFixed(3)} m`} />
          <Stat label="Speed" value={`${readout.v.toFixed(2)} m/s`} />
          <Stat label="Accel." value={`${readout.a.toFixed(2)}`} />
        </div>
        <Section title="Experiment">
          <Slider label="Effort mass" value={m1} min={0.5} max={5} step={0.5} onChange={setM1} fmt={(v) => `${v} kg`} />
          <Slider label="Load mass" value={m2} min={1} max={30} step={1} onChange={setM2} fmt={(v) => `${v} kg`} />
          <Slider label="Ropes carrying the load" value={n} min={1} max={14} onChange={setN} />
          <Slider label="Pull that survives each pulley" value={eta} min={0.9} max={1} step={0.01} onChange={setEta} fmt={(v) => `${Math.round(v * 100)}%`} />
          <div className="flex gap-2">
            <Btn onClick={() => { audio.ensure(); setRun((r) => r + 1); }}>↻ Let go again</Btn>
            <Btn onClick={() => { setEta(0.98); setRun((r) => r + 1); }}>98%</Btn>
            <Btn onClick={() => { setEta(0.97); setRun((r) => r + 1); }}>97%</Btn>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500">Model: each wheel passes on the same share of the pull. Rope and wheels massless. Starts at rest, lifts up to 0.25 m, in real time. First assumption: pulleys are frictionless… which is not true in real life 😂</p>
        </Section>
      </div>
    </div>
  );
}

function BounceLab() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [e, setE] = useState(0.9);
  const [h0, setH0] = useState(1.5);
  const [run, setRun] = useState(0);
  const [bounces, setBounces] = useState(0);
  const ref = useRef({ e, h0 });
  ref.current = { e, h0 };
  useEffect(() => {
    let raf = 0;
    let y = ref.current.h0, v = 0, count = 0, last = performance.now(), done = false;
    const trail: number[] = [];
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const c = cv.current;
      if (!c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = c.clientWidth * dpr, H = c.clientHeight * dpr;
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const { e: ee } = ref.current;
      for (let k = 0; k < 40 && !done; k++) {
        const h = dt / 40;
        v -= g * h;
        y += v * h;
        if (y <= 0) {
          y = 0;
          v = -v * ee;
          count++;
          if (count % Math.max(1, Math.floor(count / 30)) === 0) audio.pop('Wood knock', 0.8 + Math.min(1, count / 200));
          if (Math.abs(v) < 0.02) { done = true; v = 0; }
        }
      }
      trail.push(y);
      if (trail.length > 600) trail.shift();
      setBounces(count);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#0b0c0f';
      ctx.fillRect(0, 0, W, H);
      const floor = H * 0.88, u = (H * 0.75) / Math.max(0.5, ref.current.h0);
      ctx.strokeStyle = 'rgba(250,204,21,0.35)';
      ctx.beginPath();
      trail.forEach((ty, i) => {
        const x = W * 0.1 + (i / 600) * W * 0.55;
        if (i) ctx.lineTo(x, floor - ty * u);
        else ctx.moveTo(x, floor - ty * u);
      });
      ctx.stroke();
      ctx.fillStyle = '#2b2f35';
      ctx.fillRect(0, floor, W, H - floor);
      const bx = W * 0.72;
      ctx.beginPath();
      ctx.arc(bx, floor - y * u - 16 * dpr, 16 * dpr, 0, Math.PI * 2);
      const gr = ctx.createRadialGradient(bx - 5 * dpr, floor - y * u - 22 * dpr, 2, bx, floor - y * u - 16 * dpr, 16 * dpr);
      gr.addColorStop(0, '#fff6b0');
      gr.addColorStop(1, '#e0a000');
      ctx.fillStyle = gr;
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${42 * dpr}px Inter, system-ui`;
      ctx.textAlign = 'right';
      ctx.fillText(String(count), W - 24 * dpr, 60 * dpr);
      ctx.font = `${12 * dpr}px monospace`;
      ctx.fillText('bounces', W - 24 * dpr, 80 * dpr);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  const tRest = Math.sqrt((2 * h0) / g) * ((1 + e) / (1 - e));
  return (
    <div className="flex flex-col gap-4 xl:flex-row">
      <div className="h-[min(56vh,520px)] flex-1 overflow-hidden rounded-2xl ring-1 ring-white/10">
        <canvas ref={cv} className="h-full w-full" />
      </div>
      <div className="w-full shrink-0 rounded-2xl border border-white/10 bg-zinc-950/80 xl:w-[340px]">
        <div className="grid grid-cols-2 gap-2 p-3">
          <Stat label="Bounces" value={String(bounces)} accent={ACC} />
          <Stat label="Time to rest" value={`${tRest.toFixed(1)} s`} />
        </div>
        <Section title="What about 1001 bounces??">
          <Slider label="Restitution e" value={e} min={0.5} max={0.995} step={0.005} onChange={(v) => { setE(v); setRun((r) => r + 1); }} fmt={(v) => v.toFixed(3)} />
          <Slider label="Drop height" value={h0} min={0.3} max={3} step={0.1} onChange={(v) => { setH0(v); setRun((r) => r + 1); }} fmt={(v) => `${v.toFixed(1)} m`} />
          <Btn onClick={() => { audio.ensure(); setRun((r) => r + 1); }}>↻ Drop</Btn>
          <p className="text-[11px] leading-relaxed text-zinc-500">Each bounce keeps e of the speed, so infinitely many bounces fit in a finite time: t = √(2h/g)·(1+e)/(1−e).</p>
        </Section>
      </div>
    </div>
  );
}

export function SimLoopModule() {
  const [exp, setExp] = useState<'pulley' | 'bounce'>('pulley');
  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: ACC }}>SimLoop · physics people can’t swipe past</div>
          <h1 className="text-3xl font-black text-white md:text-4xl">Can 1 kg lift 10 kg?</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">SimLoop turns real mechanics into short, exact simulations. 140 reels in 57 days reached 26.7 million views. Every reel opens with one question people think they can answer.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[['26.7M', 'views'], ['4.38M', 'accounts reached'], ['16.0k', 'saves & shares'], ['30.9k', 'followers']].map(([v, l]) => (
            <div key={l} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-center">
              <div className="text-lg font-black text-white">{v}</div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">{l}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="mb-4 max-w-sm">
        <Chips value={exp} options={[{ value: 'pulley', label: '⚙️ Pulley: 1 kg vs 10 kg' }, { value: 'bounce', label: '🏀 1001 bounces' }]} onChange={setExp} accent={ACC} cols={2} />
      </div>
      {exp === 'pulley' ? <PulleyLab /> : <BounceLab />}
      <h2 className="mb-3 mt-10 text-xl font-black text-white">How one reel works</h2>
      <div className="grid gap-3 md:grid-cols-4">
        {[
          ['Ask', 'Can 1 kg lift 10 kg? One question people think they can answer.'],
          ['Test', 'Add pulleys, change nothing else. Your product goes here: the object, the tool, or the answer.'],
          ['Doubt', 'Ten ropes carry exactly 10 kg. It balances, and it still doesn’t rise.'],
          ['Show', 'Twelve ropes lift it. The 1 kg falls 12 times as far as the load rises.'],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
            <div className="mb-1 text-sm font-black uppercase" style={{ color: ACC }}>{t}</div>
            <p className="text-sm text-zinc-400">{d}</p>
          </div>
        ))}
      </div>
      <h2 className="mb-3 mt-10 text-xl font-black text-white">Four formats. The physics stays real.</h2>
      <div className="grid gap-3 md:grid-cols-4">
        {[
          ['Dedicated reel', '4 platforms · a full reel built around your product’s mechanics.'],
          ['Integration', '5–8 seconds · your product inside a regular series reel.'],
          ['Series sponsor', '4 episodes · “Presented by” title card in every episode.'],
          ['Commissioned explainer', '20–60 seconds · physically correct motion, not just a look.'],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
            <div className="mb-1 text-sm font-bold text-white">{t}</div>
            <p className="text-sm text-zinc-400">{d}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 space-y-2">
        <Faq q="Do you show the real product or only a simulation?" a="Both. The real product appears on camera, and the simulation explains why it works. We never show an effect the product doesn’t have." />
        <Faq q="Which products fit?" a="Anything with a mechanism or a measurable claim: tools, gear, kits and toys, sports equipment, software for 3D, AI or engineering, and learning apps." />
        <Faq q="Published on day 11" a="Brief (day 1) → storyboard (days 2–3) → build (days 4–10) → publish on four platforms (day 11) → 24-hour report (day 12) → 7-day report (day 18)." />
      </div>
    </div>
  );
}
