import { dist } from '../core/math';
import { RUNE_PARAMS as R } from '../data/runes';
import { KEYSTONE_PARAMS } from '../data/talents';
import { SKILLS, SKILL_PARAMS } from '../data/skills';
import { lightPowerMult } from '../data/classes';
import { skillWeapon } from '../combat/damage';
import type { Enemy } from './entities';
import type { Game } from './game';
import { hasRune } from './runes';

// What the active Glutrunen (and the keystone talents tied to a skill) change about a skill.
// heroActions.ts calls these at the right moments of each action.

/** Burning ground of the hero (damages enemies standing in it). */
function fireGround(g: Game, x: number, y: number, r: number, dpsShare: number, ttl: number): void {
  const h = g.hero;
  g.hazards.push({ id: g.newId(), x, y, r, dps: skillWeapon(h.stats) * dpsShare, ttl, maxTtl: ttl, faction: 'hero', tick: 0, level: h.level });
}

/** Extra damage factor of the hero right now (Kampfruf). */
export function heroDamageBuff(g: Game): number {
  const h = g.hero;
  // Lichtmacht (Light Weaver): the brighter the lantern, the harder she hits; Mittagsglut keeps it at full strength
  return (h.rageT > 0 ? 1 + R.kampfMult : 1) * lightPowerMult(h.stats.lightPower, g.lantern, h.noonT > 0);
}

/** Attack speed factor right now (Blutrausch). */
export function heroSpeedBuff(g: Game): number {
  return g.hero.frenzyT > 0 ? 1 + KEYSTONE_PARAMS.rauschSpeed : 1;
}

// ------------------------------------------------------------ Flammenwirbel

/** Sog: drag enemies around the knight into the whirl before it hits. */
export function whirlBefore(g: Game, r: number): void {
  const h = g.hero;
  if (!hasRune(h, 'sog')) return;
  for (const e of g.enemies) {
    if (!e.alive || e.def.knockMult <= 0) continue;
    const d = dist(h.x, h.y, e.x, e.y);
    const stop = h.radius + e.def.radius + 0.3;
    if (d > r + R.sogReach + e.def.radius || d <= stop) continue;
    // knockback velocity v travels about v / 10 m (see integrateKnockback)
    const v = (d - stop) * 10;
    e.vx += ((h.x - e.x) / d) * v;
    e.vy += ((h.y - e.y) / d) * v;
  }
}

export function whirlAfter(g: Game, r: number, hits: number): void {
  const h = g.hero;
  if (hasRune(h, 'feuerspur')) fireGround(g, h.x, h.y, r * R.spurRadius, R.spurDps, R.spurTime);
  if (hasRune(h, 'ascheschild') && hits > 0) {
    h.ashShield = Math.min(R.shieldMax, hits * R.shieldPerHit);
    h.ashShieldT = R.shieldTime;
  }
}

// ------------------------------------------------------------ Schildsturm

/** Glutfährte: called while charging with the metres moved this step. */
export function chargeTrail(g: Game, moved: number): void {
  const h = g.hero;
  const a = h.action;
  if (!a || !hasRune(h, 'glutfaehrte')) return;
  a.trail = (a.trail ?? 0) + moved;
  if (a.trail < R.faehrteStep) return;
  a.trail = 0;
  fireGround(g, h.x, h.y, 0.9, R.faehrteDps, R.faehrteTime);
}

export function chargeImpact(g: Game): { radius: number; mult: number } {
  const erd = hasRune(g.hero, 'erdstoss');
  return { radius: erd ? R.erdRadius : SKILLS.schildsturm.radius, mult: erd ? R.erdMult : 1 };
}

export function chargeAfter(g: Game, hits: number): void {
  const h = g.hero;
  if (hasRune(h, 'funkenschlag') && hits > 0) h.glut = Math.min(h.stats.glutMax, h.glut + hits * R.funkenGlut);
}

// ------------------------------------------------------------ Aschenschrei

export function shoutEnemy(g: Game, e: Enemy): void {
  if (hasRune(g.hero, 'laehmend') && e.def.behavior !== 'boss') e.status.stunT = Math.max(e.status.stunT, R.laehmStun);
}

export function shoutAfter(g: Game, n: number): void {
  const h = g.hero;
  if (hasRune(h, 'glutruf')) h.glut = Math.min(h.stats.glutMax, h.glut + Math.min(R.rufMax, n * R.rufGlut));
  if (hasRune(h, 'kampfruf')) h.rageT = R.kampfTime;
}

// ------------------------------------------------------------ Glutnova

/** How much glut the nova burns (Bündel: only part of it). */
export function novaUse(g: Game): number {
  const h = g.hero;
  return hasRune(h, 'buendel') ? Math.max(SKILL_PARAMS.novaMin, h.glut * R.buendelShare) : h.glut;
}

export function novaShape(g: Game, r: number): { radius: number; perGlut: number; burnDps: number; burnT: number } {
  const h = g.hero;
  const s = h.stats;
  return {
    radius: hasRune(h, 'flaechenbrand') ? R.flaecheRadius : r,
    perGlut: s.novaMult * (hasRune(h, 'buendel') ? R.buendelMult : 1),
    burnDps: hasRune(h, 'sonnenfeuer') ? skillWeapon(s) * R.sonneDps : 0,
    burnT: hasRune(h, 'sonnenfeuer') ? R.sonneTime * s.burnDurMult : 0,
  };
}

/** Aschenphönix: part of the glut comes back and the knight heals. */
export function novaAfter(g: Game, used: number): void {
  const h = g.hero;
  const s = h.stats;
  if (!s.keystones.has('aschenphoenix')) return;
  h.glut = Math.min(s.glutMax, h.glut + used * KEYSTONE_PARAMS.phoenixGlut);
  h.hp = Math.min(s.maxHp, h.hp + s.maxHp * KEYSTONE_PARAMS.phoenixHeal);
}
