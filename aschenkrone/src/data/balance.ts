import type { Rarity } from '../items/types';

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
  maxLevel: 10,
  respawnGlut: 50,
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

export const SCALING = {
  hp: 1.15,
  dmg: 1.1,
  xp: 1.1,
  eliteHp: 3,
  eliteDmg: 1.5,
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

export const LOOT = {
  normalChance: 0.12,
  potionChance: 0.08,
  eliteItems: 2,
  chestItems: [2, 3] as const,
  bossItems: 4,
  rarityWeights: { common: 55, magic: 30, rare: 12, unique: 3 } as Record<Rarity, number>,
} as const;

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

export function enemyLevelForFloor(floor: number): number {
  return 1 + 3 * (floor - 1);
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
