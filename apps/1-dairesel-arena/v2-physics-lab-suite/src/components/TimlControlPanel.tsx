import React, { useRef, useState } from 'react';
import {
  Camera,
  Grid3X3,
  ImagePlus,
  Music,
  Orbit,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  PIXEL_PRESETS,
  TIML_INSTRUMENTS,
  TIML_LOOPS,
  TIML_PALETTES,
  TIML_SCALES,
} from '../sim/catalog';
import { TimlConfig, TimlInstrumentId, TimlLoopId, TimlTelemetry } from '../sim/types';

interface TimlControlPanelProps {
  config: TimlConfig;
  telemetry: TimlTelemetry;
  onChange: (patch: Partial<TimlConfig>) => void;
  onSelectLoop: (id: TimlLoopId) => void;
  onReplayPixel: () => void;
  onResetCamera: () => void;
  onPreviewInstrument: (inst: TimlInstrumentId) => void;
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
      <span className="font-mono-tech text-sky-300 font-semibold">{valueText}</span>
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
    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-[#0b1018] border border-[#202c3d] hover:border-sky-500/40 transition-colors text-left cursor-pointer"
  >
    <div className="min-w-0">
      <div className="text-[11px] font-medium text-slate-200">{label}</div>
      {sub && <div className="text-[9.5px] text-slate-500 leading-tight mt-0.5">{sub}</div>}
    </div>
    <span
      className={`w-8 h-4.5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? 'bg-sky-500 justify-end' : 'bg-[#253142] justify-start'
      }`}
    >
      <span className="w-3.5 h-3.5 rounded-full bg-white shadow" />
    </span>
  </button>
);

const SectionTitle: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({ children, right }) => (
  <div className="flex items-center justify-between pt-2 pb-1 border-b border-[#1d2838]">
    <h3 className="font-display text-[11px] font-bold tracking-[0.12em] uppercase text-slate-400">
      {children}
    </h3>
    {right}
  </div>
);

export const TimlControlPanel: React.FC<TimlControlPanelProps> = ({
  config,
  telemetry,
  onChange,
  onSelectLoop,
  onReplayPixel,
  onResetCamera,
  onPreviewInstrument,
  onCloseMobile,
}) => {
  const [packFilter, setPackFilter] = useState<'all' | 1 | 2>('all');
  const [tab, setTab] = useState<'design' | 'optics' | 'audio'>('design');
  const fileRef = useRef<HTMLInputElement>(null);

  const activeLoop = TIML_LOOPS.find((l) => l.id === config.loopId) ?? TIML_LOOPS[0];
  const visibleLoops = packFilter === 'all' ? TIML_LOOPS : TIML_LOOPS.filter((l) => l.volume === packFilter);

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : null;
      if (url) onChange({ pixelCustomImage: url, pixelPreset: 'custom' });
    };
    reader.readAsDataURL(file);
  };

  return (
    <aside className="w-[336px] max-w-[90vw] h-full flex flex-col bg-[#0f141d] border-r border-[#1f2b3c] select-none shrink-0">
      {/* Sub-mode switcher: Engine Lite (18 Loops) vs Pixel Me (1 -> 1,024 Marbles) */}
      <div className="p-2 bg-[#0a0e16] border-b border-[#1f2b3c] space-y-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              onChange({ subMode: 'engine-lite' });
              setTab('design');
            }}
            className={`flex-1 py-1.5 px-2 rounded text-[11px] font-display font-bold tracking-wide flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
              config.subMode === 'engine-lite'
                ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.18)]'
                : 'bg-[#121824] border-[#212d3f] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Orbit className="w-3.5 h-3.5" />
            <span>Engine Lite (18)</span>
          </button>
          <button
            onClick={() => {
              onChange({ subMode: 'pixel-me', cameraTilt: 0.96, autoOrbit: false, cameraYaw: 0 });
              setTab('design');
            }}
            className={`flex-1 py-1.5 px-2 rounded text-[11px] font-display font-bold tracking-wide flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
              config.subMode === 'pixel-me'
                ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.18)]'
                : 'bg-[#121824] border-[#212d3f] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>Pixel Me 1024</span>
          </button>
          {onCloseMobile && (
            <button onClick={onCloseMobile} className="lg:hidden p-1.5 rounded bg-[#161e2b] text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Inspector Sub-tabs */}
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'design', label: config.subMode === 'engine-lite' ? 'Loop Deseni' : '32×32 Görsel', icon: Sparkles },
              { id: 'optics', label: 'Kamera & Işık', icon: Camera },
              { id: 'audio', label: 'Nota & Ses', icon: Music },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 py-1 px-1.5 rounded text-[10.5px] font-medium flex items-center justify-center gap-1 border transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-[#172131] border-sky-500/45 text-sky-200'
                  : 'bg-transparent border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto ind-scroll p-3 space-y-3.5">
        {tab === 'design' && config.subMode === 'engine-lite' && (
          <>
            {/* Info card */}
            <div className="rounded-md bg-[#0a0f17] border border-sky-500/30 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display font-bold text-[13px] text-white flex items-center gap-1.5">
                  {activeLoop.name}
                  <span className="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                    VOL.{activeLoop.volume}
                  </span>
                </div>
                <span className="text-[9.5px] font-mono-tech text-slate-500">9.81 m/s²</span>
              </div>
              <div className="text-[11px] text-sky-200/80 font-medium">{activeLoop.trName}</div>
              <p className="text-[10.5px] text-slate-400 mt-1 leading-snug">{activeLoop.desc}</p>
            </div>

            {/* Pack filter */}
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'all', label: 'Tümü (18)' },
                  { id: 1, label: 'Vol.1 Dark' },
                  { id: 2, label: 'Vol.2 Mirror' },
                ] as const
              ).map((f) => (
                <button
                  key={String(f.id)}
                  onClick={() => setPackFilter(f.id)}
                  className={`py-1 rounded text-[10px] font-semibold border transition-colors cursor-pointer ${
                    packFilter === f.id
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-[#0b1018] border-[#1f2b3d] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {visibleLoops.map((lp) => {
                const active = lp.id === config.loopId;
                const pal = TIML_PALETTES.find((p) => p.id === lp.defaultPalette) ?? TIML_PALETTES[0];
                return (
                  <button
                    key={lp.id}
                    onClick={() => onSelectLoop(lp.id)}
                    className={`p-2 rounded-md border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-sky-500/14 border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.16)]'
                        : 'bg-[#0b1018] border-[#1f2a3b] hover:border-[#374a66]'
                    }`}
                  >
                    <div
                      className="h-2 w-full rounded-full mb-1.5"
                      style={{ background: `linear-gradient(90deg, ${pal.stops.join(',')})` }}
                    />
                    <div className="flex items-center justify-between gap-1">
                      <span className={`font-display font-semibold text-[11px] truncate ${active ? 'text-sky-200' : 'text-slate-200'}`}>
                        {lp.name}
                      </span>
                      <span className="text-[8.5px] font-mono-tech text-slate-500">V{lp.volume}</span>
                    </div>
                    <div className="text-[9.5px] text-slate-500 truncate">{lp.trName}</div>
                  </button>
                );
              })}
            </div>

            <SectionTitle>Parabolik Fizik & Zamanlama</SectionTitle>
            <div className="bg-[#0b1018] border border-[#1f2b3c] rounded-md p-2.5 space-y-3">
              <SliderRow
                label="Bilye Sayısı"
                valueText={`${config.marbleCount.toLocaleString('tr-TR')} bilye`}
                min={400}
                max={2200}
                step={100}
                value={config.marbleCount}
                onChange={(v) => onChange({ marbleCount: v })}
              />
              <SliderRow
                label="Tempo (BPM)"
                valueText={`${config.bpm} BPM`}
                min={56}
                max={160}
                step={2}
                value={config.bpm}
                onChange={(v) => onChange({ bpm: v })}
              />
              <SliderRow
                label="Yaprak / Simetri Modu"
                valueText={`${config.petals}`}
                min={2}
                max={12}
                step={1}
                value={config.petals}
                onChange={(v) => onChange({ petals: v })}
              />
              <SliderRow
                label="Zıplama Yüksekliği"
                valueText={`${Math.round(config.bounceHeight * 100)}%`}
                min={0.45}
                max={1.75}
                step={0.05}
                value={config.bounceHeight}
                onChange={(v) => onChange({ bounceHeight: v })}
              />
              <SliderRow
                label="Bilye Çapı"
                valueText={`${config.marbleSize.toFixed(2)}×`}
                min={0.65}
                max={1.55}
                step={0.05}
                value={config.marbleSize}
                onChange={(v) => onChange({ marbleSize: v })}
              />
            </div>

            <SectionTitle right={<span className="text-[10px] font-mono-tech text-slate-500">10 PALET</span>}>
              Renk Paleti
            </SectionTitle>
            <div className="grid grid-cols-2 gap-1.5">
              {TIML_PALETTES.map((p) => {
                const active = config.paletteId === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => onChange({ paletteId: p.id })}
                    className={`p-1.5 rounded border text-left transition-all cursor-pointer ${
                      active ? 'border-sky-400 bg-sky-500/12' : 'border-[#1f2a3b] bg-[#0b1018] hover:border-[#364964]'
                    }`}
                  >
                    <div
                      className="h-2.5 w-full rounded-sm mb-1"
                      style={{ background: `linear-gradient(90deg, ${p.stops.join(',')})` }}
                    />
                    <div className="text-[10px] text-slate-300 truncate">{p.name}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {tab === 'design' && config.subMode === 'pixel-me' && (
          <>
            <div className="rounded-md bg-[#0a0f17] border border-sky-500/35 p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-display font-bold text-[13px] text-white">Pixel Me · 1 → 1.024</div>
                <span className="text-[10px] font-mono-tech text-sky-300 font-bold">
                  {telemetry.activeMarbles.toLocaleString('tr-TR')} bilye
                </span>
              </div>
              <p className="text-[10.5px] text-slate-400 leading-snug">
                Tek bir bilye her sekişte ikiye bölünür. 10 gerçek yerçekimli parabolik sekme sonunda{' '}
                <strong className="text-sky-200">1.024 bilye (32×32)</strong> seçtiğiniz görsel veya logonuz olarak iniş yapar!
              </p>
              <button
                onClick={onReplayPixel}
                className="w-full py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-[#06101b] font-display font-bold text-[11.5px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>1 Bilyeden Tekrar Başlat</span>
              </button>
            </div>

            <SectionTitle>Hazır 32×32 Şablonlar</SectionTitle>
            <div className="grid grid-cols-2 gap-1.5">
              {PIXEL_PRESETS.map((pr) => {
                const active = config.pixelPreset === pr.id;
                return (
                  <button
                    key={pr.id}
                    onClick={() => onChange({ pixelPreset: pr.id })}
                    className={`py-2 px-2.5 rounded border text-left flex items-center gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-sky-500/18 border-sky-400 text-sky-100'
                        : 'bg-[#0b1018] border-[#1f2a3b] text-slate-300 hover:border-[#364964]'
                    }`}
                  >
                    <span className="text-sm font-display font-bold w-6 text-center shrink-0">{pr.emoji}</span>
                    <span className="text-[11px] font-medium truncate">{pr.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Initials Input */}
            <div className="bg-[#0b1018] border border-[#1f2b3c] rounded-md p-2.5 space-y-1.5">
              <label className="text-[11px] font-medium text-slate-300 block">Baş Harf / Kısa Metin (1–3 harf)</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={3}
                  value={config.pixelText}
                  onChange={(e) => onChange({ pixelText: e.target.value.toUpperCase(), pixelPreset: 'initials' })}
                  placeholder="AK"
                  className="flex-1 px-2.5 py-1.5 rounded bg-[#131b28] border border-[#2a394f] focus:border-sky-400 outline-none font-display font-bold text-[13px] tracking-widest text-white uppercase"
                />
                <button
                  onClick={() => onChange({ pixelPreset: 'initials' })}
                  className="px-2.5 py-1.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 text-[10.5px] font-semibold cursor-pointer"
                >
                  Uygula
                </button>
              </div>
            </div>

            {/* Custom Photo / Logo Upload */}
            <div className="bg-[#0b1018] border border-[#1f2b3c] rounded-md p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {config.pixelCustomImage ? (
                  <img
                    src={config.pixelCustomImage}
                    alt="Pixel preview"
                    className="w-9 h-9 rounded object-cover border border-sky-400/60 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded bg-[#151e2d] border border-dashed border-slate-600 flex items-center justify-center shrink-0">
                    <ImagePlus className="w-4 h-4 text-slate-400" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-200 truncate">Kendi Fotoğraf / Logon</div>
                  <div className="text-[9.5px] text-slate-500">Otomatik 32×32 bilye matrisi</div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUpload(e.target.files?.[0])}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  className="px-2.5 py-1 rounded text-[10px] font-semibold bg-[#182334] border border-[#314561] text-slate-200 hover:border-sky-400 cursor-pointer"
                >
                  Yükle
                </button>
                {config.pixelCustomImage && (
                  <button
                    onClick={() => onChange({ pixelCustomImage: null, pixelPreset: 'heart' })}
                    className="p-1 rounded bg-red-950/50 border border-red-800/60 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <SectionTitle>Bölünme Ayarları</SectionTitle>
            <div className="bg-[#0b1018] border border-[#1f2b3c] rounded-md p-2.5 space-y-2.5">
              <SliderRow
                label="Bölünme Hızı"
                valueText={`${config.pixelSpeed.toFixed(2)}×`}
                min={0.45}
                max={2.2}
                step={0.05}
                value={config.pixelSpeed}
                onChange={(v) => onChange({ pixelSpeed: v })}
              />
              <SliderRow
                label="Bilye Çapı"
                valueText={`${config.marbleSize.toFixed(2)}×`}
                min={0.65}
                max={1.45}
                step={0.05}
                value={config.marbleSize}
                onChange={(v) => onChange({ marbleSize: v })}
              />
              <ToggleRow
                label="Kesintisiz Döngü (Loop)"
                checked={config.pixelLoop}
                onChange={(v) => onChange({ pixelLoop: v })}
              />
              <ToggleRow
                label="Renkleri Ters Çevir"
                checked={config.pixelInvert}
                onChange={(v) => onChange({ pixelInvert: v })}
              />
            </div>
          </>
        )}

        {tab === 'optics' && (
          <>
            <SectionTitle
              right={
                <button onClick={onResetCamera} className="text-[10px] text-sky-300 hover:underline cursor-pointer">
                  Sıfırla
                </button>
              }
            >
              3D Kamera (Sürükleyip Çevir)
            </SectionTitle>
            <div className="bg-[#0b1018] border border-[#1f2b3c] rounded-md p-2.5 space-y-3">
              <SliderRow
                label="Kamera Eğimi (Pitch)"
                valueText={`${Math.round((config.cameraTilt * 180) / Math.PI)}°`}
                min={0.24}
                max={1.32}
                step={0.02}
                value={config.cameraTilt}
                onChange={(v) => onChange({ cameraTilt: v })}
                hint="Tepe görünüm için sağa, ufuk görünümü için sola kaydırın veya sahneyi sürükleyin."
              />
              <ToggleRow
                label="Otomatik Kamera Dönüşü"
                checked={config.autoOrbit}
                onChange={(v) => onChange({ autoOrbit: v })}
              />
              {config.autoOrbit && (
                <SliderRow
                  label="Dönüş Hızı"
                  valueText={`${config.autoOrbitSpeed.toFixed(2)} rad/s`}
                  min={-0.6}
                  max={0.6}
                  step={0.02}
                  value={config.autoOrbitSpeed}
                  onChange={(v) => onChange({ autoOrbitSpeed: v })}
                />
              )}
            </div>

            <SectionTitle>Işık & Sahne Kalitesi</SectionTitle>
            <div className="space-y-1.5">
              <ToggleRow
                label="Ayna Sahne Yansıması"
                sub="Vol. 2 Resonance cilalı obsidyen yansıması"
                checked={config.mirrorStage}
                onChange={(v) => onChange({ mirrorStage: v })}
              />
              <ToggleRow
                label="Hareket Bulanıklığı (Motion Blur)"
                sub="Dikey hıza orantılı sinematik düşüş izi"
                checked={config.motionBlur}
                onChange={(v) => onChange({ motionBlur: v })}
              />
              <ToggleRow
                label="Parıltı / Bloom Işığı"
                sub="Zirve ve iniş anında yumuşak ışık halesi"
                checked={config.bloomGlow}
                onChange={(v) => onChange({ bloomGlow: v })}
              />
              <ToggleRow
                label="Akort Halka Çizgileri"
                checked={config.showStageRings}
                onChange={(v) => onChange({ showStageRings: v })}
              />
            </div>

            <SectionTitle>Video Başlığı</SectionTitle>
            <input
              type="text"
              maxLength={48}
              placeholder="İsteğe bağlı üst başlık..."
              value={config.videoTitle}
              onChange={(e) => onChange({ videoTitle: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1018] border border-[#223045] focus:border-sky-400 outline-none text-[11.5px] text-white placeholder:text-slate-600"
            />
          </>
        )}

        {tab === 'audio' && (
          <>
            <SectionTitle>Akustik Enstrüman (İniş Notaları)</SectionTitle>
            <div className="grid grid-cols-2 gap-1.5">
              {TIML_INSTRUMENTS.map((inst) => {
                const active = config.instrumentId === inst.id;
                return (
                  <button
                    key={inst.id}
                    onClick={() => {
                      onChange({ instrumentId: inst.id });
                      onPreviewInstrument(inst.id);
                    }}
                    className={`py-2 px-2.5 rounded border text-[10.5px] flex items-center justify-between transition-all cursor-pointer ${
                      active
                        ? 'bg-sky-500/18 border-sky-400 text-sky-200'
                        : 'bg-[#0b1018] border-[#1f2a3b] text-slate-300 hover:border-[#374a66]'
                    }`}
                  >
                    <span>{inst.name}</span>
                    <Play className="w-2.5 h-2.5 opacity-60" />
                  </button>
                );
              })}
            </div>

            <SectionTitle>Halka Akort Dizisi (Scale)</SectionTitle>
            <div className="grid grid-cols-2 gap-1.5">
              {TIML_SCALES.map((sc) => {
                const active = config.scaleId === sc.id;
                return (
                  <button
                    key={sc.id}
                    onClick={() => onChange({ scaleId: sc.id })}
                    className={`py-1.5 px-2 rounded border text-[10.5px] text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/18 border-sky-400 text-sky-200'
                        : 'bg-[#0b1018] border-[#1f2a3b] text-slate-300 hover:border-[#374a66]'
                    }`}
                  >
                    {sc.name}
                  </button>
                );
              })}
            </div>

            <SectionTitle>Ses Seviyesi</SectionTitle>
            <div className="bg-[#0b1018] border border-[#1f2b3c] rounded-md p-2.5 space-y-2.5">
              <ToggleRow
                label="Gerçek İniş Sesi"
                sub="Her bilye temasında halkaya göre nota çalar"
                checked={config.soundEnabled}
                onChange={(v) => onChange({ soundEnabled: v })}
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
          </>
        )}
      </div>

      <div className="px-3 py-2 bg-[#080c12] border-t border-[#1b2535] text-[10px] font-mono-tech text-slate-500 flex items-center justify-between">
        <span>SÜRÜKLE: 3D KAMERA</span>
        <span>[SPACE] • [R] • [ [ ]</span>
      </div>
    </aside>
  );
};
