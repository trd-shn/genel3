import { useState } from 'react';
import { BIMBALL_MACHINE_IDS, NEXUS_MACHINE_IDS, SPLITWORKS_MACHINE_IDS } from './data/catalog';
import { CrushWorkspace } from './modules/CrushWorkspace';
import { MarbleModule } from './modules/MarbleModule';
import { MODULES, getModuleMeta, type ModuleId } from './modules/registry';
import { SimLoopModule } from './modules/SimLoopModule';

export function App() {
  const [moduleId, setModuleId] = useState<ModuleId>('nexus');
  const meta = getModuleMeta(moduleId);

  return (
    <div className="w-screen h-screen flex flex-col bg-[#080a0f] text-slate-100 overflow-hidden">
      {/* Module switcher bar — 5 sites, 5 modules, one panel */}
      <div className="h-11 shrink-0 bg-[#0a0d13] border-b border-[#1f2634] px-2 flex items-center gap-1.5 overflow-x-auto industrial-scroll z-40">
        <div className="flex items-center gap-1.5 pr-2 border-r border-[#1f2634] shrink-0">
          <div className="w-6 h-6 rounded bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center border border-amber-200/40">
            <span className="font-display font-bold text-[#0b0d12] text-[10px]">5×</span>
          </div>
          <span className="hidden lg:block font-display font-bold text-[11px] tracking-wide text-slate-200">
            FİZİK STÜDYOSU
          </span>
        </div>

        {MODULES.map((m) => {
          const active = m.id === moduleId;
          return (
            <button
              key={m.id}
              onClick={() => setModuleId(m.id)}
              title={m.description}
              className={`shrink-0 h-8 px-2.5 rounded-md border flex items-center gap-2 transition cursor-pointer ${
                active
                  ? 'bg-[#1a2130] border-current shadow-sm'
                  : 'bg-[#10141d] border-[#1f2634] text-slate-400 hover:bg-[#161c28] hover:text-slate-200'
              }`}
              style={active ? { borderColor: `${m.accentHex}88`, color: m.accentHex } : undefined}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: m.accentHex, boxShadow: active ? `0 0 8px ${m.accentHex}` : 'none' }}
              />
              <span className={`text-[11px] font-display font-semibold whitespace-nowrap ${active ? 'text-white' : ''}`}>
                {m.name}
              </span>
              <span className="hidden md:inline text-[9px] font-mono-tech text-slate-500 whitespace-nowrap">
                {m.badge}
              </span>
            </button>
          );
        })}

        <div className="ml-auto hidden xl:flex items-center gap-2 pl-2 shrink-0">
          <span className="text-[9.5px] font-mono-tech text-slate-500">{meta.tagline}</span>
        </div>
      </div>

      {/* Active module workspace */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {moduleId === 'nexus' && (
          <CrushWorkspace
            machineIds={NEXUS_MACHINE_IDS}
            defaultMachine="c-press"
            moduleLabel="NexusBoxLab"
            accentHex="#f59e0b"
          />
        )}
        {moduleId === 'thisismyai' && <MarbleModule />}
        {moduleId === 'splitworks' && (
          <CrushWorkspace
            machineIds={SPLITWORKS_MACHINE_IDS}
            defaultMachine="sw-hydraulic-press"
            showQuestion
            showSeedBar
            showChecks
            moduleLabel="SplitWorks"
            accentHex="#34d399"
          />
        )}
        {moduleId === 'bimball' && (
          <CrushWorkspace
            machineIds={BIMBALL_MACHINE_IDS}
            defaultMachine="bb-hook-crush"
            showSeedBar
            moduleLabel="BimBall"
            accentHex="#f472b6"
          />
        )}
        {moduleId === 'simloop' && <SimLoopModule />}
      </div>
    </div>
  );
}

export default App;
