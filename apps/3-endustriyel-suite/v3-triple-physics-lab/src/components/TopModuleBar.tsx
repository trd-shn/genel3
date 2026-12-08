import React from 'react';
import {
  Cog,
  Disc,
  Factory,
  Monitor,
  Smartphone,
  Square,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AspectMode, ModuleId } from '../types/simulation';

interface TopModuleBarProps {
  activeModule: ModuleId;
  onSelectModule: (m: ModuleId) => void;
  aspectMode: AspectMode;
  onAspectModeChange: (a: AspectMode) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isRecording: boolean;
  onToggleRecord: () => void;
}

export const TopModuleBar: React.FC<TopModuleBarProps> = ({
  activeModule,
  onSelectModule,
  aspectMode,
  onAspectModeChange,
  soundEnabled,
  onToggleSound,
  isRecording,
  onToggleRecord,
}) => {
  const modules: {
    id: ModuleId;
    badge: string;
    title: string;
    sub: string;
    domain: string;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      id: 'nexusboxlab',
      badge: 'MODÜL 01',
      title: 'NexusBoxLab',
      sub: '14 Ezici Makine · 10 Arena',
      domain: 'nexusboxlab.com',
      icon: <Cog className="w-4 h-4" />,
      accent: 'amber',
    },
    {
      id: 'splitworks',
      badge: 'MODÜL 02',
      title: 'Splitworks',
      sub: '1 Ball vs a Machine · 8 Sanayi',
      domain: 'splitworks.app',
      icon: <Factory className="w-4 h-4" />,
      accent: 'orange',
    },
    {
      id: 'thisismylabs',
      badge: 'MODÜL 03',
      title: 'This Is My Labs',
      sub: 'Engine Lite 1.600 & Pixel Me 1.024',
      domain: 'thisismyai.com',
      icon: <Disc className="w-4 h-4" />,
      accent: 'cyan',
    },
  ];

  return (
    <header className="w-full border-b border-slate-800/90 bg-[#0c0f16]/95 backdrop-blur-md sticky top-0 z-30">
      <div className="h-1 w-full hazard-stripe-bar opacity-85" />
      <div className="px-3 lg:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-md bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20 border border-amber-300/40">
            <Factory className="w-5 h-5 text-slate-950 stroke-[2.4]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-sm sm:text-base tracking-wide text-slate-100 leading-none">
                TRIPLE PHYSICS LAB
              </h1>
              <span className="text-[10px] font-mono-tech px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                SANAYİ FİZİK v2.0
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Gerçek Sıkışma Kurallı Tek Panel Fizik Simülasyon Stüdyosu
            </p>
          </div>
        </div>

        {/* 3 Site Module Switcher */}
        <nav className="flex items-center gap-1.5 bg-[#07090e] p-1 rounded-lg border border-slate-800/90 overflow-x-auto max-w-full">
          {modules.map((m) => {
            const active = activeModule === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onSelectModule(m.id)}
                className={`group flex items-center gap-2 px-3 py-1.5 rounded-md text-left transition-all cursor-pointer shrink-0 ${
                  active
                    ? m.id === 'thisismylabs'
                      ? 'bg-gradient-to-b from-cyan-500/20 to-cyan-600/10 border border-cyan-400/50 text-cyan-100 shadow-md shadow-cyan-500/10'
                      : m.id === 'splitworks'
                      ? 'bg-gradient-to-b from-orange-500/25 to-orange-600/10 border border-orange-400/50 text-orange-100 shadow-md shadow-orange-500/10'
                      : 'bg-gradient-to-b from-amber-500/25 to-amber-600/10 border border-amber-400/50 text-amber-100 shadow-md shadow-amber-500/10'
                    : 'border border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <span
                  className={`p-1.5 rounded ${
                    active
                      ? m.id === 'thisismylabs'
                        ? 'bg-cyan-500/25 text-cyan-300'
                        : m.id === 'splitworks'
                        ? 'bg-orange-500/25 text-orange-300'
                        : 'bg-amber-500/25 text-amber-300'
                      : 'bg-slate-800/80 text-slate-400'
                  }`}
                >
                  {m.icon}
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-mono-tech uppercase tracking-wider opacity-75">
                      {m.badge}
                    </span>
                    <span className="text-[10px] font-mono-tech text-slate-500 hidden xl:inline">
                      · {m.domain}
                    </span>
                  </div>
                  <div className="text-xs font-display font-semibold leading-tight">
                    {m.title}
                  </div>
                  <div className="text-[10px] text-slate-400 hidden sm:block leading-tight">
                    {m.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Global Studio Controls */}
        <div className="flex items-center gap-2">
          {/* Aspect Ratio Switcher */}
          <div className="flex items-center bg-[#080a0f] rounded-md border border-slate-800 p-0.5">
            {(
              [
                { id: '9:16', label: '9:16', icon: <Smartphone className="w-3.5 h-3.5" /> },
                { id: '1:1', label: '1:1', icon: <Square className="w-3.5 h-3.5" /> },
                { id: '16:9', label: '16:9', icon: <Monitor className="w-3.5 h-3.5" /> },
              ] as { id: AspectMode; label: string; icon: React.ReactNode }[]
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => onAspectModeChange(item.id)}
                title={`Tuval Oranı: ${item.label}`}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono-tech transition cursor-pointer ${
                  aspectMode === item.id
                    ? 'bg-slate-700 text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.icon}
                <span className="hidden md:inline">{item.label}</span>
              </button>
            ))}
          </div>

          {/* Sound Toggle */}
          <button
            onClick={onToggleSound}
            title={soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
            className={`p-2 rounded-md border transition cursor-pointer ${
              soundEnabled
                ? 'bg-slate-800/80 border-slate-700 text-amber-400 hover:bg-slate-700'
                : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Video Recorder */}
          <button
            onClick={onToggleRecord}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition cursor-pointer ${
              isRecording
                ? 'bg-red-600/90 border-red-400 text-white animate-pulse shadow-lg shadow-red-600/30'
                : 'bg-gradient-to-b from-amber-500 to-orange-600 border-amber-300/60 text-slate-950 hover:brightness-110'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>{isRecording ? 'Kaydı Durdur & İndir' : 'Video Kaydet'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
