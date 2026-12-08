import React from 'react';
import {
  Dices,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  StepForward,
  Video,
  Volume2,
  VolumeX,
  Bug,
  Flame,
} from 'lucide-react';
import type { AspectMode } from '../types/sim';

export const dispatchControl = (action: string) => {
  window.dispatchEvent(new CustomEvent('nx-control', { detail: action }));
};

interface TopBarProps {
  paused: boolean;
  onTogglePause: () => void;
  aspectMode: AspectMode;
  onChangeAspect: (mode: AspectMode) => void;
  recording: boolean;
  recordSeconds: number;
  onToggleRecord: () => void;
  muted: boolean;
  onToggleMute: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  paused,
  onTogglePause,
  aspectMode,
  onChangeAspect,
  recording,
  recordSeconds,
  onToggleRecord,
  muted,
  onToggleMute,
  sidebarOpen,
  onToggleSidebar,
}) => {
  return (
    <header className="h-12 shrink-0 bg-[#0d1017] border-b border-[#222836] px-2.5 flex items-center justify-between gap-2 z-30">
      {/* Brand */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={onToggleSidebar}
          title="Paneli Aç/Kapat"
          className="p-1.5 rounded bg-[#161b26] hover:bg-[#222938] border border-[#2a3242] text-slate-300 hover:text-amber-400 transition cursor-pointer"
        >
          {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
        </button>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-inner border border-amber-200/40 shrink-0">
            <span className="font-display font-bold text-[#0b0d12] text-xs tracking-tighter">NX</span>
          </div>
          <div className="hidden sm:flex flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-[13px] tracking-wide text-slate-100">
                FİZİK<span className="text-amber-400">LAB</span>
              </span>
              <span className="text-[9px] font-mono-tech uppercase px-1 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                5 MODÜL
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono-tech mt-0.5">
              nexusboxlab · splitworks · bimball · thisismyai · simlooplab
            </span>
          </div>
        </div>
      </div>

      {/* Transport */}
      <div className="flex items-center gap-1 bg-[#121620] p-1 rounded-md border border-[#232a38]">
        <button
          onClick={onTogglePause}
          title="Oynat / Duraklat (Space)"
          className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
            paused ? 'bg-amber-500 text-slate-950 hover:bg-amber-400' : 'bg-[#1e2533] text-slate-100 hover:bg-[#2a3346]'
          }`}
        >
          {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
          <span className="hidden md:inline">{paused ? 'Başlat' : 'Duraklat'}</span>
        </button>
        <button
          onClick={() => dispatchControl('step')}
          disabled={!paused}
          title="Tek Kare İlerle"
          className="p-1.5 rounded text-slate-300 hover:bg-[#232b3b] disabled:opacity-35 transition cursor-pointer"
        >
          <StepForward className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => dispatchControl('reset')}
          title="Yeniden Başlat (R)"
          className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-[#232b3b] transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 bg-[#2a3242] mx-0.5" />
        <button
          onClick={() => dispatchControl('add1')}
          title="1 Top Ekle"
          className="flex items-center gap-0.5 px-1.5 py-1 rounded text-[11px] font-mono-tech text-slate-200 hover:bg-[#232b3b] transition cursor-pointer"
        >
          <Plus className="w-3 h-3 text-emerald-400" />1
        </button>
        <button
          onClick={() => dispatchControl('add15')}
          title="15 Top Ekle"
          className="flex items-center gap-0.5 px-1.5 py-1 rounded text-[11px] font-mono-tech text-slate-200 hover:bg-[#232b3b] transition cursor-pointer"
        >
          <Plus className="w-3 h-3 text-amber-400" />15
        </button>
        <button
          onClick={() => dispatchControl('dice')}
          title="Zar: rastgele makine + yeni seed (Splitworks/BimBall)"
          className="p-1.5 rounded text-slate-300 hover:text-cyan-300 hover:bg-[#232b3b] transition cursor-pointer"
        >
          <Dices className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 bg-[#2a3242] mx-0.5" />
        <button
          onClick={() => dispatchControl('burst')}
          title="Platformu Şimdi Patlat (B)"
          className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-red-500/15 hover:bg-red-500/30 text-red-400 border border-red-500/35 transition cursor-pointer"
        >
          <Flame className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Patlat</span>
        </button>
        <button
          onClick={() => dispatchControl('debug')}
          title="Fizik vektörleri (D)"
          className="p-1.5 rounded text-slate-300 hover:bg-[#232b3b] hover:text-emerald-300 transition cursor-pointer"
        >
          <Bug className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Aspect + sound + record */}
      <div className="flex items-center gap-1.5">
        <div className="hidden md:flex items-center bg-[#121620] p-0.5 rounded border border-[#232a38] text-[10px] font-mono-tech">
          {(['studio', '9:16', '1:1'] as AspectMode[]).map((m) => (
            <button
              key={m}
              onClick={() => onChangeAspect(m)}
              className={`px-2 py-1 rounded transition cursor-pointer ${
                aspectMode === m ? 'bg-[#2a3346] text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m === 'studio' ? 'GENİŞ' : m}
            </button>
          ))}
        </div>
        <button
          onClick={onToggleMute}
          title="Sesi Aç / Kapat (M)"
          className={`p-1.5 rounded border transition cursor-pointer ${
            muted ? 'bg-red-500/15 border-red-500/40 text-red-400' : 'bg-[#161b26] border-[#2a3242] text-slate-200 hover:text-amber-400'
          }`}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={onToggleRecord}
          title="Canlı Video + Ses Kaydet (.webm)"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold border transition cursor-pointer ${
            recording
              ? 'bg-red-600 hover:bg-red-500 text-white border-red-300 animate-pulse'
              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
          }`}
        >
          {recording ? (
            <>
              <Square className="w-3 h-3 fill-current" />
              <span className="font-mono-tech">{recordSeconds}s</span>
            </>
          ) : (
            <>
              <Video className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kaydet</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
