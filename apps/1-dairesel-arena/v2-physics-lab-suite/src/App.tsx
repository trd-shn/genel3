import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { TimlControlPanel } from './components/TimlControlPanel';
import { TopBar } from './components/TopBar';
import { TransportDock } from './components/TransportDock';
import { SoundEngine } from './sim/audio';
import {
  DEFAULT_CONFIG,
  DEFAULT_SPLITWORKS_CONFIG,
  DEFAULT_TIML_CONFIG,
  getMachineMeta,
  MACHINES,
  PIXEL_PRESETS,
  SPLITWORKS_MACHINES,
  TIML_LOOPS,
} from './sim/catalog';
import { PhysicsWorld } from './sim/physics';
import { IndustrialRenderer } from './sim/renderer';
import { TimlEngine } from './sim/timlEngine';
import {
  AppModule,
  AspectMode,
  MachineId,
  PopSoundId,
  SimConfig,
  SimTelemetry,
  TimlConfig,
  TimlInstrumentId,
  TimlLoopId,
  TimlTelemetry,
} from './sim/types';

const INIT_SIM_TELEMETRY: SimTelemetry = {
  ballCount: DEFAULT_CONFIG.initialBalls,
  totalCrushed: 0,
  peakBalls: DEFAULT_CONFIG.initialBalls,
  pressureBar: 28,
  fillPercent: 0,
  integrityPercent: 100,
  elapsedTime: 0,
  breached: false,
  breachTime: 0,
  crushingNow: 0,
  effectiveSpeed: 1,
  fps: 60,
  lastPopCascade: 0,
};

const INIT_TIML_TELEMETRY: TimlTelemetry = {
  activeMarbles: DEFAULT_TIML_CONFIG.marbleCount,
  generation: 0,
  maxGenerations: 0,
  landingsPerSec: 0,
  loopProgress: 0,
  elapsedTime: 0,
  bpm: DEFAULT_TIML_CONFIG.bpm,
  fps: 60,
  phaseLabel: '9.81 m/s² LOOP',
};

export function App() {
  const [activeModule, setActiveModule] = useState<AppModule>('nexusboxlab');
  const [aspectMode, setAspectMode] = useState<AspectMode>('wide');

  const [nexusConfig, setNexusConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const [swConfig, setSwConfig] = useState<SimConfig>(DEFAULT_SPLITWORKS_CONFIG);
  const [timlConfig, setTimlConfig] = useState<TimlConfig>(DEFAULT_TIML_CONFIG);

  const [simTelemetry, setSimTelemetry] = useState<SimTelemetry>(INIT_SIM_TELEMETRY);
  const [timlTelemetry, setTimlTelemetry] = useState<TimlTelemetry>(INIT_TIML_TELEMETRY);

  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState(1);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Persistent engine singletons (each module preserves its live state when switching tabs!)
  const soundRef = useRef<SoundEngine | null>(null);
  const nexusWorldRef = useRef<PhysicsWorld | null>(null);
  const swWorldRef = useRef<PhysicsWorld | null>(null);
  const rendererRef = useRef<IndustrialRenderer | null>(null);
  const timlRef = useRef<TimlEngine | null>(null);

  if (!soundRef.current) soundRef.current = new SoundEngine();
  if (!nexusWorldRef.current) nexusWorldRef.current = new PhysicsWorld(DEFAULT_CONFIG, soundRef.current);
  if (!swWorldRef.current) swWorldRef.current = new PhysicsWorld(DEFAULT_SPLITWORKS_CONFIG, soundRef.current);
  if (!rendererRef.current) rendererRef.current = new IndustrialRenderer();
  if (!timlRef.current) timlRef.current = new TimlEngine(DEFAULT_TIML_CONFIG, soundRef.current);

  // Refs synced for lock-free 60fps loop
  const moduleRef = useRef<AppModule>(activeModule);
  const aspectRef = useRef<AspectMode>(aspectMode);
  const pausedRef = useRef(paused);
  const timeScaleRef = useRef(timeScale);
  const nexusCfgRef = useRef(nexusConfig);
  const swCfgRef = useRef(swConfig);
  const timlCfgRef = useRef(timlConfig);
  const canvasSizeRef = useRef({ w: 800, h: 600 });

  // TIML 3D drag-orbit tracking
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  // MediaRecorder refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);

  moduleRef.current = activeModule;
  aspectRef.current = aspectMode;
  pausedRef.current = paused;
  timeScaleRef.current = timeScale;
  nexusCfgRef.current = nexusConfig;
  swCfgRef.current = swConfig;
  timlCfgRef.current = timlConfig;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const syncAudioForModule = useCallback((mod: AppModule) => {
    const s = soundRef.current;
    if (!s) return;
    if (mod === 'timl') {
      const c = timlCfgRef.current;
      s.setSettings(c.soundEnabled, c.soundVolume, false);
    } else if (mod === 'splitworks') {
      const c = swCfgRef.current;
      s.setSettings(c.soundEnabled, c.soundVolume, c.machineSounds);
    } else {
      const c = nexusCfgRef.current;
      s.setSettings(c.soundEnabled, c.soundVolume, c.machineSounds);
    }
  }, []);

  const unlockAudio = useCallback(() => {
    soundRef.current?.unlock();
    syncAudioForModule(moduleRef.current);
  }, [syncAudioForModule]);

  // Herhangi bir dokunuşta sesi aç (hub'dan gelen dokunuşlar dahil)
  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    return () => window.removeEventListener('pointerdown', unlockAudio);
  }, [unlockAudio]);

  const handleSelectModule = useCallback(
    (mod: AppModule) => {
      unlockAudio();
      setActiveModule(mod);
      moduleRef.current = mod;
      setPaused(false);
      syncAudioForModule(mod);
    },
    [syncAudioForModule, unlockAudio]
  );

  // ---- Config updaters ----
  const updateNexusConfig = useCallback(
    (patch: Partial<SimConfig>) => {
      unlockAudio();
      setNexusConfig((prev) => {
        const next = { ...prev, ...patch };
        nexusWorldRef.current?.updateConfig(next);
        return next;
      });
    },
    [unlockAudio]
  );

  const updateSwConfig = useCallback(
    (patch: Partial<SimConfig>) => {
      unlockAudio();
      setSwConfig((prev) => {
        const next = { ...prev, ...patch };
        swWorldRef.current?.updateConfig(next);
        return next;
      });
    },
    [unlockAudio]
  );

  const updateTimlConfig = useCallback(
    (patch: Partial<TimlConfig>) => {
      unlockAudio();
      setTimlConfig((prev) => {
        const next = { ...prev, ...patch };
        timlRef.current?.updateConfig(next);
        return next;
      });
    },
    [unlockAudio]
  );

  const handleSelectMachine = useCallback(
    (source: 'nexusboxlab' | 'splitworks', id: MachineId, applyRecommended: boolean) => {
      unlockAudio();
      const meta = getMachineMeta(id);
      if (source === 'splitworks') {
        setSwConfig((prev) => {
          const next: SimConfig = {
            ...prev,
            machineId: id,
            ...(applyRecommended
              ? {
                  arenaShape: meta.recommendedShape,
                  gravity: meta.recommendedGravity,
                  machineSpeed: meta.recommendedSpeed,
                  hookQuestion: meta.defaultQuestion ?? `${prev.hookTargetCount} topa ulaşabilir mi?`,
                }
              : {}),
          };
          swWorldRef.current?.updateConfig(next);
          return next;
        });
      } else {
        setNexusConfig((prev) => {
          const next: SimConfig = {
            ...prev,
            machineId: id,
            ...(applyRecommended
              ? {
                  arenaShape: meta.recommendedShape,
                  gravity: meta.recommendedGravity,
                  machineSpeed: meta.recommendedSpeed,
                }
              : {}),
          };
          nexusWorldRef.current?.updateConfig(next);
          return next;
        });
      }
      setPaused(false);
    },
    [unlockAudio]
  );

  const handleRerollSeed = useCallback(() => {
    unlockAudio();
    const newSeed = Math.floor(100 + Math.random() * 98900);
    setSwConfig((prev) => {
      const next = { ...prev, seed: newSeed, useSeed: true };
      if (swWorldRef.current) {
        swWorldRef.current.config = next;
        swWorldRef.current.reset();
      }
      return next;
    });
    setPaused(false);
    showToast(`Yeni Splitworks Seed #${newSeed}`);
  }, [showToast, unlockAudio]);

  const handleSelectTimlLoop = useCallback(
    (id: TimlLoopId) => {
      unlockAudio();
      const meta = TIML_LOOPS.find((l) => l.id === id) ?? TIML_LOOPS[0];
      updateTimlConfig({
        subMode: 'engine-lite',
        loopId: id,
        paletteId: meta.defaultPalette,
        bpm: meta.defaultBpm,
        petals: meta.defaultPetals,
        mirrorStage: meta.defaultMirror,
        cameraTilt: meta.defaultTilt,
      });
      setPaused(false);
    },
    [unlockAudio, updateTimlConfig]
  );

  const handleResetTimlCamera = useCallback(() => {
    const isPixel = timlCfgRef.current.subMode === 'pixel-me';
    updateTimlConfig({
      cameraYaw: 0,
      cameraTilt: isPixel ? 0.96 : 0.62,
      autoOrbit: !isPixel,
    });
    timlRef.current?.reset();
  }, [updateTimlConfig]);

  const handleCycleItem = useCallback(
    (dir: -1 | 1) => {
      const mod = moduleRef.current;
      if (mod === 'nexusboxlab') {
        const idx = MACHINES.findIndex((m) => m.id === nexusCfgRef.current.machineId);
        handleSelectMachine('nexusboxlab', MACHINES[(idx + dir + MACHINES.length) % MACHINES.length].id, true);
      } else if (mod === 'splitworks') {
        const idx = SPLITWORKS_MACHINES.findIndex((m) => m.id === swCfgRef.current.machineId);
        handleSelectMachine(
          'splitworks',
          SPLITWORKS_MACHINES[(idx + dir + SPLITWORKS_MACHINES.length) % SPLITWORKS_MACHINES.length].id,
          true
        );
      } else {
        if (timlCfgRef.current.subMode === 'pixel-me') {
          const idx = PIXEL_PRESETS.findIndex((p) => p.id === timlCfgRef.current.pixelPreset);
          const next = PIXEL_PRESETS[(idx + dir + PIXEL_PRESETS.length) % PIXEL_PRESETS.length];
          updateTimlConfig({ pixelPreset: next.id });
        } else {
          const idx = TIML_LOOPS.findIndex((l) => l.id === timlCfgRef.current.loopId);
          handleSelectTimlLoop(TIML_LOOPS[(idx + dir + TIML_LOOPS.length) % TIML_LOOPS.length].id);
        }
      }
    },
    [handleSelectMachine, handleSelectTimlLoop, updateTimlConfig]
  );

  const getActiveSimWorld = () =>
    moduleRef.current === 'splitworks' ? swWorldRef.current : nexusWorldRef.current;

  const handleReset = useCallback(() => {
    unlockAudio();
    if (moduleRef.current === 'timl') {
      timlRef.current?.reset();
    } else {
      getActiveSimWorld()?.reset();
    }
    setPaused(false);
  }, [unlockAudio]);

  const handleStepOnce = useCallback(() => {
    unlockAudio();
    if (moduleRef.current === 'timl') return;
    setPaused(true);
    getActiveSimWorld()?.step(1 / 60, 0.75);
  }, [unlockAudio]);

  const handleDropBurst = useCallback(() => {
    unlockAudio();
    if (moduleRef.current === 'timl') return;
    const w = getActiveSimWorld();
    if (!w || w.breached) return;
    w.spawnBallsAt((Math.random() - 0.5) * 40, -w.arena.radius * 0.14, 5);
  }, [unlockAudio]);

  const handleTriggerBreach = useCallback(() => {
    unlockAudio();
    if (moduleRef.current === 'timl') return;
    getActiveSimWorld()?.triggerBreach();
  }, [unlockAudio]);

  const handleToggleSound = useCallback(() => {
    const mod = moduleRef.current;
    if (mod === 'timl') updateTimlConfig({ soundEnabled: !timlCfgRef.current.soundEnabled });
    else if (mod === 'splitworks') updateSwConfig({ soundEnabled: !swCfgRef.current.soundEnabled });
    else updateNexusConfig({ soundEnabled: !nexusCfgRef.current.soundEnabled });
  }, [updateNexusConfig, updateSwConfig, updateTimlConfig]);

  const handlePreviewPopSound = useCallback(
    (snd: PopSoundId) => {
      unlockAudio();
      soundRef.current?.playPop(snd, 0);
    },
    [unlockAudio]
  );

  const handlePreviewInstrument = useCallback(
    (inst: TimlInstrumentId) => {
      unlockAudio();
      [261.63, 329.63, 392.0].forEach((f, i) => {
        window.setTimeout(() => {
          soundRef.current?.playMarbleNote(f, inst, 0.65, true);
        }, i * 65);
      });
    },
    [unlockAudio]
  );

  const handleToggleRecord = useCallback(() => {
    unlockAudio();
    const active = mediaRecorderRef.current;
    if (active && active.state === 'recording') {
      active.stop();
      setIsRecording(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      showToast('Bu tarayıcı video kaydını desteklemiyor.');
      return;
    }

    try {
      const videoStream = canvas.captureStream(30);
      const audioStream = soundRef.current?.getRecordStream();
      const tracks = [...videoStream.getVideoTracks(), ...(audioStream ? audioStream.getAudioTracks() : [])];
      const combined = new MediaStream(tracks);
      const mimes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mimeType = mimes.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

      recordedChunksRef.current = [];
      const mr = new MediaRecorder(combined, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 7_000_000,
      });

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      mr.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const mod = moduleRef.current;
        const slug =
          mod === 'nexusboxlab'
            ? nexusCfgRef.current.machineId
            : mod === 'splitworks'
            ? `${swCfgRef.current.machineId}-seed${swCfgRef.current.seed}`
            : timlCfgRef.current.subMode === 'pixel-me'
            ? `pixelme-${timlCfgRef.current.pixelPreset}`
            : timlCfgRef.current.loopId;
        const a = document.createElement('a');
        a.href = url;
        a.download = `${mod}-${slug}-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        setIsRecording(false);
        setRecordSeconds(0);
        showToast('Video sesli olarak kaydedildi (.webm)');
      };

      mr.start(250);
      mediaRecorderRef.current = mr;
      recordStartRef.current = performance.now();
      setIsRecording(true);
      setRecordSeconds(0);
      showToast('Kayıt başladı — durdurmak için tekrar tıklayın');
    } catch {
      showToast('Video kaydı başlatılamadı.');
    }
  }, [showToast, unlockAudio]);

  // Crisp DPR-aware canvas resize
  const syncCanvasDimensions = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    const pad = aspectRef.current === 'wide' ? 0 : 28;
    const availW = Math.max(220, rect.width - pad);
    const availH = Math.max(220, rect.height - pad);

    let cssW = availW;
    let cssH = availH;
    if (aspectRef.current === 'portrait-9-16') {
      const target = 9 / 16;
      if (availW / availH > target) {
        cssH = availH;
        cssW = Math.round(availH * target);
      } else {
        cssW = availW;
        cssH = Math.round(availW / target);
      }
    } else if (aspectRef.current === 'square-1-1') {
      const side = Math.min(availW, availH);
      cssW = Math.round(side);
      cssH = Math.round(side);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    const bw = Math.round(cssW * dpr);
    const bh = Math.round(cssH * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    canvasSizeRef.current = { w: cssW, h: cssH };
  }, []);

  useEffect(() => {
    syncCanvasDimensions();
    const ro = new ResizeObserver(() => syncCanvasDimensions());
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, [syncCanvasDimensions, aspectMode]);

  // Main unified 60fps loop across all 3 modules
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let fpsSmooth = 60;
    let lastHud = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      fpsSmooth = fpsSmooth * 0.9 + (1 / rawDt) * 0.1;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { w, h } = canvasSizeRef.current;
      const dpr = canvas.width / Math.max(1, w);
      const mod = moduleRef.current;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (mod === 'timl') {
        const eng = timlRef.current;
        if (eng) {
          if (!pausedRef.current) eng.step(rawDt, timeScaleRef.current);
          eng.render(ctx, w, h);
        }
      } else {
        const world = mod === 'splitworks' ? swWorldRef.current : nexusWorldRef.current;
        const renderer = rendererRef.current;
        if (world && renderer) {
          if (!pausedRef.current) world.step(rawDt, timeScaleRef.current);
          renderer.render(ctx, w, h, world, now * 0.001);
        }
      }

      ctx.restore();

      if (now - lastHud >= 68) {
        lastHud = now;
        if (mod === 'timl' && timlRef.current) {
          setTimlTelemetry(timlRef.current.getTelemetry(fpsSmooth));
        } else {
          const world = mod === 'splitworks' ? swWorldRef.current : nexusWorldRef.current;
          if (world) setSimTelemetry(world.getTelemetry(fpsSmooth));
        }
        if (mediaRecorderRef.current?.state === 'recording') {
          setRecordSeconds((now - recordStartRef.current) / 1000);
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === '1') handleSelectModule('nexusboxlab');
      else if (e.key === '2') handleSelectModule('splitworks');
      else if (e.key === '3') handleSelectModule('timl');
      else if (e.code === 'Space') {
        e.preventDefault();
        unlockAudio();
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') handleReset();
      else if (e.key === 'b' || e.key === 'B') handleDropBurst();
      else if (e.key === 'e' || e.key === 'E') handleTriggerBreach();
      else if ((e.key === 's' || e.key === 'S') && moduleRef.current === 'splitworks') handleRerollSeed();
      else if (e.key === '[') handleCycleItem(-1);
      else if (e.key === ']') handleCycleItem(1);
      else if (e.key === 'm' || e.key === 'M') handleToggleSound();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCycleItem,
    handleDropBurst,
    handleRerollSeed,
    handleReset,
    handleSelectModule,
    handleToggleSound,
    handleTriggerBreach,
    unlockAudio,
  ]);

  // Canvas pointer interactions: drop ball in Nexus/Splitworks, 3D orbit drag in TIML!
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    unlockAudio();
    if (moduleRef.current === 'timl') {
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    const canvas = canvasRef.current;
    const world = getActiveSimWorld();
    const renderer = rendererRef.current;
    if (!canvas || !world || !renderer) return;
    const rect = canvas.getBoundingClientRect();
    const { cx, cy, scale } = renderer.getViewportTransform(rect.width, rect.height, world);
    const wx = (e.clientX - rect.left - cx) / scale;
    const wy = (e.clientY - rect.top - cy) / scale;
    world.spawnBallsAt(wx, wy, e.shiftKey ? 5 : 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || moduleRef.current !== 'timl') return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    timlRef.current?.nudgeOrbit(dx * 0.0085, dy * 0.0065);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const activeSimCfg = activeModule === 'splitworks' ? swConfig : nexusConfig;
  const activeSoundEnabled =
    activeModule === 'timl' ? timlConfig.soundEnabled : activeSimCfg.soundEnabled;

  const progressRatio = Math.min(
    1,
    activeSimCfg.burstMode === 'pressure'
      ? simTelemetry.fillPercent / Math.max(40, activeSimCfg.burstFillPercent)
      : activeSimCfg.burstMode === 'count'
      ? simTelemetry.ballCount / Math.max(10, activeSimCfg.burstBallCount)
      : simTelemetry.elapsedTime / Math.max(5, activeSimCfg.burstTimeSeconds)
  );

  const dockLabel =
    activeModule === 'timl'
      ? timlConfig.subMode === 'pixel-me'
        ? (PIXEL_PRESETS.find((p) => p.id === timlConfig.pixelPreset)?.name ?? 'Özel Görsel')
        : (TIML_LOOPS.find((l) => l.id === timlConfig.loopId)?.name ?? 'Ember Bloom')
      : getMachineMeta(activeSimCfg.machineId).name;

  const renderSidebar = (closeMobile?: () => void) => {
    if (activeModule === 'timl') {
      return (
        <TimlControlPanel
          config={timlConfig}
          telemetry={timlTelemetry}
          onChange={updateTimlConfig}
          onSelectLoop={handleSelectTimlLoop}
          onReplayPixel={() => {
            unlockAudio();
            timlRef.current?.resetPixelAnimation();
            setPaused(false);
          }}
          onResetCamera={handleResetTimlCamera}
          onPreviewInstrument={handlePreviewInstrument}
          onCloseMobile={closeMobile}
        />
      );
    }
    return (
      <ControlPanel
        source={activeModule}
        config={activeSimCfg}
        telemetry={simTelemetry}
        onChange={activeModule === 'splitworks' ? updateSwConfig : updateNexusConfig}
        onSelectMachine={(id, rec) => handleSelectMachine(activeModule, id, rec)}
        onRerollSeed={activeModule === 'splitworks' ? handleRerollSeed : undefined}
        onPreviewSound={handlePreviewPopSound}
        onCloseMobile={closeMobile}
      />
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#080b10] text-slate-100 overflow-hidden">
      {/* Unified 3-Module Header Bar */}
      <TopBar
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        aspectMode={aspectMode}
        soundEnabled={activeSoundEnabled}
        simTelemetry={simTelemetry}
        simBurstFill={activeSimCfg.burstFillPercent}
        timlTelemetry={timlTelemetry}
        isRecording={isRecording}
        recordSeconds={recordSeconds}
        onToggleSound={handleToggleSound}
        onChangeAspect={setAspectMode}
        onToggleRecord={handleToggleRecord}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
      />

      {/* Main Single-Panel Workspace */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Desktop Persistent Left Console */}
        <div className="hidden lg:flex h-full shrink-0">{renderSidebar()}</div>

        {/* Mobile Drawer Console */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div className="h-full shadow-2xl">{renderSidebar(() => setSidebarOpen(false))}</div>
            <div className="flex-1 bg-black/60 backdrop-blur-[2px]" onClick={() => setSidebarOpen(false)} />
          </div>
        )}

        {/* Primary Unobstructed Live Simulation Stage */}
        <main
          ref={stageRef}
          className="flex-1 relative min-w-0 min-h-0 flex items-center justify-center bg-[#05070b] overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`block touch-none ${
              activeModule === 'timl' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
            } ${
              aspectMode !== 'wide'
                ? 'rounded-lg border border-[#2c3647] shadow-[0_24px_60px_rgba(0,0,0,0.85)]'
                : ''
            }`}
          />

          {/* Compact Corner Status Strip */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
            {activeModule !== 'timl' ? (
              <>
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0b0f15]/82 backdrop-blur-sm border border-[#242e3d]">
                  <div className="text-[10px] font-mono-tech text-slate-400">
                    {activeSimCfg.burstMode === 'pressure'
                      ? 'DOLULUK'
                      : activeSimCfg.burstMode === 'count'
                      ? `HEDEF ${activeSimCfg.burstBallCount}`
                      : `SÜRE ${activeSimCfg.burstTimeSeconds}s`}
                  </div>
                  <div className="w-20 sm:w-24 h-2 rounded-full bg-[#161c26] overflow-hidden border border-[#2c3647]">
                    <div
                      className={`h-full transition-all duration-150 ${
                        simTelemetry.breached
                          ? 'bg-red-500'
                          : progressRatio > 0.8
                          ? 'bg-gradient-to-r from-amber-500 to-red-500'
                          : activeModule === 'splitworks'
                          ? 'bg-gradient-to-r from-emerald-500 via-orange-400 to-orange-500'
                          : 'bg-gradient-to-r from-emerald-500 via-amber-400 to-amber-500'
                      }`}
                      style={{ width: `${Math.round(progressRatio * 100)}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10.5px] font-mono-tech font-bold min-w-[34px] text-right ${
                      simTelemetry.breached
                        ? 'text-red-400'
                        : progressRatio > 0.8
                        ? 'text-red-300'
                        : activeModule === 'splitworks'
                        ? 'text-orange-300'
                        : 'text-amber-300'
                    }`}
                  >
                    {simTelemetry.breached ? 'BOOM' : `${Math.round(progressRatio * 100)}%`}
                  </span>
                </div>

                {/* Compact readout on screens smaller than xl */}
                <div className="xl:hidden flex items-center gap-2 px-2.5 py-1 rounded bg-[#0b0f15]/82 border border-[#242e3d] text-[10px] font-mono-tech">
                  <span className="text-white font-bold">{simTelemetry.ballCount} TOP</span>
                  <span className={activeModule === 'splitworks' ? 'text-orange-300' : 'text-amber-300'}>
                    {simTelemetry.totalCrushed} EZ
                  </span>
                  <span className={simTelemetry.pressureBar > 380 ? 'text-red-400 font-bold' : 'text-emerald-300'}>
                    {simTelemetry.pressureBar} BAR
                  </span>
                </div>

                {simTelemetry.crushingNow > 0 && !simTelemetry.breached && (
                  <div className="self-start px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9.5px] font-mono-tech text-amber-200 tracking-wide">
                    SIKIŞMA: {simTelemetry.crushingNow} TOP EZİLİYOR
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0a0f18]/80 backdrop-blur-sm border border-sky-500/25 text-[10px] font-mono-tech">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                <span className="text-sky-200 font-bold">
                  {timlTelemetry.activeMarbles.toLocaleString('tr-TR')} BİLYE
                </span>
                <span className="text-slate-500">•</span>
                <span className="text-slate-300">{timlTelemetry.phaseLabel}</span>
              </div>
            )}
          </div>

          {/* Floating Toast */}
          {toast && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-md bg-[#121822]/95 border border-amber-400/50 text-[11.5px] font-medium text-amber-100 shadow-xl z-20">
              {toast}
            </div>
          )}

          {/* Bottom Floating Transport Dock */}
          <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center z-10">
            <TransportDock
              activeModule={activeModule}
              itemLabel={dockLabel}
              paused={paused}
              breached={simTelemetry.breached}
              timeScale={timeScale}
              seed={swConfig.seed}
              onTogglePause={() => {
                unlockAudio();
                setPaused((p) => !p);
              }}
              onStep={handleStepOnce}
              onReset={handleReset}
              onDropBurst={handleDropBurst}
              onRerollSeed={activeModule === 'splitworks' ? handleRerollSeed : undefined}
              onResetCamera={activeModule === 'timl' ? handleResetTimlCamera : undefined}
              onChangeTimeScale={setTimeScale}
              onTriggerBreach={handleTriggerBreach}
              onCycleItem={handleCycleItem}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
