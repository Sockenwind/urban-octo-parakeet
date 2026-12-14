import type { Rarity } from '../items/types';
import { isShaft, SHAFT, shaftDepth } from './shafts';

export const HERO = {
  hp: 120,
  hpPerLevel: 14,
  armor: 10,
  armorPerLevel: 2,
  speed: 5.0,
  glutMax: 100,
  glutStart: 60,
  critChance: 0.05,
  critMult: 1.5,
  regenPct: 0.01,
  regenDelay: 5,
  potionsStart: 3,
  potionsMax: 5,
  potionsBrazier: 3,
  potionHeal: 0.4,
  potionCooldown: 1,
  radius: 0.4,
  maxLevel: 50,
  respawnGlut: 50,
  /** most a shield can block, however many affixes stack up */
  blockCap: 0.4,
} as const;

export const GLUT = {
  hitGain: 3,
  hitGainMax: 9,
  sparkValue: 2,
  sparkRadius: 2.5,
  brazierGain: 50,
  brazierRegen: 5,
  brazierRadius: 6.5,
  decay: 0.4,
  radiusMin: 3,
  radiusSpan: 9,
  lodern: 0.9,
  daemmer: 0.25,
  shadowEvery: 7,
  shadowEveryDark: 3.5,
  shadowMax: 6,
  blindMult: 1.15,
  lodernFire: 0.2,
  darkXp: 1.25,
  lichtfresserDrain: 2,
  lichtfresserRadius: 5,
} as const;

/**
 * Enemy growth per level and the elite multipliers. V7 (harder): +15 % damage per level (was 10 %),
 * elites 3.5× life and 1.65× damage (were 3 / 1.5) – see ENTSCHEIDUNGEN 53.
 */
export const SCALING = {
  hp: 1.15,
  dmg: 1.15,
  xp: 1.1,
  eliteHp: 3.5,
  eliteDmg: 1.65,
  eliteXp: 4,
} as const;

export const COMBAT = {
  hitstop: 0.045,
  hitstopCrit: 0.09,
  hitstopPhase: 0.15,
  vulnMult: 1.25,
  armorBase: 40,
  armorPerLevel: 12,
  armorCap: 0.75,
  knock: 0.3,
  knockHeavy: 1.0,
  inputBuffer: 0.15,
} as const;

/**
 * Loot was cut to about half (playtest: "far too much of everything", ENTSCHEIDUNGEN 66): before, the bot found
 * ~120 items, ~14 potions and 940 (act 1) / 1730 (act 2) shards per act.
 */
export const LOOT = {
  normalChance: 0.05,
  /** potions are scarce enough that buying them is a decision (V5) */
  potionChance: 0.02,
  chestPotionChance: 0.2,
  eliteItems: 1,
  chestItems: [1, 2] as const,
  bossItems: 3,
  /**
   * About 4–7 rare (yellow) items per act incl. the boss's guaranteed one, 1–3 glutgeschmiedete incl. the boss lantern.
   * Rare was 9 (concept): with elites and chests rolling "at least magic" that made 9–15 yellow items per act (playtest: far too many).
   * Since the loot cut (half as many drops) rare weighs 5 instead of 3, so the yellow finds stay about where they were.
   */
  rarityWeights: { common: 63, magic: 31, rare: 5, unique: 1 } as Record<Rarity, number>,
} as const;

/** Currency "Splitter": drops, chests and the traders in Letzte Flamme. */
export const ECONOMY = {
  /** chance that a normal enemy drops a pile of shards */
  dropChance: 0.15,
  /** shards per pile before level scaling */
  pile: [1, 3] as const,
  perLevel: 0.25,
  elitePiles: 1,
  bossPiles: 3,
  chestPiles: 1,
  /** what traders pay per item (before item level scaling) – low, so that salvaging at the smith is a real choice */
  sell: { common: 2, magic: 6, rare: 15, unique: 40 } as Record<Rarity, number>,
  sellPerIlvl: 0.15,
  /** traders sell for this multiple of what they pay */
  buyMult: 8,
  /** a potion costs potionBase + potionPerLevel × hero level */
  potionBase: 30,
  potionPerLevel: 4,
  stock: { hedda: 8, oswin: 4 },
  heddaWeights: { common: 40, magic: 45, rare: 15, unique: 0 } as Record<Rarity, number>,
  oswinWeights: { common: 0, magic: 60, rare: 40, unique: 0 } as Record<Rarity, number>,
} as const;

/** What Hedda asks for a healing potion: grows with the hero, so potions stay a decision. */
export function potionPrice(level: number): number {
  return ECONOMY.potionBase + ECONOMY.potionPerLevel * Math.max(1, level);
}

export function shardPile(level: number, roll: number): number {
  return Math.max(1, Math.round(roll * (1 + ECONOMY.perLevel * (level - 1))));
}

/** XP required to advance from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return Math.round(50 * Math.pow(level, 1.5));
}

/** Damage reduction from armor against an attacker of the given level (0 … 0.75). */
export function armorReduction(armor: number, attackerLevel: number): number {
  if (armor <= 0) return 0;
  return Math.min(COMBAT.armorCap, armor / (armor + COMBAT.armorBase + COMBAT.armorPerLevel * attackerLevel));
}

export function weaponScale(ilvl: number): number {
  return 1 + 0.12 * (ilvl - 1);
}

export function armorScale(ilvl: number): number {
  return 1 + 0.15 * (ilvl - 1);
}

/**
 * Act 1 climbs two levels a floor (1…11); the cathedral one a floor (12…17), so its drops stay in reach; the core
 * one a floor from 20 (20…23): the knight leaves the cathedral about eight levels above it and would walk through.
 * The shafts start two above the throne and climb two a floor, faster than the knight can follow (V12).
 */
export function enemyLevelForFloor(floor: number): number {
  if (isShaft(floor)) return SHAFT.levelStart + SHAFT.levelStep * (shaftDepth(floor) - 1);
  return floor <= 6 ? 1 + 2 * (floor - 1) : floor <= 12 ? 11 + (floor - 6) : 20 + (floor - 13);
}

/** Shadow brood (the lantern gone dark): three levels a floor in act 1 (1…16), then five above the floor's enemies. */
export function shadowLevelForFloor(floor: number): number {
  return floor <= 6 ? 1 + 3 * (floor - 1) : enemyLevelForFloor(floor) + 5;
}

export function lightRadius(glut: number, glutMax: number, bonus = 0): number {
  const ratio = glutMax > 0 ? Math.max(0, Math.min(1, glut / glutMax)) : 0;
  return Math.max(2, GLUT.radiusMin + GLUT.radiusSpan * ratio + bonus);
}

export type GlutState = 'lodern' | 'glimmen' | 'daemmer' | 'finsternis';

export function glutState(glut: number, glutMax: number): GlutState {
  if (glut <= 0.0001) return 'finsternis';
  const r = glut / glutMax;
  if (r >= GLUT.lodern) return 'lodern';
  if (r < GLUT.daemmer) return 'daemmer';
  return 'glimmen';
}
