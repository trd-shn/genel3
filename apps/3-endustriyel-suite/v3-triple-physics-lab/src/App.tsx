import { useCallback, useRef, useState } from 'react';
import { CrushControlSidebar } from './components/CrushControlSidebar';
import { SimulationViewport, ViewportHandle } from './components/SimulationViewport';
import { TelemetryRightPanel } from './components/TelemetryRightPanel';
import { TimlControlSidebar } from './components/TimlControlSidebar';
import { TopModuleBar } from './components/TopModuleBar';
import { soundEngine } from './engine/soundEngine';
import {
  AspectMode,
  CrushSimConfig,
  MachineId,
  ModuleId,
  NEXUS_MACHINES,
  SimTelemetry,
  SPLITWORKS_MACHINES,
  TimlConfig,
  TimlTelemetry,
} from './types/simulation';

const INITIAL_CRUSH_CONFIG: CrushSimConfig = {
  module: 'nexusboxlab',
  machineId: 'c-press',
  arenaShape: 'ring',
  machineFinish: 'industrial-steel',
  ballStyle: 'glossy',
  palette: 'candy',
  crushEffect: 'sparks',
  popSound: 'hydraulic-pop',
  initialBalls: 2,
  ballRadius: 8,
  splitFactor: 2,
  gravity: 680,
  machineSpeed: 1.0,
  bounciness: 0.72,
  squeezeThreshold: 0.28,
  autoBurstOnFull: true,
  burstCapacityFactor: 0.78,
  maxBallsCap: 1500,
  seed: 101,
  showViralHeader: true,
  viralQuestion: "1 Top 1.500'e ulaşabilir mi?",
  targetGoalCount: 1500,
  channelWatermark: 'TRIPLE PHYSICS LAB',
  soundEnabled: true,
  soundVolume: 0.55,
  customBallImageUrl: null,
  customBackdropUrl: null,
};

const INITIAL_TIML_CONFIG: TimlConfig = {
  subMode: 'engine-lite',
  pattern: 'tide-cone',
  marbleCount: 1200,
  petals: 5,
  bpm: 96,
  gravity: 9.81,
  palette: 'ember',
  cameraTilt: 0.56,
  autoOrbit: true,
  pixelPreset: 'heart',
  customImageUrl: null,
  customInitials: 'AK',
  pixelBounceSpeed: 1.0,
  overloadBurst: false,
  soundEnabled: true,
  soundVolume: 0.55,
};

const INITIAL_CRUSH_TELEMETRY: SimTelemetry = {
  ballCount: 2,
  crushCount: 0,
  activePinches: 0,
  areaFillPct: 0,
  wallPressurePct: 0,
  platformStressPct: 0,
  elapsedSec: 0,
  firstCrushSec: null,
  platformBurst: false,
  burstTimeSec: null,
  burstBallCount: null,
  fps: 60,
  lastPinchType: 'Sıkışma bekleniyor...',
};

const INITIAL_TIML_TELEMETRY: TimlTelemetry = {
  activeMarbles: 1200,
  bounceStage: 0,
  maxBounceStage: 10,
  landingsPerSec: 0,
  elapsedSec: 0,
  platformBurst: false,
};

export function App() {
  const viewportRef = useRef<ViewportHandle | null>(null);

  const [activeModule, setActiveModule] = useState<ModuleId>('nexusboxlab');
  const [aspectMode, setAspectMode] = useState<AspectMode>('9:16');
  const [crushConfig, setCrushConfig] = useState<CrushSimConfig>(INITIAL_CRUSH_CONFIG);
  const [timlConfig, setTimlConfig] = useState<TimlConfig>(INITIAL_TIML_CONFIG);
  const [crushTelemetry, setCrushTelemetry] = useState<SimTelemetry>(INITIAL_CRUSH_TELEMETRY);
  const [timlTelemetry, setTimlTelemetry] = useState<TimlTelemetry>(INITIAL_TIML_TELEMETRY);
  const [isRecording, setIsRecording] = useState(false);

  const handleSelectModule = useCallback((mod: ModuleId) => {
    soundEngine.unlock();
    setActiveModule(mod);

    if (mod === 'nexusboxlab') {
      setCrushConfig((prev) => {
        const isNexus = NEXUS_MACHINES.some((m) => m.id === prev.machineId);
        return {
          ...prev,
          module: 'nexusboxlab',
          machineId: isNexus ? prev.machineId : 'c-press',
        };
      });
    } else if (mod === 'splitworks') {
      setCrushConfig((prev) => {
        const isSplit = SPLITWORKS_MACHINES.some((m) => m.id === prev.machineId);
        return {
          ...prev,
          module: 'splitworks',
          machineId: isSplit ? prev.machineId : 'hydraulic-press',
          arenaShape: 'ring',
          initialBalls: 1,
          viralQuestion: "1 Top 1.500'e ulaşabilir mi?",
        };
      });
    }
  }, []);

  const handleCrushConfigChange = useCallback(
    (patch: Partial<CrushSimConfig>, restart?: boolean) => {
      soundEngine.unlock();
      setCrushConfig((prev) => ({ ...prev, ...patch }));
      if (restart) {
        setTimeout(() => viewportRef.current?.resetSimulation(), 15);
      }
    },
    []
  );

  const handleSelectMachine = useCallback((machineId: MachineId) => {
    soundEngine.unlock();
    const def =
      NEXUS_MACHINES.find((m) => m.id === machineId) ||
      SPLITWORKS_MACHINES.find((m) => m.id === machineId);

    setCrushConfig((prev) => ({
      ...prev,
      machineId,
      arenaShape: def ? def.recommendedArena : prev.arenaShape,
      targetGoalCount: def ? def.defaultTarget : prev.targetGoalCount,
      viralQuestion: def
        ? `1 Top ${def.defaultTarget.toLocaleString('tr-TR')} olabilecek mi?`
        : prev.viralQuestion,
    }));
  }, []);

  const handleTimlConfigChange = useCallback((patch: Partial<TimlConfig>) => {
    soundEngine.unlock();
    setTimlConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleSound = useCallback(() => {
    soundEngine.unlock();
    const nextEnabled = !(activeModule === 'thisismylabs'
      ? timlConfig.soundEnabled
      : crushConfig.soundEnabled);
    setCrushConfig((p) => ({ ...p, soundEnabled: nextEnabled }));
    setTimlConfig((p) => ({ ...p, soundEnabled: nextEnabled }));
    soundEngine.setConfig(nextEnabled, crushConfig.soundVolume);
  }, [activeModule, crushConfig.soundEnabled, crushConfig.soundVolume, timlConfig.soundEnabled]);

  const handleApplyPreset = useCallback((presetId: string) => {
    soundEngine.unlock();

    if (presetId === 'sw-hydraulic') {
      setActiveModule('splitworks');
      setCrushConfig((p) => ({
        ...p,
        module: 'splitworks',
        machineId: 'hydraulic-press',
        arenaShape: 'ring',
        machineFinish: 'industrial-steel',
        palette: 'candy',
        initialBalls: 1,
        ballRadius: 8,
        seed: 101,
        targetGoalCount: 1500,
        viralQuestion: "1 Top 1.500'e ulaşabilir mi?",
      }));
    } else if (presetId === 'sw-gear') {
      setActiveModule('splitworks');
      setCrushConfig((p) => ({
        ...p,
        module: 'splitworks',
        machineId: 'gear-crusher',
        arenaShape: 'ring',
        machineFinish: 'hazard-forge',
        palette: 'industrial',
        initialBalls: 2,
        ballRadius: 7.5,
        seed: 83429,
        targetGoalCount: 1600,
        viralQuestion: 'Çift Dişli Öğütücü Halkayı Patlatır Mı?',
      }));
    } else if (presetId === 'sw-vtwin') {
      setActiveModule('splitworks');
      setCrushConfig((p) => ({
        ...p,
        module: 'splitworks',
        machineId: 'v-twin',
        arenaShape: 'ring',
        machineFinish: 'titanium',
        palette: 'ember',
        initialBalls: 2,
        ballRadius: 7.5,
        seed: 2026,
        targetGoalCount: 1500,
        viralQuestion: 'V-Twin Motor 1.500 Topa Dayanır Mı?',
      }));
    } else if (presetId === 'nbl-cpress') {
      setActiveModule('nexusboxlab');
      setCrushConfig((p) => ({
        ...p,
        module: 'nexusboxlab',
        machineId: 'c-press',
        arenaShape: 'square',
        machineFinish: 'industrial-steel',
        palette: 'neon',
        initialBalls: 2,
        ballRadius: 8,
        targetGoalCount: 1400,
        viralQuestion: 'C-Press Kare Kasayı Ne Zaman Patlatır?',
      }));
    } else if (presetId === 'nbl-quad') {
      setActiveModule('nexusboxlab');
      setCrushConfig((p) => ({
        ...p,
        module: 'nexusboxlab',
        machineId: 'quad-smash',
        arenaShape: 'hexagon',
        machineFinish: 'dark-carbon',
        palette: 'candy',
        initialBalls: 3,
        ballRadius: 8,
        targetGoalCount: 1400,
        viralQuestion: 'Quad Smash Altıgen Platformu Kırabilir Mi?',
      }));
    } else if (presetId === 'nbl-revolver') {
      setActiveModule('nexusboxlab');
      setCrushConfig((p) => ({
        ...p,
        module: 'nexusboxlab',
        machineId: 'revolver',
        arenaShape: 'star',
        machineFinish: 'brass-foundry',
        palette: 'ocean',
        initialBalls: 2,
        ballRadius: 7.5,
        targetGoalCount: 1350,
        viralQuestion: 'Revolver Rotor Yıldız Arenayı Doldurur Mu?',
      }));
    } else if (presetId === 'timl-tide') {
      setActiveModule('thisismylabs');
      setTimlConfig((p) => ({
        ...p,
        subMode: 'engine-lite',
        pattern: 'tide-cone',
        marbleCount: 1600,
        bpm: 96,
        gravity: 9.81,
        palette: 'ember',
      }));
    } else if (presetId === 'timl-pixel') {
      setActiveModule('thisismylabs');
      setTimlConfig((p) => ({
        ...p,
        subMode: 'pixel-me',
        pixelPreset: 'heart',
        pixelBounceSpeed: 1.1,
        overloadBurst: false,
      }));
      setTimeout(() => viewportRef.current?.resetSimulation(), 20);
    }
  }, []);

  const soundEnabled =
    activeModule === 'thisismylabs' ? timlConfig.soundEnabled : crushConfig.soundEnabled;

  return (
    <div className="min-h-screen flex flex-col bg-[#080a0f] text-slate-100">
      <TopModuleBar
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        aspectMode={aspectMode}
        onAspectModeChange={setAspectMode}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        isRecording={isRecording}
        onToggleRecord={() => viewportRef.current?.toggleRecording()}
      />

      {/* Unified Single-Panel 3-Column Industrial Command Workspace */}
      <main className="flex-1 p-2.5 lg:p-3.5 grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)_285px] xl:grid-cols-[335px_minmax(0,1fr)_305px] gap-3 max-w-[1920px] w-full mx-auto lg:h-[calc(100vh-66px)] lg:overflow-hidden">
        {/* Left Control Sidebar (Adapts seamlessly to Active Module) */}
        <div className="lg:h-full lg:overflow-hidden order-2 lg:order-1">
          {activeModule === 'thisismylabs' ? (
            <TimlControlSidebar
              config={timlConfig}
              onChange={handleTimlConfigChange}
              onRestartPixel={() => viewportRef.current?.resetSimulation()}
            />
          ) : (
            <CrushControlSidebar
              config={crushConfig}
              onChange={handleCrushConfigChange}
              onSelectMachine={handleSelectMachine}
            />
          )}
        </div>

        {/* Center Live Physics Simulation Viewport */}
        <div className="lg:h-full lg:overflow-hidden order-1 lg:order-2">
          <SimulationViewport
            ref={viewportRef}
            activeModule={activeModule}
            crushConfig={crushConfig}
            timlConfig={timlConfig}
            aspectMode={aspectMode}
            onCrushTelemetry={setCrushTelemetry}
            onTimlTelemetry={setTimlTelemetry}
            onRecordingChange={setIsRecording}
          />
        </div>

        {/* Right Telemetry, Compression Law Verifier & 1-Click Presets */}
        <div className="lg:h-full lg:overflow-hidden order-3">
          <TelemetryRightPanel
            activeModule={activeModule}
            crushTelemetry={crushTelemetry}
            timlTelemetry={timlTelemetry}
            onApplyPreset={handleApplyPreset}
            onManualBurst={() => viewportRef.current?.triggerBurst()}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
