import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Flame, Gauge } from 'lucide-react';
import { ModuleId, SimulationTelemetry } from '../types/simulation';

interface TelemetryStripProps {
  module: ModuleId;
  machineId: string;
  telemetry: SimulationTelemetry;
  fillThreshold: number;
}

export const TelemetryStrip: React.FC<TelemetryStripProps> = ({
  module,
  machineId,
  telemetry,
  fillThreshold,
}) => {
  const isCrusher =
    (module === 'nexusboxlab' || module === 'splitworks' || module === 'bimball') &&
    machineId !== 'bb-color-takeover';

  const fillPct = Math.min(100, Math.round((telemetry.packingRatio / Math.max(0.25, fillThreshold)) * 100));
  const integrityPct = Math.round(telemetry.ringIntegrity);
  const isCritical = telemetry.status === 'critical';
  const isBreached = telemetry.status === 'breached';

  if (module === 'simlooplab' && telemetry.simloopReadout) {
    return (
      <div className="shrink-0 h-11 px-3 border-b border-[#1f2633] bg-[#0b0e14]/95 flex items-center justify-between gap-3 overflow-x-auto select-none">
        <div className="flex items-center gap-4">
          {telemetry.simloopReadout.map((item) => (
            <div key={item.label} className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-[10px] font-mono-num text-slate-500 uppercase">{item.label}</span>
              <span
                className={`text-sm font-mono-num font-bold ${
                  item.tone === 'green'
                    ? 'text-emerald-400'
                    : item.tone === 'red'
                      ? 'text-red-400'
                      : item.tone === 'cyan'
                        ? 'text-sky-400'
                        : 'text-amber-400'
                }`}
              >
                {item.value}
              </span>
              {item.unit && <span className="text-[10px] font-mono-num text-slate-400">{item.unit}</span>}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono-num text-slate-400 shrink-0">
          <span>{telemetry.elapsedTime.toFixed(1)}s</span>
          <span className="text-emerald-400">{telemetry.fps} FPS</span>
        </div>
      </div>
    );
  }

  if (module === 'thisismyai') {
    return (
      <div className="shrink-0 h-11 px-3 border-b border-[#1f2633] bg-[#0b0e14]/95 flex items-center justify-between gap-3 overflow-x-auto select-none">
        <div className="flex items-center gap-5">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] font-mono-num text-slate-500">AKTİF BİLYE</span>
            <span className="text-sm font-mono-num font-bold text-sky-400">
              {telemetry.ballCount.toLocaleString('tr-TR')}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] font-mono-num text-slate-500">İNİŞ / NOTA</span>
            <span className="text-sm font-mono-num font-bold text-slate-200">
              {telemetry.totalCrushes.toLocaleString('tr-TR')}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono-num text-sky-300/90 bg-sky-500/10 border border-sky-500/25 px-2 py-0.5 rounded">
            <Activity className="w-3 h-3" />
            {telemetry.lastPinchType}
          </div>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono-num text-slate-400 shrink-0">
          <span>{telemetry.elapsedTime.toFixed(1)}s</span>
          <span className="text-emerald-400">{telemetry.fps} FPS</span>
        </div>
      </div>
    );
  }

  if (machineId === 'bb-color-takeover' && telemetry.colorScores) {
    return (
      <div className="shrink-0 h-11 px-3 border-b border-[#1f2633] bg-[#0b0e14]/95 flex items-center justify-between gap-3 overflow-x-auto select-none">
        <div className="flex items-center gap-3">
          {telemetry.colorScores.map((s) => (
            <div key={s.label} className="flex items-center gap-1.5 text-xs font-mono-num">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              <span className="text-slate-300 font-semibold">{s.pct.toFixed(0)}%</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono-num text-slate-400">
          <span>DÖNÜŞÜM: {telemetry.totalCrushes}</span>
          <span>{telemetry.elapsedTime.toFixed(1)}s</span>
          <span className="text-emerald-400">{telemetry.fps} FPS</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 h-12 px-3 border-b flex items-center justify-between gap-3 overflow-x-auto select-none transition-colors ${
        isBreached
          ? 'bg-red-950/50 border-red-500/50 hazard-stripe-danger'
          : isCritical
            ? 'bg-amber-950/35 border-amber-500/45 hazard-stripe-subtle'
            : 'bg-[#0b0e14]/95 border-[#1f2633]'
      }`}
    >
      <div className="flex items-center gap-3.5 lg:gap-5">
        {/* Ball Count */}
        <div className="leading-none whitespace-nowrap">
          <div className="text-[9px] font-mono-num text-slate-500 uppercase tracking-wider">TOP SAYISI</div>
          <div className="text-sm font-mono-num font-bold text-amber-400 mt-0.5">
            {telemetry.ballCount.toLocaleString('tr-TR')}
            <span className="text-[10px] font-normal text-slate-500 ml-1">
              /{telemetry.estimatedCapacity.toLocaleString('tr-TR')}
            </span>
          </div>
        </div>

        {/* Packing Density Fill Bar */}
        {isCrusher && (
          <div className="leading-none w-24 sm:w-28 shrink-0">
            <div className="flex items-center justify-between text-[9px] font-mono-num">
              <span className="text-slate-500">DOLULUK</span>
              <span className={fillPct >= 85 ? 'text-red-400 font-bold' : fillPct >= 60 ? 'text-amber-300' : 'text-slate-300'}>
                %{fillPct}
              </span>
            </div>
            <div className="h-1.5 mt-1 rounded-full bg-[#171d27] overflow-hidden border border-white/5">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${fillPct}%`,
                  backgroundColor: fillPct >= 88 ? '#ef4444' : fillPct >= 62 ? '#f59e0b' : '#22c55e',
                }}
              />
            </div>
          </div>
        )}

        {/* Hydraulic Hoop Wall Pressure (Bar) */}
        <div className="leading-none whitespace-nowrap">
          <div className="text-[9px] font-mono-num text-slate-500 flex items-center gap-1">
            <Gauge className="w-2.5 h-2.5" /> BASINÇ
          </div>
          <div
            className={`text-sm font-mono-num font-bold mt-0.5 ${
              telemetry.wallPressureBar > 240
                ? 'text-red-400'
                : telemetry.wallPressureBar > 120
                  ? 'text-amber-300'
                  : 'text-sky-400'
            }`}
          >
            {telemetry.wallPressureBar.toFixed(0)} <span className="text-[10px] font-normal text-slate-500">Bar</span>
          </div>
        </div>

        {/* Ring Structural Integrity */}
        <div className="leading-none w-24 shrink-0 hidden sm:block">
          <div className="flex items-center justify-between text-[9px] font-mono-num">
            <span className="text-slate-500">BÜTÜNLÜK</span>
            <span className={integrityPct < 45 ? 'text-red-400 font-bold' : integrityPct < 85 ? 'text-amber-400' : 'text-emerald-400'}>
              %{integrityPct}
            </span>
          </div>
          <div className="h-1.5 mt-1 rounded-full bg-[#171d27] overflow-hidden border border-white/5">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${integrityPct}%`,
                backgroundColor: integrityPct < 40 ? '#ef4444' : integrityPct < 80 ? '#f59e0b' : '#10b981',
              }}
            />
          </div>
        </div>

        {/* Live Active Pinch Proof Badge */}
        <div
          className={`hidden xl:flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-mono-num border whitespace-nowrap ${
            isBreached
              ? 'bg-red-500/20 border-red-400 text-red-200 font-bold'
              : isCritical
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : telemetry.pinchingNow > 0
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-[#121721] border-[#252f40] text-slate-400'
          }`}
        >
          {isBreached ? (
            <>
              <Flame className="w-3 h-3 text-red-400" />
              HALKA PARÇALANDI ({telemetry.breachTime?.toFixed(1)}s)
            </>
          ) : isCritical ? (
            <>
              <AlertTriangle className="w-3 h-3 text-amber-400 led-pulse" />
              KRİTİK ÇATLAMA · {telemetry.pinchingNow} SIKIŞAN
            </>
          ) : telemetry.pinchingNow > 0 ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              {telemetry.pinchingNow} TOP SIKIŞIYOR · {telemetry.totalCrushes} EZME
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              SIKIŞMA BEKLENİYOR · {telemetry.totalCrushes} EZME
            </>
          )}
        </div>
      </div>

      {/* Right: Timer & FPS */}
      <div className="flex items-center gap-3 text-[11px] font-mono-num text-slate-300 shrink-0">
        <span>{telemetry.elapsedTime.toFixed(1)}s</span>
        <span className="text-emerald-400 text-[10px]">{telemetry.fps} FPS</span>
      </div>
    </div>
  );
};
