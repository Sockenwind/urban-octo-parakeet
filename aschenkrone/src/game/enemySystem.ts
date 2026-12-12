import { KEYSTONE_PARAMS } from '../data/talents';
import { SKILL_PARAMS } from '../data/skills';
import { angleDiff, angleTo, approachAngle, dist, inCone } from '../core/math';
import { GLUT } from '../data/balance';
import type { AttackDef } from '../data/enemies';
import { circleFree, moveCircle } from '../world/collision';
import { clearLine } from '../world/pathfinding';
import type { Enemy } from './entities';
import type { Game } from './game';
import { alertPack, cancelAttack, damageEnemy, hurtHero, integrateKnockback, stunHero } from './combat';
import { updateBoss } from './boss';
import { updateSaint } from './saint';

export function updateEnemies(g: Game, dt: number): void {
  for (const e of g.enemies) {
    if (!e.alive) {
      e.deadT += dt;
      continue;
    }
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.hitT = Math.max(0, e.hitT - dt);
    e.status.vulnT = Math.max(0, e.status.vulnT - dt);
    e.status.slowT = Math.max(0, e.status.slowT - dt);
    e.status.dazzleT = Math.max(0, e.status.dazzleT - dt);
    e.moving = false;
    // burning
    if (e.status.burnT > 0) {
      e.status.burnT -= dt;
      const before = Math.floor(e.status.burnT * 2);
      if (Math.floor((e.status.burnT + dt) * 2) !== before || e.status.burnT <= 0) {
        damageEnemy(g, e, Math.max(1, Math.round(e.status.burnDps * 0.5)), false, { direct: false, fire: true, fx: 'fire' });
        if (!e.alive) continue;
      }
      if (e.status.burnT <= 0) e.status.burnDps = 0;
    }
    integrateKnockback(g, e, dt);
    if (e.status.stunT > 0) {
      e.status.stunT -= dt;
      continue;
    }
    if (e.boss) {
      if (e.def.id === 'wachsheilige') updateSaint(g, e, dt);
      else updateBoss(g, e, dt);
      continue;
    }
    if (e.state === 'spawn') {
      e.spawnT -= dt;
      if (e.spawnT <= 0) e.state = 'chase';
      continue;
    }
    eliteEffects(g, e, dt);
    if (e.def.behavior === 'shadow') shadowLight(g, e, dt);
    if (!e.alive) continue;
    const h = g.hero;
    const d = dist(e.x, e.y, h.x, h.y);
    if (e.state === 'idle') {
      if (!h.dead && g.mode === 'play' && d < e.def.aggro && (d < 3 || clearLine(g.map, e.x, e.y, h.x, h.y, 0))) alertPack(g, e);
      else wander(g, e, dt);
      continue;
    }
    if (h.dead || g.mode !== 'play') {
      cancelAttack(g, e);
      continue;
    }
    if (e.phase !== 'none') {
      progressAttack(g, e, dt, e.def.attack);
      continue;
    }
    e.cooldown -= dt;
    if (e.def.behavior === 'ranged') rangedAI(g, e, d, dt);
    else meleeAI(g, e, d, dt);
  }
  separate(g);
}

function wander(g: Game, e: Enemy, dt: number): void {
  e.wanderT -= dt;
  if (e.wanderT > 0) return;
  if (e.wanderT < -1.2) {
    e.wanderT = g.rng.ai.range(2, 6);
    return;
  }
  const tx = e.homeX + Math.sin(e.id * 1.7 + g.time * 0.1) * 1.5;
  const ty = e.homeY + Math.cos(e.id * 2.3 + g.time * 0.1) * 1.5;
  if (dist(e.x, e.y, tx, ty) > 0.3) moveEnemy(g, e, tx - e.x, ty - e.y, e.speed * 0.3, dt);
}

export function moveEnemy(g: Game, e: Enemy, dx: number, dy: number, speed: number, dt: number): void {
  const l = Math.hypot(dx, dy);
  if (l < 1e-4) return;
  const step = speed * dt * (e.status.slowT > 0 ? 0.5 : 1) * (e.status.dazzleT > 0 ? SKILL_PARAMS.blindSlow : 1);
  const p = moveCircle(g.map, e.x, e.y, (dx / l) * step, (dy / l) * step, e.def.radius);
  e.stride += dist(e.x, e.y, p.x, p.y);
  e.x = p.x;
  e.y = p.y;
  e.facing = approachAngle(e.facing, Math.atan2(dx, dy), 10 * dt);
  e.moving = true;
}

/** Move towards the hero: direct when in sight and close, otherwise along the flow field. */
export function chase(g: Game, e: Enemy, speed: number, dt: number): void {
  const h = g.hero;
  const d = dist(e.x, e.y, h.x, h.y);
  if (d < 6 && clearLine(g.map, e.x, e.y, h.x, h.y, e.def.radius * 0.8)) {
    moveEnemy(g, e, h.x - e.x, h.y - e.y, speed, dt);
    return;
  }
  const dir = g.flow.dirAt(e.x, e.y);
  if (dir) moveEnemy(g, e, dir.x, dir.y, speed, dt);
  else if (d < 12) moveEnemy(g, e, h.x - e.x, h.y - e.y, speed, dt);
}

function meleeAI(g: Game, e: Enemy, d: number, dt: number): void {
  const h = g.hero;
  const a = e.def.attack;
  if (d <= a.range + h.radius + e.def.radius * 0.4) {
    e.facing = approachAngle(e.facing, angleTo(e.x, e.y, h.x, h.y), 8 * dt);
    if (e.cooldown <= 0 && Math.abs(angleDiff(e.facing, angleTo(e.x, e.y, h.x, h.y))) < 0.6) beginAttack(g, e, a);
    return;
  }
  // shadow brood refuses to enter brazier light
  if (e.def.behavior === 'shadow') {
    const nx = e.x + Math.sin(e.facing) * 0.4;
    const ny = e.y + Math.cos(e.facing) * 0.4;
    if (g.inBrazierLight(nx, ny) && !g.inBrazierLight(e.x, e.y)) {
      e.facing = approachAngle(e.facing, angleTo(e.x, e.y, h.x, h.y), 6 * dt);
      return;
    }
  }
  chase(g, e, e.speed, dt);
}

function rangedAI(g: Game, e: Enemy, d: number, dt: number): void {
  const h = g.hero;
  const los = clearLine(g.map, e.x, e.y, h.x, h.y, 0.15);
  if (d < 5.5 && los) {
    // back off, sliding along walls
    const ax = e.x - h.x;
    const ay = e.y - h.y;
    const before = { x: e.x, y: e.y };
    moveEnemy(g, e, ax, ay, e.speed * 0.9, dt);
    if (dist(before.x, before.y, e.x, e.y) < e.speed * dt * 0.3) moveEnemy(g, e, -ay, ax, e.speed * 0.8, dt);
    e.facing = angleTo(e.x, e.y, h.x, h.y);
    if (e.cooldown <= 0 && d > 2.5) beginAttack(g, e, e.def.attack);
    return;
  }
  if (d > 9.5 || !los) {
    chase(g, e, e.speed, dt);
    return;
  }
  e.facing = approachAngle(e.facing, angleTo(e.x, e.y, h.x, h.y), 6 * dt);
  if (e.cooldown <= 0) beginAttack(g, e, e.def.attack);
}

export function beginAttack(g: Game, e: Enemy, a: AttackDef): void {
  e.phase = 'windup';
  e.phaseT = 0;
  const h = g.hero;
  e.facing = angleTo(e.x, e.y, h.x, h.y);
  if (a.telegraph) {
    const t = a.telegraph;
    const id = g.newId();
    g.telegraphs.push({
      id,
      shape: t.shape,
      x: e.x,
      y: e.y,
      angle: e.facing,
      size: t.size,
      width: t.shape === 'cone' ? (t.width * Math.PI) / 180 : t.width,
      t: 0,
      dur: a.windup,
      ownerId: e.id,
    });
    e.telegraphId = id;
  }
  g.bus.emit('enemyAttack', { enemyId: e.id, type: e.def.id, x: e.x, y: e.y });
}

function progressAttack(g: Game, e: Enemy, dt: number, a: AttackDef): void {
  e.phaseT += dt;
  const h = g.hero;
  if (e.phase === 'windup') {
    // telegraphed attacks lock their direction, quick ones track a little
    if (!a.telegraph) e.facing = approachAngle(e.facing, angleTo(e.x, e.y, h.x, h.y), 3 * dt);
    if (e.phaseT >= a.windup) {
      e.phase = 'strike';
      e.phaseT = 0;
      strike(g, e, a);
    }
  } else if (e.phase === 'strike') {
    if (e.phaseT >= a.strike) {
      e.phase = 'recover';
      e.phaseT = 0;
    }
  } else if (e.phase === 'recover') {
    if (e.phaseT >= a.recover) {
      e.phase = 'none';
      e.phaseT = 0;
      e.cooldown = a.cooldown * g.rng.ai.range(0.8, 1.25);
    }
  }
}

function strike(g: Game, e: Enemy, a: AttackDef): void {
  const h = g.hero;
  if (e.telegraphId) {
    g.telegraphs = g.telegraphs.filter((t) => t.id !== e.telegraphId);
    e.telegraphId = 0;
  }
  if (a.projectileSpeed) {
    const d = dist(e.x, e.y, h.x, h.y);
    const lead = d / a.projectileSpeed;
    const tx = h.x + (h.x - h.px) * 60 * lead * 0.5;
    const ty = h.y + (h.y - h.py) * 60 * lead * 0.5;
    const l = Math.hypot(tx - e.x, ty - e.y) || 1;
    const sx = e.x + (Math.sin(e.facing) * e.def.radius) * 1.2;
    const sy = e.y + (Math.cos(e.facing) * e.def.radius) * 1.2;
    g.projectiles.push({
      id: g.newId(),
      x: sx,
      y: sy,
      px: sx,
      py: sy,
      vx: ((tx - e.x) / l) * a.projectileSpeed,
      vy: ((ty - e.y) / l) * a.projectileSpeed,
      dmg: e.dmg * a.dmgMult,
      level: e.level,
      ttl: a.bounces ? 2.2 : 1.6,
      radius: 0.25,
      alive: true,
      kind: e.def.id === 'glasengel' ? 'glass' : 'wax',
      bounces: a.bounces ?? 0,
      ownerId: e.id,
    });
    g.bus.emit('projectileFire', { x: sx, y: sy, kind: e.def.id === 'glasengel' ? 'glass' : 'wax' });
    return;
  }
  const reach = (a.telegraph?.size ?? a.range) + h.radius;
  if (a.telegraph?.shape === 'circle') {
    // the bell's peal: everything around, stunned if it lands – a sound wave, no shield stops it
    g.bus.emit('bellPeal', { x: e.x, y: e.y, radius: a.telegraph.size });
    g.bus.emit('shake', { amount: 0.35 });
    if (dist(e.x, e.y, h.x, h.y) <= reach && hurtHero(g, e.dmg * a.dmgMult, e.level, e.x, e.y, true) > 0 && a.stun) stunHero(g, a.stun);
    return;
  }
  const half = a.telegraph?.shape === 'cone' ? ((a.telegraph.width / 2) * Math.PI) / 180 : 0.9;
  if (inCone(e.x, e.y, e.facing, half, reach, h.x, h.y, h.radius) && hurtHero(g, e.dmg * a.dmgMult, e.level, e.x, e.y) > 0 && h.stats.keystones.has('scherbenwall')) {
    // Scherbenwall: whoever strikes the weaver up close is dazzled
    e.status.dazzleT = Math.max(e.status.dazzleT, KEYSTONE_PARAMS.scherbenDazzle);
  }
}

function eliteEffects(g: Game, e: Enemy, dt: number): void {
  if (!e.elite || e.state === 'idle') return;
  const h = g.hero;
  if (e.elite.includes('brennend') && e.moving) {
    e.trailT -= dt;
    if (e.trailT <= 0) {
      e.trailT = 0.35;
      g.hazards.push({ id: g.newId(), x: e.x, y: e.y, r: 0.8, dps: e.dmg * 0.6, ttl: 3, maxTtl: 3, faction: 'enemy', tick: 0, level: e.level });
    }
  }
  if (e.elite.includes('lichtfresser') && dist(e.x, e.y, h.x, h.y) < GLUT.lichtfresserRadius && !h.stats.uniques.has('vogtslaterne')) {
    h.glut = Math.max(0, h.glut - GLUT.lichtfresserDrain * dt);
  }
  if (e.elite.includes('rufend')) {
    e.summonT -= dt;
    if (e.summonT <= 0) {
      e.summonT = 8;
      const alive = g.enemies.filter((o) => o.alive && o.packId === -100 - e.id).length;
      for (let i = 0; i < 2 && alive + i < 6; i++) {
        const p = g.findSpawnPos(e.x, e.y, 1, 2.2, 0.35);
        if (!p) continue;
        const s = g.spawnEnemy('aschling', p.x, p.y, e.level);
        s.packId = -100 - e.id;
        s.state = 'spawn';
        s.spawnT = 0.6;
        g.bus.emit('shadowSpawn', { x: p.x, y: p.y });
      }
    }
  }
}

function shadowLight(g: Game, e: Enemy, dt: number): void {
  if (g.inBrazierLight(e.x, e.y)) {
    e.burnLight += dt;
    damageEnemy(g, e, (e.maxHp / 2) * dt, false, { direct: false, fx: 'shadow' });
  }
}

/** Soft separation between enemies and against the hero. */
function separate(g: Game): void {
  const list = g.enemies;
  const h = g.hero;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (!b.alive) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const r = a.def.radius + b.def.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r || d2 < 1e-8) continue;
      const d = Math.sqrt(d2);
      const push = (r - d) * 0.5;
      const nx = dx / d;
      const ny = dy / d;
      const wa = a.boss ? 0 : b.boss ? 1 : 0.5;
      const wb = b.boss ? 0 : a.boss ? 1 : 0.5;
      a.x -= nx * push * 2 * wa;
      a.y -= ny * push * 2 * wa;
      b.x += nx * push * 2 * wb;
      b.y += ny * push * 2 * wb;
    }
    if (!h.dead) {
      const dx = a.x - h.x;
      const dy = a.y - h.y;
      const r = a.def.radius + h.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 < r * r && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const push = r - d;
        const ea = a.boss ? 0 : 0.7;
        a.x += (dx / d) * push * ea;
        a.y += (dy / d) * push * ea;
        const hp = moveCircle(g.map, h.x, h.y, (-dx / d) * push * (1 - ea), (-dy / d) * push * (1 - ea), h.radius);
        h.x = hp.x;
        h.y = hp.y;
      }
    }
    if (!circleFree(g.map, a.x, a.y, a.def.radius)) {
      const p = moveCircle(g.map, a.x, a.y, 0, 0, a.def.radius);
      a.x = p.x;
      a.y = p.y;
    }
  }
}
