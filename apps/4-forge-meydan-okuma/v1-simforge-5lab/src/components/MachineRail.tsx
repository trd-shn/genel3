import React from 'react';
import { Dices, ExternalLink, ShieldCheck } from 'lucide-react';
import { MACHINES, MODULES } from '../data/catalog';
import { MachineDefinition, ModuleId } from '../types/simulation';

interface MachineRailProps {
  activeModule: ModuleId;
  activeMachineId: string;
  onSelectMachine: (machine: MachineDefinition) => void;
  onRandomize: () => void;
}

/** Mini industrial technical blueprint schematic icon tailored per machine type */
const MachineIcon: React.FC<{ id: string; accent: string; active: boolean }> = ({
  id,
  accent,
  active,
}) => {
  const stroke = active ? accent : '#64748b';
  const dim = active ? '#cbd5e1' : '#3e4a5e';

  return (
    <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0 rounded bg-[#090c11] border border-[#202734] p-0.5">
      {id.includes('gear') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.6">
          <circle cx="11.5" cy="17" r="5.5" />
          <circle cx="21" cy="15" r="4.5" stroke={dim} />
          <circle cx="11.5" cy="17" r="1.6" fill={stroke} />
          <circle cx="21" cy="15" r="1.4" fill={dim} />
        </g>
      ) : id.includes('scissor') ? (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round">
          <line x1="6" y1="22" x2="26" y2="10" />
          <line x1="6" y1="10" x2="26" y2="22" stroke={dim} />
          <circle cx="13" cy="16" r="2" fill={stroke} />
        </g>
      ) : id.includes('hook') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round">
          <path d="M8 16 A6 6 0 1 1 18 11" />
          <path d="M24 16 A6 6 0 1 1 14 21" stroke={dim} />
          <circle cx="16" cy="16" r="1.5" fill={stroke} />
        </g>
      ) : id.includes('v-twin') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round">
          <circle cx="16" cy="22" r="4" />
          <line x1="16" y1="22" x2="9" y2="9" />
          <line x1="16" y1="22" x2="23" y2="9" stroke={dim} />
          <rect x="6.5" y="6.5" width="5" height="3" fill={stroke} />
          <rect x="20.5" y="6.5" width="5" height="3" fill={dim} />
        </g>
      ) : id.includes('stamp') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.7">
          <line x1="5" y1="25" x2="27" y2="25" stroke={dim} strokeWidth="2.5" />
          <rect x="6.5" y="13" width="4.5" height="6" fill={stroke} />
          <rect x="13.7" y="17" width="4.5" height="6" fill={dim} />
          <rect x="21" y="10" width="4.5" height="6" fill={stroke} />
          <line x1="8.7" y1="5" x2="8.7" y2="13" />
          <line x1="16" y1="5" x2="16" y2="17" />
          <line x1="23.2" y1="5" x2="23.2" y2="10" />
        </g>
      ) : id.includes('guillotine') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.7">
          <line x1="8" y1="5" x2="8" y2="27" stroke={dim} />
          <line x1="24" y1="5" x2="24" y2="27" stroke={dim} />
          <polygon points="10,11 22,15 22,10 10,7" fill={stroke} />
          <line x1="10" y1="23" x2="22" y2="26" stroke={dim} strokeWidth="2" />
        </g>
      ) : id.includes('color-takeover') ? (
        <g>
          <rect x="6" y="6" width="9.5" height="9.5" fill="#ef4444" rx="1" />
          <rect x="16.5" y="6" width="9.5" height="9.5" fill="#38bdf8" rx="1" />
          <rect x="6" y="16.5" width="9.5" height="9.5" fill="#f59e0b" rx="1" />
          <rect x="16.5" y="16.5" width="9.5" height="9.5" fill="#10b981" rx="1" />
        </g>
      ) : id.includes('ring-doubler') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.8">
          <circle cx="16" cy="16" r="11" stroke={dim} />
          <path d="M21.5 11.5 A7 7 0 1 0 22.8 18" />
          <circle cx="15" cy="16" r="2" fill={stroke} />
        </g>
      ) : id.includes('growing') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.6">
          <circle cx="16" cy="16" r="11" stroke={dim} />
          <circle cx="16" cy="16" r="6.5" fill={stroke} fillOpacity="0.3" />
        </g>
      ) : id.includes('timl-engine') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.4">
          <ellipse cx="16" cy="21" rx="11" ry="4.5" stroke={dim} />
          <path d="M8 20 Q16 3 24 20" />
          <circle cx="16" cy="11" r="2" fill={stroke} />
          <circle cx="11" cy="15" r="1.4" fill={dim} />
          <circle cx="21" cy="15" r="1.4" fill={dim} />
        </g>
      ) : id.includes('timl-pixel') ? (
        <g fill={stroke}>
          <rect x="7" y="7" width="4" height="4" />
          <rect x="14" y="7" width="4" height="4" opacity="0.5" />
          <rect x="21" y="7" width="4" height="4" />
          <rect x="10.5" y="14" width="4" height="4" />
          <rect x="17.5" y="14" width="4" height="4" />
          <rect x="14" y="21" width="4" height="4" />
        </g>
      ) : id.startsWith('sl-pulley') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.5">
          <line x1="5" y1="7" x2="27" y2="7" stroke={dim} strokeWidth="2" />
          <circle cx="12" cy="11" r="2.5" />
          <circle cx="18" cy="11" r="2.5" />
          <line x1="10" y1="11" x2="10" y2="21" />
          <line x1="14" y1="11" x2="14" y2="21" />
          <line x1="18" y1="11" x2="18" y2="21" />
          <rect x="9" y="21" width="10" height="5" fill={stroke} />
          <line x1="24" y1="11" x2="24" y2="18" stroke={dim} />
          <rect x="22" y="18" width="4" height="4" fill={dim} />
        </g>
      ) : id.startsWith('sl-') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.7">
          <line x1="6" y1="18" x2="26" y2="13" />
          <polygon points="16,16 12,25 20,25" fill={dim} stroke="none" />
          <rect x="7" y="12" width="5" height="5" fill={stroke} />
        </g>
      ) : id.includes('swing') || id.includes('metronome') || id.includes('trip') ? (
        <g fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round">
          <circle cx="16" cy="7" r="2" fill={dim} />
          <line x1="16" y1="9" x2="22" y2="21" />
          <rect x="18" y="19" width="8" height="5" rx="1" fill={stroke} />
          <circle cx="16" cy="16" r="11.5" stroke={dim} strokeWidth="1" strokeDasharray="3 2" />
        </g>
      ) : id.includes('quad') || id.includes('piston') ? (
        <g fill={stroke}>
          <rect x="6" y="13" width="6" height="6" rx="1" />
          <rect x="20" y="13" width="6" height="6" rx="1" />
          <rect x="13" y="6" width="6" height="6" rx="1" opacity="0.7" />
          <rect x="13" y="20" width="6" height="6" rx="1" opacity="0.7" />
        </g>
      ) : id.includes('revolver') || id.includes('blade') || id.includes('twin') || id.includes('beat') ? (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round">
          <circle cx="16" cy="16" r="10.5" fill="none" stroke={dim} strokeWidth="1.2" />
          <line x1="7" y1="16" x2="25" y2="16" />
          <line x1="16" y1="7" x2="16" y2="25" stroke={dim} />
          <circle cx="16" cy="16" r="2.2" fill={stroke} />
        </g>
      ) : (
        /* Default hydraulic press icon */
        <g fill="none" stroke={stroke} strokeWidth="1.6">
          <circle cx="16" cy="16" r="11.5" stroke={dim} strokeWidth="1.2" />
          <line x1="16" y1="4" x2="16" y2="11" strokeWidth="2.5" />
          <rect x="9" y="11" width="14" height="5" rx="1" fill={stroke} />
          <rect x="9" y="21" width="14" height="3.5" rx="0.5" fill={dim} stroke="none" />
          <circle cx="16" cy="18.6" r="1.8" fill="#fbbf24" stroke="none" />
        </g>
      )}
    </svg>
  );
};

export const MachineRail: React.FC<MachineRailProps> = ({
  activeModule,
  activeMachineId,
  onSelectMachine,
  onRandomize,
}) => {
  const modMeta = MODULES.find((m) => m.id === activeModule) ?? MODULES[0];
  const list = MACHINES.filter((m) => m.module === activeModule);
  const canRandomize = activeModule === 'nexusboxlab' || activeModule === 'splitworks' || activeModule === 'bimball';

  return (
    <aside className="w-[248px] shrink-0 h-full industrial-panel border-r border-[#222936] flex flex-col select-none">
      {/* Module Identity Header */}
      <div className="p-3 border-b border-[#222936] bg-[#0e1218]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: modMeta.accent, boxShadow: `0 0 8px ${modMeta.accent}` }}
            />
            <h2 className="font-display font-bold text-sm text-white truncate">{modMeta.brand}</h2>
          </div>
          <a
            href={`https://${modMeta.domain}`}
            target="_blank"
            rel="noreferrer"
            className="text-[10px] font-mono-num text-slate-400 hover:text-amber-400 flex items-center gap-0.5 shrink-0"
            title={`${modMeta.domain} sitesini yeni sekmede aç`}
          >
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{modMeta.summary}</p>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono-num uppercase tracking-wider text-slate-500">
            {modMeta.countLabel}
          </span>
          {canRandomize && (
            <button
              type="button"
              onClick={onRandomize}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#181f2b] hover:bg-[#222c3c] border border-[#2b3547] text-[10px] font-semibold text-amber-300 transition-colors cursor-pointer"
              title="Rastgele makine, arena, palet ve seed seç"
            >
              <Dices className="w-3 h-3" />
              Rastgele
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Machine List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {list.map((m) => {
          const active = m.id === activeMachineId;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMachine(m)}
              className={`w-full text-left flex items-center gap-2.5 p-2 rounded-[6px] border transition-all cursor-pointer ${
                active
                  ? 'bg-[#171f2b] border-[#3d4c63] shadow-sm'
                  : 'bg-[#0e1218]/40 border-transparent hover:bg-[#141a24] hover:border-[#242e3e]'
              }`}
            >
              <MachineIcon id={m.id} accent={modMeta.accent} active={active} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-display font-semibold text-xs truncate ${
                      active ? 'text-white' : 'text-slate-200'
                    }`}
                  >
                    {m.name}
                  </span>
                  {m.tier && (
                    <span
                      className={`text-[9px] font-mono-num px-1 py-0.2 rounded shrink-0 ${
                        active
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                          : 'bg-white/5 text-slate-500'
                      }`}
                    >
                      {m.tier}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[9px] font-mono-num text-slate-500">{m.code}</span>
                  <span className="text-[10px] text-slate-400 truncate">{m.subtitle}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Physics Rule Integrity Footer */}
      {canRandomize && (
        <div className="p-2.5 border-t border-[#222936] bg-[#0a0d12]">
          <div className="flex items-start gap-2 text-[10px] text-slate-400 leading-tight">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-emerald-300">Sıkışma Koruması Aktif</div>
              <div className="text-slate-500 mt-0.5">
                Toplar yalnızca iki zıt yüzey arasına sıkışınca bölünür; halka dolmadan patlamaz.
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
