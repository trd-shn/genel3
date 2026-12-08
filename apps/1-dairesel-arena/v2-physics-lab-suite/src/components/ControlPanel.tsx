import React, { useRef, useState } from 'react';
import {
  Check,
  CircleDot,
  Cog,
  Copy,
  Dices,
  Flame,
  Hexagon,
  ImagePlus,
  Play,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ARENA_SHAPES,
  BACKDROPS,
  BALL_STYLES,
  COLOR_THEMES,
  CRUSH_EFFECTS,
  MACHINES,
  POP_SOUNDS,
  RAM_STYLES,
  SPLITWORKS_MACHINES,
} from '../sim/catalog';
import { MachineId, PopSoundId, SimConfig, SimTelemetry } from '../sim/types';
import { ArenaShapeIcon, MachineSchematic } from './Schematics';

type TabId = 'machines' | 'balls' | 'arena' | 'fx';

interface ControlPanelProps {
  source: 'nexusboxlab' | 'splitworks';
  config: SimConfig;
  telemetry: SimTelemetry;
  onChange: (patch: Partial<SimConfig>) => void;
  onSelectMachine: (id: MachineId, applyRecommended: boolean) => void;
  onRerollSeed?: () => void;
  onPreviewSound: (sound: PopSoundId) => void;
  onCloseMobile?: () => void;
}

const SliderRow: React.FC<{
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
}> = ({ label, valueText, min, max, step, value, onChange, hint }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-300 font-medium">{label}</span>
      <span className="font-mono-tech text-amber-300 font-semibold">{valueText}</span>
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
    {hint && <div className="text-[10px] text-slate-500 leading-snug">{hint}</div>}
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  sub?: string;
}> = ({ label, checked, onChange, sub }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-[#0c0f15] border border-[#222a37] hover:border-[#344054] transition-colors text-left cursor-pointer"
  >
    <div className="min-w-0">
      <div className="text-[11px] font-medium text-slate-200">{label}</div>
      {sub && <div className="text-[9.5px] text-slate-500 leading-tight mt-0.5">{sub}</div>}
    </div>
    <span
      className={`w-8 h-4.5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? 'bg-amber-500 justify-end' : 'bg-[#262f3e] justify-start'
      }`}
    >
      <span className="w-3.5 h-3.5 rounded-full bg-white shadow" />
    </span>
  </button>
);

const SectionTitle: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({ children, right }) => (
  <div className="flex items-center justify-between pt-2 pb-1 border-b border-[#1e2531]">
    <h3 className="font-display text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400">
      {children}
    </h3>
    {right}
  </div>
);

export const ControlPanel: React.FC<ControlPanelProps> = ({
  source,
  config,
  telemetry,
  onChange,
  onSelectMachine,
  onRerollSeed,
  onPreviewSound,
  onCloseMobile,
}) => {
  const [tab, setTab] = useState<TabId>('machines');
  const [swPack, setSwPack] = useState<'all' | 'core' | 'viral' | 'hits'>('all');
  const [copied, setCopied] = useState(false);
  const ballFileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);

  const isSw = source === 'splitworks';
  const catalogList = isSw ? SPLITWORKS_MACHINES : MACHINES;
  const visibleMachines =
    isSw && swPack !== 'all' ? catalogList.filter((m) => m.pack === swPack) : catalogList;
  const activeMachine = catalogList.find((m) => m.id === config.machineId) ?? catalogList[0];

  const handleCopyCaption = () => {
    const q = config.hookQuestion.trim() || `${config.hookTargetCount} topa ulaşabilir mi?`;
    const caption = `${q} (${activeMachine.name} • Seed #${config.seed}) #oddlysatisfying #satisfying #physics #simulation #hydraulicpress #satisfyingvideos`;
    navigator.clipboard?.writeText(caption).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleImageUpload = (file: File | undefined, key: 'customBallImage' | 'customBackdropImage') => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;
      if (key === 'customBallImage') {
        onChange({ customBallImage: dataUrl, ballStyle: 'custom-image' });
      } else {
        onChange({ customBackdropImage: dataUrl, backdrop: 'custom-image' });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <aside className="w-[336px] max-w-[90vw] h-full flex flex-col bg-[#11151d] border-r border-[#232b38] select-none shrink-0">
      {/* Segmented Operator Tabs */}
      <div className="p-2 bg-[#0d1016] border-b border-[#222a37] flex items-center gap-1">
        {(
          [
            { id: 'machines', label: 'Makineler', icon: Cog },
            { id: 'balls', label: 'Toplar', icon: CircleDot },
            { id: 'arena', label: 'Arena', icon: Hexagon },
            { id: 'fx', label: 'Efekt & Ses', icon: Sparkles },
          ] as { id: TabId; label: string; icon: React.FC<{ className?: string }> }[]
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 py-1.5 px-1 rounded text-[11px] font-display font-semibold tracking-wide flex flex-col items-center gap-0.5 border transition-all cursor-pointer ${
                active
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 shadow-[inset_0_1px_0_rgba(251,191,36,0.2)]'
                  : 'bg-[#141922] border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#1a202c]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded bg-[#171d27]"
            title="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Live Scrollable Inspector Content */}
      <div className="flex-1 overflow-y-auto ind-scroll p-3 space-y-3.5">
        {/* ======================== TAB 1: MACHINES ======================== */}
        {tab === 'machines' && (
          <>
            {/* Active Machine Info Card */}
            <div
              className={`rounded-md bg-[#0b0e14] border p-2.5 relative overflow-hidden ${
                isSw ? 'border-orange-500/35' : 'border-amber-500/30'
              }`}
            >
              <div
                className={`h-1 w-full absolute top-0 left-0 opacity-75 ${
                  isSw ? 'hazard-stripe-red' : 'hazard-stripe'
                }`}
              />
              <div className="pt-1 flex items-start justify-between gap-2">
                <div>
                  <div className="font-display font-bold text-[13px] text-white flex items-center gap-1.5">
                    {activeMachine.name}
                    <span
                      className={`text-[9px] font-mono-tech px-1.5 py-0.5 rounded ${
                        isSw ? 'bg-orange-500/20 text-orange-300' : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {activeMachine.badge}
                    </span>
                  </div>
                  <div className={`text-[11px] font-medium ${isSw ? 'text-orange-200/80' : 'text-amber-200/80'}`}>
                    {activeMachine.trTitle}
                  </div>
                </div>
                <span className="text-[9.5px] font-mono-tech text-slate-500">{activeMachine.serialCode}</span>
              </div>
              <p className="text-[10.5px] text-slate-400 mt-1.5 leading-snug">{activeMachine.crushRule}</p>
            </div>

            {isSw && (
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'all', label: 'Tümü (18)' },
                    { id: 'core', label: 'Kit (8)' },
                    { id: 'viral', label: 'Viral (5)' },
                    { id: 'hits', label: 'Hits (5)' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSwPack(p.id)}
                    className={`py-1 rounded text-[9.5px] font-semibold border transition-colors cursor-pointer ${
                      swPack === p.id
                        ? 'bg-orange-500/20 border-orange-400 text-orange-200'
                        : 'bg-[#0c0f15] border-[#212936] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}

            <SectionTitle
              right={
                <span className="text-[10px] font-mono-tech text-slate-500">
                  {catalogList.length} / {catalogList.length} AKTİF
                </span>
              }
            >
              {isSw ? '1 Ball vs a Machine' : 'Ezme Makineleri'}
            </SectionTitle>

            <div className="grid grid-cols-2 gap-1.5">
              {visibleMachines.map((m) => {
                const isActive = m.id === config.machineId;
                return (
                  <button
                    key={m.id}
                    onClick={() => onSelectMachine(m.id, true)}
                    className={`p-2 rounded-md border text-left flex items-center gap-2 transition-all cursor-pointer group ${
                      isActive
                        ? isSw
                          ? 'bg-orange-500/12 border-orange-400/75 shadow-[0_0_12px_rgba(249,115,22,0.16)]'
                          : 'bg-amber-500/12 border-amber-400/70 shadow-[0_0_12px_rgba(245,158,11,0.14)]'
                        : 'bg-[#0d1118] border-[#212936] hover:border-[#3b475c] hover:bg-[#141a24]'
                    }`}
                  >
                    <MachineSchematic id={m.id} active={isActive} tone={isSw ? 'orange' : 'amber'} />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`font-display font-semibold text-[11.5px] leading-tight truncate ${
                          isActive
                            ? isSw
                              ? 'text-orange-300'
                              : 'text-amber-300'
                            : 'text-slate-200 group-hover:text-white'
                        }`}
                      >
                        {m.name}
                      </div>
                      <div className="text-[9.5px] text-slate-500 truncate mt-0.5">{m.trTitle}</div>
                      <div className="text-[8.5px] font-mono-tech text-slate-500 mt-0.5">{m.badge}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {isSw && (
              <>
                <SectionTitle right={<span className="text-[9.5px] font-mono-tech text-orange-300">RULE 10</span>}>
                  Seed & Viral Video Başlığı
                </SectionTitle>
                <div className="bg-[#0c0f15] border border-orange-500/25 rounded-md p-2.5 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1">
                      <label className="text-[10px] font-mono-tech text-slate-400 block mb-0.5">
                        TOHUM (SEED)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={999999}
                        value={config.seed}
                        onChange={(e) => onChange({ seed: Math.max(1, parseInt(e.target.value, 10) || 101), useSeed: true })}
                        className="w-full px-2 py-1 rounded bg-[#141923] border border-[#2b3546] focus:border-orange-400 outline-none font-mono-tech text-[11.5px] text-orange-200"
                      />
                    </div>
                    <button
                      onClick={onRerollSeed}
                      className="mt-4 px-2.5 py-1.5 rounded bg-orange-500/20 hover:bg-orange-500/30 border border-orange-400/50 text-orange-200 text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
                      title="Yeni deterministik seed üret ve sıfırla"
                    >
                      <Dices className="w-3.5 h-3.5" />
                      <span>Yeni</span>
                    </button>
                  </div>

                  <ToggleRow
                    label="Üst Soru & Hedef Sayaç"
                    sub="Splitworks tarzı viral soru + canlı sayı + fark özeti"
                    checked={config.showHookBanner}
                    onChange={(v) => onChange({ showHookBanner: v })}
                  />

                  {config.showHookBanner && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        maxLength={54}
                        value={config.hookQuestion}
                        onChange={(e) => onChange({ hookQuestion: e.target.value })}
                        placeholder="Örn: 350 topa ulaşabilir mi?"
                        className="w-full px-2.5 py-1.5 rounded bg-[#141923] border border-[#2b3546] focus:border-orange-400 outline-none text-[11px] text-white"
                      />
                      <SliderRow
                        label="Soru Hedef Sayısı"
                        valueText={`${config.hookTargetCount} top`}
                        min={80}
                        max={1200}
                        step={10}
                        value={config.hookTargetCount}
                        onChange={(v) => onChange({ hookTargetCount: v })}
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={28}
                      value={config.channelWatermark}
                      onChange={(e) => onChange({ channelWatermark: e.target.value })}
                      placeholder="@kanalim (filigran)"
                      className="flex-1 px-2 py-1 rounded bg-[#141923] border border-[#2b3546] focus:border-orange-400 outline-none font-mono-tech text-[10.5px] text-slate-200"
                    />
                    <button
                      onClick={handleCopyCaption}
                      className="px-2 py-1 rounded bg-[#18202c] hover:bg-[#222d3e] border border-[#324056] text-[10px] text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
                      title="TikTok / Reels / Shorts açıklamasını ve hashtagleri kopyala"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copied ? 'Kopyalandı' : 'Caption'}</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            <SectionTitle>Makine Kinematiği</SectionTitle>

            <SliderRow
              label="Makine Hızı"
              valueText={`${config.machineSpeed.toFixed(2)}×`}
              min={0.35}
              max={2.4}
              step={0.05}
              value={config.machineSpeed}
              onChange={(v) => onChange({ machineSpeed: v })}
            />

            <ToggleRow
              label="Kademeli Hızlanma"
              sub="Süre ilerledikçe makine otomatik devir artırır"
              checked={config.speedRampUp}
              onChange={(v) => onChange({ speedRampUp: v })}
            />

            <div className="grid grid-cols-2 gap-1.5">
              <ToggleRow
                label="Uyarı Şeridi"
                checked={config.showHazardStripes}
                onChange={(v) => onChange({ showHazardStripes: v })}
              />
              <ToggleRow
                label="Hidrolik Gövde"
                checked={config.showHydraulics}
                onChange={(v) => onChange({ showHydraulics: v })}
              />
            </div>

            <SectionTitle right={<span className="text-[10px] font-mono-tech text-slate-500">18 STİL</span>}>
              Piston & Çelik Malzemesi
            </SectionTitle>

            <div className="grid grid-cols-3 gap-1.5">
              {RAM_STYLES.map((s) => {
                const active = s.id === config.ramStyle;
                return (
                  <button
                    key={s.id}
                    onClick={() => onChange({ ramStyle: s.id })}
                    className={`p-1.5 rounded border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/12'
                        : 'border-[#212936] bg-[#0c0f15] hover:border-[#39465b]'
                    }`}
                  >
                    <div
                      className="h-4 w-full rounded-sm mb-1 border border-white/15"
                      style={{
                        background:
                          s.pattern === 'hazard'
                            ? 'repeating-linear-gradient(-45deg,#eab308,#eab308 4px,#15181d 4px,#15181d 8px)'
                            : `linear-gradient(135deg, ${s.light} 0%, ${s.base} 50%, ${s.dark} 100%)`,
                        boxShadow: s.neonGlow ? `0 0 8px ${s.neonGlow}` : undefined,
                      }}
                    />
                    <div className="text-[9.5px] text-slate-300 truncate leading-tight">{s.name}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ======================== TAB 2: BALLS ======================== */}
        {tab === 'balls' && (
          <>
            {/* Strict True-Compression Rule Indicator */}
            <div className="rounded-md bg-emerald-950/30 border border-emerald-500/35 p-2.5 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-[10px] text-emerald-200/90 leading-snug">
                <span className="font-semibold text-emerald-300">Sıkışma Kuralı Aktif:</span> Toplar havada, tek
                duvarda veya tek çene darbesinde <span className="underline">asla patlamaz</span>. Sadece iki farklı
                katı yüzey arasında karşıt kuvvetle fiziksel olarak yassılaştığında çoğalır.
              </div>
            </div>

            <SectionTitle>Çoğalma & Fizik Kuralları</SectionTitle>

            <div className="space-y-3 bg-[#0c0f15] border border-[#202835] rounded-md p-2.5">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="text-slate-300 font-medium">Ezilme Kopya Sayısı</span>
                  <span className="font-mono-tech text-amber-300 font-bold">1 → ×{config.splitCount}</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      onClick={() => onChange({ splitCount: n })}
                      className={`py-1 rounded font-mono-tech text-[11px] font-bold border transition-colors cursor-pointer ${
                        config.splitCount === n
                          ? 'bg-amber-500 text-[#0e1116] border-amber-300'
                          : 'bg-[#141923] text-slate-300 border-[#283243] hover:border-slate-500'
                      }`}
                    >
                      ×{n}
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                label="Başlangıç Top Sayısı"
                valueText={`${config.initialBalls} top`}
                min={1}
                max={15}
                step={1}
                value={config.initialBalls}
                onChange={(v) => onChange({ initialBalls: v })}
              />

              <SliderRow
                label="Top Yarıçapı (Boyut)"
                valueText={`${config.ballRadius} px`}
                min={8}
                max={24}
                step={1}
                value={config.ballRadius}
                onChange={(v) => onChange({ ballRadius: v })}
              />

              <SliderRow
                label="Top Hızı"
                valueText={`${config.ballSpeed} px/s`}
                min={100}
                max={520}
                step={10}
                value={config.ballSpeed}
                onChange={(v) => onChange({ ballSpeed: v })}
              />

              <SliderRow
                label="Yerçekimi"
                valueText={config.gravity === 0 ? '0 (Sıfır G)' : `${config.gravity} px/s²`}
                min={0}
                max={650}
                step={20}
                value={config.gravity}
                onChange={(v) => onChange({ gravity: v })}
              />

              <SliderRow
                label="Sekme (Esneklik)"
                valueText={`${Math.round(config.restitution * 100)}%`}
                min={0.5}
                max={1.02}
                step={0.02}
                value={config.restitution}
                onChange={(v) => onChange({ restitution: v })}
              />

              <SliderRow
                label="Sıkışma Patlama Eşiği"
                valueText={`%${Math.round(config.ballCrushHardness * 100)} ezilme`}
                min={0.28}
                max={0.56}
                step={0.02}
                value={config.ballCrushHardness}
                onChange={(v) => onChange({ ballCrushHardness: v })}
                hint="Yükseldikçe toplar patlamadan önce çeneler arasında daha fazla yassılaşır."
              />

              <ToggleRow
                label="Sıkışma Vektörlerini Göster"
                sub="Canlı karşıt basınç oklarını top üstünde incele"
                checked={config.showPinchOverlay}
                onChange={(v) => onChange({ showPinchOverlay: v })}
              />
            </div>

            <SectionTitle right={<span className="text-[10px] font-mono-tech text-slate-500">12 STİL</span>}>
              Top Yüzey Stili
            </SectionTitle>

            <div className="grid grid-cols-3 gap-1.5">
              {BALL_STYLES.map((st) => {
                const active = config.ballStyle === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => onChange({ ballStyle: st.id })}
                    className={`py-1.5 px-2 rounded border text-[10.5px] font-medium transition-all cursor-pointer truncate ${
                      active
                        ? 'bg-amber-500/18 border-amber-400 text-amber-200'
                        : 'bg-[#0c0f15] border-[#212936] text-slate-300 hover:border-[#3b475c]'
                    }`}
                  >
                    {st.name}
                  </button>
                );
              })}
            </div>

            {/* Custom Photo Upload on Balls (NexusBoxLab Signature Feature!) */}
            <div className="rounded-md bg-[#0c0f15] border border-[#222a37] p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {config.customBallImage ? (
                  <img
                    src={config.customBallImage}
                    alt="Top resmi"
                    className="w-8 h-8 rounded-full object-cover border border-amber-400/60 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#18202c] border border-dashed border-slate-600 flex items-center justify-center shrink-0">
                    <ImagePlus className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-200 truncate">Toplara Fotoğraf / Logo</div>
                  <div className="text-[9.5px] text-slate-500">PNG / JPG yükle</div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <input
                  ref={ballFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e.target.files?.[0], 'customBallImage')}
                />
                <button
                  onClick={() => ballFileRef.current?.click()}
                  className="px-2 py-1 rounded text-[10px] font-semibold bg-[#1b2330] hover:bg-[#253042] border border-[#344156] text-slate-200 cursor-pointer"
                >
                  Seç
                </button>
                {config.customBallImage && (
                  <button
                    onClick={() => onChange({ customBallImage: null, ballStyle: 'glossy' })}
                    className="p-1 rounded bg-red-950/50 border border-red-800/60 text-red-400 hover:text-red-300 cursor-pointer"
                    title="Kaldır"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <SectionTitle right={<span className="text-[10px] font-mono-tech text-slate-500">12 PALET</span>}>
              Renk Teması
            </SectionTitle>

            <div className="grid grid-cols-2 gap-1.5">
              {COLOR_THEMES.map((th) => {
                const active = config.colorTheme === th.id;
                return (
                  <button
                    key={th.id}
                    onClick={() => onChange({ colorTheme: th.id })}
                    className={`p-1.5 rounded border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-500/12 border-amber-400'
                        : 'bg-[#0c0f15] border-[#212936] hover:border-[#3b475c]'
                    }`}
                  >
                    <div className="flex h-2.5 rounded-sm overflow-hidden mb-1">
                      {th.colors.map((c, idx) => (
                        <span key={idx} className="flex-1" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">{th.name}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ======================== TAB 3: ARENA & BURST ======================== */}
        {tab === 'arena' && (
          <>
            <SectionTitle
              right={
                <span className="text-[10px] font-mono-tech text-red-400 flex items-center gap-1">
                  <Flame className="w-3 h-3" /> SAĞLAMLIK %{telemetry.integrityPercent}
                </span>
              }
            >
              Platform Patlama Kuralı
            </SectionTitle>

            <div className="bg-[#0c0f15] border border-[#222a37] rounded-md p-2.5 space-y-3">
              {/* Integrity Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-mono-tech">
                  <span className="text-slate-400">HAZNE BASINÇ / DOLULUK</span>
                  <span className={telemetry.breached ? 'text-red-400 font-bold' : 'text-amber-300'}>
                    {telemetry.breached ? 'PARÇALANDI' : `${telemetry.fillPercent.toFixed(0)}% / ${telemetry.pressureBar} BAR`}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#171c25] border border-[#2a3342] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      telemetry.breached
                        ? 'bg-red-600'
                        : telemetry.fillPercent > config.burstFillPercent * 0.8
                        ? 'bg-gradient-to-r from-amber-500 to-red-500'
                        : 'bg-gradient-to-r from-emerald-500 to-amber-400'
                    }`}
                    style={{
                      width: `${Math.min(100, (telemetry.fillPercent / Math.max(40, config.burstFillPercent)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'pressure', label: 'Basınç (Oto)' },
                    { id: 'count', label: 'Top Sayısı' },
                    { id: 'time', label: 'Süre (sn)' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onChange({ burstMode: m.id })}
                    className={`py-1.5 rounded text-[10.5px] font-semibold border transition-colors cursor-pointer ${
                      config.burstMode === m.id
                        ? 'bg-red-500/20 border-red-400 text-red-200'
                        : 'bg-[#141923] border-[#273041] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {config.burstMode === 'pressure' && (
                <SliderRow
                  label="Doluluk Patlama Eşiği"
                  valueText={`%${config.burstFillPercent}`}
                  min={48}
                  max={86}
                  step={2}
                  value={config.burstFillPercent}
                  onChange={(v) => onChange({ burstFillPercent: v })}
                  hint="Toplar platforma sığmayıp bu doluluğa ulaşınca çelik gövde çatlar, buhar sızdırır ve patlar!"
                />
              )}

              {config.burstMode === 'count' && (
                <SliderRow
                  label="Patlama Top Limiti"
                  valueText={`${config.burstBallCount} top`}
                  min={40}
                  max={900}
                  step={10}
                  value={config.burstBallCount}
                  onChange={(v) => onChange({ burstBallCount: v })}
                />
              )}

              {config.burstMode === 'time' && (
                <SliderRow
                  label="Patlama Süresi"
                  valueText={`${config.burstTimeSeconds} sn`}
                  min={10}
                  max={90}
                  step={2}
                  value={config.burstTimeSeconds}
                  onChange={(v) => onChange({ burstTimeSeconds: v })}
                />
              )}

              <ToggleRow
                label="Patlama Sonrası Oto-Başlat"
                sub={`${config.autoRestartDelay.toFixed(1)} saniye sonra yeni tur başlatır`}
                checked={config.autoRestart}
                onChange={(v) => onChange({ autoRestart: v })}
              />
            </div>

            <SectionTitle right={<span className="text-[10px] font-mono-tech text-slate-500">19 ŞEKİL</span>}>
              Arena Şekli
            </SectionTitle>

            <div className="grid grid-cols-4 gap-1.5">
              {ARENA_SHAPES.map((sh) => {
                const active = config.arenaShape === sh.id;
                return (
                  <button
                    key={sh.id}
                    onClick={() => onChange({ arenaShape: sh.id })}
                    className={`py-1.5 px-1 rounded border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                        : 'bg-[#0c0f15] border-[#212936] text-slate-400 hover:text-slate-200 hover:border-[#39465b]'
                    }`}
                  >
                    <ArenaShapeIcon shape={sh.id} active={active} />
                    <span className="text-[9px] truncate max-w-full">{sh.name}</span>
                  </button>
                );
              })}
            </div>

            <SliderRow
              label="Arena Boyutu"
              valueText={`${Math.round(config.arenaScale * 100)}%`}
              min={0.78}
              max={1.08}
              step={0.02}
              value={config.arenaScale}
              onChange={(v) => onChange({ arenaScale: v })}
            />

            <SectionTitle>Hazne Çerçeve Malzemesi</SectionTitle>
            <div className="grid grid-cols-3 gap-1.5">
              {RAM_STYLES.slice(0, 12).map((s) => {
                const active = s.id === config.arenaStyle;
                return (
                  <button
                    key={s.id}
                    onClick={() => onChange({ arenaStyle: s.id })}
                    className={`p-1.5 rounded border text-left transition-all cursor-pointer ${
                      active ? 'border-amber-400 bg-amber-500/12' : 'border-[#212936] bg-[#0c0f15] hover:border-[#39465b]'
                    }`}
                  >
                    <div
                      className="h-3 w-full rounded-sm mb-1 border border-white/15"
                      style={{
                        background:
                          s.pattern === 'hazard'
                            ? 'repeating-linear-gradient(-45deg,#eab308,#eab308 4px,#15181d 4px,#15181d 8px)'
                            : `linear-gradient(135deg, ${s.light} 0%, ${s.base} 50%, ${s.dark} 100%)`,
                      }}
                    />
                    <div className="text-[9px] text-slate-300 truncate">{s.name}</div>
                  </button>
                );
              })}
              {RAM_STYLES.slice(12).map((s) => {
                const active = s.id === config.arenaStyle;
                return (
                  <button
                    key={s.id}
                    onClick={() => onChange({ arenaStyle: s.id })}
                    className={`p-1.5 rounded border text-left transition-all cursor-pointer ${
                      active ? 'border-amber-400 bg-amber-500/12' : 'border-[#212936] bg-[#0c0f15] hover:border-[#39465b]'
                    }`}
                  >
                    <div
                      className="h-3 w-full rounded-sm mb-1 border border-white/15"
                      style={{ background: `linear-gradient(135deg, ${s.light} 0%, ${s.base} 50%, ${s.dark} 100%)` }}
                    />
                    <div className="text-[9px] text-slate-300 truncate">{s.name}</div>
                  </button>
                );
              })}
            </div>

            <SectionTitle>Atölye Arkaplanı</SectionTitle>
            <div className="grid grid-cols-2 gap-1.5">
              {BACKDROPS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => onChange({ backdrop: b.id })}
                  className={`py-1.5 px-2 rounded border text-[10.5px] text-left transition-colors cursor-pointer ${
                    config.backdrop === b.id
                      ? 'bg-amber-500/16 border-amber-400 text-amber-200'
                      : 'bg-[#0c0f15] border-[#212936] text-slate-300 hover:border-[#3b475c]'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>

            {/* Custom Backdrop Upload */}
            <div className="rounded-md bg-[#0c0f15] border border-[#222a37] p-2 flex items-center justify-between gap-2">
              <div className="text-[10.5px] text-slate-300 truncate">Özel Arkaplan Görseli / Logo</div>
              <div className="flex items-center gap-1">
                <input
                  ref={bgFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e.target.files?.[0], 'customBackdropImage')}
                />
                <button
                  onClick={() => bgFileRef.current?.click()}
                  className="px-2 py-1 rounded text-[10px] font-semibold bg-[#1b2330] border border-[#344156] text-slate-200 cursor-pointer"
                >
                  Yükle
                </button>
                {config.customBackdropImage && (
                  <button
                    onClick={() => onChange({ customBackdropImage: null, backdrop: 'workshop-steel' })}
                    className="p-1 rounded bg-red-950/50 border border-red-800/60 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {/* ======================== TAB 4: FX & SOUND ======================== */}
        {tab === 'fx' && (
          <>
            <SectionTitle right={<span className="text-[10px] font-mono-tech text-slate-500">13 EFEKT</span>}>
              Ezilme Parçacık Efekti
            </SectionTitle>
            <div className="grid grid-cols-3 gap-1.5">
              {CRUSH_EFFECTS.map((fx) => {
                const active = config.crushEffect === fx.id;
                return (
                  <button
                    key={fx.id}
                    onClick={() => onChange({ crushEffect: fx.id })}
                    className={`py-1.5 px-1.5 rounded border text-[10px] font-medium transition-all cursor-pointer truncate ${
                      active
                        ? 'bg-amber-500/18 border-amber-400 text-amber-200'
                        : 'bg-[#0c0f15] border-[#212936] text-slate-300 hover:border-[#3b475c]'
                    }`}
                  >
                    {fx.name}
                  </button>
                );
              })}
            </div>

            <SectionTitle right={<span className="text-[10px] font-mono-tech text-slate-500">14 SES</span>}>
              Top Patlama Sesi (ASMR)
            </SectionTitle>
            <div className="grid grid-cols-2 gap-1.5">
              {POP_SOUNDS.map((snd) => {
                const active = config.popSound === snd.id;
                return (
                  <button
                    key={snd.id}
                    onClick={() => {
                      onChange({ popSound: snd.id });
                      onPreviewSound(snd.id);
                    }}
                    className={`py-1.5 px-2 rounded border text-[10.5px] flex items-center justify-between gap-1 transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-500/18 border-amber-400 text-amber-200'
                        : 'bg-[#0c0f15] border-[#212936] text-slate-300 hover:border-[#3b475c]'
                    }`}
                  >
                    <span className="truncate">{snd.name}</span>
                    <Play className="w-2.5 h-2.5 opacity-60 shrink-0" />
                  </button>
                );
              })}
            </div>

            <SectionTitle>Ses Mikseri</SectionTitle>
            <div className="bg-[#0c0f15] border border-[#222a37] rounded-md p-2.5 space-y-2.5">
              <ToggleRow
                label="Ana Ses"
                checked={config.soundEnabled}
                onChange={(v) => onChange({ soundEnabled: v })}
              />
              <ToggleRow
                label="Sanayi Makine Sesleri"
                sub="Hidrolik çene darbesi, hava tahliye, çatlak ve patlama"
                checked={config.machineSounds}
                onChange={(v) => onChange({ machineSounds: v })}
              />
              <SliderRow
                label="Ses Seviyesi"
                valueText={`${Math.round(config.soundVolume * 100)}%`}
                min={0}
                max={1}
                step={0.05}
                value={config.soundVolume}
                onChange={(v) => onChange({ soundVolume: v })}
              />
            </div>

            <SectionTitle>Video & Gösterge</SectionTitle>
            <div className="bg-[#0c0f15] border border-[#222a37] rounded-md p-2.5 space-y-2.5">
              <ToggleRow
                label="Analog Manometre (BAR)"
                sub="Sağ üst köşedeki mekanik basınç göstergesi"
                checked={config.showAnalogGauge}
                onChange={(v) => onChange({ showAnalogGauge: v })}
              />
              <div className="space-y-1">
                <label className="text-[11px] text-slate-300 font-medium block">Video Başlığı (İsteğe Bağlı)</label>
                <input
                  type="text"
                  maxLength={48}
                  placeholder="Örn: Kaç topa kadar dayanır? 💥"
                  value={config.videoTitle}
                  onChange={(e) => onChange({ videoTitle: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#141923] border border-[#2b3546] focus:border-amber-400 outline-none text-[11.5px] text-white placeholder:text-slate-600"
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Subtle footer hint */}
      <div className="px-3 py-2 bg-[#0b0e14] border-t border-[#1f2633] text-[10px] font-mono-tech text-slate-500 flex items-center justify-between">
        <span>SAHNEYE TIKLA: +TOP</span>
        <span>[SPACE] • [R] • [ [ ]</span>
      </div>
    </aside>
  );
};
