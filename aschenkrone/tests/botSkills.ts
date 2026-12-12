import type { ClassId } from '../src/data/classes';
import { SKILL_PARAMS, skillUnlocked, type SkillId } from '../src/data/skills';
import type { TalentId } from '../src/data/talents';
import type { Enemy } from '../src/game/entities';
import type { Game } from '../src/game/game';
import { clearShot } from '../src/world/pathfinding';

// How the balancing bot plays each class: which talents it learns and when it uses its skills.

/** Talent plans: damage first, then life, then a keystone (repeated ids = ranks; tried in order at every level-up). */
export const TALENT_PLAN: Record<ClassId, TalentId[]> = {
  ritter: ['wucht', 'zaeheHaut', 'wucht', 'zaeheHaut', 'wucht', 'raserei', 'raserei', 'raserei', 'blutdurst', 'blutdurst', 'blutdurst', 'todesstoss', 'zaeheHaut', 'eisenhaut', 'eisenhaut', 'eisenhaut', 'falkenauge', 'falkenauge', 'falkenauge'],
  weberin: ['sammellinse', 'glashaut', 'sammellinse', 'glashaut', 'sammellinse', 'durchschlag', 'scharfblick', 'scharfblick', 'glutlinse', 'glutlinse', 'glutlinse', 'lichtbuendel', 'glashaut', 'salzpanzer', 'salzpanzer', 'salzpanzer', 'scharfblick', 'grelle', 'grelle'],
};

const can = (h: Game['hero'], id: SkillId) => skillUnlocked(id, h.level);

/** The knight's skills when an enemy is close. */
function knightSkills(g: Game, target: Enemy, bd: number): void {
  const h = g.hero;
  if (bd >= 4) return;
  if (h.glut > 60 && can(h, 'flammenwirbel')) g.queueSkill('flammenwirbel', h.x, h.y, target.id);
  if (h.glut > 85 && h.cooldowns.glutnova <= 0 && can(h, 'glutnova')) g.queueSkill('glutnova', h.x, h.y, target.id);
  if (h.cooldowns.aschenschrei <= 0 && h.glut > 30 && can(h, 'aschenschrei')) g.queueSkill('aschenschrei', h.x, h.y, target.id);
}

/**
 * The weaver keeps her needles going, burns the beam in bursts while glut is plentiful, raises the prisms
 * and calls Mittagsglut when a crowd closes in, and leaps away when something reaches her.
 */
function weaverSkills(g: Game, target: Enemy, bd: number): void {
  const h = g.hero;
  const d = Math.hypot(target.x - h.x, target.y - h.y);
  let near = 0;
  for (const e of g.enemies) if (e.alive && Math.hypot(e.x - h.x, e.y - h.y) < 5) near++;
  // the beam: on above 45 glut, off below 20 (or without a target in range and in sight)
  const beamOk = can(h, 'sonnenstrahl') && d < SKILL_PARAMS.beamRange + target.def.radius * 0.8 && bd < 12 && clearShot(g.map, h.x, h.y, target.x, target.y);
  h.beam = beamOk && (h.beamOn ? h.glut > 20 : h.glut > 45);
  h.beamX = target.x;
  h.beamY = target.y;
  if (bd >= 10) return;
  if (near >= 2 && h.cooldowns.prismenkranz <= 0 && h.glut > 25 && can(h, 'prismenkranz')) g.queueSkill('prismenkranz', h.x, h.y, target.id);
  if ((near >= 4 || (target.boss?.awake && d < 8)) && h.cooldowns.mittagsglut <= 0 && h.glut > 30 && can(h, 'mittagsglut')) g.queueSkill('mittagsglut', h.x, h.y, target.id);
  if (d < 2.2 && h.cooldowns.lichtsprung <= 0 && h.glut > 20 && can(h, 'lichtsprung')) {
    // away from the enemy; the leap stops at walls
    const l = d || 1;
    g.queueSkill('lichtsprung', h.x - ((target.x - h.x) / l) * 7, h.y - ((target.y - h.y) / l) * 7, 0);
  }
}

export function botSkills(g: Game, target: Enemy | null, bd: number): void {
  if (!target) {
    g.hero.beam = false;
    return;
  }
  if (g.hero.cls === 'weberin') weaverSkills(g, target, bd);
  else knightSkills(g, target, bd);
}
