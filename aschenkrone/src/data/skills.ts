export type SkillId = 'glutschlag' | 'flammenwirbel' | 'schildsturm' | 'aschenschrei' | 'glutnova' | 'rolle';

export interface SkillDef {
  id: SkillId;
  cost: number;
  cooldown: number;
  /** Weapon damage multiplier. */
  mult: number;
  radius: number;
}

export const SKILLS: Record<SkillId, SkillDef> = {
  glutschlag: { id: 'glutschlag', cost: 0, cooldown: 0, mult: 1.0, radius: 0 },
  flammenwirbel: { id: 'flammenwirbel', cost: 20, cooldown: 0, mult: 1.8, radius: 3 },
  schildsturm: { id: 'schildsturm', cost: 15, cooldown: 6, mult: 1.2, radius: 1.6 },
  aschenschrei: { id: 'aschenschrei', cost: 10, cooldown: 14, mult: 0, radius: 7 },
  glutnova: { id: 'glutnova', cost: 30, cooldown: 20, mult: 0.04, radius: 6 },
  rolle: { id: 'rolle', cost: 0, cooldown: 3, mult: 0, radius: 0 },
};

export const SKILL_PARAMS = {
  /**
   * Skills hit with the weapon's damage per second times this swing time (s): a slow two-hander hits harder
   * with every swing, but its skills only as hard as its damage per second (ENTSCHEIDUNGEN 65).
   */
  skillSwing: 0.7,
  whirlBurnMult: 0.4,
  whirlBurnTime: 3,
  whirlDuration: 0.5,
  chargeRange: 8,
  chargeSpeed: 18,
  chargeStun: 1,
  shoutVuln: 6,
  shoutArmor: 0.2,
  shoutArmorTime: 6,
  shoutDuration: 0.45,
  novaDuration: 0.7,
  novaMin: 30,
  rollDistance: 4,
  rollDuration: 0.32,
  rollInvuln: 0.25,
  interactBrazier: 1.0,
  interactOther: 0.3,
} as const;

/** Order on the skill bar. */
export const SKILL_BAR: SkillId[] = ['glutschlag', 'flammenwirbel', 'schildsturm', 'aschenschrei', 'glutnova', 'rolle'];

/** Hero level from which a skill can be used: the knight learns them one after another (KONZEPT 6.3). */
export const SKILL_UNLOCK: Record<SkillId, number> = { glutschlag: 1, rolle: 1, flammenwirbel: 2, schildsturm: 4, aschenschrei: 6, glutnova: 8 };

export const skillUnlocked = (id: SkillId, level: number): boolean => level >= SKILL_UNLOCK[id];

/** Skills that become usable on reaching exactly this level. */
export const skillsUnlockedAt = (level: number): SkillId[] => (level > 1 ? SKILL_BAR.filter((id) => SKILL_UNLOCK[id] === level) : []);
