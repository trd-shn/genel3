export interface Vec2 {
  x: number;
  y: number;
}

export type MachineId =
  | 'c-press'
  | 'quad-smash'
  | 'pipe-and-fork'
  | 'revolver'
  | 'chevrons'
  | 'the-hawk'
  | 'hook-crush'
  | 'corner-hooks'
  | 'big-press'
  | 'twin-sticks'
  | 'spinning-hooks'
  | 'beat-hooks'
  | 'beat-arms'
  | 'wall-arms';

export type ArenaShapeId =
  | 'ring'
  | 'square'
  | 'rounded-square'
  | 'hexagon'
  | 'octagon'
  | 'diamond'
  | 'pentagon'
  | 'triangle'
  | 'star'
  | 'heart'
  | 'cross'
  | 'capsule'
  | 'oval'
  | 'shield'
  | 'clover'
  | 'arch'
  | 'trapezoid'
  | 'decagon'
  | 'gear-ring';

export type RamStyleId =
  | 'signature-steel'
  | 'hazard-industrial'
  | 'brushed-titanium'
  | 'cast-iron'
  | 'chrome'
  | 'carbon'
  | 'copper'
  | 'neon-cyan'
  | 'granite'
  | 'crystal'
  | 'wood'
  | 'crimson-press';

export type BallStyleId =
  | 'glossy'
  | 'chrome-bearing'
  | 'glass'
  | 'marble'
  | 'neon'
  | 'matte'
  | 'pixel';

export type BallThemeId =
  | 'spectrum'
  | 'magma'
  | 'cyber'
  | 'acid'
  | 'sapphire'
  | 'candy'
  | 'gold-steel'
  | 'hazard'
  | 'pastel'
  | 'monochrome';

export type CrushEffectId =
  | 'sparks'
  | 'shards'
  | 'shockwave'
  | 'confetti'
  | 'steam'
  | 'plasma'
  | 'bubbles'
  | 'rings';

export type PopSoundId =
  | 'bubble-pop'
  | 'cork-pop'
  | 'water-drop'
  | 'glass-clink'
  | 'egg-crack'
  | 'marimba'
  | 'kalimba'
  | 'metallic-ping'
  | 'laser-blip'
  | 'wood-knock'
  | 'snap-click'
  | 'crystal-chime'
  | 'rubber-boing'
  | 'soft-thump';

export type BackdropStyleId =
  | 'obsidian'
  | 'workshop-grid'
  | 'blueprint'
  | 'carbon-weave'
  | 'pure-black';

export type BurstMode = 'auto-overflow' | 'ball-count' | 'timer' | 'endless';

export interface MachineDefinition {
  id: MachineId;
  name: string;
  trSubtitle: string;
  category: 'Hidrolik Pres' | 'Döner Kanca' | 'Mekanik Kol';
  description: string;
  defaultArena: ArenaShapeId;
  defaultRamSize: number;
  defaultRamSpeed: number;
}

export interface SimulationConfig {
  machineId: MachineId;
  arenaShape: ArenaShapeId;
  arenaScale: number; // 0.72 .. 1.08
  ramSpeed: number; // 0.3 .. 2.8
  speedUpPerSmash: number; // 0 .. 5 (% per crush, capped 4x)
  ramSize: number; // 0.75 .. 1.25
  machineAngleDeg: number; // -180 .. 180
  constantRotation: number; // -2 .. 2 rad/s
  ramStyle: RamStyleId;

  ballRadius: number; // 7 .. 22
  ballSpeed: number; // 140 .. 620
  copiesPerCrush: number; // 2 .. 5
  startingBalls: number; // 1 .. 30
  gravity: number; // 0 .. 900
  crushThreshold: number; // 0.65 .. 1.45 (higher = requires harder squeeze)
  ballStyle: BallStyleId;
  ballTheme: BallThemeId;
  maxBallsSafetyCap: number; // 300 .. 1500

  crushEffect: CrushEffectId;
  backdropStyle: BackdropStyleId;
  showTelemetryHud: boolean;
  showForceVectors: boolean;
  aspectMode: 'vertical-9-16' | 'studio-wide';
  titleText: string;

  burstMode: BurstMode;
  burstBallCount: number; // 120 .. 900
  burstTimerSec: number; // 15 .. 120
  autoRestartAfterBurst: boolean;

  soundEnabled: boolean;
  masterVolume: number; // 0 .. 1
  popSound: PopSoundId;
  machineAudio: boolean;
  explosionAudio: boolean;

  customBallImageUrl: string | null;
  customBackdropImageUrl: string | null;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  omega: number;
  hue: number;
  color: string;
  accentColor: string;
  age: number;
  spawnImmunity: number; // seconds remaining before eligible for crush
  crushStrain: number; // 0 .. 1 — physically rises ONLY under opposing pinch
  squash: number; // 0 .. 0.45 visual flattening while pinched
  squashAngle: number; // pinch axis radians
  pinchedThisFrame: boolean;
  ramPressureDepth: number; // 0 = no ram contact chain, >0 = directly or chain-pushed by ram
  // Per-substep accumulators for exact opposing-normal crush rule
  sumImpulseMag: number;
  netImpulseX: number;
  netImpulseY: number;
  directRamCount: number;
  maxPenetration: number;
  contactSources: { id: string; kind: 'ram' | 'wall' | 'ball'; nx: number; ny: number; pen: number }[];
  flashTimer: number;
}

export interface CapsuleCollider {
  kind: 'capsule';
  id: string;
  partGroup: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  vx: number;
  vy: number;
  pivotX: number;
  pivotY: number;
  omega: number;
  isStatic?: boolean;
  isAnvil?: boolean;
}

export interface CircleCollider {
  kind: 'circle';
  id: string;
  partGroup: string;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  pivotX: number;
  pivotY: number;
  omega: number;
  isStatic?: boolean;
}

export interface PolyCollider {
  kind: 'poly';
  id: string;
  partGroup: string;
  vertices: Vec2[]; // CCW convex polygon in world space
  vx: number;
  vy: number;
  pivotX: number;
  pivotY: number;
  omega: number;
  isStatic?: boolean;
  isAnvil?: boolean;
}

export type RigidCollider = CapsuleCollider | CircleCollider | PolyCollider;

export interface RenderPiston {
  baseX: number;
  baseY: number;
  headX: number;
  headY: number;
  rodWidth: number;
  housingWidth: number;
  housingLength: number;
  extensionRatio: number;
}

export interface RenderGear {
  x: number;
  y: number;
  radius: number;
  teeth: number;
  angle: number;
  innerRadius: number;
  hasBolts?: boolean;
}

export interface RenderPlate {
  vertices: Vec2[];
  styleRole: 'ram' | 'housing' | 'anvil' | 'bracket' | 'hazard';
  bevelWidth?: number;
  bolts?: Vec2[];
  strikeEdge?: [Vec2, Vec2];
  ribLines?: [Vec2, Vec2][];
}

export interface RenderArcArm {
  centerX: number;
  centerY: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  thickness: number;
  pivotX?: number;
  pivotY?: number;
  hasSerations?: boolean;
}

export interface RenderBeam {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  width: number;
  hasBolts?: boolean;
  hasHazard?: boolean;
  role: 'arm' | 'stick' | 'pipe' | 'fork';
}

export interface SpawnPort {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  spread: number;
  speedScale?: number;
}

export interface MachineState {
  colliders: RigidCollider[];
  renderPistons: RenderPiston[];
  renderGears: RenderGear[];
  renderPlates: RenderPlate[];
  renderArcs: RenderArcArm[];
  renderBeams: RenderBeam[];
  spawnPorts: SpawnPort[];
  occupiedArea: number;
  slamImpulse: number; // >0 on peak hydraulic impact frame
  steamVents: { x: number; y: number; dx: number; dy: number }[];
  strokePhase: number; // 0..1 cycle progress
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'shard' | 'confetti' | 'steam' | 'bubble' | 'plasma';
  angle: number;
  omega: number;
  gravityScale: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
}

export interface WallFragment {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  length: number;
  thickness: number;
  heat: number; // glowing edge heat 1 -> 0
  alpha: number;
}

export interface WallCrack {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  branchX: number;
  branchY: number;
  intensity: number;
}

export interface ArenaGeometry {
  vertices: Vec2[];
  area: number;
  radius: number;
  segments: {
    ax: number;
    ay: number;
    bx: number;
    by: number;
    nx: number; // inward normal
    ny: number;
    len: number;
    stress: number;
  }[];
}

export interface LiveStats {
  ballCount: number;
  totalCrushes: number;
  fillPercent: number; // 0..100
  pressureBar: number; // 0..400 BAR industrial gauge
  integrityPercent: number; // 100..0
  currentSpeedMult: number;
  elapsedSec: number;
  isBurst: boolean;
  fps: number;
  pinchedCount: number;
}
