import React from 'react';
import {
  Cog,
  Download,
  Hammer,
  Menu,
  Monitor,
  Orbit,
  Smartphone,
  Square,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppModule, AspectMode, SimTelemetry, TimlTelemetry } from '../sim/types';

interface TopBarProps {
  activeModule: AppModule;
  onSelectModule: (mod: AppModule) => void;
  aspectMode: AspectMode;
  soundEnabled: boolean;
  simTelemetry: SimTelemetry;
  simBurstFill: number;
  timlTelemetry: TimlTelemetry;
  isRecording: boolean;
  recordSeconds: number;
  onToggleSound: () => void;
  onChangeAspect: (mode: AspectMode) => void;
  onToggleRecord: () => void;
  onToggleSidebar: () => void;
}

const MODULES: {
  id: AppModule;
  label: string;
  shortLabel: string;
  countTag: string;
  icon: React.FC<{ className?: string }>;
  activeCls: string;
  badgeCls: string;
}[] = [
  {
    id: 'nexusboxlab',
    label: 'NexusBoxLab',
    shortLabel: 'Nexus',
    countTag: '14',
    icon: Cog,
    activeCls: 'bg-amber-500/18 border-amber-400/70 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.2)]',
    badgeCls: 'bg-amber-400/20 text-amber-300',
  },
  {
    id: 'splitworks',
    label: 'Splitworks',
    shortLabel: 'Split',
    countTag: '18',
    icon: Hammer,
    activeCls: 'bg-orange-500/18 border-orange-400/75 text-orange-200 shadow-[0_0_12px_rgba(249,115,22,0.22)]',
    badgeCls: 'bg-orange-400/20 text-orange-300',
  },
  {
    id: 'timl',
    label: 'This is my Labs',
    shortLabel: 'TIML',
    countTag: '18+PX',
    icon: Orbit,
    activeCls: 'bg-sky-500/18 border-sky-400/75 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.22)]',
    badgeCls: 'bg-sky-400/20 text-sky-300',
  },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  onSelectModule,
  aspectMode,
  soundEnabled,
  simTelemetry,
  simBurstFill,
  timlTelemetry,
  isRecording,
  recordSeconds,
  onToggleSound,
  onChangeAspect,
  onToggleRecord,
  onToggleSidebar,
}) => {
  const isTiml = activeModule === 'timl';
  const fillHigh = simTelemetry.fillPercent >= simBurstFill * 0.78;
  const pressureHigh = simTelemetry.pressureBar >= 380;

  return (
    <header className="h-[54px] shrink-0 bg-[#0f131a] border-b border-[#232b38] px-2.5 sm:px-3 flex items-center justify-between gap-2 select-none z-30 relative">
      {/* Left: Mobile Drawer Button + 3-Site Module Switcher */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-1.5 rounded bg-[#181e28] border border-[#2a3342] text-slate-300 hover:text-white shrink-0"
          title="Kontrol Paneli"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* 3-Module Unified Lab Switcher */}
        <nav className="flex items-center gap-1 bg-[#090c11] border border-[#222a38] rounded-md p-0.5 overflow-x-auto">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            const active = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                onClick={() => onSelectModule(mod.id)}
                className={`px-2 sm:px-2.5 py-1.5 rounded text-[11.5px] font-display font-bold tracking-wide flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? mod.activeCls
                    : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#141a24]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{mod.label}</span>
                <span className="sm:hidden">{mod.shortLabel}</span>
                <span
                  className={`hidden md:inline text-[9px] font-mono-tech px-1 py-0.5 rounded leading-none ${
                    active ? mod.badgeCls : 'bg-[#1a212e] text-slate-500'
                  }`}
                >
                  {mod.countTag}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Center: Live Active-Module Telemetry */}
      <div className="hidden xl:flex items-center gap-1.5 bg-[#090c11] border border-[#202836] rounded-md px-2.5 py-1">
        {!isTiml ? (
          <>
            <div className="flex items-center gap-1.5 pr-2.5 border-r border-[#1f2733]">
              <span
                className={`w-2 h-2 rounded-full ${
                  simTelemetry.breached
                    ? 'bg-red-500 animate-ping'
                    : simTelemetry.crushingNow > 0
                    ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                    : 'bg-emerald-500'
                }`}
              />
              <div>
                <div className="text-[8.5px] font-mono-tech text-slate-500 leading-none">TOPLAR</div>
                <div className="text-[12.5px] font-mono-tech font-bold text-white leading-tight">
                  {simTelemetry.ballCount}
                </div>
              </div>
            </div>
            <div className="px-2 border-r border-[#1f2733]">
              <div className="text-[8.5px] font-mono-tech text-slate-500 leading-none">EZİLEN</div>
              <div
                className={`text-[12.5px] font-mono-tech font-bold leading-tight ${
                  activeModule === 'splitworks' ? 'text-orange-300' : 'text-amber-300'
                }`}
              >
                {simTelemetry.totalCrushed}
              </div>
            </div>
            <div className="px-2 border-r border-[#1f2733]">
              <div className="text-[8.5px] font-mono-tech text-slate-500 leading-none">DOLULUK</div>
              <div
                className={`text-[12.5px] font-mono-tech font-bold leading-tight ${
                  simTelemetry.breached ? 'text-red-400' : fillHigh ? 'text-amber-400' : 'text-sky-300'
                }`}
              >
                {simTelemetry.fillPercent.toFixed(0)}%
              </div>
            </div>
            <div className="pl-2">
              <div className="text-[8.5px] font-mono-tech text-slate-500 leading-none">BASINÇ</div>
              <div
                className={`text-[12.5px] font-mono-tech font-bold leading-tight ${
                  simTelemetry.breached ? 'text-red-500' : pressureHigh ? 'text-red-400' : 'text-emerald-300'
                }`}
              >
                {simTelemetry.breached ? 'PATLADI' : `${simTelemetry.pressureBar} BAR`}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1.5 pr-2.5 border-r border-[#1f2733]">
              <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
              <div>
                <div className="text-[8.5px] font-mono-tech text-slate-500 leading-none">BİLYE</div>
                <div className="text-[12.5px] font-mono-tech font-bold text-white leading-tight">
                  {timlTelemetry.activeMarbles.toLocaleString('tr-TR')}
                </div>
              </div>
            </div>
            <div className="px-2 border-r border-[#1f2733]">
              <div className="text-[8.5px] font-mono-tech text-slate-500 leading-none">DURUM</div>
              <div className="text-[12px] font-mono-tech font-bold text-sky-300 leading-tight">
                {timlTelemetry.phaseLabel}
              </div>
            </div>
            <div className="px-2 border-r border-[#1f2733]">
              <div className="text-[8.5px] font-mono-tech text-slate-500 leading-none">
                {timlTelemetry.maxGenerations > 0 ? 'BÖLÜNME' : 'İNİŞ/SN'}
              </div>
              <div className="text-[12.5px] font-mono-tech font-bold text-emerald-300 leading-tight">
                {timlTelemetry.maxGenerations > 0
                  ? `2^${timlTelemetry.generation}`
                  : timlTelemetry.landingsPerSec}
              </div>
            </div>
            <div className="pl-2">
              <div className="text-[8.5px] font-mono-tech text-slate-500 leading-none">FPS</div>
              <div className="text-[12.5px] font-mono-tech font-bold text-slate-200 leading-tight">
                {timlTelemetry.fps}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Right: Shared Aspect Ratio, Audio & Video Recorder */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden md:flex items-center bg-[#090c11] border border-[#232b38] rounded p-0.5">
          {(
            [
              { id: 'wide', icon: Monitor, label: 'Geniş Ekran' },
              { id: 'portrait-9-16', icon: Smartphone, label: '9:16 Dikey (TikTok / Reels / Shorts)' },
              { id: 'square-1-1', icon: Square, label: '1:1 Kare' },
            ] as { id: AspectMode; icon: React.FC<{ className?: string }>; label: string }[]
          ).map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => onChangeAspect(id)}
              title={label}
              className={`px-2 py-1 rounded text-[11px] font-mono-tech flex items-center gap-1 transition-colors cursor-pointer ${
                aspectMode === id
                  ? isTiml
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-400/45'
                    : activeModule === 'splitworks'
                    ? 'bg-orange-500/20 text-orange-300 border border-orange-400/45'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        <button
          onClick={onToggleSound}
          title={soundEnabled ? 'Sesi Kapat (M)' : 'Sesi Aç (M)'}
          className={`p-2 rounded border transition-colors cursor-pointer ${
            soundEnabled
              ? 'bg-[#171d27] border-[#2d3748] text-slate-200 hover:border-slate-400'
              : 'bg-[#1a1315] border-red-900/50 text-red-400'
          }`}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          onClick={onToggleRecord}
          className={`px-2.5 sm:px-3 py-1.5 rounded font-display font-semibold text-[12px] tracking-wide flex items-center gap-1.5 border transition-all cursor-pointer ${
            isRecording
              ? 'bg-red-600 hover:bg-red-500 border-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]'
              : isTiml
              ? 'bg-gradient-to-b from-sky-400 to-sky-600 hover:from-sky-300 hover:to-sky-500 border-sky-200/70 text-[#05101a]'
              : activeModule === 'splitworks'
              ? 'bg-gradient-to-b from-orange-400 to-orange-600 hover:from-orange-300 hover:to-orange-500 border-orange-200/70 text-[#140a05]'
              : 'bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 border-amber-300/70 text-[#0f1217]'
          }`}
          title="Aktif simülasyonu sesli video (.webm) olarak kaydet ve indir"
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
              <span className="hidden sm:inline">Video Kaydet</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
