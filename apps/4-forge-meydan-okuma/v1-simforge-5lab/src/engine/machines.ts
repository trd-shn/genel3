export interface OBoxCollider {
  kind: 'obox';
  groupId: string;
  isMoving: boolean;
  cx: number;
  cy: number;
  hw: number; // half width (along angle)
  hh: number; // half height (perp to angle)
  angle: number;
  vx: number;
  vy: number;
  omega: number;
  style?: 'ram' | 'anvil' | 'blade' | 'arm' | 'woodbeam' | 'wall';
  hazardEdge?: 'bottom' | 'top' | 'left' | 'right' | 'both' | 'none';
  serrated?: boolean;
  bevel?: boolean;
}

export interface CapsuleCollider {
  kind: 'capsule';
  groupId: string;
  isMoving: boolean;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
  vax: number;
  vay: number;
  vbx: number;
  vby: number;
  style?: 'hook' | 'pipe' | 'arm' | 'blade' | 'fork' | 'rod';
}

export interface CircleCollider {
  kind: 'circle';
  groupId: string;
  isMoving: boolean;
  cx: number;
  cy: number;
  r: number;
  vx: number;
  vy: number;
  style?: 'pin' | 'hub' | 'anvil' | 'hammer' | 'cam' | 'gearcore';
}

export type ColliderPart = OBoxCollider | CapsuleCollider | CircleCollider;

export type VisualDecor =
  | {
      kind: 'piston-rod';
      ax: number; // cylinder anchor (outer)
      ay: number;
      bx: number; // ram attachment (moving)
      by: number;
      rodRadius: number;
      barrelLen: number;
      barrelRadius: number;
      color?: string;
    }
  | {
      kind: 'gear-wheel';
      cx: number;
      cy: number;
      pitchR: number;
      rootR: number;
      tipR: number;
      teeth: number;
      angle: number;
      hubR: number;
      accent?: string;
    }
  | {
      kind: 'pivot-bolt';
      cx: number;
      cy: number;
      r: number;
      brass?: boolean;
      angle?: number;
    }
  | {
      kind: 'guide-rail';
      ax: number;
      ay: number;
      bx: number;
      by: number;
      width: number;
    }
  | {
      kind: 'cable';
      ax: number;
      ay: number;
      bx: number;
      by: number;
      pulleyX?: number;
      pulleyY?: number;
      pulleyR?: number;
      pulleyAngle?: number;
    }
  | {
      kind: 'conrod';
      ax: number;
      ay: number;
      bx: number;
      by: number;
      width: number;
    }
  | {
      kind: 'cylinder-sleeve';
      cx: number;
      cy: number;
      angle: number;
      length: number;
      width: number;
      fins: number;
    }
  | {
      kind: 'cam-wheel';
      cx: number;
      cy: number;
      r: number;
      angle: number;
      lobes: number;
    }
  | {
      kind: 'arc-hook';
      cx: number;
      cy: number;
      r: number;
      startAngle: number;
      endAngle: number;
      thickness: number;
    }
  | {
      kind: 'slotted-ring';
      cx: number;
      cy: number;
      r: number;
      thickness: number;
      gapAngle: number;
      gapHalfWidth: number;
    };

export interface MachineFrame {
  colliders: ColliderPart[];
  backDecor: VisualDecor[];  // drawn behind moving rams/balls
  frontDecor: VisualDecor[]; // drawn on top (bolts, bearings, cables)
  occupiedArea: number;      // estimated area inside arena occupied by solid steel
  strokeHit: boolean;        // true near bottom-dead-center for subtle thud audio
}

/** Smooth industrial hydraulic press curve: slow approach, sharp slam, crisp retract */
function hydraulicCycle(phase: number): number {
  // phase in [0, 1) -> returns 0 (retracted) to 1 (fully slammed)
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.48) {
    // smooth power advance (accelerating)
    const u = p / 0.48;
    return u * u * (2.4 - 1.4 * u);
  }
  if (p < 0.56) {
    // brief dwell at high pressure BDC
    return 1;
  }
  // smooth retract
  const u = (p - 0.56) / 0.44;
  return 1 - (u * u * (3 - 2 * u));
}

/** Fast drop hammer curve: slow cam lift, rapid gravity drop */
function hammerDropCycle(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.62) {
    // lifting up (1 -> 0)
    const u = p / 0.62;
    return 1 - (0.5 - 0.5 * Math.cos(u * Math.PI));
  }
  if (p < 0.72) {
    // hold at peak
    return 0;
  }
  if (p < 0.88) {
    // gravity slam down (0 -> 1)
    const u = (p - 0.72) / 0.16;
    return u * u;
  }
  // brief impact dwell
  return 1;
}

/** Helper: append curved hook built from smooth capsule chain with exact rotational velocity */
function addCurvedHook(
  colliders: ColliderPart[],
  groupId: string,
  pivotX: number,
  pivotY: number,
  omega: number,
  arcCx: number,
  arcCy: number,
  arcR: number,
  a0: number,
  a1: number,
  thickness: number,
  segments = 7
): void {
  const r = thickness * 0.5;
  for (let i = 0; i < segments; i++) {
    const t0 = a0 + ((a1 - a0) * i) / segments;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / segments;
    const ax = arcCx + Math.cos(t0) * arcR;
    const ay = arcCy + Math.sin(t0) * arcR;
    const bx = arcCx + Math.cos(t1) * arcR;
    const by = arcCy + Math.sin(t1) * arcR;
    colliders.push({
      kind: 'capsule',
      groupId,
      isMoving: Math.abs(omega) > 1e-4,
      ax,
      ay,
      bx,
      by,
      r,
      vax: -omega * (ay - pivotY),
      vay: omega * (ax - pivotX),
      vbx: -omega * (by - pivotY),
      vby: omega * (bx - pivotX),
      style: 'hook',
    });
  }
}

/** Helper: add rotating spur gear colliders (core disc + protruding tooth oboxes) + rich visual */
function addSpurGear(
  colliders: ColliderPart[],
  backDecor: VisualDecor[],
  frontDecor: VisualDecor[],
  groupId: string,
  cx: number,
  cy: number,
  rootR: number,
  tipR: number,
  teeth: number,
  angle: number,
  omega: number,
  hubR: number,
  accent?: string
): void {
  const pitchR = (rootR + tipR) * 0.5;
  backDecor.push({
    kind: 'gear-wheel',
    cx,
    cy,
    pitchR,
    rootR,
    tipR,
    teeth,
    angle,
    hubR,
    accent,
  });

  // Solid gear core circle
  colliders.push({
    kind: 'circle',
    groupId,
    isMoving: true,
    cx,
    cy,
    r: rootR,
    vx: 0,
    vy: 0,
    style: 'gearcore',
  });

  // Solid gear teeth (oriented boxes radiating outward)
  const toothLen = tipR - rootR + 4;
  const toothHalfW = Math.max(4.5, ((Math.PI * pitchR) / teeth) * 0.42);
  const midR = rootR + (tipR - rootR) * 0.48 - 1;
  for (let i = 0; i < teeth; i++) {
    const a = angle + (i * Math.PI * 2) / teeth;
    const tx = cx + Math.cos(a) * midR;
    const ty = cy + Math.sin(a) * midR;
    colliders.push({
      kind: 'obox',
      groupId,
      isMoving: true,
      cx: tx,
      cy: ty,
      hw: toothLen * 0.52,
      hh: toothHalfW,
      angle: a,
      vx: -omega * (ty - cy),
      vy: omega * (tx - cx),
      omega,
      style: 'anvil',
      hazardEdge: 'none',
    });
  }

  frontDecor.push({ kind: 'pivot-bolt', cx, cy, r: hubR * 0.55, brass: true, angle });
}

/** Helper: compute capsule velocities rotating around pivot */
function rotatingCapsule(
  groupId: string,
  pivotX: number,
  pivotY: number,
  omega: number,
  localAx: number,
  localAy: number,
  localBx: number,
  localBy: number,
  angle: number,
  r: number,
  style: CapsuleCollider['style'] = 'arm'
): CapsuleCollider {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const ax = pivotX + localAx * c - localAy * s;
  const ay = pivotY + localAx * s + localAy * c;
  const bx = pivotX + localBx * c - localBy * s;
  const by = pivotY + localBx * s + localBy * c;
  return {
    kind: 'capsule',
    groupId,
    isMoving: Math.abs(omega) > 1e-4,
    ax,
    ay,
    bx,
    by,
    r,
    vax: -omega * (ay - pivotY),
    vay: omega * (ax - pivotX),
    vbx: -omega * (by - pivotY),
    vby: omega * (bx - pivotX),
    style,
  };
}

/** Evaluates analytical machine state at simulation time t (seconds) */
function evalMachineRaw(
  machineId: string,
  t: number,
  speed: number,
  cx: number,
  cy: number,
  R: number
): MachineFrame {
  const colliders: ColliderPart[] = [];
  const backDecor: VisualDecor[] = [];
  const frontDecor: VisualDecor[] = [];
  let occupiedArea = 0;
  let strokeHit = false;
  const w = speed;

  switch (machineId) {
    // =========================================================================
    // NEXUSBOXLAB 01: C-PRESS (Two hydraulic rams slamming horizontally)
    // =========================================================================
    case 'nx-c-press': {
      const freq = 0.58 * w;
      const phase = t * freq;
      const s = hydraulicCycle(phase);
      const dtEps = 0.002;
      const ds = (hydraulicCycle(phase + dtEps * freq) - s) / dtEps;
      const ramHW = R * 0.18;
      const ramHH = R * 0.82;
      const offsetMax = R * 0.82;
      const offsetMin = ramHW - 3;
      const off = offsetMax - (offsetMax - offsetMin) * s;
      const vel = -(offsetMax - offsetMin) * ds;
      strokeHit = s > 0.96 && ds > 0;

      // Left hydraulic cylinder + ram
      backDecor.push({
        kind: 'piston-rod',
        ax: cx - R * 1.28,
        ay: cy,
        bx: cx - off - ramHW + 4,
        by: cy,
        rodRadius: R * 0.065,
        barrelLen: R * 0.34,
        barrelRadius: R * 0.125,
      });
      colliders.push({
        kind: 'obox',
        groupId: 'ramL',
        isMoving: true,
        cx: cx - off,
        cy,
        hw: ramHW,
        hh: ramHH,
        angle: 0,
        vx: -vel,
        vy: 0,
        omega: 0,
        style: 'ram',
        hazardEdge: 'right',
        serrated: true,
      });

      // Right hydraulic cylinder + ram
      backDecor.push({
        kind: 'piston-rod',
        ax: cx + R * 1.28,
        ay: cy,
        bx: cx + off + ramHW - 4,
        by: cy,
        rodRadius: R * 0.065,
        barrelLen: R * 0.34,
        barrelRadius: R * 0.125,
      });
      colliders.push({
        kind: 'obox',
        groupId: 'ramR',
        isMoving: true,
        cx: cx + off,
        cy,
        hw: ramHW,
        hh: ramHH,
        angle: 0,
        vx: vel,
        vy: 0,
        omega: 0,
        style: 'ram',
        hazardEdge: 'left',
        serrated: true,
      });

      // Bottom guide anvil bars so balls bounce cleanly into crush zone
      const railY = cy + R * 0.62;
      backDecor.push({ kind: 'guide-rail', ax: cx - R * 0.82, ay: railY, bx: cx + R * 0.82, by: railY, width: 6 });
      backDecor.push({ kind: 'guide-rail', ax: cx - R * 0.82, ay: cy - R * 0.62, bx: cx + R * 0.82, by: cy - R * 0.62, width: 6 });

      occupiedArea = 2 * (ramHW * 2 * ramHH * 0.85);
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 02: QUAD SMASH (4 corner diagonal hydraulic plates)
    // =========================================================================
    case 'nx-quad-smash': {
      const freq = 0.48 * w;
      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      const hw = R * 0.12;
      const hh = R * 0.31;
      for (let i = 0; i < 4; i++) {
        const pairPhase = t * freq + (i % 2 === 0 ? 0 : 0.12);
        const s = hydraulicCycle(pairPhase);
        const dtEps = 0.002;
        const ds = (hydraulicCycle(pairPhase + dtEps * freq) - s) / dtEps;
        if (i === 0 && s > 0.96 && ds > 0) strokeHit = true;

        const a = angles[i];
        const maxD = R * 0.82;
        const minD = hw + R * 0.16;
        const d = maxD - (maxD - minD) * s;
        const vd = -(maxD - minD) * ds;
        const px = cx + Math.cos(a) * d;
        const py = cy + Math.sin(a) * d;

        backDecor.push({
          kind: 'piston-rod',
          ax: cx + Math.cos(a) * R * 1.32,
          ay: cy + Math.sin(a) * R * 1.32,
          bx: px,
          by: py,
          rodRadius: R * 0.048,
          barrelLen: R * 0.30,
          barrelRadius: R * 0.095,
        });
        colliders.push({
          kind: 'obox',
          groupId: `quad${i}`,
          isMoving: true,
          cx: px,
          cy: py,
          hw,
          hh,
          angle: a,
          vx: Math.cos(a) * vd,
          vy: Math.sin(a) * vd,
          omega: 0,
          style: 'ram',
          hazardEdge: 'left',
          serrated: true,
        });
      }
      // Small fixed central diamond anvil core so corners pinch fiercely
      colliders.push({
        kind: 'circle',
        groupId: 'centerAnvil',
        isMoving: false,
        cx,
        cy,
        r: R * 0.15,
        vx: 0,
        vy: 0,
        style: 'anvil',
      });
      frontDecor.push({ kind: 'pivot-bolt', cx, cy, r: R * 0.06, brass: true });
      occupiedArea = 4 * (hw * 2 * hh * 0.7) + Math.PI * (R * 0.15) ** 2;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 03: PIPE & FORK (Sliding pipe enters heavy steel fork)
    // =========================================================================
    case 'nx-pipe-fork': {
      const freq = 0.56 * w;
      const phase = t * freq;
      const s = hydraulicCycle(phase);
      const dtEps = 0.002;
      const ds = (hydraulicCycle(phase + dtEps * freq) - s) / dtEps;
      strokeHit = s > 0.96 && ds > 0;

      // Fixed 3-prong industrial fork on right side
      const forkBaseX = cx + R * 0.62;
      const prongLen = R * 0.58;
      const prongR = R * 0.065;
      const spacing = R * 0.25;
      for (let k = -1; k <= 1; k++) {
        const py = cy + k * spacing;
        colliders.push({
          kind: 'capsule',
          groupId: 'fork',
          isMoving: false,
          ax: forkBaseX,
          ay: py,
          bx: forkBaseX - prongLen,
          by: py,
          r: prongR,
          vax: 0,
          vay: 0,
          vbx: 0,
          vby: 0,
          style: 'fork',
        });
      }
      colliders.push({
        kind: 'obox',
        groupId: 'fork',
        isMoving: false,
        cx: forkBaseX + R * 0.07,
        cy,
        hw: R * 0.09,
        hh: spacing + prongR + 8,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        style: 'anvil',
        hazardEdge: 'left',
      });

      // Moving twin heavy pipes from left sliding flush into fork base anvil!
      const travelMin = cx - R * 0.52;
      const travelMax = forkBaseX - R * 0.03;
      const headX = travelMin + (travelMax - travelMin) * s;
      const velX = (travelMax - travelMin) * ds;
      const pipeLen = R * 0.58;
      const pipeR = (spacing - prongR * 2) * 0.49; // precision shear pinch clearance!

      backDecor.push({
        kind: 'piston-rod',
        ax: cx - R * 1.28,
        ay: cy,
        bx: headX - pipeLen,
        by: cy,
        rodRadius: R * 0.065,
        barrelLen: R * 0.32,
        barrelRadius: R * 0.12,
      });

      colliders.push({
        kind: 'obox',
        groupId: 'pipes',
        isMoving: true,
        cx: headX - pipeLen - R * 0.06,
        cy,
        hw: R * 0.08,
        hh: spacing + R * 0.04,
        angle: 0,
        vx: velX,
        vy: 0,
        omega: 0,
        style: 'ram',
        hazardEdge: 'right',
      });

      for (const offset of [-spacing * 0.5, spacing * 0.5]) {
        colliders.push({
          kind: 'capsule',
          groupId: 'pipes',
          isMoving: true,
          ax: headX - pipeLen,
          ay: cy + offset,
          bx: headX,
          by: cy + offset,
          r: pipeR,
          vax: velX,
          vay: 0,
          vbx: velX,
          vby: 0,
          style: 'pipe',
        });
      }
      occupiedArea = R * R * 0.52;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 04: REVOLVER (Spinning arm pinning balls against fixed sticks)
    // =========================================================================
    case 'nx-revolver': {
      const omega = 1.25 * w;
      const angle = t * omega;
      const stickCount = 4;
      // 5 Fixed radial steel anvil sticks bolted into outer ring (exact NexusBoxLab Revolver!)
      for (let i = 0; i < stickCount; i++) {
        const a = (i * Math.PI * 2) / stickCount - Math.PI / 2;
        const ax = cx + Math.cos(a) * R * 0.94;
        const ay = cy + Math.sin(a) * R * 0.94;
        const bx = cx + Math.cos(a) * R * 0.34;
        const by = cy + Math.sin(a) * R * 0.34;
        colliders.push({
          kind: 'capsule',
          groupId: `stick${i}`,
          isMoving: false,
          ax,
          ay,
          bx,
          by,
          r: R * 0.055,
          vax: 0,
          vay: 0,
          vbx: 0,
          vby: 0,
          style: 'fork',
        });
        frontDecor.push({ kind: 'pivot-bolt', cx: ax - Math.cos(a) * 10, cy: ay - Math.sin(a) * 10, r: 5, brass: false });
      }

      // Sweeping full-diameter twin revolver cross-blades shearing across all 5 radial sticks!
      const armR = R * 0.072;
      colliders.push(rotatingCapsule('armA', cx, cy, omega, -(R - armR), 0, R - armR, 0, angle, armR, 'blade'));
      colliders.push(rotatingCapsule('armB', cx, cy, omega, 0, -(R - armR), 0, R - armR, angle, armR, 'arm'));
      colliders.push({
        kind: 'circle',
        groupId: 'hub',
        isMoving: false,
        cx,
        cy,
        r: R * 0.14,
        vx: 0,
        vy: 0,
        style: 'hub',
      });
      frontDecor.push({ kind: 'pivot-bolt', cx, cy, r: R * 0.08, brass: true, angle });
      occupiedArea = R * R * 0.42;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 05: CHEVRONS (Two V-shapes sweeping across and crossing)
    // =========================================================================
    case 'nx-chevrons': {
      const freq = 0.5 * w;
      const phase = t * freq;
      const s = hydraulicCycle(phase);
      const dtEps = 0.002;
      const ds = (hydraulicCycle(phase + dtEps * freq) - s) / dtEps;
      strokeHit = s > 0.96 && ds > 0;

      const spanY = R * 0.68;
      const depthX = R * 0.38;
      const thick = R * 0.095;
      const maxX = R * 0.64;
      const minX = -depthX * 0.42; // crosses deeply into opposite V pocket!
      const off = maxX - (maxX - minX) * s;
      const vel = -(maxX - minX) * ds;

      // Left V pointing right ( > )
      const lx = cx - off;
      backDecor.push({
        kind: 'piston-rod',
        ax: cx - R * 1.28,
        ay: cy,
        bx: lx - depthX,
        by: cy,
        rodRadius: R * 0.055,
        barrelLen: R * 0.32,
        barrelRadius: R * 0.11,
      });
      colliders.push({
        kind: 'capsule',
        groupId: 'chevL',
        isMoving: true,
        ax: lx - depthX,
        ay: cy - spanY,
        bx: lx,
        by: cy,
        r: thick,
        vax: -vel,
        vay: 0,
        vbx: -vel,
        vby: 0,
        style: 'blade',
      });
      colliders.push({
        kind: 'capsule',
        groupId: 'chevL',
        isMoving: true,
        ax: lx - depthX,
        ay: cy + spanY,
        bx: lx,
        by: cy,
        r: thick,
        vax: -vel,
        vay: 0,
        vbx: -vel,
        vby: 0,
        style: 'blade',
      });

      // Right V pointing left ( < ) — inverted pocket catching the left tip!
      const rx = cx + off;
      backDecor.push({
        kind: 'piston-rod',
        ax: cx + R * 1.28,
        ay: cy,
        bx: rx + depthX,
        by: cy,
        rodRadius: R * 0.055,
        barrelLen: R * 0.32,
        barrelRadius: R * 0.11,
      });
      colliders.push({
        kind: 'capsule',
        groupId: 'chevR',
        isMoving: true,
        ax: rx,
        ay: cy - spanY,
        bx: rx + depthX,
        by: cy,
        r: thick,
        vax: vel,
        vay: 0,
        vbx: vel,
        vby: 0,
        style: 'blade',
      });
      colliders.push({
        kind: 'capsule',
        groupId: 'chevR',
        isMoving: true,
        ax: rx,
        ay: cy + spanY,
        bx: rx + depthX,
        by: cy,
        r: thick,
        vax: vel,
        vay: 0,
        vbx: vel,
        vby: 0,
        style: 'blade',
      });
      frontDecor.push({ kind: 'pivot-bolt', cx: lx, cy, r: 7, brass: true });
      frontDecor.push({ kind: 'pivot-bolt', cx: rx + depthX, cy, r: 7, brass: true });
      occupiedArea = R * R * 0.42;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 06: THE HAWK (Two hinged curved scooping jaws that smash)
    // =========================================================================
    case 'nx-the-hawk': {
      const freq = 0.54 * w;
      const phase = t * freq;
      const s = hydraulicCycle(phase);
      const dtEps = 0.002;
      const ds = (hydraulicCycle(phase + dtEps * freq) - s) / dtEps;
      strokeHit = s > 0.96 && ds > 0;

      const pivY = cy - R * 0.60;
      const pivOffX = R * 0.15;
      const maxOpen = 0.88;
      const minOpen = -0.06;
      const ang = maxOpen - (maxOpen - minOpen) * s;
      const dAng = -(maxOpen - minOpen) * ds;

      // Left hinged scoop jaw — sweeps tight across lower floor and smashes into right jaw!
      const lpx = cx - pivOffX;
      colliders.push(rotatingCapsule('hawkL', lpx, pivY, -dAng, 0, 0, -R * 0.24, R * 0.62, ang, R * 0.085, 'arm'));
      colliders.push(rotatingCapsule('hawkL', lpx, pivY, -dAng, -R * 0.24, R * 0.62, R * 0.15, R * 1.24, ang, R * 0.095, 'blade'));

      // Right mirrored scoop jaw
      const rpx = cx + pivOffX;
      colliders.push(rotatingCapsule('hawkR', rpx, pivY, dAng, 0, 0, R * 0.24, R * 0.62, -ang, R * 0.085, 'arm'));
      colliders.push(rotatingCapsule('hawkR', rpx, pivY, dAng, R * 0.24, R * 0.62, -R * 0.15, R * 1.24, -ang, R * 0.095, 'blade'));

      // Actuator tie-rods at top
      backDecor.push({ kind: 'piston-rod', ax: cx - R * 1.1, ay: pivY - R * 0.15, bx: lpx - Math.cos(ang) * R * 0.2, by: pivY + R * 0.15, rodRadius: 7, barrelLen: 45, barrelRadius: 14 });
      backDecor.push({ kind: 'piston-rod', ax: cx + R * 1.1, ay: pivY - R * 0.15, bx: rpx + Math.cos(ang) * R * 0.2, by: pivY + R * 0.15, rodRadius: 7, barrelLen: 45, barrelRadius: 14 });

      frontDecor.push({ kind: 'pivot-bolt', cx: lpx, cy: pivY, r: R * 0.08, brass: true });
      frontDecor.push({ kind: 'pivot-bolt', cx: rpx, cy: pivY, r: R * 0.08, brass: true });
      occupiedArea = R * R * 0.42;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 07: HOOK CRUSH (Two S-shaped hooks spinning through each other)
    // =========================================================================
    case 'nx-hook-crush': {
      const omega = 2.0 * w;
      const offX = R * 0.26;
      const a1 = t * omega;
      const a2 = -t * omega + Math.PI * 0.35;
      const segR = R * 0.082;

      for (const [idx, px, ang, om] of [
        [0, cx - offX, a1, omega],
        [1, cx + offX, a2, -omega],
      ] as const) {
        const gid = `shook${idx}`;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const rArc = R * 0.34;
        // Spine beam bridging S-hook cleanly through center crossing zone
        colliders.push(rotatingCapsule(gid, px, cy, om, -R * 0.62, 0, R * 0.62, 0, ang, segR * 0.85, 'arm'));
        addCurvedHook(colliders, gid, px, cy, om, px + c * rArc, cy + s * rArc, rArc, ang - Math.PI * 0.85, ang + Math.PI * 0.25, segR * 1.9, 6);
        addCurvedHook(colliders, gid, px, cy, om, px - c * rArc, cy - s * rArc, rArc, ang + Math.PI * 0.15, ang + Math.PI * 1.25, segR * 1.9, 6);
        colliders.push({ kind: 'circle', groupId: gid, isMoving: false, cx: px, cy, r: R * 0.09, vx: 0, vy: 0, style: 'hub' });
        frontDecor.push({ kind: 'pivot-bolt', cx: px, cy, r: R * 0.055, brass: true, angle: ang });
      }
      occupiedArea = R * R * 0.46;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 08: CORNER HOOKS (4 hooks spinning from the corners)
    // =========================================================================
    case 'nx-corner-hooks': {
      const omega = 1.85 * w;
      const d = R * 0.50;
      const corners = [
        [cx - d, cy - d, 1, 0],
        [cx + d, cy - d, -1, Math.PI * 0.5],
        [cx + d, cy + d, 1, Math.PI],
        [cx - d, cy + d, -1, Math.PI * 1.5],
      ];
      // Add fixed central cross-anvil core so all 4 corner hooks shear crisply across the center!
      colliders.push({ kind: 'obox', groupId: 'cCross', isMoving: false, cx, cy, hw: R * 0.26, hh: R * 0.06, angle: 0, vx: 0, vy: 0, omega: 0, style: 'anvil' });
      colliders.push({ kind: 'obox', groupId: 'cCross', isMoving: false, cx, cy, hw: R * 0.06, hh: R * 0.26, angle: 0, vx: 0, vy: 0, omega: 0, style: 'anvil' });
      corners.forEach(([px, py, dir, phaseOff], i) => {
        const om = omega * dir;
        const ang = t * om + phaseOff;
        const gid = `chook${i}`;
        const armLen = R * 0.72;
        for (const sgn of [-1, 1]) {
          colliders.push(rotatingCapsule(gid, px, py, om, 0, 0, sgn * armLen, 0, ang, R * 0.07, 'arm'));
          colliders.push(rotatingCapsule(gid, px, py, om, sgn * armLen, 0, sgn * armLen * 0.68, sgn * dir * R * 0.28, ang, R * 0.074, 'hook'));
        }
        colliders.push({ kind: 'circle', groupId: gid, isMoving: false, cx: px, cy: py, r: R * 0.08, vx: 0, vy: 0, style: 'hub' });
        frontDecor.push({ kind: 'pivot-bolt', cx: px, cy: py, r: R * 0.045, brass: true, angle: ang });
      });
      occupiedArea = R * R * 0.46;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 09: BIG PRESS (One giant hydraulic press head slamming down)
    // =========================================================================
    case 'nx-big-press':
    case 'sw-hydraulic-press': {
      const isSW = machineId === 'sw-hydraulic-press';
      const freq = (isSW ? 0.58 : 0.50) * w;
      const phase = t * freq;
      const s = hydraulicCycle(phase);
      const dtEps = 0.002;
      const ds = (hydraulicCycle(phase + dtEps * freq) - s) / dtEps;
      strokeHit = s > 0.96 && ds > 0;

      const anvilHH = R * 0.11;
      const anvilY = cy + R * 0.68;
      const anvilHW = R * 0.68;

      // Fixed hardened bottom steel anvil deck
      colliders.push({
        kind: 'obox',
        groupId: 'anvil',
        isMoving: false,
        cx,
        cy: anvilY,
        hw: anvilHW,
        hh: anvilHH,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        style: 'anvil',
        hazardEdge: 'top',
        serrated: true,
      });

      const ramHH = isSW ? R * 0.18 : R * 0.24;
      const ramHW = isSW ? R * 0.58 : R * 0.64;
      const topY = cy - R * 0.58;
      const bottomY = anvilY - anvilHH - ramHH - 1;
      const ramY = topY + (bottomY - topY) * s;
      const ramVy = (bottomY - topY) * ds;

      // Twin side guide rails
      backDecor.push({ kind: 'guide-rail', ax: cx - ramHW + 10, ay: cy - R * 0.98, bx: cx - ramHW + 10, by: anvilY, width: 7 });
      backDecor.push({ kind: 'guide-rail', ax: cx + ramHW - 10, ay: cy - R * 0.98, bx: cx + ramHW - 10, by: anvilY, width: 7 });

      // Huge center chrome hydraulic cylinder + dual side stabilizer rods
      backDecor.push({
        kind: 'piston-rod',
        ax: cx,
        ay: cy - R * 1.42,
        bx: cx,
        by: ramY - ramHH + 4,
        rodRadius: R * 0.11,
        barrelLen: R * 0.44,
        barrelRadius: R * 0.20,
      });
      if (!isSW) {
        backDecor.push({
          kind: 'piston-rod',
          ax: cx - ramHW * 0.55,
          ay: cy - R * 1.25,
          bx: cx - ramHW * 0.55,
          by: ramY - ramHH + 4,
          rodRadius: R * 0.045,
          barrelLen: R * 0.28,
          barrelRadius: R * 0.085,
        });
        backDecor.push({
          kind: 'piston-rod',
          ax: cx + ramHW * 0.55,
          ay: cy - R * 1.25,
          bx: cx + ramHW * 0.55,
          by: ramY - ramHH + 4,
          rodRadius: R * 0.045,
          barrelLen: R * 0.28,
          barrelRadius: R * 0.085,
        });
      }

      colliders.push({
        kind: 'obox',
        groupId: 'bigRam',
        isMoving: true,
        cx,
        cy: ramY,
        hw: ramHW,
        hh: ramHH,
        angle: 0,
        vx: 0,
        vy: ramVy,
        omega: 0,
        style: 'ram',
        hazardEdge: 'bottom',
        serrated: true,
      });

      frontDecor.push({ kind: 'pivot-bolt', cx: cx - anvilHW + 16, cy: anvilY, r: 6 });
      frontDecor.push({ kind: 'pivot-bolt', cx: cx + anvilHW - 16, cy: anvilY, r: 6 });
      occupiedArea = ramHW * 2 * ramHH + anvilHW * 2 * anvilHH;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 10: TWIN STICKS (Two spinning scoops catching balls between)
    // =========================================================================
    case 'nx-twin-sticks': {
      const omA = 1.45 * w;
      const omB = -2.15 * w;
      const aA = t * omA;
      const aB = t * omB + 0.6;
      const len = R * 0.86;
      const r = R * 0.068;

      colliders.push(rotatingCapsule('stickA', cx, cy, omA, -len, 0, len, 0, aA, r, 'arm'));
      // End scoop tips
      colliders.push(rotatingCapsule('stickA', cx, cy, omA, len, 0, len - R * 0.14, R * 0.16, aA, r * 0.9, 'hook'));
      colliders.push(rotatingCapsule('stickA', cx, cy, omA, -len, 0, -len + R * 0.14, -R * 0.16, aA, r * 0.9, 'hook'));

      colliders.push(rotatingCapsule('stickB', cx, cy, omB, -len * 0.78, 0, len * 0.78, 0, aB, r, 'blade'));
      colliders.push({ kind: 'circle', groupId: 'hub', isMoving: false, cx, cy, r: R * 0.12, vx: 0, vy: 0, style: 'hub' });
      frontDecor.push({ kind: 'pivot-bolt', cx, cy, r: R * 0.07, brass: true, angle: aA });
      occupiedArea = R * R * 0.34;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 11: SPINNING HOOKS (Counter-rotating center hooks)
    // =========================================================================
    case 'nx-spinning-hooks': {
      const om = 1.95 * w;
      const a1 = t * om;
      const a2 = -t * om + Math.PI * 0.6;
      const thick = R * 0.14;

      // Full dual-ended counter-rotating steel hooks sweeping right out to outer ring!
      colliders.push(rotatingCapsule('spinH1', cx, cy, om, -R * 0.86, 0, R * 0.86, 0, a1, thick * 0.48, 'arm'));
      addCurvedHook(colliders, 'spinH1', cx, cy, om, cx + Math.cos(a1) * R * 0.36, cy + Math.sin(a1) * R * 0.36, R * 0.48, a1 - 0.9, a1 + 1.3, thick, 6);
      addCurvedHook(colliders, 'spinH1', cx, cy, om, cx - Math.cos(a1) * R * 0.36, cy - Math.sin(a1) * R * 0.36, R * 0.48, a1 + Math.PI - 0.9, a1 + Math.PI + 1.3, thick, 6);

      colliders.push(rotatingCapsule('spinH2', cx, cy, -om, -R * 0.82, 0, R * 0.82, 0, a2, thick * 0.48, 'blade'));
      addCurvedHook(colliders, 'spinH2', cx, cy, -om, cx + Math.cos(a2) * R * 0.34, cy + Math.sin(a2) * R * 0.34, R * 0.45, a2 - 1.3, a2 + 0.9, thick, 6);

      colliders.push({ kind: 'circle', groupId: 'hub', isMoving: false, cx, cy, r: R * 0.13, vx: 0, vy: 0, style: 'hub' });
      frontDecor.push({ kind: 'pivot-bolt', cx, cy, r: R * 0.075, brass: true, angle: a1 });
      occupiedArea = R * R * 0.44;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 12: BEAT HOOKS (Two hooks on their own gears meeting middle)
    // =========================================================================
    case 'nx-beat-hooks': {
      const om = 2.1 * w;
      const gx = R * 0.36;
      const aL = t * om;
      const aR = -t * om + Math.PI;

      // Visual drive gears behind each hook pivot
      backDecor.push({ kind: 'gear-wheel', cx: cx - gx, cy, pitchR: R * 0.24, rootR: R * 0.19, tipR: R * 0.28, teeth: 10, angle: aL, hubR: R * 0.08 });
      backDecor.push({ kind: 'gear-wheel', cx: cx + gx, cy, pitchR: R * 0.24, rootR: R * 0.19, tipR: R * 0.28, teeth: 10, angle: aR, hubR: R * 0.08 });

      // Central vertical shear bar so rhythmic gear hooks crush every half-turn!
      colliders.push({ kind: 'capsule', groupId: 'beatAnvil', isMoving: false, ax: cx, ay: cy - R * 0.56, bx: cx, by: cy + R * 0.56, r: R * 0.05, vax: 0, vay: 0, vbx: 0, vby: 0, style: 'fork' });
      for (const sgn of [-1, 1]) {
        colliders.push(rotatingCapsule('beatL', cx - gx, cy, om, 0, 0, sgn * R * 0.62, 0, aL, R * 0.08, 'arm'));
        colliders.push(rotatingCapsule('beatL', cx - gx, cy, om, sgn * R * 0.62, 0, sgn * R * 0.42, sgn * R * 0.34, aL, R * 0.084, 'hook'));
        colliders.push(rotatingCapsule('beatR', cx + gx, cy, -om, 0, 0, sgn * R * 0.62, 0, aR, R * 0.08, 'arm'));
        colliders.push(rotatingCapsule('beatR', cx + gx, cy, -om, sgn * R * 0.62, 0, sgn * R * 0.42, -sgn * R * 0.34, aR, R * 0.084, 'hook'));
      }

      colliders.push({ kind: 'circle', groupId: 'gearHubL', isMoving: false, cx: cx - gx, cy, r: R * 0.14, vx: 0, vy: 0, style: 'hub' });
      colliders.push({ kind: 'circle', groupId: 'gearHubR', isMoving: false, cx: cx + gx, cy, r: R * 0.14, vx: 0, vy: 0, style: 'hub' });
      frontDecor.push({ kind: 'pivot-bolt', cx: cx - gx, cy, r: R * 0.06, brass: true, angle: aL });
      frontDecor.push({ kind: 'pivot-bolt', cx: cx + gx, cy, r: R * 0.06, brass: true, angle: aR });
      occupiedArea = R * R * 0.42;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 13: BEAT ARMS (Two L-shaped arms meeting twice every turn)
    // =========================================================================
    case 'nx-beat-arms': {
      const om = 2.1 * w;
      const offX = R * 0.30;
      const aL = t * om;
      const aR = -t * om + Math.PI;
      const len = R * 0.62;
      const r = R * 0.082;

      // Fixed central anvil bar met twice every turn by both L-arms!
      colliders.push({ kind: 'capsule', groupId: 'lAnvil', isMoving: false, ax: cx, ay: cy - R * 0.62, bx: cx, by: cy + R * 0.62, r: R * 0.052, vax: 0, vay: 0, vbx: 0, vby: 0, style: 'fork' });
      for (const side of [-1, 1]) {
        colliders.push(rotatingCapsule('lArmL', cx - offX, cy, om, 0, 0, side * len, 0, aL, r, 'arm'));
        colliders.push(rotatingCapsule('lArmL', cx - offX, cy, om, side * len, 0, side * len, side * R * 0.34, aL, r, 'blade'));

        colliders.push(rotatingCapsule('lArmR', cx + offX, cy, -om, 0, 0, side * len, 0, aR, r, 'arm'));
        colliders.push(rotatingCapsule('lArmR', cx + offX, cy, -om, side * len, 0, side * len, -side * R * 0.34, aR, r, 'blade'));
      }
      frontDecor.push({ kind: 'pivot-bolt', cx: cx - offX, cy, r: R * 0.065, brass: true, angle: aL });
      frontDecor.push({ kind: 'pivot-bolt', cx: cx + offX, cy, r: R * 0.065, brass: true, angle: aR });
      occupiedArea = R * R * 0.42;
      break;
    }

    // =========================================================================
    // NEXUSBOXLAB 14: WALL ARMS (Two crushers built into walls taking turns)
    // =========================================================================
    case 'nx-wall-arms': {
      const freq = 0.56 * w;
      const sL = hydraulicCycle(t * freq);
      const sR = hydraulicCycle(t * freq + 0.5);
      const dtEps = 0.002;
      const dsL = (hydraulicCycle((t + dtEps) * freq) - sL) / dtEps;
      const dsR = (hydraulicCycle((t + dtEps) * freq + 0.5) - sR) / dtEps;
      strokeHit = (sL > 0.96 && dsL > 0) || (sR > 0.96 && dsR > 0);

      const hw = R * 0.14;
      const hh = R * 0.34;
      const startX = R * 0.76;
      const endX = -R * 0.74;

      // Upper arm sweeps Left -> Right all the way to right wall!
      const ux = cx - startX + (startX - endX) * sL;
      const uvx = (startX - endX) * dsL;
      const uy = cy - R * 0.36;
      backDecor.push({ kind: 'piston-rod', ax: cx - R * 1.32, ay: uy, bx: ux - hw + 4, by: uy, rodRadius: R * 0.055, barrelLen: R * 0.32, barrelRadius: R * 0.105 });
      colliders.push({ kind: 'obox', groupId: 'wallU', isMoving: true, cx: ux, cy: uy, hw, hh, angle: 0, vx: uvx, vy: 0, omega: 0, style: 'ram', hazardEdge: 'right', serrated: true });

      // Lower arm sweeps Right -> Left all the way to left wall!
      const lx = cx + startX - (startX - endX) * sR;
      const lvx = -(startX - endX) * dsR;
      const ly = cy + R * 0.36;
      backDecor.push({ kind: 'piston-rod', ax: cx + R * 1.32, ay: ly, bx: lx + hw - 4, by: ly, rodRadius: R * 0.055, barrelLen: R * 0.32, barrelRadius: R * 0.105 });
      colliders.push({ kind: 'obox', groupId: 'wallL', isMoving: true, cx: lx, cy: ly, hw, hh, angle: 0, vx: lvx, vy: 0, omega: 0, style: 'ram', hazardEdge: 'left', serrated: true });

      occupiedArea = 2 * (hw * 2 * hh);
      break;
    }

    // =========================================================================
    // SPLITWORKS 02: GEAR CRUSHER (Twin interlocking heavy involute steel gears)
    // =========================================================================
    case 'sw-gear-crusher': {
      const om = 1.85 * w;
      const teeth = 10;
      const rootR = R * 0.36;
      const tipR = R * 0.53;
      const centerOff = (rootR + tipR) * 0.49; // tight heavy crusher meshing + tight side wall clearance!
      const aL = t * om;
      const aR = -t * om + Math.PI / teeth;

      addSpurGear(colliders, backDecor, frontDecor, 'gearL', cx - centerOff, cy + R * 0.08, rootR, tipR, teeth, aL, om, R * 0.15, '#f59e0b');
      addSpurGear(colliders, backDecor, frontDecor, 'gearR', cx + centerOff, cy + R * 0.08, rootR, tipR, teeth, aR, -om, R * 0.15, '#38bdf8');

      // Funnel guide wedges pushing balls toward gear mesh
      colliders.push({ kind: 'capsule', groupId: 'chuteL', isMoving: false, ax: cx - R * 0.85, ay: cy - R * 0.38, bx: cx - R * 0.42, by: cy - R * 0.25, r: R * 0.05, vax: 0, vay: 0, vbx: 0, vby: 0, style: 'fork' });
      colliders.push({ kind: 'capsule', groupId: 'chuteR', isMoving: false, ax: cx + R * 0.85, ay: cy - R * 0.38, bx: cx + R * 0.42, by: cy - R * 0.25, r: R * 0.05, vax: 0, vay: 0, vbx: 0, vby: 0, style: 'fork' });

      occupiedArea = 2 * Math.PI * ((rootR + tipR) * 0.48) ** 2;
      break;
    }

    // =========================================================================
    // SPLITWORKS 03: V-TWIN ENGINE (True crank-slider 90-deg V-twin pistons!)
    // =========================================================================
    case 'sw-v-twin': {
      const om = 2.6 * w;
      const crankAngle = t * om;
      const crankX = cx;
      const crankY = cy + R * 0.42;
      const crankR = R * 0.20;
      const rodL = R * 0.54;
      const pinX = crankX + Math.cos(crankAngle) * crankR;
      const pinY = crankY + Math.sin(crankAngle) * crankR;

      // Rotating flywheel visual + crank case hub
      backDecor.push({ kind: 'cam-wheel', cx: crankX, cy: crankY, r: crankR * 1.45, angle: crankAngle, lobes: 2 });

      const bankAngles = [-Math.PI * 0.72, -Math.PI * 0.28]; // 80-deg V-twin pointing upward
      const dtEps = 0.002;
      const pinX2 = crankX + Math.cos(crankAngle + om * dtEps) * crankR;
      const pinY2 = crankY + Math.sin(crankAngle + om * dtEps) * crankR;

      bankAngles.forEach((bAng, idx) => {
        const ux = Math.cos(bAng);
        const uy = Math.sin(bAng);
        // Exact slider distance along bank axis from crank center
        const calcS = (px: number, py: number) => {
          const rx = px - crankX;
          const ry = py - crankY;
          const proj = rx * ux + ry * uy;
          const perpSq = rx * rx + ry * ry - proj * proj;
          return proj + Math.sqrt(Math.max(1, rodL * rodL - perpSq));
        };
        const s = calcS(pinX, pinY);
        const s2 = calcS(pinX2, pinY2);
        const vs = (s2 - s) / dtEps;

        const pHeadX = crankX + ux * s;
        const pHeadY = crankY + uy * s;
        const pHW = R * 0.11;
        const pHH = R * 0.21;

        // Finned cylinder sleeve behind piston
        backDecor.push({
          kind: 'cylinder-sleeve',
          cx: crankX + ux * (rodL + crankR * 0.45),
          cy: crankY + uy * (rodL + crankR * 0.45),
          angle: bAng,
          length: R * 0.62,
          width: pHH * 2.18,
          fins: 6,
        });

        // Articulated connecting rod
        backDecor.push({ kind: 'conrod', ax: pinX, ay: pinY, bx: pHeadX, by: pHeadY, width: R * 0.075 });

        // Moving piston crown
        colliders.push({
          kind: 'obox',
          groupId: `piston${idx}`,
          isMoving: true,
          cx: pHeadX,
          cy: pHeadY,
          hw: pHW,
          hh: pHH,
          angle: bAng,
          vx: ux * vs,
          vy: uy * vs,
          omega: 0,
          style: 'ram',
          hazardEdge: 'right',
          serrated: true,
        });

        // Fixed cylinder head block flush at TDC (0.5px gap) so pistons genuinely crush against head!
        const headHW = R * 0.07;
        const headDist = rodL + crankR + pHW + headHW - 1;
        colliders.push({
          kind: 'obox',
          groupId: `cylHead${idx}`,
          isMoving: false,
          cx: crankX + ux * headDist,
          cy: crankY + uy * headDist,
          hw: headHW,
          hh: pHH * 1.15,
          angle: bAng,
          vx: 0,
          vy: 0,
          omega: 0,
          style: 'anvil',
          hazardEdge: 'left',
        });

        if (s > rodL + crankR - 3 && vs > 0) strokeHit = true;
        frontDecor.push({ kind: 'pivot-bolt', cx: pHeadX, cy: pHeadY, r: 5.5, brass: false });
      });

      // Rotating twin-blade heavy crankshaft counterweight sweeping flush against lower ring crankcase!
      colliders.push(
        rotatingCapsule('crankWeight', crankX, crankY, om, -R * 0.54, 0, R * 0.54, 0, crankAngle, R * 0.09, 'arm')
      );
      // Fixed central crankcase divider anvil below V-bank
      colliders.push({
        kind: 'obox',
        groupId: 'crankAnvil',
        isMoving: false,
        cx: crankX,
        cy: cy + R * 0.88,
        hw: R * 0.32,
        hh: R * 0.08,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        style: 'anvil',
        hazardEdge: 'top',
      });
      colliders.push({ kind: 'circle', groupId: 'crankHub', isMoving: false, cx: crankX, cy: crankY, r: R * 0.16, vx: 0, vy: 0, style: 'hub' });
      frontDecor.push({ kind: 'pivot-bolt', cx: crankX, cy: crankY, r: R * 0.07, brass: true, angle: crankAngle });
      frontDecor.push({ kind: 'pivot-bolt', cx: pinX, cy: pinY, r: 6.5, brass: true });
      occupiedArea = R * R * 0.56;
      break;
    }

    // =========================================================================
    // SPLITWORKS 04: STAMP MILL (3 cam-driven vertical ore-crushing stamps)
    // =========================================================================
    case 'sw-stamp-mill': {
      const freq = 0.65 * w;
      const anvilY = cy + R * 0.72;
      const anvilHH = R * 0.11;
      const anvilHW = R * 0.80;

      // Shared bottom mortar anvil bed
      colliders.push({
        kind: 'obox',
        groupId: 'mortar',
        isMoving: false,
        cx,
        cy: anvilY,
        hw: anvilHW,
        hh: anvilHH,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        style: 'anvil',
        hazardEdge: 'top',
        serrated: true,
      });

      // Overhead rotating camshaft bar
      const camY = cy - R * 0.68;
      backDecor.push({ kind: 'guide-rail', ax: cx - R * 0.88, ay: camY, bx: cx + R * 0.88, by: camY, width: 14 });

      const stampHW = R * 0.21;
      const stampHH = R * 0.18;
      const xs = [cx - R * 0.50, cx, cx + R * 0.50];
      const phaseOffs = [0, 0.33, 0.66];
      const dtEps = 0.002;

      xs.forEach((sx, i) => {
        const ph = t * freq + phaseOffs[i];
        const s = hammerDropCycle(ph);
        const ds = (hammerDropCycle(ph + dtEps * freq) - s) / dtEps;
        if (s > 0.96 && ds > 0) strokeHit = true;

        const topY = cy - R * 0.22;
        const botY = anvilY - anvilHH - stampHH - 1;
        const sy = topY + (botY - topY) * s;
        const vy = (botY - topY) * ds;

        backDecor.push({ kind: 'cam-wheel', cx: sx, cy: camY, r: R * 0.13, angle: ph * Math.PI * 2, lobes: 2 });
        backDecor.push({
          kind: 'piston-rod',
          ax: sx,
          ay: cy - R * 1.12,
          bx: sx,
          by: sy - stampHH + 4,
          rodRadius: R * 0.045,
          barrelLen: R * 0.26,
          barrelRadius: R * 0.085,
        });
        colliders.push({
          kind: 'obox',
          groupId: `stamp${i}`,
          isMoving: true,
          cx: sx,
          cy: sy,
          hw: stampHW,
          hh: stampHH,
          angle: 0,
          vx: 0,
          vy,
          omega: 0,
          style: 'ram',
          hazardEdge: 'bottom',
          serrated: true,
        });
        frontDecor.push({ kind: 'pivot-bolt', cx: sx, cy: camY, r: 5.5, brass: true });
      });

      occupiedArea = 3 * (stampHW * 2 * stampHH) + anvilHW * 2 * anvilHH;
      break;
    }

    // =========================================================================
    // SPLITWORKS 05: GIANT PAIR OF SCISSORS (198K hit machine!)
    // =========================================================================
    case 'sw-scissors': {
      const freq = 0.72 * w;
      const phase = t * freq;
      const s = hydraulicCycle(phase);
      const dtEps = 0.002;
      const ds = (hydraulicCycle(phase + dtEps * freq) - s) / dtEps;
      strokeHit = s > 0.96 && ds > 0;

      const pivX = cx - R * 0.44;
      const pivY = cy + R * 0.14;
      const maxAng = 0.88;
      const minAng = -0.05; // heavy overlapping forged shear close!
      const a = maxAng - (maxAng - minAng) * s;
      const da = -(maxAng - minAng) * ds;

      const bladeLen = R * 1.42;
      const bladeHH = R * 0.125;
      const backLen = R * 0.42;

      // Upper blade (closes downward)
      colliders.push({
        kind: 'obox',
        groupId: 'bladeTop',
        isMoving: true,
        cx: pivX + Math.cos(-a) * (bladeLen * 0.42),
        cy: pivY + Math.sin(-a) * (bladeLen * 0.42),
        hw: (bladeLen + backLen) * 0.46,
        hh: bladeHH,
        angle: -a,
        vx: da * Math.sin(-a) * (bladeLen * 0.42),
        vy: -da * Math.cos(-a) * (bladeLen * 0.42),
        omega: -da,
        style: 'blade',
        hazardEdge: 'bottom',
      });

      // Lower blade (closes upward)
      colliders.push({
        kind: 'obox',
        groupId: 'bladeBot',
        isMoving: true,
        cx: pivX + Math.cos(a) * (bladeLen * 0.42),
        cy: pivY + Math.sin(a) * (bladeLen * 0.42),
        hw: (bladeLen + backLen) * 0.46,
        hh: bladeHH,
        angle: a,
        vx: -da * Math.sin(a) * (bladeLen * 0.42),
        vy: da * Math.cos(a) * (bladeLen * 0.42),
        omega: da,
        style: 'blade',
        hazardEdge: 'top',
      });

      // Hydraulic handle actuator on the left exterior
      backDecor.push({
        kind: 'piston-rod',
        ax: pivX - Math.cos(-a) * backLen,
        ay: pivY - Math.sin(-a) * backLen,
        bx: pivX - Math.cos(a) * backLen,
        by: pivY - Math.sin(a) * backLen,
        rodRadius: 6,
        barrelLen: 30,
        barrelRadius: 12,
      });

      // Lower feed ramp directing bouncing balls cleanly back into the scissor jaws!
      colliders.push({
        kind: 'capsule',
        groupId: 'scissorStop',
        isMoving: false,
        ax: cx - R * 0.65,
        ay: cy + R * 0.64,
        bx: cx + R * 0.72,
        by: cy + R * 0.54,
        r: R * 0.045,
        vax: 0,
        vay: 0,
        vbx: 0,
        vby: 0,
        style: 'fork',
      });
      // Heavy brass scissor pivot screw
      frontDecor.push({ kind: 'pivot-bolt', cx: pivX, cy: pivY, r: R * 0.11, brass: true, angle: a });
      occupiedArea = 2 * ((bladeLen * 0.9) * bladeHH * 1.7);
      break;
    }

    // =========================================================================
    // SPLITWORKS 06: GIANT TRIP HAMMER (Cam-lifted forge hammer + anvil)
    // =========================================================================
    case 'sw-trip-hammer': {
      const freq = 0.62 * w;
      const phase = t * freq;
      const s = hammerDropCycle(phase);
      const dtEps = 0.002;
      const ds = (hammerDropCycle(phase + dtEps * freq) - s) / dtEps;
      strokeHit = s > 0.95 && ds > 0;

      // Massive wide forge anvil bed on right bottom + sloped feeder chute on left
      const anvilX = cx + R * 0.32;
      const anvilY = cy + R * 0.54;
      const anvilHW = R * 0.42;
      const anvilHH = R * 0.15;
      colliders.push({
        kind: 'capsule',
        groupId: 'forgeChute',
        isMoving: false,
        ax: cx - R * 0.88,
        ay: cy + R * 0.25,
        bx: cx - R * 0.12,
        by: cy + R * 0.46,
        r: R * 0.045,
        vax: 0,
        vay: 0,
        vbx: 0,
        vby: 0,
        style: 'fork',
      });
      colliders.push({
        kind: 'obox',
        groupId: 'forgeAnvil',
        isMoving: false,
        cx: anvilX,
        cy: anvilY,
        hw: anvilHW,
        hh: anvilHH,
        angle: 0,
        vx: 0,
        vy: 0,
        omega: 0,
        style: 'anvil',
        hazardEdge: 'top',
      });

      // Pivot stanchion left-center — calibrated exact flush BDC impact on forge anvil!
      const pivX = cx - R * 0.28;
      const pivY = cy + R * 0.08;
      const maxLift = -0.78;
      const strikeAng = 0.025;
      const ang = maxLift + (strikeAng - maxLift) * s;
      const om = (strikeAng - maxLift) * ds;

      // Spoked cam wheel lifting the tail on the far left
      const camX = cx - R * 0.72;
      const camY = cy + R * 0.28;
      backDecor.push({ kind: 'cam-wheel', cx: camX, cy: camY, r: R * 0.21, angle: phase * Math.PI * 2, lobes: 4 });
      frontDecor.push({ kind: 'pivot-bolt', cx: camX, cy: camY, r: 8, brass: true });

      // Reinforced wooden/iron beam
      const beamLen = R * 0.62;
      const beamBack = R * 0.40;
      const midOff = (beamLen - beamBack) * 0.5;
      colliders.push({
        kind: 'obox',
        groupId: 'hammer',
        isMoving: true,
        cx: pivX + Math.cos(ang) * midOff,
        cy: pivY + Math.sin(ang) * midOff,
        hw: (beamLen + beamBack) * 0.5,
        hh: R * 0.068,
        angle: ang,
        vx: -om * Math.sin(ang) * midOff,
        vy: om * Math.cos(ang) * midOff,
        omega: om,
        style: 'woodbeam',
        hazardEdge: 'none',
      });

      // Massive forged iron hammer head at tip
      const headOff = beamLen;
      const hx = pivX + Math.cos(ang) * headOff - Math.sin(ang) * R * 0.14;
      const hy = pivY + Math.sin(ang) * headOff + Math.cos(ang) * R * 0.14;
      colliders.push({
        kind: 'obox',
        groupId: 'hammer',
        isMoving: true,
        cx: hx,
        cy: hy,
        hw: R * 0.28,
        hh: R * 0.20,
        angle: ang,
        vx: -om * (hy - pivY),
        vy: om * (hx - pivX),
        omega: om,
        style: 'ram',
        hazardEdge: 'bottom',
        serrated: true,
      });

      frontDecor.push({ kind: 'pivot-bolt', cx: pivX, cy: pivY, r: R * 0.085, brass: true, angle: ang });
      occupiedArea = R * R * 0.48;
      break;
    }

    // =========================================================================
    // SPLITWORKS 07: GIANT METRONOME (Inverted heavy pendulum crushing side anvils)
    // =========================================================================
    case 'sw-metronome': {
      const freq = 0.68 * w;
      const omegaPhase = Math.PI * 2 * freq;
      const maxSwing = 1.12;
      // Snappier wave using sin + subtle 3rd harmonic so it presses firmly at extremes
      const raw = Math.sin(t * omegaPhase);
      const dRaw = Math.cos(t * omegaPhase) * omegaPhase;
      const shaped = raw * (1.16 - 0.16 * raw * raw);
      const dShaped = dRaw * (1.16 - 0.48 * raw * raw);
      const ang = shaped * maxSwing;
      const om = dShaped * maxSwing;
      strokeHit = Math.abs(raw) > 0.985;

      const pivX = cx;
      const pivY = cy + R * 0.72;
      const armLen = R * 1.44;

      // Side full-length heavy anvil cheek walls + center divider bar for crisp metronome slams!
      for (const side of [-1, 1]) {
        const ba = -Math.PI / 2 + side * (maxSwing - 0.02);
        const ax = pivX + Math.cos(ba) * R * 0.82;
        const ay = pivY + Math.sin(ba) * R * 0.82;
        colliders.push({
          kind: 'obox',
          groupId: side < 0 ? 'anvilL' : 'anvilR',
          isMoving: false,
          cx: ax,
          cy: ay,
          hw: R * 0.62,
          hh: R * 0.12,
          angle: ba,
          vx: 0,
          vy: 0,
          omega: 0,
          style: 'anvil',
          hazardEdge: 'both',
        });
      }
      // Subtle top stop anvil bracket inside upper swing arc
      colliders.push({ kind: 'capsule', groupId: 'metroTop', isMoving: false, ax: cx - R * 0.18, ay: cy - R * 0.62, bx: cx + R * 0.18, by: cy - R * 0.62, r: R * 0.05, vax: 0, vay: 0, vbx: 0, vby: 0, style: 'fork' });

      // Pendulum rod pointing upward from bottom pivot
      const dirAng = -Math.PI / 2 + ang;
      colliders.push(rotatingCapsule('metro', pivX, pivY, om, 0, 0, armLen, 0, dirAng, R * 0.068, 'rod'));

      // Sliding heavy trapezoidal brass/steel counterweight head
      const bobDist = R * 0.96;
      const bx = pivX + Math.cos(dirAng) * bobDist;
      const by = pivY + Math.sin(dirAng) * bobDist;
      colliders.push({
        kind: 'obox',
        groupId: 'metro',
        isMoving: true,
        cx: bx,
        cy: by,
        hw: R * 0.30,
        hh: R * 0.18,
        angle: dirAng,
        vx: -om * (by - pivY),
        vy: om * (bx - pivX),
        omega: om,
        style: 'ram',
        hazardEdge: 'both',
      });

      colliders.push({ kind: 'circle', groupId: 'baseHub', isMoving: false, cx: pivX, cy: pivY, r: R * 0.14, vx: 0, vy: 0, style: 'hub' });
      frontDecor.push({ kind: 'pivot-bolt', cx: pivX, cy: pivY, r: R * 0.075, brass: true, angle: ang });
      occupiedArea = R * R * 0.36;
      break;
    }

    // =========================================================================
    // SPLITWORKS 08: GUILLOTINE (Twin-rail angled razor blade + hoist cable)
    // =========================================================================
    case 'sw-guillotine': {
      const freq = 0.54 * w;
      const phase = t * freq;
      const s = hammerDropCycle(phase);
      const dtEps = 0.002;
      const ds = (hammerDropCycle(phase + dtEps * freq) - s) / dtEps;
      strokeHit = s > 0.96 && ds > 0;

      const railX = R * 0.62;
      const anvilY = cy + R * 0.68;
      const anvilHH = R * 0.11;

      // Twin heavy vertical guide rails
      backDecor.push({ kind: 'guide-rail', ax: cx - railX, ay: cy - R * 1.1, bx: cx - railX, by: anvilY + anvilHH, width: 13 });
      backDecor.push({ kind: 'guide-rail', ax: cx + railX, ay: cy - R * 1.1, bx: cx + railX, by: anvilY + anvilHH, width: 13 });

      // Matching angled bottom chopping block anvil
      const tilt = 0.24;
      colliders.push({
        kind: 'obox',
        groupId: 'chopBlock',
        isMoving: false,
        cx,
        cy: anvilY,
        hw: railX * 0.98,
        hh: anvilHH,
        angle: tilt,
        vx: 0,
        vy: 0,
        omega: 0,
        style: 'anvil',
        hazardEdge: 'top',
      });

      const bladeHH = R * 0.17;
      const topY = cy - R * 0.62;
      const botY = anvilY - (anvilHH + bladeHH) / Math.cos(tilt) - 1;
      const by = topY + (botY - topY) * s;
      const bvy = (botY - topY) * ds;

      // Overhead hoist cable & spinning sheave pulley
      backDecor.push({
        kind: 'cable',
        ax: cx,
        ay: cy - R * 1.18,
        bx: cx,
        by: by - bladeHH,
        pulleyX: cx,
        pulleyY: cy - R * 1.12,
        pulleyR: R * 0.11,
        pulleyAngle: -s * 8,
      });

      // Weighted steel guillotine blade carrier + angled razor head
      colliders.push({
        kind: 'obox',
        groupId: 'guilBlade',
        isMoving: true,
        cx,
        cy: by,
        hw: railX * 0.96,
        hh: bladeHH,
        angle: tilt,
        vx: 0,
        vy: bvy,
        omega: 0,
        style: 'blade',
        hazardEdge: 'bottom',
      });

      frontDecor.push({ kind: 'pivot-bolt', cx: cx - railX + 20, cy: by - 8, r: 6, brass: true });
      frontDecor.push({ kind: 'pivot-bolt', cx: cx + railX - 20, cy: by + 8, r: 6, brass: true });
      occupiedArea = R * R * 0.44;
      break;
    }

    // =========================================================================
    // BIMBALL 01: SWING CRUSH (9M+ views heavy hanging sledgehammer pendulum!)
    // =========================================================================
    case 'bb-swing-crush': {
      const freq = 0.56 * w;
      const omP = Math.PI * 2 * freq;
      const maxSwing = 1.18;
      const ang = Math.sin(t * omP) * maxSwing;
      const om = Math.cos(t * omP) * omP * maxSwing;
      strokeHit = Math.abs(Math.sin(t * omP)) > 0.985;

      const pivX = cx;
      const pivY = cy - R * 0.62;
      const len = R * 1.24;
      const dir = Math.PI / 2 + ang;

      // Sweeping arm
      colliders.push(rotatingCapsule('swingH', pivX, pivY, om, 0, 0, len, 0, dir, R * 0.06, 'rod'));
      // Massive sledgehammer barrel head sweeping right against bottom-curved ring wall!
      const hx = pivX + Math.cos(dir) * len;
      const hy = pivY + Math.sin(dir) * len;
      colliders.push({
        kind: 'obox',
        groupId: 'swingH',
        isMoving: true,
        cx: hx,
        cy: hy,
        hw: R * 0.18,
        hh: R * 0.29,
        angle: dir,
        vx: -om * (hy - pivY),
        vy: om * (hx - pivX),
        omega: om,
        style: 'ram',
        hazardEdge: 'both',
        serrated: true,
      });

      // Two fixed lower wedge anvils for extra crisp bilateral crush!
      for (const side of [-1, 1]) {
        const wa = Math.PI / 2 + side * (maxSwing + 0.08);
        const ax = pivX + Math.cos(wa) * (len * 0.92);
        const ay = pivY + Math.sin(wa) * (len * 0.92);
        colliders.push({
          kind: 'circle',
          groupId: `stop${side}`,
          isMoving: false,
          cx: ax,
          cy: ay,
          r: R * 0.11,
          vx: 0,
          vy: 0,
          style: 'pin',
        });
        frontDecor.push({ kind: 'pivot-bolt', cx: ax, cy: ay, r: 5.5, brass: true });
      }

      colliders.push({ kind: 'circle', groupId: 'topHub', isMoving: false, cx: pivX, cy: pivY, r: R * 0.14, vx: 0, vy: 0, style: 'hub' });
      frontDecor.push({ kind: 'pivot-bolt', cx: pivX, cy: pivY, r: R * 0.08, brass: true, angle: ang });
      occupiedArea = R * R * 0.36;
      break;
    }

    // =========================================================================
    // BIMBALL 02: HOOK CRUSH (Spinning ring of 3 heavy hooks + fixed inner pins)
    // =========================================================================
    case 'bb-hook-crush': {
      const om = 1.45 * w;
      const baseA = t * om;
      const hookCount = 3;
      const thick = R * 0.125;

      for (let i = 0; i < hookCount; i++) {
        const a = baseA + (i * Math.PI * 2) / hookCount;
        const gid = `bbHook${i}`;
        addCurvedHook(
          colliders,
          gid,
          cx,
          cy,
          om,
          cx + Math.cos(a) * R * 0.34,
          cy + Math.sin(a) * R * 0.34,
          R * 0.56,
          a - 0.52,
          a + 0.85,
          thick,
          6
        );
        colliders.push(rotatingCapsule(gid, cx, cy, om, 0, 0, R * 0.44, 0, a, R * 0.05, 'arm'));
      }

      // 3 fixed radial steel anvil bars bolted to outer ring so spinning hooks shear tightly across them!
      for (let i = 0; i < 3; i++) {
        const pa = (i * Math.PI * 2) / 3 + Math.PI / 6;
        const ax = cx + Math.cos(pa) * R * 0.95;
        const ay = cy + Math.sin(pa) * R * 0.95;
        const bx = cx + Math.cos(pa) * R * 0.32;
        const by = cy + Math.sin(pa) * R * 0.32;
        colliders.push({ kind: 'capsule', groupId: `fBar${i}`, isMoving: false, ax, ay, bx, by, r: R * 0.055, vax: 0, vay: 0, vbx: 0, vby: 0, style: 'fork' });
        frontDecor.push({ kind: 'pivot-bolt', cx: ax - Math.cos(pa) * 10, cy: ay - Math.sin(pa) * 10, r: 5, brass: true });
      }

      colliders.push({ kind: 'circle', groupId: 'hub', isMoving: false, cx, cy, r: R * 0.13, vx: 0, vy: 0, style: 'hub' });
      frontDecor.push({ kind: 'pivot-bolt', cx, cy, r: R * 0.075, brass: true, angle: baseA });
      occupiedArea = R * R * 0.46;
      break;
    }

    // =========================================================================
    // BIMBALL 05: GEAR CRUSHER (Single eccentric orbiting massive spur gear!)
    // =========================================================================
    case 'bb-gear-crusher': {
      const orbitOm = 0.85 * w;
      const spinOm = -1.75 * w;
      const orbitR = R * 0.32;
      const gx = cx + Math.cos(t * orbitOm) * orbitR;
      const gy = cy + Math.sin(t * orbitOm) * orbitR;
      const rootR = R * 0.52;
      const tipR = R * 0.71; // orbitR + tipR = 1.03R -> sweeps flush right against outer ring!
      const teeth = 14;
      const a = t * spinOm;

      backDecor.push({ kind: 'conrod', ax: cx, ay: cy, bx: gx, by: gy, width: R * 0.12 });
      addSpurGear(colliders, backDecor, frontDecor, 'eccGear', gx, gy, rootR, tipR, teeth, a, spinOm, R * 0.18, '#34d399');

      // Add orbital translation velocity to every gear collider part
      const ovx = -orbitOm * (gy - cy);
      const ovy = orbitOm * (gx - cx);
      for (const c of colliders) {
        if (c.kind === 'obox' || c.kind === 'circle') {
          c.vx += ovx;
          c.vy += ovy;
        }
      }
      // 3 fixed stationary perimeter jaw shoes so eccentric orbiting gear teeth crush tightly on every side!
      for (let i = 0; i < 3; i++) {
        const ja = (i * Math.PI * 2) / 3 + Math.PI / 2;
        colliders.push({
          kind: 'obox',
          groupId: `jaw${i}`,
          isMoving: false,
          cx: cx + Math.cos(ja) * R * 0.86,
          cy: cy + Math.sin(ja) * R * 0.86,
          hw: R * 0.09,
          hh: R * 0.24,
          angle: ja,
          vx: 0,
          vy: 0,
          omega: 0,
          style: 'anvil',
          hazardEdge: 'left',
        });
      }
      frontDecor.push({ kind: 'pivot-bolt', cx, cy, r: R * 0.06, brass: false });
      occupiedArea = Math.PI * (R * 0.60) ** 2;
      break;
    }

    // =========================================================================
    // BIMBALL 07: PISTON SQUEEZE (Alternating H + V orthogonal heavy pistons)
    // =========================================================================
    case 'bb-piston-squeeze': {
      const freq = 0.48 * w;
      const sV = hydraulicCycle(t * freq);
      const sH = hydraulicCycle(t * freq + 0.5);
      const dtEps = 0.002;
      const dsV = (hydraulicCycle((t + dtEps) * freq) - sV) / dtEps;
      const dsH = (hydraulicCycle((t + dtEps) * freq + 0.5) - sH) / dtEps;
      strokeHit = (sV > 0.96 && dsV > 0) || (sH > 0.96 && dsH > 0);

      const hw = R * 0.15;
      const hh = R * 0.56;
      const maxD = R * 0.80;
      const minD = hw - 2;

      // Top & bottom
      const dv = maxD - (maxD - minD) * sV;
      const vdv = -(maxD - minD) * dsV;
      for (const sgn of [-1, 1]) {
        const py = cy + sgn * dv;
        backDecor.push({ kind: 'piston-rod', ax: cx, ay: cy + sgn * R * 1.32, bx: cx, by: py, rodRadius: R * 0.055, barrelLen: R * 0.30, barrelRadius: R * 0.105 });
        colliders.push({ kind: 'obox', groupId: sgn < 0 ? 'pTop' : 'pBot', isMoving: true, cx, cy: py, hw: hh, hh: hw, angle: 0, vx: 0, vy: sgn * vdv, omega: 0, style: 'ram', hazardEdge: sgn < 0 ? 'bottom' : 'top', serrated: true });
      }

      // Left & right
      const dh = maxD - (maxD - minD) * sH;
      const vdh = -(maxD - minD) * dsH;
      for (const sgn of [-1, 1]) {
        const px = cx + sgn * dh;
        backDecor.push({ kind: 'piston-rod', ax: cx + sgn * R * 1.32, ay: cy, bx: px, by: cy, rodRadius: R * 0.055, barrelLen: R * 0.30, barrelRadius: R * 0.105 });
        colliders.push({ kind: 'obox', groupId: sgn < 0 ? 'pLeft' : 'pRight', isMoving: true, cx: px, cy, hw, hh, angle: 0, vx: sgn * vdh, vy: 0, omega: 0, style: 'ram', hazardEdge: sgn < 0 ? 'right' : 'left', serrated: true });
      }
      occupiedArea = 4 * (hw * 2 * hh * 0.75);
      break;
    }

    // =========================================================================
    // BIMBALL 08: WALL PRESS (Full-height heavy converging steel press walls)
    // =========================================================================
    case 'bb-wall-press': {
      const freq = 0.56 * w;
      const phase = t * freq;
      const s = hydraulicCycle(phase);
      const dtEps = 0.002;
      const ds = (hydraulicCycle(phase + dtEps * freq) - s) / dtEps;
      strokeHit = s > 0.96 && ds > 0;

      const hw = R * 0.15;
      const hh = R * 0.88;
      const maxX = R * 0.77;
      const minX = hw - 2;
      const d = maxX - (maxX - minX) * s;
      const vd = -(maxX - minX) * ds;

      for (const sgn of [-1, 1]) {
        const px = cx + sgn * d;
        backDecor.push({ kind: 'piston-rod', ax: cx + sgn * R * 1.34, ay: cy - R * 0.38, bx: px, by: cy - R * 0.38, rodRadius: R * 0.055, barrelLen: R * 0.32, barrelRadius: R * 0.105 });
        backDecor.push({ kind: 'piston-rod', ax: cx + sgn * R * 1.34, ay: cy + R * 0.38, bx: px, by: cy + R * 0.38, rodRadius: R * 0.055, barrelLen: R * 0.32, barrelRadius: R * 0.105 });
        colliders.push({
          kind: 'obox',
          groupId: sgn < 0 ? 'wallL' : 'wallR',
          isMoving: true,
          cx: px,
          cy,
          hw,
          hh,
          angle: 0,
          vx: sgn * vd,
          vy: 0,
          omega: 0,
          style: 'wall',
          hazardEdge: sgn < 0 ? 'right' : 'left',
          serrated: true,
        });
      }
      occupiedArea = 2 * (hw * 2 * hh * 0.75);
      break;
    }

    // =========================================================================
    // BIMBALL 09: SPINNING BLADES (3 rotary steel chopper blades + counter-knives)
    // =========================================================================
    case 'bb-spinning-blades': {
      const om = 2.0 * w;
      const baseA = t * om;
      const blades = 3;
      const bladeLen = R * 0.86;
      for (let i = 0; i < blades; i++) {
        const a = baseA + (i * Math.PI * 2) / blades;
        const bx = cx + Math.cos(a) * (bladeLen * 0.5);
        const by = cy + Math.sin(a) * (bladeLen * 0.5);
        colliders.push({
          kind: 'obox',
          groupId: `blade${i}`,
          isMoving: true,
          cx: bx,
          cy: by,
          hw: bladeLen * 0.5,
          hh: R * 0.058,
          angle: a,
          vx: -om * (by - cy),
          vy: om * (bx - cx),
          omega: om,
          style: 'blade',
          hazardEdge: 'top',
        });
      }
      // 4 fixed radial counter-knife blades mounted to outer steel rim creating full-length shear pinches!
      for (let i = 0; i < 4; i++) {
        const ka = (i * Math.PI * 2) / 4 + Math.PI / 4;
        const ax = cx + Math.cos(ka) * R * 0.96;
        const ay = cy + Math.sin(ka) * R * 0.96;
        const bx = cx + Math.cos(ka) * R * 0.32;
        const by = cy + Math.sin(ka) * R * 0.32;
        colliders.push({
          kind: 'capsule',
          groupId: `counter${i}`,
          isMoving: false,
          ax,
          ay,
          bx,
          by,
          r: R * 0.052,
          vax: 0,
          vay: 0,
          vbx: 0,
          vby: 0,
          style: 'fork',
        });
        frontDecor.push({ kind: 'pivot-bolt', cx: ax - Math.cos(ka) * 10, cy: ay - Math.sin(ka) * 10, r: 5, brass: true });
      }
      colliders.push({ kind: 'circle', groupId: 'hub', isMoving: false, cx, cy, r: R * 0.14, vx: 0, vy: 0, style: 'hub' });
      frontDecor.push({ kind: 'pivot-bolt', cx, cy, r: R * 0.08, brass: true, angle: baseA });
      occupiedArea = R * R * 0.34;
      break;
    }

    default:
      break;
  }

  return { colliders, backDecor, frontDecor, occupiedArea, strokeHit };
}

export function evaluateMachine(
  machineId: string,
  t: number,
  speed: number,
  cx: number,
  cy: number,
  R: number
): MachineFrame {
  return evalMachineRaw(machineId, t, speed, cx, cy, R);
}
