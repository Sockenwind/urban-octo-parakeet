import type { BaseDef } from '../items/types';

export const BASES: BaseDef[] = [
  { id: 'kurzschwert', gender: 'n', slot: 'weapon', minLevel: 1, icon: 'shortsword', tint: 0x9aa1a8, cls: 'ritter',
    weapon: { kind: 'shortsword', min: 5, max: 9, swing: 0.55, reach: 2.2, coneDeg: 120, knock: 0.3 } },
  { id: 'axt', gender: 'f', slot: 'weapon', minLevel: 1, icon: 'axe', tint: 0x8d949b, cls: 'ritter',
    weapon: { kind: 'axe', min: 7, max: 12, swing: 0.65, reach: 2.2, coneDeg: 120, knock: 0.35 } },
  { id: 'streitkolben', gender: 'm', slot: 'weapon', minLevel: 2, icon: 'mace', tint: 0x7d848a, cls: 'ritter',
    weapon: { kind: 'mace', min: 8, max: 13, swing: 0.7, reach: 2.0, coneDeg: 120, knock: 0.8 } },
  { id: 'zweihandhammer', gender: 'm', slot: 'weapon', minLevel: 3, icon: 'hammer', tint: 0x6e7378, cls: 'ritter',
    weapon: { kind: 'hammer', min: 13, max: 19, swing: 0.95, reach: 2.6, coneDeg: 150, knock: 0.6, twoHanded: true } },
  // act 2 (the sun cathedral): stronger bases, from item level 12
  { id: 'pilgerklinge', gender: 'f', slot: 'weapon', minLevel: 12, icon: 'shortsword', tint: 0xc9b48a, cls: 'ritter',
    weapon: { kind: 'shortsword', min: 7, max: 11, swing: 0.52, reach: 2.3, coneDeg: 120, knock: 0.3 } },
  { id: 'glockenhammer', gender: 'm', slot: 'weapon', minLevel: 13, icon: 'hammer', tint: 0xa88a52, cls: 'ritter',
    weapon: { kind: 'hammer', min: 15, max: 22, swing: 0.95, reach: 2.7, coneDeg: 150, knock: 0.7, twoHanded: true } },
  // the Light Weaver's (KONZEPT 6.4): `reach` is how far she aims her needles. Rods leave the off hand free for a prism.
  { id: 'weidenrute', gender: 'f', slot: 'weapon', minLevel: 1, icon: 'rod', tint: 0x8a6a44, cls: 'weberin',
    weapon: { kind: 'rod', min: 4, max: 7, swing: 0.45, reach: 10.5, coneDeg: 0, knock: 0.15 } },
  { id: 'salzstab', gender: 'm', slot: 'weapon', minLevel: 2, icon: 'staff', tint: 0xb8b0a0, cls: 'weberin',
    weapon: { kind: 'staff', min: 9, max: 14, swing: 0.75, reach: 10.5, coneDeg: 0, knock: 0.3, twoHanded: true } },
  { id: 'pilgerrute', gender: 'f', slot: 'weapon', minLevel: 12, icon: 'rod', tint: 0xc9b48a, cls: 'weberin',
    weapon: { kind: 'rod', min: 6, max: 9, swing: 0.43, reach: 10.5, coneDeg: 0, knock: 0.15 } },
  { id: 'sonnenstab', gender: 'm', slot: 'weapon', minLevel: 13, icon: 'staff', tint: 0xd8b26a, cls: 'weberin',
    weapon: { kind: 'staff', min: 12, max: 18, swing: 0.75, reach: 10.5, coneDeg: 0, knock: 0.3, twoHanded: true } },
  // her off hand: prisms of salt crystal, glass and rock crystal (Brechung instead of block)
  { id: 'salzprisma', gender: 'n', slot: 'shield', minLevel: 1, icon: 'prism', tint: 0xdcd6c8, cls: 'weberin', armor: 2, prism: { refract: [14, 18] } },
  { id: 'bergkristall', gender: 'm', slot: 'shield', minLevel: 5, icon: 'prism', tint: 0xc8dce8, cls: 'weberin', armor: 4, prism: { refract: [18, 24] } },
  { id: 'chorprisma', gender: 'n', slot: 'shield', minLevel: 12, icon: 'prism', tint: 0xe8c890, cls: 'weberin', armor: 6, prism: { refract: [24, 32] } },
  // shields: only beside a one-handed weapon. Round ones block more often, tower shields carry more armor.
  { id: 'holzschild', gender: 'm', slot: 'shield', minLevel: 1, icon: 'round', tint: 0x7a5634, cls: 'ritter', armor: 4, shield: { kind: 'round', block: 14 } },
  { id: 'grubenschild', gender: 'm', slot: 'shield', minLevel: 3, icon: 'kite', tint: 0x6e6a64, cls: 'ritter', armor: 9, shield: { kind: 'kite', block: 15 } },
  { id: 'eisenschild', gender: 'm', slot: 'shield', minLevel: 6, icon: 'tower', tint: 0x5f6468, cls: 'ritter', armor: 16, shield: { kind: 'tower', block: 12 } },
  { id: 'chorschild', gender: 'm', slot: 'shield', minLevel: 12, icon: 'kite', tint: 0xa8946a, cls: 'ritter', armor: 18, shield: { kind: 'kite', block: 18 } },
  { id: 'reliquienschild', gender: 'm', slot: 'shield', minLevel: 14, icon: 'tower', tint: 0x8a7044, cls: 'ritter', armor: 28, shield: { kind: 'tower', block: 15 } },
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
