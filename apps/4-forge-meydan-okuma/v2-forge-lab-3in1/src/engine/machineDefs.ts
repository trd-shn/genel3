import { MachineId } from '../types/studio';

export type ColliderRole = 'ram' | 'anvil' | 'blade' | 'gear_tooth' | 'pin' | 'hook';

export interface MachineCollider {
  id: string;
  kind: 'obb' | 'capsule' | 'disc';
  role: ColliderRole;
  active: boolean; // true = moving crusher or engaged active tooth
  x: number;
  y: number;
  angle: number; // radians
  hw: number; // half width (obb) or half length (capsule)
  hh: number; // half height (obb)
  r: number; // radius (capsule or disc)
  vx: number;
  vy: number;
  omega: number;
  stripes?: 'top' | 'bottom' | 'left' | 'right' | 'both' | 'none';
  bevel?: boolean;
  bolts?: number;
  label?: string;
  crushEdge?: 'bottom' | 'top' | 'left' | 'right' | 'all' | 'blade';
  hideDefaultDraw?: boolean;
}

export interface MachineFixture {
  kind:
    | 'cylinder'
    | 'piston_rod'
    | 'guide_rail'
    | 'linkage'
    | 'bearing'
    | 'gear_wheel'
    | 'hose'
    | 'cam_lobe'
    | 'spring'
    | 'housing';
  layer: 'back' | 'front';
  x1: number;
  y1: number;
  x2?: number;
  y2?: number;
  width?: number;
  radius?: number;
  innerRadius?: number;
  teeth?: number;
  angle?: number;
  label?: string;
  color?: string;
}

export interface MachinePose {
  colliders: MachineCollider[];
  fixtures: MachineFixture[];
  impacts: { x: number; y: number; nx: number; ny: number; strength: number }[];
  firstBallSpawn: { x: number; y: number; vx: number; vy: number };
  strokePower: number;
}

/** Smooth asymmetric industrial hydraulic press curve: steady drop, hard slam/dwell, crisp retract */
function pressWave(phase: number): number {
  const u = ((phase % 1) + 1) % 1;
  if (u < 0.42) {
    const t = u / 0.42;
    return t * t * (2.2 - 1.2 * t);
  }
  if (u < 0.58) {
    const t = (u - 0.42) / 0.16;
    return 1 - 0.008 * Math.sin(t * Math.PI);
  }
  const t = (u - 0.58) / 0.42;
  return 1 - t * t * (3 - 2 * t);
}

/** Heavy drop-hammer / cam stroke curve with snappy impact & solid dwell */
function hammerWave(phase: number): number {
  const u = ((phase % 1) + 1) % 1;
  if (u < 0.52) {
    const t = u / 0.52;
    return 1 - Math.sin(t * Math.PI * 0.5);
  }
  if (u < 0.72) {
    const t = (u - 0.52) / 0.2;
    return t * t;
  }
  if (u < 0.87) {
    return 1;
  }
  const t = (u - 0.87) / 0.13;
  return 1 - 0.06 * Math.sin(t * Math.PI);
}

/** Build a curved steel hook out of chained capsules for smooth exact collision & solid industrial shading */
function addCurvedHook(
  out: MachineCollider[],
  prefix: string,
  pivotX: number,
  pivotY: number,
  baseAngle: number,
  pts: [number, number][],
  radius: number,
  active = true
) {
  const ca = Math.cos(baseAngle);
  const sa = Math.sin(baseAngle);
  for (let i = 0; i < pts.length - 1; i++) {
    const [lx1, ly1] = pts[i];
    const [lx2, ly2] = pts[i + 1];
    const x1 = pivotX + lx1 * ca - ly1 * sa;
    const y1 = pivotY + lx1 * sa + ly1 * ca;
    const x2 = pivotX + lx2 * ca - ly2 * sa;
    const y2 = pivotY + lx2 * sa + ly2 * ca;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    out.push({
      id: `${prefix}_${i}`,
      kind: 'capsule',
      role: 'hook',
      active,
      x: (x1 + x2) * 0.5,
      y: (y1 + y2) * 0.5,
      angle: Math.atan2(dy, dx),
      hw: len * 0.5,
      hh: radius,
      r: radius,
      vx: 0,
      vy: 0,
      omega: 0,
      stripes: i === pts.length - 2 ? 'both' : 'none',
      crushEdge: 'all',
    });
  }
}

function addGearColliders(
  colliders: MachineCollider[],
  fixtures: MachineFixture[],
  id: string,
  cx: number,
  cy: number,
  hubR: number,
  toothLen: number,
  toothW: number,
  teeth: number,
  angle: number,
  label?: string
) {
  fixtures.push({
    kind: 'gear_wheel',
    layer: 'front',
    x1: cx,
    y1: cy,
    radius: hubR + toothLen,
    innerRadius: hubR,
    teeth,
    angle,
    label,
  });

  colliders.push({
    id: `${id}_hub`,
    kind: 'disc',
    role: 'gear_tooth',
    active: true,
    x: cx,
    y: cy,
    angle,
    hw: hubR,
    hh: hubR,
    r: hubR,
    vx: 0,
    vy: 0,
    omega: 0,
    hideDefaultDraw: true,
  });

  for (let i = 0; i < teeth; i++) {
    const ta = angle + (i / teeth) * Math.PI * 2;
    const dist = hubR + toothLen * 0.48;
    colliders.push({
      id: `${id}_t${i}`,
      kind: 'obb',
      role: 'gear_tooth',
      active: true,
      x: cx + Math.cos(ta) * dist,
      y: cy + Math.sin(ta) * dist,
      angle: ta,
      hw: toothLen * 0.56,
      hh: toothW * 0.48,
      r: toothW * 0.48,
      vx: 0,
      vy: 0,
      omega: 0,
      hideDefaultDraw: true,
    });
  }
}

function buildRawPose(machineId: MachineId, t: number, R: number): MachinePose {
  const s = R / 212;
  const colliders: MachineCollider[] = [];
  const fixtures: MachineFixture[] = [];
  const impacts: MachinePose['impacts'] = [];
  let firstBallSpawn = { x: 0, y: 120 * s, vx: 12, vy: 20 };
  let strokePower = 0;

  switch (machineId) {
    // =========================================================================
    // MODULE 1 — SPLITWORKS (8 ORIGINAL HEAVY INDUSTRIAL MACHINES)
    // =========================================================================
    case 'hydraulic_press': {
      const w = pressWave(t * 0.54);
      strokePower = w;
      const anvilTopY = 148 * s;
      const anvilH = 44 * s;
      const headH = 46 * s;
      const headW = 248 * s;
      const topCenterY = -124 * s;
      const botCenterY = anvilTopY - headH * 0.5 + 1 * s; // tight seal crush!
      const headY = topCenterY + (botCenterY - topCenterY) * w;

      fixtures.push(
        { kind: 'hose', layer: 'back', x1: -115 * s, y1: -238 * s, x2: -46 * s, y2: -175 * s, width: 8 * s },
        { kind: 'hose', layer: 'back', x1: 115 * s, y1: -238 * s, x2: 46 * s, y2: -175 * s, width: 8 * s },
        { kind: 'guide_rail', layer: 'back', x1: -86 * s, y1: -215 * s, x2: -86 * s, y2: headY, width: 12 * s },
        { kind: 'guide_rail', layer: 'back', x1: 86 * s, y1: -215 * s, x2: 86 * s, y2: headY, width: 12 * s },
        { kind: 'piston_rod', layer: 'back', x1: 0, y1: -200 * s, x2: 0, y2: headY - headH * 0.45, width: 44 * s },
        { kind: 'cylinder', layer: 'front', x1: 0, y1: -288 * s, x2: 0, y2: -158 * s, width: 82 * s, label: '250T HYD' }
      );

      // Fixed wide bottom steel anvil bridging the floor cleanly
      colliders.push({
        id: 'anvil',
        kind: 'obb',
        role: 'anvil',
        active: false,
        x: 0,
        y: anvilTopY + anvilH * 0.5,
        angle: 0,
        hw: 162 * s,
        hh: anvilH * 0.5,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        stripes: 'bottom',
        bolts: 6,
        label: 'ANVIL-01',
        crushEdge: 'top',
      });

      // Moving hydraulic press platen
      colliders.push({
        id: 'ram',
        kind: 'obb',
        role: 'ram',
        active: true,
        x: 0,
        y: headY,
        angle: 0,
        hw: headW * 0.5,
        hh: headH * 0.5,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        stripes: 'bottom',
        bolts: 6,
        label: 'SW-250T',
        crushEdge: 'bottom',
      });

      if (w > 0.97) {
        impacts.push({ x: -headW * 0.44, y: anvilTopY, nx: -1, ny: -0.2, strength: 0.9 });
        impacts.push({ x: headW * 0.44, y: anvilTopY, nx: 1, ny: -0.2, strength: 0.9 });
      }
      firstBallSpawn = { x: 8 * s, y: anvilTopY - 22 * s, vx: -18, vy: 30 };
      break;
    }

    case 'gear_crusher': {
      // Heavy industrial dual-shaft forged steel roll crusher mounted low so gears mesh near the chamber base!
      const spin = t * 1.85;
      strokePower = 0.65 + 0.35 * Math.abs(Math.sin(spin * 5));
      const teeth = 10;
      const hubR = 54 * s;
      const toothLen = 30 * s;
      const toothW = 21 * s;
      const sep = 69 * s;
      // Mount low enough that outer teeth sweep within ~2px of bottom hardened arena floor!
      const cy = 114 * s;

      fixtures.push(
        { kind: 'housing', layer: 'back', x1: -sep - 48 * s, y1: cy, x2: sep + 48 * s, y2: cy, width: 32 * s },
        { kind: 'hose', layer: 'back', x1: -sep - 20 * s, y1: -195 * s, x2: -sep, y2: cy, width: 7 * s },
        { kind: 'hose', layer: 'back', x1: sep + 20 * s, y1: -195 * s, x2: sep, y2: cy, width: 7 * s }
      );

      // Left rotates CCW, right rotates CW periodically switching or sweeping up the sides & crushing against wall + center nip!
      addGearColliders(colliders, fixtures, 'gearL', -sep, cy, hubR, toothLen, toothW, teeth, -spin, 'L-10T');
      addGearColliders(colliders, fixtures, 'gearR', sep, cy, hubR, toothLen, toothW, teeth, spin + Math.PI / teeth, 'R-10T');

      // Curved/angled fixed crusher breaker bars (stator plates) right along bottom floor (tight 2px tooth clearance!)
      colliders.push(
        {
          id: 'statorL',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: -sep - 62 * s,
          y: cy + 56 * s,
          angle: 0.72,
          hw: 38 * s,
          hh: 11 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 2,
          crushEdge: 'top',
        },
        {
          id: 'statorR',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: sep + 62 * s,
          y: cy + 56 * s,
          angle: -0.72,
          hw: 38 * s,
          hh: 11 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 2,
          crushEdge: 'top',
        },
        // Central bottom wedge saddle right below the gear nip so NO ball sleeps underneath!
        {
          id: 'center_wedge',
          kind: 'disc',
          role: 'anvil',
          active: false,
          x: 0,
          y: cy + 78 * s,
          angle: 0,
          hw: 28 * s,
          hh: 28 * s,
          r: 28 * s,
          vx: 0, vy: 0, omega: 0,
        }
      );

      firstBallSpawn = { x: 0, y: cy - 10 * s, vx: 12, vy: 40 };
      break;
    }

    case 'v_twin': {
      // V-Twin industrial engine: rotating crank counterweight sweeps tightly against curved bottom sump anvil,
      // AND two V-bank pistons slam tightly into fixed cylinder heads!
      const crankAng = t * 3.1;
      const crankX = 0;
      const crankY = 74 * s;
      const crankR = 44 * s;
      const pinX = crankX + Math.cos(crankAng) * crankR;
      const pinY = crankY + Math.sin(crankAng) * crankR;
      const rodLen = 104 * s;
      const bankAngles = [-Math.PI * 0.72, -Math.PI * 0.28];

      fixtures.push({
        kind: 'bearing',
        layer: 'back',
        x1: crankX,
        y1: crankY,
        radius: 52 * s,
        angle: crankAng,
        label: 'V2',
      });

      bankAngles.forEach((ba, idx) => {
        const ux = Math.cos(ba);
        const uy = Math.sin(ba);
        const relX = pinX - crankX;
        const relY = pinY - crankY;
        const proj = relX * ux + relY * uy;
        const perp = -relX * uy + relY * ux;
        const distAlong = proj + Math.sqrt(Math.max(100, rodLen * rodLen - perp * perp));
        const px = crankX + ux * distAlong;
        const py = crankY + uy * distAlong;
        // Head placed tightly at TDC = crankR + rodLen + pistonHH + headHH - 1px
        const headDist = crankR + rodLen + 32 * s;
        const hx = crankX + ux * headDist;
        const hy = crankY + uy * headDist;

        const nx = -uy;
        const ny = ux;
        const halfBore = 40 * s;
        fixtures.push(
          {
            kind: 'guide_rail',
            layer: 'back',
            x1: crankX + ux * 60 * s + nx * halfBore,
            y1: crankY + uy * 60 * s + ny * halfBore,
            x2: crankX + ux * headDist + nx * halfBore,
            y2: crankY + uy * headDist + ny * halfBore,
            width: 9 * s,
          },
          {
            kind: 'guide_rail',
            layer: 'back',
            x1: crankX + ux * 60 * s - nx * halfBore,
            y1: crankY + uy * 60 * s - ny * halfBore,
            x2: crankX + ux * headDist - nx * halfBore,
            y2: crankY + uy * headDist - ny * halfBore,
            width: 9 * s,
          },
          {
            kind: 'linkage',
            layer: 'back',
            x1: pinX,
            y1: pinY,
            x2: px,
            y2: py,
            width: 15 * s,
          }
        );

        colliders.push(
          {
            id: `piston_${idx}`,
            kind: 'obb',
            role: 'ram',
            active: true,
            x: px,
            y: py,
            angle: ba + Math.PI * 0.5,
            hw: 36 * s,
            hh: 20 * s,
            r: 0,
            vx: 0, vy: 0, omega: 0,
            stripes: 'top',
            bolts: 2,
            label: `P${idx + 1}`,
            crushEdge: 'top',
          },
          {
            id: `head_${idx}`,
            kind: 'obb',
            role: 'anvil',
            active: false,
            x: hx,
            y: hy,
            angle: ba + Math.PI * 0.5,
            hw: 44 * s,
            hh: 14 * s,
            r: 0,
            vx: 0, vy: 0, omega: 0,
            bolts: 3,
            crushEdge: 'bottom',
          }
        );

        if ((distAlong - rodLen) / crankR > 0.94) {
          strokePower = 1;
          impacts.push({ x: hx - ux * 16 * s, y: hy - uy * 16 * s, nx: -ux, ny: -uy, strength: 0.72 });
        }
      });

      // Full-diameter rotating dual flat-faced crank counterweight blades sweeping flush past radial sump lugs!
      for (let k = 0; k < 2; k++) {
        const la = crankAng + k * Math.PI;
        colliders.push({
          id: `crank_lobe_${k}`,
          kind: 'obb',
          role: 'ram',
          active: true,
          x: crankX + Math.cos(la) * 56 * s,
          y: crankY + Math.sin(la) * 56 * s,
          angle: la,
          hw: 56 * s,
          hh: 16 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'both',
          bolts: 3,
          crushEdge: 'all',
        });
      }

      // Lower steel crankcase floor bed + radial breaker lugs so rotating crank counterweights pinch balls flush (dot = -1)!
      colliders.push({
        id: 'vtwin_bed',
        kind: 'obb',
        role: 'anvil',
        active: false,
        x: 0,
        y: crankY + 114 * s,
        angle: 0,
        hw: 162 * s,
        hh: 26 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        stripes: 'bottom',
        bolts: 6,
        label: 'SUMP DIE',
        crushEdge: 'top',
      });
      // Center + twin radial fixed crankcase anvil lugs swept flush by flat crank counterweight blades!
      [-0.62, 0, 0.62].forEach((aOff, idx) => {
        const ba = Math.PI * 0.5 + aOff;
        colliders.push({
          id: `sump_lug_${idx}`,
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: crankX + Math.cos(ba) * 76 * s,
          y: crankY + Math.sin(ba) * 76 * s,
          angle: ba,
          hw: 30 * s,
          hh: 10 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 2,
          crushEdge: 'all',
        });
      });
      colliders.push(
        {
          id: 'vtwin_funnel_L',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: -124 * s,
          y: crankY + 62 * s,
          angle: 0.52,
          hw: 74 * s,
          hh: 14 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 3,
        },
        {
          id: 'vtwin_funnel_R',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 124 * s,
          y: crankY + 62 * s,
          angle: -0.52,
          hw: 74 * s,
          hh: 14 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 3,
        }
      );

      fixtures.push({
        kind: 'bearing',
        layer: 'front',
        x1: crankX,
        y1: crankY,
        radius: 18 * s,
        angle: crankAng,
      });

      firstBallSpawn = { x: 18 * s, y: crankY + 72 * s, vx: -10, vy: 20 };
      break;
    }

    case 'stamp_mill': {
      const baseFreq = t * 0.72;
      const anvilTopY = 148 * s;
      const stampX = [-86 * s, 0, 86 * s];
      const offsets = [0, 0.33, 0.66];
      const camY = -142 * s;

      fixtures.push({
        kind: 'housing',
        layer: 'front',
        x1: -154 * s,
        y1: camY,
        x2: 154 * s,
        y2: camY,
        width: 24 * s,
        label: 'CAM-MILL 3X',
      });

      colliders.push({
        id: 'mortar',
        kind: 'obb',
        role: 'anvil',
        active: false,
        x: 0,
        y: anvilTopY + 24 * s,
        angle: 0,
        hw: 164 * s,
        hh: 24 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        stripes: 'bottom',
        bolts: 6,
        label: 'MORTAR DIE',
        crushEdge: 'top',
      });

      stampX.forEach((sx, i) => {
        const w = hammerWave(baseFreq + offsets[i]);
        strokePower = Math.max(strokePower, w);
        const headH = 44 * s;
        const headW = 72 * s;
        const topY = -54 * s;
        const botY = anvilTopY - headH * 0.5 + 1 * s;
        const hy = topY + (botY - topY) * w;

        fixtures.push(
          { kind: 'piston_rod', layer: 'back', x1: sx, y1: -210 * s, x2: sx, y2: hy - headH * 0.45, width: 18 * s },
          { kind: 'cam_lobe', layer: 'front', x1: sx, y1: camY, radius: 22 * s, angle: (baseFreq + offsets[i]) * Math.PI * 2 }
        );

        colliders.push({
          id: `stamp_${i}`,
          kind: 'obb',
          role: 'ram',
          active: true,
          x: sx,
          y: hy,
          angle: 0,
          hw: headW * 0.5,
          hh: headH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 2,
          label: `S-0${i + 1}`,
          crushEdge: 'bottom',
        });

        if (w > 0.97) {
          impacts.push({ x: sx, y: anvilTopY, nx: 0, ny: -1, strength: 0.72 });
        }
      });

      firstBallSpawn = { x: 0, y: anvilTopY - 24 * s, vx: 18, vy: 30 };
      break;
    }

    case 'scissors': {
      // Giant industrial scrap-metal alligator shear mounted near the chamber bed so gravity funnels EVERY ball straight into the open blades!
      const pivotX = -146 * s;
      const pivotY = 122 * s;
      const w = pressWave(t * 0.74);
      strokePower = w;
      const openAng = 0.88;
      const ang = openAng * (1 - w); // closes tightly flat against bottom shear blade!
      const bladeLen = 305 * s;
      const bladeH = 28 * s;

      // Hydraulic rear driving cylinder lifting upper jaw lever
      fixtures.push(
        { kind: 'piston_rod', layer: 'back', x1: pivotX + 18 * s, y1: -195 * s, x2: pivotX + Math.cos(-ang) * 95 * s, y2: pivotY + Math.sin(-ang) * 95 * s, width: 18 * s },
        { kind: 'cylinder', layer: 'front', x1: pivotX + 18 * s, y1: -260 * s, x2: pivotX + 18 * s, y2: -145 * s, width: 42 * s, label: 'SHEAR' }
      );

      // Fixed/counter-moving lower shear jaw spanning bottom of chamber (tilts slightly upward on crush!)
      const la = 0.14 * (1 - w);
      const uMid = bladeLen * 0.48;
      const lOff = bladeH * 0.5;
      colliders.push({
        id: 'blade_bot',
        kind: 'obb',
        role: 'blade',
        active: true,
        x: pivotX + Math.cos(la) * uMid - Math.sin(la) * lOff,
        y: pivotY + Math.sin(la) * uMid + Math.cos(la) * lOff,
        angle: la,
        hw: bladeLen * 0.52,
        hh: bladeH * 0.5,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        stripes: 'bottom',
        bolts: 5,
        label: 'SHEAR-B',
        crushEdge: 'blade',
      });

      // Heavy moving upper shear blade clamping flush to lower blade (overlap 1px at w=1!)
      const ua = -ang;
      const uOff = -bladeH * 0.5 + 1.5 * s * w;
      colliders.push({
        id: 'blade_top',
        kind: 'obb',
        role: 'blade',
        active: true,
        x: pivotX + Math.cos(ua) * uMid - Math.sin(ua) * uOff,
        y: pivotY + Math.sin(ua) * uMid + Math.cos(ua) * uOff,
        angle: ua,
        hw: bladeLen * 0.52,
        hh: bladeH * 0.5,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        stripes: 'top',
        bolts: 5,
        label: 'SHEAR-A',
        crushEdge: 'blade',
      });

      // Lower-chamber seal deflector beneath lower blade so balls never hide underneath the jaw
      colliders.push({
        id: 'shear_bed',
        kind: 'obb',
        role: 'anvil',
        active: false,
        x: 0,
        y: 184 * s,
        angle: 0,
        hw: 148 * s,
        hh: 26 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        bolts: 4,
      });

      fixtures.push({
        kind: 'bearing',
        layer: 'front',
        x1: pivotX,
        y1: pivotY,
        radius: 26 * s,
        angle: -ang * 0.5,
        label: 'PV',
      });

      if (w > 0.97) {
        impacts.push({ x: pivotX + 165 * s, y: pivotY, nx: 0, ny: -1, strength: 0.88 });
      }
      firstBallSpawn = { x: 10 * s, y: pivotY - 22 * s, vx: -12, vy: 28 };
      break;
    }

    case 'trip_hammer': {
      const pivotX = -152 * s;
      const pivotY = 104 * s;
      const w = hammerWave(t * 0.76);
      strokePower = w;
      const restAngle = 0.08;
      const liftAngle = -0.92;
      const angle = liftAngle + (restAngle - liftAngle) * w;
      const armLen = 196 * s;
      const headX = pivotX + Math.cos(angle) * armLen;
      const headY = pivotY + Math.sin(angle) * armLen;

      fixtures.push(
        { kind: 'spring', layer: 'back', x1: pivotX + 52 * s, y1: -145 * s, x2: pivotX + Math.cos(angle) * 76 * s, y2: pivotY + Math.sin(angle) * 76 * s, width: 22 * s },
        { kind: 'housing', layer: 'back', x1: pivotX - 24 * s, y1: pivotY + 80 * s, x2: pivotX - 24 * s, y2: pivotY - 12 * s, width: 26 * s }
      );

      // Wide bottom anvil bed filling floor smoothly at exact impact height (`headHH=31 + anvilHH=26 = 57`)
      const anvilCenterX = pivotX + Math.cos(restAngle) * armLen;
      const anvilCenterY = pivotY + Math.sin(restAngle) * armLen + 55.5 * s;
      colliders.push({
        id: 'anvil',
        kind: 'obb',
        role: 'anvil',
        active: false,
        x: anvilCenterX - 36 * s,
        y: anvilCenterY,
        angle: restAngle,
        hw: 158 * s,
        hh: 26 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        stripes: 'bottom',
        bolts: 6,
        label: 'FORGE DIE',
        crushEdge: 'top',
      });

      // Heavy beam shaft
      colliders.push({
        id: 'shaft',
        kind: 'obb',
        role: 'ram',
        active: true,
        x: pivotX + Math.cos(angle) * (armLen * 0.45),
        y: pivotY + Math.sin(angle) * (armLen * 0.45),
        angle,
        hw: armLen * 0.48,
        hh: 14 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        bolts: 4,
      });

      // Massive wide forged hammer head slamming flush onto FORGE DIE!
      colliders.push({
        id: 'hammer_head',
        kind: 'obb',
        role: 'ram',
        active: true,
        x: headX,
        y: headY,
        angle,
        hw: 74 * s,
        hh: 31 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        stripes: 'bottom',
        bolts: 4,
        label: '180T',
        crushEdge: 'bottom',
      });

      // Subtle angled right-side deflector channeling bounced balls right back under the hammer
      colliders.push({
        id: 'ramp_R',
        kind: 'obb',
        role: 'anvil',
        active: false,
        x: 158 * s,
        y: 120 * s,
        angle: -0.78,
        hw: 48 * s,
        hh: 12 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        bolts: 2,
      });

      fixtures.push({
        kind: 'bearing',
        layer: 'front',
        x1: pivotX,
        y1: pivotY,
        radius: 26 * s,
        angle,
      });

      if (w > 0.97) {
        impacts.push({ x: anvilCenterX, y: anvilCenterY - 26 * s, nx: 0, ny: -1, strength: 1.0 });
      }
      firstBallSpawn = { x: anvilCenterX - 6 * s, y: anvilCenterY - 46 * s, vx: 6, vy: 30 };
      break;
    }

    case 'metronome': {
      // Heavy inverted steel pendulum swinging ALL THE WAY across the circular floor bed from left anvil to right anvil!
      const pivotX = 0;
      const pivotY = -12 * s;
      const swing = Math.sin(t * 2.25);
      const shaped = Math.sign(swing) * Math.pow(Math.abs(swing), 0.72);
      const maxAng = 0.96;
      // Hang downward like a massive demolition pendulum sweeping 2px above the circular steel floor!
      const ang = Math.PI * 0.5 + shaped * maxAng;
      strokePower = Math.abs(shaped);
      const armLen = 222 * s;

      fixtures.push({
        kind: 'housing',
        layer: 'back',
        x1: -62 * s,
        y1: pivotY,
        x2: 62 * s,
        y2: pivotY,
        width: 24 * s,
      });

      colliders.push(
        {
          id: 'pendulum_arm',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: pivotX + Math.cos(ang) * (armLen * 0.49),
          y: pivotY + Math.sin(ang) * (armLen * 0.49),
          angle: ang,
          hw: armLen * 0.5,
          hh: 15 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'both',
          bolts: 5,
          crushEdge: 'all',
        },
        {
          id: 'pendulum_weight',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: pivotX + Math.cos(ang) * (armLen * 0.74),
          y: pivotY + Math.sin(ang) * (armLen * 0.74),
          angle: ang,
          hw: 44 * s,
          hh: 28 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'both',
          bolts: 4,
          label: 'M-90',
          crushEdge: 'all',
        }
      );

      // Matched tight side steel bumpers on BOTH lower flanks + low bottom striker ridge where pendulum slams flush!
      [-1, 1].forEach((side) => {
        const ba = Math.PI * 0.5 + side * (maxAng + 0.215);
        const bx = pivotX + Math.cos(ba) * (armLen * 0.68);
        const by = pivotY + Math.sin(ba) * (armLen * 0.68);
        colliders.push({
          id: `bumper_${side > 0 ? 'L' : 'R'}`,
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: bx,
          y: by,
          angle: ba,
          hw: 102 * s,
          hh: 18 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: side > 0 ? 'top' : 'bottom',
          bolts: 4,
          crushEdge: 'all',
        });
      });
      colliders.push({
        id: 'metro_ridge',
        kind: 'disc',
        role: 'anvil',
        active: false,
        x: 0,
        y: 214 * s,
        angle: 0,
        hw: 11 * s,
        hh: 11 * s,
        r: 11 * s,
        vx: 0, vy: 0, omega: 0,
      });

      fixtures.push({
        kind: 'bearing',
        layer: 'front',
        x1: pivotX,
        y1: pivotY,
        radius: 26 * s,
        angle: ang,
        label: 'SYNC',
      });

      if (Math.abs(shaped) > 0.96) {
        const dir = Math.sign(shaped);
        impacts.push({
          x: pivotX + Math.cos(ang) * (armLen * 0.74),
          y: pivotY + Math.sin(ang) * (armLen * 0.74),
          nx: dir,
          ny: -0.3,
          strength: 0.85,
        });
      }
      firstBallSpawn = { x: -42 * s, y: 140 * s, vx: -40, vy: 20 };
      break;
    }

    case 'guillotine': {
      const w = hammerWave(t * 0.66);
      strokePower = w;
      const bedY = 148 * s;
      const tilt = 0.14;
      const bladeW = 286 * s;
      const bladeH = 44 * s;
      const topY = -128 * s;
      const botY = bedY - bladeH * 0.5 + 1.5 * s;
      const by = topY + (botY - topY) * w;

      fixtures.push(
        { kind: 'guide_rail', layer: 'back', x1: -136 * s, y1: -230 * s, x2: -136 * s, y2: bedY + 24 * s, width: 16 * s },
        { kind: 'guide_rail', layer: 'back', x1: 136 * s, y1: -230 * s, x2: 136 * s, y2: bedY + 24 * s, width: 16 * s },
        { kind: 'piston_rod', layer: 'back', x1: -88 * s, y1: -220 * s, x2: -88 * s, y2: by - 18 * s, width: 18 * s },
        { kind: 'piston_rod', layer: 'back', x1: 88 * s, y1: -220 * s, x2: 88 * s, y2: by - 18 * s, width: 18 * s },
        { kind: 'cylinder', layer: 'front', x1: -88 * s, y1: -275 * s, x2: -88 * s, y2: -182 * s, width: 38 * s },
        { kind: 'cylinder', layer: 'front', x1: 88 * s, y1: -275 * s, x2: 88 * s, y2: -182 * s, width: 38 * s }
      );

      colliders.push(
        {
          id: 'bed_blade',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: bedY + 22 * s,
          angle: tilt,
          hw: 164 * s,
          hh: 22 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 6,
          label: 'BED DIE',
          crushEdge: 'top',
        },
        {
          id: 'guil_blade',
          kind: 'obb',
          role: 'blade',
          active: true,
          x: 0,
          y: by,
          angle: tilt,
          hw: bladeW * 0.5,
          hh: bladeH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'top',
          bolts: 6,
          label: 'SHEAR-400',
          crushEdge: 'blade',
        }
      );

      if (w > 0.97) {
        impacts.push({ x: -86 * s, y: bedY, nx: -0.7, ny: -0.7, strength: 0.95 });
        impacts.push({ x: 86 * s, y: bedY, nx: 0.7, ny: -0.7, strength: 0.95 });
      }
      firstBallSpawn = { x: -16 * s, y: bedY - 26 * s, vx: 20, vy: 30 };
      break;
    }

    // =========================================================================
    // MODULE 2 — NEXUSBOXLAB (ALL 14 ORIGINAL MACHINES — FULL FLOOR SWEEP!)
    // =========================================================================
    case 'c_press': {
      // Two opposing horizontal hydraulic rams extending all the way down into the floor cradle!
      const w = pressWave(t * 0.66);
      strokePower = w;
      const ramW = 58 * s;
      const ramH = 216 * s;
      const outX = 148 * s;
      const inX = ramW * 0.5 - 0.5 * s; // slams flush together at x = 0!
      const rx = outX - (outX - inX) * w;
      const cy = 62 * s;

      fixtures.push(
        { kind: 'piston_rod', layer: 'back', x1: -245 * s, y1: cy - 36 * s, x2: -rx, y2: cy - 36 * s, width: 22 * s },
        { kind: 'piston_rod', layer: 'back', x1: -245 * s, y1: cy + 36 * s, x2: -rx, y2: cy + 36 * s, width: 22 * s },
        { kind: 'piston_rod', layer: 'back', x1: 245 * s, y1: cy - 36 * s, x2: rx, y2: cy - 36 * s, width: 22 * s },
        { kind: 'piston_rod', layer: 'back', x1: 245 * s, y1: cy + 36 * s, x2: rx, y2: cy + 36 * s, width: 22 * s },
        { kind: 'cylinder', layer: 'front', x1: -282 * s, y1: cy, x2: -195 * s, y2: cy, width: 108 * s, label: 'C-L' },
        { kind: 'cylinder', layer: 'front', x1: 282 * s, y1: cy, x2: 195 * s, y2: cy, width: 108 * s, label: 'C-R' }
      );

      // Flat steel slide bed beneath rams so NO ball escapes underneath!
      colliders.push(
        {
          id: 'c_bed',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: cy + ramH * 0.5 + 16 * s,
          angle: 0,
          hw: 158 * s,
          hh: 16 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 4,
          label: 'SLIDE BED',
        },
        {
          id: 'ram_left',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: -rx,
          y: cy,
          angle: 0,
          hw: ramW * 0.5,
          hh: ramH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'right',
          bolts: 4,
          label: 'NX-L',
          crushEdge: 'right',
        },
        {
          id: 'ram_right',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: rx,
          y: cy,
          angle: 0,
          hw: ramW * 0.5,
          hh: ramH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'left',
          bolts: 4,
          label: 'NX-R',
          crushEdge: 'left',
        }
      );

      if (w > 0.97) {
        impacts.push({ x: 0, y: cy - 70 * s, nx: 0, ny: -1, strength: 0.9 });
        impacts.push({ x: 0, y: cy + 70 * s, nx: 0, ny: 1, strength: 0.9 });
      }
      firstBallSpawn = { x: 0, y: cy + 68 * s, vx: 8, vy: 20 };
      break;
    }

    case 'quad_smash': {
      // Four massive corner plates closing completely flush into a tight diamond at center, scooping balls right off the bottom floor!
      const w = pressWave(t * 0.62);
      strokePower = w;
      const plateW = 196 * s;
      const plateH = 38 * s;
      const outD = 166 * s;
      const inD = 20 * s; // closes tightly at center (half-height 19 -> 1px gap!)
      const dist = outD - (outD - inD) * w;
      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

      angles.forEach((a, i) => {
        const ux = Math.cos(a);
        const uy = Math.sin(a);
        const px = ux * dist;
        const py = uy * dist;
        fixtures.push(
          { kind: 'piston_rod', layer: 'back', x1: ux * 250 * s, y1: uy * 250 * s, x2: px, y2: py, width: 24 * s },
          { kind: 'cylinder', layer: 'front', x1: ux * 284 * s, y1: uy * 284 * s, x2: ux * 202 * s, y2: uy * 202 * s, width: 52 * s }
        );
        colliders.push({
          id: `quad_${i}`,
          kind: 'obb',
          role: 'ram',
          active: true,
          x: px,
          y: py,
          angle: a + Math.PI * 0.5,
          hw: plateW * 0.5,
          hh: plateH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 4,
          label: `Q${i + 1}`,
          crushEdge: 'bottom',
        });
      });

      if (w > 0.97) {
        impacts.push({ x: 0, y: 0, nx: 0, ny: -1, strength: 0.95 });
      }
      firstBallSpawn = { x: 0, y: 80 * s, vx: 10, vy: 20 };
      break;
    }

    case 'pipe_fork': {
      const w = pressWave(t * 0.62);
      strokePower = w;
      const forkX = 88 * s;
      const forkY = 74 * s;
      const pipeLen = 152 * s;
      const pipeR = 24 * s;
      const pipeX = -148 * s + 180 * s * w;

      fixtures.push(
        { kind: 'piston_rod', layer: 'back', x1: -260 * s, y1: forkY, x2: pipeX - pipeLen * 0.35, y2: forkY, width: 26 * s },
        { kind: 'cylinder', layer: 'front', x1: -290 * s, y1: forkY, x2: -195 * s, y2: forkY, width: 56 * s, label: 'PIPE' },
        { kind: 'housing', layer: 'back', x1: forkX + 58 * s, y1: forkY - 68 * s, x2: forkX + 58 * s, y2: forkY + 68 * s, width: 26 * s }
      );

      const prongGap = pipeR + 13 * s;
      colliders.push(
        {
          id: 'fork_back',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: forkX + 36 * s,
          y: forkY,
          angle: 0,
          hw: 18 * s,
          hh: 78 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'left',
          bolts: 4,
          crushEdge: 'left',
        },
        {
          id: 'fork_top',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: forkX - 30 * s,
          y: forkY - prongGap,
          angle: 0,
          hw: 66 * s,
          hh: 12 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 3,
          crushEdge: 'bottom',
        },
        {
          id: 'fork_bot',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: forkX - 30 * s,
          y: forkY + prongGap,
          angle: 0,
          hw: 66 * s,
          hh: 12 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 3,
          crushEdge: 'top',
        },
        {
          id: 'pipe_bed',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: forkY + 86 * s,
          angle: 0,
          hw: 150 * s,
          hh: 18 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 4,
        },
        {
          id: 'pipe_ram',
          kind: 'capsule',
          role: 'ram',
          active: true,
          x: pipeX,
          y: forkY,
          angle: 0,
          hw: pipeLen * 0.5,
          hh: pipeR,
          r: pipeR,
          vx: 0, vy: 0, omega: 0,
          stripes: 'right',
          label: 'RAM-03',
          crushEdge: 'right',
        },
        {
          id: 'pipe_collar',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: pipeX - 58 * s,
          y: forkY,
          angle: 0,
          hw: 16 * s,
          hh: 72 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'right',
          bolts: 4,
        }
      );

      if (w > 0.97) {
        impacts.push({ x: forkX + 12 * s, y: forkY, nx: -1, ny: 0, strength: 0.85 });
      }
      firstBallSpawn = { x: forkX - 18 * s, y: forkY - 4 * s, vx: 8, vy: 8 };
      break;
    }

    case 'revolver': {
      // Heavy full-radius spinning revolver rotor sweeping tightly past 6 fixed hardened steel anvil pins AND the outer chamber liner!
      const ang = t * 2.15;
      strokePower = 0.65 + 0.35 * Math.abs(Math.sin(ang * 3));

      // 6 fixed radial hardened steel anvil sticks bolted around the drum (flat opposing shear faces!)
      const pinCount = 6;
      const stickCenterR = 164 * s;
      for (let i = 0; i < pinCount; i++) {
        const pa = (i / pinCount) * Math.PI * 2 + Math.PI / 6;
        colliders.push({
          id: `pin_${i}`,
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: Math.cos(pa) * stickCenterR,
          y: Math.sin(pa) * stickCenterR,
          angle: pa,
          hw: 44 * s,
          hh: 10 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 2,
          crushEdge: 'all',
        });
      }

      // Full-diameter spinning revolver arm sweeping flush across every fixed radial stick & grazing outer flange!
      const rotorLen = 208 * s;
      for (let k = 0; k < 2; k++) {
        const ra = ang + k * Math.PI;
        colliders.push({
          id: `rev_arm_${k}`,
          kind: 'obb',
          role: 'ram',
          active: true,
          x: Math.cos(ra) * (rotorLen * 0.5),
          y: Math.sin(ra) * (rotorLen * 0.5),
          angle: ra,
          hw: rotorLen * 0.5,
          hh: 15 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'both',
          bolts: 4,
          label: k === 0 ? 'REV-A' : 'REV-B',
          crushEdge: 'all',
        });
      }

      fixtures.push({
        kind: 'bearing',
        layer: 'front',
        x1: 0,
        y1: 0,
        radius: 30 * s,
        angle: ang,
        label: 'REV-6',
      });

      firstBallSpawn = { x: -24 * s, y: 158 * s, vx: 15, vy: 20 };
      break;
    }

    case 'chevrons': {
      // Two opposing scooping V-chevrons (< and >) that sweep inward and CROSS right through each other into a zero-gap diamond vise!
      const w = pressWave(t * 0.64);
      strokePower = w;
      const cy = 62 * s;
      // Apex distance: open at ±155, crosses past center to 0 so the entire central diamond collapses completely!
      const apex = 158 * s * (1 - w) + 4 * s;
      const armLen = 148 * s;
      const armH = 26 * s;
      const vAng = 0.62;

      fixtures.push(
        { kind: 'piston_rod', layer: 'back', x1: -245 * s, y1: cy, x2: -apex, y2: cy, width: 26 * s },
        { kind: 'piston_rod', layer: 'back', x1: 245 * s, y1: cy, x2: apex, y2: cy, width: 26 * s },
        { kind: 'cylinder', layer: 'front', x1: -282 * s, y1: cy, x2: -195 * s, y2: cy, width: 58 * s, label: 'V-L' },
        { kind: 'cylinder', layer: 'front', x1: 282 * s, y1: cy, x2: 195 * s, y2: cy, width: 58 * s, label: 'V-R' }
      );

      colliders.push(
        {
          id: 'chev_bed',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: cy + 104 * s,
          angle: 0,
          hw: 160 * s,
          hh: 18 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 4,
          label: 'V-BED',
        },
        // Left '<' scooping chevron (arms flare right toward center, trapping balls!)
        {
          id: 'chev_lt',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: -apex + Math.cos(vAng) * (armLen * 0.44),
          y: cy - Math.sin(vAng) * (armLen * 0.44),
          angle: -vAng,
          hw: armLen * 0.54,
          hh: armH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 3,
        },
        {
          id: 'chev_lb',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: -apex + Math.cos(vAng) * (armLen * 0.44),
          y: cy + Math.sin(vAng) * (armLen * 0.44),
          angle: vAng,
          hw: armLen * 0.54,
          hh: armH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'top',
          bolts: 3,
        },
        // Right '>' scooping chevron (arms flare left toward center!)
        {
          id: 'chev_rt',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: apex - Math.cos(vAng) * (armLen * 0.44),
          y: cy - Math.sin(vAng) * (armLen * 0.44),
          angle: vAng,
          hw: armLen * 0.54,
          hh: armH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 3,
        },
        {
          id: 'chev_rb',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: apex - Math.cos(vAng) * (armLen * 0.44),
          y: cy + Math.sin(vAng) * (armLen * 0.44),
          angle: -vAng,
          hw: armLen * 0.54,
          hh: armH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'top',
          bolts: 3,
        },
        // Rear carrier head blocks that keep balls inside the central V-diamond & also crush against arena side walls on retract!
        {
          id: 'chev_back_L',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: -apex - 16 * s,
          y: cy,
          angle: 0,
          hw: 18 * s,
          hh: 88 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 3,
        },
        {
          id: 'chev_back_R',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: apex + 16 * s,
          y: cy,
          angle: 0,
          hw: 18 * s,
          hh: 88 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 3,
        }
      );

      if (w > 0.97) {
        impacts.push({ x: 0, y: cy, nx: 0, ny: -1, strength: 0.9 });
      }
      firstBallSpawn = { x: 0, y: cy + 62 * s, vx: 6, vy: 20 };
      break;
    }

    case 'the_hawk': {
      // Two hinged forged steel hawk claws scooping straight off the chamber floor and locking flush together at x = 0!
      const w = pressWave(t * 0.64);
      strokePower = w;
      const py = -102 * s;
      const px = 42 * s;
      const spread = 0.72 * (1 - w);

      fixtures.push(
        { kind: 'housing', layer: 'back', x1: -92 * s, y1: py, x2: 92 * s, y2: py, width: 32 * s, label: 'HAWK-X' },
        { kind: 'piston_rod', layer: 'back', x1: 0, y1: -225 * s, x2: 0, y2: py, width: 28 * s }
      );

      // Claws reach down to y = -102 + 276 = +174 and lock directly against each other (x = ±16 with r = 18)!
      addCurvedHook(
        colliders,
        'hawk_L',
        -px,
        py,
        spread,
        [
          [0, 0],
          [-64 * s, 108 * s],
          [-56 * s, 212 * s],
          [26 * s, 276 * s],
        ],
        19 * s
      );
      addCurvedHook(
        colliders,
        'hawk_R',
        px,
        py,
        -spread,
        [
          [0, 0],
          [64 * s, 108 * s],
          [56 * s, 212 * s],
          [-26 * s, 276 * s],
        ],
        19 * s
      );

      // Fixed central anvil pedestal right where the two hawk beaks snap shut!
      colliders.push({
        id: 'hawk_bed',
        kind: 'obb',
        role: 'anvil',
        active: false,
        x: 0,
        y: 196 * s,
        angle: 0,
        hw: 130 * s,
        hh: 14 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        bolts: 4,
      });

      fixtures.push(
        { kind: 'bearing', layer: 'front', x1: -px, y1: py, radius: 19 * s, angle: spread },
        { kind: 'bearing', layer: 'front', x1: px, y1: py, radius: 19 * s, angle: -spread }
      );

      if (w > 0.97) {
        impacts.push({ x: 0, y: 170 * s, nx: 0, ny: -1, strength: 0.88 });
      }
      firstBallSpawn = { x: 0, y: 162 * s, vx: 8, vy: 20 };
      break;
    }

    case 'hook_crush': {
      // Two low-mounted S-shaped forged hooks sweeping tightly (1px clearance) over a bottom anvil bed AND through each other!
      const ang = t * 2.05;
      strokePower = 0.65 + 0.35 * Math.abs(Math.cos(ang * 2));
      const sep = 62 * s;
      const cy = 72 * s;

      fixtures.push({
        kind: 'housing',
        layer: 'back',
        x1: -sep - 22 * s,
        y1: cy,
        x2: sep + 22 * s,
        y2: cy,
        width: 22 * s,
      });

      const sPts: [number, number][] = [
        [-112 * s, -40 * s],
        [-52 * s, -54 * s],
        [0, 0],
        [52 * s, 54 * s],
        [112 * s, 40 * s],
      ];
      // Max radial tip = hypot(112, 40) + 16 = 119 + 16 = 135 => lowest y = 72 + 135 = 207!
      addCurvedHook(colliders, 'shook_L', -sep, cy, ang, sPts, 17 * s);
      addCurvedHook(colliders, 'shook_R', sep, cy, -ang + 0.55, sPts, 17 * s);

      // Solid sealed bottom striker rail + center vertical shear post right where both S-hooks cross!
      colliders.push(
        {
          id: 'shook_bed',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: cy + 126 * s,
          angle: 0,
          hw: 168 * s,
          hh: 28 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 6,
          label: 'CRUSH BED',
          crushEdge: 'top',
        },
        {
          id: 'shook_post_C',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: cy + 64 * s,
          angle: Math.PI * 0.5,
          hw: 42 * s,
          hh: 11 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 2,
          crushEdge: 'all',
        },
        {
          id: 'shook_post_L',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: -148 * s,
          y: cy + 68 * s,
          angle: 0.72,
          hw: 50 * s,
          hh: 12 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 2,
        },
        {
          id: 'shook_post_R',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 148 * s,
          y: cy + 68 * s,
          angle: -0.72,
          hw: 50 * s,
          hh: 12 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 2,
        }
      );

      fixtures.push(
        { kind: 'bearing', layer: 'front', x1: -sep, y1: cy, radius: 22 * s, angle: ang, label: 'S1' },
        { kind: 'bearing', layer: 'front', x1: sep, y1: cy, radius: 22 * s, angle: -ang, label: 'S2' }
      );

      // Spawn strictly ABOVE shook_bed top face (cy + 98 = 170)!
      firstBallSpawn = { x: -sep + 12 * s, y: cy + 80 * s, vx: 14, vy: 28 };
      break;
    }

    case 'corner_hooks': {
      // Four forged steel hooks sweeping tightly against the bottom/side flange & intersecting in center!
      const ang = t * 2.05;
      strokePower = 0.65 + 0.35 * Math.abs(Math.sin(ang * 2));
      const d = 96 * s;
      const corners: [number, number, number][] = [
        [-d, -d, 1],
        [d, -d, -1],
        [d, d, 1],
        [-d, d, -1],
      ];

      corners.forEach(([cx, cy, dir], i) => {
        const a = dir * ang + i * (Math.PI * 0.5);
        // Tip radius = hypot(104, 46) + 17 = 114 + 17 = 131 => lower hooks reach y = 96 + 131 = 227 (grazes curved flange flush!)
        addCurvedHook(
          colliders,
          `chook_${i}`,
          cx,
          cy,
          a,
          [
            [0, 0],
            [68 * s, 0],
            [102 * s, dir * 44 * s],
          ],
          17 * s
        );
        fixtures.push({
          kind: 'bearing',
          layer: 'front',
          x1: cx,
          y1: cy,
          radius: 19 * s,
          angle: a,
        });
      });

      // Fixed central diamond breaker post that all 4 hooks sweep close past!
      colliders.push({
        id: 'chook_post',
        kind: 'disc',
        role: 'pin',
        active: false,
        x: 0,
        y: 196 * s,
        angle: 0,
        hw: 18 * s,
        hh: 18 * s,
        r: 18 * s,
        vx: 0, vy: 0, omega: 0,
      });

      firstBallSpawn = { x: 42 * s, y: 182 * s, vx: -12, vy: 30 };
      break;
    }

    case 'big_press': {
      // One gigantic 500-ton full-width block press slamming ALL THE WAY flush to the arena floor & anvil lip!
      const w = pressWave(t * 0.52);
      strokePower = w;
      const headW = 368 * s;
      const headH = 126 * s;
      const topY = -172 * s;
      const floorTopY = 180 * s;
      const botY = floorTopY - headH * 0.5 + 1.5 * s; // touches floor flush!
      const hy = topY + (botY - topY) * w;

      fixtures.push(
        { kind: 'piston_rod', layer: 'back', x1: -92 * s, y1: -260 * s, x2: -92 * s, y2: hy - headH * 0.45, width: 38 * s },
        { kind: 'piston_rod', layer: 'back', x1: 92 * s, y1: -260 * s, x2: 92 * s, y2: hy - headH * 0.45, width: 38 * s },
        { kind: 'piston_rod', layer: 'back', x1: 0, y1: -260 * s, x2: 0, y2: hy - headH * 0.45, width: 52 * s },
        { kind: 'cylinder', layer: 'front', x1: 0, y1: -302 * s, x2: 0, y2: -190 * s, width: 146 * s, label: '500 TON' }
      );

      colliders.push(
        {
          id: 'big_floor_die',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: floorTopY + 18 * s,
          angle: 0,
          hw: 165 * s,
          hh: 18 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 6,
        },
        {
          id: 'big_block',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: 0,
          y: hy,
          angle: 0,
          hw: headW * 0.5,
          hh: headH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 8,
          label: 'TITAN 500T',
          crushEdge: 'bottom',
        }
      );

      if (w > 0.97) {
        impacts.push({ x: -115 * s, y: floorTopY, nx: -1, ny: -0.2, strength: 1.0 });
        impacts.push({ x: 115 * s, y: floorTopY, nx: 1, ny: -0.2, strength: 1.0 });
      }
      firstBallSpawn = { x: 0, y: floorTopY - 22 * s, vx: 16, vy: 20 };
      break;
    }

    case 'twin_sticks': {
      // Two counter-rotating scoop sticks sweeping 1px over the bottom hardened steel liner & catching balls against each other!
      const a1 = t * 2.15;
      const a2 = -t * 1.62 + 0.5;
      strokePower = 0.65 + 0.35 * Math.abs(Math.cos(a1 - a2));
      const cy = 62 * s;

      const stickPts = (len: number, dir: number): [number, number][] => [
        [-len, -dir * 28 * s],
        [-len * 0.72, 0],
        [len * 0.72, 0],
        [len, dir * 28 * s],
      ];

      addCurvedHook(colliders, 'stickA', -44 * s, cy, a1, stickPts(144 * s, 1), 17 * s);
      addCurvedHook(colliders, 'stickB', 44 * s, cy, a2, stickPts(144 * s, -1), 17 * s);

      colliders.push({
        id: 'stick_bed',
        kind: 'obb',
        role: 'anvil',
        active: false,
        x: 0,
        y: 196 * s,
        angle: 0,
        hw: 145 * s,
        hh: 14 * s,
        r: 0,
        vx: 0, vy: 0, omega: 0,
        bolts: 4,
      });

      fixtures.push(
        { kind: 'bearing', layer: 'front', x1: -44 * s, y1: cy, radius: 19 * s, angle: a1 },
        { kind: 'bearing', layer: 'front', x1: 44 * s, y1: cy, radius: 19 * s, angle: a2 }
      );

      firstBallSpawn = { x: -24 * s, y: 186 * s, vx: 12, vy: 30 };
      break;
    }

    case 'spinning_hooks': {
      const a1 = t * 1.9;
      const a2 = -t * 1.9 + 0.4;
      strokePower = 0.6 + 0.4 * Math.abs(Math.cos((a1 - a2) * 0.5));

      addCurvedHook(
        colliders,
        'spinH_1',
        0,
        0,
        a1,
        [
          [0, 0],
          [82 * s, -12 * s],
          [150 * s, 28 * s],
          [182 * s, 80 * s],
        ],
        16 * s
      );
      addCurvedHook(
        colliders,
        'spinH_2',
        0,
        0,
        a2,
        [
          [0, 0],
          [82 * s, 12 * s],
          [150 * s, -28 * s],
          [182 * s, -80 * s],
        ],
        16 * s
      );
      addCurvedHook(
        colliders,
        'spinH_1b',
        0,
        0,
        a1 + Math.PI,
        [
          [0, 0],
          [94 * s, 0],
          [166 * s, 46 * s],
        ],
        15 * s
      );

      fixtures.push({
        kind: 'bearing',
        layer: 'front',
        x1: 0,
        y1: 0,
        radius: 30 * s,
        angle: a1,
        label: 'COAX',
      });

      firstBallSpawn = { x: 24 * s, y: 176 * s, vx: -15, vy: 20 };
      break;
    }

    case 'beat_hooks': {
      // Two hooks mounted on synchronized meshing gears sweeping tightly against outer steel flange & meeting at center!
      const ang = t * 2.15;
      const sep = 76 * s;
      const cy = 86 * s;
      const teeth = 8;
      strokePower = 0.55 + 0.45 * Math.pow(Math.abs(Math.cos(ang)), 2);

      addGearColliders(colliders, fixtures, 'bgearL', -sep, cy, 34 * s, 15 * s, 14 * s, teeth, ang, 'G1');
      addGearColliders(colliders, fixtures, 'bgearR', sep, cy, 34 * s, 15 * s, 14 * s, teeth, -ang + Math.PI / teeth, 'G2');

      // Tip radius = 112 + 17 = 129 => sweeps straight down to y = 86 + 129 = 215 (flush against steel liner!)
      addCurvedHook(
        colliders,
        'bhook_L',
        -sep,
        cy,
        ang,
        [
          [0, 0],
          [66 * s, -36 * s],
          [112 * s, -4 * s],
        ],
        17 * s
      );
      addCurvedHook(
        colliders,
        'bhook_R',
        sep,
        cy,
        -ang + Math.PI,
        [
          [0, 0],
          [66 * s, 36 * s],
          [112 * s, 4 * s],
        ],
        17 * s
      );
      addCurvedHook(
        colliders,
        'bhook_Lb',
        -sep,
        cy,
        ang + Math.PI,
        [
          [0, 0],
          [104 * s, 18 * s],
        ],
        16 * s
      );
      addCurvedHook(
        colliders,
        'bhook_Rb',
        sep,
        cy,
        -ang,
        [
          [0, 0],
          [104 * s, -18 * s],
        ],
        16 * s
      );

      firstBallSpawn = { x: -sep + 10 * s, y: 186 * s, vx: 10, vy: 30 };
      break;
    }

    case 'beat_arms': {
      // Two heavy L-shaped robotic crusher arms meeting twice every revolution & sweeping tightly against a bottom anvil block!
      const ang = t * 2.25;
      const sep = 72 * s;
      const cy = 78 * s;
      strokePower = 0.55 + 0.45 * Math.pow(Math.abs(Math.cos(ang * 2)), 2);

      // Tip reach = hypot(90, 74) + 17 = 116 + 17 = 133 => y_max = 78 + 133 = 211 (1px from ring floor!)
      const lPts = (flip: number): [number, number][] => [
        [-90 * s, -flip * 74 * s],
        [-90 * s, 0],
        [90 * s, 0],
        [90 * s, flip * 74 * s],
      ];
      addCurvedHook(colliders, 'barm_L', -sep, cy, ang, lPts(1), 17 * s);
      addCurvedHook(colliders, 'barm_R', sep, cy, -ang, lPts(-1), 17 * s);

      colliders.push(
        {
          id: 'barm_bed',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: 196 * s,
          angle: 0,
          hw: 168 * s,
          hh: 26 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'bottom',
          bolts: 6,
          label: 'ARM BED',
          crushEdge: 'top',
        },
        {
          id: 'barm_post',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: 146 * s,
          angle: Math.PI * 0.5,
          hw: 28 * s,
          hh: 10 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 2,
        }
      );

      fixtures.push(
        { kind: 'bearing', layer: 'front', x1: -sep, y1: cy, radius: 22 * s, angle: ang, label: 'B1' },
        { kind: 'bearing', layer: 'front', x1: sep, y1: cy, radius: 22 * s, angle: -ang, label: 'B2' }
      );

      firstBallSpawn = { x: -sep + 12 * s, y: 152 * s, vx: 14, vy: 26 };
      break;
    }

    case 'wall_arms': {
      // Two massive wall-embedded pneumatic punching rams mounted low on slide rails, slamming flush against opposite strike plates!
      const wL = pressWave(t * 0.68);
      const wR = pressWave(t * 0.68 + 0.5);
      strokePower = Math.max(wL, wR);

      const armH = 66 * s;
      const armW = 114 * s;
      const yL = 112 * s;
      const yR = 26 * s;
      // Right anvil at x=166 (left face = 150); ram right face = xL + 57 => xL_max = 94 (flush crush!)
      const xL = -168 * s + 263 * s * wL;
      const xR = 168 * s - 263 * s * wR;

      fixtures.push(
        { kind: 'piston_rod', layer: 'back', x1: -265 * s, y1: yL, x2: xL, y2: yL, width: 32 * s },
        { kind: 'cylinder', layer: 'front', x1: -295 * s, y1: yL, x2: -195 * s, y2: yL, width: 64 * s, label: 'PN-1' },
        { kind: 'piston_rod', layer: 'back', x1: 265 * s, y1: yR, x2: xR, y2: yR, width: 32 * s },
        { kind: 'cylinder', layer: 'front', x1: 295 * s, y1: yR, x2: 195 * s, y2: yR, width: 64 * s, label: 'PN-2' }
      );

      colliders.push(
        // Flat lower deck bed directly beneath WA-1 so every gravity-dropped ball is strictly in the punch lane!
        {
          id: 'wall_bed',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 0,
          y: yL + armH * 0.5 + 22 * s,
          angle: 0,
          hw: 162 * s,
          hh: 22 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          bolts: 6,
          label: 'DECK BED',
        },
        {
          id: 'wall_anvil_R',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: 166 * s,
          y: yL,
          angle: 0,
          hw: 16 * s,
          hh: 46 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'left',
          bolts: 3,
          crushEdge: 'left',
        },
        {
          id: 'wall_anvil_L',
          kind: 'obb',
          role: 'anvil',
          active: false,
          x: -166 * s,
          y: yR,
          angle: 0,
          hw: 16 * s,
          hh: 46 * s,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'right',
          bolts: 3,
          crushEdge: 'right',
        },
        {
          id: 'wall_ram_L',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: xL,
          y: yL,
          angle: 0,
          hw: armW * 0.5,
          hh: armH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'right',
          bolts: 4,
          label: 'WA-1',
          crushEdge: 'right',
        },
        {
          id: 'wall_ram_R',
          kind: 'obb',
          role: 'ram',
          active: true,
          x: xR,
          y: yR,
          angle: 0,
          hw: armW * 0.5,
          hh: armH * 0.5,
          r: 0,
          vx: 0, vy: 0, omega: 0,
          stripes: 'left',
          bolts: 4,
          label: 'WA-2',
          crushEdge: 'left',
        }
      );

      if (wL > 0.97) impacts.push({ x: 148 * s, y: yL, nx: -1, ny: 0, strength: 0.9 });
      if (wR > 0.97) impacts.push({ x: -148 * s, y: yR, nx: 1, ny: 0, strength: 0.9 });
      firstBallSpawn = { x: 96 * s, y: yL + 10 * s, vx: 20, vy: 15 };
      break;
    }
  }

  return { colliders, fixtures, impacts, firstBallSpawn, strokePower };
}

function wrapAngleDiff(a: number): number {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function evaluateMachinePose(
  machineId: MachineId,
  machineTime: number,
  speedMultiplier: number,
  arenaRadius: number
): MachinePose {
  const pose = buildRawPose(machineId, machineTime, arenaRadius);
  if (speedMultiplier <= 0.0001) return pose;

  const eps = 0.002;
  const prev = buildRawPose(machineId, machineTime - eps, arenaRadius);
  const next = buildRawPose(machineId, machineTime + eps, arenaRadius);
  const inv2Dt = speedMultiplier / (2 * eps);

  for (let i = 0; i < pose.colliders.length; i++) {
    const c = pose.colliders[i];
    if (!c.active) continue;
    const p = prev.colliders[i];
    const n = next.colliders[i];
    if (p && n) {
      c.vx = (n.x - p.x) * inv2Dt;
      c.vy = (n.y - p.y) * inv2Dt;
      c.omega = wrapAngleDiff(n.angle - p.angle) * inv2Dt;
    }
  }

  return pose;
}
