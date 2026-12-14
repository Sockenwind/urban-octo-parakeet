import { angleDiff, angleTo, dist } from '../core/math';
import { GLUT } from '../data/balance';
import { ELITE } from '../data/enemies';
import { hurtHero } from './combat';
import { sunBlast } from './coreFoes';
import type { Enemy, EliteBlast, Telegraph } from './entities';
import type { Game } from './game';

/**
 * Elite affixes (KONZEPT 7.3, ENTSCHEIDUNGEN 70). Every affix shows itself: the enemy bar announces an elite when it
 * notices the hero, and each effect has a sign in the world (a trail, a ring, a circle that fills, sparks).
 */

/** Per frame: announcements, wards, the bound hero, delayed blasts. Runs after the telegraphs have aged. */
export function updateElites(g: Game, dt: number): void {
  const h = g.hero;
  h.boundT = Math.max(0, h.boundT - dt);
  let wardens = 0;
  for (const e of g.enemies) {
    e.warded = false;
    if (!e.alive || !e.elite) continue;
    if (!e.announced && e.state !== 'idle' && e.state !== 'spawn') {
      e.announced = true;
      g.bus.emit('eliteAlert', { enemyId: e.id });
    }
    if (e.elite.includes('schirmend')) wardens++;
  }
  if (wardens)
    for (const w of g.enemies) {
      if (!w.alive || !w.elite || !w.elite.includes('schirmend')) continue;
      for (const o of g.enemies) if (o !== w && o.alive && dist(o.x, o.y, w.x, w.y) < ELITE.wardRadius) o.warded = true;
    }
  for (const t of g.telegraphs) if (t.blast && !t.blast.done && t.t >= t.dur) resolveBlast(g, t, t.blast);
}

/** The affixes that act while an elite hunts the hero. */
export function eliteTick(g: Game, e: Enemy, dt: number): void {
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
      let alive = 0;
      for (const o of g.enemies) if (o.alive && o.packId === -100 - e.id) alive++;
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
  if (e.elite.includes('fesselnd')) {
    e.bindT -= dt;
    if (e.bindT <= 0 && !h.dead && dist(e.x, e.y, h.x, h.y) < ELITE.bindRange) {
      e.bindT = ELITE.bindEvery;
      addBlast(g, h.x, h.y, ELITE.bindRadius, ELITE.bindWindup, { kind: 'bind', dmg: 0, level: e.level, done: false });
    }
  }
}

/** What a falling elite leaves behind: copies of itself, a circle that bursts. */
export function onEliteDeath(g: Game, e: Enemy): void {
  if (!e.elite) return;
  if (e.elite.includes('berstend'))
    addBlast(g, e.x, e.y, ELITE.burstRadius, ELITE.burstWindup, { kind: 'burst', dmg: e.dmg * ELITE.burstMult, level: e.level, done: false });
  if (e.elite.includes('spaltend')) {
    for (let i = 0; i < ELITE.splitCount; i++) {
      const p = g.findSpawnPos(e.x, e.y, 0.3, 1.5, e.def.radius * ELITE.splitScale);
      if (!p) continue;
      const c = g.spawnEnemy(e.def.id, p.x, p.y, e.level);
      c.maxHp = c.hp = Math.max(1, Math.round(e.maxHp * ELITE.splitHp));
      c.dmg = e.dmg * ELITE.splitDmg;
      c.xp = e.xp * 0.1;
      c.scale = ELITE.splitScale;
      c.packId = e.packId;
      c.facing = e.facing;
      c.state = 'spawn';
      c.spawnT = 0.45;
    }
    g.bus.emit('eliteSplit', { x: e.x, y: e.y });
  }
}

/**
 * The share of a hit an enemy takes: allies of a shielding elite take less, and an armored elite takes less from
 * the front (direct hits only – fire and hazards burn all round).
 */
export function eliteTaken(g: Game, e: Enemy, direct: boolean): number {
  let k = e.warded ? ELITE.wardTaken : 1;
  if (direct && e.elite && e.elite.includes('gepanzert')) {
    const h = g.hero;
    if (Math.abs(angleDiff(e.facing, angleTo(e.x, e.y, h.x, h.y))) <= ELITE.armorArc) {
      k *= ELITE.armorTaken;
      g.bus.emit('armorHit', { x: e.x, y: e.y, srcX: h.x, srcY: h.y });
    }
  }
  return k;
}

export function addBlast(g: Game, x: number, y: number, size: number, dur: number, blast: EliteBlast): void {
  // owner 0: the circle stays when the elite dies or its attack is cancelled
  g.telegraphs.push({ id: g.newId(), shape: 'circle', x, y, angle: 0, size, width: 0, t: 0, dur, ownerId: 0, blast });
}

function resolveBlast(g: Game, t: Telegraph, b: EliteBlast): void {
  b.done = true;
  const h = g.hero;
  const inside = !h.dead && dist(t.x, t.y, h.x, h.y) <= t.size + h.radius;
  if (b.kind === 'sun') {
    sunBlast(g, t.x, t.y, t.size, b.dmg, b.level, null);
    return;
  }
  if (b.kind === 'burst') {
    g.bus.emit('eliteBurst', { x: t.x, y: t.y, radius: t.size });
    g.bus.emit('shake', { amount: 0.25 });
    if (inside) hurtHero(g, b.dmg, b.level, t.x, t.y, true);
    return;
  }
  // a roll slips the chains; the saint's halo ignores them like wax and stuns
  if (!inside || h.invulnT > 0 || h.stats.uniques.has('heiligenschein') || g.mode !== 'play') return;
  h.boundT = ELITE.bindTime;
  g.bus.emit('heroBound', { x: h.x, y: h.y, t: ELITE.bindTime });
}
