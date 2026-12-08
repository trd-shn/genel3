import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { TopBar } from './components/TopBar';
import { TransportDock } from './components/TransportDock';
import { SoundEngine } from './sim/audio';
import { DEFAULT_CONFIG, getMachineMeta, MACHINES } from './sim/catalog';
import { PhysicsWorld } from './sim/physics';
import { IndustrialRenderer } from './sim/renderer';
import { AspectMode, MachineId, PopSoundId, SimConfig, SimTelemetry } from './sim/types';

const INITIAL_TELEMETRY: SimTelemetry = {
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

export function App() {
  const [config, setConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const [telemetry, setTelemetry] = useState<SimTelemetry>(INITIAL_TELEMETRY);
  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState(1);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const worldRef = useRef<PhysicsWorld | null>(null);
  const rendererRef = useRef<IndustrialRenderer | null>(null);

  const pausedRef = useRef(paused);
  const timeScaleRef = useRef(timeScale);
  const configRef = useRef(config);
  const canvasSizeRef = useRef({ w: 800, h: 600 });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);

  pausedRef.current = paused;
  timeScaleRef.current = timeScale;
  configRef.current = config;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Lazy-create simulation singletons once
  if (!soundRef.current) soundRef.current = new SoundEngine();
  if (!worldRef.current) worldRef.current = new PhysicsWorld(DEFAULT_CONFIG, soundRef.current);
  if (!rendererRef.current) rendererRef.current = new IndustrialRenderer();

  const unlockAudio = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.setSettings(
      configRef.current.soundEnabled,
      configRef.current.soundVolume,
      configRef.current.machineSounds
    );
  }, []);

  // Herhangi bir dokunuşta sesi aç (hub'dan gelen dokunuşlar dahil)
  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    return () => window.removeEventListener('pointerdown', unlockAudio);
  }, [unlockAudio]);

  // Sync config patches immediately to live PhysicsWorld
  const updateConfig = useCallback((patch: Partial<SimConfig>) => {
    unlockAudio();
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      worldRef.current?.updateConfig(next);
      return next;
    });
  }, [unlockAudio]);

  const handleSelectMachine = useCallback(
    (id: MachineId, applyRecommended: boolean) => {
      unlockAudio();
      const meta = getMachineMeta(id);
      setConfig((prev) => {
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
        worldRef.current?.updateConfig(next);
        return next;
      });
      setPaused(false);
    },
    [unlockAudio]
  );

  const handleCycleMachine = useCallback(
    (dir: -1 | 1) => {
      const idx = MACHINES.findIndex((m) => m.id === configRef.current.machineId);
      const nextIdx = (idx + dir + MACHINES.length) % MACHINES.length;
      handleSelectMachine(MACHINES[nextIdx].id, true);
    },
    [handleSelectMachine]
  );

  const handleReset = useCallback(() => {
    unlockAudio();
    worldRef.current?.reset();
    setPaused(false);
  }, [unlockAudio]);

  const handleStepOnce = useCallback(() => {
    unlockAudio();
    setPaused(true);
    worldRef.current?.step(1 / 60, 0.75);
  }, [unlockAudio]);

  const handleDropBurst = useCallback(() => {
    unlockAudio();
    const w = worldRef.current;
    if (!w || w.breached) return;
    w.spawnBallsAt((Math.random() - 0.5) * 40, -w.arena.radius * 0.14, 5);
  }, [unlockAudio]);

  const handleTriggerBreach = useCallback(() => {
    unlockAudio();
    worldRef.current?.triggerBreach();
  }, [unlockAudio]);

  const handlePreviewSound = useCallback(
    (snd: PopSoundId) => {
      unlockAudio();
      soundRef.current?.playPop(snd, 0);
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

      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

      recordedChunksRef.current = [];
      const mr = new MediaRecorder(combined, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 6_500_000,
      });

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      mr.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `nexusboxlab-${configRef.current.machineId}-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        setIsRecording(false);
        setRecordSeconds(0);
        showToast('Video kaydedildi ve indirildi (.webm)');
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

  // Crisp DPR-aware canvas resize adapting to wide / 9:16 portrait / 1:1 square modes
  const syncCanvasDimensions = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    const pad = configRef.current.aspectMode === 'wide' ? 0 : 28;
    const availW = Math.max(220, rect.width - pad);
    const availH = Math.max(220, rect.height - pad);

    let cssW = availW;
    let cssH = availH;
    if (configRef.current.aspectMode === 'portrait-9-16') {
      const target = 9 / 16;
      if (availW / availH > target) {
        cssH = availH;
        cssW = Math.round(availH * target);
      } else {
        cssW = availW;
        cssH = Math.round(availW / target);
      }
    } else if (configRef.current.aspectMode === 'square-1-1') {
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
  }, [syncCanvasDimensions, config.aspectMode]);

  // Primary 60fps requestAnimationFrame loop (zero React allocations per frame!)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let fpsSmooth = 60;
    let lastHudUpdate = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      fpsSmooth = fpsSmooth * 0.9 + (1 / rawDt) * 0.1;

      const world = worldRef.current;
      const renderer = rendererRef.current;
      const canvas = canvasRef.current;
      if (!world || !renderer || !canvas) return;

      if (!pausedRef.current) {
        world.step(rawDt, timeScaleRef.current);
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const { w, h } = canvasSizeRef.current;
        const dpr = canvas.width / Math.max(1, w);
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderer.render(ctx, w, h, world, now * 0.001);
        ctx.restore();
      }

      // Throttle React HUD telemetry to ~15Hz for effortless UI fluidity
      if (now - lastHudUpdate >= 68) {
        lastHudUpdate = now;
        setTelemetry(world.getTelemetry(fpsSmooth));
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

      if (e.code === 'Space') {
        e.preventDefault();
        unlockAudio();
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      } else if (e.key === 'b' || e.key === 'B') {
        handleDropBurst();
      } else if (e.key === 'e' || e.key === 'E') {
        handleTriggerBreach();
      } else if (e.key === '[') {
        handleCycleMachine(-1);
      } else if (e.key === ']') {
        handleCycleMachine(1);
      } else if (e.key === 'm' || e.key === 'M') {
        updateConfig({ soundEnabled: !configRef.current.soundEnabled });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCycleMachine, handleDropBurst, handleReset, handleTriggerBreach, unlockAudio, updateConfig]);

  // Interactive click directly on arena canvas drops a live ball right under the cursor!
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    unlockAudio();
    const canvas = canvasRef.current;
    const world = worldRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !world || !renderer) return;
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const { cx, cy, scale } = renderer.getViewportTransform(rect.width, rect.height, world);
    const wx = (lx - cx) / scale;
    const wy = (ly - cy) / scale;
    world.spawnBallsAt(wx, wy, e.shiftKey ? 5 : 1);
  };

  const progressRatio = Math.min(
    1,
    config.burstMode === 'pressure'
      ? telemetry.fillPercent / Math.max(40, config.burstFillPercent)
      : config.burstMode === 'count'
      ? telemetry.ballCount / Math.max(10, config.burstBallCount)
      : telemetry.elapsedTime / Math.max(5, config.burstTimeSeconds)
  );

  return (
    <div className="w-full h-full flex flex-col bg-[#090c10] text-slate-100 overflow-hidden">
      {/* Thin Precision Industrial Header */}
      <TopBar
        config={config}
        telemetry={telemetry}
        isRecording={isRecording}
        recordSeconds={recordSeconds}
        onToggleSound={() => updateConfig({ soundEnabled: !config.soundEnabled })}
        onChangeAspect={(mode: AspectMode) => updateConfig({ aspectMode: mode })}
        onToggleRecord={handleToggleRecord}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
      />

      {/* Main Single-Panel Lab Workspace */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Desktop Persistent Left Operator Console */}
        <div className="hidden lg:flex h-full shrink-0">
          <ControlPanel
            config={config}
            telemetry={telemetry}
            onChange={updateConfig}
            onSelectMachine={handleSelectMachine}
            onPreviewSound={handlePreviewSound}
          />
        </div>

        {/* Mobile Drawer Left Operator Console */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div className="h-full shadow-2xl">
              <ControlPanel
                config={config}
                telemetry={telemetry}
                onChange={updateConfig}
                onSelectMachine={handleSelectMachine}
                onPreviewSound={handlePreviewSound}
                onCloseMobile={() => setSidebarOpen(false)}
              />
            </div>
            <div
              className="flex-1 bg-black/60 backdrop-blur-[2px]"
              onClick={() => setSidebarOpen(false)}
            />
          </div>
        )}

        {/* Primary Unobstructed Live Simulation Viewport */}
        <main
          ref={stageRef}
          className="flex-1 relative min-w-0 min-h-0 flex items-center justify-center bg-[#07090d] overflow-hidden"
        >
          {/* Centered Simulation Canvas (frames crisply in Wide, 9:16 Vertical, or 1:1 Square) */}
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            className={`block cursor-crosshair touch-none ${
              config.aspectMode !== 'wide'
                ? 'rounded-lg border border-[#2c3647] shadow-[0_24px_60px_rgba(0,0,0,0.85)]'
                : ''
            }`}
          />

          {/* Compact Corner Mobile/Pressure Progress Strip (Top-Left, unobstructed) */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0b0f15]/82 backdrop-blur-sm border border-[#242e3d]">
              <div className="text-[10px] font-mono-tech text-slate-400">
                {config.burstMode === 'pressure'
                  ? 'HAZNE DOLULUK'
                  : config.burstMode === 'count'
                  ? `HEDEF ${config.burstBallCount} TOP`
                  : `PATLAMA ${config.burstTimeSeconds}s`}
              </div>
              <div className="w-24 sm:w-28 h-2 rounded-full bg-[#161c26] overflow-hidden border border-[#2c3647]">
                <div
                  className={`h-full transition-all duration-150 ${
                    telemetry.breached
                      ? 'bg-red-500'
                      : progressRatio > 0.8
                      ? 'bg-gradient-to-r from-amber-500 to-red-500'
                      : 'bg-gradient-to-r from-emerald-500 via-amber-400 to-amber-500'
                  }`}
                  style={{ width: `${Math.round(progressRatio * 100)}%` }}
                />
              </div>
              <span
                className={`text-[10.5px] font-mono-tech font-bold min-w-[34px] text-right ${
                  telemetry.breached
                    ? 'text-red-400'
                    : progressRatio > 0.8
                    ? 'text-red-300'
                    : 'text-amber-300'
                }`}
              >
                {telemetry.breached ? 'BOOM' : `${Math.round(progressRatio * 100)}%`}
              </span>
            </div>

            {/* Mobile compact counter badge */}
            <div className="md:hidden flex items-center gap-2.5 px-2.5 py-1 rounded bg-[#0b0f15]/82 border border-[#242e3d] text-[10.5px] font-mono-tech">
              <span className="text-white font-bold">{telemetry.ballCount} TOP</span>
              <span className="text-amber-300">{telemetry.totalCrushed} EZİLEN</span>
              <span className={telemetry.pressureBar > 380 ? 'text-red-400 font-bold' : 'text-emerald-300'}>
                {telemetry.pressureBar} BAR
              </span>
            </div>

            {telemetry.crushingNow > 0 && !telemetry.breached && (
              <div className="self-start px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9.5px] font-mono-tech text-amber-200 tracking-wide">
                SIKIŞMA: {telemetry.crushingNow} TOP EZİLİYOR
              </div>
            )}
          </div>

          {/* Floating Toast Notification */}
          {toast && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-md bg-[#121822]/95 border border-amber-400/50 text-[11.5px] font-medium text-amber-100 shadow-xl z-20">
              {toast}
            </div>
          )}

          {/* Compact Floating Bottom Transport Dock */}
          <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center z-10">
            <TransportDock
              paused={paused}
              breached={telemetry.breached}
              timeScale={timeScale}
              machineId={config.machineId}
              onTogglePause={() => {
                unlockAudio();
                setPaused((p) => !p);
              }}
              onStep={handleStepOnce}
              onReset={handleReset}
              onDropBurst={handleDropBurst}
              onChangeTimeScale={setTimeScale}
              onTriggerBreach={handleTriggerBreach}
              onCycleMachine={handleCycleMachine}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
