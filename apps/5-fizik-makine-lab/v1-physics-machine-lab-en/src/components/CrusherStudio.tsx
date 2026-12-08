import { useCallback, useEffect, useRef, useState } from 'react';
import { ARENA_SHAPES, type ArenaShape } from '../engine/arena';
import { audio, POP_SOUNDS, type PopSound } from '../engine/audio';
import { CrusherSim, defaultConfig, type BurstMode, type CrusherConfig, type CrusherStats } from '../engine/crusher';
import { MACHINES, type MachineId } from '../engine/machines';
import { randomSeed, RNG } from '../engine/rng';
import { BACKDROPS, BALL_STYLES, clearSpriteCache, EFFECTS, PALETTES, RAM_STYLES, type Backdrop, type BallStyle, type Effect, type RamStyle } from '../engine/styles';
import { Btn, Chips, Section, Slider, Stat, Toggle } from './ui';

export interface Brand {
  key: string;
  accent: string;
  machines: MachineId[];
  defaults: Partial<CrusherConfig>;
  arenas?: readonly ArenaShape[];
  ballStyles?: readonly BallStyle[];
  ramStyles?: readonly RamStyle[];
  palettes?: string[];
  backdrops?: readonly Backdrop[];
  effects?: readonly Effect[];
  sounds?: readonly PopSound[];
  allowImages?: boolean;
  seedTools?: boolean;
}

const RESET_KEYS: (keyof CrusherConfig)[] = ['machine', 'arena', 'ballR', 'seed', 'startBalls', 'splitInto', 'burstMode', 'burstCount'];

function pickMime() {
  const c = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  for (const m of c) if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}

export default function CrusherStudio({ brand }: { brand: Brand }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<CrusherSim | null>(null);
  const [cfg, setCfg] = useState<CrusherConfig>(() => defaultConfig({ machine: brand.machines[0], seed: randomSeed(), ...brand.defaults }));
  const cfgRef = useRef(cfg);
  const [playing, setPlaying] = useState(true);
  const playingRef = useRef(true);
  const [stats, setStats] = useState<CrusherStats | null>(null);
  const [seedLocked, setSeedLocked] = useState(false);
  const lockRef = useRef(false);
  const [autoLoop, setAutoLoop] = useState(true);
  const loopRef = useRef(true);
  const [tab, setTab] = useState<'machine' | 'balls' | 'look' | 'text' | 'rules'>('machine');
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const [recMsg, setRecMsg] = useState('');
  const [soundOn, setSoundOn] = useState(true);
  const scaleRef = useRef(0.5);
  const recordingRef = useRef(false);

  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { lockRef.current = seedLocked; }, [seedLocked]);
  useEffect(() => { loopRef.current = autoLoop; }, [autoLoop]);

  // create sim once
  useEffect(() => {
    const sim = new CrusherSim(cfgRef.current);
    simRef.current = sim;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let statT = 0;
    let doneAt = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const g = canvas.getContext('2d');
      if (!g) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playingRef.current) {
        acc += dt;
        let steps = 0;
        while (acc >= 1 / 60 && steps < 2) {
          sim.step();
          acc -= 1 / 60;
          steps++;
        }
        if (acc > 0.1) acc = 0;
      }
      sim.render(g, scaleRef.current);
      statT += dt;
      if (statT > 0.1) {
        statT = 0;
        setStats(sim.stats());
      }
      if (sim.state === 'done') {
        if (!doneAt) doneAt = now;
        if (recordingRef.current && recRef.current && now - doneAt > 600) {
          recRef.current.stop();
        } else if (!recordingRef.current && loopRef.current && now - doneAt > 1500) {
          doneAt = 0;
          const seed = lockRef.current ? cfgRef.current.seed : randomSeed();
          const next = { ...cfgRef.current, seed };
          cfgRef.current = next;
          setCfg(next);
          sim.reset(next);
        }
      } else doneAt = 0;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // canvas sizing
  useEffect(() => {
    const fit = () => {
      const wrap = wrapRef.current, canvas = canvasRef.current;
      if (!wrap || !canvas) return;
      const H = Math.max(360, Math.min(wrap.clientHeight, (wrap.clientWidth * 16) / 9));
      const Wc = (H * 9) / 16;
      canvas.style.height = `${H}px`;
      canvas.style.width = `${Wc}px`;
      if (recordingRef.current) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.round(Wc * dpr);
      canvas.width = px;
      canvas.height = Math.round((px * 16) / 9);
      scaleRef.current = px / 1080;
      clearSpriteCache();
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const update = useCallback((patch: Partial<CrusherConfig>) => {
    audio.ensure();
    const prev = cfgRef.current;
    const next = { ...prev, ...patch };
    cfgRef.current = next;
    setCfg(next);
    const sim = simRef.current;
    if (!sim) return;
    const needReset = RESET_KEYS.some((k) => prev[k] !== next[k]);
    if (needReset) sim.reset(next);
    else sim.cfg = next;
    if (patch.ballImage !== undefined || patch.palette || patch.ballStyle) clearSpriteCache();
  }, []);

  const restart = (newSeed = !lockRef.current) => {
    audio.ensure();
    const seed = newSeed ? randomSeed() : cfgRef.current.seed;
    const next = { ...cfgRef.current, seed };
    cfgRef.current = next;
    setCfg(next);
    simRef.current?.reset(next);
    setPlaying(true);
  };

  const dice = () => {
    const r = new RNG(randomSeed());
    const pal = brand.palettes ?? Object.keys(PALETTES);
    update({
      machine: r.pick(brand.machines),
      arena: r.pick(brand.arenas ?? ARENA_SHAPES),
      ballStyle: r.pick(brand.ballStyles ?? BALL_STYLES),
      ramStyle: r.pick(brand.ramStyles ?? RAM_STYLES),
      palette: r.pick(pal),
      backdrop: r.pick(brand.backdrops ?? BACKDROPS),
      effect: r.pick(brand.effects ?? EFFECTS),
      sound: r.pick(brand.sounds ?? POP_SOUNDS),
      ramColor: r.pick(['#ff4d8d', '#4cc9f0', '#80ed99', '#ffb703', '#c77dff', '#ff7b39']),
      seed: randomSeed(),
    });
  };

  const loadImage = (file: File, kind: 'ball' | 'bg') => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (kind === 'ball') update({ ballImage: img, ballStyle: 'Image' });
        else update({ bgImage: img, backdrop: 'Image' });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const toggleSound = () => {
    audio.ensure();
    audio.enabled = !soundOn;
    setSoundOn(!soundOn);
  };

  const record = () => {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    const mime = pickMime();
    if (!mime || !canvas.captureStream) {
      setRecMsg('This browser cannot record video. Try Chrome or Edge.');
      return;
    }
    audio.ensure();
    // full 1080 x 1920 output
    recordingRef.current = true;
    canvas.width = 1080;
    canvas.height = 1920;
    scaleRef.current = 1;
    clearSpriteCache();
    const stream = canvas.captureStream(60);
    audio.recDest?.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mime.split(';')[0] });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${brand.key}-${cfgRef.current.machine}-seed${cfgRef.current.seed}.${mime.includes('mp4') ? 'mp4' : 'webm'}`;
      a.click();
      recordingRef.current = false;
      recRef.current = null;
      setRecording(false);
      setRecMsg('Video saved ✓ (1080 × 1920)');
      window.dispatchEvent(new Event('resize'));
      const wrap = wrapRef.current;
      if (wrap && canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const px = Math.round(canvas.clientWidth * dpr);
        canvas.width = px;
        canvas.height = Math.round((px * 16) / 9);
        scaleRef.current = px / 1080;
        clearSpriteCache();
      }
    };
    recRef.current = rec;
    restart(!lockRef.current);
    rec.start(250);
    setRecording(true);
    setRecMsg('Recording… the video downloads when the platform bursts.');
  };

  const stopRec = () => recRef.current?.stop();

  const A = brand.accent;
  const s = stats;
  const fillPct = s ? Math.min(100, (s.fill / 0.86) * 100) : 0;

  return (
    <div className="flex flex-col gap-4 xl:flex-row">
      {/* stage */}
      <div className="flex flex-col items-center gap-3 xl:flex-1">
        <div className="flex w-full flex-wrap items-center justify-center gap-2">
          <Btn onClick={() => { audio.ensure(); setPlaying(!playing); }}>{playing ? '❚❚ Pause' : '▶ Play'}</Btn>
          <Btn onClick={() => restart()}>↻ Restart</Btn>
          <Btn onClick={dice} title="Random machine with a random look">🎲 Dice</Btn>
          <Btn onClick={toggleSound}>{soundOn ? '🔊' : '🔇'}</Btn>
          {recording ? (
            <Btn onClick={stopRec} primary accent="#ef4444">■ Stop & save</Btn>
          ) : (
            <Btn onClick={record} primary accent={A}>● Render video</Btn>
          )}
        </div>
        {brand.seedTools !== false && (
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>Seed</span>
            <input
              value={cfg.seed}
              onChange={(e) => {
                const v = parseInt(e.target.value.replace(/\D/g, '') || '0', 10);
                update({ seed: v });
              }}
              className="w-20 rounded border border-white/10 bg-zinc-900 px-2 py-1 font-mono text-zinc-100"
            />
            <button onClick={() => setSeedLocked(!seedLocked)} className={`rounded px-2 py-1 ${seedLocked ? 'text-black' : 'bg-white/5'}`} style={seedLocked ? { background: A } : undefined} title="Lock seed: Restart replays this exact run">
              {seedLocked ? '🔒 locked' : '🔓 lock'}
            </button>
            <label className="ml-2 flex items-center gap-1">
              <input type="checkbox" checked={autoLoop} onChange={(e) => setAutoLoop(e.target.checked)} /> auto-loop
            </label>
          </div>
        )}
        <div ref={wrapRef} className="flex h-[min(78vh,880px)] w-full items-start justify-center">
          <canvas
            ref={canvasRef}
            onClick={() => audio.ensure()}
            className="rounded-2xl shadow-2xl ring-1 ring-white/10"
            style={{ background: '#000' }}
          />
        </div>
        {recMsg && <div className="text-xs text-zinc-400">{recMsg}</div>}
      </div>

      {/* controls */}
      <div className="w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/80 xl:w-[360px]">
        <div className="grid grid-cols-4 gap-2 p-3">
          <Stat label="Balls" value={(s?.burstBalls ?? s?.balls ?? 0).toLocaleString('en-US')} accent={A} />
          <Stat label="Crushed" value={(s?.crushes ?? 0).toLocaleString('en-US')} />
          <Stat label="Time" value={`${(s?.burstAt ?? s?.time ?? 0).toFixed(1)}s`} />
          <Stat label="Target" value={(s?.target ?? 0).toLocaleString('en-US')} />
        </div>
        <div className="px-3 pb-2">
          <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider text-zinc-500">
            <span>Platform load</span>
            <span>{s?.state === 'run' ? `${fillPct.toFixed(0)}%` : 'BURST'}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full transition-all" style={{ width: `${s?.state === 'run' ? fillPct : 100}%`, background: fillPct > 85 || s?.state !== 'run' ? '#ef4444' : fillPct > 60 ? '#facc15' : A }} />
          </div>
        </div>
        <div className="flex border-y border-white/5 text-[11px] font-bold uppercase tracking-wider">
          {(['machine', 'balls', 'look', 'text', 'rules'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2.5 ${tab === t ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`} style={tab === t ? { boxShadow: `inset 0 -2px 0 ${A}` } : undefined}>
              {t}
            </button>
          ))}
        </div>
        <div className="max-h-[62vh] overflow-y-auto">
          {tab === 'machine' && (
            <>
              <Section title={`Machine (${brand.machines.length})`}>
                <Chips value={cfg.machine} options={brand.machines.map((m) => ({ value: m, label: MACHINES[m] }))} onChange={(v) => update({ machine: v })} accent={A} cols={2} />
              </Section>
              <Section title={`Arena shape (${(brand.arenas ?? ARENA_SHAPES).length})`}>
                <Chips value={cfg.arena} options={brand.arenas ?? ARENA_SHAPES} onChange={(v) => update({ arena: v })} accent={A} cols={3} />
              </Section>
              <Section title="Motion">
                <Slider label="Machine speed" value={cfg.speed} min={0.3} max={2.5} step={0.05} onChange={(v) => update({ speed: v })} fmt={(v) => `${v.toFixed(2)}×`} />
                <Slider label="Gravity" value={cfg.gravity} min={0} max={4000} step={50} onChange={(v) => update({ gravity: v })} fmt={(v) => `${(v / 180).toFixed(1)} m/s²`} />
                <Slider label="Wall bounce" value={cfg.bounce} min={0} max={1} step={0.01} onChange={(v) => update({ bounce: v })} fmt={(v) => v.toFixed(2)} />
              </Section>
            </>
          )}
          {tab === 'balls' && (
            <>
              <Section title={`Ball style (${(brand.ballStyles ?? BALL_STYLES).length})`}>
                <Chips value={cfg.ballStyle} options={[...(brand.ballStyles ?? BALL_STYLES), ...(cfg.ballImage ? (['Image'] as const) : [])] as BallStyle[]} onChange={(v) => update({ ballStyle: v })} accent={A} cols={3} />
              </Section>
              <Section title="Colour theme">
                <Chips value={cfg.palette} options={brand.palettes ?? Object.keys(PALETTES)} onChange={(v) => update({ palette: v })} accent={A} cols={3} />
                <div className="flex gap-1">
                  {(PALETTES[cfg.palette] ?? []).map((c) => (
                    <span key={c} className="h-4 flex-1 rounded" style={{ background: c }} />
                  ))}
                </div>
              </Section>
              <Section title="Ball physics">
                <Slider label="Ball size" value={cfg.ballR} min={5} max={16} step={0.5} onChange={(v) => update({ ballR: v })} fmt={(v) => `${v}px`} />
                <Slider label="Start balls" value={cfg.startBalls} min={1} max={20} onChange={(v) => update({ startBalls: v })} />
                <Slider label="Split into" value={cfg.splitInto} min={2} max={4} onChange={(v) => update({ splitInto: v })} fmt={(v) => `${v} copies`} />
                <Slider label="Crush sensitivity" value={cfg.sensitivity} min={0} max={1} step={0.05} onChange={(v) => update({ sensitivity: v })} fmt={(v) => (v < 0.34 ? 'hard' : v < 0.67 ? 'normal' : 'soft')} />
              </Section>
              {brand.allowImages && (
                <Section title="Your picture on every ball">
                  <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && loadImage(e.target.files[0], 'ball')} className="w-full text-xs text-zinc-400 file:mr-2 file:rounded file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-zinc-100" />
                </Section>
              )}
            </>
          )}
          {tab === 'look' && (
            <>
              <Section title={`Ram style (${(brand.ramStyles ?? RAM_STYLES).length})`}>
                <Chips value={cfg.ramStyle} options={brand.ramStyles ?? RAM_STYLES} onChange={(v) => update({ ramStyle: v })} accent={A} cols={3} />
                <div className="flex items-center gap-3 text-xs text-zinc-300">
                  <label className="flex items-center gap-2">Accent <input type="color" value={cfg.ramColor} onChange={(e) => update({ ramColor: e.target.value })} /></label>
                  <label className="flex items-center gap-2">Wall <input type="color" value={cfg.wallColor} onChange={(e) => update({ wallColor: e.target.value })} /></label>
                </div>
              </Section>
              <Section title="Backdrop">
                <Chips value={cfg.backdrop} options={[...(brand.backdrops ?? BACKDROPS), ...(cfg.bgImage ? (['Image'] as const) : [])] as Backdrop[]} onChange={(v) => update({ backdrop: v })} accent={A} cols={3} />
                {brand.allowImages && (
                  <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && loadImage(e.target.files[0], 'bg')} className="w-full text-xs text-zinc-400 file:mr-2 file:rounded file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-zinc-100" />
                )}
              </Section>
              <Section title={`Crush effect (${(brand.effects ?? EFFECTS).length})`}>
                <Chips value={cfg.effect} options={brand.effects ?? EFFECTS} onChange={(v) => update({ effect: v })} accent={A} cols={3} />
              </Section>
              {cfg.machine === 'takeover' && (
                <Section title="Team colours">
                  <div className="flex gap-3 text-xs text-zinc-300">
                    <input type="color" value={cfg.teamColors[0]} onChange={(e) => update({ teamColors: [e.target.value, cfg.teamColors[1]] })} />
                    <input type="color" value={cfg.teamColors[1]} onChange={(e) => update({ teamColors: [cfg.teamColors[0], e.target.value] })} />
                  </div>
                </Section>
              )}
            </>
          )}
          {tab === 'text' && (
            <>
              <Section title="Title (hook)">
                <input value={cfg.title} onChange={(e) => update({ title: e.target.value })} className="w-full rounded-md border border-white/10 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100" />
                <p className="text-[11px] text-zinc-500">{'{target}'} becomes the number the platform almost reaches.</p>
                <Toggle label="Live counter" value={cfg.showCounter} onChange={(v) => update({ showCounter: v })} accent={A} />
              </Section>
              <Section title="Watermark / channel">
                <input value={cfg.watermark} onChange={(e) => update({ watermark: e.target.value })} className="w-full rounded-md border border-white/10 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100" />
              </Section>
              <Section title={`Pop sound (${(brand.sounds ?? POP_SOUNDS).length})`}>
                <Chips value={cfg.sound} options={brand.sounds ?? POP_SOUNDS} onChange={(v) => { update({ sound: v }); audio.ensure(); audio.pop(v); }} accent={A} cols={3} />
                <Toggle label="Machine sounds (hydraulics, clanks)" value={cfg.machineSound} onChange={(v) => update({ machineSound: v })} accent={A} />
              </Section>
            </>
          )}
          {tab === 'rules' && (
            <Section title="When does the platform burst?">
              <Chips
                value={cfg.burstMode}
                options={[
                  { value: 'fit' as BurstMode, label: 'When full' },
                  { value: 'count' as BurstMode, label: 'At ball count' },
                  { value: 'time' as BurstMode, label: 'At time' },
                ]}
                onChange={(v) => update({ burstMode: v })}
                accent={A}
              />
              {cfg.burstMode === 'count' && <Slider label="Burst at balls" value={cfg.burstCount} min={16} max={4000} step={1} onChange={(v) => update({ burstCount: v })} />}
              {cfg.burstMode === 'time' && <Slider label="Burst at time" value={cfg.burstTime} min={5} max={120} step={1} onChange={(v) => update({ burstTime: v })} fmt={(v) => `${v}s`} />}
              <div className="space-y-1.5 rounded-lg bg-white/[0.03] p-3 text-[11px] leading-relaxed text-zinc-400">
                <p><b className="text-zinc-200">1.</b> A ball pops only when a moving machine part traps it against the wall, another part or a packed crowd — and it cannot escape for several sub-steps.</p>
                <p><b className="text-zinc-200">2.</b> Every crushed ball splits into {cfg.splitInto} copies, placed only in free space (never overlapping).</p>
                <p><b className="text-zinc-200">3.</b> When there is no room left for a new copy, the platform gives way and bursts. Balls can never leak out before that.</p>
              </div>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
