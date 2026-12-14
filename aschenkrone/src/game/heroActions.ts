import { angleTo, dist, inCone } from '../core/math';
import { GLUT, HERO } from '../data/balance';
import { SKILLS, SKILL_PARAMS, skillUnlocked, type SkillId } from '../data/skills';
import { avgWeapon, rollHeroHit, skillWeapon } from '../combat/damage';
import { moveCircle } from '../world/collision';
import { clearLine } from '../world/pathfinding';
import type { Enemy, HeroAction, HeroActionKind, QueuedSkill } from './entities';
import type { Game } from './game';
import { damageEnemy, hitContext, killEnemy, radialHit } from './combat';
import { afterPotion, afterShout, afterSwing, bloodNova, breakThrough, lure, potionShare, rollLanding, rollReach, shoutRadius, whirlShare, whirlStep, whirlTravel } from './uniqueEffects';
import { skillCooldown } from '../items/stats';
import { openChest } from './lootSystem';
import { takePage } from './journal';
import { takeRune } from './runes';
import { setOff } from './extinct';
import { chargeAfter, chargeImpact, chargeTrail, heroDamageBuff, heroSpeedBuff, novaAfter, novaShape, novaUse, shoutAfter, shoutEnemy, whirlAfter, whirlBefore } from './runeEffects';

// ------------------------------------------------------------------ actions

export function startAction(g: Game, kind: HeroActionKind, tx: number, ty: number, targetId: number, data = 0): HeroAction {
  const h = g.hero;
  const s = h.stats;
  const atk = s.atkTime / heroSpeedBuff(g);
  const spec: Record<HeroActionKind, [number, number, number]> = {
    attack: [atk, 0.45, 0.62],
    whirl: [SKILL_PARAMS.whirlDuration * Math.min(1, atk / 0.55 + 0.25), 0.4, 0.72],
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
    a.dur = o?.kind === 'brazier' && !o.primed ? SKILL_PARAMS.interactBrazier : SKILL_PARAMS.interactOther;
  }
  h.action = a;
  h.path = [];
  h.pathGoal = null;
  return a;
}

function costOf(g: Game, id: SkillId): number {
  return Math.round(SKILLS[id].cost * g.hero.stats.glutCostMult);
}

export function tryStartSkill(g: Game, q: QueuedSkill): boolean {
  const h = g.hero;
  const def = SKILLS[q.id];
  if (!skillUnlocked(q.id, h.level)) {
    if (g.time - q.t < 0.02) g.bus.emit('fail', { reason: 'locked', skill: q.id });
    return false;
  }
  if (h.cooldowns[q.id] > 0) {
    if (g.time - q.t < 0.02) g.bus.emit('fail', { reason: 'cooldown' });
    return false;
  }
  const cost = q.id === 'glutnova' ? SKILL_PARAMS.novaMin : costOf(g, q.id);
  // Ring der Blutglut: the nova is paid with life
  const blood = q.id === 'glutnova' && h.stats.uniques.has('blutglut');
  if (!blood && h.glut < cost) {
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
      startAction(g, 'whirl', tx, ty, 0, whirlTravel(g, tx, ty));
      return true;
    case 'schildsturm': {
      h.glut -= cost;
      h.cooldowns.schildsturm = h.stats.chargeCd;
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
      const paid = bloodNova(g);
      if (paid === 0) {
        if (g.time - q.t < 0.02) g.bus.emit('fail', { reason: 'life' });
        return false;
      }
      const used = paid > 0 ? paid : novaUse(g);
      if (paid < 0) h.glut = Math.max(0, h.glut - used);
      h.cooldowns.glutnova = h.stats.novaCd;
      startAction(g, 'nova', tx, ty, 0, used);
      return true;
    }
    case 'rolle': {
      h.cooldowns.rolle = skillCooldown(h.stats, 'rolle');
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
  if (h.hp >= h.stats.maxHp) {
    g.bus.emit('fail', { reason: 'hpFull' });
    return;
  }
  if (h.potionCd > 0) {
    g.bus.emit('fail', { reason: 'cooldown' });
    return;
  }
  h.potions--;
  h.potionCd = HERO.potionCooldown;
  h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * h.stats.potionHeal * potionShare(g));
  g.bus.emit('potion', {});
  afterPotion(g);
}

export function progressAction(g: Game, dt: number): void {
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
        chargeTrail(g, moved);
        a.data -= step;
        let contact = moved < step * 0.3;
        for (const e of g.enemies) {
          if (!e.alive) continue;
          if (dist(h.x, h.y, e.x, e.y) < h.radius + e.def.radius + 0.25 && !breakThrough(g, e, a)) contact = true;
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
      const speed = (SKILL_PARAMS.rollDistance * rollReach(g)) / SKILL_PARAMS.rollDuration;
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
          g.hazards.push({ id: g.newId(), x: h.x, y: h.y, r: 0.9, dps: skillWeapon(s) * 0.4, ttl: 3, maxTtl: 3, faction: 'hero', tick: 0, level: h.level });
        }
      }
      break;
    }
    case 'whirl':
      if (!a.fired && p >= a.fireAt) {
        a.fired = true;
        fireAction(g, a);
      }
      whirlStep(g, a, dt);
      break;
    default:
      if (!a.fired && p >= a.fireAt) {
        a.fired = true;
        fireAction(g, a);
      }
  }
  if (h.action && a.t >= a.dur) {
    if (a.kind === 'roll') rollLanding(g);
    h.action = null;
  }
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
        const roll = rollHeroHit(rng, s, (kohlen ? 1.8 : 1) * heroDamageBuff(g), hitContext(e), { addFirePct: lodern ? GLUT.lodernFire : 0, weaponHit: true, basic: true });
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
      afterSwing(g);
      break;
    }
    case 'whirl': {
      const burnDps = (skillWeapon(s) * 0.4) / SKILL_PARAMS.whirlBurnTime;
      const r = s.whirlRadius;
      whirlBefore(g, r);
      const n = radialHit(g, h.x, h.y, r, s.whirlMult * whirlShare(g), 0.7, true, burnDps, SKILL_PARAMS.whirlBurnTime * s.burnDurMult);
      whirlAfter(g, r, n);
      g.bus.emit('whirl', { x: h.x, y: h.y, radius: r });
      break;
    }
    case 'shout': {
      h.shoutT = s.shoutTime;
      const r = shoutRadius(g, SKILLS.aschenschrei.radius);
      const glocke = s.uniques.has('grubenglocke');
      let n = 0;
      for (const e of g.enemies) {
        if (!e.alive || dist(h.x, h.y, e.x, e.y) > r + e.def.radius) continue;
        e.status.vulnT = SKILL_PARAMS.shoutVuln;
        if (e.state === 'idle') e.state = 'chase';
        shoutEnemy(g, e);
        lure(g, e);
        n++;
        if (glocke && e.def.behavior === 'shadow') killEnemy(g, e);
      }
      shoutAfter(g, n);
      afterShout(g, r);
      if (glocke) h.glut = Math.min(s.glutMax, h.glut + 20);
      g.bus.emit('shout', { x: h.x, y: h.y, radius: r });
      g.bus.emit('shake', { amount: 0.2 });
      break;
    }
    case 'nova': {
      const used = a.data;
      const nova = novaShape(g, SKILLS.glutnova.radius);
      radialHit(g, h.x, h.y, nova.radius, nova.perGlut * used, 1.3, true, nova.burnDps, nova.burnT);
      novaAfter(g, used);
      g.bus.emit('nova', { x: h.x, y: h.y, radius: nova.radius, power: used / 100 });
      g.bus.emit('shake', { amount: 0.6 });
      break;
    }
    case 'interact': {
      const o = g.objectById(a.targetId);
      if (!o) break;
      if (o.kind === 'brazier' && o.primed) {
        setOff(g, o);
      } else if (o.kind === 'brazier' && !o.active) {
        o.active = true;
        o.t = 0;
        h.glut = Math.min(s.glutMax, h.glut + GLUT.brazierGain * s.brazierMult);
        // a brazier the Erloschene put out gives back its glow, but no more potions; nor do the shafts' cold ones
        if (!o.snuffed && g.shaftFx.potions) h.potions = Math.max(h.potions, HERO.potionsBrazier);
        h.checkpoint = { x: h.x, y: h.y };
        g.bus.emit('brazierLit', { id: o.id, x: o.x, y: o.y, arena: o.arena });
      } else if (o.kind === 'brazier' && !o.arena) {
        g.bus.emit('brazierUse', { id: o.id });
      } else if (o.kind === 'chest' && !o.active) {
        openChest(g, o);
      } else if (o.kind === 'page' && !o.active) {
        takePage(g, o);
      } else if (o.kind === 'rune' && !o.active) {
        takeRune(g, o);
      } else if (o.kind === 'exit') {
        g.bus.emit('liftUse', { hub: g.inHub });
      } else if (o.kind === 'npc' && o.npc) {
        g.bus.emit('npcTalk', { npc: o.npc });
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
  const imp = chargeImpact(g);
  let n = 0;
  for (const e of g.enemies) {
    if (!e.alive || dist(h.x, h.y, e.x, e.y) > imp.radius + e.def.radius) continue;
    const roll = rollHeroHit(rng, s, SKILLS.schildsturm.mult * imp.mult * heroDamageBuff(g), hitContext(e), { weaponHit: true });
    damageEnemy(g, e, roll.amount, roll.crit, { dirX: e.x - h.x, dirY: e.y - h.y, knock: 1.0, stun: s.chargeStun, fire: roll.fire });
    n++;
  }
  chargeAfter(g, n);
  g.bus.emit('chargeEnd', { x: h.x, y: h.y });
  g.bus.emit('shake', { amount: imp.mult > 1 ? 0.4 : 0.25 });
}
