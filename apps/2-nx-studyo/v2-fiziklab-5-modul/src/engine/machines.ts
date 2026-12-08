import type {
  HydraulicCylinder,
  MachineCapsule,
  MachineDecorativePlate,
  MachineFrame,
  MachineId,
  MachinePivotPin,
  SpawnPort,
  SpurGear,
} from '../types/sim';
import { BASE_ARENA_RADIUS } from './arenaShapes';

export interface MachineEvalParams {
  machine: MachineId;
  cycleTime: number; // continuous time driving machine cycle
  prevCycleTime: number;
  ramScale: number;
  arenaScale: number;
  rotRad: number;
  prevRotRad: number;
  offsetX: number;
  offsetY: number;
}

interface RawCapsule {
  id: string;
  groupId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  r: number;
  isMoving: boolean;
  isCrushFace?: boolean;
  zoneTag?: 'center' | 'wall' | 'corner' | 'default';
  layer?: number;
  partRole?: MachineCapsule['partRole'];
  showHazard?: boolean;
  showBolts?: boolean;
  stencilText?: string;
}

interface RawMachineState {
  capsules: RawCapsule[];
  plates: MachineDecorativePlate[];
  cylinders: HydraulicCylinder[];
  gears: SpurGear[];
  pins: MachinePivotPin[];
  spawnPorts: SpawnPort[];
  occupiedArea: number;
  slamIntensity: number;
  slamPoint: { x: number; y: number } | null;
  isClosing: boolean;
  stateLabel: string;
  phase01: number;
  steamVents: { x: number; y: number; dx: number; dy: number }[];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInQuart(t: number): number {
  return t * t * t * t;
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function addArcCapsules(
  out: RawCapsule[],
  prefix: string,
  groupId: string,
  cx: number,
  cy: number,
  arcR: number,
  startA: number,
  endA: number,
  thickR: number,
  steps: number,
  layer: number,
  isMoving: boolean,
  zoneTag: RawCapsule['zoneTag'] = 'default',
  showHazard = false
) {
  for (let i = 0; i < steps; i++) {
    const a1 = startA + ((endA - startA) * i) / steps;
    const a2 = startA + ((endA - startA) * (i + 1)) / steps;
    out.push({
      id: `${prefix}_${i}`,
      groupId,
      x1: cx + Math.cos(a1) * arcR,
      y1: cy + Math.sin(a1) * arcR,
      x2: cx + Math.cos(a2) * arcR,
      y2: cy + Math.sin(a2) * arcR,
      r: thickR,
      isMoving,
      isCrushFace: true,
      zoneTag,
      layer,
      partRole: 'hook',
      showHazard: showHazard && (i === 0 || i === steps - 1),
      showBolts: i === Math.floor(steps / 2),
    });
  }
}

function buildArcPlate(
  cx: number,
  cy: number,
  arcR: number,
  halfThick: number,
  startA: number,
  endA: number,
  steps: number,
  groupId: string,
  layer: number,
  isMoving: boolean,
  boltCount = 3
): MachineDecorativePlate {
  const outer: { x: number; y: number }[] = [];
  const inner: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = startA + ((endA - startA) * i) / steps;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    outer.push({ x: cx + ca * (arcR + halfThick), y: cy + sa * (arcR + halfThick) });
    inner.push({ x: cx + ca * (arcR - halfThick), y: cy + sa * (arcR - halfThick) });
  }
  // Rounded CNC end-caps matching exact capsule radii at start & end
  const dir = endA >= startA ? 1 : -1;
  const endCap: { x: number; y: number }[] = [];
  const ex = cx + Math.cos(endA) * arcR;
  const ey = cy + Math.sin(endA) * arcR;
  for (let k = 1; k <= 3; k++) {
    const ca = endA + dir * (k / 4) * Math.PI;
    endCap.push({ x: ex + Math.cos(ca) * halfThick, y: ey + Math.sin(ca) * halfThick });
  }
  const startCap: { x: number; y: number }[] = [];
  const sx = cx + Math.cos(startA) * arcR;
  const sy = cy + Math.sin(startA) * arcR;
  for (let k = 1; k <= 3; k++) {
    const ca = startA + Math.PI + dir * (k / 4) * Math.PI;
    startCap.push({ x: sx + Math.cos(ca) * halfThick, y: sy + Math.sin(ca) * halfThick });
  }
  const bolts: { x: number; y: number; r: number }[] = [];
  for (let b = 1; b <= boltCount; b++) {
    const t = b / (boltCount + 1);
    const a = startA + (endA - startA) * t;
    bolts.push({ x: cx + Math.cos(a) * arcR, y: cy + Math.sin(a) * arcR, r: Math.max(2.6, halfThick * 0.28) });
  }
  return {
    points: [...outer, ...endCap, ...inner.reverse(), ...startCap],
    layer,
    groupId,
    bevel: 2.5,
    bolts,
    isMoving,
  };
}

function rotPt(x: number, y: number, c: number, s: number, ox: number, oy: number) {
  return {
    x: x * c - y * s + ox,
    y: x * s + y * c + oy,
  };
}

function rotVec(x: number, y: number, c: number, s: number) {
  return {
    x: x * c - y * s,
    y: x * s + y * c,
  };
}

function evalRawMachine(machine: MachineId, t: number, R: number, arenaR: number): RawMachineState {
  const capsules: RawCapsule[] = [];
  const plates: MachineDecorativePlate[] = [];
  const cylinders: HydraulicCylinder[] = [];
  const gears: SpurGear[] = [];
  const pins: MachinePivotPin[] = [];
  const spawnPorts: SpawnPort[] = [];
  const steamVents: { x: number; y: number; dx: number; dy: number }[] = [];
  let occupiedArea = 0;
  let slamIntensity = 0;
  let slamPoint: { x: number; y: number } | null = null;
  let isClosing = false;
  let stateLabel = 'AKTİF';
  let phase01 = 0;

  switch (machine) {
    // 1. C-PRESS: Two heavy C-shaped hydraulic rams slam together in middle, snap shut, slow heavy return
    case 'c-press': {
      const period = 2.45;
      const p = ((t % period) + period) % period / period;
      phase01 = p;

      let closeFrac = 0;
      let cylStatus: HydraulicCylinder['status'] = 'idle';
      if (p < 0.14) {
        closeFrac = 0;
        cylStatus = 'idle';
        stateLabel = 'TOPLAMA';
      } else if (p < 0.42) {
        const u = (p - 0.14) / 0.28;
        closeFrac = easeInQuart(u);
        isClosing = true;
        cylStatus = u > 0.8 ? 'slam' : 'extend';
        stateLabel = u > 0.78 ? 'PRES DARBESİ' : 'HİDROLİK İTME';
        if (u > 0.94) {
          slamIntensity = 1.0;
          slamPoint = { x: 0, y: 0 };
        }
      } else if (p < 0.51) {
        closeFrac = 1;
        cylStatus = 'slam';
        stateLabel = 'MAKS. BASINÇ';
        if (p < 0.445) {
          slamIntensity = 0.7;
          slamPoint = { x: 0, y: 0 };
        }
      } else if (p < 0.92) {
        const u = (p - 0.51) / 0.41;
        closeFrac = 1 - easeInOutCubic(u);
        cylStatus = 'retract';
        stateLabel = 'GERİ ÇEKİLME';
      } else {
        closeFrac = 0;
        cylStatus = 'idle';
        stateLabel = 'HAZIR';
      }

      const jawThick = R * 0.092;
      const backThick = jawThick * 0.88; // overlaps spine solidly — ZERO hollow interior void!
      const halfH = R * 0.56;
      const lipLen = R * 0.33;
      const openFaceX = R * 0.53; // ample open channel behind each ram so copies burst out cleanly!
      const closedFaceX = jawThick * 0.78; // vertical anvil faces slam dead-shut at x=0!
      const faceX = openFaceX + (closedFaceX - openFaceX) * closeFrac;
      const backX = faceX + backThick;
      const anchorX = Math.max(arenaR * 1.18, R * 1.24);

      for (const side of [-1, 1] as const) {
        const gid = side < 0 ? 'ram_L' : 'ram_R';
        const sfx = side < 0 ? 'L' : 'R';
        const layerIdx = side < 0 ? 1 : 2;
        const fx = side * faceX;
        const bx = side * backX;
        // Full-length telescoping interlocking C-lips! Left & Right lock into a sealed box BEFORE the anvil slams shut!
        const actualTipX = fx - side * lipLen;
        const yStagger = side < 0 ? -2.5 : 2.5; // slight precision telescopic clearance

        // Main vertical heavy anvil spine
        capsules.push({
          id: `cp_spine_${sfx}`,
          groupId: gid,
          x1: fx,
          y1: -halfH,
          x2: fx,
          y2: halfH,
          r: jawThick,
          isMoving: true,
          isCrushFace: true,
          layer: layerIdx,
          partRole: 'jaw',
          showHazard: true,
        });
        // Solid backing block capsule
        capsules.push({
          id: `cp_back_${sfx}`,
          groupId: gid,
          x1: bx,
          y1: -halfH * 0.96,
          x2: bx,
          y2: halfH * 0.96,
          r: jawThick * 0.92,
          isMoving: true,
          layer: 0,
          partRole: 'backplate',
        });
        // Interlocking top & bottom C-jaws (seal top & bottom cleanly so caught balls genuinely compress!)
        capsules.push(
          {
            id: `cp_top_${sfx}`,
            groupId: gid,
            x1: fx,
            y1: -halfH + yStagger,
            x2: actualTipX,
            y2: -halfH + yStagger,
            r: jawThick * 0.82,
            isMoving: true,
            isCrushFace: true,
            layer: layerIdx,
            partRole: 'jaw',
          },
          {
            id: `cp_bot_${sfx}`,
            groupId: gid,
            x1: fx,
            y1: halfH - yStagger,
            x2: actualTipX,
            y2: halfH - yStagger,
            r: jawThick * 0.82,
            isMoving: true,
            isCrushFace: true,
            layer: layerIdx,
            partRole: 'jaw',
          }
        );

        // Decorative CNC plate covering full heavy interlocking C-ram silhouette
        const outerX = side * (backX + jawThick * 0.85);
        const innerFaceX = side * (faceX - jawThick * 0.94);
        const lipEndX = actualTipX - side * jawThick * 0.45;
        const outerTopY = -halfH + yStagger - jawThick * 0.82;
        const innerTopY = -halfH + yStagger + jawThick * 0.82;
        const innerBotY = halfH - yStagger - jawThick * 0.82;
        const outerBotY = halfH - yStagger + jawThick * 0.82;

        plates.push({
          points: [
            { x: outerX, y: outerTopY },
            { x: lipEndX, y: outerTopY },
            { x: lipEndX, y: innerTopY },
            { x: innerFaceX, y: innerTopY },
            { x: innerFaceX, y: innerBotY },
            { x: lipEndX, y: innerBotY },
            { x: lipEndX, y: outerBotY },
            { x: outerX, y: outerBotY },
          ],
          layer: layerIdx,
          groupId: gid,
          bevel: 4,
          hasPocket: true,
          hasHazardEdge: [3, 4],
          bolts: [
            { x: side * (backX + 3), y: -halfH * 0.72, r: 4.4 },
            { x: side * (backX + 3), y: 0, r: 4.4 },
            { x: side * (backX + 3), y: halfH * 0.72, r: 4.4 },
            { x: fx - side * (lipLen * 0.52), y: -halfH + yStagger, r: 3.3 },
            { x: fx - side * (lipLen * 0.52), y: halfH - yStagger, r: 3.3 },
          ],
          stencil: {
            text: side < 0 ? 'NX-400T // L' : 'NX-400T // R',
            x: side * (faceX + backThick * 0.45),
            y: 0,
            angle: side < 0 ? -Math.PI / 2 : Math.PI / 2,
            size: 10,
          },
          isMoving: true,
          impactHeat: closeFrac > 0.9 ? (closeFrac - 0.9) / 0.1 : 0,
        });

        // Twin hydraulic cylinders + braided hoses
        for (const cyOff of [-halfH * 0.42, halfH * 0.42]) {
          cylinders.push({
            anchorX: side * anchorX,
            anchorY: cyOff,
            headX: outerX,
            headY: cyOff,
            barrelRadius: R * 0.072,
            rodRadius: R * 0.036,
            barrelLength: R * 0.42,
            pressure: closeFrac,
            status: cylStatus,
            showHose: cyOff < 0,
            hoseSag: -36,
            label: cyOff < 0 ? `HYD-${sfx}1` : undefined,
          });
        }

        // Ejection spawn ports behind each ram (exact NexusBoxLab C-Press rule!)
        const portX = side * Math.min(arenaR * 0.78, backX + jawThick + 22);
        spawnPorts.push(
          { x: portX, y: -halfH * 0.55, dirX: side * 0.82, dirY: -0.57, speedBoost: 1.15 },
          { x: portX, y: halfH * 0.55, dirX: side * 0.82, dirY: 0.57, speedBoost: 1.15 },
          { x: side * (faceX * 0.5), y: -halfH - jawThick - 24, dirX: side * 0.35, dirY: -0.94, speedBoost: 1.05 },
          { x: side * (faceX * 0.5), y: halfH + jawThick + 24, dirX: side * 0.35, dirY: 0.94, speedBoost: 1.05 }
        );

        steamVents.push(
          { x: outerX, y: -halfH * 0.8, dx: side * 0.7, dy: -0.7 },
          { x: outerX, y: halfH * 0.8, dx: side * 0.7, dy: 0.7 }
        );
      }

      occupiedArea = 2 * (backThick + jawThick * 1.9) * (halfH * 2 + jawThick * 1.8) + 4 * lipLen * jawThick * 1.3;
      break;
    }

    // 2. QUAD SMASH: Four diagonal plates closing inward into a shrinking diamond
    case 'quad-smash': {
      const period = 2.8;
      const p = ((t % period) + period) % period / period;
      phase01 = p;
      let closeFrac = 0;
      let status: HydraulicCylinder['status'] = 'idle';
      if (p < 0.16) {
        closeFrac = 0;
        stateLabel = 'AÇIK HAZNE';
      } else if (p < 0.44) {
        const u = (p - 0.16) / 0.28;
        closeFrac = easeInQuart(u);
        isClosing = true;
        status = u > 0.8 ? 'slam' : 'extend';
        stateLabel = u > 0.75 ? '4’LÜ KİLİTLEME' : 'ELMAS SIKIŞTIRMA';
        if (u > 0.94) {
          slamIntensity = 1.0;
          slamPoint = { x: 0, y: 0 };
        }
      } else if (p < 0.53) {
        closeFrac = 1;
        status = 'slam';
        stateLabel = '600T BASINÇ';
      } else if (p < 0.92) {
        const u = (p - 0.53) / 0.39;
        closeFrac = 1 - easeInOutCubic(u);
        status = 'retract';
        stateLabel = 'GERİ ÇEKİLME';
      } else {
        closeFrac = 0;
        stateLabel = 'HAZIR';
      }

      const thick = R * 0.095;
      const halfWidth = R * 0.44;
      const openDist = R * 0.68;
      const closedDist = thick * 1.05;
      const dist = openDist + (closedDist - openDist) * closeFrac;
      const anchorDist = Math.max(arenaR * 1.24, R * 1.28);

      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        const nx = Math.cos(a);
        const ny = Math.sin(a);
        const tx = -ny;
        const ty = nx;
        const gid = `quad_${i}`;
        const cx = nx * dist;
        const cy = ny * dist;
        // Shrink tangent span slightly as it approaches center so 4 plates don't visually jam past each other awkwardly
        const span = halfWidth * (1 - closeFrac * 0.16);
        const x1 = cx - tx * span;
        const y1 = cy - ty * span;
        const x2 = cx + tx * span;
        const y2 = cy + ty * span;

        capsules.push({
          id: `qs_${i}`,
          groupId: gid,
          x1,
          y1,
          x2,
          y2,
          r: thick,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'jaw',
          showHazard: true,
        });

        const backD = thick * 2.2;
        const inD = thick * 0.95;
        const sIn = span * 0.96;
        const sOut = span * 0.78;
        plates.push({
          points: [
            { x: cx - nx * inD - tx * sIn, y: cy - ny * inD - ty * sIn },
            { x: cx - nx * inD + tx * sIn, y: cy - ny * inD + ty * sIn },
            { x: cx + nx * backD + tx * sOut, y: cy + ny * backD + ty * sOut },
            { x: cx + nx * backD - tx * sOut, y: cy + ny * backD - ty * sOut },
          ],
          layer: 2,
          groupId: gid,
          bevel: 3.5,
          hasPocket: true,
          hasHazardEdge: [0, 1],
          bolts: [
            { x: cx + nx * (backD * 0.5) - tx * (sOut * 0.65), y: cy + ny * (backD * 0.5) - ty * (sOut * 0.65), r: 3.8 },
            { x: cx + nx * (backD * 0.5) + tx * (sOut * 0.65), y: cy + ny * (backD * 0.5) + ty * (sOut * 0.65), r: 3.8 },
          ],
          stencil: {
            text: `Q-0${i + 1}`,
            x: cx + nx * (backD * 0.48),
            y: cy + ny * (backD * 0.48),
            angle: a + Math.PI / 2,
            size: 9,
          },
          isMoving: true,
          impactHeat: closeFrac > 0.9 ? (closeFrac - 0.9) / 0.1 : 0,
        });

        cylinders.push({
          anchorX: nx * anchorDist,
          anchorY: ny * anchorDist,
          headX: cx + nx * backD,
          headY: cy + ny * backD,
          barrelRadius: R * 0.074,
          rodRadius: R * 0.038,
          barrelLength: R * 0.4,
          pressure: closeFrac,
          status,
          showHose: i % 2 === 0,
          hoseSag: 24,
        });

        steamVents.push({
          x: cx + nx * backD,
          y: cy + ny * backD,
          dx: nx,
          dy: ny,
        });
      }

      // Copies shoot out of the 4 cardinal gaps (up, down, left, right)
      const gapR = Math.min(arenaR * 0.72, R * 0.58);
      for (const [dx, dy] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ]) {
        spawnPorts.push({
          x: dx * gapR,
          y: dy * gapR,
          dirX: dx,
          dirY: dy,
          speedBoost: 1.25,
        });
      }
      occupiedArea = 4 * (halfWidth * 1.85) * (thick * 2.8);
      break;
    }

    // 3. PIPE & FORK: C-shaped fork reaches up from below while straight pipe plunges deep inside it
    case 'pipe-and-fork': {
      const period = 2.15;
      const p = ((t % period) + period) % period / period;
      phase01 = p;
      let closeFrac = 0;
      let status: HydraulicCylinder['status'] = 'idle';
      if (p < 0.15) {
        closeFrac = 0;
        stateLabel = 'HAZNE AÇIK';
      } else if (p < 0.45) {
        const u = (p - 0.15) / 0.3;
        closeFrac = easeInCubic(u);
        isClosing = true;
        status = u > 0.8 ? 'slam' : 'extend';
        stateLabel = u > 0.78 ? 'DİP VURUŞ' : 'PİSTON DALIŞI';
        if (u > 0.94) {
          slamIntensity = 1.0;
          slamPoint = { x: 0, y: R * 0.24 };
        }
      } else if (p < 0.55) {
        closeFrac = 1;
        status = 'slam';
        stateLabel = 'TAM KENET';
      } else if (p < 0.92) {
        const u = (p - 0.55) / 0.37;
        closeFrac = 1 - easeInOutCubic(u);
        status = 'retract';
        stateLabel = 'PİSTON ÇIKIŞI';
      } else {
        closeFrac = 0;
        stateLabel = 'HAZIR';
      }

      const forkHalfW = R * 0.46;
      const forkThick = R * 0.076;
      const forkDepth = R * 0.56;
      // Cradle rests near bottom of ring when open so bouncing & falling balls pour right into the U-fork!
      const forkBaseY = R * 0.68 - closeFrac * R * 0.24;
      const forkTopY = forkBaseY - forkDepth;
      const fwIn = forkHalfW - forkThick;
      const fwOut = forkHalfW + forkThick;

      // Wide flat-bottomed hydraulic plunger pipe retracting high to expose wide open mouth, then plunging deep inside!
      const pipeHalfW = fwIn - R * 0.015;
      const pipeCapR = R * 0.075;
      const pipeLen = R * 0.42;
      const pipeOpenTipY = -R * 0.52;
      const pipeClosedTipY = forkBaseY - forkThick - pipeCapR * 0.72; // flat flush slam against fork floor!
      const pipeTipY = pipeOpenTipY + (pipeClosedTipY - pipeOpenTipY) * closeFrac;
      const pipeTopY = pipeTipY - pipeLen;

      // Fork capsules (deep U-cavity capturing bouncing & falling balls cleanly)
      capsules.push(
        {
          id: 'pf_fork_base',
          groupId: 'fork',
          x1: -forkHalfW,
          y1: forkBaseY,
          x2: forkHalfW,
          y2: forkBaseY,
          r: forkThick,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'fork',
        },
        {
          id: 'pf_fork_left',
          groupId: 'fork',
          x1: -forkHalfW,
          y1: forkBaseY,
          x2: -forkHalfW,
          y2: forkTopY,
          r: forkThick,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'fork',
        },
        {
          id: 'pf_fork_right',
          groupId: 'fork',
          x1: forkHalfW,
          y1: forkBaseY,
          x2: forkHalfW,
          y2: forkTopY,
          r: forkThick,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'fork',
        },
        // Flared funnel guide wings directing side balls into the fork opening
        {
          id: 'pf_funnel_L',
          groupId: 'fork',
          x1: -forkHalfW,
          y1: forkTopY,
          x2: -forkHalfW - R * 0.14,
          y2: forkTopY - R * 0.11,
          r: forkThick * 0.72,
          isMoving: true,
          layer: 1,
          partRole: 'fork',
        },
        {
          id: 'pf_funnel_R',
          groupId: 'fork',
          x1: forkHalfW,
          y1: forkTopY,
          x2: forkHalfW + R * 0.14,
          y2: forkTopY - R * 0.11,
          r: forkThick * 0.72,
          isMoving: true,
          layer: 1,
          partRole: 'fork',
        }
      );

      // Fork decorative CNC U-block with flared scoop horns
      plates.push({
        points: [
          { x: -fwOut - R * 0.13, y: forkTopY - R * 0.08 },
          { x: -fwIn - R * 0.11, y: forkTopY - R * 0.14 },
          { x: -fwIn, y: forkTopY },
          { x: -fwIn, y: forkBaseY - forkThick },
          { x: fwIn, y: forkBaseY - forkThick },
          { x: fwIn, y: forkTopY },
          { x: fwIn + R * 0.11, y: forkTopY - R * 0.14 },
          { x: fwOut + R * 0.13, y: forkTopY - R * 0.08 },
          { x: fwOut, y: forkTopY + 8 },
          { x: fwOut, y: forkBaseY + forkThick * 1.15 },
          { x: -fwOut, y: forkBaseY + forkThick * 1.15 },
          { x: -fwOut, y: forkTopY + 8 },
        ],
        layer: 2,
        groupId: 'fork',
        bevel: 3.5,
        hasHazardEdge: [3, 4],
        bolts: [
          { x: -forkHalfW, y: forkBaseY + 2, r: 4 },
          { x: 0, y: forkBaseY + 2, r: 4 },
          { x: forkHalfW, y: forkBaseY + 2, r: 4 },
          { x: -forkHalfW, y: forkTopY + 22, r: 3.2 },
          { x: forkHalfW, y: forkTopY + 22, r: 3.2 },
        ],
        stencil: { text: 'FORK-320T', x: 0, y: forkBaseY + forkThick * 0.2, angle: 0, size: 8.5 },
        isMoving: true,
        impactHeat: closeFrac > 0.9 ? (closeFrac - 0.9) / 0.1 : 0,
      });

      // Solid flat-bottomed plunger pipe (overlapping core pillars — ZERO hollow void!)
      const pSpan = Math.max(4, pipeHalfW - pipeCapR);
      capsules.push(
        {
          id: 'pf_pipe_face',
          groupId: 'pipe',
          x1: -pSpan,
          y1: pipeTipY,
          x2: pSpan,
          y2: pipeTipY,
          r: pipeCapR,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'pipe',
        },
        {
          id: 'pf_pipe_core',
          groupId: 'pipe',
          x1: 0,
          y1: pipeTopY,
          x2: 0,
          y2: pipeTipY,
          r: Math.max(pipeCapR * 1.15, pipeHalfW * 0.72),
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'pipe',
        },
        {
          id: 'pf_pipe_L',
          groupId: 'pipe',
          x1: -pSpan,
          y1: pipeTopY,
          x2: -pSpan,
          y2: pipeTipY,
          r: pipeCapR,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'pipe',
        },
        {
          id: 'pf_pipe_R',
          groupId: 'pipe',
          x1: pSpan,
          y1: pipeTopY,
          x2: pSpan,
          y2: pipeTipY,
          r: pipeCapR,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'pipe',
        }
      );
      const pipeR = pipeHalfW;

      plates.push({
        points: [
          { x: -pipeR, y: pipeTopY },
          { x: pipeR, y: pipeTopY },
          { x: pipeR, y: pipeTipY + pipeCapR },
          { x: -pipeR, y: pipeTipY + pipeCapR },
        ],
        layer: 3,
        groupId: 'pipe',
        bevel: 4,
        hasPocket: true,
        hasHazardEdge: [2, 3],
        bolts: [
          { x: -pipeR * 0.58, y: pipeTopY + 18, r: 3.8 },
          { x: pipeR * 0.58, y: pipeTopY + 18, r: 3.8 },
          { x: -pipeR * 0.58, y: pipeTipY - 4, r: 3.8 },
          { x: pipeR * 0.58, y: pipeTipY - 4, r: 3.8 },
        ],
        stencil: { text: 'PISTON-320', x: 0, y: (pipeTopY + pipeTipY) * 0.5, angle: -Math.PI / 2, size: 9.5 },
        isMoving: true,
        impactHeat: closeFrac > 0.9 ? (closeFrac - 0.9) / 0.1 : 0,
      });

      const anchorY = Math.max(arenaR * 1.24, R * 1.28);
      cylinders.push(
        {
          anchorX: 0,
          anchorY: -anchorY,
          headX: 0,
          headY: pipeTopY,
          barrelRadius: R * 0.095,
          rodRadius: R * 0.052,
          barrelLength: R * 0.42,
          pressure: closeFrac,
          status,
          showHose: true,
          hoseSag: 34,
          label: 'MAIN-P',
        },
        {
          anchorX: -forkHalfW * 0.55,
          anchorY: anchorY,
          headX: -forkHalfW * 0.55,
          headY: forkBaseY + forkThick * 1.15,
          barrelRadius: R * 0.06,
          rodRadius: R * 0.032,
          barrelLength: R * 0.36,
          pressure: closeFrac,
          status,
        },
        {
          anchorX: forkHalfW * 0.55,
          anchorY: anchorY,
          headX: forkHalfW * 0.55,
          headY: forkBaseY + forkThick * 1.15,
          barrelRadius: R * 0.06,
          rodRadius: R * 0.032,
          barrelLength: R * 0.36,
          pressure: closeFrac,
          status,
        }
      );

      // Copies shoot out beside / behind the fork and arc right back into the lively arena flow
      spawnPorts.push(
        { x: -fwOut - 18, y: forkBaseY * 0.5, dirX: -0.68, dirY: -0.73, speedBoost: 1.15 },
        { x: fwOut + 18, y: forkBaseY * 0.5, dirX: 0.68, dirY: -0.73, speedBoost: 1.15 },
        { x: -R * 0.42, y: -R * 0.54, dirX: 0.45, dirY: 0.88, speedBoost: 1.08 },
        { x: R * 0.42, y: -R * 0.54, dirX: -0.45, dirY: 0.88, speedBoost: 1.08 }
      );
      steamVents.push(
        { x: -fwOut, y: forkBaseY, dx: -0.9, dy: 0.3 },
        { x: fwOut, y: forkBaseY, dx: 0.9, dy: 0.3 }
      );

      occupiedArea = (fwOut * 2 * forkThick * 2) + (2 * forkDepth * forkThick * 2) + (pipeR * 2 * pipeLen * 0.65);
      break;
    }

    // 4. REVOLVER: 5 fixed anvil sticks fanning from center hub + spinning L-shaped arm pinning balls against each stick
    case 'revolver': {
      const omega = 1.48; // rad/s
      const armA = t * omega;
      phase01 = ((armA % (Math.PI * 2)) + Math.PI * 2) / (Math.PI * 2) % 1;
      isClosing = true;
      stateLabel = '5’Lİ DÖNER EZME';

      const hubR = R * 0.14;
      const stickLen = R * 0.79;
      const stickR = R * 0.052;
      const armLen = R * 0.83;
      const armR = R * 0.064;
      const footLen = R * 0.21;

      // Central drive hub
      capsules.push({
        id: 'rev_hub',
        groupId: 'rev_hub',
        x1: 0,
        y1: 0,
        x2: 0.01,
        y2: 0,
        r: hubR,
        isMoving: false,
        layer: 2,
      });

      // 5 fixed sticks fanning out
      let nearestDiff = 10;
      let nearestStickA = 0;
      for (let i = 0; i < 5; i++) {
        const sa = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const ca = Math.cos(sa);
        const saSin = Math.sin(sa);
        capsules.push({
          id: `rev_stick_${i}`,
          groupId: `stick_${i}`,
          x1: ca * hubR,
          y1: saSin * hubR,
          x2: ca * stickLen,
          y2: saSin * stickLen,
          r: stickR,
          isMoving: false,
          isCrushFace: true,
          layer: 0,
          partRole: 'stick',
          showBolts: true,
        });

        const diff = Math.abs(Math.atan2(Math.sin(armA - sa), Math.cos(armA - sa)));
        if (diff < nearestDiff) {
          nearestDiff = diff;
          nearestStickA = sa;
        }
      }

      if (nearestDiff < 0.08) {
        slamIntensity = (1 - nearestDiff / 0.08) * 0.7;
        slamPoint = { x: Math.cos(nearestStickA) * R * 0.48, y: Math.sin(nearestStickA) * R * 0.48 };
      }

      // Spinning L-shaped sweeper arm (trailing/leading scoop foot traps balls against next stick!)
      const aca = Math.cos(armA);
      const asa = Math.sin(armA);
      const tipX = aca * armLen;
      const tipY = asa * armLen;
      // Perpendicular forward tangent (CW in canvas Y-down since armA increases)
      const fwdX = -asa;
      const fwdY = aca;
      const footX = tipX + fwdX * footLen;
      const footY = tipY + fwdY * footLen;

      capsules.push(
        {
          id: 'rev_arm_main',
          groupId: 'rev_arm',
          x1: aca * hubR * 0.6,
          y1: asa * hubR * 0.6,
          x2: tipX,
          y2: tipY,
          r: armR,
          isMoving: true,
          isCrushFace: true,
          layer: 2,
          partRole: 'arm',
          showHazard: true,
          stencilText: 'REV-5',
        },
        {
          id: 'rev_arm_foot',
          groupId: 'rev_arm',
          x1: tipX,
          y1: tipY,
          x2: footX,
          y2: footY,
          r: armR * 0.88,
          isMoving: true,
          isCrushFace: true,
          layer: 2,
          partRole: 'foot',
          showHazard: true,
        }
      );

      gears.push(
        { x: 0, y: 0, radius: hubR * 1.48, teeth: 14, angle: armA, layer: 1, colorVariant: 'steel' },
        { x: 0, y: 0, radius: hubR * 0.85, teeth: 10, angle: -armA * 1.4, layer: 3, colorVariant: 'brass', hasHubCap: true }
      );
      pins.push({ x: 0, y: 0, radius: hubR * 0.45, angle: armA, style: 'bolted' });

      // Copies come out RIGHT BEHIND the spinning arm!
      const behindA = armA - 0.42;
      for (const radF of [0.38, 0.56, 0.72]) {
        spawnPorts.push({
          x: Math.cos(behindA) * R * radF,
          y: Math.sin(behindA) * R * radF,
          dirX: Math.sin(behindA),
          dirY: -Math.cos(behindA),
          speedBoost: 1.05,
        });
      }
      occupiedArea = Math.PI * hubR * hubR + 5 * stickLen * stickR * 1.9 + (armLen + footLen) * armR * 2;
      break;
    }

    // 5. CHEVRONS: Two sideways V-shapes sweeping across arena & crossing through each other
    case 'chevrons': {
      const period = 3.4;
      const p = ((t % period) + period) % period / period;
      phase01 = p;
      const sweep = Math.sin(p * Math.PI * 2); // -1 to 1 continuous sweep crossing center twice & pinning walls!
      isClosing = true;
      stateLabel = Math.abs(sweep) < 0.25 ? 'ÇAPRAZ KESİŞİM' : 'DUVAR SÜPÜRME';

      const thick = R * 0.072;
      const wingY = R * 0.84;
      const wingBack = R * 0.56;
      const amp = R * 0.88;

      // Left chevron '<' (concave right, sweeps across arena cupping balls into a shrinking diamond against Right '>'!)
      const tipLX = -R * 0.14 + sweep * amp;
      const tipRX = R * 0.14 - sweep * amp;

      capsules.push(
        {
          id: 'ch_L_top',
          groupId: 'chev_L',
          x1: tipLX,
          y1: 0,
          x2: tipLX + wingBack,
          y2: -wingY,
          r: thick,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'jaw',
          showHazard: true,
        },
        {
          id: 'ch_L_bot',
          groupId: 'chev_L',
          x1: tipLX,
          y1: 0,
          x2: tipLX + wingBack,
          y2: wingY,
          r: thick,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'jaw',
          showHazard: true,
        },
        {
          id: 'ch_R_top',
          groupId: 'chev_R',
          x1: tipRX,
          y1: 0,
          x2: tipRX - wingBack,
          y2: -wingY,
          r: thick,
          isMoving: true,
          isCrushFace: true,
          layer: 2,
          partRole: 'jaw',
          showHazard: true,
        },
        {
          id: 'ch_R_bot',
          groupId: 'chev_R',
          x1: tipRX,
          y1: 0,
          x2: tipRX - wingBack,
          y2: wingY,
          r: thick,
          isMoving: true,
          isCrushFace: true,
          layer: 2,
          partRole: 'jaw',
          showHazard: true,
        }
      );

      pins.push(
        { x: tipLX, y: 0, radius: thick * 0.65, angle: 0, style: 'bronze' },
        { x: tipRX, y: 0, radius: thick * 0.65, angle: 0, style: 'chrome' }
      );

      const anchorX = Math.max(arenaR * 1.28, R * 1.32);
      cylinders.push(
        {
          anchorX: -anchorX,
          anchorY: 0,
          headX: tipLX,
          headY: 0,
          barrelRadius: R * 0.068,
          rodRadius: R * 0.034,
          barrelLength: R * 0.36,
          pressure: 1 - Math.abs(sweep),
          status: Math.abs(sweep) < 0.2 ? 'slam' : 'extend',
          showHose: true,
          hoseSag: -28,
          label: 'CHV-L',
        },
        {
          anchorX: anchorX,
          anchorY: 0,
          headX: tipRX,
          headY: 0,
          barrelRadius: R * 0.068,
          rodRadius: R * 0.034,
          barrelLength: R * 0.36,
          pressure: 1 - Math.abs(sweep),
          status: Math.abs(sweep) < 0.2 ? 'slam' : 'extend',
          showHose: true,
          hoseSag: 28,
          label: 'CHV-R',
        }
      );

      if (Math.abs(sweep) < 0.04) {
        slamIntensity = 0.72;
        slamPoint = { x: 0, y: 0 };
      }

      // Copies fire up and down from where they were caught
      spawnPorts.push(
        { x: 0, y: -R * 0.68, dirX: 0, dirY: -1, speedBoost: 1.15 },
        { x: 0, y: R * 0.68, dirX: 0, dirY: 1, speedBoost: 1.15 },
        { x: -R * 0.35, y: -R * 0.62, dirX: -0.3, dirY: -0.95, speedBoost: 1.1 },
        { x: R * 0.35, y: R * 0.62, dirX: 0.3, dirY: 0.95, speedBoost: 1.1 }
      );
      occupiedArea = 4 * Math.hypot(wingBack, wingY) * thick * 1.85;
      break;
    }

    // 6. THE HAWK: Two hinged L-rams swing in wide arc, fold legs into sealed box, slide together & SMASH!
    case 'the-hawk': {
      const period = 3.4;
      const p = ((t % period) + period) % period / period;
      phase01 = p;

      let swingFrac = 0; // 0 = wide open wings, 1 = vertical box walls
      let foldFrac = 0; // 0 = unfolded down, 1 = folded inward flat
      let slideFrac = 0; // 0 = wide box, 1 = slammed flat shut
      let status: HydraulicCylinder['status'] = 'idle';

      if (p < 0.28) {
        // Wide scoop inward
        const u = easeInOutCubic(p / 0.28);
        swingFrac = u * 0.85;
        foldFrac = u * 0.45;
        slideFrac = 0;
        status = 'extend';
        stateLabel = 'PENÇE SÜPÜRME';
      } else if (p < 0.48) {
        // Fold legs up & lock sealed box
        const u = easeInOutCubic((p - 0.28) / 0.2);
        swingFrac = 0.85 + u * 0.15;
        foldFrac = 0.45 + u * 0.55;
        slideFrac = 0;
        isClosing = true;
        status = 'extend';
        stateLabel = 'KUTU KİLİTLEME';
      } else if (p < 0.64) {
        // Hard hydraulic slam!
        const u = (p - 0.48) / 0.16;
        swingFrac = 1;
        foldFrac = 1;
        slideFrac = easeInQuart(u);
        isClosing = true;
        status = u > 0.72 ? 'slam' : 'extend';
        stateLabel = 'ŞAHİN DARBESİ';
        if (u > 0.92) {
          slamIntensity = 1.0;
          slamPoint = { x: 0, y: R * 0.05 };
        }
      } else if (p < 0.73) {
        swingFrac = 1;
        foldFrac = 1;
        slideFrac = 1;
        status = 'slam';
        stateLabel = '520T KİLİT';
      } else {
        // Smooth retract & open wings
        const u = easeInOutCubic((p - 0.73) / 0.27);
        slideFrac = Math.max(0, 1 - u * 1.4);
        swingFrac = 1 - u;
        foldFrac = 1 - u;
        status = 'retract';
        stateLabel = 'KANAT AÇILIŞI';
      }

      const thick = R * 0.082;
      const upperLen = R * 0.62;
      const legLen = R * 0.44;
      const topSlideX = R * 0.48 * (1 - slideFrac) + thick * 0.92;
      const shoulderY = -R * 0.42;

      for (const side of [-1, 1] as const) {
        const gid = side < 0 ? 'hawk_L' : 'hawk_R';
        const sfx = side < 0 ? 'L' : 'R';
        const sx = side * topSlideX;
        const sy = shoulderY;

        // Arm swings from angled outward (48 deg) to vertical (0 deg)
        const armAngleFromVert = side * (1 - swingFrac) * 0.78;
        const ex = sx + Math.sin(armAngleFromVert) * upperLen;
        const ey = sy + Math.cos(armAngleFromVert) * upperLen;

        // Top lid lip (keeps balls from popping straight up during box lock)
        const lidLen = Math.min(R * 0.38, topSlideX - thick * 0.65);
        if (lidLen > 5) {
          capsules.push({
            id: `hk_lid_${sfx}`,
            groupId: gid,
            x1: sx,
            y1: sy,
            x2: sx - side * lidLen * foldFrac,
            y2: sy,
            r: thick * 0.78,
            isMoving: true,
            isCrushFace: true,
            layer: 1,
            partRole: 'jaw',
          });
        }

        // Main hinged leg beam
        capsules.push({
          id: `hk_up_${sfx}`,
          groupId: gid,
          x1: sx,
          y1: sy,
          x2: ex,
          y2: ey,
          r: thick,
          isMoving: true,
          isCrushFace: true,
          layer: 2,
          partRole: 'arm',
          showHazard: true,
          stencilText: `HWK-${sfx}`,
        });

        // Lower folding scoop leg (folds inward from downward-outward to flat horizontal bottom of sealed box!)
        const openLegA = Math.PI / 2 - side * 0.45;
        const closedLegA = side < 0 ? 0 : Math.PI; // points straight inward!
        // Shortest interpolation toward inward bottom
        const legA = openLegA + (closedLegA - openLegA) * foldFrac;
        const effLegLen = Math.min(legLen, slideFrac > 0.05 ? Math.max(8, topSlideX * 0.96) : legLen);
        const fx = ex + Math.cos(legA) * effLegLen;
        const fy = ey + Math.sin(legA) * effLegLen;

        capsules.push({
          id: `hk_leg_${sfx}`,
          groupId: gid,
          x1: ex,
          y1: ey,
          x2: fx,
          y2: fy,
          r: thick * 0.88,
          isMoving: true,
          isCrushFace: true,
          layer: 2,
          partRole: 'foot',
        });

        // Pivot joints
        pins.push(
          { x: sx, y: sy, radius: thick * 0.95, angle: armAngleFromVert, style: 'bolted' },
          { x: ex, y: ey, radius: thick * 0.85, angle: legA, style: 'bronze' }
        );

        // Main sliding hydraulic actuator
        const ancX = Math.max(arenaR * 1.24, R * 1.28);
        cylinders.push({
          anchorX: side * ancX,
          anchorY: shoulderY,
          headX: sx,
          headY: sy,
          barrelRadius: R * 0.068,
          rodRadius: R * 0.034,
          barrelLength: R * 0.38,
          pressure: slideFrac,
          status,
          showHose: true,
          hoseSag: -28,
        });
        // Secondary excavator elbow cylinder
        cylinders.push({
          anchorX: sx + side * R * 0.16,
          anchorY: sy + upperLen * 0.35,
          headX: ex + Math.cos(legA) * effLegLen * 0.4,
          headY: ey + Math.sin(legA) * effLegLen * 0.4 + R * 0.06,
          barrelRadius: R * 0.032,
          rodRadius: R * 0.017,
          barrelLength: R * 0.18,
          pressure: foldFrac,
          status,
        });

        // Side spawn pockets beside pressed legs
        spawnPorts.push(
          { x: side * Math.min(arenaR * 0.78, Math.abs(ex) + thick + 28), y: (sy + ey) * 0.5, dirX: side * 0.92, dirY: -0.35, speedBoost: 1.15 },
          { x: side * Math.min(arenaR * 0.72, Math.abs(ex) + thick + 24), y: ey + 24, dirX: side * 0.75, dirY: 0.65, speedBoost: 1.1 }
        );
        steamVents.push({ x: sx + side * thick, y: sy, dx: side, dy: -0.5 });
      }

      occupiedArea = 2 * (upperLen + legLen + R * 0.25) * thick * 2.0;
      break;
    }

    // 7. HOOK CRUSH: Two S-shaped double hooks spinning in opposite directions, closing twin lens pockets!
    case 'hook-crush': {
      const omega = 1.08;
      const aA = t * omega;
      const aB = -t * omega + Math.PI;
      phase01 = ((aA % Math.PI) + Math.PI) / Math.PI % 1;
      isClosing = true;
      stateLabel = 'ÇİFT S-KANCA';

      const arcR = R * 0.445;
      const thick = R * 0.064;

      // Exact symmetric double-crescent S-hooks counter-rotating so opposing arcs close TWO wide lens pockets every half turn!
      for (const [hookIdx, baseA, gid, layer] of [
        [0, aA, 'shook_A', 1],
        [1, aB, 'shook_B', 2],
      ] as const) {
        const dir = hookIdx === 0 ? 1 : -1;
        for (const [lobe, ang] of [
          [1, baseA],
          [2, baseA + Math.PI],
        ] as const) {
          const cx = Math.cos(ang) * arcR;
          const cy = Math.sin(ang) * arcR;
          const sA = ang + Math.PI;
          const eA = ang + Math.PI - dir * Math.PI * 0.97;
          addArcCapsules(
            capsules,
            `hc_${gid}_${lobe}`,
            gid,
            cx,
            cy,
            arcR,
            sA,
            eA,
            thick,
            10,
            layer,
            true
          );
          plates.push(buildArcPlate(cx, cy, arcR, thick * 0.96, sA, eA, 11, gid, layer, true, 3));
        }
      }

      const rel = Math.abs(Math.sin(aA - aB));
      if (rel < 0.08) {
        slamIntensity = (1 - rel / 0.08) * 0.65;
        slamPoint = { x: 0, y: 0 };
      }

      gears.push(
        { x: 0, y: 0, radius: R * 0.16, teeth: 14, angle: aA, layer: 0, colorVariant: 'dark' },
        { x: 0, y: 0, radius: R * 0.11, teeth: 10, angle: aB, layer: 3, colorVariant: 'brass', hasHubCap: true }
      );
      pins.push({ x: 0, y: 0, radius: R * 0.055, angle: aA, style: 'chrome' });

      // Spawn tips perpendicular to crossing
      const midA = (aA + aB) * 0.5;
      for (let k = 0; k < 4; k++) {
        const pa = midA + (k * Math.PI) / 2;
        spawnPorts.push({
          x: Math.cos(pa) * R * 0.74,
          y: Math.sin(pa) * R * 0.74,
          dirX: Math.cos(pa),
          dirY: Math.sin(pa),
          speedBoost: 1.05,
        });
      }
      occupiedArea = 4 * (Math.PI * arcR) * thick * 1.65;
      break;
    }

    // 8. CORNER HOOKS: Four half-circle hooks pinned near corners, sweeping center, walls & corners!
    case 'corner-hooks': {
      const omega = 1.72;
      phase01 = (((t * omega) % (Math.PI * 2)) + Math.PI * 2) / (Math.PI * 2) % 1;
      isClosing = true;
      stateLabel = '4 KÖŞE SÜPÜRME';

      const pivotDist = R * 0.54;
      const hookR = R * 0.45;
      const thick = R * 0.058;

      for (let i = 0; i < 4; i++) {
        const ca = Math.PI / 4 + (i * Math.PI) / 2;
        const px = Math.cos(ca) * pivotDist;
        const py = Math.sin(ca) * pivotDist;
        const dir = i % 2 === 0 ? 1 : -1;
        // Phase aligned toward inward center so neighboring counter-rotating hooks cross deep in center & along walls!
        const inward = ca + Math.PI;
        const spinA = inward + t * omega * dir + (i >= 2 ? Math.PI * 0.15 : 0);
        const gid = `chook_${i}`;

        const arcCx = px + Math.cos(spinA) * hookR;
        const arcCy = py + Math.sin(spinA) * hookR;
        const sA = spinA + Math.PI;
        const eA = spinA + Math.PI - dir * Math.PI * 0.96;

        addArcCapsules(
          capsules,
          `cn_${i}`,
          gid,
          arcCx,
          arcCy,
          hookR,
          sA,
          eA,
          thick,
          10,
          (i % 2) + 1,
          true,
          'center'
        );
        plates.push(
          buildArcPlate(arcCx, arcCy, hookR, thick * 0.96, sA, eA, 11, gid, (i % 2) + 1, true, 3)
        );
        gears.push({
          x: px,
          y: py,
          radius: R * 0.125,
          teeth: 12,
          angle: spinA,
          layer: 0,
          colorVariant: i % 2 === 0 ? 'steel' : 'brass',
        });
        pins.push({ x: px, y: py, radius: R * 0.055, angle: spinA, style: 'bolted' });
      }

      spawnPorts.push(
        { x: 0, y: -R * 0.56, dirX: 0, dirY: 1, speedBoost: 1.0 },
        { x: 0, y: R * 0.56, dirX: 0, dirY: -1, speedBoost: 1.0 },
        { x: -R * 0.56, y: 0, dirX: 1, dirY: 0, speedBoost: 1.0 },
        { x: R * 0.56, y: 0, dirX: -1, dirY: 0, speedBoost: 1.0 },
        { x: 0, y: 0, dirX: Math.cos(t * 2), dirY: Math.sin(t * 2), speedBoost: 1.05 }
      );
      occupiedArea = 4 * (Math.PI * hookR * 0.92) * thick * 1.45;
      break;
    }

    // 9. BIG PRESS: One giant heavy press head that drives straight down onto the bottom arena wall/anvil
    case 'big-press':
    case 'sw-press': {
      const period = 2.9;
      const p = ((t % period) + period) % period / period;
      phase01 = p;
      let closeFrac = 0;
      let status: HydraulicCylinder['status'] = 'idle';
      if (p < 0.16) {
        closeFrac = 0;
        stateLabel = 'ÜST BEKLEME';
      } else if (p < 0.44) {
        const u = (p - 0.16) / 0.28;
        closeFrac = easeInQuart(u);
        isClosing = true;
        status = u > 0.78 ? 'slam' : 'extend';
        stateLabel = u > 0.78 ? '850T İNİŞ!' : 'AĞIR BASKI';
        if (u > 0.93) {
          slamIntensity = 1.0;
          slamPoint = { x: 0, y: arenaR * 0.84 };
        }
      } else if (p < 0.56) {
        closeFrac = 1;
        status = 'slam';
        stateLabel = 'TAM TONAJ';
      } else if (p < 0.92) {
        const u = (p - 0.56) / 0.36;
        closeFrac = 1 - easeOutCubic(u);
        status = 'retract';
        stateLabel = 'HİDROLİK KALKIŞ';
      } else {
        closeFrac = 0;
        stateLabel = 'HAZIR';
      }

      const halfW = R * 0.62;
      const thick = R * 0.135;
      const crownH = R * 0.26;
      const topY = -R * 0.48;
      // Compute bottom target that firmly meets lower arena wall (slightly curved matching inner floor)
      const bottomY = arenaR * 0.88 - thick;
      const headY = topY + (bottomY - topY) * closeFrac;

      // Main bottom crushing face (gently contoured 3-segment shoe so it pinches along curved rings AND flat silos!)
      const dropCenter = R * 0.06;
      capsules.push(
        {
          id: 'bp_face_mid',
          groupId: 'big_platen',
          x1: -halfW * 0.48,
          y1: headY + dropCenter,
          x2: halfW * 0.48,
          y2: headY + dropCenter,
          r: thick,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'platen',
          showHazard: true,
        },
        {
          id: 'bp_face_L',
          groupId: 'big_platen',
          x1: -halfW,
          y1: headY - R * 0.04,
          x2: -halfW * 0.48,
          y2: headY + dropCenter,
          r: thick * 0.96,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'platen',
        },
        {
          id: 'bp_face_R',
          groupId: 'big_platen',
          x1: halfW * 0.48,
          y1: headY + dropCenter,
          x2: halfW,
          y2: headY - R * 0.04,
          r: thick * 0.96,
          isMoving: true,
          isCrushFace: true,
          layer: 1,
          partRole: 'platen',
        },
        // Upper crown solid barrier
        {
          id: 'bp_crown',
          groupId: 'big_platen',
          x1: -halfW * 0.9,
          y1: headY - crownH,
          x2: halfW * 0.9,
          y2: headY - crownH,
          r: thick * 0.85,
          isMoving: true,
          layer: 0,
          partRole: 'backplate',
        }
      );

      // Fixed bottom steel anvil plate anchored to lower floor (ensures 100% consistent flat slam on EVERY arena shape!)
      const anvilY = arenaR * 0.88;
      capsules.push({
        id: 'bp_anvil',
        groupId: 'arena_wall',
        x1: -halfW * 0.72,
        y1: anvilY + thick * 0.55,
        x2: halfW * 0.72,
        y2: anvilY + thick * 0.55,
        r: thick * 0.5,
        isMoving: false,
        isCrushFace: true,
        layer: 0,
      });
      plates.push({
        points: [
          { x: -halfW * 0.74, y: anvilY + thick * 0.04 },
          { x: halfW * 0.74, y: anvilY + thick * 0.04 },
          { x: halfW * 0.82, y: anvilY + thick * 0.95 },
          { x: -halfW * 0.82, y: anvilY + thick * 0.95 },
        ],
        layer: 0,
        groupId: 'arena_wall',
        bevel: 2,
        hasHazardEdge: [0, 1],
        bolts: [
          { x: -halfW * 0.56, y: anvilY + thick * 0.52, r: 3.5 },
          { x: halfW * 0.56, y: anvilY + thick * 0.52, r: 3.5 },
        ],
        isMoving: false,
        impactHeat: closeFrac > 0.9 ? (closeFrac - 0.9) / 0.1 : 0,
      });

      const crownTop = headY - crownH - thick * 0.7;
      const shoeBot = headY + dropCenter + thick;
      plates.push({
        points: [
          { x: -halfW * 0.98, y: crownTop },
          { x: halfW * 0.98, y: crownTop },
          { x: halfW + thick * 0.75, y: headY + thick * 0.5 },
          { x: halfW * 0.48, y: shoeBot },
          { x: -halfW * 0.48, y: shoeBot },
          { x: -halfW - thick * 0.75, y: headY + thick * 0.5 },
        ],
        layer: 2,
        groupId: 'big_platen',
        bevel: 5,
        hasPocket: true,
        hasHazardEdge: [3, 4],
        bolts: [
          { x: -halfW * 0.78, y: crownTop + 16, r: 5 },
          { x: -halfW * 0.28, y: crownTop + 16, r: 5 },
          { x: halfW * 0.28, y: crownTop + 16, r: 5 },
          { x: halfW * 0.78, y: crownTop + 16, r: 5 },
          { x: -halfW * 0.72, y: headY + 4, r: 4.2 },
          { x: halfW * 0.72, y: headY + 4, r: 4.2 },
        ],
        stencil: {
          text: 'NX-850 TON // HYDRAULIC',
          x: 0,
          y: headY - crownH * 0.35,
          angle: 0,
          size: 11,
        },
        isMoving: true,
        impactHeat: closeFrac > 0.9 ? (closeFrac - 0.9) / 0.1 : 0,
      });

      const anchorY = Math.max(arenaR * 1.28, R * 1.32);
      cylinders.push(
        {
          anchorX: -halfW * 0.52,
          anchorY: -anchorY,
          headX: -halfW * 0.52,
          headY: crownTop,
          barrelRadius: R * 0.088,
          rodRadius: R * 0.048,
          barrelLength: R * 0.45,
          pressure: closeFrac,
          status,
          showHose: true,
          hoseSag: -30,
          label: 'CYL-A',
        },
        {
          anchorX: halfW * 0.52,
          anchorY: -anchorY,
          headX: halfW * 0.52,
          headY: crownTop,
          barrelRadius: R * 0.088,
          rodRadius: R * 0.048,
          barrelLength: R * 0.45,
          pressure: closeFrac,
          status,
          showHose: true,
          hoseSag: 30,
          label: 'CYL-B',
        }
      );

      // Copies pop out beside the press head (above/beside clearance channels)
      const sideX = Math.min(arenaR * 0.74, halfW * 0.76);
      const ejectY = Math.max(-arenaR * 0.62, crownTop - 28);
      spawnPorts.push(
        { x: -sideX, y: ejectY, dirX: -0.55, dirY: -0.83, speedBoost: 1.2 },
        { x: sideX, y: ejectY, dirX: 0.55, dirY: -0.83, speedBoost: 1.2 },
        { x: 0, y: ejectY, dirX: 0, dirY: -1, speedBoost: 1.15 }
      );
      steamVents.push(
        { x: -halfW, y: headY, dx: -0.9, dy: -0.4 },
        { x: halfW, y: headY, dx: 0.9, dy: -0.4 }
      );

      occupiedArea = halfW * 2.05 * (crownH + thick * 1.9);
      break;
    }

    // 10. TWIN STICKS: Two counter-rotating arms ending in C-shaped wall scoops that gather & smash
    case 'twin-sticks': {
      const omega = 1.38;
      const aA = -Math.PI / 2 + t * omega;
      const aB = -Math.PI / 2 - t * omega + Math.PI;
      phase01 = ((t * omega) % Math.PI) / Math.PI;
      isClosing = true;
      stateLabel = 'KEPÇE TOPLAMA';

      const hubR = R * 0.13;
      const armLen = R * 0.72;
      const armThick = R * 0.056;
      const scoopR = R * 0.18;

      for (const [idx, ang, dir, gid, layer] of [
        [0, aA, 1, 'twin_A', 1],
        [1, aB, -1, 'twin_B', 2],
      ] as const) {
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const tx = ca * armLen;
        const ty = sa * armLen;

        capsules.push({
          id: `ts_arm_${idx}`,
          groupId: gid,
          x1: ca * hubR * 0.6,
          y1: sa * hubR * 0.6,
          x2: tx,
          y2: ty,
          r: armThick,
          isMoving: true,
          isCrushFace: true,
          layer,
          partRole: 'arm',
          showBolts: true,
          stencilText: idx === 0 ? 'TS-A' : 'TS-B',
        });

        // Curved C-shaped scoop bucket facing rotation direction `dir`
        const bucketCx = ca * (armLen + scoopR * 0.25) - sa * dir * scoopR * 0.62;
        const bucketCy = sa * (armLen + scoopR * 0.25) + ca * dir * scoopR * 0.62;
        const startArc = ang - dir * 1.45;
        const endArc = ang + dir * 0.55;
        addArcCapsules(
          capsules,
          `ts_scoop_${idx}`,
          gid,
          bucketCx,
          bucketCy,
          scoopR,
          startArc,
          endArc,
          armThick * 0.88,
          6,
          layer,
          true,
          'default',
          true
        );
        plates.push(
          buildArcPlate(bucketCx, bucketCy, scoopR, armThick * 0.85, startArc, endArc, 7, gid, layer, true, 2)
        );
      }

      const diff = Math.abs(Math.atan2(Math.sin(aA - aB), Math.cos(aA - aB)));
      if (diff < 0.11) {
        slamIntensity = (1 - diff / 0.11) * 0.85;
        const ma = aA;
        slamPoint = { x: Math.cos(ma) * R * 0.55, y: Math.sin(ma) * R * 0.55 };
        stateLabel = 'KEPÇE ÇARPIŞMASI';
      }

      gears.push(
        { x: 0, y: 0, radius: hubR * 1.5, teeth: 14, angle: aA, layer: 0, colorVariant: 'steel' },
        { x: 0, y: 0, radius: hubR * 0.9, teeth: 10, angle: aB, layer: 3, colorVariant: 'brass', hasHubCap: true }
      );
      pins.push({ x: 0, y: 0, radius: hubR * 0.45, angle: aA, style: 'bolted' });

      // Spawn in the open wake opposite the collision side
      const wakeA = aA + Math.PI;
      spawnPorts.push(
        { x: Math.cos(wakeA) * R * 0.5, y: Math.sin(wakeA) * R * 0.5, dirX: Math.cos(wakeA), dirY: Math.sin(wakeA), speedBoost: 1.1 },
        { x: Math.cos(aA - 0.5) * R * 0.46, y: Math.sin(aA - 0.5) * R * 0.46, dirX: Math.sin(aA), dirY: -Math.cos(aA), speedBoost: 1.05 },
        { x: Math.cos(aB + 0.5) * R * 0.46, y: Math.sin(aB + 0.5) * R * 0.46, dirX: -Math.sin(aB), dirY: Math.cos(aB), speedBoost: 1.05 }
      );
      occupiedArea = 2 * (armLen * armThick * 2 + scoopR * 2.1 * armThick * 1.8) + Math.PI * hubR * hubR;
      break;
    }

    // 11. SPINNING HOOKS: Two half-circle hooks pinned by one end to center gear, counter-rotating (Viral #1!)
    case 'spinning-hooks': {
      const omega = 1.42;
      const aA = t * omega;
      const aB = -t * omega + Math.PI;
      phase01 = ((t * omega) % Math.PI) / Math.PI;
      isClosing = true;
      stateLabel = 'MERKEZ DİŞLİ';

      const hookR = R * 0.445;
      const thick = R * 0.068;

      for (const [idx, ang, dir, gid, layer] of [
        [0, aA, 1, 'sph_A', 1],
        [1, aB, -1, 'sph_B', 2],
      ] as const) {
        const cx = Math.cos(ang) * hookR;
        const cy = Math.sin(ang) * hookR;
        const sA = ang + Math.PI;
        const eA = ang + Math.PI - dir * Math.PI * 0.96;
        addArcCapsules(capsules, `sph_${idx}`, gid, cx, cy, hookR, sA, eA, thick, 11, layer, true, 'default', true);
        plates.push(buildArcPlate(cx, cy, hookR, thick * 0.96, sA, eA, 12, gid, layer, true, 4));
      }

      const diff = Math.abs(Math.atan2(Math.sin(aA - aB), Math.cos(aA - aB)));
      if (diff < 0.12) {
        slamIntensity = (1 - diff / 0.12) * 0.78;
        slamPoint = { x: Math.cos(aA) * hookR, y: Math.sin(aA) * hookR };
        stateLabel = 'MERCEK EZME';
      }

      // Prominent industrial center gear assembly
      gears.push(
        { x: 0, y: 0, radius: R * 0.2, teeth: 18, angle: aA, layer: 0, colorVariant: 'dark' },
        { x: 0, y: 0, radius: R * 0.145, teeth: 14, angle: aB, layer: 3, colorVariant: 'brass', hasHubCap: true }
      );
      pins.push({ x: 0, y: 0, radius: R * 0.062, angle: aA, style: 'bolted' });

      // Copies pour out of the tip where hooks cross
      const tipA = aA;
      spawnPorts.push(
        { x: Math.cos(tipA) * R * 0.82, y: Math.sin(tipA) * R * 0.82, dirX: Math.cos(tipA + 0.3), dirY: Math.sin(tipA + 0.3), speedBoost: 1.15 },
        { x: Math.cos(tipA + Math.PI) * R * 0.56, y: Math.sin(tipA + Math.PI) * R * 0.56, dirX: Math.cos(tipA + Math.PI), dirY: Math.sin(tipA + Math.PI), speedBoost: 1.08 },
        { x: Math.cos(tipA + Math.PI / 2) * R * 0.62, y: Math.sin(tipA + Math.PI / 2) * R * 0.62, dirX: Math.cos(tipA + Math.PI / 2), dirY: Math.sin(tipA + Math.PI / 2), speedBoost: 1.05 },
        { x: Math.cos(tipA - Math.PI / 2) * R * 0.62, y: Math.sin(tipA - Math.PI / 2) * R * 0.62, dirX: Math.cos(tipA - Math.PI / 2), dirY: Math.sin(tipA - Math.PI / 2), speedBoost: 1.05 }
      );
      occupiedArea = 2 * (Math.PI * hookR) * thick * 1.68 + Math.PI * (R * 0.15) ** 2;
      break;
    }

    // 12. BEAT HOOKS: Two hooks on separate upper & lower geared pivots meeting once per turn in the center!
    case 'beat-hooks': {
      const omega = 1.85;
      const aTop = Math.PI / 2 + t * omega;
      const aBot = -Math.PI / 2 - t * omega;
      phase01 = ((t * omega) % (Math.PI * 2)) / (Math.PI * 2);
      isClosing = true;
      stateLabel = 'DİŞLİ SENKRON';

      const pivotOffY = R * 0.36;
      const hookR = R * 0.48;
      const thick = R * 0.066;

      // Upper semicircular hook pinned at (0, -pivotOffY) rotating CW (-1 concave sweep scoops balls inward!)
      const topCx = Math.cos(aTop) * hookR;
      const topCy = -pivotOffY + Math.sin(aTop) * hookR;
      const tStart = aTop + Math.PI;
      const tEnd = aTop + Math.PI - Math.PI * 0.97;
      addArcCapsules(capsules, 'bh_top', 'bh_top', topCx, topCy, hookR, tStart, tEnd, thick, 11, 1, true);
      plates.push(buildArcPlate(topCx, topCy, hookR, thick * 0.96, tStart, tEnd, 12, 'bh_top', 1, true, 4));

      // Lower semicircular hook pinned at (0, +pivotOffY) rotating CCW (+1 concave sweep cupping center against upper hook!)
      const botCx = Math.cos(aBot) * hookR;
      const botCy = pivotOffY + Math.sin(aBot) * hookR;
      const bStart = aBot + Math.PI;
      const bEnd = aBot + Math.PI + Math.PI * 0.97;
      addArcCapsules(capsules, 'bh_bot', 'bh_bot', botCx, botCy, hookR, bStart, bEnd, thick, 11, 2, true);
      plates.push(buildArcPlate(botCx, botCy, hookR, thick * 0.96, bStart, bEnd, 12, 'bh_bot', 2, true, 4));

      // Meshing spur gears on upper, lower, and background idler axles!
      gears.push(
        { x: 0, y: -pivotOffY, radius: R * 0.22, teeth: 16, angle: aTop, layer: -1, colorVariant: 'steel' },
        { x: 0, y: pivotOffY, radius: R * 0.22, teeth: 16, angle: aBot + Math.PI / 16, layer: -1, colorVariant: 'steel' },
        { x: -R * 0.16, y: 0, radius: R * 0.13, teeth: 10, angle: -aTop * 1.6, layer: -1, colorVariant: 'brass' },
        { x: R * 0.16, y: 0, radius: R * 0.13, teeth: 10, angle: -aTop * 1.6, layer: -1, colorVariant: 'brass' }
      );
      pins.push(
        { x: 0, y: -pivotOffY, radius: R * 0.068, angle: aTop, style: 'bolted' },
        { x: 0, y: pivotOffY, radius: R * 0.068, angle: aBot, style: 'bolted' }
      );

      const meetCos = Math.cos(t * omega);
      if (meetCos > 0.96) {
        slamIntensity = (meetCos - 0.96) / 0.04;
        slamPoint = { x: 0, y: 0 };
        stateLabel = 'MERKEZ VURUŞ!';
      }

      // Copies spray out BOTH left and right tips of the horizontal pocket
      spawnPorts.push(
        { x: -R * 0.68, y: 0, dirX: -1, dirY: 0, speedBoost: 1.25 },
        { x: R * 0.68, y: 0, dirX: 1, dirY: 0, speedBoost: 1.25 },
        { x: -R * 0.62, y: -R * 0.2, dirX: -0.94, dirY: -0.34, speedBoost: 1.15 },
        { x: R * 0.62, y: R * 0.2, dirX: 0.94, dirY: 0.34, speedBoost: 1.15 }
      );
      occupiedArea = 2 * (hookR * 2.3 * thick * 1.8 + hookR * thick * 1.3);
      break;
    }

    // 13. BEAT ARMS: Two L-shaped arms pinned at center turning in opposite directions, meeting twice per turn
    case 'beat-arms': {
      const omega = 1.62;
      const aA = t * omega;
      const aB = -t * omega + Math.PI;
      phase01 = ((t * omega) % Math.PI) / Math.PI;
      isClosing = true;
      stateLabel = 'İKİZ L-KOL';

      const hubR = R * 0.13;
      const armLen = R * 0.66;
      const footLen = R * 0.29;
      const thick = R * 0.068;

      for (const [idx, ang, dir, gid, layer] of [
        [0, aA, 1, 'ba_A', 1],
        [1, aB, -1, 'ba_B', 2],
      ] as const) {
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const ex = ca * armLen;
        const ey = sa * armLen;
        // Forward tangent foot
        const fx = ex - sa * dir * footLen;
        const fy = ey + ca * dir * footLen;

        capsules.push(
          {
            id: `ba_arm_${idx}`,
            groupId: gid,
            x1: ca * hubR * 0.4,
            y1: sa * hubR * 0.4,
            x2: ex,
            y2: ey,
            r: thick,
            isMoving: true,
            isCrushFace: true,
            layer,
            partRole: 'arm',
            showBolts: true,
            stencilText: idx === 0 ? 'BA-01' : 'BA-02',
          },
          {
            id: `ba_foot_${idx}`,
            groupId: gid,
            x1: ex,
            y1: ey,
            x2: fx,
            y2: fy,
            r: thick * 0.95,
            isMoving: true,
            isCrushFace: true,
            layer,
            partRole: 'foot',
            showHazard: true,
          }
        );
        pins.push({ x: ex, y: ey, radius: thick * 0.58, angle: ang, style: 'bronze' });
      }

      const diff = Math.abs(Math.atan2(Math.sin(aA - aB), Math.cos(aA - aB)));
      if (diff < 0.14) {
        slamIntensity = (1 - diff / 0.14) * 0.9;
        slamPoint = { x: Math.cos(aA) * armLen * 0.65, y: Math.sin(aA) * armLen * 0.65 };
        stateLabel = 'ÇİFT ÇARPMA!';
      }

      gears.push(
        { x: 0, y: 0, radius: hubR * 1.55, teeth: 14, angle: aA, layer: 0, colorVariant: 'steel' },
        { x: 0, y: 0, radius: hubR * 0.92, teeth: 10, angle: aB, layer: 3, colorVariant: 'brass', hasHubCap: true }
      );
      pins.push({ x: 0, y: 0, radius: hubR * 0.48, angle: aA, style: 'bolted' });

      // Copies eject just past the arms' feet
      const pastA = aA;
      spawnPorts.push(
        { x: Math.cos(pastA) * R * 0.84, y: Math.sin(pastA) * R * 0.84, dirX: Math.cos(pastA), dirY: Math.sin(pastA), speedBoost: 1.15 },
        { x: Math.cos(pastA + Math.PI) * R * 0.55, y: Math.sin(pastA + Math.PI) * R * 0.55, dirX: Math.cos(pastA + Math.PI), dirY: Math.sin(pastA + Math.PI), speedBoost: 1.1 },
        { x: Math.cos(pastA + 0.65) * R * 0.65, y: Math.sin(pastA + 0.65) * R * 0.65, dirX: Math.cos(pastA + 0.65), dirY: Math.sin(pastA + 0.65), speedBoost: 1.05 },
        { x: Math.cos(pastA - 0.65) * R * 0.65, y: Math.sin(pastA - 0.65) * R * 0.65, dirX: Math.cos(pastA - 0.65), dirY: Math.sin(pastA - 0.65), speedBoost: 1.05 }
      );
      occupiedArea = 2 * (armLen + footLen) * thick * 2.0 + Math.PI * hubR * hubR;
      break;
    }

    // 14. WALL ARMS: Two twin-arm rotary crushers built into LEFT & RIGHT walls alternating left, right, left, right!
    case 'wall-arms': {
      const omega = 1.65;
      phase01 = ((t * omega) % (Math.PI * 2)) / (Math.PI * 2);
      isClosing = true;

      const mountX = Math.min(arenaR * 0.88, R * 0.86);
      const armLen = R * 0.56;
      const footLen = R * 0.21;
      const thick = R * 0.056;

      let leftBeat = 0;
      let rightBeat = 0;

      for (const side of [-1, 1] as const) {
        const sfx = side < 0 ? 'L' : 'R';
        const px = side * mountX;
        const inwardBase = side < 0 ? 0 : Math.PI;
        const phaseOffset = side < 0 ? 0 : Math.PI; // alternates LEFT, RIGHT, LEFT, RIGHT!
        const aTop = inwardBase + t * omega + phaseOffset;
        const aBot = inwardBase - t * omega - phaseOffset;

        for (const [k, ang, dir, layer] of [
          ['T', aTop, 1, 1],
          ['B', aBot, -1, 2],
        ] as const) {
          const gid = `wa_${sfx}_${k}`;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const ex = px + ca * armLen;
          const ey = sa * armLen;
          const fx = ex - sa * dir * footLen;
          const fy = ey + ca * dir * footLen;

          capsules.push(
            {
              id: `wa_${sfx}_${k}_arm`,
              groupId: gid,
              x1: px,
              y1: 0,
              x2: ex,
              y2: ey,
              r: thick,
              isMoving: true,
              isCrushFace: true,
              zoneTag: 'wall',
              layer,
              partRole: 'arm',
              showBolts: true,
            },
            {
              id: `wa_${sfx}_${k}_foot`,
              groupId: gid,
              x1: ex,
              y1: ey,
              x2: fx,
              y2: fy,
              r: thick * 0.9,
              isMoving: true,
              isCrushFace: true,
              zoneTag: 'wall',
              layer,
              partRole: 'foot',
              showHazard: true,
            }
          );
        }

        const meet = Math.cos(t * omega + phaseOffset);
        if (side < 0) leftBeat = meet;
        else rightBeat = meet;
        if (meet > 0.95) {
          slamIntensity = Math.max(slamIntensity, (meet - 0.95) / 0.05);
          slamPoint = { x: px - side * armLen * 0.55, y: 0 };
        }

        // Wall-mounted turret gearbox housing
        plates.push({
          points: [
            { x: px + side * 28, y: -38 },
            { x: px - side * 14, y: -30 },
            { x: px - side * 14, y: 30 },
            { x: px + side * 28, y: 38 },
          ],
          layer: 0,
          groupId: 'arena_wall',
          bevel: 3,
          bolts: [
            { x: px + side * 16, y: -24, r: 3.8 },
            { x: px + side * 16, y: 24, r: 3.8 },
          ],
          isMoving: false,
          impactHeat: meet > 0.85 ? (meet - 0.85) / 0.15 : 0,
        });

        gears.push(
          { x: px, y: 0, radius: R * 0.14, teeth: 14, angle: aTop, layer: 0, colorVariant: 'dark' },
          { x: px, y: 0, radius: R * 0.09, teeth: 10, angle: aBot, layer: 3, colorVariant: 'brass', hasHubCap: true }
        );
        pins.push({ x: px, y: 0, radius: R * 0.048, angle: aTop, style: 'bolted' });
      }

      stateLabel = leftBeat > rightBeat ? 'SOL EZİCİ AKTİF' : 'SAĞ EZİCİ AKTİF';

      spawnPorts.push(
        { x: 0, y: -R * 0.45, dirX: 0, dirY: 1, speedBoost: 1.05 },
        { x: 0, y: R * 0.45, dirX: 0, dirY: -1, speedBoost: 1.05 },
        { x: 0, y: 0, dirX: leftBeat > rightBeat ? 1 : -1, dirY: 0, speedBoost: 1.15 }
      );
      occupiedArea = 4 * (armLen + footLen) * thick * 1.45;
      break;
    }

    // ===== SPLITWORKS MACHINE KIT (splitworks.app) =====

    // SW-2: GEAR CRUSHER — two big counter-rotating gears at center; balls pinched between teeth get crushed
    case 'sw-gear-crusher': {
      const omega = 1.9;
      const aL = t * omega;
      const aR = -t * omega + Math.PI / 9;
      phase01 = ((t * omega) % Math.PI) / Math.PI;
      isClosing = true;
      stateLabel = 'DİŞLİ KIRICI';

      const gearR = R * 0.33;
      const toothLen = R * 0.13;
      const toothR = R * 0.042;
      const teeth = 9;
      const gapX = R * 0.03;

      // Fixed center wedge anvil between the two gears — moving teeth pinch balls against it!
      capsules.push({
        id: 'gc_anvil',
        groupId: 'anvil',
        x1: -R * 0.24,
        y1: 0,
        x2: R * 0.24,
        y2: 0,
        r: R * 0.1,
        isMoving: false,
        isCrushFace: true,
        layer: 0,
        partRole: 'platen',
      });
      plates.push({
        points: [
          { x: -R * 0.1, y: -R * 0.26 },
          { x: R * 0.1, y: -R * 0.26 },
          { x: R * 0.1, y: R * 0.26 },
          { x: -R * 0.1, y: R * 0.26 },
        ],
        layer: 0,
        groupId: 'anvil',
        bevel: 2.5,
        stencil: { text: 'FIXED ANVIL', x: 0, y: 0, angle: -Math.PI / 2, size: 7 },
        bolts: [
          { x: 0, y: -R * 0.19, r: 3 },
          { x: 0, y: R * 0.19, r: 3 },
        ],
        isMoving: false,
      });

      for (const [gid, cx, ang, layer] of [
        ['gear_L', -gearR - gapX, aL, 1],
        ['gear_R', gearR + gapX, aR, 2],
      ] as const) {
        // Hub
        capsules.push({
          id: `gc_hub_${gid}`,
          groupId: gid,
          x1: cx,
          y1: 0,
          x2: cx + 0.01,
          y2: 0,
          r: gearR * 0.55,
          isMoving: true,
          layer,
        });
        // Teeth as radial moving capsules — pinch happens between opposing teeth of the two gears!
        for (let i = 0; i < teeth; i++) {
          const a = ang + (i / teeth) * Math.PI * 2;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          capsules.push({
            id: `gc_tooth_${gid}_${i}`,
            groupId: gid,
            x1: cx + ca * gearR * 0.5,
            y1: sa * gearR * 0.5,
            x2: cx + ca * (gearR + toothLen),
            y2: sa * (gearR + toothLen),
            r: toothR,
            isMoving: true,
            isCrushFace: true,
            layer,
            partRole: 'arm',
            showHazard: i === 0,
          });
        }
        gears.push({
          x: cx,
          y: 0,
          radius: gearR,
          teeth,
          angle: ang,
          layer: layer === 1 ? 0 : 3,
          colorVariant: layer === 1 ? 'steel' : 'brass',
          hasHubCap: true,
        });
        pins.push({ x: cx, y: 0, radius: gearR * 0.2, angle: ang, style: 'bolted' });
      }

      // Mesh point slam detection
      if (Math.abs(Math.sin(aL)) < 0.12) {
        slamIntensity = 0.6;
        slamPoint = { x: 0, y: 0 };
      }

      // Copies eject above & below the gear mesh
      spawnPorts.push(
        { x: 0, y: -R * 0.62, dirX: 0, dirY: -1, speedBoost: 1.15 },
        { x: 0, y: R * 0.62, dirX: 0, dirY: 1, speedBoost: 1.15 },
        { x: -R * 0.45, y: 0, dirX: -1, dirY: 0, speedBoost: 1.1 },
        { x: R * 0.45, y: 0, dirX: 1, dirY: 0, speedBoost: 1.1 }
      );
      occupiedArea = 2 * Math.PI * gearR * gearR + 2 * teeth * (gearR + toothLen) * toothR * 2;
      break;
    }

    // SW-3: V-TWIN ENGINE — two angled piston rods driving alternately onto a center anvil block
    case 'sw-vtwin': {
      const period = 2.2;
      const p = ((t % period) + period) % period / period;
      phase01 = p;
      const half = period / 2;
      const pl = ((t % period) + period) % period;
      const pu = pl < half ? pl / half : 2 - pl / half; // triangle wave 0..1..0
      const pd = pl < half ? 1 - (pl / half) : (pl / half) - 1;
      const strokeL = easeInCubic(pu);
      const strokeR = easeInCubic(pd);
      isClosing = true;
      stateLabel = strokeL > 0.6 ? 'SOL PİSTON' : strokeR > 0.6 ? 'SAĞ PİSTON' : 'V-ÇİFT DARBE';

      const anvilY = R * 0.8;
      const anvilHalfW = R * 0.5;
      const anvilThick = R * 0.09;
      // Fixed center anvil block
      capsules.push({
        id: 'vt_anvil',
        groupId: 'anvil',
        x1: -anvilHalfW,
        y1: anvilY,
        x2: anvilHalfW,
        y2: anvilY,
        r: anvilThick,
        isMoving: false,
        isCrushFace: true,
        layer: 0,
        partRole: 'platen',
      });
      plates.push({
        points: [
          { x: -anvilHalfW - anvilThick, y: anvilY - anvilThick },
          { x: anvilHalfW + anvilThick, y: anvilY - anvilThick },
          { x: anvilHalfW + anvilThick, y: anvilY + anvilThick * 1.6 },
          { x: -anvilHalfW - anvilThick, y: anvilY + anvilThick * 1.6 },
        ],
        layer: 0,
        groupId: 'anvil',
        bevel: 3,
        bolts: [
          { x: -anvilHalfW * 0.6, y: anvilY + anvilThick * 0.7, r: 3.4 },
          { x: anvilHalfW * 0.6, y: anvilY + anvilThick * 0.7, r: 3.4 },
        ],
        stencil: { text: 'V-TWIN ANVIL', x: 0, y: anvilY + anvilThick * 0.7, angle: 0, size: 8 },
        isMoving: false,
      });

      const rodLen = R * 0.72;
      for (const [gid, side, stroke, sfx] of [
        ['vt_L', -1, strokeL, 'L'],
        ['vt_R', 1, strokeR, 'R'],
      ] as const) {
        const layer = side < 0 ? 1 : 2;
        const ax = side * R * 0.3;
        const ay = -R * 0.92;
        const rodR = R * 0.062;
        // Vertical piston drives straight down onto the anvil top
        const openTipY = -R * 0.28;
        const closedTipY = anvilY - rodR * 1.15 - R * 0.02;
        const tipY = openTipY + (closedTipY - openTipY) * stroke;
        const baseY = tipY - rodLen;

        capsules.push({
          id: `vt_rod_${sfx}`,
          groupId: gid,
          x1: ax,
          y1: baseY,
          x2: ax,
          y2: tipY,
          r: rodR,
          isMoving: true,
          isCrushFace: true,
          layer,
          partRole: 'pipe',
          showHazard: true,
          stencilText: `P-${sfx}`,
        });
        // Piston head (wide flat striking face on the anvil)
        capsules.push({
          id: `vt_head_${sfx}`,
          groupId: gid,
          x1: ax - rodR * 1.7,
          y1: tipY,
          x2: ax + rodR * 1.7,
          y2: tipY,
          r: rodR * 0.85,
          isMoving: true,
          isCrushFace: true,
          layer,
          partRole: 'platen',
        });
        pins.push({ x: ax, y: ay, radius: rodR * 0.8, angle: 0, style: 'bolted' });

        cylinders.push({
          anchorX: ax,
          anchorY: baseY - R * 0.24,
          headX: ax,
          headY: baseY,
          barrelRadius: rodR * 1.15,
          rodRadius: rodR * 0.55,
          barrelLength: R * 0.22,
          pressure: stroke,
          status: stroke > 0.75 ? 'slam' : 'extend',
          showHose: side < 0,
          hoseSag: side * 24,
          label: `CYL-${sfx}`,
        });

        if (stroke > 0.93) {
          slamIntensity = 0.9;
          slamPoint = { x: ax, y: tipY };
        }

        spawnPorts.push(
          { x: side * R * 0.62, y: anvilY + R * 0.14, dirX: side * 0.9, dirY: 0.44, speedBoost: 1.15 },
          { x: side * R * 0.3, y: -R * 0.6, dirX: side * 0.4, dirY: -0.92, speedBoost: 1.05 }
        );
        steamVents.push({ x: ax, y: baseY - R * 0.2, dx: 0, dy: -1 });
      }
      occupiedArea = anvilHalfW * 2 * anvilThick * 2.6 + 2 * rodLen * (R * 0.062) * 2.4;
      break;
    }

    // SW-4: STAMP MILL — spring-loaded stamp head dropping fast onto anvil, with side guide rails
    case 'sw-stamp-mill': {
      const period = 1.05;
      const p = ((t % period) + period) % period / period;
      phase01 = p;
      let drop = 0;
      let status: HydraulicCylinder['status'] = 'idle';
      if (p < 0.3) {
        drop = easeInOutCubic(p / 0.3) * 0.55;
        status = 'extend';
        stateLabel = 'YAY GERME';
      } else if (p < 0.5) {
        const u = (p - 0.3) / 0.2;
        drop = 0.55 + easeInQuart(u) * 0.45;
        isClosing = true;
        status = u > 0.7 ? 'slam' : 'extend';
        stateLabel = 'DAMGA İNİŞİ';
        if (u > 0.92) {
          slamIntensity = 0.95;
          slamPoint = { x: 0, y: R * 0.5 };
        }
      } else if (p < 0.62) {
        drop = 1;
        status = 'slam';
        stateLabel = 'ÖRS ÇARPMASI';
      } else {
        const u = (p - 0.62) / 0.38;
        drop = 1 - easeOutCubic(u);
        status = 'retract';
        stateLabel = 'YAY GERİYLEME';
      }

      const anvilY = R * 0.8;
      const headHalfW = R * 0.62;
      const headThick = R * 0.11;
      const topY = -R * 0.66 + drop * (anvilY + headThick * 0.9 - (-R * 0.66));
      const headBotY = topY + headThick * 2;

      // Fixed anvil
      capsules.push({
        id: 'sm_anvil',
        groupId: 'anvil',
        x1: -headHalfW * 1.15,
        y1: anvilY,
        x2: headHalfW * 1.15,
        y2: anvilY,
        r: headThick * 0.8,
        isMoving: false,
        isCrushFace: true,
        layer: 0,
      });
      // Side guide rails (static) so the stamp stays aligned
      for (const side of [-1, 1] as const) {
        capsules.push({
          id: `sm_rail_${side}`,
          groupId: 'rails',
          x1: side * (headHalfW + headThick * 1.4),
          y1: -R * 0.7,
          x2: side * (headHalfW + headThick * 1.4),
          y2: anvilY + headThick,
          r: headThick * 0.5,
          isMoving: false,
          layer: 0,
        });
      }
      // Stamp head
      capsules.push({
        id: 'sm_head',
        groupId: 'stamp',
        x1: -headHalfW,
        y1: headBotY,
        x2: headHalfW,
        y2: headBotY,
        r: headThick,
        isMoving: true,
        isCrushFace: true,
        layer: 1,
        partRole: 'platen',
        showHazard: true,
      });
      plates.push({
        points: [
          { x: -headHalfW - headThick * 0.5, y: topY },
          { x: headHalfW + headThick * 0.5, y: topY },
          { x: headHalfW + headThick * 0.5, y: headBotY + headThick * 0.4 },
          { x: -headHalfW - headThick * 0.5, y: headBotY + headThick * 0.4 },
        ],
        layer: 2,
        groupId: 'stamp',
        bevel: 3.5,
        hasPocket: true,
        hasHazardEdge: [2, 3],
        bolts: [
          { x: -headHalfW * 0.6, y: topY + 12, r: 3.4 },
          { x: headHalfW * 0.6, y: topY + 12, r: 3.4 },
        ],
        stencil: { text: 'STAMP MILL', x: 0, y: topY + headThick, angle: 0, size: 9 },
        isMoving: true,
        impactHeat: drop > 0.9 ? (drop - 0.9) / 0.1 : 0,
      });
      const anchorY = Math.max(arenaR * 1.26, R * 1.3);
      cylinders.push({
        anchorX: 0,
        anchorY: -anchorY,
        headX: 0,
        headY: topY,
        barrelRadius: R * 0.08,
        rodRadius: R * 0.042,
        barrelLength: R * 0.34,
        pressure: drop,
        status,
        showHose: true,
        hoseSag: -30,
        label: 'STAMP-CYL',
      });
      spawnPorts.push(
        { x: -headHalfW - headThick - 22, y: anvilY, dirX: -0.85, dirY: -0.5, speedBoost: 1.2 },
        { x: headHalfW + headThick + 22, y: anvilY, dirX: 0.85, dirY: -0.5, speedBoost: 1.2 }
      );
      steamVents.push({ x: -headHalfW, y: headBotY, dx: -0.8, dy: -0.6 }, { x: headHalfW, y: headBotY, dx: 0.8, dy: -0.6 });
      occupiedArea = headHalfW * 2.4 * (headThick * 2.8);
      break;
    }

    // SW-5: GIANT SCISSORS — two long blades pivoting at top-center, closing through each other in the middle
    case 'sw-scissors': {
      const period = 1.6;
      const p = ((t % period) + period) % period / period;
      phase01 = p;
      let closeFrac = 0;
      let status: HydraulicCylinder['status'] = 'idle';
      if (p < 0.15) {
        closeFrac = 0;
        stateLabel = 'MAKAS AÇIK';
      } else if (p < 0.55) {
        const u = (p - 0.15) / 0.4;
        closeFrac = easeInOutCubic(u);
        isClosing = true;
        status = u > 0.8 ? 'slam' : 'extend';
        stateLabel = 'KAPANIYOR';
        if (u > 0.94) {
          slamIntensity = 1.0;
          slamPoint = { x: 0, y: R * 0.1 };
        }
      } else if (p < 0.72) {
        closeFrac = 1;
        status = 'slam';
        stateLabel = 'KESİM!';
      } else {
        const u = (p - 0.72) / 0.28;
        closeFrac = 1 - easeInOutCubic(u);
        status = 'retract';
        stateLabel = 'AÇILIYOR';
      }

      const pivotX = 0;
      const pivotY = -R * 0.52;
      const bladeLen = R * 1.38;
      const bladeThick = R * 0.068;
      // Each blade rotates around pivot from wide-open to crossed; inner edges pass through center
      const openAng = 0.62;
      const closedAng = -0.06;
      const angL = openAng + (closedAng - openAng) * closeFrac; // left blade, tip swings right-down
      const angR = -openAng - (closedAng - openAng) * closeFrac;

      for (const [gid, ang, sfx, layer, edgeSign] of [
        ['sc_L', angL, 'L', 1, 1],
        ['sc_R', angR, 'R', 2, -1],
      ] as const) {
        const tipX = pivotX + Math.sin(ang) * bladeLen;
        const tipY = pivotY + Math.cos(ang) * bladeLen;
        // Blade spine
        capsules.push({
          id: `sc_blade_${sfx}`,
          groupId: gid,
          x1: pivotX - Math.sin(ang) * R * 0.16,
          y1: pivotY - Math.cos(ang) * R * 0.16,
          x2: tipX,
          y2: tipY,
          r: bladeThick,
          isMoving: true,
          isCrushFace: true,
          layer,
          partRole: 'arm',
          showBolts: true,
          stencilText: `BLADE-${sfx}`,
        });
        // Sharpened inner cutting edge (thinner, brighter)
        const edgeOff = bladeThick * 0.72;
        const nx = Math.cos(ang) * edgeSign;
        const ny = -Math.sin(ang) * edgeSign;
        capsules.push({
          id: `sc_edge_${sfx}`,
          groupId: gid,
          x1: pivotX - Math.sin(ang) * R * 0.16 + nx * edgeOff,
          y1: pivotY - Math.cos(ang) * R * 0.16 + ny * edgeOff,
          x2: tipX + nx * edgeOff,
          y2: tipY + ny * edgeOff,
          r: bladeThick * 0.42,
          isMoving: true,
          isCrushFace: true,
          layer,
          partRole: 'jaw',
          showHazard: true,
        });
      }
      // Fixed center post — blades pinch balls against it!
      capsules.push({
        id: 'sc_post',
        groupId: 'post',
        x1: 0,
        y1: -R * 0.18,
        x2: 0,
        y2: R * 0.3,
        r: R * 0.1,
        isMoving: false,
        isCrushFace: true,
        layer: 0,
        partRole: 'platen',
      });
      pins.push({ x: pivotX, y: pivotY, radius: R * 0.075, angle: 0, style: 'bolted' });
      gears.push({ x: pivotX, y: pivotY, radius: R * 0.19, teeth: 16, angle: angL, layer: 0, colorVariant: 'dark' });

      const anchorX = Math.max(arenaR * 1.26, R * 1.3);
      cylinders.push(
        {
          anchorX: -anchorX,
          anchorY: -R * 0.3,
          headX: pivotX - Math.sin(angL) * R * 0.3,
          headY: pivotY - Math.cos(angL) * R * 0.3,
          barrelRadius: R * 0.055,
          rodRadius: R * 0.028,
          barrelLength: R * 0.3,
          pressure: closeFrac,
          status,
          showHose: true,
          hoseSag: -24,
          label: 'SCS-L',
        },
        {
          anchorX: anchorX,
          anchorY: -R * 0.3,
          headX: pivotX - Math.sin(angR) * R * 0.3,
          headY: pivotY - Math.cos(angR) * R * 0.3,
          barrelRadius: R * 0.055,
          rodRadius: R * 0.028,
          barrelLength: R * 0.3,
          pressure: closeFrac,
          status,
          hoseSag: 24,
          label: 'SCS-R',
        }
      );

      spawnPorts.push(
        { x: 0, y: -R * 0.5, dirX: 0, dirY: -1, speedBoost: 1.1 },
        { x: -R * 0.5, y: R * 0.35, dirX: -0.85, dirY: 0.5, speedBoost: 1.15 },
        { x: R * 0.5, y: R * 0.35, dirX: 0.85, dirY: 0.5, speedBoost: 1.15 }
      );
      occupiedArea = 2 * bladeLen * bladeThick * 2.4;
      break;
    }

    // SW-6: TRIP HAMMER — pivoting hammer arm at top swinging down onto a bottom anvil (also BIMBALL swing-crush base)
    case 'sw-trip-hammer':
    case 'swing-crush': {
      const isSwing = machine === 'swing-crush';
      const omega = isSwing ? 1.05 : 1.35;
      const amp = isSwing ? 0.66 : 0.76;
      const swing = Math.sin(t * omega * Math.PI) * amp; // radians from vertical
      phase01 = (Math.sin(t * omega * Math.PI) + 1) / 2;
      isClosing = true;
      stateLabel = isSwing ? 'YIKIM TOPU SALINIMI' : 'ÇEKİÇ SALINIMI';

      const pivotX = 0;
      const pivotY = isSwing ? -R * 1.02 : -R * 0.86;
      const anvilY0 = isSwing ? R * 0.78 : R * 0.78;
      const headR = isSwing ? R * 0.2 : R * 0.16;
      // Arm long enough so the head physically slams ONTO the anvil block!
      const armLen = anvilY0 - pivotY - headR * 0.45;
      const headX = pivotX + Math.sin(swing) * armLen;
      const headY = pivotY + Math.cos(swing) * armLen;

      // Chain/arm
      capsules.push({
        id: 'th_arm',
        groupId: 'hammer',
        x1: pivotX,
        y1: pivotY,
        x2: headX,
        y2: headY,
        r: isSwing ? R * 0.03 : R * 0.05,
        isMoving: true,
        layer: 1,
        partRole: 'arm',
        showBolts: !isSwing,
      });
      // Hammer head / wrecking ball
      capsules.push({
        id: 'th_head',
        groupId: 'hammer',
        x1: headX,
        y1: headY,
        x2: headX + 0.01,
        y2: headY,
        r: headR,
        isMoving: true,
        isCrushFace: true,
        layer: 2,
        partRole: 'foot',
        showHazard: true,
        stencilText: isSwing ? 'WRECK-600T' : 'HAMMER',
      });
      gears.push({ x: pivotX, y: pivotY, radius: R * 0.16, teeth: 14, angle: swing, layer: 0, colorVariant: 'dark', hasHubCap: true });
      pins.push({ x: pivotX, y: pivotY, radius: R * 0.06, angle: swing, style: 'bolted' });

      // Bottom anvil block
      const anvilY = anvilY0;
      const anvilHalfW = isSwing ? R * 0.3 : R * 0.26;
      capsules.push({
        id: 'th_anvil',
        groupId: 'anvil',
        x1: -anvilHalfW,
        y1: anvilY,
        x2: anvilHalfW,
        y2: anvilY,
        r: R * 0.07,
        isMoving: false,
        isCrushFace: true,
        layer: 0,
        partRole: 'platen',
      });
      plates.push({
        points: [
          { x: -anvilHalfW - 12, y: anvilY - 10 },
          { x: anvilHalfW + 12, y: anvilY - 10 },
          { x: anvilHalfW + 12, y: anvilY + 22 },
          { x: -anvilHalfW - 12, y: anvilY + 22 },
        ],
        layer: 0,
        groupId: 'anvil',
        bevel: 3,
        hasHazardEdge: [0, 1],
        bolts: [
          { x: -anvilHalfW * 0.6, y: anvilY + 8, r: 3.2 },
          { x: anvilHalfW * 0.6, y: anvilY + 8, r: 3.2 },
        ],
        isMoving: false,
      });

      // Slam when head swings through bottom dead center
      const nearBottom = Math.cos(swing);
      if (nearBottom > 0.985) {
        slamIntensity = (nearBottom - 0.985) / 0.015;
        slamPoint = { x: headX, y: headY + headR };
      }

      // Spawn ports behind the swing arc
      for (const side of [-1, 1] as const) {
        spawnPorts.push({
          x: side * R * 0.55,
          y: R * 0.1,
          dirX: side * 0.75,
          dirY: -0.66,
          speedBoost: 1.1,
        });
      }
      spawnPorts.push({ x: 0, y: -R * 0.55, dirX: 0, dirY: -1, speedBoost: 1.05 });
      steamVents.push({ x: pivotX, y: pivotY, dx: 0, dy: -1 });
      occupiedArea = (armLen + headR) * headR * 2.4 + anvilHalfW * 2 * 30;
      break;
    }

    // SW-7: GIANT METRONOME — weighted arm pivoting at bottom center, swinging side to side, pinning balls vs walls
    case 'sw-metronome': {
      const omega = 1.55;
      const swing = Math.sin(t * omega * Math.PI) * 0.9;
      phase01 = (Math.sin(t * omega * Math.PI) + 1) / 2;
      isClosing = true;
      stateLabel = 'METRONOM SALINIMI';

      const pivotX = 0;
      const pivotY = R * 0.74;
      const armLen = R * 1.22;
      const armThick = R * 0.095;
      const tipX = pivotX + Math.sin(swing) * armLen;
      const tipY = pivotY - Math.cos(swing) * armLen;
      const weightR = R * 0.13;
      const weightX = pivotX + Math.sin(swing) * armLen * 0.62;
      const weightY = pivotY - Math.cos(swing) * armLen * 0.62;

      capsules.push({
        id: 'mt_arm',
        groupId: 'metro',
        x1: pivotX,
        y1: pivotY,
        x2: tipX,
        y2: tipY,
        r: armThick,
        isMoving: true,
        isCrushFace: true,
        zoneTag: 'wall',
        layer: 1,
        partRole: 'arm',
        showBolts: true,
        stencilText: 'METRO',
      });
      // Sliding weight on the arm (classic metronome look)
      capsules.push({
        id: 'mt_weight',
        groupId: 'metro',
        x1: weightX,
        y1: weightY,
        x2: weightX + 0.01,
        y2: weightY,
        r: weightR,
        isMoving: true,
        layer: 2,
        partRole: 'foot',
        showHazard: true,
      });
      // Pendulum tip bob
      capsules.push({
        id: 'mt_tip',
        groupId: 'metro',
        x1: tipX,
        y1: tipY,
        x2: tipX + 0.01,
        y2: tipY,
        r: armThick * 1.45,
        isMoving: true,
        isCrushFace: true,
        zoneTag: 'wall',
        layer: 2,
        partRole: 'foot',
      });
      gears.push({ x: pivotX, y: pivotY, radius: R * 0.15, teeth: 14, angle: swing, layer: 0, colorVariant: 'brass', hasHubCap: true });
      pins.push({ x: pivotX, y: pivotY, radius: R * 0.055, angle: swing, style: 'bolted' });

      // Crush slam when arm hits extreme left/right (pins balls against arena wall!)
      if (Math.abs(swing) > 0.8) {
        slamIntensity = (Math.abs(swing) - 0.8) / 0.06;
        slamPoint = { x: tipX, y: tipY };
      }

      // Pendulum scale ticks on an arc behind
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.26;
        const tx = pivotX + Math.sin(a) * armLen * 1.06;
        const ty = pivotY - Math.cos(a) * armLen * 1.06;
        if (i % 2 !== 0) continue;
        steamVents.push({ x: tx, y: ty, dx: Math.cos(a), dy: Math.sin(a) });
      }

      spawnPorts.push(
        { x: -R * 0.6, y: -R * 0.15, dirX: -0.7, dirY: -0.7, speedBoost: 1.1 },
        { x: R * 0.6, y: -R * 0.15, dirX: 0.7, dirY: -0.7, speedBoost: 1.1 },
        { x: 0, y: -R * 0.6, dirX: 0, dirY: -1, speedBoost: 1.05 }
      );
      occupiedArea = armLen * armThick * 2.6 + Math.PI * weightR * weightR;
      break;
    }

    // SW-8: GUILLOTINE — heavy blade dropping straight down onto a wooden block at bottom
    case 'sw-guillotine': {
      const period = 1.5;
      const p = ((t % period) + period) % period / period;
      phase01 = p;
      let drop = 0;
      let status: HydraulicCylinder['status'] = 'idle';
      if (p < 0.2) {
        drop = 0;
        stateLabel = 'BIÇAK YUKARIDA';
      } else if (p < 0.42) {
        const u = (p - 0.2) / 0.22;
        drop = easeInQuart(u);
        isClosing = true;
        status = u > 0.72 ? 'slam' : 'extend';
        stateLabel = 'ŞAK! İNİYOR';
        if (u > 0.93) {
          slamIntensity = 1.0;
          slamPoint = { x: 0, y: R * 0.62 };
        }
      } else if (p < 0.55) {
        drop = 1;
        status = 'slam';
        stateLabel = 'KESİM!';
      } else {
        const u = (p - 0.55) / 0.45;
        drop = 1 - easeInOutCubic(u);
        status = 'retract';
        stateLabel = 'YUKARI KALKIYOR';
      }

      const blockY = R * 0.8;
      const bladeHalfW = R * 0.5;
      const bladeThick = R * 0.075;
      const bladeTopY = -R * 0.72;
      const bladeBotY = bladeTopY + drop * (blockY - bladeThick - bladeTopY);

      // Wooden chopping block (static)
      capsules.push({
        id: 'gl_block',
        groupId: 'block',
        x1: -bladeHalfW * 1.05,
        y1: blockY,
        x2: bladeHalfW * 1.05,
        y2: blockY,
        r: R * 0.085,
        isMoving: false,
        isCrushFace: true,
        layer: 0,
        partRole: 'fork',
      });
      plates.push({
        points: [
          { x: -bladeHalfW * 1.12, y: blockY - R * 0.05 },
          { x: bladeHalfW * 1.12, y: blockY - R * 0.05 },
          { x: bladeHalfW * 1.2, y: blockY + R * 0.16 },
          { x: -bladeHalfW * 1.2, y: blockY + R * 0.16 },
        ],
        layer: 0,
        groupId: 'block',
        bevel: 2.5,
        stencil: { text: 'OAK BLOCK', x: 0, y: blockY + R * 0.07, angle: 0, size: 8.5 },
        bolts: [
          { x: -bladeHalfW * 0.8, y: blockY + R * 0.08, r: 3.2 },
          { x: bladeHalfW * 0.8, y: blockY + R * 0.08, r: 3.2 },
        ],
        isMoving: false,
      });
      // Side guide columns
      for (const side of [-1, 1] as const) {
        capsules.push({
          id: `gl_col_${side}`,
          groupId: 'frame',
          x1: side * (bladeHalfW + bladeThick * 1.5),
          y1: -R * 0.8,
          x2: side * (bladeHalfW + bladeThick * 1.5),
          y2: blockY + R * 0.1,
          r: bladeThick * 0.62,
          isMoving: false,
          layer: 0,
          partRole: 'backplate',
        });
      }
      // Guillotine blade (sharp bottom edge)
      capsules.push({
        id: 'gl_blade_edge',
        groupId: 'blade',
        x1: -bladeHalfW,
        y1: bladeBotY,
        x2: bladeHalfW,
        y2: bladeBotY,
        r: bladeThick * 0.55,
        isMoving: true,
        isCrushFace: true,
        layer: 1,
        partRole: 'platen',
        showHazard: true,
      });
      plates.push({
        points: [
          { x: -bladeHalfW, y: bladeTopY + drop * (blockY - bladeThick - bladeTopY) - R * 0.14 },
          { x: bladeHalfW, y: bladeTopY + drop * (blockY - bladeThick - bladeTopY) - R * 0.14 },
          { x: bladeHalfW + bladeThick * 0.4, y: bladeBotY - bladeThick * 0.2 },
          { x: -bladeHalfW - bladeThick * 0.4, y: bladeBotY - bladeThick * 0.2 },
        ],
        layer: 2,
        groupId: 'blade',
        bevel: 3,
        hasPocket: true,
        hasHazardEdge: [2, 3],
        bolts: [
          { x: -bladeHalfW * 0.55, y: bladeBotY - R * 0.1, r: 3.6 },
          { x: bladeHalfW * 0.55, y: bladeBotY - R * 0.1, r: 3.6 },
        ],
        stencil: { text: 'GUILLOTINE-450T', x: 0, y: bladeBotY - R * 0.1, angle: 0, size: 9 },
        isMoving: true,
        impactHeat: drop > 0.92 ? (drop - 0.92) / 0.08 : 0,
      });
      const anchorY = Math.max(arenaR * 1.26, R * 1.3);
      cylinders.push({
        anchorX: 0,
        anchorY: -anchorY,
        headX: 0,
        headY: bladeTopY + drop * (blockY - bladeThick - bladeTopY) - R * 0.14,
        barrelRadius: R * 0.085,
        rodRadius: R * 0.045,
        barrelLength: R * 0.3,
        pressure: drop,
        status,
        showHose: true,
        hoseSag: -28,
        label: 'GULL-CYL',
      });
      spawnPorts.push(
        { x: -bladeHalfW - 24, y: blockY - 6, dirX: -0.9, dirY: -0.44, speedBoost: 1.2 },
        { x: bladeHalfW + 24, y: blockY - 6, dirX: 0.9, dirY: -0.44, speedBoost: 1.2 },
        { x: 0, y: -R * 0.5, dirX: 0, dirY: -1, speedBoost: 1.05 }
      );
      steamVents.push({ x: -bladeHalfW, y: bladeBotY, dx: -0.8, dy: -0.6 }, { x: bladeHalfW, y: bladeBotY, dx: 0.8, dy: -0.6 });
      occupiedArea = bladeHalfW * 2.3 * (R * 0.9) + bladeHalfW * 2 * R * 0.2;
      break;
    }
  }

  return {
    capsules,
    plates,
    cylinders,
    gears,
    pins,
    spawnPorts,
    occupiedArea,
    slamIntensity,
    slamPoint,
    isClosing,
    stateLabel,
    phase01,
    steamVents,
  };
}

export function evaluateMachineFrame(params: MachineEvalParams): MachineFrame {
  const arenaR = BASE_ARENA_RADIUS * params.arenaScale;
  const R = BASE_ARENA_RADIUS * params.arenaScale * params.ramScale;

  const curr = evalRawMachine(params.machine, params.cycleTime, R, arenaR);
  const prev = evalRawMachine(params.machine, params.prevCycleTime, R, arenaR);

  const prevMap = new Map<string, RawCapsule>();
  for (const c of prev.capsules) prevMap.set(c.id, c);

  const cc = Math.cos(params.rotRad);
  const cs = Math.sin(params.rotRad);
  const pc = Math.cos(params.prevRotRad);
  const ps = Math.sin(params.prevRotRad);
  const ox = params.offsetX;
  const oy = params.offsetY;

  const capsules: MachineCapsule[] = curr.capsules.map((c) => {
    const p1 = rotPt(c.x1, c.y1, cc, cs, ox, oy);
    const p2 = rotPt(c.x2, c.y2, cc, cs, ox, oy);
    const prevC = prevMap.get(c.id);
    const pp1 = prevC ? rotPt(prevC.x1, prevC.y1, pc, ps, ox, oy) : p1;
    const pp2 = prevC ? rotPt(prevC.x2, prevC.y2, pc, ps, ox, oy) : p2;
    return {
      ...c,
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      prevX1: pp1.x,
      prevY1: pp1.y,
      prevX2: pp2.x,
      prevY2: pp2.y,
    };
  });

  const plates: MachineDecorativePlate[] = curr.plates.map((pl) => ({
    ...pl,
    points: pl.points.map((pt) => rotPt(pt.x, pt.y, cc, cs, ox, oy)),
    bolts: pl.bolts?.map((b) => ({ ...rotPt(b.x, b.y, cc, cs, ox, oy), r: b.r })),
    stencil: pl.stencil
      ? {
          ...pl.stencil,
          ...rotPt(pl.stencil.x, pl.stencil.y, cc, cs, ox, oy),
          angle: pl.stencil.angle + params.rotRad,
        }
      : undefined,
  }));

  const cylinders: HydraulicCylinder[] = curr.cylinders.map((cy) => {
    const a = rotPt(cy.anchorX, cy.anchorY, cc, cs, ox, oy);
    const h = rotPt(cy.headX, cy.headY, cc, cs, ox, oy);
    return {
      ...cy,
      anchorX: a.x,
      anchorY: a.y,
      headX: h.x,
      headY: h.y,
    };
  });

  const gears: SpurGear[] = curr.gears.map((g) => {
    const p = rotPt(g.x, g.y, cc, cs, ox, oy);
    return { ...g, x: p.x, y: p.y, angle: g.angle + params.rotRad };
  });

  const pins: MachinePivotPin[] = curr.pins.map((pn) => {
    const p = rotPt(pn.x, pn.y, cc, cs, ox, oy);
    return { ...pn, x: p.x, y: p.y, angle: pn.angle + params.rotRad };
  });

  const spawnPorts: SpawnPort[] = curr.spawnPorts.map((sp) => {
    const p = rotPt(sp.x, sp.y, cc, cs, ox, oy);
    const d = rotVec(sp.dirX, sp.dirY, cc, cs);
    return { ...sp, x: p.x, y: p.y, dirX: d.x, dirY: d.y };
  });

  const steamVents = curr.steamVents.map((sv) => {
    const p = rotPt(sv.x, sv.y, cc, cs, ox, oy);
    const d = rotVec(sv.dx, sv.dy, cc, cs);
    return { x: p.x, y: p.y, dx: d.x, dy: d.y };
  });

  const slamPoint = curr.slamPoint ? rotPt(curr.slamPoint.x, curr.slamPoint.y, cc, cs, ox, oy) : null;

  return {
    capsules,
    plates,
    cylinders,
    gears,
    pins,
    spawnPorts,
    occupiedArea: curr.occupiedArea,
    slamIntensity: clamp01(curr.slamIntensity),
    slamPoint,
    isClosing: curr.isClosing,
    stateLabel: curr.stateLabel,
    phase01: curr.phase01,
    steamVents,
  };
}
