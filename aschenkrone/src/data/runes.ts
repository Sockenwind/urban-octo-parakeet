import type { SkillId } from './skills';
import { CLASSES, type ClassId } from './classes';

// Glutrunen (KONZEPT 6.3): three per skill, one of them active. They are found, not bought:
// tasks of the Chronicler, the first elite of each zone, the pit warden, now and then any elite.
// Texts: `T.runes`.

export type RuneSkill = Extract<SkillId, 'flammenwirbel' | 'schildsturm' | 'aschenschrei' | 'glutnova' | 'sonnenstrahl' | 'lichtsprung' | 'prismenkranz' | 'mittagsglut'>;
export const RUNE_SKILLS: readonly RuneSkill[] = ['flammenwirbel', 'schildsturm', 'aschenschrei', 'glutnova', 'sonnenstrahl', 'lichtsprung', 'prismenkranz', 'mittagsglut'];

/** The skills of a class that take runes, in bar order. */
export const runeSkillsOf = (cls: ClassId): RuneSkill[] => RUNE_SKILLS.filter((s) => CLASSES[cls].bar.includes(s));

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
  | 'flaechenbrand'
  // the Light Weaver (KONZEPT 6.4)
  | 'faecher'
  | 'brennglas'
  | 'nachgluehen'
  | 'blendwerk'
  | 'funkenspur'
  | 'glutsog'
  | 'splitterkranz'
  | 'spiegelglas'
  | 'glasbollwerk'
  | 'zenit'
  | 'sonnenbrand'
  | 'gnadenlicht';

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
  { id: 'faecher', skill: 'sonnenstrahl' },
  { id: 'brennglas', skill: 'sonnenstrahl' },
  { id: 'nachgluehen', skill: 'sonnenstrahl' },
  { id: 'blendwerk', skill: 'lichtsprung' },
  { id: 'funkenspur', skill: 'lichtsprung' },
  { id: 'glutsog', skill: 'lichtsprung' },
  { id: 'splitterkranz', skill: 'prismenkranz' },
  { id: 'spiegelglas', skill: 'prismenkranz' },
  { id: 'glasbollwerk', skill: 'prismenkranz' },
  { id: 'zenit', skill: 'mittagsglut' },
  { id: 'sonnenbrand', skill: 'mittagsglut' },
  { id: 'gnadenlicht', skill: 'mittagsglut' },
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
  // Sonnenstrahl
  /** Fächer: three beams spread over this angle (rad), each at this share of the damage */
  faecherSpread: 0.52,
  faecherMult: 0.55,
  /** Brennglas: only the first enemy, but harder */
  brennglasMult: 1.8,
  /** Nachglühen: burn of weapon damage per second for seconds */
  glowDps: 0.25,
  glowTime: 3,
  // Lichtsprung
  /** Blendwerk: the flash stuns instead of blinding */
  blendStun: 1,
  /** Funkenspur: burning ground along the leap */
  spurStep: 0.8,
  spurLeapDps: 0.35,
  spurLeapTime: 3,
  /** Glutsog: glut per enemy in the flash (max) */
  sogGlut: 6,
  sogMax: 30,
  // Prismenkranz
  /** Splitterkranz: every prism shoots a needle this often (s) at this share of weapon damage */
  splitterEvery: 1,
  splitterMult: 0.5,
  splitterRange: 8,
  /** Spiegelglas: reflected projectiles hit this much harder */
  spiegelMult: 2,
  /** Bollwerk aus Glas: a prism takes this share off one hit, then breaks */
  glasAbsorb: 0.6,
  // Mittagsglut
  zenitTime: 9,
  /** Sonnenbrand: enemies in the light burn (weapon damage per second) */
  sonnenbrandDps: 0.2,
  /** Gnadenlicht: share of maximum life healed per second */
  gnadeHeal: 0.03,
} as const;

export const RUNE_DROPS = {
  /** chance of an elite (after the first one of a zone) to leave a rune */
  eliteChance: 0.06,
} as const;
