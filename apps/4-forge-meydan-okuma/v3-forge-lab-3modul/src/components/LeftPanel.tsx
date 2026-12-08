import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  CircleDashed,
  Copy,
  Check,
  Dices,
  ImagePlus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ARENA_SHAPES,
  BackdropId,
  BALL_STYLES,
  CRUSH_EFFECTS,
  LiveTelemetry,
  ModuleId,
  NEXUS_MACHINES,
  NexusConfig,
  PALETTES,
  PaletteId,
  PIXEL_PRESETS,
  POP_SOUNDS,
  RAM_MATERIALS,
  SPLITWORKS_MACHINES,
  SplitworksConfig,
  TIML_PATTERNS,
  TIML_SCALES,
  TimlConfig,
} from '../types/simulation';
import { getSplitworksCaption } from '../engine/machinesSplitworks';
import { MachineIcon } from './MachineIcon';

interface Props {
  activeModule: ModuleId;
  nexus: NexusConfig;
  setNexus: React.Dispatch<React.SetStateAction<NexusConfig>>;
  onSelectNexusMachine: (id: NexusConfig['machine']) => void;
  splitworks: SplitworksConfig;
  setSplitworks: React.Dispatch<React.SetStateAction<SplitworksConfig>>;
  onSelectSplitworksMachine: (id: SplitworksConfig['machine']) => void;
  onFindGoodSeed: () => void;
  findingSeed: boolean;
  seedReport: string | null;
  timl: TimlConfig;
  setTiml: React.Dispatch<React.SetStateAction<TimlConfig>>;
  telemetry: LiveTelemetry;
  onResetSim: () => void;
}

const BACKDROPS: { id: BackdropId; label: string; swatch: string }[] = [
  { id: 'factory-dark', label: 'Fabrika', swatch: 'linear-gradient(135deg,#232934,#0a0d12)' },
  { id: 'obsidian', label: 'Obsidyen', swatch: 'linear-gradient(135deg,#12151c,#020305)' },
  { id: 'carbon', label: 'Karbon', swatch: 'linear-gradient(135deg,#28303e,#0e1218)' },
  { id: 'concrete', label: 'Beton', swatch: 'linear-gradient(135deg,#3b3f47,#1c1f24)' },
  { id: 'blueprint', label: 'Blueprint', swatch: 'linear-gradient(135deg,#16386b,#071122)' },
  { id: 'studio-light', label: 'Açık Stüdyo', swatch: 'linear-gradient(135deg,#f8fafc,#cbd5e1)' },
];

const SliderRow: React.FC<{
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accent: string;
  onChange: (v: number) => void;
}> = ({ label, valueLabel, value, min, max, step, accent, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-400 font-medium">{label}</span>
      <span className="font-mono-tech text-slate-200 font-semibold">{valueLabel}</span>
    </div>
    <input
      type="range"
      className="ind-slider"
      style={{ '--slider-accent': accent } as React.CSSProperties}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);

const SectionLabel: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({ children, right }) => (
  <div className="flex items-center justify-between pt-1 pb-1.5 border-b border-white/[0.06] mb-2">
    <span className="text-[10px] font-display font-bold uppercase tracking-[0.14em] text-slate-400">{children}</span>
    {right}
  </div>
);

export const LeftPanel: React.FC<Props> = ({
  activeModule,
  nexus,
  setNexus,
  onSelectNexusMachine,
  splitworks,
  setSplitworks,
  onSelectSplitworksMachine,
  onFindGoodSeed,
  findingSeed,
  seedReport,
  timl,
  setTiml,
  telemetry,
  onResetSim,
}) => {
  const [nexusTab, setNexusTab] = useState<'machine' | 'physics' | 'arena'>('machine');
  const [swTab, setSwTab] = useState<'machine' | 'seed' | 'style'>('machine');
  const [copied, setCopied] = useState(false);

  const ballImgRef = useRef<HTMLInputElement>(null);
  const bgImgRef = useRef<HTMLInputElement>(null);
  const pixelImgRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>, onUrl: (url: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onUrl(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  /* ═══════════════════════ MODULE 1: NEXUSBOXLAB ═══════════════════════ */
  if (activeModule === 'nexus') {
    const accent = '#22d3ee';
    return (
      <div className="flex flex-col h-full bg-[#0e1117] border-r border-white/[0.07]">
        {/* Sub-tab bar */}
        <div className="grid grid-cols-3 gap-1 p-2 bg-[#0a0c11] border-b border-white/[0.06] shrink-0">
          {[
            { id: 'machine', label: 'Makine (14)' },
            { id: 'physics', label: 'Top & Fizik' },
            { id: 'arena', label: 'Arena & Stil' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setNexusTab(t.id as typeof nexusTab)}
              className={`py-1.5 px-2 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                nexusTab === t.id
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto ind-scroll p-3 space-y-4">
          {nexusTab === 'machine' && (
            <div>
              <SectionLabel right={<span className="text-[10px] font-mono-tech text-cyan-400">nexusboxlab.com</span>}>
                14 Ezici Makine
              </SectionLabel>
              <div className="grid grid-cols-1 gap-1.5">
                {NEXUS_MACHINES.map((m) => {
                  const active = nexus.machine === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onSelectNexusMachine(m.id)}
                      className={`group flex items-center gap-2.5 p-2 rounded-md text-left transition-all cursor-pointer border ${
                        active
                          ? 'bg-cyan-500/[0.11] border-cyan-400/45 shadow-[0_0_14px_rgba(34,211,238,0.12)]'
                          : 'bg-[#141821] border-white/[0.05] hover:border-white/[0.15] hover:bg-[#181d28]'
                      }`}
                    >
                      <MachineIcon id={m.id} active={active} accent={accent} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-[12px] font-display font-bold truncate ${active ? 'text-cyan-200' : 'text-slate-100'}`}>
                            {m.trName}
                          </span>
                          <span className="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-black/40 text-slate-400 border border-white/[0.06] shrink-0">
                            {m.tag}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-tight mt-0.5 line-clamp-1">{m.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {nexusTab === 'physics' && (
            <>
              <div className="p-2.5 rounded-md bg-emerald-500/[0.07] border border-emerald-400/25 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-[10.5px] leading-snug text-emerald-200/90">
                  <strong className="font-semibold text-emerald-300">Sıkışma Kuralı Aktif:</strong> Toplar açık havada veya tek yüzeye çarpınca patlamaz; yalnızca <strong>karşıt 2 yüzey (&gt;125°)</strong> arasında fiziksel yassılaşma ile bölünür.
                </div>
              </div>

              <div className="space-y-3">
                <SectionLabel>Top & Çoğalma Kuralları</SectionLabel>
                <SliderRow
                  label="Başlangıç Topu"
                  valueLabel={`${nexus.initialBalls} top`}
                  value={nexus.initialBalls}
                  min={1}
                  max={10}
                  step={1}
                  accent={accent}
                  onChange={(v) => setNexus((p) => ({ ...p, initialBalls: v }))}
                />
                <SliderRow
                  label="Ezilince Çoğalma"
                  valueLabel={`×${nexus.splitCount} kopya`}
                  value={nexus.splitCount}
                  min={2}
                  max={5}
                  step={1}
                  accent={accent}
                  onChange={(v) => setNexus((p) => ({ ...p, splitCount: v }))}
                />
                <SliderRow
                  label="Top Yarıçapı"
                  valueLabel={`${nexus.ballRadius.toFixed(1)} px`}
                  value={nexus.ballRadius}
                  min={5.5}
                  max={15}
                  step={0.5}
                  accent={accent}
                  onChange={(v) => setNexus((p) => ({ ...p, ballRadius: v }))}
                />
                <SliderRow
                  label="Makine Hızı"
                  valueLabel={`${nexus.machineSpeed.toFixed(2)}×`}
                  value={nexus.machineSpeed}
                  min={0.4}
                  max={2.2}
                  step={0.05}
                  accent={accent}
                  onChange={(v) => setNexus((p) => ({ ...p, machineSpeed: v }))}
                />
                <SliderRow
                  label="Yerçekimi"
                  valueLabel={`${Math.round(nexus.gravity)} px/s²`}
                  value={nexus.gravity}
                  min={0}
                  max={900}
                  step={20}
                  accent={accent}
                  onChange={(v) => setNexus((p) => ({ ...p, gravity: v }))}
                />
                <SliderRow
                  label="Esneklik / Sekme"
                  valueLabel={`${Math.round(nexus.restitution * 100)}%`}
                  value={nexus.restitution}
                  min={0.2}
                  max={0.95}
                  step={0.05}
                  accent={accent}
                  onChange={(v) => setNexus((p) => ({ ...p, restitution: v }))}
                />
                <SliderRow
                  label="Sıkışma Eşiği (Sertlik)"
                  valueLabel={nexus.pinchThreshold > 1.15 ? 'Çok Sert' : nexus.pinchThreshold < 0.85 ? 'Hassas' : 'Dengeli'}
                  value={nexus.pinchThreshold}
                  min={0.7}
                  max={1.45}
                  step={0.05}
                  accent={accent}
                  onChange={(v) => setNexus((p) => ({ ...p, pinchThreshold: v }))}
                />
              </div>

              <div>
                <SectionLabel>Top Stili (12)</SectionLabel>
                <div className="grid grid-cols-3 gap-1.5">
                  {BALL_STYLES.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setNexus((p) => ({ ...p, ballStyle: st.id }))}
                      className={`py-1.5 px-1.5 rounded text-[10.5px] font-medium border transition-all cursor-pointer truncate ${
                        nexus.ballStyle === st.id
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-[#141821] border-white/[0.05] text-slate-300 hover:border-white/15'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <SectionLabel>Özel Top Fotoğrafı / Marka</SectionLabel>
                <input
                  ref={ballImgRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFile(e, (url) => setNexus((p) => ({ ...p, ballImageUrl: url, ballStyle: 'custom' })))}
                />
                <div className="flex gap-1.5">
                  <button
                    onClick={() => ballImgRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded bg-[#141821] hover:bg-[#1a202c] border border-dashed border-cyan-400/35 text-[11px] text-cyan-200 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {nexus.ballImageUrl ? 'Fotoğrafı Değiştir' : 'Yüz / Logo Yükle'}
                  </button>
                  {nexus.ballImageUrl && (
                    <button
                      onClick={() => setNexus((p) => ({ ...p, ballImageUrl: null, ballStyle: 'glossy' }))}
                      className="p-2 rounded bg-red-500/10 border border-red-500/30 text-red-300 hover:bg-red-500/20 cursor-pointer"
                      title="Kaldır"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <SectionLabel>Renk Paleti</SectionLabel>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(PALETTES) as PaletteId[]).map((pid) => {
                    const pal = PALETTES[pid];
                    const active = nexus.palette === pid;
                    return (
                      <button
                        key={pid}
                        onClick={() => setNexus((p) => ({ ...p, palette: pid }))}
                        className={`p-1.5 rounded border text-left transition-all cursor-pointer ${
                          active ? 'bg-cyan-500/15 border-cyan-400/50' : 'bg-[#141821] border-white/[0.05] hover:border-white/15'
                        }`}
                      >
                        <div className="flex gap-0.5 mb-1">
                          {pal.colors.map((c, i) => (
                            <span key={i} className="h-2.5 flex-1 rounded-[2px]" style={{ background: c }} />
                          ))}
                        </div>
                        <span className="text-[10px] text-slate-300 font-medium block truncate">{pal.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {nexusTab === 'arena' && (
            <>
              <div>
                <SectionLabel>Platform Patlama Kuralı</SectionLabel>
                <div className="grid grid-cols-3 gap-1 mb-2.5">
                  {[
                    { id: 'physics', label: 'Fiziksel' },
                    { id: 'count', label: 'Top Sayısı' },
                    { id: 'time', label: 'Süre' },
                  ].map((bm) => (
                    <button
                      key={bm.id}
                      onClick={() => setNexus((p) => ({ ...p, burstMode: bm.id as NexusConfig['burstMode'] }))}
                      className={`py-1.5 rounded text-[10.5px] font-semibold border cursor-pointer ${
                        nexus.burstMode === bm.id
                          ? 'bg-orange-500/20 border-orange-400/55 text-orange-200'
                          : 'bg-[#141821] border-white/[0.05] text-slate-400'
                      }`}
                    >
                      {bm.label}
                    </button>
                  ))}
                </div>
                {nexus.burstMode === 'physics' && (
                  <SliderRow
                    label="Platform Çelik Dayanımı"
                    valueLabel={`${Math.round(nexus.ringStrength * 100)}%`}
                    value={nexus.ringStrength}
                    min={0.55}
                    max={1.7}
                    step={0.05}
                    accent="#f97316"
                    onChange={(v) => setNexus((p) => ({ ...p, ringStrength: v }))}
                  />
                )}
                {nexus.burstMode === 'count' && (
                  <SliderRow
                    label="Patlama Top Limiti"
                    valueLabel={`${nexus.burstBallLimit.toLocaleString('tr-TR')} top`}
                    value={nexus.burstBallLimit}
                    min={60}
                    max={1800}
                    step={20}
                    accent="#f97316"
                    onChange={(v) => setNexus((p) => ({ ...p, burstBallLimit: v }))}
                  />
                )}
                {nexus.burstMode === 'time' && (
                  <SliderRow
                    label="Patlama Süresi"
                    valueLabel={`${nexus.burstTimeLimit} sn`}
                    value={nexus.burstTimeLimit}
                    min={6}
                    max={45}
                    step={1}
                    accent="#f97316"
                    onChange={(v) => setNexus((p) => ({ ...p, burstTimeLimit: v }))}
                  />
                )}
              </div>

              <div>
                <SectionLabel>Arena Şekli (19)</SectionLabel>
                <div className="grid grid-cols-3 gap-1">
                  {ARENA_SHAPES.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => setNexus((p) => ({ ...p, arena: a.id }))}
                      className={`py-1.5 px-1 rounded text-[10px] font-medium border truncate cursor-pointer ${
                        nexus.arena === a.id
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-[#141821] border-white/[0.05] text-slate-300 hover:border-white/15'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <SectionLabel>Makine Materyali (12)</SectionLabel>
                <div className="grid grid-cols-2 gap-1.5">
                  {RAM_MATERIALS.map((rm) => (
                    <button
                      key={rm.id}
                      onClick={() => setNexus((p) => ({ ...p, ramMaterial: rm.id }))}
                      className={`flex items-center gap-2 p-1.5 rounded border text-left cursor-pointer ${
                        nexus.ramMaterial === rm.id
                          ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                          : 'bg-[#141821] border-white/[0.05] text-slate-300 hover:border-white/15'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-[3px] shrink-0 border border-white/25"
                        style={{ background: `linear-gradient(135deg, ${rm.edge}, ${rm.primary}, ${rm.secondary})` }}
                      />
                      <span className="text-[10px] font-medium truncate">{rm.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <SectionLabel>Ezilme Efekti & Ses</SectionLabel>
                <div className="grid grid-cols-2 gap-1 mb-2.5">
                  {CRUSH_EFFECTS.map((fx) => (
                    <button
                      key={fx.id}
                      onClick={() => setNexus((p) => ({ ...p, crushEffect: fx.id }))}
                      className={`py-1.5 px-2 rounded text-[10px] font-medium border truncate cursor-pointer ${
                        nexus.crushEffect === fx.id
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-[#141821] border-white/[0.05] text-slate-300'
                      }`}
                    >
                      {fx.label}
                    </button>
                  ))}
                </div>
                <select
                  value={nexus.popSound}
                  onChange={(e) => setNexus((p) => ({ ...p, popSound: e.target.value as NexusConfig['popSound'] }))}
                  className="w-full bg-[#141821] border border-white/10 rounded px-2.5 py-1.5 text-[11px] text-slate-200 outline-none focus:border-cyan-400/60"
                >
                  {POP_SOUNDS.map((ps) => (
                    <option key={ps.id} value={ps.id}>
                      Ses: {ps.label}
                    </option>
                  ))}
                </select>
                <label className="flex items-center justify-between mt-2 text-[11px] text-slate-300 cursor-pointer">
                  <span>Sanayi makine darbe sesi</span>
                  <input
                    type="checkbox"
                    checked={nexus.machineSounds}
                    onChange={(e) => setNexus((p) => ({ ...p, machineSounds: e.target.checked }))}
                    className="accent-cyan-400"
                  />
                </label>
              </div>

              <div>
                <SectionLabel>Arka Plan & Video Başlığı</SectionLabel>
                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  {BACKDROPS.map((bd) => (
                    <button
                      key={bd.id}
                      onClick={() => setNexus((p) => ({ ...p, backdrop: bd.id }))}
                      className={`flex items-center gap-1.5 p-1.5 rounded border text-[10px] cursor-pointer ${
                        nexus.backdrop === bd.id
                          ? 'border-cyan-400/55 bg-cyan-500/15 text-cyan-200'
                          : 'border-white/[0.06] bg-[#141821] text-slate-300'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-sm border border-white/20 shrink-0" style={{ background: bd.swatch }} />
                      <span className="truncate">{bd.label}</span>
                    </button>
                  ))}
                </div>
                <input
                  ref={bgImgRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFile(e, (url) => setNexus((p) => ({ ...p, backdropImageUrl: url })))}
                />
                <div className="flex gap-1.5 mb-2.5">
                  <button
                    onClick={() => bgImgRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-[#141821] border border-dashed border-white/15 text-[10.5px] text-slate-300 hover:border-cyan-400/40 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {nexus.backdropImageUrl ? 'Arka Plan Logosu Değiştir' : 'Arka Plan Logosu Ekle'}
                  </button>
                  {nexus.backdropImageUrl && (
                    <button
                      onClick={() => setNexus((p) => ({ ...p, backdropImageUrl: null }))}
                      className="p-1.5 rounded bg-red-500/10 border border-red-500/30 text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={nexus.titleText}
                  onChange={(e) => setNexus((p) => ({ ...p, titleText: e.target.value }))}
                  placeholder="Üst video başlığı..."
                  className="w-full bg-[#141821] border border-white/10 rounded px-2.5 py-1.5 text-[11px] text-slate-200 outline-none focus:border-cyan-400/60"
                />
                <div className="flex items-center justify-between mt-2 text-[11px] text-slate-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={nexus.showTitle}
                      onChange={(e) => setNexus((p) => ({ ...p, showTitle: e.target.checked }))}
                      className="accent-cyan-400"
                    />
                    Başlığı Göster
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={nexus.showGauge}
                      onChange={(e) => setNexus((p) => ({ ...p, showGauge: e.target.checked }))}
                      className="accent-cyan-400"
                    />
                    Analog Manometre
                  </label>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  /* ═══════════════════════ MODULE 2: SPLITWORKS ═══════════════════════ */
  if (activeModule === 'splitworks') {
    const accent = '#f59e0b';
    const sc = telemetry.sixChecks;
    const cap = getSplitworksCaption(splitworks.machine, splitworks.targetQuestionCount);

    const CheckRow: React.FC<{ label: string; value: string; status: boolean | null }> = ({ label, value, status }) => (
      <div className="flex items-center justify-between text-[10.5px] py-1 border-b border-white/[0.04] last:border-0">
        <div className="flex items-center gap-1.5 text-slate-300">
          {status === true ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : status === false ? (
            <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          ) : (
            <CircleDashed className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          )}
          <span>{label}</span>
        </div>
        <span className="font-mono-tech text-[10px] text-slate-400">{value}</span>
      </div>
    );

    return (
      <div className="flex flex-col h-full bg-[#0e1117] border-r border-white/[0.07]">
        <div className="grid grid-cols-3 gap-1 p-2 bg-[#0a0c11] border-b border-white/[0.06] shrink-0">
          {[
            { id: 'machine', label: 'Makine (8)' },
            { id: 'seed', label: 'Take & Seed' },
            { id: 'style', label: 'Stil & Fizik' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSwTab(t.id as typeof swTab)}
              className={`py-1.5 px-2 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                swTab === t.id
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-400/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto ind-scroll p-3 space-y-4">
          {swTab === 'machine' && (
            <div>
              <SectionLabel right={<span className="text-[10px] font-mono-tech text-amber-400">splitworks.app</span>}>
                1 Top vs 8 Sanayi Makinesi
              </SectionLabel>
              <div className="grid grid-cols-1 gap-1.5">
                {SPLITWORKS_MACHINES.map((m) => {
                  const active = splitworks.machine === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onSelectSplitworksMachine(m.id)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-md text-left transition-all cursor-pointer border ${
                        active
                          ? 'bg-amber-500/[0.12] border-amber-400/50 shadow-[0_0_16px_rgba(245,158,11,0.14)]'
                          : 'bg-[#141821] border-white/[0.05] hover:border-white/[0.15] hover:bg-[#181d28]'
                      }`}
                    >
                      <MachineIcon id={m.id} active={active} accent={accent} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-[12.5px] font-display font-bold truncate ${active ? 'text-amber-200' : 'text-slate-100'}`}>
                            {m.trName}
                          </span>
                          <span
                            className={`text-[9px] font-mono-tech px-1.5 py-0.5 rounded border shrink-0 ${
                              m.badge === 'Viral'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                                : 'bg-black/40 text-slate-400 border-white/[0.07]'
                            }`}
                          >
                            {m.tag}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{m.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 p-2.5 rounded-md bg-[#141821] border border-white/[0.06] space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-display uppercase tracking-wider text-amber-400">
                  <span>Hızlı Seed & Viral Tarayıcı</span>
                  <span className="font-mono-tech text-slate-300">SEED #{splitworks.seed}</span>
                </div>
                <button
                  onClick={onFindGoodSeed}
                  disabled={findingSeed}
                  className="w-full py-2 px-3 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-display font-bold text-[11.5px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  {findingSeed ? 'Seedler Taranıyor...' : 'Otomatik İyi Take Bul (6 Kontrol)'}
                </button>
                {seedReport && <p className="text-[10px] font-mono-tech text-emerald-300 leading-tight">{seedReport}</p>}
              </div>
            </div>
          )}

          {swTab === 'seed' && (
            <>
              <div className="space-y-2">
                <SectionLabel>Deterministik Seed Koşusu</SectionLabel>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    value={splitworks.seed}
                    onChange={(e) => setSplitworks((p) => ({ ...p, seed: Math.max(1, parseInt(e.target.value || '101', 10)) }))}
                    className="flex-1 bg-[#141821] border border-white/10 rounded px-2.5 py-1.5 text-[12px] font-mono-tech text-amber-200 outline-none focus:border-amber-400/60"
                  />
                  <button
                    onClick={() => {
                      const next = Math.floor(100 + Math.random() * 99000);
                      setSplitworks((p) => ({ ...p, seed: next }));
                      setTimeout(onResetSim, 0);
                    }}
                    className="px-2.5 rounded bg-[#181d28] border border-white/10 text-slate-200 hover:border-amber-400/50 cursor-pointer"
                    title="Rastgele Seed"
                  >
                    <Dices className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={onFindGoodSeed}
                  disabled={findingSeed}
                  className="w-full py-2 px-3 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 font-semibold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {findingSeed ? '6 Kontrol Test Ediliyor...' : 'En İyi Viral Seed’i Otomatik Bul'}
                </button>
                {seedReport && <p className="text-[10px] font-mono-tech text-emerald-300">{seedReport}</p>}
              </div>

              <div className="p-2.5 rounded-md bg-[#12161f] border border-white/[0.07]">
                <SectionLabel>Splitworks 6-Kontrol Durumu</SectionLabel>
                <CheckRow
                  label="1. İlk ezilme (0.1–1.6s)"
                  value={sc.firstCrushTime !== null ? `${sc.firstCrushTime.toFixed(2)}s` : 'Bekliyor'}
                  status={sc.firstCrushInWindow}
                />
                <CheckRow
                  label="2. 5 sn içinde 4+ top"
                  value={sc.ballsAt5s !== null ? `${sc.ballsAt5s} top` : `${telemetry.ballCount} top`}
                  status={sc.fourBallsBy5s}
                />
                <CheckRow
                  label="3. Maks. sessizlik ≤ 2.6s"
                  value={`${sc.maxSilence.toFixed(1)}s`}
                  status={sc.maxSilenceOk}
                />
                <CheckRow
                  label="4. Şanslı kaçış (sıkışıp kurtulma)"
                  value={`${sc.luckyEscapeCount} kez`}
                  status={sc.luckyEscape ? true : null}
                />
                <CheckRow
                  label="5. Halka patlama (14–30s)"
                  value={telemetry.burstTime !== null ? `${telemetry.burstTime.toFixed(1)}s` : 'Aktif'}
                  status={sc.burstInWindow}
                />
                <CheckRow
                  label="6. Hedefe ramak kala durma"
                  value={
                    telemetry.burstBallCount !== null
                      ? `${splitworks.targetQuestionCount - telemetry.burstBallCount} fark`
                      : `Hedef ${splitworks.targetQuestionCount}`
                  }
                  status={sc.stoppedShortOfTarget}
                />
              </div>

              <div className="space-y-2">
                <SectionLabel>Kanca Soru & Kanal Filigranı</SectionLabel>
                <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                  <span>Üstte soru ve canlı sayaç göster</span>
                  <input
                    type="checkbox"
                    checked={splitworks.showQuestion}
                    onChange={(e) => setSplitworks((p) => ({ ...p, showQuestion: e.target.checked }))}
                    className="accent-amber-400"
                  />
                </label>
                <input
                  type="text"
                  value={splitworks.questionTemplate}
                  onChange={(e) => setSplitworks((p) => ({ ...p, questionTemplate: e.target.value }))}
                  placeholder="{target} topa ulaşabilecek mi?"
                  className="w-full bg-[#141821] border border-white/10 rounded px-2.5 py-1.5 text-[11px] text-slate-200 outline-none focus:border-amber-400/60"
                />
                <SliderRow
                  label="Sorudaki Hedef Sayı"
                  valueLabel={`${splitworks.targetQuestionCount.toLocaleString('tr-TR')}`}
                  value={splitworks.targetQuestionCount}
                  min={100}
                  max={2100}
                  step={25}
                  accent={accent}
                  onChange={(v) => setSplitworks((p) => ({ ...p, targetQuestionCount: v }))}
                />
                <input
                  type="text"
                  value={splitworks.channelName}
                  onChange={(e) => setSplitworks((p) => ({ ...p, channelName: e.target.value }))}
                  placeholder="@kanaliniz"
                  className="w-full bg-[#141821] border border-white/10 rounded px-2.5 py-1.5 text-[11px] text-slate-200 outline-none focus:border-amber-400/60"
                />
                <input
                  type="text"
                  value={splitworks.customSubline}
                  onChange={(e) => setSplitworks((p) => ({ ...p, customSubline: e.target.value }))}
                  placeholder="Alt satır (opsiyonel)"
                  className="w-full bg-[#141821] border border-white/10 rounded px-2.5 py-1.5 text-[10.5px] text-slate-400 outline-none focus:border-amber-400/60"
                />
              </div>

              <div className="p-2.5 rounded-md bg-[#12161f] border border-white/[0.06] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-display uppercase tracking-wider text-slate-400">Hazır Sosyal Açıklama</span>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(cap.caption);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1600);
                    }}
                    className="flex items-center gap-1 text-[10px] text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copied ? 'Kopyalandı' : 'Kopyala'}
                  </button>
                </div>
                <p className="text-[10px] text-slate-300 leading-relaxed">{cap.caption}</p>
              </div>
            </>
          )}

          {swTab === 'style' && (
            <>
              <div className="space-y-3">
                <SectionLabel>Sanayi Fizik & Patlama Ayarları</SectionLabel>
                <SliderRow
                  label="Makine Hızı"
                  valueLabel={`${splitworks.machineSpeed.toFixed(2)}×`}
                  value={splitworks.machineSpeed}
                  min={0.45}
                  max={2.2}
                  step={0.05}
                  accent={accent}
                  onChange={(v) => setSplitworks((p) => ({ ...p, machineSpeed: v }))}
                />
                <SliderRow
                  label="Top Yarıçapı"
                  valueLabel={`${splitworks.ballRadius.toFixed(1)} px`}
                  value={splitworks.ballRadius}
                  min={5.5}
                  max={14}
                  step={0.5}
                  accent={accent}
                  onChange={(v) => setSplitworks((p) => ({ ...p, ballRadius: v }))}
                />
                <SliderRow
                  label="Bölünme Katsayısı"
                  valueLabel={`×${splitworks.splitCount}`}
                  value={splitworks.splitCount}
                  min={2}
                  max={4}
                  step={1}
                  accent={accent}
                  onChange={(v) => setSplitworks((p) => ({ ...p, splitCount: v }))}
                />
                <SliderRow
                  label="Yerçekimi"
                  valueLabel={`${Math.round(splitworks.gravity)} px/s²`}
                  value={splitworks.gravity}
                  min={180}
                  max={920}
                  step={20}
                  accent={accent}
                  onChange={(v) => setSplitworks((p) => ({ ...p, gravity: v }))}
                />
                <SliderRow
                  label="Halka Çelik Dayanımı"
                  valueLabel={`${Math.round(splitworks.ringStrength * 100)}%`}
                  value={splitworks.ringStrength}
                  min={0.55}
                  max={1.75}
                  step={0.05}
                  accent="#ef4444"
                  onChange={(v) => setSplitworks((p) => ({ ...p, ringStrength: v }))}
                />
              </div>

              <div>
                <SectionLabel>Makine Gövde Çeliği</SectionLabel>
                <div className="grid grid-cols-2 gap-1.5">
                  {RAM_MATERIALS.slice(0, 10).map((rm) => (
                    <button
                      key={rm.id}
                      onClick={() => setSplitworks((p) => ({ ...p, ramMaterial: rm.id }))}
                      className={`flex items-center gap-2 p-1.5 rounded border text-left cursor-pointer ${
                        splitworks.ramMaterial === rm.id
                          ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                          : 'bg-[#141821] border-white/[0.05] text-slate-300'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-[3px] shrink-0 border border-white/25"
                        style={{ background: `linear-gradient(135deg, ${rm.edge}, ${rm.primary}, ${rm.secondary})` }}
                      />
                      <span className="text-[10px] truncate">{rm.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <SectionLabel>Top Paleti & Stili</SectionLabel>
                <div className="grid grid-cols-2 gap-1.5 mb-2.5">
                  {(Object.keys(PALETTES) as PaletteId[]).slice(0, 8).map((pid) => {
                    const pal = PALETTES[pid];
                    return (
                      <button
                        key={pid}
                        onClick={() => setSplitworks((p) => ({ ...p, palette: pid }))}
                        className={`p-1.5 rounded border text-left cursor-pointer ${
                          splitworks.palette === pid ? 'bg-amber-500/15 border-amber-400/50' : 'bg-[#141821] border-white/[0.05]'
                        }`}
                      >
                        <div className="flex gap-0.5 mb-1">
                          {pal.colors.map((c, i) => (
                            <span key={i} className="h-2 flex-1 rounded-[2px]" style={{ background: c }} />
                          ))}
                        </div>
                        <span className="text-[9.5px] text-slate-300 truncate block">{pal.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {BALL_STYLES.slice(0, 9).map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setSplitworks((p) => ({ ...p, ballStyle: st.id }))}
                      className={`py-1.5 rounded text-[10px] border cursor-pointer ${
                        splitworks.ballStyle === st.id
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-[#141821] border-white/[0.05] text-slate-300'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <SectionLabel>Arka Plan & Ses</SectionLabel>
                <div className="grid grid-cols-3 gap-1 mb-2">
                  {BACKDROPS.map((bd) => (
                    <button
                      key={bd.id}
                      onClick={() => setSplitworks((p) => ({ ...p, backdrop: bd.id }))}
                      className={`flex items-center gap-1 p-1.5 rounded border text-[9.5px] cursor-pointer ${
                        splitworks.backdrop === bd.id
                          ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                          : 'border-white/[0.05] bg-[#141821] text-slate-300'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: bd.swatch }} />
                      <span className="truncate">{bd.label}</span>
                    </button>
                  ))}
                </div>
                <select
                  value={splitworks.popSound}
                  onChange={(e) => setSplitworks((p) => ({ ...p, popSound: e.target.value as SplitworksConfig['popSound'] }))}
                  className="w-full bg-[#141821] border border-white/10 rounded px-2.5 py-1.5 text-[11px] text-slate-200 outline-none"
                >
                  {POP_SOUNDS.map((ps) => (
                    <option key={ps.id} value={ps.id}>
                      Pop Sesi: {ps.label}
                    </option>
                  ))}
                </select>
                <label className="flex items-center justify-between mt-2 text-[11px] text-slate-300 cursor-pointer">
                  <span>Makine hidrolik darbe sesi</span>
                  <input
                    type="checkbox"
                    checked={splitworks.machineSounds}
                    onChange={(e) => setSplitworks((p) => ({ ...p, machineSounds: e.target.checked }))}
                    className="accent-amber-400"
                  />
                </label>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  /* ═══════════════════════ MODULE 3: THISISMYAI / TIML LABS ═══════════════════════ */
  const accent = '#fb7185';
  return (
    <div className="flex flex-col h-full bg-[#0e1117] border-r border-white/[0.07]">
      <div className="grid grid-cols-2 gap-1 p-2 bg-[#0a0c11] border-b border-white/[0.06] shrink-0">
        <button
          onClick={() => setTiml((p) => ({ ...p, mode: 'engine-lite' }))}
          className={`py-1.5 px-2 rounded text-[11px] font-semibold border cursor-pointer transition-all ${
            timl.mode === 'engine-lite'
              ? 'bg-rose-500/15 text-rose-300 border-rose-400/45'
              : 'text-slate-400 border-transparent hover:bg-white/[0.04]'
          }`}
        >
          Engine Lite (1.600)
        </button>
        <button
          onClick={() => setTiml((p) => ({ ...p, mode: 'pixel-me' }))}
          className={`py-1.5 px-2 rounded text-[11px] font-semibold border cursor-pointer transition-all ${
            timl.mode === 'pixel-me'
              ? 'bg-rose-500/15 text-rose-300 border-rose-400/45'
              : 'text-slate-400 border-transparent hover:bg-white/[0.04]'
          }`}
        >
          Pixel Me (1→1.024)
        </button>
      </div>

      <div className="flex-1 overflow-y-auto ind-scroll p-3 space-y-4">
        {timl.mode === 'engine-lite' ? (
          <>
            <div>
              <SectionLabel right={<span className="text-[10px] font-mono-tech text-rose-400">thisismyai.com</span>}>
                8 Parabolik Dalga Deseni
              </SectionLabel>
              <div className="grid grid-cols-1 gap-1.5">
                {TIML_PATTERNS.map((pt) => {
                  const active = timl.pattern === pt.id;
                  return (
                    <button
                      key={pt.id}
                      onClick={() => setTiml((p) => ({ ...p, pattern: pt.id }))}
                      className={`flex items-center gap-2.5 p-2 rounded-md text-left border transition-all cursor-pointer ${
                        active
                          ? 'bg-rose-500/[0.12] border-rose-400/50'
                          : 'bg-[#141821] border-white/[0.05] hover:border-white/15'
                      }`}
                    >
                      <MachineIcon id={pt.id} active={active} accent={accent} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className={`text-[12px] font-display font-bold truncate ${active ? 'text-rose-200' : 'text-slate-100'}`}>
                            {pt.trName}
                          </span>
                          <span className="text-[9px] font-mono-tech text-slate-400">{pt.name.slice(0, 2)}</span>
                        </div>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">{pt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <SectionLabel>Gerçek Yerçekimi & Tempo</SectionLabel>
              <SliderRow
                label="Bilye Sayısı"
                valueLabel={`${timl.marbleCount.toLocaleString('tr-TR')}`}
                value={timl.marbleCount}
                min={300}
                max={1600}
                step={50}
                accent={accent}
                onChange={(v) => setTiml((p) => ({ ...p, marbleCount: v }))}
              />
              <SliderRow
                label="Tempo (BPM)"
                valueLabel={`${timl.bpm} BPM`}
                value={timl.bpm}
                min={56}
                max={148}
                step={2}
                accent={accent}
                onChange={(v) => setTiml((p) => ({ ...p, bpm: v }))}
              />
              <SliderRow
                label="Yerçekimi (g)"
                valueLabel={`${timl.gravity.toFixed(2)} m/s²`}
                value={timl.gravity}
                min={3.5}
                max={18}
                step={0.1}
                accent={accent}
                onChange={(v) => setTiml((p) => ({ ...p, gravity: v }))}
              />
              <SliderRow
                label="Yaprak / Spiral Kol"
                valueLabel={`${timl.petals}`}
                value={timl.petals}
                min={2}
                max={12}
                step={1}
                accent={accent}
                onChange={(v) => setTiml((p) => ({ ...p, petals: v }))}
              />
              <SliderRow
                label="Kamera Eğimi"
                valueLabel={`${Math.round(timl.cameraTilt * 90)}°`}
                value={timl.cameraTilt}
                min={0.28}
                max={0.9}
                step={0.02}
                accent={accent}
                onChange={(v) => setTiml((p) => ({ ...p, cameraTilt: v }))}
              />
            </div>

            <div>
              <SectionLabel>Müzikal İniş Gamı</SectionLabel>
              <div className="grid grid-cols-2 gap-1.5">
                {TIML_SCALES.map((sc) => (
                  <button
                    key={sc.id}
                    onClick={() => setTiml((p) => ({ ...p, scale: sc.id }))}
                    className={`py-1.5 px-2 rounded text-[10.5px] border cursor-pointer ${
                      timl.scale === sc.id
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                        : 'bg-[#141821] border-white/[0.05] text-slate-300'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <SectionLabel>Renk Paleti</SectionLabel>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(PALETTES) as PaletteId[]).slice(0, 8).map((pid) => {
                  const pal = PALETTES[pid];
                  return (
                    <button
                      key={pid}
                      onClick={() => setTiml((p) => ({ ...p, palette: pid }))}
                      className={`p-1.5 rounded border text-left cursor-pointer ${
                        timl.palette === pid ? 'bg-rose-500/15 border-rose-400/50' : 'bg-[#141821] border-white/[0.05]'
                      }`}
                    >
                      <div className="flex gap-0.5 mb-1">
                        {pal.colors.map((c, i) => (
                          <span key={i} className="h-2 flex-1 rounded-[2px]" style={{ background: c }} />
                        ))}
                      </div>
                      <span className="text-[9.5px] text-slate-300 truncate block">{pal.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 text-[11px] text-slate-300 pt-1">
              <label className="flex items-center justify-between cursor-pointer">
                <span>Otomatik kamera dönüşü</span>
                <input
                  type="checkbox"
                  checked={timl.autoOrbit}
                  onChange={(e) => setTiml((p) => ({ ...p, autoOrbit: e.target.checked }))}
                  className="accent-rose-400"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Zemin gölgeleri & halkalar</span>
                <input
                  type="checkbox"
                  checked={timl.showShadows}
                  onChange={(e) => setTiml((p) => ({ ...p, showShadows: e.target.checked, showRipples: e.target.checked }))}
                  className="accent-rose-400"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-orange-300">14 sn sonunda platform patlasın</span>
                <input
                  type="checkbox"
                  checked={timl.loopOverflowBurst}
                  onChange={(e) => setTiml((p) => ({ ...p, loopOverflowBurst: e.target.checked }))}
                  className="accent-orange-400"
                />
              </label>
            </div>
          </>
        ) : (
          <>
            <div className="p-2.5 rounded-md bg-rose-500/[0.08] border border-rose-400/25 text-[10.5px] text-rose-100/90 leading-snug">
              Tek bir bilye her sıçramada <strong>ikiye bölünür</strong>. 10. sıçrama sonunda tam <strong>1.024 bilye (32×32)</strong> seçtiğiniz şekli, baş harfi veya yüklediğiniz fotoğrafı çizer.
            </div>

            {/* 1 -> 1024 step strip */}
            <div className="grid grid-cols-6 gap-1">
              {[1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024].map((cnt, i) => {
                const active = (telemetry.timlBounce ?? 0) >= i;
                return (
                  <div
                    key={cnt}
                    className={`py-1 rounded text-center font-mono-tech text-[9.5px] border ${
                      active
                        ? 'bg-rose-500/25 border-rose-400/50 text-rose-200 font-bold'
                        : 'bg-[#141821] border-white/[0.05] text-slate-500'
                    }`}
                  >
                    {cnt}
                  </div>
                );
              })}
            </div>

            <div>
              <SectionLabel>32×32 Portre Şekli</SectionLabel>
              <div className="grid grid-cols-2 gap-1.5">
                {PIXEL_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    onClick={() => {
                      if (pr.id === 'upload') {
                        pixelImgRef.current?.click();
                      } else {
                        setTiml((p) => ({ ...p, pixelPreset: pr.id }));
                        setTimeout(onResetSim, 0);
                      }
                    }}
                    className={`py-2 px-2.5 rounded text-[11px] font-medium border cursor-pointer transition-all ${
                      timl.pixelPreset === pr.id
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                        : 'bg-[#141821] border-white/[0.05] text-slate-300 hover:border-white/15'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
              <input
                ref={pixelImgRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleFile(e, (url) => {
                    setTiml((p) => ({ ...p, pixelImageUrl: url, pixelPreset: 'upload' }));
                    setTimeout(onResetSim, 50);
                  })
                }
              />
            </div>

            {timl.pixelPreset === 'initials' && (
              <div>
                <SectionLabel>Özel Baş Harf (1–3 Karakter)</SectionLabel>
                <input
                  type="text"
                  maxLength={3}
                  value={timl.pixelInitials}
                  onChange={(e) => setTiml((p) => ({ ...p, pixelInitials: e.target.value.toUpperCase() }))}
                  className="w-full bg-[#141821] border border-white/15 rounded px-3 py-2 text-center text-[18px] font-display font-bold tracking-[0.25em] text-rose-200 outline-none focus:border-rose-400"
                />
              </div>
            )}

            <SliderRow
              label="Sıçrama Temposu"
              valueLabel={`${timl.pixelBounceBpm} BPM`}
              value={timl.pixelBounceBpm}
              min={50}
              max={150}
              step={5}
              accent={accent}
              onChange={(v) => setTiml((p) => ({ ...p, pixelBounceBpm: v }))}
            />

            <div>
              <SectionLabel>Bilye Renk Paleti</SectionLabel>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(PALETTES) as PaletteId[]).slice(0, 8).map((pid) => {
                  const pal = PALETTES[pid];
                  return (
                    <button
                      key={pid}
                      onClick={() => setTiml((p) => ({ ...p, pixelPalette: pid }))}
                      className={`p-1.5 rounded border text-left cursor-pointer ${
                        timl.pixelPalette === pid ? 'bg-rose-500/15 border-rose-400/50' : 'bg-[#141821] border-white/[0.05]'
                      }`}
                    >
                      <div className="flex gap-0.5 mb-1">
                        {pal.colors.map((c, i) => (
                          <span key={i} className="h-2 flex-1 rounded-[2px]" style={{ background: c }} />
                        ))}
                      </div>
                      <span className="text-[9.5px] text-slate-300 truncate block">{pal.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
