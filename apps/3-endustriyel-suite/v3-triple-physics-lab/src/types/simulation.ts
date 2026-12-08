export type ModuleId = 'nexusboxlab' | 'splitworks' | 'thisismylabs';

export type NexusMachineId =
  | 'c-press'
  | 'quad-smash'
  | 'pipe-fork'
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
  | 'hydraulic-press'
  | 'gear-crusher'
  | 'v-twin'
  | 'stamp-mill'
  | 'giant-scissors'
  | 'trip-hammer'
  | 'giant-metronome'
  | 'guillotine';

export type MachineId = NexusMachineId | SplitworksMachineId;

export type ArenaShapeId =
  | 'ring'
  | 'hexagon'
  | 'octagon'
  | 'square'
  | 'diamond'
  | 'star'
  | 'heart'
  | 'cross'
  | 'pill'
  | 'triangle';

export type MachineFinishId =
  | 'industrial-steel'
  | 'hazard-forge'
  | 'dark-carbon'
  | 'titanium'
  | 'brass-foundry'
  | 'neon-forge';

export type BallStyleId =
  | 'glossy'
  | 'chrome'
  | 'glass'
  | 'neon'
  | 'marble'
  | 'custom-image';

export type PaletteId =
  | 'candy'
  | 'industrial'
  | 'neon'
  | 'ember'
  | 'ocean'
  | 'chrome';

export type CrushEffectId =
  | 'sparks'
  | 'shockwave'
  | 'confetti'
  | 'embers'
  | 'plasma';

export type PopSoundId =
  | 'hydraulic-pop'
  | 'cork'
  | 'metallic'
  | 'glass'
  | 'bubble';

export type AspectMode = '9:16' | '1:1' | '16:9';

export interface MachineDefinition {
  id: MachineId;
  module: 'nexusboxlab' | 'splitworks';
  name: string;
  trName: string;
  tier: 'FREE' | 'PRO' | 'INDUSTRIAL';
  shortDesc: string;
  recommendedArena: ArenaShapeId;
  defaultSpeed: number;
  defaultTarget: number;
}

export interface CrushSimConfig {
  module: 'nexusboxlab' | 'splitworks';
  machineId: MachineId;
  arenaShape: ArenaShapeId;
  machineFinish: MachineFinishId;
  ballStyle: BallStyleId;
  palette: PaletteId;
  crushEffect: CrushEffectId;
  popSound: PopSoundId;
  // Physics & Strict Compression Rules
  initialBalls: number;
  ballRadius: number;
  splitFactor: number; // 2 or 3 copies per true compression crush
  gravity: number; // px/s^2 scale (e.g., 380 - 1200)
  machineSpeed: number; // multiplier 0.4 - 2.4
  bounciness: number; // 0.35 - 0.92
  squeezeThreshold: number; // 0.22 - 0.55 (fraction of radius opposing penetration needed to truly compress)
  autoBurstOnFull: boolean; // True = platform explodes automatically when balls can't fit
  burstCapacityFactor: number; // 0.55 - 0.95 packing sensitivity
  maxBallsCap: number; // hard safety cap before guaranteed structural rupture (e.g., 900 - 2200)
  // Viral / Splitworks Studio settings
  seed: number;
  showViralHeader: boolean;
  viralQuestion: string;
  targetGoalCount: number;
  channelWatermark: string;
  soundEnabled: boolean;
  soundVolume: number;
  customBallImageUrl: string | null;
  customBackdropUrl: string | null;
}

export interface SimTelemetry {
  ballCount: number;
  crushCount: number;
  activePinches: number;
  areaFillPct: number;
  wallPressurePct: number;
  platformStressPct: number;
  elapsedSec: number;
  firstCrushSec: number | null;
  platformBurst: boolean;
  burstTimeSec: number | null;
  burstBallCount: number | null;
  fps: number;
  lastPinchType: string;
}

// Module 3: This Is My Labs types
export type TimlSubMode = 'engine-lite' | 'pixel-me';

export type TimlPatternId =
  | 'tide-cone'
  | 'ember-bloom'
  | 'galaxy-spiral'
  | 'ripple-dome'
  | 'twin-vortex'
  | 'wave-disc';

export type TimlPaletteId =
  | 'ember'
  | 'ocean'
  | 'aurora'
  | 'gold-chrome'
  | 'neon-rose';

export type PixelPresetId =
  | 'heart'
  | 'cat'
  | 'rocket'
  | 'star'
  | 'ak'
  | 'tr'
  | 'custom';

export interface TimlConfig {
  subMode: TimlSubMode;
  // Engine Lite
  pattern: TimlPatternId;
  marbleCount: number;
  petals: number;
  bpm: number;
  gravity: number;
  palette: TimlPaletteId;
  cameraTilt: number;
  autoOrbit: boolean;
  // Pixel Me
  pixelPreset: PixelPresetId;
  customImageUrl: string | null;
  customInitials: string;
  pixelBounceSpeed: number;
  overloadBurst: boolean;
  // Audio
  soundEnabled: boolean;
  soundVolume: number;
}

export interface TimlTelemetry {
  activeMarbles: number;
  bounceStage: number;
  maxBounceStage: number;
  landingsPerSec: number;
  elapsedSec: number;
  platformBurst: boolean;
}

export const NEXUS_MACHINES: MachineDefinition[] = [
  {
    id: 'c-press',
    module: 'nexusboxlab',
    name: 'C-Press',
    trName: 'C-Pres (Çift Hidrolik)',
    tier: 'FREE',
    shortDesc: 'Merkezde birbirine çarpan iki ağır hidrolik koç',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1200,
  },
  {
    id: 'quad-smash',
    module: 'nexusboxlab',
    name: 'Quad Smash',
    trName: 'Dörtlü Köşe Presi',
    tier: 'FREE',
    shortDesc: 'Dört köşeden merkeze kapanan ağır çelik plakalar',
    recommendedArena: 'square',
    defaultSpeed: 1.0,
    defaultTarget: 1400,
  },
  {
    id: 'pipe-fork',
    module: 'nexusboxlab',
    name: 'Pipe & Fork',
    trName: 'Boru & Çatal Pres',
    tier: 'FREE',
    shortDesc: 'U-çatal örs içine sıkıca giren hidrolik piston borusu',
    recommendedArena: 'ring',
    defaultSpeed: 1.05,
    defaultTarget: 1200,
  },
  {
    id: 'revolver',
    module: 'nexusboxlab',
    name: 'Revolver',
    trName: 'Revolver Rotor',
    tier: 'PRO',
    shortDesc: 'Sabit çelik çubuklara karşı topları sıkıştıran dönen rotor kolu',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1350,
  },
  {
    id: 'chevrons',
    module: 'nexusboxlab',
    name: 'Chevrons',
    trName: 'V-Çene Makası',
    tier: 'PRO',
    shortDesc: 'Birbirinin içine geçerek süpüren iki V-şekilli çelik çene',
    recommendedArena: 'hexagon',
    defaultSpeed: 1.0,
    defaultTarget: 1300,
  },
  {
    id: 'the-hawk',
    module: 'nexusboxlab',
    name: 'The Hawk',
    trName: 'Şahin Pençesi',
    tier: 'PRO',
    shortDesc: 'Menteşeli iki dev mekanik çene ile toplayıp ezme',
    recommendedArena: 'ring',
    defaultSpeed: 1.05,
    defaultTarget: 1250,
  },
  {
    id: 'hook-crush',
    module: 'nexusboxlab',
    name: 'Hook Crush',
    trName: 'S-Kanca Öğütücü',
    tier: 'PRO',
    shortDesc: 'Birbirinin içinden ters yönde dönen iki S-kanca çark',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1300,
  },
  {
    id: 'corner-hooks',
    module: 'nexusboxlab',
    name: 'Corner Hooks',
    trName: 'Köşe Kancaları',
    tier: 'PRO',
    shortDesc: 'Dört köşeden içeri doğru süpüren kıvrık sanayi kancaları',
    recommendedArena: 'octagon',
    defaultSpeed: 1.0,
    defaultTarget: 1400,
  },
  {
    id: 'big-press',
    module: 'nexusboxlab',
    name: 'Big Press',
    trName: 'Dev Tavan Presi',
    tier: 'PRO',
    shortDesc: 'Yukarıdan ağır çelik örse inen tek dev pres kafası',
    recommendedArena: 'square',
    defaultSpeed: 1.0,
    defaultTarget: 1300,
  },
  {
    id: 'twin-sticks',
    module: 'nexusboxlab',
    name: 'Twin Sticks',
    trName: 'İkiz Kapan Kolları',
    tier: 'PRO',
    shortDesc: 'Toplar arasında kapanan iki ters yönlü çelik kepçe kol',
    recommendedArena: 'ring',
    defaultSpeed: 1.05,
    defaultTarget: 1250,
  },
  {
    id: 'spinning-hooks',
    module: 'nexusboxlab',
    name: 'Spinning Hooks',
    trName: 'Ters Dönen Kancalar',
    tier: 'PRO',
    shortDesc: 'Merkez göbekten zıt yönde dönen çift kanca presi',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1350,
  },
  {
    id: 'beat-hooks',
    module: 'nexusboxlab',
    name: 'Beat Hooks',
    trName: 'Dişli Ritmik Kanca',
    tier: 'PRO',
    shortDesc: 'Kendi dişlileri üzerinde ortada buluşan iki senkron kanca',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1300,
  },
  {
    id: 'beat-arms',
    module: 'nexusboxlab',
    name: 'Beat Arms',
    trName: 'Çift L-Kol Presi',
    tier: 'PRO',
    shortDesc: 'Her turda iki kez ortada kenetlenen iki L-şekilli kol',
    recommendedArena: 'hexagon',
    defaultSpeed: 1.0,
    defaultTarget: 1300,
  },
  {
    id: 'wall-arms',
    module: 'nexusboxlab',
    name: 'Wall Arms',
    trName: 'Duvar Hidrolik Kolları',
    tier: 'PRO',
    shortDesc: 'Sağ ve sol duvardan sırayla çakan iki ağır ezici kol',
    recommendedArena: 'square',
    defaultSpeed: 1.1,
    defaultTarget: 1350,
  },
];

export const SPLITWORKS_MACHINES: MachineDefinition[] = [
  {
    id: 'hydraulic-press',
    module: 'splitworks',
    name: 'Hydraulic Press',
    trName: 'Sanayi Hidrolik Pres',
    tier: 'INDUSTRIAL',
    shortDesc: 'Çift krom kolonlu, yağ silindirli ağır sanayi hidrolik pres',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1500,
  },
  {
    id: 'gear-crusher',
    module: 'splitworks',
    name: 'Gear Crusher',
    trName: 'Çift Dişli Öğütücü',
    tier: 'INDUSTRIAL',
    shortDesc: 'Birbirine kenetlenen ağır çelik dişli çarklar arası ezme',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1600,
  },
  {
    id: 'v-twin',
    module: 'splitworks',
    name: 'V-Twin Engine',
    trName: 'V-Twin Motor Bloğu',
    tier: 'INDUSTRIAL',
    shortDesc: 'Krank mili, biyel kolu ve çift silindirli V-Twin piston ezici',
    recommendedArena: 'ring',
    defaultSpeed: 1.05,
    defaultTarget: 1500,
  },
  {
    id: 'stamp-mill',
    module: 'splitworks',
    name: 'Stamp Mill',
    trName: 'Maden Şahmerdanı',
    tier: 'INDUSTRIAL',
    shortDesc: 'Kam mili tahrikli 3 ağır dökme demir düşey şahmerdan',
    recommendedArena: 'ring',
    defaultSpeed: 1.05,
    defaultTarget: 1550,
  },
  {
    id: 'giant-scissors',
    module: 'splitworks',
    name: 'Giant Pair of Scissors',
    trName: 'Dev Sanayi Makası',
    tier: 'INDUSTRIAL',
    shortDesc: 'Merkez cıvatalı ağır dövme çelik endüstriyel giyotin makas',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1450,
  },
  {
    id: 'trip-hammer',
    module: 'splitworks',
    name: 'Giant Trip Hammer',
    trName: 'Dev Demirci Çekici',
    tier: 'INDUSTRIAL',
    shortDesc: 'Kam çarklı salınımlı dövme çekici ve ağır çelik örs',
    recommendedArena: 'ring',
    defaultSpeed: 1.05,
    defaultTarget: 1450,
  },
  {
    id: 'giant-metronome',
    module: 'splitworks',
    name: 'Giant Metronome',
    trName: 'Dev Sarkaç Metronom',
    tier: 'INDUSTRIAL',
    shortDesc: 'Ağır pirinç-çelik sarkaç kolu ve kavisli yan çelik örsler',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1500,
  },
  {
    id: 'guillotine',
    module: 'splitworks',
    name: 'Guillotine',
    trName: 'Endüstriyel Giyotin',
    tier: 'INDUSTRIAL',
    shortDesc: 'Kızaklı açılı çelik giyotin bıçağı ve sertleştirilmiş kesme yatağı',
    recommendedArena: 'ring',
    defaultSpeed: 1.0,
    defaultTarget: 1450,
  },
];

export const ARENA_SHAPES: { id: ArenaShapeId; label: string; icon: string }[] = [
  { id: 'ring', label: 'Klasik Halka', icon: '○' },
  { id: 'hexagon', label: 'Altıgen', icon: '⬡' },
  { id: 'octagon', label: 'Sekizgen', icon: '⯃' },
  { id: 'square', label: 'Kare Kasa', icon: '▢' },
  { id: 'diamond', label: 'Elmas', icon: '◇' },
  { id: 'star', label: 'Yıldız', icon: '★' },
  { id: 'heart', label: 'Kalp', icon: '♥' },
  { id: 'cross', label: 'Artı Kasa', icon: '✚' },
  { id: 'pill', label: 'Kapsül', icon: '⬭' },
  { id: 'triangle', label: 'Üçgen', icon: '△' },
];

export const PALETTES: Record<PaletteId, { name: string; colors: string[] }> = {
  candy: {
    name: 'Şeker (Candy)',
    colors: ['#ff3b7f', '#ff8c24', '#ffd000', '#2ee676', '#00c8ff', '#a855f7'],
  },
  industrial: {
    name: 'Sanayi Çelik',
    colors: ['#f59e0b', '#fbbf24', '#94a3b8', '#e2e8f0', '#ea580c', '#38bdf8'],
  },
  neon: {
    name: 'Neon Siber',
    colors: ['#00f5d4', '#00bbf9', '#fee440', '#f15bb5', '#9b5de5', '#ff2a6d'],
  },
  ember: {
    name: 'Köz & Lav',
    colors: ['#ff1e00', '#ff5e00', '#ff9900', '#ffd000', '#ff3b5c', '#ffb703'],
  },
  ocean: {
    name: 'Derin Okyanus',
    colors: ['#00b4d8', '#0077b6', '#48cae4', '#90e0ef', '#06d6a0', '#4cc9f0'],
  },
  chrome: {
    name: 'Saf Krom',
    colors: ['#f8fafc', '#cbd5e1', '#94a3b8', '#e2e8f0', '#64748b', '#fde68a'],
  },
};

export const TIML_PALETTES: Record<TimlPaletteId, { name: string; colors: string[] }> = {
  ember: {
    name: 'Ember Bloom',
    colors: ['#ff2e00', '#ff6b00', '#ffaa00', '#ffd84d', '#ff4d6d'],
  },
  ocean: {
    name: 'Tide Ocean',
    colors: ['#023e8a', '#0077b6', '#00b4d8', '#48cae4', '#90e0ef'],
  },
  aurora: {
    name: 'Aurora Borealis',
    colors: ['#10b981', '#06b6d4', '#6366f1', '#a855f7', '#ec4899'],
  },
  'gold-chrome': {
    name: 'Gold & Steel',
    colors: ['#fef08a', '#facc15', '#d97706', '#e2e8f0', '#94a3b8'],
  },
  'neon-rose': {
    name: 'Neon Rose',
    colors: ['#ff0a54', '#ff477e', '#ff7096', '#ff85a1', '#fbb1bd'],
  },
};
