import React from 'react';
import {
  Cog,
  Boxes,
  Sparkles,
  Volume2,
  VolumeX,
  Video,
  Square,
  Smartphone,
  SquareIcon,
  Monitor,
  SlidersHorizontal,
  LayoutGrid,
} from 'lucide-react';
import { ModuleId, ViewportAspect } from '../types/studio';

interface TopBarProps {
  activeModule: ModuleId;
  onSelectModule: (m: ModuleId) => void;
  aspect: ViewportAspect;
  onChangeAspect: (a: ViewportAspect) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isRecording: boolean;
  recSeconds: number;
  onToggleRecord: () => void;
  fps: number;
  onToggleLeftMobile: () => void;
  onToggleRightMobile: () => void;
}

const MODULES: {
  id: ModuleId;
  num: string;
  label: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
  activeClass: string;
  dotClass: string;
}[] = [
  {
    id: 'splitworks',
    num: '01',
    label: 'SPLITWORKS',
    sub: '8 Makine',
    icon: Cog,
    activeClass: 'bg-amber-500/15 border-amber-500/60 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.12)]',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'nexusboxlab',
    num: '02',
    label: 'NEXUSBOXLAB',
    sub: '14 Makine',
    icon: Boxes,
    activeClass: 'bg-cyan-500/15 border-cyan-500/60 text-cyan-300 shadow-[0_0_16px_rgba(6,182,212,0.12)]',
    dotClass: 'bg-cyan-400',
  },
  {
    id: 'thisismyai',
    num: '03',
    label: 'THISISMYAI',
    sub: '18 Loop · Pixel',
    icon: Sparkles,
    activeClass: 'bg-rose-500/15 border-rose-500/60 text-rose-300 shadow-[0_0_16px_rgba(244,63,94,0.12)]',
    dotClass: 'bg-rose-400',
  },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  onSelectModule,
  aspect,
  onChangeAspect,
  soundEnabled,
  onToggleSound,
  isRecording,
  recSeconds,
  onToggleRecord,
  fps,
  onToggleLeftMobile,
  onToggleRightMobile,
}) => {
  const fmtRec = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  return (
    <header className="h-[54px] shrink-0 steel-panel border-b flex items-center justify-between px-2.5 lg:px-4 gap-2 z-30 relative">
      {/* Left: Brand & Mobile Catalog button */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={onToggleLeftMobile}
          className="lg:hidden p-1.5 rounded bg-zinc-800/80 border border-white/10 text-zinc-300 hover:text-white"
          title="Makineler / Modeller"
        >
          <LayoutGrid className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 select-none">
          <div className="w-7 h-7 rounded bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 p-[1px] shadow-md shrink-0">
            <div className="w-full h-full rounded-[3px] bg-[#0f1319] flex items-center justify-center relative overflow-hidden">
              <div className="w-full h-[3px] hazard-bar absolute bottom-0 left-0 opacity-90" />
              <Cog className="w-4 h-4 text-amber-400" />
            </div>
          </div>
          <div className="hidden sm:flex flex-col leading-none">
            <span className="font-display font-bold text-[13px] tracking-wider text-zinc-100">
              FORGE LAB
            </span>
            <span className="font-mono-num text-[9.5px] text-zinc-500 tracking-wide mt-0.5">
              3-IN-1 FİZİK PANELİ
            </span>
          </div>
        </div>
      </div>

      {/* Center: Primary 3-Module Switcher */}
      <nav className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar py-1">
        {MODULES.map((m) => {
          const Icon = m.icon;
          const active = activeModule === m.id;
          return (
            <button
              key={m.id}
              onClick={() => onSelectModule(m.id)}
              className={`group flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-md border text-left transition-all cursor-pointer shrink-0 ${
                active
                  ? m.activeClass
                  : 'bg-zinc-900/60 border-white/[0.06] text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <div className="flex flex-col leading-none">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-num text-[9px] opacity-60 hidden md:inline">{m.num}</span>
                  <span className="font-display font-semibold text-[11px] sm:text-[11.5px] tracking-wide">
                    {m.label}
                  </span>
                </div>
                <span className="text-[9px] opacity-65 hidden xl:inline mt-0.5">{m.sub}</span>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Right: Aspect, Sound, FPS, Record */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Viewport Aspect Ratio Switcher */}
        <div className="hidden md:flex items-center bg-[#090b0f] border border-white/[0.08] rounded-md p-0.5">
          {(
            [
              { id: '9:16', icon: Smartphone, title: '9:16 Dikey (TikTok / Reels / Shorts)' },
              { id: '1:1', icon: SquareIcon, title: '1:1 Kare' },
              { id: 'wide', icon: Monitor, title: 'Geniş Atölye Sahnesi' },
            ] as const
          ).map((item) => {
            const Ic = item.icon;
            const active = aspect === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onChangeAspect(item.id)}
                title={item.title}
                className={`px-1.5 py-1 rounded text-[10px] font-mono-num flex items-center gap-1 transition-colors cursor-pointer ${
                  active ? 'bg-zinc-700/80 text-white' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Ic className="w-3 h-3" />
                <span className="hidden xl:inline">{item.id === 'wide' ? 'TAM' : item.id}</span>
              </button>
            );
          })}
        </div>

        {/* Live FPS pill */}
        <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded bg-[#090b0f] border border-white/[0.07] font-mono-num text-[10.5px] text-zinc-400">
          <span className={`w-1.5 h-1.5 rounded-full ${fps >= 50 ? 'bg-emerald-400' : fps >= 32 ? 'bg-amber-400' : 'bg-rose-500'}`} />
          <span>{fps}</span>
          <span className="text-zinc-600 text-[9px]">FPS</span>
        </div>

        {/* Sound Toggle */}
        <button
          onClick={onToggleSound}
          title={soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
          className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
            soundEnabled
              ? 'bg-zinc-800/80 border-white/10 text-zinc-200 hover:bg-zinc-700/80'
              : 'bg-zinc-900 border-white/5 text-zinc-500 hover:text-zinc-300'
          }`}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Real HD Video Record Button */}
        <button
          onClick={onToggleRecord}
          title={isRecording ? 'Kaydı Durdur ve İndir (.webm)' : 'Sesli Video Kaydını Başlat'}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-display font-semibold text-[11px] tracking-wide transition-all cursor-pointer ${
            isRecording
              ? 'bg-red-600 border-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]'
              : 'bg-gradient-to-b from-amber-500 to-amber-600 border-amber-400/70 text-zinc-950 hover:from-amber-400 hover:to-amber-500 shadow-sm'
          }`}
        >
          {isRecording ? (
            <>
              <span className="w-2 h-2 rounded-full bg-white rec-dot" />
              <span className="font-mono-num">{fmtRec(recSeconds)}</span>
              <Square className="w-3 h-3 fill-current" />
            </>
          ) : (
            <>
              <Video className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">KAYDET</span>
            </>
          )}
        </button>

        {/* Mobile Inspector button */}
        <button
          onClick={onToggleRightMobile}
          className="lg:hidden p-1.5 rounded bg-zinc-800/80 border border-white/10 text-zinc-300 hover:text-white"
          title="Fizik & Ayarlar"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
