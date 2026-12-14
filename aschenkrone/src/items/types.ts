import type { FittingId } from '../data/fittings';

export type Slot = 'weapon' | 'shield' | 'helm' | 'chest' | 'boots' | 'ring' | 'lantern';
export const SLOTS: readonly Slot[] = ['weapon', 'shield', 'helm', 'chest', 'boots', 'ring', 'lantern'];

export type Rarity = 'common' | 'magic' | 'rare' | 'unique';
export const RARITIES: readonly Rarity[] = ['common', 'magic', 'rare', 'unique'];

export type StatKey =
  | 'dmgPct'
  | 'fireFlat'
  | 'armorFlat'
  | 'leech'
  | 'atkSpeedPct'
  | 'lightRadius'
  | 'glutCostPct'
  | 'burnDurPct'
  | 'life'
  | 'glutMax'
  | 'glutPerHit'
  | 'critChance'
  | 'critDmg'
  | 'moveSpeedPct'
  | 'lifeRegen'
  | 'dmgVsBlinded'
  | 'dmgVsDark'
  | 'blockPct';

export type WeaponKind = 'shortsword' | 'axe' | 'mace' | 'hammer';
export type ShieldKind = 'round' | 'kite' | 'tower';
export type Gender = 'm' | 'f' | 'n' | 'pl';
export type IconKind = WeaponKind | ShieldKind | 'helm' | 'pothelm' | 'chest' | 'mail' | 'plate' | 'boots' | 'ironboots' | 'ring' | 'lantern' | 'potion';

export interface WeaponStats {
  kind: WeaponKind;
  min: number;
  max: number;
  swing: number;
  reach: number;
  coneDeg: number;
  knock: number;
  /** needs both hands: no shield with it */
  twoHanded?: boolean;
}

export interface ShieldStats {
  kind: ShieldKind;
  /** chance to block a hit, in percent */
  block: number;
}

export interface BaseDef {
  id: string;
  gender: Gender;
  slot: Slot;
  /** Minimum item level at which this base can drop. */
  minLevel: number;
  weapon?: WeaponStats;
  shield?: ShieldStats;
  armor?: number;
  glutMax?: number;
  icon: IconKind;
  /** Main colour of the material (hex) – used for icons and the hero model. */
  tint: number;
}

export type UniqueEffect =
  | 'vogtslaterne'
  | 'aschegang'
  | 'kohlenzahn'
  | 'stillerMond'
  | 'grubenglocke'
  | 'sonnensplitter'
  | 'letzteWacht'
  | 'heiligenschein'
  // V10: each of these changes how a skill, the light or a fight plays (ENTSCHEIDUNGEN 71)
  | 'glockenschlag'
  | 'sonnenweg'
  | 'spiegelschild'
  | 'wanderfeuer'
  | 'durchbruch'
  | 'lockruf'
  | 'blutglut'
  | 'notlicht'
  | 'schattenmantel'
  | 'mittagssonne'
  | 'kopfgeld'
  | 'schattensprung'
  // act 3: the Extinguished's own
  | 'erloschenesHerz';

export interface AffixDef {
  id: string;
  kind: 'prefix' | 'suffix';
  stat: StatKey;
  min: number;
  max: number;
  slots: readonly Slot[];
}

export interface UniqueDef {
  id: UniqueEffect;
  base: string;
  slot: Slot;
}

export interface ItemAffix {
  id: string;
  value: number;
  tier: number;
}

export type StartItem = 'startWeapon' | 'startShield' | 'startLantern';
export const START_ITEMS: readonly StartItem[] = ['startWeapon', 'startShield', 'startLantern'];

export interface Item {
  uid: number;
  base: string;
  slot: Slot;
  rarity: Rarity;
  ilvl: number;
  /** shown name in the current language, made from the parts below by `itemName` (also when a save is loaded) */
  name: string;
  /** a rare item's name: one word from each of the two name lists */
  rare?: [number, number];
  /** the hero's starting gear has its own names */
  named?: StartItem;
  affixes: ItemAffix[];
  unique?: UniqueEffect;
  dmgMin?: number;
  dmgMax?: number;
  armor?: number;
  /** block chance of a shield, in percent */
  block?: number;
  glutMax?: number;
  /** Seed for the procedural icon. */
  seed: number;
  /** Brann's forge: index of the one affix that can be reforged (fixed by the first try) and the tries so far */
  forged?: number;
  reforges?: number;
  /** Oswin's fitting in a lantern */
  fitting?: FittingId;
}
