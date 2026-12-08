import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import {
  FastForward,
  Pause,
  Play,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { renderCrushWorld } from '../engine/industrialRenderer';
import { CrushPhysicsWorld } from '../engine/physicsEngine';
import { soundEngine } from '../engine/soundEngine';
import { TimlSimulationEngine } from '../engine/timlEngine';
import {
  AspectMode,
  CrushSimConfig,
  ModuleId,
  SimTelemetry,
  TimlConfig,
  TimlTelemetry,
} from '../types/simulation';

export interface ViewportHandle {
  resetSimulation: () => void;
  triggerBurst: () => void;
  toggleRecording: () => void;
}

interface SimulationViewportProps {
  activeModule: ModuleId;
  crushConfig: CrushSimConfig;
  timlConfig: TimlConfig;
  aspectMode: AspectMode;
  onCrushTelemetry: (t: SimTelemetry) => void;
  onTimlTelemetry: (t: TimlTelemetry) => void;
  onRecordingChange: (rec: boolean) => void;
}

function getCanvasResolution(aspect: AspectMode): { w: number; h: number } {
  if (aspect === '9:16') return { w: 540, h: 960 };
  if (aspect === '1:1') return { w: 720, h: 720 };
  return { w: 960, h: 540 };
}

export const SimulationViewport = forwardRef<ViewportHandle, SimulationViewportProps>(
  (
    {
      activeModule,
      crushConfig,
      timlConfig,
      aspectMode,
      onCrushTelemetry,
      onTimlTelemetry,
      onRecordingChange,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const crushWorldRef = useRef<CrushPhysicsWorld | null>(null);
    const timlEngineRef = useRef<TimlSimulationEngine | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordedChunksRef = useRef<Blob[]>([]);

    const [isPaused, setIsPaused] = useState(false);
    const [timeScale, setTimeScale] = useState(1);
    const [burstBanner, setBurstBanner] = useState<{ count: number; sec: number } | null>(null);

    const isPausedRef = useRef(isPaused);
    const timeScaleRef = useRef(timeScale);
    const activeModuleRef = useRef(activeModule);
    isPausedRef.current = isPaused;
    timeScaleRef.current = timeScale;
    activeModuleRef.current = activeModule;

    const { w: logicalW, h: logicalH } = getCanvasResolution(aspectMode);
    const arenaRadius = Math.min(logicalW, logicalH) * (aspectMode === '9:16' ? 0.43 : 0.39);
    const arenaCX = logicalW * 0.5;
    const arenaCY = logicalH * (aspectMode === '9:16' ? 0.52 : 0.52);

    // Sync crush world config / reset on machine or module change
    const prevMachineRef = useRef<string>(crushConfig.machineId);
    const prevSeedRef = useRef<number>(crushConfig.seed);
    const prevInitBallsRef = useRef<number>(crushConfig.initialBalls);

    useEffect(() => {
      if (!crushWorldRef.current) {
        crushWorldRef.current = new CrushPhysicsWorld(
          crushConfig,
          arenaCX,
          arenaCY,
          arenaRadius
        );
      } else {
        const mustReset =
          prevMachineRef.current !== crushConfig.machineId ||
          prevSeedRef.current !== crushConfig.seed ||
          prevInitBallsRef.current !== crushConfig.initialBalls;

        crushWorldRef.current.updateLayout(arenaCX, arenaCY, arenaRadius);

        if (mustReset) {
          crushWorldRef.current.reset(crushConfig, arenaCX, arenaCY, arenaRadius);
          setBurstBanner(null);
        } else {
          crushWorldRef.current.updateConfigLive(crushConfig);
        }
      }
      prevMachineRef.current = crushConfig.machineId;
      prevSeedRef.current = crushConfig.seed;
      prevInitBallsRef.current = crushConfig.initialBalls;
    }, [crushConfig, arenaCX, arenaCY, arenaRadius]);

    // Sync TIML engine
    useEffect(() => {
      if (!timlEngineRef.current) {
        timlEngineRef.current = new TimlSimulationEngine(timlConfig);
      } else {
        timlEngineRef.current.updateConfig(timlConfig);
      }
    }, [timlConfig]);

    // Expose imperative actions to parent studio
    useImperativeHandle(ref, () => ({
      resetSimulation: () => {
        soundEngine.unlock();
        if (activeModuleRef.current === 'thisismylabs') {
          timlEngineRef.current?.reset();
        } else {
          crushWorldRef.current?.reset(crushConfig, arenaCX, arenaCY, arenaRadius);
          setBurstBanner(null);
        }
      },
      triggerBurst: () => {
        soundEngine.unlock();
        if (activeModuleRef.current !== 'thisismylabs') {
          crushWorldRef.current?.triggerPlatformBurst();
        }
      },
      toggleRecording: () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
          return;
        }
        const canvas = canvasRef.current;
        if (!canvas || typeof MediaRecorder === 'undefined') return;
        try {
          const stream = canvas.captureStream(60);
          const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
            ? 'video/webm;codecs=vp9'
            : 'video/webm';
          const recorder = new MediaRecorder(stream, {
            mimeType: mime,
            videoBitsPerSecond: 6_500_000,
          });
          recordedChunksRef.current = [];
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
          };
          recorder.onstop = () => {
            const blob = new Blob(recordedChunksRef.current, { type: mime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `triple-physics-${activeModuleRef.current}-${Date.now()}.webm`;
            a.click();
            URL.revokeObjectURL(url);
            onRecordingChange(false);
          };
          recorder.start();
          mediaRecorderRef.current = recorder;
          onRecordingChange(true);
        } catch {
          onRecordingChange(false);
        }
      },
    }));

    // Main 60 FPS Animation Loop
    useEffect(() => {
      let rafId = 0;
      let lastTime = performance.now();
      let fpsFrames = 0;
      let fpsAccum = 0;
      let currentFps = 60;
      let telemetryTimer = 0;

      const loop = (now: number) => {
        rafId = requestAnimationFrame(loop);
        const dt = Math.min(0.033, (now - lastTime) / 1000);
        lastTime = now;

        fpsFrames++;
        fpsAccum += dt;
        if (fpsAccum >= 0.5) {
          currentFps = Math.round(fpsFrames / fpsAccum);
          fpsFrames = 0;
          fpsAccum = 0;
        }

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Keep backing resolution crisp
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(logicalW * dpr);
        const targetH = Math.round(logicalH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        ctx.save();
        ctx.scale(dpr, dpr);

        const mod = activeModuleRef.current;
        if (mod === 'thisismylabs') {
          const eng = timlEngineRef.current;
          if (eng) {
            if (!isPausedRef.current) {
              eng.step(dt * timeScaleRef.current);
            }
            eng.render(ctx, logicalW, logicalH);

            telemetryTimer += dt;
            if (telemetryTimer >= 0.08) {
              telemetryTimer = 0;
              onTimlTelemetry(eng.getTelemetry());
            }
          }
        } else {
          const world = crushWorldRef.current;
          if (world) {
            if (!isPausedRef.current) {
              world.step(dt * timeScaleRef.current);
            }
            renderCrushWorld(ctx, world, logicalW, logicalH);

            telemetryTimer += dt;
            if (telemetryTimer >= 0.07) {
              telemetryTimer = 0;
              const tel = world.getTelemetry(currentFps);
              onCrushTelemetry(tel);
              if (tel.platformBurst && tel.burstBallCount !== null && tel.burstTimeSec !== null) {
                setBurstBanner((prev) =>
                  prev ? prev : { count: tel.burstBallCount!, sec: tel.burstTimeSec! }
                );
              }
            }
          }
        }

        ctx.restore();
      };

      rafId = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(rafId);
    }, [logicalW, logicalH, onCrushTelemetry, onTimlTelemetry]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      soundEngine.unlock();
      if (activeModule === 'thisismylabs') return;
      const canvas = canvasRef.current;
      const world = crushWorldRef.current;
      if (!canvas || !world || world.platformBurst) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * logicalW;
      const y = ((e.clientY - rect.top) / rect.height) * logicalH;
      world.dropExtraBall(x, y);
    };

    const handleDropBalls = (count: number) => {
      soundEngine.unlock();
      const world = crushWorldRef.current;
      if (!world || world.platformBurst) return;
      for (let i = 0; i < count; i++) {
        world.dropExtraBall();
      }
    };

    const handleResetClick = () => {
      soundEngine.unlock();
      if (activeModule === 'thisismylabs') {
        timlEngineRef.current?.reset();
      } else {
        crushWorldRef.current?.reset(crushConfig, arenaCX, arenaCY, arenaRadius);
        setBurstBanner(null);
      }
    };

    return (
      <section className="flex flex-col h-full items-center justify-between gap-2.5 min-h-[540px]">
        {/* Status Strip Above Canvas */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0d1119] border border-slate-800/90 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono-tech text-[10px]">
              <ShieldCheck className="w-3 h-3" />
              {activeModule === 'thisismylabs'
                ? 'PARABOLİK YERÇEKİMİ AKTİF'
                : 'SIKIŞMADAN PATLAMA YOK ✓'}
            </span>
            <span className="text-slate-400 hidden sm:inline">
              {activeModule === 'thisismylabs'
                ? 'This Is My Labs · Canlı 3D Projeksiyon & Akortlu Nota Motoru'
                : 'Tuvale tıklayarak ekstra top bırakabilirsiniz · Ses için ekrana dokunun'}
            </span>
          </div>
          <span className="font-mono-tech text-[10px] text-amber-400/90">
            {logicalW}×{logicalH} ({aspectMode})
          </span>
        </div>

        {/* Center Canvas Container */}
        <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden rounded-xl bg-[#07090e] border border-slate-800/90 shadow-2xl p-2">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="rounded-lg shadow-2xl border border-slate-800/80 cursor-crosshair max-h-[calc(100vh-225px)] max-w-full object-contain"
            style={{
              aspectRatio: `${logicalW} / ${logicalH}`,
            }}
          />

          {/* Platform Exploded Dramatic Action Overlay */}
          {burstBanner && activeModule !== 'thisismylabs' && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-xl bg-red-950/90 backdrop-blur-md border border-red-500/70 shadow-2xl shadow-red-600/30 flex items-center gap-3">
              <div>
                <div className="text-xs font-display font-bold text-red-200 tracking-wide">
                  PLATFORM DAYANAMADI VE PATLADI!
                </div>
                <div className="text-[11px] font-mono-tech text-red-300/90">
                  {burstBanner.count.toLocaleString('tr-TR')} top · {burstBanner.sec.toFixed(2)} saniyede parçalandı
                </div>
              </div>
              <button
                onClick={handleResetClick}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Tekrar Başlat</span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom Industrial Transport Bar */}
        <div className="w-full px-3 py-2 rounded-xl industrial-panel flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                soundEngine.unlock();
                setIsPaused((p) => !p);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition cursor-pointer"
            >
              {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}
              <span>{isPaused ? 'Devam Et' : 'Duraklat'}</span>
            </button>

            <button
              onClick={handleResetClick}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sıfırla</span>
            </button>

            {activeModule !== 'thisismylabs' && (
              <>
                <button
                  onClick={() => handleDropBalls(1)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-mono-tech transition cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>+1 Top</span>
                </button>
                <button
                  onClick={() => handleDropBalls(10)}
                  className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-orange-300 text-xs font-mono-tech transition cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>+10 Top</span>
                </button>
              </>
            )}
          </div>

          {/* Simulation Time Speed Selector */}
          <div className="flex items-center gap-1 bg-[#080a0f] p-0.5 rounded-lg border border-slate-800">
            <FastForward className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5" />
            {[0.5, 1, 1.5, 2].map((spd) => (
              <button
                key={spd}
                onClick={() => setTimeScale(spd)}
                className={`px-2 py-1 rounded text-[11px] font-mono-tech transition cursor-pointer ${
                  timeScale === spd
                    ? 'bg-amber-500/25 text-amber-300 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }
);

SimulationViewport.displayName = 'SimulationViewport';
