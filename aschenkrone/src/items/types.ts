import type { FittingId } from '../data/fittings';
import type { ClassId } from '../data/classes';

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

/** knight: sword, axe, mace, hammer; Light Weaver: rod (one hand) and staff (two hands) */
export type WeaponKind = 'shortsword' | 'axe' | 'mace' | 'hammer' | 'rod' | 'staff';
export type ShieldKind = 'round' | 'kite' | 'tower';
export type Gender = 'm' | 'f' | 'n' | 'pl';
export type IconKind = WeaponKind | ShieldKind | 'prism' | 'helm' | 'pothelm' | 'chest' | 'mail' | 'plate' | 'boots' | 'ironboots' | 'ring' | 'lantern' | 'potion';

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

/** The Light Weaver's off hand: a prism instead of a shield (KONZEPT 6.4). */
export interface PrismStats {
  /** chance (percent) that a needle or a beam tick also strikes a second enemy: rolled between the two */
  refract: [number, number];
}

export interface BaseDef {
  id: string;
  gender: Gender;
  slot: Slot;
  /** only this class finds and wears it (weapons and off hands) */
  cls?: ClassId;
  /** Minimum item level at which this base can drop. */
  minLevel: number;
  weapon?: WeaponStats;
  shield?: ShieldStats;
  prism?: PrismStats;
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
  | 'heiligenschein';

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
  /** its effect only works for this class (it drops only for it) */
  cls?: ClassId;
}

export interface ItemAffix {
  id: string;
  value: number;
  tier: number;
}

export interface Item {
  uid: number;
  base: string;
  slot: Slot;
  rarity: Rarity;
  ilvl: number;
  name: string;
  affixes: ItemAffix[];
  unique?: UniqueEffect;
  dmgMin?: number;
  dmgMax?: number;
  armor?: number;
  /** block chance of a shield, in percent */
  block?: number;
  /** Brechung of a prism, in percent */
  refract?: number;
  glutMax?: number;
  /** Seed for the procedural icon. */
  seed: number;
  /** Brann's forge: index of the one affix that can be reforged (fixed by the first try) and the tries so far */
  forged?: number;
  reforges?: number;
  /** Oswin's fitting in a lantern */
  fitting?: FittingId;
}
