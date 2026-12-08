import React, { useRef } from 'react';
import {
  ARENA_SHAPES,
  imageToPixelGrid32,
  NEXUS_MACHINES,
  PIXEL_PRESETS,
  SPLITWORKS_MACHINES,
  TIML_LOOPS,
} from '../data/catalog';
import { ArenaIcon, MachineIcon } from './MachineIcon';
import {
  ArenaShapeId,
  MachineId,
  ModuleId,
  PixelPresetId,
  TimlConfig,
  TimlLoopId,
} from '../types/studio';
import { Upload, Orbit, Grid3x3, X } from 'lucide-react';

interface LeftCatalogProps {
  activeModule: ModuleId;
  selectedMachine: MachineId;
  onSelectMachine: (id: MachineId) => void;
  selectedArena: ArenaShapeId;
  onSelectArena: (id: ArenaShapeId) => void;
  timlConfig: TimlConfig;
  onChangeTiml: (patch: Partial<TimlConfig>) => void;
  onCloseMobile?: () => void;
}

export const LeftCatalog: React.FC<LeftCatalogProps> = ({
  activeModule,
  selectedMachine,
  onSelectMachine,
  selectedArena,
  onSelectArena,
  timlConfig,
  onChangeTiml,
  onCloseMobile,
}) => {
  const pixelFileRef = useRef<HTMLInputElement>(null);

  const handlePixelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const grid = imageToPixelGrid32(img);
      onChangeTiml({
        subMode: 'pixel',
        pixelPreset: 'custom_image',
        pixelCustomGrid: grid,
      });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  if (activeModule === 'thisismyai') {
    const vol1 = TIML_LOOPS.filter((l) => l.volume === 1);
    const vol2 = TIML_LOOPS.filter((l) => l.volume === 2);

    return (
      <aside className="w-[272px] shrink-0 h-full steel-panel border-r flex flex-col overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-white/[0.07] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              <h2 className="font-display font-bold text-[12px] tracking-wider text-zinc-100">
                THISISMYAI · LABS
              </h2>
            </div>
            <p className="text-[10px] text-zinc-500 mt-0.5">Gerçek 9.81 m/s² parabol &amp; ses</p>
          </div>
          {onCloseMobile && (
            <button onClick={onCloseMobile} className="lg:hidden p-1 text-zinc-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sub-mode switch: TIML Engine Lite vs Pixel Me 1->1024 */}
        <div className="p-2.5 border-b border-white/[0.06]">
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-[#090b0f] border border-white/[0.07]">
            <button
              onClick={() => onChangeTiml({ subMode: 'engine' })}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                timlConfig.subMode === 'engine'
                  ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Orbit className="w-3.5 h-3.5" />
              Engine Lite
            </button>
            <button
              onClick={() => onChangeTiml({ subMode: 'pixel' })}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                timlConfig.subMode === 'pixel'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
              Pixel Me
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-3.5">
          {timlConfig.subMode === 'engine' ? (
            <>
              <div>
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400">
                    Vol. 1 · Dark Stage
                  </span>
                  <span className="font-mono-num text-[9px] text-zinc-600">9 LOOP</span>
                </div>
                <div className="space-y-1">
                  {vol1.map((loop, idx) => {
                    const active = timlConfig.loopId === loop.id;
                    return (
                      <button
                        key={loop.id}
                        onClick={() => {
                          onChangeTiml({
                            loopId: loop.id as TimlLoopId,
                            palette: loop.defaultPalette,
                            bpm: loop.defaultBpm,
                            petals: loop.defaultPetals,
                            mirrorStage: loop.mirrorStage,
                          });
                          onCloseMobile?.();
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-md border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-rose-500/12 border-rose-500/55 text-white'
                            : 'bg-zinc-900/45 border-white/[0.05] text-zinc-300 hover:bg-zinc-800/60 hover:border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-num text-[9.5px] text-zinc-500">
                              0{idx + 1}
                            </span>
                            <span className="font-display font-medium text-[12px] truncate">
                              {loop.name}
                            </span>
                          </div>
                          <p className="text-[9.5px] text-zinc-500 truncate mt-0.5">
                            {loop.description}
                          </p>
                        </div>
                        <span className="font-mono-num text-[9px] text-zinc-500 shrink-0">
                          {loop.defaultBpm}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400">
                    Vol. 2 · Resonance (Ayna)
                  </span>
                  <span className="font-mono-num text-[9px] text-zinc-600">9 LOOP</span>
                </div>
                <div className="space-y-1">
                  {vol2.map((loop, idx) => {
                    const active = timlConfig.loopId === loop.id;
                    return (
                      <button
                        key={loop.id}
                        onClick={() => {
                          onChangeTiml({
                            loopId: loop.id as TimlLoopId,
                            palette: loop.defaultPalette,
                            bpm: loop.defaultBpm,
                            petals: loop.defaultPetals,
                            mirrorStage: loop.mirrorStage,
                          });
                          onCloseMobile?.();
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-md border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-cyan-500/12 border-cyan-500/55 text-white'
                            : 'bg-zinc-900/45 border-white/[0.05] text-zinc-300 hover:bg-zinc-800/60 hover:border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-num text-[9.5px] text-zinc-500">
                              {idx + 10}
                            </span>
                            <span className="font-display font-medium text-[12px] truncate">
                              {loop.name}
                            </span>
                          </div>
                          <p className="text-[9.5px] text-zinc-500 truncate mt-0.5">
                            {loop.description}
                          </p>
                        </div>
                        <span className="font-mono-num text-[9px] text-cyan-500/70 shrink-0">
                          AYNA
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="steel-card rounded-md p-2.5 text-[10.5px] text-zinc-300 leading-relaxed">
                <span className="text-amber-400 font-semibold">1 → 1.024 Bilye:</span> Tek bilye her
                sekmede ikiye bölünür (10 sekme = 2¹⁰ = 1.024) ve 32×32 portreni oluşturur.
              </div>

              <div>
                <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 px-1 block mb-1.5">
                  Hazır 32×32 Desenler
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {PIXEL_PRESETS.map((p) => {
                    const active = timlConfig.pixelPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => onChangeTiml({ pixelPreset: p.id as PixelPresetId })}
                        className={`px-2.5 py-2 rounded-md border text-[11px] font-medium transition-all cursor-pointer ${
                          active
                            ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                            : 'bg-zinc-900/60 border-white/[0.06] text-zinc-300 hover:bg-zinc-800/70'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {timlConfig.pixelPreset === 'custom_text' && (
                <div>
                  <label className="font-mono-num text-[9.5px] uppercase text-zinc-400 block mb-1">
                    Baş Harf / Kısa Metin (1-4)
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={timlConfig.pixelCustomText}
                    onChange={(e) => onChangeTiml({ pixelCustomText: e.target.value })}
                    placeholder="Örn: TR, AI, AK"
                    className="w-full px-2.5 py-1.5 rounded bg-[#090b0f] border border-white/10 text-sm font-mono-num text-white uppercase focus:border-amber-500 outline-none"
                  />
                </div>
              )}

              <div>
                <input
                  ref={pixelFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePixelUpload}
                  className="hidden"
                />
                <button
                  onClick={() => pixelFileRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-md border border-dashed border-amber-500/45 bg-amber-500/[0.06] text-amber-200 hover:bg-amber-500/[0.12] text-[11.5px] font-medium transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Kendi Resmini / Logonu Yükle
                </button>
                <p className="text-[9.5px] text-zinc-500 mt-1.5 px-0.5">
                  Otomatik olarak 32×32 (1.024 bilye) matrisine dönüştürülür.
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  const isSplitworks = activeModule === 'splitworks';
  const machines = isSplitworks ? SPLITWORKS_MACHINES : NEXUS_MACHINES;
  const activeMeta = machines.find((m) => m.id === selectedMachine) || machines[0];

  return (
    <aside className="w-[272px] shrink-0 h-full steel-panel border-r flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-white/[0.07] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${isSplitworks ? 'bg-amber-400' : 'bg-cyan-400'}`}
            />
            <h2 className="font-display font-bold text-[12px] tracking-wider text-zinc-100">
              {isSplitworks ? 'SPLITWORKS · 8 MAKİNE' : 'NEXUSBOXLAB · 14 MAKİNE'}
            </h2>
          </div>
          <p className="text-[10px] text-zinc-500 mt-0.5">
            {isSplitworks
              ? '1 Ball vs a Machine · Sanayi Kiti'
              : 'Özelleştirilebilir Kırıcı Stüdyosu'}
          </p>
        </div>
        {onCloseMobile && (
          <button onClick={onCloseMobile} className="lg:hidden p-1 text-zinc-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scrollable Catalog */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        <div className="grid grid-cols-1 gap-1.5">
          {machines.map((m) => {
            const active = m.id === selectedMachine;
            return (
              <button
                key={m.id}
                onClick={() => {
                  onSelectMachine(m.id);
                  onCloseMobile?.();
                }}
                className={`group w-full text-left p-2 rounded-md border transition-all cursor-pointer flex items-center gap-2.5 ${
                  active
                    ? isSplitworks
                      ? 'bg-amber-500/12 border-amber-500/60 shadow-[inset_0_1px_0_rgba(251,191,36,0.2)]'
                      : 'bg-cyan-500/12 border-cyan-500/60 shadow-[inset_0_1px_0_rgba(34,211,238,0.2)]'
                    : 'bg-zinc-900/50 border-white/[0.055] hover:bg-zinc-800/65 hover:border-white/12'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded flex items-center justify-center shrink-0 border ${
                    active
                      ? isSplitworks
                        ? 'bg-amber-950/50 border-amber-500/40'
                        : 'bg-cyan-950/50 border-cyan-500/40'
                      : 'bg-[#0a0c10] border-white/[0.06]'
                  }`}
                >
                  <MachineIcon id={m.id} active={active} className="w-7 h-7" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-display font-semibold text-[11.5px] truncate ${
                        active ? 'text-white' : 'text-zinc-200'
                      }`}
                    >
                      {m.trName}
                    </span>
                    <span className="font-mono-num text-[8.5px] px-1 py-0.5 rounded bg-black/40 text-zinc-400 border border-white/[0.06] shrink-0">
                      {m.code}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 mt-0.5">
                    <span className="text-[9.5px] text-zinc-500 truncate">{m.name}</span>
                    <span
                      className={`font-mono-num text-[8.5px] tracking-tight shrink-0 ${
                        active
                          ? isSplitworks
                            ? 'text-amber-400'
                            : 'text-cyan-400'
                          : 'text-zinc-600'
                      }`}
                    >
                      {m.tag}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Arena Shapes Picker (available in both Splitworks & NexusBoxLab, prominent in NexusBoxLab!) */}
        <div className="pt-2 border-t border-white/[0.07]">
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400">
              Platform / Arena Şekli
            </span>
            <span className="font-mono-num text-[9px] text-zinc-600">{ARENA_SHAPES.length} TİP</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {ARENA_SHAPES.map((a) => {
              const active = selectedArena === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => onSelectArena(a.id)}
                  title={`${a.trName} (${a.name})`}
                  className={`flex flex-col items-center justify-center py-1.5 rounded border transition-all cursor-pointer ${
                    active
                      ? 'bg-cyan-500/15 border-cyan-400/60'
                      : 'bg-[#0a0c10] border-white/[0.06] hover:border-white/15 hover:bg-zinc-800/50'
                  }`}
                >
                  <ArenaIcon id={a.id} active={active} />
                  <span className="text-[8px] text-zinc-400 mt-0.5 truncate max-w-full px-0.5">
                    {a.trName.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected machine spec footer */}
      <div className="p-2.5 border-t border-white/[0.07] bg-[#0b0d12]">
        <div className="flex items-center justify-between mb-1">
          <span className="font-mono-num text-[9.5px] text-amber-400 font-semibold">
            {activeMeta.code} // {activeMeta.tag}
          </span>
          <span className="font-mono-num text-[9px] text-zinc-500">240Hz FİZİK</span>
        </div>
        <p className="text-[10px] text-zinc-400 leading-snug">{activeMeta.description}</p>
      </div>
    </aside>
  );
};
