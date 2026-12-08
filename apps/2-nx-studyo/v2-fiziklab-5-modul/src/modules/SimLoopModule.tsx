import React, { useEffect, useRef, useState } from 'react';
import { Play, FlaskConical } from 'lucide-react';
import { IndustrialAudioEngine } from '../engine/audioEngine';
import { MechanicsSim, type ExperimentId, type MechanicsConfig } from '../engine/mechanicsEngine';
import type { ModuleProps } from './MachineModule';
import { useStage } from './useStage';

const EXPERIMENTS: { id: ExperimentId; name: string; question: string; desc: string }[] = [
  {
    id: 'pulley',
    name: 'Makara Sistemi',
    question: '1 kg, 10 kg’ı kaldırabilir mi?',
    desc: 'Her makara çekişi %X’e düşürür; 10 ip tam dengeler, 12 ip kaldırır. 1 kg 12 kat mesafe düşer.',
  },
  {
    id: 'bounces',
    name: '1001 Sekme',
    question: '1001 sekme??',
    desc: 'hₙ = h₀·e²ⁿ — her sekmede hız e kat azalır. Gerçekte kaç sekme sürer?',
  },
  {
    id: 'impact',
    name: '120 km/s Çarpma',
    question: 'Duvara 120 km/h — su şişesi mi, ani duruş mu problem?',
    desc: 'F = m·a, a = v²/2d. Hız değil, ani duruş öldürür.',
  },
  {
    id: 'light',
    name: 'Işık Sekmesi',
    question: 'Işık top gibi seker mi?',
    desc: 'Hayır — her sekmede yayılır (dispersiyon), bu yüzden ışık odanın her yerine ulaşır.',
  },
];

const DEFAULT_MECH: MechanicsConfig = {
  exp: 'pulley',
  pulley: { effortKg: 1, loadKg: 10, wheels: 10, effPerPulley: 0.98 },
  bounces: { dropHeight: 2, restitution: 0.86, target: 1001, timeScale: 8 },
  impact: { massKg: 80, speedKmh: 120, crumpleM: 0.6 },
  light: { startAngleDeg: 24, maxBounces: 40, dispersionDeg: 9, raySpeed: 3.2 },
};

export const SimLoopModule: React.FC<ModuleProps> = (props) => {
  const [config, setConfig] = useState<MechanicsConfig>(DEFAULT_MECH);
  const [readouts, setReadouts] = useState<{ label: string; value: string; hot?: boolean }[]>([]);
  const [mutedLocal, setMutedLocal] = useState(false);

  const audioRef = useRef<IndustrialAudioEngine | null>(null);
  if (!audioRef.current) audioRef.current = new IndustrialAudioEngine();

  const simRef = useRef<MechanicsSim | null>(null);
  if (!simRef.current) {
    const audio = audioRef.current;
    simRef.current = new MechanicsSim(DEFAULT_MECH, {
      onBounce: () => audio.playTone(220 + (Math.random() * 120), 0.07, 'sine', 0.1),
      onImpact: () => audio.playMachineSlam(1.0),
    });
  }
  const sim = simRef.current;

  useEffect(() => {
    props.registerAudio(audioRef.current);
    audioRef.current?.updateSettings({ muted: false, volume: 0.6, popSound: 'pop', machineSounds: true });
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
          audioRef.current?.updateSettings({ muted: !m, volume: 0.6, popSound: 'pop', machineSounds: true });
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
      render: (ctx, w, h) => renderMechanics(ctx, w, h, sim),
      getTelemetry: () => ({ t: sim.t }),
    },
    paused: props.paused,
    aspectMode: props.aspectMode,
    recording: props.recording,
    onRecordTick: props.onRecordTick,
    onRecordDone: (blob) => props.onRecordDone(blob, 'simloop'),
    registerCanvas: props.registerCanvas,
    getAudioStream: () => audioRef.current?.getRecordingStream() ?? null,
    onTelemetry: () => setReadouts(sim.getReadouts()),
  });

  const patch = (p: Partial<MechanicsConfig>) => setConfig((c) => ({ ...c, ...p }));
  const patchExp = <K extends keyof MechanicsConfig>(key: K, p: Partial<MechanicsConfig[K]>) =>
    setConfig((c) => ({ ...c, [key]: { ...(c[key] as object), ...p } } as MechanicsConfig));

  const active = EXPERIMENTS.find((e) => e.id === config.exp)!;
  const c = config;

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden">
      <aside className="w-[300px] lg:w-[330px] shrink-0 bg-[#0c0f16] border-r border-[#1f2634] flex flex-col h-full overflow-hidden z-20">
        <div className="h-1 w-full shrink-0" style={{ background: 'repeating-linear-gradient(-45deg,#a78bfa 0 6px,#120e1a 6px 12px)' }} />
        <div className="flex-1 overflow-y-auto industrial-scroll px-3 pb-5 pt-2">
          <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-violet-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
            Deneyler (Soru → Test → Şüphe → Göster)
          </div>
          <div className="space-y-1.5 mb-3">
            {EXPERIMENTS.map((e) => (
              <button
                key={e.id}
                onClick={() => patch({ exp: e.id })}
                className={`w-full p-2 rounded-md border text-left transition cursor-pointer ${
                  c.exp === e.id
                    ? 'bg-violet-500/15 border-violet-400/70 text-white'
                    : 'bg-[#121620] border-[#202736] text-slate-300 hover:bg-[#181f2d]'
                }`}
              >
                <div className="text-[11.5px] font-display font-bold">{e.name}</div>
                <div className="text-[10px] text-violet-300 font-mono-tech mt-0.5">“{e.question}”</div>
              </button>
            ))}
          </div>

          <div className="p-2 rounded bg-[#10151f] border border-[#222a3a] text-[10.5px] text-slate-300 leading-relaxed mb-3">
            {active.desc}
          </div>

          {/* Parametreler */}
          {c.exp === 'pulley' && (
            <>
              <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-violet-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
                Makara Parametreleri (gerçek zamanlı formül)
              </div>
              <MSlider label="Çekme (kg) — effort" value={c.pulley.effortKg} min={0.5} max={12} step={0.5} display={`${c.pulley.effortKg} kg`} onChange={(v) => patchExp('pulley', { effortKg: v })} />
              <MSlider label="Yük (kg) — load" value={c.pulley.loadKg} min={1} max={20} step={1} display={`${c.pulley.loadKg} kg`} onChange={(v) => patchExp('pulley', { loadKg: v })} />
              <MSlider label="Makara / ip kolu sayısı" value={c.pulley.wheels} min={1} max={12} step={1} display={`${c.pulley.wheels} ip → MA ${c.pulley.wheels}×`} onChange={(v) => patchExp('pulley', { wheels: v })} />
              <MSlider label="Her makarada çekme koruma" value={c.pulley.effPerPulley} min={0.9} max={1} step={0.01} display={`%${(c.pulley.effPerPulley * 100).toFixed(0)} survive`} onChange={(v) => patchExp('pulley', { effPerPulley: v })} />
              <button
                onClick={() => {
                  audioRef.current?.ensureUnlocked();
                  sim.startPulley();
                }}
                className="w-full py-2 rounded bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Bırak ve Test Et (gerçek zamanlı)
              </button>
            </>
          )}

          {c.exp === 'bounces' && (
            <>
              <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-violet-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
                Sekme Parametreleri
              </div>
              <MSlider label="Bırakma yüksekliği" value={c.bounces.dropHeight} min={0.5} max={5} step={0.1} display={`${c.bounces.dropHeight.toFixed(1)} m`} onChange={(v) => patchExp('bounces', { dropHeight: v })} />
              <MSlider label="Sekme katsayısı e" value={c.bounces.restitution} min={0.5} max={0.99} step={0.01} display={c.bounces.restitution.toFixed(2)} onChange={(v) => patchExp('bounces', { restitution: v })} />
              <MSlider label="Hedef sekme" value={c.bounces.target} min={10} max={1001} step={1} display={`${c.bounces.target} sekme`} onChange={(v) => patchExp('bounces', { target: v })} />
              <MSlider label="Zaman ölçeği" value={c.bounces.timeScale} min={1} max={30} step={1} display={`${c.bounces.timeScale}×`} onChange={(v) => patchExp('bounces', { timeScale: v })} />
            </>
          )}

          {c.exp === 'impact' && (
            <>
              <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-violet-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
                Çarpma Parametreleri (F = m·a)
              </div>
              <MSlider label="Kütle" value={c.impact.massKg} min={1} max={1500} step={1} display={`${c.impact.massKg} kg`} onChange={(v) => patchExp('impact', { massKg: v })} />
              <MSlider label="Hız" value={c.impact.speedKmh} min={10} max={120} step={5} display={`${c.impact.speedKmh} km/h`} onChange={(v) => patchExp('impact', { speedKmh: v })} />
              <MSlider label="Ezilme mesafesi d" value={c.impact.crumpleM} min={0.05} max={1.5} step={0.05} display={`${c.impact.crumpleM.toFixed(2)} m`} onChange={(v) => patchExp('impact', { crumpleM: v })} />
            </>
          )}

          {c.exp === 'light' && (
            <>
              <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-violet-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
                Işık Işını Parametreleri
              </div>
              <MSlider label="Başlangıç açısı" value={c.light.startAngleDeg} min={-80} max={80} step={1} display={`${c.light.startAngleDeg}°`} onChange={(v) => patchExp('light', { startAngleDeg: v })} />
              <MSlider label="Maks sekme" value={c.light.maxBounces} min={2} max={60} step={1} display={`${c.light.maxBounces}`} onChange={(v) => patchExp('light', { maxBounces: v })} />
              <MSlider label="Her sekmede yayılma (dispersiyon)" value={c.light.dispersionDeg} min={0} max={20} step={1} display={`±${c.light.dispersionDeg}°`} onChange={(v) => patchExp('light', { dispersionDeg: v })} />
              <MSlider label="Işın hızı" value={c.light.raySpeed} min={0.5} max={8} step={0.5} display={`${c.light.raySpeed.toFixed(1)}×`} onChange={(v) => patchExp('light', { raySpeed: v })} />
            </>
          )}

          {/* Canlı formül okumaları */}
          <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-emerald-400/90 border-b border-[#1f2634] pb-1.5 mb-2 mt-3">
            <FlaskConical className="inline w-3 h-3 mr-1" /> Canlı Hesaplama (gerçek formül)
          </div>
          <div className="bg-[#090b10] border border-[#1f2634] rounded p-2 space-y-1">
            {readouts.map((r, i) => (
              <div key={i} className="flex justify-between gap-2 text-[10.5px] font-mono-tech">
                <span className="text-slate-500 shrink-0">{r.label}</span>
                <span className={`text-right font-semibold ${r.hot ? 'text-amber-300' : 'text-emerald-300'}`}>{r.value}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden bg-[#07060c]">
        <div ref={stage.stageRef} className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden">
          <canvas
            ref={stage.canvasRef}
            className={`block ${props.aspectMode !== 'studio' ? 'rounded-xl border-2 border-[#2a3346] shadow-[0_24px_80px_rgba(0,0,0,0.85)]' : ''}`}
          />
          <div className="pointer-events-none absolute top-3 left-3 bg-[#0b0f17]/88 border border-[#242c3c] rounded-md px-2.5 py-1.5 max-w-[70%]">
            <div className="font-display font-bold text-xs text-white">“{active.question}”</div>
            <div className="font-mono-tech text-[9.5px] text-violet-300 mt-0.5">
              {props.paused ? 'DURAKLATILDI' : 'GERÇEK ZAMANLI FİZİK · FORMÜL CANLI'}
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
      <span className="font-mono-tech text-violet-300 font-semibold">{display}</span>
    </div>
    <input type="range" className="ind-slider" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
  </div>
);

// ---- Renderer ----
function renderMechanics(ctx: CanvasRenderingContext2D, w: number, h: number, sim: MechanicsSim) {
  ctx.fillStyle = '#07060c';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;

  // lab grid
  ctx.strokeStyle = 'rgba(167,139,250,0.06)';
  ctx.lineWidth = 1;
  const step = Math.max(26, Math.min(w, h) / 18);
  for (let x = cx % step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = cy % step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const S = Math.min(w, h) / 2.6; // dünya ölçeği (dünya birimi = 1)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(S, S);

  const c = sim.config;

  if (c.exp === 'pulley') {
    // tavan
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(-1.1, -0.95);
    ctx.lineTo(1.1, -0.95);
    ctx.stroke();
    const n = Math.max(1, Math.round(c.pulley.wheels));
    // üst sabit makaralar
    const topXs: number[] = [];
    for (let i = 0; i < Math.ceil(n / 2); i++) topXs.push(-0.5 + i * (1.0 / Math.max(1, Math.ceil(n / 2) - 1 || 1)));
    // alt hareketli makara grubu yükü taşır
    const loadY = 0.55 - sim.pulleyY * 0.22; // yukarı çıkınca y azalır
    const wheelR = 0.055;

    // makara tekerleri
    ctx.fillStyle = '#94a3b8';
    for (const tx of topXs) {
      ctx.beginPath();
      ctx.arc(tx, -0.82, wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 0.012;
      ctx.stroke();
    }
    // hareketli alt blok
    const botY = loadY;
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.roundRect(-0.34, botY - 0.1, 0.68, 0.2, 0.04);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-0.17, botY - 0.02, wheelR * 0.8, 0, Math.PI * 2);
    ctx.arc(0.17, botY - 0.02, wheelR * 0.8, 0, Math.PI * 2);
    ctx.fill();

    // ipler: çekme ucundan üst makaraya, oradan alt bloğa (n kol)
    ctx.strokeStyle = 'rgba(251,191,36,0.85)';
    ctx.lineWidth = 0.014;
    const effortX = 0.85;
    for (let i = 0; i < n; i++) {
      const tx = topXs[Math.min(i, topXs.length - 1)];
      const bx = -0.3 + (0.6 * i) / Math.max(1, n - 1);
      ctx.beginPath();
      ctx.moveTo(effortX, -0.82 + Math.min(0.5, sim.pulleyEffortY * 0.1)); // çekme ucu aşağı iner
      ctx.lineTo(tx, -0.82);
      ctx.lineTo(tx, botY - 0.02);
      ctx.lineTo(bx, botY - 0.02);
      ctx.stroke();
    }
    // çekme kolu (effort)
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(effortX, -0.82 + Math.min(0.5, sim.pulleyEffortY * 0.1));
    ctx.lineTo(effortX, 0.5);
    ctx.stroke();
    // effort kütlesi
    block(ctx, effortX, 0.56, c.pulley.effortKg, '#38bdf8', `${c.pulley.effortKg} kg`);
    // yük kütlesi (alt blok altında)
    block(ctx, 0, botY + 0.16, c.pulley.loadKg, '#ef4444', `${c.pulley.loadKg} kg`);
    // zemin
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(-1.1, 0.85);
    ctx.lineTo(1.1, 0.85);
    ctx.stroke();
    // oklar: yük yukarı
    if (sim.pulleyY > 0.01) {
      arrow(ctx, 0.5, botY + 0.05, 0.5, botY - 0.15, '#4ade80');
    }
  } else if (c.exp === 'bounces') {
    // zemin
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(-1.1, 0.8);
    ctx.lineTo(1.1, 0.8);
    ctx.stroke();
    // yükseklik cetveli
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 0.01;
    for (let m = 0; m <= 5; m++) {
      const y = 0.8 - m * 0.28;
      ctx.beginPath();
      ctx.moveTo(-1.05, y);
      ctx.lineTo(-0.95, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(203,213,225,0.6)';
      ctx.font = '0.07px monospace';
      ctx.fillText(`${m} m`, -0.92, y + 0.02);
    }
    // iz
    if (sim.bounceTrail.length > 1) {
      ctx.strokeStyle = 'rgba(251,191,36,0.35)';
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(sim.bounceTrail[0].x, 0.8 - sim.bounceTrail[0].y * 0.28);
      for (const p of sim.bounceTrail) ctx.lineTo(p.x, 0.8 - p.y * 0.28);
      ctx.stroke();
    }
    // top
    const by = 0.8 - sim.bounceY * 0.28;
    const g = ctx.createRadialGradient(-0.02, by - 0.02, 0.01, 0, by, 0.06);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.4, '#fbbf24');
    g.addColorStop(1, '#92400e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, by, 0.06, 0, Math.PI * 2);
    ctx.fill();
    // sayaç
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 0.16px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SEKME: ${sim.bounceCount}`, 0, -0.85);
  } else if (c.exp === 'impact') {
    // yol & duvar
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(-1.1, 0.7);
    ctx.lineTo(1.25, 0.7);
    ctx.stroke();
    // duvar
    ctx.fillStyle = '#334155';
    ctx.fillRect(1.0, -0.7, 0.09, 1.5);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.012;
    ctx.strokeRect(1.0, -0.7, 0.09, 1.5);
    // araç (ezilmeyle daralan)
    const squish = sim.impactPhase === 'crush' ? Math.sin(Math.min(1, sim.impactCrushProgress) * Math.PI) * 0.45 : sim.impactPhase === 'hold' ? 0.45 : 0;
    const carW = 0.34 * (1 - squish);
    const carX = sim.impactX - carW;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(carX, -0.02, carW, 0.22, 0.05);
    ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(carX + carW * 0.25, -0.14, carW * 0.45, 0.14, 0.04);
    ctx.fill();
    // tekerlekler
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(carX + carW * 0.22, 0.22, 0.05, 0, Math.PI * 2);
    ctx.arc(carX + carW * 0.78, 0.22, 0.05, 0, Math.PI * 2);
    ctx.fill();
    // hız oku
    arrow(ctx, carX - 0.1, 0.3, carX - 0.1 + sim.impactV * 0.01, 0.3, '#fbbf24');
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 0.13px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${c.impact.speedKmh} km/h`, 0, -0.85);
  } else {
    // light: ayna oda
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.03;
    ctx.strokeRect(-1, -0.62, 2, 1.24);
    // ışın yolları
    for (const seg of sim.lightPath) {
      ctx.strokeStyle = `hsla(${seg.hue}, 90%, 65%, ${seg.alpha * 0.75})`;
      ctx.lineWidth = 0.008;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
    // kaynak
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(sim.lightPos.x, sim.lightPos.y, 0.035, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 0.13px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SEKME ${sim.lightBounceCount} — her sekmede ±${c.light.dispersionDeg}° yayılır`, 0, -0.85);
  }

  ctx.restore();
}

function block(ctx: CanvasRenderingContext2D, x: number, y: number, kg: number, color: string, label: string) {
  const size = 0.1 + Math.min(0.22, kg * 0.012);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - size / 2, y - size / 2, size, size, 0.03);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 0.01;
  ctx.stroke();
  ctx.fillStyle = '#0b0f17';
  ctx.font = 'bold 0.06px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  ctx.textBaseline = 'alphabetic';
}

function arrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 0.02;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 0.06 * Math.cos(a - 0.5), y2 - 0.06 * Math.sin(a - 0.5));
  ctx.lineTo(x2 - 0.06 * Math.cos(a + 0.5), y2 - 0.06 * Math.sin(a + 0.5));
  ctx.closePath();
  ctx.fill();
}
