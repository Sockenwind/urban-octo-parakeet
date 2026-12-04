/** Colour palette from KONZEPT.md 12.2 – the only place where raw colours live. */
export const PAL = {
  void: 0x07060a,
  shadow: 0x16131a,
  stoneDark: 0x2a2622,
  stone: 0x3a3530,
  stoneLight: 0x4d463e,
  salt: 0xcfd6d8,
  wood: 0x4a3222,
  woodLight: 0x6a4a30,
  rust: 0x8a5a2b,
  brass: 0xa8803e,
  steel: 0x6e7378,
  steelLight: 0x9aa1a8,
  iron: 0x4a4e53,
  leather: 0x3d2a1e,
  cloth: 0x2e2a33,
  bone: 0xb9ab8f,
  emberDeep: 0xc2410c,
  ember: 0xff7a1a,
  emberLight: 0xffb347,
  flame: 0xffe2a8,
  blood: 0x6e0f12,
  shadowMagic: 0x6b3fa0,
  danger: 0xd8262a,
  uiGold: 0xb08d57,
  charcoal: 0x1c1816,
  wax: 0xe8dcc0,
  robe: 0x3a2c2a,
  // people of the settlement
  skin: 0x8c6a55,
  hair: 0x2a201a,
  linen: 0x8f8470,
  moss: 0x3a4636,
  wine: 0x5c2630,
  slate: 0x3c4450,
  potion: 0xc0262a,
} as const;

export const RARITY_COLOR = {
  common: 0xc8c8c8,
  magic: 0x6a8cff,
  rare: 0xffd84a,
  unique: 0xff7a1a,
} as const;

export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
