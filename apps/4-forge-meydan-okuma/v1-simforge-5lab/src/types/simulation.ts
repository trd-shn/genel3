export type ModuleId = 'nexusboxlab' | 'thisismyai' | 'splitworks' | 'bimball' | 'simlooplab';

export type AspectMode = '9:16' | '1:1' | 'wide';

export type ArenaShape =
  | 'ring'
  | 'square'
  | 'hexagon'
  | 'octagon'
  | 'star'
  | 'heart'
  | 'cross'
  | 'diamond'
  | 'triangle'
  | 'stadium';

export type RamMaterial =
  | 'steel'
  | 'iron'
  | 'hazard'
  | 'carbon'
  | 'copper'
  | 'granite'
  | 'neon'
  | 'crystal'
  | 'wood';

export type BallStyle =
  | 'glossy'
  | 'steel'
  | 'glass'
  | 'marble'
  | 'neon'
  | 'pixel'
  | 'flat'
  | 'emoji'
  | 'image';

export type CrushEffect = 'sparks' | 'confetti' | 'shockwave' | 'bubbles' | 'smoke' | 'mixed';

export type SoundPreset =
  | 'pop'
  | 'cork'
  | 'egg'
  | 'glass'
  | 'bearing'
  | 'bubble'
  | 'hydraulic'
  | 'marimba';

export type BackdropStyle = 'workshop' | 'obsidian' | 'blueprint' | 'steelplate' | 'carbon' | 'amberdark';

export type PaletteId =
  | 'candy'
  | 'industrial'
  | 'ember'
  | 'cyber'
  | 'ocean'
  | 'goldsteel'
  | 'forest'
  | 'crimson';

export type MachineKind =
  | 'crusher'
  | 'color-takeover'
  | 'ring-doubler'
  | 'growing-ball'
  | 'timl-lite'
  | 'timl-pixel'
  | 'simloop';

export interface MachineDefinition {
  id: string;
  module: ModuleId;
  name: string;
  subtitle: string;
  code: string;
  tier?: string;
  kind: MachineKind;
  defaultArena?: ArenaShape;
  defaultSplitFactor?: number;
  defaultStartBalls?: number;
  defaultBallRadius?: number;
  defaultSpeed?: number;
  defaultGravity?: number;
  defaultQuestion?: string;
  description: string;
  statsNote?: string;
}

export interface PaletteDefinition {
  id: PaletteId;
  name: string;
  colors: string[];
  accent: string;
}

export interface CrusherConfig {
  machineId: string;
  module: ModuleId;
  seed: number;
  seedLocked: boolean;
  // Physics
  gravity: number;        // 0 to 1600 px/s^2 (9.81 m/s^2 = ~680)
  machineSpeed: number;   // 0.25 to 2.6 multiplier
  restitution: number;    // 0.35 to 0.96
  startBalls: number;     // 1 to 12
  ballRadius: number;     // 4.5 to 18 px (auto-scales smoothly or fixed)
  splitFactor: number;    // 2, 3, or 4 copies per crushed ball
  pinchStrictness: number;// 0.5 to 1.0 (default 0.85 - strict real opposing crush)
  crushCooldown: number;  // 0.25 to 0.8s (invulnerability after spawn)
  // Burst / Ring Breach Rules
  autoPhysicalBurst: boolean;  // TRUE = only burst when physically packed & wall pressure exceeds yield!
  burstFillThreshold: number;  // 0.62 to 0.88 packing fill ratio
  maxBallCap: number;          // safety cap up to 2400
  ringStrength: number;        // 0.5 to 2.0 steel wall yield resistance
  // Visuals
  arenaShape: ArenaShape;
  ramMaterial: RamMaterial;
  ballStyle: BallStyle;
  palette: PaletteId;
  backdrop: BackdropStyle;
  crushEffect: CrushEffect;
  soundPreset: SoundPreset;
  machineAudio: boolean;
  showSquashGlow: boolean;
  showForceVectors: boolean;
  // Overlay / Creator features
  showOverlay: boolean;
  hookText: string;
  targetQuestionCount: number;
  watermarkText: string;
  // Custom media
  customBallImage: string | null;
  customBackdropImage: string | null;
}

export type TimlPattern = 'cone' | 'bloom' | 'dome' | 'galaxy' | 'ripple' | 'vortex';
export type TimlScale = 'pentatonic' | 'major' | 'minor' | 'lydian';
export type PixelPreset = 'cat' | 'heart' | 'rocket' | 'initials' | 'custom';

export interface TimlConfig {
  mode: 'lite' | 'pixel';
  // Engine Lite
  pattern: TimlPattern;
  marbleCount: number; // 400 to 1600
  petals: number;      // 2 to 10
  bpm: number;         // 60 to 150
  gravity: number;     // real m/s^2 (default 9.81)
  tilt: number;        // camera angle 0.25 to 0.85
  palette: PaletteId;
  scale: TimlScale;
  soundEnabled: boolean;
  // Pixel Me (1,024 marbles = 32x32)
  pixelPreset: PixelPreset;
  pixelText: string;
  pixelImage: string | null;
  pixelSpeed: number;
}

export type SimLoopExperimentId =
  | 'pulley'
  | 'balance'
  | 'bounces'
  | 'impact'
  | 'galileo';

export interface SimLoopConfig {
  experimentId: SimLoopExperimentId;
  // Pulley: Can 1 kg lift 10 kg?
  pulleyRopes: number;       // 2 to 16
  pulleyEfficiency: number;  // 0.85 to 1.00 (98% vs 97% vs 100%)
  effortMass: number;        // default 1 kg
  loadMass: number;          // default 10 kg
  // Balance pivot
  leftMass: number;          // kg
  rightMass: number;         // kg
  midMass: number;           // kg
  pivotOffset: number;       // -0.4 to 0.4
  // 1000 bounces chaos ray
  bounceAngle: number;       // degrees
  bounceSpread: number;      // 0.001 to 1.0 degree difference
  bounceSpeed: number;       // 1 to 15
  bounceDispersion: boolean; // real light dispersion toggle
  // 120 km/h concrete impact
  impactSpeedKmh: number;    // 30 to 200 km/h
  crumpleZoneCm: number;     // 5 to 120 cm
  // Galileo cascade ball chain
  massRatio: number;         // 2 to 10
  dropHeightM: number;       // 1 to 5
}

export interface SimulationTelemetry {
  ballCount: number;
  totalCrushes: number;
  pinchingNow: number;       // balls currently actively compressed between two surfaces
  packingRatio: number;      // 0..1 genuine occupied area / free arena area
  wallPressureBar: number;   // 0..450+ Bar realistic industrial reading
  ringIntegrity: number;     // 100..0 %
  elapsedTime: number;       // seconds
  status: 'running' | 'paused' | 'critical' | 'breached';
  breachTime: number | null;
  breachBallCount: number | null;
  estimatedCapacity: number; // geometric packing capacity for current ball size & arena
  fps: number;
  lastPinchType: string;
  // Optional extra telemetry for special modes
  colorScores?: { color: string; label: string; pct: number }[];
  timlBounceStage?: number;
  simloopReadout?: { label: string; value: string; unit?: string; tone?: 'amber' | 'cyan' | 'green' | 'red' }[];
}

export interface SeedCheckResult {
  seed: number;
  firstCrushTime: number | null;
  ballsAt5s: number;
  maxSilence: number;
  breachTime: number | null;
  breachCount: number;
  suggestedTarget: number;
  passedChecks: number;
  checks: { label: string; pass: boolean; detail: string }[];
}
