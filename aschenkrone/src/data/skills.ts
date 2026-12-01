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
