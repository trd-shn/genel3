import React from 'react';
import { ArenaShapeId, MachineId } from '../types/studio';

export const MachineIcon: React.FC<{ id: MachineId; active?: boolean; className?: string }> = ({
  id,
  active,
  className = 'w-7 h-7',
}) => {
  const stroke = active ? '#fbbf24' : '#94a3b8';
  const accent = active ? '#fef08a' : '#cbd5e1';
  const dim = active ? 'rgba(245,158,11,0.22)' : 'rgba(148,163,184,0.14)';

  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Subtle outer containment ring */}
      <circle cx="18" cy="18" r="15.5" stroke={stroke} strokeOpacity="0.32" strokeWidth="1.4" />
      {id === 'hydraulic_press' && (
        <>
          <rect x="14.5" y="3" width="7" height="10" rx="1" fill={dim} stroke={stroke} strokeWidth="1.4" />
          <rect x="9" y="13" width="18" height="5.5" rx="1" fill={accent} />
          <rect x="8" y="25" width="20" height="4" rx="1" fill={dim} stroke={stroke} strokeWidth="1.4" />
          <circle cx="18" cy="22" r="2.2" fill="#f59e0b" />
        </>
      )}
      {id === 'gear_crusher' && (
        <>
          <circle cx="12.5" cy="18.5" r="5.5" fill={dim} stroke={accent} strokeWidth="2.2" strokeDasharray="3 2" />
          <circle cx="23.5" cy="18.5" r="5.5" fill={dim} stroke={accent} strokeWidth="2.2" strokeDasharray="3 2" />
          <circle cx="12.5" cy="18.5" r="1.6" fill={stroke} />
          <circle cx="23.5" cy="18.5" r="1.6" fill={stroke} />
          <circle cx="18" cy="11.5" r="2" fill="#f59e0b" />
        </>
      )}
      {id === 'v_twin' && (
        <>
          <line x1="18" y1="24" x2="11" y2="12" stroke={stroke} strokeWidth="2" />
          <line x1="18" y1="24" x2="25" y2="12" stroke={stroke} strokeWidth="2" />
          <rect x="7" y="8" width="7" height="4.5" rx="1" transform="rotate(-32 10.5 10.25)" fill={accent} />
          <rect x="22" y="8" width="7" height="4.5" rx="1" transform="rotate(32 25.5 10.25)" fill={accent} />
          <circle cx="18" cy="24" r="4" fill={dim} stroke={accent} strokeWidth="1.6" />
        </>
      )}
      {id === 'stamp_mill' && (
        <>
          <line x1="6" y1="8" x2="30" y2="8" stroke={stroke} strokeWidth="2" />
          <rect x="8.5" y="8" width="2" height="12" fill={stroke} />
          <rect x="17" y="8" width="2" height="7" fill={stroke} />
          <rect x="25.5" y="8" width="2" height="14" fill={stroke} />
          <rect x="6.5" y="19" width="6" height="4" rx="0.8" fill={accent} />
          <rect x="15" y="14" width="6" height="4" rx="0.8" fill={accent} />
          <rect x="23.5" y="21" width="6" height="4" rx="0.8" fill={accent} />
          <rect x="6.5" y="26.5" width="23" height="2.8" rx="0.8" fill={dim} stroke={stroke} strokeWidth="1.2" />
        </>
      )}
      {id === 'scissors' && (
        <>
          <line x1="7" y1="18" x2="29" y2="10" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="7" y1="18" x2="29" y2="26" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="10.5" cy="18" r="2.8" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.5" />
          <circle cx="22" cy="18" r="2.2" fill="#f59e0b" />
        </>
      )}
      {id === 'trip_hammer' && (
        <>
          <line x1="7" y1="22" x2="24" y2="13" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="21" y="9" width="7.5" height="6.5" rx="1" transform="rotate(-26 24.5 12.2)" fill={accent} />
          <rect x="20" y="24" width="10" height="4" rx="1" fill={dim} stroke={stroke} strokeWidth="1.3" />
          <circle cx="7.5" cy="22" r="2.5" fill={accent} />
        </>
      )}
      {id === 'metronome' && (
        <>
          <line x1="18" y1="29" x2="25" y2="9" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="20" y="13" width="6.5" height="5" rx="1" transform="rotate(20 23 15.5)" fill={accent} />
          <line x1="7" y1="11" x2="11" y2="23" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <line x1="29" y1="11" x2="25" y2="23" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <circle cx="18" cy="29" r="2.6" fill="#f59e0b" />
        </>
      )}
      {id === 'guillotine' && (
        <>
          <line x1="8" y1="6" x2="8" y2="29" stroke={stroke} strokeWidth="1.6" />
          <line x1="28" y1="6" x2="28" y2="29" stroke={stroke} strokeWidth="1.6" />
          <polygon points="9.5,11 26.5,15.5 26.5,20 9.5,15.5" fill={accent} />
          <polygon points="9.5,24 26.5,27.5 26.5,29.5 9.5,26" fill={dim} stroke={stroke} strokeWidth="1.1" />
        </>
      )}
      {id === 'c_press' && (
        <>
          <line x1="3" y1="18" x2="10" y2="18" stroke={stroke} strokeWidth="3" />
          <line x1="26" y1="18" x2="33" y2="18" stroke={stroke} strokeWidth="3" />
          <rect x="10" y="10" width="5" height="16" rx="1" fill={accent} />
          <rect x="21" y="10" width="5" height="16" rx="1" fill={accent} />
          <circle cx="18" cy="18" r="2.2" fill="#22d3ee" />
        </>
      )}
      {id === 'quad_smash' && (
        <>
          <rect x="7" y="9" width="8" height="3.2" rx="0.8" transform="rotate(-45 11 10.6)" fill={accent} />
          <rect x="21" y="9" width="8" height="3.2" rx="0.8" transform="rotate(45 25 10.6)" fill={accent} />
          <rect x="7" y="23.8" width="8" height="3.2" rx="0.8" transform="rotate(45 11 25.4)" fill={accent} />
          <rect x="21" y="23.8" width="8" height="3.2" rx="0.8" transform="rotate(-45 25 25.4)" fill={accent} />
          <circle cx="18" cy="18" r="2.4" fill="#22d3ee" />
        </>
      )}
      {id === 'pipe_fork' && (
        <>
          <rect x="5" y="15.5" width="13" height="5" rx="2.5" fill={accent} />
          <path d="M29 11H19M29 25H19M29 11V25" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="22.5" cy="18" r="2.2" fill="#22d3ee" />
        </>
      )}
      {id === 'revolver' && (
        <>
          {[0, 60, 120, 180, 240, 300].map((d) => {
            const a = (d * Math.PI) / 180;
            return <circle key={d} cx={18 + Math.cos(a) * 10} cy={18 + Math.sin(a) * 10} r="1.8" fill={stroke} />;
          })}
          <line x1="10" y1="18" x2="26" y2="18" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="18" cy="18" r="3" fill="#22d3ee" />
        </>
      )}
      {id === 'chevrons' && (
        <>
          <polyline points="9,10 16,18 9,26" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="27,10 20,18 27,26" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {id === 'the_hawk' && (
        <>
          <path d="M14 9 L9 19 L15 26" stroke={accent} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 9 L27 19 L21 26" stroke={accent} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="12" y1="9" x2="24" y2="9" stroke={stroke} strokeWidth="2.4" />
        </>
      )}
      {id === 'hook_crush' && (
        <>
          <path d="M7 13 Q13 10 13 18 Q13 26 19 23" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M17 13 Q23 10 23 18 Q23 26 29 23" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {id === 'corner_hooks' && (
        <>
          <path d="M9 9 L14 10 L15 14" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M27 9 L26 14 L22 15" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M27 27 L22 26 L21 22" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M9 27 L10 22 L14 21" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {id === 'big_press' && (
        <>
          <rect x="13" y="3" width="10" height="6" fill={stroke} />
          <rect x="6" y="9" width="24" height="13" rx="1.5" fill={accent} />
          <circle cx="15" cy="26" r="2" fill="#22d3ee" />
          <circle cx="21" cy="26" r="2" fill="#22d3ee" />
        </>
      )}
      {id === 'twin_sticks' && (
        <>
          <path d="M7 11 L10 14 L18 22 L21 25" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M29 11 L26 14 L18 22 L15 25" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {id === 'spinning_hooks' && (
        <>
          <path d="M18 18 L26 14 L29 20" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M18 18 L10 22 L7 16" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="18" cy="18" r="2.8" fill="#22d3ee" />
        </>
      )}
      {id === 'beat_hooks' && (
        <>
          <circle cx="11" cy="21" r="3.8" stroke={stroke} strokeWidth="1.8" strokeDasharray="2 1.5" />
          <circle cx="25" cy="21" r="3.8" stroke={stroke} strokeWidth="1.8" strokeDasharray="2 1.5" />
          <path d="M11 21 L14 12 L17.5 15" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M25 21 L22 12 L18.5 15" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {id === 'beat_arms' && (
        <>
          <path d="M7 13 V18 H16 V23" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M29 23 V18 H20 V13" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {id === 'wall_arms' && (
        <>
          <rect x="4" y="19.5" width="16" height="5.5" rx="1" fill={accent} />
          <rect x="16" y="11" width="16" height="5.5" rx="1" fill={stroke} />
          <rect x="28" y="18.5" width="3" height="7.5" fill={stroke} />
          <rect x="5" y="10" width="3" height="7.5" fill={stroke} />
        </>
      )}
    </svg>
  );
};

export const ArenaIcon: React.FC<{ id: ArenaShapeId; active?: boolean }> = ({ id, active }) => {
  const stroke = active ? '#22d3ee' : '#94a3b8';
  const fill = active ? 'rgba(6,182,212,0.16)' : 'rgba(148,163,184,0.08)';
  return (
    <svg viewBox="0 0 28 28" className="w-5 h-5" fill={fill} stroke={stroke} strokeWidth="2">
      {id === 'ring' && <circle cx="14" cy="14" r="10" />}
      {id === 'hexagon' && <polygon points="14,3 23.5,8.5 23.5,19.5 14,25 4.5,19.5 4.5,8.5" />}
      {id === 'octagon' && <polygon points="10,4 18,4 24,10 24,18 18,24 10,24 4,18 4,10" />}
      {id === 'square' && <rect x="5" y="5" width="18" height="18" rx="2.5" />}
      {id === 'diamond' && <polygon points="14,3 25,14 14,25 3,14" />}
      {id === 'triangle' && <polygon points="14,4 25,23 3,23" />}
      {id === 'shield' && <polygon points="14,3 23,7 23,15 19,21 14,25 9,21 5,15 5,7" />}
      {id === 'cross' && <polygon points="10,4 18,4 18,10 24,10 24,18 18,18 18,24 10,24 10,18 4,18 4,10 10,10" />}
      {id === 'star' && <polygon points="14,3 17,10 25,11 19,16 21,24 14,20 7,24 9,16 3,11 11,10" />}
      {id === 'heart' && <path d="M14 23 C6 17 4 12 6.5 8.5 C9 5.5 12.5 7 14 9.5 C15.5 7 19 5.5 21.5 8.5 C24 12 22 17 14 23 Z" />}
    </svg>
  );
};
