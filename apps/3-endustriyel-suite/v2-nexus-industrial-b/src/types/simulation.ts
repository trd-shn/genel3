export type ModuleId = 'nexusbox' | 'thisismyai' | 'splitworks' | 'bimball' | 'simloop';

export type Language = 'tr' | 'en';

export type AspectRatioMode = '9:16' | '1:1' | '16:9';

export type ArenaShapeId =
  | 'ring'
  | 'square'
  | 'rounded_rect'
  | 'hexagon'
  | 'octagon'
  | 'pentagon'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'cross'
  | 'heart'
  | 'oval';

export type MachineMaterialId =
  | 'signature_steel'
  | 'hardened_carbon'
  | 'hazard_industrial'
  | 'hydraulic_red'
  | 'chrome'
  | 'brass_copper'
  | 'neon_cyber'
  | 'granite'
  | 'crystal';

export type BallStyleId =
  | 'glossy'
  | 'chrome_bearing'
  | 'neon'
  | 'glass'
  | 'matte'
  | 'plasma'
  | 'pixel';

export type ColorPaletteId =
  | 'amber_forge'
  | 'cyan_plasma'
  | 'candy_pop'
  | 'ember_heat'
  | 'emerald_volt'
  | 'rainbow_prism'
  | 'royal_gold';

export type CrushEffectId = 'sparks' | 'shockwave' | 'confetti' | 'shrapnel' | 'plasma_ring';

export type PopSoundId = 'industrial_pop' | 'hydraulic_snap' | 'cork' | 'glass_ping' | 'synth_note' | 'mute';

// NexusBoxLab 14 machines
export type NexusMachineId =
  | 'c_press'
  | 'quad_smash'
  | 'pipe_and_fork'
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

// Splitworks 8 machines
export type SplitworksMachineId =
  | 'sw_hydraulic_press'
  | 'sw_gear_crusher'
  | 'sw_v_twin_engine'
  | 'sw_stamp_mill'
  | 'sw_giant_scissors'
  | 'sw_trip_hammer'
  | 'sw_metronome'
  | 'sw_guillotine';

// BimBall 9 machines
export type BimBallMachineId =
  | 'bb_hook_crush'
  | 'bb_color_takeover'
  | 'bb_ring_doubler'
  | 'bb_gear_crusher'
  | 'bb_growing_ball'
  | 'bb_piston_squeeze'
  | 'bb_wall_press'
  | 'bb_swing_crush'
  | 'bb_spinning_blades';

export type AnyCrusherMachineId = NexusMachineId | SplitworksMachineId | BimBallMachineId;

export interface CrusherConfig {
  machineId: AnyCrusherMachineId;
  arenaShape: ArenaShapeId;
  machineMaterial: MachineMaterialId;
  ballStyle: BallStyleId;
  palette: ColorPaletteId;
  crushEffect: CrushEffectId;
  popSound: PopSoundId;
  machineSound: boolean;

  // Physics controls
  seed: number;
  seedLocked: boolean;
  startingBalls: number;
  ballRadius: number; // px in virtual 540x960 space (default ~9-14)
  ballSpeed: number; // initial & target speed multiplier
  gravity: number; // 0 to 1.8 (multiplies 580 px/s^2)
  copiesPerCrush: number; // 2 to 5
  machineSpeed: number; // 0.4 to 3.0
  speedUpPerSmash: number; // 0 to 0.05 (up to 4x speed)
  ramScale: number; // 0.7 to 1.4
  constantRotation: number; // rad/s whole-machine rotation
  pinchStrictness: number; // 0.5 to 1.0 (true mechanical compression threshold)
  crushCooldown: number; // seconds before newly spawned/pinched ball can crush again
  maxPlatformCapacity: number; // max balls before guaranteed structural overload (or auto-pack)
  arenaScale: number; // 0.75 to 1.05

  // BimBall / Special mode specific params
  bladeCount: number; // 3..8 for spinning blades
  pressureWaveStrength: number; // 0..2 for swing crush
  pressureStartsAt: number; // ball count threshold
  gemInterval: number; // seconds for ring doubler
  growPerBounce: number; // px for growing ball
  growingMode: 'ball_grows' | 'ring_shrinks';
  showTrails: boolean;

  // Color takeover params
  takeoverTeams: 2 | 4;
  takeoverBumpRule: 'more_land' | 'fifty_fifty' | 'nothing';
  takeoverRushChance: number;
  takeoverGraceTime: number;
  takeoverTimeLimit: number;
  takeoverCornerC: boolean;
  takeoverTileSize: number;

  // Overlay & Presentation
  titleLine1: string;
  titleLine2: string;
  targetGoal: number;
  showCounter: boolean;
  showTimer: boolean;
  showWatermark: boolean;
  watermarkText: string;
  splitScreenPreview: boolean;
  showPinchInspector: boolean;
  autoRestartAfterBurst: boolean;
}

export interface SimulationTelemetry {
  elapsedTime: number;
  ballCount: number;
  crushCount: number;
  rejectedSingleBounces: number; // Proof of strict pinch rule!
  activePinches: number;
  packingRatio: number; // 0..1.2
  wallPressureMPa: number;
  platformIntegrity: number; // 100 -> 0%
  platformExploded: boolean;
  explosionTime: number | null;
  explosionBallCount: number | null;
  currentSpeedMultiplier: number;
  fps: number;
  // Splitworks 6-check telemetry
  firstCrushTime: number | null;
  ballsAt5s: number | null;
  maxSilenceGap: number;
  currentSilenceGap: number;
  // Takeover specific
  teamShares?: { color: string; name: string; pct: number; balls: number }[];
  winnerTeam?: string | null;
}

// ThisIsMyAI types
export type TimlMode = 'engine_lite' | 'pixel_me';

export type TimlPatternId =
  | 'ember_bloom'
  | 'tide_cone'
  | 'pearl_dome'
  | 'aurora_crown'
  | 'sunset_twist'
  | 'prism_spiral'
  | 'supernova'
  | 'night_galaxy'
  | 'neon_hive'
  | 'chladni'
  | 'lissajous'
  | 'flower_of_life'
  | 'drumhead'
  | 'compass'
  | 'moire';

export type PixelPresetId = 'cat' | 'heart' | 'rocket' | 'ak' | 'star' | 'crown' | 'custom_text' | 'custom_draw';

export interface TimlConfig {
  mode: TimlMode;
  pattern: TimlPatternId;
  marbleCount: number; // 400 - 2000
  bpm: number; // 60 - 160
  petals: number; // 3 - 9
  palette: 'ember' | 'tide' | 'pearl' | 'aurora' | 'prism' | 'resonance';
  cameraTilt: number; // 0.25 - 0.95
  cameraOrbitSpeed: number;
  motionBlur: boolean;
  mirrorReflection: boolean;
  audioEnabled: boolean;
  // Pixel me
  pixelPreset: PixelPresetId;
  customInitials: string;
  overdriveBurst: boolean; // If true, on bounce 10+ trapped marbles compress & explode platform!
}

// SimLoop types
export type SimLoopExperimentId =
  | 'pulley_lift'
  | 'chaos_1001'
  | 'wall_impact'
  | 'light_dispersion'
  | 'balance_pivots';

export interface SimLoopConfig {
  experiment: SimLoopExperimentId;
  // Pulley
  pulleyRopes: number; // 2..16 (12 default)
  pulleyEfficiency: number; // 0.90..1.00 (0.98 default!)
  loadMassKg: number; // 10 default
  counterMassKg: number; // 1 default
  // 1001 Bounces
  chaosBalls: number; // 10..120
  chaosOffsetMicrons: number; // 0.1..50
  chaosSpeed: number;
  // Wall impact
  impactSpeedKmh: number; // 30..200 (120 default)
  crumpleZoneMeters: number; // 0.02..1.20
  compareRigid: boolean;
  // Light dispersion
  lightRays: number; // 12..96
  diffuseSpread: number; // 0 (specular mirror) .. 1 (real room scatter)
  maxBounces: number; // 2..16
  // Balance pivots
  weights: number[]; // [55.3, 24.3, 7.4, 3.9] platform weights
}
