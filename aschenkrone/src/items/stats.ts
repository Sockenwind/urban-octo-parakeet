import { HERO } from '../data/balance';
import { AFFIX_BY_ID } from '../data/affixes';
import { BASE_BY_ID } from '../data/bases';
import { SKILLS, SKILL_PARAMS, type SkillId } from '../data/skills';
import { sumTalents, type Keystone, type TalentRanks, type TalentStat } from '../data/talents';
import { fittingFx, type FitStat, type FittingId } from '../data/fittings';
import type { Item, Slot, StatKey, UniqueEffect, WeaponKind } from './types';
import { UNIQUE_PARAMS } from '../data/uniques';

export interface HeroStats {
  maxHp: number;
  armor: number;
  dmgMin: number;
  dmgMax: number;
  dmgPct: number;
  atkTime: number;
  reach: number;
  coneDeg: number;
  knock: number;
  weaponKind: WeaponKind | null;
  /** factor on weapon damage for skills: damage per second instead of damage per swing (SKILL_PARAMS.skillSwing) */
  skillMult: number;
  /** a shield is worn: it can block hits, and Schildsturm stuns */
  shield: boolean;
  /** chance to block a hit (0..HERO.blockCap) */
  block: number;
  critChance: number;
  critMult: number;
  glutMax: number;
  lightBonus: number;
  glutCostMult: number;
  moveSpeed: number;
  lifeRegen: number;
  leech: number;
  fireFlat: number;
  glutPerHit: number;
  burnDurMult: number;
  dmgVsBlinded: number;
  dmgVsDark: number;
  uniques: Set<UniqueEffect>;
  // ---- from the lantern fitting
  fitting: FittingId | null;
  /** glut decay, glut from sparks and braziers, time between shadow brood (multipliers) */
  decayMult: number;
  sparkMult: number;
  brazierMult: number;
  shadowMult: number;
  // ---- from talents
  /** share of maximum life a potion heals */
  potionHeal: number;
  dmgTakenMult: number;
  burnDmgMult: number;
  /** extra damage against vulnerable or stunned enemies */
  dmgVsVuln: number;
  chargeCd: number;
  chargeStun: number;
  /** Aschenschrei: armor bonus and its duration */
  shoutArmor: number;
  shoutTime: number;
  whirlRadius: number;
  whirlMult: number;
  /** Glutnova: weapon damage per glut point */
  novaMult: number;
  novaCd: number;
  keystones: Set<Keystone>;
}

export function sumAffixes(equipment: Record<Slot, Item | null>): Record<StatKey, number> {
  const s = {} as Record<StatKey, number>;
  for (const it of Object.values(equipment)) {
    if (!it) continue;
    for (const a of it.affixes) {
      const def = AFFIX_BY_ID[a.id];
      if (!def) continue;
      s[def.stat] = (s[def.stat] ?? 0) + a.value;
    }
  }
  return s;
}

export function computeStats(level: number, equipment: Record<Slot, Item | null>, talents: TalentRanks = {}): HeroStats {
  const a = sumAffixes(equipment);
  const tal = sumTalents(talents);
  const t = (k: TalentStat) => tal.stats[k] ?? 0;
  const g = (k: StatKey) => (a[k] ?? 0) + t(k);
  const uniques = new Set<UniqueEffect>();
  let itemArmor = 0;
  let baseGlut = 0;
  let baseBlock = 0;
  for (const it of Object.values(equipment)) {
    if (!it) continue;
    if (it.unique) uniques.add(it.unique);
    itemArmor += it.armor ?? 0;
    baseGlut += it.glutMax ?? 0;
    baseBlock += it.block ?? 0;
  }
  const w = equipment.weapon;
  const wb = w ? BASE_BY_ID[w.base]?.weapon : undefined;
  const swing = wb?.swing ?? 0.5;
  const fitting = equipment.lantern?.fitting ?? null;
  const f = (k: FitStat) => fittingFx(fitting ?? undefined, k);
  let lightBonus = g('lightRadius') + f('light');
  if (uniques.has('vogtslaterne')) lightBonus += 2;
  if (uniques.has('stillerMond')) lightBonus -= 2;
  if (uniques.has('schattenmantel')) lightBonus += UNIQUE_PARAMS.cloakLight;
  if (uniques.has('erloschenesHerz')) lightBonus += UNIQUE_PARAMS.devourLight;
  // Glockenschlag: the basic attack strikes all round, slower
  const bell = uniques.has('glockenschlag');
  return {
    maxHp: Math.round((HERO.hp + HERO.hpPerLevel * (level - 1) + g('life')) * (1 + t('lifePct') / 100)),
    armor: Math.round((HERO.armor + HERO.armorPerLevel * (level - 1) + itemArmor + g('armorFlat')) * (1 + t('armorPct') / 100)),
    dmgMin: w?.dmgMin ?? 2,
    dmgMax: w?.dmgMax ?? 4,
    dmgPct: g('dmgPct') / 100,
    atkTime: (swing / (1 + g('atkSpeedPct') / 100)) * (bell ? UNIQUE_PARAMS.bellSlow : 1),
    reach: wb?.reach ?? 1.6,
    coneDeg: bell ? 360 : (wb?.coneDeg ?? 110),
    knock: wb?.knock ?? 0.25,
    weaponKind: wb?.kind ?? null,
    skillMult: SKILL_PARAMS.skillSwing / swing,
    shield: !!equipment.shield,
    block: equipment.shield ? Math.min(HERO.blockCap, (baseBlock + g('blockPct')) / 100) : 0,
    critChance: HERO.critChance + g('critChance') / 100,
    critMult: HERO.critMult + g('critDmg') / 100,
    glutMax: HERO.glutMax + baseGlut + g('glutMax') + f('glutMax'),
    lightBonus,
    glutCostMult: Math.max(0.4, 1 - (g('glutCostPct') + f('costPct')) / 100),
    moveSpeed: HERO.speed * (1 + g('moveSpeedPct') / 100),
    lifeRegen: g('lifeRegen'),
    leech: g('leech') / 100,
    fireFlat: g('fireFlat'),
    glutPerHit: g('glutPerHit') + f('hitGlut'),
    burnDurMult: 1 + g('burnDurPct') / 100,
    dmgVsBlinded: g('dmgVsBlinded') / 100,
    dmgVsDark: g('dmgVsDark') / 100,
    uniques,
    fitting,
    decayMult: Math.max(0, 1 + f('decayPct') / 100) * (uniques.has('mittagssonne') ? UNIQUE_PARAMS.noonDecay : 1),
    sparkMult: Math.max(0, 1 + f('sparkPct') / 100),
    brazierMult: Math.max(0, 1 + f('brazierPct') / 100),
    shadowMult: Math.max(0.2, 1 + f('shadowPct') / 100),
    potionHeal: HERO.potionHeal + t('potionHealPct') / 100,
    dmgTakenMult: Math.max(0.5, 1 - t('dmgTakenPct') / 100),
    burnDmgMult: (1 + t('burnDmgPct') / 100) * (uniques.has('heiligenschein') ? 1.4 : 1),
    dmgVsVuln: t('dmgVsVuln') / 100,
    chargeCd: Math.max(1, SKILLS.schildsturm.cooldown - t('chargeCd')),
    // without a shield Schildsturm is a shoulder charge: same damage, no stun
    chargeStun: equipment.shield ? SKILL_PARAMS.chargeStun + t('chargeStun') : 0,
    shoutArmor: SKILL_PARAMS.shoutArmor + t('shoutArmorPct') / 100,
    shoutTime: SKILL_PARAMS.shoutArmorTime + t('shoutTime'),
    whirlRadius: SKILLS.flammenwirbel.radius + t('whirlRadius'),
    whirlMult: SKILLS.flammenwirbel.mult * (1 + t('whirlDmgPct') / 100),
    novaMult: SKILLS.glutnova.mult * (1 + t('novaDmgPct') / 100),
    novaCd: Math.max(4, SKILLS.glutnova.cooldown - t('novaCd')),
    keystones: tal.keystones,
  };
}

/** Cooldown of a skill with the hero's talents. */
export function skillCooldown(s: HeroStats, id: SkillId): number {
  if (id === 'schildsturm') return s.chargeCd;
  if (id === 'glutnova') return s.novaCd;
  if (id === 'rolle') return SKILLS.rolle.cooldown + (s.uniques.has('schattensprung') ? UNIQUE_PARAMS.leapCooldown : 0);
  return SKILLS[id].cooldown;
}

/** Average damage per second of the basic attack (for the character sheet). */
export function estimateDps(s: HeroStats): number {
  const avg = ((s.dmgMin + s.dmgMax) / 2) * (1 + s.dmgPct) + s.fireFlat;
  const crit = 1 + s.critChance * (s.critMult - 1);
  return (avg * crit) / s.atkTime;
}
