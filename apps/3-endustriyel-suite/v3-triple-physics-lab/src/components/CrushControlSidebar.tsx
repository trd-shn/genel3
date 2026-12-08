import React, { useState } from 'react';
import {
  Cog,
  Flame,
  Image as ImageIcon,
  Palette,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Tv,
  Upload,
} from 'lucide-react';
import {
  ARENA_SHAPES,
  BallStyleId,
  CrushEffectId,
  CrushSimConfig,
  MachineFinishId,
  MachineId,
  NEXUS_MACHINES,
  PALETTES,
  PaletteId,
  PopSoundId,
  SPLITWORKS_MACHINES,
} from '../types/simulation';

interface CrushControlSidebarProps {
  config: CrushSimConfig;
  onChange: (patch: Partial<CrushSimConfig>, restart?: boolean) => void;
  onSelectMachine: (machineId: MachineId) => void;
}

type SidebarTab = 'machines' | 'physics' | 'style' | 'viral';

export const CrushControlSidebar: React.FC<CrushControlSidebarProps> = ({
  config,
  onChange,
  onSelectMachine,
}) => {
  const [tab, setTab] = useState<SidebarTab>('machines');

  const machineList =
    config.module === 'nexusboxlab' ? NEXUS_MACHINES : SPLITWORKS_MACHINES;

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'ball' | 'backdrop'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (target === 'ball') {
      onChange({ customBallImageUrl: url, ballStyle: 'custom-image' });
    } else {
      onChange({ customBackdropUrl: url });
    }
  };

  return (
    <aside className="industrial-panel rounded-xl flex flex-col h-full overflow-hidden">
      {/* Compact Category Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-800/90 bg-[#0b0e14] p-1 gap-1">
        {(
          [
            { id: 'machines', label: 'Makine', icon: <Cog className="w-3.5 h-3.5" /> },
            { id: 'physics', label: 'Fizik', icon: <Sliders className="w-3.5 h-3.5" /> },
            { id: 'style', label: 'Stil', icon: <Palette className="w-3.5 h-3.5" /> },
            { id: 'viral', label: 'Viral', icon: <Tv className="w-3.5 h-3.5" /> },
          ] as { id: SidebarTab; label: string; icon: React.ReactNode }[]
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 py-1.5 px-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
              tab === t.id
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Scrollable Content */}
      <div className="p-3 overflow-y-auto space-y-4 flex-1">
        {tab === 'machines' && (
          <>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono-tech uppercase tracking-wider text-amber-400">
                  {config.module === 'nexusboxlab'
                    ? 'NEXUSBOXLAB — 14 EZİCİ MAKİNE'
                    : 'SPLITWORKS — 8 SANAYİ MAKİNESİ'}
                </span>
                <span className="text-[10px] font-mono-tech text-slate-500">
                  {machineList.length} AKTİF
                </span>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {machineList.map((m) => {
                  const selected = config.machineId === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onSelectMachine(m.id)}
                      className={`text-left p-2.5 rounded-lg border transition cursor-pointer ${
                        selected
                          ? 'bg-gradient-to-r from-amber-500/20 to-orange-600/10 border-amber-400/60 shadow-sm shadow-amber-500/10'
                          : 'bg-[#0b0e15] border-slate-800/90 hover:border-slate-700 hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-display font-semibold ${
                            selected ? 'text-amber-200' : 'text-slate-200'
                          }`}
                        >
                          {m.trName}
                        </span>
                        <span
                          className={`text-[9px] font-mono-tech px-1.5 py-0.5 rounded ${
                            selected
                              ? 'bg-amber-400/20 text-amber-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {m.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                        {m.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Arena Platform Shape Picker */}
            <div className="pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-300">
                  ARENA / PLATFORM ŞEKLİ
                </span>
                <span className="text-[10px] font-mono-tech text-slate-500">10 ŞEKİL</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ARENA_SHAPES.map((s) => {
                  const active = config.arenaShape === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => onChange({ arenaShape: s.id })}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs border transition cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 font-semibold'
                          : 'bg-[#0b0e15] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-sm leading-none">{s.icon}</span>
                      <span className="truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {tab === 'physics' && (
          <div className="space-y-4">
            {/* Strict Compression Law Notice */}
            <div className="p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-500/30">
              <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>GERÇEK SIKIŞMA KURALI AKTİF</span>
              </div>
              <p className="text-[11px] text-slate-300/90 mt-1 leading-relaxed">
                Toplar yalnızca <strong className="text-emerald-300">iki karşıt yüzey (&gt;121°)</strong> arasında hareketli çelik makine tarafından fiziksel olarak ezildiğinde çoğalır. Havada veya duvara sekince asla patlamaz!
              </p>
            </div>

            {/* Sliders */}
            <SliderControl
              label="Başlangıç Top Sayısı"
              valueDisplay={`${config.initialBalls} top`}
              min={1}
              max={12}
              step={1}
              value={config.initialBalls}
              onChange={(v) => onChange({ initialBalls: v }, true)}
            />

            <SliderControl
              label="Top Çapı (Yarıçap)"
              valueDisplay={`${config.ballRadius} px`}
              min={5}
              max={14}
              step={0.5}
              value={config.ballRadius}
              onChange={(v) => onChange({ ballRadius: v })}
            />

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-300">Sıkışmada Çoğalma Çarpanı</span>
                <span className="font-mono-tech text-amber-300 font-semibold">
                  1 → {config.splitFactor} Top
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[2, 3].map((f) => (
                  <button
                    key={f}
                    onClick={() => onChange({ splitFactor: f })}
                    className={`py-1.5 rounded-md text-xs font-mono-tech border transition cursor-pointer ${
                      config.splitFactor === f
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                        : 'bg-[#0b0e15] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f}× BÖLÜNME
                  </button>
                ))}
              </div>
            </div>

            <SliderControl
              label="Makine Hızı"
              valueDisplay={`${config.machineSpeed.toFixed(2)}×`}
              min={0.4}
              max={2.2}
              step={0.05}
              value={config.machineSpeed}
              onChange={(v) => onChange({ machineSpeed: v })}
            />

            <SliderControl
              label="Yerçekimi (Gravity)"
              valueDisplay={`${Math.round(config.gravity)}`}
              min={180}
              max={1150}
              step={20}
              value={config.gravity}
              onChange={(v) => onChange({ gravity: v })}
            />

            <SliderControl
              label="Zıplama Esnekliği"
              valueDisplay={`${Math.round(config.bounciness * 100)}%`}
              min={0.35}
              max={0.92}
              step={0.02}
              value={config.bounciness}
              onChange={(v) => onChange({ bounciness: v })}
            />

            <SliderControl
              label="Sıkışma Eşiği (Sertlik)"
              valueDisplay={`${Math.round(config.squeezeThreshold * 100)}% ezilme`}
              min={0.22}
              max={0.55}
              step={0.02}
              value={config.squeezeThreshold}
              onChange={(v) => onChange({ squeezeThreshold: v })}
            />

            <div className="pt-2 border-t border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-300">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Dolunca Platformu Patlat</span>
                </div>
                <button
                  onClick={() => onChange({ autoBurstOnFull: !config.autoBurstOnFull })}
                  className={`w-10 h-5 rounded-full transition relative cursor-pointer ${
                    config.autoBurstOnFull ? 'bg-orange-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                      config.autoBurstOnFull ? 'left-5.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <SliderControl
                label="Platform Patlama Kapasitesi"
                valueDisplay={`${Math.round(config.burstCapacityFactor * 100)}%`}
                min={0.55}
                max={0.95}
                step={0.02}
                value={config.burstCapacityFactor}
                onChange={(v) => onChange({ burstCapacityFactor: v })}
              />

              <SliderControl
                label="Maksimum Top Sınırı"
                valueDisplay={`${config.maxBallsCap.toLocaleString('tr-TR')} top`}
                min={500}
                max={2200}
                step={100}
                value={config.maxBallsCap}
                onChange={(v) => onChange({ maxBallsCap: v })}
              />
            </div>
          </div>
        )}

        {tab === 'style' && (
          <div className="space-y-4">
            {/* Industrial Metal Finish */}
            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-300 block mb-2">
                SANAYİ MAKİNE METALİ
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'industrial-steel', label: 'Fırçalı Çelik' },
                    { id: 'hazard-forge', label: 'Şantiye Sarı' },
                    { id: 'dark-carbon', label: 'Koyu Karbon' },
                    { id: 'titanium', label: 'Titanyum' },
                    { id: 'brass-foundry', label: 'Döküm Pirinç' },
                    { id: 'neon-forge', label: 'Siber Çelik' },
                  ] as { id: MachineFinishId; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => onChange({ machineFinish: f.id })}
                    className={`px-2.5 py-1.5 rounded-md text-xs border transition cursor-pointer ${
                      config.machineFinish === f.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#0b0e15] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Ball Style */}
            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-300 block mb-2">
                TOP MALZEMESİ
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'glossy', label: 'Parlak' },
                    { id: 'chrome', label: 'Krom' },
                    { id: 'glass', label: 'Cam' },
                    { id: 'neon', label: 'Neon' },
                    { id: 'marble', label: 'Mermer' },
                    { id: 'custom-image', label: 'Görsel' },
                  ] as { id: BallStyleId; label: string }[]
                ).map((b) => (
                  <button
                    key={b.id}
                    onClick={() => onChange({ ballStyle: b.id })}
                    className={`px-2 py-1.5 rounded-md text-xs border transition cursor-pointer ${
                      config.ballStyle === b.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#0b0e15] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Palette */}
            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-300 block mb-2">
                RENK PALETİ
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(PALETTES) as PaletteId[]).map((pid) => {
                  const p = PALETTES[pid];
                  return (
                    <button
                      key={pid}
                      onClick={() => onChange({ palette: pid })}
                      className={`p-2 rounded-md border text-left transition cursor-pointer ${
                        config.palette === pid
                          ? 'bg-slate-800 border-amber-400/70'
                          : 'bg-[#0b0e15] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-[11px] text-slate-200 font-medium mb-1">
                        {p.name}
                      </div>
                      <div className="flex gap-1">
                        {p.colors.map((c, idx) => (
                          <span
                            key={idx}
                            className="w-3.5 h-3.5 rounded-full border border-black/30"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Crush Particle Effect */}
            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-300 flex items-center gap-1 mb-2">
                <Sparkles className="w-3 h-3 text-amber-400" /> EZİLME EFEKTİ
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'sparks', label: 'Kıvılcım' },
                    { id: 'shockwave', label: 'Şok Dalga' },
                    { id: 'confetti', label: 'Konfeti' },
                    { id: 'embers', label: 'Köz' },
                    { id: 'plasma', label: 'Plazma' },
                  ] as { id: CrushEffectId; label: string }[]
                ).map((ef) => (
                  <button
                    key={ef.id}
                    onClick={() => onChange({ crushEffect: ef.id })}
                    className={`px-2 py-1.5 rounded-md text-xs border transition cursor-pointer ${
                      config.crushEffect === ef.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#0b0e15] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Pop Sound Style */}
            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-300 block mb-2">
                PATLAMA / POP SESİ
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'hydraulic-pop', label: 'Hidrolik Pop' },
                    { id: 'cork', label: 'Mantar Pop' },
                    { id: 'metallic', label: 'Metalik' },
                    { id: 'glass', label: 'Cam' },
                    { id: 'bubble', label: 'Baloncuk' },
                  ] as { id: PopSoundId; label: string }[]
                ).map((ps) => (
                  <button
                    key={ps.id}
                    onClick={() => onChange({ popSound: ps.id })}
                    className={`px-2 py-1.5 rounded-md text-xs border transition cursor-pointer ${
                      config.popSound === ps.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#0b0e15] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ps.label}
                  </button>
                ))}
              </div>
            </div>

            {/* NexusBoxLab Custom Personalization: Face/Logo on Balls or Backdrop */}
            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" /> KİŞİSELLEŞTİRME (LOGO / FOTOĞRAF)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Top Görseli</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e, 'ball')}
                  />
                </label>
                <label className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Arka Plan</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e, 'backdrop')}
                  />
                </label>
              </div>
              {(config.customBallImageUrl || config.customBackdropUrl) && (
                <button
                  onClick={() =>
                    onChange({
                      customBallImageUrl: null,
                      customBackdropUrl: null,
                      ballStyle: 'glossy',
                    })
                  }
                  className="w-full py-1 text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  Özel görselleri temizle
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'viral' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                Viral Üst Başlık & Sayaç HUD
              </span>
              <button
                onClick={() => onChange({ showViralHeader: !config.showViralHeader })}
                className={`w-10 h-5 rounded-full transition relative cursor-pointer ${
                  config.showViralHeader ? 'bg-amber-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                    config.showViralHeader ? 'left-5.5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>

            <div>
              <label className="text-[11px] font-mono-tech text-slate-400 block mb-1">
                VİRAL SORU BAŞLIĞI (SPLITWORKS TARZI)
              </label>
              <input
                type="text"
                value={config.viralQuestion}
                onChange={(e) => onChange({ viralQuestion: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-md bg-[#080a0f] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                placeholder="1 Top 1.500'e ulaşabilir mi?"
              />
            </div>

            <SliderControl
              label="Ekrandaki Hedef Top Sayısı"
              valueDisplay={`${config.targetGoalCount.toLocaleString('tr-TR')}`}
              min={300}
              max={2500}
              step={50}
              value={config.targetGoalCount}
              onChange={(v) => onChange({ targetGoalCount: v })}
            />

            <div>
              <label className="text-[11px] font-mono-tech text-slate-400 block mb-1">
                KANAL FİLİGRANI (WATERMARK)
              </label>
              <input
                type="text"
                value={config.channelWatermark}
                onChange={(e) => onChange({ channelWatermark: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-md bg-[#080a0f] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                placeholder="@KanalAdin"
              />
            </div>

            {/* Deterministic Run Seed (Splitworks feature!) */}
            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <label className="text-[11px] font-mono-tech text-amber-300 block">
                DETERMİNİSTİK FİZİK SEED (SPLITWORKS)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={config.seed}
                  onChange={(e) =>
                    onChange({ seed: Math.max(1, parseInt(e.target.value || '101', 10)) }, true)
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-md bg-[#080a0f] border border-slate-700 font-mono-tech text-xs text-amber-300 focus:outline-none focus:border-amber-400"
                />
                <button
                  onClick={() =>
                    onChange({ seed: Math.floor(100 + Math.random() * 89999) }, true)
                  }
                  className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Yeni</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[101, 83429, 2026, 7771].map((sd) => (
                  <button
                    key={sd}
                    onClick={() => onChange({ seed: sd }, true)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono-tech border cursor-pointer ${
                      config.seed === sd
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0b0e15] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    seed {sd}
                  </button>
                ))}
              </div>
            </div>

            <SliderControl
              label="Ses Seviyesi"
              valueDisplay={`${Math.round(config.soundVolume * 100)}%`}
              min={0}
              max={1}
              step={0.05}
              value={config.soundVolume}
              onChange={(v) => onChange({ soundVolume: v })}
            />
          </div>
        )}
      </div>
    </aside>
  );
};

interface SliderControlProps {
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  valueDisplay,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1.5">
      <span className="text-slate-300">{label}</span>
      <span className="font-mono-tech text-amber-300 font-semibold">{valueDisplay}</span>
    </div>
    <input
      type="range"
      className="w-full industrial-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);
