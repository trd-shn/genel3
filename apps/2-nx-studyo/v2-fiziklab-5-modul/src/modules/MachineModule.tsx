import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, LockOpen, Shuffle, Dices, Flame } from 'lucide-react';
import { BottomMachineStrip } from '../components/BottomMachineStrip';
import { ControlSidebar } from '../components/ControlSidebar';
import { MachineBlueprintIcon } from '../components/MachineBlueprintIcon';
import { PressureGauge } from '../components/PressureGauge';
import { BIMBALL_MODES, DEFAULT_CONFIG, MACHINES, SPLITWORKS_MACHINES } from '../data/catalog';
import { IndustrialAudioEngine } from '../engine/audioEngine';
import { renderSimulation } from '../engine/industrialRenderer';
import { PhysicsSimulation } from '../engine/physicsEngine';
import type { AspectMode, MachineId, SimConfig, SimTelemetry } from '../types/sim';
import type { ModuleId } from './modules';
import { useStage } from './useStage';

export interface ModuleProps {
  paused: boolean;
  aspectMode: AspectMode;
  recording: boolean;
  onRecordTick: (sec: number) => void;
  onRecordDone: (blob: Blob, moduleId: string) => void;
  registerCanvas: (c: HTMLCanvasElement | null) => void;
  registerAudio: (a: IndustrialAudioEngine | null) => void;
}

const VARIANT_DEFAULTS: Record<Exclude<ModuleId, 'marble' | 'simloop'>, Partial<SimConfig>> = {
  nexus: {},
  splitworks: {
    machine: 'sw-press',
    splitCount: 2,
    initialBallCount: 12,
    ballRadius: 13,
    ballSpeed: 470,
    gravity: 110,
    restitution: 0.94,
    ramSpeed: 2.2,
    speedUpPerSmash: 1.5,
    autoBurstFillPercent: 75,
    backdropStyle: 'pure-black',
    arenaWallStyle: 'bolted-steel',
    ramStyle: 'cat-hazard',
    ballColorTheme: 'rainbow',
    seed: 101,
    seedLocked: true,
    showQuestion: true,
    questionText: '2100’e ulaşacak mı?',
    questionTarget: 2100,
  },
  bimball: {
    machine: 'swing-crush',
    splitCount: 2,
    initialBallCount: 8,
    ballRadius: 13,
    ballSpeed: 420,
    gravity: 240,
    restitution: 0.88,
    ramSpeed: 1.9,
    speedUpPerSmash: 1.3,
    autoBurstFillPercent: 80,
    backdropStyle: 'dark-studio',
    ballColorTheme: 'cyber-neon',
    colorTakeover: true,
    seed: 777,
    seedLocked: false,
    showQuestion: true,
    questionText: '1024’e ulaşacak mı?',
    questionTarget: 1024,
  },
};

const VARIANT_MACHINES: Record<Exclude<ModuleId, 'marble' | 'simloop'>, MachineId[]> = {
  nexus: MACHINES.map((m) => m.id),
  splitworks: SPLITWORKS_MACHINES,
  bimball: BIMBALL_MODES,
};

const INITIAL_TELEMETRY: SimTelemetry = {
  seed: 101,
  ballCount: 6,
  crushedTotal: 0,
  fillPercent: 0,
  pressureBar: 0,
  wallStress: 0,
  currentSpeedMult: 1,
  elapsedSec: 0,
  fps: 60,
  phase: 'running',
  pinchedNow: 0,
  lastSmashForce: 0,
  machineStateLabel: 'HAZIR',
};

export const MachineModule: React.FC<ModuleProps & { variant: Exclude<ModuleId, 'marble' | 'simloop'> }> = (props) => {
  const { variant } = props;
  const machineIds = VARIANT_MACHINES[variant];

  const [config, setConfig] = useState<SimConfig>(() => ({
    ...DEFAULT_CONFIG,
    ...VARIANT_DEFAULTS[variant],
    machine: VARIANT_DEFAULTS[variant].machine ?? machineIds[0],
  }));
  const [telemetry, setTelemetry] = useState<SimTelemetry>(INITIAL_TELEMETRY);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const audioRef = useRef<IndustrialAudioEngine | null>(null);
  if (!audioRef.current) audioRef.current = new IndustrialAudioEngine();

  const simRef = useRef<PhysicsSimulation | null>(null);
  if (!simRef.current) {
    const audio = audioRef.current;
    const initial = {
      ...DEFAULT_CONFIG,
      ...VARIANT_DEFAULTS[variant],
      machine: (VARIANT_DEFAULTS[variant].machine ?? machineIds[0]) as MachineId,
    };
    simRef.current = new PhysicsSimulation(initial, {
      onBallCrush: (combo, speedMult, x, r) => audio.playPop(combo, speedMult, x, r),
      onMachineSlam: (intensity) => audio.playMachineSlam(intensity),
      onPressureCreak: (severity) => audio.playPressureCreak(severity),
      onArenaBurst: () => audio.playArenaBurst(),
    });
  }
  const sim = simRef.current;

  const viewRef = useRef({ cx: 300, cy: 300, worldScale: 1 });
  const assetsRef = useRef({ ballImage: null as HTMLImageElement | null, backdropImage: null as HTMLImageElement | null });

  // Register audio + sync config
  useEffect(() => {
    props.registerAudio(audioRef.current);
    return () => props.registerAudio(null);
  }, []);

  useEffect(() => {
    sim.updateConfig(config);
    audioRef.current?.updateSettings({
      muted: config.muted,
      volume: config.masterVolume,
      popSound: config.popSound,
      machineSounds: config.machineSounds,
    });
  }, [config, sim]);

  // Custom images
  useEffect(() => {
    if (!config.ballImageUrl) {
      assetsRef.current.ballImage = null;
      return;
    }
    const img = new Image();
    img.src = config.ballImageUrl;
    img.onload = () => {
      assetsRef.current.ballImage = img;
    };
  }, [config.ballImageUrl]);

  useEffect(() => {
    if (!config.backdropImageUrl) {
      assetsRef.current.backdropImage = null;
      return;
    }
    const img = new Image();
    img.src = config.backdropImageUrl;
    img.onload = () => {
      assetsRef.current.backdropImage = img;
    };
  }, [config.backdropImageUrl]);

  const patchConfig = useCallback((patch: Partial<SimConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  // Global control events from TopBar / keyboard
  useEffect(() => {
    const onControl = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      audioRef.current?.ensureUnlocked();
      if (action === 'reset') sim.reset();
      else if (action === 'step') sim.stepFrame();
      else if (action === 'add1') sim.addBurstOfBalls(1);
      else if (action === 'add15') sim.addBurstOfBalls(15);
      else if (action === 'burst') sim.triggerManualBurst();
      else if (action === 'debug') setConfig((p) => ({ ...p, showDebugNormals: !p.showDebugNormals }));
      else if (action === 'sidebar') setSidebarOpen((o) => !o);
      else if (action === 'mute') setConfig((p) => ({ ...p, muted: !p.muted }));
      else if (action === 'dice') {
        // BimBall/Splitworks: zar = random makine + random seed + reset
        const nextMachine = machineIds[(Math.random() * machineIds.length) | 0];
        setConfig((p) => ({ ...p, machine: nextMachine, seed: (Math.random() * 90000 + 10000) | 0, seedLocked: false }));
        setTimeout(() => sim.reset(), 0);
      }
    };
    window.addEventListener('nx-control', onControl);
    return () => window.removeEventListener('nx-control', onControl);
  }, [sim, machineIds]);

  const stage = useStage({
    sim: {
      stepFrame: () => sim.stepFrame(),
      reset: () => sim.reset(),
      render: (ctx, w, h) => {
        const t = renderSimulation(ctx, w, h, sim, assetsRef.current);
        viewRef.current = t;
      },
      getTelemetry: () => sim.getTelemetry(60) as unknown as Record<string, unknown>,
    },
    paused: props.paused,
    aspectMode: props.aspectMode,
    splitScreen: config.splitScreenPreview,
    recording: props.recording,
    onRecordTick: props.onRecordTick,
    onRecordDone: (blob) => props.onRecordDone(blob, variant),
    registerCanvas: props.registerCanvas,
    getAudioStream: () => audioRef.current?.getRecordingStream() ?? null,
    onTelemetry: (t) => setTelemetry(t as unknown as SimTelemetry),
    launch: {
      enabled: true,
      toWorld: (px, py) => {
        const { cx, cy, worldScale } = viewRef.current;
        return { x: (px - cx) / worldScale, y: (py - cy) / worldScale };
      },
      onLaunch: (start, vel) => {
        audioRef.current?.ensureUnlocked();
        sim.addManualBall(start.x, start.y, vel.x, vel.y);
      },
    },
  });

  const activeMeta = MACHINES.find((m) => m.id === config.machine) || MACHINES[0];

  const renderCompactSidebar = () => (
    <aside className="w-[300px] lg:w-[320px] shrink-0 bg-[#0c0f16] border-r border-[#1f2634] flex flex-col h-full overflow-hidden z-20">
      <div className="h-1 w-full hazard-bar opacity-75 shrink-0" />
      <div className="flex-1 overflow-y-auto industrial-scroll px-3 pb-5 pt-2">
        {/* Makine grid */}
        <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-amber-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
          {variant === 'splitworks' ? 'Makine Kiti — 8 Makine' : 'Studio Modları — 10 Mod'}
        </div>
        <div className="grid grid-cols-2 gap-1.5 mb-3">
          {machineIds.map((id) => {
            const m = MACHINES.find((mm) => mm.id === id)!;
            const active = config.machine === id;
            return (
              <button
                key={id}
                onClick={() => patchConfig({ machine: id })}
                className={`p-1.5 rounded-md border flex items-center gap-2 text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400/80 text-white'
                    : 'bg-[#121620] border-[#202736] text-slate-300 hover:bg-[#181f2d]'
                }`}
              >
                <MachineBlueprintIcon id={id} className={`w-6 h-6 shrink-0 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
                <div className="min-w-0 leading-tight">
                  <div className="text-[10.5px] font-display font-semibold truncate">{m.name}</div>
                  <div className="text-[8.5px] text-slate-400 truncate">{m.tonnage}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Seed / Run */}
        <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-cyan-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
          Run & Seed (her run benzersiz)
        </div>
        <div className="flex items-center gap-1.5 mb-2">
          <div className="flex-1 flex items-center gap-1.5 bg-[#090b10] border border-[#2a3346] rounded px-2 py-1.5">
            <Dices className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <input
              type="number"
              value={config.seed}
              onChange={(e) => patchConfig({ seed: parseInt(e.target.value || '0', 10) || 0 })}
              className="w-full bg-transparent text-xs font-mono-tech text-white outline-none"
              title="Seed — aynı seed birebir aynı run üretir"
            />
          </div>
          <button
            onClick={() => patchConfig({ seedLocked: !config.seedLocked })}
            title={config.seedLocked ? 'Seed kilitli: Restart aynı runu tekrar eder' : 'Seed açık: her restart yeni run'}
            className={`p-1.5 rounded border transition cursor-pointer ${
              config.seedLocked
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                : 'bg-[#121620] border-[#2a3242] text-slate-400 hover:text-white'
            }`}
          >
            {config.seedLocked ? <Lock className="w-3.5 h-3.5" /> : <LockOpen className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => {
              patchConfig({ seed: (Math.random() * 90000 + 10000) | 0, seedLocked: false });
              setTimeout(() => sim.reset(), 0);
            }}
            title="Yeni rastgele seed"
            className="p-1.5 rounded bg-[#121620] border border-[#2a3242] text-slate-300 hover:text-amber-400 transition cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => sim.reset()}
            className="px-2 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10.5px] font-bold transition cursor-pointer"
          >
            Restart
          </button>
        </div>
        <div className="text-[9.5px] text-slate-500 mb-3 font-mono-tech">
          seed {telemetry.seed} · {config.seedLocked ? 'KİLİTLİ (aynı run)' : 'rastgele'} · ezilen {telemetry.crushedTotal}
        </div>

        {/* Soru kancası */}
        <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-amber-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
          Soru Kancası (üst yazı)
        </div>
        <button
          onClick={() => patchConfig({ showQuestion: !config.showQuestion })}
          className={`w-full flex items-center justify-between px-2 py-1.5 rounded border mb-1.5 text-[11px] transition cursor-pointer ${
            config.showQuestion ? 'bg-amber-500/15 border-amber-400/60 text-amber-200' : 'bg-[#121620] border-[#202736] text-slate-300'
          }`}
        >
          <span>Soru + canlı sayaç göster</span>
          <span className={`w-7 h-4 rounded-full p-0.5 ${config.showQuestion ? 'bg-amber-500' : 'bg-[#262f40]'}`}>
            <span className={`block w-3 h-3 rounded-full bg-white transition-transform ${config.showQuestion ? 'translate-x-3' : ''}`} />
          </span>
        </button>
        {config.showQuestion && (
          <>
            <input
              type="text"
              value={config.questionText}
              onChange={(e) => patchConfig({ questionText: e.target.value })}
              placeholder="Örn: 2100’e ulaşacak mı?"
              className="w-full px-2 py-1.5 rounded bg-[#090b10] border border-[#2a3346] text-xs text-white outline-none mb-1.5"
            />
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] text-slate-400">Hedef:</span>
              <input
                type="number"
                value={config.questionTarget}
                onChange={(e) => patchConfig({ questionTarget: parseInt(e.target.value || '0', 10) })}
                className="w-24 px-2 py-1 rounded bg-[#090b10] border border-[#2a3346] text-xs font-mono-tech text-amber-300 outline-none"
              />
              <span className="text-[10px] text-slate-500 font-mono-tech">şu an: {telemetry.ballCount}</span>
            </div>
          </>
        )}

        {/* BimBall ekstra */}
        {variant === 'bimball' && (
          <>
            <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-pink-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
              BimBall Ekstraları
            </div>
            <button
              onClick={() => patchConfig({ colorTakeover: !config.colorTakeover })}
              className={`w-full flex items-center justify-between px-2 py-1.5 rounded border mb-1.5 text-[11px] transition cursor-pointer ${
                config.colorTakeover ? 'bg-pink-500/15 border-pink-400/60 text-pink-200' : 'bg-[#121620] border-[#202736] text-slate-300'
              }`}
            >
              <span>🎨 Color Takeover (duvar boyama)</span>
              <span className={`w-7 h-4 rounded-full p-0.5 ${config.colorTakeover ? 'bg-pink-500' : 'bg-[#262f40]'}`}>
                <span className={`block w-3 h-3 rounded-full bg-white transition-transform ${config.colorTakeover ? 'translate-x-3' : ''}`} />
              </span>
            </button>
            <button
              onClick={() => patchConfig({ ballStyle: config.ballStyle === 'emoji' ? 'glossy' : 'emoji' })}
              className={`w-full flex items-center justify-between px-2 py-1.5 rounded border mb-3 text-[11px] transition cursor-pointer ${
                config.ballStyle === 'emoji' ? 'bg-pink-500/15 border-pink-400/60 text-pink-200' : 'bg-[#121620] border-[#202736] text-slate-300'
              }`}
            >
              <span>😀 Emoji toplar</span>
              <span className={`w-7 h-4 rounded-full p-0.5 ${config.ballStyle === 'emoji' ? 'bg-pink-500' : 'bg-[#262f40]'}`}>
                <span className={`block w-3 h-3 rounded-full bg-white transition-transform ${config.ballStyle === 'emoji' ? 'translate-x-3' : ''}`} />
              </span>
            </button>
          </>
        )}

        {/* Hızlı toplar */}
        <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-emerald-400/90 border-b border-[#1f2634] pb-1.5 mb-2">
          Toplar & Fizik
        </div>
        <QuickSlider label="Çoğalma (ezince ×N)" value={config.splitCount} min={2} max={6} step={1} display={`×${config.splitCount}`} onChange={(splitCount) => patchConfig({ splitCount })} />
        <QuickSlider label="Başlangıç top" value={config.initialBallCount} min={1} max={20} step={1} display={`${config.initialBallCount}`} onChange={(initialBallCount) => patchConfig({ initialBallCount })} />
        <QuickSlider label="Top boyutu" value={config.ballRadius} min={8} max={26} step={1} display={`${config.ballRadius}px`} onChange={(ballRadius) => patchConfig({ ballRadius })} />
        <QuickSlider label="Top hızı" value={config.ballSpeed} min={140} max={720} step={10} display={`${config.ballSpeed}`} onChange={(ballSpeed) => patchConfig({ ballSpeed })} />
        <QuickSlider label="Yerçekimi" value={config.gravity} min={0} max={900} step={20} display={`${config.gravity}`} onChange={(gravity) => patchConfig({ gravity })} />
        <QuickSlider label="Makine hızı" value={config.ramSpeed} min={0.3} max={2.6} step={0.05} display={`${config.ramSpeed.toFixed(2)}x`} onChange={(ramSpeed) => patchConfig({ ramSpeed })} />
        <QuickSlider label="Her ezmede hızlanma" value={config.speedUpPerSmash} min={0} max={6} step={0.1} display={`+${config.speedUpPerSmash.toFixed(1)}%`} onChange={(speedUpPerSmash) => patchConfig({ speedUpPerSmash })} />

        <div className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-red-400/90 border-b border-[#1f2634] pb-1.5 mb-2 mt-3">
          Patlama Kuralı
        </div>
        <QuickSlider label="Sığmayınca patla eşiği" value={config.autoBurstFillPercent} min={68} max={99} step={1} display={`%${config.autoBurstFillPercent}`} onChange={(autoBurstFillPercent) => patchConfig({ autoBurstFillPercent, burstMode: 'auto-pressure' })} />
        <QuickSlider label="Patlama şiddeti" value={config.burstForce} min={0.6} max={2} step={0.05} display={`${config.burstForce.toFixed(2)}x`} onChange={(burstForce) => patchConfig({ burstForce })} />
        <button
          onClick={() => sim.triggerManualBurst()}
          disabled={telemetry.phase === 'bursting'}
          className="w-full mt-1 py-2 rounded bg-red-600/20 hover:bg-red-600/40 border border-red-500/45 text-red-300 text-[11px] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 transition cursor-pointer"
        >
          <Flame className="w-3.5 h-3.5" /> Platformu Şimdi Patlat (B)
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden">
      {sidebarOpen &&
        (variant === 'nexus' ? (
          <ControlSidebar
            config={config}
            onPatch={patchConfig}
            onApplyPreset={(patch) => {
              setConfig((prev) => ({ ...prev, ...patch }));
              setTimeout(() => sim.reset(), 0);
            }}
            onResetSim={() => sim.reset()}
            onPreviewSound={() => {
              audioRef.current?.ensureUnlocked();
              audioRef.current?.playPop(Math.floor(Math.random() * 8), 1, 0, config.ballRadius);
            }}
            recording={props.recording}
            onToggleRecord={() => {}}
          />
        ) : (
          renderCompactSidebar()
        ))}

      <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden bg-[#06080c]">
        <div
          ref={stage.stageRef}
          className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden"
        >
          <canvas
            ref={stage.canvasRef}
            onPointerDown={stage.onPointerDown}
            onPointerMove={stage.onPointerMove}
            onPointerUp={stage.onPointerUp}
            className={`block touch-none cursor-crosshair ${
              props.aspectMode !== 'studio'
                ? 'rounded-xl border-2 border-[#2a3346] shadow-[0_24px_80px_rgba(0,0,0,0.85)]'
                : ''
            }`}
          />

          {/* Status plate */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
            <div className="bg-[#0b0f17]/88 backdrop-blur-md border border-[#242c3c] rounded-md px-2.5 py-1.5 shadow-lg flex items-center gap-2.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  telemetry.phase === 'bursting'
                    ? 'bg-red-500 animate-pulse-fast shadow-[0_0_8px_#ef4444]'
                    : telemetry.phase === 'critical'
                    ? 'bg-amber-400 animate-pulse-fast shadow-[0_0_8px_#fbbf24]'
                    : props.paused
                    ? 'bg-slate-500'
                    : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                }`}
              />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-display font-bold text-xs text-white tracking-wide">
                    {activeMeta.name.toUpperCase()}
                  </span>
                  <span className="font-mono-tech text-[9px] px-1 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    {activeMeta.tonnage}
                  </span>
                  <span className="font-mono-tech text-[9px] px-1 py-0.2 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
                    seed {telemetry.seed}
                  </span>
                </div>
                <div
                  className={`font-mono-tech text-[9.5px] font-semibold tracking-wider mt-0.5 ${
                    telemetry.phase === 'bursting'
                      ? 'text-red-400'
                      : telemetry.phase === 'critical'
                      ? 'text-amber-300'
                      : 'text-slate-400'
                  }`}
                >
                  {props.paused ? 'DURAKLATILDI' : telemetry.machineStateLabel}
                </div>
              </div>
            </div>
          </div>

          {/* Pressure gauge */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10 hidden md:block">
            <PressureGauge
              telemetry={telemetry}
              config={config}
              onManualBurst={() => sim.triggerManualBurst()}
            />
          </div>

          {/* Hint */}
          <div className="pointer-events-none hidden sm:flex items-center gap-2 absolute bottom-2.5 left-3 text-[10px] font-mono-tech text-slate-400/75 bg-[#090c12]/70 px-2 py-1 rounded border border-[#1d2432]">
            <span>Tıkla & Sürükle: Top fırlat</span>
            <span className="text-slate-600">•</span>
            <span>Sıkışmadan patlamaz</span>
            {variant !== 'nexus' && (
              <>
                <span className="text-slate-600">•</span>
                <span>Zar: rastgele mod+seed</span>
              </>
            )}
          </div>
        </div>

        <BottomMachineStrip
          activeMachine={config.machine}
          onSelect={(id) => patchConfig({ machine: id })}
        />
      </div>
    </div>
  );
};

const QuickSlider: React.FC<{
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
      <span className="font-mono-tech text-amber-300 font-semibold">{display}</span>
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
