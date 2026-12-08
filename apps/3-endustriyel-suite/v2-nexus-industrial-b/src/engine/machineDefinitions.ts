import { AnyCrusherMachineId, CrusherConfig } from '../types/simulation';
import { Point2D } from './geometry';

export interface MachineCollider {
  id: string;
  bodyGroup: number; // parts with different bodyGroup can pinch a ball between them!
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number; // half-thickness of the steel bar / jaw
  vax: number;
  vay: number;
  vbx: number;
  vby: number;
  isActive: boolean; // moving jaw or active crushing edge
  kind: 'ram' | 'hook' | 'blade' | 'gear_tooth' | 'anvil' | 'piston' | 'hammer' | 'ramp';
  colorAccent?: string;
}

export interface HydraulicCylinderVisual {
  type: 'hydraulic_cylinder';
  mountX: number;
  mountY: number;
  headX: number;
  headY: number;
  boreWidth: number;
  rodWidth: number;
  strokeRatio: number; // 0..1
  hasHose?: boolean;
}

export interface GearVisual {
  type: 'spur_gear';
  x: number;
  y: number;
  pitchRadius: number;
  teeth: number;
  angle: number;
  hubRadius: number;
}

export interface BearingHubVisual {
  type: 'bearing_hub';
  x: number;
  y: number;
  radius: number;
  angle: number;
  bolts?: number;
}

export interface CrankRodVisual {
  type: 'crank_rod';
  crankX: number;
  crankY: number;
  pinX: number;
  pinY: number;
  pistonX: number;
  pistonY: number;
  flywheelRadius: number;
  angle: number;
}

export interface PlatenPolygonVisual {
  type: 'steel_polygon';
  points: Point2D[];
  hazardStripes?: boolean;
  isBeveledBlade?: boolean;
  glowColor?: string;
  label?: string;
}

export interface CapsuleArmVisual {
  type: 'steel_arm';
  ax: number;
  ay: number;
  bx: number;
  by: number;
  thickness: number;
  hazardTip?: boolean;
  glowColor?: string;
}

export type IndustrialVisualPart =
  | HydraulicCylinderVisual
  | GearVisual
  | BearingHubVisual
  | CrankRodVisual
  | PlatenPolygonVisual
  | CapsuleArmVisual;

export interface MachineFrameOutput {
  colliders: MachineCollider[];
  visuals: IndustrialVisualPart[];
  slamEvent: boolean; // true on peak closure strike for sound & frame recoil
  slamIntensity: number;
  pressureWaveDir?: { x: number; y: number; originX: number; originY: number; strength: number } | null;
  gearAttractor?: { points: { x: number; y: number; strength: number }[] } | null;
  crushZonePoints: Point2D[]; // optional subtle danger-zone indicator
}

export interface MachineCatalogItem {
  id: AnyCrusherMachineId;
  module: 'nexusbox' | 'splitworks' | 'bimball';
  name: string;
  nameTr: string;
  description: string;
  descriptionTr: string;
}

export const MACHINE_CATALOG: MachineCatalogItem[] = [
  // NexusBoxLab (14)
  { id: 'c_press', module: 'nexusbox', name: 'C-Press', nameTr: 'C-Pres (Hidrolik)', description: 'Two C-shaped hydraulic rams slam shut in the center', descriptionTr: 'Ortada kenetlenen iki ağır C tipi hidrolik koç' },
  { id: 'quad_smash', module: 'nexusbox', name: 'Quad Smash', nameTr: 'Dörtlü Ezici', description: 'Four diagonal plates box the center into a shrinking diamond', descriptionTr: 'Dört köşeden merkeze kapanan çapraz çelik plakalar' },
  { id: 'pipe_and_fork', module: 'nexusbox', name: 'Pipe & Fork', nameTr: 'Boru ve Çatal', description: 'Vertical hydraulic pipe drives deep into a rising steel fork', descriptionTr: 'Yükselen C çatalın içine dalan dikey hidrolik mil' },
  { id: 'revolver', module: 'nexusbox', name: 'Revolver', nameTr: 'Revolver Rotor', description: 'Spinning L-arm pins balls against 5 fixed radial anvil spokes', descriptionTr: '5 sabit örs koluna karşı topları sıkıştıran döner kol' },
  { id: 'chevrons', module: 'nexusbox', name: 'Chevrons', nameTr: 'V-Kamalar', description: 'Two V-shaped wedges sweep across and intersect in the middle', descriptionTr: 'Karşılıklı geçerek çapraz sıkıştırma yapan V kamalar' },
  { id: 'the_hawk', module: 'nexusbox', name: 'The Hawk', nameTr: 'Şahin Kıskacı', description: 'Two hinged scoop rams fold into a sealed box and smash', descriptionTr: 'Menteşeli iki kolla toplayıp kapalı kutuda ezen mekanizma' },
  { id: 'hook_crush', module: 'nexusbox', name: 'Hook Crush', nameTr: 'S-Kanca Ezici', description: 'Two counter-rotating S-hooks close lens-shaped pinch pockets', descriptionTr: 'Ters dönen iki S-kanca ile sürekli cep sıkıştırma' },
  { id: 'corner_hooks', module: 'nexusbox', name: 'Corner Hooks', nameTr: 'Köşe Kancaları', description: 'Four corner-pinned curved hooks sweep walls and center', descriptionTr: 'Dört köşeden merkeze ve duvara süpüren döner kancalar' },
  { id: 'big_press', module: 'nexusbox', name: 'Big Press', nameTr: 'Büyük Pres', description: 'Massive single overhead platen slams onto the floor anvil', descriptionTr: 'Ağır tek parça hidrolik pres başlığı alt örse iner' },
  { id: 'twin_sticks', module: 'nexusbox', name: 'Twin Sticks', nameTr: 'İkiz Kepçeler', description: 'Two counter-rotating wall scoops gather crowds and smash head-on', descriptionTr: 'Duvar boyu toplayıp merkezde çarpışan ikiz kepçeler' },
  { id: 'spinning_hooks', module: 'nexusbox', name: 'Spinning Hooks', nameTr: 'Merkez Kancalar', description: 'Sun-gear twin half-circle hooks pinching twice per revolution', descriptionTr: 'Merkez dişliye bağlı ters yönlü yarım daire kancalar' },
  { id: 'beat_hooks', module: 'nexusbox', name: 'Beat Hooks', nameTr: 'Ritim Kancaları', description: 'Top and bottom gear-driven hooks clap shut at center', descriptionTr: 'Üst ve alt dişlilerden güç alıp ortada kenetlenen kancalar' },
  { id: 'beat_arms', module: 'nexusbox', name: 'Beat Arms', nameTr: 'L-Kol Çarpışması', description: 'Two center L-arms rotate oppositely, clamping front jaws twice/turn', descriptionTr: 'Ters dönüp turda iki kez ön ayaklarıyla ezen L-kollar' },
  { id: 'wall_arms', module: 'nexusbox', name: 'Wall Arms', nameTr: 'Duvar Kolları', description: 'Alternating left and right wall-mounted twin-arm crushers', descriptionTr: 'Sağ ve sol duvarda sırayla kapanan ikiz kırıcılar' },

  // Splitworks (8)
  { id: 'sw_hydraulic_press', module: 'splitworks', name: 'Hydraulic Press', nameTr: 'Endüstriyel Hidrolik Pres', description: 'Heavy H-frame hydraulic cylinder pressing onto hardened anvil', descriptionTr: 'Ağır H-şasi hidrolik silindir ve sertleştirilmiş alt örs' },
  { id: 'sw_gear_crusher', module: 'splitworks', name: 'Gear Crusher', nameTr: 'Dişli Kırıcı', description: 'Twin intermeshing industrial spur gears crushing at the nip point', descriptionTr: 'Birbirine geçen çift sanayi tipi düz dişli kırıcı' },
  { id: 'sw_v_twin_engine', module: 'splitworks', name: 'V-Twin Engine', nameTr: 'V-Twin Motor Pistonu', description: '90° V-twin crankshaft & connecting rods compressing twin cylinders', descriptionTr: '90° V-motor krank mili ve ikiz silindir sıkıştırması' },
  { id: 'sw_stamp_mill', module: 'splitworks', name: 'Stamp Mill', nameTr: 'Üçlü Dövme Değirmeni', description: '3-head camshaft stamp battery lifting and dropping iron shoes', descriptionTr: 'Kam miliyle kaldırılıp bırakılan 3 başlı ağır dökme çekiç' },
  { id: 'sw_giant_scissors', module: 'splitworks', name: 'Giant Pair of Scissors', nameTr: 'Dev Endüstriyel Makas', description: 'Pivoted forged steel shear blades scissoring shut', descriptionTr: 'Dövmeli çelik dev makas bıçaklarının kesme hareketi' },
  { id: 'sw_trip_hammer', module: 'splitworks', name: 'Giant Trip Hammer', nameTr: 'Kamlı Dövme Çekici', description: 'Toothed cam wheel lifts heavy beam hammer to slam anvil', descriptionTr: 'Dişli kam tekeriyle kalkıp örse inen ağır demirci çekici' },
  { id: 'sw_metronome', module: 'splitworks', name: 'Giant Metronome', nameTr: 'Dev Endüstriyel Sarkaç', description: 'Heavy inverted pendulum arm smashing against twin side anvils', descriptionTr: 'İki yan örs bloğuna çarpan ters ağır sarkaç kolu' },
  { id: 'sw_guillotine', module: 'splitworks', name: 'Guillotine', nameTr: 'Endüstriyel Giyotin', description: 'Slotted vertical tower hoists angled bevel blade for free-fall slam', descriptionTr: 'Kılavuz kulede yukarı çekilip serbest düşüşle inen açılı bıçak' },

  // BimBall Studio (All 9 Viral Machines)
  { id: 'bb_swing_crush', module: 'bimball', name: 'Swing Crush', nameTr: 'Sarkaç Çekiç + Şok Dalgası', description: 'Swinging sledgehammer between ramps with crowd pressure waves', descriptionTr: 'Rampalar arası salınan balyoz ve basınç dalgası' },
  { id: 'bb_hook_crush', module: 'bimball', name: 'Hook Crush', nameTr: 'Kanca Çemberi', description: 'Spinning ring of curved hooks sweeping and squeezing balls', descriptionTr: 'Dönen kancalı halka ile duvar arası sıkıştırma' },
  { id: 'bb_color_takeover', module: 'bimball', name: 'Color Takeover', nameTr: 'Renk Alan Savaşı', description: 'Teams paint grid tiles, clash on contact and trigger rush lines', descriptionTr: 'Takımlar kareleri boyar, çarpışır ve cephe yarar' },
  { id: 'bb_ring_doubler', module: 'bimball', name: 'Ring Doubler', nameTr: 'Kristal Çiftleyici', description: 'Pairs of gems spawn inside ring; touching doubles balls until burst', descriptionTr: 'Halkada çıkan elmaslara değen toplar katlanır ve halka patlar' },
  { id: 'bb_gear_crusher', module: 'bimball', name: 'Gear Crusher', nameTr: 'Çekimli Dişli Kırıcı', description: 'Magnetic pull draws balls into heavy rotating gear teeth', descriptionTr: 'Manyetik çekimle topları dişli çarkların arasına çeken sistem' },
  { id: 'bb_growing_ball', module: 'bimball', name: 'Growing Ball', nameTr: 'Büyüyen Top / Küçülen Halka', description: 'Ball grows with every bounce (or ring shrinks) until shatter', descriptionTr: 'Her sekmede büyüyen top veya daralan halka sonunda patlar' },
  { id: 'bb_piston_squeeze', module: 'bimball', name: 'Piston Squeeze', nameTr: 'Piston Sıkıştırma', description: 'Reciprocating lateral hydraulic piston pinning balls against wall', descriptionTr: 'Yatay piston kolu ile duvar arasına sıkıştıran mekanizma' },
  { id: 'bb_wall_press', module: 'bimball', name: 'Wall Press', nameTr: 'Karşılıklı Duvar Presi', description: 'Twin opposing wall platens pressing inward on rhythmic beats', descriptionTr: 'İki duvardan ritmik vuruşlarla merkeze kapanan presler' },
  { id: 'bb_spinning_blades', module: 'bimball', name: 'Spinning Blades', nameTr: 'Dönen Bıçak Yıldızı', description: 'Fixed star blades + sweeping rotary arm splitting balls cleanly', descriptionTr: 'Sabit yıldız bıçaklar ve süpüren döner kolla çiftleme' },
];

interface RawPart {
  id: string;
  bodyGroup: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  isActive: boolean;
  kind: MachineCollider['kind'];
  colorAccent?: string;
}

interface RawMachinePose {
  parts: RawPart[];
  visuals: IndustrialVisualPart[];
  slamEvent: boolean;
  slamIntensity: number;
  pressureWaveDir?: { x: number; y: number; originX: number; originY: number; strength: number } | null;
  gearAttractor?: { points: { x: number; y: number; strength: number }[] } | null;
  crushZonePoints: Point2D[];
}

function rotPoint(x: number, y: number, cx: number, cy: number, angle: number): Point2D {
  if (angle === 0) return { x, y };
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = x - cx;
  const dy = y - cy;
  return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
}

// Fast-strike, slow-return hydraulic stroke curve: 0 (retracted) -> 1 (closed) -> 0
function hydraulicStrikeCurve(u: number): number {
  // u in [0, 1)
  if (u < 0.25) {
    // Rapid power strike (cubic ease in)
    const p = u / 0.25;
    return p * p * (3 - 2 * p);
  } else if (u < 0.36) {
    // Dwell under high clamping pressure
    return 1;
  } else {
    // Heavy slow hydraulic return
    const p = (u - 0.36) / 0.64;
    return 1 - p * p * (3 - 2 * p);
  }
}

function addArcSegments(
  parts: RawPart[],
  visuals: IndustrialVisualPart[],
  idPrefix: string,
  bodyGroup: number,
  arcCx: number,
  arcCy: number,
  arcR: number,
  startAng: number,
  endAng: number,
  steps: number,
  thickness: number,
  isActive: boolean,
  kind: MachineCollider['kind'],
  glowColor?: string
) {
  let prevX = arcCx + Math.cos(startAng) * arcR;
  let prevY = arcCy + Math.sin(startAng) * arcR;
  for (let i = 1; i <= steps; i++) {
    const a = startAng + (i / steps) * (endAng - startAng);
    const nx = arcCx + Math.cos(a) * arcR;
    const ny = arcCy + Math.sin(a) * arcR;
    parts.push({
      id: `${idPrefix}_${i}`,
      bodyGroup,
      ax: prevX,
      ay: prevY,
      bx: nx,
      by: ny,
      radius: thickness,
      isActive,
      kind,
    });
    visuals.push({
      type: 'steel_arm',
      ax: prevX,
      ay: prevY,
      bx: nx,
      by: ny,
      thickness,
      hazardTip: i === steps,
      glowColor,
    });
    prevX = nx;
    prevY = ny;
  }
}

function addGearColliders(
  parts: RawPart[],
  visuals: IndustrialVisualPart[],
  idPrefix: string,
  bodyGroup: number,
  gx: number,
  gy: number,
  pitchR: number,
  teeth: number,
  angle: number,
  toothHeight: number
) {
  visuals.push({
    type: 'spur_gear',
    x: gx,
    y: gy,
    pitchRadius: pitchR,
    teeth,
    angle,
    hubRadius: pitchR * 0.32,
  });

  const innerR = pitchR - toothHeight * 0.45;
  const outerR = pitchR + toothHeight * 0.65;

  for (let i = 0; i < teeth; i++) {
    const baseA = angle + (i / teeth) * Math.PI * 2;
    const halfStep = Math.PI / teeth;
    // Left flank, tip, right flank as sturdy capsule ribs protruding radially
    const p1x = gx + Math.cos(baseA - halfStep * 0.38) * innerR;
    const p1y = gy + Math.sin(baseA - halfStep * 0.38) * innerR;
    const p2x = gx + Math.cos(baseA) * outerR;
    const p2y = gy + Math.sin(baseA) * outerR;
    const p3x = gx + Math.cos(baseA + halfStep * 0.38) * innerR;
    const p3y = gy + Math.sin(baseA + halfStep * 0.38) * innerR;

    parts.push({
      id: `${idPrefix}_tL_${i}`,
      bodyGroup,
      ax: p1x,
      ay: p1y,
      bx: p2x,
      by: p2y,
      radius: Math.max(4, toothHeight * 0.28),
      isActive: true,
      kind: 'gear_tooth',
    });
    parts.push({
      id: `${idPrefix}_tR_${i}`,
      bodyGroup,
      ax: p2x,
      ay: p2y,
      bx: p3x,
      by: p3y,
      radius: Math.max(4, toothHeight * 0.28),
      isActive: true,
      kind: 'gear_tooth',
    });
  }
}

function computeRawPose(
  machineId: AnyCrusherMachineId,
  cx: number,
  cy: number,
  R: number,
  t: number,
  config: CrusherConfig
): RawMachinePose {
  const parts: RawPart[] = [];
  const visuals: IndustrialVisualPart[] = [];
  const crushZonePoints: Point2D[] = [];
  const s = config.ramScale;
  const speed = config.machineSpeed;
  const phase = t * speed;
  let slamEvent = false;
  let slamIntensity = 0.6;
  let pressureWaveDir: RawMachinePose['pressureWaveDir'] = null;
  let gearAttractor: RawMachinePose['gearAttractor'] = null;

  const globalAngle = config.constantRotation * t;

  switch (machineId) {
    // 1. C-PRESS (Two hydraulic C-rams slamming in middle)
    case 'c_press': {
      const cycle = (phase * 0.42) % 1;
      const stroke = hydraulicStrikeCurve(cycle);
      slamEvent = cycle > 0.23 && cycle < 0.26;
      const maxTravel = R * 0.74;
      const jawGap = (1 - stroke) * maxTravel + 9 * s;
      const cHeight = R * 0.74 * s;
      const cLip = R * 0.28 * s;
      const thick = 11 * s;

      for (const side of [-1, 1]) {
        const bg = side === -1 ? 1 : 2;
        const faceX = cx + side * jawGap;
        const backX = faceX + side * cLip;

        // Hydraulic cylinder visual anchored outside ring
        visuals.push({
          type: 'hydraulic_cylinder',
          mountX: cx + side * (R * 1.18),
          mountY: cy,
          headX: faceX + side * thick * 1.4,
          headY: cy,
          boreWidth: 32 * s,
          rodWidth: 14 * s,
          strokeRatio: stroke,
          hasHose: true,
        });

        // C-jaw polygon visual
        visuals.push({
          type: 'steel_polygon',
          hazardStripes: true,
          points: [
            { x: backX, y: cy - cHeight },
            { x: faceX - side * thick * 0.3, y: cy - cHeight },
            { x: faceX - side * thick * 0.3, y: cy - cHeight + thick * 1.6 },
            { x: faceX + side * thick * 0.4, y: cy - cHeight + thick * 1.6 },
            { x: faceX + side * thick * 0.4, y: cy + cHeight - thick * 1.6 },
            { x: faceX - side * thick * 0.3, y: cy + cHeight - thick * 1.6 },
            { x: faceX - side * thick * 0.3, y: cy + cHeight },
            { x: backX, y: cy + cHeight },
          ],
        });

        // Vertical spine
        parts.push({ id: `c_${side}_spine`, bodyGroup: bg, ax: faceX, ay: cy - cHeight, bx: faceX, by: cy + cHeight, radius: thick, isActive: true, kind: 'ram' });
        // Top & bottom lips
        parts.push({ id: `c_${side}_top`, bodyGroup: bg, ax: faceX, ay: cy - cHeight, bx: backX, by: cy - cHeight, radius: thick, isActive: true, kind: 'ram' });
        parts.push({ id: `c_${side}_bot`, bodyGroup: bg, ax: faceX, ay: cy + cHeight, bx: backX, by: cy + cHeight, radius: thick, isActive: true, kind: 'ram' });
      }
      crushZonePoints.push({ x: cx, y: cy });
      break;
    }

    // 2. QUAD SMASH (4 diagonal plates boxing a shrinking diamond)
    case 'quad_smash': {
      const cycle = (phase * 0.4) % 1;
      const stroke = hydraulicStrikeCurve(cycle);
      slamEvent = cycle > 0.23 && cycle < 0.26;
      const dist = R * 0.84 * (1 - stroke * 0.86) + 12 * s;
      const plateHalf = R * 0.34 * s;
      const thick = 11 * s;

      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI / 4) + (i * Math.PI) / 2;
        const nx = Math.cos(ang);
        const ny = Math.sin(ang);
        const tx = -ny;
        const ty = nx;
        const pcx = cx + nx * dist;
        const pcy = cy + ny * dist;

        visuals.push({
          type: 'hydraulic_cylinder',
          mountX: cx + nx * R * 1.15,
          mountY: cy + ny * R * 1.15,
          headX: pcx,
          headY: pcy,
          boreWidth: 26 * s,
          rodWidth: 11 * s,
          strokeRatio: stroke,
        });

        const ax = pcx - tx * plateHalf;
        const ay = pcy - ty * plateHalf;
        const bx = pcx + tx * plateHalf;
        const by = pcy + ty * plateHalf;

        parts.push({ id: `quad_${i}`, bodyGroup: i + 1, ax, ay, bx, by, radius: thick, isActive: true, kind: 'ram' });
        visuals.push({ type: 'steel_arm', ax, ay, bx, by, thickness: thick, hazardTip: true });
      }
      crushZonePoints.push({ x: cx, y: cy });
      break;
    }

    // 3. PIPE & FORK (Pipe drives down into rising fork)
    case 'pipe_and_fork': {
      const cycle = (phase * 0.56) % 1;
      const stroke = hydraulicStrikeCurve(cycle);
      slamEvent = cycle > 0.23 && cycle < 0.26;
      const thick = 11 * s;

      // Top wide hydraulic ram pipe plunges deep into fork pocket
      const pipeTipY = cy - R * 0.45 + stroke * R * 0.94;
      const pipeTopY = cy - R * 1.15;
      visuals.push({
        type: 'hydraulic_cylinder',
        mountX: cx,
        mountY: cy - R * 1.24,
        headX: cx,
        headY: pipeTipY,
        boreWidth: 48 * s,
        rodWidth: 26 * s,
        strokeRatio: stroke,
        hasHose: true,
      });
      parts.push({ id: 'pf_pipe', bodyGroup: 1, ax: cx, ay: pipeTopY, bx: cx, by: pipeTipY, radius: 34 * s, isActive: true, kind: 'piston' });
      visuals.push({ type: 'steel_arm', ax: cx, ay: pipeTopY, bx: cx, by: pipeTipY, thickness: 34 * s, hazardTip: true });

      // Bottom flared U-fork rests near floor and rises to catch balls
      const forkBaseY = cy + R * 0.86 - stroke * R * 0.34;
      const forkBaseHalfW = 46 * s;
      const forkMouthHalfW = 76 * s;
      const forkHeight = R * 0.52 * s;
      visuals.push({
        type: 'hydraulic_cylinder',
        mountX: cx,
        mountY: cy + R * 1.24,
        headX: cx,
        headY: forkBaseY,
        boreWidth: 32 * s,
        rodWidth: 14 * s,
        strokeRatio: stroke,
      });

      const fpts = [
        { x: cx - forkMouthHalfW, y: forkBaseY - forkHeight },
        { x: cx - forkBaseHalfW, y: forkBaseY },
        { x: cx + forkBaseHalfW, y: forkBaseY },
        { x: cx + forkMouthHalfW, y: forkBaseY - forkHeight },
      ];
      parts.push({ id: 'pf_fork_L', bodyGroup: 2, ax: fpts[0].x, ay: fpts[0].y, bx: fpts[1].x, by: fpts[1].y, radius: thick, isActive: true, kind: 'ram' });
      parts.push({ id: 'pf_fork_B', bodyGroup: 2, ax: fpts[1].x, ay: fpts[1].y, bx: fpts[2].x, by: fpts[2].y, radius: thick, isActive: true, kind: 'ram' });
      parts.push({ id: 'pf_fork_R', bodyGroup: 2, ax: fpts[2].x, ay: fpts[2].y, bx: fpts[3].x, by: fpts[3].y, radius: thick, isActive: true, kind: 'ram' });
      visuals.push({ type: 'steel_arm', ax: fpts[0].x, ay: fpts[0].y, bx: fpts[1].x, by: fpts[1].y, thickness: thick, hazardTip: true });
      visuals.push({ type: 'steel_arm', ax: fpts[1].x, ay: fpts[1].y, bx: fpts[2].x, by: fpts[2].y, thickness: thick });
      visuals.push({ type: 'steel_arm', ax: fpts[2].x, ay: fpts[2].y, bx: fpts[3].x, by: fpts[3].y, thickness: thick, hazardTip: true });
      crushZonePoints.push({ x: cx, y: forkBaseY - 12 });
      break;
    }

    // 4. REVOLVER (5 fixed radial anvil spokes + spinning L-arm)
    case 'revolver': {
      const spokeLen = R * 0.88;
      const thick = 10 * s;
      // 5 fixed spokes extending nearly to outer wall
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const ax = cx + Math.cos(a) * (16 * s);
        const ay = cy + Math.sin(a) * (16 * s);
        const bx = cx + Math.cos(a) * spokeLen;
        const by = cy + Math.sin(a) * spokeLen;
        parts.push({ id: `rev_spoke_${i}`, bodyGroup: 1, ax, ay, bx, by, radius: thick, isActive: false, kind: 'anvil' });
        visuals.push({ type: 'steel_arm', ax, ay, bx, by, thickness: thick });
      }
      // Spinning sweeping arm + wide L-foot
      const armAng = phase * 2.25;
      const armR = R * 0.94;
      const tipX = cx + Math.cos(armAng) * armR;
      const tipY = cy + Math.sin(armAng) * armR;
      const footAng = armAng + 0.42;
      const footX = cx + Math.cos(footAng) * (R * 0.62);
      const footY = cy + Math.sin(footAng) * (R * 0.62);

      parts.push({ id: 'rev_arm', bodyGroup: 2, ax: cx, ay: cy, bx: tipX, by: tipY, radius: 12 * s, isActive: true, kind: 'ram' });
      parts.push({ id: 'rev_foot', bodyGroup: 2, ax: tipX, ay: tipY, bx: footX, by: footY, radius: 11 * s, isActive: true, kind: 'ram' });
      visuals.push({ type: 'steel_arm', ax: cx, ay: cy, bx: tipX, by: tipY, thickness: 12 * s, hazardTip: true });
      visuals.push({ type: 'steel_arm', ax: tipX, ay: tipY, bx: footX, by: footY, thickness: 11 * s, hazardTip: true });
      visuals.push({ type: 'bearing_hub', x: cx, y: cy, radius: 22 * s, angle: armAng, bolts: 6 });
      break;
    }

    // 5. CHEVRONS (Two V-wedges sweeping across and crossing)
    case 'chevrons': {
      const sweep = Math.sin(phase * 1.9);
      const offset = sweep * R * 0.72;
      const vW = R * 0.4 * s;
      const vH = R * 0.72 * s;
      const thick = 10 * s;

      for (const side of [-1, 1]) {
        const bg = side === -1 ? 1 : 2;
        const tipX = cx + side * (-offset);
        const backX = tipX - side * vW;

        parts.push({ id: `chev_${side}_t`, bodyGroup: bg, ax: backX, ay: cy - vH, bx: tipX, by: cy, radius: thick, isActive: true, kind: 'ram' });
        parts.push({ id: `chev_${side}_b`, bodyGroup: bg, ax: tipX, ay: cy, bx: backX, by: cy + vH, radius: thick, isActive: true, kind: 'ram' });
        visuals.push({ type: 'steel_arm', ax: backX, ay: cy - vH, bx: tipX, by: cy, thickness: thick, hazardTip: true });
        visuals.push({ type: 'steel_arm', ax: tipX, ay: cy, bx: backX, by: cy + vH, thickness: thick, hazardTip: true });
        visuals.push({
          type: 'hydraulic_cylinder',
          mountX: cx - side * R * 1.15,
          mountY: cy,
          headX: tipX,
          headY: cy,
          boreWidth: 24 * s,
          rodWidth: 10 * s,
          strokeRatio: (sweep + 1) * 0.5,
        });
      }
      break;
    }

    // 6. THE HAWK (Two hinged scoop arms sweep low along floor, fold into sealed box & smash)
    case 'the_hawk': {
      const cycle = (phase * 0.54) % 1;
      const fold = hydraulicStrikeCurve(cycle); // 0 wide scoop -> 1 closed smash
      slamEvent = cycle > 0.23 && cycle < 0.26;
      const thick = 11 * s;
      const pivotY = cy + R * 0.76;
      const armLen = R * 0.84 * s;
      const legLen = R * 0.44 * s;

      for (const side of [-1, 1]) {
        const bg = side === -1 ? 1 : 2;
        const px = cx + side * R * 0.56 * (1 - fold * 0.74);
        const openAngle = side === -1 ? -Math.PI * 0.78 : -Math.PI * 0.22;
        const shutAngle = -Math.PI / 2;
        const a1 = openAngle + (shutAngle - openAngle) * fold;
        const elbowX = px + Math.cos(a1) * armLen;
        const elbowY = pivotY + Math.sin(a1) * armLen;
        const tipX = elbowX - side * legLen * (0.35 + 0.65 * fold);
        const tipY = elbowY + legLen * (0.45 * (1 - fold));

        parts.push({ id: `hawk_${side}_1`, bodyGroup: bg, ax: px, ay: pivotY, bx: elbowX, by: elbowY, radius: thick, isActive: true, kind: 'ram' });
        parts.push({ id: `hawk_${side}_2`, bodyGroup: bg, ax: elbowX, ay: elbowY, bx: tipX, by: tipY, radius: thick, isActive: true, kind: 'ram' });
        visuals.push({ type: 'steel_arm', ax: px, ay: pivotY, bx: elbowX, by: elbowY, thickness: thick });
        visuals.push({ type: 'steel_arm', ax: elbowX, ay: elbowY, bx: tipX, by: tipY, thickness: thick, hazardTip: true });
        visuals.push({ type: 'bearing_hub', x: px, y: pivotY, radius: 14 * s, angle: a1, bolts: 4 });
      }
      break;
    }

    // 7. HOOK CRUSH (Two counter-rotating S-shaped double hooks)
    case 'hook_crush': {
      const a1 = phase * 1.55;
      const a2 = -phase * 1.55 + Math.PI * 0.5;
      const thick = 10.5 * s;
      const armR = R * 0.64 * s;

      for (let h = 0; h < 2; h++) {
        const ang = h === 0 ? a1 : a2;
        const bg = h + 1;
        for (const end of [-1, 1]) {
          const baseAng = ang + (end === 1 ? 0 : Math.PI);
          const hubOffsetX = cx + Math.cos(baseAng) * armR * 0.54;
          const hubOffsetY = cy + Math.sin(baseAng) * armR * 0.54;
          addArcSegments(parts, visuals, `hc_${h}_${end}`, bg, hubOffsetX, hubOffsetY, armR * 0.72, baseAng - 0.9, baseAng + 1.65, 6, thick, true, 'hook');
        }
        parts.push({
          id: `hc_bar_${h}`,
          bodyGroup: bg,
          ax: cx - Math.cos(ang) * armR * 0.54,
          ay: cy - Math.sin(ang) * armR * 0.54,
          bx: cx + Math.cos(ang) * armR * 0.54,
          by: cy + Math.sin(ang) * armR * 0.54,
          radius: thick,
          isActive: true,
          kind: 'hook',
        });
        visuals.push({
          type: 'steel_arm',
          ax: cx - Math.cos(ang) * armR * 0.54,
          ay: cy - Math.sin(ang) * armR * 0.54,
          bx: cx + Math.cos(ang) * armR * 0.54,
          by: cy + Math.sin(ang) * armR * 0.54,
          thickness: thick,
        });
      }
      visuals.push({ type: 'bearing_hub', x: cx, y: cy, radius: 20 * s, angle: a1, bolts: 6 });
      break;
    }

    // 8. CORNER HOOKS (Four half-circle hooks pinned inside corners, crossing center & sweeping walls)
    case 'corner_hooks': {
      const thick = 10.5 * s;
      const cornerDist = R * 0.50;
      const arcR = R * 0.45 * s;
      for (let i = 0; i < 4; i++) {
        const ca = (Math.PI / 4) + (i * Math.PI) / 2;
        const px = cx + Math.cos(ca) * cornerDist;
        const py = cy + Math.sin(ca) * cornerDist;
        const dir = i % 2 === 0 ? 1 : -1;
        const spin = phase * 2.25 * dir + i * (Math.PI / 2);
        addArcSegments(parts, visuals, `ch_${i}`, i + 1, px, py, arcR, spin, spin + Math.PI * 1.1, 6, thick, true, 'hook');
        visuals.push({ type: 'bearing_hub', x: px, y: py, radius: 13 * s, angle: spin, bolts: 4 });
      }
      break;
    }

    // 9. BIG PRESS (Single giant overhead platen slamming onto wall-to-wall sealed anvil)
    case 'big_press': {
      const cycle = (phase * 0.56) % 1;
      const stroke = hydraulicStrikeCurve(cycle);
      slamEvent = cycle > 0.23 && cycle < 0.26;
      slamIntensity = 0.9;
      const halfW = R * 0.78 * s;
      const topY = cy - R * 0.54;
      const botY = cy + R * 0.60;
      const platenY = topY + stroke * (botY - topY - 22 * s);
      const thick = 16 * s;

      // Visual guide rails (balls stay free to bounce in/out across whole press bed)
      for (const side of [-1, 1]) {
        const colX = cx + side * (halfW + 14 * s);
        visuals.push({ type: 'steel_arm', ax: colX, ay: cy - R * 0.9, bx: colX, by: botY + 14, thickness: 8 * s });
      }

      visuals.push({
        type: 'hydraulic_cylinder',
        mountX: cx,
        mountY: cy - R * 1.25,
        headX: cx,
        headY: platenY - 14 * s,
        boreWidth: 52 * s,
        rodWidth: 26 * s,
        strokeRatio: stroke,
        hasHose: true,
      });

      visuals.push({
        type: 'steel_polygon',
        hazardStripes: true,
        points: [
          { x: cx - halfW, y: platenY - thick * 1.6 },
          { x: cx + halfW, y: platenY - thick * 1.6 },
          { x: cx + halfW, y: platenY + thick * 0.5 },
          { x: cx - halfW, y: platenY + thick * 0.5 },
        ],
      });

      parts.push({ id: 'bp_head', bodyGroup: 1, ax: cx - halfW, ay: platenY, bx: cx + halfW, by: platenY, radius: thick, isActive: true, kind: 'ram' });
      parts.push({ id: 'bp_anvil', bodyGroup: 2, ax: cx - R * 1.0, ay: botY, bx: cx + R * 1.0, by: botY, radius: 18 * s, isActive: false, kind: 'anvil' });
      visuals.push({ type: 'steel_arm', ax: cx - R * 1.0, ay: botY, bx: cx + R * 1.0, by: botY, thickness: 18 * s });
      break;
    }

    // 10. TWIN STICKS (Two counter-rotating wall scoops)
    case 'twin_sticks': {
      const a1 = phase * 1.65;
      const a2 = -phase * 1.65 + Math.PI;
      const reach = R * 0.88;
      const thick = 10 * s;

      for (let i = 0; i < 2; i++) {
        const a = i === 0 ? a1 : a2;
        const bg = i + 1;
        const tipX = cx + Math.cos(a) * reach;
        const tipY = cy + Math.sin(a) * reach;
        parts.push({ id: `ts_arm_${i}`, bodyGroup: bg, ax: cx, ay: cy, bx: tipX, by: tipY, radius: 8 * s, isActive: true, kind: 'ram' });
        visuals.push({ type: 'steel_arm', ax: cx, ay: cy, bx: tipX, by: tipY, thickness: 8 * s });
        // C-scoop curved along outer ring
        const dir = i === 0 ? 1 : -1;
        addArcSegments(parts, visuals, `ts_scoop_${i}`, bg, cx, cy, reach, a - 0.15 * dir, a + 0.42 * dir, 4, thick, true, 'hook');
      }
      visuals.push({ type: 'bearing_hub', x: cx, y: cy, radius: 20 * s, angle: a1, bolts: 6 });
      break;
    }

    // 11. SPINNING HOOKS (Two center-hub half-circle hooks rotating oppositely)
    case 'spinning_hooks': {
      const a1 = phase * 1.7;
      const a2 = -phase * 1.7;
      const arcR = R * 0.46 * s;
      const thick = 10.5 * s;

      for (let i = 0; i < 2; i++) {
        const a = i === 0 ? a1 : a2;
        const hcx = cx + Math.cos(a) * arcR;
        const hcy = cy + Math.sin(a) * arcR;
        addArcSegments(parts, visuals, `sh_${i}`, i + 1, hcx, hcy, arcR, a + Math.PI, a + Math.PI * 2.15, 7, thick, true, 'hook');
      }
      visuals.push({ type: 'spur_gear', x: cx, y: cy, pitchRadius: 26 * s, teeth: 10, angle: a1, hubRadius: 10 * s });
      break;
    }

    // 12. BEAT HOOKS (Top & bottom gear-driven hooks clapping shut across center)
    case 'beat_hooks': {
      const a = phase * 2.1;
      const offsetY = R * 0.36;
      const arcR = R * 0.56 * s;
      const thick = 11 * s;

      // Top hook
      const tpx = cx;
      const tpy = cy - offsetY;
      visuals.push({ type: 'spur_gear', x: tpx, y: tpy, pitchRadius: 26 * s, teeth: 12, angle: a, hubRadius: 10 * s });
      addArcSegments(parts, visuals, 'bh_top', 1, tpx, tpy, arcR, a, a + Math.PI * 1.15, 7, thick, true, 'hook');

      // Bottom hook counter-rotating so arcs sweep cleanly inside ring and intersect center
      const bpx = cx;
      const bpy = cy + offsetY;
      visuals.push({ type: 'spur_gear', x: bpx, y: bpy, pitchRadius: 26 * s, teeth: 12, angle: -a, hubRadius: 10 * s });
      addArcSegments(parts, visuals, 'bh_bot', 2, bpx, bpy, arcR, -a + Math.PI, -a + Math.PI * 2.15, 7, thick, true, 'hook');
      break;
    }

    // 13. BEAT ARMS (Two center L-arms turning oppositely)
    case 'beat_arms': {
      const a1 = phase * 1.7;
      const a2 = -phase * 1.7 + Math.PI;
      const leg = R * 0.68 * s;
      const foot = R * 0.34 * s;
      const thick = 10 * s;

      for (let i = 0; i < 2; i++) {
        const a = i === 0 ? a1 : a2;
        const dir = i === 0 ? 1 : -1;
        const ex = cx + Math.cos(a) * leg;
        const ey = cy + Math.sin(a) * leg;
        const fx = ex + Math.cos(a + dir * (Math.PI / 2)) * foot;
        const fy = ey + Math.sin(a + dir * (Math.PI / 2)) * foot;

        parts.push({ id: `ba_l_${i}`, bodyGroup: i + 1, ax: cx, ay: cy, bx: ex, by: ey, radius: thick, isActive: true, kind: 'ram' });
        parts.push({ id: `ba_f_${i}`, bodyGroup: i + 1, ax: ex, ay: ey, bx: fx, by: fy, radius: thick, isActive: true, kind: 'ram' });
        visuals.push({ type: 'steel_arm', ax: cx, ay: cy, bx: ex, by: ey, thickness: thick });
        visuals.push({ type: 'steel_arm', ax: ex, ay: ey, bx: fx, by: fy, thickness: thick, hazardTip: true });
      }
      visuals.push({ type: 'bearing_hub', x: cx, y: cy, radius: 19 * s, angle: a1, bolts: 6 });
      break;
    }

    // 14. WALL ARMS (Left and right wall twin-arm crushers alternating)
    case 'wall_arms': {
      const thick = 10 * s;
      const leg = R * 0.62 * s;
      const foot = R * 0.28 * s;
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const side = sideIdx === 0 ? -1 : 1;
        const wx = cx + side * R * 0.76;
        const phaseOffset = sideIdx * Math.PI * 0.5;
        const aTop = phase * 1.9 + phaseOffset;
        const aBot = -phase * 1.9 - phaseOffset;

        const tX = wx + Math.cos(aTop) * leg;
        const tY = cy + Math.sin(aTop) * leg;
        const tfX = tX + Math.cos(aTop + Math.PI / 2) * foot;
        const tfY = tY + Math.sin(aTop + Math.PI / 2) * foot;

        const bX = wx + Math.cos(aBot) * leg;
        const bY = cy + Math.sin(aBot) * leg;
        const bfX = bX + Math.cos(aBot - Math.PI / 2) * foot;
        const bfY = bY + Math.sin(aBot - Math.PI / 2) * foot;

        parts.push({ id: `wa_${sideIdx}_1`, bodyGroup: sideIdx * 2 + 1, ax: wx, ay: cy, bx: tX, by: tY, radius: thick, isActive: true, kind: 'ram' });
        parts.push({ id: `wa_${sideIdx}_1f`, bodyGroup: sideIdx * 2 + 1, ax: tX, ay: tY, bx: tfX, by: tfY, radius: thick, isActive: true, kind: 'ram' });
        parts.push({ id: `wa_${sideIdx}_2`, bodyGroup: sideIdx * 2 + 2, ax: wx, ay: cy, bx: bX, by: bY, radius: thick, isActive: true, kind: 'ram' });
        parts.push({ id: `wa_${sideIdx}_2f`, bodyGroup: sideIdx * 2 + 2, ax: bX, ay: bY, bx: bfX, by: bfY, radius: thick, isActive: true, kind: 'ram' });
        visuals.push({ type: 'steel_arm', ax: wx, ay: cy, bx: tX, by: tY, thickness: thick });
        visuals.push({ type: 'steel_arm', ax: tX, ay: tY, bx: tfX, by: tfY, thickness: thick, hazardTip: true });
        visuals.push({ type: 'steel_arm', ax: wx, ay: cy, bx: bX, by: bY, thickness: thick });
        visuals.push({ type: 'steel_arm', ax: bX, ay: bY, bx: bfX, by: bfY, thickness: thick, hazardTip: true });
        visuals.push({ type: 'bearing_hub', x: wx, y: cy, radius: 16 * s, angle: aTop, bolts: 4 });
      }
      break;
    }

    // ================= SPLITWORKS 8 MACHINES =================

    // SW 1. HYDRAULIC PRESS (H-frame industrial press)
    case 'sw_hydraulic_press': {
      const cycle = (phase * 0.45) % 1;
      const stroke = hydraulicStrikeCurve(cycle);
      slamEvent = cycle > 0.23 && cycle < 0.26;
      slamIntensity = 0.95;
      const halfW = R * 0.78 * s;
      const topY = cy - R * 0.64;
      const anvilY = cy + R * 0.62;
      const headY = topY + stroke * (anvilY - topY - 22 * s);
      const thick = 16 * s;

      // Industrial side guide columns (stationary H-frame rails)
      for (const side of [-1, 1]) {
        const colX = cx + side * (halfW + 14 * s);
        visuals.push({ type: 'steel_arm', ax: colX, ay: cy - R * 0.9, bx: colX, by: anvilY + 18, thickness: 8 * s });
      }
      visuals.push({
        type: 'hydraulic_cylinder',
        mountX: cx,
        mountY: cy - R * 1.25,
        headX: cx,
        headY: headY - 12,
        boreWidth: 54 * s,
        rodWidth: 26 * s,
        strokeRatio: stroke,
        hasHose: true,
      });
      visuals.push({
        type: 'steel_polygon',
        hazardStripes: true,
        points: [
          { x: cx - halfW, y: headY - 22 * s },
          { x: cx + halfW, y: headY - 22 * s },
          { x: cx + halfW, y: headY + 6 * s },
          { x: cx - halfW, y: headY + 6 * s },
        ],
      });
      parts.push({ id: 'sw_hp_head', bodyGroup: 1, ax: cx - halfW, ay: headY, bx: cx + halfW, by: headY, radius: thick, isActive: true, kind: 'ram' });
      parts.push({ id: 'sw_hp_anvil', bodyGroup: 2, ax: cx - R * 0.92, ay: anvilY, bx: cx + R * 0.92, by: anvilY, radius: 16 * s, isActive: false, kind: 'anvil' });
      visuals.push({ type: 'steel_arm', ax: cx - R * 0.92, ay: anvilY, bx: cx + R * 0.92, by: anvilY, thickness: 16 * s });
      break;
    }

    // SW 2. GEAR CRUSHER & BIMBALL GEAR CRUSHER
    case 'sw_gear_crusher':
    case 'bb_gear_crusher': {
      const pitchR = R * 0.41 * s;
      const sep = pitchR * 2.18;
      const a1 = phase * 1.95;
      const a2 = -phase * 1.95 + Math.PI / 8;
      const g1x = cx - sep * 0.5;
      const g2x = cx + sep * 0.5;
      const gy = cy + R * 0.25;

      addGearColliders(parts, visuals, 'gearL', 1, g1x, gy, pitchR, 8, a1, 20 * s);
      addGearColliders(parts, visuals, 'gearR', 2, g2x, gy, pitchR, 8, a2, 20 * s);
      visuals.push({ type: 'bearing_hub', x: g1x, y: gy, radius: 14 * s, angle: a1, bolts: 4 });
      visuals.push({ type: 'bearing_hub', x: g2x, y: gy, radius: 14 * s, angle: a2, bolts: 4 });

      // Upper funnel + lower center wedge anvil so balls crush in BOTH the gear nip AND lower gear teeth!
      for (const side of [-1, 1]) {
        const ax = cx + side * R * 0.96;
        const ay = cy - R * 0.26;
        const bx = cx + side * (sep * 0.36);
        const by = gy - pitchR * 0.85;
        parts.push({ id: `gc_chute_${side}`, bodyGroup: 10, ax, ay, bx, by, radius: 7 * s, isActive: false, kind: 'ramp' });
        visuals.push({ type: 'steel_arm', ax, ay, bx, by, thickness: 7 * s });
      }
      parts.push({ id: 'gc_wedge', bodyGroup: 10, ax: cx - R * 0.95, ay: cy + R * 0.78, bx: cx + R * 0.95, by: cy + R * 0.78, radius: 14 * s, isActive: false, kind: 'anvil' });
      visuals.push({ type: 'steel_arm', ax: cx - R * 0.95, ay: cy + R * 0.78, bx: cx + R * 0.95, by: cy + R * 0.78, thickness: 14 * s });

      gearAttractor = {
        points: [
          { x: g1x, y: gy, strength: 340 },
          { x: g2x, y: gy, strength: 340 },
          { x: cx, y: gy - 5, strength: 420 },
        ],
      };
      break;
    }

    // SW 3. V-TWIN ENGINE (Two 90-deg V-pistons compressing balls cleanly against cylinder heads & floor)
    case 'sw_v_twin_engine': {
      const crankAng = phase * 2.8;
      const crankX = cx;
      const crankY = cy + R * 0.62;
      const crankR = R * 0.34 * s;
      const rodLen = R * 0.64 * s;
      const cylHalfW = 58 * s;
      const thick = 16 * s;

      visuals.push({ type: 'bearing_hub', x: crankX, y: crankY, radius: crankR * 0.9, angle: crankAng, bolts: 6 });

      // Lower V-block sump floor keeps balls inside active V-piston sweep
      parts.push({ id: 'vt_sumpL', bodyGroup: 15, ax: cx - R * 0.96, ay: cy + R * 0.56, bx: cx, by: cy + R * 0.72, radius: 14 * s, isActive: false, kind: 'anvil' });
      parts.push({ id: 'vt_sumpR', bodyGroup: 15, ax: cx, ay: cy + R * 0.72, bx: cx + R * 0.96, by: cy + R * 0.56, radius: 14 * s, isActive: false, kind: 'anvil' });
      visuals.push({ type: 'steel_arm', ax: cx - R * 0.96, ay: cy + R * 0.56, bx: cx, by: cy + R * 0.72, thickness: 14 * s });
      visuals.push({ type: 'steel_arm', ax: cx, ay: cy + R * 0.72, bx: cx + R * 0.96, by: cy + R * 0.56, thickness: 14 * s });

      for (let c = 0; c < 2; c++) {
        const cylAngle = -Math.PI / 2 + (c === 0 ? -Math.PI / 4 : Math.PI / 4);
        const ux = Math.cos(cylAngle);
        const uy = Math.sin(cylAngle);
        const tx = -uy;
        const ty = ux;
        const pinAng = crankAng + c * Math.PI;
        const pinX = crankX + Math.cos(pinAng) * crankR;
        const pinY = crankY + Math.sin(pinAng) * crankR;

        const dx = pinX - crankX;
        const dy = pinY - crankY;
        const proj = dx * ux + dy * uy;
        const perp = dx * tx + dy * ty;
        const rem = Math.sqrt(Math.max(100, rodLen * rodLen - perp * perp));
        const pistonDist = proj + rem;
        const px = crankX + ux * pistonDist;
        const py = crankY + uy * pistonDist;

        const headDist = crankR + rodLen + 14 * s;
        const hx = crankX + ux * headDist;
        const hy = crankY + uy * headDist;

        const wStart = crankR * 1.1;
        const wEnd = headDist + 8;
        for (const side of [-1, 1]) {
          const ax = crankX + ux * wStart + tx * side * (cylHalfW + 10);
          const ay = crankY + uy * wStart + ty * side * (cylHalfW + 10);
          const bx = crankX + ux * wEnd + tx * side * (cylHalfW + 10);
          const by = crankY + uy * wEnd + ty * side * (cylHalfW + 10);
          visuals.push({ type: 'steel_arm', ax, ay, bx, by, thickness: 6 * s });
        }
        const hax = hx - tx * (cylHalfW + 10);
        const hay = hy - ty * (cylHalfW + 10);
        const hbx = hx + tx * (cylHalfW + 10);
        const hby = hy + ty * (cylHalfW + 10);
        parts.push({ id: `vt_head_${c}`, bodyGroup: 10 + c, ax: hax, ay: hay, bx: hbx, by: hby, radius: 12 * s, isActive: false, kind: 'anvil' });
        visuals.push({ type: 'steel_arm', ax: hax, ay: hay, bx: hbx, by: hby, thickness: 12 * s });

        const pax = px - tx * cylHalfW;
        const pay = py - ty * cylHalfW;
        const pbx = px + tx * cylHalfW;
        const pby = py + ty * cylHalfW;
        parts.push({ id: `vt_pis_${c}`, bodyGroup: c + 1, ax: pax, ay: pay, bx: pbx, by: pby, radius: thick, isActive: true, kind: 'piston' });
        visuals.push({ type: 'crank_rod', crankX, crankY, pinX, pinY, pistonX: px, pistonY: py, flywheelRadius: crankR * 0.9, angle: pinAng });
        visuals.push({ type: 'steel_arm', ax: pax, ay: pay, bx: pbx, by: pby, thickness: thick, hazardTip: true });
      }
      break;
    }

    // SW 4. STAMP MILL (3-head camshaft battery dropping wide shoes onto concave mortar anvil)
    case 'sw_stamp_mill': {
      const anvilY = cy + R * 0.62;
      const anvilW = R * 1.0 * s;
      // Slight concave V mortar trough gently feeds balls under the stamps!
      parts.push({ id: 'sm_anvilL', bodyGroup: 10, ax: cx - anvilW, ay: anvilY - 12, bx: cx, by: anvilY + 4, radius: 18 * s, isActive: false, kind: 'anvil' });
      parts.push({ id: 'sm_anvilR', bodyGroup: 10, ax: cx, ay: anvilY + 4, bx: cx + anvilW, by: anvilY - 12, radius: 18 * s, isActive: false, kind: 'anvil' });
      visuals.push({ type: 'steel_arm', ax: cx - anvilW, ay: anvilY - 12, bx: cx, by: anvilY + 4, thickness: 18 * s });
      visuals.push({ type: 'steel_arm', ax: cx, ay: anvilY + 4, bx: cx + anvilW, by: anvilY - 12, thickness: 18 * s });

      const camY = cy - R * 0.45;
      const shoeW = R * 0.31 * s;
      const dropH = R * 0.58;

      for (let i = 0; i < 3; i++) {
        const sx = cx + (i - 1) * (R * 0.56 * s);
        const u = ((phase * 0.72) + i * 0.333) % 1;
        let lift = 0;
        if (u < 0.45) lift = u / 0.45;
        else if (u < 0.72) {
          const d = (u - 0.45) / 0.27;
          lift = 1 - d * d;
        } else lift = 0;

        if (u > 0.70 && u < 0.74) slamEvent = true;

        const baseAnvil = anvilY - (i === 1 ? 0 : 8);
        const shoeY = baseAnvil - 20 * s - lift * dropH;
        visuals.push({ type: 'bearing_hub', x: sx, y: camY, radius: 18 * s, angle: phase * 3 + i * 2, bolts: 4 });
        visuals.push({ type: 'steel_arm', ax: sx, ay: camY - R * 0.35, bx: sx, by: shoeY, thickness: 7 * s });
        visuals.push({
          type: 'steel_polygon',
          hazardStripes: true,
          points: [
            { x: sx - shoeW, y: shoeY - 24 * s },
            { x: sx + shoeW, y: shoeY - 24 * s },
            { x: sx + shoeW, y: shoeY + 8 * s },
            { x: sx - shoeW, y: shoeY + 8 * s },
          ],
        });
        parts.push({ id: `sm_shoe_${i}`, bodyGroup: i + 1, ax: sx - shoeW, ay: shoeY, bx: sx + shoeW, by: shoeY, radius: 16 * s, isActive: true, kind: 'ram' });
        // Angled top shed roof prevents balls from resting on top of the stamp shoe
        parts.push({ id: `sm_shedL_${i}`, bodyGroup: i + 1, ax: sx - shoeW, ay: shoeY, bx: sx, by: shoeY - 26 * s, radius: 8 * s, isActive: true, kind: 'ram' });
        parts.push({ id: `sm_shedR_${i}`, bodyGroup: i + 1, ax: sx + shoeW, ay: shoeY, bx: sx, by: shoeY - 26 * s, radius: 8 * s, isActive: true, kind: 'ram' });
      }
      break;
    }

    // SW 5. GIANT SCISSORS (Forged industrial shear blades scissoring shut across whole arena)
    case 'sw_giant_scissors': {
      const cycle = (phase * 0.62) % 1;
      const shut = hydraulicStrikeCurve(cycle); // 0 wide open -> 1 closed
      slamEvent = cycle > 0.23 && cycle < 0.26;
      const pivotX = cx - R * 0.46;
      const pivotY = cy + R * 0.18;
      const bladeLen = R * 1.32 * s;
      const maxAngle = 0.78;
      const curAngle = maxAngle * (1 - shut * 0.96);
      const thick = 11 * s;

      for (const side of [-1, 1]) {
        const a = side * curAngle;
        const bx = pivotX + Math.cos(a) * bladeLen;
        const by = pivotY + Math.sin(a) * bladeLen;
        const hx = pivotX - Math.cos(a) * (R * 0.35);
        const hy = pivotY - Math.sin(a) * (R * 0.35);

        parts.push({ id: `sc_${side}`, bodyGroup: side === -1 ? 1 : 2, ax: pivotX, ay: pivotY, bx, by, radius: thick, isActive: true, kind: 'blade' });
        visuals.push({ type: 'steel_arm', ax: hx, ay: hy, bx, by, thickness: thick, hazardTip: true });
      }
      visuals.push({ type: 'bearing_hub', x: pivotX, y: pivotY, radius: 22 * s, angle: curAngle, bolts: 6 });
      break;
    }

    // SW 6. GIANT TRIP HAMMER (Cam-lifted heavy forge hammer slamming anvil)
    case 'sw_trip_hammer': {
      const cycle = (phase * 0.58) % 1;
      let lift = 0;
      if (cycle < 0.66) lift = cycle / 0.66;
      else if (cycle < 0.84) {
        const d = (cycle - 0.66) / 0.18;
        lift = 1 - d * d;
      } else lift = 0;
      slamEvent = cycle > 0.82 && cycle < 0.86;
      slamIntensity = 0.95;

      const pivotX = cx - R * 0.68;
      const pivotY = cy + R * 0.22;
      const anvilY = cy + R * 0.56;
      const beamLen = R * 1.16 * s;
      const angle = 0.18 - lift * 0.85;
      const headX = pivotX + Math.cos(angle) * beamLen;
      const headY = pivotY + Math.sin(angle) * beamLen;

      // Cam wheel
      visuals.push({ type: 'spur_gear', x: pivotX - R * 0.14, y: pivotY + R * 0.18, pitchRadius: 30 * s, teeth: 8, angle: phase * 3.5, hubRadius: 10 * s });
      // Beam & wide heavy hammer head
      parts.push({ id: 'th_beam', bodyGroup: 1, ax: pivotX, ay: pivotY, bx: headX, by: headY, radius: 12 * s, isActive: true, kind: 'hammer' });
      parts.push({ id: 'th_head', bodyGroup: 1, ax: headX - 28 * s, ay: headY + 12 * s, bx: headX + 28 * s, by: headY + 12 * s, radius: 18 * s, isActive: true, kind: 'hammer' });
      visuals.push({ type: 'steel_arm', ax: pivotX, ay: pivotY, bx: headX, by: headY, thickness: 12 * s });
      visuals.push({ type: 'steel_arm', ax: headX - 28 * s, ay: headY + 12 * s, bx: headX + 28 * s, by: headY + 12 * s, thickness: 18 * s, hazardTip: true });
      visuals.push({ type: 'bearing_hub', x: pivotX, y: pivotY, radius: 16 * s, angle, bolts: 4 });

      // Wide stationary forge anvil spanning across lower chamber
      parts.push({ id: 'th_anvil', bodyGroup: 2, ax: cx - R * 0.88, ay: anvilY, bx: cx + R * 0.88, by: anvilY, radius: 18 * s, isActive: false, kind: 'anvil' });
      visuals.push({ type: 'steel_arm', ax: cx - R * 0.88, ay: anvilY, bx: cx + R * 0.88, by: anvilY, thickness: 18 * s });
      break;
    }

    // SW 7. GIANT METRONOME (Inverted heavy pendulum beating against twin side anvils)
    case 'sw_metronome': {
      const swing = Math.sin(phase * 2.5);
      const maxAng = 0.88;
      const ang = -Math.PI / 2 + swing * maxAng;
      const pivotX = cx;
      const pivotY = cy + R * 0.76;
      const armLen = R * 1.34 * s;
      const tipX = pivotX + Math.cos(ang) * armLen;
      const tipY = pivotY + Math.sin(ang) * armLen;
      if (Math.abs(swing) > 0.93) slamEvent = true;

      parts.push({ id: 'met_arm', bodyGroup: 1, ax: pivotX, ay: pivotY, bx: tipX, by: tipY, radius: 17 * s, isActive: true, kind: 'hammer' });
      visuals.push({ type: 'steel_arm', ax: pivotX, ay: pivotY, bx: tipX, by: tipY, thickness: 17 * s, hazardTip: true });
      visuals.push({ type: 'bearing_hub', x: pivotX, y: pivotY, radius: 22 * s, angle: ang, bolts: 6 });

      // Twin angled side anvil stops aligned directly with pendulum extreme arc!
      for (const side of [-1, 1]) {
        const stopAng = -Math.PI / 2 + side * (maxAng + 0.08);
        const ax = pivotX + Math.cos(stopAng) * (R * 1.32);
        const ay = pivotY + Math.sin(stopAng) * (R * 1.32);
        const bx = pivotX + Math.cos(stopAng) * (R * 0.34);
        const by = pivotY + Math.sin(stopAng) * (R * 0.34);
        parts.push({ id: `met_anv_${side}`, bodyGroup: 2, ax, ay, bx, by, radius: 15 * s, isActive: false, kind: 'anvil' });
        visuals.push({ type: 'steel_arm', ax, ay, bx, by, thickness: 15 * s });
      }
      break;
    }

    // SW 8. GUILLOTINE (Slotted guide tower, heavy angled bevel blade)
    case 'sw_guillotine': {
      const cycle = (phase * 0.52) % 1;
      let drop = 0;
      if (cycle < 0.6) {
        // Hoist slowly
        drop = 1 - cycle / 0.6;
      } else if (cycle < 0.78) {
        // Gravity free-fall slam!
        const d = (cycle - 0.6) / 0.18;
        drop = d * d;
      } else {
        drop = 1;
      }
      slamEvent = cycle > 0.76 && cycle < 0.8;
      slamIntensity = 1.0;

      const halfW = R * 0.56 * s;
      const topY = cy - R * 0.72;
      const anvilY = cy + R * 0.68;
      const bladeY = topY + drop * (anvilY - topY - 26 * s);

      // Vertical slotted rails
      for (const side of [-1, 1]) {
        const rx = cx + side * (halfW + 10 * s);
        visuals.push({ type: 'steel_arm', ax: rx, ay: cy - R * 0.95, bx: rx, by: anvilY + 14, thickness: 7 * s });
      }
      // Angled guillotine blade
      const leftY = bladeY - 18 * s;
      const rightY = bladeY + 18 * s;
      visuals.push({
        type: 'steel_polygon',
        isBeveledBlade: true,
        hazardStripes: true,
        points: [
          { x: cx - halfW, y: bladeY - 46 * s },
          { x: cx + halfW, y: bladeY - 46 * s },
          { x: cx + halfW, y: rightY },
          { x: cx - halfW, y: leftY },
        ],
      });
      parts.push({ id: 'guil_blade', bodyGroup: 1, ax: cx - halfW, ay: leftY, bx: cx + halfW, by: rightY, radius: 13 * s, isActive: true, kind: 'blade' });
      parts.push({ id: 'guil_anvil', bodyGroup: 2, ax: cx - R * 0.92, ay: anvilY, bx: cx + R * 0.92, by: anvilY, radius: 16 * s, isActive: false, kind: 'anvil' });
      visuals.push({ type: 'steel_arm', ax: cx - R * 0.92, ay: anvilY, bx: cx + R * 0.92, by: anvilY, thickness: 16 * s });
      break;
    }

    // ================= BIMBALL MACHINES =================

    // BB 1. HOOK CRUSH (Outer rotating hook ring + counter-rotating inner star sweepers!)
    case 'bb_hook_crush': {
      const hookCount = 5;
      const spin = phase * 1.95;
      const ringR = R * 0.72;
      const hookRadius = R * 0.23 * s;
      const thick = 10 * s;

      for (let i = 0; i < hookCount; i++) {
        const baseA = spin + (i / hookCount) * Math.PI * 2;
        const hx = cx + Math.cos(baseA) * ringR;
        const hy = cy + Math.sin(baseA) * ringR;
        addArcSegments(parts, visuals, `bbh_${i}`, i + 1, hx, hy, hookRadius, baseA - 0.8, baseA + 1.45, 5, thick, true, 'hook');
      }
      // Counter-rotating center cross-arm pinches balls against the spinning hooks!
      const ca = -phase * 1.65;
      const ax = cx - Math.cos(ca) * R * 0.86;
      const ay = cy - Math.sin(ca) * R * 0.86;
      const bx = cx + Math.cos(ca) * R * 0.86;
      const by = cy + Math.sin(ca) * R * 0.86;
      parts.push({ id: 'bbh_bar', bodyGroup: 10, ax, ay, bx, by, radius: 10 * s, isActive: true, kind: 'ram' });
      visuals.push({ type: 'steel_arm', ax, ay, bx, by, thickness: 10 * s, hazardTip: true });
      visuals.push({ type: 'bearing_hub', x: cx, y: cy, radius: 16 * s, angle: ca, bolts: 4 });
      break;
    }

    // BB 2. PISTON SQUEEZE (Lateral hydraulic piston pressing into curved arena wall)
    case 'bb_piston_squeeze': {
      const cycle = (phase * 0.66) % 1;
      const stroke = hydraulicStrikeCurve(cycle);
      slamEvent = cycle > 0.23 && cycle < 0.26;
      const pistonW = R * 0.84 * s;
      const xPos = cx - R * 0.68 + stroke * R * 1.38;
      const thick = 15 * s;

      visuals.push({
        type: 'hydraulic_cylinder',
        mountX: cx - R * 1.25,
        mountY: cy,
        headX: xPos,
        headY: cy,
        boreWidth: 44 * s,
        rodWidth: 20 * s,
        strokeRatio: stroke,
        hasHose: true,
      });
      visuals.push({
        type: 'steel_polygon',
        hazardStripes: true,
        points: [
          { x: xPos - 26 * s, y: cy - pistonW },
          { x: xPos + 8 * s, y: cy - pistonW },
          { x: xPos + 8 * s, y: cy + pistonW },
          { x: xPos - 26 * s, y: cy + pistonW },
        ],
      });
      parts.push({ id: 'bb_pis', bodyGroup: 1, ax: xPos, ay: cy - pistonW, bx: xPos, by: cy + pistonW, radius: thick, isActive: true, kind: 'piston' });
      break;
    }

    // BB 3. WALL PRESS (Opposing wall platens pressing inward on beat)
    case 'bb_wall_press': {
      const cycle = (phase * 0.45) % 1;
      const stroke = hydraulicStrikeCurve(cycle);
      slamEvent = cycle > 0.23 && cycle < 0.26;
      const platenHalf = R * 0.72 * s;
      const gap = (1 - stroke) * R * 0.72 + 10 * s;
      const thick = 14 * s;

      for (const side of [-1, 1]) {
        const px = cx + side * gap;
        visuals.push({
          type: 'hydraulic_cylinder',
          mountX: cx + side * R * 1.24,
          mountY: cy,
          headX: px,
          headY: cy,
          boreWidth: 40 * s,
          rodWidth: 18 * s,
          strokeRatio: stroke,
          hasHose: true,
        });
        parts.push({ id: `bbwp_${side}`, bodyGroup: side === -1 ? 1 : 2, ax: px, ay: cy - platenHalf, bx: px, by: cy + platenHalf, radius: thick, isActive: true, kind: 'ram' });
        visuals.push({ type: 'steel_arm', ax: px, ay: cy - platenHalf, bx: px, by: cy + platenHalf, thickness: thick, hazardTip: true });
      }
      break;
    }

    // BB 4. SWING CRUSH (Swinging sledgehammer slamming twin curved ramp-anvils + Pressure Wave!)
    case 'bb_swing_crush': {
      const swing = Math.sin(phase * 2.35);
      const maxAng = 0.96;
      const ang = Math.PI / 2 + swing * maxAng;
      const pivotX = cx;
      const pivotY = cy - R * 0.42;
      const len = R * 1.06 * s;
      const hx = pivotX + Math.cos(ang) * len;
      const hy = pivotY + Math.sin(ang) * len;
      const thick = 14 * s;

      // Trigger pressure wave at ramp contact extremes
      if (Math.abs(swing) > 0.93) {
        slamEvent = true;
        const hitDir = swing > 0 ? -1 : 1;
        pressureWaveDir = {
          x: hitDir,
          y: -0.25,
          originX: hx,
          originY: hy,
          strength: config.pressureWaveStrength,
        };
      }

      // Twin side anvil-ramps placed directly at hammer extreme strike angles!
      for (const side of [-1, 1]) {
        const stopAng = Math.PI / 2 + side * (maxAng + 0.06);
        const ax = pivotX + Math.cos(stopAng) * (len + 12);
        const ay = pivotY + Math.sin(stopAng) * (len + 12);
        const bx = pivotX + Math.cos(stopAng) * (R * 0.34);
        const by = pivotY + Math.sin(stopAng) * (R * 0.34);
        parts.push({ id: `sw_ramp_${side}`, bodyGroup: 10, ax, ay, bx, by, radius: 15 * s, isActive: false, kind: 'ramp' });
        visuals.push({ type: 'steel_arm', ax, ay, bx, by, thickness: 15 * s });
      }
      // Curved bottom guide cradle funneling balls toward left & right ramp faces
      addArcSegments(parts, visuals, 'sw_cradle', 10, pivotX, pivotY, len + 28 * s, Math.PI * 0.24, Math.PI * 0.76, 8, 13 * s, false, 'ramp');

      // Heavy swinging hammer
      parts.push({ id: 'sw_handle', bodyGroup: 1, ax: pivotX, ay: pivotY, bx: hx, by: hy, radius: 10 * s, isActive: true, kind: 'hammer' });
      const perpX = -Math.sin(ang);
      const perpY = Math.cos(ang);
      const headHalf = 22 * s;
      parts.push({
        id: 'sw_head',
        bodyGroup: 1,
        ax: hx - perpX * headHalf,
        ay: hy - perpY * headHalf,
        bx: hx + perpX * headHalf,
        by: hy + perpY * headHalf,
        radius: thick * 1.4,
        isActive: true,
        kind: 'hammer',
      });
      visuals.push({ type: 'steel_arm', ax: pivotX, ay: pivotY, bx: hx, by: hy, thickness: 10 * s });
      visuals.push({
        type: 'steel_arm',
        ax: hx - perpX * headHalf,
        ay: hy - perpY * headHalf,
        bx: hx + perpX * headHalf,
        by: hy + perpY * headHalf,
        thickness: thick * 1.4,
        hazardTip: true,
      });
      visuals.push({ type: 'bearing_hub', x: pivotX, y: pivotY, radius: 18 * s, angle: ang, bolts: 6 });
      break;
    }

    // BB 5. SPINNING BLADES (Star of 3..8 stationary glowing blades + sweeping rotary arm)
    case 'bb_spinning_blades': {
      const blades = Math.max(3, Math.min(8, Math.round(config.bladeCount)));
      const bladeLen = R * 0.88 * s;
      const thick = 9 * s;

      for (let i = 0; i < blades; i++) {
        const a = (i / blades) * Math.PI * 2 - Math.PI / 2;
        const ax = cx + Math.cos(a) * 16 * s;
        const ay = cy + Math.sin(a) * 16 * s;
        const bx = cx + Math.cos(a) * bladeLen;
        const by = cy + Math.sin(a) * bladeLen;
        parts.push({ id: `sbl_${i}`, bodyGroup: 10, ax, ay, bx, by, radius: thick, isActive: false, kind: 'blade', colorAccent: '#38bdf8' });
        visuals.push({ type: 'steel_arm', ax, ay, bx, by, thickness: thick, glowColor: '#38bdf8' });
      }

      // Sweeping arm
      const armAng = phase * 2.45;
      const armLen = R * 0.96;
      const tx = cx + Math.cos(armAng) * armLen;
      const ty = cy + Math.sin(armAng) * armLen;
      parts.push({ id: 'sbl_arm', bodyGroup: 1, ax: cx, ay: cy, bx: tx, by: ty, radius: 11 * s, isActive: true, kind: 'ram', colorAccent: '#f59e0b' });
      visuals.push({ type: 'steel_arm', ax: cx, ay: cy, bx: tx, by: ty, thickness: 11 * s, hazardTip: true, glowColor: '#f59e0b' });
      visuals.push({ type: 'bearing_hub', x: cx, y: cy, radius: 20 * s, angle: armAng, bolts: 6 });
      break;
    }
  }

  // Apply constant whole-machine rotation if configured
  if (globalAngle !== 0) {
    for (const p of parts) {
      const p1 = rotPoint(p.ax, p.ay, cx, cy, globalAngle);
      const p2 = rotPoint(p.bx, p.by, cx, cy, globalAngle);
      p.ax = p1.x;
      p.ay = p1.y;
      p.bx = p2.x;
      p.by = p2.y;
    }
    for (const v of visuals) {
      if (v.type === 'steel_arm') {
        const p1 = rotPoint(v.ax, v.ay, cx, cy, globalAngle);
        const p2 = rotPoint(v.bx, v.by, cx, cy, globalAngle);
        v.ax = p1.x;
        v.ay = p1.y;
        v.bx = p2.x;
        v.by = p2.y;
      } else if (v.type === 'steel_polygon') {
        v.points = v.points.map((pt) => rotPoint(pt.x, pt.y, cx, cy, globalAngle));
      } else if (v.type === 'hydraulic_cylinder') {
        const m = rotPoint(v.mountX, v.mountY, cx, cy, globalAngle);
        const h = rotPoint(v.headX, v.headY, cx, cy, globalAngle);
        v.mountX = m.x;
        v.mountY = m.y;
        v.headX = h.x;
        v.headY = h.y;
      } else if (v.type === 'bearing_hub' || v.type === 'spur_gear') {
        const p = rotPoint(v.x, v.y, cx, cy, globalAngle);
        v.x = p.x;
        v.y = p.y;
        v.angle += globalAngle;
      } else if (v.type === 'crank_rod') {
        const c = rotPoint(v.crankX, v.crankY, cx, cy, globalAngle);
        const pin = rotPoint(v.pinX, v.pinY, cx, cy, globalAngle);
        const pis = rotPoint(v.pistonX, v.pistonY, cx, cy, globalAngle);
        v.crankX = c.x;
        v.crankY = c.y;
        v.pinX = pin.x;
        v.pinY = pin.y;
        v.pistonX = pis.x;
        v.pistonY = pis.y;
      }
    }
  }

  return { parts, visuals, slamEvent, slamIntensity, pressureWaveDir, gearAttractor, crushZonePoints };
}

export function evaluateMachineFrame(
  machineId: AnyCrusherMachineId,
  cx: number,
  cy: number,
  arenaRadius: number,
  t: number,
  config: CrusherConfig
): MachineFrameOutput {
  const eps = 0.004;
  const curr = computeRawPose(machineId, cx, cy, arenaRadius, t, config);
  const prev = computeRawPose(machineId, cx, cy, arenaRadius, Math.max(0, t - eps), config);

  const prevMap = new Map<string, RawPart>();
  for (const pp of prev.parts) prevMap.set(pp.id, pp);

  const colliders: MachineCollider[] = curr.parts.map((cp) => {
    const pp = prevMap.get(cp.id);
    const vax = pp ? (cp.ax - pp.ax) / eps : 0;
    const vay = pp ? (cp.ay - pp.ay) / eps : 0;
    const vbx = pp ? (cp.bx - pp.bx) / eps : 0;
    const vby = pp ? (cp.by - pp.by) / eps : 0;
    return {
      ...cp,
      vax,
      vay,
      vbx,
      vby,
    };
  });

  return {
    colliders,
    visuals: curr.visuals,
    slamEvent: curr.slamEvent,
    slamIntensity: curr.slamIntensity,
    pressureWaveDir: curr.pressureWaveDir,
    gearAttractor: curr.gearAttractor,
    crushZonePoints: curr.crushZonePoints,
  };
}
