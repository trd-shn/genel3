import React from 'react';
import { MachineId } from '../types/simulation';

interface Props {
  id: MachineId;
  active?: boolean;
}

export const MachineIcon: React.FC<Props> = ({ id, active }) => {
  const stroke = active ? '#fbbf24' : '#94a3b8';
  const fill = active ? 'rgba(251, 191, 36, 0.22)' : 'rgba(148, 163, 184, 0.14)';
  const accent = active ? '#fef3c7' : '#cbd5e1';

  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9 shrink-0" fill="none">
      {/* Arena outer ring */}
      <circle cx="24" cy="24" r="21" stroke="rgba(148,163,184,0.28)" strokeWidth="1.5" />

      {id === 'c-press' && (
        <>
          <path d="M18 13 H10 V35 H18" stroke={stroke} strokeWidth="3.5" strokeLinecap="square" />
          <path d="M30 13 H38 V35 H30" stroke={stroke} strokeWidth="3.5" strokeLinecap="square" />
          <line x1="3" y1="24" x2="10" y2="24" stroke={accent} strokeWidth="3" />
          <line x1="38" y1="24" x2="45" y2="24" stroke={accent} strokeWidth="3" />
          <circle cx="24" cy="24" r="3" fill={stroke} />
        </>
      )}

      {id === 'quad-smash' && (
        <>
          <line x1="11" y1="20" x2="20" y2="11" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="28" y1="11" x2="37" y2="20" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="37" y1="28" x2="28" y2="37" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="20" y1="37" x2="11" y2="28" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="24,18 30,24 24,30 18,24" fill={fill} stroke={accent} strokeWidth="1.2" />
        </>
      )}

      {id === 'pipe-and-fork' && (
        <>
          <path d="M15 21 V35 H33 V21" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="20" y="7" width="8" height="20" rx="1.5" fill={fill} stroke={accent} strokeWidth="2" />
          <line x1="24" y1="35" x2="24" y2="43" stroke={stroke} strokeWidth="4" />
        </>
      )}

      {id === 'revolver' && (
        <>
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1="24"
                y1="24"
                x2={24 + Math.cos(rad) * 16}
                y2={24 + Math.sin(rad) * 16}
                stroke="rgba(148,163,184,0.55)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            );
          })}
          <path d="M24 24 L37 16 L40 22" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="4" fill={fill} stroke={accent} strokeWidth="2" />
        </>
      )}

      {id === 'chevrons' && (
        <>
          <path d="M10 12 L23 24 L10 36" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38 12 L25 24 L38 36" stroke={accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {id === 'the-hawk' && (
        <>
          <path d="M10 15 V33 M10 15 L20 19 M10 33 L20 29" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M38 15 V33 M38 15 L28 19 M38 33 L28 29" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="10" cy="15" r="2.2" fill={accent} />
          <circle cx="10" cy="33" r="2.2" fill={accent} />
          <circle cx="38" cy="15" r="2.2" fill={accent} />
          <circle cx="38" cy="33" r="2.2" fill={accent} />
        </>
      )}

      {id === 'hook-crush' && (
        <>
          <path d="M24 24 C24 12, 37 12, 37 24 M24 24 C24 36, 11 36, 11 24" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M24 24 C12 24, 12 11, 24 11 M24 24 C36 24, 36 37, 24 37" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="24" cy="24" r="3.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
        </>
      )}

      {id === 'corner-hooks' && (
        <>
          <path d="M13 13 A7 7 0 0 1 22 20" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M35 13 A7 7 0 0 0 26 20" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M35 35 A7 7 0 0 1 26 28" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M13 35 A7 7 0 0 0 22 28" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="13" cy="13" r="2.5" fill={stroke} />
          <circle cx="35" cy="13" r="2.5" fill={stroke} />
          <circle cx="35" cy="35" r="2.5" fill={stroke} />
          <circle cx="13" cy="35" r="2.5" fill={stroke} />
        </>
      )}

      {id === 'big-press' && (
        <>
          <line x1="17" y1="5" x2="17" y2="19" stroke={accent} strokeWidth="3.5" />
          <line x1="31" y1="5" x2="31" y2="19" stroke={accent} strokeWidth="3.5" />
          <rect x="9" y="18" width="30" height="11" rx="2" fill={fill} stroke={stroke} strokeWidth="2.6" />
          <line x1="12" y1="36" x2="36" y2="36" stroke="rgba(251,191,36,0.5)" strokeWidth="2" strokeDasharray="3 2" />
        </>
      )}

      {id === 'twin-sticks' && (
        <>
          <line x1="24" y1="24" x2="12" y2="14" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          <path d="M10 19 A16 16 0 0 1 18 10" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          <line x1="24" y1="24" x2="36" y2="14" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <path d="M30 10 A16 16 0 0 1 38 19" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="24" r="3.8" fill={fill} stroke={stroke} strokeWidth="1.8" />
        </>
      )}

      {id === 'spinning-hooks' && (
        <>
          <path d="M24 24 A9 9 0 0 1 38 15" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M24 24 A9 9 0 0 0 10 33" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="24" cy="24" r="4.5" fill={fill} stroke={stroke} strokeWidth="2" strokeDasharray="3 2" />
        </>
      )}

      {id === 'beat-hooks' && (
        <>
          <path d="M24 11 A9 9 0 0 1 34 25" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M24 37 A9 9 0 0 1 14 23" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="24" cy="11" r="3.5" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="24" cy="37" r="3.5" fill={fill} stroke={accent} strokeWidth="2" />
        </>
      )}

      {id === 'beat-arms' && (
        <>
          <path d="M24 24 L13 13 L20 10" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 24 L35 13 L28 10" stroke={accent} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="4" fill={fill} stroke={stroke} strokeWidth="2" />
        </>
      )}

      {id === 'wall-arms' && (
        <>
          <path d="M8 24 L19 16 L22 20 M8 24 L19 32 L22 28" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M40 24 L29 16 L26 20 M40 24 L29 32 L26 28" stroke={accent} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="8" cy="24" r="3" fill={stroke} />
          <circle cx="40" cy="24" r="3" fill={accent} />
        </>
      )}
    </svg>
  );
};
