export type SkillId =
  // the Ash Knight
  | 'glutschlag'
  | 'flammenwirbel'
  | 'schildsturm'
  | 'aschenschrei'
  | 'glutnova'
  // the Light Weaver (KONZEPT 6.4)
  | 'lichtnadel'
  | 'sonnenstrahl'
  | 'lichtsprung'
  | 'prismenkranz'
  | 'mittagsglut'
  // both
  | 'rolle';

export interface SkillDef {
  id: SkillId;
  cost: number;
  cooldown: number;
  /** Weapon damage multiplier. */
  mult: number;
  radius: number;
}

export const SKILL_IDS: readonly SkillId[] = ['glutschlag', 'flammenwirbel', 'schildsturm', 'aschenschrei', 'glutnova', 'lichtnadel', 'sonnenstrahl', 'lichtsprung', 'prismenkranz', 'mittagsglut', 'rolle'];

export const SKILLS: Record<SkillId, SkillDef> = {
  glutschlag: { id: 'glutschlag', cost: 0, cooldown: 0, mult: 1.0, radius: 0 },
  flammenwirbel: { id: 'flammenwirbel', cost: 20, cooldown: 0, mult: 1.8, radius: 3 },
  schildsturm: { id: 'schildsturm', cost: 15, cooldown: 6, mult: 1.2, radius: 1.6 },
  aschenschrei: { id: 'aschenschrei', cost: 10, cooldown: 14, mult: 0, radius: 7 },
  glutnova: { id: 'glutnova', cost: 30, cooldown: 20, mult: 0.04, radius: 6 },
  lichtnadel: { id: 'lichtnadel', cost: 0, cooldown: 0, mult: 1.0, radius: 0 },
  /** cost per second while held; damage per tick */
  sonnenstrahl: { id: 'sonnenstrahl', cost: 12, cooldown: 0, mult: 0.6, radius: 0 },
  lichtsprung: { id: 'lichtsprung', cost: 15, cooldown: 6, mult: 0, radius: 3 },
  prismenkranz: { id: 'prismenkranz', cost: 15, cooldown: 14, mult: 0.5, radius: 2 },
  mittagsglut: { id: 'mittagsglut', cost: 25, cooldown: 30, mult: 0, radius: 0 },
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
  // the Light Weaver
  needleSpeed: 20,
  needleRange: 12,
  needleRadius: 0.25,
  beamRange: 10,
  beamWidth: 0.5,
  beamTick: 0.25,
  /** walking speed while the beam is held */
  beamSlow: 0.5,
  leapRange: 8,
  leapSpeed: 26,
  /** blinded by the flash: slower and more vulnerable */
  blindTime: 2,
  blindSlow: 0.5,
  blindVuln: 0.15,
  prismTime: 8,
  prismCount: 3,
  /** turns per second */
  prismSpin: 0.6,
  noonTime: 6,
  noonStun: 2,
  noonStunBoss: 0.5,
  rollDistance: 4,
  rollDuration: 0.32,
  rollInvuln: 0.25,
  interactBrazier: 1.0,
  interactOther: 0.3,
} as const;

/** Hero level from which a skill can be used: both classes learn theirs one after another (KONZEPT 6.3, 6.4). */
export const SKILL_UNLOCK: Record<SkillId, number> = {
  glutschlag: 1,
  rolle: 1,
  flammenwirbel: 2,
  schildsturm: 4,
  aschenschrei: 6,
  glutnova: 8,
  lichtnadel: 1,
  sonnenstrahl: 2,
  lichtsprung: 4,
  prismenkranz: 6,
  mittagsglut: 8,
};

export const skillUnlocked = (id: SkillId, level: number): boolean => level >= SKILL_UNLOCK[id];

/** A timer per skill, all at zero. */
export const noCooldowns = (): Record<SkillId, number> => Object.fromEntries(SKILL_IDS.map((id) => [id, 0])) as Record<SkillId, number>;
