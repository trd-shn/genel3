import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Music, Trash2 } from 'lucide-react';
import { IndustrialAudioEngine } from '../engine/audioEngine';
import { MarbleSim, PENTATONIC, type MarbleConfig, type MarblePattern, type PixelPreset } from '../engine/marbleEngine';
import type { ModuleProps } from './MachineModule';
import { useStage } from './useStage';

const PATTERNS: { id: MarblePattern; name: string; desc: string }[] = [
  { id: 'disc', name: 'Disc', desc: 'Düz disk — aynı hız, farklı zamanlama' },
  { id: 'cone', name: 'Tide Cone', desc: 'Koni — faz kaymasıyla şekil' },
  { id: 'dome', name: 'Dome', desc: 'Kubbe' },
  { id: 'galaxy', name: 'Galaxy', desc: 'Spiral galaksi' },
  { id: 'bloom', name: 'Ember Bloom', desc: '5 yapraklı çiçek (1.4M view reel)' },
];

const PIXEL_PRESETS: { id: PixelPreset; name: string }[] = [
  { id: 'heart', name: '❤️ Kalp' },
  { id: 'rocket', name: '🚀 Roket' },
  { id: 'text', name: '🔤 Baş Harf (AK)' },
  { id: 'image', name: '🖼️ Kendi Resmim' },
];

const DEFAULT_MARBLE: MarbleConfig = {
  mode: 'pattern',
  pattern: 'bloom',
  marbleCount: 900,
  tempoBpm: 96,
  gravity: 980,
  palette: 'ember',
  bounce: 0.42,
  splitOnBounce: true,
  pixelPreset: 'heart',
  pixelImageUrl: null,
};

export const MarbleModule: React.FC<ModuleProps> = (props) => {
  const [config, setConfig] = useState<MarbleConfig>(DEFAULT_MARBLE);
  const [readouts, setReadouts] = useState<{ label: string; value: string }[]>([]);
  const [mutedLocal, setMutedLocal] = useState(false);

  const audioRef = useRef<IndustrialAudioEngine | null>(null);
  if (!audioRef.current) audioRef.current = new IndustrialAudioEngine();

  const simRef = useRef<MarbleSim | null>(null);
  if (!simRef.current) {
    const audio = audioRef.current;
    simRef.current = new MarbleSim(DEFAULT_MARBLE, {
      onLanding: (ring) => {
        audio.ensureUnlocked();
        audio.playTone(PENTATONIC[ring % PENTATONIC.length], 0.16, 'triangle', 0.16);
      },
    });
  }
  const sim = simRef.current;

  useEffect(() => {
    props.registerAudio(audioRef.current);
    audioRef.current?.updateSettings({ muted: false, volume: 0.6, popSound: 'marimba', machineSounds: true });
    return () => props.registerAudio(null);
  }, [mutedLocal]);

  useEffect(() => {
    sim.updateConfig(config);
  }, [config, sim]);

  useEffect(() => {
    const onControl = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      if (action === 'reset') sim.reset();
      else if (action === 'step') sim.stepFrame();
      else if (action === 'mute') {
        setMutedLocal((m) => {
          audioRef.current?.updateSettings({ muted: !m, volume: 0.6, popSound: 'marimba', machineSounds: true });
          return !m;
        });
      }
    };
    window.addEventListener('nx-control', onControl);
    return () => window.removeEventListener('nx-control', onControl);
  }, [sim]);

  const stage = useStage({
    sim: {
      stepFrame: () => sim.stepFrame(),
      reset: () => sim.reset(),
      render: (ctx, w, h) => renderMarble(ctx, w, h, sim),
      getTelemetry: () => ({ t: sim.t }),
    },
    paused: props.paused,
    aspectMode: props.aspectMode,
    recording: props.recording,
    onRecordTick: props.onRecordTick,
    onRecordDone: (blob) => props.onRecordDone(blob, 'marble'),
    registerCanvas: props.registerCanvas,
    getAudioStream: () => audioRef.current?.getRecordingStream() ?? null,
    onTelemetry: () => setReadouts(sim.getReadouts()),
  });

  const patch = (p: Partial<MarbleConfig>) => setConfig((c) => ({ ...c, ...p }));

  const imgRef = useRef<HTMLInputElement>(null);
  const handleImg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => patch({ pixelImageUrl: r.result as string, pixelPreset: 'image', mode: 'pixel' });
    r.readAsDataURL(f);
    e.target.value = '';
  };

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[300px] lg:w-[320px] shrink-0 bg-[#0c0f16] border-r border-[#1f2634] flex flex-col h-full overflow-hidden z-20">
        <div className="h-1 w-full shrink-0" style={{ background: 'repeating-linear-gradient(-45deg,#34d399 0 6px,#0c1410 6px 12px)' }} />
        <div className="flex-1 overflow-y-auto industrial-scroll px-3 pb-5 pt-2">
          <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-emerald-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
            Mod: Desen Fıskiyesi vs Piksel Mermer
          </div>
          <div className="grid grid-cols-2 gap-1.5 mb-3">
            {(
              [
                ['pattern', '🌊 Desen (Loop)'],
                ['pixel', '🧩 Piksel Mermer'],
              ] as [MarbleConfig['mode'], string][]
            ).map(([m, lbl]) => (
              <button
                key={m}
                onClick={() => patch({ mode: m })}
                className={`py-2 rounded border text-[11px] font-semibold transition cursor-pointer ${
                  config.mode === m
                    ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                    : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {config.mode === 'pattern' ? (
            <>
              <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-amber-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
                Desen (sadece zamanlama şekli çizer)
              </div>
              <div className="grid grid-cols-1 gap-1 mb-3">
                {PATTERNS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => patch({ pattern: p.id })}
                    title={p.desc}
                    className={`px-2 py-1.5 rounded border text-left text-[11px] transition cursor-pointer ${
                      config.pattern === p.id
                        ? 'bg-amber-500/15 border-amber-400 text-amber-100'
                        : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                    }`}
                  >
                    <span className="font-semibold">{p.name}</span>
                    <span className="block text-[9px] text-slate-500">{p.desc}</span>
                  </button>
                ))}
              </div>
              <MSlider label="Mermer sayısı" value={config.marbleCount} min={100} max={1600} step={50} display={`${config.marbleCount}`} onChange={(marbleCount) => patch({ marbleCount })} />
              <MSlider label="Tempo" value={config.tempoBpm} min={60} max={140} step={2} display={`${config.tempoBpm} BPM`} onChange={(tempoBpm) => patch({ tempoBpm })} />
              <MSlider label="Yerçekimi (9.81 ölçekli)" value={config.gravity} min={400} max={1800} step={40} display={`${config.gravity}`} onChange={(gravity) => patch({ gravity })} />
              <MSlider label="Sekme" value={config.bounce} min={0.1} max={0.85} step={0.03} display={`${config.bounce.toFixed(2)}`} onChange={(bounce) => patch({ bounce })} />
            </>
          ) : (
            <>
              <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-amber-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
                Pixel Me — resmin 1.024 mermer
              </div>
              <div className="grid grid-cols-2 gap-1 mb-2">
                {PIXEL_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => patch({ pixelPreset: p.id })}
                    className={`py-1.5 rounded border text-[10.5px] transition cursor-pointer ${
                      config.pixelPreset === p.id && config.mode === 'pixel'
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                        : 'bg-[#121620] border-[#202736] text-slate-300'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={handleImg} />
              <div className="flex gap-1.5 mb-3">
                <button
                  onClick={() => imgRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#161c28] border border-dashed border-[#3b4760] text-[10.5px] text-slate-200 cursor-pointer hover:bg-[#1e2636]"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
                  {config.pixelImageUrl ? 'Resmi değiştir' : 'Kendi resmini yükle'}
                </button>
                {config.pixelImageUrl && (
                  <button onClick={() => patch({ pixelImageUrl: null, pixelPreset: 'heart' })} className="p-1.5 rounded bg-red-500/15 border border-red-500/40 text-red-400 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <MSlider label="Mermer üst sınırı" value={config.marbleCount} min={256} max={1024} step={64} display={`${config.marbleCount}`} onChange={(marbleCount) => patch({ marbleCount })} />
              <MSlider label="Yerçekimi" value={config.gravity} min={400} max={1800} step={40} display={`${config.gravity}`} onChange={(gravity) => patch({ gravity })} />
              <button
                onClick={() => patch({ splitOnBounce: !config.splitOnBounce })}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded border mb-3 text-[11px] transition cursor-pointer ${
                  config.splitOnBounce ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200' : 'bg-[#121620] border-[#202736] text-slate-300'
                }`}
              >
                <span>🔀 Her sekmede 2’ye böl (×2, max 1024)</span>
                <span className={`w-7 h-4 rounded-full p-0.5 ${config.splitOnBounce ? 'bg-emerald-500' : 'bg-[#262f40]'}`}>
                  <span className={`block w-3 h-3 rounded-full bg-white transition-transform ${config.splitOnBounce ? 'translate-x-3' : ''}`} />
                </span>
              </button>
            </>
          )}

          {/* Palet */}
          <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-cyan-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
            Palet
          </div>
          <div className="grid grid-cols-4 gap-1 mb-3">
            {(
              [
                ['ember', 'Ember'],
                ['ocean', 'Ocean'],
                ['rainbow', 'Rainbow'],
                ['mono', 'Mono'],
              ] as [MarbleConfig['palette'], string][]
            ).map(([pal, lbl]) => (
              <button
                key={pal}
                onClick={() => patch({ palette: pal })}
                className={`py-1.5 rounded border text-[10px] font-semibold transition cursor-pointer ${
                  config.palette === pal ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200' : 'bg-[#121620] border-[#202736] text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Canlı okumalar */}
          <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-slate-400 border-b border-[#1f2634] pb-1.5 mb-2">
            <Music className="inline w-3 h-3 mr-1 text-emerald-400" /> Canlı Veri (her iniş = nota)
          </div>
          <div className="bg-[#090b10] border border-[#1f2634] rounded p-2 space-y-1">
            {readouts.map((r, i) => (
              <div key={i} className="flex justify-between text-[10.5px] font-mono-tech">
                <span className="text-slate-500">{r.label}</span>
                <span className="text-emerald-300 font-semibold">{r.value}</span>
              </div>
            ))}
          </div>
          <p className="text-[9.5px] text-slate-500 mt-2 leading-relaxed">
            Gerçek yerçekimi: her mermer 9.81 m/s² ile gerçek parabol çizer. ŞekliOnly fırlatma zamanlaması çizer — son kare ilk kareye denk, dikişsiz sonsuz loop. Her iniş pentatonik skaladan bir nota çalar.
          </p>
        </div>
      </aside>

      {/* Stage */}
      <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden bg-[#05070a]">
        <div ref={stage.stageRef} className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden">
          <canvas
            ref={stage.canvasRef}
            className={`block ${props.aspectMode !== 'studio' ? 'rounded-xl border-2 border-[#2a3346] shadow-[0_24px_80px_rgba(0,0,0,0.85)]' : ''}`}
          />
          <div className="pointer-events-none absolute top-3 left-3 bg-[#0b0f17]/88 border border-[#242c3c] rounded-md px-2.5 py-1.5">
            <div className="font-display font-bold text-xs text-white">
              {config.mode === 'pattern' ? PATTERNS.find((p) => p.id === config.pattern)?.name : 'PIXEL ME'}
            </div>
            <div className="font-mono-tech text-[9.5px] text-emerald-400">
              {props.paused ? 'DURAKLATILDI' : 'GERÇEK YERÇEKİMİ · 9.81 m/s² · DİKİŞSİZ LOOP'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const MSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div className="mb-2">
    <div className="flex items-center justify-between text-[10.5px] mb-0.5">
      <span className="text-slate-300">{label}</span>
      <span className="font-mono-tech text-emerald-300 font-semibold">{display}</span>
    </div>
    <input type="range" className="ind-slider" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
  </div>
);

// ---- Renderer ----
function renderMarble(ctx: CanvasRenderingContext2D, w: number, h: number, sim: MarbleSim) {
  const cx = w / 2;
  const cy = h * 0.52;
  const scale = Math.min(w, h) / 780;

  // arka plan
  ctx.fillStyle = '#05070a';
  ctx.fillRect(0, 0, w, h);
  const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(w, h) * 0.7);
  bg.addColorStop(0, '#0d1420');
  bg.addColorStop(1, '#04060a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const floorY = 250;

  if (sim.config.mode === 'pattern') {
    // sahne: dairesel sahne + konsantrik halkalar (notalara göre skalalı)
    ctx.save();
    ctx.fillStyle = '#0a0f18';
    ctx.beginPath();
    ctx.ellipse(0, floorY + 26, 380, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let ring = 1; ring <= 10; ring++) {
      const rr = ring * 34;
      ctx.strokeStyle = `hsla(${(ring * 36) % 360}, 70%, 60%, ${0.05 + ring * 0.02})`;
      ctx.lineWidth = ring === 10 ? 2.5 : 1;
      ctx.beginPath();
      ctx.ellipse(0, floorY + 8, rr, rr * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // fırlatma diski (merkez)
    const dg = ctx.createRadialGradient(0, floorY, 2, 0, floorY, 26);
    dg.addColorStop(0, '#334155');
    dg.addColorStop(1, '#0f172a');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(0, floorY, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.5)';
    ctx.stroke();
    ctx.restore();

    // mermerler
    for (const m of sim.marbles) {
      if (m.state === 'waiting') continue;
      drawMarble(ctx, m.x, m.y, m.r, m.color, m.state === 'resting' ? 0.85 : 1);
    }
  } else {
    // PIXEL MODE: 32×32 grid sahnesi
    const cellW = 26;
    const gridLeft = -16 * cellW;
    const gridTop = -150;
    ctx.save();
    // zemin
    ctx.fillStyle = 'rgba(13,20,32,0.9)';
    ctx.beginPath();
    ctx.roundRect(gridLeft - 30, gridTop - 26, 32 * cellW + 60, 32 * cellW + 80, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,211,153,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // grid çizgileri (hafif)
    ctx.strokeStyle = 'rgba(148,163,184,0.07)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 32; i++) {
      ctx.beginPath();
      ctx.moveTo(gridLeft + i * cellW, gridTop);
      ctx.lineTo(gridLeft + i * cellW, gridTop + 32 * cellW);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gridLeft, gridTop + i * cellW);
      ctx.lineTo(gridLeft + 32 * cellW, gridTop + i * cellW);
      ctx.stroke();
    }
    // hedef kontur (soluk)
    ctx.fillStyle = 'rgba(52,211,153,0.06)';
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        if (sim.grid[y][x]) ctx.fillRect(gridLeft + x * cellW, gridTop + y * cellW, cellW, cellW);
      }
    }
    // yerleşmiş mermerler parlak piksel gibi çizilir
    for (const m of sim.marbles) {
      if (m.state === 'waiting') continue;
      if (m.state === 'locked' && m.lockedX !== undefined) {
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.roundRect(m.x - cellW * 0.42, m.y - cellW * 0.42, cellW * 0.84, cellW * 0.84, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(m.x - cellW * 0.3, m.y - cellW * 0.3, cellW * 0.2, cellW * 0.2);
      } else {
        drawMarble(ctx, m.x, m.y, m.r, m.color, 1);
      }
    }
    ctx.restore();
  }

  // parçacıklar (iniş parlama)
  for (const p of sim.particles) {
    const a = 1 - p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = a * 0.9;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.6 + a * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // HUD: ilerleme çubuğu
  ctx.restore();

  const loopFrac = sim.config.mode === 'pattern' ? Math.min(1, sim.t / (sim.loopDur + 2.2)) : Math.min(1, sim.settledCount / Math.max(1, sim.marbles.length));
  ctx.fillStyle = 'rgba(9,12,18,0.75)';
  ctx.beginPath();
  ctx.roundRect(20, h - 30, w - 40, 10, 5);
  ctx.fill();
  ctx.fillStyle = sim.config.mode === 'pattern' ? '#fbbf24' : '#34d399';
  ctx.beginPath();
  ctx.roundRect(20, h - 30, (w - 40) * loopFrac, 10, 5);
  ctx.fill();
}

function drawMarble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.36, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}
