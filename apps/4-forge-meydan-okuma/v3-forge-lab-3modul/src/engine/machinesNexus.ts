import { IndustrialDecor, KinematicCollider, MachineFrame, NexusMachineId, Vec2 } from '../types/simulation';

const TWO_PI = Math.PI * 2;

/** Crisp industrial stroke curve: quick hydraulic retract, accelerating slam, brief dwell at bottom dead center */
function pressWave(phase: number): { pos: number; vel: number; impact: number } {
  // phase in [0, 1) -> pos 0 (open) to 1 (closed/slammed)
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.44) {
    // Closing acceleration (ease-in cubic/quad mix)
    const u = p / 0.44;
    const pos = u * u * (2.2 - 1.2 * u);
    const vel = (u * (4.4 - 3.6 * u)) / 0.44;
    return { pos: Math.min(1, pos), vel, impact: u > 0.94 ? (u - 0.94) / 0.06 : 0 };
  }
  if (p < 0.56) {
    // Peak dwell (crushing hold!)
    return { pos: 1, vel: 0, impact: p < 0.48 ? 1 : 0 };
  }
  // Retract (smooth hydraulic return)
  const u = (p - 0.56) / 0.44;
  const s = 0.5 + 0.5 * Math.cos(u * Math.PI);
  const vel = (-0.5 * Math.PI * Math.sin(u * Math.PI)) / 0.44;
  return { pos: s, vel, impact: 0 };
}

function makeCapsule(
  id: string,
  groupId: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r: number,
  style: KinematicCollider['visual']['style'],
  isMoving = true,
  extra?: Partial<KinematicCollider['visual']>
): KinematicCollider {
  return {
    id,
    groupId,
    kind: 'capsule',
    isMoving,
    isCrusher: true,
    x: (ax + bx) * 0.5,
    y: (ay + by) * 0.5,
    angle: Math.atan2(by - ay, bx - ax),
    vx: 0,
    vy: 0,
    omega: 0,
    ax,
    ay,
    bx,
    by,
    r,
    visual: { style, bolts: false, ...extra },
  };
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

function makeCircle(
  id: string,
  groupId: number,
  x: number,
  y: number,
  r: number,
  style: KinematicCollider['visual']['style'],
  isMoving = false,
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

/** Rotates local polyline points into world space and emits connected capsule colliders + sleek solid hook decor */
function addCurvedHook(
  colliders: KinematicCollider[],
  frontDecor: IndustrialDecor[],
  idPrefix: string,
  groupId: number,
  cx: number,
  cy: number,
  angle: number,
  localPts: Vec2[],
  thickness: number
): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const world: Vec2[] = localPts.map((p) => ({
    x: cx + p.x * c - p.y * s,
    y: cy + p.x * s + p.y * c,
  }));

  for (let i = 0; i < world.length - 1; i++) {
    const a = world[i];
    const b = world[i + 1];
    colliders.push(
      makeCapsule(`${idPrefix}_seg_${i}`, groupId, a.x, a.y, b.x, b.y, thickness, 'hook-arm', true, {
        hidden: true,
      })
    );
  }

  frontDecor.push({
    kind: 'hook-body',
    cx,
    cy,
    angle,
    points: localPts,
    thickness,
  });
}

export function buildNexusMachineFrame(
  machine: NexusMachineId,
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
    /* 1. C-PRESS: Two opposing horizontal heavy hydraulic rams inside a steel C-frame slamming at center */
    case 'c-press': {
      const freq = 0.56;
      const w = pressWave(t * freq);
      cyclePhase = (t * freq) % 1;
      strokeImpact = w.impact;

      const plateHX = R * 0.14;
      const plateHY = R * 0.44;
      const yOffset = R * 0.14; // slightly low so gravity drops balls right between the jaws!
      const openX = R * 0.66;
      const closeX = plateHX + 1.5; // closes to 3px gap at center!
      const px = openX + (closeX - openX) * w.pos;

      // Also tilt lower funnel ledges softly to keep balls dropping into the crush zone
      backDecor.push(
        { kind: 'frame-bracket', x: 0, y: yOffset, w: R * 1.92, h: R * 0.24, layer: 'back', bolts: true },
        { kind: 'guide-rod', x1: -R * 0.94, y1: yOffset - plateHY * 0.72, x2: R * 0.94, y2: yOffset - plateHY * 0.72, radius: 5.5 },
        { kind: 'guide-rod', x1: -R * 0.94, y1: yOffset + plateHY * 0.72, x2: R * 0.94, y2: yOffset + plateHY * 0.72, radius: 5.5 },
        {
          kind: 'hydraulic-cylinder',
          anchorX: -R * 1.02,
          anchorY: yOffset,
          tipX: -px - plateHX + 6,
          tipY: yOffset,
          boreRadius: 24,
          rodRadius: 12,
          housingLen: R * 0.36,
          label: 'HYD-L',
          pressure: w.pos * 0.7 + pressureNorm * 0.3,
          hoseSide: -1,
        },
        {
          kind: 'hydraulic-cylinder',
          anchorX: R * 1.02,
          anchorY: yOffset,
          tipX: px + plateHX - 6,
          tipY: yOffset,
          boreRadius: 24,
          rodRadius: 12,
          housingLen: R * 0.36,
          label: 'HYD-R',
          pressure: w.pos * 0.7 + pressureNorm * 0.3,
          hoseSide: 1,
        }
      );

      // Left & Right crushing ram heads (distinct groupIds!)
      colliders.push(
        makeBox('c_left', 1, -px, yOffset, plateHX, plateHY, 0, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'right',
          label: 'L-120T',
          recessSlot: true,
        }),
        makeBox('c_right', 2, px, yOffset, plateHX, plateHY, 0, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'left',
          label: 'R-120T',
          recessSlot: true,
        })
      );

      // Center lower catcher anvil bar so balls also get crushed vertically/in-pocket
      colliders.push(
        makeBox('c_floor', 3, 0, yOffset + plateHY + 20, R * 0.56, 13, 0, 'anvil', false, {
          bolts: true,
          hazardStripe: false,
        })
      );

      frontDecor.push(
        { kind: 'pressure-gauge', x: -R * 0.76, y: yOffset - plateHY - 26, radius: 18, value: Math.min(1, w.pos * 0.65 + pressureNorm * 0.45) },
        { kind: 'pressure-gauge', x: R * 0.76, y: yOffset - plateHY - 26, radius: 18, value: Math.min(1, w.pos * 0.65 + pressureNorm * 0.45) }
      );
      return { colliders, backDecor, frontDecor, machineName: 'C-PRESS // 240T ÇİFT HİDROLİK', strokeImpact, cyclePhase };
    }

    /* 2. QUAD SMASH: Four diagonal plates slamming inward from 4 corners */
    case 'quad-smash': {
      const freq = 0.52;
      const wA = pressWave(t * freq);
      const wB = pressWave(t * freq + 0.06); // tiny stagger adds juicy crunch
      cyclePhase = (t * freq) % 1;
      strokeImpact = Math.max(wA.impact, wB.impact);

      const plateW = R * 0.4;
      const plateT = R * 0.125;
      const openD = R * 0.72;
      const closeD = plateT + 4;

      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      angles.forEach((a, idx) => {
        const w = idx % 2 === 0 ? wA : wB;
        const d = openD + (closeD - openD) * w.pos;
        const cx = Math.cos(a) * d;
        const cy = Math.sin(a) * d;
        const ax = Math.cos(a) * R * 1.03;
        const ay = Math.sin(a) * R * 1.03;

        backDecor.push({
          kind: 'hydraulic-cylinder',
          anchorX: ax,
          anchorY: ay,
          tipX: Math.cos(a) * (d + plateT * 0.8),
          tipY: Math.sin(a) * (d + plateT * 0.8),
          boreRadius: 19,
          rodRadius: 9.5,
          housingLen: R * 0.3,
          pressure: w.pos,
          hoseSide: idx % 2 === 0 ? 1 : -1,
        });

        colliders.push(
          makeBox(`quad_${idx}`, idx + 1, cx, cy, plateW, plateT, a + Math.PI / 2, 'ram-head', true, {
            hazardStripe: true,
            hazardEdge: 'top',
            bolts: true,
            label: `Q${idx + 1}`,
          })
        );
      });

      // Small central tungsten anvil puck so corner plates can pinch even earlier!
      colliders.push(makeCircle('quad_core', 10, 0, 0, 14, 'anvil', false));
      frontDecor.push({ kind: 'bearing-pivot', x: 0, y: 0, radius: 14, angle: t * 0.8, capStyle: 'hex', bolts: 4 });

      return { colliders, backDecor, frontDecor, machineName: 'QUAD SMASH // 4 EKSEN PRES', strokeImpact, cyclePhase };
    }

    /* 3. PIPE & FORK: A heavy hydraulic pipe sliding deep into a twin-prong machined fork */
    case 'pipe-and-fork': {
      const freq = 0.58;
      const w = pressWave(t * freq);
      cyclePhase = (t * freq) % 1;
      strokeImpact = w.impact;

      const pipeHX = R * 0.14;
      const pipeHY = R * 0.42;
      const forkGapHalf = pipeHX + 2.2; // tight industrial shear clearance!
      const prongHX = R * 0.11;
      const prongHY = R * 0.38;

      const pipeY = -R * 0.56 + R * 0.72 * w.pos;
      const forkBaseY = R * 0.54 - R * 0.16 * w.pos;

      backDecor.push(
        { kind: 'guide-rod', x1: -R * 0.46, y1: -R * 0.92, x2: -R * 0.46, y2: R * 0.92, radius: 5 },
        { kind: 'guide-rod', x1: R * 0.46, y1: -R * 0.92, x2: R * 0.46, y2: R * 0.92, radius: 5 },
        {
          kind: 'hydraulic-cylinder',
          anchorX: 0,
          anchorY: -R * 1.04,
          tipX: 0,
          tipY: pipeY - pipeHY + 6,
          boreRadius: 26,
          rodRadius: 13,
          housingLen: R * 0.32,
          label: 'RAM',
          pressure: w.pos,
          hoseSide: 1,
        },
        {
          kind: 'hydraulic-cylinder',
          anchorX: 0,
          anchorY: R * 1.04,
          tipX: 0,
          tipY: forkBaseY + 18,
          boreRadius: 22,
          rodRadius: 11,
          housingLen: R * 0.28,
          pressure: w.pos,
          hoseSide: -1,
        }
      );

      // Sliding upper pipe (group 1)
      colliders.push(
        makeBox('pf_pipe', 1, 0, pipeY, pipeHX, pipeHY, 0, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'bottom',
          label: 'PIPE-80',
          recessSlot: true,
        }),
        makeBox('pf_collar', 1, 0, pipeY - pipeHY + 12, R * 0.52, 14, 0, 'steel-plate', true, { bolts: true })
      );

      // Lower twin-prong fork (group 2)
      colliders.push(
        makeBox('pf_fork_base', 2, 0, forkBaseY + 6, forkGapHalf + prongHX * 2 + 12, 18, 0, 'anvil', true, {
          bolts: true,
          label: 'FORK DIE',
        }),
        makeBox('pf_fork_l', 2, -(forkGapHalf + prongHX), forkBaseY - prongHY + 8, prongHX, prongHY, 0, 'steel-plate', true, {
          hazardStripe: true,
          hazardEdge: 'right',
        }),
        makeBox('pf_fork_r', 2, forkGapHalf + prongHX, forkBaseY - prongHY + 8, prongHX, prongHY, 0, 'steel-plate', true, {
          hazardStripe: true,
          hazardEdge: 'left',
        })
      );

      // Side outer catch bars so outer prongs also crush against walls
      colliders.push(
        makeBox('pf_wing_l', 3, -R * 0.72, R * 0.08, 12, R * 0.28, -0.18, 'anvil', false),
        makeBox('pf_wing_r', 4, R * 0.72, R * 0.08, 12, R * 0.28, 0.18, 'anvil', false)
      );

      return { colliders, backDecor, frontDecor, machineName: 'PIPE & FORK // GEÇMELİ KALIP PRES', strokeImpact, cyclePhase };
    }

    /* 4. REVOLVER: Spinning central crusher arm pinning balls against fixed steel anvil sticks */
    case 'revolver': {
      const omega = 1.65;
      const angle = t * omega;
      cyclePhase = ((angle / TWO_PI) % 1 + 1) % 1;

      const pinCount = 6;
      const pinOrbit = R * 0.58;
      const pinR = 16;

      // Subtle pulse impact when blade crosses each fixed pin
      const align = Math.abs(Math.sin(angle * (pinCount / 2)));
      if (align > 0.985) strokeImpact = 0.6;

      backDecor.push({
        kind: 'gear-wheel',
        cx: 0,
        cy: 0,
        pitchRadius: R * 0.34,
        rootRadius: R * 0.3,
        outerRadius: R * 0.37,
        teeth: 16,
        angle: angle,
        hubRadius: 26,
        holes: 6,
        toothHalfTip: 0.055,
        toothHalfRoot: 0.1,
        layer: 'back',
      });

      // Fixed perimeter revolver sticks / anvil pins (group 10+i)
      for (let i = 0; i < pinCount; i++) {
        const a = (i / pinCount) * TWO_PI + Math.PI / 6;
        const px = Math.cos(a) * pinOrbit;
        const py = Math.sin(a) * pinOrbit;
        const ox = Math.cos(a) * (R * 0.94);
        const oy = Math.sin(a) * (R * 0.94);
        colliders.push(
          makeCircle(`rev_pin_${i}`, 10 + i, px, py, pinR, 'pin-stop', false),
          makeCapsule(`rev_rib_${i}`, 10 + i, px, py, ox, oy, 7, 'anvil', false)
        );
        frontDecor.push({ kind: 'bearing-pivot', x: px, y: py, radius: pinR * 0.85, angle: 0, capStyle: 'hex' });
      }

      // Twin opposing rotating heavy crusher arms that slice right inside pin orbit & sweep out to outer ring!
      for (let k = 0; k < 2; k++) {
        const a = angle + k * Math.PI;
        const innerTip = pinOrbit - pinR - 3; // passes pins with ~3px shear gap!
        const cx = Math.cos(a) * (innerTip * 0.5);
        const cy = Math.sin(a) * (innerTip * 0.5);
        colliders.push(
          makeBox(`rev_arm_${k}`, 1, cx, cy, innerTip * 0.5, 14, a, 'ram-head', true, {
            hazardStripe: true,
            hazardEdge: 'top',
            bolts: true,
          })
        );
        // Sweeping outer flipper lug slightly offset in angle that wipes the outer ring!
        const oa = a + Math.PI * 0.5;
        const ox1 = Math.cos(oa) * (pinOrbit + pinR + 4);
        const oy1 = Math.sin(oa) * (pinOrbit + pinR + 4);
        const ox2 = Math.cos(oa) * (R * 0.95);
        const oy2 = Math.sin(oa) * (R * 0.95);
        colliders.push(makeCapsule(`rev_outer_${k}`, 2, ox1, oy1, ox2, oy2, 11, 'blade', true));
        backDecor.push({ kind: 'guide-rod', x1: 0, y1: 0, x2: ox1, y2: oy1, radius: 6 });
      }

      colliders.push(makeCircle('rev_hub', 1, 0, 0, 30, 'anvil', true));
      frontDecor.push({ kind: 'bearing-pivot', x: 0, y: 0, radius: 30, angle, bolts: 6, capStyle: 'keyed' });

      return { colliders, backDecor, frontDecor, machineName: 'REVOLVER // 6-PİMLİ DÖNER TAMBUR', strokeImpact, cyclePhase };
    }

    /* 5. CHEVRONS: Two heavy V-shaped industrial wedges sweeping across and interlocking */
    case 'chevrons': {
      const freq = 0.56;
      const w = pressWave(t * freq);
      cyclePhase = (t * freq) % 1;
      strokeImpact = w.impact;

      const armLen = R * 0.62;
      const thickness = 16;
      const vAngle = 0.56; // V spread
      const topY = -R * 0.55 + R * 0.62 * w.pos;
      const botY = R * 0.55 - R * 0.44 * w.pos;

      backDecor.push(
        { kind: 'guide-rod', x1: -R * 0.62, y1: -R * 0.94, x2: -R * 0.62, y2: R * 0.94, radius: 5.5 },
        { kind: 'guide-rod', x1: R * 0.62, y1: -R * 0.94, x2: R * 0.62, y2: R * 0.94, radius: 5.5 },
        {
          kind: 'hydraulic-cylinder',
          anchorX: 0,
          anchorY: -R * 1.04,
          tipX: 0,
          tipY: topY - 12,
          boreRadius: 24,
          rodRadius: 12,
          housingLen: R * 0.3,
          pressure: w.pos,
          hoseSide: -1,
        },
        {
          kind: 'hydraulic-cylinder',
          anchorX: 0,
          anchorY: R * 1.04,
          tipX: 0,
          tipY: botY + 12,
          boreRadius: 24,
          rodRadius: 12,
          housingLen: R * 0.3,
          pressure: w.pos,
          hoseSide: 1,
        }
      );

      const dx = Math.cos(vAngle) * armLen;
      const dy = Math.sin(vAngle) * armLen;

      // Upper V pointing DOWN (group 1)
      colliders.push(
        makeBox('chev_tl', 1, -dx * 0.5, topY - dy * 0.5, armLen * 0.52, thickness, vAngle, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'bottom',
        }),
        makeBox('chev_tr', 1, dx * 0.5, topY - dy * 0.5, armLen * 0.52, thickness, -vAngle, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'bottom',
        })
      );

      // Lower V cradling UP (group 2)
      colliders.push(
        makeBox('chev_bl', 2, -dx * 0.5, botY - dy * 0.5 + thickness * 1.65, armLen * 0.52, thickness, vAngle, 'anvil', true, {
          hazardStripe: true,
          hazardEdge: 'top',
        }),
        makeBox('chev_br', 2, dx * 0.5, botY - dy * 0.5 + thickness * 1.65, armLen * 0.52, thickness, -vAngle, 'anvil', true, {
          hazardStripe: true,
          hazardEdge: 'top',
        })
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: 0, y: topY, radius: 16, angle: 0, capStyle: 'hex' },
        { kind: 'bearing-pivot', x: 0, y: botY + thickness * 1.65, radius: 16, angle: 0, capStyle: 'hex' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'CHEVRONS // ÇAPRAZ V-KISKAÇ', strokeImpact, cyclePhase };
    }

    /* 6. THE HAWK: Two hinged curved hydraulic talon jaws sweeping close to bottom floor & slamming shut at center */
    case 'the-hawk': {
      const freq = 0.56;
      const w = pressWave(t * freq);
      cyclePhase = (t * freq) % 1;
      strokeImpact = w.impact;

      const pivX = R * 0.42;
      const pivY = -R * 0.36;
      // Wide open scoop (-0.64 rad) -> slams clamped tightly together (+0.08 rad)!
      const jawAngle = -0.64 + 0.72 * w.pos;

      backDecor.push(
        { kind: 'frame-bracket', x: 0, y: pivY, w: R * 1.15, h: 28, layer: 'back', bolts: true, label: 'HAWK-H9' },
        {
          kind: 'hydraulic-cylinder',
          anchorX: 0,
          anchorY: -R * 0.86,
          tipX: -pivX - Math.cos(jawAngle + 0.6) * 58,
          tipY: pivY + Math.sin(jawAngle + 0.6) * 58,
          boreRadius: 15,
          rodRadius: 7.5,
          housingLen: R * 0.24,
          pressure: w.pos,
        },
        {
          kind: 'hydraulic-cylinder',
          anchorX: 0,
          anchorY: -R * 0.86,
          tipX: pivX + Math.cos(jawAngle + 0.6) * 58,
          tipY: pivY + Math.sin(jawAngle + 0.6) * 58,
          boreRadius: 15,
          rodRadius: 7.5,
          housingLen: R * 0.24,
          pressure: w.pos,
        }
      );

      // Extended forged talon scoop sweeping down to y = +R * 0.88 and closing past x = 0!
      const leftPts: Vec2[] = [
        { x: 0, y: 0 },
        { x: -R * 0.2, y: R * 0.48 },
        { x: -R * 0.04, y: R * 0.94 },
        { x: R * 0.36, y: R * 1.04 },
        { x: R * 0.4, y: R * 0.62 },
      ];
      const rightPts: Vec2[] = leftPts.map((p) => ({ x: -p.x, y: p.y }));

      addCurvedHook(colliders, frontDecor, 'hawk_l', 1, -pivX, pivY, -jawAngle, leftPts, 17);
      addCurvedHook(colliders, frontDecor, 'hawk_r', 2, pivX, pivY, jawAngle, rightPts, 17);

      // Central vertical beak splitter anvil + floor saddle so talons always crush flat against it!
      colliders.push(
        makeBox('hawk_anvil', 3, 0, R * 0.82, R * 0.46, 15, 0, 'anvil', false, { hazardStripe: true, hazardEdge: 'top' }),
        makeBox('hawk_post', 3, 0, R * 0.48, 12, R * 0.24, 0, 'anvil', false, { bolts: true })
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: -pivX, y: pivY, radius: 21, angle: -jawAngle, bolts: 5, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: pivX, y: pivY, radius: 21, angle: jawAngle, bolts: 5, capStyle: 'keyed' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'THE HAWK // MENTEŞELİ ŞAHİN ÇENE', strokeImpact, cyclePhase };
    }

    /* 7. HOOK CRUSH: Two S-shaped forged steel hooks sweeping inward at heavy industrial torque */
    case 'hook-crush': {
      const omega = 1.42;
      const aL = t * omega;
      const aR = -t * omega + Math.PI * 0.25;
      cyclePhase = (((t * omega) / TWO_PI) % 1 + 1) % 1;
      if (Math.abs(Math.sin(aL * 2)) > 0.985) strokeImpact = 0.5;

      const offset = R * 0.38;
      const cy = R * 0.18;
      backDecor.push(
        { kind: 'frame-bracket', x: 0, y: cy, w: offset * 2 + 44, h: 30, layer: 'back', bolts: true },
        {
          kind: 'gear-wheel',
          cx: -offset,
          cy,
          pitchRadius: offset,
          rootRadius: offset - 9,
          outerRadius: offset + 7,
          teeth: 14,
          angle: aL,
          hubRadius: 18,
          holes: 5,
          toothHalfTip: 0.06,
          toothHalfRoot: 0.11,
          layer: 'back',
        },
        {
          kind: 'gear-wheel',
          cx: offset,
          cy,
          pitchRadius: offset,
          rootRadius: offset - 9,
          outerRadius: offset + 7,
          teeth: 14,
          angle: aR + Math.PI / 14,
          hubRadius: 18,
          holes: 5,
          toothHalfTip: 0.06,
          toothHalfRoot: 0.11,
          layer: 'back',
        }
      );

      // Reach = ~R*0.64 from cy=R*0.18 -> wipes right down near the bottom floor & overlaps opposite hook!
      const sPts: Vec2[] = [
        { x: -R * 0.54, y: -R * 0.28 },
        { x: -R * 0.36, y: -R * 0.42 },
        { x: -R * 0.14, y: -R * 0.2 },
        { x: 0, y: 0 },
        { x: R * 0.14, y: R * 0.2 },
        { x: R * 0.36, y: R * 0.42 },
        { x: R * 0.54, y: R * 0.28 },
      ];

      addCurvedHook(colliders, frontDecor, 'hc_l', 1, -offset, cy, aL, sPts, 16);
      addCurvedHook(colliders, frontDecor, 'hc_r', 2, offset, cy, aR, sPts, 16);

      // Forged flat striker pads welded to the rotating S-hook heads for square industrial pinching!
      for (const [side, gid, cx, ang] of [
        ['l', 1, -offset, aL],
        ['r', 2, offset, aR],
      ] as const) {
        const c = Math.cos(ang), s = Math.sin(ang);
        for (const sgn of [-1, 1]) {
          const lx = sgn * R * 0.44;
          const ly = sgn * R * 0.34;
          colliders.push(
            makeBox(`hc_pad_${side}_${sgn}`, gid, cx + lx * c - ly * s, cy + lx * s + ly * c, 24, 15, ang + 0.55, 'ram-head', true, {
              bolts: true,
              hazardStripe: true,
              hazardEdge: 'top',
            })
          );
        }
      }

      // Twin-rotor heavy steel box beams + breaker anvil cradle matching exact sweep orbit!
      colliders.push(
        makeBox('hc_bar_l', 1, -offset, cy, R * 0.56, 17, aL + 0.45, 'ram-head', true, { hidden: true }),
        makeBox('hc_bar_r', 2, offset, cy, R * 0.56, 17, aR + 0.45, 'ram-head', true, { hidden: true }),
        makeBox('hc_bed', 3, 0, cy + R * 0.62, R * 0.82, 18, 0, 'anvil', false, { bolts: true, hazardStripe: true, hazardEdge: 'top' }),
        makeBox('hc_post', 4, 0, cy + R * 0.08, 15, R * 0.48, 0, 'anvil', false, { bolts: true }),
        makeBox('hc_hop_l', 5, -R * 0.82, -R * 0.22, 42, 12, 0.85, 'guard', false),
        makeBox('hc_hop_r', 6, R * 0.82, -R * 0.22, 42, 12, -0.85, 'guard', false)
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: -offset, y: cy, radius: 19, angle: aL, bolts: 5, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: offset, y: cy, radius: 19, angle: aR, bolts: 5, capStyle: 'keyed' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'HOOK CRUSH // ÇİFT S-KANCA EZİCİ', strokeImpact, cyclePhase };
    }

    /* 8. CORNER HOOKS: Four heavy curved hooks spinning from the 4 corners at heavy industrial torque */
    case 'corner-hooks': {
      const omega = 1.82;
      cyclePhase = (((t * omega) / TWO_PI) % 1 + 1) % 1;
      const dist = R * 0.52;
      const corners = [
        { x: -dist * 0.72, y: -dist * 0.66, dir: 1, ph: 0 },
        { x: dist * 0.72, y: -dist * 0.66, dir: -1, ph: 0.4 },
        { x: dist * 0.72, y: dist * 0.66, dir: -1, ph: 0.8 },
        { x: -dist * 0.72, y: dist * 0.66, dir: 1, ph: 1.2 },
      ];

      // Exact reach grazing the lower anvil bed (~2px shear clearance!) and center drum!
      const hookPts: Vec2[] = [
        { x: 0, y: 0 },
        { x: R * 0.3, y: -R * 0.03 },
        { x: R * 0.46, y: R * 0.12 },
        { x: R * 0.4, y: R * 0.3 },
      ];

      corners.forEach((c, i) => {
        const a = t * omega * c.dir + c.ph;
        backDecor.push({
          kind: 'gear-wheel',
          cx: c.x,
          cy: c.y,
          pitchRadius: 34,
          rootRadius: 27,
          outerRadius: 39,
          teeth: 10,
          angle: a,
          hubRadius: 12,
          holes: 4,
          toothHalfTip: 0.08,
          toothHalfRoot: 0.14,
          layer: 'back',
        });
        addCurvedHook(colliders, frontDecor, `ch_${i}a`, i + 1, c.x, c.y, a, hookPts, 14);
        addCurvedHook(colliders, frontDecor, `ch_${i}b`, i + 1, c.x, c.y, a + Math.PI, hookPts, 14);
        // Flat hardened striker shoes mounted on each corner hook blade
        for (const sgn of [0, Math.PI]) {
          const ba = a + sgn;
          colliders.push(
            makeBox(
              `ch_shoe_${i}_${sgn}`,
              i + 1,
              c.x + Math.cos(ba) * (R * 0.27),
              c.y + Math.sin(ba) * (R * 0.27),
              R * 0.28,
              16,
              ba,
              'ram-head',
              true,
              { hidden: true }
            )
          );
        }
        frontDecor.push({ kind: 'bearing-pivot', x: c.x, y: c.y, radius: 16, angle: a, bolts: 4, capStyle: 'hex' });
      });

      // Heavy central cross-anvil & bottom floor breaker plate directly swept by all 4 corner rotors!
      colliders.push(
        makeBox('ch_cross_v', 10, 0, 0, 18, R * 0.76, 0, 'anvil', false, { bolts: true }),
        makeBox('ch_cross_h', 10, 0, 0, R * 0.68, 16, 0, 'anvil', false, { bolts: true }),
        makeBox('ch_bot', 15, 0, R * 0.76, R * 0.78, 20, 0, 'anvil', false, { bolts: true, hazardStripe: true, hazardEdge: 'top' })
      );
      frontDecor.push(
        { kind: 'bearing-pivot', x: 0, y: 0, radius: 28, angle: 0, bolts: 6, capStyle: 'grease' },
        { kind: 'bearing-pivot', x: 0, y: R * 0.44, radius: 14, angle: 0, capStyle: 'hex' },
        { kind: 'bearing-pivot', x: 0, y: -R * 0.44, radius: 14, angle: 0, capStyle: 'hex' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'CORNER HOOKS // 4 ROTORLU KÖŞE KANCA', strokeImpact, cyclePhase };
    }

    /* 9. BIG PRESS: One giant colossal press head slamming all the way down onto heavy anvil bed */
    case 'big-press': {
      const freq = 0.5;
      const w = pressWave(t * freq);
      cyclePhase = (t * freq) % 1;
      strokeImpact = w.impact;

      const headHX = R * 0.72;
      const headHY = R * 0.22;
      const anvilY = R * 0.68;
      const anvilHY = 20;
      const openY = -R * 0.44;
      const closeY = anvilY - anvilHY - headHY - 2.5;
      const hy = openY + (closeY - openY) * w.pos;

      backDecor.push(
        { kind: 'guide-rod', x1: -R * 0.64, y1: -R * 0.98, x2: -R * 0.64, y2: anvilY, radius: 8 },
        { kind: 'guide-rod', x1: R * 0.64, y1: -R * 0.98, x2: R * 0.64, y2: anvilY, radius: 8 },
        {
          kind: 'hydraulic-cylinder',
          anchorX: -R * 0.34,
          anchorY: -R * 1.06,
          tipX: -R * 0.34,
          tipY: hy - headHY + 6,
          boreRadius: 28,
          rodRadius: 15,
          housingLen: R * 0.38,
          label: 'P1',
          pressure: w.pos,
          hoseSide: -1,
        },
        {
          kind: 'hydraulic-cylinder',
          anchorX: R * 0.34,
          anchorY: -R * 1.06,
          tipX: R * 0.34,
          tipY: hy - headHY + 6,
          boreRadius: 28,
          rodRadius: 15,
          housingLen: R * 0.38,
          label: 'P2',
          pressure: w.pos,
          hoseSide: 1,
        }
      );

      // Massive upper ram head (group 1)
      colliders.push(
        makeBox('bp_head', 1, 0, hy, headHX, headHY, 0, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'bottom',
          label: 'MEGA-500T',
          recessSlot: true,
          bolts: true,
        })
      );

      // Heavy bottom anvil bed with small side lips (group 2)
      colliders.push(
        makeBox('bp_anvil', 2, 0, anvilY, R * 0.78, anvilHY, 0, 'anvil', false, {
          bolts: true,
          label: 'HARDENED ANVIL BED',
        })
      );

      frontDecor.push({
        kind: 'pressure-gauge',
        x: 0,
        y: hy,
        radius: 21,
        value: Math.min(1, w.pos * 0.75 + pressureNorm * 0.4),
      });

      return { colliders, backDecor, frontDecor, machineName: 'BIG PRESS // 500T DEV BLOK PRES', strokeImpact, cyclePhase };
    }

    /* 10. TWIN STICKS: Two counter-rotating heavy steel beams crushing against each other & floor bed */
    case 'twin-sticks': {
      const freq = 0.34;
      const a1 = t * freq * TWO_PI;
      const a2 = -t * freq * TWO_PI + 0.25;
      cyclePhase = (t * freq) % 1;
      if (Math.abs(Math.sin(a1 - a2)) < 0.08) strokeImpact = 0.55;

      const offset = R * 0.36;
      const cy = R * 0.18;
      const len = R * 0.58;

      backDecor.push({ kind: 'frame-bracket', x: 0, y: cy, w: offset * 2 + 44, h: 26, layer: 'back', bolts: true });

      const scoopL: Vec2[] = [
        { x: -len, y: -18 },
        { x: -len * 0.84, y: 0 },
        { x: len * 0.84, y: 0 },
        { x: len, y: 18 },
      ];
      addCurvedHook(colliders, frontDecor, 'ts_l', 1, -offset, cy, a1, scoopL, 16);
      addCurvedHook(colliders, frontDecor, 'ts_r', 2, offset, cy, a2, scoopL, 16);

      // Machined flat crusher faces + full-height center & floor anvils + upper feeder funnels!
      colliders.push(
        makeBox('ts_bar_l', 1, -offset, cy, len * 0.96, 18, a1, 'ram-head', true, { hidden: true }),
        makeBox('ts_bar_r', 2, offset, cy, len * 0.96, 18, a2, 'ram-head', true, { hidden: true }),
        makeBox('ts_post', 3, 0, cy + R * 0.04, 16, R * 0.54, 0, 'anvil', false, { bolts: true }),
        makeBox('ts_bed', 4, 0, cy + len + 14, R * 0.84, 20, 0, 'anvil', false, { bolts: true, hazardStripe: true, hazardEdge: 'top' }),
        makeBox('ts_hop_l', 5, -R * 0.8, -R * 0.24, 44, 12, 0.85, 'guard', false),
        makeBox('ts_hop_r', 6, R * 0.8, -R * 0.24, 44, 12, -0.85, 'guard', false)
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: -offset, y: cy, radius: 20, angle: a1, bolts: 6, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: offset, y: cy, radius: 20, angle: a2, bolts: 6, capStyle: 'keyed' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'TWIN STICKS // İKİZ DÖNER KEPÇE', strokeImpact, cyclePhase };
    }

    /* 11. SPINNING HOOKS: Two hooks spinning in opposite directions from the central coaxial hub */
    case 'spinning-hooks': {
      const omega = 1.65;
      const a1 = t * omega;
      const a2 = -t * omega * 0.72 + Math.PI;
      cyclePhase = ((a1 / TWO_PI) % 1 + 1) % 1;
      if (Math.abs(Math.sin((a1 - a2) * 0.5)) < 0.07) strokeImpact = 0.5;

      backDecor.push({
        kind: 'gear-wheel',
        cx: 0,
        cy: 0,
        pitchRadius: 56,
        rootRadius: 48,
        outerRadius: 62,
        teeth: 14,
        angle: a2,
        hubRadius: 24,
        holes: 6,
        toothHalfTip: 0.06,
        toothHalfRoot: 0.11,
        layer: 'back',
      });

      const innerHook: Vec2[] = [
        { x: 0, y: 0 },
        { x: R * 0.34, y: -R * 0.06 },
        { x: R * 0.62, y: R * 0.14 },
        { x: R * 0.76, y: R * 0.38 },
      ];
      const outerHook: Vec2[] = [
        { x: 0, y: 0 },
        { x: R * 0.36, y: R * 0.06 },
        { x: R * 0.64, y: -R * 0.14 },
        { x: R * 0.78, y: -R * 0.38 },
      ];

      addCurvedHook(colliders, frontDecor, 'sh_1a', 1, 0, 0, a1, innerHook, 14);
      addCurvedHook(colliders, frontDecor, 'sh_1b', 1, 0, 0, a1 + Math.PI, innerHook, 14);
      addCurvedHook(colliders, frontDecor, 'sh_2a', 2, 0, 0, a2, outerHook, 14);
      addCurvedHook(colliders, frontDecor, 'sh_2b', 2, 0, 0, a2 + Math.PI, outerHook, 14);

      frontDecor.push({ kind: 'bearing-pivot', x: 0, y: 0, radius: 28, angle: a1, bolts: 6, capStyle: 'keyed' });

      return { colliders, backDecor, frontDecor, machineName: 'SPINNING HOOKS // KOAKSİYEL ZIT KANCA', strokeImpact, cyclePhase };
    }

    /* 12. BEAT HOOKS: Two hooks on meshing eccentric gears sweeping the lower arc & clapping tightly in the center */
    case 'beat-hooks': {
      const freq = 0.78;
      const p = t * freq;
      cyclePhase = p % 1;
      const w = pressWave(p);
      strokeImpact = w.impact;

      const offset = R * 0.42;
      const cy = -R * 0.16;
      // Wide open (-0.72 rad) -> slams straight shut flush against center post (+0.16 rad)!
      const swing = -0.72 + 0.88 * w.pos;

      backDecor.push(
        { kind: 'frame-bracket', x: 0, y: cy, w: offset * 2 + 56, h: 32, layer: 'back', bolts: true, label: 'SYNC GEARBOX' },
        {
          kind: 'gear-wheel',
          cx: -offset,
          cy,
          pitchRadius: offset,
          rootRadius: offset - 10,
          outerRadius: offset + 8,
          teeth: 16,
          angle: swing,
          hubRadius: 20,
          holes: 6,
          toothHalfTip: 0.055,
          toothHalfRoot: 0.105,
          layer: 'back',
        },
        {
          kind: 'gear-wheel',
          cx: offset,
          cy,
          pitchRadius: offset,
          rootRadius: offset - 10,
          outerRadius: offset + 8,
          teeth: 16,
          angle: -swing + Math.PI / 16,
          hubRadius: 20,
          holes: 6,
          toothHalfTip: 0.055,
          toothHalfRoot: 0.105,
          layer: 'back',
        }
      );

      // Sweeps down right along the bottom floor & meets its twin flush along x = 0!
      const hookL: Vec2[] = [
        { x: 0, y: 0 },
        { x: R * 0.04, y: R * 0.44 },
        { x: R * 0.37, y: R * 0.68 },
        { x: R * 0.4, y: R * 0.28 },
      ];
      const hookR: Vec2[] = hookL.map((pt) => ({ x: -pt.x, y: pt.y }));

      addCurvedHook(colliders, frontDecor, 'bh_l', 1, -offset, cy, -swing, hookL, 17);
      addCurvedHook(colliders, frontDecor, 'bh_r', 2, offset, cy, swing, hookR, 17);

      // Solid forged clapping ram jaws closing directly into the center anvil post on every beat!
      const cL = Math.cos(-swing), sL = Math.sin(-swing);
      const cR = Math.cos(swing), sR = Math.sin(swing);
      const padLX = R * 0.18, padLY = R * 0.48;
      colliders.push(
        makeBox('bh_pad_l', 1, -offset + padLX * cL - padLY * sL, cy + padLX * sL + padLY * cL, R * 0.15, R * 0.34, -swing, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'right',
          bolts: true,
          label: 'G-L',
        }),
        makeBox('bh_pad_r', 2, offset + (-padLX) * cR - padLY * sR, cy + (-padLX) * sR + padLY * cR, R * 0.15, R * 0.34, swing, 'ram-head', true, {
          hazardStripe: true,
          hazardEdge: 'left',
          bolts: true,
          label: 'G-R',
        }),
        makeBox('bh_bed', 3, 0, R * 0.74, R * 0.78, 18, 0, 'anvil', false, { bolts: true, hazardStripe: true, hazardEdge: 'top' }),
        makeBox('bh_post', 4, 0, R * 0.38, 14, R * 0.34, 0, 'anvil', false, { bolts: true }),
        makeBox('bh_wall_l', 5, -R * 0.78, R * 0.48, 36, 12, 0.72, 'anvil', false),
        makeBox('bh_wall_r', 6, R * 0.78, R * 0.48, 36, 12, -0.72, 'anvil', false)
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: -offset, y: cy, radius: 22, angle: -swing, bolts: 6, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: offset, y: cy, radius: 22, angle: swing, bolts: 6, capStyle: 'keyed' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'BEAT HOOKS // SENKRON DİŞLİ KANCA', strokeImpact, cyclePhase };
    }

    /* 13. BEAT ARMS: Two massive L-shaped arms wiping the chamber & locking together twice per full turn */
    case 'beat-arms': {
      const omega = 1.95;
      const aL = -t * omega;
      const aR = t * omega;
      cyclePhase = (((t * omega) / TWO_PI) % 1 + 1) % 1;
      if (Math.abs(Math.sin(aL)) < 0.08) strokeImpact = 0.65;

      const offset = R * 0.42;
      const cy = R * 0.16;
      backDecor.push({ kind: 'frame-bracket', x: 0, y: cy, w: offset * 2 + 44, h: 26, layer: 'back', bolts: true });

      const lShape: Vec2[] = [
        { x: -R * 0.46, y: -R * 0.34 },
        { x: -R * 0.46, y: 0 },
        { x: R * 0.46, y: 0 },
        { x: R * 0.46, y: R * 0.34 },
      ];
      const rShape: Vec2[] = lShape.map((p) => ({ x: -p.x, y: p.y }));

      addCurvedHook(colliders, frontDecor, 'ba_l', 1, -offset, cy, aL, lShape, 17);
      addCurvedHook(colliders, frontDecor, 'ba_r', 2, offset, cy, aR, rShape, 17);

      // Heavy bottom & top center breaker anvils grazed closely by rotating L-knees!
      colliders.push(
        makeBox('ba_top', 3, 0, -R * 0.52, 24, 15, 0, 'anvil', false),
        makeBox('ba_bot', 4, 0, R * 0.8, R * 0.62, 16, 0, 'anvil', false, { bolts: true })
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: -offset, y: cy, radius: 22, angle: aL, bolts: 6, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: offset, y: cy, radius: 22, angle: aR, bolts: 6, capStyle: 'keyed' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'BEAT ARMS // ÇİFT VURUŞLU L-KOLLAR', strokeImpact, cyclePhase };
    }

    /* 14. WALL ARMS: Two heavy articulated wall crushers taking alternating flush slams onto the double-angled floor anvil */
    case 'wall-arms': {
      const freq = 0.6;
      const wL = pressWave(t * freq);
      const wR = pressWave(t * freq + 0.5);
      cyclePhase = (t * freq) % 1;
      strokeImpact = Math.max(wL.impact, wR.impact);

      const pivX = R * 0.84;
      const pivY = R * 0.06;
      const landAngle = 0.54; // slams flush onto sloped floor anvil!
      const openAngle = -0.68;
      const aL = openAngle + (landAngle - openAngle) * wL.pos;
      const aR = -(openAngle + (landAngle - openAngle) * wR.pos);

      const armLen = R * 0.92;
      const headHX = 48;
      const headHY = 24;

      backDecor.push(
        {
          kind: 'hydraulic-cylinder',
          anchorX: -R * 0.94,
          anchorY: -R * 0.56,
          tipX: -pivX + Math.cos(aL) * armLen * 0.45,
          tipY: pivY + Math.sin(aL) * armLen * 0.45,
          boreRadius: 17,
          rodRadius: 8.5,
          housingLen: R * 0.25,
          pressure: wL.pos,
          hoseSide: -1,
        },
        {
          kind: 'hydraulic-cylinder',
          anchorX: R * 0.94,
          anchorY: -R * 0.56,
          tipX: pivX - Math.cos(-aR) * armLen * 0.45,
          tipY: pivY + Math.sin(-aR) * armLen * 0.45,
          boreRadius: 17,
          rodRadius: 8.5,
          housingLen: R * 0.25,
          pressure: wR.pos,
          hoseSide: 1,
        }
      );

      // Left arm (group 1)
      const lx = -pivX + Math.cos(aL) * (armLen * 0.5);
      const ly = pivY + Math.sin(aL) * (armLen * 0.5);
      const lhDist = armLen - headHX * 0.65;
      colliders.push(
        makeBox('wa_l', 1, lx, ly, armLen * 0.5, 16, aL, 'beam', true, { bolts: true }),
        makeBox(
          'wa_l_head',
          1,
          -pivX + Math.cos(aL) * lhDist,
          pivY + Math.sin(aL) * lhDist,
          headHX,
          headHY,
          aL,
          'ram-head',
          true,
          { hazardStripe: true, hazardEdge: 'bottom', label: 'W-L' }
        )
      );

      // Right arm (group 2)
      const rx = pivX - Math.cos(-aR) * (armLen * 0.5);
      const ry = pivY + Math.sin(-aR) * (armLen * 0.5);
      colliders.push(
        makeBox('wa_r', 2, rx, ry, armLen * 0.5, 16, aR, 'beam', true, { bolts: true }),
        makeBox(
          'wa_r_head',
          2,
          pivX - Math.cos(-aR) * lhDist,
          pivY + Math.sin(-aR) * lhDist,
          headHX,
          headHY,
          aR,
          'ram-head',
          true,
          { hazardStripe: true, hazardEdge: 'bottom', label: 'W-R' }
        )
      );

      // Exact flush dual-sloped floor anvil beds aligned mathematically to `landAngle` (gap = 2px!)
      const anvilHY = 18;
      const normOff = headHY + anvilHY + 1.8;
      const alx = -pivX + Math.cos(landAngle) * (armLen * 0.66) - Math.sin(landAngle) * normOff;
      const aly = pivY + Math.sin(landAngle) * (armLen * 0.66) + Math.cos(landAngle) * normOff;
      const arx = -alx;
      const ary = aly;

      colliders.push(
        makeBox('wa_anvil_l', 3, alx, aly, armLen * 0.44, anvilHY, landAngle, 'anvil', false, { bolts: true }),
        makeBox('wa_anvil_r', 4, arx, ary, armLen * 0.44, anvilHY, -landAngle, 'anvil', false, { bolts: true })
      );

      frontDecor.push(
        { kind: 'bearing-pivot', x: -pivX, y: pivY, radius: 22, angle: aL, bolts: 6, capStyle: 'keyed' },
        { kind: 'bearing-pivot', x: pivX, y: pivY, radius: 22, angle: aR, bolts: 6, capStyle: 'keyed' }
      );

      return { colliders, backDecor, frontDecor, machineName: 'WALL ARMS // DUVAR GÖMÜLÜ KOLLAR', strokeImpact, cyclePhase };
    }
  }
}
