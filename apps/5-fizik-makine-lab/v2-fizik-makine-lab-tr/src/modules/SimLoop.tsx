import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { audio } from '../engine/audio';
import { beam, bolt, hazardBand } from '../engine/draw';
import { Btn, Chips, Faq, Section, Slider, Stat, Toggle } from '../components/ui';

const ACC = '#facc15';
const g = 9.81;

/** Makara başına verim η ile palanga sistemi ivmesi (m/s², + = çekme kütlesi düşer). */
function pulleyAccel(m1: number, m2: number, n: number, eta: number, moving: number) {
  let Sf = 0, Sr = 0;
  for (let k = 0; k < n; k++) {
    Sf += Math.pow(eta, k);
    Sr += Math.pow(eta, -k);
  }
  const inertia = (S: number) => m1 + m2 / (n * S);
  if (moving > 1e-6 || (moving >= -1e-6 && m1 * Sf > m2 + 1e-9)) {
    return (g * (m1 - m2 / Sf)) / inertia(Sf);
  }
  if (moving < -1e-6 || m2 > m1 * Sr + 1e-9) {
    return (g * (m1 - m2 / Sr)) / inertia(Sr);
  }
  return 0;
}

function PulleyLab() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [m1, setM1] = useState(1);
  const [m2, setM2] = useState(10);
  const [n, setN] = useState(12);
  const [eta, setEta] = useState(1);
  const [run, setRun] = useState(0);
  const [step, setStep] = useState<'ask' | 'test' | 'doubt' | 'show'>('show');
  const [readout, setReadout] = useState({ fall: 0, rise: 0, v: 0, a: 0, status: 'Hazır' });
  const sref = useRef({ m1, m2, n, eta });
  sref.current = { m1, m2, n, eta };

  useEffect(() => {
    let raf = 0;
    let x = 0, v = 0;
    let last = performance.now();
    let tick = 0;
    let lastClick = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const c = cv.current;
      if (!c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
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
      if (tick > 0.08) {
        tick = 0;
        const a0 = pulleyAccel(s.m1, s.m2, s.n, s.eta, v);
        const status =
          x / s.n >= maxRise - 0.001
            ? 'KALDIRILDI (25 cm) ✓'
            : v > 0.005 || a0 > 0.005
              ? 'YÜKSELİYOR ↑'
              : a0 < -0.005
                ? 'YÜK AĞIR (KALKMADI)'
                : 'DENGEDE / SÜRTÜNME TUTTU';
        setReadout({ fall: x, rise: x / s.n, v, a: a0, status });
      }
      if (v > 0.05 && now - lastClick > 110) {
        audio.tick(1 + Math.min(1, v * 0.22));
        lastClick = now;
      }

      const ctx = c.getContext('2d')!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#161a21');
      bg.addColorStop(1, '#090b0f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // ince teknik ızgara
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 32 * dpr) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy < H; gy += 32 * dpr) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      const u = H / 3.1;
      const topY = H * 0.1;
      // ağır sanayi tavan I-kirişi
      beam(ctx, W * 0.06, topY - 28 * dpr, W * 0.88, 28 * dpr);
      hazardBand(ctx, W * 0.06, topY - 6 * dpr, W * 0.88, 6 * dpr);

      const nTop = Math.ceil(s.n / 2);
      const nBot = Math.max(1, Math.floor(s.n / 2));
      const blockX = W * 0.4;
      const sheaveR = 10 * dpr;
      const spacing = Math.min(22 * dpr, (W * 0.36) / Math.max(1, s.n));
      const upperY = topY + 46 * dpr;
      const lowerY0 = topY + u * 1.84;
      const lowerY = lowerY0 - (x / s.n) * u;

      // halat hatları (sürtünme varsa her makarada kalan gerilim renkle gösterilir!)
      const x0 = blockX - (spacing * (s.n - 1)) / 2;
      for (let k = 0; k < s.n; k++) {
        const rx = x0 + k * spacing;
        const share = Math.pow(s.eta, s.n - 1 - k);
        ctx.strokeStyle = s.eta < 0.999 ? `rgb(${Math.round(140 + 110 * share)},${Math.round(120 + 84 * share)},${Math.round(90 * share)})` : '#dfc68c';
        ctx.lineWidth = 2.4 * dpr;
        ctx.beginPath();
        ctx.moveTo(rx, upperY);
        ctx.lineTo(rx, lowerY);
        ctx.stroke();
      }

      // üst ve alt çelik palanga blokları
      const drawBlock = (y: number, count: number, rotSign: number) => {
        const w = spacing * s.n + 30 * dpr;
        const gr = ctx.createLinearGradient(0, y - 16 * dpr, 0, y + 16 * dpr);
        gr.addColorStop(0, '#5a636e');
        gr.addColorStop(0.5, '#2b3038');
        gr.addColorStop(1, '#16191e');
        ctx.fillStyle = gr;
        ctx.fillRect(blockX - w / 2, y - 16 * dpr, w, 32 * dpr);
        ctx.strokeStyle = '#090b0d';
        ctx.lineWidth = 2;
        ctx.strokeRect(blockX - w / 2, y - 16 * dpr, w, 32 * dpr);
        for (let k = 0; k < count; k++) {
          const cx = Math.min(x0 + spacing * (k * 2 + 0.5), blockX + w / 2 - sheaveR - 3 * dpr);
          ctx.save();
          ctx.translate(cx, y);
          ctx.rotate(x * 18 * rotSign);
          ctx.beginPath();
          ctx.arc(0, 0, sheaveR, 0, Math.PI * 2);
          ctx.fillStyle = '#aeb7c0';
          ctx.fill();
          ctx.strokeStyle = '#181b1f';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-sheaveR * 0.7, 0); ctx.lineTo(sheaveR * 0.7, 0);
          ctx.moveTo(0, -sheaveR * 0.7); ctx.lineTo(0, sheaveR * 0.7);
          ctx.strokeStyle = '#363c44';
          ctx.stroke();
          ctx.restore();
        }
        bolt(ctx, blockX - w / 2 + 7 * dpr, y, 2.8 * dpr);
        bolt(ctx, blockX + w / 2 - 7 * dpr, y, 2.8 * dpr);
      };

      ctx.strokeStyle = '#6c757d';
      ctx.lineWidth = 5 * dpr;
      ctx.beginPath();
      ctx.moveTo(blockX, topY);
      ctx.lineTo(blockX, upperY - 16 * dpr);
      ctx.stroke();
      drawBlock(upperY, nTop, 1);
      drawBlock(lowerY, nBot, -1);

      // dökme demir yük bloğu (10 kg)
      const lw = 132 * dpr, lh = 94 * dpr;
      ctx.strokeStyle = '#6c757d';
      ctx.lineWidth = 5 * dpr;
      ctx.beginPath();
      ctx.moveTo(blockX, lowerY + 16 * dpr);
      ctx.lineTo(blockX, lowerY + 42 * dpr);
      ctx.stroke();
      const lg = ctx.createLinearGradient(blockX - lw / 2, 0, blockX + lw / 2, 0);
      lg.addColorStop(0, '#2e343d');
      lg.addColorStop(0.5, '#5b6470');
      lg.addColorStop(1, '#232830');
      ctx.fillStyle = lg;
      ctx.fillRect(blockX - lw / 2, lowerY + 42 * dpr, lw, lh);
      ctx.strokeStyle = '#090b0d';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(blockX - lw / 2, lowerY + 42 * dpr, lw, lh);
      bolt(ctx, blockX - lw / 2 + 12 * dpr, lowerY + 54 * dpr, 3.2 * dpr);
      bolt(ctx, blockX + lw / 2 - 12 * dpr, lowerY + 54 * dpr, 3.2 * dpr);
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${30 * dpr}px Inter, system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText(`${s.m2} kg`, blockX, lowerY + 42 * dpr + lh * 0.62);

      // yan yönlendirme makarası ve 1 kg çekme kütlesi
      const sideX = W * 0.78;
      ctx.strokeStyle = '#dfc68c';
      ctx.lineWidth = 2.4 * dpr;
      ctx.beginPath();
      ctx.moveTo(x0 + spacing * (s.n - 1), upperY);
      ctx.lineTo(sideX, upperY - 16 * dpr);
      ctx.stroke();
      ctx.save();
      ctx.translate(sideX, upperY);
      ctx.rotate(x * 16);
      ctx.beginPath();
      ctx.arc(0, 0, 17 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = '#9aa4ae';
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-13 * dpr, 0); ctx.lineTo(13 * dpr, 0);
      ctx.stroke();
      ctx.restore();
      const effY = upperY + 56 * dpr + Math.min(x * u * 0.22, H * 0.56);
      ctx.beginPath();
      ctx.moveTo(sideX + 17 * dpr, upperY);
      ctx.lineTo(sideX + 17 * dpr, effY);
      ctx.stroke();
      const eg = ctx.createLinearGradient(sideX - 16 * dpr, 0, sideX + 50 * dpr, 0);
      eg.addColorStop(0, '#ca8a04');
      eg.addColorStop(0.5, '#facc15');
      eg.addColorStop(1, '#a16207');
      ctx.fillStyle = eg;
      ctx.fillRect(sideX + 17 * dpr - 32 * dpr, effY, 64 * dpr, 52 * dpr);
      ctx.strokeStyle = '#111';
      ctx.strokeRect(sideX + 17 * dpr - 32 * dpr, effY, 64 * dpr, 52 * dpr);
      ctx.fillStyle = '#111';
      ctx.font = `900 ${18 * dpr}px Inter, system-ui`;
      ctx.fillText(`${s.m1} kg`, sideX + 17 * dpr, effY + 32 * dpr);

      // hassas yükseklik cetveli
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = `700 ${10.5 * dpr}px monospace`;
      ctx.textAlign = 'left';
      const rx = blockX + lw / 2 + 20 * dpr;
      for (let cm = 0; cm <= 25; cm += 5) {
        const y = lowerY0 + 42 * dpr + lh - (cm / 100) * u;
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx + 12 * dpr, y);
        ctx.stroke();
        ctx.fillText(`${cm} cm`, rx + 16 * dpr, y + 4 * dpr);
      }
      // zemin
      const floorY = lowerY0 + 42 * dpr + lh;
      ctx.fillStyle = '#1c2026';
      ctx.fillRect(0, floorY, W, H - floorY);
      ctx.fillStyle = '#f5b800';
      ctx.fillRect(0, floorY, W, 3 * dpr);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = `700 ${12.5 * dpr}px monospace`;
      ctx.fillText(
        `${s.m1} kg ↓ ${x.toFixed(2)} m  ·  ${s.m2} kg ↑ ${(x / s.n).toFixed(3)} m  ·  ${s.n} halat  ·  verim η = %${Math.round(s.eta * 100)}`,
        16 * dpr,
        H - 16 * dpr,
      );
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
    ask: '1 · SOR: 1 kg ağırlık, 10 kg’ı kaldırabilir mi? Tek halatta 10 kg kazanır, hiçbir şey kalkmaz.',
    test: '2 · TEST ET: Yalnızca makara ekle, başka hiçbir şeyi değiştirme. 6 halat 6 kg eşdeğer çekme taşır — hâlâ yetmez.',
    doubt: '3 · ŞÜPHE: 10 halat tam olarak 10 kg taşır. Mükemmel dengede durur ama yine de yükselmez.',
    show: '4 · GÖSTER: 12 halat ideal makaralarla yükü kaldırır (11 bile yeter!). 1 kg, yükün 12 katı mesafe düşer.',
  }[step];

  return (
    <div className="flex flex-col gap-4 xl:flex-row">
      <div className="flex-1">
        <div className="mb-3 grid grid-cols-4 gap-2">
          {(
            [
              ['ask', '1 · Sor'],
              ['test', '2 · Test Et'],
              ['doubt', '3 · Şüphe'],
              ['show', '4 · Göster'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => story(k)}
              className={`rounded-lg py-2 text-xs font-black uppercase tracking-wider transition ${
                step === k ? 'text-zinc-950' : 'border border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10'
              }`}
              style={step === k ? { background: ACC } : undefined}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2 text-xs text-zinc-200">
          <span>{text}</span>
          <span className="font-mono font-bold" style={{ color: ACC }}>{readout.status}</span>
        </div>
        <div className="h-[min(62vh,620px)] overflow-hidden rounded-2xl ring-1 ring-white/15">
          <canvas ref={cv} className="h-full w-full" />
        </div>
      </div>

      <div className="w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f13]/95 xl:w-[350px]">
        <div className="grid grid-cols-2 gap-2 p-3">
          <Stat label="Çekme düşüşü" value={`${readout.fall.toFixed(2)} m`} accent={ACC} />
          <Stat label="Yük yükselişi" value={`${(readout.rise * 100).toFixed(1)} cm`} />
          <Stat label="Hız" value={`${readout.v.toFixed(2)} m/s`} />
          <Stat label="İvme" value={`${readout.a.toFixed(2)} m/s²`} />
        </div>
        <Section title="Palanga Parametreleri">
          <Slider label="Çekme kütlesi (m₁)" value={m1} min={0.5} max={5} step={0.5} onChange={setM1} fmt={(v) => `${v} kg`} />
          <Slider label="Yük kütlesi (m₂)" value={m2} min={1} max={30} step={1} onChange={setM2} fmt={(v) => `${v} kg`} />
          <Slider label="Yükü taşıyan halat sayısı" value={n} min={1} max={16} onChange={setN} fmt={(v) => `${v} halat`} />
          <Slider
            label="Makaradan aktarılan çekme (η)"
            value={eta}
            min={0.9}
            max={1}
            step={0.01}
            onChange={setEta}
            fmt={(v) => `%${Math.round(v * 100)}`}
          />
          <div className="grid grid-cols-4 gap-1.5">
            <Btn onClick={() => { audio.ensure(); setRun((r) => r + 1); }} className="col-span-2">
              <RotateCcw className="h-3.5 w-3.5" /> Tekrar Bırak
            </Btn>
            <Btn onClick={() => { setEta(0.98); setRun((r) => r + 1); }}>%98</Btn>
            <Btn onClick={() => { setEta(0.97); setRun((r) => r + 1); }}>%97</Btn>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            İlk varsayım: makaralar sürtünmesizdir (%100). Gerçek hayatta her makara çekme kuvvetinin bir kısmını sürtünmede kaybeder — <b>%98</b>’de ve <b>%97</b>’de bırakıp farkı gör!
          </p>
        </Section>
      </div>
    </div>
  );
}

function BounceLab() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [e, setE] = useState(0.92);
  const [h0, setH0] = useState(1.6);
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
      const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const { e: ee } = ref.current;
      for (let k = 0; k < 48 && !done; k++) {
        const h = dt / 48;
        v -= g * h;
        y += v * h;
        if (y <= 0) {
          y = 0;
          v = -v * ee;
          count++;
          if (count % Math.max(1, Math.floor(count / 28)) === 0) {
            audio.pop('Wood knock', 0.8 + Math.min(1.4, count / 180));
          }
          if (Math.abs(v) < 0.015) { done = true; v = 0; }
        }
      }
      trail.push(y);
      if (trail.length > 620) trail.shift();
      setBounces(count);

      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#0a0c10';
      ctx.fillRect(0, 0, W, H);
      const floor = H * 0.87, u = (H * 0.74) / Math.max(0.5, ref.current.h0);
      // parabolik iz grafiği
      ctx.strokeStyle = 'rgba(250,204,21,0.65)';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      trail.forEach((ty, i) => {
        const x = W * 0.08 + (i / 620) * W * 0.58;
        if (i) ctx.lineTo(x, floor - ty * u);
        else ctx.moveTo(x, floor - ty * u);
      });
      ctx.stroke();
      // çelik zemin
      ctx.fillStyle = '#242931';
      ctx.fillRect(0, floor, W, H - floor);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, floor, W, 3 * dpr);
      // pirinç bilye
      const bx = W * 0.74;
      const br = 18 * dpr;
      ctx.beginPath();
      ctx.arc(bx, floor - y * u - br, br, 0, Math.PI * 2);
      const gr = ctx.createRadialGradient(bx - 6 * dpr, floor - y * u - br - 6 * dpr, 2, bx, floor - y * u - br, br);
      gr.addColorStop(0, '#fff9c4');
      gr.addColorStop(0.5, '#facc15');
      gr.addColorStop(1, '#854d0e');
      ctx.fillStyle = gr;
      ctx.fill();
      // büyük sekme sayacı
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${48 * dpr}px Inter, system-ui`;
      ctx.textAlign = 'right';
      ctx.fillText(count.toLocaleString('tr-TR'), W - 28 * dpr, 68 * dpr);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = `700 ${12 * dpr}px monospace`;
      ctx.fillText('SEKME SAYISI', W - 28 * dpr, 90 * dpr);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  const tRest = Math.sqrt((2 * h0) / g) * ((1 + e) / (1 - e));
  return (
    <div className="flex flex-col gap-4 xl:flex-row">
      <div className="h-[min(58vh,540px)] flex-1 overflow-hidden rounded-2xl ring-1 ring-white/15">
        <canvas ref={cv} className="h-full w-full" />
      </div>
      <div className="w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f13]/95 xl:w-[350px]">
        <div className="grid grid-cols-2 gap-2 p-3">
          <Stat label="Sekme" value={bounces.toLocaleString('tr-TR')} accent={ACC} />
          <Stat label="Teorik durma" value={`${tRest.toFixed(1)} sn`} />
        </div>
        <Section title="Peki ya 1001 sekme??">
          <Slider
            label="Esneklik katsayısı (e)"
            value={e}
            min={0.5}
            max={0.995}
            step={0.005}
            onChange={(v) => { setE(v); setRun((r) => r + 1); }}
            fmt={(v) => v.toFixed(3)}
          />
          <Slider
            label="Bırakma yüksekliği"
            value={h0}
            min={0.3}
            max={3}
            step={0.1}
            onChange={(v) => { setH0(v); setRun((r) => r + 1); }}
            fmt={(v) => `${v.toFixed(1)} m`}
          />
          <Btn onClick={() => { audio.ensure(); setRun((r) => r + 1); }} className="w-full">
            <RotateCcw className="h-3.5 w-3.5" /> Tekrar Bırak
          </Btn>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            Her sekme hızın <b>e</b> katını koruduğu için matematiksel olarak sonsuz sayıda sekme sonlu bir süreye sığar: <code className="text-zinc-300">t = √(2h/g)·(1+e)/(1−e)</code>.
          </p>
        </Section>
      </div>
    </div>
  );
}

/** 120 km/s Duvara Çarpma — Su Şişesi Eylemsizlik Deneyi */
function CrashLab() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [kmh, setKmh] = useState(120);
  const [crumple, setCrumple] = useState(0.55); // metre
  const [massBottle, setMassBottle] = useState(1.0); // kg
  const [run, setRun] = useState(0);
  const ref = useRef({ kmh, crumple, massBottle });
  ref.current = { kmh, crumple, massBottle };

  const vms = kmh / 3.6;
  const decel = (vms * vms) / (2 * crumple);
  const gForce = decel / g;
  const eqKg = massBottle * gForce;
  const stopMs = ((2 * crumple) / vms) * 1000;

  useEffect(() => {
    let raf = 0;
    let carX = 0; // 0..6 m (duvar x=6m)
    let bottleX = 0;
    let bottleV = ref.current.kmh / 3.6;
    let carV = ref.current.kmh / 3.6;
    let crushed = 0;
    let hitWall = false;
    let hitWindshield = false;
    let last = performance.now();
    const slowMo = 0.08; // 12.5× ağır çekim ki gözle izlenebilsin

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const c = cv.current;
      if (!c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const dt = Math.min(0.033, (now - last) / 1000) * slowMo;
      last = now;
      const s = ref.current;
      const wallAt = 5.4;
      const carLen = 2.6;

      if (carX + carLen < wallAt) {
        carX += carV * dt;
        bottleX = carX + 0.7;
      } else {
        if (!hitWall) {
          hitWall = true;
          audio.clank(1.3);
        }
        const a = (s.kmh / 3.6) ** 2 / (2 * s.crumple);
        carV = Math.max(0, carV - a * dt);
        const dx = carV * dt;
        carX += dx;
        crushed = Math.min(s.crumple, Math.max(0, carX + carLen - wallAt));
        // serbest su şişesi eylemsizlikle sabit hızda ileri fırlar!
        const windshield = carX + carLen - crushed - 0.55;
        if (!hitWindshield) {
          bottleX += bottleV * dt;
          if (bottleX >= windshield) {
            bottleX = windshield;
            bottleV = -bottleV * 0.15;
            hitWindshield = true;
            audio.pop('Glass', 1.1);
          }
        } else {
          bottleX = Math.max(carX + 0.5, bottleX + bottleV * dt);
          bottleV *= 0.94;
        }
      }

      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(0, 0, W, H);
      const roadY = H * 0.74;
      const pxPerM = (W * 0.84) / 7.2;
      const ox = W * 0.08;

      // asfalt & şeritler
      ctx.fillStyle = '#1f242c';
      ctx.fillRect(0, roadY, W, H - roadY);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let m = 0; m < 7; m++) {
        ctx.fillRect(ox + m * pxPerM, roadY + 26 * dpr, pxPerM * 0.45, 5 * dpr);
      }

      // beton test duvarı
      const wx = ox + wallAt * pxPerM;
      ctx.fillStyle = '#525860';
      ctx.fillRect(wx, roadY - 190 * dpr, 90 * dpr, 190 * dpr);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, roadY - 190 * dpr, 90 * dpr, 190 * dpr);
      hazardBand(ctx, wx, roadY - 190 * dpr, 18 * dpr, 190 * dpr);

      // araç şasisi (crumple zone ezilmesiyle birlikte!)
      const cx = ox + carX * pxPerM;
      const drawLen = (carLen - crushed) * pxPerM;
      const bodyH = 74 * dpr;
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.roundRect(cx, roadY - bodyH - 22 * dpr, drawLen, bodyH, 10 * dpr);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // kabin camı (içindeki şişeyi görmek için şeffaf)
      ctx.fillStyle = 'rgba(186,230,253,0.18)';
      ctx.fillRect(cx + drawLen * 0.2, roadY - bodyH - 66 * dpr, drawLen * 0.56, 46 * dpr);
      ctx.strokeStyle = hitWindshield ? '#f87171' : '#93c5fd';
      ctx.lineWidth = 2.5 * dpr;
      ctx.strokeRect(cx + drawLen * 0.2, roadY - bodyH - 66 * dpr, drawLen * 0.56, 46 * dpr);

      // ezilen ön tampon (kırmızı stres vurgusu)
      if (crushed > 0.01) {
        ctx.fillStyle = 'rgba(239,68,68,0.65)';
        ctx.fillRect(wx - 16 * dpr, roadY - bodyH - 18 * dpr, 16 * dpr, bodyH - 8 * dpr);
      }
      // tekerlekler
      for (const tx of [cx + drawLen * 0.22, cx + drawLen * 0.78]) {
        ctx.beginPath();
        ctx.arc(tx, roadY - 22 * dpr, 22 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = '#111317';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(tx, roadY - 22 * dpr, 10 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = '#9aa4ae';
        ctx.fill();
      }
      // 1 kg serbest su şişesi (parlak camgöbeği)
      const bx = ox + bottleX * pxPerM;
      const by = roadY - bodyH - 42 * dpr;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(bx - 12 * dpr, by - 7 * dpr, 24 * dpr, 14 * dpr);
      ctx.fillStyle = '#fff';
      ctx.fillRect(bx + 12 * dpr, by - 4 * dpr, 6 * dpr, 8 * dpr);
      ctx.fillStyle = '#facc15';
      ctx.font = `800 ${11 * dpr}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`${s.massBottle} kg şişe`, bx, by - 14 * dpr);

      // hız vektörleri & bilgi
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = `800 ${13 * dpr}px monospace`;
      ctx.fillText(`12.5× AĞIR ÇEKİM · Araç: ${Math.round(carV * 3.6)} km/s · Şişe: ${Math.round(Math.abs(bottleV) * 3.6)} km/s`, 18 * dpr, 30 * dpr);
      if (hitWindshield) {
        ctx.fillStyle = '#f87171';
        ctx.font = `900 ${18 * dpr}px Inter, system-ui`;
        ctx.fillText(`ÖN CAMA ÇARPMA KUVVETİ ≈ ${Math.round((s.massBottle * (s.kmh / 3.6) ** 2) / (2 * s.crumple * g))} kg eşdeğer yük!`, 18 * dpr, 58 * dpr);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  return (
    <div className="flex flex-col gap-4 xl:flex-row">
      <div className="h-[min(56vh,520px)] flex-1 overflow-hidden rounded-2xl ring-1 ring-white/15">
        <canvas ref={cv} className="h-full w-full" />
      </div>
      <div className="w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f13]/95 xl:w-[350px]">
        <div className="grid grid-cols-2 gap-2 p-3">
          <Stat label="İvme (G)" value={`${gForce.toFixed(0)} G`} accent="#f87171" />
          <Stat label="Şişe Etkisi" value={`${eqKg.toFixed(0)} kg`} accent={ACC} />
          <Stat label="Durma süresi" value={`${stopMs.toFixed(0)} ms`} />
          <Stat label="Hız" value={`${vms.toFixed(1)} m/s`} />
        </div>
        <Section title="Sorun hız değil, ani durmaktır">
          <Slider label="Araç hızı" value={kmh} min={30} max={180} step={5} onChange={(v) => { setKmh(v); setRun((r) => r + 1); }} fmt={(v) => `${v} km/s`} />
          <Slider label="Ezilme bölgesi (tampon)" value={crumple} min={0.08} max={1.2} step={0.02} onChange={(v) => { setCrumple(v); setRun((r) => r + 1); }} fmt={(v) => `${v.toFixed(2)} m`} />
          <Slider label="Serbest nesne kütlesi" value={massBottle} min={0.5} max={5} step={0.5} onChange={setMassBottle} fmt={(v) => `${v.toFixed(1)} kg`} />
          <Btn onClick={() => { audio.ensure(); setRun((r) => r + 1); }} className="w-full">
            <RotateCcw className="h-3.5 w-3.5" /> Çarpışma Testini Tekrarla
          </Btn>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            <code className="text-zinc-300">a = v² / (2d)</code>. 120 km/s’de tampon 0,55 m ezilirse araç <b>~103 G</b> ile durur; emniyetsiz 1 kg’lık su şişesi çarpma anında <b>103 kg</b> ağırlığındaymış gibi etki eder!
          </p>
        </Section>
      </div>
    </div>
  );
}

/** Ayna Odasında Lazer / Işık Yansıması ve Dağılım Testi */
function LightRoomLab() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [angle, setAngle] = useState(31.4);
  const [bounces, setBounces] = useState(90);
  const [spread, setSpread] = useState(0.6); // derece (dispersiyon)
  const [rays, setRays] = useState(11);
  const [compare, setCompare] = useState(true);

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, W, H);

    const pad = 42 * dpr;
    const rw = W - pad * 2, rh = H - pad * 2;
    // ayna duvarlar + ortada sütun engel
    const obs = { x: pad + rw * 0.56, y: pad + rh * 0.44, r: Math.min(rw, rh) * 0.14 };

    const trace = (deg: number, col: string, alpha: number) => {
      let x = pad + rw * 0.14, y = pad + rh * 0.72;
      let a = (-deg * Math.PI) / 180;
      let dx = Math.cos(a), dy = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let b = 0; b < bounces; b++) {
        let bestT = Infinity, nx = 0, ny = 0;
        if (dx > 1e-6) { const t = (pad + rw - x) / dx; if (t < bestT) { bestT = t; nx = -1; ny = 0; } }
        if (dx < -1e-6) { const t = (pad - x) / dx; if (t < bestT) { bestT = t; nx = 1; ny = 0; } }
        if (dy > 1e-6) { const t = (pad + rh - y) / dy; if (t < bestT) { bestT = t; nx = 0; ny = -1; } }
        if (dy < -1e-6) { const t = (pad - y) / dy; if (t < bestT) { bestT = t; nx = 0; ny = 1; } }
        // dairesel sütun ayna
        const ox = x - obs.x, oy = y - obs.y;
        const B = ox * dx + oy * dy;
        const C = ox * ox + oy * oy - obs.r * obs.r;
        const disc = B * B - C;
        if (disc > 0) {
          const t = -B - Math.sqrt(disc);
          if (t > 1e-3 && t < bestT) {
            bestT = t;
            const hx = x + dx * t, hy = y + dy * t;
            nx = (hx - obs.x) / obs.r;
            ny = (hy - obs.y) / obs.r;
          }
        }
        x += dx * bestT;
        y += dy * bestT;
        ctx.lineTo(x, y);
        const dot = dx * nx + dy * ny;
        dx -= 2 * dot * nx;
        dy -= 2 * dot * ny;
        x += nx * 0.5;
        y += ny * 0.5;
      }
      ctx.strokeStyle = col;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.5 * dpr;
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    ctx.globalCompositeOperation = 'lighter';
    const nR = compare ? rays : 1;
    for (let i = 0; i < nR; i++) {
      const u = nR === 1 ? 0 : i / (nR - 1) - 0.5;
      const hue = 42 + u * 160;
      trace(angle + u * spread, `hsl(${hue},95%,60%)`, Math.max(0.12, 0.55 / Math.sqrt(nR)));
    }
    ctx.globalCompositeOperation = 'source-over';

    // oda sınırları & ayna sütun
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4 * dpr;
    ctx.strokeRect(pad, pad, rw, rh);
    ctx.beginPath();
    ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
    ctx.fillStyle = '#181c24';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3 * dpr;
    ctx.stroke();
    // lazer kaynağı
    ctx.beginPath();
    ctx.arc(pad + rw * 0.14, pad + rh * 0.72, 7 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = ACC;
    ctx.fill();
  }, [angle, bounces, spread, rays, compare]);

  return (
    <div className="flex flex-col gap-4 xl:flex-row">
      <div className="h-[min(56vh,520px)] flex-1 overflow-hidden rounded-2xl ring-1 ring-white/15">
        <canvas ref={cv} className="h-full w-full" />
      </div>
      <div className="w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f13]/95 xl:w-[350px]">
        <Section title="Kaos ve Işık Dağılımı (Sinai Bilardosu)">
          <Slider label="Başlangıç açısı" value={angle} min={1} max={89} step={0.05} onChange={setAngle} fmt={(v) => `${v.toFixed(2)}°`} />
          <Slider label="Yansıma sayısı" value={bounces} min={5} max={220} step={1} onChange={setBounces} />
          <Toggle label="Gerçek ışık dağılımı (çoklu ışın)" value={compare} onChange={setCompare} accent={ACC} />
          {compare && (
            <>
              <Slider label="Açısal sapma (dispersiyon)" value={spread} min={0.01} max={3} step={0.01} onChange={setSpread} fmt={(v) => `±${(v / 2).toFixed(2)}°`} />
              <Slider label="Işın sayısı" value={rays} min={2} max={24} step={1} onChange={setRays} />
            </>
          )}
          <p className="text-[11px] leading-relaxed text-zinc-500">
            Ortadaki dairesel ayna yüzünden <b>0,01°</b>’lik fark bile birkaç sekmede ışınları tamamen farklı yönlere savurur — hiçbir şey rastgele değildir, yalnızca aşırı karmaşıktır.
          </p>
        </Section>
      </div>
    </div>
  );
}

export function SimLoopModule() {
  const [exp, setExp] = useState<'pulley' | 'bounce' | 'crash' | 'light'>('pulley');
  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: ACC }}>
            05 · SimLoop Lab · simlooplab.com
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white md:text-4xl">Kaydırıp geçemeyeceğin gerçek fizik</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            SimLoop gerçek mekaniği kısa ve kesin simülasyonlara dönüştürür. 57 günde 140 reel ile <b className="text-zinc-200">26,7 milyon</b> izlenme. Her reel, insanların cevabını bildiğini sandığı tek bir soruyla açılır.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            ['26,7M', 'İzlenme'],
            ['4,38M', 'Erişim (30g)'],
            ['16,0k', 'Kaydet & Paylaş'],
            ['30,9k', 'Takipçi'],
          ].map(([v, l]) => (
            <div key={l} className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-center">
              <div className="font-mono text-lg font-black tabular-nums text-white">{v}</div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{l}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-4">
        <Chips
          value={exp}
          options={[
            { value: 'pulley', label: 'Palanga: 1 kg vs 10 kg', sub: 'Makara + sürtünme' },
            { value: 'bounce', label: '1001 Sekme', sub: 'Sonlu zamanda sonsuz' },
            { value: 'crash', label: '120 km/s Çarpışma', sub: 'Su şişesi eylemsizlik' },
            { value: 'light', label: 'Ayna Odası Lazer', sub: 'Işık dağılımı & kaos' },
          ]}
          onChange={setExp}
          accent={ACC}
          cols={4}
        />
      </div>

      {exp === 'pulley' && <PulleyLab />}
      {exp === 'bounce' && <BounceLab />}
      {exp === 'crash' && <CrashLab />}
      {exp === 'light' && <LightRoomLab />}

      <h2 className="mb-3 mt-10 text-xl font-black text-white">Bir reel nasıl kurgulanır?</h2>
      <div className="grid gap-3 md:grid-cols-4">
        {[
          ['Sor (Ask)', '1 kg, 10 kg’ı kaldırabilir mi? İzleyicinin cevabını bildiğini sandığı tek bir soru.'],
          ['Test Et (Test)', 'Sadece makara ekle, başka hiçbir şeyi değiştirme.'],
          ['Şüphe (Doubt)', '10 halat tam 10 kg taşır. Dengelenir ama hâlâ yükselmez.'],
          ['Göster (Show)', '12 halat yükü kaldırır. 1 kg, yükün 12 katı kadar düşer.'],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="mb-1 text-sm font-black uppercase" style={{ color: ACC }}>{t}</div>
            <p className="text-sm text-zinc-400">{d}</p>
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-10 text-xl font-black text-white">Dört format · Fizik her zaman gerçek</h2>
      <div className="grid gap-3 md:grid-cols-4">
        {[
          ['Özel Reel', '4 platform · Ürününün mekaniği etrafında kurulu tam deney videosu.'],
          ['Entegrasyon', '5–8 sn · Düzenli seri reel’inin içinde doğal yerleştirme.'],
          ['Seri Sponsoru', '4 bölüm · “1 kg neyi kaldırır?”, Kayak fiziği, AI öğreniyor serileri.'],
          ['Özel Açıklayıcı', '20–60 sn · Sadece görsel değil, fiziksel olarak doğru 3D/şematik animasyon.'],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="mb-1 text-sm font-bold text-white">{t}</div>
            <p className="text-sm text-zinc-400">{d}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-2">
        <Faq q="Sadece simülasyon mu yoksa gerçek ürün de mi gösteriliyor?" a="Her ikisi de. Gerçek ürün kamerada yer alır; simülasyon ise neden öyle çalıştığını açıklar. Üründe olmayan bir etki asla gösterilmez." />
        <Faq q="Hangi ürünler bu formata uygun?" a="Mekanizması veya ölçülebilir bir iddiası olan her şey: aletler, ekipmanlar, spor malzemeleri, 3D/AI/mühendislik yazılımları ve eğitim uygulamaları." />
        <Faq q="11. günde yayında" a="Brief (1. gün) → storyboard (2–3. gün) → simülasyon & render (4–10. gün) → 4 platformda yayın (11. gün) → 24 saat raporu (12. gün) → 7 gün raporu (18. gün)." />
      </div>
    </div>
  );
}
