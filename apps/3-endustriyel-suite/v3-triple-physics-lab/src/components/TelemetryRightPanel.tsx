import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Flame,
  Gauge,
  Zap,
} from 'lucide-react';
import { ModuleId, SimTelemetry, TimlTelemetry } from '../types/simulation';

export interface QuickPreset {
  id: string;
  label: string;
  siteBadge: string;
  module: ModuleId;
  desc: string;
}

export const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'sw-hydraulic',
    label: '1 Top vs Hidrolik Pres',
    siteBadge: 'SPLITWORKS',
    module: 'splitworks',
    desc: 'Seed 101 · Çift kolonlu sanayi hidrolik pres',
  },
  {
    id: 'sw-gear',
    label: 'Çift Dişli Öğütücü',
    siteBadge: 'SPLITWORKS',
    module: 'splitworks',
    desc: 'Kenetlenen çelik dişli çarklar + halka patlaması',
  },
  {
    id: 'sw-vtwin',
    label: 'V-Twin Motor Bloğu',
    siteBadge: 'SPLITWORKS',
    module: 'splitworks',
    desc: 'Krank mili & çift silindir piston sıkıştırma',
  },
  {
    id: 'nbl-cpress',
    label: 'C-Press · Kare Kasa',
    siteBadge: 'NEXUSBOXLAB',
    module: 'nexusboxlab',
    desc: 'Yatay çift hidrolik pres · yüksek yoğunluk',
  },
  {
    id: 'nbl-quad',
    label: 'Quad Smash · Altıgen',
    siteBadge: 'NEXUSBOXLAB',
    module: 'nexusboxlab',
    desc: '4 köşeden kapanan ağır çelik plakalar',
  },
  {
    id: 'nbl-revolver',
    label: 'Revolver Rotor · Yıldız',
    siteBadge: 'NEXUSBOXLAB',
    module: 'nexusboxlab',
    desc: '6 sabit çelik pim arası döner rotor ezici',
  },
  {
    id: 'timl-tide',
    label: 'Tide Cone · 1.600 Bilye',
    siteBadge: 'THIS IS MY LABS',
    module: 'thisismylabs',
    desc: '9.81 m/s² parabol yerçekimi & canlı nota',
  },
  {
    id: 'timl-pixel',
    label: 'Pixel Me · 1.024 Kalp',
    siteBadge: 'THIS IS MY LABS',
    module: 'thisismylabs',
    desc: '1 → 1.024 bilyeye bölünen 32×32 mozaik',
  },
];

interface TelemetryRightPanelProps {
  activeModule: ModuleId;
  crushTelemetry: SimTelemetry;
  timlTelemetry: TimlTelemetry;
  onApplyPreset: (presetId: string) => void;
  onManualBurst: () => void;
}

export const TelemetryRightPanel: React.FC<TelemetryRightPanelProps> = ({
  activeModule,
  crushTelemetry,
  timlTelemetry,
  onApplyPreset,
  onManualBurst,
}) => {
  const isCrushModule = activeModule !== 'thisismylabs';

  return (
    <aside className="industrial-panel rounded-xl flex flex-col h-full overflow-hidden">
      <div className="px-3 py-2.5 border-b border-slate-800/90 bg-[#0b0e14] flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-amber-400" />
          <span className="font-display font-semibold text-xs tracking-wide text-slate-200">
            CANLI TELEMETRİ & KURALLAR
          </span>
        </div>
        <span className="text-[10px] font-mono-tech text-emerald-400">
          {isCrushModule ? `${crushTelemetry.fps} FPS` : '60 FPS'}
        </span>
      </div>

      <div className="p-3 overflow-y-auto space-y-3.5 flex-1">
        {isCrushModule ? (
          <>
            {/* Primary Digital Readouts */}
            <div className="grid grid-cols-2 gap-2">
              <MetricBox
                label="AKTİF TOP"
                value={crushTelemetry.ballCount.toLocaleString('tr-TR')}
                accent={crushTelemetry.platformBurst ? 'text-red-400' : 'text-amber-300'}
              />
              <MetricBox
                label="GERÇEK SIKIŞMA"
                value={crushTelemetry.crushCount.toLocaleString('tr-TR')}
                accent="text-emerald-300"
              />
              <MetricBox
                label="SÜRE"
                value={`${crushTelemetry.elapsedSec.toFixed(1)}s`}
                accent="text-slate-200"
              />
              <MetricBox
                label="İLK EZİLME"
                value={
                  crushTelemetry.firstCrushSec !== null
                    ? `${crushTelemetry.firstCrushSec.toFixed(2)}s`
                    : '—'
                }
                accent="text-cyan-300"
              />
            </div>

            {/* Platform Capacity & Overpressure Explosion Monitor */}
            <div
              className={`p-3 rounded-lg border transition ${
                crushTelemetry.platformBurst
                  ? 'bg-red-950/50 border-red-500/70'
                  : crushTelemetry.platformStressPct > 75
                  ? 'bg-orange-950/40 border-orange-500/60'
                  : 'bg-[#0a0d14] border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-mono-tech font-semibold flex items-center gap-1.5 text-slate-200">
                  <Gauge className="w-3.5 h-3.5 text-amber-400" />
                  PLATFORM BASINÇ & PATLAMA
                </span>
                <span
                  className={`text-xs font-mono-tech font-bold ${
                    crushTelemetry.platformBurst
                      ? 'text-red-400 animate-pulse'
                      : crushTelemetry.platformStressPct > 75
                      ? 'text-orange-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {crushTelemetry.platformBurst
                    ? 'PATLADI!'
                    : `%${crushTelemetry.platformStressPct}`}
                </span>
              </div>

              {/* Structural Stress Progress Bar */}
              <div className="h-2.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden mb-2.5">
                <div
                  className={`h-full transition-all duration-150 ${
                    crushTelemetry.platformBurst
                      ? 'bg-red-500 w-full'
                      : crushTelemetry.platformStressPct > 75
                      ? 'bg-gradient-to-r from-amber-500 to-red-500'
                      : 'bg-gradient-to-r from-emerald-500 via-amber-400 to-orange-500'
                  }`}
                  style={{
                    width: `${
                      crushTelemetry.platformBurst
                        ? 100
                        : Math.max(2, crushTelemetry.platformStressPct)
                    }%`,
                  }}
                />
              </div>

              {/* Arena Area Fill & Wall Pressure sub-metrics */}
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tech">
                <div className="bg-slate-900/70 rounded px-2 py-1 border border-slate-800/80 flex justify-between">
                  <span className="text-slate-400">Doluluk:</span>
                  <span className="text-amber-300">%{crushTelemetry.areaFillPct}</span>
                </div>
                <div className="bg-slate-900/70 rounded px-2 py-1 border border-slate-800/80 flex justify-between">
                  <span className="text-slate-400">Duvar İtki:</span>
                  <span className="text-orange-300">%{crushTelemetry.wallPressurePct}</span>
                </div>
              </div>

              {crushTelemetry.platformBurst ? (
                <div className="mt-2.5 p-2 rounded bg-red-500/15 border border-red-500/40 text-[11px] text-red-200 flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <strong>Platform Sığmadı ve Patladı!</strong>
                    <div className="font-mono-tech text-[10px] text-red-300 mt-0.5">
                      {(crushTelemetry.burstTimeSec ?? 0).toFixed(2)}s anında{' '}
                      {(crushTelemetry.burstBallCount ?? 0).toLocaleString('tr-TR')} top ile çelik halka parçalandı.
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  onClick={onManualBurst}
                  className="mt-2.5 w-full py-1.5 rounded-md bg-red-950/50 hover:bg-red-900/60 border border-red-500/40 text-[11px] font-semibold text-red-300 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Şimdi Test Patlatması Yap</span>
                </button>
              )}
            </div>

            {/* Live Compression Law Inspector */}
            <div className="p-2.5 rounded-lg bg-[#0a0d14] border border-slate-800 space-y-1.5">
              <div className="text-[11px] font-mono-tech uppercase text-emerald-400 flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                TOP SIKIŞMA DOĞRULAMASI
              </div>
              <ul className="text-[11px] text-slate-300 space-y-1">
                <li className="flex items-center justify-between">
                  <span className="text-slate-400">Anlık Sıkışan Top:</span>
                  <span className="font-mono-tech text-amber-300 font-semibold">
                    {crushTelemetry.activePinches} adet
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Son Ezilme Tipi:</span>
                  <span className="font-mono-tech text-[10px] text-emerald-300 truncate">
                    {crushTelemetry.lastPinchType}
                  </span>
                </li>
              </ul>
              <div className="pt-1.5 border-t border-slate-800/80 text-[10px] text-slate-400 leading-relaxed">
                • Çift karşıt yüzey normali (&gt;121°) zorunludur.<br />
                • Hareketli çelik parça kapanma basıncı şarttır.<br />
                • Serbest uçuş &amp; tek duvar çarpması asla bölünmez.
              </div>
            </div>
          </>
        ) : (
          /* Module 3 Telemetry */
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <MetricBox
                label="AKTİF BİLYE"
                value={timlTelemetry.activeMarbles.toLocaleString('tr-TR')}
                accent="text-cyan-300"
              />
              <MetricBox
                label="SÜRE"
                value={`${timlTelemetry.elapsedSec.toFixed(1)}s`}
                accent="text-slate-200"
              />
              <MetricBox
                label="İNİŞ / SANİYE"
                value={`${timlTelemetry.landingsPerSec}`}
                accent="text-amber-300"
              />
              <MetricBox
                label="SEKME AŞAMASI"
                value={`${timlTelemetry.bounceStage} / ${timlTelemetry.maxBounceStage}`}
                accent="text-emerald-300"
              />
            </div>
            <div className="p-2.5 rounded-lg bg-cyan-950/30 border border-cyan-500/30 text-[11px] text-slate-300 leading-relaxed">
              <strong className="text-cyan-300 block mb-1">This Is My Labs Fizik Notu</strong>
              Engine Lite faz-kaymalı parabolik yerçekimiyle müzik üretir; Pixel Me ise her sekmede 2× çoğalarak 1.024 bilyelik 32×32 mozaik oluşturur.
            </div>
          </div>
        )}

        {/* Quick 1-Click Viral Presets across ALL 3 sites */}
        <div className="pt-2 border-t border-slate-800/90">
          <div className="flex items-center gap-1.5 mb-2">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-300 font-semibold">
              1 TIKLA HAZIR SENARYOLAR
            </span>
          </div>
          <div className="space-y-1.5">
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => onApplyPreset(p.id)}
                className="w-full text-left p-2 rounded-lg bg-[#0b0e15] hover:bg-slate-800/70 border border-slate-800 hover:border-amber-500/40 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-slate-200 truncate">
                    {p.label}
                  </span>
                  <span
                    className={`text-[9px] font-mono-tech px-1.5 py-0.5 rounded shrink-0 ${
                      p.module === 'thisismylabs'
                        ? 'bg-cyan-500/15 text-cyan-300'
                        : p.module === 'splitworks'
                        ? 'bg-orange-500/15 text-orange-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {p.siteBadge}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5 truncate">{p.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};

const MetricBox: React.FC<{ label: string; value: string; accent: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="p-2.5 rounded-lg bg-[#0a0d14] border border-slate-800/90">
    <div className="text-[9px] font-mono-tech uppercase tracking-wider text-slate-500">
      {label}
    </div>
    <div className={`text-lg font-mono-tech font-bold leading-tight mt-0.5 ${accent}`}>
      {value}
    </div>
  </div>
);
