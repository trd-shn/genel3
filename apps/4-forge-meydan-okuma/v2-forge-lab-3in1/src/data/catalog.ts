import {
  ArenaMeta,
  BackdropId,
  BallSizePreset,
  BallStyleId,
  CrushEffectId,
  MachineMeta,
  PaletteId,
  PixelPresetId,
  PopSoundId,
  RamMaterialId,
  TimlLoopMeta,
} from '../types/studio';

export const SPLITWORKS_MACHINES: MachineMeta[] = [
  {
    id: 'hydraulic_press',
    module: 'splitworks',
    code: 'SW-01',
    name: 'Hydraulic Press',
    trName: 'Hidrolik Pres',
    tag: '250 TON',
    tier: 'Klasik',
    description: 'Dev krom pistonlu ağır hidrolik pres kafası topları alt çelik örse düzleyerek böler.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 600,
    machineAreaRatio: 0.16,
  },
  {
    id: 'gear_crusher',
    module: 'splitworks',
    code: 'SW-02',
    name: 'Gear Crusher',
    trName: 'Dişli Kırıcı',
    tag: 'TORK ÇİFTİ',
    tier: 'Klasik',
    description: 'Zıt yönde dönen iki ağır dövme çelik dişli çark topları diş boşluklarında ezip çoğaltır.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 550,
    machineAreaRatio: 0.24,
  },
  {
    id: 'v_twin',
    module: 'splitworks',
    code: 'SW-03',
    name: 'V-Twin Engine',
    trName: 'V-Twin Motor',
    tag: 'ÇİFT PİSTON',
    tier: 'Klasik',
    description: 'Krank mili ve biyel kollu V-tipi çift piston topları yanma haznesi duvarlarına presler.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 550,
    machineAreaRatio: 0.21,
  },
  {
    id: 'stamp_mill',
    module: 'splitworks',
    code: 'SW-04',
    name: 'Stamp Mill',
    trName: 'Maden Tokmağı',
    tag: '3X KAM MİLİ',
    tier: 'Klasik',
    description: 'Eksantrik kam mili tahrikli üçlü ağır dökme demir tokmak sırayla çelik örse vurur.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 580,
    machineAreaRatio: 0.2,
  },
  {
    id: 'scissors',
    module: 'splitworks',
    code: 'SW-05',
    name: 'Giant Pair of Scissors',
    trName: 'Dev Çelik Makas',
    tag: 'HURDA KESİCİ',
    tier: 'Viral #1',
    description: 'Perçinli pivotlu devasa sanayi makası keskin ağızları arasında yakalanan topları ikiye böler.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 620,
    machineAreaRatio: 0.15,
  },
  {
    id: 'trip_hammer',
    module: 'splitworks',
    code: 'SW-06',
    name: 'Giant Trip Hammer',
    trName: 'Dev Şahmerdan',
    tag: 'DÖVME ÖRS',
    tier: 'Klasik',
    description: 'Menteşeli demirci şahmerdan çekici yüksek ivmeyle inip topları alt çelik örste ezer.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 600,
    machineAreaRatio: 0.17,
  },
  {
    id: 'metronome',
    module: 'splitworks',
    code: 'SW-07',
    name: 'Giant Metronome',
    trName: 'Dev Metronom',
    tag: 'SARKAÇ KOL',
    tier: 'Klasik',
    description: 'Ağır çelik sarkaç iki yandaki sabit örs bloklarına çarparak topları dönüşümlü sıkıştırır.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 580,
    machineAreaRatio: 0.16,
  },
  {
    id: 'guillotine',
    module: 'splitworks',
    code: 'SW-08',
    name: 'Guillotine',
    trName: 'Sanayi Giyotini',
    tag: 'EĞİMLİ BIÇAK',
    tier: 'Klasik',
    description: 'İkiz raylı kızakta kayan eğimli ağır sac kesme bıçağı topları taban bıçağına karşı keser.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 620,
    machineAreaRatio: 0.16,
  },
];

export const NEXUS_MACHINES: MachineMeta[] = [
  {
    id: 'c_press',
    module: 'nexusboxlab',
    code: 'NX-01',
    name: 'C-Press',
    trName: 'C-Pres',
    tag: 'ÇİFT KOÇ',
    tier: 'Ücretsiz',
    description: 'İki karşılıklı hidrolik koçbaşı yüksek basınçla haznenin tam ortasında çarpışır.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 580,
    machineAreaRatio: 0.18,
  },
  {
    id: 'quad_smash',
    module: 'nexusboxlab',
    code: 'NX-02',
    name: 'Quad Smash',
    trName: 'Dörtlü Ezici',
    tag: '4X PLAKA',
    tier: 'Ücretsiz',
    description: 'Dört köşeden merkeze kapanan dört ağır hidrolik çelik plaka tüm topları ortaya sıkıştırır.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 540,
    machineAreaRatio: 0.22,
  },
  {
    id: 'pipe_fork',
    module: 'nexusboxlab',
    code: 'NX-03',
    name: 'Pipe & Fork',
    trName: 'Boru & Çatal',
    tag: 'KAYAR MİL',
    tier: 'Ücretsiz',
    description: 'Hidrolik çelik boru karşıdaki ağır U-çatal yuvasının içine girip topları sıkıştırır.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 560,
    machineAreaRatio: 0.19,
  },
  {
    id: 'revolver',
    module: 'nexusboxlab',
    code: 'NX-04',
    name: 'Revolver',
    trName: 'Revolver Tambur',
    tag: 'SABİT PİM',
    tier: 'Premium',
    description: 'Merkezden dönen güçlü çelik süpürücü kol, topları sabit çelik pimlere sıkıştırıp ezer.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 560,
    machineAreaRatio: 0.18,
  },
  {
    id: 'chevrons',
    module: 'nexusboxlab',
    code: 'NX-05',
    name: 'Chevrons',
    trName: 'V-Kıskaçlar',
    tag: 'ÇAPRAZ V',
    tier: 'Premium',
    description: 'Karşılıklı iki ağır V-şekilli çelik plaka birbirinin içinden geçerek topları toplar ve ezer.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 580,
    machineAreaRatio: 0.17,
  },
  {
    id: 'the_hawk',
    module: 'nexusboxlab',
    code: 'NX-06',
    name: 'The Hawk',
    trName: 'Şahin Pençesi',
    tag: 'MENTEŞELİ',
    tier: 'Premium',
    description: 'Menteşeli iki ağır dövme pençe kolu topları kucaklayıp merkezde büyük güçle kenetler.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 570,
    machineAreaRatio: 0.18,
  },
  {
    id: 'hook_crush',
    module: 'nexusboxlab',
    code: 'NX-07',
    name: 'Hook Crush',
    trName: 'S-Kanca Ezici',
    tag: 'TERS DÖNER',
    tier: 'Premium',
    description: 'Birbirinin içinden zıt yönde geçen iki S-şekilli ağır çelik kanca kolu.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 570,
    machineAreaRatio: 0.17,
  },
  {
    id: 'corner_hooks',
    module: 'nexusboxlab',
    code: 'NX-08',
    name: 'Corner Hooks',
    trName: 'Köşe Kancaları',
    tag: '4X KANCA',
    tier: 'Premium',
    description: 'Dört köşedeki rulman yataklarından merkeze dönen dört senkron çelik kanca.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 540,
    machineAreaRatio: 0.2,
  },
  {
    id: 'big_press',
    module: 'nexusboxlab',
    code: 'NX-09',
    name: 'Big Press',
    trName: 'Dev Blok Pres',
    tag: '500 TON',
    tier: 'Premium',
    description: 'Tüm hazne genişliğini kaplayan devasa tek parça çelik pres bloğu.',
    defaultSpeed: 0.95,
    defaultTargetBalls: 560,
    machineAreaRatio: 0.22,
  },
  {
    id: 'twin_sticks',
    module: 'nexusboxlab',
    code: 'NX-10',
    name: 'Twin Sticks',
    trName: 'İkiz Kepçe Kol',
    tag: 'ÇİFT ROTOR',
    tier: 'Premium',
    description: 'Topları aralarında yakalayıp duvar ve diğer kola karşı sıkıştıran ikiz kepçe çubukları.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 590,
    machineAreaRatio: 0.15,
  },
  {
    id: 'spinning_hooks',
    module: 'nexusboxlab',
    code: 'NX-11',
    name: 'Spinning Hooks',
    trName: 'Dönen Kancalar',
    tag: 'EŞ MERKEZLİ',
    tier: 'Pro',
    description: 'Merkez şafttan zıt yönlere yüksek torkla dönen iki kavisli ağır çelik kanca.',
    defaultSpeed: 1.0,
    defaultTargetBalls: 580,
    machineAreaRatio: 0.16,
  },
  {
    id: 'beat_hooks',
    module: 'nexusboxlab',
    code: 'NX-12',
    name: 'Beat Hooks',
    trName: 'Ritim Kancaları',
    tag: 'DİŞLİ TAHRİK',
    tier: 'Pro',
    description: 'Kendi dişli göbekleri üzerinde dönerek her vuruşta ortada buluşan iki kanca.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 560,
    machineAreaRatio: 0.19,
  },
  {
    id: 'beat_arms',
    module: 'nexusboxlab',
    code: 'NX-13',
    name: 'Beat Arms',
    trName: 'Ritim L-Kolları',
    tag: '2X VURUŞ/TUR',
    tier: 'Pro',
    description: 'Her dönüşte iki kez ortada kilitlenen iki ağır L-şekilli endüstriyel robot kol.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 560,
    machineAreaRatio: 0.18,
  },
  {
    id: 'wall_arms',
    module: 'nexusboxlab',
    code: 'NX-14',
    name: 'Wall Arms',
    trName: 'Duvar Kolları',
    tag: 'SIRALI PNÖMATİK',
    tier: 'Pro',
    description: 'Arena gövdesine gömülü, sırayla içeri fırlayıp topları karşı duvara ezen ikiz pnömatik kol.',
    defaultSpeed: 1.05,
    defaultTargetBalls: 580,
    machineAreaRatio: 0.17,
  },
];

export const ALL_MACHINES: MachineMeta[] = [...SPLITWORKS_MACHINES, ...NEXUS_MACHINES];

export const ARENA_SHAPES: ArenaMeta[] = [
  { id: 'ring', name: 'Ring', trName: 'Çelik Halka', bolts: 28 },
  { id: 'hexagon', name: 'Hexagon', trName: 'Altıgen', bolts: 24 },
  { id: 'octagon', name: 'Octagon', trName: 'Sekizgen', bolts: 24 },
  { id: 'square', name: 'Square', trName: 'Kare Kasa', bolts: 24 },
  { id: 'diamond', name: 'Diamond', trName: 'Baklava', bolts: 24 },
  { id: 'shield', name: 'Shield', trName: 'Kalkan', bolts: 24 },
  { id: 'cross', name: 'Cross', trName: 'Artı Hazne', bolts: 24 },
  { id: 'star', name: 'Star', trName: 'Yıldız', bolts: 20 },
  { id: 'heart', name: 'Heart', trName: 'Kalp', bolts: 24 },
  { id: 'triangle', name: 'Triangle', trName: 'Üçgen', bolts: 21 },
];

export const RAM_MATERIALS: { id: RamMaterialId; label: string; swatch: string; desc: string }[] = [
  { id: 'hazard_steel', label: 'İkaz Çeliği', swatch: 'linear-gradient(135deg,#f59e0b 45%,#1e222a 45%)', desc: 'Fırçalanmış çelik + sarı-siyah şerit' },
  { id: 'brushed_steel', label: 'Fırçalanmış Çelik', swatch: 'linear-gradient(135deg,#cbd5e1,#64748b)', desc: 'CNC işlenmiş ham çelik' },
  { id: 'cast_iron', label: 'Dökme Demir', swatch: 'linear-gradient(135deg,#475569,#1e293b)', desc: 'Ağır koyu sanayi dökümü' },
  { id: 'carbon_fiber', label: 'Karbon Fiber', swatch: 'linear-gradient(135deg,#27272a,#09090b)', desc: 'Dokuma mat karbon blok' },
  { id: 'copper_bronze', label: 'Bronz / Bakır', swatch: 'linear-gradient(135deg,#f59e0b,#78350f)', desc: 'Preslenmiş sanayi bronzu' },
  { id: 'neon_titanium', label: 'Neon Titanyum', swatch: 'linear-gradient(135deg,#06b6d4,#0f172a)', desc: 'Lazer kenarlı koyu titanyum' },
  { id: 'granite', label: 'Granit Blok', swatch: 'linear-gradient(135deg,#78716c,#292524)', desc: 'Taş kırma graniti' },
  { id: 'molten_iron', label: 'Kızgın Demir', swatch: 'linear-gradient(135deg,#fb923c,#450a0a)', desc: 'Isınmış dövme çelik ağız' },
];

export const BALL_STYLES: { id: BallStyleId; label: string }[] = [
  { id: 'glossy_candy', label: 'Parlak' },
  { id: 'chrome_bearing', label: 'Krom Bilye' },
  { id: 'glass_crystal', label: 'Cam Kristal' },
  { id: 'marble_stone', label: 'Mermer' },
  { id: 'neon_core', label: 'Neon Çekirdek' },
  { id: 'hazard_orb', label: 'Sanayi Topu' },
  { id: 'pixel_block', label: 'Piksel Küre' },
];

export const PALETTES: Record<PaletteId, { label: string; colors: string[]; accent: string }> = {
  candy: {
    label: 'Candy (Viral)',
    colors: ['#ff4d6d', '#ffb703', '#00e5a8', '#38bdf8', '#c084fc', '#fb7185', '#facc15', '#22d3ee'],
    accent: '#f59e0b',
  },
  industrial: {
    label: 'Sanayi Çelik',
    colors: ['#f59e0b', '#fb923c', '#e2e8f0', '#94a3b8', '#ef4444', '#facc15', '#cbd5e1'],
    accent: '#f59e0b',
  },
  ember: {
    label: 'Ember Ateş',
    colors: ['#fff1c1', '#fbbf24', '#fb923c', '#f97316', '#ef4444', '#dc2626', '#f43f5e'],
    accent: '#fb923c',
  },
  cyber: {
    label: 'Siber Neon',
    colors: ['#22d3ee', '#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#2dd4bf'],
    accent: '#22d3ee',
  },
  arctic: {
    label: 'Buz Kristal',
    colors: ['#f8fafc', '#e0f2fe', '#7dd3fc', '#38bdf8', '#0ea5e9', '#a5f3fc'],
    accent: '#38bdf8',
  },
  emerald: {
    label: 'Zümrüt',
    colors: ['#d1fae5', '#6ee7b7', '#34d399', '#10b981', '#14b8a6', '#a3e635'],
    accent: '#10b981',
  },
  gold_chrome: {
    label: 'Altın & Krom',
    colors: ['#fef08a', '#facc15', '#eab308', '#f59e0b', '#f1f5f9', '#cbd5e1', '#d97706'],
    accent: '#eab308',
  },
};

export const CRUSH_EFFECTS: { id: CrushEffectId; label: string }[] = [
  { id: 'sparks', label: 'Çelik Kıvılcım' },
  { id: 'shockwave', label: 'Şok Dalgası' },
  { id: 'steam', label: 'Buhar & Kıvılcım' },
  { id: 'confetti', label: 'Konfeti' },
  { id: 'paint', label: 'Boya Sıçraması' },
  { id: 'plasma', label: 'Plazma Ark' },
];

export const POP_SOUNDS: { id: PopSoundId; label: string }[] = [
  { id: 'pop', label: 'Klasik Pop' },
  { id: 'metallic', label: 'Metalik Çınlama' },
  { id: 'cork', label: 'Mantar Patlama' },
  { id: 'glass', label: 'Cam Çatlama' },
  { id: 'hydraulic', label: 'Hidrolik Ezme' },
  { id: 'shell', label: 'Kabuk Kırılma' },
];

export const BACKDROPS: { id: BackdropId; label: string }[] = [
  { id: 'factory_bay', label: 'Fabrika Test Hücresi' },
  { id: 'obsidian', label: 'Mat Obsidyen' },
  { id: 'concrete_cell', label: 'Beton Bunker' },
  { id: 'blueprint', label: 'CNC Mavi Plan' },
  { id: 'ember_forge', label: 'Dökümhane Ocağı' },
];

export const BALL_SIZE_PRESETS: Record<
  BallSizePreset,
  { label: string; radius: number; approxCapacity: number; defaultGoal: number }
> = {
  large: { label: 'Büyük (~260)', radius: 10.2, approxCapacity: 260, defaultGoal: 280 },
  medium: { label: 'Orta (~560)', radius: 7.1, approxCapacity: 560, defaultGoal: 600 },
  small: { label: 'Küçük (~1.000)', radius: 5.3, approxCapacity: 1000, defaultGoal: 1050 },
  micro: { label: 'Mikro (~1.750)', radius: 4.1, approxCapacity: 1750, defaultGoal: 1800 },
};

export const TIML_LOOPS: TimlLoopMeta[] = [
  // Vol. 1 Dark Stage
  { id: 'ember_bloom', name: 'Ember Bloom', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'ember', defaultBpm: 96, defaultPetals: 5, mirrorStage: false, description: '5 taç yapraklı faz kaydırmalı alev çiçeği (1.4M+ izlenme).' },
  { id: 'tide_cone', name: 'Tide Cone', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'arctic', defaultBpm: 120, defaultPetals: 1, mirrorStage: false, description: 'Radyal fırlatma gecikmesiyle yükselen keskin parabolik koni.' },
  { id: 'pearl_dome', name: 'Pearl Dome', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'gold_chrome', defaultBpm: 108, defaultPetals: 1, mirrorStage: false, description: 'Merkezden kenara kubbe oluşturan senkron inci bilyeler.' },
  { id: 'aurora_crown', name: 'Aurora Crown', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'cyber', defaultBpm: 112, defaultPetals: 7, mirrorStage: false, description: '7 dalgalı kuzey ışığı tacı oluşturan harmonik salınım.' },
  { id: 'sunset_twist', name: 'Sunset Twist', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'ember', defaultBpm: 116, defaultPetals: 4, mirrorStage: false, description: 'Dönerek burkulan gün batımı sarmal parabolleri.' },
  { id: 'prism_spiral', name: 'Prism Spiral', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'candy', defaultBpm: 124, defaultPetals: 3, mirrorStage: false, description: 'Arşimet spiralinde gökkuşağı zamanlama dalgası.' },
  { id: 'supernova', name: 'Supernova', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'ember', defaultBpm: 128, defaultPetals: 8, mirrorStage: false, description: 'Merkezden şok dalgası gibi dışa patlayan yüksek enerjili küre.' },
  { id: 'night_galaxy', name: 'Night Galaxy', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'cyber', defaultBpm: 92, defaultPetals: 2, mirrorStage: false, description: 'Çift kollu logaritmik galaksi kolları.' },
  { id: 'neon_hive', name: 'Neon Hive', volume: 1, packName: 'Vol. 1 Dark Stage', defaultPalette: 'emerald', defaultBpm: 118, defaultPetals: 6, mirrorStage: false, description: 'Altıgen petek simetrili faz rezonansı.' },
  // Vol. 2 Resonance (Mirror Stage)
  { id: 'scope', name: 'Scope', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'arctic', defaultBpm: 80, defaultPetals: 3, mirrorStage: true, description: 'Ayna sahnede Lissajous osiloskop dalga fazı.' },
  { id: 'chladni', name: 'Chladni', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'gold_chrome', defaultBpm: 80, defaultPetals: 4, mirrorStage: true, description: 'Metal levha akustik Chladni düğüm çizgileri.' },
  { id: 'balance', name: 'Balance', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'industrial', defaultBpm: 80, defaultPetals: 2, mirrorStage: true, description: 'Yin-Yang tarzı ikili karşıt denge salınımı.' },
  { id: 'star_anise', name: 'Star Anise', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'ember', defaultBpm: 80, defaultPetals: 8, mirrorStage: true, description: '8 kollu yıldız anason simetrik düşüş.' },
  { id: 'flower_of_life', name: 'Flower of Life', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'emerald', defaultBpm: 80, defaultPetals: 6, mirrorStage: true, description: 'Yaşam çiçeği kesişen çember rezonans dalgaları.' },
  { id: 'compass', name: 'Compass', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'arctic', defaultBpm: 80, defaultPetals: 4, mirrorStage: true, description: '4 ana yönlü hassas pusula faz dizilimi.' },
  { id: 'drumhead', name: 'Drumhead', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'cyber', defaultBpm: 84, defaultPetals: 3, mirrorStage: true, description: 'Bessel fonksiyonlu davul zarı titreşim modu.' },
  { id: 'swell', name: 'Swell', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'arctic', defaultBpm: 76, defaultPetals: 1, mirrorStage: true, description: 'Yavaş okyanus kabarması düzlemsel dalga geçişi.' },
  { id: 'moire', name: 'Moiré', volume: 2, packName: 'Vol. 2 Resonance', defaultPalette: 'candy', defaultBpm: 82, defaultPetals: 5, mirrorStage: true, description: 'Çift merkezli girişim (Moiré) deseni.' },
];

export const PIXEL_PRESETS: { id: PixelPresetId; label: string }[] = [
  { id: 'heart', label: 'Kalp' },
  { id: 'cat', label: 'Kedi' },
  { id: 'rocket', label: 'Roket' },
  { id: 'ak', label: 'AK Harfler' },
  { id: 'crescent', label: 'Ay-Yıldız' },
  { id: 'diamond', label: 'Elmas' },
  { id: 'tree', label: 'Pixel Ağaç' },
  { id: 'custom_text', label: 'Özel Yazı' },
];

/**
 * Generates an exact 32x32 grid of hex colors (1,024 marbles) for Pixel Me!
 * Background pixels get a deep subtle obsidian-slate marble so all 1,024 marbles physically land!
 */
export function buildPixelGrid32(
  preset: PixelPresetId,
  customText: string,
  customGrid: (string | null)[][] | null
): string[][] {
  const N = 32;
  if (preset === 'custom_image' && customGrid && customGrid.length === N) {
    return customGrid.map((row) => row.map((c) => c || '#171b24'));
  }

  const grid: string[][] = Array.from({ length: N }, (_, y) =>
    Array.from({ length: N }, (_, x) => {
      const dist = Math.hypot(x - 15.5, y - 15.5) / 22;
      return dist > 0.78 ? '#11151d' : '#181e29';
    })
  );

  // Offscreen canvas rasterizer for crisp icons & custom initials
  if (typeof document !== 'undefined' && (preset === 'ak' || preset === 'custom_text')) {
    const c = document.createElement('canvas');
    c.width = N;
    c.height = N;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f131b';
      ctx.fillRect(0, 0, N, N);
      const txt = (preset === 'ak' ? 'AK' : customText || 'FL').trim().slice(0, 4).toUpperCase();
      const grad = ctx.createLinearGradient(0, 4, N, N - 4);
      grad.addColorStop(0, '#fde68a');
      grad.addColorStop(0.5, '#f59e0b');
      grad.addColorStop(1, '#fb7185');
      ctx.fillStyle = grad;
      const fontSize = txt.length <= 1 ? 24 : txt.length === 2 ? 18 : txt.length === 3 ? 13 : 10;
      ctx.font = `900 ${fontSize}px "Space Grotesk", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, N / 2, N / 2 + 1);

      // Subtle border frame
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.strokeRect(1.5, 1.5, N - 3, N - 3);

      const img = ctx.getImageData(0, 0, N, N).data;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = (y * N + x) * 4;
          const r = img[i], g = img[i + 1], b = img[i + 2];
          if (r + g + b > 70) {
            grid[y][x] = `rgb(${r},${g},${b})`;
          }
        }
      }
      return grid;
    }
  }

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const nx = (x - 15.5) / 13.5; // -1.15..1.15
      const ny = -(y - 15.5) / 13.5; // +up

      if (preset === 'heart') {
        const hx = nx * 1.15;
        const hy = ny * 1.15 + 0.1;
        const f = Math.pow(hx * hx + hy * hy - 0.62, 3) - hx * hx * Math.pow(hy, 3) * 1.15;
        if (f <= 0) {
          const shine = Math.hypot(hx + 0.35, hy - 0.35);
          if (shine < 0.25) grid[y][x] = '#fecdd3';
          else if (hy > 0.1) grid[y][x] = '#fb7185';
          else if (f > -0.05) grid[y][x] = '#be123c';
          else grid[y][x] = '#f43f5e';
        }
      } else if (preset === 'diamond') {
        const dx = Math.abs(nx);
        const inside = (ny >= 0.22 && ny <= 0.72 && dx <= 0.88 - (ny - 0.22) * 0.7) ||
                       (ny < 0.22 && ny >= -0.85 && dx <= ((ny + 0.85) / 1.07) * 0.88);
        if (inside) {
          if (ny > 0.22) grid[y][x] = dx < 0.3 ? '#e0f2fe' : '#7dd3fc';
          else if (nx < -0.25) grid[y][x] = '#0284c7';
          else if (dx < 0.25) grid[y][x] = '#38bdf8';
          else grid[y][x] = '#0ea5e9';
        }
      } else if (preset === 'crescent') {
        // Turkish red square-ish backdrop + crisp white crescent & star
        const inFlag = Math.abs(nx) < 1.0 && Math.abs(ny) < 0.78;
        if (inFlag) {
          grid[y][x] = '#dc2626';
          const dOut = Math.hypot(nx + 0.24, ny);
          const dIn = Math.hypot(nx + 0.08, ny);
          if (dOut < 0.48 && dIn > 0.38) {
            grid[y][x] = '#f8fafc';
          }
          // 5-pointed star
          const sx = nx - 0.35;
          const sy = ny;
          const sr = Math.hypot(sx, sy);
          const sa = Math.atan2(sy, sx);
          const starR = 0.21 * (0.58 + 0.42 * Math.cos(5 * sa));
          if (sr < starR) {
            grid[y][x] = '#f8fafc';
          }
        }
      } else if (preset === 'rocket') {
        const rx = nx;
        const ry = ny;
        const body = Math.abs(rx) < 0.34 * (1 - Math.max(0, ry - 0.1) * 1.15) && ry > -0.35 && ry < 0.92;
        const leftFin = rx < -0.25 && rx > -0.68 && ry < -0.05 && ry > -0.48 && ry < -0.05 + (rx + 0.25) * 0.7;
        const rightFin = rx > 0.25 && rx < 0.68 && ry < -0.05 && ry > -0.48 && ry < -0.05 - (rx - 0.25) * 0.7;
        const flame = ry <= -0.35 && ry > -0.92 && Math.abs(rx) < 0.26 * (1 - (-0.35 - ry) / 0.6);
        if (body) {
          if (ry > 0.52) grid[y][x] = '#ef4444';
          else if (Math.hypot(rx, ry - 0.18) < 0.16) grid[y][x] = '#38bdf8';
          else grid[y][x] = rx < 0 ? '#f8fafc' : '#cbd5e1';
        } else if (leftFin || rightFin) {
          grid[y][x] = '#ef4444';
        } else if (flame) {
          grid[y][x] = ry > -0.58 ? '#fef08a' : '#f97316';
        } else if (((x * 37 + y * 17) % 41) === 0) {
          grid[y][x] = '#94a3b8';
        }
      } else if (preset === 'cat') {
        const head = (nx * nx) / 0.52 + ((ny + 0.12) * (ny + 0.12)) / 0.38 < 1;
        const earL = nx > -0.66 && nx < -0.14 && ny > 0.18 && ny < 0.85 && ny < 0.85 - Math.abs(nx + 0.44) * 1.9;
        const earR = nx < 0.66 && nx > 0.14 && ny > 0.18 && ny < 0.85 && ny < 0.85 - Math.abs(nx - 0.44) * 1.9;
        const innerL = nx > -0.54 && nx < -0.26 && ny > 0.26 && ny < 0.64 && ny < 0.64 - Math.abs(nx + 0.42) * 2.0;
        const innerR = nx < 0.54 && nx > 0.26 && ny > 0.26 && ny < 0.64 && ny < 0.64 - Math.abs(nx - 0.42) * 2.0;
        if (head || earL || earR) {
          grid[y][x] = '#fbbf24';
          if (ny > 0.25 && Math.abs(nx) < 0.18 && (x % 2 === 0)) grid[y][x] = '#d97706';
          if (ny < -0.18 && Math.abs(nx) < 0.35) grid[y][x] = '#fef3c7';
        }
        if (innerL || innerR) grid[y][x] = '#fb7185';
        // Eyes
        if (Math.hypot(nx + 0.25, ny + 0.02) < 0.13 || Math.hypot(nx - 0.25, ny + 0.02) < 0.13) {
          grid[y][x] = '#0f172a';
        }
        if (Math.hypot(nx + 0.28, ny - 0.01) < 0.05 || Math.hypot(nx - 0.22, ny - 0.01) < 0.05) {
          grid[y][x] = '#ffffff';
        }
        // Nose
        if (Math.abs(nx) < 0.09 && ny < -0.14 && ny > -0.26) grid[y][x] = '#fb7185';
      } else if (preset === 'tree') {
        // Festive pixel tree like thisismyai.com's 840K view Pixel Tree reel!
        const star = Math.hypot(nx, ny - 0.78) < 0.16;
        const t1 = ny > 0.28 && ny <= 0.72 && Math.abs(nx) < (0.72 - ny) * 0.95;
        const t2 = ny > -0.12 && ny <= 0.4 && Math.abs(nx) < (0.4 - ny) * 1.15;
        const t3 = ny > -0.52 && ny <= 0.08 && Math.abs(nx) < (0.08 - ny) * 1.32;
        const trunk = ny <= -0.52 && ny > -0.88 && Math.abs(nx) < 0.16;
        if (star) grid[y][x] = '#fde047';
        else if (t1 || t2 || t3) {
          const h = (x * 13 + y * 29) % 19;
          if (h === 0) grid[y][x] = '#f43f5e';
          else if (h === 5) grid[y][x] = '#fbbf24';
          else if (h === 11) grid[y][x] = '#38bdf8';
          else grid[y][x] = (x + y) % 2 === 0 ? '#10b981' : '#059669';
        } else if (trunk) {
          grid[y][x] = '#92400e';
        }
      }
    }
  }
  return grid;
}

/**
 * Sample an uploaded HTMLImageElement onto a 32x32 color grid for Pixel Me.
 */
export function imageToPixelGrid32(img: HTMLImageElement): string[][] {
  const N = 32;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  const ctx = c.getContext('2d');
  if (!ctx) return buildPixelGrid32('heart', '', null);

  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, N, N);
  const scale = Math.min(N / img.width, N / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (N - w) / 2, (N - h) / 2, w, h);

  const data = ctx.getImageData(0, 0, N, N).data;
  const grid: string[][] = [];
  for (let y = 0; y < N; y++) {
    const row: string[] = [];
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const a = data[i + 3] / 255;
      const r = Math.round(data[i] * a + 17 * (1 - a));
      const g = Math.round(data[i + 1] * a + 21 * (1 - a));
      const b = Math.round(data[i + 2] * a + 29 * (1 - a));
      row.push(`rgb(${r},${g},${b})`);
    }
    grid.push(row);
  }
  return grid;
}
