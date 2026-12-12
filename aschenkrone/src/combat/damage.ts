import type { Rng } from '../core/rng';
import { COMBAT, GLUT, armorReduction } from '../data/balance';
import { KEYSTONE_PARAMS } from '../data/talents';
import type { HeroStats } from '../items/stats';
import { UNIQUE_PARAMS } from '../data/uniques';

export interface HitContext {
  /** Target stands inside light (lantern or brazier) – "geblendet". */
  inLight: boolean;
  vulnerable: boolean;
  /** Boss with exposed core takes double damage. */
  exposed: boolean;
  burning?: boolean;
  stunned?: boolean;
  /** share of life left (Todesstoß) */
  hpFrac?: number;
  /** an elite or a boss (Kopfgeldring) */
  elite?: boolean;
}

export interface HitRoll {
  amount: number;
  crit: boolean;
  fire: boolean;
}

/**
 * Roll the damage of one hero hit. `mult` is the skill's weapon multiplier. Everything but the basic attack
 * (`basic`) scales with the weapon's damage per second (`skillMult`), not with how hard a single swing lands.
 */
export function rollHeroHit(rng: Rng, s: HeroStats, mult: number, ctx: HitContext, extra: { addFirePct?: number; weaponHit?: boolean; basic?: boolean } = {}): HitRoll {
  const roll = rng.range(s.dmgMin, s.dmgMax + 0.999);
  let base = Math.floor(roll) * mult * (1 + s.dmgPct) * (extra.basic ? 1 : s.skillMult);
  let fire = false;
  if (extra.addFirePct) {
    base *= 1 + extra.addFirePct;
    fire = true;
  }
  if (extra.weaponHit && s.fireFlat > 0) {
    base += s.fireFlat;
    fire = true;
  }
  const crit = rng.chance(s.critChance);
  let m = crit ? s.critMult : 1;
  if (ctx.inLight) m *= GLUT.blindMult * (1 + s.dmgVsBlinded);
  else {
    m *= 1 + s.dmgVsDark;
    if (s.uniques.has('stillerMond')) m *= 1.4;
  }
  if (ctx.vulnerable) m *= COMBAT.vulnMult;
  if ((ctx.vulnerable || ctx.stunned) && s.dmgVsVuln) m *= 1 + s.dmgVsVuln;
  if (ctx.burning && s.keystones.has('flammenmeer')) m *= 1 + KEYSTONE_PARAMS.flammenmeerMult;
  if (ctx.hpFrac !== undefined && ctx.hpFrac < KEYSTONE_PARAMS.todesBelow && s.keystones.has('todesstoss')) m *= 1 + KEYSTONE_PARAMS.todesMult;
  if (ctx.exposed) m *= 2;
  if (ctx.elite && s.uniques.has('kopfgeld')) m *= UNIQUE_PARAMS.bountyMult;
  return { amount: Math.max(1, Math.round(base * m)), crit, fire };
}

/** Damage the hero actually takes after armor. */
export function mitigate(raw: number, armor: number, attackerLevel: number): number {
  return Math.max(1, Math.round(raw * (1 - armorReduction(armor, attackerLevel))));
}

export function avgWeapon(s: HeroStats): number {
  return ((s.dmgMin + s.dmgMax) / 2) * (1 + s.dmgPct);
}

/** Average weapon damage of a skill hit (burns, trails): damage per second × SKILL_PARAMS.skillSwing. */
export function skillWeapon(s: HeroStats): number {
  return avgWeapon(s) * s.skillMult;
}
