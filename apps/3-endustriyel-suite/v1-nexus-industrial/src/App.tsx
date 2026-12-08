import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CircleDot,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Video,
  Volume2,
  VolumeX,
  Globe,
  Cpu,
} from 'lucide-react';
import { CrusherControls } from './components/CrusherControls';
import { SimLoopControls } from './components/SimLoopControls';
import { TelemetryRack } from './components/TelemetryRack';
import { TimlControls } from './components/TimlControls';
import {
  DEFAULT_SIMLOOP_CONFIG,
  DEFAULT_TIML_CONFIG,
  MODULE_TABS,
  createDefaultCrusherConfig,
} from './config/defaults';
import { audioEngine } from './engine/audioEngine';
import { CrusherSimulation, VIRTUAL_H, VIRTUAL_W } from './engine/crusherPhysics';
import { renderCrusherSimulation } from './engine/industrialRenderer';
import { SimLoopSimulation } from './engine/simLoopEngine';
import { TimlSimulation } from './engine/timlEngine';
import {
  AspectRatioMode,
  CrusherConfig,
  Language,
  ModuleId,
  SimLoopConfig,
  SimulationTelemetry,
  TimlConfig,
} from './types/simulation';

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('nexusbox');
  const [lang, setLang] = useState<Language>('tr');
  const [playing, setPlaying] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [aspectMode, setAspectMode] = useState<AspectRatioMode>('9:16');
  const [isRecording, setIsRecording] = useState(false);

  // Per-module configs so switching modules preserves user tweaks!
  const [crusherConfigs, setCrusherConfigs] = useState<Record<'nexusbox' | 'splitworks' | 'bimball', CrusherConfig>>({
    nexusbox: createDefaultCrusherConfig('nexusbox'),
    splitworks: createDefaultCrusherConfig('splitworks'),
    bimball: createDefaultCrusherConfig('bimball'),
  });
  const [timlConfig, setTimlConfig] = useState<TimlConfig>(DEFAULT_TIML_CONFIG);
  const [simLoopConfig, setSimLoopConfig] = useState<SimLoopConfig>(DEFAULT_SIMLOOP_CONFIG);
  const [customPixelGrid, setCustomPixelGrid] = useState<boolean[]>(() => {
    const arr = new Array(32 * 32).fill(false);
    // Draw a simple default smiley/cross in custom draw mode
    for (let i = 10; i < 22; i++) {
      arr[15 * 32 + i] = true;
      arr[i * 32 + 15] = true;
    }
    return arr;
  });

  // Live telemetry React state (throttled to ~12 Hz for smooth React HUD without overhead)
  const [telemetry, setTelemetry] = useState<SimulationTelemetry>({
    elapsedTime: 0,
    ballCount: 2,
    crushCount: 0,
    rejectedSingleBounces: 0,
    activePinches: 0,
    packingRatio: 0,
    wallPressureMPa: 0,
    platformIntegrity: 100,
    platformExploded: false,
    explosionTime: null,
    explosionBallCount: null,
    currentSpeedMultiplier: 1,
    fps: 60,
    firstCrushTime: null,
    ballsAt5s: null,
    maxSilenceGap: 0,
    currentSilenceGap: 0,
  });
  const [timlStats, setTimlStats] = useState({ marbles: 1400, landings: 0 });
  const [simLoopTime, setSimLoopTime] = useState(0);

  // Engine instances in refs for zero-GC 60fps loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const crusherSimRef = useRef<CrusherSimulation | null>(null);
  const timlSimRef = useRef<TimlSimulation | null>(null);
  const simLoopRef = useRef<SimLoopSimulation | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const playingRef = useRef(playing);
  playingRef.current = playing;
  const activeModuleRef = useRef(activeModule);
  activeModuleRef.current = activeModule;
  const langRef = useRef(lang);
  langRef.current = lang;

  const isCrusherModule = (m: ModuleId): m is 'nexusbox' | 'splitworks' | 'bimball' =>
    m === 'nexusbox' || m === 'splitworks' || m === 'bimball';

  // Initialize simulation engines once
  if (!crusherSimRef.current) {
    crusherSimRef.current = new CrusherSimulation(crusherConfigs.nexusbox);
  }
  if (!timlSimRef.current) {
    timlSimRef.current = new TimlSimulation(timlConfig);
  }
  if (!simLoopRef.current) {
    simLoopRef.current = new SimLoopSimulation(simLoopConfig);
  }

  const handleModuleSwitch = (mod: ModuleId) => {
    audioEngine.unlock();
    setActiveModule(mod);
    if (isCrusherModule(mod) && crusherSimRef.current) {
      crusherSimRef.current.reset(crusherConfigs[mod]);
      setTelemetry({ ...crusherSimRef.current.telemetry });
    } else if (mod === 'thisismyai' && timlSimRef.current) {
      timlSimRef.current.updateConfig(timlConfig);
      timlSimRef.current.rebuildStage();
    } else if (mod === 'simloop' && simLoopRef.current) {
      simLoopRef.current.reset(simLoopConfig);
    }
    setPlaying(true);
  };

  const handleCrusherConfigChange = useCallback(
    (next: CrusherConfig) => {
      if (!isCrusherModule(activeModule)) return;
      setCrusherConfigs((prev) => ({ ...prev, [activeModule]: next }));
      crusherSimRef.current?.updateConfigLive(next);
    },
    [activeModule]
  );

  const handleRestart = useCallback(
    (overrideCfg?: CrusherConfig) => {
      audioEngine.unlock();
      if (isCrusherModule(activeModule) && crusherSimRef.current) {
        let cfg = overrideCfg || crusherConfigs[activeModule];
        if (!overrideCfg && !cfg.seedLocked) {
          const newSeed = Math.floor(1000 + Math.random() * 90000);
          cfg = { ...cfg, seed: newSeed };
          setCrusherConfigs((prev) => ({ ...prev, [activeModule]: cfg }));
        }
        crusherSimRef.current.reset(cfg);
        setTelemetry({ ...crusherSimRef.current.telemetry });
      } else if (activeModule === 'thisismyai' && timlSimRef.current) {
        timlSimRef.current.rebuildStage();
      } else if (activeModule === 'simloop' && simLoopRef.current) {
        simLoopRef.current.reset(simLoopConfig);
      }
    },
    [activeModule, crusherConfigs, simLoopConfig]
  );

  const handleStepOneFrame = () => {
    setPlaying(false);
    const mod = activeModule;
    if (isCrusherModule(mod) && crusherSimRef.current) {
      crusherSimRef.current.step(1 / 60);
      setTelemetry({ ...crusherSimRef.current.telemetry });
    } else if (mod === 'thisismyai' && timlSimRef.current) {
      timlSimRef.current.step(1 / 60);
    } else if (mod === 'simloop' && simLoopRef.current) {
      simLoopRef.current.step(1 / 60);
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    audioEngine.setEnabled(next);
    if (next) audioEngine.unlock();
  };

  const applyQuickPreset = (preset: 'fast_burst' | 'classic_1ball' | 'zero_g_chaos' | 'heavy_press') => {
    if (!isCrusherModule(activeModule)) return;
    const cur = crusherConfigs[activeModule];
    let updated: CrusherConfig = { ...cur };
    if (preset === 'fast_burst') {
      updated = {
        ...cur,
        startingBalls: 5,
        copiesPerCrush: 3,
        machineSpeed: 1.5,
        speedUpPerSmash: 0.015,
        maxPlatformCapacity: 550,
        crushCooldown: 0.25,
      };
    } else if (preset === 'classic_1ball') {
      updated = {
        ...cur,
        startingBalls: 1,
        copiesPerCrush: 2,
        machineSpeed: 1.0,
        gravity: 0.72,
        maxPlatformCapacity: 1100,
        crushCooldown: 0.38,
      };
    } else if (preset === 'zero_g_chaos') {
      updated = {
        ...cur,
        gravity: 0,
        ballSpeed: 1.35,
        copiesPerCrush: 2,
        showTrails: true,
        startingBalls: 3,
      };
    } else {
      updated = {
        ...cur,
        startingBalls: 2,
        copiesPerCrush: 3,
        machineSpeed: 1.25,
        ramScale: 1.15,
        machineMaterial: 'hazard_industrial',
        ballStyle: 'chrome_bearing',
      };
    }
    setCrusherConfigs((prev) => ({ ...prev, [activeModule]: updated }));
    crusherSimRef.current?.reset(updated);
    setPlaying(true);
  };

  const toggleRecording = () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    audioEngine.unlock();

    try {
      const videoStream = canvas.captureStream(60);
      const audioStream = audioEngine.getRecordStream();
      const tracks = [...videoStream.getVideoTracks()];
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      const recorder = new MediaRecorder(combined, { mimeType });
      recordedChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${activeModuleRef.current}-physics-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
      };

      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      setIsRecording(false);
    }
  };

  // Main 60 FPS requestAnimationFrame Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;
    let fpsFrames = 0;
    let fpsAccum = 0;
    let currentFps = 60;
    let autoResetDelay = 0;

    const frame = (ts: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      fpsFrames++;
      fpsAccum += dt;
      if (fpsAccum >= 0.5) {
        currentFps = Math.round(fpsFrames / fpsAccum);
        fpsFrames = 0;
        fpsAccum = 0;
      }

      const mod = activeModuleRef.current;
      const canvas = canvasRef.current;

      if (playingRef.current) {
        if (isCrusherModule(mod) && crusherSimRef.current) {
          crusherSimRef.current.step(dt);
          crusherSimRef.current.telemetry.fps = currentFps;

          // Auto-restart 4s after platform explosion if enabled
          if (
            crusherSimRef.current.telemetry.platformExploded &&
            crusherSimRef.current.config.autoRestartAfterBurst
          ) {
            autoResetDelay += dt;
            if (autoResetDelay >= 4.0) {
              autoResetDelay = 0;
              crusherSimRef.current.reset();
            }
          } else {
            autoResetDelay = 0;
          }
        } else if (mod === 'thisismyai' && timlSimRef.current) {
          timlSimRef.current.step(dt);
        } else if (mod === 'simloop' && simLoopRef.current) {
          simLoopRef.current.step(dt);
        }
      }

      // Render onto crisp virtual 540x960 canvas
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (isCrusherModule(mod) && crusherSimRef.current) {
            renderCrusherSimulation(ctx, crusherSimRef.current, langRef.current);
          } else if (mod === 'thisismyai' && timlSimRef.current) {
            timlSimRef.current.render(ctx, langRef.current);
          } else if (mod === 'simloop' && simLoopRef.current) {
            simLoopRef.current.render(ctx, langRef.current);
          }
        }
      }

      // Throttled React HUD sync (~12 Hz)
      hudTimer += dt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        if (isCrusherModule(mod) && crusherSimRef.current) {
          setTelemetry({ ...crusherSimRef.current.telemetry });
        } else if (mod === 'thisismyai' && timlSimRef.current) {
          setTimlStats({
            marbles:
              timlSimRef.current.config.mode === 'engine_lite'
                ? timlSimRef.current.marbles.length
                : timlSimRef.current.pixelMarbles.length,
            landings: timlSimRef.current.landingCount,
          });
        } else if (mod === 'simloop' && simLoopRef.current) {
          setSimLoopTime(simLoopRef.current.simTime);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const tr = lang === 'tr';

  return (
    <div
      className="h-screen w-screen flex flex-col bg-[#080b10] text-slate-100 overflow-hidden select-none"
      onPointerDown={() => audioEngine.unlock()}
    >
      {/* TOP INDUSTRIAL COMMAND DECK */}
      <header className="shrink-0 border-b border-slate-800/90 bg-[#0d121a] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-[0_0_16px_rgba(245,158,11,0.35)]">
            <Cpu className="w-4 h-4 text-slate-950 stroke-[2.5]" />
          </div>
          <div>
            <div className="text-xs font-extrabold tracking-wider uppercase text-slate-100 flex items-center gap-1.5">
              NEXUS INDUSTRIAL SUITE
              <span className="px-1.5 py-0.5 text-[9px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded">
                5-IN-1 LAB
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-400">
              {tr ? 'Sanayi Tipi Fizik Simülasyon Konsolu · 480Hz Motor' : 'Industrial Physics Simulation Console · 480Hz Solver'}
            </div>
          </div>
        </div>

        {/* 5 Module Switcher Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto py-0.5">
          {MODULE_TABS.map((tab) => {
            const active = activeModule === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleModuleSwitch(tab.id)}
                className={`px-2.5 py-1.5 rounded-md border text-left transition-all shrink-0 ${
                  active
                    ? 'bg-amber-500/15 border-amber-400/80 shadow-[0_0_15px_rgba(245,158,11,0.18)]'
                    : 'bg-[#090d13] border-slate-800 hover:border-slate-600 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`text-[10px] font-mono font-bold ${active ? 'text-amber-400' : 'text-slate-500'}`}>
                    {tab.num}
                  </span>
                  <span className={`text-xs font-bold ${active ? 'text-amber-200' : 'text-slate-200'}`}>
                    {tab.brand}
                  </span>
                </div>
                <div className="text-[9px] font-mono text-slate-400 hidden xl:block">
                  {tr ? tab.subTr : tab.subEn}
                </div>
              </button>
            );
          })}
        </nav>

        {/* Global Transport & Tools */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPlaying((p) => !p)}
            className={`px-3 py-1.5 rounded border text-xs font-bold flex items-center gap-1.5 transition ${
              playing
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
            }`}
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? (tr ? 'Duraklat' : 'Pause') : tr ? 'Başlat' : 'Play'}
          </button>

          <button
            onClick={handleStepOneFrame}
            title={tr ? 'Tek Kare İlerle' : 'Step Frame'}
            className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            onClick={() => handleRestart()}
            title={tr ? 'Sıfırla' : 'Restart'}
            className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            {tr ? 'Sıfırla' : 'Reset'}
          </button>

          <button
            onClick={toggleRecording}
            title={tr ? 'WebM Video Kaydet' : 'Record Video (.webm)'}
            className={`px-2.5 py-1.5 rounded border text-xs font-bold flex items-center gap-1.5 transition ${
              isRecording
                ? 'bg-rose-600 text-white border-rose-400 animate-pulse'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
          >
            {isRecording ? <CircleDot className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5 text-rose-400" />}
            {isRecording ? (tr ? 'Kaydı Durdur' : 'Stop REC') : tr ? 'Video Kaydet' : 'Export'}
          </button>

          <button
            onClick={toggleSound}
            title={tr ? 'Ses Aç/Kapat' : 'Toggle Audio'}
            className={`p-1.5 rounded border transition ${
              soundOn
                ? 'bg-slate-900 border-slate-700 text-sky-300'
                : 'bg-slate-950 border-slate-800 text-slate-500'
            }`}
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setLang((l) => (l === 'tr' ? 'en' : 'tr'))}
            className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono font-bold text-slate-200 flex items-center gap-1"
          >
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            {lang.toUpperCase()}
          </button>
        </div>
      </header>

      {/* MAIN SINGLE-PANEL WORKSPACE */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT CONTROL RACK */}
        <aside className="w-full lg:w-[340px] xl:w-[360px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#0b0e14] flex flex-col max-h-[38vh] lg:max-h-none overflow-hidden">
          {isCrusherModule(activeModule) && (
            <CrusherControls
              moduleId={activeModule}
              config={crusherConfigs[activeModule]}
              lang={lang}
              onChange={handleCrusherConfigChange}
              onRestart={handleRestart}
            />
          )}

          {activeModule === 'thisismyai' && (
            <TimlControls
              config={timlConfig}
              lang={lang}
              customGrid={customPixelGrid}
              onTogglePixelCell={(idx) => {
                setCustomPixelGrid((prev) => {
                  const next = [...prev];
                  if (idx >= 0 && idx < next.length) next[idx] = !next[idx];
                  if (timlSimRef.current) timlSimRef.current.customGrid = next;
                  return next;
                });
              }}
              onClearPixelGrid={() => {
                const empty = new Array(32 * 32).fill(false);
                setCustomPixelGrid(empty);
                if (timlSimRef.current) timlSimRef.current.customGrid = empty;
              }}
              onChange={(next) => {
                setTimlConfig(next);
                timlSimRef.current?.updateConfig(next);
              }}
              onRestart={() => timlSimRef.current?.rebuildStage()}
            />
          )}

          {activeModule === 'simloop' && (
            <SimLoopControls
              config={simLoopConfig}
              lang={lang}
              onChange={(next) => {
                setSimLoopConfig(next);
                simLoopRef.current?.updateConfig(next);
              }}
              onRestart={() => simLoopRef.current?.reset(simLoopConfig)}
            />
          )}
        </aside>

        {/* CENTER SIMULATION VIEWPORT */}
        <section className="flex-1 min-w-0 min-h-0 relative flex flex-col items-center justify-center bg-[#06080c] p-3 overflow-hidden">
          {/* Subtle Top Stage Strip */}
          <div className="w-full max-w-2xl flex items-center justify-between mb-2 px-1">
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{MODULE_TABS.find((t) => t.id === activeModule)?.url}</span>
            </div>

            <div className="flex items-center gap-1 bg-[#0e131b] border border-slate-800 rounded p-0.5 text-[10px] font-mono">
              {(['9:16', '1:1', '16:9'] as AspectRatioMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setAspectMode(mode)}
                  className={`px-2 py-0.5 rounded transition ${
                    aspectMode === mode ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Canvas Frame Container */}
          <div className="flex-1 min-h-0 w-full flex items-center justify-center">
            <div
              className="relative rounded-xl overflow-hidden border border-slate-700/80 shadow-[0_0_60px_rgba(0,0,0,0.9)] bg-[#070a0f] flex items-center justify-center"
              style={{
                height: '100%',
                maxHeight: '100%',
                aspectRatio:
                  aspectMode === '9:16' ? '9 / 16' : aspectMode === '1:1' ? '1 / 1' : '16 / 9',
                maxWidth: '100%',
              }}
            >
              <canvas
                ref={canvasRef}
                width={VIRTUAL_W}
                height={VIRTUAL_H}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </section>

        {/* RIGHT TELEMETRY & VERIFICATION RACK */}
        <aside className="hidden md:flex md:w-[270px] xl:w-[295px] shrink-0 border-l border-slate-800 bg-[#0b0e14] flex-col overflow-hidden">
          <TelemetryRack
            activeModule={activeModule}
            lang={lang}
            telemetry={telemetry}
            crusherConfig={isCrusherModule(activeModule) ? crusherConfigs[activeModule] : crusherConfigs.nexusbox}
            timlMarbles={timlStats.marbles}
            timlLandings={timlStats.landings}
            simLoopTime={simLoopTime}
            onApplyPreset={applyQuickPreset}
            onForceExplode={() => crusherSimRef.current?.triggerPlatformExplosion()}
          />
        </aside>
      </main>
    </div>
  );
}

export default App;
