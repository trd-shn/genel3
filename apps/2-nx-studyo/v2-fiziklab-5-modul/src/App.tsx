import { useCallback, useEffect, useRef, useState } from 'react';
import { ModuleSwitcher } from './components/ModuleSwitcher';
import { TopBar, dispatchControl } from './components/TopBar';
import type { IndustrialAudioEngine } from './engine/audioEngine';
import { MachineModule } from './modules/MachineModule';
import { MarbleModule } from './modules/MarbleModule';
import { MODULES, type ModuleId } from './modules/modules';
import { SimLoopModule } from './modules/SimLoopModule';
import type { AspectMode } from './types/sim';

export function App() {
  const [module, setModule] = useState<ModuleId>('nexus');
  const [paused, setPaused] = useState(false);
  const [aspectMode, setAspectMode] = useState<AspectMode>('studio');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<IndustrialAudioEngine | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((p) => (p === msg ? null : p)), 2600);
  }, []);

  const handleRecordDone = useCallback(
    (blob: Blob, moduleId: string) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiziklab-${moduleId}-${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Video (.webm, sesli) indirildi!');
    },
    [showToast]
  );

  const handleToggleRecord = useCallback(() => {
    setRecording((r) => {
      if (r) {
        setRecordSeconds(0);
      } else {
        setRecordSeconds(0);
        audioRef.current?.ensureUnlocked();
      }
      return !r;
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') dispatchControl('reset');
      else if (e.key === 'b' || e.key === 'B') dispatchControl('burst');
      else if (e.key === 'd' || e.key === 'D') dispatchControl('debug');
      else if (e.key === 'm' || e.key === 'M') setMuted((m) => !m);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Unlock audio on first interaction
  useEffect(() => {
    const unlock = () => {
      audioRef.current?.ensureUnlocked();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // Module change: reset record state + toast
  const handleModuleChange = useCallback(
    (id: ModuleId) => {
      setModule(id);
      setRecording(false);
      setRecordSeconds(0);
      const meta = MODULES.find((m) => m.id === id);
      if (meta) showToast(`${meta.name} yüklendi — ${meta.brand}`);
    },
    [showToast]
  );

  const moduleProps = {
    paused,
    aspectMode,
    recording,
    onRecordTick: setRecordSeconds,
    onRecordDone: handleRecordDone,
    registerCanvas: (c: HTMLCanvasElement | null) => {
      canvasRef.current = c;
    },
    registerAudio: (a: IndustrialAudioEngine | null) => {
      audioRef.current = a;
    },
  };

  return (
    <div className="w-screen h-screen flex flex-col bg-[#080a0f] text-slate-100 overflow-hidden">
      <TopBar
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        aspectMode={aspectMode}
        onChangeAspect={setAspectMode}
        recording={recording}
        recordSeconds={recordSeconds}
        onToggleRecord={handleToggleRecord}
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => {
          setSidebarOpen((o) => !o);
          dispatchControl('sidebar');
        }}
      />

      <ModuleSwitcher active={module} onChange={handleModuleChange} />

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {module === 'nexus' && <MachineModule variant="nexus" {...moduleProps} />}
        {module === 'splitworks' && <MachineModule variant="splitworks" {...moduleProps} />}
        {module === 'bimball' && <MachineModule variant="bimball" {...moduleProps} />}
        {module === 'marble' && <MarbleModule {...moduleProps} />}
        {module === 'simloop' && <SimLoopModule {...moduleProps} />}
      </div>

      {toastMsg && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-[#141a26]/95 border border-amber-400/60 text-amber-100 text-xs font-medium px-3.5 py-2 rounded-md shadow-2xl z-50">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
