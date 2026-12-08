import React from 'react';
import { AlertTriangle, Flame, ShieldCheck } from 'lucide-react';
import type { SimConfig, SimTelemetry } from '../types/sim';

interface PressureGaugeProps {
  telemetry: SimTelemetry;
  config: SimConfig;
  onManualBurst: () => void;
}

export const PressureGauge: React.FC<PressureGaugeProps> = ({
  telemetry,
  config,
  onManualBurst,
}) => {
  const isBurst = telemetry.phase === 'bursting';
  const isCrit = telemetry.phase === 'critical';
  const stress = Math.min(100, Math.max(0, telemetry.wallStress));
  const fill = Math.min(100, Math.max(0, telemetry.fillPercent));

  const targetLabel =
    config.burstMode === 'auto-pressure'
      ? `%${config.autoBurstFillPercent}`
      : config.burstMode === 'ball-count'
      ? `${config.burstBallCount} top`
      : config.burstMode === 'timer'
      ? `${config.burstTimerSeconds}s`
      : '∞';

  return (
    <div className="hidden md:flex flex-col items-center gap-2 bg-[#0c1017]/90 backdrop-blur-md border border-[#252d3d] rounded-lg p-2.5 w-[74px] shadow-2xl">
      {/* Warning Beacon Lamp */}
      <div
        className={`w-full py-1 rounded flex flex-col items-center justify-center border text-[8px] font-mono-tech font-bold tracking-wider ${
          isBurst
            ? 'bg-red-600/30 border-red-400 text-red-200 animate-pulse-fast'
            : isCrit
            ? 'bg-red-500/25 border-red-500 text-red-300 animate-pulse-fast'
            : stress >= 70
            ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
        }`}
      >
        {isBurst || isCrit || stress >= 70 ? (
          <AlertTriangle className="w-3.5 h-3.5 mb-0.5" />
        ) : (
          <ShieldCheck className="w-3.5 h-3.5 mb-0.5" />
        )}
        <span>{isBurst ? 'PATLADI' : isCrit ? 'KRİTİK' : stress >= 70 ? 'YÜKSEK' : 'NORMAL'}</span>
      </div>

      {/* Vertical Dual Bar: Hydraulic Stress + Fill */}
      <div className="relative h-44 w-7 rounded bg-[#07090e] border border-[#2b3446] overflow-hidden p-0.5 flex flex-col justify-end">
        {/* Tick lines */}
        {[25, 50, 75, 90].map((tick) => (
          <div
            key={tick}
            style={{ bottom: `${tick}%` }}
            className={`absolute left-0 right-0 h-px z-10 ${
              tick === 90 ? 'bg-red-500/60' : 'bg-slate-500/25'
            }`}
          />
        ))}
        {/* Threshold marker in auto-pressure mode */}
        {config.burstMode === 'auto-pressure' && (
          <div
            style={{ bottom: `${Math.min(98, config.autoBurstFillPercent)}%` }}
            title={`Patlama Eşiği: %${config.autoBurstFillPercent}`}
            className="absolute left-0 right-0 h-0.5 bg-amber-300 z-20 shadow-[0_0_6px_#fbbf24]"
          />
        )}
        <div
          style={{ height: `${isBurst ? 100 : Math.max(fill, stress * 0.92)}%` }}
          className={`w-full rounded-sm transition-all duration-100 ${
            isBurst || isCrit
              ? 'bg-gradient-to-t from-red-700 via-red-500 to-amber-300'
              : stress >= 70
              ? 'bg-gradient-to-t from-amber-600 via-amber-400 to-red-400'
              : 'bg-gradient-to-t from-cyan-700 via-cyan-400 to-emerald-300'
          }`}
        />
      </div>

      {/* Numeric readouts */}
      <div className="w-full text-center font-mono-tech leading-tight space-y-1">
        <div>
          <div className="text-[12px] font-bold text-white">{telemetry.pressureBar}</div>
          <div className="text-[8px] text-slate-400">BAR</div>
        </div>
        <div className="h-px bg-[#202736]" />
        <div>
          <div className="text-[11px] font-bold text-amber-400">%{fill}</div>
          <div className="text-[8px] text-slate-500">EŞİK {targetLabel}</div>
        </div>
      </div>

      {/* Pinched balls right now indicator */}
      <div
        title="Şu anda gerçekten iki yüzey arasında sıkışan top sayısı"
        className={`w-full text-center py-0.5 rounded text-[9px] font-mono-tech border ${
          telemetry.pinchedNow > 0
            ? 'bg-amber-500/20 border-amber-400/60 text-amber-300 font-bold'
            : 'bg-[#10151f] border-[#1f2736] text-slate-500'
        }`}
      >
        SIK: {telemetry.pinchedNow}
      </div>

      {/* Emergency Detonate button */}
      <button
        onClick={onManualBurst}
        disabled={isBurst}
        title="Acil Aşırı Basınç — Platformu Şimdi Patlat (B)"
        className="w-full py-1.5 rounded bg-red-600/20 hover:bg-red-600/40 border border-red-500/45 text-red-300 flex items-center justify-center transition disabled:opacity-35 cursor-pointer"
      >
        <Flame className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
