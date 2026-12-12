import type { StatKey } from '../items/types';
import type { ClassId } from './classes';

// Talent trees (KONZEPT 6.3, 6.4): three branches of eight talents in four tiers per class.
// One point per level from level 2. A tier opens once enough points are spent in its branch.
// Texts: `T.talents`.

export type TalentBranch = 'bollwerk' | 'flamme' | 'zorn' | 'brennpunkt' | 'spiegel' | 'morgenrot';

/** The branches of each class, in the order the hero book shows them. */
export const CLASS_BRANCHES: Record<ClassId, readonly TalentBranch[]> = {
  ritter: ['bollwerk', 'flamme', 'zorn'],
  weberin: ['brennpunkt', 'spiegel', 'morgenrot'],
};

export type KnightTalentId =
  | 'zaeheHaut'
  | 'eisenhaut'
  | 'sturmbrecher'
  | 'feldscher'
  | 'aschenmantel'
  | 'standhaft'
  | 'letzteBastion'
  | 'eiserneWacht'
  | 'glutherz'
  | 'funkenflug'
  | 'feuersbrunst'
  | 'schwelbrand'
  | 'sparflamme'
  | 'sonnenkern'
  | 'aschenphoenix'
  | 'flammenmeer'
  | 'wucht'
  | 'falkenauge'
  | 'raserei'
  | 'henkershand'
  | 'blutdurst'
  | 'brecher'
  | 'todesstoss'
  | 'blutrausch';

export type WeaverTalentId =
  | 'sammellinse'
  | 'scharfblick'
  | 'durchschlag'
  | 'grelle'
  | 'glutlinse'
  | 'blendglanz'
  | 'weissesLicht'
  | 'lichtbuendel'
  | 'glashaut'
  | 'salzpanzer'
  | 'spiegelbahn'
  | 'leichtfuss'
  | 'klarsicht'
  | 'heilschein'
  | 'glaeserneHaut'
  | 'scherbenwall'
  | 'morgenglut'
  | 'funkenfaden'
  | 'lichtweite'
  | 'lichtsparer'
  | 'hochmittag'
  | 'strahlkraft'
  | 'sonnenaufgang'
  | 'lichtquell';

export type TalentId = KnightTalentId | WeaverTalentId;

/** Talent values beyond the item stats (per rank). */
export type TalentStat =
  | StatKey
  /** % maximum life */
  | 'lifePct'
  /** % armor */
  | 'armorPct'
  /** potions heal this many % of maximum life more */
  | 'potionHealPct'
  /** % less damage taken */
  | 'dmgTakenPct'
  /** Schildsturm: seconds less cooldown, seconds more stun */
  | 'chargeCd'
  | 'chargeStun'
  /** Aschenschrei: % more armor, seconds longer */
  | 'shoutArmorPct'
  | 'shoutTime'
  /** Flammenwirbel: metres more radius, % more damage */
  | 'whirlRadius'
  | 'whirlDmgPct'
  /** Glutnova: % more damage, seconds less cooldown */
  | 'novaDmgPct'
  | 'novaCd'
  /** % more burn damage */
  | 'burnDmgPct'
  /** % more damage against vulnerable or stunned enemies */
  | 'dmgVsVuln'
  // ---- the Light Weaver
  /** Sonnenstrahl: % more damage */
  | 'beamDmgPct'
  /** Lichtnadel: passes through this many enemies */
  | 'needlePierce'
  /** Lichtsprung: seconds less cooldown */
  | 'leapCd'
  /** Prismenkranz: seconds longer */
  | 'prismTime'
  /** Mittagsglut: seconds less cooldown */
  | 'noonCd'
  /** % more Lichtmacht at full light (of its base share) */
  | 'lightPowerPct';

/** One-rank talents at the end of a branch that change how the hero plays. */
export type Keystone =
  | 'letzteBastion'
  | 'eiserneWacht'
  | 'aschenphoenix'
  | 'flammenmeer'
  | 'todesstoss'
  | 'blutrausch'
  | 'weissesLicht'
  | 'lichtbuendel'
  | 'glaeserneHaut'
  | 'scherbenwall'
  | 'sonnenaufgang'
  | 'lichtquell';

export interface TalentDef {
  id: TalentId;
  branch: TalentBranch;
  /** 0–3: row in the branch */
  tier: number;
  maxRank: number;
  /** values per rank */
  per?: Partial<Record<TalentStat, number>>;
  keystone?: Keystone;
}

/** Points that must be spent in a branch before its tiers open. */
export const TIER_GATE: readonly number[] = [0, 3, 6, 9];

export const KEYSTONE_PARAMS = {
  /** Letzte Bastion: survive a deadly hit, then invulnerable, once per cooldown */
  bastionInvuln: 2,
  bastionCooldown: 90,
  /** Eiserne Wacht: below this share of life */
  wachtBelow: 0.35,
  wachtArmor: 0.5,
  wachtRegenPct: 0.02,
  /** Aschenphönix: share of the used glut returned, share of life healed */
  phoenixGlut: 0.25,
  phoenixHeal: 0.1,
  /** Flammenmeer: burning enemies take more damage */
  flammenmeerMult: 0.2,
  /** Todesstoß: enemies below this share of life take more damage */
  todesBelow: 0.3,
  todesMult: 0.4,
  /** Blutrausch: attack speed after a kill, seconds */
  rauschSpeed: 0.25,
  rauschTime: 4,
  /** Weißes Licht: Lichtmacht reaches this at full light, but the lantern burns down this many times faster */
  weissPower: 0.8,
  weissDecay: 2,
  /** Gebündeltes Licht: the beam grows stronger every second it burns */
  buendelRate: 0.15,
  buendelMax: 0.4,
  /** Gläserne Haut: like Letzte Bastion */
  glasInvuln: 2,
  glasCooldown: 90,
  /** Scherbenwall: who strikes her up close is dazzled */
  scherbenDazzle: 2,
  /** Lichtquell: glut per kill while the light blazes */
  quellGlut: 4,
} as const;

const t = (id: TalentId, branch: TalentBranch, tier: number, per: Partial<Record<TalentStat, number>>): TalentDef => ({ id, branch, tier, maxRank: 3, per });
const k = (id: TalentId & Keystone, branch: TalentBranch): TalentDef => ({ id, branch, tier: 3, maxRank: 1, keystone: id });

export const TALENTS: readonly TalentDef[] = [
  // Bollwerk: life, armor, Schildsturm and Aschenschrei
  t('zaeheHaut', 'bollwerk', 0, { lifePct: 5 }),
  t('eisenhaut', 'bollwerk', 0, { armorPct: 8 }),
  t('sturmbrecher', 'bollwerk', 1, { chargeCd: 1, chargeStun: 0.3 }),
  t('feldscher', 'bollwerk', 1, { potionHealPct: 5 }),
  t('aschenmantel', 'bollwerk', 2, { shoutArmorPct: 10, shoutTime: 1 }),
  t('standhaft', 'bollwerk', 2, { dmgTakenPct: 4 }),
  k('letzteBastion', 'bollwerk'),
  k('eiserneWacht', 'bollwerk'),
  // Flamme: glut, burning, Flammenwirbel and Glutnova
  t('glutherz', 'flamme', 0, { glutMax: 10 }),
  t('funkenflug', 'flamme', 0, { glutPerHit: 1 }),
  t('feuersbrunst', 'flamme', 1, { whirlRadius: 0.4, whirlDmgPct: 10 }),
  t('schwelbrand', 'flamme', 1, { burnDmgPct: 20, burnDurPct: 15 }),
  t('sparflamme', 'flamme', 2, { glutCostPct: 6 }),
  t('sonnenkern', 'flamme', 2, { novaDmgPct: 12, novaCd: 2 }),
  k('aschenphoenix', 'flamme'),
  k('flammenmeer', 'flamme'),
  // Zorn: weapon damage, critical hits, speed
  t('wucht', 'zorn', 0, { dmgPct: 6 }),
  t('falkenauge', 'zorn', 0, { critChance: 2 }),
  t('raserei', 'zorn', 1, { atkSpeedPct: 5 }),
  t('henkershand', 'zorn', 1, { critDmg: 15 }),
  t('blutdurst', 'zorn', 2, { leech: 1 }),
  t('brecher', 'zorn', 2, { dmgVsVuln: 10 }),
  k('todesstoss', 'zorn'),
  k('blutrausch', 'zorn'),
  // Brennpunkt: the beam, critical hits, piercing needles
  t('sammellinse', 'brennpunkt', 0, { beamDmgPct: 10 }),
  t('scharfblick', 'brennpunkt', 0, { critChance: 2 }),
  t('durchschlag', 'brennpunkt', 1, { needlePierce: 1 }),
  t('grelle', 'brennpunkt', 1, { critDmg: 15 }),
  t('glutlinse', 'brennpunkt', 2, { dmgPct: 6 }),
  t('blendglanz', 'brennpunkt', 2, { dmgVsVuln: 10 }),
  k('weissesLicht', 'brennpunkt'),
  k('lichtbuendel', 'brennpunkt'),
  // Spiegel: life, armor, prisms and the leap
  t('glashaut', 'spiegel', 0, { lifePct: 5 }),
  t('salzpanzer', 'spiegel', 0, { armorPct: 8 }),
  t('spiegelbahn', 'spiegel', 1, { prismTime: 1 }),
  t('leichtfuss', 'spiegel', 1, { leapCd: 0.5 }),
  t('klarsicht', 'spiegel', 2, { dmgTakenPct: 4 }),
  t('heilschein', 'spiegel', 2, { potionHealPct: 5 }),
  k('glaeserneHaut', 'spiegel'),
  k('scherbenwall', 'spiegel'),
  // Morgenrot: glut, light radius, Lichtmacht and Mittagsglut
  t('morgenglut', 'morgenrot', 0, { glutMax: 10 }),
  t('funkenfaden', 'morgenrot', 0, { glutPerHit: 1 }),
  t('lichtweite', 'morgenrot', 1, { lightRadius: 0.5 }),
  t('lichtsparer', 'morgenrot', 1, { glutCostPct: 6 }),
  t('hochmittag', 'morgenrot', 2, { noonCd: 3 }),
  t('strahlkraft', 'morgenrot', 2, { lightPowerPct: 10 }),
  k('sonnenaufgang', 'morgenrot'),
  k('lichtquell', 'morgenrot'),
];

export const TALENT_BY_ID = Object.fromEntries(TALENTS.map((d) => [d.id, d])) as Record<TalentId, TalentDef>;

/** The class whose tree a talent grows in. */
export const talentClass = (id: TalentId): ClassId => (CLASS_BRANCHES.weberin.includes(TALENT_BY_ID[id].branch) ? 'weberin' : 'ritter');

/** Ranks the hero has learned (missing = 0). */
export type TalentRanks = Partial<Record<TalentId, number>>;

/** Talent points earned up to a level: one per level from level 2. */
export const talentPoints = (level: number): number => Math.max(0, level - 1);

export function spentPoints(r: TalentRanks): number {
  let n = 0;
  for (const d of TALENTS) n += r[d.id] ?? 0;
  return n;
}

export function spentInBranch(r: TalentRanks, branch: TalentBranch): number {
  let n = 0;
  for (const d of TALENTS) if (d.branch === branch) n += r[d.id] ?? 0;
  return n;
}

/** Points spent in tiers below `tier` of a branch (what opens the tier). */
function spentBelow(r: TalentRanks, branch: TalentBranch, tier: number): number {
  let n = 0;
  for (const d of TALENTS) if (d.branch === branch && d.tier < tier) n += r[d.id] ?? 0;
  return n;
}

export function tierOpen(r: TalentRanks, branch: TalentBranch, tier: number): boolean {
  return spentBelow(r, branch, tier) >= TIER_GATE[tier];
}

export type LearnCheck = 'ok' | 'noPoints' | 'maxed' | 'tierLocked';

export function canLearn(r: TalentRanks, level: number, id: TalentId): LearnCheck {
  const d = TALENT_BY_ID[id];
  if ((r[id] ?? 0) >= d.maxRank) return 'maxed';
  if (!tierOpen(r, d.branch, d.tier)) return 'tierLocked';
  if (spentPoints(r) >= talentPoints(level)) return 'noPoints';
  return 'ok';
}

/** Ranks are valid if every learned talent sits in an open tier and no more points are spent than earned. */
export function ranksValid(r: TalentRanks, level: number): boolean {
  if (spentPoints(r) > talentPoints(level)) return false;
  for (const d of TALENTS) {
    const n = r[d.id] ?? 0;
    if (n < 0 || n > d.maxRank || !Number.isInteger(n)) return false;
    if (n > 0 && !tierOpen(r, d.branch, d.tier)) return false;
  }
  return true;
}

export interface TalentSum {
  stats: Partial<Record<TalentStat, number>>;
  keystones: Set<Keystone>;
}

/** Add up what the learned talents give. */
export function sumTalents(r: TalentRanks): TalentSum {
  const stats: Partial<Record<TalentStat, number>> = {};
  const keystones = new Set<Keystone>();
  for (const d of TALENTS) {
    const n = r[d.id] ?? 0;
    if (n <= 0) continue;
    if (d.keystone) keystones.add(d.keystone);
    if (d.per) for (const [key, v] of Object.entries(d.per) as [TalentStat, number][]) stats[key] = (stats[key] ?? 0) + v * n;
  }
  return { stats, keystones };
}

/** Unlearning all talents at the Chronicler costs shards per hero level. */
export const RESPEC_PER_LEVEL = 10;
export const respecCost = (level: number): number => level * RESPEC_PER_LEVEL;
