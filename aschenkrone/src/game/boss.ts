import { angleTo, approachAngle, dist, distToSegment, inCone } from '../core/math';
import { COMBAT } from '../data/balance';
import { BOSS, ENEMIES, type EnemyTypeId } from '../data/enemies';
import { T } from '../i18n/de';
import { moveCircle } from '../world/collision';
import type { BossMove, Enemy } from './entities';
import type { Game } from './game';
import { hurtHero } from './combat';
import { chase } from './enemySystem';

export function insideArena(g: Game, x: number, y: number): boolean {
  const a = g.layout.arena;
  if (!a) return false;
  return x >= a.x + 0.5 && x <= a.x + a.w - 0.5 && y >= a.y + 1.5 && y <= a.y + a.h;
}

/** Raise `count` helpers around the boss at his level; `hp` and `dmg` scale them (the core's bearers are weaker). */
export function summon(g: Game, e: Enemy, type: EnemyTypeId = 'aschling', count: number = BOSS.summonCount, hp = 1, dmg = 1): void {
  for (let i = 0; i < count; i++) {
    const p = g.findSpawnPos(e.x, e.y, 2.5, 6, ENEMIES[type].radius);
    if (!p) continue;
    const s = g.spawnEnemy(type, p.x, p.y, e.level);
    s.hp = s.maxHp = Math.round(s.maxHp * hp);
    s.dmg *= dmg;
    s.state = 'spawn';
    s.spawnT = 0.7;
    s.packId = -1;
    g.bus.emit('shadowSpawn', { x: p.x, y: p.y });
  }
}

export function addTelegraph(g: Game, e: Enemy, shape: 'circle' | 'cone' | 'line', size: number, width: number, dur: number): void {
  const id = g.newId();
  g.telegraphs.push({ id, shape, x: e.x, y: e.y, angle: e.facing, size, width, t: 0, dur, ownerId: e.id });
  e.telegraphId = id;
}

export function clearTelegraph(g: Game, e: Enemy): void {
  if (!e.telegraphId) return;
  g.telegraphs = g.telegraphs.filter((t) => t.id !== e.telegraphId);
  e.telegraphId = 0;
}

function begin(g: Game, e: Enemy, move: BossMove): void {
  const b = e.boss!;
  const h = g.hero;
  b.move = move;
  e.phase = 'windup';
  e.phaseT = 0;
  e.facing = angleTo(e.x, e.y, h.x, h.y);
  if (move === 'hammer') addTelegraph(g, e, 'cone', e.def.attack.telegraph!.size, (e.def.attack.telegraph!.width * Math.PI) / 180, e.def.attack.windup);
  else if (move === 'stomp') addTelegraph(g, e, 'circle', BOSS.stompRadius, 0, BOSS.stompWindup);
  else if (move === 'charge') addTelegraph(g, e, 'line', BOSS.chargeLength, BOSS.chargeWidth, BOSS.chargeWindup);
  g.bus.emit('enemyAttack', { enemyId: e.id, type: e.def.id, x: e.x, y: e.y });
}

/** The hero steps into the arena: the boss wakes and the arena braziers flare up. */
export function wakeBoss(g: Game, e: Enemy, text: string): void {
  const h = g.hero;
  if (h.dead || g.mode !== 'play' || !insideArena(g, h.x, h.y)) return;
  e.boss!.awake = true;
  e.state = 'chase';
  e.cooldown = 1.2;
  for (const o of g.objects)
    if (o.arena && !o.active) {
      o.active = true;
      o.t = 0;
      g.bus.emit('brazierLit', { id: o.id, x: o.x, y: o.y, arena: true });
    }
  g.bus.emit('bossWake', {});
  g.bus.emit('message', { text, kind: 'big' });
  g.bus.emit('shake', { amount: 0.4 });
}

export function arenaBraziersOut(g: Game): void {
  for (const o of g.objects)
    if (o.arena && o.active) {
      o.active = false;
      g.bus.emit('brazierOut', { id: o.id });
    }
}

function windupOf(move: BossMove): number {
  return move === 'stomp' ? BOSS.stompWindup : move === 'charge' ? BOSS.chargeWindup : 1.0;
}

export function updateBoss(g: Game, e: Enemy, dt: number): void {
  const b = e.boss!;
  const h = g.hero;
  if (!b.awake) {
    wakeBoss(g, e, T.bossWake);
    return;
  }
  if (h.dead || g.mode !== 'play') {
    clearTelegraph(g, e);
    e.phase = 'none';
    return;
  }

  // phase transitions
  const ratio = e.hp / e.maxHp;
  if (b.phase === 1 && ratio < BOSS.phase2) {
    b.phase = 2;
    clearTelegraph(g, e);
    e.phase = 'none';
    g.hitstop = COMBAT.hitstopPhase;
    arenaBraziersOut(g);
    summon(g, e);
    b.summonsLeft = 1;
    b.summonT = BOSS.summonDelay;
    g.bus.emit('bossPhase', { phase: 2 });
    g.bus.emit('message', { text: T.bossPhase2, kind: 'big' });
    g.bus.emit('shake', { amount: 0.5 });
  } else if (b.phase === 2 && ratio < BOSS.phase3) {
    b.phase = 3;
    b.caged = false;
    clearTelegraph(g, e);
    e.phase = 'none';
    e.speed = BOSS.enrageSpeed;
    g.hitstop = COMBAT.hitstopPhase;
    g.bus.emit('bossPhase', { phase: 3 });
    g.bus.emit('message', { text: T.bossPhase3, kind: 'big' });
    g.bus.emit('shake', { amount: 0.6 });
  }
  if (b.summonsLeft > 0) {
    b.summonT -= dt;
    if (b.summonT <= 0) {
      b.summonsLeft--;
      summon(g, e);
    }
  }

  const d = dist(e.x, e.y, h.x, h.y);
  if (e.phase === 'none') {
    e.cooldown -= dt;
    if (e.cooldown <= 0) {
      const r = g.rng.ai.next();
      if (b.phase === 3 && d > 5 && r < 0.55) return begin(g, e, 'charge');
      if (d < 4.4) return begin(g, e, r < 0.62 ? 'hammer' : 'stomp');
      if (d < 6 && r < 0.3) return begin(g, e, 'stomp');
    }
    if (d > 3.2) chase(g, e, e.speed, dt);
    else e.facing = approachAngle(e.facing, angleTo(e.x, e.y, h.x, h.y), 3 * dt);
    return;
  }

  e.phaseT += dt;
  if (e.phase === 'windup') {
    if (e.phaseT >= windupOf(b.move)) {
      clearTelegraph(g, e);
      e.phase = 'strike';
      e.phaseT = 0;
      if (b.move === 'hammer') {
        const t = e.def.attack.telegraph!;
        if (inCone(e.x, e.y, e.facing, ((t.width / 2) * Math.PI) / 180, t.size, h.x, h.y, h.radius)) hurtHero(g, e.dmg, e.level, e.x, e.y);
        g.bus.emit('bossStomp', { x: e.x + Math.sin(e.facing) * 2.6, y: e.y + Math.cos(e.facing) * 2.6, radius: 2 });
        g.bus.emit('shake', { amount: 0.45 });
      } else if (b.move === 'stomp') {
        if (d <= BOSS.stompRadius + h.radius) hurtHero(g, e.dmg * BOSS.stompMult, e.level, e.x, e.y, true);
        g.bus.emit('bossStomp', { x: e.x, y: e.y, radius: BOSS.stompRadius });
        g.bus.emit('shake', { amount: 0.55 });
      } else if (b.move === 'charge') {
        b.chargeDirX = Math.sin(e.facing);
        b.chargeDirY = Math.cos(e.facing);
        b.chargeLeft = BOSS.chargeLength;
      }
    }
    return;
  }
  if (e.phase === 'strike') {
    if (b.move === 'charge' && b.chargeLeft > 0) {
      const step = Math.min(b.chargeLeft, BOSS.chargeSpeed * dt);
      const sx = e.x;
      const sy = e.y;
      const p = moveCircle(g.map, e.x, e.y, b.chargeDirX * step, b.chargeDirY * step, e.def.radius);
      e.x = p.x;
      e.y = p.y;
      e.stride += step;
      e.moving = true;
      b.chargeLeft -= step;
      if (distToSegment(h.x, h.y, sx, sy, e.x, e.y) < e.def.radius + h.radius + 0.2 && e.phaseT < 5) {
        if (hurtHero(g, e.dmg * BOSS.chargeMult, e.level, e.x, e.y, true) > 0) e.phaseT = 5;
      }
      if (dist(sx, sy, e.x, e.y) < step * 0.4) {
        b.chargeLeft = 0;
        g.bus.emit('bossStomp', { x: e.x, y: e.y, radius: 2.5 });
        g.bus.emit('shake', { amount: 0.5 });
      }
      return;
    }
    if (e.phaseT >= 0.12 || b.move === 'charge') {
      e.phase = 'recover';
      e.phaseT = 0;
    }
    return;
  }
  if (e.phase === 'recover') {
    const rec = b.move === 'charge' ? 1.1 : e.def.attack.recover;
    if (e.phaseT >= rec) {
      e.phase = 'none';
      e.phaseT = 0;
      e.cooldown = (b.phase === 3 ? 0.45 : 0.8) * g.rng.ai.range(0.8, 1.3);
    }
  }
}
