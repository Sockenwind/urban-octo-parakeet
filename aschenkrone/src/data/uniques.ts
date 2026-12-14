import type { UniqueDef, UniqueEffect } from '../items/types';

// The glutgeschmiedete items. Each one changes how something plays, not just a number (KONZEPT 8.4,
// ENTSCHEIDUNGEN 71). A unique only drops once its base could (`minLevel`), so act 2 bases stay in act 2.
export const UNIQUES: UniqueDef[] = [
  { id: 'vogtslaterne', base: 'ordenslaterne', slot: 'lantern' },
  { id: 'aschegang', base: 'eisenstiefel', slot: 'boots' },
  { id: 'kohlenzahn', base: 'axt', slot: 'weapon' },
  { id: 'stillerMond', base: 'silberring', slot: 'ring' },
  { id: 'grubenglocke', base: 'topfhelm', slot: 'helm' },
  { id: 'sonnensplitter', base: 'kurzschwert', slot: 'weapon' },
  { id: 'letzteWacht', base: 'kettenhemd', slot: 'chest' },
  { id: 'heiligenschein', base: 'domhelm', slot: 'helm' },
  // V10
  { id: 'glockenschlag', base: 'glockenhammer', slot: 'weapon' },
  { id: 'sonnenweg', base: 'pilgerklinge', slot: 'weapon' },
  { id: 'spiegelschild', base: 'reliquienschild', slot: 'shield' },
  { id: 'wanderfeuer', base: 'lederstiefel', slot: 'boots' },
  { id: 'durchbruch', base: 'plattenpanzer', slot: 'chest' },
  { id: 'lockruf', base: 'grubenhelm', slot: 'helm' },
  { id: 'blutglut', base: 'eisenring', slot: 'ring' },
  { id: 'notlicht', base: 'kapellenlaterne', slot: 'lantern' },
  { id: 'schattenmantel', base: 'lederwams', slot: 'chest' },
  { id: 'mittagssonne', base: 'sonnenlaterne', slot: 'lantern' },
  { id: 'kopfgeld', base: 'silberring', slot: 'ring' },
  { id: 'schattensprung', base: 'pilgerstiefel', slot: 'boots' },
  { id: 'erloschenesHerz', base: 'obsidianpanzer', slot: 'chest' },
];

/** Uniques that only drop from specific sources. */
export const BOSS_ONLY: readonly UniqueEffect[] = ['vogtslaterne', 'heiligenschein', 'erloschenesHerz'];

/** The unique each act boss always drops. */
export const BOSS_UNIQUE: Record<'grubenvogt' | 'wachsheilige' | 'erloschener', UniqueEffect> = {
  grubenvogt: 'vogtslaterne',
  wachsheilige: 'heiligenschein',
  erloschener: 'erloschenesHerz',
};

/** Numbers of the V10 uniques (the texts in i18n/deItems.ts say the same). */
export const UNIQUE_PARAMS = {
  /** glockenschlag: the basic attack hits all round, slower */
  bellSlow: 1.25,
  /** sonnenweg: a wave of glut straight ahead */
  waveLength: 7,
  waveWidth: 0.7,
  waveMult: 0.6,
  waveCost: 4,
  /** spiegelschild: a blocked blow strikes back (weapon damage share, as fire) */
  mirrorMult: 1.5,
  /** wanderfeuer: the whirl travels and hits twice */
  wanderDistance: 4,
  wanderMult: 0.7,
  wanderSecondAt: 0.85,
  /** durchbruch: the charge breaks through; each enemy on the way is hit once */
  breakMult: 0.6,
  breakKnock: 1.4,
  /** lockruf: the shout reaches further and pulls */
  lureRadius: 10,
  /** blutglut: the nova burns life instead of glut */
  bloodLife: 0.2,
  bloodGlut: 100,
  /** notlicht: potions heal less, fill the glut and loose a nova */
  lightHeal: 0.5,
  lightNovaRadius: 4,
  lightNovaMult: 1,
  /** schattenmantel */
  cloakLight: -1,
  /** mittagssonne: at Lodern everything in the light burns */
  noonDps: 0.25,
  noonEvery: 0.5,
  noonDecay: 1.5,
  /** kopfgeld */
  bountyMult: 1.3,
  bountyHeal: 0.2,
  /** schattensprung: the roll reaches twice as far, a small nova where it lands */
  leapDistance: 2,
  leapRadius: 3,
  leapMult: 0.8,
  leapCooldown: 2,
  /** erloschenesHerz: an enemy falling outside the light gives its light to the knight */
  devourGlut: 12,
  devourHeal: 0.04,
  devourLight: -1,
} as const;
