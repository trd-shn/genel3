import React from 'react';
import { Disc, Flame, Grid, Music, Sparkles, Upload } from 'lucide-react';
import {
  PixelPresetId,
  TIML_PALETTES,
  TimlConfig,
  TimlPaletteId,
  TimlPatternId,
} from '../types/simulation';

interface TimlControlSidebarProps {
  config: TimlConfig;
  onChange: (patch: Partial<TimlConfig>) => void;
  onRestartPixel: () => void;
}

export const TimlControlSidebar: React.FC<TimlControlSidebarProps> = ({
  config,
  onChange,
  onRestartPixel,
}) => {
  const patterns: { id: TimlPatternId; label: string; desc: string }[] = [
    { id: 'tide-cone', label: '01 · Tide Cone', desc: 'Radyal faz kaymalı koni dalgası' },
    { id: 'ember-bloom', label: '02 · Ember Bloom', desc: 'Çiçek yapraklı 3D parabol açılımı' },
    { id: 'galaxy-spiral', label: '03 · Galaxy Spiral', desc: 'Logaritmik galaksi kolu dalgası' },
    { id: 'ripple-dome', label: '04 · Ripple Dome', desc: 'Eş merkezli duran kubbe dalgası' },
    { id: 'twin-vortex', label: '05 · Twin Vortex', desc: 'Çift girdaplı faz hareketi' },
    { id: 'wave-disc', label: '06 · Wave Disc', desc: 'Düzlemsel süpüren yerçekimi dalgası' },
  ];

  const pixelPresets: { id: PixelPresetId; label: string }[] = [
    { id: 'heart', label: '♥ Kalp' },
    { id: 'cat', label: '🐱 Kedi' },
    { id: 'rocket', label: '🚀 Roket' },
    { id: 'star', label: '★ Yıldız' },
    { id: 'tr', label: '🇹🇷 Ay Yıldız' },
    { id: 'ak', label: 'AB Baş Harf' },
  ];

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onChange({ customImageUrl: url, pixelPreset: 'custom' });
  };

  return (
    <aside className="industrial-panel rounded-xl flex flex-col h-full overflow-hidden">
      {/* Sub-mode Toggle: Engine Lite vs Pixel Me */}
      <div className="grid grid-cols-2 border-b border-slate-800 bg-[#0b0e14] p-1.5 gap-1.5">
        <button
          onClick={() => onChange({ subMode: 'engine-lite' })}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold transition cursor-pointer ${
            config.subMode === 'engine-lite'
              ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
              : 'text-slate-400 hover:text-slate-200 bg-slate-900/60 border border-transparent'
          }`}
        >
          <Disc className="w-3.5 h-3.5" />
          <span>Engine Lite (1.600)</span>
        </button>
        <button
          onClick={() => onChange({ subMode: 'pixel-me' })}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold transition cursor-pointer ${
            config.subMode === 'pixel-me'
              ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
              : 'text-slate-400 hover:text-slate-200 bg-slate-900/60 border border-transparent'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          <span>Pixel Me (1.024)</span>
        </button>
      </div>

      <div className="p-3 overflow-y-auto space-y-4 flex-1">
        {config.subMode === 'engine-lite' ? (
          <>
            <div className="p-2.5 rounded-lg bg-cyan-950/30 border border-cyan-500/30">
              <div className="flex items-center gap-1.5 text-cyan-300 text-xs font-semibold">
                <Music className="w-3.5 h-3.5" />
                <span>GERÇEK YERÇEKİMİ + GERÇEK SES</span>
              </div>
              <p className="text-[11px] text-slate-300/90 mt-1 leading-snug">
                Tüm bilyeler <strong>9.81 m/s²</strong> gerçek parabol uçuşu yapar. Sadece fırlatma fazı değişir ve her iniş kendi akortlu notasına vurur.
              </p>
            </div>

            {/* Patterns */}
            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-cyan-300 block mb-2">
                FAZ DESENİ SEÇİMİ
              </span>
              <div className="space-y-1.5">
                {patterns.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onChange({ pattern: p.id })}
                    className={`w-full text-left p-2 rounded-lg border transition cursor-pointer ${
                      config.pattern === p.id
                        ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-100'
                        : 'bg-[#0b0e15] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-display font-semibold">{p.label}</div>
                    <div className="text-[10px] text-slate-400">{p.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-3 pt-1">
              <RangeRow
                label="Bilye Sayısı"
                display={`${config.marbleCount.toLocaleString('tr-TR')}`}
                min={200}
                max={1600}
                step={50}
                value={config.marbleCount}
                onChange={(v) => onChange({ marbleCount: v })}
              />
              <RangeRow
                label="Tempo (BPM)"
                display={`${config.bpm} BPM`}
                min={56}
                max={160}
                step={2}
                value={config.bpm}
                onChange={(v) => onChange({ bpm: v })}
              />
              {config.pattern === 'ember-bloom' && (
                <RangeRow
                  label="Yaprak Sayısı (Petals)"
                  display={`${config.petals}`}
                  min={3}
                  max={12}
                  step={1}
                  value={config.petals}
                  onChange={(v) => onChange({ petals: v })}
                />
              )}
              <RangeRow
                label="Yerçekimi (g)"
                display={`${config.gravity.toFixed(2)} m/s²`}
                min={4.0}
                max={19.62}
                step={0.2}
                value={config.gravity}
                onChange={(v) => onChange({ gravity: v })}
              />
              <RangeRow
                label="3D Kamera Eğimi"
                display={`${Math.round(config.cameraTilt * 100)}%`}
                min={0.3}
                max={0.85}
                step={0.02}
                value={config.cameraTilt}
                onChange={(v) => onChange({ cameraTilt: v })}
              />

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-300">Otomatik 3D Yörünge</span>
                <button
                  onClick={() => onChange({ autoOrbit: !config.autoOrbit })}
                  className={`w-10 h-5 rounded-full transition relative cursor-pointer ${
                    config.autoOrbit ? 'bg-cyan-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                      config.autoOrbit ? 'left-5.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Palette */}
            <div className="pt-2 border-t border-slate-800/80">
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-300 block mb-2">
                RENK PALETİ
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {(Object.keys(TIML_PALETTES) as TimlPaletteId[]).map((pid) => {
                  const pal = TIML_PALETTES[pid];
                  return (
                    <button
                      key={pid}
                      onClick={() => onChange({ palette: pid })}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-md border transition cursor-pointer ${
                        config.palette === pid
                          ? 'bg-slate-800 border-cyan-400/70'
                          : 'bg-[#0b0e15] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-xs text-slate-200">{pal.name}</span>
                      <div className="flex gap-1">
                        {pal.colors.map((c, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          /* PIXEL ME (1,024 MARBLES) */
          <div className="space-y-4">
            <div className="p-2.5 rounded-lg bg-cyan-950/30 border border-cyan-500/30">
              <div className="flex items-center gap-1.5 text-cyan-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>PIXEL ME · 1 → 1.024 BİLYE</span>
              </div>
              <p className="text-[11px] text-slate-300/90 mt-1 leading-snug">
                Tek bir bilye her sekmede ikiye bölünür. 10 sekme sonunda tam <strong>1.024 bilye (32×32)</strong> seçtiğin şekli veya fotoğrafını oluşturur!
              </p>
            </div>

            <div>
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-cyan-300 block mb-2">
                32×32 HAZIR MOZAİK SEÇİMİ
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {pixelPresets.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onChange({ pixelPreset: p.id })}
                    className={`py-2 px-2 rounded-md text-xs border transition cursor-pointer ${
                      config.pixelPreset === p.id
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100 font-semibold'
                        : 'bg-[#0b0e15] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {config.pixelPreset === 'ak' && (
              <div>
                <label className="text-[11px] font-mono-tech text-slate-400 block mb-1">
                  BAŞ HARFLERİNİZ (MAX 3 HARF)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={config.customInitials}
                  onChange={(e) => onChange({ customInitials: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-1.5 rounded-md bg-[#080a0f] border border-slate-700 font-mono-tech text-sm text-amber-300 tracking-widest uppercase focus:outline-none focus:border-cyan-400"
                />
              </div>
            )}

            <div>
              <label className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-cyan-500/40 text-xs font-semibold text-cyan-200 cursor-pointer transition">
                <Upload className="w-4 h-4 text-cyan-300" />
                <span>Kendi Fotoğraf / Logonu 32×32 Yap</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUpload}
                />
              </label>
            </div>

            <RangeRow
              label="Sekme & Çoğalma Hızı"
              display={`${config.pixelBounceSpeed.toFixed(1)}×`}
              min={0.5}
              max={2.4}
              step={0.1}
              value={config.pixelBounceSpeed}
              onChange={(v) => onChange({ pixelBounceSpeed: v })}
            />

            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
              <div className="flex items-center gap-1.5 text-xs text-orange-300 font-semibold">
                <Flame className="w-3.5 h-3.5" />
                <span>1.024'te Platformu Patlat</span>
              </div>
              <button
                onClick={() => onChange({ overloadBurst: !config.overloadBurst })}
                className={`w-10 h-5 rounded-full transition relative cursor-pointer ${
                  config.overloadBurst ? 'bg-orange-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                    config.overloadBurst ? 'left-5.5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>

            <button
              onClick={onRestartPixel}
              className="w-full py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-semibold text-xs hover:brightness-110 transition cursor-pointer"
            >
              1 Bilyeden Yeniden Başlat
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

interface RangeRowProps {
  label: string;
  display: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}

const RangeRow: React.FC<RangeRowProps> = ({
  label,
  display,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1">
      <span className="text-slate-300">{label}</span>
      <span className="font-mono-tech text-cyan-300 font-semibold">{display}</span>
    </div>
    <input
      type="range"
      className="w-full industrial-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);
