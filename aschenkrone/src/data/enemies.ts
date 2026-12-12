import type { Rng } from '../core/rng';

export type EnemyTypeId =
  | 'aschling'
  | 'salzgraeber'
  | 'kerzenmoench'
  | 'schattenbrut'
  | 'grubenvogt'
  // act 2: the sunken sun cathedral
  | 'wachsgeweihter'
  | 'glasengel'
  | 'glockentraeger'
  | 'wachsheilige';
export type Behavior = 'melee' | 'ranged' | 'shadow' | 'boss' | 'bell';
export type HitFx = 'ash' | 'blood' | 'wax' | 'shadow' | 'sparks';

export interface TelegraphDef {
  shape: 'circle' | 'cone' | 'line';
  /** Radius (circle, cone) or length (line). */
  size: number;
  /** Full cone angle in degrees or line width in metres. */
  width: number;
}

export interface AttackDef {
  range: number;
  windup: number;
  strike: number;
  recover: number;
  cooldown: number;
  dmgMult: number;
  telegraph?: TelegraphDef;
  projectileSpeed?: number;
  /** Projectiles bounce off walls this many times (glass angels). */
  bounces?: number;
  /** Seconds the hero is stunned when the attack lands (bell bearer). */
  stun?: number;
}

export interface EnemyDef {
  id: EnemyTypeId;
  hp: number;
  /** Level at which `hp` applies (default 1); life scales with SCALING.hp from there. */
  hpLevel?: number;
  dmg: number;
  speed: number;
  radius: number;
  xp: number;
  behavior: Behavior;
  attack: AttackDef;
  aggro: number;
  knockMult: number;
  fx: HitFx;
  sparks: number;
  height: number;
  /** Fire hits soften the wax: slowed for this many seconds (wax-sworn). */
  fireSlow?: number;
}

// V7: all damage about ×1.75 and the pit warden 1.5× life against the earlier values – the bot no longer needed
// potions at all (ENTSCHEIDUNGEN 53).
export const ENEMIES: Record<EnemyTypeId, EnemyDef> = {
  aschling: {
    id: 'aschling',
    hp: 18,
    dmg: 7,
    speed: 4.2,
    radius: 0.35,
    xp: 6,
    behavior: 'melee',
    attack: { range: 1.2, windup: 0.32, strike: 0.08, recover: 0.3, cooldown: 0.3, dmgMult: 1 },
    aggro: 9,
    knockMult: 1.6,
    fx: 'ash',
    sparks: 2,
    height: 1.1,
  },
  salzgraeber: {
    id: 'salzgraeber',
    hp: 45,
    dmg: 15.5,
    speed: 3.0,
    radius: 0.45,
    xp: 14,
    behavior: 'melee',
    attack: {
      range: 1.8,
      windup: 0.7,
      strike: 0.1,
      recover: 0.55,
      cooldown: 0.65,
      dmgMult: 1,
      telegraph: { shape: 'cone', size: 2.3, width: 90 },
    },
    aggro: 9,
    knockMult: 0.8,
    fx: 'blood',
    sparks: 3,
    height: 1.75,
  },
  kerzenmoench: {
    id: 'kerzenmoench',
    hp: 30,
    dmg: 12,
    speed: 2.6,
    radius: 0.4,
    xp: 16,
    behavior: 'ranged',
    attack: { range: 10, windup: 0.6, strike: 0.1, recover: 0.4, cooldown: 1.1, dmgMult: 1, projectileSpeed: 9 },
    aggro: 11,
    knockMult: 1,
    fx: 'wax',
    sparks: 3,
    height: 1.7,
  },
  schattenbrut: {
    id: 'schattenbrut',
    hp: 25,
    dmg: 10.5,
    speed: 5.0,
    radius: 0.35,
    xp: 4,
    behavior: 'shadow',
    attack: { range: 1.2, windup: 0.3, strike: 0.08, recover: 0.4, cooldown: 0.42, dmgMult: 1 },
    aggro: 30,
    knockMult: 1.2,
    fx: 'shadow',
    sparks: 1,
    height: 1.2,
  },
  grubenvogt: {
    id: 'grubenvogt',
    hp: 2100,
    hpLevel: 7,
    dmg: 38,
    speed: 2.4,
    radius: 1.1,
    xp: 400,
    behavior: 'boss',
    attack: {
      range: 4.2,
      windup: 1.0,
      strike: 0.12,
      recover: 0.7,
      cooldown: 0.8,
      dmgMult: 1,
      telegraph: { shape: 'cone', size: 4.6, width: 120 },
    },
    aggro: 40,
    knockMult: 0,
    fx: 'sparks',
    sparks: 30,
    height: 3.2,
  },
  // --- act 2 (floors 7–12, enemy levels 12–17): values at level 1 like the mine's, so they scale the same way
  wachsgeweihter: {
    id: 'wachsgeweihter',
    hp: 40,
    dmg: 11,
    speed: 3.3,
    radius: 0.42,
    xp: 12,
    behavior: 'melee',
    attack: {
      range: 1.7,
      windup: 0.55,
      strike: 0.1,
      recover: 0.45,
      cooldown: 0.55,
      dmgMult: 1,
      telegraph: { shape: 'cone', size: 2.2, width: 80 },
    },
    aggro: 9,
    knockMult: 0.9,
    fx: 'wax',
    sparks: 3,
    height: 1.8,
    fireSlow: 2.5,
  },
  glasengel: {
    id: 'glasengel',
    hp: 22,
    dmg: 9,
    speed: 3.6,
    radius: 0.38,
    xp: 15,
    behavior: 'ranged',
    attack: { range: 11, windup: 0.55, strike: 0.1, recover: 0.35, cooldown: 1.3, dmgMult: 1, projectileSpeed: 11, bounces: 1 },
    aggro: 12,
    knockMult: 1.3,
    fx: 'sparks',
    sparks: 3,
    height: 1.9,
  },
  glockentraeger: {
    id: 'glockentraeger',
    hp: 62,
    dmg: 10,
    speed: 2.3,
    radius: 0.55,
    xp: 22,
    behavior: 'bell',
    attack: {
      range: 3.6,
      windup: 1.0,
      strike: 0.12,
      recover: 0.8,
      cooldown: 2.2,
      dmgMult: 1,
      telegraph: { shape: 'circle', size: 4.2, width: 0 },
      stun: 0.9,
    },
    aggro: 10,
    knockMult: 0.4,
    fx: 'sparks',
    sparks: 5,
    height: 2.1,
  },
  wachsheilige: {
    id: 'wachsheilige',
    hp: 5200,
    hpLevel: 17,
    dmg: 23,
    speed: 2.2,
    radius: 1.1,
    xp: 900,
    behavior: 'boss',
    attack: {
      range: 5,
      windup: 0.9,
      strike: 0.12,
      recover: 0.6,
      cooldown: 0.8,
      dmgMult: 1,
      telegraph: { shape: 'cone', size: 5.4, width: 70 },
    },
    aggro: 40,
    knockMult: 0,
    fx: 'wax',
    sparks: 40,
    height: 3.6,
  },
};

export const BOSS = {
  /**
   * Stomp and charge as multiples of the hammer's damage (which grows with the boss's level). They were a flat
   * 30 / 35 – fine for the level-7 boss of the prototype, but on floor 6 the telegraphed attacks had become the
   * weakest ones (ENTSCHEIDUNGEN 53).
   */
  stompMult: 1.1,
  chargeMult: 1.25,
  stompRadius: 5,
  stompWindup: 1.2,
  chargeWindup: 1.0,
  chargeLength: 14,
  chargeWidth: 2.2,
  chargeSpeed: 14,
  phase2: 0.6,
  phase3: 0.3,
  enrageSpeed: 3.1,
  summonCount: 4,
  summonDelay: 12,
} as const;

/** The wax saint (act 2): wax pour, candle rain, creeping wax pools that lit braziers melt. */
export const SAINT = {
  pourMult: 1,
  rainMult: 0.85,
  rainRadius: 1.5,
  rainWindup: 1.3,
  rainCount: 4,
  phase2: 0.6,
  phase3: 0.3,
  summonCount: 3,
  summonEvery: 16,
  summonMax: 4,
  waxEvery: 1.8,
  waxRadius: 1.5,
  /** share of her hit damage per second */
  waxDps: 0.12,
  waxTtl: 45,
  /** the hero's speed in wax */
  waxSlow: 0.55,
  /** how fast the wax creeps in from the arena's edge (tiles per second) and how far at most */
  waxCreep: 0.12,
  waxCreepMax: 7,
  meltRadius: 4.2,
  /** she pours when the hero is this close, otherwise candles rain */
  pourReach: 5.5,
  enrageCooldown: 0.5,
} as const;

export type EliteAffixId = 'flink' | 'brennend' | 'lichtfresser' | 'rufend' | 'gepanzert' | 'spaltend' | 'berstend' | 'fesselnd' | 'schirmend';
export const ELITE_AFFIXES: readonly EliteAffixId[] = ['flink', 'brennend', 'lichtfresser', 'rufend', 'gepanzert', 'spaltend', 'berstend', 'fesselnd', 'schirmend'];
export const ELITE_COLORS: Record<EliteAffixId, number> = {
  flink: 0x7fd4ff,
  brennend: 0xff5a1a,
  lichtfresser: 0x9b5cff,
  rufend: 0xd8c27a,
  gepanzert: 0xb8c4cc,
  spaltend: 0x6fe0a0,
  berstend: 0xff3b3b,
  fesselnd: 0xe8e4d8,
  schirmend: 0x5a9cff,
};

/** Elite affixes: the first floor each can roll on, and their numbers (ENTSCHEIDUNGEN 70). */
export const ELITE = {
  from: { flink: 1, brennend: 1, lichtfresser: 2, rufend: 2, gepanzert: 2, spaltend: 3, berstend: 3, fesselnd: 4, schirmend: 5 } as Record<EliteAffixId, number>,
  /** gepanzert: direct hits from the front (within this half angle) deal this share; it turns slowly */
  armorArc: (65 * Math.PI) / 180,
  armorTaken: 0.65,
  armorTurn: 0.35,
  /** spaltend: on death it splits into copies with this share of its life, a bit smaller */
  splitCount: 2,
  splitHp: 0.3,
  splitDmg: 0.6,
  splitScale: 0.8,
  /** berstend: after death a circle swells and bursts (multiple of the elite's damage) */
  burstRadius: 2.6,
  burstWindup: 1.3,
  burstMult: 1.3,
  /** fesselnd: every few seconds salt chains close around where the hero stands */
  bindEvery: 8,
  bindRange: 11,
  bindRadius: 1.7,
  bindWindup: 1.1,
  bindTime: 2.2,
  /** the hero's speed while bound */
  bindSlow: 0.35,
  /** schirmend: allies this close take less damage while it lives */
  wardRadius: 6,
  wardTaken: 0.75,
  /** how long the enemy bar keeps showing an elite that just noticed the hero */
  announceTime: 4.5,
} as const;

export type PackTemplateId = 'aschlinge' | 'graeber' | 'moenche' | 'gemischt' | 'geweihte' | 'kerzen' | 'engel' | 'glocken' | 'chor';

export function packMembers(id: PackTemplateId, rng: Rng): EnemyTypeId[] {
  const out: EnemyTypeId[] = [];
  const add = (t: EnemyTypeId, n: number) => {
    for (let i = 0; i < n; i++) out.push(t);
  };
  switch (id) {
    case 'aschlinge':
      add('aschling', rng.int(4, 7));
      break;
    case 'graeber':
      add('salzgraeber', rng.int(2, 3));
      add('aschling', 2);
      break;
    case 'moenche':
      add('kerzenmoench', rng.int(1, 2));
      add('salzgraeber', 2);
      break;
    case 'gemischt':
      add('aschling', 3);
      add('salzgraeber', 1);
      add('kerzenmoench', 1);
      break;
    case 'geweihte':
      add('wachsgeweihter', rng.int(3, 4));
      break;
    case 'kerzen':
      add('kerzenmoench', 2);
      add('wachsgeweihter', 2);
      break;
    case 'engel':
      add('glasengel', rng.int(2, 3));
      add('wachsgeweihter', 2);
      break;
    case 'glocken':
      add('glockentraeger', 1);
      add('wachsgeweihter', rng.int(2, 3));
      break;
    case 'chor':
      add('wachsgeweihter', 2);
      add('glasengel', 1);
      add('glockentraeger', 1);
      add('kerzenmoench', 1);
      break;
  }
  return out;
}

/** Which enemy type becomes the elite of a pack. */
export function packLeader(id: PackTemplateId): EnemyTypeId {
  switch (id) {
    case 'aschlinge':
      return 'aschling';
    case 'graeber':
      return 'salzgraeber';
    case 'moenche':
    case 'kerzen':
      return 'kerzenmoench';
    case 'geweihte':
      return 'wachsgeweihter';
    case 'engel':
      return 'glasengel';
    case 'glocken':
    case 'chor':
      return 'glockentraeger';
    default:
      return 'salzgraeber';
  }
}
