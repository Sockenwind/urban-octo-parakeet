import { COMBAT, GLUT } from '../data/balance';
import { mitigate } from '../combat/damage';
import { dist } from '../core/math';
import { moveCircle } from '../world/collision';
import type { Enemy } from './entities';
import type { FxKind } from './events';
import type { Game } from './game';
import { addXp } from './progression';
import { onEnemyKilled } from './lootSystem';
import { runeOnKill } from './runes';
import { KEYSTONE_PARAMS } from '../data/talents';
import { eliteTaken, onEliteDeath } from './eliteSystem';
import { rollHeroHit, type HitContext } from '../combat/damage';
import { clearLine } from '../world/pathfinding';
import { heroDamageBuff } from './runeEffects';
import { bountyKill, mirrorBlow } from './uniqueEffects';
import { knightTaken, onCoreDeath } from './coreFoes';
import { extinctDeath, extinctTaken } from './extinct';

export interface DamageOpts {
  dirX?: number;
  dirY?: number;
  knock?: number;
  burnDps?: number;
  burnT?: number;
  stun?: number;
  fire?: boolean;
  /** Direct hits cause hitstop and life leech; DoTs and hazards don't. */
  direct?: boolean;
  fx?: FxKind;
}

export function alertPack(g: Game, e: Enemy): void {
  if (e.state === 'idle') e.state = 'chase';
  if (e.packId < 0) return;
  for (const o of g.enemies) {
    if (!o.alive || o.packId !== e.packId || o.state !== 'idle') continue;
    if (dist(o.x, o.y, e.x, e.y) < 9) o.state = 'chase';
  }
}

export function damageEnemy(g: Game, e: Enemy, amount: number, crit: boolean, o: DamageOpts = {}): void {
  if (!e.alive) return;
  if (e.elite || e.warded) amount *= eliteTaken(g, e, o.direct !== false);
  if (e.def.behavior === 'knight') amount *= knightTaken(g, e, o.direct !== false);
  if (e.def.id === 'erloschener') amount *= extinctTaken(g, e);
  e.hp -= amount;
  e.hitFlash = 0.09;
  if (o.direct !== false) e.hitT = 0.14;
  const h = g.hero;
  if (o.direct !== false && h.stats.leech > 0) h.hp = Math.min(h.stats.maxHp, h.hp + amount * h.stats.leech);
  if (o.knock && e.def.knockMult > 0) {
    const l = Math.hypot(o.dirX ?? 0, o.dirY ?? 0) || 1;
    const v = o.knock * e.def.knockMult * 10;
    e.vx += ((o.dirX ?? 0) / l) * v;
    e.vy += ((o.dirY ?? 0) / l) * v;
  }
  if (o.burnDps && o.burnT) {
    e.status.burnDps = Math.max(e.status.burnDps, o.burnDps * h.stats.burnDmgMult);
    e.status.burnT = Math.max(e.status.burnT, o.burnT);
  }
  // fire softens the wax-sworn
  if (o.fire && e.def.fireSlow) e.status.slowT = Math.max(e.status.slowT, e.def.fireSlow);
  if (o.stun && e.def.behavior !== 'boss') {
    e.status.stunT = Math.max(e.status.stunT, o.stun);
    cancelAttack(g, e);
  }
  if (e.state === 'idle' && e.boss === null) alertPack(g, e);
  g.bus.emit('hit', {
    x: e.x,
    y: e.y,
    z: e.def.height * 0.6,
    amount: Math.round(amount),
    crit,
    enemyId: e.id,
    fx: o.fx ?? e.def.fx,
    fire: !!o.fire,
    dirX: o.dirX ?? 0,
    dirY: o.dirY ?? 0,
  });
  if (o.direct !== false) g.hitstop = Math.max(g.hitstop, crit ? COMBAT.hitstopCrit : COMBAT.hitstop);
  if (e.hp <= 0) killEnemy(g, e);
}

/** What a hero's hit needs to know about its target. */
export function hitContext(e: Enemy): HitContext {
  const st = e.status;
  return {
    inLight: e.inLight,
    vulnerable: st.vulnT > 0,
    exposed: !!e.boss && !e.boss.caged,
    burning: st.burnT > 0,
    stunned: st.stunT > 0,
    hpFrac: e.hp / e.maxHp,
    elite: !!e.elite || !!e.boss,
  };
}

/** Hit every enemy within radius r around (x, y). */
export function radialHit(g: Game, x: number, y: number, r: number, mult: number, knock: number, fire: boolean, burnDps = 0, burnT = 0): number {
  const s = g.hero.stats;
  const rng = g.rng.combat;
  let n = 0;
  for (const e of g.enemies) {
    if (!e.alive || dist(x, y, e.x, e.y) > r + e.def.radius) continue;
    if (!clearLine(g.map, x, y, e.x, e.y, 0)) continue;
    const roll = rollHeroHit(rng, s, mult * heroDamageBuff(g), hitContext(e), { weaponHit: false });
    damageEnemy(g, e, roll.amount, roll.crit, { dirX: e.x - x, dirY: e.y - y, knock, fire, burnDps, burnT, fx: fire ? 'fire' : undefined });
    n++;
  }
  return n;
}

export function cancelAttack(g: Game, e: Enemy): void {
  e.phase = 'none';
  e.phaseT = 0;
  if (e.telegraphId) {
    g.telegraphs = g.telegraphs.filter((t) => t.id !== e.telegraphId);
    e.telegraphId = 0;
  }
  if (e.special) {
    e.special = null;
    e.skillT = Math.max(e.skillT, 1.5);
  }
}

export function killEnemy(g: Game, e: Enemy): void {
  if (!e.alive) return;
  e.alive = false;
  e.hp = 0;
  e.state = 'dead';
  e.deadT = 0;
  cancelAttack(g, e);
  g.stats.kills++;
  addXp(g, e.xp * (g.glutState === 'finsternis' ? GLUT.darkXp : 1));
  onEnemyKilled(g, e);
  runeOnKill(g, e);
  if (g.hero.stats.keystones.has('blutrausch')) g.hero.frenzyT = KEYSTONE_PARAMS.rauschTime;
  g.bus.emit('death', { enemyId: e.id, type: e.def.id, x: e.x, y: e.y, elite: !!e.elite, fx: e.def.fx });
  onEliteDeath(g, e);
  onCoreDeath(g, e);
  bountyKill(g, e);
  if (e.boss) {
    if (e.def.id === 'erloschener') extinctDeath(g);
    g.victoryT = 3.5;
    g.hitstop = COMBAT.hitstopPhase * 2;
    g.bus.emit('shake', { amount: 0.9 });
  }
}

/**
 * Damage the hero; returns the damage actually taken. A shield may block blows and missiles; ground effects,
 * stomps, charges and falling wax get past it (`unblockable`).
 */
export function hurtHero(g: Game, raw: number, attackerLevel: number, srcX?: number, srcY?: number, unblockable = false): number {
  const h = g.hero;
  if (h.dead || h.invulnT > 0 || g.mode !== 'play') return 0;
  if (g.god) return 0;
  const s = h.stats;
  if (!unblockable && s.block > 0 && g.rng.combat.chance(s.block)) {
    g.bus.emit('heroBlock', { x: h.x, y: h.y, srcX: srcX ?? h.x, srcY: srcY ?? h.y });
    if (srcX !== undefined && srcY !== undefined) mirrorBlow(g, srcX, srcY);
    return 0;
  }
  let armorMult = 1 + (h.shoutT > 0 ? s.shoutArmor : 0) + (h.ashShieldT > 0 ? h.ashShield : 0);
  if (s.keystones.has('eiserneWacht') && h.hp < s.maxHp * KEYSTONE_PARAMS.wachtBelow) armorMult += KEYSTONE_PARAMS.wachtArmor;
  const dmg = Math.max(1, Math.round(mitigate(raw, s.armor * armorMult, attackerLevel) * s.dmgTakenMult));
  h.hp -= dmg;
  h.lastHurt = g.time;
  h.hurtFlash = 0.25;
  g.bus.emit('heroHurt', { amount: dmg, x: srcX ?? h.x, y: srcY ?? h.y });
  g.bus.emit('shake', { amount: Math.min(0.35, 0.08 + dmg / h.stats.maxHp) });
  if (h.hp <= 0 && s.keystones.has('letzteBastion') && h.bastionCd <= 0) {
    h.hp = 1;
    h.invulnT = KEYSTONE_PARAMS.bastionInvuln;
    h.bastionCd = KEYSTONE_PARAMS.bastionCooldown;
    g.bus.emit('bastion', { x: h.x, y: h.y });
  }
  if (h.hp <= 0) {
    h.hp = 0;
    h.dead = true;
    h.deadT = 0;
    h.action = null;
    h.path = [];
    g.stats.deaths++;
    g.mode = 'dead';
    g.telegraphs = [];
    g.bus.emit('heroDeath', { x: h.x, y: h.y });
  }
  return dmg;
}

/** Knock the hero off their feet: the current action breaks off, nothing can be done for `t` s. */
export function stunHero(g: Game, t: number): void {
  const h = g.hero;
  if (h.dead || h.stats.uniques.has('heiligenschein')) return;
  h.stunT = Math.max(h.stunT, t);
  h.action = null;
  g.bus.emit('heroStunned', { x: h.x, y: h.y, t });
}

/** Apply knockback velocity with collision; called every step. */
export function integrateKnockback(g: Game, e: Enemy, dt: number): void {
  if (Math.abs(e.vx) < 0.01 && Math.abs(e.vy) < 0.01) {
    e.vx = e.vy = 0;
    return;
  }
  const p = moveCircle(g.map, e.x, e.y, e.vx * dt, e.vy * dt, e.def.radius);
  e.x = p.x;
  e.y = p.y;
  const k = Math.exp(-10 * dt);
  e.vx *= k;
  e.vy *= k;
}
