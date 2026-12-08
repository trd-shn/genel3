import React, { useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Lock,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  ARENA_SHAPES,
  BACKDROP_STYLES,
  BALL_STYLES,
  CRUSH_EFFECTS,
  PALETTES,
  RAM_MATERIALS,
  SOUND_PRESETS,
} from '../data/catalog';
import {
  CrusherConfig,
  MachineDefinition,
  ModuleId,
  PixelPreset,
  SeedCheckResult,
  SimLoopConfig,
  TimlConfig,
  TimlPattern,
  TimlScale,
} from '../types/simulation';

interface InspectorPanelProps {
  activeModule: ModuleId;
  activeMachine: MachineDefinition;
  crusherConfig: CrusherConfig;
  onChangeCrusher: (patch: Partial<CrusherConfig>) => void;
  onAddBalls: (n: number) => void;
  onForceBreach: () => void;
  onScanSeed: () => void;
  isScanningSeed: boolean;
  seedReport: SeedCheckResult | null;
  onApplySeedReport: (r: SeedCheckResult) => void;
  timlConfig: TimlConfig;
  onChangeTiml: (patch: Partial<TimlConfig>) => void;
  simloopConfig: SimLoopConfig;
  onChangeSimloop: (patch: Partial<SimLoopConfig>) => void;
  onReset: () => void;
}

const SliderRow: React.FC<{
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
}> = ({ label, valueLabel, min, max, step, value, onChange, hint }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-300 font-medium">{label}</span>
      <span className="font-mono-num text-amber-400 font-semibold">{valueLabel}</span>
    </div>
    <input
      type="range"
      className="mech-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
    {hint && <div className="text-[10px] text-slate-500 leading-tight">{hint}</div>}
  </div>
);

function readFileAsDataURL(file: File, cb: (url: string) => void): void {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') cb(reader.result);
  };
  reader.readAsDataURL(file);
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  activeModule,
  activeMachine,
  crusherConfig,
  onChangeCrusher,
  onAddBalls,
  onForceBreach,
  onScanSeed,
  isScanningSeed,
  seedReport,
  onApplySeedReport,
  timlConfig,
  onChangeTiml,
  simloopConfig,
  onChangeSimloop,
  onReset,
}) => {
  const [tab, setTab] = useState<'physics' | 'style' | 'arena' | 'seed'>('physics');

  // ==================== MODULE 2: THISISMYAI INSPECTOR ====================
  if (activeModule === 'thisismyai') {
    const isLite = timlConfig.mode === 'lite';
    const patterns: { id: TimlPattern; label: string }[] = [
      { id: 'bloom', label: 'Ember Bloom' },
      { id: 'cone', label: 'Tide Cone' },
      { id: 'dome', label: 'Dome Wave' },
      { id: 'galaxy', label: 'Galaxy Spiral' },
      { id: 'ripple', label: 'Ripple Matrix' },
      { id: 'vortex', label: 'Crown Vortex' },
    ];
    const scales: { id: TimlScale; label: string }[] = [
      { id: 'pentatonic', label: 'Pentatonik' },
      { id: 'major', label: 'Majör' },
      { id: 'minor', label: 'Minör' },
      { id: 'lydian', label: 'Lydian' },
    ];
    const presets: { id: PixelPreset; label: string }[] = [
      { id: 'cat', label: 'Kedi' },
      { id: 'heart', label: 'Kalp' },
      { id: 'rocket', label: 'Roket' },
      { id: 'initials', label: 'Harf / Logo' },
    ];

    return (
      <aside className="w-[300px] shrink-0 h-full industrial-panel border-l border-[#222936] flex flex-col select-none">
        <div className="p-3 border-b border-[#222936] bg-[#0e1218]">
          <div className="text-[10px] font-mono-num uppercase tracking-wider text-sky-400">
            TIML STÜDYO AYARLARI
          </div>
          <div className="font-display font-bold text-sm text-white mt-0.5">{activeMachine.name}</div>
          <p className="text-[11px] text-slate-400 mt-1 leading-snug">{activeMachine.description}</p>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {isLite ? (
            <>
              <div>
                <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">
                  Fırlatma Faz Deseni
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {patterns.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangeTiml({ pattern: p.id })}
                      className={`px-2 py-1.5 rounded text-xs font-medium border text-left transition-colors cursor-pointer ${
                        timlConfig.pattern === p.id
                          ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                          : 'bg-[#11151d] border-[#222a38] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                label="Bilye Sayısı"
                valueLabel={`${timlConfig.marbleCount.toLocaleString('tr-TR')}`}
                min={300}
                max={1600}
                step={100}
                value={timlConfig.marbleCount}
                onChange={(v) => onChangeTiml({ marbleCount: v })}
              />
              <SliderRow
                label="Tempo (BPM)"
                valueLabel={`${timlConfig.bpm} BPM`}
                min={60}
                max={148}
                step={2}
                value={timlConfig.bpm}
                onChange={(v) => onChangeTiml({ bpm: v })}
              />
              <SliderRow
                label="Yaprak / Spiral Kolu"
                valueLabel={`${timlConfig.petals}`}
                min={2}
                max={10}
                step={1}
                value={timlConfig.petals}
                onChange={(v) => onChangeTiml({ petals: v })}
              />
              <SliderRow
                label="Gerçek Yerçekimi (g)"
                valueLabel={`${timlConfig.gravity.toFixed(2)} m/s²`}
                min={1.62}
                max={19.6}
                step={0.1}
                value={timlConfig.gravity}
                onChange={(v) => onChangeTiml({ gravity: v })}
                hint="Dünya standart değeri: 9.81 m/s² · Ay: 1.62 m/s²"
              />
              <SliderRow
                label="Kamera Eğimi"
                valueLabel={`${Math.round(timlConfig.tilt * 100)}°`}
                min={0.26}
                max={0.82}
                step={0.02}
                value={timlConfig.tilt}
                onChange={(v) => onChangeTiml({ tilt: v })}
              />

              <div>
                <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">
                  Renk Paleti
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => onChangeTiml({ palette: pal.id })}
                      className={`p-1.5 rounded border text-left cursor-pointer ${
                        timlConfig.palette === pal.id
                          ? 'border-sky-400 bg-sky-500/10'
                          : 'border-[#222a38] bg-[#11151d] hover:border-slate-500'
                      }`}
                    >
                      <div className="flex h-2 rounded overflow-hidden mb-1">
                        {pal.colors.map((c) => (
                          <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                      <div className="text-[10px] text-slate-300 truncate">{pal.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">
                  İniş Müzikal Skalası
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {scales.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onChangeTiml({ scale: sc.id })}
                      className={`px-2 py-1.5 rounded text-xs border cursor-pointer ${
                        timlConfig.scale === sc.id
                          ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                          : 'border-[#222a38] bg-[#11151d] text-slate-400'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">
                  32×32 Hedef Şablon (1.024 Bilye)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {presets.map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => {
                        onChangeTiml({ pixelPreset: pr.id });
                        onReset();
                      }}
                      className={`px-2.5 py-2 rounded text-xs font-medium border cursor-pointer ${
                        timlConfig.pixelPreset === pr.id
                          ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                          : 'bg-[#11151d] border-[#222a38] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              </div>

              {timlConfig.pixelPreset === 'initials' && (
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-300 font-medium">Baş Harfler (1–3 karakter)</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={timlConfig.pixelText}
                    onChange={(e) => onChangeTiml({ pixelText: e.target.value.toUpperCase() })}
                    placeholder="AK"
                    className="w-full px-2.5 py-1.5 rounded bg-[#090c11] border border-[#2a3445] text-sm font-mono-num font-bold text-white tracking-widest uppercase focus:outline-none focus:border-sky-400"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[10px] font-mono-num uppercase text-slate-400">
                  Kendi Fotoğraf / Logonu Yükle
                </div>
                <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded border border-dashed border-[#344156] bg-[#0e131b] hover:border-sky-400 text-xs text-slate-300 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5 text-sky-400" />
                  <span>Resim Seç (32×32 dönüştür)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        readFileAsDataURL(f, (url) => {
                          onChangeTiml({ pixelImage: url, pixelPreset: 'custom' });
                          onReset();
                        });
                      }
                    }}
                  />
                </label>
              </div>

              <SliderRow
                label="Sıçrama Hızı"
                valueLabel={`${timlConfig.pixelSpeed.toFixed(1)}×`}
                min={0.5}
                max={2.4}
                step={0.1}
                value={timlConfig.pixelSpeed}
                onChange={(v) => onChangeTiml({ pixelSpeed: v })}
                hint="1 → 2 → 4 → 8 → 16 → 32 → 64 → 128 → 256 → 512 → 1.024 bilye"
              />
            </>
          )}

          <label className="flex items-center justify-between pt-2 border-t border-[#222936] text-xs text-slate-300 cursor-pointer">
            <span>İniş Nota Sesleri</span>
            <input
              type="checkbox"
              checked={timlConfig.soundEnabled}
              onChange={(e) => onChangeTiml({ soundEnabled: e.target.checked })}
              className="accent-sky-400 w-4 h-4"
            />
          </label>
        </div>
      </aside>
    );
  }

  // ==================== MODULE 5: SIMLOOPLAB INSPECTOR ====================
  if (activeModule === 'simlooplab') {
    const exp = simloopConfig.experimentId;
    return (
      <aside className="w-[300px] shrink-0 h-full industrial-panel border-l border-[#222936] flex flex-col select-none">
        <div className="p-3 border-b border-[#222936] bg-[#0e1218]">
          <div className="text-[10px] font-mono-num uppercase tracking-wider text-violet-400">
            GERÇEK MEKANİK PARAMETRELERİ
          </div>
          <div className="font-display font-bold text-sm text-white mt-0.5">{activeMachine.name}</div>
          <p className="text-[11px] text-slate-400 mt-1 leading-snug">{activeMachine.description}</p>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {exp === 'pulley' && (
            <>
              <SliderRow
                label="Taşıyıcı İp / Makara Sayısı (N)"
                valueLabel={`${simloopConfig.pulleyRopes} ip`}
                min={2}
                max={16}
                step={1}
                value={simloopConfig.pulleyRopes}
                onChange={(v) => onChangeSimloop({ pulleyRopes: v })}
                hint="10 ip dengeler; sürtünmesiz 12 ip 1 kg ile 10 kg'ı kaldırır."
              />
              <SliderRow
                label="Makara Başına Kalan Çekme (η)"
                valueLabel={`%${Math.round(simloopConfig.pulleyEfficiency * 100)}`}
                min={0.86}
                max={1.0}
                step={0.01}
                value={simloopConfig.pulleyEfficiency}
                onChange={(v) => onChangeSimloop({ pulleyEfficiency: v })}
                hint="Model: T_k = T_0 · η^k · %98'de kaldırır, %97'de durur!"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {[1.0, 0.98, 0.97].map((eta) => (
                  <button
                    key={eta}
                    type="button"
                    onClick={() => onChangeSimloop({ pulleyEfficiency: eta, pulleyRopes: 12, effortMass: 1, loadMass: 10 })}
                    className={`py-1.5 rounded text-xs font-mono-num font-semibold border cursor-pointer ${
                      Math.abs(simloopConfig.pulleyEfficiency - eta) < 0.004
                        ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                        : 'bg-[#11151d] border-[#222a38] text-slate-400 hover:text-white'
                    }`}
                  >
                    %{Math.round(eta * 100)}
                  </button>
                ))}
              </div>
              <SliderRow
                label="Çeken Kütle (Sağ)"
                valueLabel={`${simloopConfig.effortMass} kg`}
                min={0.5}
                max={5}
                step={0.5}
                value={simloopConfig.effortMass}
                onChange={(v) => onChangeSimloop({ effortMass: v })}
              />
              <SliderRow
                label="Kaldırılan Yük (Sol)"
                valueLabel={`${simloopConfig.loadMass} kg`}
                min={2}
                max={20}
                step={1}
                value={simloopConfig.loadMass}
                onChange={(v) => onChangeSimloop({ loadMass: v })}
              />
              <button
                type="button"
                onClick={onReset}
                className="w-full py-2 rounded bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Ağırlığı Tekrar Bırak
              </button>
            </>
          )}

          {exp === 'balance' && (
            <>
              <SliderRow
                label="Pivot Noktası Kaydırma"
                valueLabel={`${(simloopConfig.pivotOffset * 4).toFixed(2)} m`}
                min={-0.38}
                max={0.38}
                step={0.01}
                value={simloopConfig.pivotOffset}
                onChange={(v) => onChangeSimloop({ pivotOffset: v })}
                hint="Yeşil kesikli çizgi gerçek kütle merkezi denge noktasıdır."
              />
              <SliderRow
                label="Sol Blok (Mavi)"
                valueLabel={`${simloopConfig.leftMass} kg`}
                min={1}
                max={30}
                step={1}
                value={simloopConfig.leftMass}
                onChange={(v) => onChangeSimloop({ leftMass: v })}
              />
              <SliderRow
                label="Orta Blok (Kehribar)"
                valueLabel={`${simloopConfig.midMass} kg`}
                min={0}
                max={30}
                step={1}
                value={simloopConfig.midMass}
                onChange={(v) => onChangeSimloop({ midMass: v })}
              />
              <SliderRow
                label="Sağ Blok (Mor)"
                valueLabel={`${simloopConfig.rightMass} kg`}
                min={1}
                max={30}
                step={1}
                value={simloopConfig.rightMass}
                onChange={(v) => onChangeSimloop({ rightMass: v })}
              />
            </>
          )}

          {exp === 'bounces' && (
            <>
              <SliderRow
                label="Başlangıç Açısı"
                valueLabel={`${simloopConfig.bounceAngle.toFixed(1)}°`}
                min={5}
                max={85}
                step={0.5}
                value={simloopConfig.bounceAngle}
                onChange={(v) => onChangeSimloop({ bounceAngle: v })}
              />
              <SliderRow
                label="İki Işın Açı Farkı (Δθ)"
                valueLabel={`${simloopConfig.bounceSpread.toFixed(3)}°`}
                min={0.001}
                max={0.5}
                step={0.001}
                value={simloopConfig.bounceSpread}
                onChange={(v) => onChangeSimloop({ bounceSpread: v })}
                hint="Milyonda birlik fark bile silindir aynada deterministik kaos yaratır."
              />
              <SliderRow
                label="Sekme Hızı"
                valueLabel={`${simloopConfig.bounceSpeed}×`}
                min={1}
                max={12}
                step={1}
                value={simloopConfig.bounceSpeed}
                onChange={(v) => onChangeSimloop({ bounceSpeed: v })}
              />
              <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer pt-1">
                <span>Gerçek Işık Saçılması</span>
                <input
                  type="checkbox"
                  checked={simloopConfig.bounceDispersion}
                  onChange={(e) => onChangeSimloop({ bounceDispersion: e.target.checked })}
                  className="accent-violet-400 w-4 h-4"
                />
              </label>
            </>
          )}

          {exp === 'impact' && (
            <>
              <SliderRow
                label="Çarpışma Hızı"
                valueLabel={`${simloopConfig.impactSpeedKmh} km/h`}
                min={30}
                max={200}
                step={5}
                value={simloopConfig.impactSpeedKmh}
                onChange={(v) => onChangeSimloop({ impactSpeedKmh: v })}
              />
              <SliderRow
                label="Ezilme Bölgesi (Durma Mesafesi)"
                valueLabel={`${simloopConfig.crumpleZoneCm} cm`}
                min={5}
                max={120}
                step={5}
                value={simloopConfig.crumpleZoneCm}
                onChange={(v) => onChangeSimloop({ crumpleZoneCm: v })}
                hint="Kısa durma mesafesi = ölümcül G-kuvveti! Su şişesi eylemsizlikle öne uçar."
              />
            </>
          )}

          {exp === 'galileo' && (
            <>
              <SliderRow
                label="Kütle Oranı (k)"
                valueLabel={`1 : ${simloopConfig.massRatio} : ${simloopConfig.massRatio ** 2}`}
                min={2}
                max={10}
                step={1}
                value={simloopConfig.massRatio}
                onChange={(v) => onChangeSimloop({ massRatio: v })}
              />
              <SliderRow
                label="Bırakma Yüksekliği"
                valueLabel={`${simloopConfig.dropHeightM.toFixed(1)} m`}
                min={1}
                max={4}
                step={0.2}
                value={simloopConfig.dropHeightM}
                onChange={(v) => onChangeSimloop({ dropHeightM: v })}
              />
            </>
          )}
        </div>
      </aside>
    );
  }

  // ==================== CRUSHER MODULES (NEXUSBOXLAB / SPLITWORKS / BIMBALL) ====================
  return (
    <aside className="w-[300px] shrink-0 h-full industrial-panel border-l border-[#222936] flex flex-col select-none">
      {/* Selected Machine Summary */}
      <div className="p-3 border-b border-[#222936] bg-[#0e1218]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono-num uppercase tracking-wider text-amber-400">
            {activeMachine.code} · {activeMachine.subtitle}
          </span>
          {activeMachine.statsNote && (
            <span className="text-[9px] font-mono-num text-emerald-400 truncate">
              {activeMachine.statsNote}
            </span>
          )}
        </div>
        <div className="font-display font-bold text-sm text-white mt-0.5">{activeMachine.name}</div>
        <p className="text-[11px] text-slate-400 mt-1 leading-snug">{activeMachine.description}</p>
      </div>

      {/* Precision 4-Tab Bar */}
      <div className="grid grid-cols-4 border-b border-[#222936] bg-[#0a0d12] text-[11px] font-medium">
        {(
          [
            ['physics', 'Fizik'],
            ['style', 'Toplar'],
            ['arena', 'Makine'],
            ['seed', 'Seed'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-2 border-b-2 transition-colors cursor-pointer ${
              tab === id
                ? 'border-amber-400 text-amber-300 bg-[#141923]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {tab === 'physics' && (
          <>
            <SliderRow
              label="Makine Hızı"
              valueLabel={`${crusherConfig.machineSpeed.toFixed(2)}×`}
              min={0.3}
              max={2.4}
              step={0.05}
              value={crusherConfig.machineSpeed}
              onChange={(v) => onChangeCrusher({ machineSpeed: v })}
            />
            <SliderRow
              label="Yerçekimi"
              valueLabel={`${Math.round(crusherConfig.gravity)} px/s²`}
              min={0}
              max={1300}
              step={20}
              value={crusherConfig.gravity}
              onChange={(v) => onChangeCrusher({ gravity: v })}
            />
            <SliderRow
              label="Top Yarıçapı"
              valueLabel={`${crusherConfig.ballRadius.toFixed(1)} px`}
              min={5}
              max={16}
              step={0.5}
              value={crusherConfig.ballRadius}
              onChange={(v) => onChangeCrusher({ ballRadius: v })}
              hint="Küçük top = platforma çok daha fazla top (1.500–2.400) sığar."
            />
            <SliderRow
              label="Sekme Esnekliği"
              valueLabel={`${Math.round(crusherConfig.restitution * 100)}%`}
              min={0.35}
              max={0.95}
              step={0.05}
              value={crusherConfig.restitution}
              onChange={(v) => onChangeCrusher({ restitution: v })}
            />

            {/* Split factor buttons */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="text-slate-300 font-medium">Ezilmede Çoğalma Çarpanı</span>
                <span className="font-mono-num text-amber-400 font-semibold">1 → {crusherConfig.splitFactor}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangeCrusher({ splitFactor: n })}
                    className={`py-1.5 rounded text-xs font-mono-num font-bold border cursor-pointer ${
                      crusherConfig.splitFactor === n
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-[#11151d] border-[#222a38] text-slate-400 hover:text-white'
                    }`}
                  >
                    ×{n} Kopya
                  </button>
                ))}
              </div>
            </div>

            {/* Strict Pinch & Anti-Premature-Burst Rules Box */}
            <div className="p-2.5 rounded-[6px] industrial-inset border border-emerald-500/25 space-y-3">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-num font-bold uppercase text-emerald-400">
                <ShieldAlert className="w-3.5 h-3.5" />
                Top Sıkışma & Patlama Kuralları
              </div>
              <SliderRow
                label="Sıkışma Hassasiyeti (Açı + Ezme)"
                valueLabel={`${Math.round(crusherConfig.pinchStrictness * 100)}%`}
                min={0.5}
                max={1.0}
                step={0.05}
                value={crusherConfig.pinchStrictness}
                onChange={(v) => onChangeCrusher({ pinchStrictness: v })}
                hint="Yüksek = top iki zıt çelik yüzeyde iyice düzleşmeden ASLA bölünmez."
              />
              <SliderRow
                label="Doğum Koruma Süresi"
                valueLabel={`${crusherConfig.crushCooldown.toFixed(2)} sn`}
                min={0.2}
                max={0.8}
                step={0.04}
                value={crusherConfig.crushCooldown}
                onChange={(v) => onChangeCrusher({ crushCooldown: v })}
                hint="Yeni doğan ikiz topların aynı anda anlık çift patlamasını önler."
              />
              <SliderRow
                label="Platform Patlama Doluluk Eşiği"
                valueLabel={`%${Math.round(crusherConfig.burstFillThreshold * 100)}`}
                min={0.58}
                max={0.86}
                step={0.02}
                value={crusherConfig.burstFillThreshold}
                onChange={(v) => onChangeCrusher({ burstFillThreshold: v })}
                hint="Arena bu gerçek alan doluluğuna ulaşmadan halka ASLA çatlamaz."
              />
              <SliderRow
                label="Çelik Halka Dayanımı"
                valueLabel={`${crusherConfig.ringStrength.toFixed(1)}×`}
                min={0.5}
                max={2.0}
                step={0.1}
                value={crusherConfig.ringStrength}
                onChange={(v) => onChangeCrusher({ ringStrength: v })}
              />
              <SliderRow
                label="Maksimum Top Limiti"
                valueLabel={`${crusherConfig.maxBallCap.toLocaleString('tr-TR')}`}
                min={300}
                max={2400}
                step={100}
                value={crusherConfig.maxBallCap}
                onChange={(v) => onChangeCrusher({ maxBallCap: v })}
              />
            </div>

            {/* Quick interactive test actions */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-num uppercase text-slate-400">Hızlı Test Aksiyonları</div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddBalls(1)}
                  className="py-1.5 rounded bg-[#151b26] hover:bg-[#1e2736] border border-[#2a3446] text-[11px] font-mono-num text-slate-200 cursor-pointer"
                >
                  +1 Top
                </button>
                <button
                  type="button"
                  onClick={() => onAddBalls(25)}
                  className="py-1.5 rounded bg-[#151b26] hover:bg-[#1e2736] border border-[#2a3446] text-[11px] font-mono-num text-slate-200 cursor-pointer"
                >
                  +25 Top
                </button>
                <button
                  type="button"
                  onClick={() => onAddBalls(100)}
                  className="py-1.5 rounded bg-[#151b26] hover:bg-[#1e2736] border border-[#2a3446] text-[11px] font-mono-num text-amber-300 cursor-pointer"
                >
                  +100 Top
                </button>
              </div>
              <button
                type="button"
                onClick={onForceBreach}
                className="w-full py-1.5 rounded bg-red-950/60 hover:bg-red-900/70 border border-red-500/40 text-[11px] font-semibold text-red-200 transition-colors cursor-pointer"
              >
                Manuel Patlatma Testi (Acil Tahliye)
              </button>
            </div>

            {/* Visual debug proof toggles */}
            <div className="pt-2 border-t border-[#222936] space-y-2 text-xs text-slate-300">
              <label className="flex items-center justify-between cursor-pointer">
                <span>Ezilme Gerilim Parlaması</span>
                <input
                  type="checkbox"
                  checked={crusherConfig.showSquashGlow}
                  onChange={(e) => onChangeCrusher({ showSquashGlow: e.target.checked })}
                  className="accent-amber-400 w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Sıkışma Kuvvet Vektörleri</span>
                <input
                  type="checkbox"
                  checked={crusherConfig.showForceVectors}
                  onChange={(e) => onChangeCrusher({ showForceVectors: e.target.checked })}
                  className="accent-amber-400 w-4 h-4"
                />
              </label>
            </div>
          </>
        )}

        {tab === 'style' && (
          <>
            <SliderRow
              label="Başlangıç Top Sayısı"
              valueLabel={`${crusherConfig.startBalls}`}
              min={1}
              max={10}
              step={1}
              value={crusherConfig.startBalls}
              onChange={(v) => onChangeCrusher({ startBalls: v })}
              hint="Yeniden başlatıldığında uygulanır."
            />

            <div>
              <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">Top Stili</div>
              <div className="grid grid-cols-3 gap-1.5">
                {BALL_STYLES.map((bs) => (
                  <button
                    key={bs.id}
                    type="button"
                    onClick={() => onChangeCrusher({ ballStyle: bs.id })}
                    className={`px-1.5 py-1.5 rounded text-[11px] font-medium border cursor-pointer ${
                      crusherConfig.ballStyle === bs.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#11151d] border-[#222a38] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {bs.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom ball photo upload (NexusBoxLab feature!) */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-num uppercase text-slate-400 flex items-center justify-between">
                <span>Top Görseli / Logo (NexusBoxLab)</span>
                {crusherConfig.customBallImage && (
                  <button
                    type="button"
                    onClick={() => onChangeCrusher({ customBallImage: null, ballStyle: 'glossy' })}
                    className="text-red-400 hover:text-red-300 flex items-center gap-0.5 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Sil
                  </button>
                )}
              </div>
              <label className="flex items-center justify-center gap-2 px-3 py-2 rounded border border-dashed border-[#344156] bg-[#0e131b] hover:border-amber-400 text-xs text-slate-300 cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                <span>{crusherConfig.customBallImage ? 'Görseli Değiştir' : 'Fotoğraf / PNG Yükle'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readFileAsDataURL(f, (url) =>
                        onChangeCrusher({ customBallImage: url, ballStyle: 'image' })
                      );
                    }
                  }}
                />
              </label>
            </div>

            <div>
              <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">Renk Paleti</div>
              <div className="grid grid-cols-2 gap-1.5">
                {PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => onChangeCrusher({ palette: pal.id })}
                    className={`p-1.5 rounded border text-left cursor-pointer ${
                      crusherConfig.palette === pal.id
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-[#222a38] bg-[#11151d] hover:border-slate-500'
                    }`}
                  >
                    <div className="flex h-2.5 rounded overflow-hidden mb-1">
                      {pal.colors.map((c) => (
                        <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">{pal.name}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">Ezilme Efekti</div>
              <div className="grid grid-cols-2 gap-1.5">
                {CRUSH_EFFECTS.map((fx) => (
                  <button
                    key={fx.id}
                    type="button"
                    onClick={() => onChangeCrusher({ crushEffect: fx.id })}
                    className={`px-2 py-1.5 rounded text-[11px] border text-left cursor-pointer ${
                      crusherConfig.crushEffect === fx.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#11151d] border-[#222a38] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {fx.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">Patlama / Pop Sesi</div>
              <div className="grid grid-cols-2 gap-1.5">
                {SOUND_PRESETS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => onChangeCrusher({ soundPreset: sp.id })}
                    className={`px-2 py-1.5 rounded text-[11px] border text-left cursor-pointer ${
                      crusherConfig.soundPreset === sp.id
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                        : 'bg-[#11151d] border-[#222a38] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between mt-2.5 text-xs text-slate-300 cursor-pointer">
                <span>Hidrolik Makine Vuruş Sesi</span>
                <input
                  type="checkbox"
                  checked={crusherConfig.machineAudio}
                  onChange={(e) => onChangeCrusher({ machineAudio: e.target.checked })}
                  className="accent-amber-400 w-4 h-4"
                />
              </label>
            </div>
          </>
        )}

        {tab === 'arena' && (
          <>
            <div>
              <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">
                Platform / Arena Şekli
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ARENA_SHAPES.map((ar) => (
                  <button
                    key={ar.id}
                    type="button"
                    onClick={() => onChangeCrusher({ arenaShape: ar.id })}
                    className={`px-2.5 py-1.5 rounded text-xs font-medium border text-left cursor-pointer ${
                      crusherConfig.arenaShape === ar.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#11151d] border-[#222a38] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {ar.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">
                Koç / Piston Çelik Malzemesi
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {RAM_MATERIALS.map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => onChangeCrusher({ ramMaterial: rm.id })}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded border text-left cursor-pointer ${
                      crusherConfig.ramMaterial === rm.id
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-[#11151d] border-[#222a38] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <span
                      className="w-6 h-4 rounded-sm border border-white/20 shrink-0"
                      style={{ background: rm.swatch }}
                    />
                    <span className="text-xs font-medium">{rm.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-1.5">
                Atölye Arka Planı
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {BACKDROP_STYLES.map((bk) => (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => onChangeCrusher({ backdrop: bk.id })}
                    className={`px-2 py-1.5 rounded text-xs border text-left cursor-pointer ${
                      crusherConfig.backdrop === bk.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#11151d] border-[#222a38] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {bk.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom backdrop image */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-num uppercase text-slate-400 flex items-center justify-between">
                <span>Arka Plan Logo / Görsel</span>
                {crusherConfig.customBackdropImage && (
                  <button
                    type="button"
                    onClick={() => onChangeCrusher({ customBackdropImage: null })}
                    className="text-red-400 hover:text-red-300 flex items-center gap-0.5 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Sil
                  </button>
                )}
              </div>
              <label className="flex items-center justify-center gap-2 px-3 py-2 rounded border border-dashed border-[#344156] bg-[#0e131b] hover:border-amber-400 text-xs text-slate-300 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>{crusherConfig.customBackdropImage ? 'Arka Planı Değiştir' : 'Logo / Arka Plan Yükle'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readFileAsDataURL(f, (url) => onChangeCrusher({ customBackdropImage: url }));
                    }
                  }}
                />
              </label>
            </div>
          </>
        )}

        {tab === 'seed' && (
          <>
            {/* Deterministic Seed Lock (Splitworks & BimBall feature) */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-num uppercase text-slate-400">
                Deterministik Simülasyon Seed
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={crusherConfig.seed}
                  onChange={(e) => onChangeCrusher({ seed: Math.max(1, parseInt(e.target.value, 10) || 101) })}
                  className="flex-1 px-2.5 py-1.5 rounded bg-[#090c11] border border-[#2a3445] font-mono-num text-sm text-amber-300 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => onChangeCrusher({ seedLocked: !crusherConfig.seedLocked })}
                  title={crusherConfig.seedLocked ? 'Seed kilitli (aynı koşu tekrarlanır)' : 'Seed açık (her yeniden başlatmada yeni)'}
                  className={`p-2 rounded border cursor-pointer ${
                    crusherConfig.seedLocked
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-[#121722] border-[#262f40] text-slate-400 hover:text-white'
                  }`}
                >
                  {crusherConfig.seedLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                </button>
              </div>
              <div className="text-[10px] text-slate-500">
                Kilidi açarsanız her &quot;Yeniden Başlat&quot; yeni bir fizik akışı üretir.
              </div>
            </div>

            {/* Splitworks 6-Check Viral Seed Scanner */}
            <div className="p-2.5 rounded-[6px] industrial-inset border border-rose-500/25 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono-num font-bold uppercase text-rose-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Splitworks 6-Kriter Tarayıcı
                </span>
              </div>
              <p className="text-[10px] text-slate-400 leading-snug">
                Aday seed&apos;leri hızlıca simüle eder; ilk ezilme, sessizlik limiti ve &quot;neredeyse&quot; hedef sayısını otomatik hesaplar.
              </p>
              <button
                type="button"
                disabled={isScanningSeed}
                onClick={onScanSeed}
                className="w-full py-2 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                {isScanningSeed ? 'Seed Taranıyor...' : 'Viral Seed Bul (6 Kontrol)'}
              </button>

              {seedReport && (
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className="text-white font-bold">Seed #{seedReport.seed}</span>
                    <span className={seedReport.passedChecks >= 4 ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                      {seedReport.passedChecks} / 6 GEÇTİ
                    </span>
                  </div>
                  <div className="space-y-1">
                    {seedReport.checks.map((ck) => (
                      <div key={ck.label} className="flex items-center justify-between text-[10px] gap-1">
                        <span className="flex items-center gap-1 text-slate-300 truncate">
                          {ck.pass ? (
                            <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                          ) : (
                            <X className="w-3 h-3 text-slate-500 shrink-0" />
                          )}
                          <span className="truncate">{ck.label}</span>
                        </span>
                        <span className="font-mono-num text-slate-400 shrink-0">{ck.detail}</span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplySeedReport(seedReport)}
                    className="w-full mt-1.5 py-1.5 rounded bg-emerald-600/80 hover:bg-emerald-500 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Seed #{seedReport.seed} & Hedef {seedReport.suggestedTarget} Uygula
                  </button>
                </div>
              )}
            </div>

            {/* Viral Overlay Text Controls */}
            <div className="space-y-2.5 pt-2 border-t border-[#222936]">
              <label className="flex items-center justify-between text-xs text-slate-200 font-medium cursor-pointer">
                <span>Ekran Üstü Soru & Sayaç</span>
                <input
                  type="checkbox"
                  checked={crusherConfig.showOverlay}
                  onChange={(e) => onChangeCrusher({ showOverlay: e.target.checked })}
                  className="accent-amber-400 w-4 h-4"
                />
              </label>

              <div className="space-y-1">
                <label className="text-[10px] font-mono-num uppercase text-slate-400">Üst Soru Başlığı</label>
                <input
                  type="text"
                  value={crusherConfig.hookText}
                  onChange={(e) => onChangeCrusher({ hookText: e.target.value })}
                  placeholder="2.100 topa ulaşabilecek mi?"
                  className="w-full px-2.5 py-1.5 rounded bg-[#090c11] border border-[#2a3445] text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono-num uppercase text-slate-400">Sayaç Hedef Sayısı</label>
                <input
                  type="number"
                  value={crusherConfig.targetQuestionCount}
                  onChange={(e) =>
                    onChangeCrusher({ targetQuestionCount: Math.max(10, parseInt(e.target.value, 10) || 1000) })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-[#090c11] border border-[#2a3445] font-mono-num text-xs text-amber-300 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono-num uppercase text-slate-400">Kanal Filigranı</label>
                <input
                  type="text"
                  value={crusherConfig.watermarkText}
                  onChange={(e) => onChangeCrusher({ watermarkText: e.target.value })}
                  placeholder="@kanaliniz"
                  className="w-full px-2.5 py-1.5 rounded bg-[#090c11] border border-[#2a3445] font-mono-num text-xs text-slate-200 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
