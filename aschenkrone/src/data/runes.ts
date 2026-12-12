import type { SkillId } from './skills';

// Glutrunen (KONZEPT 6.3): three per skill, one of them active. They are found, not bought:
// tasks of the Chronicler, the first elite of each zone, the pit warden, now and then any elite.
// Texts: `T.runes`.

export type RuneSkill = Extract<SkillId, 'flammenwirbel' | 'schildsturm' | 'aschenschrei' | 'glutnova'>;
export const RUNE_SKILLS: readonly RuneSkill[] = ['flammenwirbel', 'schildsturm', 'aschenschrei', 'glutnova'];

export type RuneId =
  | 'sog'
  | 'feuerspur'
  | 'ascheschild'
  | 'erdstoss'
  | 'glutfaehrte'
  | 'funkenschlag'
  | 'laehmend'
  | 'glutruf'
  | 'kampfruf'
  | 'sonnenfeuer'
  | 'buendel'
  | 'flaechenbrand';

export interface RuneDef {
  id: RuneId;
  skill: RuneSkill;
}

export const RUNES: readonly RuneDef[] = [
  { id: 'sog', skill: 'flammenwirbel' },
  { id: 'feuerspur', skill: 'flammenwirbel' },
  { id: 'ascheschild', skill: 'flammenwirbel' },
  { id: 'erdstoss', skill: 'schildsturm' },
  { id: 'glutfaehrte', skill: 'schildsturm' },
  { id: 'funkenschlag', skill: 'schildsturm' },
  { id: 'laehmend', skill: 'aschenschrei' },
  { id: 'glutruf', skill: 'aschenschrei' },
  { id: 'kampfruf', skill: 'aschenschrei' },
  { id: 'sonnenfeuer', skill: 'glutnova' },
  { id: 'buendel', skill: 'glutnova' },
  { id: 'flaechenbrand', skill: 'glutnova' },
];

export const RUNE_BY_ID = Object.fromEntries(RUNES.map((r) => [r.id, r])) as Record<RuneId, RuneDef>;

export const runesOf = (skill: RuneSkill): RuneDef[] => RUNES.filter((r) => r.skill === skill);

export const RUNE_PARAMS = {
  // Flammenwirbel
  /** Sog: enemies this far beyond the radius are pulled in too */
  sogReach: 1.5,
  /** Feuerspur: burning ground (share of the whirl radius, weapon damage per second, seconds) */
  spurRadius: 0.8,
  spurDps: 0.35,
  spurTime: 3,
  /** Ascheschild: armor per enemy hit (max), seconds */
  shieldPerHit: 0.05,
  shieldMax: 0.5,
  shieldTime: 4,
  // Schildsturm
  /** Erdstoß: impact radius and damage multiplier */
  erdRadius: 3,
  erdMult: 1.5,
  /** Glutfährte: a patch of fire every this many metres */
  faehrteStep: 0.8,
  faehrteDps: 0.35,
  faehrteTime: 3,
  /** Funkenschlag: glut per enemy hit */
  funkenGlut: 8,
  // Aschenschrei
  laehmStun: 1.5,
  /** Glutruf: glut per enemy in reach (max) */
  rufGlut: 5,
  rufMax: 40,
  /** Kampfruf: more damage for seconds */
  kampfMult: 0.2,
  kampfTime: 6,
  // Glutnova
  /** Sonnenfeuer: burn of weapon damage per second for seconds */
  sonneDps: 0.25,
  sonneTime: 4,
  /** Bündel: uses only this share of the glut, each point hits harder */
  buendelShare: 0.5,
  buendelMult: 1.6,
  /** Flächenbrand: radius */
  flaecheRadius: 9,
} as const;

export const RUNE_DROPS = {
  /** chance of an elite (after the first one of a zone) to leave a rune */
  eliteChance: 0.06,
} as const;
