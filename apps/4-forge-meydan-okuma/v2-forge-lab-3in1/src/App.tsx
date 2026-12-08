import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LeftCatalog } from './components/LeftCatalog';
import { RightInspector } from './components/RightInspector';
import { ShatterBanner, TelemetryStrip, TransportDeck } from './components/TelemetryStrip';
import { TopBar } from './components/TopBar';
import { ALL_MACHINES } from './data/catalog';
import { IndustrialRenderer } from './engine/industrialRenderer';
import { PhysicsSimulation } from './engine/physicsEngine';
import { soundEngine } from './engine/soundEngine';
import { TimlSimulation } from './engine/timlEngine';
import {
  ArenaShapeId,
  LiveTelemetry,
  MachineId,
  ModuleId,
  NexusMachineId,
  SimConfig,
  SplitworksMachineId,
  TimlConfig,
  ViewportAspect,
} from './types/studio';

const INITIAL_SIM_CONFIG: SimConfig = {
  machineId: 'hydraulic_press',
  arenaShape: 'ring',
  ramMaterial: 'hazard_steel',
  ballStyle: 'glossy_candy',
  palette: 'candy',
  crushEffect: 'sparks',
  popSound: 'pop',
  backdrop: 'factory_bay',

  seed: 101,
  initialBalls: 2,
  splitFactor: 2,
  ballSizePreset: 'medium',
  ballRadius: 7.1,
  gravity: 460, // ~9.8 m/s^2 visually scaled to 212px steel drum
  machineSpeed: 1.0,
  restitution: 0.46,
  crushSensitivity: 1.0,
  wallStrength: 180,
  maxBallsCap: 2200,
  autoRestart: false,
  soundEnabled: true,
  showPinchVectors: false,
  showIndustrialGauges: true,

  showViralOverlay: true,
  headlineText: '{goal} topa ulaşabilir mi?',
  targetBallGoal: 600,
  watermark: '@forgelab',

  customBallImageUrl: null,
  customBackdropImageUrl: null,
};

const INITIAL_TIML_CONFIG: TimlConfig = {
  subMode: 'engine',
  loopId: 'ember_bloom',
  palette: 'ember',
  marbleCount: 1200,
  bpm: 96,
  petals: 5,
  gravityScale: 1.0,
  mirrorStage: false,
  industrialStage: true,
  overpressureMode: false,
  cameraTilt: 0.54,
  cameraYaw: 0.35,
  soundEnabled: true,
  pixelPreset: 'heart',
  pixelCustomText: 'AK',
  pixelCustomGrid: null,
  pixelLoopSpeed: 1.0,
  watermark: '@thisismy.labs',
  showOverlay: true,
};

const DEFAULT_TELEMETRY: LiveTelemetry = {
  ballCount: 2,
  totalCrushes: 0,
  pinchedCount: 0,
  elapsedSec: 0,
  fillRatio: 0,
  wallPressureMpa: 0,
  peakPressureMpa: 0,
  integrityPct: 100,
  boltsLost: 0,
  totalBolts: 28,
  cracksCount: 0,
  shattered: false,
  shatterTimeSec: null,
  shatterBallCount: null,
  fps: 60,
  statusLabel: 'STABİL',
  statusTone: 'normal',
};

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('splitworks');
  const [lastSplitMachine, setLastSplitMachine] = useState<SplitworksMachineId>('hydraulic_press');
  const [lastNexusMachine, setLastNexusMachine] = useState<NexusMachineId>('c_press');
  const [aspect, setAspect] = useState<ViewportAspect>('9:16');
  const [simConfig, setSimConfig] = useState<SimConfig>(INITIAL_SIM_CONFIG);
  const [timlConfig, setTimlConfig] = useState<TimlConfig>(INITIAL_TIML_CONFIG);
  const [isRunning, setIsRunning] = useState(true);
  const [timeScale, setTimeScale] = useState(1);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>(DEFAULT_TELEMETRY);
  const [leftMobileOpen, setLeftMobileOpen] = useState(false);
  const [rightMobileOpen, setRightMobileOpen] = useState(false);

  // Video recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Mutable engine refs (zero React re-render overhead inside 60 FPS loop!)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<PhysicsSimulation | null>(null);
  const rendererRef = useRef<IndustrialRenderer | null>(null);
  const timlRef = useRef<TimlSimulation | null>(null);

  const activeModuleRef = useRef(activeModule);
  const simConfigRef = useRef(simConfig);
  const timlConfigRef = useRef(timlConfig);
  const isRunningRef = useRef(isRunning);
  const timeScaleRef = useRef(timeScale);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef<number>(0);

  // 3D Orbit drag ref for ThisIsMyAI stage
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    activeModuleRef.current = activeModule;
  }, [activeModule]);
  useEffect(() => {
    simConfigRef.current = simConfig;
  }, [simConfig]);
  useEffect(() => {
    timlConfigRef.current = timlConfig;
  }, [timlConfig]);
  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);
  useEffect(() => {
    timeScaleRef.current = timeScale;
  }, [timeScale]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  // Unlock Web Audio cleanly on first interaction
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Initialize physics engines once
  if (!simRef.current) {
    simRef.current = new PhysicsSimulation(INITIAL_SIM_CONFIG);
  }
  if (!rendererRef.current) {
    rendererRef.current = new IndustrialRenderer();
  }
  if (!timlRef.current) {
    timlRef.current = new TimlSimulation(INITIAL_TIML_CONFIG);
  }

  const updateSimConfig = useCallback((patch: Partial<SimConfig>, resetRequired = false) => {
    setSimConfig((prev) => {
      const next = { ...prev, ...patch };
      simConfigRef.current = next;
      const sim = simRef.current;
      if (sim) {
        if (resetRequired) {
          sim.reset(next);
        } else {
          if (patch.palette !== undefined && patch.palette !== prev.palette) {
            sim.syncPalette(next);
          }
          if (patch.ballRadius !== undefined && patch.ballRadius !== prev.ballRadius) {
            sim.syncBallRadius(next.ballRadius);
          }
          if (patch.arenaShape !== undefined && patch.arenaShape !== prev.arenaShape) {
            sim.syncArenaShape(next);
          }
        }
      }
      return next;
    });
  }, []);

  const updateTimlConfig = useCallback((patch: Partial<TimlConfig>) => {
    setTimlConfig((prev) => {
      const next = { ...prev, ...patch };
      timlConfigRef.current = next;
      if (
        patch.subMode !== undefined ||
        patch.pixelPreset !== undefined ||
        patch.pixelCustomGrid !== undefined
      ) {
        timlRef.current?.reset(next);
      }
      return next;
    });
  }, []);

  const handleSelectModule = useCallback(
    (mod: ModuleId) => {
      soundEngine.unlock();
      setActiveModule(mod);
      if (mod === 'splitworks') {
        const meta = ALL_MACHINES.find((m) => m.id === lastSplitMachine);
        updateSimConfig(
          {
            machineId: lastSplitMachine,
            machineSpeed: meta?.defaultSpeed ?? 1.0,
            watermark: '@splitworks.lab',
          },
          true
        );
      } else if (mod === 'nexusboxlab') {
        const meta = ALL_MACHINES.find((m) => m.id === lastNexusMachine);
        updateSimConfig(
          {
            machineId: lastNexusMachine,
            machineSpeed: meta?.defaultSpeed ?? 1.0,
            watermark: '@nexusboxlab',
          },
          true
        );
      }
    },
    [lastSplitMachine, lastNexusMachine, updateSimConfig]
  );

  const handleSelectMachine = useCallback(
    (id: MachineId) => {
      soundEngine.unlock();
      const meta = ALL_MACHINES.find((m) => m.id === id);
      if (meta?.module === 'splitworks') {
        setLastSplitMachine(id as SplitworksMachineId);
      } else if (meta?.module === 'nexusboxlab') {
        setLastNexusMachine(id as NexusMachineId);
      }
      updateSimConfig(
        {
          machineId: id,
          machineSpeed: meta?.defaultSpeed ?? 1.0,
        },
        true
      );
      setIsRunning(true);
    },
    [updateSimConfig]
  );

  const handleSelectArena = useCallback(
    (shape: ArenaShapeId) => {
      soundEngine.unlock();
      updateSimConfig({ arenaShape: shape }, false);
    },
    [updateSimConfig]
  );

  const handleReset = useCallback(() => {
    soundEngine.unlock();
    if (activeModuleRef.current === 'thisismyai') {
      timlRef.current?.reset(timlConfigRef.current);
    } else {
      simRef.current?.reset(simConfigRef.current);
    }
    setIsRunning(true);
  }, []);

  const handleRandomSeed = useCallback(() => {
    soundEngine.unlock();
    const newSeed = Math.floor(100 + Math.random() * 89999);
    updateSimConfig({ seed: newSeed }, true);
    setIsRunning(true);
    showToast(`Yeni koşu başlatıldı · Seed #${newSeed}`);
  }, [updateSimConfig, showToast]);

  const handleStep = useCallback(() => {
    soundEngine.unlock();
    setIsRunning(false);
    isRunningRef.current = false;
    if (activeModuleRef.current === 'thisismyai') {
      timlRef.current?.step(1 / 60, timlConfigRef.current);
    } else {
      simRef.current?.step(1 / 60, simConfigRef.current);
    }
  }, []);

  const handleDropBall = useCallback(() => {
    soundEngine.unlock();
    if (activeModuleRef.current !== 'thisismyai') {
      simRef.current?.dropExtraBall(simConfigRef.current);
    }
  }, []);

  const handleToggleSound = useCallback(() => {
    soundEngine.unlock();
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      setSimConfig((s) => ({ ...s, soundEnabled: next }));
      setTimlConfig((t) => ({ ...t, soundEnabled: next }));
      return next;
    });
  }, []);

  // HD Video Recording (Canvas 60 FPS + live Web Audio track!)
  const handleToggleRecord = useCallback(() => {
    soundEngine.unlock();
    if (isRecording && mediaRecRef.current) {
      mediaRecRef.current.stop();
      setIsRecording(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      showToast('Tarayıcınız canlı video kaydını desteklemiyor.');
      return;
    }

    try {
      const videoStream = canvas.captureStream(60);
      const audioStream = soundEngine.getRecordingStream();
      const tracks = [...videoStream.getVideoTracks()];
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);

      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const rec = new MediaRecorder(combined, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 6_500_000,
      });

      recChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(recChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const label =
          activeModuleRef.current === 'thisismyai'
            ? `timl-${timlConfigRef.current.subMode}-${timlConfigRef.current.loopId}`
            : `${simConfigRef.current.machineId}-seed${simConfigRef.current.seed}`;
        a.href = url;
        a.download = `forgelab-${label}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast('Video indirildi (.webm · 60 FPS sesli)');
      };

      rec.start(250);
      mediaRecRef.current = rec;
      recStartRef.current = performance.now();
      setRecSeconds(0);
      setIsRecording(true);
      showToast('60 FPS sesli video kaydı başladı...');
    } catch {
      showToast('Video kaydı başlatılamadı.');
    }
  }, [isRecording, showToast]);

  // Update recording timer badge
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecSeconds((performance.now() - recStartRef.current) / 1000);
    }, 250);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Keyboard shortcuts (Space, R, B, V)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsRunning((r) => !r);
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      } else if (e.key === 'b' || e.key === 'B') {
        handleDropBall();
      } else if (e.key === 'v' || e.key === 'V') {
        updateSimConfig({ showPinchVectors: !simConfigRef.current.showPinchVectors });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleReset, handleDropBall, updateSimConfig]);

  // Canvas pointer interaction: click-to-drop ball in Splitworks/Nexus, drag-to-orbit in ThisIsMyAI!
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    soundEngine.unlock();
    if (activeModuleRef.current === 'thisismyai') {
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const w = rect.width;
    const h = rect.height;
    const isPortrait = h > w * 1.25;
    const minDim = Math.min(w, h);
    const scale = isPortrait ? (w * 0.87) / 500 : (minDim * 0.83) / 520;
    const cx = w * 0.5;
    const cy = h * (isPortrait ? 0.545 : 0.51);
    const wx = (px - cx) / scale;
    const wy = (py - cy) / scale;
    if (Math.hypot(wx, wy) < sim.arena.radius - 12 || sim.shattered) {
      sim.dropExtraBall(simConfigRef.current, wx, wy);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || activeModuleRef.current !== 'thisismyai') return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    setTimlConfig((prev) => {
      const next = {
        ...prev,
        cameraYaw: prev.cameraYaw + dx * 0.008,
        cameraTilt: Math.max(0.2, Math.min(1.28, prev.cameraTilt + dy * 0.006)),
      };
      timlConfigRef.current = next;
      return next;
    });
  };

  const handleCanvasPointerUp = () => {
    dragRef.current.active = false;
  };

  // Responsive sharp canvas sizing
  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      const wrap = stageWrapRef.current;
      if (!canvas || !wrap) return;
      const cw = wrap.clientWidth;
      const ch = wrap.clientHeight;
      if (cw <= 0 || ch <= 0) return;

      const pad = 16;
      const availW = Math.max(220, cw - pad * 2);
      const availH = Math.max(220, ch - pad * 2);

      let displayW = availW;
      let displayH = availH;

      if (aspect === '9:16') {
        const targetRatio = 9 / 16;
        if (availW / availH > targetRatio) {
          displayH = availH;
          displayW = Math.round(availH * targetRatio);
        } else {
          displayW = availW;
          displayH = Math.round(availW / targetRatio);
        }
      } else if (aspect === '1:1') {
        const side = Math.min(availW, availH);
        displayW = Math.round(side);
        displayH = Math.round(side);
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.style.width = `${displayW}px`;
      canvas.style.height = `${displayH}px`;
      canvas.width = Math.round(displayW * dpr);
      canvas.height = Math.round(displayH * dpr);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (stageWrapRef.current) ro.observe(stageWrapRef.current);
    window.addEventListener('resize', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [aspect]);

  // Main locked 60 FPS requestAnimationFrame simulation & render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let fpsFrames = 0;
    let fpsLast = lastTime;
    let currentFps = 60;
    let hudLast = lastTime;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      fpsFrames++;
      if (now - fpsLast >= 450) {
        currentFps = Math.round((fpsFrames * 1000) / (now - fpsLast));
        fpsFrames = 0;
        fpsLast = now;
      }

      const mod = activeModuleRef.current;
      const running = isRunningRef.current;
      const ts = timeScaleRef.current;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const logicalW = canvas.width / dpr;
      const logicalH = canvas.height / dpr;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (mod === 'thisismyai') {
        const timl = timlRef.current!;
        const tcfg = timlConfigRef.current;
        if (running) {
          timl.step(rawDt * ts, tcfg);
        }
        timl.render(ctx, logicalW, logicalH, tcfg);
      } else {
        const sim = simRef.current!;
        const scfg = simConfigRef.current;
        if (running) {
          sim.step((1 / 60) * ts * Math.min(1.5, rawDt * 60), scfg);
          if (scfg.autoRestart && sim.shattered && sim.shatterAge > 5.0) {
            const nextSeed = scfg.seed + 1;
            setSimConfig((prev) => {
              const nx = { ...prev, seed: nextSeed };
              simConfigRef.current = nx;
              sim.reset(nx);
              return nx;
            });
          }
        }
        rendererRef.current!.render(ctx, logicalW, logicalH, sim, scfg);
      }

      ctx.restore();

      // Throttle React telemetry updates to ~15Hz for buttery canvas frame pacing
      if (now - hudLast >= 68) {
        hudLast = now;
        if (mod === 'thisismyai') {
          setTelemetry(timlRef.current!.getTelemetry(currentFps, running, timlConfigRef.current));
        } else {
          setTelemetry(simRef.current!.getTelemetry(currentFps, running));
        }
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#090b0e] text-zinc-100">
      {/* Slim Top Header Bar with 3-Module Switcher */}
      <TopBar
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        aspect={aspect}
        onChangeAspect={setAspect}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        isRecording={isRecording}
        recSeconds={recSeconds}
        onToggleRecord={handleToggleRecord}
        fps={telemetry.fps}
        onToggleLeftMobile={() => {
          setLeftMobileOpen((v) => !v);
          setRightMobileOpen(false);
        }}
        onToggleRightMobile={() => {
          setRightMobileOpen((v) => !v);
          setLeftMobileOpen(false);
        }}
      />

      {/* Main 3-Column Industrial Studio Workspace */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Desktop Left Catalog */}
        <div className="hidden lg:flex h-full">
          <LeftCatalog
            activeModule={activeModule}
            selectedMachine={simConfig.machineId}
            onSelectMachine={handleSelectMachine}
            selectedArena={simConfig.arenaShape}
            onSelectArena={handleSelectArena}
            timlConfig={timlConfig}
            onChangeTiml={updateTimlConfig}
          />
        </div>

        {/* Mobile Left Slide-Over Drawer */}
        {leftMobileOpen && (
          <div className="lg:hidden fixed inset-0 top-[54px] z-40 flex">
            <LeftCatalog
              activeModule={activeModule}
              selectedMachine={simConfig.machineId}
              onSelectMachine={handleSelectMachine}
              selectedArena={simConfig.arenaShape}
              onSelectArena={handleSelectArena}
              timlConfig={timlConfig}
              onChangeTiml={updateTimlConfig}
              onCloseMobile={() => setLeftMobileOpen(false)}
            />
            <div
              className="flex-1 bg-black/60 backdrop-blur-[2px]"
              onClick={() => setLeftMobileOpen(false)}
            />
          </div>
        )}

        {/* Center Hero Simulation Stage */}
        <main className="flex-1 min-w-0 h-full flex flex-col relative overflow-hidden">
          <TelemetryStrip
            activeModule={activeModule}
            telemetry={telemetry}
            wallStrength={simConfig.wallStrength}
            targetGoal={simConfig.targetBallGoal}
          />

          <div
            ref={stageWrapRef}
            className="flex-1 min-h-0 w-full workshop-grid relative flex items-center justify-center overflow-hidden pb-11"
          >
            {/* Subtle corner steel frame around video viewport */}
            <div
              className={`relative rounded-lg overflow-hidden shadow-[0_20px_70px_rgba(0,0,0,0.88)] border transition-colors ${
                isRecording
                  ? 'border-red-500/80 ring-2 ring-red-500/25'
                  : telemetry.statusTone === 'critical'
                  ? 'border-red-500/50'
                  : 'border-white/[0.11]'
              }`}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className={`block touch-none ${
                  activeModule === 'thisismyai' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
                }`}
              />
            </div>

            {/* Subtle top-right hint pill on wide screens */}
            {activeModule !== 'thisismyai' && !telemetry.shattered && (
              <div className="hidden xl:flex items-center gap-1.5 absolute top-2.5 right-3 px-2 py-1 rounded bg-[#0c0f15]/75 border border-white/[0.06] font-mono-num text-[9.5px] text-zinc-500 pointer-events-none">
                <span>Tıkla: +Top</span>
                <span>·</span>
                <span>Space: Durdur</span>
                <span>·</span>
                <span>V: Kuvvet Okları</span>
              </div>
            )}

            {/* Post-explosion industrial failure telemetry card */}
            {activeModule !== 'thisismyai' && telemetry.shattered && (
              <ShatterBanner
                telemetry={telemetry}
                targetGoal={simConfig.targetBallGoal}
                seed={simConfig.seed}
                onReplay={handleReset}
                onNewSeed={handleRandomSeed}
              />
            )}

            {/* Floating bottom transport controls */}
            <TransportDeck
              isTiml={activeModule === 'thisismyai'}
              isRunning={isRunning}
              onToggleRun={() => {
                soundEngine.unlock();
                setIsRunning((r) => !r);
              }}
              onReset={handleReset}
              onStep={handleStep}
              onDropBall={handleDropBall}
              timeScale={timeScale}
              onChangeTimeScale={setTimeScale}
              showVectors={simConfig.showPinchVectors}
              onToggleVectors={() =>
                updateSimConfig({ showPinchVectors: !simConfig.showPinchVectors })
              }
            />

            {/* Ephemeral industrial toast notification */}
            {toast && (
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-md bg-zinc-900/95 border border-amber-500/45 text-amber-200 font-mono-num text-[11px] shadow-xl whitespace-nowrap">
                {toast}
              </div>
            )}
          </div>
        </main>

        {/* Desktop Right Precision Inspector */}
        <div className="hidden lg:flex h-full">
          <RightInspector
            activeModule={activeModule}
            simConfig={simConfig}
            onChangeSim={updateSimConfig}
            timlConfig={timlConfig}
            onChangeTiml={updateTimlConfig}
            onRandomSeed={handleRandomSeed}
            isRecording={isRecording}
            onToggleRecord={handleToggleRecord}
          />
        </div>

        {/* Mobile Right Slide-Over Drawer */}
        {rightMobileOpen && (
          <div className="lg:hidden fixed inset-0 top-[54px] z-40 flex justify-end">
            <div
              className="flex-1 bg-black/60 backdrop-blur-[2px]"
              onClick={() => setRightMobileOpen(false)}
            />
            <RightInspector
              activeModule={activeModule}
              simConfig={simConfig}
              onChangeSim={updateSimConfig}
              timlConfig={timlConfig}
              onChangeTiml={updateTimlConfig}
              onRandomSeed={handleRandomSeed}
              isRecording={isRecording}
              onToggleRecord={handleToggleRecord}
              onCloseMobile={() => setRightMobileOpen(false)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
