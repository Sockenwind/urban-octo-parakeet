import { angleDiff, angleTo, dist, TAU } from '../core/math';
import { CORE_FOES as C } from '../data/coreEnemies';
import { circleFree, moveCircle } from '../world/collision';
import { clearLine } from '../world/pathfinding';
import { damageEnemy, hurtHero, killEnemy } from './combat';
import { addBlast } from './eliteSystem';
import type { Enemy } from './entities';
import type { Game } from './game';

/**
 * The core's enemies (act 3) and the moves of their own besides the plain blow:
 * - Leerenwandler: sinks into the dark and rises elsewhere in the dark, close to the hero. Never inside light: the
 *   lantern's circle keeps it at its edge, a dim lantern lets it rise right beside the knight.
 * - Sonnenrest: its blow is its own burst. Slain, it bursts a moment later. Bursts burn the other enemies as well, and
 *   remnants caught in one go off too, so a pack of them can be set off from afar.
 * - Gefallener: his shield catches half of a direct blow from the front unless he is swinging himself; from range he
 *   runs at the hero behind it along a line.
 */

/** When an enemy is free to act (no blow under way): true if it began a move of its own instead. */
export function coreSkill(g: Game, e: Enemy, d: number, dt: number): boolean {
  const b = e.def.behavior;
  if (b !== 'void' && b !== 'knight') return false;
  e.skillT -= dt;
  if (e.skillT > 0) return false;
  return b === 'void' ? beginBlink(g, e, d) : beginCharge(g, e, d);
}

/** A move under way. */
export function updateSpecial(g: Game, e: Enemy, dt: number): void {
  e.specialT += dt;
  switch (e.special) {
    case 'blink':
      if (e.specialT >= C.blinkWindup) rise(g, e);
      break;
    case 'aim':
      if (e.specialT >= C.dashWindup) {
        dropTelegraph(g, e);
        e.special = 'dash';
        e.specialT = 0;
        g.bus.emit('knightDash', { x: e.x, y: e.y, angle: e.facing });
      }
      break;
    case 'dash':
      dash(g, e, dt);
      break;
    case 'halt':
      if (e.specialT >= C.dashRecover) endSpecial(g, e, C.dashCooldown);
      break;
    default:
      break;
  }
}

// ------------------------------------------------------------------------------------------------ Leerenwandler

function beginBlink(g: Game, e: Enemy, d: number): boolean {
  if (d < C.blinkMin || e.inLight) return false;
  if (!darkSpot(g, e, d)) {
    e.skillT = 0.5;
    return false;
  }
  e.special = 'blink';
  e.specialT = 0;
  e.telegraphId = g.newId();
  g.telegraphs.push({ id: e.telegraphId, shape: 'circle', x: e.aimX, y: e.aimY, angle: 0, size: 0.8, width: 0, t: 0, dur: C.blinkWindup, ownerId: e.id });
  g.bus.emit('voidFade', { x: e.x, y: e.y, toX: e.aimX, toY: e.aimY });
  return true;
}

/** The nearest dark floor around the hero, in sight of him and closer than the walker is now (into aimX/aimY). */
function darkSpot(g: Game, e: Enemy, d: number): boolean {
  const h = g.hero;
  const a0 = g.rng.ai.range(0, TAU);
  const far = Math.min(C.blinkFar, d - 1.5);
  for (let r = C.blinkNear; r <= far; r += 0.8)
    for (let k = 0; k < 16; k++) {
      const a = a0 + (k * TAU) / 16;
      const x = h.x + Math.sin(a) * r;
      const y = h.y + Math.cos(a) * r;
      if (g.inLight(x, y) || !circleFree(g.map, x, y, e.def.radius) || !clearLine(g.map, x, y, h.x, h.y, 0.2)) continue;
      e.aimX = x;
      e.aimY = y;
      return true;
    }
  return false;
}

function rise(g: Game, e: Enemy): void {
  dropTelegraph(g, e);
  // the light may have reached the spot meanwhile: then it stays where it was
  if (!g.inLight(e.aimX, e.aimY) && circleFree(g.map, e.aimX, e.aimY, e.def.radius)) {
    e.x = e.px = e.aimX;
    e.y = e.py = e.aimY;
    e.facing = e.pfacing = angleTo(e.x, e.y, g.hero.x, g.hero.y);
    e.cooldown = Math.min(e.cooldown, 0.25);
    g.bus.emit('voidRise', { x: e.x, y: e.y });
  }
  endSpecial(g, e, C.blinkCooldown);
}

// ------------------------------------------------------------------------------------------------ Gefallener

function beginCharge(g: Game, e: Enemy, d: number): boolean {
  const h = g.hero;
  if (d < C.dashMin || d > C.dashMax || !clearLine(g.map, e.x, e.y, h.x, h.y, e.def.radius)) return false;
  const a = angleTo(e.x, e.y, h.x, h.y);
  e.facing = a;
  e.aimX = Math.sin(a);
  e.aimY = Math.cos(a);
  e.dashLeft = Math.min(d + 1.5, C.dashMax + 1);
  e.dashHit = false;
  e.special = 'aim';
  e.specialT = 0;
  e.telegraphId = g.newId();
  g.telegraphs.push({ id: e.telegraphId, shape: 'line', x: e.x, y: e.y, angle: a, size: e.dashLeft, width: C.dashWidth, t: 0, dur: C.dashWindup, ownerId: e.id });
  return true;
}

function dash(g: Game, e: Enemy, dt: number): void {
  const step = Math.min(e.dashLeft, C.dashSpeed * dt);
  const p = moveCircle(g.map, e.x, e.y, e.aimX * step, e.aimY * step, e.def.radius);
  const moved = dist(e.x, e.y, p.x, p.y);
  e.stride += moved;
  e.x = p.x;
  e.y = p.y;
  e.moving = true;
  e.dashLeft -= step;
  const h = g.hero;
  if (!e.dashHit && !h.dead && dist(e.x, e.y, h.x, h.y) < e.def.radius + h.radius + 0.25) {
    // he runs into the knight and stops there; a roll lets him pass
    e.dashHit = true;
    if (hurtHero(g, e.dmg * C.dashMult, e.level, e.x, e.y, true) > 0) {
      g.bus.emit('knightRam', { x: h.x, y: h.y });
      e.dashLeft = 0;
    }
  }
  if (e.dashLeft <= 0 || moved < step * 0.3) {
    if (moved < step * 0.3) g.bus.emit('shake', { amount: 0.15 });
    e.special = 'halt';
    e.specialT = 0;
  }
}

/** The share of a hit the fallen bearer takes: his shield catches direct blows from the front while he isn't swinging. */
export function knightTaken(g: Game, e: Enemy, direct: boolean): number {
  if (!direct || e.phase !== 'none' || e.special === 'halt' || e.status.stunT > 0) return 1;
  const h = g.hero;
  if (Math.abs(angleDiff(e.facing, angleTo(e.x, e.y, h.x, h.y))) > C.shieldArc) return 1;
  g.bus.emit('armorHit', { x: e.x, y: e.y, srcX: h.x, srcY: h.y });
  return C.shieldTaken;
}

// ------------------------------------------------------------------------------------------------ Sonnenrest

/** A sun remnant's blow: it bursts where it floats and is gone. */
export function sunStrike(g: Game, e: Enemy, radius: number): void {
  e.spent = true;
  sunBlast(g, e.x, e.y, radius, e.dmg * e.def.attack.dmgMult, e.level, e);
  killEnemy(g, e);
}

/** A slain remnant bursts a moment later, unless it went off by its own blow. */
export function onCoreDeath(g: Game, e: Enemy): void {
  if (e.def.behavior !== 'sun' || e.spent) return;
  addBlast(g, e.x, e.y, C.sunDeathRadius, C.sunDelay, { kind: 'sun', dmg: e.dmg * C.sunDeathMult, level: e.level, done: false });
}

/** A burst of sunfire: it hurts the hero and burns every other enemy in it; remnants caught in it go off too. */
export function sunBlast(g: Game, x: number, y: number, radius: number, dmg: number, level: number, source: Enemy | null): void {
  g.bus.emit('sunBurst', { x, y, radius });
  g.bus.emit('shake', { amount: 0.3 });
  const h = g.hero;
  if (!h.dead && dist(x, y, h.x, h.y) <= radius + h.radius) hurtHero(g, dmg, level, x, y, true);
  for (const o of g.enemies) {
    if (o === source || !o.alive || dist(x, y, o.x, o.y) > radius + o.def.radius) continue;
    const share = o.def.behavior === 'sun' ? 1 : o.boss ? C.sunBossShare : C.sunFoeShare;
    damageEnemy(g, o, Math.max(1, o.maxHp * share), false, { direct: false, fire: true, fx: 'fire', dirX: o.x - x, dirY: o.y - y, knock: 0.5 });
  }
}

// ------------------------------------------------------------------------------------------------ shared

function dropTelegraph(g: Game, e: Enemy): void {
  if (!e.telegraphId) return;
  g.telegraphs = g.telegraphs.filter((t) => t.id !== e.telegraphId);
  e.telegraphId = 0;
}

function endSpecial(g: Game, e: Enemy, cooldown: number): void {
  e.special = null;
  e.specialT = 0;
  e.skillT = cooldown * g.rng.ai.range(0.85, 1.2);
}
