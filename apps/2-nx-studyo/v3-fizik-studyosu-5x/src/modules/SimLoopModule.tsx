import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { EXPERIMENTS, SimLoopEngine, type ExperimentId } from '../engine/simLoopEngine';

export function SimLoopModule() {
  const [exp, setExp] = useState<ExperimentId>('pulley');
  const [paused, setPaused] = useState(false);

  // Pulley params
  const [loadKg, setLoadKg] = useState(10);
  const [effortKg, setEffortKg] = useState(1);
  const [ropes, setRopes] = useState(12);
  // Bounces params
  const [dropHeight, setDropHeight] = useState(2);
  const [restitution, setRestitution] = useState(0.92);
  // Collision params
  const [speedKmh, setSpeedKmh] = useState(120);
  const [massKg, setMassKg] = useState(1000);
  const [crumpleM, setCrumpleM] = useState(0.5);
  // Pendulum params
  const [lengthM, setLengthM] = useState(1);

  const [stats, setStats] = useState({
    verdict: 'balances' as 'rises' | 'balances' | 'falls',
    ratio: 1,
    bounceCount: 0,
    totalTime: 0,
    peakG: 0,
    energyKj: 0,
    phase: 'approach' as 'approach' | 'crumple' | 'rest',
    period: 2.006,
    measuredPeriod: 0,
    cycles: 0,
  });

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SimLoopEngine | null>(null);
  const pausedRef = useRef(false);
  const expRef = useRef<ExperimentId>('pulley');

  if (!engineRef.current) {
    engineRef.current = new SimLoopEngine();
  }

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    expRef.current = exp;
  }, [exp]);

  useEffect(() => {
    engineRef.current?.setPulley(loadKg, effortKg, ropes);
  }, [loadKg, effortKg, ropes]);

  useEffect(() => {
    engineRef.current?.setBounces(dropHeight, restitution);
  }, [dropHeight, restitution]);

  useEffect(() => {
    engineRef.current?.setCollision(speedKmh, massKg, crumpleM);
  }, [speedKmh, massKg, crumpleM]);

  useEffect(() => {
    engineRef.current?.setPendulum(lengthM);
  }, [lengthM]);

  // Canvas sizing
  useEffect(() => {
    const sync = () => {
      const stage = stageRef.current;
      const canvas = canvasRef.current;
      if (!stage || !canvas) return;
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };
    sync();
    const ro = new ResizeObserver(sync);
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  // Render loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastStats = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const eng = engineRef.current;
      const canvas = canvasRef.current;
      if (!eng || !canvas) return;
      if (!pausedRef.current) eng.step(dt);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.save();
      ctx.scale(dpr, dpr);

      const bg = ctx.createRadialGradient(w / 2, h * 0.4, 40, w / 2, h * 0.5, Math.max(w, h) * 0.62);
      bg.addColorStop(0, '#131022');
      bg.addColorStop(0.6, '#0b0a16');
      bg.addColorStop(1, '#050409');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.5;
      const scale = Math.min(w, h) / 560;

      drawExperiment(ctx, eng, expRef.current, cx, cy, scale, w, h);

      ctx.restore();

      if (now - lastStats > 120) {
        lastStats = now;
        setStats({
          verdict: eng.pulley.verdict,
          ratio: eng.pulley.ratio,
          bounceCount: eng.bounces.bounceCount,
          totalTime: eng.bounces.totalTime,
          peakG: eng.collision.peakG,
          energyKj: eng.collision.energyKj,
          phase: eng.collision.phase,
          period: eng.pendulum.period,
          measuredPeriod: eng.pendulum.measuredPeriod,
          cycles: eng.pendulum.cycles,
        });
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const meta = EXPERIMENTS.find((e) => e.id === exp)!;

  const SliderRow: React.FC<{
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    display: string;
    onChange: (v: number) => void;
  }> = ({ label, value, min, max, step, display, onChange }) => (
    <div className="mb-2.5">
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono-tech text-violet-300 font-bold">{display}</span>
      </div>
      <input
        type="range"
        className="ind-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden">
      {/* Controls */}
      <aside className="w-[300px] shrink-0 bg-[#0c0f16] border-r border-[#1f2634] flex flex-col h-full overflow-hidden z-20">
        <div className="h-1 w-full bg-gradient-to-r from-violet-400 to-purple-600 shrink-0" />
        <div className="flex-1 overflow-y-auto industrial-scroll px-3 pb-5">
          <div className="flex items-center justify-between pt-3 pb-1.5 border-b border-[#1f2634] mb-2">
            <span className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-violet-300">
              SimLoopLab · Deneyler
            </span>
            <span className="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-[#181e2a] text-slate-400 border border-[#252e40]">
              GERÇEK FİZİK
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1 mb-3">
            {EXPERIMENTS.map((e) => (
              <button
                key={e.id}
                onClick={() => setExp(e.id)}
                className={`py-1.5 px-2 rounded border text-[10.5px] font-medium transition cursor-pointer ${
                  exp === e.id
                    ? 'bg-violet-500/15 border-violet-400 text-violet-200 font-semibold'
                    : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                }`}
              >
                {e.name}
              </button>
            ))}
          </div>

          <div className="p-2.5 rounded bg-[#10151f] border border-[#222a3a] mb-3">
            <div className="font-display font-bold text-violet-300 text-xs mb-1">{meta.question}</div>
            <div className="text-[10.5px] text-slate-400 leading-relaxed">
              <span className="text-amber-300 font-semibold">Şüphe: </span>
              {meta.doubt}
            </div>
            <div className="text-[10.5px] text-slate-400 leading-relaxed mt-1">
              <span className="text-emerald-300 font-semibold">Gerçek: </span>
              {meta.show}
            </div>
            <div className="font-mono-tech text-[11px] text-cyan-300 mt-1.5">{meta.formula}</div>
          </div>

          {exp === 'pulley' && (
            <>
              <SliderRow label="Yük (Load)" value={loadKg} min={1} max={20} step={0.5} display={`${loadKg} kg`} onChange={setLoadKg} />
              <SliderRow label="Kuvvet (Effort)" value={effortKg} min={0.5} max={5} step={0.1} display={`${effortKg.toFixed(1)} kg`} onChange={setEffortKg} />
              <SliderRow label="İp Sayısı (N)" value={ropes} min={1} max={16} step={1} display={`${ropes} ip`} onChange={setRopes} />
              <div className="p-2 rounded bg-[#10151f] border border-[#222a3a] text-[11px] font-mono-tech">
                <div className="flex justify-between">
                  <span className="text-slate-400">Kaldırma:</span>
                  <span className="text-violet-300 font-bold">{(ropes * effortKg).toFixed(1)} kg</span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-slate-400">Oran:</span>
                  <span className="text-cyan-300 font-bold">{stats.ratio.toFixed(2)}x</span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-slate-400">Sonuç:</span>
                  <span className={`font-bold ${stats.verdict === 'rises' ? 'text-emerald-300' : stats.verdict === 'falls' ? 'text-red-300' : 'text-amber-300'}`}>
                    {stats.verdict === 'rises' ? 'YÜKSELİR ↑' : stats.verdict === 'falls' ? 'DÜŞER ↓' : 'DENGEDE'}
                  </span>
                </div>
              </div>
            </>
          )}

          {exp === 'bounces' && (
            <>
              <SliderRow label="Bırakma Yüksekliği" value={dropHeight} min={0.5} max={5} step={0.1} display={`${dropHeight.toFixed(1)} m`} onChange={setDropHeight} />
              <SliderRow label="Sekme Katsayısı (e)" value={restitution} min={0.5} max={0.995} step={0.005} display={restitution.toFixed(3)} onChange={setRestitution} />
              <div className="p-2 rounded bg-[#10151f] border border-[#222a3a] text-[11px] font-mono-tech">
                <div className="flex justify-between">
                  <span className="text-slate-400">Sekme:</span>
                  <span className="text-violet-300 font-bold">{stats.bounceCount}</span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-slate-400">Toplam süre:</span>
                  <span className="text-cyan-300 font-bold">{stats.totalTime.toFixed(2)} sn</span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-slate-400">Durum:</span>
                  <span className="text-slate-200 font-bold">{stats.bounceCount > 1001 ? '1001+ sekme!' : 'devam ediyor'}</span>
                </div>
              </div>
            </>
          )}

          {exp === 'collision' && (
            <>
              <SliderRow label="Hız" value={speedKmh} min={20} max={200} step={5} display={`${speedKmh} km/h`} onChange={setSpeedKmh} />
              <SliderRow label="Kütle" value={massKg} min={100} max={3000} step={50} display={`${massKg} kg`} onChange={setMassKg} />
              <SliderRow label="Ezilme Mesafesi" value={crumpleM} min={0.1} max={1.5} step={0.05} display={`${crumpleM.toFixed(2)} m`} onChange={setCrumpleM} />
              <div className="p-2 rounded bg-[#10151f] border border-[#222a3a] text-[11px] font-mono-tech">
                <div className="flex justify-between">
                  <span className="text-slate-400">Tepe ivme:</span>
                  <span className="text-red-300 font-bold">{stats.peakG.toFixed(1)} g</span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-slate-400">Kinetik enerji:</span>
                  <span className="text-cyan-300 font-bold">{stats.energyKj.toFixed(0)} kJ</span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-slate-400">Faz:</span>
                  <span className="text-slate-200 font-bold">
                    {stats.phase === 'approach' ? 'Yaklaşıyor' : stats.phase === 'crumple' ? 'EZİLİYOR!' : 'Durdu'}
                  </span>
                </div>
              </div>
            </>
          )}

          {exp === 'pendulum' && (
            <>
              <SliderRow label="İp Uzunluğu (L)" value={lengthM} min={0.3} max={3} step={0.05} display={`${lengthM.toFixed(2)} m`} onChange={setLengthM} />
              <div className="p-2 rounded bg-[#10151f] border border-[#222a3a] text-[11px] font-mono-tech">
                <div className="flex justify-between">
                  <span className="text-slate-400">Teorik T:</span>
                  <span className="text-violet-300 font-bold">{stats.period.toFixed(3)} sn</span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-slate-400">Ölçülen T:</span>
                  <span className="text-cyan-300 font-bold">{stats.measuredPeriod > 0 ? `${stats.measuredPeriod.toFixed(3)} sn` : '—'}</span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span className="text-slate-400">Salınım:</span>
                  <span className="text-slate-200 font-bold">{stats.cycles}</span>
                </div>
              </div>
            </>
          )}

          <p className="text-[10px] text-slate-500 leading-relaxed mt-3">
            Her deney gerçek denklemlerle çözülür: makara kuvvet dengesi, sekme enerjisi, çarpışma ivmesi ve sarkaç periyodu.
          </p>
        </div>
      </aside>

      {/* Stage */}
      <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden bg-[#06080c]">
        <div ref={stageRef} className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden">
          <canvas ref={canvasRef} className="block" />

          <div className="pointer-events-none absolute top-3 left-3">
            <div className="bg-[#0b0f17]/88 backdrop-blur-md border border-[#242c3c] rounded-md px-2.5 py-1.5 shadow-lg">
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${paused ? 'bg-slate-500' : 'bg-violet-300 shadow-[0_0_8px_#a78bfa]'}`} />
                <span className="font-display font-bold text-xs text-white tracking-wide">{meta.name.toUpperCase()}</span>
                <span className="font-mono-tech text-[9px] px-1 py-0.2 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
                  {meta.formula}
                </span>
              </div>
            </div>
          </div>

          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-[#0b0f17]/90 backdrop-blur-md border border-[#242c3c] rounded-md px-1.5 py-1 shadow-lg">
            <button
              onClick={() => setPaused((p) => !p)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                paused ? 'bg-violet-500 text-slate-950' : 'bg-[#1e2533] text-slate-100 hover:bg-[#2a3346]'
              }`}
            >
              {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
              {paused ? 'Başlat' : 'Duraklat'}
            </button>
            <button
              onClick={() => {
                const eng = engineRef.current;
                if (!eng) return;
                eng.resetBounces();
                eng.resetCollision();
                eng.resetPendulum();
                eng.pulley.loadY = 0.35;
                eng.pulley.effortY = 0.65;
              }}
              className="p-1.5 rounded text-slate-300 hover:bg-[#232b3b] cursor-pointer"
              title="Deneyi Sıfırla"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function drawExperiment(
  ctx: CanvasRenderingContext2D,
  eng: SimLoopEngine,
  exp: ExperimentId,
  cx: number,
  cy: number,
  scale: number,
  _w: number,
  _h: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  if (exp === 'pulley') {
    const p = eng.pulley;
    const topY = -180 * scale;
    const botY = 200 * scale;
    const loadX = -110 * scale;
    const effortX = 110 * scale;

    // Support beam
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-180 * scale, topY - 14 * scale, 360 * scale, 14 * scale);
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.strokeRect(-180 * scale, topY - 14 * scale, 360 * scale, 14 * scale);

    // Pulleys
    const n = Math.min(6, p.ropes);
    for (let i = 0; i < n; i++) {
      const px = (-140 + (i * 280) / Math.max(1, n - 1)) * scale;
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(px, topY, 13 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, topY, 4 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    const loadY = botY - p.loadY * (botY - topY - 60 * scale);
    const effortY = botY - p.effortY * (botY - topY - 60 * scale);

    // Ropes
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const px = (-140 + (i * 280) / Math.max(1, n - 1)) * scale;
      ctx.beginPath();
      ctx.moveTo(px, topY);
      ctx.lineTo(px, loadY - 20 * scale);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(loadX, loadY - 20 * scale);
    ctx.lineTo(effortX, effortY - 20 * scale);
    ctx.stroke();

    // Load block
    const loadSize = (30 + p.loadKg * 2.2) * scale;
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(loadX - loadSize / 2, loadY - 20 * scale, loadSize, loadSize);
    ctx.strokeStyle = '#fca5a5';
    ctx.strokeRect(loadX - loadSize / 2, loadY - 20 * scale, loadSize, loadSize);
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.max(9, 11 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(`${p.loadKg}kg`, loadX, loadY - 20 * scale + loadSize / 2 + 4);

    // Effort block
    const effSize = (24 + p.effortKg * 4) * scale;
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(effortX - effSize / 2, effortY - 20 * scale, effSize, effSize);
    ctx.strokeStyle = '#93c5fd';
    ctx.strokeRect(effortX - effSize / 2, effortY - 20 * scale, effSize, effSize);
    ctx.fillStyle = '#fff';
    ctx.fillText(`${p.effortKg}kg`, effortX, effortY - 20 * scale + effSize / 2 + 4);

    // Ground
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.beginPath();
    ctx.moveTo(-220 * scale, botY);
    ctx.lineTo(220 * scale, botY);
    ctx.stroke();
  } else if (exp === 'bounces') {
    const b = eng.bounces;
    const groundY = 190 * scale;
    const maxH = Math.max(2, b.dropHeight);
    const y = groundY - (b.y / maxH) * 340 * scale;

    // Height ruler
    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.beginPath();
    ctx.moveTo(-200 * scale, groundY);
    ctx.lineTo(-200 * scale, groundY - 340 * scale);
    ctx.stroke();
    ctx.fillStyle = 'rgba(148,163,184,0.5)';
    ctx.font = `${Math.max(8, 9 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const hy = groundY - (i / 4) * 340 * scale;
      ctx.fillText(`${((i / 4) * maxH).toFixed(1)}m`, -206 * scale, hy + 3);
      ctx.beginPath();
      ctx.moveTo(-204 * scale, hy);
      ctx.lineTo(-196 * scale, hy);
      ctx.stroke();
    }

    // Ground
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-230 * scale, groundY, 460 * scale, 10 * scale);
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.strokeRect(-230 * scale, groundY, 460 * scale, 10 * scale);

    // Ball
    const r = 16 * scale;
    const g = ctx.createRadialGradient(-r * 0.34, y - r * 0.34, r * 0.08, 0, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.3, '#a78bfa');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = '#8b5cf6';
    ctx.beginPath();
    ctx.arc(0, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, y - r * 0.34, r * 0.28, r * 0.15, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();

    // Bounce counter
    ctx.fillStyle = '#e9d5ff';
    ctx.font = `700 ${Math.max(12, 16 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(`SEKME ${b.bounceCount}`, 0, -230 * scale);
  } else if (exp === 'collision') {
    const c = eng.collision;
    const wallX = 150 * scale;
    const groundY = 120 * scale;
    const trackScale = 22 * scale; // px per meter
    const carX = -220 * scale + c.x * trackScale;

    // Track
    ctx.strokeStyle = 'rgba(148,163,184,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-240 * scale, groundY);
    ctx.lineTo(wallX + 40 * scale, groundY);
    ctx.stroke();

    // Wall (concrete)
    ctx.fillStyle = '#475569';
    ctx.fillRect(wallX, groundY - 160 * scale, 26 * scale, 160 * scale);
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(wallX, groundY - 160 * scale, 26 * scale, 160 * scale);
    ctx.fillStyle = 'rgba(148,163,184,0.5)';
    ctx.font = `${Math.max(8, 9 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('BETON', wallX + 13 * scale, groundY - 168 * scale);

    // Car (crumple zone compresses during impact)
    const crumpleFrac = c.phase === 'approach' ? 0 : Math.min(1, (c.x - 14) / c.crumpleM);
    const carLen = (90 - crumpleFrac * 34) * scale;
    const carH = 34 * scale;
    ctx.fillStyle = c.phase === 'crumple' ? '#dc2626' : '#2563eb';
    ctx.fillRect(carX - carLen, groundY - carH, carLen, carH);
    ctx.fillStyle = 'rgba(147,197,253,0.85)';
    ctx.fillRect(carX - carLen * 0.55, groundY - carH - 14 * scale, carLen * 0.4, 14 * scale);
    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(carX - carLen * 0.78, groundY - 4 * scale, 7 * scale, 0, Math.PI * 2);
    ctx.arc(carX - carLen * 0.22, groundY - 4 * scale, 7 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Speed label
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `700 ${Math.max(11, 13 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(
      c.phase === 'rest' ? 'DURDU' : `${c.speedKmh} km/h`,
      carX - carLen / 2,
      groundY - carH - 26 * scale
    );

    // Impact flash
    if (c.phase === 'crumple') {
      ctx.fillStyle = 'rgba(251,191,36,0.35)';
      ctx.beginPath();
      ctx.arc(wallX, groundY - carH / 2, 30 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Pendulum
    const p = eng.pendulum;
    const pivotY = -190 * scale;
    const L = p.lengthM * 150 * scale;
    const bx = Math.sin(p.angle) * L;
    const by = pivotY + Math.cos(p.angle) * L;

    // Support
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-160 * scale, pivotY - 16 * scale, 320 * scale, 16 * scale);
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.strokeRect(-160 * scale, pivotY - 16 * scale, 320 * scale, 16 * scale);

    // Vertical reference
    ctx.strokeStyle = 'rgba(148,163,184,0.15)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, pivotY);
    ctx.lineTo(0, pivotY + L + 30 * scale);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rod
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, pivotY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Bob
    const r = 20 * scale;
    const g = ctx.createRadialGradient(bx - r * 0.34, by - r * 0.34, r * 0.08, bx, by, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.3, '#f59e0b');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = g;
    ctx.fill();

    // Pivot
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, pivotY, 7 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Angle arc
    ctx.strokeStyle = 'rgba(245,158,11,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, pivotY, 50 * scale, Math.PI / 2 - Math.abs(p.angle), Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.font = `${Math.max(9, 10 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(`${((p.angle * 180) / Math.PI).toFixed(0)}°`, 0, pivotY + 66 * scale);
  }

  ctx.restore();
}

export default SimLoopModule;
