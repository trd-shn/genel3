import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, Pause, Play, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import {
  MARBLE_SHAPES,
  MarbleSimulation,
  PENTATONIC,
  type MarbleConfig,
  type MarbleMode,
  type MarbleShapeId,
} from '../engine/marbleEngine';

const DEFAULT_MARBLE_CONFIG: MarbleConfig = {
  mode: 'parabola',
  shape: 'cone',
  marbleCount: 1024,
  gravity: 980,
  flightTime: 1.6,
  launchRate: 220,
  trails: true,
  sound: true,
  volume: 0.6,
  colorTheme: 'rainbow',
  pixelImage: null,
};

export function MarbleModule() {
  const [config, setConfig] = useState<MarbleConfig>(DEFAULT_MARBLE_CONFIG);
  const [paused, setPaused] = useState(false);
  const [stats, setStats] = useState({ landed: 0, total: DEFAULT_MARBLE_CONFIG.marbleCount, cycle: 0, progress: 0 });

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<MarbleSimulation | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastNoteRef = useRef(0);
  const pausedRef = useRef(false);
  const imgInputRef = useRef<HTMLInputElement>(null);

  if (!simRef.current) {
    simRef.current = new MarbleSimulation(DEFAULT_MARBLE_CONFIG);
  }

  const playNote = useCallback(
    (noteIndex: number) => {
      if (!config.sound) return;
      const now = performance.now();
      if (now - lastNoteRef.current < 28) return;
      lastNoteRef.current = now;
      try {
        if (!audioCtxRef.current) {
          const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtxRef.current = new AC();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const t = ctx.currentTime;
        const freq = PENTATONIC[noteIndex % PENTATONIC.length];
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g = ctx.createGain();
        const g2 = ctx.createGain();
        osc.type = 'sine';
        osc2.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc2.frequency.setValueAtTime(freq * 4, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22 * config.volume, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        g2.gain.setValueAtTime(0.035 * config.volume, t);
        g2.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(g);
        osc2.connect(g2);
        g.connect(ctx.destination);
        g2.connect(ctx.destination);
        osc.start(t);
        osc2.start(t);
        osc.stop(t + 0.25);
        osc2.stop(t + 0.06);
      } catch {
        /* audio unavailable */
      }
    },
    [config.sound, config.volume]
  );

  useEffect(() => {
    if (simRef.current) {
      simRef.current.onLand = (noteIndex) => playNote(noteIndex);
    }
  }, [playNote]);

  useEffect(() => {
    simRef.current?.updateConfig(config);
  }, [config]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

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
      const sim = simRef.current;
      const canvas = canvasRef.current;
      if (!sim || !canvas) return;
      if (!pausedRef.current) sim.step(dt);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Studio backdrop
      const bg = ctx.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.5, Math.max(w, h) * 0.62);
      bg.addColorStop(0, '#101623');
      bg.addColorStop(0.6, '#0a0d15');
      bg.addColorStop(1, '#04050a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle grid
      ctx.strokeStyle = 'rgba(148,163,184,0.05)';
      ctx.lineWidth = 1;
      const step = 36;
      ctx.beginPath();
      for (let x = (w / 2) % step; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = (h / 2) % step; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      const cx = w / 2;
      const cy = h * 0.46;
      const scale = Math.min(w, h) / 620;

      // Emitter nozzle
      ctx.save();
      ctx.translate(cx, cy + 260 * scale);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.lineTo(10, -18);
      ctx.lineTo(-10, -18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, -18, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Ground line
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 260 * scale, cy + 260 * scale);
      ctx.lineTo(cx + 260 * scale, cy + 260 * scale);
      ctx.stroke();

      // Marbles
      for (const m of sim.marbles) {
        const x = cx + m.x * scale;
        const y = cy + m.y * scale;
        const r = m.r * scale;

        if (config.trails && m.trail.length > 1) {
          for (let i = 0; i < m.trail.length - 1; i++) {
            const tp = m.trail[i];
            const frac = (i + 1) / m.trail.length;
            ctx.globalAlpha = frac * 0.22;
            ctx.fillStyle = m.color;
            ctx.beginPath();
            ctx.arc(cx + tp.x * scale, cy + tp.y * scale, r * (0.4 + frac * 0.5), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        if (m.state === 'waiting') continue;

        const fade = m.state === 'landed' || m.state === 'settled' ? 1 : 0.95;
        ctx.globalAlpha = fade;
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.arc(x + 1, y + 2, r, 0, Math.PI * 2);
        ctx.fill();
        // Glossy sphere
        const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.34, r * 0.08, x, y, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.25, m.color);
        g.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = g;
        ctx.globalAlpha = fade * 0.9;
        ctx.fill();
        ctx.globalAlpha = fade;
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.ellipse(x - r * 0.3, y - r * 0.34, r * 0.28, r * 0.15, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      if (now - lastStats > 150) {
        lastStats = now;
        setStats({
          landed: sim.landedCount,
          total: sim.marbles.length,
          cycle: sim.cycleCount,
          progress: sim.progress,
        });
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [config.trails]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        // Sample image to a 32x32 grid
        const off = document.createElement('canvas');
        off.width = 32;
        off.height = 32;
        const octx = off.getContext('2d')!;
        octx.drawImage(img, 0, 0, 32, 32);
        const data = octx.getImageData(0, 0, 32, 32).data;
        const cells: { x: number; y: number }[] = [];
        const R = 200;
        for (let row = 0; row < 32; row++) {
          for (let col = 0; col < 32; col++) {
            const idx = (row * 32 + col) * 4;
            const alpha = data[idx + 3];
            const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
            if (alpha > 110 && lum > 60) {
              cells.push({
                x: (col - 16 + 0.5) * (2 * R) / 32,
                y: (row - 16 + 0.5) * (2 * R) / 32,
              });
            }
          }
        }
        if (cells.length > 0) {
          setConfig((c) => ({ ...c, mode: 'pixel', pixelImage: reader.result as string }));
          setTimeout(() => simRef.current?.setPixelImageCells(cells), 30);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const patch = (p: Partial<MarbleConfig>) => setConfig((c) => ({ ...c, ...p }));

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden">
      {/* Controls sidebar */}
      <aside className="w-[300px] shrink-0 bg-[#0c0f16] border-r border-[#1f2634] flex flex-col h-full overflow-hidden z-20">
        <div className="h-1 w-full bg-gradient-to-r from-cyan-400 to-blue-600 shrink-0" />
        <div className="flex-1 overflow-y-auto industrial-scroll px-3 pb-5">
          <div className="flex items-center justify-between pt-3 pb-1.5 border-b border-[#1f2634] mb-2">
            <span className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-cyan-300">
              ThisIsMyAI · Engine Lite
            </span>
            <span className="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-[#181e2a] text-slate-400 border border-[#252e40]">
              g = 9.81
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1 mb-3">
            {(
              [
                ['parabola', 'Parabolalar'],
                ['pixel', 'Pixel Me'],
              ] as [MarbleMode, string][]
            ).map(([m, lbl]) => (
              <button
                key={m}
                onClick={() => patch({ mode: m })}
                className={`py-1.5 px-2 rounded border text-[11px] font-medium transition cursor-pointer ${
                  config.mode === m
                    ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200 font-semibold'
                    : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-slate-400 mb-1.5">
            Şekil
          </div>
          <div className="grid grid-cols-3 gap-1 mb-3">
            {MARBLE_SHAPES.map((s) => (
              <button
                key={s.id}
                onClick={() => patch({ shape: s.id as MarbleShapeId })}
                className={`py-1.5 px-1 rounded border text-[10px] transition cursor-pointer truncate ${
                  config.shape === s.id
                    ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200 font-semibold'
                    : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>

          <div className="mb-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-300 font-medium">Misket Sayısı</span>
              <span className="font-mono-tech text-cyan-300 font-bold">{config.marbleCount}</span>
            </div>
            <input
              type="range"
              className="ind-slider"
              min={100}
              max={1600}
              step={50}
              value={config.marbleCount}
              onChange={(e) => patch({ marbleCount: parseInt(e.target.value) })}
            />
          </div>

          <div className="mb-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-300 font-medium">Yerçekimi (g)</span>
              <span className="font-mono-tech text-cyan-300 font-bold">{(config.gravity / 100).toFixed(1)} m/s²</span>
            </div>
            <input
              type="range"
              className="ind-slider"
              min={200}
              max={2400}
              step={20}
              value={config.gravity}
              onChange={(e) => patch({ gravity: parseInt(e.target.value) })}
            />
            <div className="flex gap-1 mt-1">
              {[
                ['Ay 1.62', 162],
                ['Dünya 9.81', 981],
                ['Jüpiter 24.8', 2480],
              ].map(([lbl, v]) => (
                <button
                  key={lbl}
                  onClick={() => patch({ gravity: v as number })}
                  className="text-[9px] px-1.5 py-0.5 rounded font-mono-tech border bg-[#141924] border-[#262f40] text-slate-400 hover:text-cyan-300 cursor-pointer"
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-300 font-medium">Uçuş Süresi</span>
              <span className="font-mono-tech text-cyan-300 font-bold">{config.flightTime.toFixed(1)} sn</span>
            </div>
            <input
              type="range"
              className="ind-slider"
              min={0.6}
              max={3.2}
              step={0.1}
              value={config.flightTime}
              onChange={(e) => patch({ flightTime: parseFloat(e.target.value) })}
            />
          </div>

          <div className="mb-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-300 font-medium">Fırlatma Hızı</span>
              <span className="font-mono-tech text-cyan-300 font-bold">{config.launchRate}/sn</span>
            </div>
            <input
              type="range"
              className="ind-slider"
              min={20}
              max={600}
              step={10}
              value={config.launchRate}
              onChange={(e) => patch({ launchRate: parseInt(e.target.value) })}
            />
          </div>

          <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-slate-400 mb-1.5">
            Renk Teması
          </div>
          <div className="grid grid-cols-3 gap-1 mb-3">
            {(
              [
                ['rainbow', 'Gökkuşağı'],
                ['ocean', 'Okyanus'],
                ['lava', 'Lav'],
                ['pastel', 'Pastel'],
                ['chrome', 'Krom'],
                ['gold', 'Altın'],
              ] as [MarbleConfig['colorTheme'], string][]
            ).map(([id, lbl]) => (
              <button
                key={id}
                onClick={() => patch({ colorTheme: id })}
                className={`py-1.5 px-1 rounded border text-[10px] transition cursor-pointer ${
                  config.colorTheme === id
                    ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200 font-semibold'
                    : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-slate-400 mb-1.5">
            Pixel Me · Fotoğraf Yükle
          </div>
          <input ref={imgInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          <div className="flex gap-1.5 mb-3">
            <button
              onClick={() => imgInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded bg-[#161c28] hover:bg-[#1e2636] border border-dashed border-[#3b4760] text-[11px] text-slate-200 transition cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-cyan-300" />
              <span>{config.pixelImage ? 'Fotoğrafı Değiştir' : 'Fotoğrafı Misket Yap'}</span>
            </button>
            {config.pixelImage && (
              <button
                onClick={() => patch({ pixelImage: null })}
                className="p-2 rounded bg-red-500/15 border border-red-500/40 text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between bg-[#121620] border border-[#202736] rounded px-2 py-1.5 mb-1.5">
            <span className="text-[11px] text-slate-200 font-medium">İzler (Trails)</span>
            <button
              onClick={() => patch({ trails: !config.trails })}
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors cursor-pointer ${config.trails ? 'bg-cyan-500' : 'bg-[#262f40]'}`}
            >
              <div className={`w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${config.trails ? 'translate-x-3.5' : ''}`} />
            </button>
          </div>
          <div className="flex items-center justify-between bg-[#121620] border border-[#202736] rounded px-2 py-1.5 mb-1.5">
            <span className="text-[11px] text-slate-200 font-medium">İniş Notaları</span>
            <button
              onClick={() => patch({ sound: !config.sound })}
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors cursor-pointer ${config.sound ? 'bg-cyan-500' : 'bg-[#262f40]'}`}
            >
              <div className={`w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${config.sound ? 'translate-x-3.5' : ''}`} />
            </button>
          </div>
          <div className="mb-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-300 font-medium">Ses Seviyesi</span>
              <span className="font-mono-tech text-cyan-300 font-bold">{Math.round(config.volume * 100)}%</span>
            </div>
            <input
              type="range"
              className="ind-slider"
              min={0}
              max={1}
              step={0.05}
              value={config.volume}
              onChange={(e) => patch({ volume: parseFloat(e.target.value) })}
            />
          </div>

          <p className="text-[10px] text-slate-500 leading-relaxed mt-2">
            Her misket gerçek parabol uçuş yapar: zamanlama, şekli çizer. Her iniş pentatonik bir nota çalar — duyduğun şey simülasyonun kendisi.
          </p>
        </div>
      </aside>

      {/* Stage */}
      <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden bg-[#06080c]">
        <div ref={stageRef} className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden">
          <canvas ref={canvasRef} className="block" />

          {/* Top-left status */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
            <div className="bg-[#0b0f17]/88 backdrop-blur-md border border-[#242c3c] rounded-md px-2.5 py-1.5 shadow-lg">
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${paused ? 'bg-slate-500' : 'bg-cyan-300 shadow-[0_0_8px_#22d3ee]'}`} />
                <span className="font-display font-bold text-xs text-white tracking-wide">
                  {MARBLE_SHAPES.find((s) => s.id === config.shape)?.name.toUpperCase()}
                </span>
                <span className="font-mono-tech text-[9px] px-1 py-0.2 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {config.mode === 'parabola' ? 'PARABOL' : 'PIXEL ME'}
                </span>
              </div>
              <div className="font-mono-tech text-[9.5px] text-slate-400 mt-0.5">
                {stats.landed}/{stats.total} indi · Tur {stats.cycle + 1}
              </div>
              <div className="w-40 h-1.5 bg-white/10 rounded-full mt-1 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-150"
                  style={{ width: `${Math.round(stats.progress * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Transport */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-[#0b0f17]/90 backdrop-blur-md border border-[#242c3c] rounded-md px-1.5 py-1 shadow-lg">
            <button
              onClick={() => setPaused((p) => !p)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                paused ? 'bg-cyan-500 text-slate-950' : 'bg-[#1e2533] text-slate-100 hover:bg-[#2a3346]'
              }`}
            >
              {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
              {paused ? 'Başlat' : 'Duraklat'}
            </button>
            <button
              onClick={() => simRef.current?.reset()}
              className="p-1.5 rounded text-slate-300 hover:bg-[#232b3b] cursor-pointer"
              title="Yeniden Başlat"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => patch({ sound: !config.sound })}
              className={`p-1.5 rounded cursor-pointer ${config.sound ? 'text-cyan-300' : 'text-red-400'}`}
              title="Ses"
            >
              {config.sound ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="pointer-events-none hidden sm:block absolute bottom-2.5 left-3 text-[10px] font-mono-tech text-slate-400/75 bg-[#090c12]/70 px-2 py-1 rounded border border-[#1d2432]">
            Gerçek yerçekimi · Zamanlama şekli çizer · Her iniş bir nota
          </div>
        </div>
      </div>
    </div>
  );
}

export default MarbleModule;
