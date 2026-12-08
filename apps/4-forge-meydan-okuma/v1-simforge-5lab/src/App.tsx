import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StepForward,
  X,
} from 'lucide-react';
import {
  ARENA_SHAPES,
  BALL_STYLES,
  MACHINES,
  PALETTES,
  RAM_MATERIALS,
} from './data/catalog';
import { IndustrialRenderer } from './engine/industrialRenderer';
import { PhysicsWorld, scanViralSeed } from './engine/physics';
import { SimLoopEngine } from './engine/simloopEngine';
import { soundEngine } from './engine/soundEngine';
import { TimlEngine } from './engine/timlEngine';
import { FieldGuideModal } from './components/FieldGuideModal';
import { InspectorPanel } from './components/InspectorPanel';
import { MachineRail } from './components/MachineRail';
import { TelemetryStrip } from './components/TelemetryStrip';
import { TopBar } from './components/TopBar';
import {
  AspectMode,
  CrusherConfig,
  MachineDefinition,
  ModuleId,
  SeedCheckResult,
  SimLoopConfig,
  SimLoopExperimentId,
  SimulationTelemetry,
  TimlConfig,
} from './types/simulation';

const ASPECT_DIMS: Record<AspectMode, { w: number; h: number }> = {
  '9:16': { w: 540, h: 960 },
  '1:1': { w: 700, h: 700 },
  wide: { w: 960, h: 640 },
};

const INITIAL_CRUSHER: CrusherConfig = {
  machineId: 'nx-c-press',
  module: 'nexusboxlab',
  seed: 101,
  seedLocked: false,
  gravity: 560,
  machineSpeed: 1.08,
  restitution: 0.78,
  startBalls: 3,
  ballRadius: 9,
  splitFactor: 2,
  pinchStrictness: 0.85,
  crushCooldown: 0.44,
  autoPhysicalBurst: true,
  burstFillThreshold: 0.72,
  maxBallCap: 1800,
  ringStrength: 1.0,
  arenaShape: 'ring',
  ramMaterial: 'steel',
  ballStyle: 'glossy',
  palette: 'candy',
  backdrop: 'workshop',
  crushEffect: 'mixed',
  soundPreset: 'pop',
  machineAudio: true,
  showSquashGlow: true,
  showForceVectors: false,
  showOverlay: true,
  hookText: '700 topa ulaşabilecek mi?',
  targetQuestionCount: 700,
  watermarkText: '@simforgelab',
  customBallImage: null,
  customBackdropImage: null,
};

const INITIAL_TIML: TimlConfig = {
  mode: 'lite',
  pattern: 'bloom',
  marbleCount: 1200,
  petals: 5,
  bpm: 96,
  gravity: 9.81,
  tilt: 0.46,
  palette: 'ember',
  scale: 'pentatonic',
  soundEnabled: true,
  pixelPreset: 'heart',
  pixelText: 'AK',
  pixelImage: null,
  pixelSpeed: 1.0,
};

const INITIAL_SIMLOOP: SimLoopConfig = {
  experimentId: 'pulley',
  pulleyRopes: 12,
  pulleyEfficiency: 0.98,
  effortMass: 1,
  loadMass: 10,
  leftMass: 18,
  rightMass: 10,
  midMass: 6,
  pivotOffset: 0,
  bounceAngle: 37.5,
  bounceSpread: 0.01,
  bounceSpeed: 5,
  bounceDispersion: false,
  impactSpeedKmh: 120,
  crumpleZoneCm: 45,
  massRatio: 4,
  dropHeightM: 2.0,
};

const EMPTY_TELEMETRY: SimulationTelemetry = {
  ballCount: 3,
  totalCrushes: 0,
  pinchingNow: 0,
  packingRatio: 0,
  wallPressureBar: 0,
  ringIntegrity: 100,
  elapsedTime: 0,
  status: 'running',
  breachTime: null,
  breachBallCount: null,
  estimatedCapacity: 420,
  fps: 60,
  lastPinchType: 'HAZIR · SIKIŞMA BEKLENİYOR',
};

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('nexusboxlab');
  const [activeMachineId, setActiveMachineId] = useState<string>('nx-c-press');
  const [aspect, setAspect] = useState<AspectMode>('9:16');
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [leftMobileOpen, setLeftMobileOpen] = useState(false);
  const [rightMobileOpen, setRightMobileOpen] = useState(false);

  const [crusherConfig, setCrusherConfig] = useState<CrusherConfig>(INITIAL_CRUSHER);
  const [timlConfig, setTimlConfig] = useState<TimlConfig>(INITIAL_TIML);
  const [simloopConfig, setSimloopConfig] = useState<SimLoopConfig>(INITIAL_SIMLOOP);
  const [telemetry, setTelemetry] = useState<SimulationTelemetry>(EMPTY_TELEMETRY);

  const [isScanningSeed, setIsScanningSeed] = useState(false);
  const [seedReport, setSeedReport] = useState<SeedCheckResult | null>(null);

  // Live video recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);

  // Persistent engine refs (zero React re-renders per frame!)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const physicsRef = useRef<PhysicsWorld | null>(null);
  const rendererRef = useRef<IndustrialRenderer | null>(null);
  const timlRef = useRef<TimlEngine | null>(null);
  const simloopRef = useRef<SimLoopEngine | null>(null);

  const activeModuleRef = useRef<ModuleId>(activeModule);
  const pausedRef = useRef<boolean>(paused);
  const aspectRef = useRef<AspectMode>(aspect);

  activeModuleRef.current = activeModule;
  pausedRef.current = paused;
  aspectRef.current = aspect;

  const activeMachine = useMemo(
    () => MACHINES.find((m) => m.id === activeMachineId) ?? MACHINES[0],
    [activeMachineId]
  );

  // Lazily instantiate simulation engines once
  if (!physicsRef.current) {
    physicsRef.current = new PhysicsWorld(INITIAL_CRUSHER, 540, 960, false);
  }
  if (!rendererRef.current) {
    rendererRef.current = new IndustrialRenderer();
  }
  if (!timlRef.current) {
    timlRef.current = new TimlEngine(INITIAL_TIML);
  }
  if (!simloopRef.current) {
    simloopRef.current = new SimLoopEngine(INITIAL_SIMLOOP);
  }

  // Unlock Web Audio cleanly on first pointer interaction
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Sync crusherConfig into live PhysicsWorld
  useEffect(() => {
    physicsRef.current?.updateConfig(crusherConfig);
  }, [crusherConfig]);

  // Sync timlConfig into live TimlEngine
  useEffect(() => {
    timlRef.current?.updateConfig(timlConfig);
  }, [timlConfig]);

  // Sync simloopConfig into live SimLoopEngine
  useEffect(() => {
    simloopRef.current?.updateConfig(simloopConfig);
  }, [simloopConfig]);

  // Resize logical stage when aspect ratio changes
  useEffect(() => {
    const { w, h } = ASPECT_DIMS[aspect];
    if (physicsRef.current) {
      physicsRef.current.resizeStage(w, h, true);
      if (activeModule === 'nexusboxlab' || activeModule === 'splitworks' || activeModule === 'bimball') {
        physicsRef.current.reset(crusherConfig.seed);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aspect]);

  // Main 60 FPS high-DPI animation & physics loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let fpsFrames = 0;
    let fpsLast = lastTime;
    let currentFps = 60;
    let lastTelemetryPush = 0;

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      fpsFrames++;
      if (now - fpsLast >= 450) {
        currentFps = Math.round((fpsFrames * 1000) / (now - fpsLast));
        fpsFrames = 0;
        fpsLast = now;
      }

      const mod = activeModuleRef.current;
      const isPaused = pausedRef.current;
      const { w, h } = ASPECT_DIMS[aspectRef.current];
      const canvas = canvasRef.current;

      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(w * dpr);
        const targetH = Math.round(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          if (mod === 'thisismyai' && timlRef.current) {
            if (!isPaused) timlRef.current.step(rawDt);
            timlRef.current.render(ctx, w, h);
          } else if (mod === 'simlooplab' && simloopRef.current) {
            if (!isPaused) simloopRef.current.step(rawDt);
            simloopRef.current.render(ctx, w, h);
          } else if (physicsRef.current && rendererRef.current) {
            if (!isPaused) physicsRef.current.step(rawDt);
            rendererRef.current.render(ctx, physicsRef.current);
          }
        }
      }

      // Throttle React telemetry updates to ~15 Hz for buttery 60 FPS simulation
      if (now - lastTelemetryPush >= 65) {
        lastTelemetryPush = now;
        if (mod === 'thisismyai' && timlRef.current) {
          setTelemetry(timlRef.current.getTelemetry(currentFps, isPaused));
        } else if (mod === 'simlooplab' && simloopRef.current) {
          setTelemetry(simloopRef.current.getTelemetry(currentFps, isPaused));
        } else if (physicsRef.current) {
          setTelemetry(physicsRef.current.getTelemetry(currentFps, isPaused));
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleSelectMachine = useCallback((m: MachineDefinition) => {
    soundEngine.unlock();
    setActiveModule(m.module);
    setActiveMachineId(m.id);
    setPaused(false);
    setSeedReport(null);
    setLeftMobileOpen(false);

    if (m.module === 'thisismyai') {
      setTimlConfig((prev) => ({
        ...prev,
        mode: m.id === 'timl-pixel-me' ? 'pixel' : 'lite',
      }));
      return;
    }

    if (m.module === 'simlooplab') {
      const expMap: Record<string, SimLoopExperimentId> = {
        'sl-pulley': 'pulley',
        'sl-balance': 'balance',
        'sl-bounces': 'bounces',
        'sl-impact': 'impact',
        'sl-galileo': 'galileo',
      };
      setSimloopConfig((prev) => ({
        ...prev,
        experimentId: expMap[m.id] ?? 'pulley',
      }));
      return;
    }

    // Crusher / BimBall / Splitworks machine
    setCrusherConfig((prev) => {
      const nextSeed = prev.seedLocked ? prev.seed : m.id === 'sw-hydraulic-press' ? 101 : Math.floor(100 + Math.random() * 89000);
      const nextR = m.defaultBallRadius ?? prev.ballRadius;
      // Estimate smart default target question number scaled to ball radius
      const roughCap = Math.round(((Math.PI * 205 * 205 * 0.62) / (Math.PI * nextR * nextR)) / 50) * 50;
      return {
        ...prev,
        module: m.module,
        machineId: m.id,
        seed: nextSeed,
        arenaShape: m.defaultArena ?? 'ring',
        ballRadius: nextR,
        splitFactor: m.defaultSplitFactor ?? 2,
        startBalls: m.defaultStartBalls ?? 2,
        machineSpeed: m.defaultSpeed ?? 1.05,
        gravity: m.defaultGravity ?? 560,
        hookText: m.defaultQuestion ?? `${m.name} halkayı kaç topta kırar?`,
        targetQuestionCount: Math.max(100, roughCap),
      };
    });
  }, []);

  const handleSelectModule = useCallback(
    (mod: ModuleId) => {
      if (mod === activeModule) return;
      const first = MACHINES.find((m) => m.module === mod);
      if (first) handleSelectMachine(first);
    },
    [activeModule, handleSelectMachine]
  );

  const handleReset = useCallback(() => {
    soundEngine.unlock();
    setPaused(false);
    if (activeModule === 'thisismyai') {
      timlRef.current?.reset();
    } else if (activeModule === 'simlooplab') {
      simloopRef.current?.reset();
    } else if (physicsRef.current) {
      const nextSeed = crusherConfig.seedLocked
        ? crusherConfig.seed
        : Math.floor(100 + Math.random() * 89000);
      setCrusherConfig((prev) => ({ ...prev, seed: nextSeed }));
      physicsRef.current.reset(nextSeed);
    }
  }, [activeModule, crusherConfig.seed, crusherConfig.seedLocked]);

  const handleSingleStep = useCallback(() => {
    setPaused(true);
    if (activeModule === 'thisismyai') timlRef.current?.step(1 / 60);
    else if (activeModule === 'simlooplab') simloopRef.current?.step(1 / 60);
    else physicsRef.current?.step(1 / 60);
  }, [activeModule]);

  const handleRandomize = useCallback(() => {
    soundEngine.unlock();
    const list = MACHINES.filter((m) => m.module === activeModule);
    if (list.length === 0) return;
    const pick = list[Math.floor(Math.random() * list.length)];
    const arenaPick = ARENA_SHAPES[Math.floor(Math.random() * 6)].id; // clean industrial arenas
    const matPick = RAM_MATERIALS[Math.floor(Math.random() * RAM_MATERIALS.length)].id;
    const palPick = PALETTES[Math.floor(Math.random() * PALETTES.length)].id;
    const ballPool = BALL_STYLES.filter((b) => b.id !== 'image');
    const ballPick = ballPool[Math.floor(Math.random() * ballPool.length)].id;
    const nextSeed = Math.floor(100 + Math.random() * 89000);

    setActiveMachineId(pick.id);
    setPaused(false);
    setSeedReport(null);
    setCrusherConfig((prev) => ({
      ...prev,
      machineId: pick.id,
      seed: nextSeed,
      arenaShape: pick.kind === 'color-takeover' ? 'square' : pick.kind === 'ring-doubler' ? 'ring' : arenaPick,
      ramMaterial: matPick,
      palette: palPick,
      ballStyle: ballPick,
      ballRadius: pick.defaultBallRadius ?? 8.5,
      startBalls: pick.defaultStartBalls ?? 2,
      machineSpeed: pick.defaultSpeed ?? 1.08,
      gravity: pick.defaultGravity ?? 560,
      hookText: pick.defaultQuestion ?? `${pick.name} halkayı patlatabilir mi?`,
    }));
  }, [activeModule]);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleScanSeed = useCallback(() => {
    setIsScanningSeed(true);
    setTimeout(() => {
      try {
        const startSeed = Math.floor(100 + Math.random() * 80000);
        const report = scanViralSeed(crusherConfig, startSeed, 6);
        setSeedReport(report);
      } finally {
        setIsScanningSeed(false);
      }
    }, 30);
  }, [crusherConfig]);

  const handleApplySeedReport = useCallback((r: SeedCheckResult) => {
    setCrusherConfig((prev) => ({
      ...prev,
      seed: r.seed,
      seedLocked: true,
      targetQuestionCount: r.suggestedTarget,
      hookText: `${r.suggestedTarget.toLocaleString('tr-TR')} topa ulaşabilecek mi?`,
    }));
    physicsRef.current?.reset(r.seed);
    setPaused(false);
  }, []);

  // Drop ball safely inside arena when user clicks the canvas
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      soundEngine.unlock();
      if (activeModule === 'thisismyai' || activeModule === 'simlooplab') return;
      if (activeMachineId === 'bb-color-takeover' || activeMachineId === 'bb-growing-ball') return;
      const world = physicsRef.current;
      const canvas = canvasRef.current;
      if (!world || !canvas || world.breached) return;
      if (world.balls.length >= world.config.maxBallCap) return;

      const rect = canvas.getBoundingClientRect();
      const { w, h } = ASPECT_DIMS[aspect];
      const lx = ((e.clientX - rect.left) / rect.width) * w;
      const ly = ((e.clientY - rect.top) / rect.height) * h;
      const dist = Math.hypot(lx - world.cx, ly - world.cy);
      if (dist < world.arenaRadius - world.config.ballRadius - 4) {
        const pal = (PALETTES.find((p) => p.id === world.config.palette) ?? PALETTES[0]).colors;
        const ci = world.balls.length % pal.length;
        world.balls.push({
          id: Math.floor(Math.random() * 1e9),
          x: lx,
          y: ly,
          vx: (Math.random() - 0.5) * 120,
          vy: (Math.random() - 0.5) * 80,
          r: world.config.ballRadius,
          color: pal[ci],
          colorIndex: ci,
          emoji: '⚙️',
          angle: 0,
          omega: 2,
          crushCooldown: 0.28,
          strain: 0,
          squashAngle: 0,
          isPinched: false,
          birthFlash: 1,
          ramPush: 0,
          ramNx: 0,
          ramNy: 0,
          anchorPush: 0,
          anchorNx: 0,
          anchorNy: 0,
          neighborPen: 0,
          escapedInner: dist > (world.ringDoubler?.innerRadius ?? 9999),
        });
      }
    },
    [activeModule, activeMachineId, aspect]
  );

  // Live Canvas + Web Audio WebM Video Recorder
  const handleToggleRecord = useCallback(() => {
    soundEngine.unlock();
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      alert('Tarayıcınız canlı video kaydını (MediaRecorder) desteklemiyor.');
      return;
    }
    try {
      const videoStream = canvas.captureStream(60);
      const audioStream = soundEngine.getAudioStream();
      const tracks = [...videoStream.getVideoTracks()];
      if (audioStream) tracks.push(...audioStream.getAudioTracks());
      const combined = new MediaStream(tracks);

      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
          ? 'video/webm;codecs=vp8,opus'
          : 'video/webm';

      const rec = new MediaRecorder(combined, { mimeType: mime, videoBitsPerSecond: 6_500_000 });
      recChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        if (recTimerRef.current) window.clearInterval(recTimerRef.current);
        setIsRecording(false);
        setRecordingSeconds(0);
        const blob = new Blob(recChunksRef.current, { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `simforge_${activeMachineId}_seed${crusherConfig.seed}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      };
      rec.start(100);
      recorderRef.current = rec;
      setIsRecording(true);
      const start = performance.now();
      recTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((performance.now() - start) / 1000);
      }, 100);
    } catch {
      alert('Video kaydı başlatılamadı. Lütfen güncel Chrome veya Edge deneyin.');
    }
  }, [isRecording, activeMachineId, crusherConfig.seed]);

  // Keyboard shortcuts (Space: Play/Pause, R: Reset, M: Mute)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleReset, handleToggleMute]);

  const isCrusherModule =
    activeModule === 'nexusboxlab' || activeModule === 'splitworks' || activeModule === 'bimball';
  const dims = ASPECT_DIMS[aspect];

  return (
    <div className="h-screen w-screen flex flex-col bg-[#080a0d] text-[#e6eaf0] overflow-hidden">
      {/* Top 5-Module Command Bar */}
      <TopBar
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        aspect={aspect}
        onChangeAspect={setAspect}
        muted={muted}
        onToggleMute={handleToggleMute}
        isRecording={isRecording}
        recordingSeconds={recordingSeconds}
        onToggleRecord={handleToggleRecord}
        onOpenGuide={() => setGuideOpen(true)}
        onToggleLeftMobile={() => {
          setLeftMobileOpen((v) => !v);
          setRightMobileOpen(false);
        }}
        onToggleRightMobile={() => {
          setRightMobileOpen((v) => !v);
          setLeftMobileOpen(false);
        }}
      />

      {/* Main 3-Zone Single-Panel Cockpit */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Desktop Left Machine Selector Rail */}
        <div className="hidden lg:flex h-full">
          <MachineRail
            activeModule={activeModule}
            activeMachineId={activeMachineId}
            onSelectMachine={handleSelectMachine}
            onRandomize={handleRandomize}
          />
        </div>

        {/* Mobile Left Drawer */}
        {leftMobileOpen && (
          <div className="lg:hidden fixed inset-0 top-14 z-40 flex bg-black/60 backdrop-blur-xs">
            <div className="relative h-full">
              <MachineRail
                activeModule={activeModule}
                activeMachineId={activeMachineId}
                onSelectMachine={handleSelectMachine}
                onRandomize={handleRandomize}
              />
              <button
                type="button"
                onClick={() => setLeftMobileOpen(false)}
                className="absolute top-2.5 right-2.5 p-1 rounded bg-[#1c2330] text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1" onClick={() => setLeftMobileOpen(false)} />
          </div>
        )}

        {/* Center Hero Simulation Stage */}
        <main className="flex-1 min-w-0 h-full flex flex-col workshop-grid relative overflow-hidden">
          <TelemetryStrip
            module={activeModule}
            machineId={activeMachineId}
            telemetry={telemetry}
            fillThreshold={crusherConfig.burstFillThreshold}
          />

          {/* Centered responsive canvas container */}
          <div className="flex-1 min-h-0 p-2 sm:p-3 flex items-center justify-center relative overflow-hidden">
            <div
              className="relative max-h-full max-w-full rounded-[10px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.85)] border border-[#2c3648] bg-[#06080c]"
              style={{
                aspectRatio: `${dims.w} / ${dims.h}`,
                height: aspect === '9:16' ? '100%' : 'auto',
                width: aspect === 'wide' ? '100%' : 'auto',
              }}
            >
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                className={`w-full h-full block ${
                  isCrusherModule && activeMachineId !== 'bb-color-takeover' ? 'cursor-crosshair' : 'cursor-default'
                }`}
              />

              {/* Subtle REC badge inside viewport when recording */}
              {isRecording && (
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-600/90 text-white text-[10px] font-mono-num font-bold pointer-events-none">
                  <span className="w-1.5 h-1.5 rounded-full bg-white led-pulse" />
                  REC {recordingSeconds.toFixed(1)}s
                </div>
              )}

              {/* Subtle seed badge bottom-left corner (outside center watermark) */}
              {isCrusherModule && (
                <div className="absolute bottom-2 left-2.5 text-[9px] font-mono-num text-slate-400/65 pointer-events-none">
                  {activeMachine.code} · SEED #{crusherConfig.seed}
                </div>
              )}
            </div>
          </div>

          {/* Slim Floating Bottom Transport Control Deck */}
          <div className="shrink-0 h-12 px-3 border-t border-[#1f2633] bg-[#0b0e14]/95 flex items-center justify-between gap-2 select-none">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  setPaused((p) => !p);
                }}
                title="Oynat / Duraklat (Space)"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-semibold border transition-colors cursor-pointer ${
                  paused
                    ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white'
                    : 'bg-[#1a212e] hover:bg-[#232c3d] border-[#313d52] text-slate-100'
                }`}
              >
                {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{paused ? 'Başlat' : 'Duraklat'}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                title="Yeniden Başlat (R)"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs font-medium bg-[#141923] hover:bg-[#1e2635] border border-[#283244] text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Yeniden</span>
              </button>

              <button
                type="button"
                onClick={handleSingleStep}
                title="Tek Kare İlerle (Sıkışmayı kare kare incele)"
                className="p-1.5 rounded-[5px] bg-[#141923] hover:bg-[#1e2635] border border-[#283244] text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <StepForward className="w-3.5 h-3.5" />
              </button>

              {isCrusherModule && activeMachineId !== 'bb-color-takeover' && activeMachineId !== 'bb-growing-ball' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      physicsRef.current?.addBalls(10);
                    }}
                    title="Arenaya 10 yeni top bırak (veya sahneye tıklayın)"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] text-xs font-mono-num font-semibold bg-[#141923] hover:bg-[#1e2635] border border-[#283244] text-amber-300 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    10 Top
                  </button>
                  <button
                    type="button"
                    onClick={handleRandomize}
                    title="Rastgele makine ve stil"
                    className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] text-xs font-medium bg-[#141923] hover:bg-[#1e2635] border border-[#283244] text-slate-300 cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5 text-amber-400" />
                  </button>
                </>
              )}
            </div>

            {/* Live Last Verified Pinch Event Readout */}
            <div className="hidden md:flex items-center gap-2 text-[10px] font-mono-num text-slate-400 truncate">
              <span className="truncate text-slate-300">{telemetry.lastPinchType}</span>
              {isCrusherModule && activeMachineId !== 'bb-color-takeover' && (
                <span className="text-slate-600 hidden xl:inline">· Sahneye tıkla = +1 top</span>
              )}
            </div>
          </div>
        </main>

        {/* Desktop Right Precision Inspector Panel */}
        <div className="hidden lg:flex h-full">
          <InspectorPanel
            activeModule={activeModule}
            activeMachine={activeMachine}
            crusherConfig={crusherConfig}
            onChangeCrusher={(patch) => setCrusherConfig((prev) => ({ ...prev, ...patch }))}
            onAddBalls={(n) => {
              soundEngine.unlock();
              physicsRef.current?.addBalls(n);
            }}
            onForceBreach={() => {
              soundEngine.unlock();
              physicsRef.current?.forceBreach();
            }}
            onScanSeed={handleScanSeed}
            isScanningSeed={isScanningSeed}
            seedReport={seedReport}
            onApplySeedReport={handleApplySeedReport}
            timlConfig={timlConfig}
            onChangeTiml={(patch) => setTimlConfig((prev) => ({ ...prev, ...patch }))}
            simloopConfig={simloopConfig}
            onChangeSimloop={(patch) => setSimloopConfig((prev) => ({ ...prev, ...patch }))}
            onReset={handleReset}
          />
        </div>

        {/* Mobile Right Drawer */}
        {rightMobileOpen && (
          <div className="lg:hidden fixed inset-0 top-14 z-40 flex justify-end bg-black/60 backdrop-blur-xs">
            <div className="flex-1" onClick={() => setRightMobileOpen(false)} />
            <div className="relative h-full">
              <InspectorPanel
                activeModule={activeModule}
                activeMachine={activeMachine}
                crusherConfig={crusherConfig}
                onChangeCrusher={(patch) => setCrusherConfig((prev) => ({ ...prev, ...patch }))}
                onAddBalls={(n) => {
                  soundEngine.unlock();
                  physicsRef.current?.addBalls(n);
                }}
                onForceBreach={() => {
                  soundEngine.unlock();
                  physicsRef.current?.forceBreach();
                }}
                onScanSeed={handleScanSeed}
                isScanningSeed={isScanningSeed}
                seedReport={seedReport}
                onApplySeedReport={handleApplySeedReport}
                timlConfig={timlConfig}
                onChangeTiml={(patch) => setTimlConfig((prev) => ({ ...prev, ...patch }))}
                simloopConfig={simloopConfig}
                onChangeSimloop={(patch) => setSimloopConfig((prev) => ({ ...prev, ...patch }))}
                onReset={handleReset}
              />
              <button
                type="button"
                onClick={() => setRightMobileOpen(false)}
                className="absolute top-2.5 right-2.5 p-1 rounded bg-[#1c2330] text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Splitworks Field Guide + Caption Generator Modal */}
      <FieldGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        machine={activeMachine}
        telemetry={telemetry}
        hookText={crusherConfig.hookText}
      />
    </div>
  );
}

export default App;
