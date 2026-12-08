import React from 'react';
import { LiveTelemetry, ModuleId } from '../types/studio';
import {
  Play,
  Pause,
  RotateCcw,
  PlusCircle,
  StepForward,
  Crosshair,
  AlertTriangle,
  Shuffle,
} from 'lucide-react';

interface TelemetryStripProps {
  activeModule: ModuleId;
  telemetry: LiveTelemetry;
  wallStrength: number;
  targetGoal: number;
}

export const TelemetryStrip: React.FC<TelemetryStripProps> = ({
  activeModule,
  telemetry,
  wallStrength,
}) => {
  const isTiml = activeModule === 'thisismyai';
  const fillPct = Math.min(120, Math.round(telemetry.fillRatio * 100));
  const intPct = Math.round(telemetry.integrityPct);
  const pressPct = Math.min(100, Math.round((telemetry.wallPressureMpa / Math.max(40, wallStrength)) * 100));

  const toneBadge = {
    idle: 'bg-zinc-800 text-zinc-400 border-zinc-700',
    normal: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/35',
    warning: 'bg-amber-500/15 text-amber-300 border-amber-500/45',
    critical: 'bg-red-500/20 text-red-300 border-red-500/60 animate-pulse',
    shattered: 'bg-red-600/25 text-red-200 border-red-500/70',
  }[telemetry.statusTone];

  if (isTiml) {
    return (
      <div className="w-full px-3 py-1.5 bg-[#0c0f15]/90 border-b border-white/[0.06] flex items-center justify-between gap-3 text-[10.5px] font-mono-num overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-3 shrink-0">
          <span className={`px-2 py-0.5 rounded border text-[9.5px] font-semibold tracking-wider ${toneBadge}`}>
            {telemetry.statusLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">BİLYE</span>
            <span className="text-zinc-100 font-bold">{telemetry.ballCount.toLocaleString('tr-TR')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">YERÇEKİMİ</span>
            <span className="text-rose-300">9.81 m/s²</span>
          </div>
          <div className="flex items-center gap-1.5 hidden sm:flex">
            <span className="text-zinc-500">SÜRE</span>
            <span className="text-zinc-300">{telemetry.elapsedSec.toFixed(1)}s</span>
          </div>
        </div>
        <span className="text-[9.5px] text-zinc-500 hidden md:inline shrink-0">
          Sahneyi sürükleyerek 3D kamera açısını çevirebilirsiniz
        </span>
      </div>
    );
  }

  return (
    <div className="w-full px-3 py-1.5 bg-[#0c0f15]/95 border-b border-white/[0.06] flex items-center justify-between gap-2.5 text-[10.5px] font-mono-num overflow-x-auto no-scrollbar shrink-0">
      <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
        {/* Status LED badge */}
        <span className={`px-2 py-0.5 rounded border text-[9px] font-semibold tracking-wider shrink-0 ${toneBadge}`}>
          {telemetry.statusLabel}
        </span>

        {/* Ball count */}
        <div className="flex items-baseline gap-1">
          <span className="text-[9px] text-zinc-500">TOP</span>
          <span className="text-white font-bold text-[12px]">
            {telemetry.ballCount.toLocaleString('tr-TR')}
          </span>
        </div>

        {/* Active true opposing pinches */}
        <div className="flex items-baseline gap-1 hidden sm:flex" title="Şu an gerçek çift yönlü sıkışma altındaki top sayısı">
          <span className="text-[9px] text-zinc-500">SIKIŞAN</span>
          <span className={telemetry.pinchedCount > 0 ? 'text-amber-300 font-bold' : 'text-zinc-500'}>
            {telemetry.pinchedCount}
          </span>
        </div>

        {/* Packing fill ratio bar */}
        <div className="flex items-center gap-1.5" title="Gerçek alan doluluk oranı (≥ %56 olunca hazne baskı altına girer)">
          <span className="text-[9px] text-zinc-500">DOLULUK</span>
          <div className="w-14 h-1.5 rounded-full bg-zinc-800 overflow-hidden hidden md:block">
            <div
              className={`h-full transition-all duration-150 ${
                fillPct >= 72 ? 'bg-red-500' : fillPct >= 56 ? 'bg-amber-400' : 'bg-cyan-400'
              }`}
              style={{ width: `${Math.min(100, fillPct)}%` }}
            />
          </div>
          <span
            className={
              fillPct >= 72 ? 'text-red-400 font-semibold' : fillPct >= 56 ? 'text-amber-300 font-semibold' : 'text-zinc-200'
            }
          >
            %{fillPct}
          </span>
        </div>

        {/* Real Wall Pressure (MPa) */}
        <div className="flex items-center gap-1.5" title="Dış çelik flanşa uygulanan anlık basınç">
          <span className="text-[9px] text-zinc-500">BASINÇ</span>
          <span
            className={
              pressPct >= 78 ? 'text-red-400 font-semibold' : pressPct >= 48 ? 'text-amber-300' : 'text-zinc-200'
            }
          >
            {Math.round(telemetry.wallPressureMpa)} <span className="text-zinc-500 text-[9px]">MPa</span>
          </span>
        </div>

        {/* Steel Integrity */}
        <div className="flex items-center gap-1.5" title="Çelik platform yapısal dayanımı">
          <span className="text-[9px] text-zinc-500">DAYANIM</span>
          <div className="w-14 h-1.5 rounded-full bg-zinc-800 overflow-hidden hidden sm:block">
            <div
              className={`h-full transition-all duration-150 ${
                intPct <= 30 ? 'bg-red-500' : intPct <= 70 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${intPct}%` }}
            />
          </div>
          <span className={intPct <= 30 ? 'text-red-400 font-bold' : intPct < 100 ? 'text-amber-300' : 'text-emerald-400'}>
            %{intPct}
          </span>
        </div>
      </div>

      {/* Bolts & time */}
      <div className="flex items-center gap-3 shrink-0 text-[10px] text-zinc-400 hidden xl:flex">
        <span>
          CIVATA{' '}
          <strong className={telemetry.boltsLost > 0 ? 'text-amber-300' : 'text-zinc-200'}>
            {telemetry.totalBolts - telemetry.boltsLost}/{telemetry.totalBolts}
          </strong>
        </span>
        <span>
          SÜRE <strong className="text-zinc-200">{telemetry.elapsedSec.toFixed(1)}s</strong>
        </span>
      </div>
    </div>
  );
};

interface TransportDeckProps {
  isTiml: boolean;
  isRunning: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  onStep: () => void;
  onDropBall: () => void;
  timeScale: number;
  onChangeTimeScale: (v: number) => void;
  showVectors: boolean;
  onToggleVectors: () => void;
}

export const TransportDeck: React.FC<TransportDeckProps> = ({
  isTiml,
  isRunning,
  onToggleRun,
  onReset,
  onStep,
  onDropBall,
  timeScale,
  onChangeTimeScale,
  showVectors,
  onToggleVectors,
}) => {
  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#0d1016]/92 backdrop-blur-md border border-white/12 shadow-[0_8px_28px_rgba(0,0,0,0.65)] max-w-[96vw] overflow-x-auto no-scrollbar">
      <button
        onClick={onToggleRun}
        title="Oynat / Duraklat (Space)"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-display font-semibold text-[11px] transition-all cursor-pointer shrink-0 ${
          isRunning
            ? 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700 border border-white/10'
            : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
        }`}
      >
        {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
        <span className="hidden sm:inline">{isRunning ? 'Duraklat' : 'Başlat'}</span>
      </button>

      <button
        onClick={onReset}
        title="Simülasyonu Sıfırla (R)"
        className="p-1.5 rounded-md bg-zinc-900/90 border border-white/[0.08] text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>

      {!isTiml && (
        <>
          <button
            onClick={onStep}
            title="Tek Kare İlerle (Duraklatılmışken incele)"
            className="p-1.5 rounded-md bg-zinc-900/90 border border-white/[0.08] text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onDropBall}
            title="Hazneye Ek Top Bırak (B veya sahneye tıkla)"
            className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25 text-[10.5px] font-medium transition-colors cursor-pointer shrink-0"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">+1 Top</span>
          </button>
        </>
      )}

      <div className="w-[1px] h-5 bg-white/10 mx-0.5 shrink-0" />

      {/* Speed / Slow-mo selector */}
      <div className="flex items-center gap-0.5 bg-[#080a0e] p-0.5 rounded border border-white/[0.06] shrink-0">
        {[0.25, 0.5, 1, 1.5].map((sp) => {
          const active = Math.abs(timeScale - sp) < 0.01;
          return (
            <button
              key={sp}
              onClick={() => onChangeTimeScale(sp)}
              className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] transition-colors cursor-pointer ${
                active ? 'bg-amber-500/25 text-amber-300 font-semibold' : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              {sp}x
            </button>
          );
        })}
      </div>

      {!isTiml && (
        <button
          onClick={onToggleVectors}
          title="Sıkışma Kuvvet Vektörleri (V)"
          className={`p-1.5 rounded-md border transition-colors cursor-pointer shrink-0 ${
            showVectors
              ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-300'
              : 'bg-zinc-900/90 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

interface ShatterBannerProps {
  telemetry: LiveTelemetry;
  targetGoal: number;
  seed: number;
  onReplay: () => void;
  onNewSeed: () => void;
}

export const ShatterBanner: React.FC<ShatterBannerProps> = ({
  telemetry,
  targetGoal,
  seed,
  onReplay,
  onNewSeed,
}) => {
  if (!telemetry.shattered) return null;
  const finalBalls = telemetry.shatterBallCount ?? telemetry.ballCount;
  const diff = targetGoal - finalBalls;
  const diffText =
    diff > 0
      ? `${targetGoal.toLocaleString('tr-TR')} hedefine ${diff.toLocaleString('tr-TR')} top kala patladı!`
      : `${targetGoal.toLocaleString('tr-TR')} hedefini ${Math.abs(diff).toLocaleString('tr-TR')} topla aştı!`;

  return (
    <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 w-[min(92%,360px)] rounded-lg bg-[#0d1016]/94 backdrop-blur-md border border-amber-500/55 shadow-[0_12px_40px_rgba(0,0,0,0.8)] overflow-hidden">
      <div className="h-1.5 w-full hazard-bar" />
      <div className="p-3 text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-red-300 font-mono-num text-[9.5px] font-bold tracking-wider">
          <AlertTriangle className="w-3 h-3" />
          ÇELİK PLATFORM PATLADI · SEED #{seed}
        </div>
        <div className="font-mono-num text-2xl font-bold text-white leading-none">
          {finalBalls.toLocaleString('tr-TR')}{' '}
          <span className="text-xs text-amber-400 font-normal">TOP</span>
        </div>
        <p className="text-[11px] text-zinc-300">{diffText}</p>
        <div className="flex items-center justify-center gap-3 text-[10px] font-mono-num text-zinc-400 pt-0.5">
          <span>Süre: {(telemetry.shatterTimeSec ?? telemetry.elapsedSec).toFixed(2)}s</span>
          <span>·</span>
          <span>Pik: {Math.round(telemetry.peakPressureMpa)} MPa</span>
          <span>·</span>
          <span>Doluluk: %{Math.round(telemetry.fillRatio * 100)}</span>
        </div>
        <div className="flex items-center gap-1.5 pt-1">
          <button
            onClick={onReplay}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-semibold text-[11px] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Aynı Seed Tekrar
          </button>
          <button
            onClick={onNewSeed}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-white/10 font-display font-semibold text-[11px] cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Yeni Seed
          </button>
        </div>
      </div>
    </div>
  );
};
