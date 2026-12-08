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
  | 'wall-arms'
  // Splitworks Makine Kiti (splitworks.app — 8 makine)
  | 'sw-press'
  | 'sw-gear-crusher'
  | 'sw-vtwin'
  | 'sw-stamp-mill'
  | 'sw-scissors'
  | 'sw-trip-hammer'
  | 'sw-metronome'
  | 'sw-guillotine'
  // BimBall ekstra modu
  | 'swing-crush';

export type ArenaShapeId =
  | 'ring'
  | 'square'
  | 'rounded-square'
  | 'hexagon'
  | 'octagon'
  | 'pentagon'
  | 'triangle'
  | 'diamond'
  | 'star-5'
  | 'star-8'
  | 'heart'
  | 'cross'
  | 'capsule'
  | 'oval-v'
  | 'oval-h'
  | 'shield'
  | 'gear'
  | 'clover'
  | 'silo';

export type RamStyleId =
  | 'signature-steel'
  | 'cat-hazard'
  | 'forged-iron'
  | 'carbon-fiber'
  | 'brushed-chrome'
  | 'titanium'
  | 'copper'
  | 'gold'
  | 'military-olive'
  | 'granite'
  | 'wood'
  | 'crystal'
  | 'neon'
  | 'plasma'
  | 'magma'
  | 'frost'
  | 'porcelain'
  | 'holo';

export type RamColorMode = 'metal' | 'solid' | 'gradient' | 'animated';

export type BallStyleId =
  | 'glossy'
  | 'steel-bearing'
  | 'glass'
  | 'marble'
  | 'neon'
  | 'carbon'
  | 'pixel'
  | 'matte'
  | 'gold-orb'
  | 'rubber'
  | 'plasma'
  | 'crystal'
  | 'emoji';

export type BallColorThemeId =
  | 'rainbow'
  | 'cyber-neon'
  | 'industrial'
  | 'lava'
  | 'ocean'
  | 'pastel'
  | 'emerald'
  | 'gold-noir'
  | 'chrome'
  | 'custom';

export type CrushEffectId =
  | 'sparks'
  | 'industrial-mix'
  | 'confetti'
  | 'shockwave'
  | 'bubbles'
  | 'plasma'
  | 'steam'
  | 'glass-shards'
  | 'paint-splat'
  | 'ring-burst'
  | 'stars'
  | 'pixels'
  | 'laser';

export type PopSoundId =
  | 'pop'
  | 'cork'
  | 'egg'
  | 'glass'
  | 'metal'
  | 'laser'
  | 'bubble'
  | 'marimba'
  | 'thump'
  | 'snap'
  | 'drop'
  | 'bearing'
  | 'blip'
  | 'crystal';

export type ArenaWallStyleId =
  | 'bolted-steel'
  | 'hazard-armor'
  | 'concrete-steel'
  | 'glass-tank'
  | 'neon-frame'
  | 'carbon-ring';

export type BackdropStyleId =
  | 'factory-workshop'
  | 'dark-studio'
  | 'pure-black'
  | 'blueprint'
  | 'concrete'
  | 'neon-grid';

export type BurstMode = 'auto-pressure' | 'ball-count' | 'timer' | 'endless';

export type AspectMode = 'studio' | '9:16' | '1:1';

export type SqueezeStrictness = 'strict' | 'balanced' | 'firm';

export interface SimConfig {
  // Machine
  machine: MachineId;
  ramSpeed: number; // 0.2 - 3.5
  speedUpPerSmash: number; // 0 - 8 (%)
  ramScale: number; // 0.65 - 1.2
  machineRotationDeg: number; // -180 to 180
  constantRotation: boolean;
  constantRotationSpeed: number; // deg/sec (-90 to 90)
  offsetX: number; // -80 to 80
  offsetY: number; // -80 to 80
  industrialDetail: boolean;
  ramStyle: RamStyleId;
  ramColorMode: RamColorMode;
  ramColor: string;
  ramAccentColor: string;

  // Balls
  initialBallCount: number; // 1 - 40
  splitCount: number; // 2 - 6
  ballRadius: number; // 8 - 30
  ballSpeed: number; // 120 - 820
  gravity: number; // 0 - 980
  restitution: number; // 0.55 - 1.0
  squeezeStrictness: SqueezeStrictness;
  ballStyle: BallStyleId;
  ballColorTheme: BallColorThemeId;
  customBallColor: string;
  maxBallsCap: number; // safety ceiling 1500
  ballTrails: boolean;
  showStressGlow: boolean;
  ballImageUrl: string | null;

  // Arena & Ending
  arenaShape: ArenaShapeId;
  arenaScale: number; // 0.72 - 1.12
  arenaWallThickness: number; // 10 - 28
  arenaWallStyle: ArenaWallStyleId;
  arenaWallColor: string;
  backdropStyle: BackdropStyleId;
  backdropImageUrl: string | null;
  burstMode: BurstMode;
  autoBurstFillPercent: number; // 78 - 99
  burstBallCount: number; // 60 - 1400
  burstTimerSeconds: number; // 10 - 120
  burstForce: number; // 0.5 - 2.0
  slowMoBurst: boolean;
  autoRestartAfterBurst: boolean;
  splitScreenPreview: boolean;

  // Effects & Sound
  crushEffect: CrushEffectId;
  screenShake: number; // 0 - 2.0
  hydraulicSteam: boolean;
  popSound: PopSoundId;
  machineSounds: boolean;
  muted: boolean;
  masterVolume: number; // 0 - 1

  // Overlay & Video
  aspectMode: AspectMode;
  showTitle: boolean;
  titleText: string;
  showCanvasCounter: boolean;
  showDebugNormals: boolean;

  // Seed / Run kontrolü (Splitworks + BimBall): aynı seed = birebir aynı run
  seed: number;
  seedLocked: boolean;
  // Soru kancası (Splitworks "2100'e ulaşacak mı?", BimBall "Will it reach 1024?")
  showQuestion: boolean;
  questionText: string;
  questionTarget: number;
  // BimBall Color Takeover: ezilen top en yakın duvar segmentini kendi rengine boyar
  colorTakeover: boolean;
}

export interface SimTelemetry {
  seed: number;
  ballCount: number;
  crushedTotal: number;
  fillPercent: number; // 0 - 120
  pressureBar: number; // 0 - 1000
  wallStress: number; // 0 - 100
  currentSpeedMult: number; // 1.0 - 4.0
  elapsedSec: number;
  fps: number;
  phase: 'running' | 'critical' | 'bursting';
  pinchedNow: number;
  lastSmashForce: number;
  machineStateLabel: string;
}

export interface MachineCapsule {
  id: string;
  groupId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  r: number;
  prevX1: number;
  prevY1: number;
  prevX2: number;
  prevY2: number;
  isMoving: boolean;
  isCrushFace?: boolean;
  zoneTag?: 'center' | 'wall' | 'corner' | 'default';
  layer?: number; // for staggered industrial depth rendering
  partRole?: 'jaw' | 'arm' | 'fork' | 'pipe' | 'stick' | 'hook' | 'platen' | 'foot' | 'backplate' | 'scoop';
  showHazard?: boolean;
  showBolts?: boolean;
  stencilText?: string;
}

export interface HydraulicCylinder {
  anchorX: number;
  anchorY: number;
  headX: number;
  headY: number;
  barrelRadius: number;
  rodRadius: number;
  barrelLength: number;
  pressure: number; // 0 - 1
  status: 'idle' | 'extend' | 'slam' | 'retract';
  showHose?: boolean;
  hoseSag?: number;
  label?: string;
}

export interface SpurGear {
  x: number;
  y: number;
  radius: number;
  teeth: number;
  angle: number;
  layer: number; // -1 behind rams, 1 on top of hub
  colorVariant?: 'steel' | 'brass' | 'dark';
  hasHubCap?: boolean;
}

export interface MachinePivotPin {
  x: number;
  y: number;
  radius: number;
  angle: number;
  style?: 'bronze' | 'chrome' | 'bolted';
}

export interface SpawnPort {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  speedBoost?: number;
  tag?: string;
}

export interface MachineDecorativePlate {
  points: { x: number; y: number }[];
  layer: number;
  groupId: string;
  bevel?: number;
  hasPocket?: boolean;
  hasHazardEdge?: [number, number]; // edge index start, end
  bolts?: { x: number; y: number; r?: number }[];
  stencil?: { text: string; x: number; y: number; angle: number; size?: number };
  isMoving: boolean;
  impactHeat?: number;
}

export interface MachineFrame {
  capsules: MachineCapsule[];
  plates: MachineDecorativePlate[];
  cylinders: HydraulicCylinder[];
  gears: SpurGear[];
  pins: MachinePivotPin[];
  spawnPorts: SpawnPort[];
  occupiedArea: number;
  slamIntensity: number; // 0 - 1 trigger impulse peak on impact
  slamPoint: { x: number; y: number } | null;
  isClosing: boolean;
  stateLabel: string;
  phase01: number;
  steamVents: { x: number; y: number; dx: number; dy: number }[];
}

export interface ContactRecord {
  nx: number;
  ny: number;
  pen: number;
  groupId: string;
  vx: number;
  vy: number;
  isMoving: boolean;
  cx: number;
  cy: number;
  zoneTag?: 'center' | 'wall' | 'corner' | 'default';
}

export interface RigidSupport {
  groupId: string;
  dx: number; // push direction INTO ball
  dy: number;
  depth: number;
  isMoving: boolean;
  closingSpeed: number;
  hops: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: number;
  color: string;
  secondaryColor: string;
  angle: number;
  angVel: number;
  squeezeStrain: number; // 0 to 1.0 -> ONLY bursts at >= 1.0!
  squashAxisX: number;
  squashAxisY: number;
  squashAmount: number; // 0 to 0.52 visual elastic flattening
  spawnGrace: number; // seconds remaining before eligible for crush
  birthScale: number; // pop-in scale animation 0.3 -> 1.0
  lastPinchZone: 'center' | 'wall' | 'corner' | 'default';
  trail: { x: number; y: number }[];
  supports: RigidSupport[];
  debugContacts: ContactRecord[];
  debugPinched: boolean;
  generation: number;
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
  kind: 'spark' | 'confetti' | 'bubble' | 'smoke' | 'shard' | 'ring' | 'star' | 'pixel' | 'laser' | 'splat' | 'bolt';
  angle: number;
  angVel: number;
  gravityMult: number;
  drag: number;
}

export interface WallShard {
  points: { x: number; y: number }[]; // relative to centroid
  cx: number;
  cy: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  thickness: number;
  glow: number;
  hasBolt: boolean;
  length: number;
}

export interface WallCrack {
  segIndex: number;
  severity: number; // 0 - 1
  branchAngles: number[];
  sparkCooldown: number;
}

export interface ArenaGeometry {
  shape: ArenaShapeId;
  vertices: { x: number; y: number }[]; // CCW closed loop
  normals: { x: number; y: number }[]; // inward unit normals per segment
  lengths: number[];
  area: number;
  boundingRadius: number;
  segStress: Float32Array;
  segDeflection: Float32Array;
  segColors: (string | null)[]; // BimBall Color Takeover boyama
}
