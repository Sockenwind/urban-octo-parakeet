import type { EnemyDef } from './enemies';

// Act 3, the core (floors 13–16, enemy levels 18–21): values at level 1 like the others, so they scale the same
// way. Their special moves read the numbers below (game/coreFoes.ts).

export type CoreEnemyId = 'leerenwandler' | 'sonnenrest' | 'gefallener';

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
