import React from 'react';
import {
  Activity,
  Cog,
  Download,
  Menu,
  Monitor,
  Smartphone,
  Square,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getMachineMeta } from '../sim/catalog';
import { AspectMode, SimConfig, SimTelemetry } from '../sim/types';

interface TopBarProps {
  config: SimConfig;
  telemetry: SimTelemetry;
  isRecording: boolean;
  recordSeconds: number;
  onToggleSound: () => void;
  onChangeAspect: (mode: AspectMode) => void;
  onToggleRecord: () => void;
  onToggleSidebar: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  config,
  telemetry,
  isRecording,
  recordSeconds,
  onToggleSound,
  onChangeAspect,
  onToggleRecord,
  onToggleSidebar,
}) => {
  const machine = getMachineMeta(config.machineId);
  const fillHigh = telemetry.fillPercent >= config.burstFillPercent * 0.78;
  const pressureHigh = telemetry.pressureBar >= 380;

  return (
    <header className="h-[52px] shrink-0 bg-[#10141b] border-b border-[#242c39] px-3 flex items-center justify-between gap-2 select-none z-30 relative">
      {/* Left: Mobile toggle + Industrial brand */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-1.5 rounded bg-[#181e28] border border-[#2a3342] text-slate-300 hover:text-white"
          title="Kontrol Paneli"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-amber-500 to-amber-700 border border-amber-300/60 flex items-center justify-center shadow-[0_0_12px_rgba(245,158,11,0.3)] shrink-0">
            <Cog className="w-5 h-5 text-[#111419] stroke-[2.4]" />
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="font-display font-bold text-[14px] tracking-wider text-white flex items-center gap-1.5">
              NEXUSBOX<span className="text-amber-400">LAB</span>
              <span className="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 font-semibold">
                14 MAKİNE
              </span>
            </div>
            <div className="text-[10px] font-mono-tech text-slate-400 tracking-wide truncate">
              {machine.serialCode} • {machine.name.toUpperCase()}
            </div>
          </div>
        </div>
      </div>

      {/* Center: Compact Live CNC Telemetry Readouts */}
      <div className="hidden md:flex items-center gap-1.5 bg-[#0a0d12] border border-[#212936] rounded-md px-2.5 py-1">
        <div className="flex items-center gap-1.5 pr-2.5 border-r border-[#1f2733]">
          <span
            className={`w-2 h-2 rounded-full ${
              telemetry.breached
                ? 'bg-red-500 animate-ping'
                : telemetry.crushingNow > 0
                ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                : 'bg-emerald-500'
            }`}
          />
          <div>
            <div className="text-[9px] font-mono-tech text-slate-500 leading-none">TOPLAR</div>
            <div className="text-[13px] font-mono-tech font-bold text-white leading-tight">
              {telemetry.ballCount}
            </div>
          </div>
        </div>

        <div className="px-2 border-r border-[#1f2733]">
          <div className="text-[9px] font-mono-tech text-slate-500 leading-none">EZİLEN</div>
          <div className="text-[13px] font-mono-tech font-bold text-amber-300 leading-tight">
            {telemetry.totalCrushed}
          </div>
        </div>

        <div className="px-2 border-r border-[#1f2733]">
          <div className="text-[9px] font-mono-tech text-slate-500 leading-none">DOLULUK</div>
          <div
            className={`text-[13px] font-mono-tech font-bold leading-tight ${
              telemetry.breached ? 'text-red-400' : fillHigh ? 'text-amber-400' : 'text-sky-300'
            }`}
          >
            {telemetry.fillPercent.toFixed(0)}%
          </div>
        </div>

        <div className="px-2 border-r border-[#1f2733]">
          <div className="text-[9px] font-mono-tech text-slate-500 leading-none">BASINÇ</div>
          <div
            className={`text-[13px] font-mono-tech font-bold leading-tight flex items-center gap-1 ${
              telemetry.breached ? 'text-red-500' : pressureHigh ? 'text-red-400' : 'text-emerald-300'
            }`}
          >
            {telemetry.breached ? 'PATLADI' : `${telemetry.pressureBar} BAR`}
          </div>
        </div>

        <div className="pl-2 hidden xl:flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-slate-500" />
          <div>
            <div className="text-[9px] font-mono-tech text-slate-500 leading-none">FPS / SÜRE</div>
            <div className="text-[11px] font-mono-tech text-slate-300 leading-tight">
              {telemetry.fps} • {telemetry.elapsedTime.toFixed(1)}s
            </div>
          </div>
        </div>
      </div>

      {/* Right: Aspect Ratio Switcher, Audio Toggle, Video Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden sm:flex items-center bg-[#0b0e14] border border-[#232b38] rounded p-0.5">
          {(
            [
              { id: 'wide', icon: Monitor, label: 'Geniş Ekran' },
              { id: 'portrait-9-16', icon: Smartphone, label: '9:16 Dikey (TikTok / Shorts)' },
              { id: 'square-1-1', icon: Square, label: '1:1 Kare' },
            ] as { id: AspectMode; icon: React.FC<{ className?: string }>; label: string }[]
          ).map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => onChangeAspect(id)}
              title={label}
              className={`px-2 py-1 rounded text-[11px] font-mono-tech flex items-center gap-1 transition-colors ${
                config.aspectMode === id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {id === 'portrait-9-16' && <span className="hidden xl:inline">9:16</span>}
            </button>
          ))}
        </div>

        <button
          onClick={onToggleSound}
          title={config.soundEnabled ? 'Sesi Kapat (M)' : 'Sesi Aç (M)'}
          className={`p-2 rounded border transition-colors ${
            config.soundEnabled
              ? 'bg-[#171d27] border-[#2d3748] text-slate-200 hover:border-amber-500/50'
              : 'bg-[#1a1315] border-red-900/50 text-red-400'
          }`}
        >
          {config.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          onClick={onToggleRecord}
          className={`px-3 py-1.5 rounded font-display font-semibold text-[12px] tracking-wide flex items-center gap-1.5 border transition-all cursor-pointer ${
            isRecording
              ? 'bg-red-600 hover:bg-red-500 border-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]'
              : 'bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 border-amber-300/70 text-[#0f1217] shadow-[0_2px_10px_rgba(245,158,11,0.28)]'
          }`}
          title="Canlı simülasyonu sesli video (WebM) olarak kaydet ve indir"
        >
          {isRecording ? (
            <>
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              <span className="font-mono-tech">{recordSeconds.toFixed(1)}s</span>
              <Download className="w-3.5 h-3.5" />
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
  );
};
