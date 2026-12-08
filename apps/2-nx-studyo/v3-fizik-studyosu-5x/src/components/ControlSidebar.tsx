import React, { useRef, useState } from 'react';
import {
  Box,
  CircleDot,
  Cog,
  Film,
  ImagePlus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  ARENA_SHAPES,
  ARENA_WALL_STYLES,
  BACKDROP_STYLES,
  BALL_COLOR_THEMES,
  BALL_STYLES,
  CRUSH_EFFECTS,
  MACHINES,
  POP_SOUNDS,
  RAM_STYLES,
  VIRAL_PRESETS,
} from '../data/catalog';
import type { BurstMode, RamColorMode, SimConfig, SqueezeStrictness } from '../types/sim';
import { ArenaShapeIcon, MachineBlueprintIcon } from './MachineBlueprintIcon';

type TabId = 'machine' | 'balls' | 'arena' | 'fx' | 'video';

interface ControlSidebarProps {
  config: SimConfig;
  onPatch: (patch: Partial<SimConfig>) => void;
  onApplyPreset: (patch: Partial<SimConfig>) => void;
  onResetSim: () => void;
  onPreviewSound: () => void;
  recording: boolean;
  onToggleRecord: () => void;
  machineIds?: import('../types/sim').MachineId[];
}

const SectionLabel: React.FC<{ title: string; badge?: string }> = ({ title, badge }) => (
  <div className="flex items-center justify-between pt-3 pb-1.5 border-b border-[#1f2634] mb-2">
    <span className="text-[10px] font-mono-tech font-bold uppercase tracking-widest text-amber-400/90">
      {title}
    </span>
    {badge && (
      <span className="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-[#181e2a] text-slate-400 border border-[#252e40]">
        {badge}
      </span>
    )}
  </div>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display?: string;
  hint?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, display, hint, onChange }) => (
  <div className="mb-2.5">
    <div className="flex items-center justify-between text-[11px] mb-1">
      <span className="text-slate-300 font-medium">{label}</span>
      <span className="font-mono-tech text-amber-300 font-semibold">{display ?? value}</span>
    </div>
    <input
      type="range"
      className="ind-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
    {hint && <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">{hint}</p>}
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  hint?: string;
  onChange: (v: boolean) => void;
}> = ({ label, checked, hint, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-2 py-1.5 px-2 rounded bg-[#121620] hover:bg-[#171d2a] border border-[#202736] mb-1.5 text-left transition cursor-pointer"
  >
    <div className="min-w-0">
      <div className="text-[11px] text-slate-200 font-medium">{label}</div>
      {hint && <div className="text-[9.5px] text-slate-500 leading-tight mt-0.5">{hint}</div>}
    </div>
    <div
      className={`w-8 h-4.5 rounded-full p-0.5 shrink-0 transition-colors ${
        checked ? 'bg-amber-500' : 'bg-[#262f40]'
      }`}
    >
      <div
        className={`w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-3.5' : 'translate-x-0'
        }`}
      />
    </div>
  </button>
);

export const ControlSidebar: React.FC<ControlSidebarProps> = ({
  config,
  onPatch,
  onApplyPreset,
  onResetSim,
  onPreviewSound,
  recording,
  onToggleRecord,
  machineIds,
}) => {
  const [tab, setTab] = useState<TabId>('machine');
  const ballImgRef = useRef<HTMLInputElement>(null);
  const bgImgRef = useRef<HTMLInputElement>(null);

  const activeMachineMeta = MACHINES.find((m) => m.id === config.machine) || MACHINES[0];

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    key: 'ballImageUrl' | 'backdropImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onPatch({ [key]: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'machine', label: 'Makine', icon: <Cog className="w-3.5 h-3.5" /> },
    { id: 'balls', label: 'Toplar', icon: <CircleDot className="w-3.5 h-3.5" /> },
    { id: 'arena', label: 'Platform', icon: <Box className="w-3.5 h-3.5" /> },
    { id: 'fx', label: 'Efekt', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'video', label: 'Hazır', icon: <Film className="w-3.5 h-3.5" /> },
  ];

  return (
    <aside className="w-[320px] lg:w-[344px] shrink-0 bg-[#0c0f16] border-r border-[#1f2634] flex flex-col h-full overflow-hidden z-20">
      {/* Hazard thin top accent bar */}
      <div className="h-1 w-full hazard-bar opacity-75 shrink-0" />

      {/* 5-Tab Bar */}
      <nav className="grid grid-cols-5 bg-[#090b10] border-b border-[#1f2634] p-1 gap-0.5 shrink-0">
        {tabs.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded text-[10px] font-medium gap-0.5 transition cursor-pointer ${
                active
                  ? 'bg-[#1a2130] text-amber-400 border border-amber-500/35 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#121620] border border-transparent'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Scrollable Inner Panel */}
      <div className="flex-1 overflow-y-auto industrial-scroll px-3 pb-5">
        {/* === TAB 1: MACHINE === */}
        {tab === 'machine' && (
          <div>
            <SectionLabel
              title="Ezici Makineler"
              badge={`${machineIds ? machineIds.length : MACHINES.length} / ${machineIds ? machineIds.length : MACHINES.length} AKTİF`}
            />
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              {(machineIds ? MACHINES.filter((m) => machineIds.includes(m.id)) : MACHINES).map((m) => {
                const active = config.machine === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => onPatch({ machine: m.id })}
                    className={`p-1.5 rounded-md border flex items-center gap-2 text-left transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400/80 text-white shadow-[0_0_10px_rgba(245,158,11,0.14)]'
                        : 'bg-[#121620] border-[#202736] text-slate-300 hover:bg-[#181f2d] hover:border-[#303a4f]'
                    }`}
                  >
                    <MachineBlueprintIcon
                      id={m.id}
                      className={`w-7 h-7 shrink-0 ${active ? 'text-amber-300' : 'text-slate-400'}`}
                    />
                    <div className="min-w-0 leading-tight">
                      <div className="text-[11px] font-display font-semibold truncate">{m.name}</div>
                      <div className="text-[9px] text-slate-400 truncate">{m.trSubtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="p-2 rounded bg-[#10151f] border border-[#222a3a] text-[10.5px] text-slate-300 leading-relaxed mb-1">
              <div className="flex items-center justify-between mb-0.5">
                <span className="font-display font-bold text-amber-400">{activeMachineMeta.name}</span>
                <span className="font-mono-tech text-[9px] text-slate-400 bg-[#1a2130] px-1.5 py-0.5 rounded">
                  {activeMachineMeta.tonnage} · {activeMachineMeta.tier}
                </span>
              </div>
              {activeMachineMeta.description}
            </div>

            <SectionLabel title="Hidrolik & Kinematik" />
            <SliderRow
              label="Makine Hızı"
              value={config.ramSpeed}
              min={0.25}
              max={3.0}
              step={0.05}
              display={`${config.ramSpeed.toFixed(2)}x`}
              onChange={(ramSpeed) => onPatch({ ramSpeed })}
            />
            <SliderRow
              label="Her Ezmede Hızlanma"
              value={config.speedUpPerSmash}
              min={0}
              max={6}
              step={0.1}
              display={`+${config.speedUpPerSmash.toFixed(1)}%`}
              hint="Maksimum 4.0x hıza kadar kademeli hızlanır."
              onChange={(speedUpPerSmash) => onPatch({ speedUpPerSmash })}
            />
            <SliderRow
              label="Makine Boyutu (Ram Ölçeği)"
              value={config.ramScale}
              min={0.7}
              max={1.18}
              step={0.02}
              display={`${config.ramScale.toFixed(2)}x`}
              onChange={(ramScale) => onPatch({ ramScale })}
            />
            <SliderRow
              label="Sabit Açı (Döndürme)"
              value={config.machineRotationDeg}
              min={-180}
              max={180}
              step={5}
              display={`${config.machineRotationDeg}°`}
              onChange={(machineRotationDeg) => onPatch({ machineRotationDeg })}
            />
            <ToggleRow
              label="Sürekli Dönüş (Constant Rotation)"
              checked={config.constantRotation}
              hint="Tüm makine düzeneği sürekli döner."
              onChange={(constantRotation) => onPatch({ constantRotation })}
            />
            {config.constantRotation && (
              <SliderRow
                label="Dönüş Hızı"
                value={config.constantRotationSpeed}
                min={-75}
                max={75}
                step={3}
                display={`${config.constantRotationSpeed}°/sn`}
                onChange={(constantRotationSpeed) => onPatch({ constantRotationSpeed })}
              />
            )}
            <div className="grid grid-cols-2 gap-2">
              <SliderRow
                label="Konum X"
                value={config.offsetX}
                min={-60}
                max={60}
                step={2}
                display={`${config.offsetX}px`}
                onChange={(offsetX) => onPatch({ offsetX })}
              />
              <SliderRow
                label="Konum Y"
                value={config.offsetY}
                min={-60}
                max={60}
                step={2}
                display={`${config.offsetY}px`}
                onChange={(offsetY) => onPatch({ offsetY })}
              />
            </div>

            <SectionLabel title="Sanayi Malzeme Stili" badge="18 STİL" />
            <ToggleRow
              label="Tam Sanayi Detayları (Cıvata/Hortum/Dişli)"
              checked={config.industrialDetail}
              hint="Krom pistonlar, sarı uyarı şeritleri, stencil kodlar."
              onChange={(industrialDetail) => onPatch({ industrialDetail })}
            />

            <div className="grid grid-cols-3 gap-1 my-2">
              {RAM_STYLES.map((st) => {
                const active = config.ramStyle === st.id && config.ramColorMode === 'metal';
                return (
                  <button
                    key={st.id}
                    onClick={() => onPatch({ ramStyle: st.id, ramColorMode: 'metal' })}
                    className={`flex items-center gap-1.5 px-1.5 py-1.5 rounded border text-[10px] transition cursor-pointer ${
                      active
                        ? 'bg-[#1f2737] border-amber-400 text-white font-semibold'
                        : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border border-white/25"
                      style={{ background: `linear-gradient(135deg, ${st.swatch}, ${st.accent})` }}
                    />
                    <span className="truncate">{st.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-4 gap-1 bg-[#090b10] p-1 rounded border border-[#1f2634] mb-2">
              {(
                [
                  ['metal', 'Metal'],
                  ['solid', 'Düz'],
                  ['gradient', 'Gradyan'],
                  ['animated', 'RGB'],
                ] as [RamColorMode, string][]
              ).map(([mode, lbl]) => (
                <button
                  key={mode}
                  onClick={() => onPatch({ ramColorMode: mode })}
                  className={`py-1 rounded text-[10px] font-medium transition cursor-pointer ${
                    config.ramColorMode === mode
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {(config.ramColorMode === 'solid' || config.ramColorMode === 'gradient') && (
              <div className="flex items-center gap-2 mb-2">
                <label className="flex-1 flex items-center justify-between bg-[#121620] border border-[#232b3a] rounded px-2 py-1 text-[10px]">
                  <span className="text-slate-300">Ana Renk</span>
                  <input
                    type="color"
                    value={config.ramColor}
                    onChange={(e) => onPatch({ ramColor: e.target.value })}
                    className="w-6 h-5 rounded cursor-pointer bg-transparent border-0"
                  />
                </label>
                {config.ramColorMode === 'gradient' && (
                  <label className="flex-1 flex items-center justify-between bg-[#121620] border border-[#232b3a] rounded px-2 py-1 text-[10px]">
                    <span className="text-slate-300">İkinci</span>
                    <input
                      type="color"
                      value={config.ramAccentColor}
                      onChange={(e) => onPatch({ ramAccentColor: e.target.value })}
                      className="w-6 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                  </label>
                )}
              </div>
            )}
          </div>
        )}

        {/* === TAB 2: BALLS === */}
        {tab === 'balls' && (
          <div>
            <SectionLabel title="Sıkışma & Çoğalma Kuralları" badge="DOĞRU FİZİK" />
            <div className="p-2 rounded bg-emerald-500/8 border border-emerald-500/30 text-[10px] text-emerald-200/90 leading-snug mb-2.5 flex gap-2">
              <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Toplar <strong>asla</strong> boşlukta veya tek temasta patlamaz. Yalnızca iki <strong>farklı</strong> zıt yüzey (veya sıkışan top zinciri) arasında gerçekten ezilip yassılaştığında çoğalır.
              </span>
            </div>

            <div className="mb-2.5">
              <div className="text-[11px] text-slate-300 font-medium mb-1">Sıkışma Doğruluk Modu</div>
              <div className="grid grid-cols-3 gap-1 bg-[#090b10] p-1 rounded border border-[#1f2634]">
                {(
                  [
                    ['strict', 'Sert (Derin)'],
                    ['balanced', 'Dengeli'],
                    ['firm', 'Hızlı Ez'],
                  ] as [SqueezeStrictness, string][]
                ).map(([s, lbl]) => (
                  <button
                    key={s}
                    onClick={() => onPatch({ squeezeStrictness: s })}
                    className={`py-1 rounded text-[10px] font-medium transition cursor-pointer ${
                      config.squeezeStrictness === s
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-2.5">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-slate-300 font-medium">Ezme Başına Çoğalma</span>
                <span className="font-mono-tech text-amber-300 font-bold">1 → {config.splitCount} Top</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    onClick={() => onPatch({ splitCount: n })}
                    className={`py-1.5 rounded font-mono-tech text-xs font-bold border transition cursor-pointer ${
                      config.splitCount === n
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-[#121620] text-slate-300 border-[#222938] hover:border-amber-500/50'
                    }`}
                  >
                    ×{n}
                  </button>
                ))}
              </div>
            </div>

            <SliderRow
              label="Başlangıç Top Sayısı"
              value={config.initialBallCount}
              min={1}
              max={30}
              step={1}
              display={`${config.initialBallCount}`}
              onChange={(initialBallCount) => {
                onPatch({ initialBallCount });
              }}
            />
            <button
              onClick={onResetSim}
              className="w-full mb-3 py-1 rounded bg-[#182030] hover:bg-[#222c42] border border-[#2c3850] text-[10.5px] font-medium text-slate-200 transition cursor-pointer"
            >
              Başlangıç Sayısıyla Yeniden Başlat
            </button>

            <SliderRow
              label="Top Yarıçapı (Boyut)"
              value={config.ballRadius}
              min={8}
              max={28}
              step={1}
              display={`${config.ballRadius} px`}
              onChange={(ballRadius) => onPatch({ ballRadius })}
            />
            <SliderRow
              label="Top Hızı"
              value={config.ballSpeed}
              min={140}
              max={760}
              step={10}
              display={`${config.ballSpeed}`}
              onChange={(ballSpeed) => onPatch({ ballSpeed })}
            />
            <div className="mb-2.5">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-slate-300 font-medium">Yerçekimi</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onPatch({ gravity: 0 })}
                    className={`text-[9px] px-1.5 py-0.5 rounded font-mono-tech border cursor-pointer ${
                      config.gravity === 0
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                        : 'bg-[#141924] border-[#262f40] text-slate-400'
                    }`}
                  >
                    0-G
                  </button>
                  <button
                    onClick={() => onPatch({ gravity: 480 })}
                    className={`text-[9px] px-1.5 py-0.5 rounded font-mono-tech border cursor-pointer ${
                      config.gravity === 480
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-[#141924] border-[#262f40] text-slate-400'
                    }`}
                  >
                    Ağır
                  </button>
                  <span className="font-mono-tech text-amber-300 font-semibold w-8 text-right">
                    {config.gravity}
                  </span>
                </div>
              </div>
              <input
                type="range"
                className="ind-slider"
                min={0}
                max={920}
                step={20}
                value={config.gravity}
                onChange={(e) => onPatch({ gravity: parseFloat(e.target.value) })}
              />
            </div>
            <SliderRow
              label="Sekme / Esneklik"
              value={config.restitution}
              min={0.55}
              max={1.0}
              step={0.02}
              display={`${Math.round(config.restitution * 100)}%`}
              onChange={(restitution) => onPatch({ restitution })}
            />

            <SectionLabel title="Top Görünümü" badge="12 STİL" />
            <div className="grid grid-cols-3 gap-1 mb-2.5">
              {BALL_STYLES.map((st) => (
                <button
                  key={st.id}
                  onClick={() => onPatch({ ballStyle: st.id })}
                  className={`py-1.5 px-1.5 rounded border text-[10px] transition cursor-pointer truncate ${
                    config.ballStyle === st.id
                      ? 'bg-[#1f2737] border-amber-400 text-white font-semibold'
                      : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                  }`}
                >
                  {st.name}
                </button>
              ))}
            </div>

            <SectionLabel title="Renk Teması" />
            <div className="grid grid-cols-2 gap-1 mb-2">
              {BALL_COLOR_THEMES.map((th) => (
                <button
                  key={th.id}
                  onClick={() => onPatch({ ballColorTheme: th.id })}
                  className={`p-1.5 rounded border flex flex-col gap-1 text-left transition cursor-pointer ${
                    config.ballColorTheme === th.id
                      ? 'bg-[#1f2737] border-amber-400 text-white'
                      : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                  }`}
                >
                  <span className="text-[10px] font-medium">{th.name}</span>
                  <div className="flex h-2 w-full rounded-sm overflow-hidden">
                    {th.colors.map((c, idx) => (
                      <span key={idx} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                </button>
              ))}
            </div>
            {config.ballColorTheme === 'custom' && (
              <label className="flex items-center justify-between bg-[#121620] border border-[#232b3a] rounded px-2.5 py-1.5 text-[11px] mb-2">
                <span className="text-slate-300">Özel Top Rengi</span>
                <input
                  type="color"
                  value={config.customBallColor}
                  onChange={(e) => onPatch({ customBallColor: e.target.value })}
                  className="w-7 h-5 cursor-pointer bg-transparent"
                />
              </label>
            )}

            <SectionLabel title="Özel Fotoğraf / Logo" />
            <input
              ref={ballImgRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, 'ballImageUrl')}
            />
            <div className="flex gap-1.5 mb-2">
              <button
                onClick={() => ballImgRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded bg-[#161c28] hover:bg-[#1e2636] border border-dashed border-[#3b4760] text-[11px] text-slate-200 transition cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5 text-amber-400" />
                <span>{config.ballImageUrl ? 'Fotoğrafı Değiştir' : 'Topa Foto / Logo Koy'}</span>
              </button>
              {config.ballImageUrl && (
                <button
                  onClick={() => onPatch({ ballImageUrl: null })}
                  className="p-2 rounded bg-red-500/15 border border-red-500/40 text-red-400 hover:bg-red-500/25 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <ToggleRow
              label="Sıkışma Stres Parlaması"
              checked={config.showStressGlow}
              hint="Ezilmeden hemen önce top beyaz-sarı parlar."
              onChange={(showStressGlow) => onPatch({ showStressGlow })}
            />
            <ToggleRow
              label="Hareket İzleri (Motion Trail)"
              checked={config.ballTrails}
              onChange={(ballTrails) => onPatch({ ballTrails })}
            />
          </div>
        )}

        {/* === TAB 3: ARENA & BURST === */}
        {tab === 'arena' && (
          <div>
            <SectionLabel title="Platform Patlama Kuralı" badge="FİNAL" />
            <div className="grid grid-cols-2 gap-1 mb-2.5">
              {(
                [
                  ['auto-pressure', 'Sığmayınca Patla'],
                  ['ball-count', 'Top Sayısında'],
                  ['timer', 'Süre Dolunca'],
                  ['endless', 'Sonsuz (Patlama Yok)'],
                ] as [BurstMode, string][]
              ).map(([bm, lbl]) => (
                <button
                  key={bm}
                  onClick={() => onPatch({ burstMode: bm })}
                  className={`py-1.5 px-2 rounded border text-[10.5px] font-medium transition cursor-pointer ${
                    config.burstMode === bm
                      ? 'bg-red-500/20 border-red-400 text-red-200 font-semibold'
                      : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {config.burstMode === 'auto-pressure' && (
              <SliderRow
                label="Otomatik Patlama Doluluk Eşiği"
                value={config.autoBurstFillPercent}
                min={68}
                max={99}
                step={1}
                display={`%${config.autoBurstFillPercent}`}
                hint="Toplar platforma sığmayıp duvar basıncı zirveye çıkınca çatlar ve patlar."
                onChange={(autoBurstFillPercent) => onPatch({ autoBurstFillPercent })}
              />
            )}
            {config.burstMode === 'ball-count' && (
              <SliderRow
                label="Patlama Top Sayısı"
                value={config.burstBallCount}
                min={50}
                max={1000}
                step={10}
                display={`${config.burstBallCount} top`}
                onChange={(burstBallCount) => onPatch({ burstBallCount })}
              />
            )}
            {config.burstMode === 'timer' && (
              <SliderRow
                label="Patlama Süresi"
                value={config.burstTimerSeconds}
                min={10}
                max={90}
                step={2}
                display={`${config.burstTimerSeconds} sn`}
                onChange={(burstTimerSeconds) => onPatch({ burstTimerSeconds })}
              />
            )}

            <SliderRow
              label="Patlama Şiddeti"
              value={config.burstForce}
              min={0.6}
              max={2.0}
              step={0.05}
              display={`${config.burstForce.toFixed(2)}x`}
              onChange={(burstForce) => onPatch({ burstForce })}
            />
            <ToggleRow
              label="Patlamada Ağır Çekim (Slow-Mo)"
              checked={config.slowMoBurst}
              hint="Platform kırıldığı an sinematik yavaşlatma."
              onChange={(slowMoBurst) => onPatch({ slowMoBurst })}
            />
            <ToggleRow
              label="Patlamadan Sonra Otomatik Yeniden Başlat"
              checked={config.autoRestartAfterBurst}
              onChange={(autoRestartAfterBurst) => onPatch({ autoRestartAfterBurst })}
            />

            <SectionLabel title="Platform Şekli" badge="19 ŞEKİL" />
            <div className="grid grid-cols-3 gap-1 mb-2.5">
              {ARENA_SHAPES.map((sh) => {
                const active = config.arenaShape === sh.id;
                return (
                  <button
                    key={sh.id}
                    onClick={() => onPatch({ arenaShape: sh.id })}
                    className={`py-1.5 px-1 rounded border flex flex-col items-center gap-0.5 text-[9.5px] transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-amber-300 font-semibold'
                        : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                    }`}
                  >
                    <ArenaShapeIcon id={sh.id} className="w-5 h-5" />
                    <span className="truncate w-full text-center">{sh.name}</span>
                  </button>
                );
              })}
            </div>

            <SliderRow
              label="Platform Boyutu"
              value={config.arenaScale}
              min={0.76}
              max={1.12}
              step={0.02}
              display={`${config.arenaScale.toFixed(2)}x`}
              onChange={(arenaScale) => onPatch({ arenaScale })}
            />
            <SliderRow
              label="Çelik Duvar Kalınlığı"
              value={config.arenaWallThickness}
              min={10}
              max={28}
              step={1}
              display={`${config.arenaWallThickness} px`}
              onChange={(arenaWallThickness) => onPatch({ arenaWallThickness })}
            />

            <SectionLabel title="Duvar & Arka Plan" />
            <div className="grid grid-cols-2 gap-1 mb-2.5">
              {ARENA_WALL_STYLES.map((ws) => (
                <button
                  key={ws.id}
                  onClick={() => onPatch({ arenaWallStyle: ws.id })}
                  className={`py-1.5 px-2 rounded border text-[10px] transition cursor-pointer ${
                    config.arenaWallStyle === ws.id
                      ? 'bg-[#1f2737] border-amber-400 text-white font-semibold'
                      : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                  }`}
                >
                  {ws.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1 mb-2">
              {BACKDROP_STYLES.map((bg) => (
                <button
                  key={bg.id}
                  onClick={() => onPatch({ backdropStyle: bg.id, backdropImageUrl: null })}
                  className={`py-1.5 px-2 rounded border text-[10px] transition cursor-pointer ${
                    config.backdropStyle === bg.id && !config.backdropImageUrl
                      ? 'bg-[#1f2737] border-amber-400 text-white font-semibold'
                      : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                  }`}
                >
                  {bg.name}
                </button>
              ))}
            </div>

            <input
              ref={bgImgRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, 'backdropImageUrl')}
            />
            <div className="flex gap-1.5">
              <button
                onClick={() => bgImgRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded bg-[#161c28] hover:bg-[#1e2636] border border-dashed border-[#3b4760] text-[10.5px] text-slate-200 transition cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5 text-amber-400" />
                <span>{config.backdropImageUrl ? 'Arka Planı Değiştir' : 'Özel Arka Plan Yükle'}</span>
              </button>
              {config.backdropImageUrl && (
                <button
                  onClick={() => onPatch({ backdropImageUrl: null })}
                  className="p-2 rounded bg-red-500/15 border border-red-500/40 text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* === TAB 4: EFFECTS & SOUND === */}
        {tab === 'fx' && (
          <div>
            <SectionLabel title="Ezilme Efekti" badge="13 EFEKT" />
            <div className="grid grid-cols-2 gap-1 mb-3">
              {CRUSH_EFFECTS.map((ef) => (
                <button
                  key={ef.id}
                  onClick={() => onPatch({ crushEffect: ef.id })}
                  className={`py-1.5 px-2 rounded border text-[10.5px] text-left transition cursor-pointer truncate ${
                    config.crushEffect === ef.id
                      ? 'bg-amber-500/15 border-amber-400 text-amber-200 font-semibold'
                      : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                  }`}
                >
                  {ef.name}
                </button>
              ))}
            </div>

            <SliderRow
              label="Ekran Sarsıntısı (Darbe)"
              value={config.screenShake}
              min={0}
              max={2.0}
              step={0.1}
              display={`${config.screenShake.toFixed(1)}x`}
              onChange={(screenShake) => onPatch({ screenShake })}
            />
            <ToggleRow
              label="Hidrolik Buhar / Hava Tahliyesi"
              checked={config.hydraulicSteam}
              hint="Her pres darbesinde valflerden basınçlı buhar püskürür."
              onChange={(hydraulicSteam) => onPatch({ hydraulicSteam })}
            />

            <SectionLabel title="Patlama Sesi (ASMR)" badge="14 SES" />
            <div className="grid grid-cols-2 gap-1 mb-3">
              {POP_SOUNDS.map((snd) => (
                <button
                  key={snd.id}
                  onClick={() => {
                    onPatch({ popSound: snd.id, muted: false });
                    setTimeout(onPreviewSound, 20);
                  }}
                  className={`py-1.5 px-2 rounded border text-[10.5px] flex items-center justify-between transition cursor-pointer ${
                    config.popSound === snd.id
                      ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200 font-semibold'
                      : 'bg-[#121620] border-[#202736] text-slate-300 hover:border-[#344056]'
                  }`}
                >
                  <span className="truncate">{snd.name}</span>
                  <Volume2 className="w-3 h-3 shrink-0 opacity-60" />
                </button>
              ))}
            </div>

            <SliderRow
              label="Ana Ses Seviyesi"
              value={config.masterVolume}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(config.masterVolume * 100)}%`}
              onChange={(masterVolume) => onPatch({ masterVolume, muted: masterVolume === 0 })}
            />
            <ToggleRow
              label="Sanayi Makine Sesleri"
              checked={config.machineSounds}
              hint="Hidrolik darbe, hava tahliyesi, metal gıcırtısı ve patlama."
              onChange={(machineSounds) => onPatch({ machineSounds })}
            />
          </div>
        )}

        {/* === TAB 5: PRESETS & VIDEO === */}
        {tab === 'video' && (
          <div>
            <SectionLabel title="Hazır Viral Şablonlar" badge="TEK TIK" />
            <div className="space-y-1.5 mb-3">
              {VIRAL_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  onClick={() => onApplyPreset(pr.patch)}
                  className="w-full p-2.5 rounded-md bg-[#121620] hover:bg-[#192131] border border-[#232b3b] hover:border-amber-400/70 text-left transition cursor-pointer group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-display font-bold text-slate-100 group-hover:text-amber-300">
                      {pr.name}
                    </span>
                    <span className="text-[9px] font-mono-tech text-amber-400 opacity-80">YÜKLE →</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">{pr.subtitle}</p>
                </button>
              ))}
            </div>

            <SectionLabel title="Video Başlık & Sayaç" />
            <ToggleRow
              label="Canlı Top & Doluluk Sayacı"
              checked={config.showCanvasCounter}
              onChange={(showCanvasCounter) => onPatch({ showCanvasCounter })}
            />
            <ToggleRow
              label="Üst Video Başlığı Göster"
              checked={config.showTitle}
              onChange={(showTitle) => onPatch({ showTitle })}
            />
            {config.showTitle && (
              <input
                type="text"
                value={config.titleText}
                onChange={(e) => onPatch({ titleText: e.target.value })}
                placeholder="Örn: Sığmayınca Platform Patlar!"
                className="w-full px-2.5 py-1.5 rounded bg-[#090b10] border border-[#2a3346] text-xs text-white focus:border-amber-400 outline-none mb-2.5"
              />
            )}

            <ToggleRow
              label="Bölünmüş Ekran (Split-Screen)"
              checked={config.splitScreenPreview}
              hint="TikTok / Reels alt ekran arka plan videoları için."
              onChange={(splitScreenPreview) =>
                onPatch({
                  splitScreenPreview,
                  ...(splitScreenPreview ? { aspectMode: '9:16', burstMode: 'endless' } : {}),
                })
              }
            />

            <SectionLabel title="Video Dışa Aktar" badge="SESLİ WEBM" />
            <div className="grid grid-cols-3 gap-1 mb-2">
              {(['studio', '9:16', '1:1'] as const).map((am) => (
                <button
                  key={am}
                  onClick={() => onPatch({ aspectMode: am })}
                  className={`py-1.5 rounded border text-[10.5px] font-mono-tech font-semibold cursor-pointer ${
                    config.aspectMode === am
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-[#121620] text-slate-300 border-[#222938]'
                  }`}
                >
                  {am === 'studio' ? 'Geniş' : am === '9:16' ? '9:16 Dikey' : '1:1 Kare'}
                </button>
              ))}
            </div>
            <button
              onClick={onToggleRecord}
              className={`w-full py-2.5 rounded-md font-display font-bold text-xs tracking-wide transition cursor-pointer ${
                recording
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 shadow-lg'
              }`}
            >
              {recording ? '■ Kaydı Durdur ve İndir (.webm)' : '● Canlı Video Kaydını Başlat'}
            </button>
            <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
              Kısayollar: <kbd className="text-slate-300">Space</kbd> Duraklat ·{' '}
              <kbd className="text-slate-300">R</kbd> Sıfırla ·{' '}
              <kbd className="text-slate-300">B</kbd> Patlat ·{' '}
              <kbd className="text-slate-300">D</kbd> Fizik Vektörleri ·{' '}
              <kbd className="text-slate-300">M</kbd> Ses. Sahneye sürükleyip bırakarak elle top fırlatabilirsiniz.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
