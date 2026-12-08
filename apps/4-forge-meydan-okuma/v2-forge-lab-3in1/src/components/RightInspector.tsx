import React, { useRef, useState } from 'react';
import {
  BACKDROPS,
  BALL_SIZE_PRESETS,
  BALL_STYLES,
  CRUSH_EFFECTS,
  PALETTES,
  POP_SOUNDS,
  RAM_MATERIALS,
} from '../data/catalog';
import {
  BackdropId,
  BallSizePreset,
  BallStyleId,
  CrushEffectId,
  ModuleId,
  PaletteId,
  PopSoundId,
  RamMaterialId,
  SimConfig,
  TimlConfig,
} from '../types/studio';
import {
  Sliders,
  Palette,
  Film,
  Shuffle,
  ShieldCheck,
  Upload,
  Trash2,
  Video,
  Square,
  Copy,
  Check,
  X,
} from 'lucide-react';

interface RightInspectorProps {
  activeModule: ModuleId;
  simConfig: SimConfig;
  onChangeSim: (patch: Partial<SimConfig>, resetRequired?: boolean) => void;
  timlConfig: TimlConfig;
  onChangeTiml: (patch: Partial<TimlConfig>) => void;
  onRandomSeed: () => void;
  isRecording: boolean;
  onToggleRecord: () => void;
  onCloseMobile?: () => void;
}

const SliderRow: React.FC<{
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}> = ({ label, valueLabel, value, min, max, step, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[10.5px]">
      <span className="text-zinc-300 font-medium">{label}</span>
      <span className="font-mono-num text-amber-300 text-[10.5px]">{valueLabel}</span>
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
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  sub?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, sub, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-2 py-1.5 px-2 rounded bg-[#0b0e13] border border-white/[0.06] hover:border-white/12 transition-colors text-left cursor-pointer"
  >
    <div className="min-w-0">
      <div className="text-[11px] text-zinc-200 font-medium leading-tight">{label}</div>
      {sub && <div className="text-[9.5px] text-zinc-500 mt-0.5 leading-tight">{sub}</div>}
    </div>
    <div
      className={`w-8 h-4 rounded-full p-0.5 transition-colors shrink-0 ${
        checked ? 'bg-amber-500' : 'bg-zinc-700'
      }`}
    >
      <div
        className={`w-3 h-3 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </div>
  </button>
);

export const RightInspector: React.FC<RightInspectorProps> = ({
  activeModule,
  simConfig,
  onChangeSim,
  timlConfig,
  onChangeTiml,
  onRandomSeed,
  isRecording,
  onToggleRecord,
  onCloseMobile,
}) => {
  const [tab, setTab] = useState<'physics' | 'visual' | 'viral'>('physics');
  const [copied, setCopied] = useState(false);
  const ballImgRef = useRef<HTMLInputElement>(null);
  const bgImgRef = useRef<HTMLInputElement>(null);

  const handleImageFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'customBallImageUrl' | 'customBackdropImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeSim({ [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const copyCaption = () => {
    const q = simConfig.headlineText.replace('{goal}', simConfig.targetBallGoal.toLocaleString('tr-TR'));
    const txt = `${q}\n#oddlysatisfying #physics #simulation #satisfying #sanayi #forgelab`;
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // Dedicated inspector for Module 3 (ThisIsMyAI)
  if (activeModule === 'thisismyai') {
    return (
      <aside className="w-[288px] shrink-0 h-full steel-panel border-l flex flex-col overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-white/[0.07] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-rose-400" />
            <h2 className="font-display font-bold text-[12px] tracking-wider text-zinc-100">
              {timlConfig.subMode === 'engine' ? 'TIML MOTOR AYARLARI' : 'PIXEL ME AYARLARI'}
            </h2>
          </div>
          {onCloseMobile && (
            <button onClick={onCloseMobile} className="lg:hidden p-1 text-zinc-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {timlConfig.subMode === 'engine' ? (
            <>
              <div className="space-y-3">
                <SliderRow
                  label="Bilye Sayısı"
                  valueLabel={`${timlConfig.marbleCount.toLocaleString('tr-TR')}`}
                  value={timlConfig.marbleCount}
                  min={300}
                  max={1800}
                  step={50}
                  onChange={(v) => onChangeTiml({ marbleCount: v })}
                />
                <SliderRow
                  label="Tempo (BPM)"
                  valueLabel={`${timlConfig.bpm} BPM`}
                  value={timlConfig.bpm}
                  min={60}
                  max={156}
                  step={2}
                  onChange={(v) => onChangeTiml({ bpm: v })}
                />
                <SliderRow
                  label="Simetri / Taç Yaprak"
                  valueLabel={`${timlConfig.petals}x`}
                  value={timlConfig.petals}
                  min={1}
                  max={12}
                  step={1}
                  onChange={(v) => onChangeTiml({ petals: v })}
                />
                <SliderRow
                  label="Parabol Yüksekliği (g=9.81)"
                  valueLabel={`${timlConfig.gravityScale.toFixed(2)}x`}
                  value={timlConfig.gravityScale}
                  min={0.45}
                  max={1.65}
                  step={0.05}
                  onChange={(v) => onChangeTiml({ gravityScale: v })}
                />
                <SliderRow
                  label="Kamera Eğimi (Sürüklenebilir)"
                  valueLabel={`${Math.round((timlConfig.cameraTilt * 180) / Math.PI)}°`}
                  value={timlConfig.cameraTilt}
                  min={0.22}
                  max={1.25}
                  step={0.02}
                  onChange={(v) => onChangeTiml({ cameraTilt: v })}
                />
              </div>

              <div className="space-y-1.5">
                <ToggleRow
                  label="Ayna Sahne (Resonance)"
                  sub="Polisajlı zemin yansıması"
                  checked={timlConfig.mirrorStage}
                  onChange={(v) => onChangeTiml({ mirrorStage: v })}
                />
                <ToggleRow
                  label="Sanayi Çelik Döner Tabla"
                  sub="Cıvatalı ağır flanş rim"
                  checked={timlConfig.industrialStage}
                  onChange={(v) => onChangeTiml({ industrialStage: v })}
                />
                <ToggleRow
                  label="Aşırı Basınç Patlama Modu"
                  sub="Tabla dolup basınç %100 olunca patlar"
                  checked={timlConfig.overpressureMode}
                  onChange={(v) => onChangeTiml({ overpressureMode: v })}
                />
                <ToggleRow
                  label="Başlık & Bilgi Katmanı"
                  checked={timlConfig.showOverlay}
                  onChange={(v) => onChangeTiml({ showOverlay: v })}
                />
              </div>

              <div>
                <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                  Renk Paleti
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(PALETTES) as PaletteId[]).map((pid) => {
                    const p = PALETTES[pid];
                    const active = timlConfig.palette === pid;
                    return (
                      <button
                        key={pid}
                        onClick={() => onChangeTiml({ palette: pid })}
                        className={`p-1.5 rounded border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-rose-500/15 border-rose-400/60'
                            : 'bg-[#0a0c10] border-white/[0.06] hover:border-white/15'
                        }`}
                      >
                        <div className="flex gap-0.5 mb-1">
                          {p.colors.slice(0, 6).map((c, idx) => (
                            <span
                              key={idx}
                              className="h-2 flex-1 rounded-[1px]"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] text-zinc-300 font-medium block truncate">
                          {p.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <SliderRow
                label="Döngü Hızı"
                valueLabel={`${timlConfig.pixelLoopSpeed.toFixed(2)}x`}
                value={timlConfig.pixelLoopSpeed}
                min={0.4}
                max={2.0}
                step={0.05}
                onChange={(v) => onChangeTiml({ pixelLoopSpeed: v })}
              />
              <ToggleRow
                label="Sekme & Bilye Sayacı"
                checked={timlConfig.showOverlay}
                onChange={(v) => onChangeTiml({ showOverlay: v })}
              />
              <div className="steel-card rounded-md p-2.5 space-y-1 text-[10px] text-zinc-400">
                <div className="font-mono-num text-zinc-200 font-semibold">2ⁿ BÖLÜNME TABLOSU</div>
                <p className="font-mono-num text-[9.5px] leading-relaxed">
                  1 → 2 → 4 → 8 → 16 → 32 → 64 → 128 → 256 → 512 →{' '}
                  <span className="text-emerald-400 font-bold">1.024</span>
                </p>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.07] space-y-2">
            <div>
              <label className="font-mono-num text-[9.5px] uppercase text-zinc-400 block mb-1">
                Kanal Watermark
              </label>
              <input
                type="text"
                value={timlConfig.watermark}
                onChange={(e) => onChangeTiml({ watermark: e.target.value })}
                placeholder="@kanaladiniz"
                className="w-full px-2.5 py-1.5 rounded bg-[#090b0f] border border-white/10 text-xs font-mono-num text-zinc-100 focus:border-rose-400 outline-none"
              />
            </div>

            <button
              onClick={onToggleRecord}
              className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-md border font-display font-semibold text-xs transition-all cursor-pointer ${
                isRecording
                  ? 'bg-red-600 border-red-400 text-white'
                  : 'bg-rose-500/20 border-rose-400/60 text-rose-200 hover:bg-rose-500/30'
              }`}
            >
              {isRecording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Video className="w-3.5 h-3.5" />}
              {isRecording ? 'Kaydı Durdur ve İndir' : 'Sesli Loop Kaydet (.webm)'}
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-[288px] shrink-0 h-full steel-panel border-l flex flex-col overflow-hidden">
      {/* Tabs */}
      <div className="px-2.5 pt-2.5 pb-2 border-b border-white/[0.07] flex items-center gap-1.5">
        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-md bg-[#090b0f] border border-white/[0.07] flex-1">
          {(
            [
              { id: 'physics', label: 'Fizik', icon: Sliders },
              { id: 'visual', label: 'Görünüm', icon: Palette },
              { id: 'viral', label: 'Viral', icon: Film },
            ] as const
          ).map((t) => {
            const Ic = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1 py-1.5 rounded text-[10.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-800 text-amber-300 border border-white/10'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Ic className="w-3 h-3" />
                {t.label}
              </button>
            );
          })}
        </div>
        {onCloseMobile && (
          <button onClick={onCloseMobile} className="lg:hidden p-1 text-zinc-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {tab === 'physics' && (
          <>
            {/* Strict Physics Guarantee Pill */}
            <div className="rounded-md p-2.5 bg-emerald-500/[0.06] border border-emerald-500/25 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-[10px] leading-snug text-zinc-300">
                <span className="text-emerald-300 font-semibold">Katı Sıkışma Kuralı Aktif:</span>{' '}
                Toplar tek temasla veya açık alanda patlamaz. Yalnızca zıt normal (≥117°) gerçek
                makine sıkışmasında ezilip çoğalır; hazne yalnızca doluluk ≥%56 + yüksek dış
                basınçta çatlayıp patlar.
              </div>
            </div>

            {/* Ball size / Chamber capacity presets */}
            <div>
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                Top Boyutu &amp; Hazne Kapasitesi
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(BALL_SIZE_PRESETS) as BallSizePreset[]).map((key) => {
                  const preset = BALL_SIZE_PRESETS[key];
                  const active = simConfig.ballSizePreset === key;
                  return (
                    <button
                      key={key}
                      onClick={() =>
                        onChangeSim({
                          ballSizePreset: key,
                          ballRadius: preset.radius,
                          targetBallGoal: preset.defaultGoal,
                        })
                      }
                      className={`py-1.5 px-2 rounded border text-[10.5px] font-mono-num transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                          : 'bg-[#0a0c10] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Split factor buttons */}
            <div>
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                Sıkışmada Bölünme Katsayısı
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[2, 3, 4].map((f) => {
                  const active = simConfig.splitFactor === f;
                  return (
                    <button
                      key={f}
                      onClick={() => onChangeSim({ splitFactor: f })}
                      className={`py-1.5 rounded border font-mono-num text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/18 border-amber-500/60 text-amber-200'
                          : 'bg-[#0a0c10] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      1 → {f}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Precision Sliders */}
            <div className="space-y-3">
              <SliderRow
                label="Makine Hızı (RPM)"
                valueLabel={simConfig.machineSpeed === 0 ? 'DURDU' : `${simConfig.machineSpeed.toFixed(2)}x`}
                value={simConfig.machineSpeed}
                min={0}
                max={2.2}
                step={0.05}
                onChange={(v) => onChangeSim({ machineSpeed: v })}
              />
              <SliderRow
                label="Yerçekimi"
                valueLabel={`${(simConfig.gravity / 46.8).toFixed(1)} m/s²`}
                value={simConfig.gravity}
                min={0}
                max={920}
                step={20}
                onChange={(v) => onChangeSim({ gravity: v })}
              />
              <SliderRow
                label="Çelik Platform Dayanımı"
                valueLabel={`${simConfig.wallStrength} MPa`}
                value={simConfig.wallStrength}
                min={70}
                max={340}
                step={10}
                onChange={(v) => onChangeSim({ wallStrength: v })}
              />
              <SliderRow
                label="Sıkışma Eşiği Hassasiyeti"
                valueLabel={`${simConfig.crushSensitivity.toFixed(2)}x`}
                value={simConfig.crushSensitivity}
                min={0.55}
                max={1.5}
                step={0.05}
                onChange={(v) => onChangeSim({ crushSensitivity: v })}
              />
              <SliderRow
                label="Sekme / Esneklik"
                valueLabel={`${Math.round(simConfig.restitution * 100)}%`}
                value={simConfig.restitution}
                min={0.12}
                max={0.86}
                step={0.02}
                onChange={(v) => onChangeSim({ restitution: v })}
              />
              <SliderRow
                label="Başlangıç Top Sayısı"
                valueLabel={`${simConfig.initialBalls} top`}
                value={simConfig.initialBalls}
                min={1}
                max={12}
                step={1}
                onChange={(v) => onChangeSim({ initialBalls: v }, true)}
              />
            </div>

            {/* Diagnostic & behavior switches */}
            <div className="space-y-1.5 pt-1">
              <ToggleRow
                label="Sıkışma Vektörleri (Debug)"
                sub="Zıt temas kuvvet oklarını (n₁ / n₂) göster"
                checked={simConfig.showPinchVectors}
                onChange={(v) => onChangeSim({ showPinchVectors: v })}
              />
              <ToggleRow
                label="Analog Basınç Manometresi"
                sub="Sahne kenarında mekanik MPa saati"
                checked={simConfig.showIndustrialGauges}
                onChange={(v) => onChangeSim({ showIndustrialGauges: v })}
              />
              <ToggleRow
                label="Patlayınca Otomatik Yenile"
                sub="5 sn sonra yeni döngü başlat"
                checked={simConfig.autoRestart}
                onChange={(v) => onChangeSim({ autoRestart: v })}
              />
            </div>
          </>
        )}

        {tab === 'visual' && (
          <>
            {/* Ram Industrial Material */}
            <div>
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                Makine Çelik / Malzeme Stili
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {RAM_MATERIALS.map((mat) => {
                  const active = simConfig.ramMaterial === mat.id;
                  return (
                    <button
                      key={mat.id}
                      onClick={() => onChangeSim({ ramMaterial: mat.id as RamMaterialId })}
                      className={`flex items-center gap-2 p-1.5 rounded border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-500/60 text-white'
                          : 'bg-[#0a0c10] border-white/[0.06] text-zinc-300 hover:border-white/15'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-[3px] border border-white/20 shrink-0"
                        style={{ background: mat.swatch }}
                      />
                      <span className="text-[10px] font-medium truncate">{mat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Palette */}
            <div>
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                Top Renk Paleti
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(PALETTES) as PaletteId[]).map((pid) => {
                  const p = PALETTES[pid];
                  const active = simConfig.palette === pid;
                  return (
                    <button
                      key={pid}
                      onClick={() => onChangeSim({ palette: pid })}
                      className={`p-1.5 rounded border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-500/60'
                          : 'bg-[#0a0c10] border-white/[0.06] hover:border-white/15'
                      }`}
                    >
                      <div className="flex gap-0.5 mb-1">
                        {p.colors.slice(0, 6).map((c, idx) => (
                          <span key={idx} className="h-2 flex-1 rounded-[1px]" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                      <span className="text-[10px] text-zinc-300 font-medium block truncate">
                        {p.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ball Style */}
            <div>
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                Top Yüzey Stili
              </span>
              <div className="flex flex-wrap gap-1.5">
                {BALL_STYLES.map((st) => {
                  const active = simConfig.ballStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      onClick={() => onChangeSim({ ballStyle: st.id as BallStyleId })}
                      className={`px-2 py-1 rounded border text-[10px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                          : 'bg-[#0a0c10] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Crush Effect */}
            <div>
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                Ezilme Efekti
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {CRUSH_EFFECTS.map((ef) => {
                  const active = simConfig.crushEffect === ef.id;
                  return (
                    <button
                      key={ef.id}
                      onClick={() => onChangeSim({ crushEffect: ef.id as CrushEffectId })}
                      className={`px-2 py-1.5 rounded border text-[10px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                          : 'bg-[#0a0c10] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {ef.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pop Sound */}
            <div>
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                Ezilme / Pop Sesi (Telifsiz)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {POP_SOUNDS.map((sn) => {
                  const active = simConfig.popSound === sn.id;
                  return (
                    <button
                      key={sn.id}
                      onClick={() => onChangeSim({ popSound: sn.id as PopSoundId })}
                      className={`px-2 py-1.5 rounded border text-[10px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-200'
                          : 'bg-[#0a0c10] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {sn.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Backdrop */}
            <div>
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-zinc-400 block mb-1.5">
                Test Hücresi Arka Planı
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {BACKDROPS.map((bk) => {
                  const active = simConfig.backdrop === bk.id;
                  return (
                    <button
                      key={bk.id}
                      onClick={() => onChangeSim({ backdrop: bk.id as BackdropId })}
                      className={`px-2 py-1.5 rounded border text-[10px] font-medium transition-all cursor-pointer truncate ${
                        active
                          ? 'bg-zinc-700/80 border-zinc-400 text-white'
                          : 'bg-[#0a0c10] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {bk.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Photo / Logo Uploads (NexusBoxLab Feature!) */}
            <div className="pt-2 border-t border-white/[0.07] space-y-2">
              <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-cyan-400 block">
                Özel Fotoğraf / Logo (NexusBoxLab)
              </span>
              <input
                ref={ballImgRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleImageFile(e, 'customBallImageUrl')}
                className="hidden"
              />
              <input
                ref={bgImgRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleImageFile(e, 'customBackdropImageUrl')}
                className="hidden"
              />
              <div className="flex gap-1.5">
                <button
                  onClick={() => ballImgRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded border border-dashed border-cyan-500/40 bg-cyan-500/[0.06] text-cyan-200 text-[10.5px] hover:bg-cyan-500/12 cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  {simConfig.customBallImageUrl ? 'Top Resmi Değiştir' : 'Topa Resim Ekle'}
                </button>
                {simConfig.customBallImageUrl && (
                  <button
                    onClick={() => onChangeSim({ customBallImageUrl: null })}
                    className="p-1.5 rounded border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    title="Top resmini kaldır"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => bgImgRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded border border-dashed border-white/15 bg-white/[0.03] text-zinc-300 text-[10.5px] hover:bg-white/[0.07] cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  {simConfig.customBackdropImageUrl ? 'Arka Plan Değiştir' : 'Arka Plan Resmi'}
                </button>
                {simConfig.customBackdropImageUrl && (
                  <button
                    onClick={() => onChangeSim({ customBackdropImageUrl: null })}
                    className="p-1.5 rounded border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    title="Arka plan resmini kaldır"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {tab === 'viral' && (
          <>
            {/* Deterministic Splitworks Seed */}
            <div className="steel-card rounded-md p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[9.5px] uppercase text-zinc-400">
                  Koşu Çekirdeği (Seed)
                </span>
                <span className="font-mono-num text-[9px] text-amber-400">TEKRARLANABİLİR</span>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  value={simConfig.seed}
                  onChange={(e) =>
                    onChangeSim({ seed: Math.max(1, parseInt(e.target.value, 10) || 101) }, true)
                  }
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#090b0f] border border-white/10 font-mono-num text-xs text-white focus:border-amber-500 outline-none"
                />
                <button
                  onClick={onRandomSeed}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-500/15 border border-amber-500/45 text-amber-300 hover:bg-amber-500/25 text-[11px] font-medium cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Yeni
                </button>
              </div>
            </div>

            <ToggleRow
              label="Viral Soru & Canlı Sayaç"
              sub="Kayıtlı videoya otomatik işlenir"
              checked={simConfig.showViralOverlay}
              onChange={(v) => onChangeSim({ showViralOverlay: v })}
            />

            <div className="space-y-2.5">
              <div>
                <label className="font-mono-num text-[9.5px] uppercase text-zinc-400 block mb-1">
                  Üst Soru Başlığı ({'{goal}'} = hedef sayı)
                </label>
                <input
                  type="text"
                  value={simConfig.headlineText}
                  onChange={(e) => onChangeSim({ headlineText: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#090b0f] border border-white/10 text-xs text-white focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="font-mono-num text-[9.5px] uppercase text-zinc-400 block mb-1">
                  Hedef Top Sayısı
                </label>
                <input
                  type="number"
                  min={50}
                  max={5000}
                  step={50}
                  value={simConfig.targetBallGoal}
                  onChange={(e) =>
                    onChangeSim({ targetBallGoal: Math.max(50, parseInt(e.target.value, 10) || 600) })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-[#090b0f] border border-white/10 font-mono-num text-xs text-white focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="font-mono-num text-[9.5px] uppercase text-zinc-400 block mb-1">
                  Kanal Adı / Watermark
                </label>
                <input
                  type="text"
                  value={simConfig.watermark}
                  onChange={(e) => onChangeSim({ watermark: e.target.value })}
                  placeholder="@kanaladiniz"
                  className="w-full px-2.5 py-1.5 rounded bg-[#090b0f] border border-white/10 font-mono-num text-xs text-white focus:border-amber-500 outline-none"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.07] space-y-2">
              <button
                onClick={onToggleRecord}
                className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-md border font-display font-semibold text-xs transition-all cursor-pointer ${
                  isRecording
                    ? 'bg-red-600 border-red-400 text-white'
                    : 'bg-gradient-to-b from-amber-500 to-amber-600 border-amber-400/70 text-zinc-950 hover:from-amber-400 hover:to-amber-500'
                }`}
              >
                {isRecording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Video className="w-3.5 h-3.5" />}
                {isRecording ? 'Kaydı Durdur & İndir (.webm)' : '60 FPS Sesli Video Kaydet'}
              </button>

              <button
                onClick={copyCaption}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-md border border-white/10 bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 text-[11px] font-medium cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Açıklama & Etiketler Kopyalandı!' : 'TikTok / Reels Açıklamasını Kopyala'}
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
