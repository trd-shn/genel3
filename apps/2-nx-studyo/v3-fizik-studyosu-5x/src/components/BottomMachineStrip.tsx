import React from 'react';
import { MACHINES } from '../data/catalog';
import type { MachineId } from '../types/sim';
import { MachineBlueprintIcon } from './MachineBlueprintIcon';

interface BottomMachineStripProps {
  activeMachine: MachineId;
  onSelect: (id: MachineId) => void;
  machineIds?: MachineId[];
}

export const BottomMachineStrip: React.FC<BottomMachineStripProps> = ({
  activeMachine,
  onSelect,
  machineIds,
}) => {
  const list = machineIds
    ? MACHINES.filter((m) => machineIds.includes(m.id))
    : MACHINES;
  return (
    <div className="h-[58px] shrink-0 bg-[#0b0e14]/95 border-t border-[#1f2634] px-2 flex items-center gap-1.5 overflow-x-auto industrial-scroll z-20">
      {list.map((m, idx) => {
        const active = m.id === activeMachine;
        return (
          <button
            key={m.id}
            onClick={() => onSelect(m.id)}
            title={`${m.name} (${m.trSubtitle}) — ${m.tonnage}\n${m.description}`}
            className={`shrink-0 h-[44px] px-2 rounded-md border flex items-center gap-2 transition cursor-pointer ${
              active
                ? 'bg-amber-500/15 border-amber-400/80 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.18)]'
                : 'bg-[#121620] border-[#222938] text-slate-300 hover:bg-[#19202e] hover:border-[#344056]'
            }`}
          >
            <MachineBlueprintIcon
              id={m.id}
              className={`w-7 h-7 shrink-0 ${active ? 'text-amber-300' : 'text-slate-300'}`}
            />
            <div className="flex flex-col items-start leading-tight pr-0.5">
              <div className="flex items-center gap-1">
                <span className="text-[9px] font-mono-tech text-slate-500">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className={`text-[11px] font-display font-semibold whitespace-nowrap ${active ? 'text-white' : 'text-slate-200'}`}>
                  {m.name}
                </span>
              </div>
              <span className="text-[9px] text-slate-400 whitespace-nowrap font-mono-tech">
                {m.tonnage} · {m.tier}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
};
