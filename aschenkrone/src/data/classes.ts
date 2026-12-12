import { HERO } from './balance';
import { SKILL_UNLOCK, type SkillId } from './skills';

// The hero's classes (KONZEPT 6.1, 6.4): base values, the skill bar and how the class lives with the light.
// Texts: `T.classes`.

export type ClassId = 'ritter' | 'weberin';
export const CLASS_IDS: readonly ClassId[] = ['ritter', 'weberin'];

export interface ClassDef {
  id: ClassId;
  hp: number;
  hpPerLevel: number;
  armor: number;
  armorPerLevel: number;
  /** skill bar: left mouse, right mouse, 1, 2, 3, space */
  bar: readonly SkillId[];
  /** Lichtmacht: damage grows with the light radius by up to this share (0: the class does not care) */
  lightPower: number;
  /** ranged class: the basic attack is a projectile, no shield arm */
  ranged: boolean;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  ritter: {
    id: 'ritter',
    hp: HERO.hp,
    hpPerLevel: HERO.hpPerLevel,
    armor: HERO.armor,
    armorPerLevel: HERO.armorPerLevel,
    bar: ['glutschlag', 'flammenwirbel', 'schildsturm', 'aschenschrei', 'glutnova', 'rolle'],
    lightPower: 0,
    ranged: false,
  },
  weberin: {
    id: 'weberin',
    hp: 100,
    hpPerLevel: 12,
    armor: 6,
    armorPerLevel: 1.5,
    bar: ['lichtnadel', 'sonnenstrahl', 'lichtsprung', 'prismenkranz', 'mittagsglut', 'rolle'],
    lightPower: 0.5,
    ranged: true,
  },
};

export const isClassId = (v: unknown): v is ClassId => typeof v === 'string' && (CLASS_IDS as readonly string[]).includes(v);

/** Skills of a class that become usable on reaching exactly this level. */
export const skillsUnlockedAt = (cls: ClassId, level: number): SkillId[] => (level > 1 ? CLASSES[cls].bar.filter((id) => SKILL_UNLOCK[id] === level) : []);

/** The class a skill belongs to (the roll belongs to both: null). */
export function classOfSkill(id: SkillId): ClassId | null {
  const owners = CLASS_IDS.filter((c) => CLASSES[c].bar.includes(id));
  return owners.length === 1 ? owners[0] : null;
}

/** The light radius at which Lichtmacht is at its lowest and how far beyond it reaches its full strength (m). */
export const LIGHT_POWER = { from: 3, span: 9 } as const;

/** Lichtmacht: damage factor from the light radius. `lp` is the share at full light (the class's, raised by talents; 0: none). */
export function lightPowerMult(lp: number, radius: number, full = false): number {
  if (lp <= 0) return 1;
  const f = full ? 1 : Math.max(0, Math.min(1, (radius - LIGHT_POWER.from) / LIGHT_POWER.span));
  return 1 + lp * f;
}
