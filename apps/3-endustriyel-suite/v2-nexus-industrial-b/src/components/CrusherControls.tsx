import React, { useState } from 'react';
import { Dices, Lock, Unlock, ShieldCheck, Eye, SplitSquareHorizontal } from 'lucide-react';
import {
  ARENA_SHAPES,
  BALL_STYLES,
  CRUSH_EFFECTS,
  MACHINE_MATERIALS,
  PALETTE_OPTIONS,
  POP_SOUNDS,
} from '../config/defaults';
import { MACHINE_CATALOG } from '../engine/machineDefinitions';
import { AnyCrusherMachineId, CrusherConfig, Language } from '../types/simulation';

interface Props {
  moduleId: 'nexusbox' | 'splitworks' | 'bimball';
  config: CrusherConfig;
  lang: Language;
  onChange: (next: CrusherConfig) => void;
  onRestart: (override?: CrusherConfig) => void;
}

export const CrusherControls: React.FC<Props> = ({
  moduleId,
  config,
  lang,
  onChange,
  onRestart,
}) => {
  const [subTab, setSubTab] = useState<'machine' | 'physics' | 'style' | 'overlay'>('machine');
  const machines = MACHINE_CATALOG.filter((m) => m.module === moduleId);
  const tr = lang === 'tr';

  const patch = (partial: Partial<CrusherConfig>, restart = false) => {
    const next = { ...config, ...partial };
    onChange(next);
    if (restart) onRestart(next);
  };

  const randomizeRun = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const randMach = pick(machines).id;
    const randMat = pick(MACHINE_MATERIALS).id;
    const randPal = pick(PALETTE_OPTIONS).id;
    const randBall = pick(BALL_STYLES).id;
    const newSeed = Math.floor(1000 + Math.random() * 90000);
    patch(
      {
        machineId: randMach,
        machineMaterial: randMat,
        palette: randPal,
        ballStyle: randBall,
        seed: newSeed,
      },
      true
    );
  };

  const isTakeover = config.machineId === 'bb_color_takeover';
  const isDoubler = config.machineId === 'bb_ring_doubler';
  const isGrowing = config.machineId === 'bb_growing_ball';
  const isSwing = config.machineId === 'bb_swing_crush';
  const isBlades = config.machineId === 'bb_spinning_blades';

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Sub-tabs */}
      <div className="grid grid-cols-4 border-b border-slate-800 bg-[#0d1118] text-[11px] font-semibold uppercase tracking-wider">
        {(
          [
            { id: 'machine', tr: 'Makine', en: 'Machine' },
            { id: 'physics', tr: 'Top Kuralları', en: 'Physics' },
            { id: 'style', tr: 'Tasarım', en: 'Style' },
            { id: 'overlay', tr: 'Video / Ses', en: 'Overlay' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`py-2.5 px-1 border-b-2 transition-colors ${
              subTab === tab.id
                ? 'border-amber-400 text-amber-300 bg-slate-900/80'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {tr ? tab.tr : tab.en}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Seed Bar (shared across machine/physics tabs) */}
        <div className="flex items-center gap-2 bg-[#0e131b] border border-slate-800 rounded-md p-2">
          <span className="text-[10px] font-mono uppercase text-slate-400">SEED</span>
          <input
            type="number"
            value={config.seed}
            onChange={(e) => patch({ seed: Number(e.target.value) || 1 })}
            className="w-20 bg-[#090c10] border border-slate-700 rounded px-2 py-0.5 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500"
          />
          <button
            onClick={() => patch({ seedLocked: !config.seedLocked })}
            title={tr ? 'Seed Kilitle' : 'Lock Seed'}
            className={`p-1.5 rounded border text-xs transition ${
              config.seedLocked
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            {config.seedLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={randomizeRun}
            className="ml-auto flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 transition"
          >
            <Dices className="w-3.5 h-3.5 text-amber-400" />
            {tr ? 'Rastgele' : 'Random'}
          </button>
        </div>

        {subTab === 'machine' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {tr ? `Makineler (${machines.length})` : `Machines (${machines.length})`}
              </span>
              <span className="text-[10px] font-mono text-amber-400/90 uppercase">
                {moduleId === 'nexusbox'
                  ? 'NexusBoxLab Engine'
                  : moduleId === 'splitworks'
                  ? 'Splitworks Machine Kit'
                  : 'BimBall Studio'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {machines.map((m) => {
                const active = config.machineId === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => patch({ machineId: m.id as AnyCrusherMachineId }, true)}
                    className={`text-left p-2 rounded border transition-all ${
                      active
                        ? 'bg-amber-500/15 border-amber-500/80 shadow-[0_0_12px_rgba(245,158,11,0.12)]'
                        : 'bg-[#0e131b] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className={`text-xs font-bold truncate ${active ? 'text-amber-300' : 'text-slate-200'}`}>
                      {tr ? m.nameTr : m.name}
                    </div>
                    <div className="text-[10px] text-slate-400 line-clamp-2 mt-0.5 leading-tight">
                      {tr ? m.descriptionTr : m.description}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Machine Kinematics Sliders */}
            {!isTakeover && !isDoubler && !isGrowing && (
              <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  {tr ? 'Makine Kinematik Ayarları' : 'Machine Kinematics'}
                </div>

                <SliderRow
                  label={tr ? 'Makine Hızı' : 'Ram Speed'}
                  value={`${config.machineSpeed.toFixed(2)}x`}
                  min={0.4}
                  max={3.0}
                  step={0.05}
                  val={config.machineSpeed}
                  onChange={(v) => patch({ machineSpeed: v })}
                />
                <SliderRow
                  label={tr ? 'Ezme Başına Hızlanma (4x Max)' : 'Speed-Up per Smash'}
                  value={`+${(config.speedUpPerSmash * 100).toFixed(1)}%`}
                  min={0}
                  max={0.04}
                  step={0.002}
                  val={config.speedUpPerSmash}
                  onChange={(v) => patch({ speedUpPerSmash: v })}
                />
                <SliderRow
                  label={tr ? 'Çene / Koç Ölçeği' : 'Ram Size Scale'}
                  value={`${config.ramScale.toFixed(2)}x`}
                  min={0.7}
                  max={1.35}
                  step={0.05}
                  val={config.ramScale}
                  onChange={(v) => patch({ ramScale: v })}
                />
                <SliderRow
                  label={tr ? 'Sürekli Makine Dönüşü' : 'Constant Rotation'}
                  value={`${config.constantRotation.toFixed(2)} rad/s`}
                  min={0}
                  max={1.8}
                  step={0.05}
                  val={config.constantRotation}
                  onChange={(v) => patch({ constantRotation: v })}
                />
              </div>
            )}

            {/* Mode-Specific Controls */}
            {isBlades && (
              <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
                <SliderRow
                  label={tr ? 'Sabit Bıçak Sayısı' : 'Star Blades'}
                  value={`${config.bladeCount}`}
                  min={3}
                  max={8}
                  step={1}
                  val={config.bladeCount}
                  onChange={(v) => patch({ bladeCount: v })}
                />
              </div>
            )}

            {isSwing && (
              <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
                <SliderRow
                  label={tr ? 'Basınç Dalgası Gücü' : 'Pressure Wave'}
                  value={`${config.pressureWaveStrength.toFixed(1)}x`}
                  min={0}
                  max={2.0}
                  step={0.1}
                  val={config.pressureWaveStrength}
                  onChange={(v) => patch({ pressureWaveStrength: v })}
                />
                <SliderRow
                  label={tr ? 'Dalga Başlangıç Top Sayısı' : 'Wave Starts At'}
                  value={`${config.pressureStartsAt}`}
                  min={4}
                  max={100}
                  step={2}
                  val={config.pressureStartsAt}
                  onChange={(v) => patch({ pressureStartsAt: v })}
                />
              </div>
            )}

            {isDoubler && (
              <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
                <SliderRow
                  label={tr ? 'Elmas Çıkış Süresi' : 'Gem Pair Interval'}
                  value={`${config.gemInterval.toFixed(1)} s`}
                  min={0.6}
                  max={4.0}
                  step={0.1}
                  val={config.gemInterval}
                  onChange={(v) => patch({ gemInterval: v })}
                />
              </div>
            )}

            {isGrowing && (
              <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => patch({ growingMode: 'ball_grows' }, true)}
                    className={`py-1.5 px-2 rounded text-xs font-semibold border ${
                      config.growingMode === 'ball_grows'
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {tr ? 'Top Büyür' : 'Ball Grows'}
                  </button>
                  <button
                    onClick={() => patch({ growingMode: 'ring_shrinks' }, true)}
                    className={`py-1.5 px-2 rounded text-xs font-semibold border ${
                      config.growingMode === 'ring_shrinks'
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {tr ? 'Halka Daralır' : 'Ring Shrinks'}
                  </button>
                </div>
                <SliderRow
                  label={tr ? 'Sekme Başına Büyüme' : 'Growth per Bounce'}
                  value={`${config.growPerBounce.toFixed(1)} px`}
                  min={0.6}
                  max={5.0}
                  step={0.2}
                  val={config.growPerBounce}
                  onChange={(v) => patch({ growPerBounce: v })}
                />
              </div>
            )}

            {isTakeover && (
              <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {[2, 4].map((t) => (
                    <button
                      key={t}
                      onClick={() => patch({ takeoverTeams: t as 2 | 4 }, true)}
                      className={`py-1.5 rounded text-xs font-semibold border ${
                        config.takeoverTeams === t
                          ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {t} {tr ? 'Takım' : 'Colours'}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    {tr ? 'Çarpışma Kuralı' : 'When Two Colours Bump'}
                  </label>
                  <select
                    value={config.takeoverBumpRule}
                    onChange={(e) => patch({ takeoverBumpRule: e.target.value as CrusherConfig['takeoverBumpRule'] })}
                    className="w-full bg-[#090c10] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200"
                  >
                    <option value="more_land">{tr ? 'Daha Çok Alan Kazansın' : 'More Land Wins'}</option>
                    <option value="fifty_fifty">50 / 50</option>
                    <option value="nothing">{tr ? 'Savaşma Yok' : 'Nothing'}</option>
                  </select>
                </div>
                <SliderRow
                  label={tr ? 'Yarma (Rush) İhtimali' : 'Rush Chance'}
                  value={`${Math.round(config.takeoverRushChance * 100)}%`}
                  min={0}
                  max={0.4}
                  step={0.02}
                  val={config.takeoverRushChance}
                  onChange={(v) => patch({ takeoverRushChance: v })}
                />
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>{tr ? 'Köşelerde Dönen C-Kanca' : 'Spinning C in Corners'}</span>
                  <input
                    type="checkbox"
                    checked={config.takeoverCornerC}
                    onChange={(e) => patch({ takeoverCornerC: e.target.checked })}
                    className="accent-amber-500"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {subTab === 'physics' && (
          <div className="space-y-3">
            {/* Strict Pinch Guard Explanation Card */}
            <div className="bg-emerald-950/30 border border-emerald-700/40 rounded-md p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                {tr ? 'Gerçek Sıkışma Doğrulama Kuralı' : 'Strict Pinch-Only Rule Active'}
              </div>
              <p className="text-[11px] text-emerald-200/80 leading-relaxed">
                {tr
                  ? 'Toplar tek duvara veya tek hareketli kola çarpınca ASLA patlamaz. Sadece iki karşıt yüzey (>125°) arasına fiziksel olarak sıkıştığında ezilip çoğalır.'
                  : 'Balls NEVER pop on single wall/ram bounces. Crushing only occurs when trapped between two opposing rigid surfaces (>125° apart) under real compressive strain.'}
              </p>
              <label className="flex items-center justify-between pt-1 text-[11px] text-emerald-200 cursor-pointer">
                <span className="flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  {tr ? 'Sıkışma Vektörlerini Göster' : 'Show Pinch Vector Inspector'}
                </span>
                <input
                  type="checkbox"
                  checked={config.showPinchInspector}
                  onChange={(e) => patch({ showPinchInspector: e.target.checked })}
                  className="accent-emerald-400"
                />
              </label>
            </div>

            <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-3">
              <SliderRow
                label={tr ? 'Sıkışma Katılığı (Anti-Hata)' : 'Pinch Strictness'}
                value={`${Math.round(config.pinchStrictness * 100)}%`}
                min={0.5}
                max={1.0}
                step={0.05}
                val={config.pinchStrictness}
                onChange={(v) => patch({ pinchStrictness: v })}
              />
              <SliderRow
                label={tr ? 'Ezme Sonrası Bekleme Süresi' : 'Crush Cooldown'}
                value={`${config.crushCooldown.toFixed(2)} s`}
                min={0.18}
                max={0.85}
                step={0.02}
                val={config.crushCooldown}
                onChange={(v) => patch({ crushCooldown: v })}
              />
              <SliderRow
                label={tr ? 'Ezme Başına Yeni Top' : 'Copies per Crush'}
                value={`${config.copiesPerCrush}x`}
                min={2}
                max={5}
                step={1}
                val={config.copiesPerCrush}
                onChange={(v) => patch({ copiesPerCrush: v })}
              />
              <SliderRow
                label={tr ? 'Başlangıç Top Sayısı' : 'Starting Balls'}
                value={`${config.startingBalls}`}
                min={1}
                max={20}
                step={1}
                val={config.startingBalls}
                onChange={(v) => patch({ startingBalls: v }, true)}
              />
              <SliderRow
                label={tr ? 'Top Yarıçapı' : 'Ball Radius'}
                value={`${config.ballRadius} px`}
                min={5}
                max={18}
                step={0.5}
                val={config.ballRadius}
                onChange={(v) => patch({ ballRadius: v })}
              />
              <SliderRow
                label={tr ? 'Top Hızı' : 'Ball Speed'}
                value={`${config.ballSpeed.toFixed(2)}x`}
                min={0.5}
                max={2.2}
                step={0.05}
                val={config.ballSpeed}
                onChange={(v) => patch({ ballSpeed: v })}
              />
              <SliderRow
                label={tr ? 'Yerçekimi' : 'Gravity'}
                value={`${config.gravity.toFixed(2)}g`}
                min={0}
                max={1.6}
                step={0.05}
                val={config.gravity}
                onChange={(v) => patch({ gravity: v })}
              />
              <SliderRow
                label={tr ? 'Platform Patlama Kapasitesi' : 'Platform Burst Limit'}
                value={`${config.maxPlatformCapacity.toLocaleString()}`}
                min={150}
                max={2500}
                step={50}
                val={config.maxPlatformCapacity}
                onChange={(v) => patch({ maxPlatformCapacity: v })}
              />
            </div>
          </div>
        )}

        {subTab === 'style' && (
          <div className="space-y-3">
            {!isTakeover && (
              <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-2">
                <label className="text-[11px] font-bold uppercase text-slate-300 block">
                  {tr ? 'Arena Şekli (12 Şekil)' : 'Arena Shape (12 Shapes)'}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {ARENA_SHAPES.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => patch({ arenaShape: s.id })}
                      className={`px-2 py-1.5 rounded text-[11px] border truncate ${
                        config.arenaShape === s.id
                          ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-semibold'
                          : 'bg-[#090c10] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tr ? s.tr : s.en}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-2.5">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-300 block mb-1">
                  {tr ? 'Sanayi Makine Malzemesi' : 'Industrial Machine Material'}
                </label>
                <select
                  value={config.machineMaterial}
                  onChange={(e) => patch({ machineMaterial: e.target.value as CrusherConfig['machineMaterial'] })}
                  className="w-full bg-[#090c10] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {MACHINE_MATERIALS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {tr ? m.tr : m.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-300 block mb-1">
                  {tr ? 'Top Stili' : 'Ball Material Style'}
                </label>
                <select
                  value={config.ballStyle}
                  onChange={(e) => patch({ ballStyle: e.target.value as CrusherConfig['ballStyle'] })}
                  className="w-full bg-[#090c10] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {BALL_STYLES.map((b) => (
                    <option key={b.id} value={b.id}>
                      {tr ? b.tr : b.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-300 block mb-1">
                  {tr ? 'Renk Teması' : 'Color Theme'}
                </label>
                <select
                  value={config.palette}
                  onChange={(e) => patch({ palette: e.target.value as CrusherConfig['palette'] })}
                  className="w-full bg-[#090c10] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {PALETTE_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {tr ? p.tr : p.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-300 block mb-1">
                  {tr ? 'Ezme Partikül Efekti' : 'Crush Particle Effect'}
                </label>
                <select
                  value={config.crushEffect}
                  onChange={(e) => patch({ crushEffect: e.target.value as CrusherConfig['crushEffect'] })}
                  className="w-full bg-[#090c10] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {CRUSH_EFFECTS.map((ef) => (
                    <option key={ef.id} value={ef.id}>
                      {tr ? ef.tr : ef.en}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between text-xs text-slate-300 pt-1 cursor-pointer">
                <span>{tr ? 'Hareket İzi (Trails)' : 'Ball Motion Trails'}</span>
                <input
                  type="checkbox"
                  checked={config.showTrails}
                  onChange={(e) => patch({ showTrails: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>
            </div>
          </div>
        )}

        {subTab === 'overlay' && (
          <div className="space-y-3">
            <div className="bg-[#0e131b] border border-slate-800 rounded-md p-3 space-y-2.5">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  {tr ? 'Üst Başlık (Soru / Kanca)' : 'Top Viral Hook Title'}
                </label>
                <input
                  type="text"
                  value={config.titleLine1}
                  onChange={(e) => patch({ titleLine1: e.target.value })}
                  className="w-full bg-[#090c10] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  {tr ? 'Alt Başlık' : 'Subtitle Line'}
                </label>
                <input
                  type="text"
                  value={config.titleLine2}
                  onChange={(e) => patch({ titleLine2: e.target.value })}
                  className="w-full bg-[#090c10] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    {tr ? 'Hedef Sayı' : 'Target Goal'}
                  </label>
                  <input
                    type="number"
                    value={config.targetGoal}
                    onChange={(e) => patch({ targetGoal: Number(e.target.value) || 1000 })}
                    className="w-full bg-[#090c10] border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-amber-300"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    {tr ? 'Filigran' : 'Watermark'}
                  </label>
                  <input
                    type="text"
                    value={config.watermarkText}
                    onChange={(e) => patch({ watermarkText: e.target.value })}
                    className="w-full bg-[#090c10] border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  {tr ? 'Patlama / Ezme Sesi' : 'Pop Sound'}
                </label>
                <select
                  value={config.popSound}
                  onChange={(e) => patch({ popSound: e.target.value as CrusherConfig['popSound'] })}
                  className="w-full bg-[#090c10] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {POP_SOUNDS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {tr ? s.tr : s.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>{tr ? 'Sanayi Makine Vuruş Sesi' : 'Industrial Machine Clanks'}</span>
                  <input
                    type="checkbox"
                    checked={config.machineSound}
                    onChange={(e) => patch({ machineSound: e.target.checked })}
                    className="accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>{tr ? 'Canlı Sayaç & Zamanlayıcı' : 'Show Counter & Timer'}</span>
                  <input
                    type="checkbox"
                    checked={config.showCounter}
                    onChange={(e) => patch({ showCounter: e.target.checked, showTimer: e.target.checked })}
                    className="accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span className="flex items-center gap-1">
                    <SplitSquareHorizontal className="w-3.5 h-3.5 text-sky-400" />
                    {tr ? 'Bölünmüş Ekran (Split-Screen)' : 'Split-Screen Mode'}
                  </span>
                  <input
                    type="checkbox"
                    checked={config.splitScreenPreview}
                    onChange={(e) => patch({ splitScreenPreview: e.target.checked })}
                    className="accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>{tr ? 'Patlamadan 4sn Sonra Yenile' : 'Auto-Restart After Burst'}</span>
                  <input
                    type="checkbox"
                    checked={config.autoRestartAfterBurst}
                    onChange={(e) => patch({ autoRestartAfterBurst: e.target.checked })}
                    className="accent-amber-500"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface SliderProps {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  val: number;
  onChange: (v: number) => void;
}

export const SliderRow: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  val,
  onChange,
}) => (
  <div className="space-y-1">
    <div className="flex justify-between items-center text-[11px]">
      <span className="text-slate-300 font-medium">{label}</span>
      <span className="font-mono text-amber-300 font-semibold">{value}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={val}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full industrial-slider"
    />
  </div>
);
