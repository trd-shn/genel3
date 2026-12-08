import React, { useMemo } from 'react';
import { buildArenaGeometry } from '../sim/arenas';
import { ArenaShapeId, MachineId } from '../sim/types';

export const MachineSchematic: React.FC<{ id: MachineId; active?: boolean }> = ({ id, active }) => {
  const stroke = active ? '#fbbf24' : '#94a3b8';
  const accent = active ? '#fef08a' : '#cbd5e1';
  const ring = active ? 'rgba(245,158,11,0.38)' : 'rgba(148,163,184,0.22)';

  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9 shrink-0" fill="none">
      <circle cx="24" cy="24" r="20" stroke={ring} strokeWidth="2.2" />
      {id === 'c-press' && (
        <g stroke={stroke} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 14H12V34H18" />
          <path d="M30 17H36V31H30" />
          <line x1="4" y1="24" x2="11" y2="24" stroke={accent} strokeWidth="3.2" />
          <line x1="37" y1="24" x2="44" y2="24" stroke={accent} strokeWidth="3.2" />
          <circle cx="24" cy="24" r="2.6" fill={accent} stroke="none" />
        </g>
      )}
      {id === 'quad-smash' && (
        <g stroke={stroke} strokeWidth="2.8" strokeLinecap="round">
          <line x1="12" y1="20" x2="20" y2="12" />
          <line x1="28" y1="12" x2="36" y2="20" />
          <line x1="36" y1="28" x2="28" y2="36" />
          <line x1="20" y1="36" x2="12" y2="28" />
          <line x1="8" y1="8" x2="15" y2="15" stroke={accent} strokeWidth="2" />
          <line x1="40" y1="8" x2="33" y2="15" stroke={accent} strokeWidth="2" />
          <line x1="40" y1="40" x2="33" y2="33" stroke={accent} strokeWidth="2" />
          <line x1="8" y1="40" x2="15" y2="33" stroke={accent} strokeWidth="2" />
          <circle cx="24" cy="24" r="2.5" fill={accent} stroke="none" />
        </g>
      )}
      {id === 'pipe-and-fork' && (
        <g stroke={stroke} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 21L17 25V36H31V25L35 21" />
          <rect x="20.5" y="7" width="7" height="19" rx="1.5" fill={accent} stroke="none" opacity="0.9" />
          <circle cx="24" cy="31" r="2.4" fill={stroke} stroke="none" />
        </g>
      )}
      {id === 'revolver' && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
            return (
              <line
                key={i}
                x1="24"
                y1="24"
                x2={24 + Math.cos(a) * 16}
                y2={24 + Math.sin(a) * 16}
                stroke={ring}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            );
          })}
          <path d="M24 24L35 13L39 19" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="4" fill={stroke} />
        </g>
      )}
      {id === 'chevrons' && (
        <g stroke={stroke} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="12,11 23,24 12,37" />
          <polyline points="36,11 25,24 36,37" stroke={accent} />
        </g>
      )}
      {id === 'the-hawk' && (
        <g stroke={stroke} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 11L13 17V31L20 37" />
          <path d="M28 11L35 17V31L28 37" stroke={accent} />
          <circle cx="13" cy="17" r="2" fill={accent} stroke="none" />
          <circle cx="13" cy="31" r="2" fill={accent} stroke="none" />
          <circle cx="35" cy="17" r="2" fill={accent} stroke="none" />
          <circle cx="35" cy="31" r="2" fill={accent} stroke="none" />
          <circle cx="24" cy="24" r="2.6" fill={accent} stroke="none" />
        </g>
      )}
      {id === 'hook-crush' && (
        <g strokeWidth="2.7" strokeLinecap="round">
          <path d="M24 24 A8 8 0 0 1 40 24" stroke={stroke} />
          <path d="M24 24 A8 8 0 0 1 8 24" stroke={stroke} />
          <path d="M24 24 A8 8 0 0 0 24 8" stroke={accent} />
          <path d="M24 24 A8 8 0 0 0 24 40" stroke={accent} />
          <circle cx="24" cy="24" r="3" fill={accent} />
        </g>
      )}
      {id === 'corner-hooks' && (
        <g strokeWidth="2.4" strokeLinecap="round">
          <path d="M11 11 A9 9 0 0 1 23 21" stroke={stroke} />
          <path d="M37 11 A9 9 0 0 0 25 21" stroke={accent} />
          <path d="M37 37 A9 9 0 0 1 25 27" stroke={stroke} />
          <path d="M11 37 A9 9 0 0 0 23 27" stroke={accent} />
          <circle cx="11" cy="11" r="2.2" fill={accent} />
          <circle cx="37" cy="11" r="2.2" fill={accent} />
          <circle cx="37" cy="37" r="2.2" fill={accent} />
          <circle cx="11" cy="37" r="2.2" fill={accent} />
        </g>
      )}
      {id === 'big-press' && (
        <g>
          <rect x="20" y="3" width="8" height="12" fill={accent} rx="1" />
          <rect x="10" y="14" width="28" height="11" rx="2" fill={stroke} />
          <line x1="12" y1="36" x2="36" y2="36" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="20" cy="31" r="2.2" fill={accent} />
          <circle cx="28" cy="31" r="2.2" fill={accent} />
        </g>
      )}
      {id === 'twin-sticks' && (
        <g strokeWidth="2.6" strokeLinecap="round">
          <line x1="24" y1="24" x2="14" y2="12" stroke={stroke} />
          <path d="M11 15 A5 5 0 0 1 18 9" stroke={stroke} />
          <line x1="24" y1="24" x2="34" y2="12" stroke={accent} />
          <path d="M37 15 A5 5 0 0 0 30 9" stroke={accent} />
          <circle cx="24" cy="24" r="3.5" fill={stroke} />
        </g>
      )}
      {id === 'spinning-hooks' && (
        <g strokeWidth="2.8" strokeLinecap="round">
          <path d="M24 24 A9 9 0 1 1 39 19" stroke={stroke} />
          <path d="M24 24 A9 9 0 1 0 39 29" stroke={accent} />
          <circle cx="24" cy="24" r="4" fill={accent} />
        </g>
      )}
      {id === 'beat-hooks' && (
        <g strokeWidth="2.6" strokeLinecap="round">
          <circle cx="24" cy="13" r="3.2" fill={stroke} />
          <circle cx="24" cy="35" r="3.2" fill={accent} />
          <path d="M14 21 A12 12 0 0 0 34 21" stroke={stroke} />
          <path d="M14 27 A12 12 0 0 1 34 27" stroke={accent} />
        </g>
      )}
      {id === 'beat-arms' && (
        <g strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 24L36 16L40 22" stroke={stroke} />
          <path d="M24 24L36 32L40 26" stroke={accent} />
          <circle cx="24" cy="24" r="3.5" fill={accent} />
        </g>
      )}
      {id === 'wall-arms' && (
        <g strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 24L18 16L21 20" stroke={stroke} />
          <path d="M7 24L18 32L21 28" stroke={stroke} />
          <path d="M41 24L31 19" stroke={accent} />
          <path d="M41 24L31 29" stroke={accent} />
          <circle cx="7" cy="24" r="3" fill={stroke} />
          <circle cx="41" cy="24" r="3" fill={accent} />
        </g>
      )}
    </svg>
  );
};

export const ArenaShapeIcon: React.FC<{ shape: ArenaShapeId; active?: boolean }> = ({ shape, active }) => {
  const pathD = useMemo(() => {
    const geom = buildArenaGeometry(shape, 14);
    const pts = geom.innerPoints;
    if (!pts.length) return '';
    return `M ${pts.map((p) => `${(p.x + 20).toFixed(1)} ${(p.y + 20).toFixed(1)}`).join(' L ')} Z`;
  }, [shape]);

  return (
    <svg viewBox="0 0 40 40" className="w-6 h-6" fill="none">
      <path
        d={pathD}
        stroke={active ? '#fbbf24' : '#94a3b8'}
        strokeWidth="2.4"
        fill={active ? 'rgba(245,158,11,0.14)' : 'rgba(148,163,184,0.06)'}
        strokeLinejoin="round"
      />
    </svg>
  );
};
