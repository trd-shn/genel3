export type ModuleId = 'splitworks' | 'nexusboxlab' | 'thisismyai';

export type ViewportAspect = '9:16' | '1:1' | 'wide';

export type SplitworksMachineId =
  | 'hydraulic_press'
  | 'gear_crusher'
  | 'v_twin'
  | 'stamp_mill'
  | 'scissors'
  | 'trip_hammer'
  | 'metronome'
  | 'guillotine';

export type NexusMachineId =
  | 'c_press'
  | 'quad_smash'
  | 'pipe_fork'
  | 'revolver'
  | 'chevrons'
  | 'the_hawk'
  | 'hook_crush'
  | 'corner_hooks'
  | 'big_press'
  | 'twin_sticks'
  | 'spinning_hooks'
  | 'beat_hooks'
  | 'beat_arms'
  | 'wall_arms';

export type MachineId = SplitworksMachineId | NexusMachineId;

export type ArenaShapeId =
  | 'ring'
  | 'hexagon'
  | 'octagon'
  | 'square'
  | 'diamond'
  | 'star'
  | 'heart'
  | 'cross'
  | 'shield'
  | 'triangle';

export type RamMaterialId =
  | 'brushed_steel'
  | 'hazard_steel'
  | 'cast_iron'
  | 'carbon_fiber'
  | 'copper_bronze'
  | 'neon_titanium'
  | 'granite'
  | 'molten_iron';

export type BallStyleId =
  | 'chrome_bearing'
  | 'glossy_candy'
  | 'glass_crystal'
  | 'marble_stone'
  | 'neon_core'
  | 'pixel_block'
  | 'hazard_orb';

export type PaletteId =
  | 'candy'
  | 'industrial'
  | 'cyber'
  | 'ember'
  | 'arctic'
  | 'emerald'
  | 'gold_chrome';

export type CrushEffectId =
  | 'sparks'
  | 'shockwave'
  | 'confetti'
  | 'steam'
  | 'paint'
  | 'plasma';

export type PopSoundId =
  | 'pop'
  | 'metallic'
  | 'cork'
  | 'glass'
  | 'hydraulic'
  | 'shell';

export type BackdropId =
  | 'factory_bay'
  | 'obsidian'
  | 'blueprint'
  | 'concrete_cell'
  | 'ember_forge';

export type BallSizePreset = 'large' | 'medium' | 'small' | 'micro';

export type TimlSubMode = 'engine' | 'pixel';

export type TimlLoopId =
  // Vol. 1 Dark Stage (9)
  | 'ember_bloom'
  | 'tide_cone'
  | 'pearl_dome'
  | 'aurora_crown'
  | 'sunset_twist'
  | 'prism_spiral'
  | 'supernova'
  | 'night_galaxy'
  | 'neon_hive'
  // Vol. 2 Resonance (9)
  | 'scope'
  | 'chladni'
  | 'balance'
  | 'star_anise'
  | 'flower_of_life'
  | 'compass'
  | 'drumhead'
  | 'swell'
  | 'moire';

export type PixelPresetId =
  | 'heart'
  | 'cat'
  | 'rocket'
  | 'ak'
  | 'crescent'
  | 'diamond'
  | 'tree'
  | 'custom_text'
  | 'custom_image';

export interface MachineMeta {
  id: MachineId;
  module: 'splitworks' | 'nexusboxlab';
  name: string;
  trName: string;
  tag: string;
  tier: string;
  description: string;
  defaultSpeed: number;
  defaultTargetBalls: number;
  machineAreaRatio: number; // approximate solid fraction inside arena
  code: string;
}

export interface ArenaMeta {
  id: ArenaShapeId;
  name: string;
  trName: string;
  bolts: number;
}

export interface TimlLoopMeta {
  id: TimlLoopId;
  name: string;
  volume: 1 | 2;
  packName: string;
  defaultPalette: PaletteId;
  defaultBpm: number;
  defaultPetals: number;
  mirrorStage: boolean;
  description: string;
}

export interface SimConfig {
  machineId: MachineId;
  arenaShape: ArenaShapeId;
  ramMaterial: RamMaterialId;
  ballStyle: BallStyleId;
  palette: PaletteId;
  crushEffect: CrushEffectId;
  popSound: PopSoundId;
  backdrop: BackdropId;

  // Physics rules
  seed: number;
  initialBalls: number;
  splitFactor: number; // 2, 3, or 4
  ballSizePreset: BallSizePreset;
  ballRadius: number;
  gravity: number; // px/s^2 (scaled from m/s^2)
  machineSpeed: number; // multiplier 0.25..2.4
  restitution: number; // 0.1..0.88
  crushSensitivity: number; // 0.6..1.5 (1.0 = strict true pinch!)
  wallStrength: number; // 50..350 MPa
  maxBallsCap: number; // hard safety cap for browser smoothness
  autoRestart: boolean;
  soundEnabled: boolean;
  showPinchVectors: boolean; // debug overlay showing real opposing contact vectors!
  showIndustrialGauges: boolean;

  // Viral / Branding overlay (Splitworks & NexusBoxLab)
  showViralOverlay: boolean;
  headlineText: string;
  targetBallGoal: number;
  watermark: string;

  // Optional custom images (NexusBoxLab feature)
  customBallImageUrl: string | null;
  customBackdropImageUrl: string | null;
}

export interface TimlConfig {
  subMode: TimlSubMode;
  loopId: TimlLoopId;
  palette: PaletteId;
  marbleCount: number; // 400..1800
  bpm: number; // 60..160
  petals: number; // 2..12
  gravityScale: number; // 0.5..1.8
  mirrorStage: boolean;
  industrialStage: boolean;
  overpressureMode: boolean; // bonus: multiply on landing & shatter steel platter!
  cameraTilt: number; // 0.25..1.15 rad
  cameraYaw: number;
  soundEnabled: boolean;
  // Pixel Me
  pixelPreset: PixelPresetId;
  pixelCustomText: string;
  pixelCustomGrid: (string | null)[][] | null; // 32x32
  pixelLoopSpeed: number; // 0.5..2.0
  watermark: string;
  showOverlay: boolean;
}

export interface LiveTelemetry {
  ballCount: number;
  totalCrushes: number;
  pinchedCount: number; // balls currently under true opposing compression
  elapsedSec: number;
  fillRatio: number; // 0..1+ exact area packing ratio
  wallPressureMpa: number; // real outward steel flange pressure
  peakPressureMpa: number;
  integrityPct: number; // 100..0
  boltsLost: number;
  totalBolts: number;
  cracksCount: number;
  shattered: boolean;
  shatterTimeSec: number | null;
  shatterBallCount: number | null;
  fps: number;
  statusLabel: string;
  statusTone: 'idle' | 'normal' | 'warning' | 'critical' | 'shattered';
  // For TIML module
  timlBounceStage?: number; // 0..10 for Pixel Me
  timlActiveNotes?: number;
}
