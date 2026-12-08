import React from 'react';
import type { ArenaShapeId, MachineId } from '../types/sim';
import { buildArenaGeometry } from '../engine/arenaShapes';

export const MachineBlueprintIcon: React.FC<{ id: MachineId; className?: string }> = ({
  id,
  className = 'w-8 h-8',
}) => {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="20" cy="20" r="17" strokeOpacity="0.24" strokeWidth="1.4" />
      {id === 'c-press' && (
        <>
          <path d="M16 11H11V29H16" strokeWidth="2.6" />
          <path d="M24 11H29V29H24" strokeWidth="2.6" />
          <line x1="4" y1="20" x2="11" y2="20" strokeOpacity="0.65" />
          <line x1="29" y1="20" x2="36" y2="20" strokeOpacity="0.65" />
          <circle cx="20" cy="20" r="2.2" fill="currentColor" stroke="none" className="text-amber-400" />
        </>
      )}
      {id === 'quad-smash' && (
        <>
          <line x1="12" y1="18" x2="18" y2="12" strokeWidth="2.6" />
          <line x1="22" y1="12" x2="28" y2="18" strokeWidth="2.6" />
          <line x1="28" y1="22" x2="22" y2="28" strokeWidth="2.6" />
          <line x1="18" y1="28" x2="12" y2="22" strokeWidth="2.6" />
          <line x1="8" y1="8" x2="15" y2="15" strokeOpacity="0.55" />
          <line x1="32" y1="8" x2="25" y2="15" strokeOpacity="0.55" />
          <line x1="32" y1="32" x2="25" y2="25" strokeOpacity="0.55" />
          <line x1="8" y1="32" x2="15" y2="25" strokeOpacity="0.55" />
        </>
      )}
      {id === 'pipe-and-fork' && (
        <>
          <path d="M12 19V30H28V19" strokeWidth="2.6" />
          <rect x="17" y="7" width="6" height="16" rx="1.5" fill="currentColor" fillOpacity="0.25" />
          <circle cx="20" cy="26.5" r="2" fill="currentColor" stroke="none" className="text-amber-400" />
        </>
      )}
      {id === 'revolver' && (
        <>
          <circle cx="20" cy="20" r="3" fill="currentColor" />
          {[0, 1, 2, 3, 4].map((i) => {
            const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
            return <line key={i} x1="20" y1="20" x2={20 + Math.cos(a) * 12} y2={20 + Math.sin(a) * 12} strokeOpacity="0.5" strokeWidth="1.6" />;
          })}
          <path d="M20 20L30 13L33 17" strokeWidth="2.7" className="text-amber-400" />
        </>
      )}
      {id === 'chevrons' && (
        <>
          <path d="M9 11L18 20L9 29" strokeWidth="2.6" />
          <path d="M31 11L22 20L31 29" strokeWidth="2.6" />
        </>
      )}
      {id === 'the-hawk' && (
        <>
          <path d="M13 11L10 25L18 28" strokeWidth="2.5" />
          <path d="M27 11L30 25L22 28" strokeWidth="2.5" />
          <circle cx="13" cy="11" r="1.8" fill="currentColor" />
          <circle cx="27" cy="11" r="1.8" fill="currentColor" />
          <circle cx="10" cy="25" r="1.6" fill="currentColor" className="text-amber-400" />
          <circle cx="30" cy="25" r="1.6" fill="currentColor" className="text-amber-400" />
        </>
      )}
      {id === 'hook-crush' && (
        <>
          <path d="M20 20C20 12 31 12 31 20" strokeWidth="2.4" />
          <path d="M20 20C20 28 9 28 9 20" strokeWidth="2.4" />
          <path d="M20 20C28 20 28 31 20 31" strokeWidth="2.4" className="text-amber-400" />
          <path d="M20 20C12 20 12 9 20 9" strokeWidth="2.4" className="text-amber-400" />
          <circle cx="20" cy="20" r="2.2" fill="currentColor" />
        </>
      )}
      {id === 'corner-hooks' && (
        <>
          <path d="M11 11A7 7 0 0 1 19 19" strokeWidth="2.2" />
          <path d="M29 11A7 7 0 0 0 21 19" strokeWidth="2.2" />
          <path d="M11 29A7 7 0 0 0 19 21" strokeWidth="2.2" />
          <path d="M29 29A7 7 0 0 1 21 21" strokeWidth="2.2" />
          <circle cx="11" cy="11" r="1.8" fill="currentColor" className="text-amber-400" />
          <circle cx="29" cy="11" r="1.8" fill="currentColor" className="text-amber-400" />
          <circle cx="11" cy="29" r="1.8" fill="currentColor" className="text-amber-400" />
          <circle cx="29" cy="29" r="1.8" fill="currentColor" className="text-amber-400" />
        </>
      )}
      {id === 'big-press' && (
        <>
          <rect x="9" y="14" width="22" height="10" rx="2" fill="currentColor" fillOpacity="0.28" strokeWidth="2.4" />
          <line x1="15" y1="5" x2="15" y2="14" strokeWidth="2.4" />
          <line x1="25" y1="5" x2="25" y2="14" strokeWidth="2.4" />
          <line x1="10" y1="32" x2="30" y2="32" strokeWidth="2.6" className="text-amber-400" />
          <circle cx="20" cy="28" r="2.2" fill="currentColor" stroke="none" className="text-amber-400" />
        </>
      )}
      {id === 'twin-sticks' && (
        <>
          <line x1="20" y1="20" x2="12" y2="11" strokeWidth="2.3" />
          <path d="M9 14C9 9 15 8 17 11" strokeWidth="2.3" />
          <line x1="20" y1="20" x2="28" y2="11" strokeWidth="2.3" className="text-amber-400" />
          <path d="M31 14C31 9 25 8 23 11" strokeWidth="2.3" className="text-amber-400" />
          <circle cx="20" cy="20" r="2.6" fill="currentColor" />
        </>
      )}
      {id === 'spinning-hooks' && (
        <>
          <path d="M20 20A7.5 7.5 0 0 1 34 20" strokeWidth="2.6" />
          <path d="M20 20A7.5 7.5 0 0 0 34 20" strokeWidth="2.6" className="text-amber-400" />
          <circle cx="20" cy="20" r="3.4" fill="currentColor" fillOpacity="0.3" strokeWidth="2" />
        </>
      )}
      {id === 'beat-hooks' && (
        <>
          <circle cx="20" cy="10" r="2.6" fill="currentColor" />
          <circle cx="20" cy="30" r="2.6" fill="currentColor" />
          <path d="M11 19C15 13 25 13 29 19" strokeWidth="2.5" />
          <path d="M11 21C15 27 25 27 29 21" strokeWidth="2.5" className="text-amber-400" />
        </>
      )}
      {id === 'beat-arms' && (
        <>
          <path d="M20 20L12 10H18" strokeWidth="2.6" />
          <path d="M20 20L28 10H22" strokeWidth="2.6" className="text-amber-400" />
          <circle cx="20" cy="20" r="2.8" fill="currentColor" />
        </>
      )}
      {id === 'wall-arms' && (
        <>
          <path d="M6 20L14 14L17 17" strokeWidth="2.2" />
          <path d="M6 20L14 26L17 23" strokeWidth="2.2" />
          <path d="M34 20L26 14L23 17" strokeWidth="2.2" className="text-amber-400" />
          <path d="M34 20L26 26L23 23" strokeWidth="2.2" className="text-amber-400" />
          <circle cx="6" cy="20" r="2.2" fill="currentColor" />
          <circle cx="34" cy="20" r="2.2" fill="currentColor" />
        </>
      )}
      {id === 'sw-press' && (
        <>
          <rect x="10" y="12" width="20" height="9" rx="2" fill="currentColor" fillOpacity="0.25" />
          <line x1="15" y1="5" x2="15" y2="12" strokeWidth="2.4" />
          <line x1="25" y1="5" x2="25" y2="12" strokeWidth="2.4" />
          <line x1="9" y1="31" x2="31" y2="31" strokeWidth="2.6" className="text-amber-400" />
        </>
      )}
      {id === 'sw-gear-crusher' && (
        <>
          <circle cx="14" cy="20" r="6.5" strokeWidth="2.4" />
          <circle cx="26" cy="20" r="6.5" strokeWidth="2.4" className="text-amber-400" />
          {[0, 1, 2, 3].map((i) => (
            <line key={i} x1={14 + Math.cos(i * Math.PI / 2) * 6.5} y1={20 + Math.sin(i * Math.PI / 2) * 6.5} x2={14 + Math.cos(i * Math.PI / 2) * 9} y2={20 + Math.sin(i * Math.PI / 2) * 9} strokeWidth="1.8" />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <line key={'r' + i} x1={26 + Math.cos(i * Math.PI / 2 + 0.4) * 6.5} y1={20 + Math.sin(i * Math.PI / 2 + 0.4) * 6.5} x2={26 + Math.cos(i * Math.PI / 2 + 0.4) * 9} y2={20 + Math.sin(i * Math.PI / 2 + 0.4) * 9} strokeWidth="1.8" className="text-amber-400" />
          ))}
        </>
      )}
      {id === 'sw-vtwin' && (
        <>
          <path d="M9 8L17 26" strokeWidth="2.6" />
          <path d="M31 8L23 26" strokeWidth="2.6" className="text-amber-400" />
          <line x1="11" y1="30" x2="29" y2="30" strokeWidth="2.6" />
          <circle cx="20" cy="26" r="2" fill="currentColor" />
        </>
      )}
      {id === 'sw-stamp-mill' && (
        <>
          <line x1="20" y1="6" x2="20" y2="14" strokeWidth="2.4" />
          <rect x="11" y="14" width="18" height="10" rx="2" fill="currentColor" fillOpacity="0.25" />
          <line x1="8" y1="29" x2="32" y2="29" strokeWidth="2.6" className="text-amber-400" />
        </>
      )}
      {id === 'sw-scissors' && (
        <>
          <line x1="20" y1="9" x2="12" y2="31" strokeWidth="2.6" />
          <line x1="20" y1="9" x2="28" y2="31" strokeWidth="2.6" className="text-amber-400" />
          <circle cx="20" cy="9" r="2.2" fill="currentColor" />
          <circle cx="14" cy="12" r="2.4" strokeWidth="1.6" />
          <circle cx="26" cy="12" r="2.4" strokeWidth="1.6" />
        </>
      )}
      {id === 'sw-trip-hammer' && (
        <>
          <line x1="20" y1="6" x2="20" y2="10" strokeWidth="2.4" />
          <line x1="20" y1="10" x2="13" y2="26" strokeWidth="2.4" />
          <rect x="8" y="24" width="10" height="7" rx="1.5" fill="currentColor" className="text-amber-400" />
          <line x1="10" y1="33" x2="30" y2="33" strokeWidth="2.2" />
        </>
      )}
      {id === 'swing-crush' && (
        <>
          <line x1="20" y1="4" x2="20" y2="14" strokeWidth="1.8" strokeDasharray="2 2" />
          <line x1="20" y1="14" x2="13" y2="25" strokeWidth="2.2" />
          <circle cx="12" cy="28" r="5" fill="currentColor" className="text-amber-400" />
          <line x1="6" y1="33" x2="34" y2="33" strokeWidth="2.2" />
        </>
      )}
      {id === 'sw-metronome' && (
        <>
          <path d="M20 33L14 10H26Z" strokeWidth="2.4" fill="currentColor" fillOpacity="0.12" />
          <line x1="20" y1="33" x2="20" y2="28" strokeWidth="2.4" className="text-amber-400" />
          <circle cx="17" cy="18" r="2.6" fill="currentColor" />
          <circle cx="20" cy="33" r="1.8" fill="currentColor" />
        </>
      )}
      {id === 'sw-guillotine' && (
        <>
          <line x1="8" y1="6" x2="8" y2="30" strokeWidth="2.2" />
          <line x1="32" y1="6" x2="32" y2="30" strokeWidth="2.2" />
          <line x1="6" y1="6" x2="34" y2="6" strokeWidth="2.6" />
          <path d="M13 12H27L24 22H16Z" fill="currentColor" className="text-amber-400" />
          <rect x="12" y="27" width="16" height="5" rx="1" strokeWidth="2" />
        </>
      )}
    </svg>
  );
};

const arenaPathCache = new Map<ArenaShapeId, string>();

function getArenaSvgPath(id: ArenaShapeId): string {
  const hit = arenaPathCache.get(id);
  if (hit) return hit;
  const g = buildArenaGeometry(id, 1);
  const scale = 12 / (g.boundingRadius || 235);
  const step = Math.max(1, Math.floor(g.vertices.length / 40));
  const parts: string[] = [];
  for (let i = 0; i < g.vertices.length; i += step) {
    const v = g.vertices[i];
    parts.push(`${i === 0 ? 'M' : 'L'}${(16 + v.x * scale).toFixed(1)} ${(16 + v.y * scale).toFixed(1)}`);
  }
  parts.push('Z');
  const d = parts.join(' ');
  arenaPathCache.set(id, d);
  return d;
}

export const ArenaShapeIcon: React.FC<{ id: ArenaShapeId; className?: string }> = ({
  id,
  className = 'w-5 h-5',
}) => {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth="2.1">
      <path d={getArenaSvgPath(id)} fill="currentColor" fillOpacity="0.1" />
    </svg>
  );
};
