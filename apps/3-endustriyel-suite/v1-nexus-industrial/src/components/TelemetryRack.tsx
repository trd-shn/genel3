import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Flame,
  Gauge,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { CrusherConfig, Language, ModuleId, SimulationTelemetry } from '../types/simulation';

interface Props {
  activeModule: ModuleId;
  lang: Language;
  telemetry: SimulationTelemetry;
  crusherConfig: CrusherConfig;
  timlMarbles: number;
  timlLandings: number;
  simLoopTime: number;
  onApplyPreset: (preset: 'fast_burst' | 'classic_1ball' | 'zero_g_chaos' | 'heavy_press') => void;
  onForceExplode: () => void;
}

export const TelemetryRack: React.FC<Props> = ({
  activeModule,
  lang,
  telemetry,
  crusherConfig,
  timlMarbles,
  timlLandings,
  simLoopTime,
  onApplyPreset,
  onForceExplode,
}) => {
  const tr = lang === 'tr';
  const isCrusher = activeModule === 'nexusbox' || activeModule === 'splitworks' || activeModule === 'bimball';
  const packPct = Math.min(100, Math.round(telemetry.packingRatio * 100));
  const integrity = Math.round(telemetry.platformIntegrity);

  return (
    <div className="flex flex-col h-full overflow-y-auto p-3.5 space-y-3.5 bg-[#0b0e14]">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-amber-400" />
          {tr ? 'Canlı Telemetri' : 'Live Telemetry'}
        </span>
        <span className="text-[11px] font-mono text-emerald-400">{telemetry.fps} FPS</span>
      </div>

      {isCrusher ? (
        <>
          {/* Primary Counters */}
          <div className="grid grid-cols-2 gap-2">
            <MetricBox
              label={tr ? 'AKTİF TOP' : 'ACTIVE BALLS'}
              value={telemetry.ballCount.toLocaleString()}
              accent="text-amber-300"
            />
            <MetricBox
              label={tr ? 'GERÇEK EZİLME' : 'VERIFIED CRUSHES'}
              value={telemetry.crushCount.toLocaleString()}
              accent="text-sky-300"
            />
            <MetricBox
              label={tr ? 'HIZ ÇARPANI' : 'SPEED MULT'}
              value={`${telemetry.currentSpeedMultiplier.toFixed(2)}x`}
              accent="text-slate-100"
            />
            <MetricBox
              label={tr ? 'SÜRE' : 'ELAPSED'}
              value={`${telemetry.elapsedTime.toFixed(1)} s`}
              accent="text-slate-100"
            />
          </div>

          {/* Platform Stress & Explosion Gauge */}
          <div
            className={`rounded-md border p-3 space-y-2.5 ${
              telemetry.platformExploded
                ? 'bg-rose-950/35 border-rose-500/70'
                : integrity < 45
                ? 'bg-amber-950/30 border-amber-500/60'
                : 'bg-[#10151f] border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-slate-200">
                <Gauge className="w-3.5 h-3.5 text-amber-400" />
                {tr ? 'Platform Basıncı & Bütünlük' : 'Platform Load & Integrity'}
              </span>
              <span
                className={`font-mono ${
                  telemetry.platformExploded
                    ? 'text-rose-400'
                    : integrity < 45
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                {telemetry.platformExploded ? (tr ? 'PATLADI!' : 'SHATTERED!') : `${integrity}%`}
              </span>
            </div>

            {/* Packing Fill Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>{tr ? 'PLATFORM DOLULUĞU' : 'PACKING FILL'}</span>
                <span>{packPct}%</span>
              </div>
              <div className="h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    packPct > 78 ? 'bg-rose-500' : packPct > 55 ? 'bg-amber-400' : 'bg-sky-400'
                  }`}
                  style={{ width: `${packPct}%` }}
                />
              </div>
            </div>

            {/* Structural Integrity Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>{tr ? 'DUVAR BASINCI' : 'WALL STRESS'}</span>
                <span>{Math.round(telemetry.wallPressureMPa)} MPa</span>
              </div>
              <div className="h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    integrity < 35 ? 'bg-rose-500' : integrity < 70 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${integrity}%` }}
                />
              </div>
            </div>

            {telemetry.platformExploded ? (
              <div className="text-[11px] font-mono text-rose-200 bg-rose-900/40 rounded p-2 border border-rose-500/40">
                {tr
                  ? `Platform ${telemetry.explosionTime?.toFixed(2)}s anında ${telemetry.explosionBallCount?.toLocaleString()} topla patladı!`
                  : `Platform burst at ${telemetry.explosionTime?.toFixed(2)}s with ${telemetry.explosionBallCount?.toLocaleString()} balls!`}
              </div>
            ) : (
              <button
                onClick={onForceExplode}
                className="w-full py-1.5 rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/50 text-[11px] font-semibold text-rose-300 flex items-center justify-center gap-1.5 transition"
              >
                <Flame className="w-3.5 h-3.5" />
                {tr ? 'Manuel Patlama Testi' : 'Test Platform Burst'}
              </button>
            )}
          </div>

          {/* Anti-False-Pop Proof Box */}
          <div className="bg-[#10151f] border border-emerald-900/50 rounded-md p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
              <ShieldCheck className="w-4 h-4" />
              {tr ? 'Top Sıkışma Doğrulama Sayacı' : 'Pinch Guard Diagnostics'}
            </div>
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-slate-400">{tr ? 'Aktif Çift-Yüzey Sıkışma' : 'Active 2-Sided Pinches'}</span>
              <span className="text-amber-300">{telemetry.activePinches}</span>
            </div>
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-slate-400">{tr ? 'Reddedilen Tek Çarpma' : 'Rejected Single Bounces'}</span>
              <span className="text-emerald-400">{telemetry.rejectedSingleBounces.toLocaleString()}</span>
            </div>
            <p className="text-[10px] text-slate-400 leading-tight pt-1">
              {tr
                ? 'Tek darbede patlama her zaman engellenir; sadece gerçek sıkışma çoğaltır.'
                : 'Single-surface impacts are strictly ignored; only true jaw-wall or jaw-jaw compression multiplies.'}
            </p>
          </div>

          {/* Splitworks 6-Check Director Scorecard */}
          {activeModule === 'splitworks' && (
            <div className="bg-[#10151f] border border-slate-800 rounded-md p-3 space-y-1.5">
              <div className="text-[11px] font-bold uppercase text-sky-300 mb-1">
                {tr ? 'Splitworks 6-Check Kalite Testi' : 'Splitworks 6-Check Validator'}
              </div>
              <CheckRow
                ok={telemetry.firstCrushTime !== null && telemetry.firstCrushTime >= 0.15 && telemetry.firstCrushTime <= 2.2}
                label={tr ? 'İlk ezme (0.15–2.2s)' : 'First crush (0.15–2.2s)'}
                val={telemetry.firstCrushTime !== null ? `${telemetry.firstCrushTime.toFixed(2)}s` : '—'}
              />
              <CheckRow
                ok={(telemetry.ballsAt5s ?? telemetry.ballCount) >= 4}
                label={tr ? '5. saniyede ≥ 4 top' : '≥ 4 balls by 5s'}
                val={`${telemetry.ballsAt5s ?? telemetry.ballCount}`}
              />
              <CheckRow
                ok={telemetry.maxSilenceGap <= 2.6}
                label={tr ? 'Maks sessizlik ≤ 2.6s' : 'Max silence ≤ 2.6s'}
                val={`${telemetry.maxSilenceGap.toFixed(1)}s`}
              />
              <CheckRow
                ok={telemetry.platformExploded && (telemetry.explosionTime ?? 0) >= 12}
                label={tr ? 'Platform kırılımı' : 'Ring gives way'}
                val={telemetry.explosionTime ? `${telemetry.explosionTime.toFixed(1)}s` : tr ? 'Bekliyor' : 'Pending'}
              />
            </div>
          )}

          {/* Takeover Live Standings */}
          {crusherConfig.machineId === 'bb_color_takeover' && telemetry.teamShares && (
            <div className="bg-[#10151f] border border-slate-800 rounded-md p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase text-slate-300">
                {tr ? 'Takım Hakimiyeti' : 'Territory Shares'}
              </div>
              {telemetry.teamShares.map((t) => (
                <div key={t.name} className="space-y-0.5">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: t.color }} />
                      {t.name} ({t.balls})
                    </span>
                    <span className="text-slate-300">{t.pct.toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Scenario Presets */}
          <div className="bg-[#10151f] border border-slate-800 rounded-md p-3 space-y-2">
            <div className="text-[11px] font-bold uppercase text-slate-300 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              {tr ? 'Hızlı Senaryolar' : 'Quick Presets'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onApplyPreset('classic_1ball')}
                className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 text-left"
              >
                {tr ? '1 Top Klasik' : '1 Ball Classic'}
              </button>
              <button
                onClick={() => onApplyPreset('fast_burst')}
                className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-amber-300 text-left"
              >
                {tr ? 'Hızlı Patlama' : 'Fast Burst'}
              </button>
              <button
                onClick={() => onApplyPreset('zero_g_chaos')}
                className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-sky-300 text-left"
              >
                {tr ? '0g Uzay Kaosu' : 'Zero-G Chaos'}
              </button>
              <button
                onClick={() => onApplyPreset('heavy_press')}
                className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-emerald-300 text-left"
              >
                {tr ? 'Ağır Sanayi 3x' : 'Heavy 3x Copy'}
              </button>
            </div>
          </div>
        </>
      ) : activeModule === 'thisismyai' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <MetricBox label={tr ? 'AKTİF BİLYE' : 'MARBLES'} value={timlMarbles.toLocaleString()} accent="text-amber-300" />
            <MetricBox label={tr ? 'İNİŞ NOTASI' : 'LANDINGS'} value={timlLandings.toLocaleString()} accent="text-sky-300" />
          </div>
          <div className="bg-[#10151f] border border-slate-800 rounded-md p-3 text-xs text-slate-300 space-y-1.5">
            <div className="font-bold text-amber-300">TIML Engine Fizik Kuralı</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {tr
                ? 'Her bilye gerçek 9.81 m/s² parabolü izler. Sadece fırlatma fazı kaydırılarak koni, galaksi ve 32×32 piksel portreler oluşturulur.'
                : 'Every marble flies a true 9.81 m/s² parabola. Pure launch timing phase shifts draw cones, galaxies, and 1,024-marble portraits.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <MetricBox label={tr ? 'SİMÜLASYON SÜRESİ' : 'SIM TIME'} value={`${simLoopTime.toFixed(1)} s`} accent="text-sky-300" />
            <MetricBox label={tr ? 'MOTOR' : 'SOLVER'} value="RK4 / Exact" accent="text-emerald-300" />
          </div>
          <div className="bg-[#10151f] border border-slate-800 rounded-md p-3 text-xs text-slate-300 space-y-1.5">
            <div className="font-bold text-sky-300">SimLoop Lab Mekanik Motoru</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {tr
                ? 'Makara sürtünmesi (η = %98 vs %97), mikronluk kaos ayrışması, çarpışma G kuvveti ve optik saçılım gerçek denklemlerle çözülür.'
                : 'Pulley friction (η = 98% vs 97%), micron chaos divergence, concrete wall G-force impulse, and light dispersion solved with real mechanics.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

const MetricBox: React.FC<{ label: string; value: string; accent: string }> = ({ label, value, accent }) => (
  <div className="bg-[#10151f] border border-slate-800 rounded-md p-2.5">
    <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">{label}</div>
    <div className={`text-base font-mono font-bold mt-0.5 tabular-nums ${accent}`}>{value}</div>
  </div>
);

const CheckRow: React.FC<{ ok: boolean; label: string; val: string }> = ({ ok, label, val }) => (
  <div className="flex items-center justify-between text-[11px]">
    <span className="flex items-center gap-1.5 text-slate-300">
      {ok ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <AlertTriangle className="w-3.5 h-3.5 text-slate-500" />}
      {label}
    </span>
    <span className={`font-mono ${ok ? 'text-emerald-300' : 'text-slate-400'}`}>{val}</span>
  </div>
);
