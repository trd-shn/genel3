import React from 'react';
import { MODULES, type ModuleId } from '../modules/modules';

interface ModuleSwitcherProps {
  active: ModuleId;
  onChange: (id: ModuleId) => void;
}

export const ModuleSwitcher: React.FC<ModuleSwitcherProps> = ({ active, onChange }) => {
  return (
    <div className="h-[52px] shrink-0 bg-[#080a10] border-b border-[#1c2330] px-2 flex items-center gap-1.5 overflow-x-auto industrial-scroll z-30">
      {MODULES.map((m) => {
        const isActive = m.id === active;
        const Icon = m.icon;
        return (
          <button
            key={m.id}
            onClick={() => onChange(m.id)}
            title={`${m.brand} — ${m.subtitle}`}
            className={`shrink-0 h-[40px] px-2.5 rounded-md border flex items-center gap-2 transition cursor-pointer ${
              isActive
                ? 'border-transparent text-white shadow-[0_0_14px_rgba(245,158,11,0.15)]'
                : 'bg-[#10141d] border-[#212a3a] text-slate-300 hover:bg-[#161c29] hover:border-[#33405a]'
            }`}
            style={
              isActive
                ? { background: `linear-gradient(135deg, ${m.accent}26, ${m.accent}12)`, borderColor: `${m.accent}80` }
                : undefined
            }
          >
            <Icon className="w-4 h-4 shrink-0" style={{ color: isActive ? m.accent : undefined }} />
            <div className="flex flex-col items-start leading-tight">
              <span className="text-[11.5px] font-display font-bold whitespace-nowrap" style={{ color: isActive ? m.accent : undefined }}>
                {m.name}
              </span>
              <span className="text-[8.5px] font-mono-tech text-slate-500 whitespace-nowrap">{m.brand}</span>
            </div>
          </button>
        );
      })}
      <div className="ml-auto hidden lg:flex items-center gap-2 text-[9.5px] font-mono-tech text-slate-500 pr-1">
        <span>5 MODÜL · TEK PANEL</span>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
        <span>CANLI</span>
      </div>
    </div>
  );
};
