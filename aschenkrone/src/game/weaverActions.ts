import { angleTo, dist } from '../core/math';
import { GLUT, lightRadius } from '../data/balance';
import { RUNE_PARAMS as R } from '../data/runes';
import { SKILLS, SKILL_PARAMS as P } from '../data/skills';
import { KEYSTONE_PARAMS as K } from '../data/talents';
import { rollHeroHit, skillWeapon } from '../combat/damage';
import { moveCircle } from '../world/collision';
import { clearLine } from '../world/pathfinding';
import type { Enemy, HeroAction, Projectile } from './entities';
import type { Game } from './game';
import { damageEnemy, heroHitCtx, stunEnemy } from './combat';
import { hasRune } from './runes';
import { heroDamageBuff } from './runeEffects';

// The Light Weaver's skills (KONZEPT 6.4): needles, the held beam, the leap, the prism wreath, Mittagsglut.
// heroActions.ts starts them; heroSystem.ts runs the beam and the prisms every step.

/** Glass angels throw a needle back now and then (ENTSCHEIDUNGEN 60). */
export const WEAVER = {
  angelReflect: 0.3,
  /** Brechung: the second enemy is at most this far from the first */
  refractRange: 5,
  /** prisms: how close an enemy or a shot must come, how often they strike */
  prismHitR: 0.6,
  prismTick: 0.5,
  /** angle between the three rays of Fächer */
  fanRays: 3,
  /** the beam hits four times a second: each of its hits refracts at this share of the chance */
  beamRefract: 0.5,
} as const;

const scratch: Enemy[] = [];

/** Shoot a needle of light from (ox, oy) toward (tx, ty). `basic`: the weaver's basic attack (swing damage, glut). */
export function fireNeedle(g: Game, ox: number, oy: number, tx: number, ty: number, mult: number, basic: boolean): void {
  const dx = tx - ox;
  const dy = ty - oy;
  const l = Math.hypot(dx, dy) || 1;
  const sx = ox + (dx / l) * 0.45;
  const sy = oy + (dy / l) * 0.45;
  g.projectiles.push({
    id: g.newId(),
    x: sx,
    y: sy,
    px: sx,
    py: sy,
    vx: (dx / l) * P.needleSpeed,
    vy: (dy / l) * P.needleSpeed,
    dmg: mult,
    level: g.hero.level,
    ttl: P.needleRange / P.needleSpeed,
    radius: P.needleRadius,
    alive: true,
    kind: 'light',
    bounces: 0,
    hero: true,
    basic,
    pierce: g.hero.stats.pierce,
  });
  g.bus.emit('projectileFire', { x: sx, y: sy, kind: 'light' });
}

/** The basic attack: a needle toward the target (or the aimed point). */
export function fireBasicNeedle(g: Game, a: HeroAction): void {
  const h = g.hero;
  const e = a.targetId ? g.enemyById(a.targetId) : undefined;
  const tx = e?.alive ? e.x : a.tx;
  const ty = e?.alive ? e.y : a.ty;
  h.facing = angleTo(h.x, h.y, tx, ty);
  fireNeedle(g, h.x, h.y, tx, ty, 1, true);
}

/** A hero projectile reaches an enemy. Returns false if a glass angel threw it back (it lives on). */
export function heroShotHits(g: Game, p: Projectile, e: Enemy): boolean {
  const h = g.hero;
  const s = h.stats;
  const rng = g.rng.combat;
  if (p.kind === 'light' && e.def.id === 'glasengel' && rng.chance(WEAVER.angelReflect)) {
    const l = Math.hypot(h.x - e.x, h.y - e.y) || 1;
    const v = Math.hypot(p.vx, p.vy) * 0.8;
    p.hero = false;
    p.basic = false;
    p.kind = 'glass';
    p.vx = ((h.x - e.x) / l) * v;
    p.vy = ((h.y - e.y) / l) * v;
    p.dmg = e.dmg * 0.6;
    p.level = e.level;
    p.ttl = 1.6;
    p.ownerId = e.id;
    g.bus.emit('projectileReflect', { x: p.x, y: p.y });
    return false;
  }
  const roll = rollHeroHit(rng, s, p.dmg * heroDamageBuff(g), heroHitCtx(e), { weaponHit: true, basic: !!p.basic });
  damageEnemy(g, e, roll.amount, roll.crit, { dirX: p.vx, dirY: p.vy, knock: s.knock, fire: roll.fire, fx: 'light' });
  // glut only from the first enemy a needle reaches, however many it passes through
  if (p.basic && p.lastHit === undefined) h.glut = Math.min(s.glutMax, h.glut + GLUT.hitGain + s.glutPerHit);
  refract(g, e, p.dmg, !!p.basic);
  return true;
}

/** Brechung of the prism: now and then a hit also strikes the nearest other enemy (`share` of the chance). */
function refract(g: Game, from: Enemy, mult: number, basic: boolean, share = 1): void {
  const s = g.hero.stats;
  if (s.refract <= 0 || !g.rng.combat.chance(s.refract * share)) return;
  let best: Enemy | null = null;
  let bd: number = WEAVER.refractRange;
  for (const e of g.enemies) {
    if (!e.alive || e === from || e.state === 'spawn') continue;
    const d = dist(from.x, from.y, e.x, e.y);
    if (d < bd && clearLine(g.map, from.x, from.y, e.x, e.y, 0)) {
      bd = d;
      best = e;
    }
  }
  if (!best) return;
  const roll = rollHeroHit(g.rng.combat, s, mult * heroDamageBuff(g), heroHitCtx(best), { basic });
  damageEnemy(g, best, roll.amount, roll.crit, { dirX: best.x - from.x, dirY: best.y - from.y, knock: 0.1, fx: 'light' });
  g.bus.emit('refract', { x1: from.x, y1: from.y, x2: best.x, y2: best.y });
}

// ------------------------------------------------------------ Sonnenstrahl

/** How far a ray from (x, y) at `angle` gets before a wall (at most `max`). */
function rayLength(g: Game, x: number, y: number, angle: number, max: number): number {
  const sx = Math.sin(angle);
  const sy = Math.cos(angle);
  for (let d = 0.3; d <= max; d += 0.25) if (!g.map.walkableAt(x + sx * d, y + sy * d)) return Math.max(0.3, d - 0.15);
  return max;
}

/** Enemies along a ray (nearest first) into `scratch`. */
function onRay(g: Game, x: number, y: number, angle: number, len: number): Enemy[] {
  scratch.length = 0;
  const sx = Math.sin(angle);
  const sy = Math.cos(angle);
  for (const e of g.enemies) {
    if (!e.alive || e.state === 'spawn') continue;
    const t = (e.x - x) * sx + (e.y - y) * sy;
    if (t < 0 || t > len + e.def.radius) continue;
    const off = Math.abs((e.x - x) * sy - (e.y - y) * sx);
    if (off <= e.def.radius + P.beamWidth / 2) scratch.push(e);
  }
  scratch.sort((a, b) => (a.x - x) * sx + (a.y - y) * sy - ((b.x - x) * sx + (b.y - y) * sy));
  return scratch;
}

/** Can the beam burn right now? (Held, learned, some glut, no other action.) */
function beamReady(g: Game): boolean {
  const h = g.hero;
  return h.beam && !h.action && h.stunT <= 0 && h.glut > 0 && h.cls === 'weberin' && h.level >= 2 && g.mode === 'play';
}

/** Sonnenstrahl while the right mouse button is held: costs glut every moment, hits every few tenths of a second. */
export function updateBeam(g: Game, dt: number): void {
  const h = g.hero;
  const ready = beamReady(g);
  if (ready !== h.beamOn) {
    h.beamOn = ready;
    h.beamTick = 0.05;
    h.beamHeld = 0;
    g.bus.emit('beam', { on: ready, x: h.x, y: h.y });
  }
  if (!ready) return;
  const s = h.stats;
  h.beamHeld += dt;
  h.facing = angleTo(h.x, h.y, h.beamX, h.beamY);
  h.glut = Math.max(0, h.glut - SKILLS.sonnenstrahl.cost * s.glutCostMult * dt);
  const fan = hasRune(h, 'faecher');
  const rays = fan ? WEAVER.fanRays : 1;
  for (let i = 0; i < 3; i++) {
    const off = fan ? (i - 1) * (R.faecherSpread / 2) : 0;
    h.beamLens[i] = i < rays ? rayLength(g, h.x, h.y, h.facing + off, P.beamRange) : 0;
  }
  h.beamTick -= dt;
  if (h.beamTick > 0) return;
  h.beamTick += P.beamTick;
  const lens = hasRune(h, 'brennglas');
  const held = s.keystones.has('lichtbuendel') ? 1 + Math.min(K.buendelMax, h.beamHeld * K.buendelRate) : 1;
  const mult = s.beamMult * held * (fan ? R.faecherMult : 1) * (lens ? R.brennglasMult : 1);
  const glow = hasRune(h, 'nachgluehen');
  for (let i = 0; i < rays; i++) {
    const angle = h.facing + (fan ? (i - 1) * (R.faecherSpread / 2) : 0);
    const hits = onRay(g, h.x, h.y, angle, h.beamLens[i]);
    const n = lens ? Math.min(1, hits.length) : hits.length;
    for (let k = 0; k < n; k++) {
      const e = hits[k];
      if (!e.alive) continue;
      const roll = rollHeroHit(g.rng.combat, s, mult * heroDamageBuff(g), heroHitCtx(e));
      damageEnemy(g, e, roll.amount, roll.crit, {
        dirX: Math.sin(angle),
        dirY: Math.cos(angle),
        knock: 0,
        fire: glow,
        burnDps: glow ? skillWeapon(s) * R.glowDps : 0,
        burnT: glow ? R.glowTime * s.burnDurMult : 0,
        fx: 'light',
        direct: k === 0,
      });
      refract(g, e, mult, false, WEAVER.beamRefract);
    }
  }
}

// ------------------------------------------------------------ Lichtsprung

/** One step of the leap: flies through enemies, stops at walls; lands with a flash. */
export function progressLeap(g: Game, a: HeroAction, dt: number): void {
  const h = g.hero;
  if (a.data <= 0) return;
  const step = Math.min(a.data, P.leapSpeed * dt);
  const np = moveCircle(g.map, h.x, h.y, Math.sin(h.facing) * step, Math.cos(h.facing) * step, h.radius);
  const moved = dist(h.x, h.y, np.x, np.y);
  h.x = np.x;
  h.y = np.y;
  a.data -= step;
  if (hasRune(h, 'funkenspur')) {
    a.trail = (a.trail ?? 0) + moved;
    if (a.trail >= R.spurStep) {
      a.trail = 0;
      g.hazards.push({ id: g.newId(), x: h.x, y: h.y, r: 0.9, dps: skillWeapon(h.stats) * R.spurLeapDps, ttl: R.spurLeapTime, maxTtl: R.spurLeapTime, faction: 'hero', tick: 0, level: h.level });
    }
  }
  if (moved < step * 0.3) a.data = 0;
  if (a.data <= 0) {
    a.t = a.dur - 0.18;
    a.fired = true;
    leapFlash(g);
  }
}

function leapFlash(g: Game): void {
  const h = g.hero;
  const r = SKILLS.lichtsprung.radius;
  const stun = hasRune(h, 'blendwerk');
  let n = 0;
  for (const e of g.enemies) {
    if (!e.alive || e.state === 'spawn' || dist(h.x, h.y, e.x, e.y) > r + e.def.radius) continue;
    if (stun) damageEnemy(g, e, 1, false, { stun: R.blendStun, direct: false, fx: 'light' });
    else e.status.dazzleT = Math.max(e.status.dazzleT, P.blindTime);
    if (e.state === 'idle') e.state = 'chase';
    n++;
  }
  if (hasRune(h, 'glutsog')) h.glut = Math.min(h.stats.glutMax, h.glut + Math.min(R.sogMax, n * R.sogGlut));
  g.bus.emit('flash', { x: h.x, y: h.y, radius: r, power: 0.6 });
}

// ------------------------------------------------------------ Prismenkranz

/** Three prisms start circling the weaver. */
export function raisePrisms(g: Game): void {
  const h = g.hero;
  h.prismT = h.stats.prismTime;
  h.prisms = P.prismCount;
  h.prismShot = R.splitterEvery;
  g.bus.emit('prisms', { x: h.x, y: h.y, on: true });
}

/** Where prism `i` is right now. */
export function prismPos(h: { x: number; y: number; prismAngle: number }, i: number, out: { x: number; y: number }): { x: number; y: number } {
  const a = h.prismAngle + (i / P.prismCount) * Math.PI * 2;
  out.x = h.x + Math.sin(a) * SKILLS.prismenkranz.radius;
  out.y = h.y + Math.cos(a) * SKILLS.prismenkranz.radius;
  return out;
}

const pp = { x: 0, y: 0 };

/** Prisms turn, burn enemies they touch, throw enemy shots back and (Splitterkranz) shoot needles. */
export function updatePrisms(g: Game, dt: number): void {
  const h = g.hero;
  if (h.prismT <= 0) return;
  h.prismT = Math.max(0, h.prismT - dt);
  if (h.prismT <= 0 || h.prisms <= 0) {
    h.prismT = 0;
    g.bus.emit('prisms', { x: h.x, y: h.y, on: false });
    return;
  }
  const s = h.stats;
  h.prismAngle += P.prismSpin * Math.PI * 2 * dt;
  const mirror = hasRune(h, 'spiegelglas');
  // enemy shots that touch a prism fly back to whoever fired them
  for (const p of g.projectiles) {
    if (!p.alive || p.hero) continue;
    for (let i = 0; i < h.prisms; i++) {
      prismPos(h, i, pp);
      if (dist(pp.x, pp.y, p.x, p.y) > WEAVER.prismHitR + p.radius) continue;
      const owner = p.ownerId ? g.enemyById(p.ownerId) : undefined;
      const tx = owner?.alive ? owner.x : p.x - p.vx;
      const ty = owner?.alive ? owner.y : p.y - p.vy;
      const l = Math.hypot(tx - p.x, ty - p.y) || 1;
      const v = Math.hypot(p.vx, p.vy);
      p.vx = ((tx - p.x) / l) * v;
      p.vy = ((ty - p.y) / l) * v;
      p.hero = true;
      p.basic = false;
      p.dmg = mirror ? R.spiegelMult : 1;
      p.ttl = Math.max(p.ttl, 1.2);
      g.bus.emit('projectileReflect', { x: p.x, y: p.y });
      break;
    }
  }
  h.prismTick -= dt;
  if (h.prismTick <= 0) {
    h.prismTick = WEAVER.prismTick;
    for (const e of g.enemies) {
      if (!e.alive || e.state === 'spawn') continue;
      for (let i = 0; i < h.prisms; i++) {
        prismPos(h, i, pp);
        if (dist(pp.x, pp.y, e.x, e.y) > WEAVER.prismHitR + e.def.radius) continue;
        const roll = rollHeroHit(g.rng.combat, s, SKILLS.prismenkranz.mult * heroDamageBuff(g), heroHitCtx(e));
        damageEnemy(g, e, roll.amount, roll.crit, { dirX: e.x - h.x, dirY: e.y - h.y, knock: 0.4, fx: 'light', direct: false });
        break;
      }
    }
  }
  if (!hasRune(h, 'splitterkranz')) return;
  h.prismShot -= dt;
  if (h.prismShot > 0) return;
  h.prismShot += R.splitterEvery;
  for (let i = 0; i < h.prisms; i++) {
    prismPos(h, i, pp);
    let best: Enemy | null = null;
    let bd: number = R.splitterRange;
    for (const e of g.enemies) {
      if (!e.alive || e.state === 'spawn') continue;
      const d = dist(pp.x, pp.y, e.x, e.y);
      if (d < bd && clearLine(g.map, pp.x, pp.y, e.x, e.y, 0)) {
        bd = d;
        best = e;
      }
    }
    if (best) fireNeedle(g, pp.x, pp.y, best.x, best.y, R.splitterMult, false);
  }
}

// ------------------------------------------------------------ Mittagsglut

/** Mittagsglut: full light for a while; everything in the light is stunned when it begins. */
export function fireNoon(g: Game): void {
  const h = g.hero;
  h.noonT = hasRune(h, 'zenit') ? R.zenitTime : P.noonTime;
  if (h.stats.keystones.has('sonnenaufgang')) h.glut = h.stats.glutMax;
  g.lantern = Math.max(g.lantern, lightRadius(1, 1, h.stats.lightBonus));
  for (const e of g.enemies) {
    if (!e.alive || e.state === 'spawn' || dist(h.x, h.y, e.x, e.y) > g.lantern + e.def.radius) continue;
    if (e.boss) {
      // a boss only falters, and only between its attacks
      if (e.phase === 'none') e.status.stunT = Math.max(e.status.stunT, P.noonStunBoss);
    } else {
      stunEnemy(g, e, P.noonStun);
      e.status.dazzleT = Math.max(e.status.dazzleT, P.blindTime);
    }
  }
  g.bus.emit('flash', { x: h.x, y: h.y, radius: g.lantern, power: 1 });
  g.bus.emit('shake', { amount: 0.3 });
}

/** While Mittagsglut lasts: Sonnenbrand sets the lit enemies on fire, Gnadenlicht heals. */
export function updateNoon(g: Game, dt: number): void {
  const h = g.hero;
  if (h.noonT <= 0) return;
  h.noonT = Math.max(0, h.noonT - dt);
  if (h.noonT <= 0) g.bus.emit('noonEnd', { x: h.x, y: h.y });
  if (hasRune(h, 'gnadenlicht')) h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * R.gnadeHeal * dt);
  if (!hasRune(h, 'sonnenbrand')) return;
  h.noonTick -= dt;
  if (h.noonTick > 0) return;
  h.noonTick = 0.5;
  const dps = skillWeapon(h.stats) * R.sonnenbrandDps;
  for (const e of g.enemies) {
    if (!e.alive || !e.inLight || dist(h.x, h.y, e.x, e.y) > g.lantern + e.def.radius) continue;
    e.status.burnDps = Math.max(e.status.burnDps, dps * h.stats.burnDmgMult);
    e.status.burnT = Math.max(e.status.burnT, 1);
  }
}
