import { useState } from 'react';
import { BimBallModule, NexusModule, SplitworksModule } from './modules/CrusherModules';
import { MarbleLabModule } from './modules/MarbleLab';
import { SimLoopModule } from './modules/SimLoop';

const MODULES = [
  { id: 'nexus', name: 'NexusBoxLab', tag: '14 crushing machines · 19 arenas', icon: '⬢', color: '#a3e635', site: 'nexusboxlab.com', C: NexusModule },
  { id: 'myai', name: 'This is my Labs', tag: '1,600 marbles · Pixel Me', icon: '◉', color: '#fb7185', site: 'thisismyai.com', C: MarbleLabModule },
  { id: 'split', name: 'Splitworks', tag: '1 Ball vs a Machine · 8 kits', icon: '◐', color: '#f97316', site: 'splitworks.app', C: SplitworksModule },
  { id: 'bim', name: 'BimBall Studio', tag: 'Hook Crush · Color Takeover', icon: '●', color: '#38bdf8', site: 'bimball.com', C: BimBallModule },
  { id: 'sim', name: 'SimLoop', tag: 'Pulleys · 1001 bounces', icon: '⟳', color: '#facc15', site: 'simlooplab.com', C: SimLoopModule },
] as const;

export default function App() {
  const [active, setActive] = useState<(typeof MODULES)[number]['id']>('nexus');
  const mod = MODULES.find((m) => m.id === active)!;
  const Active = mod.C;
  return (
    <div className="flex min-h-full flex-col bg-[#07080a] lg:flex-row">
      <aside className="sticky top-0 z-20 shrink-0 border-b border-white/5 bg-[#0b0c0f]/95 backdrop-blur lg:h-screen lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-5 py-4">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-lime-400 via-orange-400 to-sky-400 text-lg font-black text-black">⚙</div>
          <div>
            <div className="text-sm font-black tracking-tight text-white">Physics Machine Lab</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">5 studios · 1 panel</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {MODULES.map((m, i) => {
            const on = m.id === active;
            return (
              <button
                key={m.id}
                onClick={() => setActive(m.id)}
                className={`group flex min-w-[170px] items-center gap-3 rounded-xl px-3 py-2.5 text-left transition lg:min-w-0 ${on ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]'}`}
                style={on ? { boxShadow: `inset 3px 0 0 ${m.color}` } : undefined}
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-base font-black" style={{ background: `${m.color}22`, color: m.color }}>
                  {m.icon}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-zinc-100">
                    <span className="mr-1 font-mono text-[10px] text-zinc-500">0{i + 1}</span>
                    {m.name}
                  </span>
                  <span className="block truncate text-[11px] text-zinc-500">{m.tag}</span>
                </span>
              </button>
            );
          })}
        </nav>
        <div className="hidden px-5 pt-4 text-[11px] leading-relaxed text-zinc-500 lg:block">
          <div className="mb-2 font-bold uppercase tracking-wider text-zinc-400">Ball rules</div>
          <p>• A ball pops only when a moving machine part truly traps it.</p>
          <p>• Each crushed ball splits into copies, placed only in free space.</p>
          <p>• No room left → the platform bursts.</p>
          <p className="mt-3">Position-based physics, 8 sub-steps, friction, walls always win: no leaks, no overlaps.</p>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">
        <div className="mb-4 flex items-center gap-2 text-[11px] text-zinc-500">
          <span className="h-2 w-2 rounded-full" style={{ background: mod.color }} />
          Module {MODULES.findIndex((m) => m.id === active) + 1} / 5 · inspired by {mod.site}
        </div>
        <Active key={active} />
        <footer className="mt-16 border-t border-white/5 pt-6 text-xs text-zinc-600">Physics Machine Lab · all simulations run live in your browser · videos render at 1080 × 1920.</footer>
      </main>
    </div>
  );
}
