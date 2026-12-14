import { dist } from '../core/math';
import { SKILL_PARAMS } from '../data/skills';
import { UNIQUE_PARAMS as U } from '../data/uniques';
import { rollHeroHit, skillWeapon } from '../combat/damage';
import { circleFree } from '../world/collision';
import { clearLine } from '../world/pathfinding';
import type { UniqueEffect } from '../items/types';
import type { Enemy, HeroAction } from './entities';
import type { Game } from './game';
import { damageEnemy, hitContext, radialHit } from './combat';
import { heroDamageBuff } from './runeEffects';

// What the glutgeschmiedete items of V10 change about the knight's skills (ENTSCHEIDUNGEN 71). heroActions.ts,
// combat.ts, enemySystem.ts and glutSystem.ts call these at the right moments; without the item each does nothing.
// (Glockenschlag, Schattenmantel and the light and decay of Mittagssonne are plain numbers in items/stats.ts.)

const has = (g: Game, id: UniqueEffect) => g.hero.stats.uniques.has(id);

// ------------------------------------------------------------ Glutschlag

/** Glockenschlag: the blow went all round. Sonnenweg: a wave of glut runs straight ahead from the swing. */
export function afterSwing(g: Game): void {
  const h = g.hero;
  const s = h.stats;
  if (s.coneDeg >= 360) g.bus.emit('ringSwing', { x: h.x, y: h.y, radius: s.reach });
  if (!has(g, 'sonnenweg') || h.glut < U.waveCost) return;
  h.glut -= U.waveCost;
  const fx = Math.sin(h.facing);
  const fy = Math.cos(h.facing);
  // the wave runs until the first wall
  let len = 0;
  while (len < U.waveLength && circleFree(g.map, h.x + fx * (len + 0.5), h.y + fy * (len + 0.5), 0.15)) len += 0.5;
  for (const e of g.enemies) {
    if (!e.alive || e.state === 'spawn') continue;
    const dx = e.x - h.x;
    const dy = e.y - h.y;
    const along = dx * fx + dy * fy;
    if (along < 0 || along > len + e.def.radius || Math.abs(dx * fy - dy * fx) > U.waveWidth + e.def.radius) continue;
    const roll = rollHeroHit(g.rng.combat, s, U.waveMult * heroDamageBuff(g), hitContext(e), { weaponHit: true, basic: true });
    damageEnemy(g, e, roll.amount, roll.crit, { dirX: fx, dirY: fy, knock: 0.3, fire: true, fx: 'fire' });
  }
  g.bus.emit('glutWave', { x: h.x, y: h.y, facing: h.facing, length: len });
}

// ------------------------------------------------------------ Flammenwirbel

/** Wanderfeuer: how far the whirl carries the knight towards (tx, ty). */
export function whirlTravel(g: Game, tx: number, ty: number): number {
  const h = g.hero;
  return has(g, 'wanderfeuer') ? Math.min(U.wanderDistance, dist(h.x, h.y, tx, ty)) : 0;
}

/** Damage factor of each whirl hit (Wanderfeuer hits twice, each weaker). */
export function whirlShare(g: Game): number {
  return has(g, 'wanderfeuer') ? U.wanderMult : 1;
}

/** Wanderfeuer, every step of the whirl: glide on, and strike a second time near the end. */
export function whirlStep(g: Game, a: HeroAction, dt: number): void {
  const h = g.hero;
  if (!has(g, 'wanderfeuer')) return;
  if (a.data > 0) {
    const step = Math.min(a.data, (U.wanderDistance / a.dur) * dt * 1.4);
    const nx = h.x + Math.sin(h.facing) * step;
    const ny = h.y + Math.cos(h.facing) * step;
    if (circleFree(g.map, nx, ny, h.radius)) {
      h.stride += step;
      h.x = nx;
      h.y = ny;
      a.data -= step;
    } else a.data = 0;
  }
  if (a.fired && !a.again && a.t / a.dur >= U.wanderSecondAt) {
    a.again = true;
    const s = h.stats;
    const r = s.whirlRadius;
    const burnT = SKILL_PARAMS.whirlBurnTime;
    radialHit(g, h.x, h.y, r, s.whirlMult * U.wanderMult, 0.7, true, (skillWeapon(s) * 0.4) / burnT, burnT * s.burnDurMult);
    g.bus.emit('whirl', { x: h.x, y: h.y, radius: r });
  }
}

// ------------------------------------------------------------ Schildsturm

/**
 * Durchbruch: the charge goes through `e` instead of stopping – it is hit once and flung aside. False when the
 * charge stops at `e` as usual (without the item, and always at a boss).
 */
export function breakThrough(g: Game, e: Enemy, a: HeroAction): boolean {
  if (!has(g, 'durchbruch') || e.boss) return false;
  a.mark ??= g.newId();
  if (e.breakMark === a.mark) return true;
  e.breakMark = a.mark;
  const h = g.hero;
  const s = h.stats;
  // to the side the enemy already stands on
  const rx = Math.cos(h.facing);
  const ry = -Math.sin(h.facing);
  const side = (e.x - h.x) * rx + (e.y - h.y) * ry >= 0 ? 1 : -1;
  const roll = rollHeroHit(g.rng.combat, s, U.breakMult * heroDamageBuff(g), hitContext(e), { weaponHit: true });
  damageEnemy(g, e, roll.amount, roll.crit, { dirX: rx * side, dirY: ry * side, knock: U.breakKnock, stun: s.chargeStun, fire: roll.fire });
  return true;
}

// ------------------------------------------------------------ Aschenschrei

/** Lockruf: the shout's reach. */
export function shoutRadius(g: Game, r: number): number {
  return has(g, 'lockruf') ? U.lureRadius : r;
}

/** Lockruf: drag an enemy the shout reached to the knight. */
export function lure(g: Game, e: Enemy): void {
  const h = g.hero;
  if (!has(g, 'lockruf') || e.def.knockMult <= 0 || e.boss || !clearLine(g.map, e.x, e.y, h.x, h.y, 0)) return;
  const d = dist(h.x, h.y, e.x, e.y);
  const stop = h.radius + e.def.radius + 0.4;
  if (d <= stop) return;
  // knockback velocity v travels about v / 10 m (see integrateKnockback)
  const v = (d - stop) * 10;
  e.vx += ((h.x - e.x) / d) * v;
  e.vy += ((h.y - e.y) / d) * v;
}

export function afterShout(g: Game, r: number): void {
  const h = g.hero;
  if (has(g, 'lockruf')) g.bus.emit('lure', { x: h.x, y: h.y, radius: r });
}

// ------------------------------------------------------------ Glutnova

/** Blutglut: the nova is paid with life. Returns the glut it counts as, 0 if it cannot be paid, -1 without the ring. */
export function bloodNova(g: Game): number {
  const h = g.hero;
  if (!has(g, 'blutglut')) return -1;
  const price = Math.round(h.stats.maxHp * U.bloodLife);
  if (h.hp <= price) return 0;
  h.hp -= price;
  h.hurtFlash = 0.25;
  g.bus.emit('heroHurt', { amount: price, x: h.x, y: h.y });
  return U.bloodGlut;
}

// ------------------------------------------------------------ Ausweichrolle

/** Schattensprung: how much further the roll reaches (its longer cooldown is in items/stats.ts). */
export function rollReach(g: Game): number {
  return has(g, 'schattensprung') ? U.leapDistance : 1;
}

/** Schattensprung: a small nova where the roll lands. */
export function rollLanding(g: Game): void {
  const h = g.hero;
  if (!has(g, 'schattensprung')) return;
  radialHit(g, h.x, h.y, U.leapRadius, U.leapMult, 0.8, true);
  g.bus.emit('nova', { x: h.x, y: h.y, radius: U.leapRadius, power: 0.3 });
}

// ------------------------------------------------------------ Tränke

/** Heddas Notlicht: how much of a potion's healing is left. */
export function potionShare(g: Game): number {
  return has(g, 'notlicht') ? U.lightHeal : 1;
}

/** Heddas Notlicht: the potion fills the glut and looses a nova. */
export function afterPotion(g: Game): void {
  const h = g.hero;
  if (!has(g, 'notlicht')) return;
  h.glut = h.stats.glutMax;
  radialHit(g, h.x, h.y, U.lightNovaRadius, U.lightNovaMult, 1, true);
  g.bus.emit('nova', { x: h.x, y: h.y, radius: U.lightNovaRadius, power: 0.5 });
}

// ------------------------------------------------------------ Block, Licht, Tod

/** Spiegel der Kathedrale: a blocked melee blow from (srcX, srcY) strikes back at its attacker. */
export function mirrorBlow(g: Game, srcX: number, srcY: number): void {
  if (!has(g, 'spiegelschild')) return;
  const h = g.hero;
  // melee blows come from the attacker's own position; missiles and ground effects have no one to strike back at
  const e = g.enemies.find((o) => o.alive && Math.abs(o.x - srcX) < 0.01 && Math.abs(o.y - srcY) < 0.01);
  if (!e) return;
  const roll = rollHeroHit(g.rng.combat, h.stats, U.mirrorMult, hitContext(e), { basic: true });
  damageEnemy(g, e, roll.amount, roll.crit, { dirX: e.x - h.x, dirY: e.y - h.y, knock: 0.6, fire: true, fx: 'fire' });
  g.bus.emit('mirror', { x: h.x, y: h.y, tx: e.x, ty: e.y });
}

/** Mittagssonne: at Lodern every enemy in the lantern's light burns. */
export function noonBurn(g: Game, dt: number): void {
  const h = g.hero;
  if (!has(g, 'mittagssonne') || g.glutState !== 'lodern' || g.mode !== 'play' || h.dead) return;
  h.noonT -= dt;
  if (h.noonT > 0) return;
  h.noonT = U.noonEvery;
  const dps = skillWeapon(h.stats) * U.noonDps * h.stats.burnDmgMult;
  for (const e of g.enemies) {
    if (!e.alive || e.state === 'spawn' || dist(e.x, e.y, h.x, h.y) > g.lantern) continue;
    e.status.burnDps = Math.max(e.status.burnDps, dps);
    e.status.burnT = Math.max(e.status.burnT, U.noonEvery + 0.6);
  }
}

/** Kopfgeldring: a fallen elite fills the glut and heals. Herz des Erloschenen: one falling in the dark gives its light. */
export function bountyKill(g: Game, e: Enemy): void {
  const h = g.hero;
  if (h.dead) return;
  if (!e.inLight && has(g, 'erloschenesHerz')) {
    h.glut = Math.min(h.stats.glutMax, h.glut + U.devourGlut);
    h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * U.devourHeal);
    g.bus.emit('devour', { x: e.x, y: e.y, tx: h.x, ty: h.y });
  }
  if (!e.elite || !has(g, 'kopfgeld')) return;
  h.glut = h.stats.glutMax;
  h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * U.bountyHeal);
  g.bus.emit('bounty', { x: h.x, y: h.y });
}
