import {
  ArcBodyVisual,
  CapsuleSegment,
  EjectionVent,
  GearVisual,
  GuideRailVisual,
  HoseVisual,
  PistonVisual,
  PivotCapVisual,
  PolygonPlateVisual,
  SplitworksMachineId,
  Vec2,
} from './types';

export interface SwRawSeg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  bodyId: string;
  isMoving: boolean;
  zone?: CapsuleSegment['zone'];
}

export interface SwRawPose {
  segments: SwRawSeg[];
  plates: PolygonPlateVisual[];
  arcs: ArcBodyVisual[];
  pistons: PistonVisual[];
  gears: GearVisual[];
  hoses: HoseVisual[];
  rails: GuideRailVisual[];
  pivots: PivotCapVisual[];
  vents: EjectionVent[];
  solidArea: number;
  slamTriggers: { key: number; x: number; y: number; intensity: number }[];
  cyclePeak: number;
}

function easeInQuart(t: number): number {
  return t * t * t * t;
}
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function hydraulicStroke(u: number, strikeEnd = 0.27, holdEnd = 0.39, returnEnd = 0.88): number {
  const t = ((u % 1) + 1) % 1;
  if (t < strikeEnd) return easeInQuart(t / strikeEnd);
  if (t < holdEnd) return 1.0;
  if (t < returnEnd) return 1.0 - easeInOutCubic((t - holdEnd) / (returnEnd - holdEnd));
  return 0.0;
}

function beamPoly(ax: number, ay: number, bx: number, by: number, halfW: number): Vec2[] {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * halfW;
  const ny = (dx / len) * halfW;
  return [
    { x: ax + nx, y: ay + ny },
    { x: bx + nx, y: by + ny },
    { x: bx - nx, y: by - ny },
    { x: ax - nx, y: ay - ny },
  ];
}

function addArcSegs(
  out: SwRawSeg[],
  cx: number,
  cy: number,
  radius: number,
  startA: number,
  endA: number,
  segR: number,
  bodyId: string,
  steps = 10,
  isMoving = true
) {
  let px = cx + Math.cos(startA) * radius;
  let py = cy + Math.sin(startA) * radius;
  for (let i = 1; i <= steps; i++) {
    const a = startA + ((endA - startA) * i) / steps;
    const nx = cx + Math.cos(a) * radius;
    const ny = cy + Math.sin(a) * radius;
    out.push({ ax: px, ay: py, bx: nx, by: ny, radius: segR, bodyId, isMoving });
    px = nx;
    py = ny;
  }
}

export function evaluateSplitworksPose(
  id: SplitworksMachineId,
  phase: number,
  R: number,
  includeVisuals: boolean
): SwRawPose {
  const segments: SwRawSeg[] = [];
  const plates: PolygonPlateVisual[] = [];
  const arcs: ArcBodyVisual[] = [];
  const pistons: PistonVisual[] = [];
  const gears: GearVisual[] = [];
  const hoses: HoseVisual[] = [];
  const rails: GuideRailVisual[] = [];
  const pivots: PivotCapVisual[] = [];
  const vents: EjectionVent[] = [];
  const slamTriggers: { key: number; x: number; y: number; intensity: number }[] = [];
  let solidArea = R * R * 0.22;
  let cyclePeak = 0;

  switch (id) {
    // =========================================================================
    // 1. HYDRAULIC PRESS (Opposed dual-platen vertical press!)
    // =========================================================================
    case 'sw-hydraulic-press': {
      const u = phase * 0.52;
      const stroke = hydraulicStroke(u, 0.25, 0.37, 0.87);
      cyclePeak = stroke;
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.24 && frac <= 0.29) {
        slamTriggers.push({ key: Math.floor(u), x: 0, y: R * 0.08, intensity: 1.0 });
      }

      const halfW = R * 0.62;
      const headH = R * 0.2;
      const segR = R * 0.048;
      const centerY = R * 0.08;
      const gap = R * 0.56 * (1 - stroke) + 1.5;

      const topFaceY = centerY - gap;
      const botFaceY = centerY + gap;

      // Upper platen
      segments.push(
        { ax: -halfW + segR, ay: topFaceY - segR, bx: halfW - segR, by: topFaceY - segR, radius: segR, bodyId: 'sw_hp_top', isMoving: true },
        { ax: -halfW + segR, ay: topFaceY - headH + segR, bx: halfW - segR, by: topFaceY - headH + segR, radius: segR, bodyId: 'sw_hp_top', isMoving: true },
        { ax: -halfW + segR, ay: topFaceY - headH + segR, bx: -halfW + segR, by: topFaceY - segR, radius: segR, bodyId: 'sw_hp_top', isMoving: true },
        { ax: halfW - segR, ay: topFaceY - headH + segR, bx: halfW - segR, by: topFaceY - segR, radius: segR, bodyId: 'sw_hp_top', isMoving: true }
      );
      // Lower counter-platen
      segments.push(
        { ax: -halfW + segR, ay: botFaceY + segR, bx: halfW - segR, by: botFaceY + segR, radius: segR, bodyId: 'sw_hp_bot', isMoving: true },
        { ax: -halfW + segR, ay: botFaceY + headH - segR, bx: halfW - segR, by: botFaceY + headH - segR, radius: segR, bodyId: 'sw_hp_bot', isMoving: true },
        { ax: -halfW + segR, ay: botFaceY + segR, bx: -halfW + segR, by: botFaceY + headH - segR, radius: segR, bodyId: 'sw_hp_bot', isMoving: true },
        { ax: halfW - segR, ay: botFaceY + segR, bx: halfW - segR, by: botFaceY + headH - segR, radius: segR, bodyId: 'sw_hp_bot', isMoving: true }
      );

      vents.push(
        { x: -R * 0.72, y: centerY - R * 0.14, dirX: -0.65, dirY: -0.76, spread: 0.6 },
        { x: R * 0.72, y: centerY - R * 0.14, dirX: 0.65, dirY: -0.76, spread: 0.6 },
        { x: -R * 0.72, y: centerY + R * 0.14, dirX: -0.65, dirY: 0.76, spread: 0.6 },
        { x: R * 0.72, y: centerY + R * 0.14, dirX: 0.65, dirY: 0.76, spread: 0.6 }
      );
      solidArea = R * R * 0.28;

      if (includeVisuals) {
        rails.push(
          { x1: -halfW * 0.78, y1: -R * 1.4, x2: -halfW * 0.78, y2: R * 1.4, width: 9 },
          { x1: halfW * 0.78, y1: -R * 1.4, x2: halfW * 0.78, y2: R * 1.4, width: 9 }
        );
        pistons.push(
          { baseX: 0, baseY: -R * 1.54, headX: 0, headY: topFaceY - headH + 5, barrelRadius: R * 0.18, rodRadius: R * 0.085, barrelLength: R * 0.56, ribs: 4, hasFlange: true },
          { baseX: 0, baseY: R * 1.54, headX: 0, headY: botFaceY + headH - 5, barrelRadius: R * 0.18, rodRadius: R * 0.085, barrelLength: R * 0.56, ribs: 4, hasFlange: true }
        );
        hoses.push(
          { x1: -R * 0.18, y1: -R * 1.38, x2: -R * 0.74, y2: -R * 0.92, sag: 30, width: 6, layer: 'back' },
          { x1: R * 0.18, y1: -R * 1.38, x2: R * 0.74, y2: -R * 0.92, sag: 30, width: 6, layer: 'back' },
          { x1: -R * 0.18, y1: R * 1.38, x2: -R * 0.74, y2: R * 0.92, sag: 22, width: 6, layer: 'back' },
          { x1: R * 0.18, y1: R * 1.38, x2: R * 0.74, y2: R * 0.92, sag: 22, width: 6, layer: 'back' }
        );

        plates.push(
          {
            bodyId: 'sw_hp_top',
            points: [
              { x: -halfW + 8, y: topFaceY - headH },
              { x: halfW - 8, y: topFaceY - headH },
              { x: halfW, y: topFaceY - 6 },
              { x: halfW - 5, y: topFaceY },
              { x: -halfW + 5, y: topFaceY },
              { x: -halfW, y: topFaceY - 6 },
            ],
            strikerEdgeIndices: [3],
            hazardEdgeIndices: [0],
            bolts: [
              { x: -halfW * 0.72, y: topFaceY - headH * 0.5 },
              { x: -halfW * 0.25, y: topFaceY - headH * 0.5 },
              { x: halfW * 0.25, y: topFaceY - headH * 0.5 },
              { x: halfW * 0.72, y: topFaceY - headH * 0.5 },
            ],
            label: '800T UPPER',
            tint: 'primary',
          },
          {
            bodyId: 'sw_hp_bot',
            points: [
              { x: -halfW + 5, y: botFaceY },
              { x: halfW - 5, y: botFaceY },
              { x: halfW, y: botFaceY + 6 },
              { x: halfW - 8, y: botFaceY + headH },
              { x: -halfW + 8, y: botFaceY + headH },
              { x: -halfW, y: botFaceY + 6 },
            ],
            strikerEdgeIndices: [0],
            hazardEdgeIndices: [3],
            bolts: [
              { x: -halfW * 0.72, y: botFaceY + headH * 0.5 },
              { x: -halfW * 0.25, y: botFaceY + headH * 0.5 },
              { x: halfW * 0.25, y: botFaceY + headH * 0.5 },
              { x: halfW * 0.72, y: botFaceY + headH * 0.5 },
            ],
            label: '800T LOWER',
            tint: 'secondary',
          }
        );
      }
      break;
    }

    // =========================================================================
    // 2. GEAR CRUSHER (Twin counter-rotating intermeshing heavy rock crusher gears!)
    // =========================================================================
    case 'sw-gear-crusher': {
      const teeth = 6;
      const cxOff = R * 0.38;
      const hubR = R * 0.24;
      // Wide-gullet heavy quarry crusher gears that deeply cross center nip & sweep outer stator bars!
      const toothTip = R * 0.59;
      const toothR = R * 0.056;
      const angL = phase * 1.95;
      const angR = -phase * 1.95 + Math.PI / teeth;

      addArcSegs(segments, -cxOff, 0, hubR * 0.72, 0, Math.PI * 2, hubR * 0.28, 'sw_gc_l', 10, true);
      addArcSegs(segments, cxOff, 0, hubR * 0.72, 0, Math.PI * 2, hubR * 0.28, 'sw_gc_r', 10, true);

      for (let i = 0; i < teeth; i++) {
        const aL = angL + (i / teeth) * Math.PI * 2;
        segments.push({
          ax: -cxOff + Math.cos(aL) * (hubR * 0.6),
          ay: Math.sin(aL) * (hubR * 0.6),
          bx: -cxOff + Math.cos(aL) * toothTip,
          by: Math.sin(aL) * toothTip,
          radius: toothR,
          bodyId: 'sw_gc_l',
          isMoving: true,
        });
        const aR = angR + (i / teeth) * Math.PI * 2;
        segments.push({
          ax: cxOff + Math.cos(aR) * (hubR * 0.6),
          ay: Math.sin(aR) * (hubR * 0.6),
          bx: cxOff + Math.cos(aR) * toothTip,
          by: Math.sin(aR) * toothTip,
          radius: toothR,
          bodyId: 'sw_gc_r',
          isMoving: true,
        });
      }

      // Stationary central breaker bar & side breaker ribs meshing inside the gear sweep
      segments.push(
        { ax: -R * 0.94, ay: -R * 0.14, bx: -R * 0.72, by: -R * 0.04, radius: R * 0.034, bodyId: 'sw_gc_anvil_l', isMoving: false },
        { ax: R * 0.94, ay: -R * 0.14, bx: R * 0.72, by: -R * 0.04, radius: R * 0.034, bodyId: 'sw_gc_anvil_r', isMoving: false },
        { ax: 0, ay: -R * 0.18, bx: 0, by: R * 0.18, radius: R * 0.042, bodyId: 'sw_gc_center', isMoving: false }
      );

      const toothStep = (Math.PI * 2) / teeth;
      const rel = ((angL % toothStep) + toothStep) % toothStep;
      if (rel < 0.09) {
        slamTriggers.push({ key: Math.floor(angL / toothStep), x: 0, y: 0, intensity: 0.62 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(angL * teeth * 0.5)), 4);

      // Copies fountain out underneath and spray back up into the top hopper!
      vents.push(
        { x: 0, y: -R * 0.68, dirX: 0, dirY: 1, spread: 1.0, speedBoost: 0.9 },
        { x: -R * 0.36, y: -R * 0.64, dirX: 0.35, dirY: 0.93, spread: 0.6 },
        { x: R * 0.36, y: -R * 0.64, dirX: -0.35, dirY: 0.93, spread: 0.6 },
        { x: 0, y: R * 0.66, dirX: 0, dirY: -1, spread: 0.9 }
      );
      solidArea = R * R * 0.34;

      if (includeVisuals) {
        // Horizontal heavy cast-iron gearbox crossbeam + side/center breaker anvils behind rollers
        plates.push(
          {
            bodyId: 'sw_gc_frame',
            points: beamPoly(-R * 1.12, 0, R * 1.12, 0, R * 0.12),
            bolts: [{ x: -R * 0.94, y: 0 }, { x: R * 0.94, y: 0 }],
            tint: 'dark',
            layer: 'back',
          },
          { bodyId: 'sw_gc_anvil_l', points: beamPoly(-R * 0.94, -R * 0.14, -R * 0.72, -R * 0.04, R * 0.036), strikerEdgeIndices: [0, 2], tint: 'chrome', layer: 'back' },
          { bodyId: 'sw_gc_anvil_r', points: beamPoly(R * 0.94, -R * 0.14, R * 0.72, -R * 0.04, R * 0.036), strikerEdgeIndices: [0, 2], tint: 'chrome', layer: 'back' },
          { bodyId: 'sw_gc_center', points: beamPoly(0, -R * 0.18, 0, R * 0.18, R * 0.044), strikerEdgeIndices: [0, 2], tint: 'dark', layer: 'back' }
        );
        gears.push(
          { x: -cxOff, y: 0, radius: toothTip + toothR * 0.65, teeth: teeth, angle: angL - Math.PI / (teeth * 2), tone: 'steel', spokes: 5, layer: 'front' },
          { x: cxOff, y: 0, radius: toothTip + toothR * 0.65, teeth: teeth, angle: angR - Math.PI / (teeth * 2), tone: 'bronze', spokes: 5, layer: 'front' }
        );
        pivots.push(
          { x: -cxOff, y: 0, radius: R * 0.13, angle: angL, bolts: 6, ledColor: '#f59e0b', style: 'hub' },
          { x: cxOff, y: 0, radius: R * 0.13, angle: angR, bolts: 6, ledColor: '#22c55e', style: 'hub' }
        );
        hoses.push(
          { x1: -R * 1.1, y1: -R * 0.1, x2: -R * 0.72, y2: -R * 0.85, sag: 24, width: 5.5, layer: 'back' },
          { x1: R * 1.1, y1: -R * 0.1, x2: R * 0.72, y2: -R * 0.85, sag: 24, width: 5.5, layer: 'back' }
        );
      }
      break;
    }

    // =========================================================================
    // 3. V-TWIN ENGINE (True crankshaft + 2 connecting rods + 45° V cylinders!)
    // =========================================================================
    case 'sw-v-twin': {
      const uBase = phase * 0.72;
      const crankAngle = uBase * Math.PI * 2;
      const crankCX = 0;
      const crankCY = R * 0.36;
      const crankR = R * 0.28;
      const pinX = crankCX + Math.cos(crankAngle) * crankR;
      const pinY = crankCY + Math.sin(crankAngle) * crankR;

      const bankAngles = [-Math.PI * 0.5 - 0.54, -Math.PI * 0.5 + 0.54]; // Classic 62° V-Twin snapping power-stroke!
      const cylHalfW = R * 0.38;
      const rodLen = R * 0.6;
      const wallR = R * 0.05;

      bankAngles.forEach((ba, idx) => {
        const dx = Math.cos(ba);
        const dy = Math.sin(ba);
        const tx = -dy;
        const ty = dx;

        // Crisp alternating hydraulic-cam power stroke hammering both V cylinder heads!
        const uCyl = uBase + idx * 0.5;
        const normStroke = hydraulicStroke(uCyl, 0.25, 0.38, 0.84);
        const minDist = R * 0.32;
        const maxDist = crankR + rodLen;
        const pDist = minDist + (maxDist - minDist) * normStroke;

        const headX = crankCX + dx * (maxDist + wallR * 0.1);
        const headY = crankCY + dy * (maxDist + wallR * 0.1);
        const pistX = crankCX + dx * pDist;
        const pistY = crankCY + dy * pDist;

        cyclePeak = Math.max(cyclePeak, normStroke);
        const fCyl = ((uCyl % 1) + 1) % 1;
        if (fCyl >= 0.24 && fCyl <= 0.29) {
          slamTriggers.push({ key: Math.floor(uCyl) * 2 + idx, x: headX, y: headY, intensity: 0.9 });
        }

        // Open-port cylinder head anvil (leaves wide side intake ports so balls rush right onto piston crowns!)
        segments.push({
          ax: headX - tx * cylHalfW,
          ay: headY - ty * cylHalfW,
          bx: headX + tx * cylHalfW,
          by: headY + ty * cylHalfW,
          radius: wallR * 1.15,
          bodyId: `sw_vt_head_${idx}`,
          isMoving: false,
        });

        // Wide moving forged piston crown with shallow C-scoop rims so caught balls can't slip sideways!
        const pw = cylHalfW + R * 0.04;
        const pistThick = R * 0.095;
        const lipH = R * 0.14 * (1 - normStroke * 0.85);
        segments.push(
          {
            ax: pistX - dx * pistThick * 0.4 - tx * pw,
            ay: pistY - dy * pistThick * 0.4 - ty * pw,
            bx: pistX - dx * pistThick * 0.4 + tx * pw,
            by: pistY - dy * pistThick * 0.4 + ty * pw,
            radius: pistThick * 0.52,
            bodyId: `sw_vt_pist_${idx}`,
            isMoving: true,
          },
          {
            ax: pistX - tx * pw,
            ay: pistY - ty * pw,
            bx: pistX - tx * pw + dx * lipH,
            by: pistY - ty * pw + dy * lipH,
            radius: R * 0.03,
            bodyId: `sw_vt_pist_${idx}`,
            isMoving: true,
          },
          {
            ax: pistX + tx * pw,
            ay: pistY + ty * pw,
            bx: pistX + tx * pw + dx * lipH,
            by: pistY + ty * pw + dy * lipH,
            radius: R * 0.03,
            bodyId: `sw_vt_pist_${idx}`,
            isMoving: true,
          }
        );

        // Connecting rod segment sweeping lower crankcase against bottom wall!
        segments.push({
          ax: pinX,
          ay: pinY,
          bx: pistX - dx * pistThick,
          by: pistY - dy * pistThick,
          radius: R * 0.032,
          bodyId: `sw_vt_rod_${idx}`,
          isMoving: true,
        });

        if (includeVisuals) {
          const cStart = R * 0.32;
          // Guide sleeve fins rendered cleanly in background behind open intake ports
          rails.push(
            { x1: crankCX + dx * cStart - tx * cylHalfW, y1: crankCY + dy * cStart - ty * cylHalfW, x2: headX - tx * cylHalfW, y2: headY - ty * cylHalfW, width: 7 },
            { x1: crankCX + dx * cStart + tx * cylHalfW, y1: crankCY + dy * cStart + ty * cylHalfW, x2: headX + tx * cylHalfW, y2: headY + ty * cylHalfW, width: 7 }
          );
          plates.push(
            {
              bodyId: `sw_vt_rod_${idx}`,
              points: beamPoly(pinX, pinY, pistX - dx * pistThick * 0.7, pistY - dy * pistThick * 0.7, R * 0.036),
              tint: 'chrome',
              layer: 'back',
            },
            {
              bodyId: `sw_vt_head_${idx}`,
              points: beamPoly(headX - tx * (cylHalfW + 10), headY - ty * (cylHalfW + 10), headX + tx * (cylHalfW + 10), headY + ty * (cylHalfW + 10), wallR * 1.35),
              strikerEdgeIndices: [2],
              hazardEdgeIndices: [0],
              bolts: [
                { x: headX - tx * cylHalfW * 0.75, y: headY - ty * cylHalfW * 0.75 },
                { x: headX + tx * cylHalfW * 0.75, y: headY + ty * cylHalfW * 0.75 },
              ],
              tint: 'secondary',
            }
          );
          // Forged aluminum/steel piston head with compression rings
          const pBackX = pistX - dx * (pistThick * 1.7);
          const pBackY = pistY - dy * (pistThick * 1.7);
          plates.push({
            bodyId: `sw_vt_pist_${idx}`,
            points: [
              { x: pistX - tx * pw, y: pistY - ty * pw },
              { x: pistX + tx * pw, y: pistY + ty * pw },
              { x: pBackX + tx * pw, y: pBackY + ty * pw },
              { x: pBackX - tx * pw, y: pBackY - ty * pw },
            ],
            strikerEdgeIndices: [0],
            bolts: [{ x: (pistX + pBackX) * 0.5, y: (pistY + pBackY) * 0.5 }],
            tint: idx === 0 ? 'primary' : 'chrome',
          });
          pivots.push({ x: (pistX + pBackX) * 0.5, y: (pistY + pBackY) * 0.5, radius: R * 0.04, angle: crankAngle, style: 'pin' });
        }
      });

      vents.push(
        { x: 0, y: -R * 0.2, dirX: 0, dirY: -1, spread: 0.9 },
        { x: -R * 0.58, y: R * 0.25, dirX: 0.6, dirY: -0.8, spread: 0.65 },
        { x: R * 0.58, y: R * 0.25, dirX: -0.6, dirY: -0.8, spread: 0.65 },
        { x: 0, y: R * 0.14, dirX: 0, dirY: -1, spread: 1.2 }
      );
      solidArea = R * R * 0.28;

      if (includeVisuals) {
        gears.push(
          { x: crankCX, y: crankCY, radius: crankR * 1.32, teeth: 20, angle: crankAngle, tone: 'bronze', spokes: 5, layer: 'back' }
        );
        plates.push({
          bodyId: 'sw_vt_web',
          points: beamPoly(crankCX - Math.cos(crankAngle) * crankR * 0.45, crankCY - Math.sin(crankAngle) * crankR * 0.45, pinX, pinY, R * 0.068),
          tint: 'dark',
          layer: 'front',
        });
        pivots.push(
          { x: crankCX, y: crankCY, radius: R * 0.095, angle: crankAngle, bolts: 6, ledColor: cyclePeak > 0.5 ? '#ef4444' : '#22c55e', style: 'hub' },
          { x: pinX, y: pinY, radius: R * 0.058, angle: -crankAngle, style: 'pin' }
        );
      }
      break;
    }

    // =========================================================================
    // 4. STAMP MILL (3-head heavy sequential cam-driven ore crusher!)
    // =========================================================================
    case 'sw-stamp-mill': {
      const anvilY = R * 0.72;
      const anvilThick = R * 0.08;
      const headW = R * 0.23;
      const headH = R * 0.28;
      const segR = R * 0.04;
      const cols = [-R * 0.52, 0, R * 0.52];

      // Continuous heavy cast-iron bottom mortar anvil
      segments.push({
        ax: -R * 0.8,
        ay: anvilY + anvilThick * 0.5,
        bx: R * 0.8,
        by: anvilY + anvilThick * 0.5,
        radius: anvilThick * 0.5,
        bodyId: 'sw_sm_anvil',
        isMoving: false,
      });

      if (includeVisuals) {
        // Horizontal overhead camshaft
        rails.push({ x1: -R * 1.15, y1: -R * 0.78, x2: R * 1.15, y2: -R * 0.78, width: 12 });
        plates.push({
          bodyId: 'sw_sm_anvil',
          points: [
            { x: -R * 0.82, y: anvilY },
            { x: R * 0.82, y: anvilY },
            { x: R * 0.78, y: anvilY + anvilThick * 1.6 },
            { x: -R * 0.78, y: anvilY + anvilThick * 1.6 },
          ],
          strikerEdgeIndices: [0],
          bolts: [-0.62, -0.2, 0.2, 0.62].map((f) => ({ x: R * f, y: anvilY + anvilThick * 0.75 })),
          tint: 'dark',
          layer: 'back',
        });
      }

      cols.forEach((cx, i) => {
        const u = phase * 0.62 + i / 3;
        const stroke = hydraulicStroke(u, 0.22, 0.34, 0.88);
        cyclePeak = Math.max(cyclePeak, stroke);
        const frac = ((u % 1) + 1) % 1;
        if (frac >= 0.21 && frac <= 0.26) {
          slamTriggers.push({ key: Math.floor(u) * 3 + i, x: cx, y: anvilY, intensity: 0.86 });
        }

        const botY = -R * 0.24 + (anvilY - 2 + R * 0.24) * stroke;
        const bid = `sw_sm_head_${i}`;
        segments.push(
          { ax: cx - headW + segR, ay: botY - segR, bx: cx + headW - segR, by: botY - segR, radius: segR, bodyId: bid, isMoving: true },
          { ax: cx - headW + segR, ay: botY - headH + segR, bx: cx - headW + segR, by: botY - segR, radius: segR, bodyId: bid, isMoving: true },
          { ax: cx + headW - segR, ay: botY - headH + segR, bx: cx + headW - segR, by: botY - segR, radius: segR, bodyId: bid, isMoving: true },
          { ax: cx, ay: -R * 1.25, bx: cx, by: botY - headH, radius: R * 0.045, bodyId: bid, isMoving: true }
        );

        if (includeVisuals) {
          pistons.push({
            baseX: cx,
            baseY: -R * 1.48,
            headX: cx,
            headY: botY - headH + 4,
            barrelRadius: R * 0.1,
            rodRadius: R * 0.048,
            barrelLength: R * 0.45,
            ribs: 2,
            hasFlange: true,
          });
          gears.push({
            x: cx,
            y: -R * 0.78,
            radius: R * 0.12,
            teeth: 10,
            angle: u * Math.PI * 2,
            tone: i === 1 ? 'bronze' : 'steel',
            layer: 'back',
          });
          plates.push({
            bodyId: bid,
            points: [
              { x: cx - headW + 4, y: botY - headH },
              { x: cx + headW - 4, y: botY - headH },
              { x: cx + headW, y: botY - 6 },
              { x: cx + headW - 4, y: botY },
              { x: cx - headW + 4, y: botY },
              { x: cx - headW, y: botY - 6 },
            ],
            strikerEdgeIndices: [3],
            hazardEdgeIndices: [0],
            bolts: [
              { x: cx - headW * 0.52, y: botY - headH * 0.5 },
              { x: cx + headW * 0.52, y: botY - headH * 0.5 },
            ],
            label: `M${i + 1}`,
            tint: i === 1 ? 'secondary' : 'primary',
          });
        }
      });

      vents.push(
        { x: -R * 0.26, y: R * 0.12, dirX: -0.25, dirY: -0.97, spread: 0.7, speedBoost: 1.1 },
        { x: R * 0.26, y: R * 0.12, dirX: 0.25, dirY: -0.97, spread: 0.7, speedBoost: 1.1 },
        { x: -R * 0.78, y: R * 0.2, dirX: 0.4, dirY: -0.91, spread: 0.5, speedBoost: 1.15 },
        { x: R * 0.78, y: R * 0.2, dirX: -0.4, dirY: -0.91, spread: 0.5, speedBoost: 1.15 }
      );
      solidArea = R * R * 0.32;
      break;
    }

    // =========================================================================
    // 5. GIANT PAIR OF SCISSORS (Viral heavy industrial sheet-metal shears!)
    // =========================================================================
    case 'sw-scissors': {
      const u = phase * 0.78;
      const snip = hydraulicStroke(u, 0.28, 0.38, 0.82);
      cyclePeak = snip;
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.24 && frac <= 0.29) {
        slamTriggers.push({ key: Math.floor(u), x: R * 0.15, y: 0, intensity: 0.96 });
      }

      const pivX = -R * 0.58;
      const pivY = 0;
      // Full double-acting sweep: wide open blades kiss upper/lower chamber walls AND snap past center with zero gap!
      const openAng = 0.98 * (1 - snip) - 0.04 * snip;
      const bladeLen = R * 1.56;
      const handleLen = R * 0.55;
      const thick = R * 0.06;

      const buildBlade = (side: -1 | 1, bodyId: string, tint: 'primary' | 'chrome') => {
        const a = side * openAng;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const tx = -sa;
        const ty = ca;
        const tipX = pivX + ca * bladeLen;
        const tipY = pivY + sa * bladeLen;
        const backX = pivX - ca * handleLen;
        const backY = pivY - sa * handleLen;
        // Pronounced concave pruning/scrap-shear pocket closes nose-first so zero balls squirt out!
        const midX = pivX + ca * (bladeLen * 0.52) + tx * side * (R * 0.24 * (1 - snip));
        const midY = pivY + sa * (bladeLen * 0.52) + ty * side * (R * 0.24 * (1 - snip));
        const beakX = tipX - tx * side * (R * 0.22 * (1 - snip));
        const beakY = tipY - ty * side * (R * 0.22 * (1 - snip));
        segments.push(
          { ax: pivX + tx * side * thick * 0.5, ay: pivY + ty * side * thick * 0.5, bx: midX, by: midY, radius: thick, bodyId, isMoving: true },
          { ax: midX, ay: midY, bx: beakX, by: beakY, radius: thick * 0.95, bodyId, isMoving: true }
        );

        if (includeVisuals) {
          const spineW = thick * 2.55;
          plates.push({
            bodyId,
            points: [
              { x: pivX - ca * R * 0.1, y: pivY - sa * R * 0.1 },
              { x: tipX, y: tipY },
              { x: tipX - ca * R * 0.26 + tx * side * spineW * 0.65, y: tipY - sa * R * 0.26 + ty * side * spineW * 0.65 },
              { x: pivX + tx * side * spineW, y: pivY + ty * side * spineW },
              { x: backX + tx * side * thick * 1.2, y: backY + ty * side * thick * 1.2 },
              { x: backX - tx * side * thick * 0.3, y: backY - ty * side * thick * 0.3 },
            ],
            strikerEdgeIndices: [0],
            hazardEdgeIndices: [2],
            bolts: [
              { x: pivX + ca * R * 0.3 + tx * side * spineW * 0.5, y: pivY + sa * R * 0.3 + ty * side * spineW * 0.5 },
              { x: pivX + ca * R * 0.68 + tx * side * spineW * 0.45, y: pivY + sa * R * 0.68 + ty * side * spineW * 0.45 },
            ],
            label: side === -1 ? 'SHEAR-A' : 'SHEAR-B',
            tint,
          });
          // Hydraulic actuator pushing handle tang behind arena!
          pistons.push({
            baseX: -R * 1.46,
            baseY: side * R * 0.52,
            headX: backX,
            headY: backY,
            barrelRadius: R * 0.08,
            rodRadius: R * 0.036,
            barrelLength: R * 0.42,
            ribs: 2,
          });
        }
      };

      buildBlade(-1, 'sw_sc_top', 'chrome');
      buildBlade(1, 'sw_sc_bot', 'primary');

      if (includeVisuals) {
        gears.push({ x: pivX, y: pivY, radius: R * 0.18, teeth: 14, angle: openAng * 3, tone: 'bronze', layer: 'back' });
        pivots.push({ x: pivX, y: pivY, radius: R * 0.11, angle: openAng, bolts: 6, ledColor: cyclePeak > 0.5 ? '#ef4444' : '#22c55e', style: 'turret' });
      }

      vents.push(
        { x: R * 0.15, y: -R * 0.66, dirX: 0.1, dirY: 0.99, spread: 0.7 },
        { x: R * 0.15, y: R * 0.66, dirX: 0.1, dirY: -0.99, spread: 0.7 },
        { x: R * 0.56, y: -R * 0.45, dirX: -0.4, dirY: 0.9, spread: 0.6 },
        { x: R * 0.56, y: R * 0.45, dirX: -0.4, dirY: -0.9, spread: 0.6 }
      );
      solidArea = R * R * 0.24;
      break;
    }

    // =========================================================================
    // 6. GIANT TRIP HAMMER (Cam-lifted forge drop-hammer slamming heavy anvil!)
    // =========================================================================
    case 'sw-trip-hammer': {
      const u = phase * 0.62;
      const slam = hydraulicStroke(u, 0.22, 0.34, 0.84);
      cyclePeak = slam;
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.21 && frac <= 0.26) {
        slamTriggers.push({ key: Math.floor(u), x: R * 0.14, y: R * 0.44, intensity: 1.0 });
      }

      const pivX = -R * 0.86;
      const pivY = R * 0.56;
      // Swings all the way upright against the left wall (-1.48 rad) AND slams flush onto bottom forge anvil (0.04 rad)!
      const liftAngle = -1.48 * (1 - slam) + 0.04 * slam;
      const armLen = R * 1.02;
      const headCX = pivX + Math.cos(liftAngle) * armLen;
      const headCY = pivY + Math.sin(liftAngle) * armLen;
      const headHalfW = R * 0.56;
      const headH = R * 0.24;

      const ca = Math.cos(liftAngle);
      const sa = Math.sin(liftAngle);
      const nx = -sa;
      const ny = ca;

      // Hammer shaft + massive forged die block (both lower face against anvil AND upper crown against dome!)
      const faceCX = headCX + nx * (headH * 0.5);
      const faceCY = headCY + ny * (headH * 0.5);
      const topCX = headCX - nx * (headH * 0.5);
      const topCY = headCY - ny * (headH * 0.5);
      segments.push(
        { ax: pivX, ay: pivY, bx: headCX, by: headCY, radius: R * 0.046, bodyId: 'sw_th_ham', isMoving: true },
        { ax: faceCX - ca * headHalfW, ay: faceCY - sa * headHalfW, bx: faceCX + ca * headHalfW, by: faceCY + sa * headHalfW, radius: R * 0.072, bodyId: 'sw_th_ham', isMoving: true },
        { ax: topCX - ca * headHalfW, ay: topCY - sa * headHalfW, bx: topCX + ca * headHalfW, by: topCY + sa * headHalfW, radius: R * 0.06, bodyId: 'sw_th_ham', isMoving: true }
      );

      // Flush heavy horizontal forge anvil sitting cleanly at the floor so zero balls ever fall under it!
      const slamA = 0.04;
      const sca = Math.cos(slamA);
      const ssa = Math.sin(slamA);
      const snx = -ssa;
      const sny = sca;
      const anvilCX = pivX + sca * armLen + snx * (headH * 0.5 + R * 0.115);
      const anvilCY = pivY + ssa * armLen + sny * (headH * 0.5 + R * 0.115);
      const aLeftX = anvilCX - sca * (headHalfW * 1.15);
      const aLeftY = anvilCY - ssa * (headHalfW * 1.15);
      const aRightX = anvilCX + sca * (headHalfW * 1.15);
      const aRightY = anvilCY + ssa * (headHalfW * 1.15);
      // Full-width lower forge bed anvil (zero trap pockets underneath!)
      segments.push(
        { ax: aLeftX, ay: aLeftY, bx: aRightX, by: aRightY, radius: R * 0.072, bodyId: 'sw_th_anvil', isMoving: false },
        { ax: -R * 0.98, ay: R * 0.35, bx: aLeftX + 10, by: aLeftY, radius: R * 0.06, bodyId: 'sw_th_anvil', isMoving: false },
        { ax: aRightX - 10, ay: aRightY, bx: R * 0.98, by: R * 0.42, radius: R * 0.06, bodyId: 'sw_th_anvil', isMoving: false }
      );

      vents.push(
        { x: R * 0.12, y: -R * 0.62, dirX: 0.05, dirY: 0.99, spread: 0.55, speedBoost: 0.7 },
        { x: R * 0.42, y: -R * 0.56, dirX: -0.25, dirY: 0.97, spread: 0.45, speedBoost: 0.7 },
        { x: -R * 0.18, y: -R * 0.58, dirX: 0.3, dirY: 0.95, spread: 0.45, speedBoost: 0.7 }
      );
      solidArea = R * R * 0.25;

      if (includeVisuals) {
        // Tail cam gear pushing rear end of hammer beam
        const tailX = pivX - ca * R * 0.48;
        const tailY = pivY - sa * R * 0.48;
        gears.push({ x: -R * 1.18, y: R * 0.46, radius: R * 0.26, teeth: 8, angle: u * Math.PI * 2, tone: 'bronze', spokes: 4, layer: 'back' });
        plates.push(
          { bodyId: 'sw_th_chute_l', points: beamPoly(-R * 0.96, R * 0.12, aLeftX, aLeftY, R * 0.042), strikerEdgeIndices: [2], tint: 'dark', layer: 'back' },
          { bodyId: 'sw_th_chute_r', points: beamPoly(aRightX, aRightY, R * 0.96, R * 0.2, R * 0.042), strikerEdgeIndices: [2], tint: 'dark', layer: 'back' },
          {
            bodyId: 'sw_th_anvil',
            points: beamPoly(aLeftX, aLeftY, aRightX, aRightY, R * 0.085),
            strikerEdgeIndices: [2],
            bolts: [
              { x: anvilCX - sca * headHalfW * 0.75, y: anvilCY - ssa * headHalfW * 0.75 },
              { x: anvilCX + sca * headHalfW * 0.75, y: anvilCY + ssa * headHalfW * 0.75 },
            ],
            tint: 'dark',
            layer: 'back',
          }
        );
        plates.push({
          bodyId: 'sw_th_beam',
          points: beamPoly(tailX, tailY, headCX, headCY, R * 0.048),
          bolts: [{ x: pivX + ca * R * 0.42, y: pivY + sa * R * 0.42 }],
          tint: 'secondary',
        });
        plates.push({
          bodyId: 'sw_th_ham',
          points: [
            { x: headCX - ca * headHalfW - nx * headH * 0.55, y: headCY - sa * headHalfW - ny * headH * 0.55 },
            { x: headCX + ca * headHalfW - nx * headH * 0.55, y: headCY + sa * headHalfW - ny * headH * 0.55 },
            { x: faceCX + ca * headHalfW + nx * R * 0.06, y: faceCY + sa * headHalfW + ny * R * 0.06 },
            { x: faceCX - ca * headHalfW + nx * R * 0.06, y: faceCY - sa * headHalfW + ny * R * 0.06 },
          ],
          strikerEdgeIndices: [2],
          hazardEdgeIndices: [0],
          bolts: [
            { x: headCX - ca * headHalfW * 0.55, y: headCY - sa * headHalfW * 0.55 },
            { x: headCX + ca * headHalfW * 0.55, y: headCY + sa * headHalfW * 0.55 },
          ],
          label: 'FORGE-6T',
          tint: 'primary',
        });
        pivots.push({ x: pivX, y: pivY, radius: R * 0.11, angle: liftAngle, bolts: 6, ledColor: cyclePeak > 0.6 ? '#ef4444' : '#f59e0b', style: 'turret' });
      }
      break;
    }

    // =========================================================================
    // 7. GIANT METRONOME (Heavy sweeping pendulum slamming left & right anvils!)
    // =========================================================================
    case 'sw-metronome': {
      const u = phase * 0.58;
      // Snappy harmonic sweep pausing hard against side striker anvils!
      const rawSin = Math.sin(u * Math.PI * 2);
      const shaped = Math.sign(rawSin) * Math.pow(Math.abs(rawSin), 0.72);
      const maxSwing = 0.84;
      const pendAng = -Math.PI * 0.5 + shaped * maxSwing;
      cyclePeak = Math.pow(Math.abs(shaped), 8);

      const halfU = u * 2;
      const frac = ((halfU % 1) + 1) % 1;
      if (frac > 0.46 && frac < 0.54) {
        const side = Math.floor(halfU) % 2 === 0 ? 1 : -1;
        slamTriggers.push({ key: Math.floor(halfU), x: side * R * 0.68, y: -R * 0.18, intensity: 0.94 });
      }

      const pivX = 0;
      const pivY = R * 0.76;
      const rodLen = R * 1.48;
      const tipX = pivX + Math.cos(pendAng) * rodLen;
      const tipY = pivY + Math.sin(pendAng) * rodLen;
      const bobDist = R * 0.96;
      const bobX = pivX + Math.cos(pendAng) * bobDist;
      const bobY = pivY + Math.sin(pendAng) * bobDist;
      const thick = R * 0.056;

      // Sweeping pendulum rod + heavy trapezoid bob collider
      segments.push(
        { ax: pivX, ay: pivY, bx: tipX, by: tipY, radius: thick, bodyId: 'sw_met_arm', isMoving: true },
        { ax: pivX + Math.cos(pendAng) * (bobDist - R * 0.18), ay: pivY + Math.sin(pendAng) * (bobDist - R * 0.18), bx: pivX + Math.cos(pendAng) * (bobDist + R * 0.18), by: pivY + Math.sin(pendAng) * (bobDist + R * 0.18), radius: R * 0.11, bodyId: 'sw_met_arm', isMoving: true }
      );

      // Fixed angled left & right forged anvil stops flush with pendulum at ±maxSwing!
      for (const side of [-1, 1] as const) {
        const stopA = -Math.PI * 0.5 + side * (maxSwing + 0.1);
        const ax = pivX + Math.cos(stopA) * (R * 0.36);
        const ay = pivY + Math.sin(stopA) * (R * 0.36);
        const bx = pivX + Math.cos(stopA) * (R * 1.38);
        const by = pivY + Math.sin(stopA) * (R * 1.38);
        segments.push({ ax, ay, bx, by, radius: R * 0.055, bodyId: `sw_met_stop_${side}`, isMoving: false });
        if (includeVisuals) {
          plates.push({
            bodyId: `sw_met_stop_${side}`,
            points: beamPoly(ax, ay, bx, by, R * 0.068),
            strikerEdgeIndices: [side === 1 ? 0 : 2],
            hazardEdgeIndices: [side === 1 ? 2 : 0],
            bolts: [
              { x: (ax * 0.7 + bx * 0.3), y: (ay * 0.7 + by * 0.3) },
              { x: (ax * 0.3 + bx * 0.7), y: (ay * 0.3 + by * 0.7) },
            ],
            tint: 'dark',
            layer: 'back',
          });
        }
      }

      const awayDir = shaped >= 0 ? -1 : 1;
      vents.push(
        { x: awayDir * R * 0.36, y: -R * 0.36, dirX: awayDir * 0.8, dirY: -0.6, spread: 0.7 },
        { x: 0, y: -R * 0.42, dirX: awayDir * 0.7, dirY: 0.7, spread: 0.9 },
        { x: awayDir * R * 0.28, y: R * 0.1, dirX: awayDir, dirY: -0.3, spread: 0.6 }
      );
      solidArea = R * R * 0.24;

      if (includeVisuals) {
        const ca = Math.cos(pendAng);
        const sa = Math.sin(pendAng);
        const tx = -sa;
        const ty = ca;
        gears.push({ x: pivX, y: pivY, radius: R * 0.22, teeth: 18, angle: pendAng * 2, tone: 'bronze', spokes: 5, layer: 'back' });
        plates.push(
          {
            bodyId: 'sw_met_arm',
            points: beamPoly(pivX, pivY, tipX, tipY, thick),
            strikerEdgeIndices: [0, 2],
            bolts: [
              { x: pivX + ca * R * 0.45, y: pivY + sa * R * 0.45 },
              { x: pivX + ca * R * 1.28, y: pivY + sa * R * 1.28 },
            ],
            tint: 'chrome',
          },
          {
            bodyId: 'sw_met_bob',
            points: [
              { x: bobX - ca * R * 0.2 - tx * R * 0.14, y: bobY - sa * R * 0.2 - ty * R * 0.14 },
              { x: bobX + ca * R * 0.2 - tx * R * 0.1, y: bobY + sa * R * 0.2 - ty * R * 0.1 },
              { x: bobX + ca * R * 0.2 + tx * R * 0.1, y: bobY + sa * R * 0.2 + ty * R * 0.1 },
              { x: bobX - ca * R * 0.2 + tx * R * 0.14, y: bobY - sa * R * 0.2 + ty * R * 0.14 },
            ],
            strikerEdgeIndices: [0, 2],
            hazardEdgeIndices: [1, 3],
            label: '120 BPM',
            tint: 'primary',
          }
        );
        pivots.push({ x: pivX, y: pivY, radius: R * 0.12, angle: pendAng, bolts: 6, ledColor: cyclePeak > 0.4 ? '#ef4444' : '#22c55e', style: 'hub' });
      }
      break;
    }

    // =========================================================================
    // 8. GUILLOTINE (Beveled heavy drop-blade guillotine shear!)
    // =========================================================================
    case 'sw-guillotine': {
      const u = phase * 0.56;
      const drop = hydraulicStroke(u, 0.18, 0.32, 0.9);
      cyclePeak = drop;
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.17 && frac <= 0.22) {
        slamTriggers.push({ key: Math.floor(u), x: 0, y: R * 0.72, intensity: 1.0 });
      }

      const halfW = R * 0.72;
      const anvilY = R * 0.74;
      const skew = R * 0.18; // Classic guillotine slanted razor edge!
      const topY = -R * 0.56 + (anvilY - 2 + R * 0.56) * drop;
      const bladeH = R * 0.34;
      const segR = R * 0.042;

      // Diagonal slanted cutting edge sweeps down past matching slanted cutting bolster
      segments.push(
        { ax: -halfW, ay: topY - skew * 0.5 - segR, bx: halfW, by: topY + skew * 0.5 - segR, radius: segR, bodyId: 'sw_guil_blade', isMoving: true },
        { ax: -halfW, ay: topY - bladeH, bx: halfW, by: topY - bladeH, radius: segR, bodyId: 'sw_guil_blade', isMoving: true },
        { ax: -halfW, ay: topY - bladeH, bx: -halfW, by: topY - skew * 0.5 - segR, radius: segR, bodyId: 'sw_guil_blade', isMoving: true },
        { ax: halfW, ay: topY - bladeH, bx: halfW, by: topY + skew * 0.5 - segR, radius: segR, bodyId: 'sw_guil_blade', isMoving: true },
        // Matching sloped lower bed anvil!
        { ax: -halfW - 10, ay: anvilY - skew * 0.5 + R * 0.055, bx: halfW + 10, by: anvilY + skew * 0.5 + R * 0.055, radius: R * 0.055, bodyId: 'sw_guil_bed', isMoving: false }
      );

      vents.push(
        { x: -R * 0.78, y: Math.min(R * 0.1, topY - bladeH * 0.5), dirX: -0.25, dirY: -0.97, spread: 0.5, speedBoost: 1.2 },
        { x: R * 0.78, y: Math.min(R * 0.1, topY - bladeH * 0.5), dirX: 0.25, dirY: -0.97, spread: 0.5, speedBoost: 1.2 },
        { x: 0, y: Math.max(-R * 0.74, topY - bladeH - R * 0.16), dirX: 0, dirY: -1, spread: 0.9, speedBoost: 1.1 }
      );
      solidArea = R * R * 0.3;

      if (includeVisuals) {
        rails.push(
          { x1: -halfW - 14, y1: -R * 1.48, x2: -halfW - 14, y2: R * 0.95, width: 14 },
          { x1: halfW + 14, y1: -R * 1.48, x2: halfW + 14, y2: R * 0.95, width: 14 }
        );
        pistons.push({
          baseX: 0,
          baseY: -R * 1.56,
          headX: 0,
          headY: topY - bladeH,
          barrelRadius: R * 0.16,
          rodRadius: R * 0.072,
          barrelLength: R * 0.52,
          ribs: 4,
          hasFlange: true,
        });
        // Lower sloped cutting block
        plates.push({
          bodyId: 'sw_guil_bed',
          points: [
            { x: -halfW - 8, y: anvilY - skew * 0.5 },
            { x: halfW + 8, y: anvilY + skew * 0.5 },
            { x: halfW + 8, y: anvilY + R * 0.24 },
            { x: -halfW - 8, y: anvilY + R * 0.24 },
          ],
          strikerEdgeIndices: [0],
          tint: 'dark',
          layer: 'back',
        });
        // Heavy cast-iron drop weight + gleaming chrome beveled guillotine blade
        plates.push(
          {
            bodyId: 'sw_guil_blade',
            points: [
              { x: -halfW, y: topY - bladeH },
              { x: halfW, y: topY - bladeH },
              { x: halfW, y: topY + skew * 0.5 - R * 0.12 },
              { x: -halfW, y: topY - skew * 0.5 - R * 0.12 },
            ],
            hazardEdgeIndices: [0],
            bolts: [-0.72, -0.25, 0.25, 0.72].map((f) => ({ x: halfW * f, y: topY - bladeH * 0.65 })),
            label: 'GUILLOTINE',
            tint: 'primary',
          },
          {
            bodyId: 'sw_guil_edge',
            points: [
              { x: -halfW, y: topY - skew * 0.5 - R * 0.12 },
              { x: halfW, y: topY + skew * 0.5 - R * 0.12 },
              { x: halfW, y: topY + skew * 0.5 },
              { x: -halfW, y: topY - skew * 0.5 },
            ],
            strikerEdgeIndices: [2],
            tint: 'chrome',
          }
        );
      }
      break;
    }

    // =========================================================================
    // 9. GIANT CAMERA IRIS (Viral 3.4M 8-blade closing aperture diaphragm!)
    // =========================================================================
    case 'sw-camera-iris': {
      const u = phase * 0.68;
      const close = hydraulicStroke(u, 0.32, 0.44, 0.86);
      cyclePeak = close;
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.31 && frac <= 0.36) {
        slamTriggers.push({ key: Math.floor(u), x: 0, y: 0, intensity: 0.98 });
      }

      const blades = 8;
      const pivRing = R * 0.88;
      const bladeLen = R * 1.1;
      const thick = R * 0.048;
      // Wide open tangent along outer wall (0.48 rad) sweeping straight across & past center (1.56 rad)!
      const swingAng = 0.48 + close * 1.08;

      for (let i = 0; i < blades; i++) {
        const pa = (i / blades) * Math.PI * 2;
        const px = Math.cos(pa) * pivRing;
        const py = Math.sin(pa) * pivRing;
        const ba = pa + Math.PI * 0.5 + swingAng;
        const tx = px + Math.cos(ba) * bladeLen;
        const ty = py + Math.sin(ba) * bladeLen;

        segments.push({ ax: px, ay: py, bx: tx, by: ty, radius: thick, bodyId: `sw_iris_${i}`, isMoving: true });

        if (includeVisuals) {
          const midA = ba - 0.24;
          const mx = px + Math.cos(midA) * (bladeLen * 0.55);
          const my = py + Math.sin(midA) * (bladeLen * 0.55);
          plates.push({
            bodyId: `sw_iris_${i}`,
            points: [
              { x: px, y: py },
              { x: tx, y: ty },
              { x: mx, y: my },
            ],
            strikerEdgeIndices: [0],
            hazardEdgeIndices: i % 2 === 0 ? [1] : undefined,
            bolts: [{ x: (px + mx) * 0.5, y: (py + my) * 0.5 }],
            tint: i % 2 === 0 ? 'primary' : 'secondary',
          });
          pivots.push({ x: px, y: py, radius: R * 0.055, angle: ba, style: 'pin' });
        }
      }

      // Eject around outer relief cavities behind closed iris leaves!
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        vents.push({ x: Math.cos(a) * R * 0.72, y: Math.sin(a) * R * 0.72, dirX: -Math.cos(a), dirY: -Math.sin(a), spread: 0.9 });
      }
      solidArea = R * R * 0.28;
      break;
    }

    // =========================================================================
    // 10. DOUBLE IRIS (Twin counter-phased inner & outer diaphragm rings!)
    // =========================================================================
    case 'sw-double-iris': {
      const u1 = phase * 0.5;
      const c1 = hydraulicStroke(u1, 0.34, 0.46, 0.88);
      const c2 = hydraulicStroke(u1 + 0.5, 0.34, 0.46, 0.88);
      cyclePeak = Math.max(c1, c2);

      const f1 = ((u1 % 1) + 1) % 1;
      if (f1 >= 0.33 && f1 <= 0.38) slamTriggers.push({ key: Math.floor(u1) * 2, x: 0, y: 0, intensity: 0.92 });
      const f2 = (((u1 + 0.5) % 1) + 1) % 1;
      if (f2 >= 0.33 && f2 <= 0.38) slamTriggers.push({ key: Math.floor(u1) * 2 + 1, x: 0, y: 0, intensity: 0.88 });

      const blades = 6;
      for (let ring = 0; ring < 2; ring++) {
        const dir = ring === 0 ? 1 : -1;
        const c = ring === 0 ? c1 : c2;
        const pivRing = R * (ring === 0 ? 0.9 : 0.86);
        const len = R * 0.94;
        const swing = 0.68 + c * 0.8;
        for (let i = 0; i < blades; i++) {
          const pa = (i / blades) * Math.PI * 2 + ring * (Math.PI / blades);
          const px = Math.cos(pa) * pivRing;
          const py = Math.sin(pa) * pivRing;
          const ba = pa + dir * (Math.PI * 0.5 + swing);
          const tx = px + Math.cos(ba) * len;
          const ty = py + Math.sin(ba) * len;
          segments.push({ ax: px, ay: py, bx: tx, by: ty, radius: R * 0.036, bodyId: `sw_di_${ring}_${i}`, isMoving: true });
          if (includeVisuals) {
            plates.push({
              bodyId: `sw_di_${ring}_${i}`,
              points: beamPoly(px, py, tx, ty, R * 0.038),
              strikerEdgeIndices: [dir > 0 ? 0 : 2],
              tint: ring === 0 ? 'primary' : 'chrome',
              layer: ring === 0 ? 'back' : 'front',
            });
            pivots.push({ x: px, y: py, radius: R * 0.048, angle: ba, style: 'pin' });
          }
        }
      }

      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        vents.push({ x: Math.cos(a) * R * 0.68, y: Math.sin(a) * R * 0.68, dirX: -Math.sin(a), dirY: Math.cos(a), spread: 1.0 });
      }
      solidArea = R * R * 0.3;
      break;
    }

    // =========================================================================
    // 11. BOXER ENGINE (180° horizontally opposed twin pistons!)
    // =========================================================================
    case 'sw-boxer-engine': {
      const u = phase * 0.72;
      const ang = u * Math.PI * 2;
      // Crisp high-compression boxer snap stroke hammering outer cylinder heads!
      const stroke = hydraulicStroke(u, 0.28, 0.4, 0.84);
      cyclePeak = stroke;
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.27 && frac <= 0.32) {
        slamTriggers.push({ key: Math.floor(u), x: 0, y: 0, intensity: 0.96 });
      }

      const crankR = R * 0.22;
      const halfH = R * 0.6;
      const headXMax = R * 0.79;
      // Telescopes from ±0.15*R straight into ±headXMax (flush on outer cylinder head cap!)
      const faceX = R * 0.15 + (headXMax - R * 0.15) * stroke;
      const pistThick = R * 0.14;
      const segR = R * 0.055;

      for (const side of [-1, 1] as const) {
        const fx = side * faceX;
        const bx = side * (faceX - pistThick);
        const scoop = R * 0.16 * (1 - stroke * 0.85);
        // Double-acting boxer piston crown: slams outer cylinder head at TDC AND kisses partner piston at BDC!
        segments.push(
          { ax: fx - side * segR * 0.75, ay: -halfH + segR, bx: fx - side * segR * 0.75, by: halfH - segR, radius: segR * 1.05, bodyId: `sw_bx_${side}`, isMoving: true },
          { ax: bx, ay: -halfH + segR, bx: fx + side * scoop, by: -halfH + segR, radius: segR * 0.72, bodyId: `sw_bx_${side}`, isMoving: true },
          { ax: bx, ay: halfH - segR, bx: fx + side * scoop, by: halfH - segR, radius: segR * 0.72, bodyId: `sw_bx_${side}`, isMoving: true },
          // Stationary reinforced outer flat cylinder head cap (zero-gap TDC!)
          { ax: side * (headXMax + R * 0.03), ay: -halfH - 12, bx: side * (headXMax + R * 0.03), by: halfH + 12, radius: R * 0.052, bodyId: `sw_bx_cap_${side}`, isMoving: false }
        );

        if (includeVisuals) {
          const pinX = side * -Math.cos(ang) * crankR;
          const pinY = side * Math.sin(ang) * crankR;
          plates.push(
            { bodyId: `sw_bx_rod_${side}`, points: beamPoly(pinX, pinY, bx, 0, R * 0.042), tint: 'chrome', layer: 'back' },
            {
              bodyId: `sw_bx_cap_${side}`,
              points: beamPoly(side * (headXMax + R * 0.05), -halfH - 10, side * (headXMax + R * 0.05), halfH + 10, R * 0.052),
              strikerEdgeIndices: [side === 1 ? 0 : 2],
              tint: 'dark',
              layer: 'back',
            },
            {
              bodyId: `sw_bx_${side}`,
              points: [
                { x: bx, y: -halfH },
                { x: fx, y: -halfH },
                { x: fx, y: halfH },
                { x: bx, y: halfH },
              ],
              strikerEdgeIndices: [1],
              hazardEdgeIndices: [0, 2],
              bolts: [
                { x: (bx + fx) * 0.5, y: -halfH * 0.55 },
                { x: (bx + fx) * 0.5, y: 0 },
                { x: (bx + fx) * 0.5, y: halfH * 0.55 },
              ],
              label: side === -1 ? 'CYL-1' : 'CYL-2',
              tint: side === -1 ? 'primary' : 'secondary',
            }
          );
          pivots.push({ x: pinX, y: pinY, radius: R * 0.048, angle: ang, style: 'pin' });
        }
      }

      if (includeVisuals) {
        rails.push(
          { x1: -R * 0.9, y1: -halfH - 12, x2: R * 0.9, y2: -halfH - 12, width: 7 },
          { x1: -R * 0.9, y1: halfH + 12, x2: R * 0.9, y2: halfH + 12, width: 7 }
        );
        gears.push({ x: 0, y: 0, radius: crankR * 1.45, teeth: 18, angle: ang, tone: 'bronze', spokes: 5, layer: 'back' });
        pivots.push({ x: 0, y: 0, radius: R * 0.1, angle: ang, bolts: 6, ledColor: cyclePeak > 0.5 ? '#ef4444' : '#22c55e', style: 'hub' });
      }

      vents.push(
        { x: 0, y: -R * 0.66, dirX: 0, dirY: 1, spread: 1.0 },
        { x: 0, y: R * 0.66, dirX: 0, dirY: -1, spread: 1.0 },
        { x: -R * 0.4, y: -R * 0.66, dirX: -0.4, dirY: 0.9, spread: 0.6 },
        { x: R * 0.4, y: R * 0.66, dirX: 0.4, dirY: -0.9, spread: 0.6 }
      );
      solidArea = R * R * 0.26;
      break;
    }

    // =========================================================================
    // 12. JET TURBINE (6 fixed stator vanes vs 3 spinning heavy rotor blades!)
    // =========================================================================
    case 'sw-turbine': {
      const stators = 6;
      const rotors = 3;
      const hubR = R * 0.18;
      const rotAng = phase * 1.45;

      // 6 Fixed curved outer stator vanes pointing slightly against rotation
      for (let i = 0; i < stators; i++) {
        const a = (i / stators) * Math.PI * 2;
        const ox = Math.cos(a) * (R * 0.96);
        const oy = Math.sin(a) * (R * 0.96);
        const ix = Math.cos(a + 0.18) * (R * 0.34);
        const iy = Math.sin(a + 0.18) * (R * 0.34);
        segments.push({ ax: ox, ay: oy, bx: ix, by: iy, radius: R * 0.032, bodyId: `sw_tb_st_${i}`, isMoving: false });
        if (includeVisuals) {
          plates.push({ bodyId: `sw_tb_st_${i}`, points: beamPoly(ox, oy, ix, iy, R * 0.034), tint: 'dark', layer: 'back' });
        }
      }

      // 3 Heavy spinning angled rotor fan blades
      for (let i = 0; i < rotors; i++) {
        const a = rotAng + (i / rotors) * Math.PI * 2;
        const ix = Math.cos(a) * hubR;
        const iy = Math.sin(a) * hubR;
        const ox = Math.cos(a - 0.16) * (R * 0.9);
        const oy = Math.sin(a - 0.16) * (R * 0.9);
        segments.push({ ax: ix, ay: iy, bx: ox, by: oy, radius: R * 0.044, bodyId: `sw_tb_rt_${i}`, isMoving: true });
        if (includeVisuals) {
          plates.push({
            bodyId: `sw_tb_rt_${i}`,
            points: beamPoly(ix, iy, ox, oy, R * 0.048),
            strikerEdgeIndices: [0],
            hazardEdgeIndices: [2],
            bolts: [{ x: (ix + ox) * 0.5, y: (iy + oy) * 0.5 }],
            tint: i === 0 ? 'primary' : 'chrome',
            layer: 'front',
          });
        }
      }

      addArcSegs(segments, 0, 0, hubR * 0.72, 0, Math.PI * 2, hubR * 0.28, 'sw_tb_hub', 8, false);

      const step = Math.PI / 3;
      const rel = ((rotAng % step) + step) % step;
      if (rel < 0.07) slamTriggers.push({ key: Math.floor(rotAng / step), x: 0, y: 0, intensity: 0.58 });
      cyclePeak = Math.pow(Math.abs(Math.cos(rotAng * 3)), 5);

      for (let i = 0; i < 3; i++) {
        const a = rotAng + (i / 3) * Math.PI * 2 - 0.55;
        vents.push({ x: Math.cos(a) * R * 0.58, y: Math.sin(a) * R * 0.58, dirX: Math.sin(a), dirY: -Math.cos(a), spread: 0.65 });
      }
      solidArea = R * R * 0.25;

      if (includeVisuals) {
        gears.push({ x: 0, y: 0, radius: hubR * 1.42, teeth: 18, angle: rotAng, tone: 'bronze', spokes: 6, layer: 'back' });
        pivots.push({ x: 0, y: 0, radius: hubR * 0.85, angle: rotAng, bolts: 6, ledColor: '#38bdf8', style: 'hub' });
      }
      break;
    }

    // =========================================================================
    // 13. TWO STEEL PEACOCKS (Opposed multi-feather steel fans folding shut!)
    // =========================================================================
    case 'sw-steel-peacocks': {
      const u = phase * 0.72;
      const fold = hydraulicStroke(u, 0.28, 0.4, 0.86);
      cyclePeak = fold;
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.27 && frac <= 0.32) slamTriggers.push({ key: Math.floor(u), x: 0, y: 0, intensity: 0.9 });

      const feathers = 5;
      const len = R * 1.38;
      for (const side of [-1, 1] as const) {
        const px = side * R * 0.76;
        const py = R * 0.32;
        const baseDir = side === -1 ? -0.22 : Math.PI + 0.22;
        for (let f = 0; f < feathers; f++) {
          const spreadFactor = (f - (feathers - 1) * 0.5) * 0.48;
          const a = baseDir + spreadFactor * (1 - fold * 0.99);
          const tx = px + Math.cos(a) * len;
          const ty = py + Math.sin(a) * len;
          segments.push({ ax: px, ay: py, bx: tx, by: ty, radius: R * 0.032, bodyId: `sw_pc_${side}_${f}`, isMoving: true });
          if (includeVisuals) {
            plates.push({
              bodyId: `sw_pc_${side}_${f}`,
              points: beamPoly(px, py, tx, ty, R * 0.034),
              strikerEdgeIndices: [0, 2],
              tint: f % 2 === 0 ? 'primary' : 'secondary',
            });
            pivots.push({ x: tx, y: ty, radius: R * 0.04, angle: a, style: 'pin' });
          }
        }
        if (includeVisuals) {
          gears.push({ x: px, y: py, radius: R * 0.16, teeth: 12, angle: side * fold * 2, tone: 'bronze', layer: 'back' });
          pivots.push({ x: px, y: py, radius: R * 0.1, angle: side * fold, bolts: 5, ledColor: '#fbbf24', style: 'turret' });
        }
      }

      vents.push(
        { x: 0, y: -R * 0.66, dirX: 0, dirY: 1, spread: 1.0 },
        { x: 0, y: R * 0.68, dirX: 0, dirY: -1, spread: 0.9 },
        { x: -R * 0.45, y: -R * 0.45, dirX: 0.6, dirY: 0.8, spread: 0.7 },
        { x: R * 0.45, y: -R * 0.45, dirX: -0.6, dirY: 0.8, spread: 0.7 }
      );
      solidArea = R * R * 0.25;
      break;
    }

    // =========================================================================
    // 14. JAW CRUSHER (Quarry mining eccentric swing-jaw rock crusher!)
    // =========================================================================
    case 'sw-jaw-crusher': {
      const u = phase * 0.86;
      const close = hydraulicStroke(u, 0.28, 0.4, 0.86);
      cyclePeak = close;
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.27 && frac <= 0.32) slamTriggers.push({ key: Math.floor(u), x: -R * 0.1, y: R * 0.12, intensity: 0.96 });

      // Fixed corrugated left rock-crusher plate + double-acting eccentric swinging jaw!
      const fx = -R * 0.74;
      segments.push({ ax: fx, ay: -R * 0.82, bx: fx + R * 0.08, by: R * 0.82, radius: R * 0.066, bodyId: 'sw_jc_fix', isMoving: false });

      // Heavy swinging right jaw sweeps full chamber width: slams left fixed plate at close=1 AND seals right wall at close=0!
      const botX = fx + R * 0.17 + (1 - close) * R * 1.15;
      const botY = R * 0.82;
      const topX = fx + R * 0.09 + (1 - close) * R * 1.48;
      const topY = -R * 0.82;
      segments.push({ ax: topX, ay: topY, bx: botX, by: botY, radius: R * 0.072, bodyId: 'sw_jc_move', isMoving: true });

      // Upper lip deflection brackets
      segments.push(
        { ax: fx + R * 0.08, ay: R * 0.86, bx: R * 0.78, by: R * 0.86, radius: R * 0.045, bodyId: 'sw_jc_fix', isMoving: false }
      );

      // Copies spray right into the wide open rear/upper cavity on every crunch!
      vents.push(
        { x: R * 0.45, y: 0, dirX: -0.5, dirY: -0.86, spread: 0.9, speedBoost: 1.05 },
        { x: R * 0.45, y: 0, dirX: -0.5, dirY: 0.86, spread: 0.9, speedBoost: 1.05 },
        { x: 0, y: -R * 0.68, dirX: 0.2, dirY: 0.98, spread: 0.85, speedBoost: 1.0 }
      );
      solidArea = R * R * 0.26;

      if (includeVisuals) {
        pistons.push({
          baseX: R * 1.44,
          baseY: -R * 0.18,
          headX: (topX + botX) * 0.5 + R * 0.12,
          headY: (topY + botY) * 0.5,
          barrelRadius: R * 0.14,
          rodRadius: R * 0.064,
          barrelLength: R * 0.52,
          ribs: 4,
          hasFlange: true,
        });
        gears.push({ x: R * 0.62, y: -R * 0.56, radius: R * 0.22, teeth: 16, angle: u * Math.PI * 2, tone: 'bronze', spokes: 5, layer: 'back' });
        plates.push(
          { bodyId: 'sw_jc_bot', points: beamPoly(fx + R * 0.08, R * 0.86, R * 0.78, R * 0.86, R * 0.048), tint: 'dark', layer: 'back' },
          {
            bodyId: 'sw_jc_fix',
            points: [
              { x: fx - R * 0.16, y: -R * 0.82 },
              { x: fx + R * 0.06, y: -R * 0.82 },
              { x: fx + R * 0.14, y: R * 0.82 },
              { x: fx - R * 0.12, y: R * 0.82 },
            ],
            strikerEdgeIndices: [1],
            hazardEdgeIndices: [3],
            bolts: [-0.45, 0, 0.45].map((f) => ({ x: fx - R * 0.04, y: R * f })),
            tint: 'dark',
          },
          {
            bodyId: 'sw_jc_move',
            points: [
              { x: topX - R * 0.06, y: topY },
              { x: topX + R * 0.18, y: topY },
              { x: botX + R * 0.18, y: botY },
              { x: botX - R * 0.06, y: botY },
            ],
            strikerEdgeIndices: [3],
            hazardEdgeIndices: [1],
            bolts: [
              { x: topX + R * 0.06, y: -R * 0.4 },
              { x: (topX + botX) * 0.5 + R * 0.06, y: 0 },
              { x: botX + R * 0.06, y: R * 0.4 },
            ],
            label: 'JAW-900',
            tint: 'primary',
          }
        );
        pivots.push({ x: botX + R * 0.06, y: botY, radius: R * 0.085, angle: close, style: 'bearing' });
      }
      break;
    }

    // =========================================================================
    // 15. METAL SHREDDER (Dual-shaft 5-claw industrial shredder!)
    // =========================================================================
    case 'sw-shredder': {
      const claws = 5;
      const offX = R * 0.38;
      // Deep overlapping inter-claw sweep + solid inner drums so caught balls get pinned & shredded!
      const clawLen = R * 0.56;
      const thick = R * 0.052;
      const aL = phase * 2.3;
      const aR = -phase * 2.3 + Math.PI / claws;
      addArcSegs(segments, -offX, 0, R * 0.2, 0, Math.PI * 2, 10, 'sw_sh_l', 8, true);
      addArcSegs(segments, offX, 0, R * 0.2, 0, Math.PI * 2, 10, 'sw_sh_r', 8, true);
      // Stationary side & center shredder comb breaker bars meshing right through claw paths!
      segments.push(
        { ax: -R * 0.94, ay: -R * 0.05, bx: -R * 0.64, by: -R * 0.05, radius: R * 0.036, bodyId: 'sw_sh_comb_l', isMoving: false },
        { ax: R * 0.94, ay: -R * 0.05, bx: R * 0.64, by: -R * 0.05, radius: R * 0.036, bodyId: 'sw_sh_comb_r', isMoving: false },
        { ax: 0, ay: -R * 0.26, bx: 0, by: R * 0.26, radius: R * 0.042, bodyId: 'sw_sh_comb_c', isMoving: false }
      );

      for (let i = 0; i < claws; i++) {
        const ang1 = aL + (i / claws) * Math.PI * 2;
        const tx1 = -offX + Math.cos(ang1) * clawLen;
        const ty1 = Math.sin(ang1) * clawLen;
        const hook1X = tx1 + Math.cos(ang1 + 1.05) * R * 0.14;
        const hook1Y = ty1 + Math.sin(ang1 + 1.05) * R * 0.14;
        segments.push(
          { ax: -offX, ay: 0, bx: tx1, by: ty1, radius: thick, bodyId: 'sw_sh_l', isMoving: true },
          { ax: tx1, ay: ty1, bx: hook1X, by: hook1Y, radius: thick * 0.72, bodyId: 'sw_sh_l', isMoving: true }
        );

        const ang2 = aR + (i / claws) * Math.PI * 2;
        const tx2 = offX + Math.cos(ang2) * clawLen;
        const ty2 = Math.sin(ang2) * clawLen;
        const hook2X = tx2 + Math.cos(ang2 - 1.05) * R * 0.14;
        const hook2Y = ty2 + Math.sin(ang2 - 1.05) * R * 0.14;
        segments.push(
          { ax: offX, ay: 0, bx: tx2, by: ty2, radius: thick, bodyId: 'sw_sh_r', isMoving: true },
          { ax: tx2, ay: ty2, bx: hook2X, by: hook2Y, radius: thick * 0.72, bodyId: 'sw_sh_r', isMoving: true }
        );

        if (includeVisuals) {
          plates.push(
            { bodyId: 'sw_sh_l', points: beamPoly(-offX, 0, tx1, ty1, thick * 0.95), strikerEdgeIndices: [0], tint: 'primary' },
            { bodyId: 'sw_sh_l', points: beamPoly(tx1, ty1, hook1X, hook1Y, thick * 0.72), tint: 'chrome' },
            { bodyId: 'sw_sh_r', points: beamPoly(offX, 0, tx2, ty2, thick * 0.95), strikerEdgeIndices: [2], tint: 'secondary' },
            { bodyId: 'sw_sh_r', points: beamPoly(tx2, ty2, hook2X, hook2Y, thick * 0.72), tint: 'chrome' }
          );
        }
      }

      if (includeVisuals) {
        plates.push(
          { bodyId: 'sw_sh_comb_l', points: beamPoly(-R * 0.94, -R * 0.05, -R * 0.64, -R * 0.05, R * 0.038), strikerEdgeIndices: [0, 2], tint: 'dark', layer: 'back' },
          { bodyId: 'sw_sh_comb_r', points: beamPoly(R * 0.94, -R * 0.05, R * 0.64, -R * 0.05, R * 0.038), strikerEdgeIndices: [0, 2], tint: 'dark', layer: 'back' },
          { bodyId: 'sw_sh_comb_c', points: beamPoly(0, -R * 0.26, 0, R * 0.26, R * 0.044), strikerEdgeIndices: [0, 2], tint: 'dark', layer: 'back' }
        );
        gears.push(
          { x: -offX, y: 0, radius: R * 0.25, teeth: 14, angle: aL, tone: 'dark', layer: 'back' },
          { x: offX, y: 0, radius: R * 0.25, teeth: 14, angle: aR, tone: 'dark', layer: 'back' }
        );
        pivots.push(
          { x: -offX, y: 0, radius: R * 0.12, angle: aL, bolts: 6, ledColor: '#ef4444', style: 'hub' },
          { x: offX, y: 0, radius: R * 0.12, angle: aR, bolts: 6, ledColor: '#ef4444', style: 'hub' }
        );
      }

      const step = (Math.PI * 2) / claws;
      if ((((aL % step) + step) % step) < 0.08) {
        slamTriggers.push({ key: Math.floor(aL / step), x: 0, y: 0, intensity: 0.68 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(aL * claws * 0.5)), 4);

      vents.push(
        { x: 0, y: -R * 0.7, dirX: 0, dirY: 1, spread: 1.0 },
        { x: 0, y: R * 0.7, dirX: 0, dirY: -1, spread: 1.0 },
        { x: -R * 0.62, y: -R * 0.62, dirX: 0.7, dirY: 0.7, spread: 0.6 },
        { x: R * 0.62, y: -R * 0.62, dirX: -0.7, dirY: 0.7, spread: 0.6 }
      );
      solidArea = R * R * 0.28;
      break;
    }

    // =========================================================================
    // 16. WANKEL ENGINE (Eccentric Reuleaux triangular rotary piston!)
    // =========================================================================
    case 'sw-wankel': {
      const eccAng = phase * 3.15;
      const rotAng = eccAng / 3; // True 3:1 Wankel planetary gear ratio!
      const eccR = R * 0.34;
      const cx = Math.cos(eccAng) * eccR;
      const cy = Math.sin(eccAng) * eccR;
      const apexR = R * 0.67; // eccR + apexR = 1.01 * R -> seals tightly against chamber wall!
      const segR = R * 0.048;

      const apices: Vec2[] = [];
      for (let i = 0; i < 3; i++) {
        const a = rotAng + (i * Math.PI * 2) / 3;
        apices.push({ x: cx + Math.cos(a) * apexR, y: cy + Math.sin(a) * apexR });
      }

      // Build convex Reuleaux curved flanks along all 3 faces
      const visualPoly: Vec2[] = [];
      for (let i = 0; i < 3; i++) {
        const a = apices[i];
        const b = apices[(i + 1) % 3];
        const opp = apices[(i + 2) % 3];
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const outX = mx - opp.x;
        const outY = my - opp.y;
        const ol = Math.hypot(outX, outY) || 1;
        const bulge = R * 0.24;
        const ctrlX = mx + (outX / ol) * bulge;
        const ctrlY = my + (outY / ol) * bulge;

        const steps = 6;
        let px = a.x;
        let py = a.y;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const it = 1 - t;
          const nx = it * it * a.x + 2 * it * t * ctrlX + t * t * b.x;
          const ny = it * it * a.y + 2 * it * t * ctrlY + t * t * b.y;
          segments.push({ ax: px, ay: py, bx: nx, by: ny, radius: segR, bodyId: 'sw_wk_rotor', isMoving: true });
          visualPoly.push({ x: px, y: py });
          px = nx;
          py = ny;
        }
      }

      // 3 fixed epitrochoid pinch waist-lobes mounted on the inner stator wall (true Mazda 13B combustion chamber pinch!)
      for (let k = 0; k < 3; k++) {
        const la = (k / 3) * Math.PI * 2 + Math.PI * 0.5;
        const ox = Math.cos(la) * (R * 0.98);
        const oy = Math.sin(la) * (R * 0.98);
        const ix = Math.cos(la) * (R * 0.64);
        const iy = Math.sin(la) * (R * 0.64);
        segments.push({ ax: ox, ay: oy, bx: ix, by: iy, radius: R * 0.052, bodyId: `sw_wk_lobe_${k}`, isMoving: false });
        if (includeVisuals) {
          plates.push({ bodyId: `sw_wk_lobe_${k}`, points: beamPoly(ox, oy, ix, iy, R * 0.055), strikerEdgeIndices: [0, 2], tint: 'dark', layer: 'back' });
        }
      }

      const rel = ((eccAng % (Math.PI * 2 / 3)) + Math.PI * 2 / 3) % (Math.PI * 2 / 3);
      if (rel < 0.09) {
        slamTriggers.push({ key: Math.floor(eccAng / (Math.PI * 2 / 3)), x: Math.cos(eccAng) * R * 0.9, y: Math.sin(eccAng) * R * 0.9, intensity: 0.7 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(eccAng * 1.5)), 4);

      // Copies exhaust out on the opposite WIDE chamber cavity directly across from eccentric crush!
      const openA = eccAng + Math.PI;
      vents.push(
        { x: Math.cos(openA) * R * 0.68, y: Math.sin(openA) * R * 0.68, dirX: -Math.sin(openA), dirY: Math.cos(openA), spread: 0.7 },
        { x: Math.cos(openA + 0.35) * R * 0.68, y: Math.sin(openA + 0.35) * R * 0.68, dirX: Math.sin(openA), dirY: -Math.cos(openA), spread: 0.7 },
        { x: Math.cos(openA - 0.35) * R * 0.68, y: Math.sin(openA - 0.35) * R * 0.68, dirX: -Math.cos(openA), dirY: -Math.sin(openA), spread: 0.8 }
      );
      solidArea = R * R * 0.42;

      if (includeVisuals) {
        plates.push({
          bodyId: 'sw_wk_rotor',
          points: visualPoly,
          bolts: apices.map((p) => ({ x: cx + (p.x - cx) * 0.68, y: cy + (p.y - cy) * 0.68 })),
          label: '13B ROTARY',
          tint: 'primary',
        });
        gears.push(
          { x: cx, y: cy, radius: R * 0.3, teeth: 18, angle: rotAng, tone: 'dark', layer: 'front' },
          { x: 0, y: 0, radius: R * 0.16, teeth: 12, angle: eccAng, tone: 'bronze', layer: 'front' }
        );
        pivots.push(
          { x: 0, y: 0, radius: R * 0.08, angle: eccAng, bolts: 4, ledColor: '#f59e0b', style: 'hub' },
          ...apices.map((p) => ({ x: p.x, y: p.y, radius: R * 0.042, angle: rotAng, style: 'pin' as const }))
        );
      }
      break;
    }

    // =========================================================================
    // 17. RADIAL ENGINE (5-cylinder aircraft star engine firing sequentially!)
    // =========================================================================
    case 'sw-radial-engine': {
      const cyls = 5;
      const crankAng = phase * 3.55;
      const crankR = R * 0.22;
      const pinX = Math.cos(crankAng) * crankR;
      const pinY = Math.sin(crankAng) * crankR;
      const headW = R * 0.28;
      const thick = R * 0.085;

      for (let i = 0; i < cyls; i++) {
        const a = -Math.PI * 0.5 + (i / cyls) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const tx = -sa;
        const ty = ca;

        const stroke = 0.5 + 0.5 * Math.cos(crankAng - a); // TDC at crankAng == a -> hits arena wall!
        const faceDist = R * 0.44 + stroke * (R * 0.53);
        const fx = ca * faceDist;
        const fy = sa * faceDist;
        const bx = ca * (faceDist - thick);
        const by = sa * (faceDist - thick);

        if (stroke > 0.985) {
          slamTriggers.push({ key: Math.floor(crankAng / (Math.PI * 2)) * 5 + i, x: fx, y: fy, intensity: 0.68 });
        }
        cyclePeak = Math.max(cyclePeak, Math.pow(stroke, 8));

        segments.push(
          { ax: fx - ca * thick * 0.45 - tx * headW, ay: fy - sa * thick * 0.45 - ty * headW, bx: fx - ca * thick * 0.45 + tx * headW, by: fy - sa * thick * 0.45 + ty * headW, radius: thick * 0.46, bodyId: `sw_re_p_${i}`, isMoving: true },
          { ax: pinX, ay: pinY, bx: bx, by: by, radius: R * 0.025, bodyId: `sw_re_r_${i}`, isMoving: true }
        );

        if (includeVisuals) {
          plates.push(
            { bodyId: `sw_re_r_${i}`, points: beamPoly(pinX, pinY, bx, by, R * 0.028), tint: 'chrome', layer: 'back' },
            {
              bodyId: `sw_re_p_${i}`,
              points: [
                { x: bx - tx * headW, y: by - ty * headW },
                { x: fx - tx * headW, y: fy - ty * headW },
                { x: fx + tx * headW, y: fy + ty * headW },
                { x: bx + tx * headW, y: by + ty * headW },
              ],
              strikerEdgeIndices: [1],
              hazardEdgeIndices: [3],
              bolts: [{ x: (bx + fx) * 0.5, y: (by + fy) * 0.5 }],
              tint: i % 2 === 0 ? 'primary' : 'secondary',
            }
          );
        }
      }

      if (includeVisuals) {
        gears.push({ x: 0, y: 0, radius: R * 0.24, teeth: 20, angle: crankAng, tone: 'bronze', spokes: 5, layer: 'back' });
        pivots.push(
          { x: 0, y: 0, radius: R * 0.09, angle: crankAng, bolts: 5, ledColor: '#22c55e', style: 'hub' },
          { x: pinX, y: pinY, radius: R * 0.065, angle: -crankAng, bolts: 5, style: 'bearing' }
        );
      }

      for (let i = 0; i < cyls; i++) {
        const a = -Math.PI * 0.5 + ((i + 0.5) / cyls) * Math.PI * 2;
        vents.push({ x: Math.cos(a) * R * 0.62, y: Math.sin(a) * R * 0.62, dirX: -Math.cos(a), dirY: -Math.sin(a), spread: 0.75 });
      }
      solidArea = R * R * 0.29;
      break;
    }

    // =========================================================================
    // 18. SCISSOR JACK (Screw-driven diamond pantograph pressing top & bottom!)
    // =========================================================================
    case 'sw-scissor-jack': {
      const u = phase * 0.72;
      const expand = 0.5 - 0.5 * Math.cos(u * Math.PI * 2); // 0 = flat center smash, 1 = flush top & bottom wall smash!
      cyclePeak = Math.max(Math.pow(expand, 8), Math.pow(1 - expand, 8));

      const halfU = u * 2;
      const frac = ((halfU % 1) + 1) % 1;
      if (frac > 0.46 && frac < 0.54) {
        slamTriggers.push({ key: Math.floor(halfU), x: 0, y: Math.floor(halfU) % 2 === 0 ? -R * 0.86 : 0, intensity: 0.9 });
      }

      const armLen = R * 0.9;
      // Reaches ±0.88*R at top/bottom to seal flush against rounded-box wall (0.93*R) with thick pad (0.05*R)!
      const halfH = R * 0.04 + expand * (R * 0.81);
      const halfW = Math.sqrt(Math.max(400, armLen * armLen - halfH * halfH));
      const padW = R * 0.68;
      const thick = R * 0.052;

      const topY = -halfH;
      const botY = halfH;

      // Top & bottom crushing saddle plates
      segments.push(
        { ax: -padW, ay: topY - thick, bx: padW, by: topY - thick, radius: thick, bodyId: 'sw_sj_top', isMoving: true },
        { ax: -padW, ay: botY + thick, bx: padW, by: botY + thick, radius: thick, bodyId: 'sw_sj_bot', isMoving: true },
        // 4 Pantograph articulated scissor arms
        { ax: -halfW, ay: 0, bx: 0, by: topY, radius: R * 0.036, bodyId: 'sw_sj_tl', isMoving: true },
        { ax: halfW, ay: 0, bx: 0, by: topY, radius: R * 0.036, bodyId: 'sw_sj_tr', isMoving: true },
        { ax: -halfW, ay: 0, bx: 0, by: botY, radius: R * 0.036, bodyId: 'sw_sj_bl', isMoving: true },
        { ax: halfW, ay: 0, bx: 0, by: botY, radius: R * 0.036, bodyId: 'sw_sj_br', isMoving: true }
      );

      vents.push(
        { x: -R * 0.64, y: -R * 0.5, dirX: 0.5, dirY: 0.86, spread: 0.8 },
        { x: R * 0.64, y: -R * 0.5, dirX: -0.5, dirY: 0.86, spread: 0.8 },
        { x: -R * 0.64, y: R * 0.5, dirX: 0.5, dirY: -0.86, spread: 0.8 },
        { x: R * 0.64, y: R * 0.5, dirX: -0.5, dirY: -0.86, spread: 0.8 }
      );
      solidArea = R * R * 0.24;

      if (includeVisuals) {
        // Central threaded acme lead-screw bar!
        rails.push({ x1: -R * 0.92, y1: 0, x2: R * 0.92, y2: 0, width: 11 });
        plates.push(
          { bodyId: 'sw_sj_tl', points: beamPoly(-halfW, 0, 0, topY, R * 0.042), tint: 'secondary' },
          { bodyId: 'sw_sj_tr', points: beamPoly(halfW, 0, 0, topY, R * 0.042), tint: 'secondary' },
          { bodyId: 'sw_sj_bl', points: beamPoly(-halfW, 0, 0, botY, R * 0.042), tint: 'secondary' },
          { bodyId: 'sw_sj_br', points: beamPoly(halfW, 0, 0, botY, R * 0.042), tint: 'secondary' },
          {
            bodyId: 'sw_sj_top',
            points: beamPoly(-padW, topY - thick, padW, topY - thick, thick * 1.15),
            strikerEdgeIndices: [2],
            hazardEdgeIndices: [0],
            bolts: [{ x: -padW * 0.72, y: topY - thick }, { x: padW * 0.72, y: topY - thick }],
            label: 'JACK-TOP',
            tint: 'primary',
          },
          {
            bodyId: 'sw_sj_bot',
            points: beamPoly(-padW, botY + thick, padW, botY + thick, thick * 1.15),
            strikerEdgeIndices: [0],
            hazardEdgeIndices: [2],
            bolts: [{ x: -padW * 0.72, y: botY + thick }, { x: padW * 0.72, y: botY + thick }],
            label: 'JACK-BOT',
            tint: 'primary',
          }
        );
        pivots.push(
          { x: -halfW, y: 0, radius: R * 0.075, angle: u * 6, style: 'bearing' },
          { x: halfW, y: 0, radius: R * 0.075, angle: -u * 6, style: 'bearing' },
          { x: 0, y: topY, radius: R * 0.065, angle: 0, style: 'pin' },
          { x: 0, y: botY, radius: R * 0.065, angle: 0, style: 'pin' }
        );
      }
      break;
    }
  }

  return {
    segments,
    plates,
    arcs,
    pistons,
    gears,
    hoses,
    rails,
    pivots,
    vents,
    solidArea,
    slamTriggers,
    cyclePeak,
  };
}
