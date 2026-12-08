import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Sim, LiveOpts, SimConfig } from './sim/engine';
import { MACHINES, MachineId } from './sim/machines';
import { SHAPES, ShapeId } from './sim/geometry';
import { BALL_STYLES, BallStyle, EFFECTS, EffectId, Renderer, THEMES, ThemeId, WORLD_H, WORLD_W } from './sim/render';
import { AudioFx, POP_SOUNDS, PopSound } from './sim/audio';

interface Settings {
  machine: MachineId;
  shape: ShapeId;
  R: number;
  ballR: number;
  start: number;
  speed: number;
  copies: number;
  tolerance: number;
  gravity: number;
  machineSpeed: number;
  burstMode: 'auto' | 'count' | 'time';
  burstFill: number;
  burstCount: number;
  burstTime: number;
  style: BallStyle;
  theme: ThemeId;
  effect: EffectId;
  popSound: PopSound;
  sound: boolean;
  hum: boolean;
  title: string;
  autoRestart: boolean;
  timeScale: number;
}

const DEFAULTS: Settings = {
  machine: 'c-press',
  shape: 'circle',
  R: 265,
  ballR: 12,
  start: 16,
  speed: 340,
  copies: 3,
  tolerance: 0.28,
  gravity: 0,
  machineSpeed: 1,
  burstMode: 'auto',
  burstFill: 0.62,
  burstCount: 300,
  burstTime: 45,
  style: 'glossy',
  theme: 'rainbow',
  effect: 'confetti',
  popSound: 'pop',
  sound: false,
  hum: false,
  title: 'Sığmazsa Patlar!',
  autoRestart: true,
  timeScale: 1,
};

const liveOf = (s: Settings): LiveOpts => ({
  speed: s.speed,
  copies: s.copies,
  tolerance: s.tolerance,
  gravity: s.gravity,
  machineSpeed: s.machineSpeed,
  burstMode: s.burstMode,
  burstFill: s.burstFill,
  burstCount: s.burstCount,
  burstTime: s.burstTime,
});

const cfgOf = (s: Settings): SimConfig => ({
  machine: s.machine,
  shape: s.shape,
  R: s.R,
  ballR: s.ballR,
  start: s.start,
});

/* ------------------------------------------------------------------ */
/* Small UI parts                                                      */
/* ------------------------------------------------------------------ */

function Section({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-zinc-800/80">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.14em] text-amber-400/90 hover:bg-zinc-800/40"
      >
        {title}
        <span className="text-zinc-500">{open ? '–' : '+'}</span>
      </button>
      {open && <div className="space-y-3.5 px-4 pb-4">{children}</div>}
    </section>
  );
}

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  fmt?: (v: number) => string;
  hint?: string;
}) {
  const { label, value, min, max, step, onChange, fmt, hint } = props;
  return (
    <label className="block">
      <div className="mb-1 flex items-baseline justify-between text-xs">
        <span className="text-zinc-300">{label}</span>
        <span className="font-mono text-amber-300">{fmt ? fmt(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-700 accent-amber-400"
      />
      {hint && <div className="mt-1 text-[10px] leading-snug text-zinc-500">{hint}</div>}
    </label>
  );
}

function Pills<T extends string>({ options, value, onChange }: { options: { id: T; name: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-md border px-2.5 py-1 text-xs transition ${
            value === o.id
              ? 'border-amber-400 bg-amber-400/15 text-amber-200'
              : 'border-zinc-700 bg-zinc-800/60 text-zinc-300 hover:border-zinc-500'
          }`}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className="flex w-full items-center justify-between text-xs text-zinc-300">
      <span>{label}</span>
      <span className={`relative h-5 w-9 rounded-full transition ${value ? 'bg-amber-400' : 'bg-zinc-700'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${value ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */

export default function App() {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const sRef = useRef(s);
  sRef.current = s;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }));

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<Sim | null>(null);
  const rendRef = useRef<Renderer | null>(null);
  const audioRef = useRef<AudioFx>(new AudioFx());
  // Herhangi bir dokunuşta sesi aç (hub'dan gelen dokunuşlar dahil)
  useEffect(() => {
    const unlock = () => audioRef.current.ensure();
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const [stats, setStats] = useState({ n: 0, pops: 0, fill: 0, t: 0, state: 'run', pending: 0, cap: 0 });

  /* ---- main loop ---- */
  useEffect(() => {
    const canvas = canvasRef.current!;
    const sim = new Sim(cfgOf(sRef.current), liveOf(sRef.current));
    const rend = new Renderer(canvas);
    simRef.current = sim;
    rendRef.current = rend;

    const fit = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const cw = Math.max(120, Math.min(w, (h * WORLD_W) / WORLD_H));
      const ch = (cw * WORLD_H) / WORLD_W;
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      rend.resize(cw, Math.min(window.devicePixelRatio || 1, 2));
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (wrapRef.current) ro.observe(wrapRef.current);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const cur = sRef.current;
      sim.live = liveOf(cur);
      const audio = audioRef.current;
      if (!pausedRef.current) sim.advance(dt, cur.timeScale);
      const pops = sim.events.length;
      if (pops > 0) {
        audio.pop(cur.popSound, pops);
        if (pops >= 3) audio.thud(pops);
      }
      if (sim.burstFlag) audio.boom();
      rend.render(sim, { title: cur.title, style: cur.style, theme: cur.theme, effect: cur.effect, autoRestart: cur.autoRestart }, pausedRef.current ? 0 : dt);
      if (sim.state === 'done' && cur.autoRestart && sim.doneT > 3) sim.reset();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const iv = window.setInterval(() => {
      setStats({ n: sim.n, pops: sim.pops, fill: sim.fill, t: sim.t, state: sim.state, pending: sim.pending.length, cap: sim.target });
    }, 150);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(iv);
      ro.disconnect();
      audioRef.current.setHum(false);
    };
  }, []);

  /* ---- rebuild when the physical set-up changes ---- */
  const rebuildKey = `${s.machine}|${s.shape}|${s.R}|${s.ballR}|${s.start}`;
  useEffect(() => {
    simRef.current?.reset(cfgOf(sRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rebuildKey]);

  /* ---- sound ---- */
  useEffect(() => {
    const a = audioRef.current;
    a.enabled = s.sound;
    if (s.sound) {
      a.ensure();
      a.setHum(s.hum);
    } else a.setHum(false);
  }, [s.sound, s.hum]);

  const restart = () => simRef.current?.reset(cfgOf(sRef.current));
  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  const toggleRecord = () => {
    if (recRef.current) {
      recRef.current.stop();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      alert('Bu tarayıcı video kaydını desteklemiyor.');
      return;
    }
    const stream = canvas.captureStream(30);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 9_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mime ?? 'video/webm' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `crush-lab-${Date.now()}.${mime?.includes('mp4') ? 'mp4' : 'webm'}`;
      a.click();
      recRef.current = null;
      setRecording(false);
    };
    rec.start(250);
    recRef.current = rec;
    setRecording(true);
  };

  const machineInfo = useMemo(() => MACHINES.find((m) => m.id === s.machine), [s.machine]);
  const fillPct = Math.round(Math.min(1.5, stats.fill / Math.max(0.1, s.burstFill)) * 100);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-200 lg:flex-row">
      {/* ---------------- stage ---------------- */}
      <main className="relative order-1 flex h-[56vh] shrink-0 flex-col bg-[radial-gradient(ellipse_at_center,#1b2028,#07090c)] lg:order-2 lg:h-auto lg:flex-1">
        <div ref={wrapRef} className="flex min-h-0 flex-1 items-center justify-center p-2">
          <canvas ref={canvasRef} className="rounded-xl shadow-2xl shadow-black ring-1 ring-zinc-700/60" />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-zinc-800 bg-zinc-900/90 px-3 py-2 text-xs">
          <button onClick={togglePause} className="rounded-md bg-zinc-800 px-3 py-1.5 font-semibold hover:bg-zinc-700">
            {paused ? '▶ Devam' : '❚❚ Duraklat'}
          </button>
          <button onClick={restart} className="rounded-md bg-zinc-800 px-3 py-1.5 font-semibold hover:bg-zinc-700">
            ↺ Yeniden başlat
          </button>
          <button onClick={() => simRef.current?.startBurst()} className="rounded-md bg-red-600/90 px-3 py-1.5 font-semibold text-white hover:bg-red-500">
            💥 Şimdi patlat
          </button>
          <div className="flex overflow-hidden rounded-md border border-zinc-700">
            {[0.5, 1, 2, 3].map((v) => (
              <button
                key={v}
                onClick={() => set('timeScale', v)}
                className={`px-2.5 py-1.5 font-mono ${s.timeScale === v ? 'bg-amber-400 text-black' : 'bg-zinc-800 hover:bg-zinc-700'}`}
              >
                {v}×
              </button>
            ))}
          </div>
          <button
            onClick={() => set('sound', !s.sound)}
            className={`rounded-md px-3 py-1.5 font-semibold ${s.sound ? 'bg-emerald-600 text-white' : 'bg-zinc-800 hover:bg-zinc-700'}`}
          >
            {s.sound ? '🔊 Ses açık' : '🔇 Ses kapalı'}
          </button>
          <button
            onClick={toggleRecord}
            className={`rounded-md px-3 py-1.5 font-semibold ${recording ? 'animate-pulse bg-red-600 text-white' : 'bg-zinc-800 hover:bg-zinc-700'}`}
          >
            {recording ? '■ Kaydı bitir' : '● Video kaydet'}
          </button>
        </div>
      </main>

      {/* ---------------- control panel ---------------- */}
      <aside className="order-2 min-h-0 flex-1 overflow-y-auto border-zinc-800 bg-zinc-900 lg:order-1 lg:w-[400px] lg:flex-none lg:border-r">
        <header className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-900/95 px-4 py-3 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-orange-600 text-xl shadow-lg shadow-orange-900/40">⚙</div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white">Crush Lab</h1>
              <p className="text-[11px] text-zinc-400">Hidrolik ezme makinesi · fizik simülasyon paneli</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
            {[
              ['Top', stats.n],
              ['Ezme', stats.pops],
              ['Doluluk', `${fillPct}%`],
              ['Süre', `${stats.t.toFixed(0)}s`],
            ].map(([k, v]) => (
              <div key={k as string} className="rounded-md bg-zinc-800/80 px-1 py-1.5">
                <div className="font-mono text-sm font-bold text-amber-300">{v}</div>
                <div className="text-[9px] uppercase tracking-wider text-zinc-500">{k}</div>
              </div>
            ))}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-red-500 transition-all"
              style={{ width: `${Math.min(100, fillPct)}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
            <span>{stats.state === 'run' ? 'Çalışıyor' : stats.state === 'burst' ? 'PATLIYOR!' : 'Patladı'}</span>
            <span>{stats.pending > 0 ? `${stats.pending} top yer bekliyor` : stats.cap ? `hedef: ${stats.cap} top` : ''}</span>
          </div>
        </header>

        <Section title="Makine">
          <div className="grid grid-cols-2 gap-1.5">
            {MACHINES.map((m, i) => (
              <button
                key={m.id}
                onClick={() => set('machine', m.id)}
                className={`rounded-lg border px-2.5 py-2 text-left transition ${
                  s.machine === m.id ? 'border-amber-400 bg-amber-400/10' : 'border-zinc-700 bg-zinc-800/50 hover:border-zinc-500'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-zinc-700 text-[9px] text-zinc-300">{i + 1}</span>
                  {m.name}
                </div>
              </button>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-zinc-400">{machineInfo?.desc}</p>
          <Slider label="Makine hızı" value={s.machineSpeed} min={0.3} max={2.5} step={0.05} onChange={(v) => set('machineSpeed', v)} fmt={(v) => `${v.toFixed(2)}×`} />
        </Section>

        <Section title="Arena">
          <Pills options={SHAPES} value={s.shape} onChange={(v) => set('shape', v)} />
          <Slider label="Arena boyutu" value={s.R} min={190} max={300} step={5} onChange={(v) => set('R', v)} fmt={(v) => `${v}px`} />
        </Section>

        <Section title="Toplar">
          <Slider label="Başlangıç top sayısı" value={s.start} min={1} max={80} step={1} onChange={(v) => set('start', v)} />
          <Slider label="Top yarıçapı" value={s.ballR} min={6} max={26} step={1} onChange={(v) => set('ballR', v)} fmt={(v) => `${v}px`} />
          <Slider label="Top hızı" value={s.speed} min={80} max={700} step={10} onChange={(v) => set('speed', v)} fmt={(v) => `${v} px/s`} />
          <Slider
            label="Ezilince çıkan kopya"
            value={s.copies}
            min={1}
            max={8}
            step={1}
            onChange={(v) => set('copies', v)}
            hint="Ezilen top yok olur, yerine bu kadar yeni top boş yerde doğar."
          />
          <div>
            <div className="mb-1.5 text-xs text-zinc-300">Top stili</div>
            <Pills options={BALL_STYLES} value={s.style} onChange={(v) => set('style', v)} />
          </div>
          <div>
            <div className="mb-1.5 text-xs text-zinc-300">Renk teması</div>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  title={t.name}
                  onClick={() => set('theme', t.id)}
                  className={`flex h-7 overflow-hidden rounded-md border-2 ${s.theme === t.id ? 'border-amber-400' : 'border-zinc-700'}`}
                >
                  {t.colors.slice(0, 5).map((c) => (
                    <span key={c} className="h-full w-3" style={{ background: c }} />
                  ))}
                </button>
              ))}
            </div>
          </div>
        </Section>

        <Section title="Ezme kuralları">
          <Slider
            label="Sıkışma toleransı"
            value={s.tolerance}
            min={0.1}
            max={0.6}
            step={0.01}
            onChange={(v) => set('tolerance', v)}
            fmt={(v) => `%${Math.round(v * 100)}`}
            hint="Top çapının yüzde kaçı kadar ezilirse patlasın. Düşük = hassas."
          />
          <Slider label="Yerçekimi" value={s.gravity} min={0} max={1400} step={20} onChange={(v) => set('gravity', v)} fmt={(v) => (v === 0 ? 'yok' : `${v}`)} />
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-[11px] leading-relaxed text-zinc-300">
            <div className="mb-1 font-bold text-amber-300">Top kuralları</div>
            <ul className="list-disc space-y-0.5 pl-4 text-zinc-400">
              <li>Top yalnızca iki sert yüzey arasında (duvar–parça veya parça–parça) gerçekten sıkışırsa ezilir.</li>
              <li>Serbest uçuş, top–top çarpışması ve duvara çarpma asla patlatmaz.</li>
              <li>Sıkışma birkaç adım sürmelidir; tek karelik titreşim topu patlatmaz.</li>
              <li>Yeni toplar yalnızca boş noktada doğar. Yer yoksa sırada bekler.</li>
              <li>Arena toplara yetmeyince platform patlar.</li>
            </ul>
          </div>
        </Section>

        <Section title="Patlama">
          <Pills
            options={[
              { id: 'auto' as const, name: 'Sığmayınca' },
              { id: 'count' as const, name: 'Top sayısı' },
              { id: 'time' as const, name: 'Süre' },
            ]}
            value={s.burstMode}
            onChange={(v) => set('burstMode', v)}
          />
          {s.burstMode === 'auto' && (
            <Slider
              label="Doluluk sınırı"
              value={s.burstFill}
              min={0.3}
              max={0.82}
              step={0.01}
              onChange={(v) => set('burstFill', v)}
              fmt={(v) => `%${Math.round(v * 100)}`}
              hint="Toplar arenanın bu kadarını doldurunca platform sığmaz ve patlar."
            />
          )}
          {s.burstMode === 'count' && <Slider label="Patlama top sayısı" value={s.burstCount} min={20} max={1500} step={10} onChange={(v) => set('burstCount', v)} />}
          {s.burstMode === 'time' && <Slider label="Patlama süresi" value={s.burstTime} min={5} max={180} step={1} onChange={(v) => set('burstTime', v)} fmt={(v) => `${v}s`} />}
          <Toggle label="Patlayınca otomatik yeniden başlat" value={s.autoRestart} onChange={(v) => set('autoRestart', v)} />
        </Section>

        <Section title="Efekt ve ses" defaultOpen={false}>
          <div>
            <div className="mb-1.5 text-xs text-zinc-300">Ezme efekti</div>
            <Pills options={EFFECTS} value={s.effect} onChange={(v) => set('effect', v)} />
          </div>
          <div>
            <div className="mb-1.5 text-xs text-zinc-300">Patlama sesi</div>
            <Pills options={POP_SOUNDS} value={s.popSound} onChange={(v) => set('popSound', v)} />
          </div>
          <Toggle label="Sesleri aç" value={s.sound} onChange={(v) => set('sound', v)} />
          <Toggle label="Makine uğultusu" value={s.hum} onChange={(v) => set('hum', v)} />
        </Section>

        <Section title="Başlık" defaultOpen={false}>
          <input
            value={s.title}
            maxLength={40}
            onChange={(e) => set('title', e.target.value)}
            className="w-full rounded-md border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
          />
          <button
            onClick={() => {
              setS({ ...DEFAULTS, sound: s.sound });
            }}
            className="w-full rounded-md border border-zinc-700 py-2 text-xs text-zinc-400 hover:bg-zinc-800"
          >
            Ayarları sıfırla
          </button>
        </Section>
        <div className="h-6" />
      </aside>
    </div>
  );
}
