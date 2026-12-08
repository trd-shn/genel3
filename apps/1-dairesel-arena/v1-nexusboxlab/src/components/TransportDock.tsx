import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  PlusCircle,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import { getMachineMeta } from '../sim/catalog';
import { MachineId } from '../sim/types';

interface TransportDockProps {
  paused: boolean;
  breached: boolean;
  timeScale: number;
  machineId: MachineId;
  onTogglePause: () => void;
  onStep: () => void;
  onReset: () => void;
  onDropBurst: () => void;
  onChangeTimeScale: (scale: number) => void;
  onTriggerBreach: () => void;
  onCycleMachine: (dir: -1 | 1) => void;
}

const SCALES = [0.25, 0.5, 1, 1.5, 2];

export const TransportDock: React.FC<TransportDockProps> = ({
  paused,
  breached,
  timeScale,
  machineId,
  onTogglePause,
  onStep,
  onReset,
  onDropBurst,
  onChangeTimeScale,
  onTriggerBreach,
  onCycleMachine,
}) => {
  const machine = getMachineMeta(machineId);

  return (
    <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0d1118]/92 backdrop-blur-md border border-[#2a3444] shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
      {/* Quick Prev / Next Machine */}
      <div className="flex items-center bg-[#141a24] border border-[#263040] rounded">
        <button
          onClick={() => onCycleMachine(-1)}
          className="p-1.5 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
          title="Önceki Makine ([)"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 text-[11px] font-display font-semibold text-slate-200 min-w-[92px] text-center truncate">
          {machine.name}
        </span>
        <button
          onClick={() => onCycleMachine(1)}
          className="p-1.5 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
          title="Sonraki Makine (])"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="w-px h-5 bg-[#263040] hidden sm:block" />

      {/* Play / Pause */}
      <button
        onClick={onTogglePause}
        className={`px-2.5 py-1.5 rounded text-[11.5px] font-display font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
          paused
            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30'
            : 'bg-[#171e2a] border-[#2f3b4f] text-slate-100 hover:border-amber-400/60'
        }`}
        title="Oynat / Duraklat (Boşluk)"
      >
        {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
        <span className="hidden sm:inline">{paused ? 'Devam' : 'Duraklat'}</span>
      </button>

      {/* Single Step when paused */}
      <button
        onClick={onStep}
        className="p-1.5 rounded bg-[#141a24] border border-[#263040] text-slate-300 hover:text-white hover:border-[#3d4c63] cursor-pointer"
        title="Tek Kare İlerle (Sıkışmayı İncele)"
      >
        <SkipForward className="w-3.5 h-3.5" />
      </button>

      {/* Reset */}
      <button
        onClick={onReset}
        className={`px-2 py-1.5 rounded text-[11px] font-medium flex items-center gap-1 border transition-colors cursor-pointer ${
          breached
            ? 'bg-amber-500 text-[#0f1217] border-amber-300 font-bold animate-pulse'
            : 'bg-[#141a24] border-[#263040] text-slate-300 hover:text-white hover:border-amber-500/50'
        }`}
        title="Sıfırla (R)"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Sıfırla</span>
      </button>

      {/* Drop +5 Balls */}
      <button
        onClick={onDropBurst}
        disabled={breached}
        className="px-2 py-1.5 rounded text-[11px] font-mono-tech font-semibold flex items-center gap-1 bg-[#141a24] border border-[#263040] text-sky-300 hover:border-sky-400/60 disabled:opacity-40 cursor-pointer"
        title="Merkeze +5 Top Bırak (B)"
      >
        <PlusCircle className="w-3.5 h-3.5" />
        <span>+5</span>
      </button>

      {/* Time Scale Selector */}
      <div className="hidden md:flex items-center bg-[#090c11] border border-[#232c3a] rounded p-0.5">
        {SCALES.map((s) => (
          <button
            key={s}
            onClick={() => onChangeTimeScale(s)}
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tech transition-colors cursor-pointer ${
              timeScale === s
                ? 'bg-amber-500/25 text-amber-300 font-bold'
                : 'text-slate-500 hover:text-slate-200'
            }`}
            title={`Zaman Hızı ${s}×`}
          >
            {s}×
          </button>
        ))}
      </div>

      {/* Guarded Manual Detonate / Breach Test */}
      <button
        onClick={onTriggerBreach}
        disabled={breached}
        className="px-2.5 py-1.5 rounded text-[11px] font-display font-bold tracking-wide flex items-center gap-1 bg-red-950/70 hover:bg-red-700/80 border border-red-500/60 text-red-200 disabled:opacity-35 transition-colors cursor-pointer"
        title="Platformu Manuel Patlat (E)"
      >
        <Flame className="w-3.5 h-3.5 text-red-400" />
        <span>Patlat</span>
      </button>
    </div>
  );
};
