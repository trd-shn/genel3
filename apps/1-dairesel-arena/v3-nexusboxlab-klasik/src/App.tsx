import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  PlusCircle,
  Volume2,
  VolumeX,
  Video,
  Square,
  ChevronLeft,
  ChevronRight,
  Smartphone,
  Monitor,
  Zap,
  Gauge,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import { LiveStats, MachineId, PopSoundId, SimulationConfig } from './types/simulation';
import { MACHINES } from './engine/machines';
import { IndustrialAudioEngine } from './engine/audio';
import { PhysicsWorld } from './engine/physics';
import { IndustrialRenderer } from './engine/renderer';
import { ControlPanel } from './components/ControlPanel';

const DEFAULT_CONFIG: SimulationConfig = {
  machineId: 'c-press',
  arenaShape: 'ring',
  arenaScale: 0.96,
  ramSpeed: 1.05,
  speedUpPerSmash: 0.8,
  ramSize: 1.0,
  machineAngleDeg: 0,
  constantRotation: 0,
  ramStyle: 'signature-steel',

  ballRadius: 13.5,
  ballSpeed: 290,
  copiesPerCrush: 3,
  startingBalls: 5,
  gravity: 0,
  crushThreshold: 1.0,
  ballStyle: 'glossy',
  ballTheme: 'spectrum',
  maxBallsSafetyCap: 950,

  crushEffect: 'sparks',
  backdropStyle: 'workshop-grid',
  showTelemetryHud: true,
  showForceVectors: false,
  aspectMode: 'vertical-9-16',
  titleText: '',

  burstMode: 'auto-overflow',
  burstBallCount: 280,
  burstTimerSec: 30,
  autoRestartAfterBurst: false,

  soundEnabled: true,
  masterVolume: 0.72,
  popSound: 'bubble-pop',
  machineAudio: true,
  explosionAudio: true,

  customBallImageUrl: null,
  customBackdropImageUrl: null,
};

export function App() {
  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_CONFIG);
  const [isRunning, setIsRunning] = useState(true);
  const [timeScale, setTimeScale] = useState(1);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [stats, setStats] = useState<LiveStats>({
    ballCount: DEFAULT_CONFIG.startingBalls,
    totalCrushes: 0,
    fillPercent: 0,
    pressureBar: 0,
    integrityPercent: 100,
    currentSpeedMult: 1,
    elapsedSec: 0,
    isBurst: false,
    fps: 60,
    pinchedCount: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef<SimulationConfig>(config);
  const runningRef = useRef(isRunning);
  const timeScaleRef = useRef(timeScale);

  const audioRef = useRef<IndustrialAudioEngine | null>(null);
  const worldRef = useRef<PhysicsWorld | null>(null);
  const rendererRef = useRef<IndustrialRenderer | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);

  configRef.current = config;
  runningRef.current = isRunning;
  timeScaleRef.current = timeScale;

  // Lazy-init engines once
  if (!audioRef.current) {
    audioRef.current = new IndustrialAudioEngine();
  }
  if (!worldRef.current) {
    worldRef.current = new PhysicsWorld(audioRef.current);
  }
  if (!rendererRef.current) {
    rendererRef.current = new IndustrialRenderer();
  }

  // Sync audio volume live
  useEffect(() => {
    audioRef.current?.setVolume(config.masterVolume, config.soundEnabled);
  }, [config.masterVolume, config.soundEnabled]);

  // Compute logical canvas resolution (crisp 9:16 vertical or widescreen studio)
  const logicalWidth = config.aspectMode === 'vertical-9-16' ? 540 : 840;
  const logicalHeight = config.aspectMode === 'vertical-9-16' ? 960 : 720;

  // Rebuild arena on shape / scale / aspect change
  useEffect(() => {
    const world = worldRef.current;
    if (!world) return;
    world.resize(logicalWidth, logicalHeight, configRef.current);
  }, [logicalWidth, logicalHeight, config.arenaShape, config.arenaScale]);

  // Reset simulation initially and when explicitly triggered
  const handleReset = useCallback((overrideCfg?: SimulationConfig) => {
    const world = worldRef.current;
    if (!world) return;
    const cfg = overrideCfg || configRef.current;
    const w = cfg.aspectMode === 'vertical-9-16' ? 540 : 840;
    const h = cfg.aspectMode === 'vertical-9-16' ? 960 : 720;
    world.resize(w, h, cfg);
    world.reset(cfg);
  }, []);

  useEffect(() => {
    handleReset(DEFAULT_CONFIG);
  }, [handleReset]);

  // Main 60 FPS Simulation & Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let fpsFrames = 0;
    let fpsAccum = 0;
    let currentFps = 60;
    let hudTimer = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      fpsFrames++;
      fpsAccum += rawDt;
      if (fpsAccum >= 0.4) {
        currentFps = Math.round(fpsFrames / fpsAccum);
        fpsFrames = 0;
        fpsAccum = 0;
      }

      const world = worldRef.current;
      const renderer = rendererRef.current;
      const canvas = canvasRef.current;
      const cfg = configRef.current;

      if (world && renderer && canvas) {
        if (runningRef.current) {
          world.step(rawDt * timeScaleRef.current, cfg);
        } else {
          // Still refresh machine geometry if user tweaks sliders while paused!
          world.rebuildArena(cfg);
        }

        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const targetW = Math.round(world.width * dpr);
        const targetH = Math.round(world.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderer.render(ctx, world, cfg);
          ctx.restore();
        }

        hudTimer += rawDt;
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          setStats(world.getStats(currentFps));
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Recording timer
  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const id = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const handleConfigChange = useCallback(
    (patch: Partial<SimulationConfig>, shouldReset = false) => {
      audioRef.current?.ensureInit();
      setConfig((prev) => {
        const next = { ...prev, ...patch };
        configRef.current = next;
        if (shouldReset) {
          handleReset(next);
        }
        return next;
      });
    },
    [handleReset]
  );

  const handleSelectMachine = useCallback(
    (machineId: MachineId) => {
      audioRef.current?.ensureInit();
      const def = MACHINES.find((m) => m.id === machineId);
      setConfig((prev) => {
        const next: SimulationConfig = {
          ...prev,
          machineId,
          arenaShape: def?.defaultArena ?? prev.arenaShape,
        };
        configRef.current = next;
        handleReset(next);
        return next;
      });
    },
    [handleReset]
  );

  const cycleMachine = useCallback(
    (delta: number) => {
      const idx = MACHINES.findIndex((m) => m.id === configRef.current.machineId);
      const nextIdx = (idx + delta + MACHINES.length) % MACHINES.length;
      handleSelectMachine(MACHINES[nextIdx].id);
    },
    [handleSelectMachine]
  );

  const handleTestPopSound = useCallback((soundId: PopSoundId) => {
    audioRef.current?.ensureInit();
    audioRef.current?.setVolume(configRef.current.masterVolume, true);
    audioRef.current?.playPop(soundId, 1.1, true);
  }, []);

  const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    audioRef.current?.ensureInit();
    const world = worldRef.current;
    const canvas = canvasRef.current;
    if (!world || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = world.width / rect.width;
    const scaleY = world.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Spawn 1 interactive ball where clicked if inside viewport
    const cfg = configRef.current;
    if (world.balls.length < cfg.maxBallsSafetyCap) {
      const ang = Math.random() * Math.PI * 2;
      const spd = cfg.ballSpeed;
      world.balls.push({
        id: Math.floor(Math.random() * 1e9),
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: cfg.ballRadius,
        angle: 0,
        omega: (Math.random() - 0.5) * 6,
        hue: Math.random() * 360,
        color: '#fbbf24',
        accentColor: '#f59e0b',
        age: 0,
        spawnImmunity: 0.28,
        crushStrain: 0,
        squash: 0,
        squashAngle: 0,
        pinchedThisFrame: false,
        ramPressureDepth: 0,
        sumImpulseMag: 0,
        netImpulseX: 0,
        netImpulseY: 0,
        directRamCount: 0,
        maxPenetration: 0,
        contactSources: [],
        flashTimer: 0.16,
      });
    }
  }, []);

  const toggleRecording = useCallback(() => {
    audioRef.current?.ensureInit();
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;

    try {
      const videoStream = canvas.captureStream(60);
      const audioStream = audioRef.current?.getMediaStream();
      const tracks = [...videoStream.getVideoTracks()];
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';
      const recorder = new MediaRecorder(combined, {
        mimeType,
        videoBitsPerSecond: 6_500_000,
      });

      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `nexusboxlab-${configRef.current.machineId}-${Date.now()}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      };

      recorder.start(200);
      recorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      setIsRecording(false);
    }
  }, [isRecording]);

  const activeMachine = MACHINES.find((m) => m.id === config.machineId) || MACHINES[0];
  const machineIdx = MACHINES.findIndex((m) => m.id === config.machineId) + 1;
  const isCritical = stats.integrityPercent < 40 || stats.isBurst;

  return (
    <div className="h-screen w-screen bg-[#080a0e] text-slate-100 flex flex-col lg:flex-row overflow-hidden">
      {/* LEFT SINGLE-PANEL INDUSTRIAL CONSOLE */}
      <ControlPanel
        config={config}
        onChange={handleConfigChange}
        onSelectMachine={handleSelectMachine}
        onTestPopSound={handleTestPopSound}
      />

      {/* RIGHT / CENTER LIVE INDUSTRIAL SIMULATION STAGE */}
      <main className="flex-1 flex flex-col h-full min-w-0 bg-[radial-gradient(ellipse_at_top,#121722_0%,#080a0e_70%)] overflow-hidden">
        {/* TOP TELEMETRY & QUICK MACHINE SWITCHER BAR */}
        <header className="px-4 py-2.5 border-b border-slate-800/90 bg-[#0c1017]/90 backdrop-blur flex flex-wrap items-center justify-between gap-2 shrink-0">
          {/* Quick 1-Click Machine Stepper */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => cycleMachine(-1)}
              className="p-1.5 rounded-md bg-[#141923] hover:bg-[#1c2331] border border-slate-700/80 text-slate-300 cursor-pointer"
              title="Önceki Makine"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="px-3 py-1 rounded-md bg-[#131823] border border-slate-700/80 flex items-center gap-2">
              <span className="font-mono-tech text-[10px] text-amber-400">
                #{String(machineIdx).padStart(2, '0')}/14
              </span>
              <span className="font-display font-semibold text-xs text-slate-100">
                {activeMachine.name}
              </span>
              <span className="hidden sm:inline text-[11px] text-slate-400">
                — {activeMachine.trSubtitle}
              </span>
            </div>
            <button
              onClick={() => cycleMachine(1)}
              className="p-1.5 rounded-md bg-[#141923] hover:bg-[#1c2331] border border-slate-700/80 text-slate-300 cursor-pointer"
              title="Sonraki Makine"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Live Industrial Pressure & Physics Telemetry Readout */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-3 px-3 py-1 rounded-md bg-[#0f131b] border border-slate-800 font-mono-tech text-[11px]">
              <span className="text-slate-400">
                TOP <strong className="text-white">{stats.ballCount}</strong>
              </span>
              <span className="text-slate-700">|</span>
              <span className="text-slate-400">
                EZİLEN <strong className="text-amber-400">{stats.totalCrushes}</strong>
              </span>
              <span className="text-slate-700">|</span>
              <span className="text-slate-400 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                <strong className={isCritical ? 'text-red-400 animate-pulse' : 'text-cyan-300'}>
                  {stats.pressureBar} BAR
                </strong>
              </span>
              <span className="text-slate-700 hidden md:inline">|</span>
              <span className="text-slate-400 hidden md:inline">
                DOLULUK <strong className="text-emerald-400">{stats.fillPercent}%</strong>
              </span>
              <span className="text-slate-700 hidden xl:inline">|</span>
              <span className="text-slate-500 hidden xl:flex items-center gap-1">
                <Activity className="w-3 h-3" />
                {stats.fps} FPS
              </span>
            </div>

            {/* Aspect Ratio Toggle (9:16 Vertical vs Wide) */}
            <div className="flex items-center rounded-md overflow-hidden border border-slate-700/80 bg-[#12161f]">
              <button
                onClick={() => handleConfigChange({ aspectMode: 'vertical-9-16' })}
                className={`px-2 py-1.5 text-[11px] flex items-center gap-1 cursor-pointer ${
                  config.aspectMode === 'vertical-9-16'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="9:16 Dikey TikTok/Shorts Formatı"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">9:16</span>
              </button>
              <button
                onClick={() => handleConfigChange({ aspectMode: 'studio-wide' })}
                className={`px-2 py-1.5 text-[11px] flex items-center gap-1 cursor-pointer ${
                  config.aspectMode === 'studio-wide'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Geniş Stüdyo Görünümü"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Geniş</span>
              </button>
            </div>

            {/* Live Video Recorder with Audio */}
            <button
              onClick={toggleRecording}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 border transition-all cursor-pointer ${
                isRecording
                  ? 'bg-red-600 hover:bg-red-500 border-red-400 text-white shadow-lg shadow-red-600/35 animate-pulse'
                  : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 border-amber-300/60 text-slate-950 font-semibold shadow-md shadow-amber-500/20'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Durdur ({recordSeconds}s)</span>
                </>
              ) : (
                <>
                  <Video className="w-3.5 h-3.5" />
                  <span>Video Kaydet</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* CENTER SIMULATION VIEWPORT */}
        <div className="flex-1 relative flex items-center justify-center p-3 sm:p-4 overflow-hidden min-h-0">
          {/* Overload Alert Banner */}
          {stats.isBurst && (
            <div className="absolute top-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 px-4 py-2 rounded-lg bg-red-950/90 border border-red-500/70 shadow-2xl shadow-red-950/80 backdrop-blur">
              <AlertTriangle className="w-4 h-4 text-red-400 animate-bounce" />
              <span className="font-display font-bold text-xs tracking-wide text-red-200">
                HAZNE AŞIRI DOLULUKTAN PATLADI! ({stats.ballCount} TOP)
              </span>
              <button
                onClick={() => handleReset()}
                className="ml-1 px-2.5 py-1 rounded bg-red-500 hover:bg-red-400 text-slate-950 font-semibold text-[11px] cursor-pointer"
              >
                Tekrar Başlat
              </button>
            </div>
          )}

          {/* Industrial Framed Viewport Canvas */}
          <div
            className="relative flex items-center justify-center max-h-full max-w-full rounded-xl p-1.5 bg-gradient-to-b from-slate-700/60 via-slate-800/80 to-slate-950 shadow-[0_0_50px_rgba(0,0,0,0.85)] border border-slate-700/70"
            style={{
              aspectRatio: `${logicalWidth} / ${logicalHeight}`,
              height: '100%',
              maxWidth: '100%',
            }}
          >
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className="w-full h-full rounded-lg block cursor-crosshair bg-black"
              title="Hazne içine tıklayarak yeni top bırakabilirsiniz"
            />
          </div>
        </div>

        {/* BOTTOM INDUSTRIAL TRANSPORT & TEST BAR */}
        <footer className="px-4 py-2.5 border-t border-slate-800/90 bg-[#0c1017]/95 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                audioRef.current?.ensureInit();
                setIsRunning((r) => !r);
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 border cursor-pointer transition-all ${
                isRunning
                  ? 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100'
                  : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-slate-950'
              }`}
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isRunning ? 'Duraklat' : 'Başlat'}</span>
            </button>

            <button
              onClick={() => handleReset()}
              className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 bg-[#141923] hover:bg-[#1c2331] border border-slate-700 text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sıfırla</span>
            </button>

            <button
              onClick={() => {
                audioRef.current?.ensureInit();
                worldRef.current?.addExtraBalls(configRef.current, 10);
              }}
              className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+10 Top Ekle</span>
            </button>

            <button
              onClick={() => {
                audioRef.current?.ensureInit();
                worldRef.current?.triggerPlatformExplosion(configRef.current);
              }}
              className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 cursor-pointer"
              title="Hazneyi Anında Patlatarak Test Et"
            >
              <Zap className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Patlatma Testi</span>
            </button>
          </div>

          {/* Slow-Mo Inspection & Quick Mute */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-[#12161f] p-1 rounded-md border border-slate-800">
              <span className="text-[10px] font-mono-tech text-slate-500 px-1.5 hidden sm:inline">
                ZAMAN:
              </span>
              {[0.25, 0.5, 1, 1.5].map((ts) => (
                <button
                  key={ts}
                  onClick={() => setTimeScale(ts)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono-tech cursor-pointer transition-colors ${
                    timeScale === ts
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ts}x
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                audioRef.current?.ensureInit();
                handleConfigChange({ soundEnabled: !config.soundEnabled });
              }}
              className={`p-1.5 rounded-md border cursor-pointer ${
                config.soundEnabled
                  ? 'bg-[#141923] border-slate-700 text-amber-400 hover:bg-[#1c2331]'
                  : 'bg-red-950/40 border-red-500/40 text-red-400'
              }`}
              title={config.soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
            >
              {config.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default App;
