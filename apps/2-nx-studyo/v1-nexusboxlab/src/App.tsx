import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BottomMachineStrip } from './components/BottomMachineStrip';
import { ControlSidebar } from './components/ControlSidebar';
import { PressureGauge } from './components/PressureGauge';
import { TopBar } from './components/TopBar';
import { DEFAULT_CONFIG, MACHINES } from './data/catalog';
import { IndustrialAudioEngine } from './engine/audioEngine';
import { renderSimulation, type RenderAssets } from './engine/industrialRenderer';
import { PhysicsSimulation } from './engine/physicsEngine';
import type { AspectMode, MachineId, SimConfig, SimTelemetry } from './types/sim';

const INITIAL_TELEMETRY: SimTelemetry = {
  ballCount: DEFAULT_CONFIG.initialBallCount,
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

export function App() {
  const [config, setConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const [telemetry, setTelemetry] = useState<SimTelemetry>(INITIAL_TELEMETRY);
  const [paused, setPaused] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<PhysicsSimulation | null>(null);
  const audioRef = useRef<IndustrialAudioEngine | null>(null);
  const pausedRef = useRef(false);
  const viewTransformRef = useRef({ cx: 300, cy: 300, worldScale: 1 });
  const dragLaunchRef = useRef<{ x: number; y: number; curX: number; curY: number } | null>(null);
  const assetsRef = useRef<RenderAssets>({ ballImage: null, backdropImage: null });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  // Initialize audio & physics engine once
  if (!audioRef.current) {
    audioRef.current = new IndustrialAudioEngine();
  }
  if (!simRef.current) {
    const audio = audioRef.current;
    simRef.current = new PhysicsSimulation(DEFAULT_CONFIG, {
      onBallCrush: (combo, speedMult, x, r) => audio.playPop(combo, speedMult, x, r),
      onMachineSlam: (intensity) => audio.playMachineSlam(intensity),
      onPressureCreak: (severity) => audio.playPressureCreak(severity),
      onArenaBurst: () => audio.playArenaBurst(),
    });
  }

  // Sync config into live simulation & audio engine immediately
  useEffect(() => {
    simRef.current?.updateConfig(config);
    audioRef.current?.updateSettings({
      muted: config.muted,
      volume: config.masterVolume,
      popSound: config.popSound,
      machineSounds: config.machineSounds,
    });
  }, [config]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // Load custom ball image when uploaded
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

  // Load custom backdrop image when uploaded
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

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => audioRef.current?.ensureUnlocked();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Responsive canvas sizing obeying active aspect mode (studio | 9:16 | 1:1)
  const syncCanvasSize = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    const pad = config.aspectMode === 'studio' ? 0 : 18;
    const availW = Math.max(240, rect.width - pad * 2);
    const availH = Math.max(240, rect.height - pad * 2);

    let cssW = availW;
    let cssH = availH;
    if (config.aspectMode === '9:16') {
      const targetRatio = 9 / 16;
      if (availW / availH > targetRatio) {
        cssH = availH;
        cssW = Math.round(availH * targetRatio);
      } else {
        cssW = availW;
        cssH = Math.round(availW / targetRatio);
      }
    } else if (config.aspectMode === '1:1') {
      const side = Math.min(availW, availH);
      cssW = Math.round(side);
      cssH = Math.round(side);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }, [config.aspectMode]);

  useEffect(() => {
    syncCanvasSize();
    const ro = new ResizeObserver(() => syncCanvasSize());
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, [syncCanvasSize, sidebarOpen]);

  // Fixed-timestep simulation + crisp render loop
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let accumulator = 0;
    let fpsSmooth = 60;
    let lastTelemetryPush = 0;
    const STEP_MS = 1000 / 60;

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const rawDelta = Math.min(50, Math.max(0, now - lastNow));
      lastNow = now;
      if (rawDelta > 0) {
        const instFps = 1000 / rawDelta;
        fpsSmooth = fpsSmooth * 0.92 + Math.min(120, instFps) * 0.08;
      }

      const sim = simRef.current;
      const canvas = canvasRef.current;
      if (!sim || !canvas) return;

      if (!pausedRef.current) {
        accumulator += rawDelta;
        let steps = 0;
        while (accumulator >= STEP_MS * 0.9 && steps < 2) {
          sim.stepFrame();
          accumulator -= STEP_MS;
          steps++;
        }
        if (accumulator > STEP_MS * 2) accumulator = 0;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.width / dpr;
        const cssH = canvas.height / dpr;
        ctx.save();
        ctx.scale(dpr, dpr);
        viewTransformRef.current = renderSimulation(
          ctx,
          cssW,
          cssH,
          sim,
          assetsRef.current,
          dragLaunchRef.current
        );
        ctx.restore();
      }

      if (now - lastTelemetryPush > 90) {
        lastTelemetryPush = now;
        setTelemetry(sim.getTelemetry(fpsSmooth));
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const patchConfig = useCallback((patch: Partial<SimConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyPreset = useCallback(
    (patch: Partial<SimConfig>) => {
      setConfig((prev) => {
        const next = { ...prev, ...patch };
        setTimeout(() => simRef.current?.reset(), 0);
        return next;
      });
      setPaused(false);
      showToast('Hazır sanayi şablonu yüklendi!');
    },
    [showToast]
  );

  const handleSelectMachine = useCallback((id: MachineId) => {
    setConfig((prev) => ({ ...prev, machine: id }));
    setPaused(false);
  }, []);

  const handleReset = useCallback(() => {
    simRef.current?.reset();
    if (simRef.current) setTelemetry(simRef.current.getTelemetry(60));
  }, []);

  const handleStepFrame = useCallback(() => {
    simRef.current?.stepFrame();
    if (simRef.current) setTelemetry(simRef.current.getTelemetry(60));
  }, []);

  const handleManualBurst = useCallback(() => {
    audioRef.current?.ensureUnlocked();
    simRef.current?.triggerManualBurst();
  }, []);

  const handleAddBalls = useCallback((count: number) => {
    audioRef.current?.ensureUnlocked();
    simRef.current?.addBurstOfBalls(count);
  }, []);

  const handlePreviewSound = useCallback(() => {
    audioRef.current?.ensureUnlocked();
    audioRef.current?.playPop(Math.floor(Math.random() * 8), 1, 0, config.ballRadius);
  }, [config.ballRadius]);

  // Video + Audio live WebM export
  const handleToggleRecord = useCallback(() => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      showToast('Bu tarayıcı doğrudan video kaydını desteklemiyor.');
      return;
    }

    try {
      audioRef.current?.ensureUnlocked();
      const videoStream = canvas.captureStream(30);
      const audioStream = audioRef.current?.getRecordingStream();
      const combinedTracks = [
        ...videoStream.getVideoTracks(),
        ...(audioStream ? audioStream.getAudioTracks() : []),
      ];
      const combined = new MediaStream(combinedTracks);

      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = new MediaRecorder(
        combined,
        mimeType ? { mimeType, videoBitsPerSecond: 6_500_000 } : undefined
      );

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `nexusboxlab-${config.machine}-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast('Video (.webm) indirildi!');
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setRecording(true);
      setRecordSeconds(0);
      setPaused(false);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
      showToast('Kayıt başladı! Bitirmek için tekrar Kaydet butonuna basın.');
    } catch {
      showToast('Video kaydı başlatılamadı.');
    }
  }, [recording, config.machine, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      } else if (e.key === 'b' || e.key === 'B') {
        handleManualBurst();
      } else if (e.key === 'd' || e.key === 'D') {
        setConfig((prev) => ({ ...prev, showDebugNormals: !prev.showDebugNormals }));
      } else if (e.key === 'm' || e.key === 'M') {
        setConfig((prev) => ({ ...prev, muted: !prev.muted }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReset, handleManualBurst]);

  // Pointer drag-to-launch ball inside arena
  const toWorldCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { cx, cy, worldScale } = viewTransformRef.current;
    return {
      x: (px - cx) / worldScale,
      y: (py - cy) / worldScale,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    audioRef.current?.ensureUnlocked();
    const pt = toWorldCoords(e);
    dragLaunchRef.current = { x: pt.x, y: pt.y, curX: pt.x, curY: pt.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragLaunchRef.current) return;
    const pt = toWorldCoords(e);
    dragLaunchRef.current.curX = pt.x;
    dragLaunchRef.current.curY = pt.y;
  };

  const handlePointerUp = () => {
    const dl = dragLaunchRef.current;
    dragLaunchRef.current = null;
    if (!dl || !simRef.current) return;
    const dx = dl.curX - dl.x;
    const dy = dl.curY - dl.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      const spd = Math.min(720, dist * 4.5);
      simRef.current.addManualBall(dl.x, dl.y, (dx / dist) * spd, (dy / dist) * spd);
    } else {
      simRef.current.addManualBall(dl.x, dl.y);
    }
  };

  const activeMeta = MACHINES.find((m) => m.id === config.machine) || MACHINES[0];

  return (
    <div className="w-screen h-screen flex flex-col bg-[#080a0f] text-slate-100 overflow-hidden">
      {/* Top Studio Header & Live Telemetry */}
      <TopBar
        config={config}
        telemetry={telemetry}
        paused={paused}
        recording={recording}
        recordSeconds={recordSeconds}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onTogglePause={() => setPaused((p) => !p)}
        onStepFrame={handleStepFrame}
        onReset={handleReset}
        onAddBalls={handleAddBalls}
        onManualBurst={handleManualBurst}
        onToggleMute={() => patchConfig({ muted: !config.muted })}
        onToggleDebug={() => patchConfig({ showDebugNormals: !config.showDebugNormals })}
        onToggleSplit={() =>
          patchConfig({
            splitScreenPreview: !config.splitScreenPreview,
            ...(!config.splitScreenPreview ? { aspectMode: '9:16', burstMode: 'endless' } : {}),
          })
        }
        onChangeAspect={(aspectMode: AspectMode) => patchConfig({ aspectMode })}
        onToggleRecord={handleToggleRecord}
      />

      {/* Main Single-Panel Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Industrial Settings Console */}
        {sidebarOpen && (
          <ControlSidebar
            config={config}
            onPatch={patchConfig}
            onApplyPreset={handleApplyPreset}
            onResetSim={handleReset}
            onPreviewSound={handlePreviewSound}
            recording={recording}
            onToggleRecord={handleToggleRecord}
          />
        )}

        {/* Right: Maximum-Area Simulation Stage + Quick 14-Machine Dock */}
        <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden bg-[#06080c]">
          <div
            ref={stageRef}
            className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden"
          >
            {/* Interactive DPR Simulation Canvas */}
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => {
                dragLaunchRef.current = null;
              }}
              className={`block touch-none cursor-crosshair ${
                config.aspectMode !== 'studio'
                  ? 'rounded-xl border-2 border-[#2a3346] shadow-[0_24px_80px_rgba(0,0,0,0.85)]'
                  : ''
              }`}
            />

            {/* Floating Top-Left Machine Status Plate */}
            <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
              <div className="bg-[#0b0f17]/88 backdrop-blur-md border border-[#242c3c] rounded-md px-2.5 py-1.5 shadow-lg flex items-center gap-2.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    telemetry.phase === 'bursting'
                      ? 'bg-red-500 animate-pulse-fast shadow-[0_0_8px_#ef4444]'
                      : telemetry.phase === 'critical'
                      ? 'bg-amber-400 animate-pulse-fast shadow-[0_0_8px_#fbbf24]'
                      : paused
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
                    {paused ? 'DURAKLATILDI' : telemetry.machineStateLabel}
                  </div>
                </div>
              </div>

              {config.showDebugNormals && (
                <div className="bg-[#0b0f17]/90 border border-emerald-500/40 rounded px-2 py-1 text-[9.5px] font-mono-tech text-slate-200 flex items-center gap-2">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    Tek Temas
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    Gerçek Sıkışma (%)
                  </span>
                </div>
              )}

              {recording && (
                <div className="bg-red-600/90 border border-red-300/70 rounded px-2 py-1 text-[10px] font-mono-tech font-bold text-white flex items-center gap-1.5 w-fit">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse-fast" />
                  REC · {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:
                  {String(recordSeconds % 60).padStart(2, '0')}
                </div>
              )}
            </div>

            {/* Compact Mobile/Tablet Telemetry Pill (when XL header strip hidden) */}
            <div className="pointer-events-none xl:hidden absolute top-3 right-3 bg-[#0b0f17]/88 backdrop-blur-md border border-[#242c3c] rounded-md px-2.5 py-1 font-mono-tech text-[10.5px] flex items-center gap-2.5">
              <span>
                <span className="text-slate-500 mr-1">TOP</span>
                <strong className="text-white">{telemetry.ballCount}</strong>
              </span>
              <span>
                <span className="text-slate-500 mr-1">DOLU</span>
                <strong className="text-amber-400">%{Math.min(100, telemetry.fillPercent)}</strong>
              </span>
            </div>

            {/* Floating Right Vertical Hydraulic Pressure & Burst Gauge */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10">
              <PressureGauge
                telemetry={telemetry}
                config={config}
                onManualBurst={handleManualBurst}
              />
            </div>

            {/* Subtle Bottom-Left Controls Hint */}
            <div className="pointer-events-none hidden sm:flex items-center gap-2 absolute bottom-2.5 left-3 text-[10px] font-mono-tech text-slate-400/75 bg-[#090c12]/70 px-2 py-1 rounded border border-[#1d2432]">
              <span>Tıkla & Sürükle: Top fırlat</span>
              <span className="text-slate-600">•</span>
              <span>Sıkışmadan patlamaz</span>
              <span className="text-slate-600">•</span>
              <span>[D] Fizik vektörü</span>
            </div>

            {/* Toast Notification */}
            {toastMsg && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#141a26]/95 border border-amber-400/60 text-amber-100 text-xs font-medium px-3.5 py-2 rounded-md shadow-2xl z-30">
                {toastMsg}
              </div>
            )}
          </div>

          {/* Bottom Quick-Switch Strip for ALL 14 Machines */}
          <BottomMachineStrip
            activeMachine={config.machine}
            onSelect={handleSelectMachine}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
