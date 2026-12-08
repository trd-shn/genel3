import { useState } from 'react';
import { Cog, Compass, Cpu, Disc, Orbit, ShieldCheck, Sparkles } from 'lucide-react';
import { BimBallModule, NexusModule, SplitworksModule } from './modules/CrusherModules';
import { MarbleLabModule } from './modules/MarbleLab';
import { SimLoopModule } from './modules/SimLoop';

const MODULES = [
  {
    id: 'nexus',
    name: 'NexusBoxLab',
    tag: '14 makine · 19 arena · 7 şablon',
    Icon: Cpu,
    color: '#a3e635',
    site: 'nexusboxlab.com',
    C: NexusModule,
  },
  {
    id: 'myai',
    name: 'This is my Labs',
    tag: '1.600 bilye · Pixel Me 1.024',
    Icon: Orbit,
    color: '#fb7185',
    site: 'thisismyai.com',
    C: MarbleLabModule,
  },
  {
    id: 'split',
    name: 'Splitworks',
    tag: '8 makine · Viral Take bulucu',
    Icon: Cog,
    color: '#f97316',
    site: 'splitworks.app',
    C: SplitworksModule,
  },
  {
    id: 'bim',
    name: 'BimBall Studio',
    tag: 'Hook Crush · Color Takeover',
    Icon: Disc,
    color: '#38bdf8',
    site: 'bimball.com',
    C: BimBallModule,
  },
  {
    id: 'sim',
    name: 'SimLoop Lab',
    tag: 'Palanga · 1001 sekme · 4 deney',
    Icon: Compass,
    color: '#facc15',
    site: 'simlooplab.com',
    C: SimLoopModule,
  },
] as const;

export default function App() {
  const [active, setActive] = useState<(typeof MODULES)[number]['id']>('nexus');
  const idx = MODULES.findIndex((m) => m.id === active);
  const mod = MODULES[idx];
  const Active = mod.C;

  return (
    <div className="flex min-h-full flex-col bg-[#07080b] text-zinc-100 lg:flex-row">
      {/* SOL SANAYİ NAVİGASYON PANELİ */}
      <aside className="sticky top-0 z-30 shrink-0 border-b border-white/[0.06] bg-[#0b0d11]/95 backdrop-blur-md lg:flex lg:h-screen lg:w-68 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.05] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-lime-400 via-orange-400 to-sky-400 text-zinc-950 shadow-lg">
              <Cog className="h-5 w-5" strokeWidth={2.6} />
            </div>
            <div>
              <div className="text-sm font-black tracking-tight text-white">Fizik Makine Lab</div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">5 Stüdyo · Tek Panel</div>
            </div>
          </div>
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-emerald-300 lg:hidden">
            PBD v2
          </span>
        </div>

        <nav className="flex gap-1.5 overflow-x-auto px-3 py-2.5 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:py-3">
          {MODULES.map((m, i) => {
            const on = m.id === active;
            const Icon = m.Icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setActive(m.id)}
                className={`group flex min-w-[184px] items-center gap-3 rounded-xl px-3 py-2.5 text-left transition lg:min-w-0 ${
                  on
                    ? 'bg-white/[0.08] ring-1 ring-white/15'
                    : 'hover:bg-white/[0.04]'
                }`}
                style={on ? { boxShadow: `inset 3px 0 0 ${m.color}` } : undefined}
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-transform group-hover:scale-105"
                  style={{ background: `${m.color}1f`, color: m.color }}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-zinc-100">
                    <span className="mr-1.5 font-mono text-[10px] text-zinc-500">0{i + 1}</span>
                    {m.name}
                  </span>
                  <span className="block truncate text-[10.5px] text-zinc-500">{m.tag}</span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Fizik motoru güvence kartı (masaüstü) */}
        <div className="hidden border-t border-white/[0.06] p-4 lg:block">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3 text-[11px] leading-relaxed text-zinc-400">
            <div className="mb-1.5 flex items-center gap-1.5 font-bold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Sıkışma Kuralları Aktif
            </div>
            <ul className="space-y-1 text-[10.5px]">
              <li>• Serbest darbede <b className="text-zinc-200">asla patlamaz</b>.</li>
              <li>• Yalnızca zıt destekle kıstırılıp yassılaşınca bölünür.</li>
              <li>• Kopyalar yalnız boş alana konur, üst üste binmez.</li>
              <li>• Yer kalmayınca zırhlı platform çatlar ve <b className="text-zinc-200">infilak eder</b>.</li>
            </ul>
            <div className="mt-2 flex items-center gap-1 border-t border-white/[0.06] pt-2 font-mono text-[9.5px] text-zinc-500">
              <Sparkles className="h-3 w-3 text-amber-400" />
              PBD · 8 alt-adım · 1080×1920 kayıt
            </div>
          </div>
        </div>
      </aside>

      {/* ANA İÇERİK */}
      <main className="min-w-0 flex-1 px-4 py-5 md:px-7 md:py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] pb-3 text-[11px] text-zinc-500">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: mod.color }} />
            <span className="font-mono font-bold text-zinc-300">
              MODÜL 0{idx + 1} / 05
            </span>
            <span>·</span>
            <span className="font-mono text-zinc-400">{mod.site}</span>
          </div>
          <span className="font-mono text-[10px] text-zinc-500">
            15 Sanayi Makinesi · 1.600 Parabol Bilye · Pixel Me · 4 Mekanik Deney
          </span>
        </div>

        <Active key={active} />

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-6 text-xs text-zinc-600">
          <span>Fizik Makine Lab · Tüm fizik simülasyonları tarayıcında gerçek zamanlı hesaplanır.</span>
          <span className="font-mono text-[11px]">Çıktı: 1080 × 1920 · 60 FPS · Sesli</span>
        </footer>
      </main>
    </div>
  );
}
