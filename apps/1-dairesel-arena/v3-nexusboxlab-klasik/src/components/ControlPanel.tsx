import React, { useState } from 'react';
import {
  Cog,
  Disc,
  Flame,
  Volume2,
  Upload,
  X,
  Gauge,
  Sliders,
  Sparkles,
  ShieldAlert,
  Image as ImageIcon,
} from 'lucide-react';
import {
  ArenaShapeId,
  BackdropStyleId,
  BallStyleId,
  BallThemeId,
  BurstMode,
  CrushEffectId,
  MachineId,
  PopSoundId,
  RamStyleId,
  SimulationConfig,
} from '../types/simulation';
import { MACHINES } from '../engine/machines';
import { ARENA_SHAPES, getArenaMiniPath } from '../engine/arenas';
import { RAM_STYLES } from '../engine/renderer';
import { POP_SOUNDS } from '../engine/audio';
import { MachineIcon } from './MachineIcons';

interface ControlPanelProps {
  config: SimulationConfig;
  onChange: (patch: Partial<SimulationConfig>, resetSim?: boolean) => void;
  onSelectMachine: (machineId: MachineId) => void;
  onTestPopSound: (soundId: PopSoundId) => void;
}

type PanelTab = 'machines' | 'balls' | 'arena' | 'audio';

const BALL_STYLES: { id: BallStyleId; name: string }[] = [
  { id: 'glossy', name: 'Parlak 3D' },
  { id: 'chrome-bearing', name: 'Çelik Bilye' },
  { id: 'glass', name: 'Cam Küre' },
  { id: 'marble', name: 'Mermer' },
  { id: 'neon', name: 'Neon Çekirdek' },
  { id: 'matte', name: 'Mat Seramik' },
  { id: 'pixel', name: 'Piksel' },
];

const BALL_THEMES: { id: BallThemeId; name: string; colors: string[] }[] = [
  { id: 'spectrum', name: 'Spektrum', colors: ['#ff3b6b', '#ffd426', '#2ee58d', '#19c6ff'] },
  { id: 'magma', name: 'Magma', colors: ['#ff2a2a', '#ff5e1a', '#ff9900', '#ffd000'] },
  { id: 'cyber', name: 'Siber Neon', colors: ['#00f5ff', '#7b2fff', '#ff00d4', '#4d79ff'] },
  { id: 'acid', name: 'Asit Yeşil', colors: ['#a3ff12', '#39ff14', '#00ff9d', '#d9ff00'] },
  { id: 'sapphire', name: 'Safir', colors: ['#38bdf8', '#3b82f6', '#6366f1', '#22d3ee'] },
  { id: 'gold-steel', name: 'Altın & Çelik', colors: ['#f59e0b', '#fcd34d', '#cbd5e1', '#94a3b8'] },
  { id: 'hazard', name: 'Sanayi İkaz', colors: ['#facc15', '#f59e0b', '#fb923c', '#ef4444'] },
  { id: 'candy', name: 'Şeker', colors: ['#ff70a6', '#ffd670', '#70d6ff', '#c77dff'] },
  { id: 'pastel', name: 'Pastel', colors: ['#fda4af', '#fde047', '#86efac', '#c4b5fd'] },
  { id: 'monochrome', name: 'Monokrom', colors: ['#f8fafc', '#cbd5e1', '#94a3b8', '#e2e8f0'] },
];

const CRUSH_EFFECTS: { id: CrushEffectId; name: string }[] = [
  { id: 'sparks', name: 'Kıvılcım' },
  { id: 'shards', name: 'Çelik Parça' },
  { id: 'shockwave', name: 'Şok Dalgası' },
  { id: 'confetti', name: 'Konfeti' },
  { id: 'steam', name: 'Buhar' },
  { id: 'plasma', name: 'Plazma' },
  { id: 'bubbles', name: 'Baloncuk' },
  { id: 'rings', name: 'Halkalar' },
];

const BACKDROPS: { id: BackdropStyleId; name: string }[] = [
  { id: 'workshop-grid', name: 'Atölye Izgara' },
  { id: 'obsidian', name: 'Koyu Stüdyo' },
  { id: 'pure-black', name: 'Saf Siyah (Viral)' },
  { id: 'blueprint', name: 'CAD Mavi Plan' },
  { id: 'carbon-weave', name: 'Karbon Doku' },
];

const SliderRow: React.FC<{
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
  hint?: string;
}> = ({ label, valueDisplay, min, max, step, value, onChange, hint }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-300 font-medium">{label}</span>
      <span className="font-mono-tech text-amber-400 bg-amber-500/10 border border-amber-500/25 px-1.5 py-0.5 rounded text-[11px]">
        {valueDisplay}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="industrial-slider w-full"
    />
    {hint && <p className="text-[10px] text-slate-500 leading-tight">{hint}</p>}
  </div>
);

export const ControlPanel: React.FC<ControlPanelProps> = ({
  config,
  onChange,
  onSelectMachine,
  onTestPopSound,
}) => {
  const [tab, setTab] = useState<PanelTab>('machines');

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'customBallImageUrl' | 'customBackdropImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({ [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const activeMachine = MACHINES.find((m) => m.id === config.machineId) || MACHINES[0];

  return (
    <aside className="w-full lg:w-[395px] xl:w-[420px] shrink-0 h-full bg-[#0d1016] border-r border-slate-800/90 flex flex-col overflow-hidden">
      {/* Header Brand Strip */}
      <div className="px-4 py-3 border-b border-slate-800/90 bg-gradient-to-b from-[#141923] to-[#0e1219] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 p-[1px] shadow-lg shadow-amber-500/20">
            <div className="w-full h-full rounded-[3px] bg-[#12161f] flex items-center justify-center">
              <Cog className="w-5 h-5 text-amber-400 animate-[spin_10s_linear_infinite]" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-display font-bold text-sm tracking-wide text-slate-100">
                NEXUSBOX<span className="text-amber-400">LAB</span>
              </h1>
              <span className="text-[9px] font-mono-tech uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                14 MAKİNE
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-mono-tech">
              SANAYİ TİPİ FİZİK &amp; BASINÇ STÜDYOSU
            </p>
          </div>
        </div>
        <div className="h-2.5 w-10 rounded-sm hazard-stripe border border-amber-500/40" title="Ağır Sanayi Modu" />
      </div>

      {/* Unified Tab Bar */}
      <div className="grid grid-cols-4 gap-1 p-2 bg-[#0a0c10] border-b border-slate-800/80">
        {(
          [
            { id: 'machines', label: 'Makineler', icon: Cog },
            { id: 'balls', label: 'Toplar', icon: Disc },
            { id: 'arena', label: 'Arena', icon: Flame },
            { id: 'audio', label: 'Ses & Stil', icon: Volume2 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md text-[11px] font-medium transition-all cursor-pointer border ${
                active
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/45 shadow-inner'
                  : 'bg-[#12161f] text-slate-400 border-slate-800/80 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {/* ================= TAB 1: ALL 14 MACHINES + LIVE MECHANICS ================= */}
        {tab === 'machines' && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Cog className="w-3.5 h-3.5 text-amber-400" />
                  Tüm 14 Ezici Makine (1:1)
                </h2>
                <span className="text-[10px] font-mono-tech text-slate-500">
                  {activeMachine.name}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {MACHINES.map((m) => {
                  const active = config.machineId === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onSelectMachine(m.id)}
                      className={`group flex items-center gap-2.5 p-2 rounded-lg text-left transition-all cursor-pointer border ${
                        active
                          ? 'bg-gradient-to-r from-amber-500/18 to-orange-500/10 border-amber-400/70 shadow-md shadow-amber-950/40'
                          : 'bg-[#12161f] border-slate-800/90 hover:border-slate-600 hover:bg-[#171c28]'
                      }`}
                    >
                      <MachineIcon id={m.id} active={active} />
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-display font-semibold truncate ${
                            active ? 'text-amber-300' : 'text-slate-200 group-hover:text-white'
                          }`}
                        >
                          {m.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">{m.trSubtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Machine Industrial Spec Card */}
              <div className="p-2.5 rounded-lg bg-[#11151d] border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
                <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-mono-tech text-[10px]">
                  {activeMachine.category}
                </span>
                {activeMachine.description}
              </div>
            </div>

            {/* Machine Live Mechanical Tuning */}
            <div className="space-y-3.5 pt-2 border-t border-slate-800/80">
              <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                Makine Hidrolik &amp; Tahrik Ayarları
              </h3>

              <SliderRow
                label="Makine Hızı (Ram Speed)"
                valueDisplay={`${config.ramSpeed.toFixed(2)}x`}
                min={0.3}
                max={2.6}
                step={0.05}
                value={config.ramSpeed}
                onChange={(v) => onChange({ ramSpeed: v })}
              />

              <SliderRow
                label="Her Ezmede Hızlanma"
                valueDisplay={`+${config.speedUpPerSmash.toFixed(1)}%`}
                min={0}
                max={4}
                step={0.2}
                value={config.speedUpPerSmash}
                onChange={(v) => onChange({ speedUpPerSmash: v })}
                hint="Her top ezildiğinde makine hızı artar (maksimum 4x)."
              />

              <SliderRow
                label="Çene / Kol Boyutu"
                valueDisplay={`${config.ramSize.toFixed(2)}x`}
                min={0.78}
                max={1.22}
                step={0.02}
                value={config.ramSize}
                onChange={(v) => onChange({ ramSize: v })}
              />

              <SliderRow
                label="Sabit Montaj Açısı"
                valueDisplay={`${Math.round(config.machineAngleDeg)}°`}
                min={-180}
                max={180}
                step={5}
                value={config.machineAngleDeg}
                onChange={(v) => onChange({ machineAngleDeg: v })}
              />

              <SliderRow
                label="Sürekli Gövde Dönüşü"
                valueDisplay={`${config.constantRotation.toFixed(2)} rad/s`}
                min={-1.8}
                max={1.8}
                step={0.05}
                value={config.constantRotation}
                onChange={(v) => onChange({ constantRotation: v })}
                hint="Tüm makine ekseni hazne içinde sürekli döner."
              />
            </div>

            {/* Industrial Metal Finish Selector */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300">
                Makine Çelik Kaplaması
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {RAM_STYLES.map((rs) => {
                  const active = config.ramStyle === rs.id;
                  return (
                    <button
                      key={rs.id}
                      onClick={() => onChange({ ramStyle: rs.id as RamStyleId })}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded border text-[11px] transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                          : 'bg-[#12161f] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
                        style={{ background: rs.swatch }}
                      />
                      <span className="truncate">{rs.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ================= TAB 2: BALL PHYSICS & STRICT CRUSH RULES ================= */}
        {tab === 'balls' && (
          <>
            {/* Zero-False-Pop Physics Guarantee Badge */}
            <div className="p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-500/35 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-[11px] text-emerald-200/90 leading-snug">
                <strong className="text-emerald-300">Gerçek Sıkışma Yasası Aktif:</strong> Toplar
                havada, tek kola veya duvara çarpınca ASLA patlamaz. Yalnızca iki zıt çelik yüzey
                (veya kol-duvar/sıkışmış zincir) arasında fiziksel olarak yassıldığında ezilip
                çoğalır.
              </div>
            </div>

            <div className="space-y-3.5">
              <SliderRow
                label="Ezilme Başına Yeni Top"
                valueDisplay={`x${config.copiesPerCrush} Kopya`}
                min={2}
                max={5}
                step={1}
                value={config.copiesPerCrush}
                onChange={(v) => onChange({ copiesPerCrush: Math.round(v) })}
              />

              <SliderRow
                label="Top Yarıçapı"
                valueDisplay={`${config.ballRadius} px`}
                min={7}
                max={20}
                step={0.5}
                value={config.ballRadius}
                onChange={(v) => onChange({ ballRadius: v })}
              />

              <SliderRow
                label="Top Hareket Hızı"
                valueDisplay={`${Math.round(config.ballSpeed)} px/s`}
                min={140}
                max={560}
                step={10}
                value={config.ballSpeed}
                onChange={(v) => onChange({ ballSpeed: v })}
              />

              <SliderRow
                label="Başlangıç Top Sayısı"
                valueDisplay={`${config.startingBalls} Top`}
                min={1}
                max={25}
                step={1}
                value={config.startingBalls}
                onChange={(v) => onChange({ startingBalls: Math.round(v) }, true)}
              />

              <SliderRow
                label="Yerçekimi (Gravity)"
                valueDisplay={config.gravity === 0 ? '0 (Sıfır-G)' : `${Math.round(config.gravity)}`}
                min={0}
                max={750}
                step={25}
                value={config.gravity}
                onChange={(v) => onChange({ gravity: v })}
                hint="Klasik NexusBoxLab videoları 0 veya düşük yerçekimi kullanır."
              />

              <SliderRow
                label="Sıkışma Dayanım Eşiği"
                valueDisplay={`${config.crushThreshold.toFixed(2)}x`}
                min={0.7}
                max={1.45}
                step={0.05}
                value={config.crushThreshold}
                onChange={(v) => onChange({ crushThreshold: v })}
                hint="Yüksek değer topun patlamadan önce daha sert yassılmasını gerektirir."
              />

              <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#12161f] border border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-slate-200">
                    Sıkışma Vektörlerini Göster
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Ezilme eşiğindeki toplarda sarı basınç kıskacını gösterir
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={config.showForceVectors}
                  onChange={(e) => onChange({ showForceVectors: e.target.checked })}
                  className="accent-amber-500 w-4 h-4 cursor-pointer"
                />
              </label>
            </div>

            {/* Ball Visual Style */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300">
                Top Materyal Stili
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {BALL_STYLES.map((bs) => (
                  <button
                    key={bs.id}
                    onClick={() => onChange({ ballStyle: bs.id })}
                    className={`py-1.5 px-2 rounded text-[11px] border transition-all cursor-pointer ${
                      config.ballStyle === bs.id
                        ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                        : 'bg-[#12161f] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {bs.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Palette */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300">
                Renk Paleti
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {BALL_THEMES.map((bt) => (
                  <button
                    key={bt.id}
                    onClick={() => onChange({ ballTheme: bt.id })}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded border text-[11px] transition-all cursor-pointer ${
                      config.ballTheme === bt.id
                        ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                        : 'bg-[#12161f] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span>{bt.name}</span>
                    <span className="flex items-center gap-0.5">
                      {bt.colors.map((c, idx) => (
                        <span
                          key={idx}
                          className="w-2.5 h-2.5 rounded-full border border-black/40"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Photo / Logo on Balls (Signature NexusBoxLab Feature!) */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                Top Üzerine Özel Fotoğraf / Logo
              </h3>
              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#141923] hover:bg-[#1a2130] border border-dashed border-slate-600 text-xs text-slate-300 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>{config.customBallImageUrl ? 'Görseli Değiştir' : 'PNG / JPG Yükle'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'customBallImageUrl')}
                    className="hidden"
                  />
                </label>
                {config.customBallImageUrl && (
                  <button
                    onClick={() => onChange({ customBallImageUrl: null })}
                    className="p-2 rounded-lg bg-red-500/15 border border-red-500/35 text-red-400 hover:bg-red-500/25 cursor-pointer"
                    title="Görseli Kaldır"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {/* ================= TAB 3: ALL 19 ARENA SHAPES & PLATFORM EXPLOSION ================= */}
        {tab === 'arena' && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300">
                  19 Basınç Haznesi Şekli
                </h2>
                <span className="text-[10px] font-mono-tech text-amber-400">
                  {ARENA_SHAPES.find((a) => a.id === config.arenaShape)?.name}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {ARENA_SHAPES.map((a) => {
                  const active = config.arenaShape === a.id;
                  return (
                    <button
                      key={a.id}
                      onClick={() => onChange({ arenaShape: a.id as ArenaShapeId })}
                      className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                          : 'bg-[#12161f] border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                      title={a.name}
                    >
                      <svg viewBox="0 0 48 48" className="w-8 h-8">
                        <path
                          d={getArenaMiniPath(a.id)}
                          fill={active ? 'rgba(251,191,36,0.18)' : 'rgba(148,163,184,0.08)'}
                          stroke={active ? '#fbbf24' : '#94a3b8'}
                          strokeWidth="2.5"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="text-[9px] truncate w-full text-center">{a.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3.5 pt-2 border-t border-slate-800/80">
              <SliderRow
                label="Hazne Ölçeği"
                valueDisplay={`${Math.round(config.arenaScale * 100)}%`}
                min={0.75}
                max={1.06}
                step={0.02}
                value={config.arenaScale}
                onChange={(v) => onChange({ arenaScale: v })}
              />

              <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 pt-1">
                <Gauge className="w-3.5 h-3.5 text-red-400" />
                Platform Patlama (Aşırı Doluluk) Kuralı
              </h3>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'auto-overflow', label: 'Sığmayınca Patla (Fiziksel)' },
                    { id: 'ball-count', label: 'Top Sayısına Göre' },
                    { id: 'timer', label: 'Süreye Göre' },
                    { id: 'endless', label: 'Sonsuz Mod' },
                  ] as { id: BurstMode; label: string }[]
                ).map((bm) => (
                  <button
                    key={bm.id}
                    onClick={() => onChange({ burstMode: bm.id })}
                    className={`py-2 px-2 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                      config.burstMode === bm.id
                        ? 'bg-red-500/18 border-red-400/75 text-red-200'
                        : 'bg-[#12161f] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {bm.label}
                  </button>
                ))}
              </div>

              {config.burstMode === 'auto-overflow' && (
                <p className="text-[11px] text-slate-400 bg-[#12161f] border border-slate-800 rounded-lg p-2.5 leading-relaxed">
                  Toplar ezilip çoğaldıkça haznenin gerçek boş alanını doldurur. Doluluk kritik
                  sıkışma sınırına ulaşıp duvar basıncı kırmızı çizgiyi aştığında hazne çatlar ve
                  parçalara ayrılarak patlar!
                </p>
              )}

              {config.burstMode === 'ball-count' && (
                <SliderRow
                  label="Patlama Top Limiti"
                  valueDisplay={`${config.burstBallCount} Top`}
                  min={80}
                  max={850}
                  step={10}
                  value={config.burstBallCount}
                  onChange={(v) => onChange({ burstBallCount: Math.round(v) })}
                />
              )}

              {config.burstMode === 'timer' && (
                <SliderRow
                  label="Patlama Süresi"
                  valueDisplay={`${config.burstTimerSec} sn`}
                  min={10}
                  max={90}
                  step={5}
                  value={config.burstTimerSec}
                  onChange={(v) => onChange({ burstTimerSec: Math.round(v) })}
                />
              )}

              <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#12161f] border border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-slate-200">Patlamadan Sonra Otomatik Yenile</div>
                  <div className="text-[10px] text-slate-400">5 saniye sonra yeni döngü başlatır</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.autoRestartAfterBurst}
                  onChange={(e) => onChange({ autoRestartAfterBurst: e.target.checked })}
                  className="accent-amber-500 w-4 h-4 cursor-pointer"
                />
              </label>
            </div>
          </>
        )}

        {/* ================= TAB 4: SOUNDS, CRUSH EFFECTS, BACKDROP & TITLE ================= */}
        {tab === 'audio' && (
          <>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                  14 ASMR Ezilme Sesi
                </h3>
                <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.soundEnabled}
                    onChange={(e) => onChange({ soundEnabled: e.target.checked })}
                    className="accent-amber-500 cursor-pointer"
                  />
                  Ses Açık
                </label>
              </div>

              <SliderRow
                label="Ana Ses Seviyesi"
                valueDisplay={`${Math.round(config.masterVolume * 100)}%`}
                min={0}
                max={1}
                step={0.05}
                value={config.masterVolume}
                onChange={(v) => onChange({ masterVolume: v })}
              />

              <div className="grid grid-cols-2 gap-1.5">
                {POP_SOUNDS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      onChange({ popSound: s.id });
                      onTestPopSound(s.id);
                    }}
                    className={`px-2.5 py-1.5 rounded text-left text-[11px] border transition-all cursor-pointer ${
                      config.popSound === s.id
                        ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                        : 'bg-[#12161f] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-2 p-2 rounded bg-[#12161f] border border-slate-800 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.machineAudio}
                    onChange={(e) => onChange({ machineAudio: e.target.checked })}
                    className="accent-amber-500"
                  />
                  Hidrolik Makine Sesi
                </label>
                <label className="flex items-center gap-2 p-2 rounded bg-[#12161f] border border-slate-800 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.explosionAudio}
                    onChange={(e) => onChange({ explosionAudio: e.target.checked })}
                    className="accent-amber-500"
                  />
                  Patlama Ses Efekti
                </label>
              </div>
            </div>

            {/* Crush Particle Effects */}
            <div className="space-y-2 pt-3 border-t border-slate-800/80">
              <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Ezilme Partikül Efekti
              </h3>
              <div className="grid grid-cols-4 gap-1.5">
                {CRUSH_EFFECTS.map((ef) => (
                  <button
                    key={ef.id}
                    onClick={() => onChange({ crushEffect: ef.id })}
                    className={`py-1.5 px-1 rounded text-[11px] border transition-all cursor-pointer ${
                      config.crushEffect === ef.id
                        ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                        : 'bg-[#12161f] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {ef.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Studio Backdrop & Custom Backdrop */}
            <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
              <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300">
                Arka Plan &amp; Video Çerçevesi
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {BACKDROPS.map((bg) => (
                  <button
                    key={bg.id}
                    onClick={() => onChange({ backdropStyle: bg.id })}
                    className={`py-1.5 px-2 rounded text-[11px] border transition-all cursor-pointer ${
                      config.backdropStyle === bg.id
                        ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                        : 'bg-[#12161f] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {bg.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#141923] hover:bg-[#1a2130] border border-dashed border-slate-600 text-xs text-slate-300 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>{config.customBackdropImageUrl ? 'Arka Plan Değiştir' : 'Özel Arka Plan Yükle'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'customBackdropImageUrl')}
                    className="hidden"
                  />
                </label>
                {config.customBackdropImageUrl && (
                  <button
                    onClick={() => onChange({ customBackdropImageUrl: null })}
                    className="p-2 rounded-lg bg-red-500/15 border border-red-500/35 text-red-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs text-slate-300 font-medium">Video Üst Başlığı (Opsiyonel)</label>
                <input
                  type="text"
                  value={config.titleText}
                  onChange={(e) => onChange({ titleText: e.target.value })}
                  placeholder="Örn: Hazne ne zaman patlayacak?"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#12161f] border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <label className="flex items-center justify-between p-2 rounded bg-[#12161f] border border-slate-800 text-xs text-slate-300 cursor-pointer">
                <span>Canvas İçi Basınç HUD Göster</span>
                <input
                  type="checkbox"
                  checked={config.showTelemetryHud}
                  onChange={(e) => onChange({ showTelemetryHud: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
