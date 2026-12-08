import React from 'react';
import { Sparkles, Grid, RotateCcw } from 'lucide-react';
import { TIML_PATTERNS } from '../engine/timlEngine';
import { Language, PixelPresetId, TimlConfig } from '../types/simulation';
import { SliderRow } from './CrusherControls';

interface Props {
  config: TimlConfig;
  lang: Language;
  customGrid: boolean[];
  onTogglePixelCell: (idx: number) => void;
  onClearPixelGrid: () => void;
  onChange: (next: TimlConfig) => void;
  onRestart: () => void;
}

export const TimlControls: React.FC<Props> = ({
  config,
  lang,
  customGrid,
  onTogglePixelCell,
  onClearPixelGrid,
  onChange,
  onRestart,
}) => {
  const tr = lang === 'tr';
  const patch = (p: Partial<TimlConfig>) => onChange({ ...config, ...p });

  const pixelPresets: { id: PixelPresetId; tr: string; en: string }[] = [
    { id: 'cat', tr: 'Kedi (Cat)', en: 'Cat' },
    { id: 'heart', tr: 'Kalp (Heart)', en: 'Heart' },
    { id: 'rocket', tr: 'Roket', en: 'Rocket' },
    { id: 'ak', tr: 'AK Monogram', en: 'AK Monogram' },
    { id: 'crown', tr: 'Taç (Crown)', en: 'Crown' },
    { id: 'star', tr: 'Yıldız', en: 'Star' },
    { id: 'custom_text', tr: 'Özel Harf', en: 'Custom Initials' },
    { id: 'custom_draw', tr: '32×32 Çizim', en: 'Draw 32×32' },
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Mode switcher: Engine Lite vs Pixel Me */}
      <div className="grid grid-cols-2 border-b border-slate-800 bg-[#0d1118] text-xs font-bold">
        <button
          onClick={() => patch({ mode: 'engine_lite' })}
          className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
            config.mode === 'engine_lite'
              ? 'border-amber-400 text-amber-300 bg-slate-900/70'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Engine Lite (15 Loop)
        </button>
        <button
          onClick={() => patch({ mode: 'pixel_me' })}
          className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
            config.mode === 'pixel_me'
              ? 'border-sky-400 text-sky-300 bg-slate-900/70'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          Pixel Me (1,024)
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {config.mode === 'engine_lite' ? (
          <>
            <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase text-slate-300">
                {tr ? 'Vol. 1 & Vol. 2 Parabolik Desenler' : 'Vol. 1 & Vol. 2 Parabolic Loops'}
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                {TIML_PATTERNS.map((pat) => {
                  const active = config.pattern === pat.id;
                  return (
                    <button
                      key={pat.id}
                      onClick={() => patch({ pattern: pat.id })}
                      className={`text-left px-2 py-1.5 rounded border transition ${
                        active
                          ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                          : 'bg-[#090c10] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-[11px] font-bold truncate">{pat.name}</div>
                      <div className="text-[9px] text-slate-500">{pat.vol}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
              <SliderRow
                label={tr ? 'Bilye Sayısı' : 'Marbles'}
                value={`${config.marbleCount.toLocaleString()}`}
                min={300}
                max={2000}
                step={50}
                val={config.marbleCount}
                onChange={(v) => patch({ marbleCount: v })}
              />
              <SliderRow
                label="Tempo (BPM)"
                value={`${config.bpm} BPM`}
                min={60}
                max={160}
                step={4}
                val={config.bpm}
                onChange={(v) => patch({ bpm: v })}
              />
              <SliderRow
                label={tr ? 'Taç Yaprak / Simetri' : 'Petals / Harmonics'}
                value={`${config.petals}`}
                min={3}
                max={9}
                step={1}
                val={config.petals}
                onChange={(v) => patch({ petals: v })}
              />
              <SliderRow
                label={tr ? 'Kamera Eğimi' : 'Camera Tilt'}
                value={`${Math.round(config.cameraTilt * 100)}%`}
                min={0.25}
                max={0.92}
                step={0.03}
                val={config.cameraTilt}
                onChange={(v) => patch({ cameraTilt: v })}
              />
              <SliderRow
                label={tr ? 'Yörünge Dönüşü' : 'Orbit Speed'}
                value={`${config.cameraOrbitSpeed.toFixed(2)} rad/s`}
                min={0}
                max={0.8}
                step={0.04}
                val={config.cameraOrbitSpeed}
                onChange={(v) => patch({ cameraOrbitSpeed: v })}
              />

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  {tr ? 'Işık Paleti' : 'Light Palette'}
                </label>
                <select
                  value={config.palette}
                  onChange={(e) => patch({ palette: e.target.value as TimlConfig['palette'] })}
                  className="w-full bg-[#090c10] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="ember">Ember Bloom</option>
                  <option value="tide">Tide Cone</option>
                  <option value="pearl">Pearl Dome</option>
                  <option value="aurora">Aurora Crown</option>
                  <option value="prism">Prism Spiral</option>
                  <option value="resonance">Resonance Mirror</option>
                </select>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>{tr ? 'Ayna Zemin Yansıması' : 'Mirror Stage Reflection'}</span>
                  <input
                    type="checkbox"
                    checked={config.mirrorReflection}
                    onChange={(e) => patch({ mirrorReflection: e.target.checked })}
                    className="accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>{tr ? 'Hareket Bulanıklığı (Blur)' : 'Motion Blur'}</span>
                  <input
                    type="checkbox"
                    checked={config.motionBlur}
                    onChange={(e) => patch({ motionBlur: e.target.checked })}
                    className="accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>{tr ? 'Düşüş Nota Sesi' : 'Real Landing Synth Notes'}</span>
                  <input
                    type="checkbox"
                    checked={config.audioEnabled}
                    onChange={(e) => patch({ audioEnabled: e.target.checked })}
                    className="accent-amber-500"
                  />
                </label>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="bg-sky-950/30 border border-sky-700/40 rounded-md p-2.5 text-[11px] text-sky-200/85 leading-relaxed">
              {tr
                ? '1 bilye her sekmede 2’ye bölünür. 10 sekme sonunda 1,024 bilye tam olarak seçilen 32×32 piksel resme iner.'
                : 'One marble splits in two on every bounce. After 10 bounces, 1,024 marbles land cleanly as your 32×32 target portrait.'}
            </div>

            <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-2.5">
              <div className="text-[11px] font-bold uppercase text-slate-300">
                {tr ? 'Hedef 32×32 Tasarım' : '32×32 Target Design'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {pixelPresets.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => patch({ pixelPreset: p.id })}
                    className={`py-1.5 px-2 rounded border text-xs font-semibold ${
                      config.pixelPreset === p.id
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#090c10] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tr ? p.tr : p.en}
                  </button>
                ))}
              </div>

              {config.pixelPreset === 'custom_text' && (
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    {tr ? 'Harfler / Baş Harfler (Max 4)' : 'Initials (Max 4 chars)'}
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={config.customInitials}
                    onChange={(e) => patch({ customInitials: e.target.value })}
                    className="w-full bg-[#090c10] border border-slate-700 rounded px-2.5 py-1.5 text-sm font-mono uppercase text-sky-300"
                  />
                </div>
              )}

              {config.pixelPreset === 'custom_draw' && (
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-[11px] text-slate-400">
                    <span>{tr ? 'Piksellere Tıkla / Çiz' : 'Click cells to draw'}</span>
                    <button
                      onClick={() => {
                        onClearPixelGrid();
                        onRestart();
                      }}
                      className="text-rose-400 hover:text-rose-300 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> {tr ? 'Temizle' : 'Clear'}
                    </button>
                  </div>
                  <div
                    className="grid gap-[1px] bg-slate-900 p-1 rounded border border-slate-700 aspect-square"
                    style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
                  >
                    {Array.from({ length: 256 }).map((_, idx) => {
                      const gx = (idx % 16) * 2;
                      const gy = Math.floor(idx / 16) * 2;
                      const fullIdx = gy * 32 + gx;
                      const active = customGrid[fullIdx];
                      return (
                        <button
                          key={idx}
                          onClick={() => {
                            onTogglePixelCell(fullIdx);
                            onTogglePixelCell(fullIdx + 1);
                            onTogglePixelCell(fullIdx + 32);
                            onTogglePixelCell(fullIdx + 33);
                            onRestart();
                          }}
                          className={`w-full h-full rounded-[1px] ${active ? 'bg-sky-400' : 'bg-slate-800/70 hover:bg-slate-700'}`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="flex items-center justify-between text-xs text-amber-300 pt-2 border-t border-slate-800 cursor-pointer">
                <span>{tr ? '1024 Sonrası Platform Patlaması' : 'Overdrive Stage Explosion at 1024'}</span>
                <input
                  type="checkbox"
                  checked={config.overdriveBurst}
                  onChange={(e) => patch({ overdriveBurst: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>

              <button
                onClick={onRestart}
                className="w-full py-2 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/50 text-sky-200 text-xs font-bold transition"
              >
                {tr ? '1 Bilyeden Başlat → 1,024' : 'Replay 1 → 1,024 Cascade'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
