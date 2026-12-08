import type { LucideIcon } from 'lucide-react';
import { Cog, Dices, Sparkles, Gem, FlaskConical } from 'lucide-react';

export type ModuleId = 'nexus' | 'splitworks' | 'bimball' | 'marble' | 'simloop';

export interface ModuleMeta {
  id: ModuleId;
  name: string;
  brand: string;
  subtitle: string;
  icon: LucideIcon;
  accent: string;
}

export const MODULES: ModuleMeta[] = [
  {
    id: 'nexus',
    name: 'NexusBoxLab',
    brand: 'nexusboxlab.com',
    subtitle: '14 Ezici Makine · 19 Platform · Sıkışınca Çoğalma · Platform Patlaması',
    icon: Cog,
    accent: '#f59e0b',
  },
  {
    id: 'splitworks',
    name: 'Splitworks Kit',
    brand: 'splitworks.app',
    subtitle: '8 Makine · Seed bazlı deterministik run · "2100’e ulaşacak mı?" soru kancası · top ikiye bölünür',
    icon: Dices,
    accent: '#38bdf8',
  },
  {
    id: 'bimball',
    name: 'BimBall Studio',
    brand: 'bimball.com',
    subtitle: '10 Mod · Seed kilidi ile aynı run tekrarı · Emoji toplar · Color Takeover (duvar boyama)',
    icon: Sparkles,
    accent: '#f472b6',
  },
  {
    id: 'marble',
    name: 'Mermer Lab',
    brand: 'thisismyai.com',
    subtitle: 'Gerçek 9.81 m/s² yerçekimi · zamanlamayla şekil çizen 1.600 mermer (Tide Cone, Bloom, Galaxy) · Piksel Mermer (fotoğraf = 1.024 mermer) · her inişte nota',
    icon: Gem,
    accent: '#34d399',
  },
  {
    id: 'simloop',
    name: 'SimLoop Lab',
    brand: 'simlooplab.com',
    subtitle: 'Gerçek mekanik deneyleri: Makara (1 kg 10 kg’ı kaldırır mı?) · %98 sürtünme · 1001 sekme · 120 km/s çarpma · ışık sekmesi',
    icon: FlaskConical,
    accent: '#a78bfa',
  },
];
