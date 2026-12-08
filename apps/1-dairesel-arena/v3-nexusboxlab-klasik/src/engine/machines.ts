import {
  CapsuleCollider,
  CircleCollider,
  MachineDefinition,
  MachineId,
  MachineState,
  PolyCollider,
  RenderArcArm,
  RenderBeam,
  RenderGear,
  RenderPiston,
  RenderPlate,
  RigidCollider,
  SpawnPort,
  Vec2,
} from '../types/simulation';

export const MACHINES: MachineDefinition[] = [
  {
    id: 'c-press',
    name: 'C-Press',
    trSubtitle: 'Çift Hidrolik C-Pres',
    category: 'Hidrolik Pres',
    description: 'Sağdan ve soldan gelen iki ağır C-tipi hidrolik koç ortada kenetlenip topları ezer.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'quad-smash',
    name: 'Quad Smash',
    trSubtitle: '4 Yönlü Çapraz Pres',
    category: 'Hidrolik Pres',
    description: 'Dört köşeden merkeze kapanan çelik plakalar daralan bir elmas kafeste topları ezer.',
    defaultArena: 'square',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'pipe-and-fork',
    name: 'Pipe & Fork',
    trSubtitle: 'Boru & Çatal Pres',
    category: 'Hidrolik Pres',
    description: 'Alttaki çelik çatal yuvaya yukarıdan yüksek basınçlı hidrolik boru girerek topları sıkıştırır.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'revolver',
    name: 'Revolver',
    trSubtitle: '5 Kollu Döner Tambur',
    category: 'Mekanik Kol',
    description: 'Merkezdeki 5 sabit çelik çubuğa karşı dönen L-kol her turda 5 kez sıkıştırma yapar.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'chevrons',
    name: 'Chevrons',
    trSubtitle: 'Kesişen V-Çeneler',
    category: 'Hidrolik Pres',
    description: 'Karşıt taraflardan gelen iki dev V-şekilli çelik çene merkezde birbirinin içinden geçer.',
    defaultArena: 'rounded-square',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'the-hawk',
    name: 'The Hawk',
    trSubtitle: 'Menteşeli Kapan Pres',
    category: 'Mekanik Kol',
    description: 'İki mafsallı L-kol önce topları merkeze süpürür, sonra kapalı kutu oluşturup sertçe çarpar.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'hook-crush',
    name: 'Hook Crush',
    trSubtitle: 'Çift S-Kanca Kırıcı',
    category: 'Döner Kanca',
    description: 'Zıt yönlerde dönen iki S-biçimli çift kanca merkezde kapanan mercek cepler oluşturur.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'corner-hooks',
    name: 'Corner Hooks',
    trSubtitle: '4 Köşe Döner Kanca',
    category: 'Döner Kanca',
    description: 'Dört köşedeki dişli yataklardan dönen yarım ay kancalar hem merkezde hem duvarda ezer.',
    defaultArena: 'rounded-square',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'big-press',
    name: 'Big Press',
    trSubtitle: 'Dev Dikey Hidrolik Pres',
    category: 'Hidrolik Pres',
    description: 'Çift silindirli ağır sanayi pres başlığı tüm gücüyle alt tabana inip topları yassıltır.',
    defaultArena: 'rounded-square',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'twin-sticks',
    name: 'Twin Sticks',
    trSubtitle: 'İkiz Kepçeli Kollar',
    category: 'Mekanik Kol',
    description: 'Arena duvarını sıyırarak ters yönde dönen iki kepçe topları toplayıp birbirine çarpar.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'spinning-hooks',
    name: 'Spinning Hooks',
    trSubtitle: 'Merkez Dişli Kancalar',
    category: 'Döner Kanca',
    description: 'Merkezdeki ana dişliye bağlı iki yarım daire kanca ters yönde dönerek her turda 2 kez ezer.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'beat-hooks',
    name: 'Beat Hooks',
    trSubtitle: 'İkiz Dişli Ritim Kanca',
    category: 'Döner Kanca',
    description: 'Alt ve üst dişli millerine bağlı iki ağır kanca her turda merkezde tam zamanlı buluşur.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'beat-arms',
    name: 'Beat Arms',
    trSubtitle: 'Karşılıklı Ritim Kollar',
    category: 'Mekanik Kol',
    description: 'Merkeze pimli iki L-kol ters yönde dönerek her turda iki kez ayakları arasında topları ezer.',
    defaultArena: 'ring',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
  {
    id: 'wall-arms',
    name: 'Wall Arms',
    trSubtitle: 'Duvar Tipi Sıralı Kırıcı',
    category: 'Mekanik Kol',
    description: 'Sol ve sağ duvarlara gömülü ikiz döner kollar sırayla sol-sağ-sol-sağ ritmiyle ezer.',
    defaultArena: 'rounded-square',
    defaultRamSize: 1.0,
    defaultRamSpeed: 1.0,
  },
];

// Asymmetric heavy industrial hydraulic press stroke curve:
// Fast accelerating snap strike -> crisp brief dwell at lock -> heavy controlled hydraulic return
function hydraulicStroke(phase: number): { pos: number; vel: number; slamming: boolean; venting: boolean } {
  const p = ((phase % 1) + 1) % 1;
  // 0.00 -> 0.34: Fast snap strike (0 -> 1)
  if (p < 0.34) {
    const u = p / 0.34;
    // Accelerating punch (ease-in cubic with crisp snap)
    const pos = Math.pow(u, 2.35);
    const vel = (2.35 * Math.pow(u, 1.35)) / 0.34;
    return { pos, vel, slamming: p > 0.305 && p <= 0.34, venting: false };
  }
  // 0.34 -> 0.45: Heavy hydraulic lock dwell at peak compression (1.0)
  if (p < 0.45) {
    return { pos: 1.0, vel: 0, slamming: p < 0.365, venting: false };
  }
  // 0.45 -> 0.90: Slow controlled heavy return (1 -> 0)
  if (p < 0.90) {
    const u = (p - 0.45) / 0.45;
    const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
    const pos = 1.0 - ease;
    const vel = -(0.5 * Math.PI * Math.sin(u * Math.PI)) / 0.45;
    return { pos, vel, slamming: false, venting: u > 0.04 && u < 0.16 };
  }
  // 0.90 -> 1.00: Brief open pause before next strike
  return { pos: 0, vel: 0, slamming: false, venting: false };
}

function makeRectVerts(cx: number, cy: number, w: number, h: number, angle = 0): Vec2[] {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const local: Vec2[] = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  return local.map((p) => ({
    x: cx + p.x * c - p.y * s,
    y: cy + p.x * s + p.y * c,
  }));
}

// Discretize an arc into smooth connected capsule colliders so balls roll smoothly along hooks
function addArcCapsules(
  colliders: RigidCollider[],
  partGroup: string,
  idPrefix: string,
  arcCx: number,
  arcCy: number,
  arcR: number,
  startAng: number,
  endAng: number,
  thickness: number,
  pivotX: number,
  pivotY: number,
  omega: number,
  vx = 0,
  vy = 0,
  segments = 10
) {
  const rad = thickness * 0.5;
  for (let i = 0; i < segments; i++) {
    const a1 = startAng + (i / segments) * (endAng - startAng);
    const a2 = startAng + ((i + 1) / segments) * (endAng - startAng);
    colliders.push({
      kind: 'capsule',
      id: `${idPrefix}-${i}`,
      partGroup,
      ax: arcCx + Math.cos(a1) * arcR,
      ay: arcCy + Math.sin(a1) * arcR,
      bx: arcCx + Math.cos(a2) * arcR,
      by: arcCy + Math.sin(a2) * arcR,
      radius: rad,
      vx,
      vy,
      pivotX,
      pivotY,
      omega,
    });
  }
}

function transformState(state: MachineState, cx: number, cy: number, rotAngle: number, rotOmega: number): MachineState {
  if (Math.abs(rotAngle) < 1e-6 && Math.abs(rotOmega) < 1e-6) return state;
  const c = Math.cos(rotAngle);
  const s = Math.sin(rotAngle);

  const rotPt = (x: number, y: number): Vec2 => {
    const dx = x - cx;
    const dy = y - cy;
    return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
  };
  const rotVec = (x: number, y: number): Vec2 => ({
    x: x * c - y * s,
    y: x * s + y * c,
  });

  const colliders: RigidCollider[] = state.colliders.map((col) => {
    if (col.kind === 'capsule') {
      const a = rotPt(col.ax, col.ay);
      const b = rotPt(col.bx, col.by);
      const pv = rotPt(col.pivotX, col.pivotY);
      const v = rotVec(col.vx, col.vy);
      // Add rotational tangential velocity of pivot around arena center
      const pdx = pv.x - cx;
      const pdy = pv.y - cy;
      return {
        ...col,
        ax: a.x,
        ay: a.y,
        bx: b.x,
        by: b.y,
        pivotX: pv.x,
        pivotY: pv.y,
        vx: v.x - rotOmega * pdy,
        vy: v.y + rotOmega * pdx,
        omega: col.omega + rotOmega,
      } as CapsuleCollider;
    }
    if (col.kind === 'circle') {
      const p = rotPt(col.x, col.y);
      const pv = rotPt(col.pivotX, col.pivotY);
      const v = rotVec(col.vx, col.vy);
      const pdx = pv.x - cx;
      const pdy = pv.y - cy;
      return {
        ...col,
        x: p.x,
        y: p.y,
        pivotX: pv.x,
        pivotY: pv.y,
        vx: v.x - rotOmega * pdy,
        vy: v.y + rotOmega * pdx,
        omega: col.omega + rotOmega,
      } as CircleCollider;
    }
    const pv = rotPt(col.pivotX, col.pivotY);
    const v = rotVec(col.vx, col.vy);
    const pdx = pv.x - cx;
    const pdy = pv.y - cy;
    return {
      ...col,
      vertices: col.vertices.map((vt) => rotPt(vt.x, vt.y)),
      pivotX: pv.x,
      pivotY: pv.y,
      vx: v.x - rotOmega * pdy,
      vy: v.y + rotOmega * pdx,
      omega: col.omega + rotOmega,
    } as PolyCollider;
  });

  const renderPistons: RenderPiston[] = state.renderPistons.map((p) => {
    const b = rotPt(p.baseX, p.baseY);
    const h = rotPt(p.headX, p.headY);
    return { ...p, baseX: b.x, baseY: b.y, headX: h.x, headY: h.y };
  });

  const renderGears: RenderGear[] = state.renderGears.map((g) => {
    const p = rotPt(g.x, g.y);
    return { ...g, x: p.x, y: p.y, angle: g.angle + rotAngle };
  });

  const renderPlates: RenderPlate[] = state.renderPlates.map((pl) => ({
    ...pl,
    vertices: pl.vertices.map((v) => rotPt(v.x, v.y)),
    bolts: pl.bolts?.map((b) => rotPt(b.x, b.y)),
    strikeEdge: pl.strikeEdge ? [rotPt(pl.strikeEdge[0].x, pl.strikeEdge[0].y), rotPt(pl.strikeEdge[1].x, pl.strikeEdge[1].y)] : undefined,
    ribLines: pl.ribLines?.map(([a, b]) => [rotPt(a.x, a.y), rotPt(b.x, b.y)]),
  }));

  const renderArcs: RenderArcArm[] = state.renderArcs.map((a) => {
    const p = rotPt(a.centerX, a.centerY);
    const pv = a.pivotX !== undefined && a.pivotY !== undefined ? rotPt(a.pivotX, a.pivotY) : undefined;
    return {
      ...a,
      centerX: p.x,
      centerY: p.y,
      startAngle: a.startAngle + rotAngle,
      endAngle: a.endAngle + rotAngle,
      pivotX: pv?.x,
      pivotY: pv?.y,
    };
  });

  const renderBeams: RenderBeam[] = state.renderBeams.map((b) => {
    const p1 = rotPt(b.ax, b.ay);
    const p2 = rotPt(b.bx, b.by);
    return { ...b, ax: p1.x, ay: p1.y, bx: p2.x, by: p2.y };
  });

  const spawnPorts: SpawnPort[] = state.spawnPorts.map((sp) => {
    const p = rotPt(sp.x, sp.y);
    const d = rotVec(sp.dirX, sp.dirY);
    return { ...sp, x: p.x, y: p.y, dirX: d.x, dirY: d.y };
  });

  const steamVents = state.steamVents.map((sv) => {
    const p = rotPt(sv.x, sv.y);
    const d = rotVec(sv.dx, sv.dy);
    return { x: p.x, y: p.y, dx: d.x, dy: d.y };
  });

  return {
    ...state,
    colliders,
    renderPistons,
    renderGears,
    renderPlates,
    renderArcs,
    renderBeams,
    spawnPorts,
    steamVents,
  };
}

export function evaluateMachine(
  machineId: MachineId,
  cycleTime: number, // accumulated speed-scaled phase time (seconds)
  effectiveSpeed: number, // instantaneous speed multiplier (rad/s or cycles/s scale)
  cx: number,
  cy: number,
  R: number, // arena radius
  ramSize: number,
  baseRotRad: number,
  constRotOmega: number,
  elapsedSec: number
): MachineState {
  const s = ramSize;
  const colliders: RigidCollider[] = [];
  const renderPistons: RenderPiston[] = [];
  const renderGears: RenderGear[] = [];
  const renderPlates: RenderPlate[] = [];
  const renderArcs: RenderArcArm[] = [];
  const renderBeams: RenderBeam[] = [];
  const spawnPorts: SpawnPort[] = [];
  const steamVents: { x: number; y: number; dx: number; dy: number }[] = [];
  let occupiedArea = 0;
  let slamImpulse = 0;
  let strokePhase = 0;

  switch (machineId) {
    // =========================================================================
    // 1. C-PRESS — Two interlocking C-shaped hydraulic die rams slamming shut
    // =========================================================================
    case 'c-press': {
      const freq = 0.54; // crisp hydraulic rhythm
      const phase = (cycleTime * freq) % 1;
      strokePhase = phase;
      const st = hydraulicStroke(phase);

      const ramThick = R * 0.14 * s;
      const outerHeight = R * 1.04 * s;
      const lipThick = R * 0.105 * s;
      const innerHeight = outerHeight - lipThick * 2 - 4; // right die nests cleanly inside left C-jaws!
      const lipLen = R * 0.28 * s;

      // Travel: open gap near arena edges -> closed locking right at center
      const openDist = R * 0.62;
      const closedDist = ramThick * 0.5 + 1.5; // inner anvil faces lock right at center!
      const centerDist = openDist + (closedDist - openDist) * st.pos;
      const linSpeed = (closedDist - openDist) * st.vel * freq * effectiveSpeed;

      for (const side of [-1, 1] as const) {
        const group = side === -1 ? 'cpress-left' : 'cpress-right';
        const spineX = cx + side * centerDist;
        const innerFaceX = spineX - side * (ramThick * 0.5);
        const vx = side * linSpeed;
        const thisHeight = side === -1 ? outerHeight : innerHeight;

        // Vertical heavy steel spine block
        const spineVerts = makeRectVerts(spineX, cy, ramThick, thisHeight);
        colliders.push({
          kind: 'poly',
          id: `${group}-spine`,
          partGroup: group,
          vertices: spineVerts,
          vx,
          vy: 0,
          pivotX: spineX,
          pivotY: cy,
          omega: 0,
        });

        // Interlocking C-lips: Left has outer top/bottom containment jaws; Right has nested shorter scoop lips that retract smoothly into jaw pockets!
        const activeLipLen = side === -1 ? lipLen : Math.max(0, Math.min(lipLen * 0.72, (centerDist - closedDist) * 0.85));
        if (activeLipLen > 6) {
          const lipCenterX = innerFaceX - side * (activeLipLen * 0.5);
          for (const vSign of [-1, 1] as const) {
            const lipY = cy + vSign * (thisHeight * 0.5 - lipThick * 0.5);
            const lipVerts = makeRectVerts(lipCenterX, lipY, activeLipLen, lipThick);
            colliders.push({
              kind: 'poly',
              id: `${group}-lip-${vSign}`,
              partGroup: group,
              vertices: lipVerts,
              vx,
              vy: 0,
              pivotX: lipCenterX,
              pivotY: lipY,
              omega: 0,
            });
            renderPlates.push({
              vertices: lipVerts,
              styleRole: 'ram',
              bevelWidth: 3,
              bolts: [{ x: lipCenterX + side * activeLipLen * 0.15, y: lipY }],
            });
          }
        }

        renderPlates.push({
          vertices: spineVerts,
          styleRole: 'ram',
          bevelWidth: 4,
          bolts: [
            { x: spineX, y: cy - thisHeight * 0.34 },
            { x: spineX, y: cy },
            { x: spineX, y: cy + thisHeight * 0.34 },
          ],
          strikeEdge: [
            { x: innerFaceX, y: cy - thisHeight * 0.42 },
            { x: innerFaceX, y: cy + thisHeight * 0.42 },
          ],
          ribLines: [
            [
              { x: spineX + side * ramThick * 0.15, y: cy - thisHeight * 0.28 },
              { x: spineX + side * ramThick * 0.15, y: cy + thisHeight * 0.28 },
            ],
          ],
        });

        // Industrial hydraulic cylinder + chrome piston connected to arena frame
        const baseX = cx + side * (R * 1.18);
        const headX = spineX + side * (ramThick * 0.48);
        renderPistons.push({
          baseX,
          baseY: cy,
          headX,
          headY: cy,
          rodWidth: R * 0.11 * s,
          housingWidth: R * 0.24 * s,
          housingLength: R * 0.42,
          extensionRatio: st.pos,
        });

        // Spawn ports behind each ram (top and bottom gaps behind the C spine)
        spawnPorts.push(
          { x: spineX + side * (ramThick * 0.9), y: cy - outerHeight * 0.48, dirX: side * 0.4, dirY: -0.92, spread: 0.45 },
          { x: spineX + side * (ramThick * 0.9), y: cy + outerHeight * 0.48, dirX: side * 0.4, dirY: 0.92, spread: 0.45 }
        );

        if (st.venting) {
          steamVents.push({ x: baseX - side * R * 0.28, y: cy - R * 0.1, dx: -side * 0.3, dy: -1 });
          steamVents.push({ x: baseX - side * R * 0.28, y: cy + R * 0.1, dx: -side * 0.3, dy: 1 });
        }
      }

      occupiedArea = ramThick * (outerHeight + innerHeight) + 2.5 * lipLen * lipThick;
      if (st.slamming) slamImpulse = 1.0;
      break;
    }

    // =========================================================================
    // 2. QUAD SMASH — Four diagonal hydraulic plates boxing center into diamond
    // =========================================================================
    case 'quad-smash': {
      const freq = 0.4;
      const phase = (cycleTime * freq) % 1;
      strokePhase = phase;
      const st = hydraulicStroke(phase);

      const plateW = R * 0.78 * s;
      const plateThick = R * 0.13 * s;
      const openDist = R * 0.62;
      const closedDist = plateThick * 0.52 + 2;
      const dist = openDist + (closedDist - openDist) * st.pos;
      const radSpeed = (closedDist - openDist) * st.vel * freq * effectiveSpeed;

      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      angles.forEach((ang, idx) => {
        const group = `quad-${idx}`;
        const nx = Math.cos(ang);
        const ny = Math.sin(ang);
        const px = cx + nx * dist;
        const py = cy + ny * dist;
        const plateAngle = ang + Math.PI * 0.5;
        const verts = makeRectVerts(px, py, plateW, plateThick, plateAngle);

        colliders.push({
          kind: 'poly',
          id: `${group}-plate`,
          partGroup: group,
          vertices: verts,
          vx: nx * radSpeed,
          vy: ny * radSpeed,
          pivotX: px,
          pivotY: py,
          omega: 0,
        });

        const innerX = px - nx * (plateThick * 0.5);
        const innerY = py - ny * (plateThick * 0.5);
        const tx = -ny;
        const ty = nx;
        renderPlates.push({
          vertices: verts,
          styleRole: 'ram',
          bevelWidth: 4,
          bolts: [
            { x: px + tx * plateW * 0.34, y: py + ty * plateW * 0.34 },
            { x: px, y: py },
            { x: px - tx * plateW * 0.34, y: py - ty * plateW * 0.34 },
          ],
          strikeEdge: [
            { x: innerX - tx * plateW * 0.44, y: innerY - ty * plateW * 0.44 },
            { x: innerX + tx * plateW * 0.44, y: innerY + ty * plateW * 0.44 },
          ],
        });

        renderPistons.push({
          baseX: cx + nx * R * 1.15,
          baseY: cy + ny * R * 1.15,
          headX: px + nx * (plateThick * 0.45),
          headY: py + ny * (plateThick * 0.45),
          rodWidth: R * 0.095 * s,
          housingWidth: R * 0.21 * s,
          housingLength: R * 0.38,
          extensionRatio: st.pos,
        });

        if (st.venting) {
          steamVents.push({ x: cx + nx * R * 0.9, y: cy + ny * R * 0.9, dx: tx, dy: ty });
        }
      });

      // Copies shoot out of the 4 cardinal gaps: up, down, left, right!
      const gapOffset = R * 0.54;
      spawnPorts.push(
        { x: cx, y: cy - gapOffset, dirX: 0, dirY: -1, spread: 0.42 },
        { x: cx, y: cy + gapOffset, dirX: 0, dirY: 1, spread: 0.42 },
        { x: cx - gapOffset, y: cy, dirX: -1, dirY: 0, spread: 0.42 },
        { x: cx + gapOffset, y: cy, dirX: 1, dirY: 0, spread: 0.42 }
      );

      occupiedArea = 4 * plateW * plateThick;
      if (st.slamming) slamImpulse = 1.15;
      break;
    }

    // =========================================================================
    // 3. PIPE & FORK — C-shaped fork from below + hydraulic pipe sliding inside
    // =========================================================================
    case 'pipe-and-fork': {
      const freq = 0.56;
      const phase = (cycleTime * freq) % 1;
      strokePhase = phase;
      const st = hydraulicStroke(phase);

      const forkInnerW = R * 0.50 * s;
      const tineThick = R * 0.11 * s;
      const forkBaseY = cy + R * 0.42 * s;
      const forkDepth = R * 0.64 * s;
      const forkTopY = forkBaseY - forkDepth;
      const baseH = R * 0.15 * s;

      // Stationary lower heavy industrial fork anvil
      const forkGroup = 'pf-fork';
      const baseW = forkInnerW + tineThick * 2;
      const baseVerts = makeRectVerts(cx, forkBaseY, baseW, baseH);
      colliders.push({
        kind: 'poly',
        id: 'pf-fork-base',
        partGroup: forkGroup,
        vertices: baseVerts,
        vx: 0,
        vy: 0,
        pivotX: cx,
        pivotY: forkBaseY,
        omega: 0,
        isStatic: true,
        isAnvil: true,
      });

      // Heavy pedestal support under fork
      const pedVerts = makeRectVerts(cx, forkBaseY + (R * 0.96 - forkBaseY) * 0.5, R * 0.24 * s, R * 0.96 - forkBaseY);
      renderPlates.push({
        vertices: pedVerts,
        styleRole: 'housing',
        bevelWidth: 3,
      });

      for (const side of [-1, 1] as const) {
        const tx = cx + side * (forkInnerW * 0.5 + tineThick * 0.5);
        const ty = forkTopY + forkDepth * 0.5;
        const tineVerts = makeRectVerts(tx, ty, tineThick, forkDepth);
        colliders.push({
          kind: 'poly',
          id: `pf-fork-tine-${side}`,
          partGroup: forkGroup,
          vertices: tineVerts,
          vx: 0,
          vy: 0,
          pivotX: tx,
          pivotY: ty,
          omega: 0,
          isStatic: true,
        });
        renderPlates.push({
          vertices: tineVerts,
          styleRole: 'anvil',
          bevelWidth: 3,
          bolts: [
            { x: tx, y: forkTopY + tineThick * 0.7 },
            { x: tx, y: forkBaseY - baseH * 0.3 },
          ],
        });
      }
      renderPlates.push({
        vertices: baseVerts,
        styleRole: 'anvil',
        bevelWidth: 4,
        bolts: [
          { x: cx - forkInnerW * 0.45, y: forkBaseY },
          { x: cx, y: forkBaseY },
          { x: cx + forkInnerW * 0.45, y: forkBaseY },
        ],
        strikeEdge: [
          { x: cx - forkInnerW * 0.48, y: forkBaseY - baseH * 0.5 },
          { x: cx + forkInnerW * 0.48, y: forkBaseY - baseH * 0.5 },
        ],
      });

      // Moving heavy straight pipe sliding cleanly right inside the fork!
      const pipeW = forkInnerW - 6; // tight machined clearance inside fork
      const pipeLen = R * 0.72 * s;
      const openTipY = forkTopY - R * 0.38;
      const closedTipY = forkBaseY - baseH * 0.5 - 1.5; // bottoms out cleanly on fork anvil!
      const tipY = openTipY + (closedTipY - openTipY) * st.pos;
      const pipeCy = tipY - pipeLen * 0.5;
      const pipeVy = (closedTipY - openTipY) * st.vel * freq * effectiveSpeed;

      const pipeVerts = makeRectVerts(cx, pipeCy, pipeW, pipeLen);
      colliders.push({
        kind: 'poly',
        id: 'pf-pipe-ram',
        partGroup: 'pf-pipe',
        vertices: pipeVerts,
        vx: 0,
        vy: pipeVy,
        pivotX: cx,
        pivotY: pipeCy,
        omega: 0,
      });

      renderPlates.push({
        vertices: pipeVerts,
        styleRole: 'ram',
        bevelWidth: 4,
        bolts: [
          { x: cx, y: pipeCy - pipeLen * 0.28 },
          { x: cx, y: pipeCy + pipeLen * 0.1 },
        ],
        strikeEdge: [
          { x: cx - pipeW * 0.45, y: tipY },
          { x: cx + pipeW * 0.45, y: tipY },
        ],
        ribLines: [
          [
            { x: cx - pipeW * 0.24, y: pipeCy - pipeLen * 0.4 },
            { x: cx - pipeW * 0.24, y: tipY - 12 },
          ],
          [
            { x: cx + pipeW * 0.24, y: pipeCy - pipeLen * 0.4 },
            { x: cx + pipeW * 0.24, y: tipY - 12 },
          ],
        ],
      });

      renderPistons.push({
        baseX: cx,
        baseY: cy - R * 1.18,
        headX: cx,
        headY: pipeCy - pipeLen * 0.45,
        rodWidth: R * 0.14 * s,
        housingWidth: R * 0.28 * s,
        housingLength: R * 0.42,
        extensionRatio: st.pos,
      });

      // Copies shoot out behind/beside the fork!
      spawnPorts.push(
        { x: cx - baseW * 0.78, y: forkBaseY - forkDepth * 0.35, dirX: -0.9, dirY: -0.45, spread: 0.4 },
        { x: cx + baseW * 0.78, y: forkBaseY - forkDepth * 0.35, dirX: 0.9, dirY: -0.45, spread: 0.4 },
        { x: cx - baseW * 0.6, y: forkBaseY + baseH * 1.1, dirX: -0.85, dirY: 0.45, spread: 0.35 },
        { x: cx + baseW * 0.6, y: forkBaseY + baseH * 1.1, dirX: 0.85, dirY: 0.45, spread: 0.35 }
      );

      if (st.venting) {
        steamVents.push({ x: cx - R * 0.14, y: cy - R * 0.92, dx: -1, dy: 0.1 });
        steamVents.push({ x: cx + R * 0.14, y: cy - R * 0.92, dx: 1, dy: 0.1 });
      }
      occupiedArea = baseW * baseH + 2 * tineThick * forkDepth + pipeW * pipeLen * 0.7;
      if (st.slamming) slamImpulse = 1.05;
      break;
    }

    // =========================================================================
    // 4. REVOLVER — 5 fixed radial sticks from central hub + spinning L-arm
    // =========================================================================
    case 'revolver': {
      const omega = 1.45 * effectiveSpeed;
      const armAng = cycleTime * 1.45;
      strokePhase = ((armAng / (Math.PI * 2 / 5)) % 1 + 1) % 1;

      const hubR = R * 0.16 * s;
      const stickLen = R * 0.76 * s;
      const stickThick = R * 0.068 * s;

      // Central fixed steel bearing hub
      colliders.push({
        kind: 'circle',
        id: 'rev-hub',
        partGroup: 'rev-hub',
        x: cx,
        y: cy,
        radius: hubR,
        vx: 0,
        vy: 0,
        pivotX: cx,
        pivotY: cy,
        omega: 0,
        isStatic: true,
      });

      // Five fixed heavy radial steel sticks fanning out from center
      const numSticks = 5;
      for (let i = 0; i < numSticks; i++) {
        const a = (i / numSticks) * Math.PI * 2 - Math.PI * 0.5;
        const ax = cx + Math.cos(a) * (hubR * 0.85);
        const ay = cy + Math.sin(a) * (hubR * 0.85);
        const bx = cx + Math.cos(a) * stickLen;
        const by = cy + Math.sin(a) * stickLen;
        colliders.push({
          kind: 'capsule',
          id: `rev-stick-${i}`,
          partGroup: `rev-stick-${i}`,
          ax,
          ay,
          bx,
          by,
          radius: stickThick * 0.5,
          vx: 0,
          vy: 0,
          pivotX: cx,
          pivotY: cy,
          omega: 0,
          isStatic: true,
          isAnvil: true,
        });
        renderBeams.push({ ax, ay, bx, by, width: stickThick, hasBolts: true, role: 'stick' });
      }

      // Spinning L-shaped sweeping arm with outer hooked tip that pins balls against each stick!
      const armLen = R * 0.86 * s;
      const armThick = R * 0.092 * s;
      const tipHookLen = R * 0.22 * s;

      const cosA = Math.cos(armAng);
      const sinA = Math.sin(armAng);
      const perpX = -sinA; // leading sweep normal
      const perpY = cosA;

      const armStartX = cx + cosA * (hubR * 0.7);
      const armStartY = cy + sinA * (hubR * 0.7);
      const armEndX = cx + cosA * armLen;
      const armEndY = cy + sinA * armLen;

      // Main radial blade of L-arm
      colliders.push({
        kind: 'capsule',
        id: 'rev-arm-main',
        partGroup: 'rev-arm',
        ax: armStartX,
        ay: armStartY,
        bx: armEndX,
        by: armEndY,
        radius: armThick * 0.5,
        vx: 0,
        vy: 0,
        pivotX: cx,
        pivotY: cy,
        omega,
      });

      // Leading L-foot at the outer tip to scoop & prevent balls escaping outward!
      const footEndX = armEndX + perpX * tipHookLen;
      const footEndY = armEndY + perpY * tipHookLen;
      colliders.push({
        kind: 'capsule',
        id: 'rev-arm-foot',
        partGroup: 'rev-arm',
        ax: armEndX,
        ay: armEndY,
        bx: footEndX,
        by: footEndY,
        radius: armThick * 0.48,
        vx: 0,
        vy: 0,
        pivotX: cx,
        pivotY: cy,
        omega,
      });

      renderBeams.push(
        { ax: armStartX, ay: armStartY, bx: armEndX, by: armEndY, width: armThick, hasBolts: true, hasHazard: true, role: 'arm' },
        { ax: armEndX, ay: armEndY, bx: footEndX, by: footEndY, width: armThick * 0.94, role: 'arm' }
      );

      renderGears.push({
        x: cx,
        y: cy,
        radius: hubR * 1.15,
        teeth: 14,
        angle: armAng,
        innerRadius: hubR * 0.48,
        hasBolts: true,
      });

      // Copies emerge right behind the trailing side of the spinning arm!
      const trailAng = armAng - 0.55;
      spawnPorts.push(
        {
          x: cx + Math.cos(trailAng) * (R * 0.52),
          y: cy + Math.sin(trailAng) * (R * 0.52),
          dirX: -perpX,
          dirY: -perpY,
          spread: 0.45,
        },
        {
          x: cx + Math.cos(trailAng - 0.35) * (R * 0.72),
          y: cy + Math.sin(trailAng - 0.35) * (R * 0.72),
          dirX: -perpX,
          dirY: -perpY,
          spread: 0.4,
        }
      );

      if (strokePhase > 0.92 || strokePhase < 0.05) slamImpulse = 0.45;
      occupiedArea = Math.PI * hubR * hubR + numSticks * stickLen * stickThick + armLen * armThick;
      break;
    }

    // =========================================================================
    // 5. CHEVRONS — Two horizontal V-shapes sweeping across and crossing center
    // =========================================================================
    case 'chevrons': {
      const freq = 0.42;
      const phase = (cycleTime * freq) % 1;
      strokePhase = phase;
      // Smooth full-sweep sinusoidal back-and-forth with crisp speed through crossing
      const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      const dWave = Math.PI * Math.sin(phase * Math.PI * 2);

      const armSpanX = R * 0.52 * s;
      const armSpanY = R * 0.62 * s;
      const beamThick = R * 0.1 * s;

      // Left chevron (>) sweeps from left to right; Right chevron (<) sweeps from right to left
      const startOffset = -R * 0.72;
      const endOffset = R * 0.55;
      const travel = startOffset + (endOffset - startOffset) * wave;
      const speedX = (endOffset - startOffset) * dWave * freq * effectiveSpeed;

      for (const side of [-1, 1] as const) {
        // side = -1 => left chevron pointing right; side = +1 => right chevron pointing left
        const group = side === -1 ? 'chev-left' : 'chev-right';
        const tipX = cx - side * travel; // crosses right past center!
        const vx = -side * speedX;
        const tailX = tipX + side * armSpanX;

        const topTail: Vec2 = { x: tailX, y: cy - armSpanY };
        const tip: Vec2 = { x: tipX, y: cy };
        const botTail: Vec2 = { x: tailX, y: cy + armSpanY };

        colliders.push(
          {
            kind: 'capsule',
            id: `${group}-top`,
            partGroup: group,
            ax: topTail.x,
            ay: topTail.y,
            bx: tip.x,
            by: tip.y,
            radius: beamThick * 0.5,
            vx,
            vy: 0,
            pivotX: tip.x,
            pivotY: tip.y,
            omega: 0,
          },
          {
            kind: 'capsule',
            id: `${group}-bot`,
            partGroup: group,
            ax: botTail.x,
            ay: botTail.y,
            bx: tip.x,
            by: tip.y,
            radius: beamThick * 0.5,
            vx,
            vy: 0,
            pivotX: tip.x,
            pivotY: tip.y,
            omega: 0,
          }
        );

        renderBeams.push(
          { ax: topTail.x, ay: topTail.y, bx: tip.x, by: tip.y, width: beamThick, hasBolts: true, hasHazard: true, role: 'arm' },
          { ax: botTail.x, ay: botTail.y, bx: tip.x, by: tip.y, width: beamThick, hasBolts: true, role: 'arm' }
        );

        // Twin hydraulic pistons driving top & bottom tails of each chevron
        for (const vSign of [-1, 1] as const) {
          renderPistons.push({
            baseX: cx + side * R * 1.18,
            baseY: cy + vSign * armSpanY * 0.72,
            headX: tailX,
            headY: cy + vSign * armSpanY * 0.72,
            rodWidth: R * 0.068 * s,
            housingWidth: R * 0.14 * s,
            housingLength: R * 0.34,
            extensionRatio: wave,
          });
        }
      }

      // Copies fire up and down from crossing zones!
      spawnPorts.push(
        { x: cx, y: cy - R * 0.68, dirX: 0, dirY: -1, spread: 0.6 },
        { x: cx, y: cy + R * 0.68, dirX: 0, dirY: 1, spread: 0.6 },
        { x: cx - R * 0.35, y: cy - R * 0.6, dirX: -0.35, dirY: -0.92, spread: 0.5 },
        { x: cx + R * 0.35, y: cy + R * 0.6, dirX: 0.35, dirY: 0.92, spread: 0.5 }
      );

      if (Math.abs(wave - 0.58) < 0.05) slamImpulse = 0.7;
      occupiedArea = 4 * Math.hypot(armSpanX, armSpanY) * beamThick;
      break;
    }

    // =========================================================================
    // 6. THE HAWK — Hinged L-rams scoop balls into a sealed box then smash!
    // =========================================================================
    case 'the-hawk': {
      const freq = 0.44;
      const phase = (cycleTime * freq) % 1;
      strokePhase = phase;

      // 3-Stage mechanical choreography:
      // 0.00-0.40: Wide open hawk wings sweep inward & fold flat to scoop balls into sealed box
      // 0.40-0.60: Sealed box slams linearly together to zero gap!
      // 0.60-0.70: Hold crushed lock
      // 0.70-1.00: Retract & spread wings wide open
      let slideX = R * 0.54;
      let slideVx = 0;
      let wingAngle = 1.05; // open wide outward!
      let wingOmega = 0;

      const openSlide = R * 0.54;
      const boxSlide = R * 0.34;
      const smashSlide = R * 0.068 * s;

      if (phase < 0.40) {
        const u = phase / 0.40;
        const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
        const dEase = (0.5 * Math.PI * Math.sin(u * Math.PI)) / 0.40;
        wingAngle = 1.05 * (1 - ease);
        wingOmega = -1.05 * dEase * freq * effectiveSpeed;
        slideX = openSlide + (boxSlide - openSlide) * ease;
        slideVx = (boxSlide - openSlide) * dEase * freq * effectiveSpeed;
      } else if (phase < 0.60) {
        const u = (phase - 0.40) / 0.20;
        const snap = Math.pow(u, 2.1);
        const dSnap = (2.1 * Math.pow(u, 1.1)) / 0.20;
        wingAngle = 0;
        slideX = boxSlide + (smashSlide - boxSlide) * snap;
        slideVx = (smashSlide - boxSlide) * dSnap * freq * effectiveSpeed;
        if (u > 0.85) slamImpulse = 1.2;
      } else if (phase < 0.70) {
        wingAngle = 0;
        slideX = smashSlide;
        if (phase < 0.64) slamImpulse = 1.0;
      } else {
        const u = (phase - 0.70) / 0.30;
        const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
        const dEase = (0.5 * Math.PI * Math.sin(u * Math.PI)) / 0.30;
        slideX = smashSlide + (openSlide - smashSlide) * ease;
        slideVx = (openSlide - smashSlide) * dEase * freq * effectiveSpeed;
        wingAngle = 1.05 * ease;
        wingOmega = 1.05 * dEase * freq * effectiveSpeed;
      }

      const armThick = R * 0.115 * s;
      const spineHalfH = R * 0.44 * s;
      const legLen = R * 0.38 * s;

      for (const side of [-1, 1] as const) {
        const group = side === -1 ? 'hawk-left' : 'hawk-right';
        const px = cx + side * slideX;
        const vx = side * slideVx;

        // Vertical heavy carrier block
        const carrierVerts = makeRectVerts(px, cy, armThick * 1.15, spineHalfH * 2);
        colliders.push({
          kind: 'poly',
          id: `${group}-body`,
          partGroup: group,
          vertices: carrierVerts,
          vx,
          vy: 0,
          pivotX: px,
          pivotY: cy,
          omega: 0,
        });
        renderPlates.push({
          vertices: carrierVerts,
          styleRole: 'ram',
          bevelWidth: 4,
          bolts: [
            { x: px, y: cy - spineHalfH * 0.6 },
            { x: px, y: cy + spineHalfH * 0.6 },
          ],
          strikeEdge: [
            { x: px - side * armThick * 0.55, y: cy - spineHalfH * 0.88 },
            { x: px - side * armThick * 0.55, y: cy + spineHalfH * 0.88 },
          ],
        });

        // Articulated hinged top & bottom scooping hawk wings (opening WIDE outward, then folding flat to seal box!)
        const effectiveLegLen = wingAngle < 0.08 ? Math.min(legLen, slideX + armThick * 0.08) : legLen;
        for (const vSign of [-1, 1] as const) {
          const hingeX = px;
          const hingeY = cy + vSign * (spineHalfH - armThick * 0.25);
          // Closed angle points horizontally inward toward center; open swings OUTWARD away from cy!
          const baseInward = side === -1 ? 0 : Math.PI;
          const legAng = baseInward - side * vSign * wingAngle;
          const legOmega = -side * vSign * wingOmega;

          const tipX = hingeX + Math.cos(legAng) * effectiveLegLen;
          const tipY = hingeY + Math.sin(legAng) * effectiveLegLen;

          colliders.push({
            kind: 'capsule',
            id: `${group}-leg-${vSign}`,
            partGroup: group,
            ax: hingeX,
            ay: hingeY,
            bx: tipX,
            by: tipY,
            radius: armThick * 0.45,
            vx,
            vy: 0,
            pivotX: hingeX,
            pivotY: hingeY,
            omega: legOmega,
          });

          renderBeams.push({
            ax: hingeX,
            ay: hingeY,
            bx: tipX,
            by: tipY,
            width: armThick * 0.9,
            hasBolts: true,
            role: 'arm',
          });
          renderGears.push({
            x: hingeX,
            y: hingeY,
            radius: armThick * 0.72,
            teeth: 8,
            angle: legAng,
            innerRadius: armThick * 0.28,
          });
        }

        // Hydraulic actuator behind each hawk carrier
        renderPistons.push({
          baseX: cx + side * R * 1.18,
          baseY: cy,
          headX: px + side * armThick * 0.55,
          headY: cy,
          rodWidth: R * 0.1 * s,
          housingWidth: R * 0.22 * s,
          housingLength: R * 0.4,
          extensionRatio: 1 - (slideX - smashSlide) / (openSlide - smashSlide),
        });
      }

      // Escape pockets above and below the hawk jaws!
      spawnPorts.push(
        { x: cx, y: cy - R * 0.64, dirX: 0, dirY: -1, spread: 0.65 },
        { x: cx, y: cy + R * 0.64, dirX: 0, dirY: 1, spread: 0.65 }
      );

      occupiedArea = 2 * (armThick * spineHalfH * 2 + 2 * legLen * armThick);
      break;
    }

    // =========================================================================
    // 7. HOOK CRUSH — Two S-shaped double hooks spinning in opposite directions
    // =========================================================================
    case 'hook-crush': {
      const baseW = 0.92;
      const omega = baseW * effectiveSpeed;
      const angA = cycleTime * baseW;
      const angB = -cycleTime * baseW + Math.PI * 0.5;
      strokePhase = ((angA / Math.PI) % 1 + 1) % 1;

      const lobeR = R * 0.42 * s;
      const thick = R * 0.095 * s;
      const hubR = R * 0.15 * s;

      // S-shape consists of two opposing semicircles pinned at the center!
      const hooks = [
        { id: 'hc-A', ang: angA, om: omega },
        { id: 'hc-B', ang: angB, om: -omega },
      ];

      for (const h of hooks) {
        for (const end of [-1, 1] as const) {
          const dirAng = h.ang + (end === 1 ? 0 : Math.PI);
          const arcCx = cx + Math.cos(dirAng) * lobeR;
          const arcCy = cy + Math.sin(dirAng) * lobeR;
          // Arc starts at center (dirAng + PI) and curves 175° outward creating an S-curve
          const startA = dirAng + Math.PI;
          const endA = dirAng + Math.PI + end * Math.PI * 0.96;

          addArcCapsules(
            colliders,
            h.id,
            `${h.id}-${end}`,
            arcCx,
            arcCy,
            lobeR,
            startA,
            endA,
            thick,
            cx,
            cy,
            h.om,
            0,
            0,
            10
          );
          renderArcs.push({
            centerX: arcCx,
            centerY: arcCy,
            radius: lobeR,
            startAngle: Math.min(startA, endA),
            endAngle: Math.max(startA, endA),
            thickness: thick,
            pivotX: cx,
            pivotY: cy,
          });
        }
      }

      renderGears.push({
        x: cx,
        y: cy,
        radius: hubR,
        teeth: 14,
        angle: angA * 2,
        innerRadius: hubR * 0.42,
        hasBolts: true,
      });

      // Spawn copies out from crossing pocket tips!
      const meetAng = (angA + angB) * 0.5;
      for (let k = 0; k < 4; k++) {
        const a = meetAng + (k * Math.PI) * 0.5;
        spawnPorts.push({
          x: cx + Math.cos(a) * R * 0.72,
          y: cy + Math.sin(a) * R * 0.72,
          dirX: Math.cos(a),
          dirY: Math.sin(a),
          spread: 0.45,
        });
      }

      occupiedArea = 4 * Math.PI * lobeR * thick * 0.8;
      break;
    }

    // =========================================================================
    // 8. CORNER HOOKS — Four half-circle hooks pinned near corners spinning continuously
    // =========================================================================
    case 'corner-hooks': {
      const baseW = 1.2;
      const offset = R * 0.46;
      const arcRad = R * 0.36 * s; // 2*arcRad = 0.72R > hypot(0.46,0.46)=0.65R => hooks meet dead center AND sweep every wall!
      const thick = R * 0.092 * s;

      const corners = [
        { x: cx - offset, y: cy - offset, dir: 1, phaseOff: 0.25 },
        { x: cx + offset, y: cy - offset, dir: -1, phaseOff: Math.PI - 0.25 },
        { x: cx + offset, y: cy + offset, dir: 1, phaseOff: Math.PI + 0.25 },
        { x: cx - offset, y: cy + offset, dir: -1, phaseOff: -0.25 },
      ];

      strokePhase = ((cycleTime * baseW / Math.PI) % 1 + 1) % 1;

      corners.forEach((cDef, idx) => {
        const ang = cycleTime * baseW * cDef.dir + cDef.phaseOff;
        const om = baseW * effectiveSpeed * cDef.dir;
        const arcCx = cDef.x + Math.cos(ang) * arcRad;
        const arcCy = cDef.y + Math.sin(ang) * arcRad;
        const startA = ang + Math.PI;
        const endA = ang + Math.PI + cDef.dir * Math.PI * 1.04;

        addArcCapsules(
          colliders,
          `ch-${idx}`,
          `ch-${idx}`,
          arcCx,
          arcCy,
          arcRad,
          startA,
          endA,
          thick,
          cDef.x,
          cDef.y,
          om,
          0,
          0,
          10
        );

        renderArcs.push({
          centerX: arcCx,
          centerY: arcCy,
          radius: arcRad,
          startAngle: Math.min(startA, endA),
          endAngle: Math.max(startA, endA),
          thickness: thick,
          pivotX: cDef.x,
          pivotY: cDef.y,
        });

        renderGears.push({
          x: cDef.x,
          y: cDef.y,
          radius: R * 0.12 * s,
          teeth: 10,
          angle: ang,
          innerRadius: R * 0.045 * s,
          hasBolts: true,
        });
      });

      spawnPorts.push(
        { x: cx, y: cy, dirX: 0, dirY: -1, spread: Math.PI },
        { x: cx, y: cy - R * 0.56, dirX: 0, dirY: 1, spread: 0.7 },
        { x: cx, y: cy + R * 0.56, dirX: 0, dirY: -1, spread: 0.7 },
        { x: cx - R * 0.56, y: cy, dirX: 1, dirY: 0, spread: 0.7 },
        { x: cx + R * 0.56, y: cy, dirX: -1, dirY: 0, spread: 0.7 }
      );

      occupiedArea = 4 * Math.PI * arcRad * thick;
      break;
    }

    // =========================================================================
    // 9. BIG PRESS — One giant heavy hydraulic press head slamming down to floor
    // =========================================================================
    case 'big-press': {
      const freq = 0.38;
      const phase = (cycleTime * freq) % 1;
      strokePhase = phase;
      const st = hydraulicStroke(phase);

      const headW = R * 1.38 * s;
      const headH = R * 0.3 * s;

      const openBottomY = cy - R * 0.28;
      const closedBottomY = cy + R * 0.915; // drives firmly into bottom arena wall on all shapes!
      const bottomY = openBottomY + (closedBottomY - openBottomY) * st.pos;
      const headCy = bottomY - headH * 0.5;
      const headVy = (closedBottomY - openBottomY) * st.vel * freq * effectiveSpeed;

      const headVerts = makeRectVerts(cx, headCy, headW, headH);
      colliders.push({
        kind: 'poly',
        id: 'bigpress-head',
        partGroup: 'bigpress-head',
        vertices: headVerts,
        vx: 0,
        vy: headVy,
        pivotX: cx,
        pivotY: headCy,
        omega: 0,
      });

      // Heavy industrial press head with hazard stripes, structural ribs & carbide anvil pad
      const hazardVerts = makeRectVerts(cx, headCy - headH * 0.25, headW * 0.96, headH * 0.24);
      renderPlates.push(
        {
          vertices: headVerts,
          styleRole: 'ram',
          bevelWidth: 5,
          bolts: [
            { x: cx - headW * 0.42, y: headCy + headH * 0.12 },
            { x: cx - headW * 0.22, y: headCy + headH * 0.12 },
            { x: cx, y: headCy + headH * 0.12 },
            { x: cx + headW * 0.22, y: headCy + headH * 0.12 },
            { x: cx + headW * 0.42, y: headCy + headH * 0.12 },
          ],
          strikeEdge: [
            { x: cx - headW * 0.48, y: bottomY },
            { x: cx + headW * 0.48, y: bottomY },
          ],
        },
        {
          vertices: hazardVerts,
          styleRole: 'hazard',
          bevelWidth: 1,
        }
      );

      // Twin heavy hydraulic cylinders driving the giant press head!
      for (const side of [-1, 1] as const) {
        const px = cx + side * headW * 0.28;
        renderPistons.push({
          baseX: px,
          baseY: cy - R * 1.18,
          headX: px,
          headY: headCy - headH * 0.48,
          rodWidth: R * 0.13 * s,
          housingWidth: R * 0.26 * s,
          housingLength: R * 0.44,
          extensionRatio: st.pos,
        });
        if (st.venting) {
          steamVents.push({ x: px + side * R * 0.14, y: cy - R * 0.85, dx: side, dy: 0.2 });
        }
      }

      // Copies pop out beside the head (left & right escape channels)!
      spawnPorts.push(
        { x: cx - headW * 0.56, y: Math.min(cy + R * 0.35, headCy - headH * 0.1), dirX: -0.75, dirY: -0.65, spread: 0.4 },
        { x: cx + headW * 0.56, y: Math.min(cy + R * 0.35, headCy - headH * 0.1), dirX: 0.75, dirY: -0.65, spread: 0.4 },
        { x: cx - R * 0.45, y: headCy - headH * 0.9, dirX: -0.4, dirY: -0.9, spread: 0.45 },
        { x: cx + R * 0.45, y: headCy - headH * 0.9, dirX: 0.4, dirY: -0.9, spread: 0.45 }
      );

      occupiedArea = headW * headH;
      if (st.slamming) slamImpulse = 1.4;
      break;
    }

    // =========================================================================
    // 10. TWIN STICKS — Two opposite-spinning arms ending in C-scoops along wall
    // =========================================================================
    case 'twin-sticks': {
      const baseW = 1.25;
      const omega = baseW * effectiveSpeed;
      const angA = cycleTime * baseW - Math.PI * 0.5;
      const angB = -cycleTime * baseW + Math.PI * 0.5;
      strokePhase = (((angA - angB) / (Math.PI * 2)) % 1 + 1) % 1;

      const hubR = R * 0.15 * s;
      const armLen = R * 0.82 * s;
      const armThick = R * 0.085 * s;
      const scoopSpan = 0.52; // radians of wall-hugging C scoop

      const arms = [
        { id: 'ts-A', ang: angA, om: omega, dir: 1 },
        { id: 'ts-B', ang: angB, om: -omega, dir: -1 },
      ];

      for (const arm of arms) {
        const ax = cx + Math.cos(arm.ang) * (hubR * 0.7);
        const ay = cy + Math.sin(arm.ang) * (hubR * 0.7);
        const bx = cx + Math.cos(arm.ang) * armLen;
        const by = cy + Math.sin(arm.ang) * armLen;

        colliders.push({
          kind: 'capsule',
          id: `${arm.id}-stick`,
          partGroup: arm.id,
          ax,
          ay,
          bx,
          by,
          radius: armThick * 0.5,
          vx: 0,
          vy: 0,
          pivotX: cx,
          pivotY: cy,
          omega: arm.om,
        });
        renderBeams.push({ ax, ay, bx, by, width: armThick, hasBolts: true, hasHazard: true, role: 'arm' });

        // Curved C-scoop hugging the inner arena perimeter in front of the moving stick!
        const scoopR = armLen;
        const startA = arm.ang;
        const endA = arm.ang + arm.dir * scoopSpan;
        addArcCapsules(
          colliders,
          arm.id,
          `${arm.id}-scoop`,
          cx,
          cy,
          scoopR,
          startA,
          endA,
          armThick * 0.95,
          cx,
          cy,
          arm.om,
          0,
          0,
          6
        );
        renderArcs.push({
          centerX: cx,
          centerY: cy,
          radius: scoopR,
          startAngle: Math.min(startA, endA),
          endAngle: Math.max(startA, endA),
          thickness: armThick * 0.95,
          pivotX: cx,
          pivotY: cy,
        });
      }

      renderGears.push({
        x: cx,
        y: cy,
        radius: hubR * 1.15,
        teeth: 14,
        angle: angA,
        innerRadius: hubR * 0.45,
        hasBolts: true,
      });

      // Copies emerge in the wake gap left behind the arms!
      const wakeAng1 = angA - 0.6;
      const wakeAng2 = angB + 0.6;
      spawnPorts.push(
        {
          x: cx + Math.cos(wakeAng1) * R * 0.56,
          y: cy + Math.sin(wakeAng1) * R * 0.56,
          dirX: Math.cos(wakeAng1 - 0.4),
          dirY: Math.sin(wakeAng1 - 0.4),
          spread: 0.45,
        },
        {
          x: cx + Math.cos(wakeAng2) * R * 0.56,
          y: cy + Math.sin(wakeAng2) * R * 0.56,
          dirX: Math.cos(wakeAng2 + 0.4),
          dirY: Math.sin(wakeAng2 + 0.4),
          spread: 0.45,
        }
      );

      occupiedArea = Math.PI * hubR * hubR + 2 * armLen * armThick + 2 * scoopSpan * armLen * armThick;
      break;
    }

    // =========================================================================
    // 11. SPINNING HOOKS — Two half-circle hooks pinned to central gear spinning opposite
    // =========================================================================
    case 'spinning-hooks': {
      const baseW = 1.05;
      const omega = baseW * effectiveSpeed;
      const angA = cycleTime * baseW;
      const angB = -cycleTime * baseW + Math.PI;
      strokePhase = ((angA / Math.PI) % 1 + 1) % 1;

      const gearR = R * 0.16 * s;
      const hookR = R * 0.45 * s;
      const thick = R * 0.105 * s;

      const hooks = [
        { id: 'sh-A', ang: angA, om: omega, curveDir: 1 },
        { id: 'sh-B', ang: angB, om: -omega, curveDir: -1 },
      ];

      for (const h of hooks) {
        // Half-circle hook pinned at center gear extending outward to 2*hookR (right near arena rim!)
        const arcCx = cx + Math.cos(h.ang) * hookR;
        const arcCy = cy + Math.sin(h.ang) * hookR;
        const startA = h.ang + Math.PI;
        const endA = h.ang + Math.PI + h.curveDir * Math.PI * 1.04;

        addArcCapsules(
          colliders,
          h.id,
          h.id,
          arcCx,
          arcCy,
          hookR,
          startA,
          endA,
          thick,
          cx,
          cy,
          h.om,
          0,
          0,
          12
        );
        renderArcs.push({
          centerX: arcCx,
          centerY: arcCy,
          radius: hookR,
          startAngle: Math.min(startA, endA),
          endAngle: Math.max(startA, endA),
          thickness: thick,
          pivotX: cx,
          pivotY: cy,
          hasSerations: true,
        });
      }

      // Signature central meshed spur gear
      renderGears.push({
        x: cx,
        y: cy,
        radius: gearR,
        teeth: 16,
        angle: angA * 1.5,
        innerRadius: gearR * 0.45,
        hasBolts: true,
      });

      // Copies pour out from the crossing tip
      const midAng = (angA + angB) * 0.5;
      spawnPorts.push(
        { x: cx + Math.cos(midAng) * R * 0.72, y: cy + Math.sin(midAng) * R * 0.72, dirX: Math.cos(midAng), dirY: Math.sin(midAng), spread: 0.5 },
        { x: cx - Math.cos(midAng) * R * 0.72, y: cy - Math.sin(midAng) * R * 0.72, dirX: -Math.cos(midAng), dirY: -Math.sin(midAng), spread: 0.5 }
      );

      occupiedArea = Math.PI * gearR * gearR + 2 * Math.PI * hookR * thick;
      break;
    }

    // =========================================================================
    // 12. BEAT HOOKS — Two hooks on upper & lower gears meeting dead-center once/turn
    // =========================================================================
    case 'beat-hooks': {
      const baseW = 1.7;
      const omega = baseW * effectiveSpeed;
      const pivotOffY = R * 0.38;
      const gearR = R * 0.145 * s;
      const hookR = R * 0.39 * s; // 2*hookR = 0.78R => deep interlocking central pocket!
      const thick = R * 0.098 * s;

      // Synchronized twin gears sweeping toward center from opposite sides to close a giant lens pocket!
      const angTop = cycleTime * baseW + Math.PI * 0.5;
      const angBot = cycleTime * baseW - Math.PI * 0.5;
      strokePhase = ((cycleTime * baseW / (Math.PI * 2)) % 1 + 1) % 1;

      const units = [
        { id: 'bh-top', px: cx, py: cy - pivotOffY, ang: angTop, om: omega, dir: 1 },
        { id: 'bh-bot', px: cx, py: cy + pivotOffY, ang: angBot, om: omega, dir: 1 },
      ];

      for (const u of units) {
        const arcCx = u.px + Math.cos(u.ang) * hookR;
        const arcCy = u.py + Math.sin(u.ang) * hookR;
        const startA = u.ang + Math.PI;
        const endA = u.ang + Math.PI + u.dir * Math.PI * 1.02;

        addArcCapsules(
          colliders,
          u.id,
          u.id,
          arcCx,
          arcCy,
          hookR,
          startA,
          endA,
          thick,
          u.px,
          u.py,
          u.om,
          0,
          0,
          12
        );
        renderArcs.push({
          centerX: arcCx,
          centerY: arcCy,
          radius: hookR,
          startAngle: Math.min(startA, endA),
          endAngle: Math.max(startA, endA),
          thickness: thick,
          pivotX: u.px,
          pivotY: u.py,
        });
        renderGears.push({
          x: u.px,
          y: u.py,
          radius: gearR,
          teeth: 14,
          angle: u.ang,
          innerRadius: gearR * 0.45,
          hasBolts: true,
        });
      }

      // Copies spray symmetrically out both left and right sides of the central pocket!
      spawnPorts.push(
        { x: cx - R * 0.64, y: cy, dirX: -1, dirY: 0, spread: 0.55 },
        { x: cx + R * 0.64, y: cy, dirX: 1, dirY: 0, spread: 0.55 }
      );

      occupiedArea = 2 * Math.PI * gearR * gearR + 2 * Math.PI * hookR * thick;
      break;
    }

    // =========================================================================
    // 13. BEAT ARMS — Two L-shaped arms pinned at center turning opposite (2 smashes/turn)
    // =========================================================================
    case 'beat-arms': {
      const baseW = 1.1;
      const omega = baseW * effectiveSpeed;
      const angA = cycleTime * baseW;
      const angB = -cycleTime * baseW + Math.PI;
      strokePhase = ((angA / Math.PI) % 1 + 1) % 1;

      const hubR = R * 0.15 * s;
      const armLen = R * 0.78 * s;
      const footLen = R * 0.3 * s;
      const thick = R * 0.095 * s;

      const arms = [
        { id: 'ba-A', ang: angA, om: omega, dir: 1 },
        { id: 'ba-B', ang: angB, om: -omega, dir: -1 },
      ];

      for (const a of arms) {
        const cosA = Math.cos(a.ang);
        const sinA = Math.sin(a.ang);
        const leadX = -sinA * a.dir;
        const leadY = cosA * a.dir;

        const ax = cx + cosA * (hubR * 0.65);
        const ay = cy + sinA * (hubR * 0.65);
        const bx = cx + cosA * armLen;
        const by = cy + sinA * armLen;
        const fx = bx + leadX * footLen;
        const fy = by + leadY * footLen;

        colliders.push(
          {
            kind: 'capsule',
            id: `${a.id}-shank`,
            partGroup: a.id,
            ax,
            ay,
            bx,
            by,
            radius: thick * 0.5,
            vx: 0,
            vy: 0,
            pivotX: cx,
            pivotY: cy,
            omega: a.om,
          },
          {
            kind: 'capsule',
            id: `${a.id}-foot`,
            partGroup: a.id,
            ax: bx,
            ay: by,
            bx: fx,
            by: fy,
            radius: thick * 0.48,
            vx: 0,
            vy: 0,
            pivotX: cx,
            pivotY: cy,
            omega: a.om,
          }
        );

        renderBeams.push(
          { ax, ay, bx, by, width: thick, hasBolts: true, hasHazard: true, role: 'arm' },
          { ax: bx, ay: by, bx: fx, by: fy, width: thick * 0.94, hasBolts: true, role: 'arm' }
        );
      }

      renderGears.push({
        x: cx,
        y: cy,
        radius: hubR * 1.15,
        teeth: 14,
        angle: angA,
        innerRadius: hubR * 0.45,
        hasBolts: true,
      });

      spawnPorts.push(
        { x: cx, y: cy - R * 0.72, dirX: 0, dirY: -1, spread: 0.65 },
        { x: cx, y: cy + R * 0.72, dirX: 0, dirY: 1, spread: 0.65 },
        { x: cx - R * 0.68, y: cy, dirX: -1, dirY: 0, spread: 0.65 },
        { x: cx + R * 0.68, y: cy, dirX: 1, dirY: 0, spread: 0.65 }
      );

      occupiedArea = Math.PI * hubR * hubR + 2 * (armLen + footLen) * thick;
      break;
    }

    // =========================================================================
    // 14. WALL ARMS — Two twin-arm rotary crushers built into left & right walls alternating!
    // =========================================================================
    case 'wall-arms': {
      const baseW = 1.6;
      const omega = baseW * effectiveSpeed;
      const wallOffX = R * 0.84;
      const armLen = R * 0.56 * s;
      const footLen = R * 0.2 * s;
      const thick = R * 0.082 * s;
      const gearR = R * 0.14 * s;

      strokePhase = ((cycleTime * baseW / Math.PI) % 1 + 1) % 1;

      // Left wall crusher (phase 0) and Right wall crusher (phase PI/2 => alternating left-right-left-right!)
      const mounts = [
        { id: 'wa-left', px: cx - wallOffX, py: cy, phaseOff: 0, inwardDir: 1 },
        { id: 'wa-right', px: cx + wallOffX, py: cy, phaseOff: Math.PI * 0.5, inwardDir: -1 },
      ];

      for (const m of mounts) {
        const baseA = cycleTime * baseW + m.phaseOff;
        // Two counter-rotating L-arms on each wall mount
        const subArms = [
          { subId: `${m.id}-u`, ang: baseA, om: omega, dir: 1 },
          { subId: `${m.id}-d`, ang: -baseA + Math.PI, om: -omega, dir: -1 },
        ];

        for (const sa of subArms) {
          const cosA = Math.cos(sa.ang);
          const sinA = Math.sin(sa.ang);
          const leadX = -sinA * sa.dir;
          const leadY = cosA * sa.dir;

          const ax = m.px + cosA * (gearR * 0.55);
          const ay = m.py + sinA * (gearR * 0.55);
          const bx = m.px + cosA * armLen;
          const by = m.py + sinA * armLen;
          const fx = bx + leadX * footLen;
          const fy = by + leadY * footLen;

          colliders.push(
            {
              kind: 'capsule',
              id: `${sa.subId}-shank`,
              partGroup: sa.subId,
              ax,
              ay,
              bx,
              by,
              radius: thick * 0.5,
              vx: 0,
              vy: 0,
              pivotX: m.px,
              pivotY: m.py,
              omega: sa.om,
            },
            {
              kind: 'capsule',
              id: `${sa.subId}-foot`,
              partGroup: sa.subId,
              ax: bx,
              ay: by,
              bx: fx,
              by: fy,
              radius: thick * 0.48,
              vx: 0,
              vy: 0,
              pivotX: m.px,
              pivotY: m.py,
              omega: sa.om,
            }
          );

          renderBeams.push(
            { ax, ay, bx, by, width: thick, hasBolts: true, role: 'arm' },
            { ax: bx, ay: by, bx: fx, by: fy, width: thick * 0.92, role: 'arm' }
          );
        }

        renderGears.push({
          x: m.px,
          y: m.py,
          radius: gearR,
          teeth: 12,
          angle: baseA,
          innerRadius: gearR * 0.45,
          hasBolts: true,
        });

        spawnPorts.push({
          x: m.px + m.inwardDir * R * 0.46,
          y: m.py,
          dirX: m.inwardDir,
          dirY: 0,
          spread: 0.9,
        });
      }

      occupiedArea = 2 * Math.PI * gearR * gearR + 4 * (armLen + footLen) * thick;
      break;
    }
  }

  const totalRot = baseRotRad + constRotOmega * elapsedSec;
  return transformState(
    {
      colliders,
      renderPistons,
      renderGears,
      renderPlates,
      renderArcs,
      renderBeams,
      spawnPorts,
      occupiedArea,
      slamImpulse,
      steamVents,
      strokePhase,
    },
    cx,
    cy,
    totalRot,
    constRotOmega
  );
}
