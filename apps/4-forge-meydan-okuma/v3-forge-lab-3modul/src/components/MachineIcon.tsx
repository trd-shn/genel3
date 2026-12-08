import React from 'react';
import { NexusMachineId, SplitworksMachineId, TimlPatternId } from '../types/simulation';

interface Props {
  id: NexusMachineId | SplitworksMachineId | TimlPatternId;
  active?: boolean;
  accent?: string;
}

export const MachineIcon: React.FC<Props> = ({ id, active, accent = '#f59e0b' }) => {
  const stroke = active ? accent : '#94a3b8';
  const fill = active ? `${accent}30` : 'rgba(148,163,184,0.14)';

  return (
    <svg viewBox="0 0 40 40" className="w-8 h-8 shrink-0" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      {/* Subtle outer containment frame */}
      <circle cx="20" cy="20" r="17.5" stroke={active ? `${accent}66` : 'rgba(148,163,184,0.22)'} strokeWidth="1.2" />

      {/* NEXUS 14 MACHINES */}
      {id === 'c-press' && (
        <>
          <line x1="3" y1="20" x2="10" y2="20" />
          <line x1="37" y1="20" x2="30" y2="20" />
          <rect x="10" y="11" width="6" height="18" rx="1" fill={fill} />
          <rect x="24" y="11" width="6" height="18" rx="1" fill={fill} />
          <circle cx="20" cy="20" r="2.2" fill={stroke} stroke="none" />
        </>
      )}
      {id === 'quad-smash' && (
        <>
          <rect x="10" y="10" width="7" height="4" transform="rotate(45 13.5 12)" fill={fill} />
          <rect x="23" y="10" width="7" height="4" transform="rotate(-45 26.5 12)" fill={fill} />
          <rect x="10" y="26" width="7" height="4" transform="rotate(-45 13.5 28)" fill={fill} />
          <rect x="23" y="26" width="7" height="4" transform="rotate(45 26.5 28)" fill={fill} />
          <circle cx="20" cy="20" r="2.2" fill={stroke} stroke="none" />
        </>
      )}
      {id === 'pipe-and-fork' && (
        <>
          <rect x="17" y="6" width="6" height="14" rx="1" fill={fill} />
          <path d="M11 19v11h18V19" />
          <rect x="10" y="19" width="4" height="11" fill={fill} />
          <rect x="26" y="19" width="4" height="11" fill={fill} />
        </>
      )}
      {id === 'revolver' && (
        <>
          <circle cx="20" cy="20" r="3" fill={fill} />
          <line x1="10" y1="20" x2="30" y2="20" strokeWidth="2.6" />
          {[0, 60, 120, 180, 240, 300].map((d) => {
            const a = (d * Math.PI) / 180 + 0.5;
            return <circle key={d} cx={20 + Math.cos(a) * 11.5} cy={20 + Math.sin(a) * 11.5} r="1.7" fill={stroke} stroke="none" />;
          })}
        </>
      )}
      {id === 'chevrons' && (
        <>
          <polyline points="9,11 20,19 31,11" strokeWidth="2.8" />
          <polyline points="9,22 20,30 31,22" strokeWidth="2.8" />
        </>
      )}
      {id === 'the-hawk' && (
        <>
          <path d="M13 11 Q8 22 17 29" strokeWidth="2.8" />
          <path d="M27 11 Q32 22 23 29" strokeWidth="2.8" />
          <circle cx="13" cy="11" r="2" fill={fill} />
          <circle cx="27" cy="11" r="2" fill={fill} />
          <line x1="15" y1="32" x2="25" y2="32" />
        </>
      )}
      {id === 'hook-crush' && (
        <>
          <path d="M8 14 C12 9, 17 28, 21 24" strokeWidth="2.4" />
          <path d="M32 26 C28 31, 23 12, 19 16" strokeWidth="2.4" />
          <circle cx="14" cy="20" r="2" fill={fill} />
          <circle cx="26" cy="20" r="2" fill={fill} />
        </>
      )}
      {id === 'corner-hooks' && (
        <>
          <path d="M11 11 h6 v4" />
          <path d="M29 11 v6 h-4" />
          <path d="M29 29 h-6 v-4" />
          <path d="M11 29 v-6 h4" />
          <circle cx="20" cy="20" r="2.6" fill={fill} />
        </>
      )}
      {id === 'big-press' && (
        <>
          <line x1="14" y1="4" x2="14" y2="14" strokeWidth="2.4" />
          <line x1="26" y1="4" x2="26" y2="14" strokeWidth="2.4" />
          <rect x="8" y="14" width="24" height="9" rx="1.2" fill={fill} />
          <rect x="7" y="29" width="26" height="4" rx="0.8" fill={fill} />
        </>
      )}
      {id === 'twin-sticks' && (
        <>
          <line x1="8" y1="15" x2="21" y2="25" strokeWidth="2.6" />
          <line x1="19" y1="25" x2="32" y2="15" strokeWidth="2.6" />
          <circle cx="14.5" cy="20" r="2" fill={fill} />
          <circle cx="25.5" cy="20" r="2" fill={fill} />
        </>
      )}
      {id === 'spinning-hooks' && (
        <>
          <path d="M20 20 Q28 16 31 24" strokeWidth="2.3" />
          <path d="M20 20 Q12 24 9 16" strokeWidth="2.3" />
          <path d="M20 20 Q16 11 24 9" strokeWidth="2.3" />
          <path d="M20 20 Q24 29 16 31" strokeWidth="2.3" />
          <circle cx="20" cy="20" r="3" fill={fill} />
        </>
      )}
      {id === 'beat-hooks' && (
        <>
          <circle cx="13" cy="16" r="4" strokeDasharray="2 1.5" />
          <circle cx="27" cy="16" r="4" strokeDasharray="2 1.5" />
          <path d="M13 16 Q13 28 19 28" strokeWidth="2.5" />
          <path d="M27 16 Q27 28 21 28" strokeWidth="2.5" />
        </>
      )}
      {id === 'beat-arms' && (
        <>
          <polyline points="8,14 14,14 14,26 19,26" strokeWidth="2.5" />
          <polyline points="32,14 26,14 26,26 21,26" strokeWidth="2.5" />
        </>
      )}
      {id === 'wall-arms' && (
        <>
          <line x1="5" y1="17" x2="17" y2="26" strokeWidth="2.8" />
          <line x1="35" y1="17" x2="23" y2="12" strokeWidth="2.8" />
          <polyline points="12,31 20,28 28,31" />
        </>
      )}

      {/* SPLITWORKS 8 MACHINES */}
      {id === 'hydraulic-press' && (
        <>
          <rect x="16" y="4" width="8" height="9" fill={fill} />
          <line x1="20" y1="13" x2="20" y2="18" strokeWidth="2.5" />
          <rect x="10" y="18" width="20" height="6" rx="1" fill={fill} />
          <rect x="9" y="29" width="22" height="4.5" rx="0.8" fill={fill} />
          <line x1="11" y1="6" x2="11" y2="29" strokeWidth="1" opacity="0.5" />
          <line x1="29" y1="6" x2="29" y2="29" strokeWidth="1" opacity="0.5" />
        </>
      )}
      {id === 'gear-crusher' && (
        <>
          <circle cx="13.5" cy="21" r="6.5" fill={fill} strokeDasharray="3 1.7" strokeWidth="2.5" />
          <circle cx="26.5" cy="21" r="6.5" fill={fill} strokeDasharray="3 1.7" strokeWidth="2.5" />
          <circle cx="13.5" cy="21" r="2.2" fill={stroke} stroke="none" />
          <circle cx="26.5" cy="21" r="2.2" fill={stroke} stroke="none" />
        </>
      )}
      {id === 'v-twin-engine' && (
        <>
          <circle cx="20" cy="27" r="4.5" fill={fill} />
          <line x1="20" y1="27" x2="12" y2="14" strokeWidth="2" />
          <line x1="20" y1="27" x2="28" y2="14" strokeWidth="2" />
          <rect x="8.5" y="11" width="7" height="4" transform="rotate(-32 12 13)" fill={fill} />
          <rect x="24.5" y="11" width="7" height="4" transform="rotate(32 28 13)" fill={fill} />
        </>
      )}
      {id === 'stamp-mill' && (
        <>
          <line x1="7" y1="10" x2="33" y2="10" />
          <rect x="8.5" y="17" width="4" height="7" fill={fill} />
          <rect x="15" y="21" width="4" height="7" fill={fill} />
          <rect x="21.5" y="15" width="4" height="7" fill={fill} />
          <rect x="28" y="20" width="4" height="7" fill={fill} />
          <line x1="7" y1="30" x2="33" y2="30" strokeWidth="2.6" />
        </>
      )}
      {id === 'giant-scissors' && (
        <>
          <polygon points="15,20 33,12 15,16" fill={fill} />
          <polygon points="15,20 33,28 15,24" fill={fill} />
          <circle cx="9.5" cy="15.5" r="3" />
          <circle cx="9.5" cy="24.5" r="3" />
          <circle cx="16" cy="20" r="2" fill={stroke} stroke="none" />
        </>
      )}
      {id === 'trip-hammer' && (
        <>
          <circle cx="9.5" cy="26" r="4" strokeDasharray="2.2 1.8" />
          <line x1="8" y1="22" x2="29" y2="16" strokeWidth="2.6" />
          <rect x="24" y="16" width="7" height="7" fill={fill} />
          <rect x="22" y="28" width="11" height="4" fill={fill} />
          <circle cx="17" cy="19.5" r="2" fill={stroke} stroke="none" />
        </>
      )}
      {id === 'giant-metronome' && (
        <>
          <line x1="20" y1="31" x2="27" y2="9" strokeWidth="2.6" />
          <rect x="22" y="14" width="6" height="5" transform="rotate(18 25 16.5)" fill={fill} />
          <line x1="8" y1="15" x2="10" y2="25" strokeWidth="2.4" />
          <line x1="32" y1="15" x2="30" y2="25" strokeWidth="2.4" />
          <circle cx="20" cy="31" r="2.5" fill={fill} />
        </>
      )}
      {id === 'guillotine' && (
        <>
          <line x1="10" y1="8" x2="10" y2="31" />
          <line x1="30" y1="8" x2="30" y2="31" />
          <polygon points="11,12 29,12 29,18 11,24" fill={fill} />
          <rect x="9" y="29" width="22" height="3.5" fill={fill} />
        </>
      )}

      {/* TIML 8 PARABOLIC PATTERNS */}
      {id === 'tide-cone' && (
        <>
          <ellipse cx="20" cy="26" rx="12" ry="5" />
          <ellipse cx="20" cy="20" rx="8" ry="3.3" />
          <ellipse cx="20" cy="14" rx="4" ry="1.8" />
          <circle cx="20" cy="9.5" r="1.4" fill={stroke} stroke="none" />
        </>
      )}
      {id === 'ember-bloom' && (
        <>
          {[0, 72, 144, 216, 288].map((d) => {
            const a = (d * Math.PI) / 180;
            return <ellipse key={d} cx={20 + Math.cos(a) * 6} cy={20 + Math.sin(a) * 6} rx="3.2" ry="6" transform={`rotate(${d + 90} ${20 + Math.cos(a) * 6} ${20 + Math.sin(a) * 6})`} fill={fill} />;
          })}
        </>
      )}
      {id === 'spiral-galaxy' && (
        <>
          <path d="M20 20 C24 14, 30 16, 29 24" />
          <path d="M20 20 C16 26, 10 24, 11 16" />
          <path d="M20 20 C26 24, 24 30, 16 29" />
          <path d="M20 20 C14 16, 16 10, 24 11" />
          <circle cx="20" cy="20" r="2" fill={stroke} stroke="none" />
        </>
      )}
      {id === 'pulse-dome' && (
        <>
          <ellipse cx="20" cy="26" rx="12" ry="4.5" />
          <path d="M8 26 A12 13 0 0 1 32 26" fill={fill} />
        </>
      )}
      {id === 'helix-ring' && (
        <>
          <path d="M8 22 Q14 10 20 20 T32 18" />
          <path d="M8 18 Q14 30 20 20 T32 22" opacity="0.65" />
        </>
      )}
      {id === 'ripple-disc' && (
        <>
          <ellipse cx="20" cy="21" rx="12" ry="6.5" />
          <ellipse cx="20" cy="21" rx="7.5" ry="4" />
          <ellipse cx="20" cy="21" rx="3.2" ry="1.8" fill={stroke} />
        </>
      )}
      {id === 'cross-wave' && (
        <>
          <path d="M8 15 Q20 25 32 15" />
          <path d="M8 25 Q20 15 32 25" />
          <path d="M15 8 Q25 20 15 32" opacity="0.6" />
        </>
      )}
      {id === 'vortex-crown' && (
        <>
          <polygon points="9,25 12,13 17,20 20,10 23,20 28,13 31,25" fill={fill} />
          <ellipse cx="20" cy="26" rx="11" ry="3.5" />
        </>
      )}
    </svg>
  );
};
