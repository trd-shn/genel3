export type ModuleId = 'nexus' | 'thisismyai' | 'splitworks' | 'bimball' | 'simloop';

export interface ModuleMeta {
  id: ModuleId;
  name: string;
  tagline: string;
  description: string;
  accent: string; // tailwind text/bg accent classes
  accentHex: string;
  badge: string;
}

export const MODULES: ModuleMeta[] = [
  {
    id: 'nexus',
    name: 'NexusBoxLab',
    tagline: '14 Ezici Makine',
    description: 'Sanayi tipi hidrolik eziciler: toplar sıkıştıkça çoğalır, platform sığmayınca patlar.',
    accent: 'text-amber-400',
    accentHex: '#f59e0b',
    badge: '14 MAKİNE',
  },
  {
    id: 'thisismyai',
    name: 'ThisIsMyAI',
    tagline: 'Misket Parabolleri',
    description: '1.600 misket gerçek yerçekimiyle parabolalar çizer; zamanlama şekli çizer. Pixel Me: fotoğrafın misketlerden!',
    accent: 'text-cyan-300',
    accentHex: '#22d3ee',
    badge: '9.81 m/s²',
  },
  {
    id: 'splitworks',
    name: 'SplitWorks',
    tagline: '1 Ball vs a Machine',
    description: '8 makine, soru sayacı ("2.100’e ulaşacak mı?"), tohum kontrolleri ve hazır altyazı üretici.',
    accent: 'text-emerald-300',
    accentHex: '#34d399',
    badge: '8 MAKİNE',
  },
  {
    id: 'bimball',
    name: 'BimBall',
    tagline: 'BimBall Studio',
    description: '10 makine, tohum kilidi, zar ile rastgele makine, emoji toplar ve Color Takeover.',
    accent: 'text-pink-300',
    accentHex: '#f472b6',
    badge: '10 MAKİNE',
  },
  {
    id: 'simloop',
    name: 'SimLoopLab',
    tagline: 'Gerçek Mekanik Deneyleri',
    description: '1 kg 10 kg’ı kaldırabilir mi? 1001 sekme? 120 km/h beton duvar? Gerçek fizik, gerçek denklemler.',
    accent: 'text-violet-300',
    accentHex: '#a78bfa',
    badge: '4 DENEY',
  },
];

export function getModuleMeta(id: ModuleId): ModuleMeta {
  return MODULES.find((m) => m.id === id) || MODULES[0];
}
