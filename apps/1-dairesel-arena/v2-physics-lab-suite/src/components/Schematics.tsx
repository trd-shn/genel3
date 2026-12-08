import React, { useMemo } from 'react';
import { buildArenaGeometry } from '../sim/arenas';
import { ArenaShapeId, MachineId } from '../sim/types';

export const MachineSchematic: React.FC<{ id: MachineId; active?: boolean; tone?: 'amber' | 'orange' }> = ({
  id,
  active,
  tone = 'amber',
}) => {
  const isOrange = tone === 'orange';
  const stroke = active ? (isOrange ? '#fb923c' : '#fbbf24') : '#94a3b8';
  const accent = active ? (isOrange ? '#fed7aa' : '#fef08a') : '#cbd5e1';
  const ring = active
    ? isOrange
      ? 'rgba(249,115,22,0.42)'
      : 'rgba(245,158,11,0.38)'
    : 'rgba(148,163,184,0.22)';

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

      {/* ==================== SPLITWORKS 18 SCHEMATICS ==================== */}
      {id === 'sw-hydraulic-press' && (
        <g>
          <rect x="21" y="3" width="6" height="9" fill={accent} />
          <rect x="11" y="12" width="26" height="7" rx="1.5" fill={stroke} />
          <rect x="11" y="29" width="26" height="7" rx="1.5" fill={accent} />
          <rect x="21" y="36" width="6" height="9" fill={stroke} />
          <circle cx="24" cy="24" r="2.6" fill={accent} />
        </g>
      )}
      {id === 'sw-gear-crusher' && (
        <g stroke={stroke} strokeWidth="2.2">
          <circle cx="16.5" cy="24" r="8" strokeDasharray="3 2.5" />
          <circle cx="31.5" cy="24" r="8" stroke={accent} strokeDasharray="3 2.5" />
          <circle cx="16.5" cy="24" r="2.5" fill={stroke} stroke="none" />
          <circle cx="31.5" cy="24" r="2.5" fill={accent} stroke="none" />
        </g>
      )}
      {id === 'sw-v-twin' && (
        <g strokeLinecap="round">
          <line x1="24" y1="33" x2="14" y2="16" stroke={accent} strokeWidth="2.4" />
          <line x1="24" y1="33" x2="34" y2="16" stroke={stroke} strokeWidth="2.4" />
          <line x1="9" y1="18" x2="19" y2="12" stroke={stroke} strokeWidth="3.5" />
          <line x1="29" y1="12" x2="39" y2="18" stroke={accent} strokeWidth="3.5" />
          <circle cx="24" cy="33" r="4.5" fill={stroke} />
        </g>
      )}
      {id === 'sw-stamp-mill' && (
        <g>
          <line x1="8" y1="9" x2="40" y2="9" stroke={ring} strokeWidth="2" />
          <rect x="10" y="15" width="7" height="10" rx="1" fill={stroke} />
          <rect x="20.5" y="21" width="7" height="10" rx="1" fill={accent} />
          <rect x="31" y="13" width="7" height="10" rx="1" fill={stroke} />
          <line x1="13.5" y1="9" x2="13.5" y2="15" stroke={accent} strokeWidth="2" />
          <line x1="24" y1="9" x2="24" y2="21" stroke={stroke} strokeWidth="2" />
          <line x1="34.5" y1="9" x2="34.5" y2="13" stroke={accent} strokeWidth="2" />
          <line x1="9" y1="36" x2="39" y2="36" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {id === 'sw-scissors' && (
        <g strokeWidth="2.8" strokeLinecap="round">
          <path d="M7 19L15 24L39 14" stroke={accent} />
          <path d="M7 29L15 24L39 34" stroke={stroke} />
          <circle cx="15" cy="24" r="3" fill={stroke} />
          <circle cx="29" cy="24" r="2.3" fill={accent} />
        </g>
      )}
      {id === 'sw-trip-hammer' && (
        <g strokeLinecap="round">
          <line x1="9" y1="31" x2="29" y2="16" stroke={stroke} strokeWidth="2.6" />
          <rect x="23" y="12" width="13" height="8" rx="1.5" transform="rotate(-18 29 16)" fill={accent} />
          <line x1="18" y1="36" x2="40" y2="36" stroke={stroke} strokeWidth="3.5" />
          <circle cx="9" cy="31" r="3" fill={accent} />
        </g>
      )}
      {id === 'sw-metronome' && (
        <g strokeLinecap="round">
          <line x1="24" y1="38" x2="11" y2="13" stroke={ring} strokeWidth="2.2" />
          <line x1="24" y1="38" x2="37" y2="13" stroke={ring} strokeWidth="2.2" />
          <line x1="24" y1="38" x2="31" y2="10" stroke={accent} strokeWidth="2.8" />
          <rect x="25" y="18" width="7" height="6" rx="1" transform="rotate(14 28 21)" fill={stroke} />
          <circle cx="24" cy="38" r="3.5" fill={stroke} />
        </g>
      )}
      {id === 'sw-guillotine' && (
        <g>
          <line x1="11" y1="6" x2="11" y2="40" stroke={ring} strokeWidth="2.2" />
          <line x1="37" y1="6" x2="37" y2="40" stroke={ring} strokeWidth="2.2" />
          <polygon points="13,11 35,11 35,26 13,20" fill={stroke} />
          <line x1="13" y1="20" x2="35" y2="26" stroke={accent} strokeWidth="2.5" />
          <line x1="12" y1="33" x2="36" y2="39" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {id === 'sw-camera-iris' && (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round">
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            const px = 24 + Math.cos(a) * 16;
            const py = 24 + Math.sin(a) * 16;
            const tx = 24 + Math.cos(a + 1.45) * 6;
            const ty = 24 + Math.sin(a + 1.45) * 6;
            return <line key={i} x1={px} y1={py} x2={tx} y2={ty} stroke={i % 2 === 0 ? stroke : accent} />;
          })}
          <circle cx="24" cy="24" r="4.5" stroke={accent} strokeWidth="1.5" />
        </g>
      )}
      {id === 'sw-double-iris' && (
        <g strokeWidth="1.9" strokeLinecap="round">
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <g key={i}>
                <line x1={24 + Math.cos(a) * 17} y1={24 + Math.sin(a) * 17} x2={24 + Math.cos(a + 1.2) * 8} y2={24 + Math.sin(a + 1.2) * 8} stroke={stroke} />
                <line x1={24 + Math.cos(a + 0.5) * 15} y1={24 + Math.sin(a + 0.5) * 15} x2={24 + Math.cos(a - 0.8) * 5} y2={24 + Math.sin(a - 0.8) * 5} stroke={accent} />
              </g>
            );
          })}
        </g>
      )}
      {id === 'sw-boxer-engine' && (
        <g>
          <line x1="12" y1="24" x2="36" y2="24" stroke={accent} strokeWidth="2.4" />
          <rect x="9" y="15" width="6" height="18" rx="1.2" fill={stroke} />
          <rect x="33" y="15" width="6" height="18" rx="1.2" fill={accent} />
          <circle cx="24" cy="24" r="4.2" fill={stroke} />
        </g>
      )}
      {id === 'sw-turbine' && (
        <g strokeLinecap="round">
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            return <line key={i} x1={24 + Math.cos(a) * 18} y1={24 + Math.sin(a) * 18} x2={24 + Math.cos(a + 0.25) * 9} y2={24 + Math.sin(a + 0.25) * 9} stroke={ring} strokeWidth="2" />;
          })}
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2 - 0.5;
            return <line key={i} x1="24" y1="24" x2={24 + Math.cos(a) * 16} y2={24 + Math.sin(a) * 16} stroke={accent} strokeWidth="2.9" />;
          })}
          <circle cx="24" cy="24" r="4" fill={stroke} />
        </g>
      )}
      {id === 'sw-steel-peacocks' && (
        <g strokeWidth="1.9" strokeLinecap="round">
          {[-0.5, -0.18, 0.14, 0.46].map((o, i) => (
            <g key={i}>
              <line x1="10" y1="30" x2={10 + Math.cos(o - 0.25) * 20} y2={30 + Math.sin(o - 0.25) * 20} stroke={stroke} />
              <line x1="38" y1="30" x2={38 - Math.cos(o - 0.25) * 20} y2={30 + Math.sin(o - 0.25) * 20} stroke={accent} />
            </g>
          ))}
        </g>
      )}
      {id === 'sw-jaw-crusher' && (
        <g strokeLinecap="round">
          <polygon points="10,11 16,11 18,37 12,37" fill={stroke} />
          <polygon points="35,11 40,13 30,37 24,37" fill={accent} />
          <circle cx="24" cy="21" r="2.8" fill={accent} />
        </g>
      )}
      {id === 'sw-shredder' && (
        <g strokeWidth="2.2" strokeLinecap="round">
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <g key={i}>
                <line x1="16" y1="24" x2={16 + Math.cos(a) * 9} y2={24 + Math.sin(a) * 9} stroke={stroke} />
                <line x1="32" y1="24" x2={32 + Math.cos(-a + 0.6) * 9} y2={24 + Math.sin(-a + 0.6) * 9} stroke={accent} />
              </g>
            );
          })}
          <circle cx="16" cy="24" r="3" fill={stroke} />
          <circle cx="32" cy="24" r="3" fill={accent} />
        </g>
      )}
      {id === 'sw-wankel' && (
        <g>
          <path d="M24 10 Q38 20 35 33 Q24 40 13 33 Q10 20 24 10 Z" stroke={accent} strokeWidth="2.4" fill="rgba(251,146,60,0.2)" />
          <circle cx="24" cy="25" r="4" fill={stroke} />
        </g>
      )}
      {id === 'sw-radial-engine' && (
        <g strokeLinecap="round">
          {[0, 1, 2, 3, 4].map((i) => {
            const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
            const d = i === 0 ? 15 : i === 1 || i === 4 ? 12 : 9.5;
            const x = 24 + Math.cos(a) * d;
            const y = 24 + Math.sin(a) * d;
            const tx = -Math.sin(a) * 4;
            const ty = Math.cos(a) * 4;
            return (
              <g key={i}>
                <line x1="24" y1="24" x2={x} y2={y} stroke={ring} strokeWidth="1.8" />
                <line x1={x - tx} y1={y - ty} x2={x + tx} y2={y + ty} stroke={i === 0 ? accent : stroke} strokeWidth="3" />
              </g>
            );
          })}
          <circle cx="24" cy="24" r="3.4" fill={accent} />
        </g>
      )}
      {id === 'sw-scissor-jack' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <line x1="13" y1="12" x2="35" y2="12" stroke={accent} strokeWidth="3" />
          <line x1="13" y1="36" x2="35" y2="36" stroke={accent} strokeWidth="3" />
          <polygon points="24,12 36,24 24,36 12,24" stroke={stroke} strokeWidth="2.3" />
          <line x1="10" y1="24" x2="38" y2="24" stroke={ring} strokeWidth="1.6" />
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
