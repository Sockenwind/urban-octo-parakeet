import type { Rng } from '../core/rng';

export type EnemyTypeId = 'aschling' | 'salzgraeber' | 'kerzenmoench' | 'schattenbrut' | 'grubenvogt';
export type Behavior = 'melee' | 'ranged' | 'shadow' | 'boss';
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

export type EliteAffixId = 'flink' | 'brennend' | 'lichtfresser' | 'rufend';
export const ELITE_AFFIXES: readonly EliteAffixId[] = ['flink', 'brennend', 'lichtfresser', 'rufend'];
export const ELITE_COLORS: Record<EliteAffixId, number> = {
  flink: 0x7fd4ff,
  brennend: 0xff5a1a,
  lichtfresser: 0x9b5cff,
  rufend: 0xd8c27a,
};

export type PackTemplateId = 'aschlinge' | 'graeber' | 'moenche' | 'gemischt';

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
      return 'kerzenmoench';
    default:
      return 'salzgraeber';
  }
}
