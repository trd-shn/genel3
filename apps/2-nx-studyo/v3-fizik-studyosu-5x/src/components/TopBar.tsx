import React from 'react';
import {
  Bug,
  Columns2,
  Flame,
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
} from 'lucide-react';
import type { AspectMode, SimConfig, SimTelemetry } from '../types/sim';

interface TopBarProps {
  config: SimConfig;
  telemetry: SimTelemetry;
  paused: boolean;
  recording: boolean;
  recordSeconds: number;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onTogglePause: () => void;
  onStepFrame: () => void;
  onReset: () => void;
  onAddBalls: (count: number) => void;
  onManualBurst: () => void;
  onToggleMute: () => void;
  onToggleDebug: () => void;
  onToggleSplit: () => void;
  onChangeAspect: (mode: AspectMode) => void;
  onToggleRecord: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  config,
  telemetry,
  paused,
  recording,
  recordSeconds,
  sidebarOpen,
  onToggleSidebar,
  onTogglePause,
  onStepFrame,
  onReset,
  onAddBalls,
  onManualBurst,
  onToggleMute,
  onToggleDebug,
  onToggleSplit,
  onChangeAspect,
  onToggleRecord,
}) => {
  const fillColor =
    telemetry.phase === 'bursting'
      ? 'text-red-400'
      : telemetry.phase === 'critical' || telemetry.fillPercent >= 80
      ? 'text-amber-400'
      : 'text-emerald-400';

  return (
    <header className="h-12 shrink-0 bg-[#0d1017] border-b border-[#222836] px-2.5 flex items-center justify-between gap-2 z-30">
      {/* Left: Sidebar toggle + Industrial Brand */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Paneli Gizle' : 'Paneli Aç'}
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
                NEXUSBOX<span className="text-amber-400">LAB</span>
              </span>
              <span className="text-[9px] font-mono-tech uppercase px-1 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                14 MAKİNE
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono-tech mt-0.5">
              SANAYİ FİZİK STÜDYOSU
            </span>
          </div>
        </div>
      </div>

      {/* Center: Transport & Action Controls */}
      <div className="flex items-center gap-1 bg-[#121620] p-1 rounded-md border border-[#232a38]">
        <button
          onClick={onTogglePause}
          title="Oynat / Duraklat (Space)"
          className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition cursor-pointer ${
            paused
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              : 'bg-[#1e2533] text-slate-100 hover:bg-[#2a3346]'
          }`}
        >
          {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
          <span className="hidden md:inline">{paused ? 'Başlat' : 'Duraklat'}</span>
        </button>

        <button
          onClick={onStepFrame}
          disabled={!paused}
          title="Tek Kare İlerle"
          className="p-1.5 rounded text-slate-300 hover:bg-[#232b3b] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
        >
          <StepForward className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onReset}
          title="Yeniden Başlat (R)"
          className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-[#232b3b] transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-[#2a3242] mx-0.5" />

        <button
          onClick={() => onAddBalls(1)}
          title="1 Top Ekle"
          className="flex items-center gap-0.5 px-1.5 py-1 rounded text-[11px] font-mono-tech text-slate-200 hover:bg-[#232b3b] transition cursor-pointer"
        >
          <Plus className="w-3 h-3 text-emerald-400" />1
        </button>
        <button
          onClick={() => onAddBalls(15)}
          title="15 Top Ekle (Hızlı Dolum Testi)"
          className="flex items-center gap-0.5 px-1.5 py-1 rounded text-[11px] font-mono-tech text-slate-200 hover:bg-[#232b3b] transition cursor-pointer"
        >
          <Plus className="w-3 h-3 text-amber-400" />15
        </button>

        <div className="w-px h-4 bg-[#2a3242] mx-0.5" />

        <button
          onClick={onManualBurst}
          disabled={telemetry.phase === 'bursting'}
          title="Platformu Şimdi Patlat (B)"
          className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-red-500/15 hover:bg-red-500/30 text-red-400 border border-red-500/35 disabled:opacity-40 transition cursor-pointer"
        >
          <Flame className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Patlat</span>
        </button>
      </div>

      {/* Live Compact Telemetry Strip */}
      <div className="hidden xl:flex items-center gap-3 px-3 py-1 rounded bg-[#0a0d13] border border-[#1f2633] font-mono-tech text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 text-[10px]">TOP</span>
          <span className="text-white font-bold">{telemetry.ballCount}</span>
        </div>
        <div className="w-px h-3.5 bg-[#222938]" />
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 text-[10px]">EZİLEN</span>
          <span className="text-amber-400 font-semibold">{telemetry.crushedTotal}</span>
        </div>
        <div className="w-px h-3.5 bg-[#222938]" />
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 text-[10px]">DOLU</span>
          <span className={`font-bold ${fillColor}`}>{Math.min(100, telemetry.fillPercent)}%</span>
        </div>
        <div className="w-px h-3.5 bg-[#222938]" />
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 text-[10px]">HIZ</span>
          <span className="text-cyan-300 font-semibold">{telemetry.currentSpeedMult.toFixed(2)}x</span>
        </div>
        <div className="w-px h-3.5 bg-[#222938]" />
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 text-[10px]">FPS</span>
          <span className={telemetry.fps >= 45 ? 'text-emerald-400' : 'text-amber-400'}>
            {telemetry.fps}
          </span>
        </div>
      </div>

      {/* Right: Aspect Switch, Tools, Sound & Video Export */}
      <div className="flex items-center gap-1.5">
        <div className="hidden md:flex items-center bg-[#121620] p-0.5 rounded border border-[#232a38] text-[10px] font-mono-tech">
          {(['studio', '9:16', '1:1'] as AspectMode[]).map((m) => (
            <button
              key={m}
              onClick={() => onChangeAspect(m)}
              className={`px-2 py-1 rounded transition cursor-pointer ${
                config.aspectMode === m
                  ? 'bg-[#2a3346] text-amber-400 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m === 'studio' ? 'GENİŞ' : m}
            </button>
          ))}
        </div>

        <button
          onClick={onToggleDebug}
          title="Sıkışma Fizik Vektörlerini Göster (D) — Kırmızı = Gerçek Sıkışma"
          className={`p-1.5 rounded border transition cursor-pointer ${
            config.showDebugNormals
              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
              : 'bg-[#161b26] border-[#2a3242] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Bug className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onToggleSplit}
          title="Bölünmüş Ekran (Split-Screen Reels/TikTok Önizleme)"
          className={`hidden sm:flex p-1.5 rounded border transition cursor-pointer ${
            config.splitScreenPreview
              ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
              : 'bg-[#161b26] border-[#2a3242] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5 rotate-90" />
        </button>

        <button
          onClick={onToggleMute}
          title="Sesi Aç / Kapat (M)"
          className={`p-1.5 rounded border transition cursor-pointer ${
            config.muted
              ? 'bg-red-500/15 border-red-500/40 text-red-400'
              : 'bg-[#161b26] border-[#2a3242] text-slate-200 hover:text-amber-400'
          }`}
        >
          {config.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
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
