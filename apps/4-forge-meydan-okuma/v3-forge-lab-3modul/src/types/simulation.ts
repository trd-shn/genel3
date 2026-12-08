export type ModuleId = 'nexus' | 'splitworks' | 'timl';

export type AspectMode = '9:16' | '1:1' | 'wide';

/* ─────────────────────────── NEXUSBOXLAB (14 MACHINES) ─────────────────────────── */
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

export type ArenaShapeId =
  | 'ring'
  | 'hexagon'
  | 'octagon'
  | 'square'
  | 'rounded-square'
  | 'diamond'
  | 'pentagon'
  | 'triangle'
  | 'star-5'
  | 'star-6'
  | 'heart'
  | 'cross'
  | 'capsule'
  | 'shield'
  | 'gear-ring'
  | 'clover'
  | 'oval'
  | 'trapezoid'
  | 'arch';

export type BallStyleId =
  | 'glossy'
  | 'chrome'
  | 'candy'
  | 'glass'
  | 'marble'
  | 'neon'
  | 'carbon'
  | 'brass'
  | 'plasma'
  | 'pixel'
  | 'ceramic'
  | 'custom';

export type RamMaterialId =
  | 'industrial-steel'
  | 'hazard-yellow'
  | 'cast-iron'
  | 'hydraulic-chrome'
  | 'carbon-fiber'
  | 'titanium'
  | 'copper-bronze'
  | 'crimson-anodized'
  | 'cobalt-machined'
  | 'granite'
  | 'wood-oak'
  | 'neon-cyber';

export type CrushEffectId =
  | 'sparks'
  | 'shockwave'
  | 'confetti'
  | 'shards'
  | 'bubbles'
  | 'steam'
  | 'electric'
  | 'mixed';

export type PopSoundId =
  | 'pop'
  | 'cork'
  | 'glass'
  | 'egg'
  | 'metal'
  | 'rubber'
  | 'wood'
  | 'bubble'
  | 'hydraulic'
  | 'anvil';

export type PaletteId =
  | 'candy'
  | 'industrial'
  | 'ember'
  | 'cyber'
  | 'ocean'
  | 'toxic'
  | 'goldforge'
  | 'pastel'
  | 'monochrome'
  | 'crimson';

export type BurstMode = 'physics' | 'count' | 'time';

export type BackdropId = 'factory-dark' | 'obsidian' | 'blueprint' | 'concrete' | 'studio-light' | 'carbon';

export interface NexusConfig {
  machine: NexusMachineId;
  arena: ArenaShapeId;
  ballStyle: BallStyleId;
  ramMaterial: RamMaterialId;
  crushEffect: CrushEffectId;
  popSound: PopSoundId;
  palette: PaletteId;
  backdrop: BackdropId;
  initialBalls: number;
  splitCount: number;
  ballRadius: number; // world px relative to arenaRadius=260
  gravity: number; // px/s²
  restitution: number;
  machineSpeed: number; // multiplier 0.4 - 2.4
  pinchThreshold: number; // 0.65 - 1.35 strictness
  burstMode: BurstMode;
  burstBallLimit: number;
  burstTimeLimit: number; // seconds
  ringStrength: number; // 0.6 - 1.8 structural tolerance in physics mode
  titleText: string;
  showTitle: boolean;
  showGauge: boolean;
  machineSounds: boolean;
  ballImageUrl: string | null;
  backdropImageUrl: string | null;
}

/* ─────────────────────────── SPLITWORKS (8 MACHINES) ─────────────────────────── */
export type SplitworksMachineId =
  | 'hydraulic-press'
  | 'gear-crusher'
  | 'v-twin-engine'
  | 'stamp-mill'
  | 'giant-scissors'
  | 'trip-hammer'
  | 'giant-metronome'
  | 'guillotine';

export interface SplitworksConfig {
  machine: SplitworksMachineId;
  seed: number;
  palette: PaletteId;
  ballStyle: BallStyleId;
  ramMaterial: RamMaterialId;
  backdrop: BackdropId;
  popSound: PopSoundId;
  crushEffect: CrushEffectId;
  ballRadius: number;
  gravity: number;
  machineSpeed: number;
  splitCount: number;
  ringStrength: number;
  burstMode: BurstMode;
  burstBallLimit: number;
  targetQuestionCount: number;
  questionTemplate: string;
  showQuestion: boolean;
  channelName: string;
  customSubline: string;
  machineSounds: boolean;
}

export interface SixChecksStatus {
  firstCrushInWindow: boolean | null; // 0.15 - 1.5s
  firstCrushTime: number | null;
  fourBallsBy5s: boolean | null;
  ballsAt5s: number | null;
  maxSilenceOk: boolean; // <= 2.4s between crushes
  maxSilence: number;
  luckyEscape: boolean; // a ball got pinched > 45% and slipped out alive!
  luckyEscapeCount: number;
  burstInWindow: boolean | null; // ~16 - 28s
  stoppedShortOfTarget: boolean | null;
}

/* ─────────────────────────── THISISMYAI / TIML LABS ─────────────────────────── */
export type TimlMode = 'engine-lite' | 'pixel-me';

export type TimlPatternId =
  | 'tide-cone'
  | 'ember-bloom'
  | 'spiral-galaxy'
  | 'pulse-dome'
  | 'helix-ring'
  | 'ripple-disc'
  | 'cross-wave'
  | 'vortex-crown';

export type TimlScaleId = 'pentatonic' | 'minor' | 'lydian' | 'marimba' | 'crystal' | 'bell';

export type PixelPresetId = 'heart' | 'cat' | 'rocket' | 'star' | 'bolt' | 'tree' | 'initials' | 'upload';

export interface TimlConfig {
  mode: TimlMode;
  // Engine Lite
  pattern: TimlPatternId;
  marbleCount: number; // 400 - 1600
  petals: number; // 2 - 12
  bpm: number; // 60 - 150
  gravity: number; // 4.0 - 18.0 m/s² (default 9.81)
  palette: PaletteId;
  scale: TimlScaleId;
  cameraTilt: number; // 0.25 - 0.92
  autoOrbit: boolean;
  orbitSpeed: number;
  showShadows: boolean;
  showRipples: boolean;
  loopOverflowBurst: boolean;
  // Pixel Me (1 -> 1024)
  pixelPreset: PixelPresetId;
  pixelInitials: string;
  pixelImageUrl: string | null;
  pixelBounceBpm: number;
  pixelPalette: PaletteId;
  pixelBgColor: string;
  titleText: string;
  showTitle: boolean;
}

/* ─────────────────────────── PHYSICS & GEOMETRY ─────────────────────────── */
export interface Vec2 {
  x: number;
  y: number;
}

export type ColliderKind = 'box' | 'capsule' | 'circle' | 'polygon';

export interface ColliderVisualMeta {
  style:
    | 'steel-plate'
    | 'ram-head'
    | 'anvil'
    | 'piston-rod'
    | 'blade'
    | 'gear-tooth'
    | 'hook-arm'
    | 'pin-stop'
    | 'hammer-head'
    | 'beam'
    | 'guard'
    | 'cylinder-wall';
  hazardStripe?: boolean;
  hazardEdge?: 'bottom' | 'top' | 'left' | 'right' | 'both' | 'leading';
  bolts?: boolean;
  rivetCount?: number;
  bevel?: number;
  accentTint?: string;
  recessSlot?: boolean;
  label?: string;
  hidden?: boolean; // when drawn by a specialized higher-detail decor primitive (e.g. meshing gear wheel!)
}

export interface KinematicCollider {
  id: string;
  groupId: number; // parts sharing groupId belong to the SAME rigid link (cannot self-pinch)
  kind: ColliderKind;
  isMoving: boolean;
  isCrusher: boolean; // false for purely passive housing walls if needed, true for crushing jaws/anvils
  // Current frame transform / points
  x: number;
  y: number;
  angle: number;
  // Velocity for accurate contact impulses & closing speed
  vx: number;
  vy: number;
  omega: number;
  // Previous step transform for smooth substep interpolation
  px?: number;
  py?: number;
  pAngle?: number;
  // Box params
  hx?: number;
  hy?: number;
  // Capsule params (local or world endpoints)
  ax?: number;
  ay?: number;
  bx?: number;
  by?: number;
  pax?: number;
  pay?: number;
  pbx?: number;
  pby?: number;
  // Circle / capsule radius
  r?: number;
  // Convex polygon local vertices (rotated by angle around (x,y))
  verts?: Vec2[];
  visual: ColliderVisualMeta;
}

export type IndustrialDecor =
  | {
      kind: 'hydraulic-cylinder';
      anchorX: number;
      anchorY: number;
      tipX: number;
      tipY: number;
      boreRadius: number;
      rodRadius: number;
      housingLen: number;
      label?: string;
      pressure?: number; // 0..1
      hoseSide?: 1 | -1 | 0;
    }
  | {
      kind: 'gear-wheel';
      cx: number;
      cy: number;
      pitchRadius: number;
      rootRadius: number;
      outerRadius: number;
      teeth: number;
      angle: number;
      hubRadius: number;
      holes: number;
      toothHalfTip: number;
      toothHalfRoot: number;
      layer: 'back' | 'main';
    }
  | {
      kind: 'bearing-pivot';
      x: number;
      y: number;
      radius: number;
      angle: number;
      bolts?: number;
      capStyle?: 'hex' | 'keyed' | 'grease';
    }
  | {
      kind: 'guide-rod';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      radius: number;
      collarPos?: number; // 0..1
    }
  | {
      kind: 'connecting-rod';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      width1: number;
      width2: number;
    }
  | {
      kind: 'cam-lobe';
      cx: number;
      cy: number;
      baseRadius: number;
      lift: number;
      angle: number;
      lobes: number;
    }
  | {
      kind: 'pressure-gauge';
      x: number;
      y: number;
      radius: number;
      value: number; // 0..1
    }
  | {
      kind: 'frame-bracket';
      x: number;
      y: number;
      w: number;
      h: number;
      angle?: number;
      layer: 'back' | 'front';
      bolts?: boolean;
      label?: string;
    }
  | {
      kind: 'spring-coil';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      radius: number;
      coils: number;
    }
  | {
      kind: 'hose';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      sag: number;
      thickness: number;
    }
  | {
      kind: 'scissor-blade';
      pivotX: number;
      pivotY: number;
      angle: number;
      length: number;
      width: number;
      side: 1 | -1;
      handleLen: number;
    }
  | {
      kind: 'hook-body';
      cx: number;
      cy: number;
      angle: number;
      points: Vec2[];
      thickness: number;
      mirror?: boolean;
    };

export interface MachineFrame {
  colliders: KinematicCollider[];
  backDecor: IndustrialDecor[];
  frontDecor: IndustrialDecor[];
  machineName: string;
  strokeImpact?: number; // 0..1 peak closure cue for mechanical audio
  cyclePhase?: number; // 0..1
}

export interface LiveTelemetry {
  ballCount: number;
  totalCrushes: number;
  elapsed: number;
  fillRatio: number; // 0..1+ physical packing percentage
  pressureMPa: number; // simulated industrial wall pressure
  ringStress: number; // 0..1 (bursts at >= 1)
  pinchedNow: number; // how many balls currently undergoing active opposing squeeze
  maxCompression: number; // 0..1 highest ball squash right now
  isBurst: boolean;
  burstTime: number | null;
  burstBallCount: number | null;
  burstPressureMPa: number | null;
  fps: number;
  sixChecks: SixChecksStatus;
  // TIML-specific
  timlBounce?: number;
  timlMaxBounces?: number;
  timlActiveLandings?: number;
}

/* ─────────────────────────── CATALOG METADATA ─────────────────────────── */
export interface MachineCatalogItem<T extends string> {
  id: T;
  name: string;
  trName: string;
  tag: string;
  desc: string;
  badge?: 'Ücretsiz' | 'Pro' | 'Viral' | 'Ağır Sanayi';
}

export const NEXUS_MACHINES: MachineCatalogItem<NexusMachineId>[] = [
  { id: 'c-press', name: 'C-Press', trName: 'C-Pres', tag: 'Hidrolik', desc: 'Ortada kafa kafaya kapanan çift hidrolik piston', badge: 'Ücretsiz' },
  { id: 'quad-smash', name: 'Quad Smash', trName: 'Dörtlü Pres', tag: '4 Eksen', desc: '4 köşeden merkeze kapanan ağır çelik plakalar', badge: 'Ücretsiz' },
  { id: 'pipe-and-fork', name: 'Pipe & Fork', trName: 'Boru & Çatal', tag: 'Geçmeli', desc: 'Çatal yuvanın içine giren hidrolik çelik boru', badge: 'Ücretsiz' },
  { id: 'revolver', name: 'Revolver', trName: 'Revolver', tag: 'Döner Kol', desc: 'Sabit çelik pimlere karşı sıkıştıran döner tambur kolu', badge: 'Pro' },
  { id: 'chevrons', name: 'Chevrons', trName: 'V-Kıskaçlar', tag: 'Çapraz', desc: 'Birbirinin içinden geçen çift V-tipi çelik çene', badge: 'Pro' },
  { id: 'the-hawk', name: 'The Hawk', trName: 'Şahin Çene', tag: 'Menteşeli', desc: 'Topları toplayıp ortada ezen çift menteşeli kepçe', badge: 'Pro' },
  { id: 'hook-crush', name: 'Hook Crush', trName: 'S-Kanca Ezici', tag: 'Çift S', desc: 'Birbirine zıt dönüp kilitlenen çift S-kanca', badge: 'Pro' },
  { id: 'corner-hooks', name: 'Corner Hooks', trName: 'Köşe Kancaları', tag: '4 Rotor', desc: '4 köşeden içe doğru süpüren senkronize kancalar', badge: 'Pro' },
  { id: 'big-press', name: 'Big Press', trName: 'Dev Pres', tag: 'Tek Kafa', desc: 'Tüm tabana inen dev tek blok hidrolik pres başlığı', badge: 'Pro' },
  { id: 'twin-sticks', name: 'Twin Sticks', trName: 'İkiz Kepçe', tag: 'Makas', desc: 'Topları aralarına alıp ezen iki döner çelik kol', badge: 'Pro' },
  { id: 'spinning-hooks', name: 'Spinning Hooks', trName: 'Merkez Kancalar', tag: 'Zıt Yön', desc: 'Merkezden ters yönlere dönen ikiz sanayi kancası', badge: 'Ağır Sanayi' },
  { id: 'beat-hooks', name: 'Beat Hooks', trName: 'Dişli Kancalar', tag: 'Dişli', desc: 'Kendi dişlileri üzerinde ortada buluşan çift kanca', badge: 'Ağır Sanayi' },
  { id: 'beat-arms', name: 'Beat Arms', trName: 'Ritim Kolları', tag: 'L-Kol', desc: 'Her turda iki kez kilitlenen ağır L-tipi kollar', badge: 'Ağır Sanayi' },
  { id: 'wall-arms', name: 'Wall Arms', trName: 'Duvar Kolları', tag: 'Sıralı', desc: 'Arena duvarına gömülü sırayla vuran çift çene', badge: 'Ağır Sanayi' },
];

export const SPLITWORKS_MACHINES: MachineCatalogItem<SplitworksMachineId>[] = [
  { id: 'hydraulic-press', name: 'Hydraulic Press', trName: 'Hidrolik Pres', tag: '200 Ton', desc: 'Çift kılavuz milli ağır sanayi dikey hidrolik pres ve örs', badge: 'Viral' },
  { id: 'gear-crusher', name: 'Gear Crusher', trName: 'Dişli Öğütücü', tag: 'İkiz Rotor', desc: 'Birbirine geçen çelik dişlilerle gerçek kavrama ezicisi', badge: 'Viral' },
  { id: 'v-twin-engine', name: 'V-Twin Engine', trName: 'V-Twin Motor', tag: 'Krank & Piston', desc: 'Kesit görünümlü krank mili, biyel kolları ve ikiz piston', badge: 'Ağır Sanayi' },
  { id: 'stamp-mill', name: 'Stamp Mill', trName: 'Kırıcı Şahmerdan', tag: '4 Tokmak', desc: 'Üst kam mili ile sırayla düşen 4 ağır dökme demir tokmak', badge: 'Ağır Sanayi' },
  { id: 'giant-scissors', name: 'Giant Scissors', trName: 'Dev Sanayi Makası', tag: '198K+ Viral', desc: 'Merkez rulmanlı dövme çelik çift bıçaklı kesim makası', badge: 'Viral' },
  { id: 'trip-hammer', name: 'Trip Hammer', trName: 'Kamlı Dövme Çekiç', tag: 'Örs & Kam', desc: 'Döner kam çarkıyla kalkıp örse vuran ağır dövme kiriş', badge: 'Ağır Sanayi' },
  { id: 'giant-metronome', name: 'Giant Metronome', trName: 'Dev Metronom', tag: 'Sarkaç', desc: 'İki yan dökme demir tampona vuran ağır karşı ağırlıklı sarkaç', badge: 'Viral' },
  { id: 'guillotine', name: 'Guillotine', trName: 'Sanayi Giyotini', tag: 'Açılı Bıçak', desc: 'Çift ray arasında düşen yüksek kütleli açılı çelik bıçak', badge: 'Ağır Sanayi' },
];

export const ARENA_SHAPES: { id: ArenaShapeId; label: string }[] = [
  { id: 'ring', label: 'Halka' },
  { id: 'hexagon', label: 'Altıgen' },
  { id: 'octagon', label: 'Sekizgen' },
  { id: 'square', label: 'Kare' },
  { id: 'rounded-square', label: 'Yuvarlatılmış' },
  { id: 'diamond', label: 'Elmas' },
  { id: 'pentagon', label: 'Beşgen' },
  { id: 'triangle', label: 'Üçgen' },
  { id: 'star-5', label: '5 Yıldız' },
  { id: 'star-6', label: '6 Yıldız' },
  { id: 'heart', label: 'Kalp' },
  { id: 'cross', label: 'Artı' },
  { id: 'capsule', label: 'Kapsül' },
  { id: 'shield', label: 'Kalkan' },
  { id: 'gear-ring', label: 'Dişli Halka' },
  { id: 'clover', label: 'Yonca' },
  { id: 'oval', label: 'Oval' },
  { id: 'trapezoid', label: 'Yamuk' },
  { id: 'arch', label: 'Kemer' },
];

export const BALL_STYLES: { id: BallStyleId; label: string }[] = [
  { id: 'glossy', label: 'Parlak' },
  { id: 'chrome', label: 'Çelik Bilye' },
  { id: 'candy', label: 'Şeker' },
  { id: 'glass', label: 'Cam' },
  { id: 'marble', label: 'Mermer' },
  { id: 'neon', label: 'Neon' },
  { id: 'carbon', label: 'Karbon' },
  { id: 'brass', label: 'Pirinç' },
  { id: 'plasma', label: 'Plazma' },
  { id: 'ceramic', label: 'Seramik' },
  { id: 'pixel', label: 'Piksel' },
  { id: 'custom', label: 'Özel Foto' },
];

export const RAM_MATERIALS: { id: RamMaterialId; label: string; primary: string; secondary: string; edge: string; stripe?: boolean }[] = [
  { id: 'industrial-steel', label: 'Fırçalı Çelik', primary: '#6e7785', secondary: '#3a414d', edge: '#b8c4d4', stripe: true },
  { id: 'hazard-yellow', label: 'Sanayi Sarısı', primary: '#d99a1e', secondary: '#80570a', edge: '#fde047', stripe: true },
  { id: 'cast-iron', label: 'Dökme Demir', primary: '#3d424c', secondary: '#20242b', edge: '#6f7785', stripe: false },
  { id: 'hydraulic-chrome', label: 'Hidrolik Krom', primary: '#a8b4c4', secondary: '#556070', edge: '#eef4fc', stripe: false },
  { id: 'carbon-fiber', label: 'Karbon Fiber', primary: '#262b34', secondary: '#14171d', edge: '#525c6e', stripe: false },
  { id: 'titanium', label: 'Titanyum', primary: '#7a838c', secondary: '#454c54', edge: '#c6d0d8', stripe: false },
  { id: 'copper-bronze', label: 'Bakır & Bronz', primary: '#b56e43', secondary: '#69391e', edge: '#f0b68a', stripe: false },
  { id: 'crimson-anodized', label: 'Ağır Kırmızı', primary: '#a62c34', secondary: '#5c1419', edge: '#f87171', stripe: true },
  { id: 'cobalt-machined', label: 'Kobalt Mavi', primary: '#2c5c94', secondary: '#163254', edge: '#7dd3fc', stripe: false },
  { id: 'granite', label: 'Granit', primary: '#5c5b57', secondary: '#343330', edge: '#96948d', stripe: false },
  { id: 'wood-oak', label: 'Meşe Ahşap', primary: '#8c5f38', secondary: '#4f3219', edge: '#cca074', stripe: false },
  { id: 'neon-cyber', label: 'Neon Siber', primary: '#172336', secondary: '#0c1320', edge: '#22d3ee', stripe: false },
];

export const CRUSH_EFFECTS: { id: CrushEffectId; label: string }[] = [
  { id: 'mixed', label: 'Kıvılcım + Şok' },
  { id: 'sparks', label: 'Kaynak Kıvılcımı' },
  { id: 'shockwave', label: 'Şok Dalgası' },
  { id: 'shards', label: 'Metal Parça' },
  { id: 'confetti', label: 'Konfeti' },
  { id: 'steam', label: 'Buhar Püskürme' },
  { id: 'bubbles', label: 'Baloncuk' },
  { id: 'electric', label: 'Elektrik Arkı' },
];

export const POP_SOUNDS: { id: PopSoundId; label: string }[] = [
  { id: 'pop', label: 'Klasik Pop' },
  { id: 'cork', label: 'Mantar Patırtısı' },
  { id: 'metal', label: 'Çelik Çınlama' },
  { id: 'glass', label: 'Cam Kırığı' },
  { id: 'egg', label: 'Kabuk Çatlağı' },
  { id: 'rubber', label: 'Kauçuk Şakırtı' },
  { id: 'wood', label: 'Ahşap Tık' },
  { id: 'bubble', label: 'Su Kabarcığı' },
  { id: 'hydraulic', label: 'Hidrolik Tıslama' },
  { id: 'anvil', label: 'Örs Darbesi' },
];

export const PALETTES: Record<PaletteId, { label: string; colors: string[] }> = {
  candy: { label: 'Candy (Viral)', colors: ['#ff3b6b', '#ff9f1c', '#ffe600', '#2ec4b6', '#3a86ff', '#a855f7'] },
  industrial: { label: 'Sanayi', colors: ['#f59e0b', '#fb923c', '#38bdf8', '#e2e8f0', '#ef4444', '#facc15'] },
  ember: { label: 'Ember Kor', colors: ['#fff3c4', '#fbbf24', '#f97316', '#ef4444', '#be123c', '#fb7185'] },
  cyber: { label: 'Siber Neon', colors: ['#22d3ee', '#38bdf8', '#818cf8', '#e879f9', '#34d399', '#f472b6'] },
  ocean: { label: 'Tide Okyanus', colors: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#0ea5e9', '#0284c7', '#2dd4bf'] },
  toxic: { label: 'Voltaj Yeşil', colors: ['#bef264', '#84cc16', '#22c55e', '#10b981', '#2dd4bf', '#facc15'] },
  goldforge: { label: 'Altın Döküm', colors: ['#fef08a', '#facc15', '#f59e0b', '#d97706', '#fb923c', '#e5e7eb'] },
  pastel: { label: 'Pastel', colors: ['#fda4af', '#fdba74', '#fde047', '#86efac', '#93c5fd', '#d8b4fe'] },
  crimson: { label: 'Kızıl Çelik', colors: ['#fecdd3', '#fb7185', '#f43f5e', '#e11d48', '#fb923c', '#cbd5e1'] },
  monochrome: { label: 'Krom Gri', colors: ['#f8fafc', '#cbd5e1', '#94a3b8', '#64748b', '#e2e8f0', '#475569'] },
};

export const TIML_PATTERNS: { id: TimlPatternId; name: string; trName: string; desc: string }[] = [
  { id: 'tide-cone', name: '02 Tide Cone', trName: 'Gelgit Konisi', desc: 'Dıştan içe faz kaymasıyla yükselen kusursuz parabol konisi' },
  { id: 'ember-bloom', name: '01 Ember Bloom', trName: 'Kor Çiçeği', desc: '1.4M+ izlenen çok yapraklı çiçek açılım dalgası' },
  { id: 'spiral-galaxy', name: '03 Spiral Galaxy', trName: 'Spiral Galaksi', desc: 'Logaritmik kollar çizen dönen bilye galaksisi' },
  { id: 'pulse-dome', name: '04 Pulse Dome', trName: 'Nabız Kubbesi', desc: 'Merkezden nefes alan yarım küre yerçekimi kubbesi' },
  { id: 'helix-ring', name: '05 Helix Ring', trName: 'Helis Halka', desc: 'Çift sarmal fazlı dönen halka dalgası' },
  { id: 'ripple-disc', name: '06 Ripple Disc', trName: 'Su Halkası', desc: 'Eş merkezli duran dalga halkaları' },
  { id: 'cross-wave', name: '07 Cross Wave', trName: 'Çapraz Dalga', desc: 'Kesişen X/Y harmonik parabol girişimi' },
  { id: 'vortex-crown', name: '08 Vortex Crown', trName: 'Girdap Tacı', desc: 'Bükülen taç geometrisinde çok katmanlı uçuş' },
];

export const TIML_SCALES: { id: TimlScaleId; label: string }[] = [
  { id: 'pentatonic', label: 'Pentatonik' },
  { id: 'marimba', label: 'Marimba' },
  { id: 'crystal', label: 'Kristal Harp' },
  { id: 'lydian', label: 'Lidyen' },
  { id: 'minor', label: 'Minör Atmosfer' },
  { id: 'bell', label: 'Çelik Çan' },
];

export const PIXEL_PRESETS: { id: PixelPresetId; label: string }[] = [
  { id: 'heart', label: 'Kalp' },
  { id: 'cat', label: 'Kedi' },
  { id: 'rocket', label: 'Roket' },
  { id: 'star', label: 'Yıldız' },
  { id: 'bolt', label: 'Yıldırım' },
  { id: 'tree', label: 'Çam Ağacı' },
  { id: 'initials', label: 'Baş Harf (AK)' },
  { id: 'upload', label: 'Foto Yükle' },
];
