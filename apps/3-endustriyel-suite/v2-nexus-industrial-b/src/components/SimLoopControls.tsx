import React from 'react';
import { Language, SimLoopConfig, SimLoopExperimentId } from '../types/simulation';
import { SliderRow } from './CrusherControls';

interface Props {
  config: SimLoopConfig;
  lang: Language;
  onChange: (next: SimLoopConfig) => void;
  onRestart: () => void;
}

export const SimLoopControls: React.FC<Props> = ({ config, lang, onChange, onRestart }) => {
  const tr = lang === 'tr';
  const patch = (p: Partial<SimLoopConfig>) => onChange({ ...config, ...p });

  const experiments: { id: SimLoopExperimentId; tr: string; en: string; descTr: string; descEn: string }[] = [
    {
      id: 'pulley_lift',
      tr: '1 kg ile 10 kg Kaldırma',
      en: 'Can 1 kg Lift 10 kg?',
      descTr: '12 makara + sürtünme (%98 vs %97 testi)',
      descEn: '12-wheel tackle + per-pulley friction (98% vs 97%)',
    },
    {
      id: 'chaos_1001',
      tr: '1001 Sekme (Kaos)',
      en: '1001 Bounces Chaos',
      descTr: 'Mikrometrik farklarla deterministik ayrışma',
      descEn: 'Micron initial offset divergence over 1001 impacts',
    },
    {
      id: 'wall_impact',
      tr: '120 km/s Beton Duvar',
      en: '120 km/h Wall Impact',
      descTr: 'Rijit duruş vs Ezilme bölgesi G kuvveti',
      descEn: 'Rigid concrete stop vs Crumple zone G-force',
    },
    {
      id: 'light_dispersion',
      tr: 'Işık Dağılım Odası',
      en: 'Light Dispersion Chamber',
      descTr: 'Ayna yansıması vs Gerçek difüz oda saçılımı',
      descEn: 'Specular mirror beam vs real diffuse room light',
    },
    {
      id: 'balance_pivots',
      tr: 'Tork Denge Pivotları',
      en: 'Dynamic Torque Pivots',
      descTr: 'Ağırlıklara göre dinamik denge noktaları',
      descEn: 'Multi-lever pivots balancing dynamically under weight',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
          {tr ? 'Gerçek Mekanik Deneyleri (5 Mod)' : 'Real Mechanics Experiments (5)'}
        </div>
        {experiments.map((exp) => {
          const active = config.experiment === exp.id;
          return (
            <button
              key={exp.id}
              onClick={() => patch({ experiment: exp.id })}
              className={`w-full text-left p-2.5 rounded border transition ${
                active
                  ? 'bg-amber-500/15 border-amber-500 text-amber-200'
                  : 'bg-[#0e131b] border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-bold">{tr ? exp.tr : exp.en}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">{tr ? exp.descTr : exp.descEn}</div>
            </button>
          );
        })}
      </div>

      {config.experiment === 'pulley_lift' && (
        <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
          <div className="text-[11px] font-bold uppercase text-sky-300">
            {tr ? 'Makara & Sürtünme Parametreleri' : 'Pulley & Friction Rig'}
          </div>
          <SliderRow
            label={tr ? 'Her Makaradan Kalan Çekiş (η)' : 'Pull Surviving Each Pulley (η)'}
            value={`${Math.round(config.pulleyEfficiency * 100)}%`}
            min={0.9}
            max={1.0}
            step={0.01}
            val={config.pulleyEfficiency}
            onChange={(v) => patch({ pulleyEfficiency: v })}
          />
          <div className="grid grid-cols-3 gap-1.5">
            {[1.0, 0.98, 0.97].map((preset) => (
              <button
                key={preset}
                onClick={() => {
                  patch({ pulleyEfficiency: preset });
                  setTimeout(onRestart, 10);
                }}
                className={`py-1 rounded text-[11px] font-mono border ${
                  Math.abs(config.pulleyEfficiency - preset) < 0.005
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-bold'
                    : 'bg-[#090c10] border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {Math.round(preset * 100)}%
              </button>
            ))}
          </div>
          <SliderRow
            label={tr ? 'Halat / Makara Sayısı' : 'Rope Count'}
            value={`${config.pulleyRopes}`}
            min={2}
            max={16}
            step={2}
            val={config.pulleyRopes}
            onChange={(v) => patch({ pulleyRopes: v })}
          />
          <SliderRow
            label={tr ? 'Yük Kütlesi' : 'Load Mass'}
            value={`${config.loadMassKg} kg`}
            min={2}
            max={16}
            step={1}
            val={config.loadMassKg}
            onChange={(v) => patch({ loadMassKg: v })}
          />
          <button
            onClick={onRestart}
            className="w-full py-2 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/60 text-amber-200 text-xs font-bold"
          >
            {tr ? 'Ağırlığı Bırak & Test Et' : 'Drop & Run Test'}
          </button>
        </div>
      )}

      {config.experiment === 'chaos_1001' && (
        <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
          <SliderRow
            label={tr ? 'Top Sayısı' : 'Test Spheres'}
            value={`${config.chaosBalls}`}
            min={4}
            max={80}
            step={4}
            val={config.chaosBalls}
            onChange={(v) => patch({ chaosBalls: v })}
          />
          <SliderRow
            label={tr ? 'Başlangıç Farkı (µm)' : 'Initial Offset (µm)'}
            value={`${config.chaosOffsetMicrons.toFixed(1)} µm`}
            min={0.2}
            max={30}
            step={0.2}
            val={config.chaosOffsetMicrons}
            onChange={(v) => patch({ chaosOffsetMicrons: v })}
          />
          <SliderRow
            label={tr ? 'Simülasyon Hızı' : 'Speed'}
            value={`${config.chaosSpeed.toFixed(1)}x`}
            min={0.5}
            max={2.2}
            step={0.1}
            val={config.chaosSpeed}
            onChange={(v) => patch({ chaosSpeed: v })}
          />
        </div>
      )}

      {config.experiment === 'wall_impact' && (
        <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
          <SliderRow
            label={tr ? 'Çarpışma Hızı' : 'Impact Velocity'}
            value={`${config.impactSpeedKmh} km/h`}
            min={30}
            max={200}
            step={10}
            val={config.impactSpeedKmh}
            onChange={(v) => patch({ impactSpeedKmh: v })}
          />
          <SliderRow
            label={tr ? 'Ezilme Bölgesi Mesafesi' : 'Crumple Zone Distance'}
            value={`${config.crumpleZoneMeters.toFixed(2)} m`}
            min={0.1}
            max={1.2}
            step={0.05}
            val={config.crumpleZoneMeters}
            onChange={(v) => patch({ crumpleZoneMeters: v })}
          />
          <button
            onClick={onRestart}
            className="w-full py-2 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-200 text-xs font-bold"
          >
            {tr ? 'Çarpışma Testini Başlat' : 'Launch Crash Test'}
          </button>
        </div>
      )}

      {config.experiment === 'light_dispersion' && (
        <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
          <SliderRow
            label={tr ? 'Işın Sayısı' : 'Ray Count'}
            value={`${config.lightRays}`}
            min={12}
            max={96}
            step={6}
            val={config.lightRays}
            onChange={(v) => patch({ lightRays: v })}
          />
          <SliderRow
            label={tr ? 'Difüz Saçılım (0=Ayna, 100=Gerçek)' : 'Diffuse Scatter'}
            value={`${Math.round(config.diffuseSpread * 100)}%`}
            min={0}
            max={1.0}
            step={0.05}
            val={config.diffuseSpread}
            onChange={(v) => patch({ diffuseSpread: v })}
          />
          <SliderRow
            label={tr ? 'Yansıma Derinliği' : 'Max Bounces'}
            value={`${config.maxBounces}`}
            min={2}
            max={14}
            step={1}
            val={config.maxBounces}
            onChange={(v) => patch({ maxBounces: v })}
          />
        </div>
      )}

      {config.experiment === 'balance_pivots' && (
        <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
          {['Instagram', 'TikTok', 'Facebook', 'YouTube'].map((name, idx) => (
            <SliderRow
              key={name}
              label={`${name} (${tr ? 'Ağırlık' : 'Weight'})`}
              value={`${config.weights[idx].toFixed(1)}M`}
              min={1}
              max={80}
              step={0.5}
              val={config.weights[idx]}
              onChange={(v) => {
                const next = [...config.weights];
                next[idx] = v;
                patch({ weights: next });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
