export type AppModule = 'nexusboxlab' | 'splitworks' | 'timl';

export type NexusMachineId =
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

export type SplitworksMachineId =
  | 'sw-hydraulic-press'
  | 'sw-gear-crusher'
  | 'sw-v-twin'
  | 'sw-stamp-mill'
  | 'sw-scissors'
  | 'sw-trip-hammer'
  | 'sw-metronome'
  | 'sw-guillotine'
  | 'sw-camera-iris'
  | 'sw-double-iris'
  | 'sw-boxer-engine'
  | 'sw-turbine'
  | 'sw-steel-peacocks'
  | 'sw-jaw-crusher'
  | 'sw-shredder'
  | 'sw-wankel'
  | 'sw-radial-engine'
  | 'sw-scissor-jack';

export type MachineId = NexusMachineId | SplitworksMachineId;

export type ArenaShapeId =
  | 'ring'
  | 'square'
  | 'rounded-box'
  | 'octagon'
  | 'hexagon'
  | 'pentagon'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'heart'
  | 'cross'
  | 'capsule'
  | 'shield'
  | 'clover'
  | 'arch'
  | 'parallelogram'
  | 'astroid'
  | 'gear-ring'
  | 'stadium';

export type RamStyleId =
  | 'heavy-steel'
  | 'cat-yellow'
  | 'cast-iron'
  | 'brushed-chrome'
  | 'caution-hazard'
  | 'titanium'
  | 'copper-bronze'
  | 'carbon-fiber'
  | 'military-olive'
  | 'crimson-forge'
  | 'cobalt-cnc'
  | 'granite'
  | 'obsidian'
  | 'wood-oak'
  | 'neon-cyan'
  | 'neon-amber'
  | 'crystal-ice'
  | 'classic-white';

export type BallStyleId =
  | 'glossy'
  | 'steel-bearing'
  | 'glass'
  | 'marble'
  | 'neon'
  | 'chrome'
  | 'matte'
  | 'pixel'
  | 'gold'
  | 'plasma'
  | 'wood'
  | 'custom-image';

export type ColorThemeId =
  | 'rainbow-vivid'
  | 'molten-heat'
  | 'cyber-neon'
  | 'hazard-amber'
  | 'ocean-cobalt'
  | 'emerald-toxic'
  | 'candy-pop'
  | 'ruby-gold'
  | 'steel-alloy'
  | 'pastel-glow'
  | 'sunset-plasma'
  | 'monochrome-bright';

export type CrushEffectId =
  | 'sparks'
  | 'confetti'
  | 'shockwave'
  | 'bubbles'
  | 'oil-smoke'
  | 'laser'
  | 'crystal'
  | 'stars'
  | 'flame'
  | 'electric'
  | 'rings'
  | 'metal-dust'
  | 'none';

export type PopSoundId =
  | 'classic-pop'
  | 'cork'
  | 'bubble'
  | 'metallic-ping'
  | 'glass-snap'
  | 'egg-crack'
  | 'laser-blip'
  | 'marimba'
  | 'woodblock'
  | 'hydraulic-click'
  | 'spark-zap'
  | 'coin-chime'
  | 'water-drop'
  | 'punch-thud';

export type BackdropId =
  | 'workshop-steel'
  | 'foundry-dark'
  | 'studio-black'
  | 'diamond-plate'
  | 'blueprint-cnc'
  | 'concrete-bay'
  | 'custom-image';

export type BurstMode = 'pressure' | 'count' | 'time';
export type AspectMode = 'wide' | 'portrait-9-16' | 'square-1-1';

export interface SimConfig {
  machineId: MachineId;
  machineSpeed: number; // 0.3 .. 2.5
  speedRampUp: boolean; // Gradually speeds up machine as simulation progresses
  ramStyle: RamStyleId;
  showHazardStripes: boolean;
  showHydraulics: boolean;

  // Balls
  initialBalls: number; // 1 .. 15
  splitCount: number; // 2 .. 5 copies per crushed ball
  ballRadius: number; // 8 .. 24 (in normalized world coords where arena R ~ 270)
  ballSpeed: number; // 80 .. 520 px/s
  gravity: number; // 0 .. 700 px/s^2
  restitution: number; // 0.45 .. 1.02
  ballStyle: BallStyleId;
  colorTheme: ColorThemeId;
  customBallImage: string | null;
  ballCrushHardness: number; // 0.30 .. 0.55 required compression ratio before bursting

  // Arena
  arenaShape: ArenaShapeId;
  arenaScale: number; // 0.78 .. 1.08
  arenaStyle: RamStyleId;
  backdrop: BackdropId;
  customBackdropImage: string | null;

  // Burst / Platform Explosion
  burstMode: BurstMode;
  burstFillPercent: number; // 58 .. 86 (auto pressure breach threshold)
  burstBallCount: number; // 80 .. 1100
  burstTimeSeconds: number; // 12 .. 90
  autoRestart: boolean;
  autoRestartDelay: number; // seconds after explosion

  // VFX & Audio
  crushEffect: CrushEffectId;
  popSound: PopSoundId;
  machineSounds: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0 .. 1

  // Viewport & HUD
  aspectMode: AspectMode;
  showAnalogGauge: boolean;
  showPinchOverlay: boolean; // Optional debug/inspection indicator showing true pinch force vectors
  videoTitle: string;

  // Splitworks signature deterministic seed & viral hook options
  seed: number;
  useSeed: boolean;
  showHookBanner: boolean;
  hookQuestion: string;
  hookTargetCount: number;
  channelWatermark: string;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface CapsuleSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  bodyId: string;
  isMoving: boolean;
  vax: number;
  vay: number;
  vbx: number;
  vby: number;
  /** Optional zone tag for multi-color crush points like Corner Hooks */
  zone?: 'center' | 'wall' | 'corner' | 'main';
}

export interface PistonVisual {
  /** Base cylinder anchor */
  baseX: number;
  baseY: number;
  /** Moving rod attachment point */
  headX: number;
  headY: number;
  barrelRadius: number;
  rodRadius: number;
  barrelLength: number;
  ribs?: number;
  hasFlange?: boolean;
}

export interface GearVisual {
  x: number;
  y: number;
  radius: number;
  teeth: number;
  angle: number;
  innerRadius?: number;
  tone?: 'steel' | 'bronze' | 'dark';
  spokes?: number;
  layer?: 'back' | 'front';
}

export interface HoseVisual {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  sag: number;
  width?: number;
  layer?: 'back' | 'front';
}

export interface GuideRailVisual {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  carriagePositions?: number[]; // 0..1 along rail
}

export interface PolygonPlateVisual {
  points: Vec2[];
  bodyId: string;
  hazardEdgeIndices?: number[]; // edge index i -> i+1 painted with hazard band
  strikerEdgeIndices?: number[]; // hardened chrome crushing face edge
  bolts?: Vec2[];
  label?: string;
  layer?: 'back' | 'main' | 'front';
  tint?: 'primary' | 'secondary' | 'dark' | 'chrome';
  chamfer?: number;
  closed?: boolean;
}

export interface ArcBodyVisual {
  cx: number;
  cy: number;
  radius: number;
  thickness: number;
  startAngle: number;
  endAngle: number;
  bodyId: string;
  hazard?: boolean;
  strikerSide?: 'inner' | 'outer' | 'both';
  boltsCount?: number;
  pivotCapStart?: boolean;
  pivotCapEnd?: boolean;
  tint?: 'primary' | 'secondary' | 'dark';
}

export interface PivotCapVisual {
  x: number;
  y: number;
  radius: number;
  angle: number;
  bolts?: number;
  ledColor?: string;
  style?: 'bearing' | 'hub' | 'turret' | 'pin';
}

export interface EjectionVent {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  spread: number;
  speedBoost?: number;
  tag?: string;
}

export interface MachineFrame {
  segments: CapsuleSegment[];
  plates: PolygonPlateVisual[];
  arcs: ArcBodyVisual[];
  pistons: PistonVisual[];
  gears: GearVisual[];
  hoses: HoseVisual[];
  rails: GuideRailVisual[];
  pivots: PivotCapVisual[];
  vents: EjectionVent[];
  /** Approximate solid cross-sectional area inside the arena (for true packing %) */
  solidArea: number;
  /** Instantaneous slam trigger points when steel jaws kiss/close */
  slamPoints: { x: number; y: number; intensity: number }[];
  /** Normalized cycle stress 0..1 (peaks at jaw closing) */
  cyclePeak: number;
}

export interface SupportForce {
  bodyId: string;
  isMoving: boolean;
  nx: number;
  ny: number;
  pen: number;
  closingVel: number;
  zone?: 'center' | 'wall' | 'corner' | 'main';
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
  accentColor: string;
  rotation: number;
  angVel: number;
  /** Spawn grace timer in seconds so freshly ejected copies never insta-pop */
  spawnInvuln: number;
  /** True accumulated compression stress 0..1 — pops ONLY at >= 1.0 */
  crushProgress: number;
  /** Current visual squash factor 0.34..1.0 (1.0 = round, <1.0 = physically flattened) */
  squashRatio: number;
  /** Angle (radians) of the opposing pinch axis */
  squashAxis: number;
  /** Peak pinch magnitude this frame (for glow + debug overlay) */
  pinchIntensity: number;
  /** Last pinch pair bodyIds for accurate zone coloring */
  pinchZone?: 'center' | 'wall' | 'corner' | 'main';
  /** Support forces accumulated inside current substep */
  supports: SupportForce[];
  /** Next Jacobi propagation buffer */
  nextSupports: SupportForce[];
  /** Seed for marble/wood/pixel procedural variation */
  seed: number;
  /** Spawn pop-in scale animation */
  popIn: number;
  /** Active pinch debug endpoints */
  debugNormalA?: Vec2;
  debugNormalB?: Vec2;
}

export interface WallChunk {
  /** Local polygon points centered at (0, 0) */
  points: Vec2[];
  /** Outer flange highlight line */
  boltPos: Vec2[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  glow: number; // Hot torn weld edge glow
  hasHazard: boolean;
  alpha: number;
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
  kind:
    | 'spark'
    | 'confetti'
    | 'bubble'
    | 'smoke'
    | 'laser'
    | 'crystal'
    | 'star'
    | 'flame'
    | 'electric'
    | 'dust'
    | 'steam'
    | 'rivet';
  angle: number;
  angVel: number;
  gravityScale: number;
  drag: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface CrackLine {
  points: Vec2[];
  severity: number; // 0..1 threshold when visible
  width: number;
  anchorAngle: number;
}

export interface SimTelemetry {
  ballCount: number;
  totalCrushed: number;
  peakBalls: number;
  pressureBar: number; // 0..600 BAR
  fillPercent: number; // 0..100+ %
  integrityPercent: number; // 100..0 %
  elapsedTime: number;
  breached: boolean;
  breachTime: number;
  crushingNow: number;
  effectiveSpeed: number;
  fps: number;
  lastPopCascade: number;
}

export interface MachineMeta {
  id: MachineId;
  source: 'nexusboxlab' | 'splitworks';
  pack?: 'core' | 'viral' | 'hits';
  name: string;
  trTitle: string;
  badge: string;
  category: 'press' | 'rotary' | 'hook' | 'articulated' | 'engine' | 'shear' | 'iris';
  shortDesc: string;
  crushRule: string;
  recommendedShape: ArenaShapeId;
  recommendedSpeed: number;
  recommendedGravity: number;
  serialCode: string;
  defaultQuestion?: string;
}

// ======================= THIS IS MY LABS (TIML) TYPES =======================
export type TimlSubMode = 'engine-lite' | 'pixel-me';

export type TimlLoopId =
  // Vol. 1 — Dark Stage
  | 'ember-bloom'
  | 'tide-cone'
  | 'pearl-dome'
  | 'aurora-crown'
  | 'sunset-twist'
  | 'prism-spiral'
  | 'supernova'
  | 'night-galaxy'
  | 'neon-hive'
  // Vol. 2 — Resonance
  | 'scope'
  | 'chladni'
  | 'balance'
  | 'star-anise'
  | 'flower-of-life'
  | 'compass'
  | 'drumhead'
  | 'swell'
  | 'moire';

export type TimlPaletteId =
  | 'ember'
  | 'tide'
  | 'pearl'
  | 'aurora'
  | 'sunset'
  | 'prism'
  | 'resonance-gold'
  | 'neon-hive'
  | 'galaxy'
  | 'industrial-copper';

export type TimlScaleId = 'pentatonic' | 'major' | 'minor' | 'hirajoshi' | 'lydian' | 'ambient-fifth';
export type TimlInstrumentId = 'marimba' | 'glass-harp' | 'kalimba' | 'piano' | 'steel-drum' | 'wood-marble';

export type PixelPresetId =
  | 'cat'
  | 'heart'
  | 'rocket'
  | 'initials'
  | 'tree'
  | 'gift'
  | 'crescent'
  | 'smiley'
  | 'custom';

export interface TimlConfig {
  subMode: TimlSubMode;
  loopId: TimlLoopId;
  marbleCount: number; // 400 .. 2200
  bpm: number; // 60 .. 160
  petals: number; // 2 .. 12 symmetry / wave order
  bounceHeight: number; // 0.5 .. 1.8
  marbleSize: number; // 0.65 .. 1.5
  paletteId: TimlPaletteId;
  mirrorStage: boolean;
  motionBlur: boolean;
  bloomGlow: boolean;
  cameraTilt: number; // 0.25 .. 1.15 radians (pitch)
  cameraYaw: number; // user orbit yaw offset
  autoOrbit: boolean;
  autoOrbitSpeed: number; // -0.5 .. 0.5
  showStageRings: boolean;

  // Audio
  scaleId: TimlScaleId;
  instrumentId: TimlInstrumentId;
  soundEnabled: boolean;
  soundVolume: number;

  // Pixel Me (1 -> 1,024 marbles in 10 bounces)
  pixelPreset: PixelPresetId;
  pixelText: string; // e.g. 'AK'
  pixelCustomImage: string | null;
  pixelInvert: boolean;
  pixelLoop: boolean;
  pixelSpeed: number; // 0.5 .. 2.0
  pixelBgColor: string;

  // Video Frame
  aspectMode: AspectMode;
  videoTitle: string;
}

export interface TimlTelemetry {
  activeMarbles: number;
  generation: number; // 0..10 for pixel-me
  maxGenerations: number;
  landingsPerSec: number;
  loopProgress: number; // 0..1
  elapsedTime: number;
  bpm: number;
  fps: number;
  phaseLabel: string;
}

export interface RamStyleMeta {
  id: RamStyleId;
  name: string;
  base: string;
  light: string;
  dark: string;
  edge: string;
  bolt: string;
  accent: string;
  pattern: 'steel' | 'cast' | 'carbon' | 'granite' | 'wood' | 'hazard' | 'none';
  metallic: number; // 0..1
  neonGlow?: string;
  glassy?: boolean;
}
