import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Flame,
  Maximize2,
  Menu,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Square,
  Video,
  Volume2,
  VolumeX,
  X,
  Dices,
} from 'lucide-react';
import {
  AspectMode,
  LiveTelemetry,
  ModuleId,
  NexusConfig,
  SplitworksConfig,
  TimlConfig,
} from './types/simulation';
import { CrushingPhysicsEngine, findGoodSplitworksSeed, PhysicsEngineParams } from './engine/physicsEngine';
import { renderCrushingScene } from './engine/industrialRenderer';
import { TimlMarbleEngine } from './engine/timlEngine';
import { soundEngine } from './engine/soundEngine';
import { LeftPanel } from './components/LeftPanel';
import { useVideoRecorder } from './components/useVideoRecorder';

const DEFAULT_NEXUS: NexusConfig = {
  machine: 'c-press',
  arena: 'ring',
  ballStyle: 'glossy',
  ramMaterial: 'industrial-steel',
  crushEffect: 'mixed',
  popSound: 'pop',
  palette: 'cyber',
  backdrop: 'factory-dark',
  initialBalls: 2,
  splitCount: 2,
  ballRadius: 8.5,
  gravity: 460,
  restitution: 0.76,
  machineSpeed: 1.08,
  pinchThreshold: 1.0,
  burstMode: 'physics',
  burstBallLimit: 450,
  burstTimeLimit: 20,
  ringStrength: 1.0,
  titleText: 'Sıkıştıkça Çoğalan Toplar',
  showTitle: true,
  showGauge: true,
  machineSounds: true,
  ballImageUrl: null,
  backdropImageUrl: null,
};

const DEFAULT_SPLITWORKS: SplitworksConfig = {
  machine: 'hydraulic-press',
  seed: 101,
  palette: 'candy',
  ballStyle: 'candy',
  ramMaterial: 'industrial-steel',
  backdrop: 'factory-dark',
  popSound: 'pop',
  crushEffect: 'mixed',
  ballRadius: 8.5,
  gravity: 520,
  machineSpeed: 1.12,
  splitCount: 2,
  ringStrength: 1.0,
  burstMode: 'physics',
  burstBallLimit: 450,
  targetQuestionCount: 450,
  questionTemplate: '{target} topa ulaşabilecek mi?',
  showQuestion: true,
  channelName: '@forgelab_fizik',
  customSubline: '1 TOP VS SANAYİ MAKİNESİ',
  machineSounds: true,
};

const DEFAULT_TIML: TimlConfig = {
  mode: 'engine-lite',
  pattern: 'ember-bloom',
  marbleCount: 1200,
  petals: 5,
  bpm: 96,
  gravity: 9.81,
  palette: 'ember',
  scale: 'pentatonic',
  cameraTilt: 0.54,
  autoOrbit: true,
  orbitSpeed: 0.24,
  showShadows: true,
  showRipples: true,
  loopOverflowBurst: false,
  pixelPreset: 'heart',
  pixelInitials: 'AK',
  pixelImageUrl: null,
  pixelBounceBpm: 92,
  pixelPalette: 'ember',
  pixelBgColor: '#0b0e14',
  titleText: '01 Ember Bloom · Gerçek Yerçekimi',
  showTitle: true,
};

const EMPTY_TELEMETRY: LiveTelemetry = {
  ballCount: 1,
  totalCrushes: 0,
  elapsed: 0,
  fillRatio: 0,
  pressureMPa: 0,
  ringStress: 0,
  pinchedNow: 0,
  maxCompression: 0,
  isBurst: false,
  burstTime: null,
  burstBallCount: null,
  burstPressureMPa: null,
  fps: 60,
  sixChecks: {
    firstCrushInWindow: null,
    firstCrushTime: null,
    fourBallsBy5s: null,
    ballsAt5s: null,
    maxSilenceOk: true,
    maxSilence: 0,
    luckyEscape: false,
    luckyEscapeCount: 0,
    burstInWindow: null,
    stoppedShortOfTarget: null,
  },
};

function buildEngineParams(mod: 'nexus' | 'splitworks', nexus: NexusConfig, sw: SplitworksConfig): PhysicsEngineParams {
  if (mod === 'nexus') {
    return {
      mode: 'nexus',
      nexusMachine: nexus.machine,
      arenaShape: nexus.arena,
      palette: nexus.palette,
      initialBalls: nexus.initialBalls,
      splitCount: nexus.splitCount,
      ballRadius: nexus.ballRadius,
      gravity: nexus.gravity,
      restitution: nexus.restitution,
      machineSpeed: nexus.machineSpeed,
      pinchThreshold: nexus.pinchThreshold,
      burstMode: nexus.burstMode,
      burstBallLimit: nexus.burstBallLimit,
      burstTimeLimit: nexus.burstTimeLimit,
      ringStrength: nexus.ringStrength,
      crushEffect: nexus.crushEffect,
      popSound: nexus.popSound,
      machineSounds: nexus.machineSounds,
      targetQuestionCount: nexus.burstBallLimit,
      seed: Math.floor(1 + Math.random() * 99999),
    };
  }
  return {
    mode: 'splitworks',
    splitworksMachine: sw.machine,
    arenaShape: 'ring',
    palette: sw.palette,
    initialBalls: 1,
    splitCount: sw.splitCount,
    ballRadius: sw.ballRadius,
    gravity: sw.gravity,
    restitution: 0.74,
    machineSpeed: sw.machineSpeed,
    pinchThreshold: 1.0,
    burstMode: sw.burstMode,
    burstBallLimit: sw.burstBallLimit,
    burstTimeLimit: 22,
    ringStrength: sw.ringStrength,
    crushEffect: sw.crushEffect,
    popSound: sw.popSound,
    machineSounds: sw.machineSounds,
    targetQuestionCount: sw.targetQuestionCount,
    seed: sw.seed,
  };
}

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('splitworks');
  const [nexus, setNexus] = useState<NexusConfig>(DEFAULT_NEXUS);
  const [splitworks, setSplitworks] = useState<SplitworksConfig>(DEFAULT_SPLITWORKS);
  const [timl, setTiml] = useState<TimlConfig>(DEFAULT_TIML);

  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState<number>(1);
  const [aspectMode, setAspectMode] = useState<AspectMode>('9:16');
  const [muted, setMuted] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [showPinchVectors, setShowPinchVectors] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>(EMPTY_TELEMETRY);
  const [findingSeed, setFindingSeed] = useState(false);
  const [seedReport, setSeedReport] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);

  // Refs synced for lock-free 60fps animation loop
  const moduleRef = useRef<ModuleId>(activeModule);
  const nexusRef = useRef<NexusConfig>(nexus);
  const swRef = useRef<SplitworksConfig>(splitworks);
  const timlRef = useRef<TimlConfig>(timl);
  const pausedRef = useRef(paused);
  const timeScaleRef = useRef(timeScale);
  const vectorsRef = useRef(showPinchVectors);

  moduleRef.current = activeModule;
  nexusRef.current = nexus;
  swRef.current = splitworks;
  timlRef.current = timl;
  pausedRef.current = paused;
  timeScaleRef.current = timeScale;
  vectorsRef.current = showPinchVectors;

  // Custom uploaded images cache
  const ballImgRef = useRef<HTMLImageElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const pixelImgRef = useRef<HTMLImageElement | null>(null);

  // Engine instances
  const physicsRef = useRef<CrushingPhysicsEngine | null>(null);
  const timlEngineRef = useRef<TimlMarbleEngine | null>(null);

  const { isRecording, recordSeconds, startRecording, stopRecording, error: recError } = useVideoRecorder();

  const unlockAudio = useCallback(() => {
    soundEngine.ensureInit();
    setAudioUnlocked(true);
  }, []);

  // Load uploaded custom images smoothly
  useEffect(() => {
    if (!nexus.ballImageUrl) {
      ballImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = nexus.ballImageUrl;
    ballImgRef.current = img;
  }, [nexus.ballImageUrl]);

  useEffect(() => {
    if (!nexus.backdropImageUrl) {
      bgImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = nexus.backdropImageUrl;
    bgImgRef.current = img;
  }, [nexus.backdropImageUrl]);

  useEffect(() => {
    if (!timl.pixelImageUrl) {
      pixelImgRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      timlEngineRef.current?.syncPixel(timlRef.current, img);
    };
    img.src = timl.pixelImageUrl;
    pixelImgRef.current = img;
  }, [timl.pixelImageUrl]);

  // Initialize engines once
  if (!physicsRef.current) {
    physicsRef.current = new CrushingPhysicsEngine(buildEngineParams('splitworks', DEFAULT_NEXUS, DEFAULT_SPLITWORKS));
  }
  if (!timlEngineRef.current) {
    timlEngineRef.current = new TimlMarbleEngine(DEFAULT_TIML);
  }

  // Sync live parameters without resetting ongoing crush run!
  useEffect(() => {
    if (activeModule === 'nexus' && physicsRef.current) {
      physicsRef.current.updateLiveParams({
        arenaShape: nexus.arena,
        palette: nexus.palette,
        splitCount: nexus.splitCount,
        ballRadius: nexus.ballRadius,
        gravity: nexus.gravity,
        restitution: nexus.restitution,
        machineSpeed: nexus.machineSpeed,
        pinchThreshold: nexus.pinchThreshold,
        burstMode: nexus.burstMode,
        burstBallLimit: nexus.burstBallLimit,
        burstTimeLimit: nexus.burstTimeLimit,
        ringStrength: nexus.ringStrength,
        crushEffect: nexus.crushEffect,
        popSound: nexus.popSound,
        machineSounds: nexus.machineSounds,
        targetQuestionCount: nexus.burstBallLimit,
      });
    }
  }, [activeModule, nexus]);

  useEffect(() => {
    if (activeModule === 'splitworks' && physicsRef.current) {
      physicsRef.current.updateLiveParams({
        palette: splitworks.palette,
        splitCount: splitworks.splitCount,
        ballRadius: splitworks.ballRadius,
        gravity: splitworks.gravity,
        machineSpeed: splitworks.machineSpeed,
        ringStrength: splitworks.ringStrength,
        burstMode: splitworks.burstMode,
        burstBallLimit: splitworks.burstBallLimit,
        crushEffect: splitworks.crushEffect,
        popSound: splitworks.popSound,
        machineSounds: splitworks.machineSounds,
        targetQuestionCount: splitworks.targetQuestionCount,
      });
    }
  }, [activeModule, splitworks]);

  const resetActiveSim = useCallback(
    (overrideMod?: ModuleId, overrideNexus?: NexusConfig, overrideSw?: SplitworksConfig, overrideTiml?: TimlConfig) => {
      const m = overrideMod ?? moduleRef.current;
      const nx = overrideNexus ?? nexusRef.current;
      const sw = overrideSw ?? swRef.current;
      const tm = overrideTiml ?? timlRef.current;

      if (m === 'timl') {
        timlEngineRef.current?.reset(tm, pixelImgRef.current);
      } else {
        physicsRef.current?.reset(buildEngineParams(m, nx, sw));
      }
      setPaused(false);
    },
    []
  );

  // Switch between the 3 sites/modules cleanly
  const handleSwitchModule = (mod: ModuleId) => {
    unlockAudio();
    if (isRecording) stopRecording();
    setActiveModule(mod);
    setSeedReport(null);
    resetActiveSim(mod);
  };

  const handleSelectNexusMachine = (id: NexusConfig['machine']) => {
    unlockAudio();
    const next = { ...nexusRef.current, machine: id };
    setNexus(next);
    resetActiveSim('nexus', next);
    setSidebarOpen(false);
  };

  const handleSelectSplitworksMachine = (id: SplitworksConfig['machine']) => {
    unlockAudio();
    const next = { ...splitworks, machine: id };
    setSplitworks(next);
    setSeedReport(null);
    resetActiveSim('splitworks', undefined, next);
    setSidebarOpen(false);
  };

  // Update initialBalls reset in Nexus immediately when user tweaks slider
  const prevInitBallsRef = useRef(nexus.initialBalls);
  useEffect(() => {
    if (activeModule === 'nexus' && nexus.initialBalls !== prevInitBallsRef.current) {
      prevInitBallsRef.current = nexus.initialBalls;
      resetActiveSim('nexus', nexus);
    }
  }, [activeModule, nexus, resetActiveSim]);

  // Update TIML pattern title nicely
  useEffect(() => {
    const names: Record<TimlConfig['pattern'], string> = {
      'tide-cone': '02 Tide Cone · Gerçek Yerçekimi',
      'ember-bloom': '01 Ember Bloom · Gerçek Yerçekimi',
      'spiral-galaxy': '03 Spiral Galaxy · Gerçek Yerçekimi',
      'pulse-dome': '04 Pulse Dome · Gerçek Yerçekimi',
      'helix-ring': '05 Helix Ring · Gerçek Yerçekimi',
      'ripple-disc': '06 Ripple Disc · Gerçek Yerçekimi',
      'cross-wave': '07 Cross Wave · Gerçek Yerçekimi',
      'vortex-crown': '08 Vortex Crown · Gerçek Yerçekimi',
    };
    setTiml((p) => (p.titleText === names[p.pattern] ? p : { ...p, titleText: names[p.pattern] }));
  }, [timl.pattern]);

  // Splitworks 6-check Auto-Take Seed Finder
  const handleFindGoodSeed = useCallback(() => {
    unlockAudio();
    setFindingSeed(true);
    setSeedReport('Başlatılıyor...');
    window.setTimeout(() => {
      const sw = swRef.current;
      const start = Math.floor(100 + Math.random() * 88000);
      const result = findGoodSplitworksSeed(buildEngineParams('splitworks', nexusRef.current, sw), start, 10);
      const updated: SplitworksConfig = {
        ...sw,
        seed: result.seed,
        targetQuestionCount: result.suggestedTarget,
      };
      setSplitworks(updated);
      setSeedReport(
        `Seed #${result.seed} seçildi · ~${result.burstTime}s · ${result.burstCount} top (Hedef: ${result.suggestedTarget}, ${result.suggestedTarget - result.burstCount} kala!)`
      );
      resetActiveSim('splitworks', undefined, updated);
      setFindingSeed(false);
    }, 30);
  }, [resetActiveSim, unlockAudio]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        unlockAudio();
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        unlockAudio();
        resetActiveSim();
      } else if (e.key === 'v' || e.key === 'V') {
        setShowPinchVectors((v) => !v);
      } else if (e.key === 'b' || e.key === 'B') {
        if (moduleRef.current !== 'timl') physicsRef.current?.addExtraBall();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resetActiveSim, unlockAudio]);

  // Main 60 FPS high-DPI canvas simulation & rendering loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let fpsFrames = 0;
    let fpsClock = lastTs;
    let currentFps = 60;
    let lastHudPush = 0;

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const wrap = stageWrapRef.current;
      if (!canvas || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
    };

    const ro = new ResizeObserver(resizeCanvas);
    if (stageWrapRef.current) ro.observe(stageWrapRef.current);
    resizeCanvas();

    const loop = (ts: number) => {
      rafId = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      fpsFrames++;
      if (ts - fpsClock >= 450) {
        currentFps = Math.round((fpsFrames * 1000) / (ts - fpsClock));
        fpsFrames = 0;
        fpsClock = ts;
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const logicalW = canvas.width / dpr;
      const logicalH = canvas.height / dpr;

      const mod = moduleRef.current;
      const stepDt = rawDt * timeScaleRef.current;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (mod === 'timl') {
        const tm = timlRef.current;
        const eng = timlEngineRef.current!;
        if (!pausedRef.current) {
          eng.step(stepDt, tm, pixelImgRef.current);
        }
        eng.render(ctx, logicalW, logicalH, tm);

        if (ts - lastHudPush >= 85) {
          lastHudPush = ts;
          setTelemetry(eng.getTelemetry(tm, currentFps));
        }
      } else {
        const eng = physicsRef.current!;
        if (!pausedRef.current) {
          // Run fixed-cap step chunks so 1.5x / 2x fast-forward stays rock-solid with zero tunneling!
          let remain = stepDt;
          let guard = 0;
          while (remain > 0.0005 && guard < 3) {
            const chunk = Math.min(0.018, remain);
            eng.step(chunk);
            remain -= chunk;
            guard++;
          }
        }

        if (mod === 'nexus') {
          const nx = nexusRef.current;
          renderCrushingScene(ctx, logicalW, logicalH, eng, {
            mode: 'nexus',
            backdrop: nx.backdrop,
            ballStyle: nx.ballStyle,
            ramMaterial: nx.ramMaterial,
            showPinchVectors: vectorsRef.current,
            titleText: nx.titleText,
            showTitle: nx.showTitle,
            showGauge: nx.showGauge,
            ballImage: ballImgRef.current,
            backdropImage: bgImgRef.current,
          });
        } else {
          const sw = swRef.current;
          renderCrushingScene(ctx, logicalW, logicalH, eng, {
            mode: 'splitworks',
            backdrop: sw.backdrop,
            ballStyle: sw.ballStyle,
            ramMaterial: sw.ramMaterial,
            showPinchVectors: vectorsRef.current,
            questionText: sw.questionTemplate,
            showQuestion: sw.showQuestion,
            targetCount: sw.targetQuestionCount,
            channelName: sw.channelName,
            customSubline: sw.customSubline,
            seed: sw.seed,
          });
        }

        if (ts - lastHudPush >= 75) {
          lastHudPush = ts;
          setTelemetry(eng.getTelemetry(currentFps));
        }
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [aspectMode]);

  const toggleMute = () => {
    unlockAudio();
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleRecordClick = () => {
    unlockAudio();
    if (isRecording) {
      stopRecording();
    } else {
      const prefix =
        activeModule === 'nexus'
          ? `nexus_${nexus.machine}`
          : activeModule === 'splitworks'
          ? `splitworks_${splitworks.machine}_s${splitworks.seed}`
          : `timl_${timl.mode === 'pixel-me' ? 'pixelme' : timl.pattern}`;
      startRecording(canvasRef.current, prefix);
    }
  };

  const stressPct = Math.round(Math.min(1, telemetry.ringStress) * 100);
  const fillPct = Math.round(Math.min(1.2, telemetry.fillRatio) * 100);
  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // Accent color for active module
  const modAccent =
    activeModule === 'nexus'
      ? { border: 'border-cyan-400/50', text: 'text-cyan-300', bg: 'bg-cyan-500/15', glow: 'shadow-[0_0_20px_rgba(34,211,238,0.12)]' }
      : activeModule === 'splitworks'
      ? { border: 'border-amber-400/50', text: 'text-amber-300', bg: 'bg-amber-500/15', glow: 'shadow-[0_0_20px_rgba(245,158,11,0.14)]' }
      : { border: 'border-rose-400/50', text: 'text-rose-300', bg: 'bg-rose-500/15', glow: 'shadow-[0_0_20px_rgba(251,113,133,0.14)]' };

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#080a0e] text-slate-100 overflow-hidden select-none">
      {/* ═══════════════════════ SLIM INDUSTRIAL TOP HEADER ═══════════════════════ */}
      <header className="h-[54px] shrink-0 bg-[#0d1016] border-b border-white/[0.08] px-2.5 lg:px-4 flex items-center justify-between gap-2 z-30">
        {/* Left: Mobile drawer trigger + Brand */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="lg:hidden p-2 rounded bg-[#161b24] border border-white/10 text-slate-200 cursor-pointer"
            aria-label="Kontrol Paneli"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-gradient-to-br from-amber-400 via-amber-500 to-orange-700 p-[1px] shadow-[0_0_16px_rgba(245,158,11,0.28)]">
              <div className="w-full h-full rounded-[3px] bg-[#12161f] flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <rect x="4" y="4" width="16" height="5" rx="1" />
                  <rect x="4" y="16" width="16" height="4" rx="1" />
                  <circle cx="12" cy="12.5" r="2.2" fill="currentColor" />
                  <line x1="7" y1="9" x2="7" y2="16" strokeWidth="1.2" opacity="0.45" />
                  <line x1="17" y1="9" x2="17" y2="16" strokeWidth="1.2" opacity="0.45" />
                </svg>
              </div>
            </div>
            <div className="hidden sm:block leading-none">
              <div className="font-display font-bold text-[14px] tracking-[0.08em] text-slate-100">
                FORGE<span className="text-amber-400">LAB</span>
              </div>
              <div className="text-[9px] font-mono-tech text-slate-500 tracking-wider mt-0.5">3-MODÜL FİZİK PANELİ</div>
            </div>
          </div>
        </div>

        {/* Center: The 3 Integrated Site Modules */}
        <nav className="flex items-center gap-1 bg-[#080a0e] p-1 rounded-lg border border-white/[0.07] overflow-x-auto max-w-full">
          {[
            {
              id: 'nexus' as ModuleId,
              title: 'NexusBoxLab',
              sub: '14 Makine',
              dot: 'bg-cyan-400',
              activeCls: 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200',
            },
            {
              id: 'splitworks' as ModuleId,
              title: 'Splitworks',
              sub: '8 Sanayi',
              dot: 'bg-amber-400',
              activeCls: 'bg-amber-500/15 border-amber-400/45 text-amber-200',
            },
            {
              id: 'timl' as ModuleId,
              title: 'ThisIsMyAI',
              sub: 'Bilye · 1024',
              dot: 'bg-rose-400',
              activeCls: 'bg-rose-500/15 border-rose-400/45 text-rose-200',
            },
          ].map((m) => {
            const active = activeModule === m.id;
            return (
              <button
                key={m.id}
                onClick={() => handleSwitchModule(m.id)}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-md border text-left transition-all cursor-pointer shrink-0 ${
                  active
                    ? m.activeCls
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${active ? m.dot : 'bg-slate-600'}`} />
                <span className="font-display font-bold text-[11.5px] sm:text-[12.5px] tracking-wide">{m.title}</span>
                <span className="hidden md:inline font-mono-tech text-[9.5px] opacity-65">· {m.sub}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Aspect selector + Sound + Video Record */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden xl:flex items-center bg-[#080a0e] p-0.5 rounded-md border border-white/[0.07]">
            {[
              { id: '9:16' as AspectMode, label: '9:16', Icon: Smartphone },
              { id: '1:1' as AspectMode, label: '1:1', Icon: Square },
              { id: 'wide' as AspectMode, label: 'Tam', Icon: Maximize2 },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setAspectMode(id)}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono-tech cursor-pointer transition-colors ${
                  aspectMode === id ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
                }`}
                title={`Ekran Oranı: ${label}`}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={toggleMute}
            className={`p-2 rounded-md border transition-colors cursor-pointer ${
              muted
                ? 'bg-[#141821] border-white/10 text-slate-500'
                : !audioUnlocked
                ? 'bg-amber-500/15 border-amber-400/45 text-amber-300'
                : 'bg-[#141821] border-white/10 text-slate-200 hover:border-white/25'
            }`}
            title={muted ? 'Sesi Aç' : !audioUnlocked ? 'Sesi Etkinleştir (Tıkla)' : 'Sesi Kapat'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={handleRecordClick}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md font-display font-bold text-[11px] uppercase tracking-wider border transition-all cursor-pointer ${
              isRecording
                ? 'bg-red-600 hover:bg-red-500 border-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]'
                : 'bg-amber-500 hover:bg-amber-400 border-amber-300/60 text-slate-950'
            }`}
          >
            {isRecording ? (
              <>
                <span className="w-2 h-2 rounded-full bg-white animate-rec" />
                <span className="font-mono-tech">{formatTime(recordSeconds)}</span>
                <span className="hidden sm:inline">DURDUR</span>
              </>
            ) : (
              <>
                <Video className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Video Kaydet</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* ═══════════════════════ MAIN SINGLE-PANEL WORKBENCH ═══════════════════════ */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Desktop docked left control panel */}
        <aside className="hidden lg:block w-[328px] shrink-0 h-full">
          <LeftPanel
            activeModule={activeModule}
            nexus={nexus}
            setNexus={setNexus}
            onSelectNexusMachine={handleSelectNexusMachine}
            splitworks={splitworks}
            setSplitworks={setSplitworks}
            onSelectSplitworksMachine={handleSelectSplitworksMachine}
            onFindGoodSeed={handleFindGoodSeed}
            findingSeed={findingSeed}
            seedReport={seedReport}
            timl={timl}
            setTiml={setTiml}
            telemetry={telemetry}
            onResetSim={() => resetActiveSim()}
          />
        </aside>

        {/* Mobile slide-over drawer */}
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 top-[54px] z-40 flex">
            <div className="w-[310px] max-w-[86vw] h-full shadow-2xl">
              <LeftPanel
                activeModule={activeModule}
                nexus={nexus}
                setNexus={setNexus}
                onSelectNexusMachine={handleSelectNexusMachine}
                splitworks={splitworks}
                setSplitworks={setSplitworks}
                onSelectSplitworksMachine={handleSelectSplitworksMachine}
                onFindGoodSeed={handleFindGoodSeed}
                findingSeed={findingSeed}
                seedReport={seedReport}
                timl={timl}
                setTiml={setTiml}
                telemetry={telemetry}
                onResetSim={() => resetActiveSim()}
              />
            </div>
            <div className="flex-1 bg-black/60 backdrop-blur-[2px]" onClick={() => setSidebarOpen(false)} />
          </div>
        )}

        {/* Center Hero Live Simulation Stage */}
        <main
          className="flex-1 min-w-0 h-full studio-grid-bg flex flex-col items-center justify-between p-2 sm:p-3 lg:p-4 relative overflow-hidden"
          onPointerDown={() => {
            if (!audioUnlocked) unlockAudio();
          }}
        >
          {/* Minimal Floating Top Industrial Telemetry Strip */}
          <div className="w-full max-w-[920px] flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0d1118]/90 border border-white/[0.08] backdrop-blur-md z-10 shrink-0">
            <div className="flex items-center gap-3 sm:gap-5">
              <div>
                <div className="text-[9px] font-display uppercase tracking-widest text-slate-500">
                  {activeModule === 'timl' ? 'Bilye' : 'Top Sayısı'}
                </div>
                <div className={`font-mono-tech font-bold text-[14px] sm:text-[16px] leading-tight ${modAccent.text}`}>
                  {(telemetry.isBurst && telemetry.burstBallCount !== null ? telemetry.burstBallCount : telemetry.ballCount).toLocaleString('tr-TR')}
                </div>
              </div>

              <div className="h-6 w-[1px] bg-white/[0.07]" />

              <div>
                <div className="text-[9px] font-display uppercase tracking-widest text-slate-500">
                  {activeModule === 'timl' ? (timl.mode === 'pixel-me' ? 'Sıçrama' : 'İniş') : 'Ezilme'}
                </div>
                <div className="font-mono-tech font-semibold text-[13px] sm:text-[14px] leading-tight text-slate-200">
                  {activeModule === 'timl' && timl.mode === 'pixel-me'
                    ? `${telemetry.timlBounce ?? 0}/10`
                    : telemetry.totalCrushes.toLocaleString('tr-TR')}
                </div>
              </div>

              {activeModule !== 'timl' && (
                <>
                  <div className="hidden sm:block h-6 w-[1px] bg-white/[0.07]" />
                  <div className="hidden sm:block">
                    <div className="text-[9px] font-display uppercase tracking-widest text-slate-500 flex items-center gap-1">
                      <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" />
                      Sıkışan
                    </div>
                    <div className="font-mono-tech font-semibold text-[13px] leading-tight text-slate-200">
                      <span className={telemetry.pinchedNow > 0 ? 'text-amber-300' : 'text-slate-400'}>
                        {telemetry.pinchedNow}
                      </span>
                      <span className="text-[10px] text-slate-500 ml-1">
                        ({Math.round(telemetry.maxCompression * 100)}%)
                      </span>
                    </div>
                  </div>
                </>
              )}

              <div className="hidden md:block h-6 w-[1px] bg-white/[0.07]" />
              <div className="hidden md:block">
                <div className="text-[9px] font-display uppercase tracking-widest text-slate-500">Süre · FPS</div>
                <div className="font-mono-tech text-[12px] leading-tight text-slate-300">
                  {telemetry.elapsed.toFixed(1)}s <span className="text-slate-500">· {telemetry.fps}</span>
                </div>
              </div>
            </div>

            {/* Live Platform Structural Pressure / Load Bar */}
            <div className="flex items-center gap-2.5 min-w-[160px] sm:min-w-[225px] flex-1 sm:flex-initial max-w-[280px]">
              <div className="flex-1">
                <div className="flex items-center justify-between text-[9.5px] font-mono-tech mb-1">
                  <span className="text-slate-400 uppercase font-display tracking-wider">
                    {activeModule === 'timl'
                      ? timl.mode === 'pixel-me'
                        ? 'İlerleme'
                        : timl.loopOverflowBurst
                        ? 'Halka Yükü'
                        : 'g = ' + timl.gravity.toFixed(2)
                      : `Platform · %${fillPct} Dolu`}
                  </span>
                  <span
                    className={`font-bold ${
                      telemetry.isBurst
                        ? 'text-red-400'
                        : stressPct >= 75
                        ? 'text-orange-400'
                        : stressPct >= 45
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {telemetry.isBurst
                      ? 'PATLADI!'
                      : activeModule === 'timl'
                      ? `${stressPct}%`
                      : `${telemetry.pressureMPa.toFixed(1)} MPa`}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#191f2a] border border-white/[0.07] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 rounded-full ${
                      telemetry.isBurst
                        ? 'bg-red-500'
                        : stressPct >= 78
                        ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-red-500'
                        : stressPct >= 45
                        ? 'bg-gradient-to-r from-emerald-400 to-amber-400'
                        : activeModule === 'nexus'
                        ? 'bg-cyan-400'
                        : activeModule === 'timl'
                        ? 'bg-rose-400'
                        : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(2, stressPct)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Recording error toast if any */}
          {recError && (
            <div className="text-[11px] bg-red-500/20 border border-red-400/40 text-red-200 px-3 py-1 rounded mt-1">
              {recError}
            </div>
          )}

          {/* ─── HERO SIMULATION CANVAS FRAME (9:16 TikTok/Reels OR 1:1 OR Wide) ─── */}
          <div className="flex-1 w-full min-h-0 flex items-center justify-center py-2 sm:py-2.5 relative">
            <div
              ref={stageWrapRef}
              className={`relative rounded-xl overflow-hidden border transition-all duration-200 bg-[#07090d] shadow-[0_20px_60px_rgba(0,0,0,0.85)] ${
                telemetry.isBurst
                  ? 'border-orange-500/70 shadow-[0_0_40px_rgba(249,115,22,0.28)]'
                  : stressPct > 72 && activeModule !== 'timl'
                  ? 'border-red-500/55 shadow-[0_0_32px_rgba(239,68,68,0.2)]'
                  : 'border-white/[0.11]'
              }`}
              style={
                aspectMode === '9:16'
                  ? { height: '100%', aspectRatio: '9 / 16', maxWidth: '100%' }
                  : aspectMode === '1:1'
                  ? { height: '100%', aspectRatio: '1 / 1', maxWidth: '100%' }
                  : { width: '100%', height: '100%' }
              }
            >
              <canvas ref={canvasRef} className="block w-full h-full" />

              {/* Subtle REC indicator corner pill (outside canvas pixels) */}
              {isRecording && (
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-600/90 text-white text-[10px] font-mono-tech font-bold pointer-events-none">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-rec" />
                  REC {formatTime(recordSeconds)}
                </div>
              )}

              {/* Subtle unlock-sound hint pill until first interaction */}
              {!audioUnlocked && !muted && (
                <button
                  onClick={unlockAudio}
                  className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 hover:bg-black/85 border border-amber-400/35 text-amber-200 text-[10px] font-medium backdrop-blur-sm cursor-pointer transition-colors"
                >
                  <Volume2 className="w-3 h-3" />
                  Sesi açmak için tıkla
                </button>
              )}

              {/* DRAMATIC PLATFORM SHATTER VERDICT BANNER (bottom of frame so flying shards stay visible!) */}
              {telemetry.isBurst && (
                <div className="absolute inset-x-3 bottom-4 mx-auto max-w-[340px] p-3 rounded-lg bg-[#0d1017]/92 border border-orange-500/60 backdrop-blur-md shadow-[0_12px_36px_rgba(0,0,0,0.85)] text-center">
                  <div className="flex items-center justify-center gap-1.5 text-orange-400 font-display font-bold text-[13px] tracking-widest uppercase">
                    <Flame className="w-4 h-4" />
                    Platform Patladı!
                  </div>
                  <div className="font-mono-tech text-[11px] text-slate-200 mt-1">
                    <strong>{(telemetry.burstBallCount ?? 0).toLocaleString('tr-TR')}</strong> top ·{' '}
                    <strong>{(telemetry.burstTime ?? 0).toFixed(1)}s</strong> ·{' '}
                    <span className="text-orange-300">{(telemetry.burstPressureMPa ?? 42).toFixed(1)} MPa</span>
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-2.5">
                    <button
                      onClick={() => resetActiveSim()}
                      className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Tekrar Çalıştır
                    </button>
                    {activeModule === 'splitworks' && (
                      <button
                        onClick={() => {
                          const nextSeed = Math.floor(100 + Math.random() * 99000);
                          const upd = { ...splitworks, seed: nextSeed };
                          setSplitworks(upd);
                          resetActiveSim('splitworks', undefined, upd);
                        }}
                        className="px-2.5 py-1.5 rounded bg-[#181e29] hover:bg-[#222a38] border border-white/15 text-slate-200 font-display font-semibold text-[11px] uppercase flex items-center gap-1 cursor-pointer"
                      >
                        <Dices className="w-3.5 h-3.5" />
                        Yeni Seed
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ─── BOTTOM FLOATING TRANSPORT BAR ─── */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d1118]/92 border border-white/[0.08] backdrop-blur-md z-10 shrink-0">
            <button
              onClick={() => {
                unlockAudio();
                setPaused((p) => !p);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-slate-100 text-[11px] font-semibold cursor-pointer transition-colors"
              title="Boşluk (Space)"
            >
              {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{paused ? 'Devam' : 'Duraklat'}</span>
            </button>

            <button
              onClick={() => {
                unlockAudio();
                resetActiveSim();
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#161b24] hover:bg-[#1e2532] border border-white/[0.08] text-slate-200 text-[11px] font-medium cursor-pointer"
              title="Sıfırla (R)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sıfırla</span>
            </button>

            {activeModule !== 'timl' && (
              <button
                onClick={() => {
                  unlockAudio();
                  physicsRef.current?.addExtraBall();
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#161b24] hover:bg-[#1e2532] border border-white/[0.08] text-slate-200 text-[11px] font-medium cursor-pointer"
                title="Ekstra Top Bırak (B)"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span>Top</span>
              </button>
            )}

            <div className="h-5 w-[1px] bg-white/[0.08] mx-0.5" />

            {/* Simulation Playback Speed */}
            <div className="flex items-center bg-[#080a0e] p-0.5 rounded border border-white/[0.07]">
              {[0.5, 1, 1.5, 2].map((sp) => (
                <button
                  key={sp}
                  onClick={() => setTimeScale(sp)}
                  className={`px-1.5 sm:px-2 py-1 rounded text-[10px] font-mono-tech cursor-pointer transition-colors ${
                    timeScale === sp ? `${modAccent.bg} ${modAccent.text} font-bold` : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>

            {activeModule !== 'timl' && (
              <>
                <div className="h-5 w-[1px] bg-white/[0.08] mx-0.5" />
                <button
                  onClick={() => setShowPinchVectors((v) => !v)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[10.5px] font-medium cursor-pointer transition-all ${
                    showPinchVectors
                      ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                      : 'bg-[#161b24] border-white/[0.08] text-slate-400 hover:text-slate-200'
                  }`}
                  title="Karşıt yüzey sıkışma vektörlerini göster (V)"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Sıkışma Vektörü</span>
                </button>
              </>
            )}

            {(activeModule !== 'timl' || timl.mode === 'engine-lite') && (
              <button
                onClick={() => {
                  unlockAudio();
                  if (activeModule === 'timl') {
                    timlEngineRef.current?.triggerBurst();
                  } else {
                    physicsRef.current?.triggerPlatformBurst();
                  }
                }}
                disabled={telemetry.isBurst}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-orange-500/15 hover:bg-orange-500/25 disabled:opacity-35 border border-orange-400/40 text-orange-300 text-[10.5px] font-semibold cursor-pointer transition-colors"
                title="Platformu anında patlat (Test)"
              >
                <Flame className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Patlat</span>
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
