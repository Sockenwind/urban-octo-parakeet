import { angleTo, approachAngle, dist, inCone } from '../core/math';
import { COMBAT, GLUT, HERO } from '../data/balance';
import { SKILLS, SKILL_PARAMS, type SkillId } from '../data/skills';
import { avgWeapon, rollHeroHit } from '../combat/damage';
import { moveCircle } from '../world/collision';
import { clearLine, findPath, nearestWalkable, smoothPath } from '../world/pathfinding';
import type { Enemy, HeroAction, HeroActionKind, QueuedSkill } from './entities';
import type { Game } from './game';
import { damageEnemy, killEnemy } from './combat';
import { openChest, pickupDrop } from './lootSystem';

const TURN_RATE = 16;

export function updateHero(g: Game, dt: number): void {
  const h = g.hero;
  if (h.dead) {
    h.deadT += dt;
    return;
  }
  for (const k of Object.keys(h.cooldowns) as SkillId[]) if (h.cooldowns[k] > 0) h.cooldowns[k] = Math.max(0, h.cooldowns[k] - dt);
  h.invulnT = Math.max(0, h.invulnT - dt);
  h.shoutT = Math.max(0, h.shoutT - dt);
  h.potionCd = Math.max(0, h.potionCd - dt);
  h.hurtFlash = Math.max(0, h.hurtFlash - dt);
  h.wachtCd = Math.max(0, h.wachtCd - dt);
  if (g.mode !== 'play') {
    h.moving = false;
    return;
  }

  // regeneration
  let regen = h.stats.lifeRegen;
  if (g.time - h.lastHurt > HERO.regenDelay && g.glutState !== 'finsternis') regen += h.stats.maxHp * HERO.regenPct;
  if (g.glutState === 'finsternis') regen = h.stats.lifeRegen * 0.5;
  h.hp = Math.min(h.stats.maxHp, h.hp + regen * dt);

  if (g.queued && g.time - g.queued.t > COMBAT.inputBuffer) g.queued = null;
  h.moving = false;

  if (h.action) {
    progressAction(g, dt);
    const a = h.action;
    if (a && a.fired && a.t / a.dur >= a.cancelAt && (g.intent.kind === 'move' || g.queued)) h.action = null;
    if (h.action) return;
  }
  if (g.queued && tryStartSkill(g, g.queued)) {
    g.queued = null;
    return;
  }
  handleIntent(g, dt);
}

// ------------------------------------------------------------------ movement

function setPath(g: Game, gx: number, gy: number): void {
  const h = g.hero;
  h.pathGoal = { x: gx, y: gy };
  if (clearLine(g.map, h.x, h.y, gx, gy, h.radius * 0.95)) {
    h.path = [{ x: gx, y: gy }];
    return;
  }
  const tx = Math.floor(gx);
  const ty = Math.floor(gy);
  const tgt = nearestWalkable(g.map, tx, ty, 5);
  if (!tgt) {
    h.path = [];
    return;
  }
  const exact = tgt.x === tx && tgt.y === ty;
  const tiles = findPath(g.map, Math.floor(h.x), Math.floor(h.y), tgt.x, tgt.y);
  if (!tiles) {
    h.path = [];
    return;
  }
  if (!tiles.length) {
    h.path = [{ x: exact ? gx : tgt.x + 0.5, y: exact ? gy : tgt.y + 0.5 }];
    return;
  }
  h.path = smoothPath(g.map, h.x, h.y, tiles, h.radius * 0.95, exact ? { x: gx, y: gy } : undefined);
}

function walkTowards(g: Game, gx: number, gy: number, dt: number, repath = 0.25): void {
  const h = g.hero;
  h.repathT -= dt;
  if (!h.pathGoal || dist(h.pathGoal.x, h.pathGoal.y, gx, gy) > 0.35 || (h.repathT <= 0 && !h.path.length)) {
    setPath(g, gx, gy);
    h.repathT = repath;
  }
  followPath(g, dt);
}

function followPath(g: Game, dt: number): void {
  const h = g.hero;
  let budget = h.stats.moveSpeed * dt;
  while (budget > 0 && h.path.length) {
    const p = h.path[0];
    const d = dist(h.x, h.y, p.x, p.y);
    if (d < 0.05) {
      h.path.shift();
      continue;
    }
    const step = Math.min(d, budget);
    const nx = (p.x - h.x) / d;
    const ny = (p.y - h.y) / d;
    const np = moveCircle(g.map, h.x, h.y, nx * step, ny * step, h.radius);
    const moved = dist(h.x, h.y, np.x, np.y);
    h.facing = approachAngle(h.facing, Math.atan2(nx, ny), TURN_RATE * dt);
    h.x = np.x;
    h.y = np.y;
    h.stride += moved;
    budget -= step;
    if (moved < step * 0.2) {
      // blocked – drop this waypoint and repath next tick
      h.path = [];
      h.pathGoal = null;
      break;
    }
    if (step >= d - 1e-4) h.path.shift();
    h.moving = true;
  }
}

function handleIntent(g: Game, dt: number): void {
  const h = g.hero;
  const it = g.intent;
  switch (it.kind) {
    case 'none':
      h.path = [];
      h.pathGoal = null;
      return;
    case 'move': {
      if (dist(h.x, h.y, it.x, it.y) < 0.12) {
        g.intent = { kind: 'none' };
        h.path = [];
        return;
      }
      walkTowards(g, it.x, it.y, dt);
      if (!h.path.length && !h.moving) g.intent = { kind: 'none' };
      return;
    }
    case 'attack': {
      const e = g.enemyById(it.targetId);
      if (!e || !e.alive) {
        g.intent = { kind: 'none' };
        return;
      }
      const reach = h.stats.reach + e.def.radius * 0.7;
      if (dist(h.x, h.y, e.x, e.y) <= reach && clearLine(g.map, h.x, h.y, e.x, e.y, 0)) {
        startAction(g, 'attack', e.x, e.y, e.id);
        if (!it.held) g.intent = { kind: 'none' };
      } else walkTowards(g, e.x, e.y, dt, 0.2);
      return;
    }
    case 'attackAt':
      startAction(g, 'attack', it.x, it.y, 0);
      g.intent = { kind: 'none' };
      return;
    case 'pickup': {
      const d = g.dropById(it.dropId);
      if (!d) {
        g.intent = { kind: 'none' };
        return;
      }
      if (dist(h.x, h.y, d.x, d.y) < 1.3) {
        pickupDrop(g, d.id);
        g.intent = { kind: 'none' };
        h.path = [];
      } else walkTowards(g, d.x, d.y, dt);
      return;
    }
    case 'interact': {
      const o = g.objectById(it.objId);
      if (!o || (o.kind === 'brazier' && o.active) || (o.kind === 'chest' && o.active)) {
        g.intent = { kind: 'none' };
        return;
      }
      if (dist(h.x, h.y, o.x, o.y) < o.radius + 1.1) {
        h.path = [];
        startAction(g, 'interact', o.x, o.y, o.id);
        g.intent = { kind: 'none' };
      } else walkTowards(g, o.x, o.y, dt);
      return;
    }
  }
}

// ------------------------------------------------------------------ actions

function startAction(g: Game, kind: HeroActionKind, tx: number, ty: number, targetId: number, data = 0): HeroAction {
  const h = g.hero;
  const s = h.stats;
  const spec: Record<HeroActionKind, [number, number, number]> = {
    attack: [s.atkTime, 0.45, 0.62],
    whirl: [SKILL_PARAMS.whirlDuration * Math.min(1, s.atkTime / 0.55 + 0.25), 0.4, 0.72],
    charge: [0.2, 0, 0.9],
    shout: [SKILL_PARAMS.shoutDuration, 0.3, 0.7],
    nova: [SKILL_PARAMS.novaDuration, 0.45, 0.75],
    roll: [SKILL_PARAMS.rollDuration, 0, 0.95],
    interact: [0.3, 1, 1],
  };
  const [dur, fireAt, cancelAt] = spec[kind];
  if (kind !== 'interact' || dist(h.x, h.y, tx, ty) > 0.1) h.facing = angleTo(h.x, h.y, tx, ty);
  const a: HeroAction = { kind, t: 0, dur, fireAt, fired: false, cancelAt, tx, ty, targetId, data };
  if (kind === 'interact') {
    const o = g.objectById(targetId);
    a.dur = o?.kind === 'brazier' ? SKILL_PARAMS.interactBrazier : SKILL_PARAMS.interactOther;
  }
  h.action = a;
  h.path = [];
  h.pathGoal = null;
  return a;
}

function costOf(g: Game, id: SkillId): number {
  return Math.round(SKILLS[id].cost * g.hero.stats.glutCostMult);
}

function tryStartSkill(g: Game, q: QueuedSkill): boolean {
  const h = g.hero;
  const def = SKILLS[q.id];
  if (h.cooldowns[q.id] > 0) {
    if (g.time - q.t < 0.02) g.bus.emit('fail', { reason: 'cooldown' });
    return false;
  }
  const cost = q.id === 'glutnova' ? SKILL_PARAMS.novaMin : costOf(g, q.id);
  if (h.glut < cost) {
    if (g.time - q.t < 0.02) g.bus.emit('fail', { reason: 'glut' });
    return false;
  }
  let tx = q.x;
  let ty = q.y;
  const target = q.targetId ? g.enemyById(q.targetId) : undefined;
  if (target?.alive) {
    tx = target.x;
    ty = target.y;
  }
  switch (q.id) {
    case 'glutschlag':
      startAction(g, 'attack', tx, ty, q.targetId);
      return true;
    case 'flammenwirbel':
      h.glut -= cost;
      startAction(g, 'whirl', tx, ty, 0);
      return true;
    case 'schildsturm': {
      h.glut -= cost;
      h.cooldowns.schildsturm = def.cooldown;
      const d = Math.min(SKILL_PARAMS.chargeRange, Math.max(1.5, dist(h.x, h.y, tx, ty)));
      const a = startAction(g, 'charge', tx, ty, target?.alive ? target.id : 0, d);
      a.dur = d / SKILL_PARAMS.chargeSpeed + 0.22;
      g.bus.emit('swing', { kind: 'charge', x: h.x, y: h.y, facing: h.facing });
      return true;
    }
    case 'aschenschrei':
      h.glut -= cost;
      h.cooldowns.aschenschrei = def.cooldown;
      startAction(g, 'shout', tx, ty, 0);
      return true;
    case 'glutnova': {
      const used = h.glut;
      h.glut = 0;
      h.cooldowns.glutnova = def.cooldown;
      startAction(g, 'nova', tx, ty, 0, used);
      return true;
    }
    case 'rolle': {
      h.cooldowns.rolle = def.cooldown;
      h.invulnT = SKILL_PARAMS.rollInvuln;
      startAction(g, 'roll', tx, ty, 0);
      g.bus.emit('swing', { kind: 'roll', x: h.x, y: h.y, facing: h.facing });
      return true;
    }
  }
  return false;
}

export function usePotion(g: Game): void {
  const h = g.hero;
  if (h.dead || g.mode !== 'play') return;
  if (h.potions <= 0) {
    g.bus.emit('fail', { reason: 'potions' });
    return;
  }
  if (h.potionCd > 0 || h.hp >= h.stats.maxHp) return;
  h.potions--;
  h.potionCd = HERO.potionCooldown;
  h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * HERO.potionHeal);
  g.bus.emit('potion', {});
}

function progressAction(g: Game, dt: number): void {
  const h = g.hero;
  const a = h.action!;
  a.t += dt;
  const p = a.t / a.dur;
  switch (a.kind) {
    case 'charge': {
      if (a.data > 0) {
        const step = Math.min(a.data, SKILL_PARAMS.chargeSpeed * dt);
        const nx = Math.sin(h.facing);
        const ny = Math.cos(h.facing);
        const np = moveCircle(g.map, h.x, h.y, nx * step, ny * step, h.radius);
        const moved = dist(h.x, h.y, np.x, np.y);
        h.x = np.x;
        h.y = np.y;
        h.stride += moved;
        a.data -= step;
        let contact = moved < step * 0.3;
        for (const e of g.enemies) {
          if (!e.alive) continue;
          if (dist(h.x, h.y, e.x, e.y) < h.radius + e.def.radius + 0.25) contact = true;
        }
        if (contact) a.data = 0;
        if (a.data <= 0) {
          a.t = a.dur - 0.22;
          fireCharge(g);
          a.fired = true;
        }
      }
      break;
    }
    case 'roll': {
      const nx = Math.sin(h.facing);
      const ny = Math.cos(h.facing);
      const speed = SKILL_PARAMS.rollDistance / SKILL_PARAMS.rollDuration;
      const np = moveCircle(g.map, h.x, h.y, nx * speed * dt, ny * speed * dt, h.radius);
      h.stride += dist(h.x, h.y, np.x, np.y);
      h.x = np.x;
      h.y = np.y;
      a.fired = true;
      if (h.stats.uniques.has('aschegang')) {
        a.data += speed * dt;
        if (a.data > 0.6) {
          a.data = 0;
          const s = h.stats;
          g.hazards.push({ id: g.newId(), x: h.x, y: h.y, r: 0.9, dps: avgWeapon(s) * 0.4, ttl: 3, maxTtl: 3, faction: 'hero', tick: 0, level: h.level });
        }
      }
      break;
    }
    default:
      if (!a.fired && p >= a.fireAt) {
        a.fired = true;
        fireAction(g, a);
      }
  }
  if (h.action && a.t >= a.dur) h.action = null;
}

function enemyCtx(e: Enemy) {
  return { inLight: e.inLight, vulnerable: e.status.vulnT > 0, exposed: !!e.boss && !e.boss.caged };
}

function fireAction(g: Game, a: HeroAction): void {
  const h = g.hero;
  const s = h.stats;
  const rng = g.rng.combat;
  switch (a.kind) {
    case 'attack': {
      const kohlen = s.uniques.has('kohlenzahn') && h.glut >= 5;
      if (kohlen) h.glut -= 5;
      const half = ((s.coneDeg / 2) * Math.PI) / 180;
      const hits: Enemy[] = [];
      for (const e of g.enemies) {
        if (!e.alive || e.state === 'spawn') continue;
        const inReach = inCone(h.x, h.y, h.facing, half, s.reach, e.x, e.y, e.def.radius);
        const isTarget = e.id === a.targetId && dist(h.x, h.y, e.x, e.y) <= s.reach + e.def.radius * 1.4;
        if ((inReach || isTarget) && clearLine(g.map, h.x, h.y, e.x, e.y, 0)) hits.push(e);
      }
      g.bus.emit('swing', { kind: 'attack', x: h.x, y: h.y, facing: h.facing });
      const lodern = g.glutState === 'lodern';
      for (const e of hits) {
        const roll = rollHeroHit(rng, s, kohlen ? 1.8 : 1, enemyCtx(e), { addFirePct: lodern ? GLUT.lodernFire : 0, weaponHit: true });
        damageEnemy(g, e, roll.amount, roll.crit, {
          dirX: e.x - h.x,
          dirY: e.y - h.y,
          knock: s.knock * (roll.crit ? 2 : 1),
          fire: roll.fire || kohlen,
          burnDps: kohlen ? (avgWeapon(s) * 0.3) / 3 : 0,
          burnT: kohlen ? 3 * s.burnDurMult : 0,
        });
      }
      if (hits.length) {
        if (!kohlen) h.glut += Math.min(GLUT.hitGainMax, hits.length * GLUT.hitGain) + hits.length * s.glutPerHit;
        h.glut = Math.min(s.glutMax, h.glut);
        if (s.uniques.has('sonnensplitter') && lodern) {
          h.splinterCount++;
          if (h.splinterCount >= 3) {
            h.splinterCount = 0;
            radialHit(g, h.x, h.y, 3, 1, 0.8, true);
            g.bus.emit('nova', { x: h.x, y: h.y, radius: 3, power: 0.35 });
          }
        }
      }
      break;
    }
    case 'whirl': {
      const burnDps = (avgWeapon(s) * 0.4) / SKILL_PARAMS.whirlBurnTime;
      radialHit(g, h.x, h.y, SKILLS.flammenwirbel.radius, SKILLS.flammenwirbel.mult, 0.7, true, burnDps, SKILL_PARAMS.whirlBurnTime * s.burnDurMult);
      g.bus.emit('whirl', { x: h.x, y: h.y, radius: SKILLS.flammenwirbel.radius });
      break;
    }
    case 'shout': {
      h.shoutT = SKILL_PARAMS.shoutArmorTime;
      const r = SKILLS.aschenschrei.radius;
      const glocke = s.uniques.has('grubenglocke');
      for (const e of g.enemies) {
        if (!e.alive || dist(h.x, h.y, e.x, e.y) > r + e.def.radius) continue;
        e.status.vulnT = SKILL_PARAMS.shoutVuln;
        if (e.state === 'idle') e.state = 'chase';
        if (glocke && e.def.behavior === 'shadow') killEnemy(g, e);
      }
      if (glocke) h.glut = Math.min(s.glutMax, h.glut + 20);
      g.bus.emit('shout', { x: h.x, y: h.y, radius: r });
      g.bus.emit('shake', { amount: 0.2 });
      break;
    }
    case 'nova': {
      const used = a.data;
      const r = SKILLS.glutnova.radius;
      radialHit(g, h.x, h.y, r, SKILLS.glutnova.mult * used, 1.3, true);
      g.bus.emit('nova', { x: h.x, y: h.y, radius: r, power: used / 100 });
      g.bus.emit('shake', { amount: 0.6 });
      break;
    }
    case 'interact': {
      const o = g.objectById(a.targetId);
      if (!o) break;
      if (o.kind === 'brazier' && !o.active) {
        o.active = true;
        o.t = 0;
        h.glut = Math.min(s.glutMax, h.glut + GLUT.brazierGain);
        h.potions = Math.max(h.potions, HERO.potionsBrazier);
        h.checkpoint = { x: h.x, y: h.y };
        g.bus.emit('brazierLit', { id: o.id, x: o.x, y: o.y, arena: o.arena });
      } else if (o.kind === 'chest' && !o.active) {
        openChest(g, o);
      } else if (o.kind === 'exit') {
        g.mode = 'exit';
        g.bus.emit('exit', {});
      }
      break;
    }
    default:
      break;
  }
}

function fireCharge(g: Game): void {
  const h = g.hero;
  const s = h.stats;
  const rng = g.rng.combat;
  for (const e of g.enemies) {
    if (!e.alive || dist(h.x, h.y, e.x, e.y) > SKILLS.schildsturm.radius + e.def.radius) continue;
    const roll = rollHeroHit(rng, s, SKILLS.schildsturm.mult, enemyCtx(e), { weaponHit: true });
    damageEnemy(g, e, roll.amount, roll.crit, { dirX: e.x - h.x, dirY: e.y - h.y, knock: 1.0, stun: SKILL_PARAMS.chargeStun, fire: roll.fire });
  }
  g.bus.emit('chargeEnd', { x: h.x, y: h.y });
  g.bus.emit('shake', { amount: 0.25 });
}

/** Hit every enemy within radius r around (x, y). */
export function radialHit(g: Game, x: number, y: number, r: number, mult: number, knock: number, fire: boolean, burnDps = 0, burnT = 0): number {
  const s = g.hero.stats;
  const rng = g.rng.combat;
  let n = 0;
  for (const e of g.enemies) {
    if (!e.alive || dist(x, y, e.x, e.y) > r + e.def.radius) continue;
    if (!clearLine(g.map, x, y, e.x, e.y, 0)) continue;
    const roll = rollHeroHit(rng, s, mult, enemyCtx(e), { weaponHit: false });
    damageEnemy(g, e, roll.amount, roll.crit, { dirX: e.x - x, dirY: e.y - y, knock, fire, burnDps, burnT, fx: fire ? 'fire' : undefined });
    n++;
  }
  return n;
}
