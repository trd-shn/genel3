import { MachineId } from '../types/simulation';

export type ColliderKind = 'obb' | 'capsule' | 'circle';

export type IndustrialRole =
  | 'ram-head'
  | 'anvil'
  | 'blade'
  | 'hook'
  | 'gear-tooth'
  | 'piston-head'
  | 'hammer-head'
  | 'scissor-blade'
  | 'pendulum-head'
  | 'arm'
  | 'fixed-pin';

export interface MachineCollider {
  id: string;
  bodyGroup: string; // distinct rigid body id for opposing-surface pinch detection
  kind: ColliderKind;
  role: IndustrialRole;
  isMoving: boolean; // true if actively driven, false if stationary anvil/pin
  // For OBB: center (x,y), half-extents (hw, hh), angle
  // For Circle: center (x,y), radius (r)
  // For Capsule: endpoints (ax, ay) -> (bx, by), radius (r)
  x: number;
  y: number;
  hw?: number;
  hh?: number;
  angle?: number;
  r?: number;
  ax?: number;
  ay?: number;
  bx?: number;
  by?: number;
  // Exact instantaneous velocities for true closing-speed compression physics
  vx: number;
  vy: number;
  omega: number; // rad/s around (pivotX, pivotY) or (x,y)
  pivotX?: number;
  pivotY?: number;
  // Visual styling flags
  hazardStripe?: boolean;
  bevelEdge?: 'top' | 'bottom' | 'left' | 'right' | 'all';
}

export type DecorativePartKind =
  | 'hydraulic-cylinder'
  | 'chrome-rod'
  | 'gear-wheel'
  | 'guide-rail'
  | 'pivot-hub'
  | 'engine-block'
  | 'connecting-rod'
  | 'cam-wheel'
  | 'flywheel'
  | 'support-bracket'
  | 'scissor-handle';

export interface DecorativePart {
  kind: DecorativePartKind;
  x1: number;
  y1: number;
  x2?: number;
  y2?: number;
  radius?: number;
  width?: number;
  height?: number;
  angle?: number;
  teeth?: number;
  colorHint?: string;
}

export interface MachineFrame {
  colliders: MachineCollider[];
  decorations: DecorativePart[];
  impactPulse: number; // 0..1 triggers subtle hydraulic clank & micro-shake on dead-center slam
  estimatedArea: number; // area occupied by solid machine parts inside arena
}

interface RawPose {
  colliders: Omit<MachineCollider, 'vx' | 'vy' | 'omega'>[];
  decorations: DecorativePart[];
  impactPulse: number;
  estimatedArea: number;
}

/**
 * Smooth heavy industrial hydraulic press stroke waveform:
 * Holds briefly open so balls enter, slams firmly closed with dwell at bottom dead center, retracts smoothly.
 */
function hydraulicWave(phase: number): number {
  const s = Math.sin(phase);
  // sharpen peaks slightly for forceful crush dwell
  return Math.tanh(s * 1.85) / Math.tanh(1.85);
}

/** Returns 0 (fully open) to 1 (fully slammed closed) */
function pressClose01(phase: number): number {
  return 0.5 + 0.5 * hydraulicWave(phase);
}

/** Adds curved steel hook made of chained capsule colliders around a pivot */
function buildCurvedHook(
  idPrefix: string,
  bodyGroup: string,
  pivotX: number,
  pivotY: number,
  baseAngle: number,
  radiusArm: number,
  sweepAngle: number,
  thickness: number,
  segments = 5
): Omit<MachineCollider, 'vx' | 'vy' | 'omega'>[] {
  const out: Omit<MachineCollider, 'vx' | 'vy' | 'omega'>[] = [];
  // Inner shaft from pivot to hook start
  const startX = pivotX + Math.cos(baseAngle) * (radiusArm * 0.52);
  const startY = pivotY + Math.sin(baseAngle) * (radiusArm * 0.52);
  out.push({
    id: `${idPrefix}_shaft`,
    bodyGroup,
    kind: 'capsule',
    role: 'hook',
    isMoving: true,
    x: (pivotX + startX) * 0.5,
    y: (pivotY + startY) * 0.5,
    ax: pivotX,
    ay: pivotY,
    bx: startX,
    by: startY,
    r: thickness * 0.85,
    pivotX,
    pivotY,
  });

  // Curved outer claw arc
  for (let i = 0; i < segments; i++) {
    const f0 = i / segments;
    const f1 = (i + 1) / segments;
    const a0 = baseAngle + f0 * sweepAngle;
    const a1 = baseAngle + f1 * sweepAngle;
    const r0 = radiusArm * (0.52 + 0.48 * Math.sin(f0 * Math.PI * 0.65));
    const r1 = radiusArm * (0.52 + 0.48 * Math.sin(f1 * Math.PI * 0.65));
    const ax = pivotX + Math.cos(a0) * r0;
    const ay = pivotY + Math.sin(a0) * r0;
    const bx = pivotX + Math.cos(a1) * r1;
    const by = pivotY + Math.sin(a1) * r1;
    out.push({
      id: `${idPrefix}_seg_${i}`,
      bodyGroup,
      kind: 'capsule',
      role: 'hook',
      isMoving: true,
      x: (ax + bx) * 0.5,
      y: (ay + by) * 0.5,
      ax,
      ay,
      bx,
      by,
      r: thickness * (1 - f0 * 0.18),
      pivotX,
      pivotY,
    });
  }
  return out;
}

function evaluateMachinePose(
  machineId: MachineId,
  t: number,
  cx: number,
  cy: number,
  R: number,
  speed: number
): RawPose {
  const colliders: Omit<MachineCollider, 'vx' | 'vy' | 'omega'>[] = [];
  const decorations: DecorativePart[] = [];
  let impactPulse = 0;
  let estimatedArea = Math.PI * R * R * 0.22;

  const w = t * speed;

  switch (machineId) {
    // =========================================================================
    // SPLITWORKS INDUSTRIAL MACHINES (8)
    // =========================================================================

    case 'hydraulic-press': {
      // Heavy dual-column vertical industrial hydraulic press
      const close = pressClose01(w * 2.1 - Math.PI * 0.2);
      const anvilY = cy + R * 0.56;
      const ramH = R * 0.14;
      const ramW = R * 0.58;
      const openY = cy - R * 0.46;
      const closedY = anvilY - ramH * 2 - 2;
      const ramY = openY + (closedY - openY) * close;

      if (close > 0.96) impactPulse = (close - 0.96) * 25;

      // Twin chrome guide columns
      decorations.push(
        { kind: 'guide-rail', x1: cx - ramW * 0.82, y1: cy - R * 0.9, x2: cx - ramW * 0.82, y2: anvilY, width: 10 },
        { kind: 'guide-rail', x1: cx + ramW * 0.82, y1: cy - R * 0.9, x2: cx + ramW * 0.82, y2: anvilY, width: 10 },
        { kind: 'hydraulic-cylinder', x1: cx, y1: cy - R * 0.94, x2: cx, y2: cy - R * 0.48, width: R * 0.28 },
        { kind: 'chrome-rod', x1: cx, y1: cy - R * 0.5, x2: cx, y2: ramY - ramH, width: R * 0.13 },
        { kind: 'support-bracket', x1: cx, y1: anvilY + ramH, x2: cx, y2: cy + R * 0.92, width: R * 0.62 }
      );

      // Moving upper hydraulic ram head
      colliders.push({
        id: 'hp_ram',
        bodyGroup: 'upper_ram',
        kind: 'obb',
        role: 'ram-head',
        isMoving: true,
        x: cx,
        y: ramY,
        hw: ramW,
        hh: ramH,
        angle: 0,
        hazardStripe: true,
        bevelEdge: 'bottom',
      });

      // Heavy fixed lower steel bolster anvil + solid base pedestal blocking dead pocket underneath
      colliders.push(
        {
          id: 'hp_anvil',
          bodyGroup: 'lower_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: anvilY,
          hw: ramW * 1.08,
          hh: ramH * 0.92,
          angle: 0,
          bevelEdge: 'top',
        },
        {
          id: 'hp_pedestal',
          bodyGroup: 'lower_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: anvilY + R * 0.28,
          hw: R * 0.85,
          hh: R * 0.2,
          angle: 0,
        }
      );

      estimatedArea = (ramW * 2 * ramH * 2) * 2.4;
      break;
    }

    case 'gear-crusher': {
      // Twin massive intermeshing industrial spur gears crushing balls in central nip AND against outer steel wall!
      const gearR = R * 0.37;
      const toothLen = R * 0.13;
      const teethCount = 10;
      const sep = gearR + toothLen * 0.45;
      const leftX = cx - sep;
      const rightX = cx + sep;
      const gearY = cy + R * 0.24;
      const aL = w * 1.45;
      const aR = -w * 1.45 + Math.PI / teethCount;

      decorations.push(
        { kind: 'gear-wheel', x1: leftX, y1: gearY, radius: gearR, angle: aL, teeth: teethCount },
        { kind: 'gear-wheel', x1: rightX, y1: gearY, radius: gearR, angle: aR, teeth: teethCount },
        { kind: 'pivot-hub', x1: leftX, y1: gearY, radius: R * 0.11 },
        { kind: 'pivot-hub', x1: rightX, y1: gearY, radius: R * 0.11 }
      );

      // Core circular hubs
      colliders.push(
        { id: 'gc_hub_l', bodyGroup: 'gear_left', kind: 'circle', role: 'gear-tooth', isMoving: true, x: leftX, y: gearY, r: gearR * 0.88, pivotX: leftX, pivotY: gearY },
        { id: 'gc_hub_r', bodyGroup: 'gear_right', kind: 'circle', role: 'gear-tooth', isMoving: true, x: rightX, y: gearY, r: gearR * 0.88, pivotX: rightX, pivotY: gearY }
      );

      // Intermeshing involute tooth colliders sweeping tightly into nip & outer steel containment wall
      for (let i = 0; i < teethCount; i++) {
        const thL = aL + (i / teethCount) * Math.PI * 2;
        const txL = leftX + Math.cos(thL) * (gearR + toothLen * 0.38);
        const tyL = gearY + Math.sin(thL) * (gearR + toothLen * 0.38);
        colliders.push({
          id: `gc_tl_${i}`,
          bodyGroup: 'gear_left',
          kind: 'obb',
          role: 'gear-tooth',
          isMoving: true,
          x: txL,
          y: tyL,
          hw: toothLen * 0.68,
          hh: R * 0.052,
          angle: thL,
          pivotX: leftX,
          pivotY: gearY,
        });

        const thR = aR + (i / teethCount) * Math.PI * 2;
        const txR = rightX + Math.cos(thR) * (gearR + toothLen * 0.38);
        const tyR = gearY + Math.sin(thR) * (gearR + toothLen * 0.38);
        colliders.push({
          id: `gc_tr_${i}`,
          bodyGroup: 'gear_right',
          kind: 'obb',
          role: 'gear-tooth',
          isMoving: true,
          x: txR,
          y: tyR,
          hw: toothLen * 0.68,
          hh: R * 0.052,
          angle: thR,
          pivotX: rightX,
          pivotY: gearY,
        });
      }

      // Solid lower anvil wedge right underneath the gear nip so balls bounce cleanly into teeth!
      colliders.push({
        id: 'gc_bottom_wedge',
        bodyGroup: 'anvil_wedge',
        kind: 'obb',
        role: 'anvil',
        isMoving: false,
        x: cx,
        y: cy + R * 0.78,
        hw: R * 0.65,
        hh: R * 0.16,
        angle: 0,
      });

      estimatedArea = Math.PI * gearR * gearR * 2.55;
      break;
    }

    case 'v-twin': {
      // Industrial V-Twin cutaway engine with crankshaft flywheel, twin connecting rods, and dual 45-deg pistons
      const crankX = cx;
      const crankY = cy + R * 0.32;
      const crankAngle = w * 2.8;
      const crankR = R * 0.19;
      const pinX = crankX + Math.cos(crankAngle) * crankR;
      const pinY = crankY + Math.sin(crankAngle) * crankR;

      decorations.push(
        { kind: 'flywheel', x1: crankX, y1: crankY, radius: R * 0.27, angle: crankAngle },
        { kind: 'pivot-hub', x1: crankX, y1: crankY, radius: R * 0.09 }
      );

      // Central crank flywheel collider
      colliders.push({
        id: 'vt_crank',
        bodyGroup: 'crank_hub',
        kind: 'circle',
        role: 'anvil',
        isMoving: false,
        x: crankX,
        y: crankY,
        r: R * 0.24,
      });

      const bankAngles = [-Math.PI * 0.72, -Math.PI * 0.28]; // Left & Right V cylinders
      const cylLen = R * 0.64;
      const pistonHW = R * 0.165;
      const pistonHH = R * 0.09;

      bankAngles.forEach((bAngle, idx) => {
        const dirX = Math.cos(bAngle);
        const dirY = Math.sin(bAngle);
        const perpX = -dirY;
        const perpY = dirX;

        // Exact slider-crank kinematics along cylinder axis
        const relAngle = crankAngle - bAngle;
        const rodLen = R * 0.44;
        const strokeDist =
          crankR * Math.cos(relAngle) +
          Math.sqrt(Math.max(1, rodLen * rodLen - Math.pow(crankR * Math.sin(relAngle), 2)));

        const px = crankX + dirX * strokeDist;
        const py = crankY + dirY * strokeDist;

        // Cylinder head (fixed combustion roof) precisely aligned at Top Dead Center
        const headHH = R * 0.065;
        const tdcDist = crankR + rodLen + pistonHH + headHH + 2;
        const headX = crankX + dirX * tdcDist;
        const headY = crankY + dirY * tdcDist;

        if (strokeDist > crankR + rodLen - 5) impactPulse = Math.max(impactPulse, 0.85);

        decorations.push(
          { kind: 'connecting-rod', x1: pinX, y1: pinY, x2: px, y2: py, width: R * 0.065 },
          {
            kind: 'engine-block',
            x1: crankX + dirX * (cylLen * 0.68),
            y1: crankY + dirY * (cylLen * 0.68),
            width: pistonHW * 2.55,
            height: R * 0.42,
            angle: bAngle + Math.PI / 2,
          }
        );

        // Moving piston head
        colliders.push({
          id: `vt_piston_${idx}`,
          bodyGroup: `piston_${idx}`,
          kind: 'obb',
          role: 'piston-head',
          isMoving: true,
          x: px,
          y: py,
          hw: pistonHW,
          hh: pistonHH,
          angle: bAngle + Math.PI / 2,
          hazardStripe: true,
        });

        // Fixed cylinder combustion head (anvil)
        colliders.push({
          id: `vt_head_${idx}`,
          bodyGroup: `cyl_head_${idx}`,
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: headX,
          y: headY,
          hw: pistonHW * 1.18,
          hh: R * 0.065,
          angle: bAngle + Math.PI / 2,
        });

        // Outer cylinder guide walls so balls enter cleanly through ports and get compressed at TDC
        const wallDist = tdcDist - R * 0.19;
        [-1, 1].forEach((side) => {
          colliders.push({
            id: `vt_wall_${idx}_${side}`,
            bodyGroup: `cyl_wall_${idx}_${side}`,
            kind: 'obb',
            role: 'anvil',
            isMoving: false,
            x: crankX + dirX * wallDist + perpX * side * (pistonHW + R * 0.045),
            y: crankY + dirY * wallDist + perpY * side * (pistonHW + R * 0.045),
            hw: R * 0.032,
            hh: R * 0.16,
            angle: bAngle + Math.PI / 2,
          });
        });
      });

      estimatedArea = Math.PI * R * R * 0.30;
      break;
    }

    case 'stamp-mill': {
      // 3-head ore stamp mill lifted by an overhead cam shaft, dropping hard onto a heavy forged anvil bed
      const anvilY = cy + R * 0.56;
      const headW = R * 0.165;
      const headH = R * 0.11;
      const camY = cy - R * 0.62;
      const xs = [cx - R * 0.42, cx, cx + R * 0.42];

      decorations.push(
        { kind: 'guide-rail', x1: cx - R * 0.68, y1: camY, x2: cx + R * 0.68, y2: camY, width: 14 },
        { kind: 'support-bracket', x1: cx, y1: anvilY + headH, x2: cx, y2: cy + R * 0.9, width: R * 1.18 }
      );

      // Fixed heavy stamp anvil bed + lower cast-iron foundation
      colliders.push(
        {
          id: 'sm_anvil',
          bodyGroup: 'stamp_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: anvilY,
          hw: R * 0.68,
          hh: R * 0.095,
          angle: 0,
          bevelEdge: 'top',
        },
        {
          id: 'sm_base',
          bodyGroup: 'stamp_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: anvilY + R * 0.25,
          hw: R * 0.85,
          hh: R * 0.18,
          angle: 0,
        }
      );

      xs.forEach((sx, idx) => {
        // Sawtooth-like cam drop curve: slow lift, rapid heavy gravity slam onto anvil
        const cycle = ((w * 0.68 + idx * 0.333) % 1 + 1) % 1;
        let lift01: number;
        if (cycle < 0.68) {
          // cam slowly lifting stamp head
          lift01 = cycle / 0.68;
        } else if (cycle < 0.84) {
          // rapid gravity drop!
          const dropT = (cycle - 0.68) / 0.16;
          lift01 = 1 - dropT * dropT;
        } else {
          // dwell slammed hard on anvil
          lift01 = 0;
          if (cycle < 0.88) impactPulse = Math.max(impactPulse, 0.9);
        }

        const closedY = anvilY - R * 0.095 - headH - 1.5;
        const topY = cy - R * 0.25;
        const headY = closedY + (topY - closedY) * lift01;

        decorations.push(
          { kind: 'chrome-rod', x1: sx, y1: camY, x2: sx, y2: headY - headH, width: R * 0.075 },
          { kind: 'cam-wheel', x1: sx, y1: camY, radius: R * 0.11, angle: w * 4.2 + idx * 2.1 }
        );

        colliders.push({
          id: `sm_head_${idx}`,
          bodyGroup: `stamp_${idx}`,
          kind: 'obb',
          role: 'hammer-head',
          isMoving: true,
          x: sx,
          y: headY,
          hw: headW,
          hh: headH,
          angle: 0,
          hazardStripe: true,
          bevelEdge: 'bottom',
        });
      });

      estimatedArea = Math.PI * R * R * 0.28;
      break;
    }

    case 'giant-scissors': {
      // Massive bolted steel shears pivoting overhead so wide forged blades sweep the ENTIRE gravity floor!
      const pivotX = cx;
      const pivotY = cy - R * 0.32;
      const close = pressClose01(w * 2.35);
      const maxOpen = 1.08;
      const minClose = 0.035;
      const angleOffset = minClose + (maxOpen - minClose) * (1 - close);

      if (close > 0.96) impactPulse = 0.95;

      const bladeLen = R * 1.24;
      const bladeW = R * 0.1;

      // Blades point DOWNWARD into the bottom ball chamber!
      const leftAngle = Math.PI / 2 + angleOffset;
      const rightAngle = Math.PI / 2 - angleOffset;

      const lx = pivotX + Math.cos(leftAngle) * (bladeLen * 0.5);
      const ly = pivotY + Math.sin(leftAngle) * (bladeLen * 0.5);
      const rx = pivotX + Math.cos(rightAngle) * (bladeLen * 0.5);
      const ry = pivotY + Math.sin(rightAngle) * (bladeLen * 0.5);

      decorations.push(
        {
          kind: 'scissor-handle',
          x1: pivotX,
          y1: pivotY,
          x2: pivotX - Math.cos(leftAngle) * R * 0.45,
          y2: pivotY - Math.sin(leftAngle) * R * 0.45,
          width: R * 0.09,
        },
        {
          kind: 'scissor-handle',
          x1: pivotX,
          y1: pivotY,
          x2: pivotX - Math.cos(rightAngle) * R * 0.45,
          y2: pivotY - Math.sin(rightAngle) * R * 0.45,
          width: R * 0.09,
        },
        { kind: 'pivot-hub', x1: pivotX, y1: pivotY, radius: R * 0.13 }
      );

      colliders.push(
        {
          id: 'gs_blade_l',
          bodyGroup: 'scissor_left',
          kind: 'obb',
          role: 'scissor-blade',
          isMoving: true,
          x: lx,
          y: ly,
          hw: bladeLen * 0.52,
          hh: bladeW,
          angle: leftAngle,
          pivotX,
          pivotY,
        },
        {
          id: 'gs_blade_r',
          bodyGroup: 'scissor_right',
          kind: 'obb',
          role: 'scissor-blade',
          isMoving: true,
          x: rx,
          y: ry,
          hw: bladeLen * 0.52,
          hh: bladeW,
          angle: rightAngle,
          pivotX,
          pivotY,
        },
        {
          id: 'gs_hub',
          bodyGroup: 'scissor_hub',
          kind: 'circle',
          role: 'fixed-pin',
          isMoving: false,
          x: pivotX,
          y: pivotY,
          r: R * 0.12,
        }
      );

      estimatedArea = Math.PI * R * R * 0.22;
      break;
    }

    case 'trip-hammer': {
      // Industrial forge tilt hammer starting lifted, slamming wide heavy forged head onto funneled steel hearth anvil!
      const pivotX = cx + R * 0.54;
      const pivotY = cy + R * 0.14;
      const cycle = ((w * 1.28 + 0.42) % 1 + 1) % 1;
      let lift01: number;
      if (cycle < 0.52) {
        lift01 = Math.sin((cycle / 0.52) * (Math.PI / 2));
      } else if (cycle < 0.78) {
        const d = (cycle - 0.52) / 0.26;
        lift01 = 1 - d * d;
      } else {
        lift01 = 0;
        if (cycle < 0.84) impactPulse = 1.0;
      }

      const slamAngle = Math.PI - 0.24;
      const liftedAngle = Math.PI + 0.58;
      const armAngle = slamAngle + (liftedAngle - slamAngle) * lift01;
      const armLen = R * 0.68;

      const headX = pivotX + Math.cos(armAngle) * armLen;
      const headY = pivotY + Math.sin(armAngle) * armLen;

      const slamHeadX = pivotX + Math.cos(slamAngle) * armLen;
      const slamHeadY = pivotY + Math.sin(slamAngle) * armLen;
      const anvilY = slamHeadY + R * 0.245;

      decorations.push(
        { kind: 'cam-wheel', x1: pivotX + R * 0.22, y1: pivotY + R * 0.16, radius: R * 0.15, angle: -w * 4.5 },
        { kind: 'pivot-hub', x1: pivotX, y1: pivotY, radius: R * 0.11 },
        { kind: 'support-bracket', x1: slamHeadX, y1: anvilY + R * 0.1, x2: slamHeadX, y2: cy + R * 0.92, width: R * 0.6 }
      );

      // Hammer lever beam
      colliders.push({
        id: 'th_beam',
        bodyGroup: 'hammer',
        kind: 'obb',
        role: 'arm',
        isMoving: true,
        x: pivotX + Math.cos(armAngle) * (armLen * 0.5),
        y: pivotY + Math.sin(armAngle) * (armLen * 0.5),
        hw: armLen * 0.52,
        hh: R * 0.06,
        angle: armAngle,
        pivotX,
        pivotY,
      });

      // Massive wide forged hammer head covering the entire anvil strike zone!
      colliders.push({
        id: 'th_head',
        bodyGroup: 'hammer',
        kind: 'obb',
        role: 'hammer-head',
        isMoving: true,
        x: headX,
        y: headY,
        hw: R * 0.16,
        hh: R * 0.46,
        angle: armAngle + Math.PI / 2,
        pivotX,
        pivotY,
        hazardStripe: true,
      });

      // Bottom steel forge anvil deck + steep side guide walls funneling EVERY ball straight under the hammer!
      colliders.push(
        {
          id: 'th_anvil',
          bodyGroup: 'anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: slamHeadX,
          y: anvilY,
          hw: R * 0.54,
          hh: R * 0.11,
          angle: 0,
          bevelEdge: 'top',
        },
        {
          id: 'th_hearth_base',
          bodyGroup: 'anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: anvilY + R * 0.24,
          hw: R * 0.94,
          hh: R * 0.18,
          angle: 0,
        },
        {
          id: 'th_feed_right',
          bodyGroup: 'anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx + R * 0.54,
          y: anvilY - R * 0.12,
          hw: R * 0.38,
          hh: R * 0.08,
          angle: -0.48,
        },
        {
          id: 'th_feed_left',
          bodyGroup: 'anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx - R * 0.72,
          y: anvilY - R * 0.1,
          hw: R * 0.32,
          hh: R * 0.08,
          angle: 0.44,
        }
      );

      estimatedArea = Math.PI * R * R * 0.32;
      break;
    }

    case 'giant-metronome': {
      // Heavy overhead-pivoted brass-steel pendulum sweeping across the ENTIRE bottom floor against twin reinforced side anvils!
      const pivotX = cx;
      const pivotY = cy - R * 0.58;
      const swing = Math.sin(w * 2.45);
      const maxSwing = 0.78;
      const angle = Math.PI / 2 + swing * maxSwing;
      const armLen = R * 1.44;

      if (Math.abs(swing) > 0.95) impactPulse = 0.92;

      const bobDist = armLen * 0.88;
      const bobX = pivotX + Math.cos(angle) * bobDist;
      const bobY = pivotY + Math.sin(angle) * bobDist;

      decorations.push({ kind: 'pivot-hub', x1: pivotX, y1: pivotY, radius: R * 0.14 });

      // Pendulum shaft
      colliders.push({
        id: 'gm_rod',
        bodyGroup: 'pendulum',
        kind: 'obb',
        role: 'arm',
        isMoving: true,
        x: pivotX + Math.cos(angle) * (armLen * 0.45),
        y: pivotY + Math.sin(angle) * (armLen * 0.45),
        hw: armLen * 0.48,
        hh: R * 0.052,
        angle,
        pivotX,
        pivotY,
      });

      // Heavy striker weight grazing bottom steel floor tightly!
      colliders.push({
        id: 'gm_bob',
        bodyGroup: 'pendulum',
        kind: 'obb',
        role: 'pendulum-head',
        isMoving: true,
        x: bobX,
        y: bobY,
        hw: R * 0.18,
        hh: R * 0.17,
        angle,
        pivotX,
        pivotY,
        hazardStripe: true,
      });

      // Left & right low reinforced steel strike anvils right where the pendulum slams at peak swing!
      [-1, 1].forEach((side) => {
        const stopAngle = Math.PI / 2 + side * (maxSwing + 0.19);
        const ax = pivotX + Math.cos(stopAngle) * bobDist;
        const ay = pivotY + Math.sin(stopAngle) * bobDist;
        colliders.push({
          id: `gm_anvil_${side}`,
          bodyGroup: `anvil_${side}`,
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: ax,
          y: ay,
          hw: R * 0.12,
          hh: R * 0.28,
          angle: stopAngle + Math.PI / 2,
        });
      });

      estimatedArea = Math.PI * R * R * 0.25;
      break;
    }

    case 'guillotine': {
      // Heavy angled high-carbon steel industrial guillotine starting lifted so first drop hits swiftly!
      const bedY = cy + R * 0.56;
      const cycle = ((w * 0.92 + 0.42) % 1 + 1) % 1;
      let drop01: number;
      if (cycle < 0.52) {
        drop01 = 1 - cycle / 0.52;
      } else if (cycle < 0.76) {
        const p = (cycle - 0.52) / 0.24;
        drop01 = p * p;
      } else {
        drop01 = 1;
        if (cycle < 0.82) impactPulse = 1.0;
      }

      const bladeW = R * 0.72;
      const bladeH = R * 0.15;
      const topY = cy - R * 0.52;
      const bottomY = bedY - R * 0.1 - bladeH + 4;
      const bladeY = topY + (bottomY - topY) * drop01;

      decorations.push(
        { kind: 'guide-rail', x1: cx - bladeW - 6, y1: cy - R * 0.86, x2: cx - bladeW - 6, y2: bedY, width: 12 },
        { kind: 'guide-rail', x1: cx + bladeW + 6, y1: cy - R * 0.86, x2: cx + bladeW + 6, y2: bedY, width: 12 },
        { kind: 'chrome-rod', x1: cx, y1: cy - R * 0.92, x2: cx, y2: bladeY - bladeH, width: R * 0.1 }
      );

      // Slanted razor guillotine blade shearing down flat across entire cutting deck!
      colliders.push({
        id: 'guil_blade',
        bodyGroup: 'guillotine_blade',
        kind: 'obb',
        role: 'blade',
        isMoving: true,
        x: cx,
        y: bladeY,
        hw: bladeW,
        hh: bladeH,
        angle: 0.06,
        hazardStripe: true,
        bevelEdge: 'bottom',
      });

      // Flat hardened steel cutting bed anvil + foundation block
      colliders.push(
        {
          id: 'guil_bed',
          bodyGroup: 'cutting_bed',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: bedY,
          hw: R * 0.85,
          hh: R * 0.1,
          angle: 0,
          bevelEdge: 'top',
        },
        {
          id: 'guil_base',
          bodyGroup: 'cutting_bed',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: bedY + R * 0.25,
          hw: R * 0.9,
          hh: R * 0.18,
          angle: 0,
        }
      );

      estimatedArea = Math.PI * R * R * 0.28;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB CRUSHING MACHINES (14)
    // =========================================================================

    case 'c-press': {
      // Two opposing full-height horizontal hydraulic rams sweeping ALL the way down to the floor!
      const close = pressClose01(w * 2.15);
      if (close > 0.96) impactPulse = 0.95;

      const ramW = R * 0.16;
      const ramH = R * 0.74;
      const ramY = cy + R * 0.18;
      const openOff = R * 0.68;
      const closedOff = ramW + 1.5;
      const off = openOff + (closedOff - openOff) * close;

      decorations.push(
        { kind: 'hydraulic-cylinder', x1: cx - R * 0.98, y1: ramY, x2: cx - R * 0.7, y2: ramY, width: R * 0.24 },
        { kind: 'chrome-rod', x1: cx - R * 0.72, y1: ramY, x2: cx - off - ramW, y2: ramY, width: R * 0.12 },
        { kind: 'hydraulic-cylinder', x1: cx + R * 0.98, y1: ramY, x2: cx + R * 0.7, y2: ramY, width: R * 0.24 },
        { kind: 'chrome-rod', x1: cx + R * 0.72, y1: ramY, x2: cx + off + ramW, y2: ramY, width: R * 0.12 }
      );

      colliders.push(
        {
          id: 'cp_left',
          bodyGroup: 'ram_left',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx - off,
          y: ramY,
          hw: ramW,
          hh: ramH,
          angle: 0,
          hazardStripe: true,
          bevelEdge: 'right',
        },
        {
          id: 'cp_right',
          bodyGroup: 'ram_right',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx + off,
          y: ramY,
          hw: ramW,
          hh: ramH,
          angle: 0,
          hazardStripe: true,
          bevelEdge: 'left',
        }
      );
      estimatedArea = ramW * 2 * ramH * 2 * 1.45;
      break;
    }

    case 'quad-smash': {
      // Four wide diagonal steel corner press plates sweeping across bottom & top walls right into center!
      const close = pressClose01(w * 2.15);
      if (close > 0.96) impactPulse = 0.95;

      const plateW = R * 0.56;
      const plateH = R * 0.13;
      const openDist = R * 0.76;
      const closedDist = R * 0.14;
      const dist = openDist + (closedDist - openDist) * close;

      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      angles.forEach((a, idx) => {
        const px = cx + Math.cos(a) * dist;
        const py = cy + Math.sin(a) * dist;
        const outerX = cx + Math.cos(a) * R * 0.98;
        const outerY = cy + Math.sin(a) * R * 0.98;

        decorations.push({
          kind: 'chrome-rod',
          x1: outerX,
          y1: outerY,
          x2: px,
          y2: py,
          width: R * 0.09,
        });

        colliders.push({
          id: `qs_plate_${idx}`,
          bodyGroup: `quad_${idx}`,
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: px,
          y: py,
          hw: plateW,
          hh: plateH,
          angle: a + Math.PI / 2,
          hazardStripe: true,
        });
      });

      estimatedArea = plateW * 2 * plateH * 2 * 2.4;
      break;
    }

    case 'pipe-fork': {
      // Heavy reciprocating steel pipe ram sliding deeply into a heavy bolted U-shaped steel fork
      const close = pressClose01(w * 2.2);
      if (close > 0.96) impactPulse = 0.95;

      const forkCenterY = cy + R * 0.28;
      const prongGap = R * 0.22;
      const prongW = R * 0.09;
      const prongH = R * 0.34;

      const pipeW = prongGap - 3.5; // super tight pinch clearance inside U-fork!
      const pipeH = R * 0.36;
      const pipeOpenY = cy - R * 0.54;
      const pipeClosedY = forkCenterY - R * 0.06;
      const pipeY = pipeOpenY + (pipeClosedY - pipeOpenY) * close;

      decorations.push(
        { kind: 'hydraulic-cylinder', x1: cx, y1: cy - R * 0.95, x2: cx, y2: cy - R * 0.62, width: R * 0.26 },
        { kind: 'chrome-rod', x1: cx, y1: cy - R * 0.66, x2: cx, y2: pipeY - pipeH, width: R * 0.12 },
        { kind: 'support-bracket', x1: cx, y1: forkCenterY + prongH, x2: cx, y2: cy + R * 0.92, width: R * 0.4 }
      );

      // Reciprocating pipe plunger
      colliders.push({
        id: 'pf_pipe',
        bodyGroup: 'pipe_ram',
        kind: 'obb',
        role: 'ram-head',
        isMoving: true,
        x: cx,
        y: pipeY,
        hw: pipeW,
        hh: pipeH,
        angle: 0,
        hazardStripe: true,
        bevelEdge: 'bottom',
      });

      // Fixed U-fork base & two side tines
      colliders.push(
        {
          id: 'pf_base',
          bodyGroup: 'fork_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: forkCenterY + prongH + R * 0.05,
          hw: prongGap + prongW * 2,
          hh: R * 0.085,
          angle: 0,
        },
        {
          id: 'pf_tine_l',
          bodyGroup: 'fork_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx - prongGap - prongW,
          y: forkCenterY + R * 0.05,
          hw: prongW,
          hh: prongH,
          angle: 0,
        },
        {
          id: 'pf_tine_r',
          bodyGroup: 'fork_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx + prongGap + prongW,
          y: forkCenterY + R * 0.05,
          hw: prongW,
          hh: prongH,
          angle: 0,
        }
      );

      estimatedArea = Math.PI * R * R * 0.26;
      break;
    }

    case 'revolver': {
      // Heavy spinning rotor arm sweeping flush past 6 flat radial fixed steel anvil sticks (exact 180° pinch!)
      const rot = w * 1.85;
      const barLen = R * 0.98;

      decorations.push({ kind: 'pivot-hub', x1: cx, y1: cy, radius: R * 0.15 });

      colliders.push(
        {
          id: 'rev_rotor_1',
          bodyGroup: 'revolver_rotor',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx,
          y: cy,
          hw: barLen,
          hh: R * 0.075,
          angle: rot,
          pivotX: cx,
          pivotY: cy,
          hazardStripe: true,
        },
        {
          id: 'rev_rotor_2',
          bodyGroup: 'revolver_rotor',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx,
          y: cy,
          hw: barLen * 0.95,
          hh: R * 0.07,
          angle: rot + Math.PI / 2,
          pivotX: cx,
          pivotY: cy,
        }
      );

      // 6 radial flat-faced fixed steel anvil sticks anchored around the outer ring!
      const postCount = 6;
      for (let i = 0; i < postCount; i++) {
        const a = (i / postCount) * Math.PI * 2 + Math.PI / 6;
        const dist = R * 0.72;
        colliders.push({
          id: `rev_stick_${i}`,
          bodyGroup: `post_${i}`,
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx + Math.cos(a) * dist,
          y: cy + Math.sin(a) * dist,
          hw: R * 0.24,
          hh: R * 0.055,
          angle: a,
        });
      }

      estimatedArea = Math.PI * R * R * 0.26;
      break;
    }

    case 'chevrons': {
      // Two opposing interlocking V-chevron jaws sweeping full chamber height and crossing dead-center!
      const close = pressClose01(w * 2.25);
      if (close > 0.96) impactPulse = 0.95;

      const wingLen = R * 0.68;
      const wingH = R * 0.12;
      const openOff = R * 0.68;
      const closedOff = R * 0.04;
      const off = openOff + (closedOff - openOff) * close;
      const jawY = cy + R * 0.18;

      decorations.push(
        { kind: 'chrome-rod', x1: cx - R * 0.98, y1: jawY, x2: cx - off - wingH, y2: jawY, width: R * 0.12 },
        { kind: 'chrome-rod', x1: cx + R * 0.98, y1: jawY, x2: cx + off + wingH, y2: jawY, width: R * 0.12 }
      );

      [-1, 1].forEach((dir) => {
        const tilt = -dir * 0.22; // forms true enclosing > < V-pocket closing tightly on bottom & top!
        colliders.push({
          id: `chev_l_${dir}`,
          bodyGroup: 'chev_left',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx - off,
          y: jawY + dir * (wingLen * 0.52),
          hw: wingH,
          hh: wingLen * 0.64,
          angle: tilt,
          hazardStripe: true,
          bevelEdge: 'right',
        });
        colliders.push({
          id: `chev_r_${dir}`,
          bodyGroup: 'chev_right',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx + off,
          y: jawY + dir * (wingLen * 0.52),
          hw: wingH,
          hh: wingLen * 0.64,
          angle: -tilt,
          hazardStripe: true,
          bevelEdge: 'left',
        });
      });

      estimatedArea = Math.PI * R * R * 0.28;
      break;
    }

    case 'the-hawk': {
      // Two heavy hinged mechanical talons mounted side-by-side on overhead clevis, sweeping entire bottom bowl & clamping shut!
      const close = pressClose01(w * 2.35);
      if (close > 0.96) impactPulse = 0.95;

      const pivY = cy - R * 0.34;
      const pivOff = R * 0.055;
      const jawLen = R * 1.12;
      const openA = 1.08;
      const closedA = 0.02;
      const a = openA + (closedA - openA) * close;

      decorations.push(
        { kind: 'pivot-hub', x1: cx - pivOff, y1: pivY, radius: R * 0.1 },
        { kind: 'pivot-hub', x1: cx + pivOff, y1: pivY, radius: R * 0.1 },
        { kind: 'guide-rail', x1: cx - pivOff, y1: pivY, x2: cx + pivOff, y2: pivY, width: 16 }
      );

      const la = Math.PI / 2 + a;
      const lx1 = cx - pivOff + Math.cos(la) * (jawLen * 0.48);
      const ly1 = pivY + Math.sin(la) * (jawLen * 0.48);
      const lTipX = cx - pivOff + Math.cos(la) * jawLen;
      const lTipY = pivY + Math.sin(la) * jawLen;
      const lHookA = la - 1.05;

      const ra = Math.PI / 2 - a;
      const rx1 = cx + pivOff + Math.cos(ra) * (jawLen * 0.48);
      const ry1 = pivY + Math.sin(ra) * (jawLen * 0.48);
      const rTipX = cx + pivOff + Math.cos(ra) * jawLen;
      const rTipY = pivY + Math.sin(ra) * jawLen;
      const rHookA = ra + 1.05;

      colliders.push(
        {
          id: 'hawk_l_arm',
          bodyGroup: 'hawk_left',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: lx1,
          y: ly1,
          hw: jawLen * 0.54,
          hh: R * 0.088,
          angle: la,
          pivotX: cx - pivOff,
          pivotY: pivY,
          hazardStripe: true,
        },
        {
          id: 'hawk_l_tip',
          bodyGroup: 'hawk_left',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: lTipX + Math.cos(lHookA) * R * 0.14,
          y: lTipY + Math.sin(lHookA) * R * 0.14,
          hw: R * 0.22,
          hh: R * 0.085,
          angle: lHookA,
          pivotX: cx - pivOff,
          pivotY: pivY,
        },
        {
          id: 'hawk_r_arm',
          bodyGroup: 'hawk_right',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: rx1,
          y: ry1,
          hw: jawLen * 0.54,
          hh: R * 0.088,
          angle: ra,
          pivotX: cx + pivOff,
          pivotY: pivY,
          hazardStripe: true,
        },
        {
          id: 'hawk_r_tip',
          bodyGroup: 'hawk_right',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: rTipX + Math.cos(rHookA) * R * 0.14,
          y: rTipY + Math.sin(rHookA) * R * 0.14,
          hw: R * 0.22,
          hh: R * 0.085,
          angle: rHookA,
          pivotX: cx + pivOff,
          pivotY: pivY,
        }
      );

      estimatedArea = Math.PI * R * R * 0.27;
      break;
    }

    case 'hook-crush': {
      // Two mirror-synchronized counter-rotating S-hooks scraping bottom wall & clashing head-on in center!
      const sep = R * 0.36;
      const hookY = cy + R * 0.24;
      const a1 = w * 2.1;
      const a2 = Math.PI - w * 2.1;
      const armR = R * 0.78;

      decorations.push(
        { kind: 'pivot-hub', x1: cx - sep, y1: hookY, radius: R * 0.1 },
        { kind: 'pivot-hub', x1: cx + sep, y1: hookY, radius: R * 0.1 }
      );

      colliders.push(
        ...buildCurvedHook('hc_l1', 'hook_left', cx - sep, hookY, a1, armR, 1.35, R * 0.082, 4),
        ...buildCurvedHook('hc_l2', 'hook_left', cx - sep, hookY, a1 + Math.PI, armR, 1.35, R * 0.082, 4),
        ...buildCurvedHook('hc_r1', 'hook_right', cx + sep, hookY, a2, armR, -1.35, R * 0.082, 4),
        ...buildCurvedHook('hc_r2', 'hook_right', cx + sep, hookY, a2 + Math.PI, armR, -1.35, R * 0.082, 4)
      );

      estimatedArea = Math.PI * R * R * 0.28;
      break;
    }

    case 'corner-hooks': {
      // Four heavy corner-mounted continuously rotating steel hooks scraping the bottom floor & meshing centrally!
      const cornerDist = R * 0.5;
      const corners = [
        { a: Math.PI * 0.25, dir: 1 },
        { a: Math.PI * 0.75, dir: -1 },
        { a: Math.PI * 1.25, dir: 1 },
        { a: Math.PI * 1.75, dir: -1 },
      ];
      corners.forEach((c, idx) => {
        const px = cx + Math.cos(c.a) * cornerDist;
        const py = cy + Math.sin(c.a) * cornerDist;
        const rot = c.a + Math.PI + w * 2.0 * c.dir;

        decorations.push({ kind: 'pivot-hub', x1: px, y1: py, radius: R * 0.09 });
        colliders.push(
          ...buildCurvedHook(`ch_${idx}`, `corner_hook_${idx}`, px, py, rot, R * 0.72, 1.25 * c.dir, R * 0.078, 4)
        );
      });

      estimatedArea = Math.PI * R * R * 0.30;
      break;
    }

    case 'big-press': {
      // One giant overhead hydraulic press head slamming down to the arena floor/anvil
      const close = pressClose01(w * 2.0);
      if (close > 0.96) impactPulse = 1.0;

      const headW = R * 0.74;
      const headH = R * 0.24;
      const floorY = cy + R * 0.66;
      const topY = cy - R * 0.42;
      const botY = floorY - R * 0.09 - headH - 1.5;
      const headY = topY + (botY - topY) * close;

      decorations.push(
        { kind: 'hydraulic-cylinder', x1: cx - R * 0.34, y1: cy - R * 0.95, x2: cx - R * 0.34, y2: cy - R * 0.52, width: R * 0.2 },
        { kind: 'hydraulic-cylinder', x1: cx + R * 0.34, y1: cy - R * 0.95, x2: cx + R * 0.34, y2: cy - R * 0.52, width: R * 0.2 },
        { kind: 'chrome-rod', x1: cx - R * 0.34, y1: cy - R * 0.54, x2: cx - R * 0.34, y2: headY - headH, width: R * 0.1 },
        { kind: 'chrome-rod', x1: cx + R * 0.34, y1: cy - R * 0.54, x2: cx + R * 0.34, y2: headY - headH, width: R * 0.1 }
      );

      colliders.push(
        {
          id: 'bp_head',
          bodyGroup: 'big_press_head',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx,
          y: headY,
          hw: headW,
          hh: headH,
          angle: 0,
          hazardStripe: true,
          bevelEdge: 'bottom',
        },
        {
          id: 'bp_anvil',
          bodyGroup: 'big_press_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: floorY,
          hw: headW * 1.08,
          hh: R * 0.09,
          angle: 0,
          bevelEdge: 'top',
        },
        {
          id: 'bp_base',
          bodyGroup: 'big_press_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: floorY + R * 0.22,
          hw: R * 0.88,
          hh: R * 0.16,
          angle: 0,
        }
      );

      estimatedArea = headW * 2 * headH * 2 * 1.45;
      break;
    }

    case 'twin-sticks': {
      // Two counter-rotating heavy steel scoop jaws sweeping tightly against a central vertical anvil & floor bed!
      const sep = R * 0.4;
      const armY = cy + R * 0.22;
      const a1 = w * 2.3;
      const a2 = -w * 2.3 + Math.PI;
      const halfSpan = R * 0.66;

      decorations.push(
        { kind: 'pivot-hub', x1: cx - sep, y1: armY, radius: R * 0.1 },
        { kind: 'pivot-hub', x1: cx + sep, y1: armY, radius: R * 0.1 }
      );

      colliders.push(
        {
          id: 'ts_l',
          bodyGroup: 'stick_left',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx - sep,
          y: armY,
          hw: halfSpan,
          hh: R * 0.092,
          angle: a1,
          pivotX: cx - sep,
          pivotY: armY,
          hazardStripe: true,
        },
        {
          id: 'ts_r',
          bodyGroup: 'stick_right',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: cx + sep,
          y: armY,
          hw: halfSpan,
          hh: R * 0.092,
          angle: a2,
          pivotX: cx + sep,
          pivotY: armY,
          hazardStripe: true,
        },
        // Central steel divider anvil post + floor base so both spinning scoops slam balls dead-on into steel!
        {
          id: 'ts_center_anvil',
          bodyGroup: 'twin_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: cy + R * 0.36,
          hw: R * 0.095,
          hh: R * 0.46,
          angle: 0,
        },
        {
          id: 'ts_floor_anvil',
          bodyGroup: 'twin_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: cy + R * 0.78,
          hw: R * 0.84,
          hh: R * 0.12,
          angle: 0,
          bevelEdge: 'top',
        }
      );

      estimatedArea = Math.PI * R * R * 0.30;
      break;
    }

    case 'spinning-hooks': {
      // Two concentric counter-rotating hooks scraping tight against the containment ring & passing each other!
      const a1 = w * 1.9;
      const a2 = -w * 1.9 + 1.1;

      decorations.push({ kind: 'pivot-hub', x1: cx, y1: cy, radius: R * 0.15 });

      colliders.push(
        ...buildCurvedHook('sh_1', 'spin_hook_1', cx, cy, a1, R * 0.94, 1.35, R * 0.07, 5),
        ...buildCurvedHook('sh_2', 'spin_hook_2', cx, cy, a2, R * 0.91, -1.35, R * 0.07, 5),
        {
          id: 'sh_hub',
          bodyGroup: 'hub',
          kind: 'circle',
          role: 'fixed-pin',
          isMoving: false,
          x: cx,
          y: cy,
          r: R * 0.14,
        }
      );

      estimatedArea = Math.PI * R * R * 0.25;
      break;
    }

    case 'beat-hooks': {
      // Two gear-driven hooks sweeping right along bottom bowl & meshing rhythmically in center!
      const sep = R * 0.44;
      const gearY = cy + R * 0.24;
      const gR = R * 0.19;
      const a1 = w * 2.15;
      const a2 = Math.PI - w * 2.15;

      decorations.push(
        { kind: 'gear-wheel', x1: cx - sep, y1: gearY, radius: gR, angle: a1, teeth: 8 },
        { kind: 'gear-wheel', x1: cx + sep, y1: gearY, radius: gR, angle: a2, teeth: 8 },
        { kind: 'pivot-hub', x1: cx - sep, y1: gearY, radius: R * 0.085 },
        { kind: 'pivot-hub', x1: cx + sep, y1: gearY, radius: R * 0.085 }
      );

      colliders.push(
        ...buildCurvedHook('bh_l', 'beat_hook_l', cx - sep, gearY, a1, R * 0.72, 1.3, R * 0.068, 4),
        ...buildCurvedHook('bh_r', 'beat_hook_r', cx + sep, gearY, a2, R * 0.72, -1.3, R * 0.068, 4)
      );

      estimatedArea = Math.PI * R * R * 0.25;
      break;
    }

    case 'beat-arms': {
      // Two mirror-synchronized L-shaped steel press arms clapping head-on twice every turn & sweeping floor!
      const sep = R * 0.42;
      const armY = cy + R * 0.2;
      const a1 = w * 2.15;
      const a2 = Math.PI - w * 2.15;
      const seg1 = R * 0.62;
      const seg2 = R * 0.52;

      decorations.push(
        { kind: 'pivot-hub', x1: cx - sep, y1: armY, radius: R * 0.1 },
        { kind: 'pivot-hub', x1: cx + sep, y1: armY, radius: R * 0.1 }
      );

      [
        { id: 'l', px: cx - sep, a: a1, bend: Math.PI * 0.5 },
        { id: 'r', px: cx + sep, a: a2, bend: -Math.PI * 0.5 },
      ].forEach((arm) => {
        const ex = arm.px + Math.cos(arm.a) * seg1;
        const ey = armY + Math.sin(arm.a) * seg1;
        const tipA = arm.a + arm.bend;
        const tx = ex + Math.cos(tipA) * (seg2 * 0.5);
        const ty = ey + Math.sin(tipA) * (seg2 * 0.5);

        colliders.push(
          {
            id: `ba_${arm.id}_1`,
            bodyGroup: `beat_arm_${arm.id}`,
            kind: 'obb',
            role: 'arm',
            isMoving: true,
            x: arm.px + Math.cos(arm.a) * (seg1 * 0.5),
            y: armY + Math.sin(arm.a) * (seg1 * 0.5),
            hw: seg1 * 0.55,
            hh: R * 0.068,
            angle: arm.a,
            pivotX: arm.px,
            pivotY: armY,
          },
          {
            id: `ba_${arm.id}_2`,
            bodyGroup: `beat_arm_${arm.id}`,
            kind: 'obb',
            role: 'ram-head',
            isMoving: true,
            x: tx,
            y: ty,
            hw: seg2 * 0.56,
            hh: R * 0.075,
            angle: tipA,
            pivotX: arm.px,
            pivotY: armY,
            hazardStripe: true,
          }
        );
      });

      estimatedArea = Math.PI * R * R * 0.25;
      break;
    }

    case 'wall-arms': {
      // Two full-height wall-mounted hydraulic crushers taking alternating turns smashing against a floor-anchored central steel anvil!
      const leftClose = pressClose01(w * 2.25);
      const rightClose = pressClose01(w * 2.25 + Math.PI);
      if (leftClose > 0.96 || rightClose > 0.96) impactPulse = 0.95;

      const anvilHW = R * 0.11;
      const anvilHH = R * 0.72;
      const ramHW = R * 0.15;
      const ramHH = R * 0.68;
      const ramY = cy + R * 0.22;

      const openOff = R * 0.74;
      const closedOff = anvilHW + ramHW + 1.5;

      const leftX = cx - (openOff + (closedOff - openOff) * leftClose);
      const rightX = cx + (openOff + (closedOff - openOff) * rightClose);

      decorations.push(
        { kind: 'chrome-rod', x1: cx - R * 0.98, y1: ramY, x2: leftX - ramHW, y2: ramY, width: R * 0.12 },
        { kind: 'chrome-rod', x1: cx + R * 0.98, y1: ramY, x2: rightX + ramHW, y2: ramY, width: R * 0.12 }
      );

      colliders.push(
        {
          id: 'wa_anvil',
          bodyGroup: 'center_anvil',
          kind: 'obb',
          role: 'anvil',
          isMoving: false,
          x: cx,
          y: ramY,
          hw: anvilHW,
          hh: anvilHH,
          angle: 0,
        },
        {
          id: 'wa_left',
          bodyGroup: 'wall_ram_left',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: leftX,
          y: ramY,
          hw: ramHW,
          hh: ramHH,
          angle: 0,
          hazardStripe: true,
          bevelEdge: 'right',
        },
        {
          id: 'wa_right',
          bodyGroup: 'wall_ram_right',
          kind: 'obb',
          role: 'ram-head',
          isMoving: true,
          x: rightX,
          y: ramY,
          hw: ramHW,
          hh: ramHH,
          angle: 0,
          hazardStripe: true,
          bevelEdge: 'left',
        }
      );

      estimatedArea = Math.PI * R * R * 0.30;
      break;
    }
  }

  return { colliders, decorations, impactPulse, estimatedArea };
}

/**
 * Computes the exact machine frame at time `t` WITH precise finite-difference
 * linear & angular velocities so our physics solver knows exact surface closing speeds!
 */
export function evaluateMachine(
  machineId: MachineId,
  t: number,
  cx: number,
  cy: number,
  R: number,
  speed: number
): MachineFrame {
  const eps = 0.0025;
  const poseNow = evaluateMachinePose(machineId, t, cx, cy, R, speed);
  const posePrev = evaluateMachinePose(machineId, t - eps, cx, cy, R, speed);

  const prevMap = new Map<string, Omit<MachineCollider, 'vx' | 'vy' | 'omega'>>();
  for (const c of posePrev.colliders) {
    prevMap.set(c.id, c);
  }

  const colliders: MachineCollider[] = poseNow.colliders.map((c) => {
    const p = prevMap.get(c.id);
    if (!p || !c.isMoving) {
      return { ...c, vx: 0, vy: 0, omega: 0 };
    }
    const vx = (c.x - p.x) / eps;
    const vy = (c.y - p.y) / eps;
    let omega = 0;
    if (c.angle !== undefined && p.angle !== undefined) {
      let da = c.angle - p.angle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      omega = da / eps;
    } else if (c.kind === 'capsule' && c.ax !== undefined && p.ax !== undefined && c.bx !== undefined && p.bx !== undefined) {
      const aNow = Math.atan2(c.by! - c.ay!, c.bx - c.ax);
      const aPrev = Math.atan2(p.by! - p.ay!, p.bx - p.ax);
      let da = aNow - aPrev;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      omega = da / eps;
    }
    return { ...c, vx, vy, omega };
  });

  return {
    colliders,
    decorations: poseNow.decorations,
    impactPulse: poseNow.impactPulse,
    estimatedArea: poseNow.estimatedArea,
  };
}

/**
 * Returns an optimal initial ball drop coordinate inside the machine's active intake zone
 * so even 1 single starting ball gets reliably caught & compressed early without clipping into steel.
 */
export function getInitialBallSpawn(
  machineId: MachineId,
  cx: number,
  cy: number,
  R: number,
  index: number,
  rng: () => number
): { x: number; y: number; vx: number; vy: number } {
  const jitterX = (rng() - 0.5) * R * 0.16;
  const jitterY = (rng() - 0.5) * R * 0.12;

  switch (machineId) {
    case 'hydraulic-press':
    case 'big-press':
    case 'guillotine':
    case 'stamp-mill':
      return { x: cx + jitterX * 1.4, y: cy + R * 0.12 + jitterY, vx: (rng() - 0.5) * 90, vy: 40 };
    case 'gear-crusher':
      return { x: cx + (rng() - 0.5) * R * 0.12, y: cy - R * 0.42 + jitterY * 0.5, vx: (rng() - 0.5) * 60, vy: 80 };
    case 'v-twin':
      return {
        x: cx + (index % 2 === 0 ? -R * 0.25 : R * 0.25) + jitterX * 0.4,
        y: cy - R * 0.18 + jitterY * 0.4,
        vx: (rng() - 0.5) * 70,
        vy: -30,
      };
    case 'giant-scissors':
      return { x: cx + jitterX * 0.7, y: cy + R * 0.25 + jitterY, vx: (rng() - 0.5) * 60, vy: 50 };
    case 'trip-hammer':
      return { x: cx - R * 0.18 + jitterX * 0.6, y: cy + R * 0.12 + jitterY, vx: (rng() - 0.5) * 50, vy: 40 };
    case 'giant-metronome':
      return { x: cx + (index % 2 === 0 ? -R * 0.35 : R * 0.35), y: cy + R * 0.35 + jitterY, vx: 0, vy: 40 };
    case 'pipe-fork':
      return { x: cx + jitterX * 0.5, y: cy + R * 0.18 + jitterY * 0.5, vx: (rng() - 0.5) * 60, vy: 40 };
    case 'wall-arms':
      return { x: cx + (index % 2 === 0 ? -R * 0.32 : R * 0.32), y: cy - R * 0.1 + jitterY, vx: 0, vy: 20 };
    case 'c-press':
    case 'chevrons':
    case 'quad-smash':
      return { x: cx + jitterX, y: cy - R * 0.12 + jitterY, vx: (rng() - 0.5) * 110, vy: 30 };
    case 'revolver':
      return { x: cx + R * 0.36, y: cy - R * 0.36 + jitterY, vx: -60, vy: 40 };
    default:
      return { x: cx + jitterX, y: cy - R * 0.25 + jitterY, vx: (rng() - 0.5) * 100, vy: 40 };
  }
}
