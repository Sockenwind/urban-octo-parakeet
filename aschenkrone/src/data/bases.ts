import type { BaseDef } from '../items/types';

export const BASES: BaseDef[] = [
  { id: 'kurzschwert', gender: 'n', slot: 'weapon', minLevel: 1, icon: 'shortsword', tint: 0x9aa1a8,
    weapon: { kind: 'shortsword', min: 5, max: 9, swing: 0.55, reach: 2.2, coneDeg: 120, knock: 0.3 } },
  { id: 'axt', gender: 'f', slot: 'weapon', minLevel: 1, icon: 'axe', tint: 0x8d949b,
    weapon: { kind: 'axe', min: 7, max: 12, swing: 0.65, reach: 2.2, coneDeg: 120, knock: 0.35 } },
  { id: 'streitkolben', gender: 'm', slot: 'weapon', minLevel: 2, icon: 'mace', tint: 0x7d848a,
    weapon: { kind: 'mace', min: 8, max: 13, swing: 0.7, reach: 2.0, coneDeg: 120, knock: 0.8 } },
  { id: 'zweihandhammer', gender: 'm', slot: 'weapon', minLevel: 3, icon: 'hammer', tint: 0x6e7378,
    weapon: { kind: 'hammer', min: 14, max: 22, swing: 0.95, reach: 2.6, coneDeg: 150, knock: 0.6 } },
  // act 2 (the sun cathedral): stronger bases, from item level 12
  { id: 'pilgerklinge', gender: 'f', slot: 'weapon', minLevel: 12, icon: 'shortsword', tint: 0xc9b48a,
    weapon: { kind: 'shortsword', min: 7, max: 11, swing: 0.52, reach: 2.3, coneDeg: 120, knock: 0.3 } },
  { id: 'glockenhammer', gender: 'm', slot: 'weapon', minLevel: 13, icon: 'hammer', tint: 0xa88a52,
    weapon: { kind: 'hammer', min: 17, max: 26, swing: 0.95, reach: 2.7, coneDeg: 150, knock: 0.7 } },
  { id: 'grubenhelm', gender: 'm', slot: 'helm', minLevel: 1, icon: 'helm', tint: 0x8a5a2b, armor: 6 },
  { id: 'topfhelm', gender: 'm', slot: 'helm', minLevel: 3, icon: 'pothelm', tint: 0x6e7378, armor: 10 },
  { id: 'domhelm', gender: 'm', slot: 'helm', minLevel: 12, icon: 'pothelm', tint: 0xb3ab9c, armor: 14 },
  { id: 'lederwams', gender: 'n', slot: 'chest', minLevel: 1, icon: 'chest', tint: 0x5a3a24, armor: 10 },
  { id: 'kettenhemd', gender: 'n', slot: 'chest', minLevel: 3, icon: 'mail', tint: 0x7a8088, armor: 18 },
  { id: 'plattenpanzer', gender: 'm', slot: 'chest', minLevel: 6, icon: 'plate', tint: 0x8b9298, armor: 28 },
  { id: 'chorharnisch', gender: 'm', slot: 'chest', minLevel: 13, icon: 'plate', tint: 0xc9a24a, armor: 36 },
  { id: 'lederstiefel', gender: 'pl', slot: 'boots', minLevel: 1, icon: 'boots', tint: 0x4a3222, armor: 4 },
  { id: 'eisenstiefel', gender: 'pl', slot: 'boots', minLevel: 4, icon: 'ironboots', tint: 0x6e7378, armor: 8 },
  { id: 'pilgerstiefel', gender: 'pl', slot: 'boots', minLevel: 12, icon: 'ironboots', tint: 0x8d8478, armor: 11 },
  { id: 'eisenring', gender: 'm', slot: 'ring', minLevel: 1, icon: 'ring', tint: 0x7d848a },
  { id: 'silberring', gender: 'm', slot: 'ring', minLevel: 4, icon: 'ring', tint: 0xcfd6d8 },
  { id: 'grubenlampe', gender: 'f', slot: 'lantern', minLevel: 1, icon: 'lantern', tint: 0x8a5a2b, glutMax: 0 },
  { id: 'kapellenlaterne', gender: 'f', slot: 'lantern', minLevel: 3, icon: 'lantern', tint: 0xb08d57, glutMax: 10 },
  { id: 'ordenslaterne', gender: 'f', slot: 'lantern', minLevel: 6, icon: 'lantern', tint: 0xd8b26a, glutMax: 20 },
  { id: 'sonnenlaterne', gender: 'f', slot: 'lantern', minLevel: 13, icon: 'lantern', tint: 0xe0b860, glutMax: 30 },
];

export const BASE_BY_ID: Record<string, BaseDef> = Object.fromEntries(BASES.map((b) => [b.id, b]));
