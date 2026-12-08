import { IndustrialDecor, KinematicCollider, MachineFrame, SplitworksMachineId, Vec2 } from '../types/simulation';

const TWO_PI = Math.PI * 2;

function hydraulicStroke(phase: number): { pos: number; impact: number } {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.42) {
    const u = p / 0.42;
    const pos = Math.pow(u, 2.15);
    return { pos, impact: u > 0.94 ? (u - 0.94) / 0.06 : 0 };
  }
  if (p < 0.56) {
    return { pos: 1, impact: p < 0.46 ? 1 : 0 };
  }
  const u = (p - 0.56) / 0.44;
  return { pos: 0.5 + 0.5 * Math.cos(u * Math.PI), impact: 0 };
}

/** Sharp cam-lift & fast gravity drop wave for Stamp Mill & Trip Hammer */
function dropHammerWave(phase: number): { drop: number; impact: number } {
  // returns drop: 0 = raised high, 1 = slammed on anvil
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.58) {
    // Slow steady cam lift (1 -> 0)
    const u = p / 0.58;
    const smooth = u * (1.25 - 0.25 * u);
    return { drop: Math.max(0, 1 - smooth), impact: 0 };
  }
  if (p < 0.77) {
    // Free-fall slam acceleration (0 -> 1)
    const u = (p - 0.58) / 0.19;
    return { drop: Math.min(1, u * u), impact: u > 0.88 ? 1 : 0 };
  }
  if (p < 0.86) {
    // Micro bounce & dwell on anvil!
    const u = (p - 0.77) / 0.09;
    const bounce = Math.sin(u * Math.PI) * 0.04;
    return { drop: 1 - bounce, impact: u < 0.25 ? 0.85 : 0 };
  }
  return { drop: 1, impact: 0 };
}

function makeBox(
  id: string,
  groupId: number,
  x: number,
  y: number,
  hx: number,
  hy: number,
  angle: number,
  style: KinematicCollider['visual']['style'],
  isMoving = true,
  extra?: Partial<KinematicCollider['visual']>
): KinematicCollider {
  return {
    id,
    groupId,
    kind: 'box',
    isMoving,
    isCrusher: true,
    x,
    y,
    hx,
    hy,
    angle,
    vx: 0,
    vy: 0,
    omega: 0,
    visual: { style, bolts: true, bevel: 5, ...extra },
  };
}

function makePoly(
  id: string,
  groupId: number,
  x: number,
  y: number,
  angle: number,
  verts: Vec2[],
  style: KinematicCollider['visual']['style'],
  isMoving = true,
  extra?: Partial<KinematicCollider['visual']>
): KinematicCollider {
  return {
    id,
    groupId,
    kind: 'polygon',
    isMoving,
    isCrusher: true,
    x,
    y,
    angle,
    verts,
    vx: 0,
    vy: 0,
    omega: 0,
    visual: { style, bolts: false, ...extra },
  };
}

function makeCircle(
  id: string,
  groupId: number,
  x: number,
  y: number,
  r: number,
  style: KinematicCollider['visual']['style'],
  isMoving = true,
  extra?: Partial<KinematicCollider['visual']>
): KinematicCollider {
  return {
    id,
    groupId,
    kind: 'circle',
    isMoving,
    isCrusher: true,
    x,
    y,
    r,
    angle: 0,
    vx: 0,
    vy: 0,
    omega: 0,
    visual: { style, ...extra },
  };
}

export function buildSplitworksMachineFrame(
  machine: SplitworksMachineId,
  t: number,
  R: number,
  pressureNorm: number
): MachineFrame {
  const colliders: KinematicCollider[] = [];
  const backDecor: IndustrialDecor[] = [];
  const frontDecor: IndustrialDecor[] = [];
  let strokeImpact = 0;
  let cyclePhase = 0;

  switch (machine) {
    /* 1. HYDRAULIC PRESS (200-Ton vertical twin-column workshop press) */
    case 'hydraulic-press': {
      const freq = 0.56;
      const w = hydraulicStroke(t * freq);
      cyclePhase = (t * freq) % 1;
      strokeImpact = w.impact;

      const anvilY = R * 0.62;
      const anvilHY = 22;
      const ramHX = R * 0.62;
      const ramHY = 34;
      const openY = -R * 0.42;
      const closeY = anvilY - anvilHY - ramHY - 2.0; // tight 2px closure
      const ramY = openY + (closeY - openY) * w.pos;

      // Twin side machined tie-rod columns & return springs
      backDecor.push(
        { kind: 'frame-bracket', x: 0, y: -R * 0.86, w: R * 1.48, h: 28, layer: 'back', bolts: true, label: 'H-FRAME 200T' },
        { kind: 'guide-rod', x1: -R * 0.56, y1: -R * 0.9, x2: -R * 0.56, y2: anvilY, radius: 9, collarPos: (ramY + R * 0.9) / (anvilY + R * 0.9) },
        { kind: 'guide-rod', x1: R * 0.56, y1: -R * 0.9, x2: R * 0.56, y2: anvilY, radius: 9, collarPos: (ramY + R * 0.9) / (anvilY + R * 0.9) },
        { kind: 'spring-coil', x1: -R * 0.56, y1: -R * 0.72, x2: -R * 0.56, y2: ramY - ramHY, radius: 13, coils: 7 },
        { kind: 'spring-coil', x1: R * 0.56, y1: -R * 0.72, x2: R * 0.56, y2: ramY - ramHY, radius: 13, coils: 7 },
        {
          kind: 'hydraulic-cylinder',
          anchorX: 0,
          anchorY: -R * 1.06,
          tipX: 0,
          tipY: ramY - ramHY + 4,
          boreRadius: 36,
          rodRadius: 19,
          housingLen: R * 0.42,
          label: 'HP-200T',
          pressure: Math.min(1, w.pos * 0.8 + pressureNorm * 0.3),
          hoseSide: 1,
        },
        {
          kind: 'hose',
          x1: -34,
          y1: -R * 0.76,
          x2: -R * 0.82,
          y2: -R * 0.28 + w.pos * 26,
          sag: 36,
          thickness: 5.5,
        }
      );

      // Stepped heavy platen (group 1)
      colliders.push(
        makeBox('hp_ram', 1, 0, ramY, ramHX, ramHY, 0, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'bottom',
          label: 'PRESS 200T',
          recessSlot: true,
        }),
        makeBox('hp_cap', 1, 0, ramY - ramHY - 10, ramHX * 0.72, 11, 0, 'steel-plate', true, { bolts: true })
      );

      // Fixed hardened lower anvil pedestal (group 2)
      colliders.push(
        makeBox('hp_anvil', 2, 0, anvilY, R * 0.68, anvilHY, 0, 'anvil', false, {
          label: 'DIE BLOCK // HRC-62',
          bolts: true,
        }),
        // Sloped side guide ramps that funnel loose balls onto the anvil bed!
        makeBox('hp_ramp_l', 2, -R * 0.78, anvilY - 22, 34, 10, 0.52, 'guard', false, { bolts: false }),
        makeBox('hp_ramp_r', 2, R * 0.78, anvilY - 22, 34, 10, -0.52, 'guard', false, { bolts: false })
      );

      frontDecor.push({
        kind: 'pressure-gauge',
        x: 0,
        y: ramY - 2,
        radius: 20,
        value: Math.min(1, w.pos * 0.72 + pressureNorm * 0.42),
      });

      return { colliders, backDecor, frontDecor, machineName: 'HYDRAULIC PRESS // 200 TON', strokeImpact, cyclePhase };
    }

    /* 2. GEAR CRUSHER: True interlocking counter-rotating steel involute gears sweeping close to chamber! */
    case 'gear-crusher': {
      const teeth = 10;
      const pitchR = R * 0.44;
      const rootR = pitchR - 22;
      const outerR = pitchR + 22;
      // Tight meshing clearance so teeth genuinely pinch balls right through center AND sweep right past bottom anvil & walls!
      const cxOffset = pitchR + 1.0;
      const cy = R * 0.22;

      // True industrial auto-reversing twin-shaft shredder!
      // Pulls top balls DOWN into the meshing gear bite, and outer teeth scrape balls across lower cheek anvils!
      const omega = 2.05;
      const aL = t * omega;
      const aR = -t * omega + Math.PI / teeth;
      cyclePhase = (((t * omega) / TWO_PI) % 1 + 1) % 1;

      if (Math.abs(Math.sin(aL * teeth)) > 0.97) strokeImpact = 0.25;

      const toothHalfRoot = (Math.PI / teeth) * 0.44;
      const toothHalfTip = (Math.PI / teeth) * 0.22;

      backDecor.push(
        { kind: 'frame-bracket', x: 0, y: cy, w: cxOffset * 2 + 54, h: 42, layer: 'back', bolts: true, label: 'TWIN-SHAFT SHREDDER' },
        {
          kind: 'gear-wheel',
          cx: -cxOffset,
          cy,
          pitchRadius: pitchR,
          rootRadius: rootR,
          outerRadius: outerR,
          teeth,
          angle: aL,
          hubRadius: 30,
          holes: 5,
          toothHalfTip,
          toothHalfRoot,
          layer: 'main',
        },
        {
          kind: 'gear-wheel',
          cx: cxOffset,
          cy,
          pitchRadius: pitchR,
          rootRadius: rootR,
          outerRadius: outerR,
          teeth,
          angle: aR,
          hubRadius: 30,
          holes: 5,
          toothHalfTip,
          toothHalfRoot,
          layer: 'main',
        }
      );

      const addGearColliders = (prefix: string, groupId: number, gcx: number, gcy: number, baseAngle: number) => {
        colliders.push(makeCircle(`${prefix}_root`, groupId, gcx, gcy, rootR, 'gear-tooth', true, { hidden: true }));
        for (let i = 0; i < teeth; i++) {
          const ta = baseAngle + (i / teeth) * TWO_PI;
          const localVerts: Vec2[] = [
            { x: Math.cos(-toothHalfRoot) * (rootR - 3), y: Math.sin(-toothHalfRoot) * (rootR - 3) },
            { x: Math.cos(-toothHalfTip) * outerR, y: Math.sin(-toothHalfTip) * outerR },
            { x: Math.cos(toothHalfTip) * outerR, y: Math.sin(toothHalfTip) * outerR },
            { x: Math.cos(toothHalfRoot) * (rootR - 3), y: Math.sin(toothHalfRoot) * (rootR - 3) },
          ];
          colliders.push(makePoly(`${prefix}_t_${i}`, groupId, gcx, gcy, ta, localVerts, 'gear-tooth', true, { hidden: true }));
        }
      };

      addGearColliders('gc_l', 1, -cxOffset, cy, aL);
      addGearColliders('gc_r', 2, cxOffset, cy, aR);

      // Tight 2.5px breaker bar directly below tooth sweep + curved cheek wiper pins so every tooth revolution pinches balls cleanly!
      const anvilHY = 14;
      const anvilY = cy + outerR + anvilHY + 1.5;
      colliders.push(
        makeBox('gc_saddle', 3, 0, anvilY, R * 0.82, anvilHY, 0, 'anvil', false, { bolts: true, label: 'BREAKER BAR' }),
        makeBox('gc_cheek_l', 4, -cxOffset - outerR * 0.76, cy + outerR * 0.56, 36, 12, 0.78, 'anvil', false),
        makeBox('gc_cheek_r', 5, cxOffset + outerR * 0.76, cy + outerR * 0.56, 36, 12, -0.78, 'anvil', false),
        makeCircle('gc_pin_c', 6, 0, cy + outerR * 0.74, 13, 'pin-stop', false),
        makeBox('gc_hop_l', 8, -R * 0.76, -R * 0.28, 48, 10, 0.82, 'guard', false, { hazardStripe: true, hazardEdge: 'top' }),
        makeBox('gc_hop_r', 9, R * 0.76, -R * 0.28, 48, 10, -0.82, 'guard', false, { hazardStripe: true, hazardEdge: 'top' })
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: -cxOffset, y: cy, radius: 28, angle: aL, bolts: 6, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: cxOffset, y: cy, radius: 28, angle: aR, bolts: 6, capStyle: 'keyed' },
        { kind: 'pressure-gauge', x: 0, y: -R * 0.72, radius: 17, value: Math.min(1, 0.35 + pressureNorm * 0.65) }
      );

      return { colliders, backDecor, frontDecor, machineName: 'GEAR CRUSHER // İKİZ DİŞLİ ÖĞÜTÜCÜ', strokeImpact, cyclePhase };
    }

    /* 3. V-TWIN ENGINE: Cutaway 2-cylinder 90° V-twin reciprocating crankshaft + conrods + pistons */
    case 'v-twin-engine': {
      const omega = 4.2; // lively industrial RPM
      const theta = t * omega;
      cyclePhase = ((theta / TWO_PI) % 1 + 1) % 1;

      const crankX = 0;
      const crankY = R * 0.36;
      const crankR = R * 0.22;
      const conrodLen = R * 0.54;
      const pinX = crankX + Math.cos(theta) * crankR;
      const pinY = crankY + Math.sin(theta) * crankR;

      const banks = [
        { id: 'l', axisAngle: -Math.PI * 0.74, groupPiston: 1, groupHead: 10 },
        { id: 'r', axisAngle: -Math.PI * 0.26, groupPiston: 2, groupHead: 11 },
      ];

      // Crankcase back gear & flywheel
      backDecor.push(
        {
          kind: 'gear-wheel',
          cx: crankX,
          cy: crankY,
          pitchRadius: crankR + 22,
          rootRadius: crankR + 15,
          outerRadius: crankR + 28,
          teeth: 18,
          angle: theta,
          hubRadius: 18,
          holes: 4,
          toothHalfTip: 0.05,
          toothHalfRoot: 0.09,
          layer: 'back',
        }
      );

      const boreHalf = R * 0.2;
      const pistonH = 22;
      const headDist = crankR + conrodLen + pistonH + 3; // piston reaches TDC right against cylinder head!

      for (const b of banks) {
        const ux = Math.cos(b.axisAngle);
        const uy = Math.sin(b.axisAngle);
        const px = -uy;
        const py = ux;

        // Exact slider-crank projection along cylinder axis
        const relX = pinX - crankX;
        const relY = pinY - crankY;
        const proj = relX * ux + relY * uy;
        const perp = relX * px + relY * py;
        const s = proj + Math.sqrt(Math.max(100, conrodLen * conrodLen - perp * perp));

        const wristX = crankX + ux * s;
        const wristY = crankY + uy * s;

        if (s > crankR + conrodLen - 4) {
          strokeImpact = Math.max(strokeImpact, 0.85);
        }

        // Open cutaway cylinder sleeve rails in back
        const sleeveStart = crankR + conrodLen * 0.38;
        const sleeveEnd = headDist + 8;
        const sleeveMid = (sleeveStart + sleeveEnd) * 0.5;
        const sleeveHalfLen = (sleeveEnd - sleeveStart) * 0.5;

        backDecor.push(
          {
            kind: 'frame-bracket',
            x: crankX + ux * sleeveMid,
            y: crankY + uy * sleeveMid,
            w: sleeveHalfLen * 2,
            h: boreHalf * 2 + 12,
            angle: b.axisAngle,
            layer: 'back',
            bolts: false,
          },
          {
            kind: 'connecting-rod',
            x1: pinX,
            y1: pinY,
            x2: wristX,
            y2: wristY,
            width1: 14,
            width2: 10,
          }
        );

        // Moving Piston Crown (distinct groupId)
        colliders.push(
          makeBox(`vt_p_${b.id}`, b.groupPiston, wristX, wristY, pistonH, boreHalf - 2, b.axisAngle, 'ram-head', true, {
            hazardStripe: true,
            hazardEdge: 'right',
            recessSlot: true,
          })
        );

        // Cylinder Head Block (TDC anvil!)
        const hx = crankX + ux * (headDist + 14);
        const hy = crankY + uy * (headDist + 14);
        colliders.push(
          makeBox(`vt_head_${b.id}`, b.groupHead, hx, hy, 15, boreHalf + 14, b.axisAngle, 'anvil', false, {
            bolts: true,
            label: b.id === 'l' ? 'CYL-1' : 'CYL-2',
          })
        );

        // Outer side finned cylinder wall (leave slight feed gap on inner side so balls fall in easily!)
        const sideSign = b.id === 'l' ? -1 : 1;
        colliders.push(
          makeBox(
            `vt_wall_${b.id}`,
            b.groupHead,
            crankX + ux * (sleeveMid + 6) + px * sideSign * (boreHalf + 9),
            crankY + uy * (sleeveMid + 6) + py * sideSign * (boreHalf + 9),
            sleeveHalfLen * 0.72,
            8,
            b.axisAngle,
            'cylinder-wall',
            false
          )
        );

        frontDecor.push({ kind: 'bearing-pivot', x: wristX, y: wristY, radius: 9, angle: 0, capStyle: 'hex' });
      }

      // Rotating heavy crankshaft counterweight hammer in bottom sump! (crushes bottom balls against floor!)
      const cwAngle = theta + Math.PI;
      const cwX = crankX + Math.cos(cwAngle) * (crankR * 1.35);
      const cwY = crankY + Math.sin(cwAngle) * (crankR * 1.35);
      colliders.push(
        makeBox('vt_cw', 3, cwX, cwY, 26, 36, cwAngle, 'hammer-head', true, { bolts: true }),
        makeBox('vt_sump', 12, 0, crankY + crankR * 1.35 + 42, R * 0.42, 14, 0, 'anvil', false)
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: crankX, y: crankY, radius: 22, angle: theta, bolts: 6, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: pinX, y: pinY, radius: 12, angle: theta, capStyle: 'grease' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'V-TWIN ENGINE // 90° KESİT MOTOR', strokeImpact, cyclePhase };
    }

    /* 4. STAMP MILL: Overhead rotating camshaft driving 4 sequential heavy iron drop stamps */
    case 'stamp-mill': {
      const freq = 0.62;
      cyclePhase = (t * freq) % 1;
      const count = 4;
      const firingOffsets = [0, 0.5, 0.25, 0.75]; // authentic 1-3-2-4 foundry sequence!
      const span = R * 1.24;
      const colSpacing = span / (count - 1);
      const camY = -R * 0.56;
      const anvilY = R * 0.6;
      const anvilHY = 22;
      const stampHX = colSpacing * 0.42;
      const stampHY = 28;
      const topLiftY = -R * 0.14;
      const bottomSlamY = anvilY - anvilHY - stampHY - 2;

      backDecor.push(
        { kind: 'frame-bracket', x: 0, y: camY, w: R * 1.72, h: 20, layer: 'back', bolts: true, label: 'CAMSHAFT DRIVE' },
        { kind: 'frame-bracket', x: 0, y: -R * 0.34, w: R * 1.66, h: 16, layer: 'back', bolts: true }
      );

      for (let i = 0; i < count; i++) {
        const sx = -span * 0.5 + i * colSpacing;
        const ph = t * freq + firingOffsets[i];
        const dw = dropHammerWave(ph);
        strokeImpact = Math.max(strokeImpact, dw.impact);

        const sy = topLiftY + (bottomSlamY - topLiftY) * dw.drop;
        const camAngle = ph * TWO_PI;

        backDecor.push(
          { kind: 'guide-rod', x1: sx, y1: -R * 0.88, x2: sx, y2: sy - stampHY, radius: 6.5 },
          { kind: 'spring-coil', x1: sx, y1: -R * 0.3, x2: sx, y2: sy - stampHY, radius: 11, coils: 6 },
          { kind: 'cam-lobe', cx: sx, cy: camY, baseRadius: 15, lift: 14, angle: camAngle, lobes: 1 }
        );

        colliders.push(
          makeBox(`sm_head_${i}`, i + 1, sx, sy, stampHX, stampHY, 0, 'hammer-head', true, {
            hazardStripe: true,
            hazardEdge: 'bottom',
            label: `S${i + 1}`,
          })
        );

        frontDecor.push({ kind: 'bearing-pivot', x: sx, y: camY, radius: 8, angle: camAngle, capStyle: 'keyed' });
      }

      // Massive multi-bolted anvil bed (group 10)
      colliders.push(
        makeBox('sm_anvil', 10, 0, anvilY, R * 0.8, anvilHY, 0, 'anvil', false, {
          bolts: true,
          label: 'CAST IRON ANVIL BED',
        })
      );

      return { colliders, backDecor, frontDecor, machineName: 'STAMP MILL // 4 TOKMAKLI ŞAHMERDAN', strokeImpact, cyclePhase };
    }

    /* 5. GIANT PAIR OF SCISSORS: Viral twin-blade heavy industrial forged shears resting cleanly on the chamber floor */
    case 'giant-scissors': {
      const freq = 0.64;
      const w = hydraulicStroke(t * freq);
      cyclePhase = (t * freq) % 1;
      strokeImpact = w.impact;

      const pivX = -R * 0.42;
      const pivY = R * 0.26;
      // Forged industrial alligator shear: top jaw bites flat across horizontal bottom blade up to the right ring wall!
      const aTop = -1.04 * (1 - w.pos) + 0.03 * w.pos;
      const aBot = 0.16 * (1 - w.pos) - 0.02 * w.pos;
      const bladeLen = R * 1.36;
      const bladeW = 30;

      backDecor.push({
        kind: 'frame-bracket',
        x: -R * 0.72,
        y: pivY,
        w: R * 0.56,
        h: 30,
        layer: 'back',
        bolts: true,
      });

      frontDecor.push(
        { kind: 'scissor-blade', pivotX: pivX, pivotY: pivY, angle: aTop, length: bladeLen, width: bladeW, side: -1, handleLen: R * 0.44 },
        { kind: 'scissor-blade', pivotX: pivX, pivotY: pivY, angle: aBot, length: bladeLen, width: bladeW, side: 1, handleLen: R * 0.44 },
        { kind: 'bearing-pivot', x: pivX, y: pivY, radius: 22, angle: (aTop + aBot) * 0.5, bolts: 6, capStyle: 'hex' }
      );

      // Exact tapered convex polygon blade colliders meeting flush along y = 0!
      const topVerts: Vec2[] = [
        { x: -12, y: -bladeW },
        { x: bladeLen * 0.76, y: -bladeW * 0.84 },
        { x: bladeLen, y: -2 },
        { x: -12, y: 1 },
      ];
      const botVerts: Vec2[] = [
        { x: -12, y: -1 },
        { x: bladeLen, y: 2 },
        { x: bladeLen * 0.76, y: bladeW * 0.84 },
        { x: -12, y: bladeW },
      ];

      colliders.push(
        makePoly('gs_top', 1, pivX, pivY, aTop, topVerts, 'blade', true, { hidden: true }),
        makePoly('gs_bot', 2, pivX, pivY, aBot, botVerts, 'blade', true, { hidden: true }),
        makeBox('gs_htop', 1, pivX - Math.cos(aTop) * 56, pivY - Math.sin(aTop) * 56, 48, 13, aTop, 'beam', true, { hidden: true }),
        makeBox('gs_hbot', 2, pivX - Math.cos(aBot) * 56, pivY - Math.sin(aBot) * 56, 48, 13, aBot, 'beam', true, { hidden: true }),
        // Sloped shear bed right under bottom blade (bottom blade sweeps flush at open angle!)
        makeBox('gs_bed', 5, R * 0.08, R * 0.66, R * 0.76, 18, 0.22, 'anvil', false, { bolts: true, label: 'SHEAR BED' }),
        // Left shear rear block closes off dead corner behind the pivot so every ball feeds strictly into the giant scissor blades!
        makeBox('gs_left_block', 6, -R * 0.68, R * 0.34, 48, 56, 0.18, 'anvil', false, { bolts: true, label: 'STOP' }),
        // Upper right guide plate steering high-bouncing balls right down into the open scissor V-jaws
        makeBox('gs_guide', 7, R * 0.66, -R * 0.38, 52, 11, -0.68, 'guard', false, { bolts: true }),
        // Upper left chute bouncing balls right past the pivot onto the bottom blade!
        makeBox('gs_guide_l', 8, -R * 0.68, -R * 0.28, 48, 11, 0.72, 'guard', false, { bolts: true })
      );

      return { colliders, backDecor, frontDecor, machineName: 'GIANT SCISSORS // DEV SANAYİ MAKASI', strokeImpact, cyclePhase };
    }

    /* 6. GIANT TRIP HAMMER: Rotating 4-lobe cam wheel lifting a heavy pivoted forge hammer beam onto flat bed anvil */
    case 'trip-hammer': {
      const freq = 0.66;
      const ph = t * freq + 0.52; // starts RAISED OPEN so ball drops directly onto the forged anvil!
      cyclePhase = ph % 1;
      const dw = dropHammerWave(ph);
      strokeImpact = dw.impact;

      const pivX = -R * 0.16;
      const pivY = R * 0.28;
      // Raises to -0.78 rad -> slams DEAD FLAT horizontally at angle = 0.0 rad directly onto the level forged anvil!
      const angle = -0.78 * (1 - dw.drop);

      const camX = -R * 0.64;
      const camY = R * 0.48;
      const camAngle = (ph * TWO_PI) / 4;

      const beamLeft = R * 0.56;
      const beamRight = R * 0.92;
      const headDist = R * 0.56;
      const headHX = 62;
      const headHY = 32;
      const headOffY = 24;
      const headX = pivX + Math.cos(angle) * headDist - Math.sin(angle) * headOffY;
      const headY = pivY + Math.sin(angle) * headDist + Math.cos(angle) * headOffY;

      backDecor.push(
        { kind: 'frame-bracket', x: pivX, y: pivY + R * 0.28, w: 46, h: R * 0.56, layer: 'back', bolts: true, label: 'FULCRUM' },
        { kind: 'cam-lobe', cx: camX, cy: camY, baseRadius: 34, lift: 24, angle: camAngle, lobes: 4 },
        {
          kind: 'gear-wheel',
          cx: camX,
          cy: camY,
          pitchRadius: 50,
          rootRadius: 42,
          outerRadius: 58,
          teeth: 12,
          angle: camAngle,
          hubRadius: 16,
          holes: 4,
          toothHalfTip: 0.07,
          toothHalfRoot: 0.12,
          layer: 'back',
        }
      );

      // Pivoted forge beam + heavy wide drop hammer head (group 1)
      const midOffset = (beamRight - beamLeft) * 0.5;
      colliders.push(
        makeBox(
          'th_beam',
          1,
          pivX + Math.cos(angle) * midOffset,
          pivY + Math.sin(angle) * midOffset,
          (beamLeft + beamRight) * 0.5,
          15,
          angle,
          'beam',
          true,
          { bolts: true, label: 'FORGE BEAM' }
        ),
        makeBox('th_head', 1, headX, headY, headHX, headHY, angle, 'hammer-head', true, {
          hazardStripe: true,
          hazardEdge: 'bottom',
          label: '3.5T',
        })
      );

      // Wide level hardened blacksmith anvil + slight pitched side lips keeping balls right under the 3.5T drop hammer!
      const anvilTopY = pivY + headOffY + headHY + 1.5;
      const anvilHY = 24;
      colliders.push(
        makeBox('th_anvil', 2, R * 0.24, anvilTopY + anvilHY, R * 0.66, anvilHY, 0, 'anvil', false, {
          bolts: true,
          label: 'FORGE ANVIL',
        }),
        // Left angled cam chute funnels left balls under the dropping hammer tail AND rolls them onto the anvil!
        makeBox('th_ramp_l', 2, -R * 0.58, R * 0.56, 68, 14, 0.42, 'anvil', false, { bolts: true }),
        // Upper right roof deflector sends high rebounds straight back onto the flat anvil
        makeBox('th_roof_l', 4, -R * 0.58, -R * 0.46, 56, 10, 0.62, 'guard', false, { bolts: false })
      );

      // Cam wheel tail striker (group 3)
      colliders.push(makeCircle('th_cam', 3, camX, camY, 44, 'anvil', true, { hidden: true }));

      frontDecor.push(
        { kind: 'bearing-pivot', x: pivX, y: pivY, radius: 24, angle, bolts: 6, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: camX, y: camY, radius: 18, angle: camAngle, bolts: 4, capStyle: 'hex' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'TRIP HAMMER // KAMLI DÖVME ÇEKİÇ', strokeImpact, cyclePhase };
    }

    /* 7. GIANT METRONOME: Heavy oscillating counterweight pendulum sweeping all the way down against twin sloped bumper anvils */
    case 'giant-metronome': {
      const freq = 0.54;
      const ph = t * freq;
      cyclePhase = ph % 1;
      const raw = Math.sin(ph * TWO_PI);
      const shaped = Math.sign(raw) * Math.pow(Math.abs(raw), 0.72);
      const maxSwing = 1.24; // wide sweep nearly down to horizontal bed!
      const angle = shaped * maxSwing;

      if (Math.abs(shaped) > 0.985) strokeImpact = 0.9;

      const pivX = 0;
      const pivY = R * 0.62;
      const armLen = R * 1.18;
      const headX = pivX + Math.sin(angle) * armLen;
      const headY = pivY - Math.cos(angle) * armLen;
      const midX = pivX + Math.sin(angle) * (armLen * 0.5);
      const midY = pivY - Math.cos(angle) * (armLen * 0.5);

      const weightDist = armLen * 0.66;
      const wx = pivX + Math.sin(angle) * weightDist;
      const wy = pivY - Math.cos(angle) * weightDist;

      // Twin full-length sloped lower shock-absorbing anvil beds hugging the EXACT maxSwing angle!
      // Gravity funnels ALL balls naturally straight onto these two angled beds right where the pendulum slams!
      const addStop = (side: -1 | 1, gid: number) => {
        const sa = side * maxSwing;
        const dist = armLen * 0.52;
        const armHalfW = 24;
        const stopHalfW = 18;
        const nx = side * Math.cos(sa); // outward perpendicular from tilted arm
        const ny = side * Math.sin(sa);
        const sx = pivX + Math.sin(sa) * dist + nx * (armHalfW + stopHalfW + 1.5);
        const sy = pivY - Math.cos(sa) * dist + ny * (armHalfW + stopHalfW + 1.5);
        backDecor.push({ kind: 'spring-coil', x1: sx, y1: sy, x2: sx + nx * 36, y2: sy + ny * 36, radius: 13, coils: 5 });
        colliders.push(
          makeBox(`gm_stop_${side}`, gid, sx, sy, stopHalfW, armLen * 0.44, sa, 'anvil', false, {
            hazardStripe: true,
            hazardEdge: side === -1 ? 'right' : 'left',
            bolts: true,
          })
        );
      };
      addStop(-1, 2);
      addStop(1, 3);

      backDecor.push({ kind: 'frame-bracket', x: pivX, y: pivY + 24, w: R * 0.78, h: 38, layer: 'back', bolts: true, label: 'METRO-DRIVE' });

      // Heavy pendulum shaft + massive flanged counterweight slamming flush onto both angled beds!
      colliders.push(
        makeBox('gm_arm', 1, midX, midY, 20, armLen * 0.5, angle, 'beam', true, { recessSlot: true }),
        makeBox('gm_weight', 1, wx, wy, 25, 58, angle, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'both',
          label: '1.8T',
        }),
        makeCircle('gm_tip', 1, headX, headY, 22, 'hammer-head', true)
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: pivX, y: pivY, radius: 28, angle, bolts: 6, capStyle: 'keyed' },
        { kind: 'pressure-gauge', x: pivX, y: pivY + 46, radius: 15, value: Math.abs(shaped) * 0.7 + pressureNorm * 0.3 }
      );

      return { colliders, backDecor, frontDecor, machineName: 'GIANT METRONOME // AĞIR SARKAÇ', strokeImpact, cyclePhase };
    }

    /* 8. GUILLOTINE: High-mass angled industrial steel blade translating cleanly with real swept velocity onto die table */
    case 'guillotine': {
      const freq = 0.62;
      const ph = t * freq + 0.52; // starts RAISED OPEN at t=0 so the ball lands directly on the lower die table!
      cyclePhase = ph % 1;
      const dw = dropHammerWave(ph);
      strokeImpact = dw.impact;

      const bladeHalfW = R * 0.64;
      const bladeHY = 34;
      const dieY = R * 0.62;
      const dieHY = 22;
      const bevelSlope = 0.14 * (1 - dw.drop * 0.96); // Dramatic angled drop -> levels dead-flush at shear impact!
      const openY = -R * 0.52;
      const closeY = dieY - dieHY - bladeHY - 1.5; // exact 1.5px shear gap!
      const bladeCY = openY + (closeY - openY) * dw.drop;

      backDecor.push(
        { kind: 'frame-bracket', x: 0, y: -R * 0.86, w: R * 1.56, h: 28, layer: 'back', bolts: true, label: 'SHEAR-G400' },
        { kind: 'guide-rod', x1: -bladeHalfW - 14, y1: -R * 0.88, x2: -bladeHalfW - 14, y2: dieY + 12, radius: 11 },
        { kind: 'guide-rod', x1: bladeHalfW + 14, y1: -R * 0.88, x2: bladeHalfW + 14, y2: dieY + 12, radius: 11 },
        {
          kind: 'hydraulic-cylinder',
          anchorX: -R * 0.34,
          anchorY: -R * 1.04,
          tipX: -R * 0.34,
          tipY: bladeCY - bladeHY + 4,
          boreRadius: 20,
          rodRadius: 10,
          housingLen: R * 0.3,
          pressure: dw.drop,
          hoseSide: -1,
        },
        {
          kind: 'hydraulic-cylinder',
          anchorX: R * 0.34,
          anchorY: -R * 1.04,
          tipX: R * 0.34,
          tipY: bladeCY - bladeHY + 4,
          boreRadius: 20,
          rodRadius: 10,
          housingLen: R * 0.3,
          pressure: dw.drop,
          hoseSide: 1,
        }
      );

      // Rigid angled forged steel blade translating via c.y & rotating via c.angle for EXACT swept physics velocity!
      const localBladeVerts: Vec2[] = [
        { x: -bladeHalfW, y: -bladeHY },
        { x: bladeHalfW, y: -bladeHY },
        { x: bladeHalfW, y: bladeHY - 12 * (1 - dw.drop) },
        { x: -bladeHalfW, y: bladeHY },
      ];
      colliders.push(
        makePoly('gu_blade', 1, 0, bladeCY, -bevelSlope, localBladeVerts, 'blade', true, {
          hazardStripe: true,
          hazardEdge: 'top',
          bolts: true,
          label: 'SHEAR BLADE',
        })
      );

      // Bolted heavy lower die block + angled side feeder ramps (group 2)
      colliders.push(
        makeBox('gu_die', 2, 0, dieY, bladeHalfW + 24, dieHY, 0, 'anvil', false, {
          bolts: true,
          label: 'LOWER DIE TABLE',
        }),
        makeBox('gu_post_l', 3, -bladeHalfW - 22, -R * 0.08, 12, R * 0.66, 0, 'guard', false, { bolts: true }),
        makeBox('gu_post_r', 4, bladeHalfW + 22, -R * 0.08, 12, R * 0.66, 0, 'guard', false, { bolts: true })
      );

      frontDecor.push({
        kind: 'pressure-gauge',
        x: 0,
        y: bladeCY - 4,
        radius: 16,
        value: Math.min(1, dw.drop * 0.85 + pressureNorm * 0.3),
      });

      return { colliders, backDecor, frontDecor, machineName: 'GUILLOTINE // AÇILI SANAYİ GİYOTİNİ', strokeImpact, cyclePhase };
    }
  }
}

export function getSplitworksCaption(machine: SplitworksMachineId, targetCount: number): { caption: string; ytTitle: string } {
  const hooks: Record<SplitworksMachineId, string> = {
    'hydraulic-press': `200 tonluk hidrolik pres durmazsa ${targetCount.toLocaleString('tr-TR')} topa ulaşır mı?`,
    'gear-crusher': `İkiz dişli öğütücü halkayı ${targetCount.toLocaleString('tr-TR')} toptan önce patlatır mı?`,
    'v-twin-engine': `V-Twin motor pistonları ${targetCount.toLocaleString('tr-TR')} topa dayanabilecek mi?`,
    'stamp-mill': `4 tokmaklı şahmerdan altında ${targetCount.toLocaleString('tr-TR')} top sığar mı?`,
    'giant-scissors': `Dev sanayi makası halkayı kaç topta patlatacak? Hedef: ${targetCount.toLocaleString('tr-TR')}`,
    'trip-hammer': `Kamlı dövme çekiç ${targetCount.toLocaleString('tr-TR')} topa ulaşabilecek mi?`,
    'giant-metronome': `Dev metronom durmadan ezerse halka ${targetCount.toLocaleString('tr-TR')} topu tutar mı?`,
    'guillotine': `Sanayi giyotini ${targetCount.toLocaleString('tr-TR')} toptan önce platformu patlatır mı?`,
  };
  const base = hooks[machine];
  return {
    caption: `${base} 💥 #oddlysatisfying #satisfying #physics #simulation #fiziksimülasyonu`,
    ytTitle: `${base} #shorts #satisfying #physics`,
  };
}
