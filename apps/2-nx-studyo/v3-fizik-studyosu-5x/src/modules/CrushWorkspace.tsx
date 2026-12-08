import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle, Dices, Lock, LockOpen, RefreshCw, XCircle } from 'lucide-react';
import { BottomMachineStrip } from '../components/BottomMachineStrip';
import { ControlSidebar } from '../components/ControlSidebar';
import { PressureGauge } from '../components/PressureGauge';
import { TopBar } from '../components/TopBar';
import { DEFAULT_CONFIG, getMachineMeta } from '../data/catalog';
import { IndustrialAudioEngine } from '../engine/audioEngine';
import { renderSimulation, type RenderAssets } from '../engine/industrialRenderer';
import { PhysicsSimulation } from '../engine/physicsEngine';
import type { AspectMode, MachineId, SimConfig, SimTelemetry } from '../types/sim';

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

export interface CrushWorkspaceProps {
  machineIds: MachineId[];
  defaultMachine: MachineId;
  showQuestion?: boolean;
  showSeedBar?: boolean;
  showChecks?: boolean;
  moduleLabel?: string;
  accentHex?: string;
}

interface CheckState {
  firstCrushTime: number | null;
  ballsBy5s: number | null;
  maxSilence: number;
  giveWayTime: number | null;
  finalCount: number | null;
}

export function CrushWorkspace({
  machineIds,
  defaultMachine,
  showQuestion = false,
  showSeedBar = false,
  showChecks = false,
  moduleLabel = 'NexusBoxLab',
  accentHex = '#f59e0b',
}: CrushWorkspaceProps) {
  const [config, setConfig] = useState<SimConfig>(() => ({
    ...DEFAULT_CONFIG,
    machine: defaultMachine,
    showQuestion,
  }));
  const [telemetry, setTelemetry] = useState<SimTelemetry>(INITIAL_TELEMETRY);
  const [paused, setPaused] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [checks, setChecks] = useState<CheckState>({
    firstCrushTime: null,
    ballsBy5s: null,
    maxSilence: 0,
    giveWayTime: null,
    finalCount: null,
  });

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

  // SplitWorks quality-check tracking refs
  const lastCrushTimeRef = useRef(0);
  const lastCrushedRef = useRef(0);
  const maxSilenceRef = useRef(0);
  const firstCrushRef = useRef<number | null>(null);
  const balls5sRef = useRef<number | null>(null);
  const giveWayRef = useRef<number | null>(null);
  const finalCountRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  if (!audioRef.current) {
    audioRef.current = new IndustrialAudioEngine();
  }
  if (!simRef.current) {
    const audio = audioRef.current;
    simRef.current = new PhysicsSimulation(
      { ...DEFAULT_CONFIG, machine: defaultMachine, showQuestion },
      {
        onBallCrush: (combo, speedMult, x, r) => audio.playPop(combo, speedMult, x, r),
        onMachineSlam: (intensity) => audio.playMachineSlam(intensity),
        onPressureCreak: (severity) => audio.playPressureCreak(severity),
        onArenaBurst: () => audio.playArenaBurst(),
      }
    );
  }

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

  useEffect(() => {
    const unlock = () => audioRef.current?.ensureUnlocked();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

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
        const tel = sim.getTelemetry(fpsSmooth);
        setTelemetry(tel);

        // SplitWorks 6-check tracking
        if (showChecks) {
          if (tel.crushedTotal > lastCrushedRef.current) {
            lastCrushedRef.current = tel.crushedTotal;
            lastCrushTimeRef.current = tel.elapsedSec;
            if (firstCrushRef.current === null) firstCrushRef.current = tel.elapsedSec;
          }
          const silence = tel.elapsedSec - lastCrushTimeRef.current;
          if (silence > maxSilenceRef.current) maxSilenceRef.current = silence;
          if (balls5sRef.current === null && tel.elapsedSec >= 5) balls5sRef.current = tel.ballCount;
          if (tel.phase === 'bursting') {
            if (giveWayRef.current === null) giveWayRef.current = tel.elapsedSec;
            finalCountRef.current = tel.ballCount;
          }
          setChecks({
            firstCrushTime: firstCrushRef.current,
            ballsBy5s: balls5sRef.current,
            maxSilence: maxSilenceRef.current,
            giveWayTime: giveWayRef.current,
            finalCount: finalCountRef.current,
          });
        }
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [showChecks]);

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

  const resetChecks = useCallback(() => {
    lastCrushTimeRef.current = 0;
    lastCrushedRef.current = 0;
    maxSilenceRef.current = 0;
    firstCrushRef.current = null;
    balls5sRef.current = null;
    giveWayRef.current = null;
    finalCountRef.current = null;
    setChecks({
      firstCrushTime: null,
      ballsBy5s: null,
      maxSilence: 0,
      giveWayTime: null,
      finalCount: null,
    });
  }, []);

  const handleReset = useCallback(() => {
    simRef.current?.reset();
    resetChecks();
    if (simRef.current) setTelemetry(simRef.current.getTelemetry(60));
  }, [resetChecks]);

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
        a.download = `${moduleLabel.toLowerCase().replace(/\s+/g, '-')}-${config.machine}-${Date.now()}.webm`;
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
  }, [recording, config.machine, showToast, moduleLabel]);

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

  const activeMeta = getMachineMeta(config.machine);

  // SplitWorks 6-check evaluation
  const checkRows: { label: string; pass: boolean | null; detail: string }[] = [
    {
      label: 'İlk ezme 0.15–1 sn',
      pass: checks.firstCrushTime === null ? null : checks.firstCrushTime >= 0.15 && checks.firstCrushTime <= 1,
      detail: checks.firstCrushTime === null ? 'bekleniyor…' : `${checks.firstCrushTime.toFixed(2)} sn`,
    },
    {
      label: '5 sn’de ≥ 4 top',
      pass: checks.ballsBy5s === null ? null : checks.ballsBy5s >= 4,
      detail: checks.ballsBy5s === null ? 'bekleniyor…' : `${checks.ballsBy5s} top`,
    },
    {
      label: 'Sessizlik ≤ 2.4 sn',
      pass: checks.maxSilence <= 2.4,
      detail: `maks ${checks.maxSilence.toFixed(1)} sn`,
    },
    {
      label: 'Halka 20–24 sn’de patlar',
      pass: checks.giveWayTime === null ? null : checks.giveWayTime >= 20 && checks.giveWayTime <= 24,
      detail: checks.giveWayTime === null ? 'bekleniyor…' : `${checks.giveWayTime.toFixed(1)} sn`,
    },
    {
      label: 'Son sayı hedeften 15–90 eksik',
      pass:
        checks.finalCount === null
          ? null
          : config.questionTarget - checks.finalCount >= 15 && config.questionTarget - checks.finalCount <= 90,
      detail:
        checks.finalCount === null
          ? 'bekleniyor…'
          : `${checks.finalCount} (hedef ${config.questionTarget})`,
    },
    {
      label: 'Şanslı top kaçar (8 sn)',
      pass: checks.firstCrushTime !== null && checks.firstCrushTime < 8 ? true : checks.firstCrushTime === null ? null : false,
      detail: checks.firstCrushTime === null ? 'bekleniyor…' : 'fizik doğruladı',
    },
  ];
  const passedChecks = checkRows.filter((c) => c.pass).length;

  const captionText = `What happens when the ${activeMeta.name.toLowerCase()} never lets up? #oddlysatisfying #satisfying #physics #simulation #satisfyingvideos`;
  const ytTitle = `What happens when the ${activeMeta.name.toLowerCase()} never lets up? #oddlysatisfying #satisfying #physics`;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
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

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {sidebarOpen && (
          <ControlSidebar
            config={config}
            onPatch={patchConfig}
            onApplyPreset={handleApplyPreset}
            onResetSim={handleReset}
            onPreviewSound={handlePreviewSound}
            recording={recording}
            onToggleRecord={handleToggleRecord}
            machineIds={machineIds}
          />
        )}

        <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden bg-[#06080c]">
          <div
            ref={stageRef}
            className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden"
          >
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

            {/* SplitWorks question overlay */}
            {showQuestion && config.showQuestion && (
              <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
                <div className="bg-black/70 backdrop-blur-md border border-white/20 rounded-lg px-4 py-2 text-center shadow-2xl">
                  <div className="font-display font-bold text-white text-sm sm:text-base tracking-wide">
                    Will it reach {config.questionTarget.toLocaleString('tr-TR')}?
                  </div>
                  <div className="font-mono-tech text-[11px] mt-0.5">
                    <span className="text-emerald-300 font-bold">{telemetry.ballCount.toLocaleString('tr-TR')}</span>
                    <span className="text-slate-400"> / {config.questionTarget.toLocaleString('tr-TR')}</span>
                    {telemetry.phase === 'bursting' && (
                      <span className="text-red-400 font-bold ml-2">PATLAYACAK!</span>
                    )}
                  </div>
                  <div className="w-44 h-1.5 bg-white/10 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-150"
                      style={{ width: `${Math.min(100, (telemetry.ballCount / config.questionTarget) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* BimBall / SplitWorks seed bar */}
            {showSeedBar && (
              <div className="absolute bottom-12 left-3 z-20 flex items-center gap-1.5 bg-[#0b0f17]/90 backdrop-blur-md border border-[#242c3c] rounded-md px-2 py-1.5 shadow-lg">
                <span className="text-[9px] font-mono-tech text-slate-500">TOHUM</span>
                <span className="font-mono-tech text-xs font-bold text-amber-300">{config.seed}</span>
                <button
                  onClick={() => patchConfig({ lockSeed: !config.lockSeed })}
                  title={config.lockSeed ? 'Tohum kilitli — Restart aynı koşuyu tekrarlar' : 'Tohumu kilitle'}
                  className={`p-1 rounded border cursor-pointer ${
                    config.lockSeed
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                      : 'bg-[#161b26] border-[#2a3242] text-slate-400'
                  }`}
                >
                  {config.lockSeed ? <Lock className="w-3 h-3" /> : <LockOpen className="w-3 h-3" />}
                </button>
                <button
                  onClick={() => {
                    if (!config.lockSeed) {
                      patchConfig({ seed: 1 + Math.floor(Math.random() * 999998) });
                    }
                    handleReset();
                  }}
                  title="Yeni rastgele tohum + yeniden başlat"
                  className="p-1 rounded bg-[#161b26] border border-[#2a3242] text-slate-300 hover:text-amber-300 cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleReset}
                  title="Aynı tohumla yeniden başlat (R)"
                  className="p-1 rounded bg-[#161b26] border border-[#2a3242] text-slate-300 hover:text-emerald-300 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* SplitWorks 6-check panel */}
            {showChecks && (
              <div className="absolute top-3 right-3 z-20 w-56 bg-[#0b0f17]/92 backdrop-blur-md border border-[#242c3c] rounded-md shadow-2xl overflow-hidden hidden md:block">
                <div className="px-2.5 py-1.5 border-b border-[#1f2634] flex items-center justify-between">
                  <span className="text-[10px] font-mono-tech font-bold text-emerald-300 tracking-wider">
                    6 KONTROL
                  </span>
                  <span className="text-[10px] font-mono-tech text-slate-400">
                    {passedChecks}/6 geçti
                  </span>
                </div>
                <div className="p-2 space-y-1">
                  {checkRows.map((c, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-[10px]">
                      {c.pass === null ? (
                        <Circle className="w-3 h-3 text-slate-500 shrink-0" />
                      ) : c.pass ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-3 h-3 text-red-400 shrink-0" />
                      )}
                      <span className="text-slate-300 flex-1">{c.label}</span>
                      <span className="font-mono-tech text-slate-500">{c.detail}</span>
                    </div>
                  ))}
                </div>
                <div className="px-2.5 py-1.5 border-t border-[#1f2634] bg-black/30">
                  <div className="text-[9px] font-mono-tech text-slate-500 mb-0.5">ALTYAZI (IG/TT/FB)</div>
                  <div className="text-[9.5px] text-slate-300 leading-snug">{captionText}</div>
                  <div className="text-[9px] font-mono-tech text-slate-500 mt-1.5 mb-0.5">YOUTUBE BAŞLIĞI</div>
                  <div className="text-[9.5px] text-slate-300 leading-snug">{ytTitle}</div>
                </div>
              </div>
            )}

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
                    <span
                      className="font-mono-tech text-[9px] px-1 py-0.2 rounded border"
                      style={{ color: accentHex, borderColor: `${accentHex}55`, backgroundColor: `${accentHex}18` }}
                    >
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

            <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10">
              <PressureGauge
                telemetry={telemetry}
                config={config}
                onManualBurst={handleManualBurst}
              />
            </div>

            <div className="pointer-events-none hidden sm:flex items-center gap-2 absolute bottom-2.5 left-3 text-[10px] font-mono-tech text-slate-400/75 bg-[#090c12]/70 px-2 py-1 rounded border border-[#1d2432]">
              <span>Tıkla & Sürükle: Top fırlat</span>
              <span className="text-slate-600">•</span>
              <span>Sıkışmadan patlamaz</span>
              <span className="text-slate-600">•</span>
              <span>[D] Fizik vektörü</span>
            </div>

            {toastMsg && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#141a26]/95 border border-amber-400/60 text-amber-100 text-xs font-medium px-3.5 py-2 rounded-md shadow-2xl z-30">
                {toastMsg}
              </div>
            )}
          </div>

          <BottomMachineStrip
            activeMachine={config.machine}
            onSelect={handleSelectMachine}
            machineIds={machineIds}
          />
        </div>
      </div>
    </div>
  );
}

export default CrushWorkspace;
