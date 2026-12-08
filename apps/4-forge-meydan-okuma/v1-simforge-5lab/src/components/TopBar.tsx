import React from 'react';
import {
  BookOpen,
  Cpu,
  Monitor,
  Smartphone,
  Square,
  Video,
  Volume2,
  VolumeX,
  StopCircle,
  PanelLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { MODULES } from '../data/catalog';
import { AspectMode, ModuleId } from '../types/simulation';

interface TopBarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  aspect: AspectMode;
  onChangeAspect: (a: AspectMode) => void;
  muted: boolean;
  onToggleMute: () => void;
  isRecording: boolean;
  recordingSeconds: number;
  onToggleRecord: () => void;
  onOpenGuide: () => void;
  onToggleLeftMobile: () => void;
  onToggleRightMobile: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  onSelectModule,
  aspect,
  onChangeAspect,
  muted,
  onToggleMute,
  isRecording,
  recordingSeconds,
  onToggleRecord,
  onOpenGuide,
  onToggleLeftMobile,
  onToggleRightMobile,
}) => {
  return (
    <header className="h-14 shrink-0 border-b border-[#222936] bg-[#0c0f15] px-2.5 lg:px-4 flex items-center justify-between gap-2 select-none z-30">
      {/* Left: Brand & mobile rail toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleLeftMobile}
          className="lg:hidden p-1.5 rounded bg-[#151a23] border border-[#262f3e] text-slate-300 hover:text-white"
          title="Makineler"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 pr-2 lg:border-r lg:border-[#222936]">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-amber-400 via-amber-500 to-orange-700 p-[1px] shadow-md shadow-amber-900/30">
            <div className="w-full h-full rounded-[3px] bg-[#0e1218] flex items-center justify-center">
              <Cpu className="w-4 h-4 text-amber-400" />
            </div>
          </div>
          <div className="hidden sm:block leading-none">
            <div className="font-display font-bold text-sm tracking-wide text-slate-100 flex items-center gap-1.5">
              SIMFORGE
              <span className="text-[10px] font-mono-num px-1 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                5×LAB
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 tracking-tight">
              Sanayi Tipi Fizik Paneli
            </div>
          </div>
        </div>
      </div>

      {/* Center: 5 Integrated Site Module Tabs */}
      <nav
        className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1 px-0.5"
        aria-label="Simülasyon Modülleri"
      >
        {MODULES.map((m, idx) => {
          const active = m.id === activeModule;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectModule(m.id)}
              className={`group relative flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-[5px] text-xs font-medium whitespace-nowrap border transition-all cursor-pointer ${
                active
                  ? 'bg-[#171d27] text-white border-[#374256] shadow-inner'
                  : 'bg-[#0e1218]/60 text-slate-400 border-transparent hover:bg-[#141922] hover:text-slate-200 hover:border-[#242c3a]'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0 transition-transform"
                style={{
                  backgroundColor: active ? m.accent : '#475569',
                  boxShadow: active ? `0 0 8px ${m.accent}` : 'none',
                }}
              />
              <span className="font-mono-num text-[10px] opacity-60 hidden xl:inline">0{idx + 1}</span>
              <span className="font-display font-semibold tracking-tight">{m.shortName}</span>
              <span
                className={`hidden 2xl:inline text-[9px] font-mono-num px-1 py-0.2 rounded ${
                  active ? 'bg-white/10 text-slate-200' : 'bg-white/5 text-slate-500'
                }`}
              >
                {m.badge}
              </span>
              {active && (
                <span
                  className="absolute inset-x-2 -bottom-[1px] h-[2px] rounded-full"
                  style={{ backgroundColor: m.accent }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Aspect ratio, Audio, Guide, Video Record */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Aspect Ratio Toggle */}
        <div className="hidden md:flex items-center bg-[#090c10] border border-[#222936] rounded-[5px] p-0.5">
          {(
            [
              ['9:16', Smartphone, '9:16 Dikey (Shorts/Reels/TikTok)'],
              ['1:1', Square, '1:1 Kare'],
              ['wide', Monitor, 'Geniş Stüdyo'],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeAspect(id)}
              title={label}
              className={`p-1.5 rounded-[3px] transition-colors cursor-pointer ${
                aspect === id
                  ? 'bg-[#1f2735] text-amber-400'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        {/* Audio Mute Toggle */}
        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? 'Sesi Aç (M)' : 'Sesi Kapat (M)'}
          className={`p-1.5 rounded-[5px] border transition-colors cursor-pointer ${
            muted
              ? 'bg-[#151a23] border-[#262f3e] text-slate-500 hover:text-slate-300'
              : 'bg-[#151c26] border-emerald-500/35 text-emerald-400 hover:bg-emerald-500/10'
          }`}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        {/* Field Guide & Caption Generator */}
        <button
          type="button"
          onClick={onOpenGuide}
          title="Saha Rehberi & Başlık Üretici"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] bg-[#141922] border border-[#262f3e] text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden xl:inline">Rehber</span>
        </button>

        {/* Live WebM Video Record / Export */}
        <button
          type="button"
          onClick={onToggleRecord}
          title="Canlı sahneyi sesli video (.webm) olarak kaydet ve indir"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs font-semibold border transition-all cursor-pointer ${
            isRecording
              ? 'bg-red-600/90 border-red-400 text-white shadow-lg shadow-red-900/40'
              : 'bg-gradient-to-b from-amber-500 to-amber-600 border-amber-300/60 text-slate-950 hover:from-amber-400 hover:to-amber-500'
          }`}
        >
          {isRecording ? (
            <>
              <StopCircle className="w-3.5 h-3.5 led-pulse" />
              <span className="font-mono-num">{recordingSeconds.toFixed(1)}s</span>
            </>
          ) : (
            <>
              <Video className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Video Kaydet</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleRightMobile}
          className="lg:hidden p-1.5 rounded bg-[#151a23] border border-[#262f3e] text-slate-300 hover:text-white"
          title="Ayarlar"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
