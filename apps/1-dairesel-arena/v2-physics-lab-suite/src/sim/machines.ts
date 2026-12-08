import { evaluateSplitworksPose } from './splitworksMachines';
import {
  ArcBodyVisual,
  CapsuleSegment,
  EjectionVent,
  GearVisual,
  GuideRailVisual,
  HoseVisual,
  MachineFrame,
  MachineId,
  PistonVisual,
  PivotCapVisual,
  PolygonPlateVisual,
  SplitworksMachineId,
  Vec2,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeInQuart(t: number): number {
  return t * t * t * t;
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/** Heavy hydraulic press profile: fast snapping strike, locked hold, slow heavy return */
function hydraulicStroke(u: number, strikeEnd = 0.28, holdEnd = 0.4, returnEnd = 0.9): number {
  const t = ((u % 1) + 1) % 1;
  if (t < strikeEnd) {
    const p = t / strikeEnd;
    return easeInQuart(p);
  }
  if (t < holdEnd) {
    return 1.0;
  }
  if (t < returnEnd) {
    const p = (t - holdEnd) / (returnEnd - holdEnd);
    return 1.0 - easeInOutCubic(p);
  }
  return 0.0;
}

/** Add capsule segments approximating a circular arc */
function addArcSegments(
  out: RawSeg[],
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  segRadius: number,
  bodyId: string,
  steps = 12,
  isMoving = true,
  zone: CapsuleSegment['zone'] = 'main'
) {
  let prevX = cx + Math.cos(startAngle) * radius;
  let prevY = cy + Math.sin(startAngle) * radius;
  for (let i = 1; i <= steps; i++) {
    const a = startAngle + ((endAngle - startAngle) * i) / steps;
    const nx = cx + Math.cos(a) * radius;
    const ny = cy + Math.sin(a) * radius;
    out.push({ ax: prevX, ay: prevY, bx: nx, by: ny, radius: segRadius, bodyId, isMoving, zone });
    prevX = nx;
    prevY = ny;
  }
}

interface RawSeg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  bodyId: string;
  isMoving: boolean;
  zone?: CapsuleSegment['zone'];
}

interface RawPose {
  segments: RawSeg[];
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

function rotPt(x: number, y: number, a: number, ox = 0, oy = 0): Vec2 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: ox + x * c - y * s, y: oy + x * s + y * c };
}

/** Helper to create a bolt-studded rectangular beam polygon */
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

function evaluatePose(id: MachineId, phase: number, R: number, includeVisuals: boolean): RawPose {
  if (id.startsWith('sw-')) {
    return evaluateSplitworksPose(id as SplitworksMachineId, phase, R, includeVisuals);
  }
  const segments: RawSeg[] = [];
  const plates: PolygonPlateVisual[] = [];
  const arcs: ArcBodyVisual[] = [];
  const pistons: PistonVisual[] = [];
  const gears: GearVisual[] = [];
  const hoses: HoseVisual[] = [];
  const rails: GuideRailVisual[] = [];
  const pivots: PivotCapVisual[] = [];
  const vents: EjectionVent[] = [];
  const slamTriggers: { key: number; x: number; y: number; intensity: number }[] = [];
  let solidArea = 0;
  let cyclePeak = 0;

  switch (id) {
    // =========================================================================
    // 1. C-PRESS: Two heavy C-shaped hydraulic rams slam flush in the middle
    // =========================================================================
    case 'c-press': {
      const u = phase * 0.58;
      const stroke = hydraulicStroke(u, 0.26, 0.38, 0.86);
      cyclePeak = stroke;
      const cycleIdx = Math.floor(u);
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.24 && frac <= 0.29) {
        slamTriggers.push({ key: cycleIdx, x: 0, y: 0, intensity: 1.0 });
      }

      const openFaceX = R * 0.56;
      const backThick = R * 0.13;
      const segR = R * 0.055;
      // Inner crushing face goes from ±openFaceX down to ±1.5px (zero gap!)
      const faceX = openFaceX * (1 - stroke) + 1.5;

      // Wide interlocking C-jaws: Left lips sit just outside Right lips so they telescope into a sealed cavity!
      const hL = R * 0.54;
      const hR = R * 0.445;
      const lipT = R * 0.042;
      const lipLen = R * 0.36;

      const lx = -faceX;
      const rx = faceX;

      // Left C segments
      segments.push(
        { ax: lx - segR, ay: -hL, bx: lx - segR, by: hL, radius: segR, bodyId: 'c_left', isMoving: true },
        { ax: lx - segR, ay: -hL, bx: lx + lipLen * (1 - stroke * 0.38), by: -hL, radius: lipT, bodyId: 'c_left', isMoving: true },
        { ax: lx - segR, ay: hL, bx: lx + lipLen * (1 - stroke * 0.38), by: hL, radius: lipT, bodyId: 'c_left', isMoving: true }
      );
      // Right C segments
      segments.push(
        { ax: rx + segR, ay: -hR, bx: rx + segR, by: hR, radius: segR, bodyId: 'c_right', isMoving: true },
        { ax: rx + segR, ay: -hR, bx: rx - lipLen * (1 - stroke * 0.38), by: -hR, radius: lipT, bodyId: 'c_right', isMoving: true },
        { ax: rx + segR, ay: hR, bx: rx - lipLen * (1 - stroke * 0.38), by: hR, radius: lipT, bodyId: 'c_right', isMoving: true }
      );

      // Ejection vents behind left & right C-ram backplates sweeping out around top & bottom
      const ventLX = Math.max(-R * 0.72, lx - backThick - R * 0.16);
      const ventRX = Math.min(R * 0.72, rx + backThick + R * 0.16);
      vents.push(
        { x: ventLX, y: -R * 0.24, dirX: -0.5, dirY: -0.86, spread: 0.55 },
        { x: ventLX, y: R * 0.24, dirX: -0.5, dirY: 0.86, spread: 0.55 },
        { x: ventRX, y: -R * 0.24, dirX: 0.5, dirY: -0.86, spread: 0.55 },
        { x: ventRX, y: R * 0.24, dirX: 0.5, dirY: 0.86, spread: 0.55 }
      );

      solidArea = R * R * 0.21;

      if (includeVisuals) {
        const lTip = lx + lipLen * (1 - stroke * 0.38);
        const rTip = rx - lipLen * (1 - stroke * 0.38);
        const lBack = lx - backThick;
        const rBack = rx + backThick;

        // Horizontal slide rails faintly visible in background
        rails.push(
          { x1: -R * 0.96, y1: -R * 0.12, x2: R * 0.96, y2: -R * 0.12, width: 7 },
          { x1: -R * 0.96, y1: R * 0.12, x2: R * 0.96, y2: R * 0.12, width: 7 }
        );

        // External heavy hydraulic pistons driving left & right rams
        pistons.push(
          { baseX: -R * 1.48, baseY: 0, headX: lBack + 4, headY: 0, barrelRadius: R * 0.15, rodRadius: R * 0.068, barrelLength: R * 0.56, ribs: 4, hasFlange: true },
          { baseX: R * 1.48, baseY: 0, headX: rBack - 4, headY: 0, barrelRadius: R * 0.15, rodRadius: R * 0.068, barrelLength: R * 0.56, ribs: 4, hasFlange: true }
        );

        // Flexing braided hydraulic hoses
        hoses.push(
          { x1: -R * 1.38, y1: -R * 0.14, x2: -R * 1.02, y2: -R * 0.48, sag: 28, width: 6, layer: 'back' },
          { x1: -R * 1.38, y1: R * 0.14, x2: -R * 1.02, y2: R * 0.48, sag: 32, width: 5, layer: 'back' },
          { x1: R * 1.38, y1: -R * 0.14, x2: R * 1.02, y2: -R * 0.48, sag: 28, width: 6, layer: 'back' },
          { x1: R * 1.38, y1: R * 0.14, x2: R * 1.02, y2: R * 0.48, sag: 32, width: 5, layer: 'back' }
        );

        // Left C-jaw forged plate
        plates.push({
          bodyId: 'c_left',
          points: [
            { x: lBack, y: -hL - lipT },
            { x: lTip, y: -hL - lipT },
            { x: lTip + 4, y: -hL + lipT * 0.2 },
            { x: lTip - 6, y: -hL + lipT },
            { x: lx, y: -hL + lipT },
            { x: lx, y: hL - lipT },
            { x: lTip - 6, y: hL - lipT },
            { x: lTip + 4, y: hL - lipT * 0.2 },
            { x: lTip, y: hL + lipT },
            { x: lBack, y: hL + lipT },
            { x: lBack - 10, y: hL * 0.55 },
            { x: lBack - 10, y: -hL * 0.55 },
          ],
          strikerEdgeIndices: [4],
          hazardEdgeIndices: [0, 8],
          bolts: [
            { x: lBack + backThick * 0.45, y: -hL },
            { x: lBack + backThick * 0.45, y: -hL * 0.42 },
            { x: lBack + backThick * 0.45, y: 0 },
            { x: lBack + backThick * 0.45, y: hL * 0.42 },
            { x: lBack + backThick * 0.45, y: hL },
          ],
          label: '400T-L',
          tint: 'primary',
        });

        // Right C-jaw forged plate
        plates.push({
          bodyId: 'c_right',
          points: [
            { x: rBack, y: -hR - lipT },
            { x: rTip, y: -hR - lipT },
            { x: rTip - 4, y: -hR + lipT * 0.2 },
            { x: rTip + 6, y: -hR + lipT },
            { x: rx, y: -hR + lipT },
            { x: rx, y: hR - lipT },
            { x: rTip + 6, y: hR - lipT },
            { x: rTip - 4, y: hR - lipT * 0.2 },
            { x: rTip, y: hR + lipT },
            { x: rBack, y: hR + lipT },
            { x: rBack + 10, y: hR * 0.55 },
            { x: rBack + 10, y: -hR * 0.55 },
          ],
          strikerEdgeIndices: [4],
          hazardEdgeIndices: [0, 8],
          bolts: [
            { x: rBack - backThick * 0.45, y: -hR },
            { x: rBack - backThick * 0.45, y: -hR * 0.38 },
            { x: rBack - backThick * 0.45, y: 0 },
            { x: rBack - backThick * 0.45, y: hR * 0.38 },
            { x: rBack - backThick * 0.45, y: hR },
          ],
          label: '400T-R',
          tint: 'primary',
        });
      }
      break;
    }

    // =========================================================================
    // 2. QUAD SMASH: 4 diagonal plates close together into a shrinking diamond
    // =========================================================================
    case 'quad-smash': {
      const u = phase * 0.4;
      const stroke = hydraulicStroke(u, 0.28, 0.4, 0.88);
      cyclePeak = stroke;
      const cycleIdx = Math.floor(u);
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.27 && frac <= 0.32) {
        slamTriggers.push({ key: cycleIdx, x: 0, y: 0, intensity: 1.0 });
      }

      const openDist = R * 0.62;
      const faceDist = openDist * (1 - stroke) + 2;
      const halfSpan = R * 0.44;
      const thick = R * 0.1;
      const segR = thick * 0.48;

      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      angles.forEach((ang, i) => {
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const tx = -sa;
        const ty = ca;
        const cx = ca * (faceDist + segR);
        const cy = sa * (faceDist + segR);
        const ax = cx - tx * halfSpan;
        const ay = cy - ty * halfSpan;
        const bx = cx + tx * halfSpan;
        const by = cy + ty * halfSpan;
        segments.push({ ax, ay, bx, by, radius: segR, bodyId: `quad_${i}`, isMoving: true });

        if (includeVisuals) {
          const backX = ca * (faceDist + thick);
          const backY = sa * (faceDist + thick);
          const fX = ca * faceDist;
          const fY = sa * faceDist;
          const outerSpan = halfSpan * 0.88;

          pistons.push({
            baseX: ca * R * 1.46,
            baseY: sa * R * 1.46,
            headX: backX,
            headY: backY,
            barrelRadius: R * 0.11,
            rodRadius: R * 0.052,
            barrelLength: R * 0.48,
            ribs: 3,
            hasFlange: true,
          });

          const nextAng = ang + 0.34;
          hoses.push({
            x1: ca * R * 1.32,
            y1: sa * R * 1.32,
            x2: Math.cos(nextAng) * R * 1.12,
            y2: Math.sin(nextAng) * R * 1.12,
            sag: 22,
            width: 5,
            layer: 'back',
          });

          plates.push({
            bodyId: `quad_${i}`,
            points: [
              { x: fX - tx * halfSpan, y: fY - ty * halfSpan },
              { x: fX + tx * halfSpan, y: fY + ty * halfSpan },
              { x: backX + tx * outerSpan, y: backY + ty * outerSpan },
              { x: backX - tx * outerSpan, y: backY - ty * outerSpan },
            ],
            strikerEdgeIndices: [0],
            hazardEdgeIndices: [2],
            bolts: [
              { x: cx - tx * halfSpan * 0.65, y: cy - ty * halfSpan * 0.65 },
              { x: cx, y: cy },
              { x: cx + tx * halfSpan * 0.65, y: cy + ty * halfSpan * 0.65 },
            ],
            tint: i % 2 === 0 ? 'primary' : 'secondary',
          });
        }
      });

      // Copies shoot out of the 4 cardinal gaps: up, down, left, right
      vents.push(
        { x: 0, y: -R * 0.68, dirX: 0, dirY: -1, spread: 0.7 },
        { x: 0, y: R * 0.68, dirX: 0, dirY: 1, spread: 0.7 },
        { x: -R * 0.68, y: 0, dirX: -1, dirY: 0, spread: 0.7 },
        { x: R * 0.68, y: 0, dirX: 1, dirY: 0, spread: 0.7 }
      );

      solidArea = R * R * 0.24;
      break;
    }

    // =========================================================================
    // 3. PIPE & FORK: Vertical cylindrical plunger slides deep inside lower C-fork
    // =========================================================================
    case 'pipe-and-fork': {
      const u = phase * 0.58;
      const stroke = hydraulicStroke(u, 0.26, 0.38, 0.86);
      cyclePeak = stroke;
      const cycleIdx = Math.floor(u);
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.25 && frac <= 0.3) {
        slamTriggers.push({ key: cycleIdx, x: 0, y: R * 0.42, intensity: 1.0 });
      }

      const forkInnerW = R * 0.39;
      const tineThick = R * 0.05;
      const forkFloorY = R * 0.46;
      const forkTopY = -R * 0.1;
      const flareX = forkInnerW + R * 0.18;
      const flareY = forkTopY - R * 0.16;

      // Static lower C-shaped fork with flared funnel lips
      segments.push(
        // Base floor
        { ax: -forkInnerW - tineThick, ay: forkFloorY + tineThick, bx: forkInnerW + tineThick, by: forkFloorY + tineThick, radius: tineThick, bodyId: 'fork', isMoving: false },
        // Left tine
        { ax: -forkInnerW - tineThick, ay: forkFloorY + tineThick, bx: -forkInnerW - tineThick, by: forkTopY, radius: tineThick, bodyId: 'fork', isMoving: false },
        // Left funnel flare
        { ax: -forkInnerW - tineThick, ay: forkTopY, bx: -flareX - tineThick * 0.5, by: flareY, radius: tineThick * 0.85, bodyId: 'fork', isMoving: false },
        // Right tine
        { ax: forkInnerW + tineThick, ay: forkFloorY + tineThick, bx: forkInnerW + tineThick, by: forkTopY, radius: tineThick, bodyId: 'fork', isMoving: false },
        // Right funnel flare
        { ax: forkInnerW + tineThick, ay: forkTopY, bx: flareX + tineThick * 0.5, by: flareY, radius: tineThick * 0.85, bodyId: 'fork', isMoving: false }
      );

      // Moving upper plunger pipe slides deep right inside the fork!
      const pipeR = forkInnerW - 3.5;
      const tipOpenY = -R * 0.68;
      const tipClosedY = forkFloorY - 1.5;
      const tipY = tipOpenY + (tipClosedY - tipOpenY) * stroke;
      const pipeTopY = tipY - R * 0.92;

      segments.push(
        // Plunger flat bottom face
        { ax: -pipeR + 10, ay: tipY - 10, bx: pipeR - 10, by: tipY - 10, radius: 10, bodyId: 'pipe', isMoving: true },
        // Plunger shaft walls
        { ax: -pipeR + 8, ay: pipeTopY, bx: -pipeR + 8, by: tipY - 10, radius: 8, bodyId: 'pipe', isMoving: true },
        { ax: pipeR - 8, ay: pipeTopY, bx: pipeR - 8, by: tipY - 10, radius: 8, bodyId: 'pipe', isMoving: true }
      );

      // Copies shoot out from behind the fork base and circulate briskly back across the upper mouth!
      vents.push(
        { x: -R * 0.58, y: R * 0.22, dirX: -0.32, dirY: -0.95, spread: 0.55, speedBoost: 1.15 },
        { x: R * 0.58, y: R * 0.22, dirX: 0.32, dirY: -0.95, spread: 0.55, speedBoost: 1.15 },
        { x: -R * 0.34, y: R * 0.72, dirX: -0.82, dirY: -0.57, spread: 0.5, speedBoost: 1.15 },
        { x: R * 0.34, y: R * 0.72, dirX: 0.82, dirY: -0.57, spread: 0.5, speedBoost: 1.15 }
      );

      solidArea = R * R * 0.25;

      if (includeVisuals) {
        // Overhead twin guide rods + massive vertical hydraulic cylinder
        rails.push(
          { x1: -pipeR - 18, y1: -R * 1.38, x2: -pipeR - 18, y2: -R * 0.25, width: 6 },
          { x1: pipeR + 18, y1: -R * 1.38, x2: pipeR + 18, y2: -R * 0.25, width: 6 }
        );
        pistons.push({
          baseX: 0,
          baseY: -R * 1.5,
          headX: 0,
          headY: tipY - R * 0.45,
          barrelRadius: R * 0.16,
          rodRadius: pipeR * 0.58,
          barrelLength: R * 0.58,
          ribs: 5,
          hasFlange: true,
        });
        hoses.push(
          { x1: -R * 0.16, y1: -R * 1.38, x2: -R * 0.62, y2: -R * 0.96, sag: 30, width: 6, layer: 'back' },
          { x1: R * 0.16, y1: -R * 1.38, x2: R * 0.62, y2: -R * 0.96, sag: 30, width: 6, layer: 'back' }
        );

        // Lower bolted fork mounting pedestal
        plates.push({
          bodyId: 'fork_base',
          points: [
            { x: -R * 0.18, y: forkFloorY + tineThick * 1.7 },
            { x: R * 0.18, y: forkFloorY + tineThick * 1.7 },
            { x: R * 0.26, y: R * 1.04 },
            { x: -R * 0.26, y: R * 1.04 },
          ],
          bolts: [
            { x: -R * 0.15, y: R * 0.86 },
            { x: R * 0.15, y: R * 0.86 },
          ],
          tint: 'dark',
          layer: 'back',
        });

        // Forged C-Fork body
        const ow = forkInnerW + tineThick * 2;
        const botY = forkFloorY + tineThick * 2;
        plates.push({
          bodyId: 'fork',
          points: [
            { x: -flareX - tineThick * 1.1, y: flareY - 4 },
            { x: -flareX + tineThick * 0.35, y: flareY - 4 },
            { x: -forkInnerW, y: forkTopY },
            { x: -forkInnerW, y: forkFloorY },
            { x: forkInnerW, y: forkFloorY },
            { x: forkInnerW, y: forkTopY },
            { x: flareX - tineThick * 0.35, y: flareY - 4 },
            { x: flareX + tineThick * 1.1, y: flareY - 4 },
            { x: ow, y: forkTopY + 8 },
            { x: ow, y: botY },
            { x: -ow, y: botY },
            { x: -ow, y: forkTopY + 8 },
          ],
          strikerEdgeIndices: [3],
          hazardEdgeIndices: [9],
          bolts: [
            { x: -forkInnerW - tineThick, y: forkTopY + R * 0.12 },
            { x: -forkInnerW - tineThick, y: forkFloorY },
            { x: 0, y: forkFloorY + tineThick },
            { x: forkInnerW + tineThick, y: forkFloorY },
            { x: forkInnerW + tineThick, y: forkTopY + R * 0.12 },
          ],
          tint: 'secondary',
        });

        // Cylindrical hardened plunger pipe
        plates.push({
          bodyId: 'pipe',
          points: [
            { x: -pipeR, y: pipeTopY },
            { x: pipeR, y: pipeTopY },
            { x: pipeR, y: tipY - 8 },
            { x: pipeR - 6, y: tipY },
            { x: -pipeR + 6, y: tipY },
            { x: -pipeR, y: tipY - 8 },
          ],
          strikerEdgeIndices: [3],
          hazardEdgeIndices: [],
          bolts: [
            { x: -pipeR * 0.55, y: tipY - R * 0.14 },
            { x: pipeR * 0.55, y: tipY - R * 0.14 },
            { x: -pipeR * 0.55, y: tipY - R * 0.34 },
            { x: pipeR * 0.55, y: tipY - R * 0.34 },
          ],
          label: 'Ø120',
          tint: 'chrome',
        });

        // Hazard collar near plunger tip
        plates.push({
          bodyId: 'pipe_collar',
          points: [
            { x: -pipeR - 3, y: tipY - R * 0.25 },
            { x: pipeR + 3, y: tipY - R * 0.25 },
            { x: pipeR + 3, y: tipY - R * 0.19 },
            { x: -pipeR - 3, y: tipY - R * 0.19 },
          ],
          hazardEdgeIndices: [0, 2],
          tint: 'primary',
        });
      }
      break;
    }

    // =========================================================================
    // 4. REVOLVER: 5 fixed radial sticks + 1 spinning L-shaped hammer arm
    // =========================================================================
    case 'revolver': {
      const stickCount = 5;
      const hubR = R * 0.16;
      const stickEnd = R * 0.88;
      const stickR = R * 0.036;
      const armAngle = phase * 1.45 - Math.PI * 0.5;

      // 5 fixed sticks fanning from central hub
      for (let i = 0; i < stickCount; i++) {
        const a = -Math.PI * 0.5 + (i / stickCount) * Math.PI * 2;
        const ax = Math.cos(a) * hubR;
        const ay = Math.sin(a) * hubR;
        const bx = Math.cos(a) * stickEnd;
        const by = Math.sin(a) * stickEnd;
        segments.push({ ax, ay, bx, by, radius: stickR, bodyId: `rev_stick_${i}`, isMoving: false });

        // Detect crossing slam (5x per turn!)
        const rel = ((((armAngle - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
        if (rel < 0.08) {
          const turn = Math.floor((armAngle + Math.PI * 0.5) / ((Math.PI * 2) / stickCount));
          slamTriggers.push({
            key: turn * 10 + i,
            x: Math.cos(a) * R * 0.52,
            y: Math.sin(a) * R * 0.52,
            intensity: 0.72,
          });
          cyclePeak = Math.max(cyclePeak, 1 - rel / 0.08);
        }

        if (includeVisuals) {
          const bp = beamPoly(ax, ay, bx, by, stickR);
          plates.push({
            bodyId: `rev_stick_${i}`,
            points: bp,
            strikerEdgeIndices: [2],
            bolts: [
              { x: Math.cos(a) * R * 0.34, y: Math.sin(a) * R * 0.34 },
              { x: Math.cos(a) * R * 0.76, y: Math.sin(a) * R * 0.76 },
            ],
            tint: 'dark',
            layer: 'back',
          });
          pivots.push({ x: bx, y: by, radius: stickR * 0.85, angle: a, style: 'pin' });
        }
      }

      // Central circular hub collider (small octagon segments approximated by radial capsule)
      addArcSegments(segments, 0, 0, hubR * 0.75, 0, Math.PI * 2, hubR * 0.25, 'rev_hub', 8, false);

      // Spinning heavy L-shaped hammer arm
      const armLen = R * 0.89;
      const armR = R * 0.048;
      const footLen = R * 0.26;
      const tipX = Math.cos(armAngle) * armLen;
      const tipY = Math.sin(armAngle) * armLen;
      const footAngle = armAngle + Math.PI * 0.56; // curls forward slightly inward to trap balls against sticks!
      const footX = tipX + Math.cos(footAngle) * footLen;
      const footY = tipY + Math.sin(footAngle) * footLen;

      segments.push(
        { ax: Math.cos(armAngle) * hubR, ay: Math.sin(armAngle) * hubR, bx: tipX, by: tipY, radius: armR, bodyId: 'rev_arm', isMoving: true },
        { ax: tipX, ay: tipY, bx: footX, by: footY, radius: armR * 0.85, bodyId: 'rev_arm', isMoving: true }
      );

      // Copies shoot out right behind the spinning arm
      const trailA = armAngle - 0.42;
      const tangX = -Math.sin(trailA);
      const tangY = Math.cos(trailA);
      vents.push(
        { x: Math.cos(trailA) * R * 0.42, y: Math.sin(trailA) * R * 0.42, dirX: -tangX, dirY: -tangY, spread: 0.5 },
        { x: Math.cos(trailA) * R * 0.65, y: Math.sin(trailA) * R * 0.65, dirX: -tangX, dirY: -tangY, spread: 0.5 },
        { x: Math.cos(trailA - 0.15) * R * 0.78, y: Math.sin(trailA - 0.15) * R * 0.78, dirX: -tangX, dirY: -tangY, spread: 0.5 }
      );

      solidArea = R * R * 0.2;

      if (includeVisuals) {
        gears.push(
          { x: 0, y: 0, radius: hubR * 1.48, teeth: 18, angle: armAngle * 1.0, tone: 'bronze', spokes: 5, layer: 'back' },
          { x: 0, y: 0, radius: hubR * 0.92, teeth: 10, angle: -armAngle * 1.8, tone: 'steel', layer: 'front' }
        );
        const shank = beamPoly(0, 0, tipX, tipY, armR * 1.05);
        plates.push({
          bodyId: 'rev_arm',
          points: shank,
          strikerEdgeIndices: [0],
          hazardEdgeIndices: [2],
          bolts: [
            { x: Math.cos(armAngle) * R * 0.36, y: Math.sin(armAngle) * R * 0.36 },
            { x: Math.cos(armAngle) * R * 0.58, y: Math.sin(armAngle) * R * 0.58 },
            { x: Math.cos(armAngle) * R * 0.8, y: Math.sin(armAngle) * R * 0.8 },
          ],
          tint: 'primary',
          layer: 'front',
        });
        plates.push({
          bodyId: 'rev_arm_foot',
          points: beamPoly(tipX, tipY, footX, footY, armR * 0.88),
          strikerEdgeIndices: [0],
          tint: 'primary',
          layer: 'front',
        });
        pivots.push({
          x: 0,
          y: 0,
          radius: hubR * 0.58,
          angle: armAngle,
          bolts: 6,
          ledColor: cyclePeak > 0.3 ? '#f59e0b' : '#22c55e',
          style: 'hub',
        });
      }
      break;
    }

    // =========================================================================
    // 5. CHEVRONS: Two opposing sideways V-shapes sweep and cross each other
    // =========================================================================
    case 'chevrons': {
      const u = phase * 0.62;
      // Full-stroke concave crossing: '<' from left meets '>' from right to close an exact central diamond AND slam into both walls!
      const wave = Math.sin(u * Math.PI * 2);
      cyclePeak = Math.max(Math.pow(1 - Math.abs(wave), 4), Math.pow(Math.abs(wave), 8));
      const quarterTurn = Math.floor(u * 4);
      const frac = ((u * 4) % 1 + 1) % 1;
      if (frac > 0.46 && frac < 0.54) {
        slamTriggers.push({ key: quarterTurn, x: wave * R * 0.45, y: 0, intensity: 0.85 });
      }

      const travel = R * 0.78;
      const lx = wave * travel;
      const rx = -wave * travel;
      // Steep industrial die V-angle so opposing normals strictly satisfy true pinch dot < -0.78!
      const vDepth = R * 0.3;
      const vHalfH = R * 0.94;
      const bladeR = R * 0.052;

      // Concave Left chevron '<' (opening RIGHT toward center, closing a sealed diamond pocket with '>'!)
      const lApex = { x: lx - vDepth * 0.5, y: 0 };
      const lTop = { x: lx + vDepth * 0.5, y: -vHalfH };
      const lBot = { x: lx + vDepth * 0.5, y: vHalfH };
      segments.push(
        { ax: lTop.x, ay: lTop.y, bx: lApex.x, by: lApex.y, radius: bladeR, bodyId: 'chev_left', isMoving: true },
        { ax: lApex.x, ay: lApex.y, bx: lBot.x, by: lBot.y, radius: bladeR, bodyId: 'chev_left', isMoving: true }
      );

      // Concave Right chevron '>' (opening LEFT toward center!)
      const rApex = { x: rx + vDepth * 0.5, y: 0 };
      const rTop = { x: rx - vDepth * 0.5, y: -vHalfH };
      const rBot = { x: rx - vDepth * 0.5, y: vHalfH };
      segments.push(
        { ax: rTop.x, ay: rTop.y, bx: rApex.x, by: rApex.y, radius: bladeR, bodyId: 'chev_right', isMoving: true },
        { ax: rApex.x, ay: rApex.y, bx: rBot.x, by: rBot.y, radius: bladeR, bodyId: 'chev_right', isMoving: true }
      );

      // Copies fire up & down out of the crossing V-notches
      vents.push(
        { x: 0, y: -R * 0.62, dirX: 0, dirY: 1, spread: 0.9 },
        { x: 0, y: R * 0.62, dirX: 0, dirY: -1, spread: 0.9 },
        { x: -R * 0.42, y: 0, dirX: 1, dirY: 0, spread: 1.1 },
        { x: R * 0.42, y: 0, dirX: -1, dirY: 0, spread: 1.1 }
      );

      solidArea = R * R * 0.2;

      if (includeVisuals) {
        const lCar = clamp((lTop.x + R * 0.88) / (R * 1.76), 0.05, 0.95);
        const rCar = clamp((rTop.x + R * 0.88) / (R * 1.76), 0.05, 0.95);
        rails.push(
          { x1: -R * 0.98, y1: -vHalfH * 0.88, x2: R * 0.98, y2: -vHalfH * 0.88, width: 10, carriagePositions: [lCar, rCar] },
          { x1: -R * 0.98, y1: vHalfH * 0.88, x2: R * 0.98, y2: vHalfH * 0.88, width: 10, carriagePositions: [lCar, rCar] }
        );
        pistons.push(
          { baseX: -R * 1.48, baseY: 0, headX: lApex.x, headY: 0, barrelRadius: R * 0.095, rodRadius: R * 0.044, barrelLength: R * 0.48, ribs: 3, hasFlange: true },
          { baseX: R * 1.48, baseY: 0, headX: rApex.x, headY: 0, barrelRadius: R * 0.095, rodRadius: R * 0.044, barrelLength: R * 0.48, ribs: 3, hasFlange: true }
        );

        const mkChev = (top: Vec2, apex: Vec2, bot: Vec2, dir: number, idStr: string, tint: 'primary' | 'secondary') => {
          const bw = bladeR * 2.1;
          plates.push({
            bodyId: idStr,
            points: [
              { x: top.x - dir * bw, y: top.y },
              { x: top.x + dir * bw * 0.45, y: top.y },
              { x: apex.x + dir * bw * 0.6, y: apex.y },
              { x: bot.x + dir * bw * 0.45, y: bot.y },
              { x: bot.x - dir * bw, y: bot.y },
              { x: apex.x - dir * bw, y: apex.y },
            ],
            strikerEdgeIndices: [1, 2],
            hazardEdgeIndices: [4, 5],
            bolts: [
              { x: (top.x + apex.x) * 0.5 - dir * bw * 0.2, y: top.y * 0.5 },
              { x: apex.x - dir * bw * 0.2, y: 0 },
              { x: (bot.x + apex.x) * 0.5 - dir * bw * 0.2, y: bot.y * 0.5 },
            ],
            tint,
          });
        };
        mkChev(lTop, lApex, lBot, 1, 'chev_left', 'primary');
        mkChev(rTop, rApex, rBot, -1, 'chev_right', 'secondary');
      }
      break;
    }

    // =========================================================================
    // 6. THE HAWK: Hinged articulated L-rams scoop balls into a sealed box & smash!
    // =========================================================================
    case 'the-hawk': {
      const u = phase * 0.44;
      const t = ((u % 1) + 1) % 1;
      const cycleIdx = Math.floor(u);

      // 0..0.34: wide scoop swing in & fold hinged legs into a sealed box
      // 0.34..0.43: brief menacing sealed lock
      // 0.43..0.57: SLAM inward to zero width!
      // 0.57..0.67: high-pressure hold
      // 0.67..1.00: retract & unfold wings wide
      let ramX = R * 0.64;
      let wingOpen = 1.0;
      if (t < 0.34) {
        const p = easeInOutCubic(t / 0.34);
        ramX = R * (0.64 - 0.14 * p);
        wingOpen = 1.0 - easeOutCubic(p);
      } else if (t < 0.43) {
        ramX = R * 0.5;
        wingOpen = 0;
      } else if (t < 0.57) {
        const p = easeInQuart((t - 0.43) / 0.14);
        ramX = R * 0.5 * (1 - p) + 1.5;
        wingOpen = 0;
        cyclePeak = p;
      } else if (t < 0.67) {
        ramX = 1.5;
        wingOpen = 0;
        cyclePeak = 1.0;
      } else {
        const p = easeInOutCubic((t - 0.67) / 0.33);
        ramX = 1.5 + (R * 0.64 - 1.5) * p;
        wingOpen = easeInCubic(p);
      }

      if (t >= 0.56 && t <= 0.6) {
        slamTriggers.push({ key: cycleIdx, x: 0, y: 0, intensity: 1.0 });
      }

      const hL = R * 0.48;
      const hR = R * 0.385; // Nested heights so hinged horizontal flaps seal zero-gap during slam!
      const segR = R * 0.046;
      const wingLen = R * 0.54;
      const foldAng = wingOpen * 1.15; // opens outward ~66 deg to scoop balls!

      const lx = -ramX;
      const rx = ramX;

      // Left hinged jaw
      const lTopTip = { x: lx + Math.cos(-foldAng) * wingLen, y: -hL + Math.sin(-foldAng) * wingLen };
      const lBotTip = { x: lx + Math.cos(foldAng) * wingLen, y: hL + Math.sin(foldAng) * wingLen };
      segments.push(
        { ax: lx - segR, ay: -hL, bx: lx - segR, by: hL, radius: segR, bodyId: 'hawk_left', isMoving: true },
        { ax: lx - segR * 0.4, ay: -hL, bx: lTopTip.x, by: lTopTip.y, radius: segR * 0.78, bodyId: 'hawk_left', isMoving: true },
        { ax: lx - segR * 0.4, ay: hL, bx: lBotTip.x, by: lBotTip.y, radius: segR * 0.78, bodyId: 'hawk_left', isMoving: true }
      );

      // Right hinged jaw
      const rTopTip = { x: rx - Math.cos(-foldAng) * wingLen, y: -hR + Math.sin(-foldAng) * wingLen };
      const rBotTip = { x: rx - Math.cos(foldAng) * wingLen, y: hR + Math.sin(foldAng) * wingLen };
      segments.push(
        { ax: rx + segR, ay: -hR, bx: rx + segR, by: hR, radius: segR, bodyId: 'hawk_right', isMoving: true },
        { ax: rx + segR * 0.4, ay: -hR, bx: rTopTip.x, by: rTopTip.y, radius: segR * 0.78, bodyId: 'hawk_right', isMoving: true },
        { ax: rx + segR * 0.4, ay: hR, bx: rBotTip.x, by: rBotTip.y, radius: segR * 0.78, bodyId: 'hawk_right', isMoving: true }
      );

      // Copies erupt out of the side relief pockets beside the pressed legs
      vents.push(
        { x: -R * 0.54, y: -R * 0.56, dirX: -0.6, dirY: -0.8, spread: 0.6 },
        { x: R * 0.54, y: -R * 0.56, dirX: 0.6, dirY: -0.8, spread: 0.6 },
        { x: -R * 0.54, y: R * 0.56, dirX: -0.6, dirY: 0.8, spread: 0.6 },
        { x: R * 0.54, y: R * 0.56, dirX: 0.6, dirY: 0.8, spread: 0.6 }
      );

      solidArea = R * R * 0.22;

      if (includeVisuals) {
        // Main heavy horizontal rams
        pistons.push(
          { baseX: -R * 1.48, baseY: 0, headX: lx - segR * 1.8, headY: 0, barrelRadius: R * 0.14, rodRadius: R * 0.06, barrelLength: R * 0.54, ribs: 4, hasFlange: true },
          { baseX: R * 1.48, baseY: 0, headX: rx + segR * 1.8, headY: 0, barrelRadius: R * 0.14, rodRadius: R * 0.06, barrelLength: R * 0.54, ribs: 4, hasFlange: true },
          // Secondary mini excavator linkage actuators folding the wings!
          { baseX: lx - segR * 1.9, baseY: -hL * 0.35, headX: (lx + lTopTip.x) * 0.5, headY: (-hL + lTopTip.y) * 0.5, barrelRadius: 8, rodRadius: 4, barrelLength: 26 },
          { baseX: lx - segR * 1.9, baseY: hL * 0.35, headX: (lx + lBotTip.x) * 0.5, headY: (hL + lBotTip.y) * 0.5, barrelRadius: 8, rodRadius: 4, barrelLength: 26 },
          { baseX: rx + segR * 1.9, baseY: -hR * 0.35, headX: (rx + rTopTip.x) * 0.5, headY: (-hR + rTopTip.y) * 0.5, barrelRadius: 8, rodRadius: 4, barrelLength: 26 },
          { baseX: rx + segR * 1.9, baseY: hR * 0.35, headX: (rx + rBotTip.x) * 0.5, headY: (hR + rBotTip.y) * 0.5, barrelRadius: 8, rodRadius: 4, barrelLength: 26 }
        );
        hoses.push(
          { x1: -R * 1.32, y1: -R * 0.14, x2: -R * 0.98, y2: -R * 0.52, sag: 28, width: 5.5, layer: 'back' },
          { x1: R * 1.32, y1: -R * 0.14, x2: R * 0.98, y2: -R * 0.52, sag: 28, width: 5.5, layer: 'back' }
        );

        // Hinged wing plates
        plates.push(
          { bodyId: 'hawk_left', points: beamPoly(lx - segR * 0.4, -hL, lTopTip.x, lTopTip.y, segR * 0.8), hazardEdgeIndices: [0], tint: 'secondary' },
          { bodyId: 'hawk_left', points: beamPoly(lx - segR * 0.4, hL, lBotTip.x, lBotTip.y, segR * 0.8), hazardEdgeIndices: [2], tint: 'secondary' },
          { bodyId: 'hawk_right', points: beamPoly(rx + segR * 0.4, -hR, rTopTip.x, rTopTip.y, segR * 0.8), hazardEdgeIndices: [2], tint: 'secondary' },
          { bodyId: 'hawk_right', points: beamPoly(rx + segR * 0.4, hR, rBotTip.x, rBotTip.y, segR * 0.8), hazardEdgeIndices: [0], tint: 'secondary' }
        );

        // Main vertical crusher blocks
        plates.push(
          {
            bodyId: 'hawk_left',
            points: beamPoly(lx - segR, -hL - 8, lx - segR, hL + 8, segR * 1.1),
            strikerEdgeIndices: [2],
            bolts: [
              { x: lx - segR, y: -hL * 0.45 },
              { x: lx - segR, y: 0 },
              { x: lx - segR, y: hL * 0.45 },
            ],
            label: 'HAWK-L',
            tint: 'primary',
          },
          {
            bodyId: 'hawk_right',
            points: beamPoly(rx + segR, -hR - 8, rx + segR, hR + 8, segR * 1.1),
            strikerEdgeIndices: [0],
            bolts: [
              { x: rx + segR, y: -hR * 0.45 },
              { x: rx + segR, y: 0 },
              { x: rx + segR, y: hR * 0.45 },
            ],
            label: 'HAWK-R',
            tint: 'primary',
          }
        );

        // Heavy brass hinge pins at all 4 elbows
        pivots.push(
          { x: lx - segR * 0.4, y: -hL, radius: segR * 0.95, angle: -foldAng, style: 'bearing' },
          { x: lx - segR * 0.4, y: hL, radius: segR * 0.95, angle: foldAng, style: 'bearing' },
          { x: rx + segR * 0.4, y: -hR, radius: segR * 0.95, angle: foldAng, style: 'bearing' },
          { x: rx + segR * 0.4, y: hR, radius: segR * 0.95, angle: -foldAng, style: 'bearing' }
        );
      }
      break;
    }

    // =========================================================================
    // 7. HOOK CRUSH: Two S-shaped double hooks spinning in opposite directions
    // =========================================================================
    case 'hook-crush': {
      const angA = phase * 1.3;
      const angB = -phase * 1.3;
      const lobeR = R * 0.44;
      const thick = R * 0.044;
      const sweep = Math.PI * 0.88;

      // S-hook A: two opposing curved lobes joined smoothly at (0,0)
      const cA1 = rotPt(lobeR, 0, angA);
      const cA2 = rotPt(-lobeR, 0, angA);
      addArcSegments(segments, cA1.x, cA1.y, lobeR, angA + Math.PI, angA + Math.PI - sweep, thick, 'hc_a', 11);
      addArcSegments(segments, cA2.x, cA2.y, lobeR, angA, angA - sweep, thick, 'hc_a', 11);

      // S-hook B: mirrored S spinning opposite direction
      const cB1 = rotPt(lobeR, 0, angB);
      const cB2 = rotPt(-lobeR, 0, angB);
      addArcSegments(segments, cB1.x, cB1.y, lobeR, angB + Math.PI, angB + Math.PI + sweep, thick, 'hc_b', 11);
      addArcSegments(segments, cB2.x, cB2.y, lobeR, angB, angB + sweep, thick, 'hc_b', 11);

      // Pocket closes every quarter-turn of angA (every half turn relative!)
      const rel = (((angA * 2) % Math.PI) + Math.PI) % Math.PI;
      if (rel < 0.09) {
        const key = Math.floor((angA * 2) / Math.PI);
        slamTriggers.push({ key, x: 0, y: 0, intensity: 0.78 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(angA * 2)), 6);

      // Copies pour out of the pocket tips
      vents.push(
        { x: Math.cos(angA + 1.57) * R * 0.62, y: Math.sin(angA + 1.57) * R * 0.62, dirX: Math.cos(angA + 1.57), dirY: Math.sin(angA + 1.57), spread: 0.7 },
        { x: Math.cos(angA - 1.57) * R * 0.62, y: Math.sin(angA - 1.57) * R * 0.62, dirX: Math.cos(angA - 1.57), dirY: Math.sin(angA - 1.57), spread: 0.7 }
      );

      solidArea = R * R * 0.2;

      if (includeVisuals) {
        gears.push(
          { x: 0, y: 0, radius: R * 0.21, teeth: 16, angle: angA, tone: 'bronze', spokes: 4, layer: 'back' },
          { x: 0, y: 0, radius: R * 0.14, teeth: 12, angle: angB, tone: 'steel', layer: 'back' }
        );
        arcs.push(
          { cx: cA1.x, cy: cA1.y, radius: lobeR, thickness: thick * 2, startAngle: angA + Math.PI - sweep, endAngle: angA + Math.PI, bodyId: 'hc_a', hazard: true, strikerSide: 'inner', boltsCount: 4, pivotCapStart: true, tint: 'primary' },
          { cx: cA2.x, cy: cA2.y, radius: lobeR, thickness: thick * 2, startAngle: angA - sweep, endAngle: angA, bodyId: 'hc_a', hazard: true, strikerSide: 'inner', boltsCount: 4, pivotCapStart: true, tint: 'primary' },
          { cx: cB1.x, cy: cB1.y, radius: lobeR, thickness: thick * 2, startAngle: angB + Math.PI, endAngle: angB + Math.PI + sweep, bodyId: 'hc_b', strikerSide: 'inner', boltsCount: 4, pivotCapEnd: true, tint: 'secondary' },
          { cx: cB2.x, cy: cB2.y, radius: lobeR, thickness: thick * 2, startAngle: angB, endAngle: angB + sweep, bodyId: 'hc_b', strikerSide: 'inner', boltsCount: 4, pivotCapEnd: true, tint: 'secondary' }
        );
        pivots.push({ x: 0, y: 0, radius: R * 0.1, angle: angA, bolts: 6, ledColor: cyclePeak > 0.5 ? '#f59e0b' : '#22c55e', style: 'hub' });
      }
      break;
    }

    // =========================================================================
    // 8. CORNER HOOKS: 4 half-circle hooks pinned near corners, 3 crush zones!
    // =========================================================================
    case 'corner-hooks': {
      const baseTheta = phase * 1.62;
      const offset = R * 0.58;
      const corners = [
        { x: -offset, y: -offset, dir: 1, off: 0 },
        { x: offset, y: -offset, dir: -1, off: Math.PI },
        { x: offset, y: offset, dir: 1, off: Math.PI },
        { x: -offset, y: offset, dir: -1, off: 0 },
      ];
      // Diameter 2*arcR = 1.04*R > corner-to-center distance (0.82*R), so all 4 hooks deeply cross center & wipe side walls!
      const arcR = R * 0.52;
      const thick = R * 0.044;

      corners.forEach((c, i) => {
        const a = c.dir * baseTheta + c.off;
        // Center of half-circle hook orbits around corner pin by arcR
        const hcx = c.x + Math.cos(a) * arcR;
        const hcy = c.y + Math.sin(a) * arcR;
        const startA = a + Math.PI;
        const endA = startA + c.dir * Math.PI * 1.02;
        const lo = Math.min(startA, endA);
        const hi = Math.max(startA, endA);
        // Tag outer segments for multi-color crush zone detection (center vs wall vs corner)
        addArcSegments(segments, hcx, hcy, arcR, lo, hi, thick, `ch_${i}`, 10, true, 'center');

        if (includeVisuals) {
          gears.push({ x: c.x, y: c.y, radius: R * 0.15, teeth: 12, angle: a, tone: i % 2 === 0 ? 'bronze' : 'steel', layer: 'back' });
          arcs.push({
            cx: hcx,
            cy: hcy,
            radius: arcR,
            thickness: thick * 2,
            startAngle: lo,
            endAngle: hi,
            bodyId: `ch_${i}`,
            hazard: i % 2 === 0,
            strikerSide: 'both',
            boltsCount: 3,
            tint: i % 2 === 0 ? 'primary' : 'secondary',
          });
          pivots.push({ x: c.x, y: c.y, radius: R * 0.085, angle: a, bolts: 4, style: 'turret' });
        }
      });

      const rel = (((baseTheta * 2) % Math.PI) + Math.PI) % Math.PI;
      if (rel < 0.08) {
        slamTriggers.push({ key: Math.floor((baseTheta * 2) / Math.PI), x: 0, y: 0, intensity: 0.72 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(baseTheta * 2)), 5);

      vents.push(
        { x: 0, y: -R * 0.48, dirX: 0, dirY: -1, spread: 1.0 },
        { x: 0, y: R * 0.48, dirX: 0, dirY: 1, spread: 1.0 },
        { x: -R * 0.48, y: 0, dirX: -1, dirY: 0, spread: 1.0 },
        { x: R * 0.48, y: 0, dirX: 1, dirY: 0, spread: 1.0 }
      );

      solidArea = R * R * 0.24;
      break;
    }

    // =========================================================================
    // 9. BIG PRESS: One giant 500-ton hydraulic press head slamming down
    // =========================================================================
    case 'big-press': {
      const u = phase * 0.4;
      const stroke = hydraulicStroke(u, 0.24, 0.4, 0.88);
      cyclePeak = stroke;
      const cycleIdx = Math.floor(u);
      const frac = ((u % 1) + 1) % 1;
      if (frac >= 0.23 && frac <= 0.28) {
        slamTriggers.push({ key: cycleIdx, x: 0, y: R * 0.72, intensity: 1.0 });
      }

      const headHalfW = R * 0.64;
      const headH = R * 0.3;
      const anvilY = R * 0.75; // Reinforced flat cast-iron lower anvil bed (works in ALL 19 shapes!)
      const anvilThick = R * 0.08;
      const topFaceY = -R * 0.42; // bottom edge when fully lifted
      const bottomY = topFaceY + (anvilY - 2 - topFaceY) * stroke;
      const segR = R * 0.055;

      // Press head box segments
      segments.push(
        // Heavy bottom crushing face
        { ax: -headHalfW + segR, ay: bottomY - segR, bx: headHalfW - segR, by: bottomY - segR, radius: segR, bodyId: 'big_ram', isMoving: true },
        // Top cap
        { ax: -headHalfW + segR, ay: bottomY - headH + segR, bx: headHalfW - segR, by: bottomY - headH + segR, radius: segR, bodyId: 'big_ram', isMoving: true },
        // Left & right cheek walls
        { ax: -headHalfW + segR, ay: bottomY - headH + segR, bx: -headHalfW + segR, by: bottomY - segR, radius: segR, bodyId: 'big_ram', isMoving: true },
        { ax: headHalfW - segR, ay: bottomY - headH + segR, bx: headHalfW - segR, by: bottomY - segR, radius: segR, bodyId: 'big_ram', isMoving: true }
      );

      // Static reinforced bottom forged anvil plate (ensures flat zero-gap smash even in ring/star/heart!)
      const anvilHalfW = R * 0.66;
      segments.push({
        ax: -anvilHalfW,
        ay: anvilY + anvilThick * 0.5,
        bx: anvilHalfW,
        by: anvilY + anvilThick * 0.5,
        radius: anvilThick * 0.5,
        bodyId: 'big_anvil',
        isMoving: false,
      });

      // Copies pop out beside the giant press head!
      vents.push(
        { x: -R * 0.74, y: Math.min(R * 0.25, bottomY - headH * 0.5), dirX: -0.45, dirY: -0.89, spread: 0.55 },
        { x: R * 0.74, y: Math.min(R * 0.25, bottomY - headH * 0.5), dirX: 0.45, dirY: -0.89, spread: 0.55 },
        { x: -R * 0.45, y: Math.max(-R * 0.68, bottomY - headH - R * 0.14), dirX: -0.6, dirY: -0.8, spread: 0.6 },
        { x: R * 0.45, y: Math.max(-R * 0.68, bottomY - headH - R * 0.14), dirX: 0.6, dirY: -0.8, spread: 0.6 }
      );

      solidArea = R * R * 0.34;

      if (includeVisuals) {
        // Twin massive vertical chrome guide columns
        rails.push(
          { x1: -headHalfW * 0.72, y1: -R * 1.48, x2: -headHalfW * 0.72, y2: bottomY - headH + 10, width: 12 },
          { x1: headHalfW * 0.72, y1: -R * 1.48, x2: headHalfW * 0.72, y2: bottomY - headH + 10, width: 12 }
        );
        // Colossal central 500T hydraulic cylinder
        pistons.push({
          baseX: 0,
          baseY: -R * 1.56,
          headX: 0,
          headY: bottomY - headH + 6,
          barrelRadius: R * 0.24,
          rodRadius: R * 0.12,
          barrelLength: R * 0.62,
          ribs: 6,
          hasFlange: true,
        });
        hoses.push(
          { x1: -R * 0.24, y1: -R * 1.38, x2: -R * 0.84, y2: -R * 0.88, sag: 36, width: 7, layer: 'back' },
          { x1: R * 0.24, y1: -R * 1.38, x2: R * 0.84, y2: -R * 0.88, sag: 36, width: 7, layer: 'back' }
        );

        // Reinforced lower forged anvil plate
        plates.push({
          bodyId: 'big_anvil',
          points: [
            { x: -anvilHalfW, y: anvilY },
            { x: anvilHalfW, y: anvilY },
            { x: anvilHalfW * 0.9, y: anvilY + anvilThick * 1.5 },
            { x: -anvilHalfW * 0.9, y: anvilY + anvilThick * 1.5 },
          ],
          strikerEdgeIndices: [0],
          bolts: [
            { x: -anvilHalfW * 0.72, y: anvilY + anvilThick * 0.65 },
            { x: -anvilHalfW * 0.24, y: anvilY + anvilThick * 0.65 },
            { x: anvilHalfW * 0.24, y: anvilY + anvilThick * 0.65 },
            { x: anvilHalfW * 0.72, y: anvilY + anvilThick * 0.65 },
          ],
          tint: 'dark',
          layer: 'back',
        });

        // Giant press head bolster body
        plates.push({
          bodyId: 'big_ram',
          points: [
            { x: -headHalfW + 10, y: bottomY - headH },
            { x: headHalfW - 10, y: bottomY - headH },
            { x: headHalfW, y: bottomY - headH + 14 },
            { x: headHalfW, y: bottomY - 10 },
            { x: headHalfW - 8, y: bottomY },
            { x: -headHalfW + 8, y: bottomY },
            { x: -headHalfW, y: bottomY - 10 },
            { x: -headHalfW, y: bottomY - headH + 14 },
          ],
          strikerEdgeIndices: [4],
          hazardEdgeIndices: [0],
          bolts: [
            { x: -headHalfW * 0.8, y: bottomY - headH * 0.5 },
            { x: -headHalfW * 0.4, y: bottomY - headH * 0.5 },
            { x: 0, y: bottomY - headH * 0.5 },
            { x: headHalfW * 0.4, y: bottomY - headH * 0.5 },
            { x: headHalfW * 0.8, y: bottomY - headH * 0.5 },
          ],
          label: '500 TON PRESS',
          tint: 'primary',
        });

        // Lower striker shoe bevel bar
        plates.push({
          bodyId: 'big_ram_shoe',
          points: [
            { x: -headHalfW + 4, y: bottomY - R * 0.075 },
            { x: headHalfW - 4, y: bottomY - R * 0.075 },
            { x: headHalfW - 6, y: bottomY },
            { x: -headHalfW + 6, y: bottomY },
          ],
          hazardEdgeIndices: [0],
          strikerEdgeIndices: [2],
          tint: 'chrome',
        });
      }
      break;
    }

    // =========================================================================
    // 10. TWIN STICKS: Two counter-rotating booms ending in C-shaped wall scoops
    // =========================================================================
    case 'twin-sticks': {
      const angA = phase * 1.4 - Math.PI * 0.5;
      const angB = -phase * 1.4 - Math.PI * 0.5;
      const hubR = R * 0.14;
      const stickLen = R * 0.72;
      const scoopR = R * 0.22;
      const thick = R * 0.04;

      const buildScoop = (ang: number, dir: number, bodyId: string, tint: 'primary' | 'secondary') => {
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const sx = ca * hubR;
        const sy = sa * hubR;
        const ex = ca * stickLen;
        const ey = sa * stickLen;
        segments.push({ ax: sx, ay: sy, bx: ex, by: ey, radius: thick, bodyId, isMoving: true });

        // C-shaped curved scoop at end of arm, opening in direction of motion `dir`
        const scx = ca * (stickLen + scoopR * 0.12) + -sa * dir * (scoopR * 0.72);
        const scy = sa * (stickLen + scoopR * 0.12) + ca * dir * (scoopR * 0.72);
        const backAng = ang - dir * Math.PI * 0.5;
        const a0 = backAng - Math.PI * 0.52;
        const a1 = backAng + Math.PI * 0.52;
        addArcSegments(segments, scx, scy, scoopR, a0, a1, thick * 0.85, bodyId, 8);

        if (includeVisuals) {
          plates.push({
            bodyId,
            points: beamPoly(sx, sy, ex, ey, thick * 1.05),
            bolts: [
              { x: ca * R * 0.34, y: sa * R * 0.34 },
              { x: ca * R * 0.56, y: sa * R * 0.56 },
            ],
            tint,
          });
          arcs.push({
            cx: scx,
            cy: scy,
            radius: scoopR,
            thickness: thick * 1.7,
            startAngle: a0,
            endAngle: a1,
            bodyId,
            hazard: dir > 0,
            strikerSide: 'inner',
            boltsCount: 3,
            tint,
          });
        }
      };

      buildScoop(angA, 1, 'ts_a', 'primary');
      buildScoop(angB, -1, 'ts_b', 'secondary');

      // Meet at top (-pi/2) & bottom (+pi/2) twice per full turn
      const meetPhase = phase * 1.4;
      const rel = ((meetPhase % Math.PI) + Math.PI) % Math.PI;
      if (rel < 0.08) {
        const k = Math.floor(meetPhase / Math.PI);
        const topOrBot = k % 2 === 0 ? -1 : 1;
        slamTriggers.push({ key: k, x: 0, y: topOrBot * R * 0.74, intensity: 0.92 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(meetPhase)), 6);

      // Copies erupt in the trailing gap left behind the scoops
      vents.push(
        { x: -R * 0.48, y: 0, dirX: -1, dirY: 0, spread: 0.8 },
        { x: R * 0.48, y: 0, dirX: 1, dirY: 0, spread: 0.8 },
        { x: Math.cos(angA - 0.55) * R * 0.56, y: Math.sin(angA - 0.55) * R * 0.56, dirX: Math.sin(angA), dirY: -Math.cos(angA), spread: 0.5 },
        { x: Math.cos(angB + 0.55) * R * 0.56, y: Math.sin(angB + 0.55) * R * 0.56, dirX: -Math.sin(angB), dirY: Math.cos(angB), spread: 0.5 }
      );

      solidArea = R * R * 0.18;

      if (includeVisuals) {
        gears.push(
          { x: 0, y: 0, radius: hubR * 1.5, teeth: 16, angle: angA, tone: 'bronze', spokes: 4, layer: 'back' },
          { x: 0, y: 0, radius: hubR * 1.05, teeth: 12, angle: angB, tone: 'steel', layer: 'back' }
        );
        pivots.push({ x: 0, y: 0, radius: hubR * 0.78, angle: angA, bolts: 6, ledColor: cyclePeak > 0.5 ? '#f59e0b' : '#22c55e', style: 'hub' });
      }
      break;
    }

    // =========================================================================
    // 11. SPINNING HOOKS: Viral dual half-circle hooks pinned on center gear
    // =========================================================================
    case 'spinning-hooks': {
      const angA = phase * 1.45;
      const angB = -phase * 1.45;
      const gearR = R * 0.17;
      const hookR = R * 0.44;
      const thick = R * 0.046;
      const sweep = Math.PI * 0.96;

      // Pin A on center gear edge
      const pinAX = Math.cos(angA) * (gearR * 0.45);
      const pinAY = Math.sin(angA) * (gearR * 0.45);
      const cAX = pinAX + Math.cos(angA) * hookR;
      const cAY = pinAY + Math.sin(angA) * hookR;
      const sA = angA + Math.PI;
      const eA = sA - sweep;
      addArcSegments(segments, cAX, cAY, hookR, eA, sA, thick, 'sh_a', 14);

      // Pin B mirrored, counter-rotating
      const pinBX = Math.cos(angB) * (gearR * 0.45);
      const pinBY = Math.sin(angB) * (gearR * 0.45);
      const cBX = pinBX + Math.cos(angB) * hookR;
      const cBY = pinBY + Math.sin(angB) * hookR;
      const sB = angB + Math.PI;
      const eB = sB + sweep;
      addArcSegments(segments, cBX, cBY, hookR, sB, eB, thick, 'sh_b', 14);

      const rel = (((angA) % Math.PI) + Math.PI) % Math.PI;
      if (rel < 0.08) {
        const k = Math.floor(angA / Math.PI);
        const side = k % 2 === 0 ? 1 : -1;
        slamTriggers.push({ key: k, x: side * R * 0.55, y: 0, intensity: 0.85 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(angA)), 6);

      // Copies pour out of the crossing tip!
      vents.push(
        { x: 0, y: -R * 0.62, dirX: 0, dirY: -1, spread: 0.85 },
        { x: 0, y: R * 0.62, dirX: 0, dirY: 1, spread: 0.85 },
        { x: Math.cos(angA + Math.PI) * R * 0.68, y: Math.sin(angA + Math.PI) * R * 0.68, dirX: -Math.cos(angA), dirY: -Math.sin(angA), spread: 0.6 }
      );

      solidArea = R * R * 0.19;

      if (includeVisuals) {
        gears.push(
          { x: 0, y: 0, radius: gearR * 1.48, teeth: 20, angle: angA, tone: 'bronze', spokes: 6, layer: 'back' },
          { x: 0, y: 0, radius: gearR * 0.96, teeth: 14, angle: angB, tone: 'steel', spokes: 4, layer: 'back' }
        );
        arcs.push(
          { cx: cAX, cy: cAY, radius: hookR, thickness: thick * 2, startAngle: eA, endAngle: sA, bodyId: 'sh_a', hazard: true, strikerSide: 'inner', boltsCount: 5, pivotCapStart: true, tint: 'primary' },
          { cx: cBX, cy: cBY, radius: hookR, thickness: thick * 2, startAngle: sB, endAngle: eB, bodyId: 'sh_b', strikerSide: 'inner', boltsCount: 5, pivotCapEnd: true, tint: 'secondary' }
        );
        pivots.push(
          { x: 0, y: 0, radius: gearR * 0.62, angle: angA, bolts: 6, ledColor: cyclePeak > 0.5 ? '#f59e0b' : '#22c55e', style: 'hub' },
          { x: pinAX, y: pinAY, radius: thick * 0.8, angle: angA, style: 'pin' },
          { x: pinBX, y: pinBY, radius: thick * 0.8, angle: angB, style: 'pin' }
        );
      }
      break;
    }

    // =========================================================================
    // 12. BEAT HOOKS: Upper & lower offset gears turning twin hooks into center
    // =========================================================================
    case 'beat-hooks': {
      const theta = phase * 1.85;
      const pivotOffY = R * 0.52;
      const arcR = R * 0.56;
      const thick = R * 0.048;
      const sweep = Math.PI * 0.96;

      // Top semicircular hook pinned at (0, -pivotOffY): CONCAVE DOWN when sweeping through center so it seals an eye pocket with bottom hook!
      const topA = theta;
      const tcx = Math.cos(topA) * arcR;
      const tcy = -pivotOffY + Math.sin(topA) * arcR;
      const tStart = topA + Math.PI;
      const tEnd = tStart - sweep;
      addArcSegments(segments, tcx, tcy, arcR, tEnd, tStart, thick, 'bh_top', 14);

      // Bottom mirrored semicircular hook pinned at (0, +pivotOffY), counter-rotating in sync!
      const botA = -theta;
      const bcx = Math.cos(botA) * arcR;
      const bcy = pivotOffY + Math.sin(botA) * arcR;
      const bStart = botA + Math.PI;
      const bEnd = bStart + sweep;
      addArcSegments(segments, bcx, bcy, arcR, bStart, bEnd, thick, 'bh_bot', 14);

      // Meet decisively in the middle when their concave curves cross at y = 0!
      const rel = (((theta - Math.PI * 0.35) % Math.PI) + Math.PI) % Math.PI;
      if (rel < 0.09) {
        slamTriggers.push({ key: Math.floor((theta - Math.PI * 0.35) / Math.PI), x: 0, y: 0, intensity: 0.95 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(theta - Math.PI * 0.35)), 6);

      // Copies spray symmetrically out BOTH left and right tips of the closing pocket
      vents.push(
        { x: -R * 0.68, y: 0, dirX: -1, dirY: 0, spread: 0.75 },
        { x: R * 0.68, y: 0, dirX: 1, dirY: 0, spread: 0.75 },
        { x: -R * 0.42, y: -R * 0.16, dirX: -0.9, dirY: -0.4, spread: 0.5 },
        { x: R * 0.42, y: R * 0.16, dirX: 0.9, dirY: 0.4, spread: 0.5 }
      );

      solidArea = R * R * 0.22;

      if (includeVisuals) {
        // Vertical cast-iron mounting bridge connecting upper & lower gearboxes
        plates.push({
          bodyId: 'bh_bridge',
          points: beamPoly(0, -R * 0.96, 0, R * 0.96, R * 0.065),
          bolts: [
            { x: 0, y: -R * 0.82 },
            { x: 0, y: R * 0.82 },
          ],
          tint: 'dark',
          layer: 'back',
        });
        // Real meshing twin spur gear pedestals + idler gear
        gears.push(
          { x: 0, y: -pivotOffY, radius: R * 0.22, teeth: 16, angle: topA, tone: 'bronze', spokes: 5, layer: 'back' },
          { x: 0, y: pivotOffY, radius: R * 0.22, teeth: 16, angle: botA + Math.PI / 16, tone: 'bronze', spokes: 5, layer: 'back' },
          { x: 0, y: 0, radius: R * 0.14, teeth: 10, angle: -topA * 1.6, tone: 'dark', layer: 'back' }
        );
        arcs.push(
          { cx: tcx, cy: tcy, radius: arcR, thickness: thick * 2, startAngle: tEnd, endAngle: tStart, bodyId: 'bh_top', hazard: true, strikerSide: 'inner', boltsCount: 5, tint: 'primary' },
          { cx: bcx, cy: bcy, radius: arcR, thickness: thick * 2, startAngle: bStart, endAngle: bEnd, bodyId: 'bh_bot', hazard: true, strikerSide: 'inner', boltsCount: 5, tint: 'secondary' }
        );
        pivots.push(
          { x: 0, y: -pivotOffY, radius: R * 0.1, angle: topA, bolts: 6, ledColor: cyclePeak > 0.5 ? '#ef4444' : '#22c55e', style: 'turret' },
          { x: 0, y: pivotOffY, radius: R * 0.1, angle: botA, bolts: 6, ledColor: cyclePeak > 0.5 ? '#ef4444' : '#22c55e', style: 'turret' }
        );
      }
      break;
    }

    // =========================================================================
    // 13. BEAT ARMS: Two counter-rotating L-shaped arms pinned at center (2x/turn)
    // =========================================================================
    case 'beat-arms': {
      const angA = phase * 1.4;
      const angB = -phase * 1.4;
      const hubR = R * 0.14;
      const shankLen = R * 0.89; // Sweeps right along the inner steel liner so outer balls get caught cleanly!
      const footLen = R * 0.32;
      const thick = R * 0.048;

      const buildArm = (ang: number, dir: number, bodyId: string, tint: 'primary' | 'secondary') => {
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const elbowX = ca * shankLen;
        const elbowY = sa * shankLen;
        const fAng = ang + dir * (Math.PI * 0.58);
        const footX = elbowX + Math.cos(fAng) * footLen;
        const footY = elbowY + Math.sin(fAng) * footLen;
        segments.push(
          { ax: ca * hubR, ay: sa * hubR, bx: elbowX, by: elbowY, radius: thick, bodyId, isMoving: true },
          { ax: elbowX, ay: elbowY, bx: footX, by: footY, radius: thick * 0.9, bodyId, isMoving: true }
        );

        if (includeVisuals) {
          plates.push(
            {
              bodyId,
              points: beamPoly(0, 0, elbowX, elbowY, thick * 1.08),
              strikerEdgeIndices: [dir > 0 ? 0 : 2],
              hazardEdgeIndices: [dir > 0 ? 2 : 0],
              bolts: [
                { x: ca * R * 0.34, y: sa * R * 0.34 },
                { x: ca * R * 0.56, y: sa * R * 0.56 },
              ],
              tint,
            },
            {
              bodyId,
              points: beamPoly(elbowX, elbowY, footX, footY, thick * 0.92),
              strikerEdgeIndices: [dir > 0 ? 0 : 2],
              tint,
            }
          );
          pivots.push({ x: elbowX, y: elbowY, radius: thick * 0.9, angle: ang, style: 'pin' });
        }
      };

      buildArm(angA, 1, 'ba_a', 'primary');
      buildArm(angB, -1, 'ba_b', 'secondary');

      // Meet twice per turn at angle 0 (right) & pi (left)
      const rel = ((angA % Math.PI) + Math.PI) % Math.PI;
      if (rel < 0.08) {
        const k = Math.floor(angA / Math.PI);
        slamTriggers.push({ key: k, x: (k % 2 === 0 ? 1 : -1) * R * 0.48, y: 0, intensity: 0.92 });
      }
      cyclePeak = Math.pow(Math.abs(Math.cos(angA)), 6);

      // Copies eject just past the arms' feet & perpendicular open cavities
      vents.push(
        { x: 0, y: -R * 0.66, dirX: 0, dirY: -1, spread: 0.85 },
        { x: 0, y: R * 0.66, dirX: 0, dirY: 1, spread: 0.85 },
        { x: (Math.cos(angA) > 0 ? -1 : 1) * R * 0.64, y: 0, dirX: Math.cos(angA) > 0 ? -1 : 1, dirY: 0, spread: 0.7 }
      );

      solidArea = R * R * 0.19;

      if (includeVisuals) {
        gears.push(
          { x: 0, y: 0, radius: hubR * 1.5, teeth: 18, angle: angA, tone: 'bronze', spokes: 5, layer: 'back' },
          { x: 0, y: 0, radius: hubR * 1.0, teeth: 12, angle: angB, tone: 'steel', layer: 'back' }
        );
        pivots.push({ x: 0, y: 0, radius: hubR * 0.78, angle: angA, bolts: 6, ledColor: cyclePeak > 0.5 ? '#f59e0b' : '#22c55e', style: 'hub' });
      }
      break;
    }

    // =========================================================================
    // 14. WALL ARMS: Two dual-arm crushers built into left & right walls, alternating!
    // =========================================================================
    case 'wall-arms': {
      const speed = phase * 2.35;
      const mountX = R * 0.82;
      const shankLen = R * 0.8;
      const footLen = R * 0.32;
      const thick = R * 0.045;

      const buildWallTurret = (side: -1 | 1, theta: number, prefix: string) => {
        const px = side * mountX;
        const py = 0;
        const baseDir = side === -1 ? 0 : Math.PI; // points inward toward center!
        const a1 = baseDir + theta;
        const a2 = baseDir - theta;

        const addLArm = (ang: number, dir: number, bodyId: string, tint: 'primary' | 'secondary') => {
          const ex = px + Math.cos(ang) * shankLen;
          const ey = py + Math.sin(ang) * shankLen;
          const fa = ang + dir * (Math.PI * 0.54);
          const fx = ex + Math.cos(fa) * footLen;
          const fy = ey + Math.sin(fa) * footLen;
          segments.push(
            { ax: px, ay: py, bx: ex, by: ey, radius: thick, bodyId, isMoving: true },
            { ax: ex, ay: ey, bx: fx, by: fy, radius: thick * 0.85, bodyId, isMoving: true }
          );
          if (includeVisuals) {
            plates.push(
              { bodyId, points: beamPoly(px, py, ex, ey, thick * 1.04), hazardEdgeIndices: [dir > 0 ? 2 : 0], strikerEdgeIndices: [dir > 0 ? 0 : 2], tint },
              { bodyId, points: beamPoly(ex, ey, fx, fy, thick * 0.86), strikerEdgeIndices: [dir > 0 ? 0 : 2], tint }
            );
          }
        };

        addLArm(a1, -1, `${prefix}_1`, 'primary');
        addLArm(a2, 1, `${prefix}_2`, 'secondary');

        const rel = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const active = Math.pow(Math.max(0, Math.cos(theta)), 6);
        if (rel < 0.09) {
          const k = Math.floor(theta / (Math.PI * 2)) * 2 + (side === -1 ? 0 : 1);
          slamTriggers.push({ key: k, x: px - side * R * 0.42, y: 0, intensity: 0.86 });
        }
        cyclePeak = Math.max(cyclePeak, active);

        if (includeVisuals) {
          // External turret housing bolted to arena wall
          plates.push({
            bodyId: `${prefix}_mount`,
            points: [
              { x: px + side * 4, y: -R * 0.22 },
              { x: px + side * R * 0.34, y: -R * 0.16 },
              { x: px + side * R * 0.34, y: R * 0.16 },
              { x: px + side * 4, y: R * 0.22 },
            ],
            bolts: [
              { x: px + side * R * 0.2, y: -R * 0.1 },
              { x: px + side * R * 0.2, y: R * 0.1 },
            ],
            tint: 'dark',
            layer: 'back',
          });
          hoses.push(
            { x1: px + side * R * 0.32, y1: -R * 0.1, x2: px + side * R * 0.15, y2: -R * 0.56, sag: 22, width: 5, layer: 'back' },
            { x1: px + side * R * 0.32, y1: R * 0.1, x2: px + side * R * 0.15, y2: R * 0.56, sag: 22, width: 5, layer: 'back' }
          );
          gears.push({ x: px, y: py, radius: R * 0.16, teeth: 14, angle: a1, tone: 'bronze', layer: 'back' });
          pivots.push({
            x: px,
            y: py,
            radius: R * 0.1,
            angle: a1,
            bolts: 5,
            ledColor: active > 0.35 ? '#ef4444' : '#22c55e',
            style: 'turret',
          });
        }
      };

      // Phase-offset by PI so Left and Right crushers strictly alternate: L, R, L, R!
      buildWallTurret(-1, speed, 'wa_l');
      buildWallTurret(1, speed + Math.PI, 'wa_r');

      const feedRight = Math.cos(speed) > 0;
      vents.push(
        { x: 0, y: -R * 0.42, dirX: feedRight ? 0.85 : -0.85, dirY: 0.52, spread: 0.7 },
        { x: 0, y: R * 0.42, dirX: feedRight ? 0.85 : -0.85, dirY: -0.52, spread: 0.7 },
        { x: 0, y: 0, dirX: feedRight ? 1 : -1, dirY: 0, spread: 0.9 }
      );

      solidArea = R * R * 0.22;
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

/**
 * Evaluate machine physics geometry + exact central-difference segment endpoint velocities.
 * `phaseRate` is d(phase)/dt in phase-units per second.
 */
export function evaluateMachineFrame(
  id: MachineId,
  phase: number,
  phaseRate: number,
  arenaRadius: number,
  includeVisuals: boolean,
  firedSlamKeys?: Set<number>
): MachineFrame {
  const eps = 0.0025;
  const curr = evaluatePose(id, phase, arenaRadius, includeVisuals);
  const prev = evaluatePose(id, phase - eps, arenaRadius, false);
  const next = evaluatePose(id, phase + eps, arenaRadius, false);

  const invDt = phaseRate / (2 * eps);
  const segments: CapsuleSegment[] = new Array(curr.segments.length);
  for (let i = 0; i < curr.segments.length; i++) {
    const c = curr.segments[i];
    const p = prev.segments[i] ?? c;
    const n = next.segments[i] ?? c;
    segments[i] = {
      ax: c.ax,
      ay: c.ay,
      bx: c.bx,
      by: c.by,
      radius: c.radius,
      bodyId: c.bodyId,
      isMoving: c.isMoving,
      vax: c.isMoving ? (n.ax - p.ax) * invDt : 0,
      vay: c.isMoving ? (n.ay - p.ay) * invDt : 0,
      vbx: c.isMoving ? (n.bx - p.bx) * invDt : 0,
      vby: c.isMoving ? (n.by - p.by) * invDt : 0,
      zone: c.zone ?? 'main',
    };
  }

  const slamPoints: { x: number; y: number; intensity: number }[] = [];
  if (firedSlamKeys) {
    for (const tr of curr.slamTriggers) {
      if (!firedSlamKeys.has(tr.key)) {
        firedSlamKeys.add(tr.key);
        slamPoints.push({ x: tr.x, y: tr.y, intensity: tr.intensity });
        if (firedSlamKeys.size > 64) {
          const first = firedSlamKeys.values().next().value;
          if (first !== undefined) firedSlamKeys.delete(first);
        }
      }
    }
  }

  return {
    segments,
    plates: curr.plates,
    arcs: curr.arcs,
    pistons: curr.pistons,
    gears: curr.gears,
    hoses: curr.hoses,
    rails: curr.rails,
    pivots: curr.pivots,
    vents: curr.vents,
    solidArea: curr.solidArea,
    slamPoints,
    cyclePeak: curr.cyclePeak,
  };
}
