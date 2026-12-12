import { approachAngle, dist } from '../core/math';
import { COMBAT, HERO } from '../data/balance';
import type { SkillId } from '../data/skills';
import { moveCircle } from '../world/collision';
import { clearLine, clearShot, findPath, nearestWalkable, smoothPath } from '../world/pathfinding';
import { CLASSES } from '../data/classes';
import type { Game } from './game';
import { canInteract } from './entities';
import { pickupDrop } from './lootSystem';
import { progressAction, startAction, tryStartSkill } from './heroActions';
import { collectRunes } from './runes';
import { KEYSTONE_PARAMS } from '../data/talents';
import { SAINT } from '../data/enemies';
import { inWax } from './projectiles';
import { SKILL_PARAMS } from '../data/skills';
import { updateBeam, updateNoon, updatePrisms } from './weaverActions';

export { usePotion, radialHit } from './heroActions';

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
  h.bastionCd = Math.max(0, h.bastionCd - dt);
  h.frenzyT = Math.max(0, h.frenzyT - dt);
  h.rageT = Math.max(0, h.rageT - dt);
  h.ashShieldT = Math.max(0, h.ashShieldT - dt);
  h.stunT = Math.max(0, h.stunT - dt);
  if (g.mode !== 'play') {
    h.moving = false;
    if (h.beamOn) updateBeam(g, dt);
    return;
  }
  updatePrisms(g, dt);
  updateNoon(g, dt);

  // regeneration
  let regen = h.stats.lifeRegen;
  if (g.time - h.lastHurt > HERO.regenDelay && g.glutState !== 'finsternis') regen += h.stats.maxHp * HERO.regenPct;
  if (g.glutState === 'finsternis') regen = h.stats.lifeRegen * 0.5;
  if (h.stats.keystones.has('eiserneWacht') && h.hp < h.stats.maxHp * KEYSTONE_PARAMS.wachtBelow) regen += h.stats.maxHp * KEYSTONE_PARAMS.wachtRegenPct;
  h.hp = Math.min(h.stats.maxHp, h.hp + regen * dt);
  collectRunes(g);

  if (g.queued && g.time - g.queued.t > COMBAT.inputBuffer) g.queued = null;
  h.moving = false;
  // an action or a bell's peal puts the beam out
  if (h.beamOn && (h.stunT > 0 || h.action)) updateBeam(g, dt);
  // stunned by a bell: the click to move is kept and carried out afterwards
  if (h.stunT > 0) return;

  if (h.action) {
    progressAction(g, dt);
    const a = h.action;
    if (a && a.fired && a.t / a.dur >= a.cancelAt && (g.intent.kind === 'move' || g.queued)) h.action = null;
    if (h.action) return;
  }
  if (g.queued && tryStartSkill(g, g.queued)) {
    g.queued = null;
    if (h.action) return;
  }
  updateBeam(g, dt);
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
  let budget = h.stats.moveSpeed * dt * (g.hazards.length && !h.stats.uniques.has('heiligenschein') && inWax(g, h.x, h.y) ? SAINT.waxSlow : 1);
  // the weaver walks slowly while her beam burns, and keeps facing where it points
  if (h.beamOn) budget *= SKILL_PARAMS.beamSlow;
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
    if (!h.beamOn) h.facing = approachAngle(h.facing, Math.atan2(nx, ny), TURN_RATE * dt);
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
      // the beam is busy: the needle waits
      if (h.beamOn) return;
      const reach = h.stats.reach + e.def.radius * 0.7;
      // a needle must not graze a pillar on the way: the ranged class checks the line tile by tile
      const open = CLASSES[h.cls].ranged ? clearShot(g.map, h.x, h.y, e.x, e.y) : clearLine(g.map, h.x, h.y, e.x, e.y, 0);
      if (dist(h.x, h.y, e.x, e.y) <= reach && open) {
        startAction(g, 'attack', e.x, e.y, e.id);
        if (!it.held) g.intent = { kind: 'none' };
      } else walkTowards(g, e.x, e.y, dt, 0.2);
      return;
    }
    case 'attackAt':
      if (h.beamOn) return;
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
      if (!o || !canInteract(o)) {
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
