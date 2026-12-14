import type { EnemyDef } from './enemies';

// Act 3, the core (floors 13–16, enemy levels 18–21): values at level 1 like the others, so they scale the same
// way. Their special moves read the numbers below (game/coreFoes.ts).

export type CoreEnemyId = 'leerenwandler' | 'sonnenrest' | 'gefallener' | 'erloschener';

export const CORE_ENEMIES: Record<CoreEnemyId, EnemyDef> = {
  // steps from darkness to darkness: never into light, so a bright lantern keeps it at arm's length
  leerenwandler: {
    id: 'leerenwandler',
    hp: 30,
    dmg: 12,
    speed: 3.4,
    radius: 0.38,
    xp: 16,
    behavior: 'void',
    attack: { range: 1.4, windup: 0.42, strike: 0.08, recover: 0.4, cooldown: 0.7, dmgMult: 1 },
    aggro: 11,
    knockMult: 1.2,
    fx: 'shadow',
    sparks: 3,
    height: 2.0,
  },
  // what is left of the sun's light: rolls at the hero and bursts; slain, it bursts a moment later
  sonnenrest: {
    id: 'sonnenrest',
    hp: 34,
    dmg: 14,
    speed: 2.7,
    radius: 0.42,
    xp: 14,
    behavior: 'sun',
    attack: {
      range: 1.9,
      windup: 1.1,
      strike: 0.05,
      recover: 0.1,
      cooldown: 0.5,
      dmgMult: 2,
      telegraph: { shape: 'circle', size: 2.4, width: 0 },
    },
    aggro: 10,
    knockMult: 1.2,
    fx: 'sparks',
    sparks: 6,
    height: 1.2,
  },
  // a lantern bearer who came down before the hero: shield to the front, sword, and a shield charge of his own
  gefallener: {
    id: 'gefallener',
    hp: 70,
    dmg: 15,
    speed: 3.0,
    radius: 0.48,
    xp: 26,
    behavior: 'knight',
    attack: {
      range: 1.9,
      windup: 0.6,
      strike: 0.1,
      recover: 0.5,
      cooldown: 0.7,
      dmgMult: 1,
      telegraph: { shape: 'cone', size: 2.4, width: 100 },
    },
    aggro: 10,
    knockMult: 0.5,
    fx: 'ash',
    sparks: 4,
    height: 1.95,
  },
  // the boss at the bottom of the core (game/extinct.ts): he swallows the light; only in a brazier's light does he
  // lie open, and a brazier he stands by can be set off against him
  erloschener: {
    id: 'erloschener',
    hp: 7400,
    hpLevel: 23,
    dmg: 17,
    speed: 2.3,
    radius: 1.15,
    xp: 1400,
    behavior: 'boss',
    attack: {
      range: 5,
      windup: 0.9,
      strike: 0.12,
      recover: 0.7,
      cooldown: 1.0,
      dmgMult: 1,
      telegraph: { shape: 'cone', size: 5.2, width: 120 },
    },
    aggro: 40,
    knockMult: 0,
    fx: 'ash',
    sparks: 50,
    height: 4.0,
  },
};

export const CORE_FOES = {
  /** void walker: blinks when at least this far from the hero and standing in the dark */
  blinkMin: 3.5,
  /** it reappears this far from the hero at the closest, further out if the light reaches there */
  blinkNear: 1.6,
  blinkFar: 10,
  blinkWindup: 0.6,
  blinkCooldown: 5,
  /** sun remnant: a slain one bursts after this delay, its circle this share of the attack's, this strong */
  sunDelay: 0.8,
  sunDeathRadius: 2.1,
  sunDeathMult: 1.5,
  /** the burst burns other enemies too: this share of their life (bosses much less) */
  sunFoeShare: 0.35,
  sunBossShare: 0.03,
  /** fallen bearer: blows from the front within this half angle are caught by the shield */
  shieldArc: (60 * Math.PI) / 180,
  shieldTaken: 0.5,
  /** the shield charge: from this far, along a line, hitting once */
  dashMin: 3.5,
  dashMax: 8,
  dashWindup: 0.75,
  dashSpeed: 13,
  dashWidth: 1.4,
  dashMult: 1.3,
  dashRecover: 0.7,
  dashCooldown: 6,
} as const;

/** Der Erloschene, boss of act 3 (game/extinct.ts). */
export const EXTINCT = {
  /** the share of damage he takes outside the light of a lit brazier; inside it he lies open (×2, as the other bosses) */
  darkTaken: 0.4,
  /** "in the light": his edge within this much of a lit brazier – the arena's middle stays dark, he has to be lured */
  lightReach: 4,
  /** a lit arena brazier this close to his edge can be set off by the knight: a share of his life, a stun */
  primeReach: 3.2,
  blastShare: 0.07,
  blastStun: 1.6,
  blastRadius: 3.4,
  /** his summoned bearers caught in the blast lose this share of their life */
  blastFoeShare: 0.5,
  /** a brazier put out or set off stays cold this long; lit again, it gives glut but no potions */
  coldTime: 7,
  /** he drinks the lantern: glut per second within this radius (phase 3 more) */
  drainRadius: 9,
  drain: 3,
  enrageDrain: 5,
  /** the sweep: his arm drags a cone of darkness (the attack's telegraph) */
  sweepMult: 1,
  /** the gulp: a ring around him that tears glut out of the lantern and hurts */
  gulpRadius: 6,
  gulpWindup: 1.3,
  gulpGlut: 30,
  gulpMult: 0.6,
  phase2: 0.6,
  phase3: 0.3,
  /** from phase 2: he reaches for the nearest lit brazier along a line and puts it out; the line hurts */
  snuffEvery: 11,
  snuffEnrage: 8,
  snuffWindup: 1.4,
  snuffWidth: 1.6,
  snuffMult: 0.8,
  /** from phase 2 he raises bearers, at most summonMax at once; half-burnt, they are weaker than the floor's knights */
  summonCount: 2,
  summonEvery: 18,
  summonMax: 3,
  summonHp: 0.5,
  summonDmg: 0.7,
  /** phase 3, the eclipse: all braziers go out at once (cold for this long), he moves and strikes faster */
  eclipseCold: 3,
  enrageSpeed: 1.3,
  enrageCooldown: 0.5,
} as const;

